package com.focusmate.android

import android.Manifest
import android.accessibilityservice.AccessibilityServiceInfo
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.view.accessibility.AccessibilityManager
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.lang.ref.WeakReference

class FocusMateModule : Module() {
  companion object {
    private var activeModuleRef: WeakReference<FocusMateModule>? = null

    fun emitBatteryInfo(info: Map<String, Any?>) {
      try {
        activeModuleRef?.get()?.sendEvent("onBatteryChanged", info)
      } catch (_: Exception) {
      }
    }

    fun emitBatteryAlert(percent: Int, threshold: Int) {
      try {
        activeModuleRef?.get()?.sendEvent(
          "onBatteryAlertTriggered",
          mapOf(
            "batteryPercent" to percent,
            "threshold" to threshold,
            "timestamp" to System.currentTimeMillis()
          )
        )
      } catch (_: Exception) {
      }
    }

    fun emitLimitViolation(packageName: String, appName: String, usedMinutes: Int, limitMinutes: Int) {
      try {
        activeModuleRef?.get()?.sendEvent(
          "onLimitViolation",
          mapOf(
            "packageName" to packageName,
            "appName" to appName,
            "usedMinutes" to usedMinutes,
            "limitMinutes" to limitMinutes,
            "timestamp" to System.currentTimeMillis()
          )
        )
      } catch (_: Exception) {
      }
    }
  }

  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("FocusMateNative")

    Events("onBatteryChanged", "onBatteryAlertTriggered", "onLimitViolation")

    OnCreate {
      activeModuleRef = WeakReference(this@FocusMateModule)
      BatteryAlertHelper.ensureNotificationChannels(context)
    }

    OnDestroy {
      if (activeModuleRef?.get() === this@FocusMateModule) {
        activeModuleRef = null
      }
    }

    AsyncFunction("getPermissionStatus") {
      buildPermissionStatus()
    }

