package com.focusmate.android

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.view.accessibility.AccessibilityEvent

/**
 * Privacy-first AccessibilityService strictly scoped to TYPE_WINDOW_STATE_CHANGED
 * events (canRetrieveWindowContent="false"). It NEVER reads screen text, messages,
 * passwords, or keystrokes.
 *
 * When a user opens an app with an active FocusMate daily limit:
 * - Warns via notification when 5 minutes remain (once per reset cycle)
 * - Displays BlockingActivity and logs a violation when the daily limit is reached
 *
 * Always ignores FocusMate itself, system settings, and core Android system packages
 * so the user cannot accidentally lock themselves out of device settings.
 */
class FocusMateAccessibilityService : AccessibilityService() {
  companion object {
    @Volatile
    var isConnected: Boolean = false
      private set

    private val SAFE_PACKAGES = setOf(
      "android",
      "com.android.systemui",
      "com.android.settings",
      "com.android.permissioncontroller",
      "com.google.android.permissioncontroller",
      "com.android.packageinstaller",
      "com.google.android.packageinstaller",
      "com.google.android.apps.nexuslauncher",
      "com.android.launcher",
      "com.android.launcher3",
      "com.sec.android.app.launcher",
      "com.miui.home",
      "com.oppo.launcher",
      "com.oneplus.launcher",
      "com.huawei.android.launcher",
      "com.android.dialer",
      "com.google.android.dialer",
      "com.android.emergency"
    )
  }

  private var lastCheckedPkg: String = ""
  private var lastCheckTimeMs: Long = 0L

  override fun onServiceConnected() {
    super.onServiceConnected()
    isConnected = true
  }

  override fun onDestroy() {
    super.onDestroy()
    isConnected = false
  }

  override fun onInterrupt() {
    // No persistent feedback to interrupt
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    if (event == null || event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
    val pkg = event.packageName?.toString() ?: return
    if (pkg.isEmpty() || pkg == packageName || SAFE_PACKAGES.contains(pkg)) return

    val now = System.currentTimeMillis()
    if (pkg == lastCheckedPkg && (now - lastCheckTimeMs) < 1200L) {
      return
    }
    lastCheckedPkg = pkg
    lastCheckTimeMs = now

    // Skip if no usage access — cannot verify exact daily usage safely
    if (!UsageStatsHelper.hasUsageAccess(this)) return

    FocusMatePrefs.ensureCurrentCycle(this)
    val rule = FocusMatePrefs.getAppLimits(this)[pkg] ?: return
    if (!rule.enabled || rule.limitMinutes <= 0) return

    // Respect user's temporary emergency override
    if (FocusMatePrefs.isOverrideActive(this, pkg)) return

    val usedMs = UsageStatsHelper.getPackageUsageTodayMs(this, pkg)
    val usedMinutes = (usedMs / 60_000L).toInt()
    val limitMinutes = rule.limitMinutes
    val remainingMinutes = limitMinutes - usedMinutes

    if (rule.warnAtFiveMinutes && remainingMinutes in 1..5 && !FocusMatePrefs.hasWarned5Min(this, pkg)) {
      FocusMatePrefs.markWarned5Min(this, pkg)
      BatteryAlertHelper.showAppLimitNotification(
        context = this,
        title = "${rule.appName} · $remainingMinutes min left",
        message = "You have $remainingMinutes minute(s) remaining of your $limitMinutes min daily limit.",
        notificationId = 5100 + pkg.hashCode().and(0x0FFF)
      )
    }

    if (usedMinutes >= limitMinutes) {
      if (!FocusMatePrefs.hasWarnedReached(this, pkg)) {
        FocusMatePrefs.markWarnedReached(this, pkg)
        BatteryAlertHelper.showAppLimitNotification(
          context = this,
          title = "${rule.appName} limit reached",
          message = "Your ${limitMinutes}m daily limit is up. Access is paused until ${FocusMatePrefs.getNextResetTimeLabel(this)}.",
          notificationId = 5200 + pkg.hashCode().and(0x0FFF)
        )
      }

      FocusMatePrefs.appendPendingViolation(
        context = this,
        packageName = pkg,
        appName = rule.appName,
        usedMinutes = usedMinutes,
        limitMinutes = limitMinutes,
        action = "blocked"
      )
      FocusMateModule.emitLimitViolation(pkg, rule.appName, usedMinutes, limitMinutes)

      val blockIntent = Intent(this, BlockingActivity::class.java).apply {
        addFlags(
          Intent.FLAG_ACTIVITY_NEW_TASK or
            Intent.FLAG_ACTIVITY_CLEAR_TOP or
            Intent.FLAG_ACTIVITY_SINGLE_TOP
        )
        putExtra(BlockingActivity.EXTRA_PACKAGE_NAME, pkg)
        putExtra(BlockingActivity.EXTRA_APP_NAME, rule.appName)
        putExtra(BlockingActivity.EXTRA_USED_MINUTES, usedMinutes)
        putExtra(BlockingActivity.EXTRA_LIMIT_MINUTES, limitMinutes)
        putExtra(BlockingActivity.EXTRA_RESET_TIME, FocusMatePrefs.getNextResetTimeLabel(this@FocusMateAccessibilityService))
      }
      try {
        startActivity(blockIntent)
      } catch (_: Exception) {
      }
    }
  }
}