    AsyncFunction("openUsageAccessSettings") {
      openSettingsIntent(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
    }

    AsyncFunction("openAccessibilitySettings") {
      openSettingsIntent(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
    }

    AsyncFunction("openNotificationSettings") {
      val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
          putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
        }
      } else {
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
          data = Uri.parse("package:${context.packageName}")
        }
      }
      openSettingsIntent(intent)
    }

    AsyncFunction("openBatteryOptimizationSettings") {
      val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
          data = Uri.parse("package:${context.packageName}")
        }
      } else {
        Intent(Settings.ACTION_SETTINGS)
      }
      if (!openSettingsIntent(intent)) {
        openSettingsIntent(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
      } else {
        true
      }
    }

    AsyncFunction("openAppInfoSettings") {
      val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
        data = Uri.parse("package:${context.packageName}")
      }
      openSettingsIntent(intent)
    }

    AsyncFunction("getInstalledApps") { includeIcons: Boolean ->
      val apps = UsageStatsHelper.getInstalledLaunchableApps(context, includeIcons)
      apps.map { app ->
        mapOf(
          "packageName" to app.packageName,
          "appName" to app.appName,
          "isSystemApp" to app.isSystemApp,
          "category" to app.category,
          "iconBase64" to app.iconBase64
        )
      }
    }

    AsyncFunction("getDailyUsage") { dayOffset: Int ->
      val (startMs, endMs) = FocusMatePrefs.getCycleWindow(context, dayOffset)
      val records = UsageStatsHelper.getUsageForWindow(context, startMs, endMs)
      records.map { r ->
        mapOf(
          "packageName" to r.packageName,
          "appName" to r.appName,
          "durationMs" to r.durationMs.toDouble(),
          "durationMinutes" to (r.durationMs / 60_000.0),
          "lastTimeUsedMs" to r.lastTimeUsedMs.toDouble(),
          "launchCount" to r.launchCount
        )
      }
    }

    AsyncFunction("getWeeklyUsageSummary") {
      val days = mutableListOf<Map<String, Any>>()
      for (offset in -6..0) {
        val (startMs, endMs) = FocusMatePrefs.getCycleWindow(context, offset)
        val records = UsageStatsHelper.getUsageForWindow(context, startMs, endMs)
        val totalMs = records.sumOf { it.durationMs }
        days.add(
          mapOf(
            "dayOffset" to offset,
            "startMs" to startMs.toDouble(),
            "endMs" to endMs.toDouble(),
            "totalMs" to totalMs.toDouble(),
            "totalMinutes" to (totalMs / 60_000.0),
            "appCount" to records.size
          )
        )
      }
      days
    }

    AsyncFunction("syncAppLimits") { limitsJson: String, resetHour: Int, resetMinute: Int ->
      FocusMatePrefs.saveAppLimits(context, limitsJson, resetHour, resetMinute)
      true
    }

    AsyncFunction("syncBatteryConfig") { configJson: String ->
      FocusMatePrefs.saveBatteryConfig(context, configJson)
      true
    }

    AsyncFunction("setTemporaryOverride") { packageName: String, durationMinutes: Int ->
      FocusMatePrefs.setTemporaryOverride(context, packageName, durationMinutes)
      true
    }

    AsyncFunction("clearOverride") { packageName: String ->
      FocusMatePrefs.clearOverride(context, packageName)
      true
    }

    AsyncFunction("getPendingViolationsJson") {
      FocusMatePrefs.getPendingViolationsJson(context)
    }

    AsyncFunction("clearPendingViolations") {
      FocusMatePrefs.clearPendingViolations(context)
      true
    }

    AsyncFunction("getPendingBatteryAlertsJson") {
      FocusMatePrefs.getPendingBatteryAlertsJson(context)
    }

    AsyncFunction("clearPendingBatteryAlerts") {
      FocusMatePrefs.clearPendingBatteryAlerts(context)
      true
    }

    AsyncFunction("getBatteryInfo") {
      BatteryMonitorService.readStickyBatteryInfo(context)
    }

    AsyncFunction("startBatteryMonitoring") {
      BatteryMonitorService.start(context)
      true
    }

    AsyncFunction("stopBatteryMonitoring") {
      BatteryMonitorService.stop(context)
      true
    }

    AsyncFunction("isBatteryMonitoringRunning") {
      BatteryMonitorService.isRunning
    }

    AsyncFunction("testBatteryAlert") { threshold: Int ->
      val config = FocusMatePrefs.getBatteryConfig(context)
      val message = config.messageTemplate.replace("{percent}", threshold.toString())
      if (config.notificationEnabled) {
        BatteryAlertHelper.showBatteryAlertNotification(
          context = context,
          percent = threshold,
          threshold = threshold,
          message = message,
          lockScreenVisible = config.lockScreenVisible
        )
      }
      if (config.vibrationEnabled) {
        BatteryAlertHelper.vibrate(context)
      }
      if (config.voiceEnabled) {
        BatteryAlertHelper.speak(context, message, config.speechRate, config.speechPitch)
      }
      FocusMatePrefs.appendPendingBatteryAlert(
        context = context,
        percent = threshold,
        threshold = threshold,
        spokeVoice = config.voiceEnabled,
        vibrated = config.vibrationEnabled,
        notified = config.notificationEnabled
      )
      true
    }

    AsyncFunction("speakText") { text: String, rate: Double, pitch: Double ->
      BatteryAlertHelper.speak(context, text, rate.toFloat(), pitch.toFloat())
      true
    }

    AsyncFunction("stopSpeaking") {
      BatteryAlertHelper.stopSpeaking()
      true
    }

    AsyncFunction("vibrate") { pattern: List<Double> ->
      BatteryAlertHelper.vibrate(context, pattern.map { it.toLong().coerceAtLeast(0L) }.toLongArray())
      true
    }

    AsyncFunction("showBlockingPreview") { appName: String, usedMinutes: Int, limitMinutes: Int ->
      val intent = Intent(context, BlockingActivity::class.java).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        putExtra(BlockingActivity.EXTRA_PACKAGE_NAME, "")
        putExtra(BlockingActivity.EXTRA_APP_NAME, appName)
        putExtra(BlockingActivity.EXTRA_USED_MINUTES, usedMinutes)
        putExtra(BlockingActivity.EXTRA_LIMIT_MINUTES, limitMinutes)
        putExtra(BlockingActivity.EXTRA_RESET_TIME, FocusMatePrefs.getNextResetTimeLabel(context))
      }
      context.startActivity(intent)
      true
    }
  }

  private fun buildPermissionStatus(): Map<String, Any> {
    val hasUsageAccess = UsageStatsHelper.hasUsageAccess(context)
    val hasAccessibility = isAccessibilityServiceEnabled()
    val hasNotifications = isNotificationsEnabled()
    val ignoringBatteryOpt = isIgnoringBatteryOptimizations()
    return mapOf(
      "hasUsageAccess" to hasUsageAccess,
      "hasAccessibility" to hasAccessibility,
      "hasNotificationPermission" to hasNotifications,
      "isBatteryOptimizationIgnored" to ignoringBatteryOpt,
      "isBatteryServiceRunning" to BatteryMonitorService.isRunning,
      "androidSdkInt" to Build.VERSION.SDK_INT
    )
  }

  private fun isAccessibilityServiceEnabled(): Boolean {
    if (FocusMateAccessibilityService.isConnected) return true
    return try {
      val am = context.getSystemService(Context.ACCESSIBILITY_SERVICE) as? AccessibilityManager
        ?: return false
      val enabledServices = am.getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK)
      val expectedClass = FocusMateAccessibilityService::class.java.name
      if (enabledServices.any {
          it.resolveInfo?.serviceInfo?.packageName == context.packageName &&
            it.resolveInfo?.serviceInfo?.name == expectedClass
        }
      ) {
        return true
      }
      val setting = Settings.Secure.getString(
        context.contentResolver,
        Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
      ) ?: return false
      setting.contains("${context.packageName}/$expectedClass") ||
        setting.contains("${context.packageName}/.FocusMateAccessibilityService")
    } catch (_: Exception) {
      false
    }
  }

  private fun isNotificationsEnabled(): Boolean {
    return try {
      val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
      val channelEnabled = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
        nm?.areNotificationsEnabled() ?: true
      } else {
        true
      }
      val runtimeGranted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) ==
          PackageManager.PERMISSION_GRANTED
      } else {
        true
      }
      channelEnabled && runtimeGranted
    } catch (_: Exception) {
      false
    }
  }

  private fun isIgnoringBatteryOptimizations(): Boolean {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      val pm = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
      pm?.isIgnoringBatteryOptimizations(context.packageName) ?: false
    } else {
      true
    }
  }

  private fun openSettingsIntent(intent: Intent): Boolean {
    return try {
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
      true
    } catch (_: Exception) {
      false
    }
  }
}
