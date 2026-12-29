package com.focusmate.android

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.os.Build
import android.os.Process
import android.util.Base64
import android.util.LruCache
import java.io.ByteArrayOutputStream

data class InstalledAppRecord(
  val packageName: String,
  val appName: String,
  val isSystemApp: Boolean,
  val category: Int,
  val iconBase64: String?
)

data class AppUsageRecord(
  val packageName: String,
  val appName: String,
  val durationMs: Long,
  val lastTimeUsedMs: Long,
  val launchCount: Int
)

/**
 * Real Android UsageStatsManager and PackageManager helper.
 * Uses queryEvents() for accurate foreground session calculation within
 * the user's configured reset window, with queryUsageStats() fallback.
 */
object UsageStatsHelper {
  private val iconCache = LruCache<String, String>(120)

  fun hasUsageAccess(context: Context): Boolean {
    return try {
      val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as? AppOpsManager ?: return false
      val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        appOps.unsafeCheckOpNoThrow(
          AppOpsManager.OPSTR_GET_USAGE_STATS,
          Process.myUid(),
          context.packageName
        )
      } else {
        @Suppress("DEPRECATION")
        appOps.checkOpNoThrow(
          AppOpsManager.OPSTR_GET_USAGE_STATS,
          Process.myUid(),
          context.packageName
        )
      }
      if (mode == AppOpsManager.MODE_DEFAULT) {
        context.checkCallingOrSelfPermission(android.Manifest.permission.PACKAGE_USAGE_STATS) ==
          PackageManager.PERMISSION_GRANTED
      } else {
        mode == AppOpsManager.MODE_ALLOWED
      }
    } catch (_: Exception) {
      false
    }
  }

  fun getInstalledLaunchableApps(context: Context, includeIcons: Boolean = true): List<InstalledAppRecord> {
    val pm = context.packageManager
    val launcherIntent = Intent(Intent.ACTION_MAIN, null).apply {
      addCategory(Intent.CATEGORY_LAUNCHER)
    }
    val resolveInfos = try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        pm.queryIntentActivities(launcherIntent, PackageManager.ResolveInfoFlags.of(0))
      } else {
        @Suppress("DEPRECATION")
        pm.queryIntentActivities(launcherIntent, 0)
      }
    } catch (_: Exception) {
      emptyList()
    }

    val seen = mutableSetOf<String>()
    val result = mutableListOf<InstalledAppRecord>()
    val selfPkg = context.packageName

    for (info in resolveInfos) {
      val pkg = info.activityInfo?.packageName ?: continue
      if (pkg == selfPkg || !seen.add(pkg)) continue

      val appInfo = try {
        pm.getApplicationInfo(pkg, 0)
      } catch (_: Exception) {
        info.activityInfo?.applicationInfo
      } ?: continue

      val label = try {
        pm.getApplicationLabel(appInfo).toString()
      } catch (_: Exception) {
        pkg
      }

      val isSystem = (appInfo.flags and ApplicationInfo.FLAG_SYSTEM) != 0 &&
        (appInfo.flags and ApplicationInfo.FLAG_UPDATED_SYSTEM_APP) == 0

      val category = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        appInfo.category
      } else {
        -1
      }

      val icon = if (includeIcons) getAppIconBase64(pm, pkg, appInfo) else null

      result.add(
        InstalledAppRecord(
          packageName = pkg,
          appName = label,
          isSystemApp = isSystem,
          category = category,
          iconBase64 = icon
        )
      )
    }

    return result.sortedBy { it.appName.lowercase() }
  }

  fun getLaunchablePackageSet(context: Context): Set<String> {
    val pm = context.packageManager
    val launcherIntent = Intent(Intent.ACTION_MAIN, null).apply {
      addCategory(Intent.CATEGORY_LAUNCHER)
    }
    val infos = try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        pm.queryIntentActivities(launcherIntent, PackageManager.ResolveInfoFlags.of(0))
      } else {
        @Suppress("DEPRECATION")
        pm.queryIntentActivities(launcherIntent, 0)
      }
    } catch (_: Exception) {
      emptyList()
    }
    val set = mutableSetOf<String>()
    for (info in infos) {
      val pkg = info.activityInfo?.packageName ?: continue
      set.add(pkg)
    }
    return set
  }

  fun getAppLabel(context: Context, packageName: String): String {
    return try {
      val pm = context.packageManager
      val info = pm.getApplicationInfo(packageName, 0)
      pm.getApplicationLabel(info).toString()
    } catch (_: Exception) {
      packageName
    }
  }

  fun getUsageForWindow(
    context: Context,
    startMs: Long,
    endMs: Long
  ): List<AppUsageRecord> {
    if (!hasUsageAccess(context)) return emptyList()

    val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager
      ?: return emptyList()

    val now = System.currentTimeMillis()
    val effectiveEnd = minOf(endMs, now)
    if (effectiveEnd <= startMs) return emptyList()

    val launchable = getLaunchablePackageSet(context)
    val selfPkg = context.packageName

    val durationMap = mutableMapOf<String, Long>()
    val lastUsedMap = mutableMapOf<String, Long>()
    val launchCountMap = mutableMapOf<String, Int>()
    val openSessionStart = mutableMapOf<String, Long>()

    var hasEvents = false
    try {
      val events = usm.queryEvents(startMs, effectiveEnd)
      val event = UsageEvents.Event()
      while (events.hasNextEvent()) {
        events.getNextEvent(event)
        val pkg = event.packageName ?: continue
        if (pkg == selfPkg) continue
        hasEvents = true

        val type = event.eventType
        val isResume = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          type == UsageEvents.Event.ACTIVITY_RESUMED
        } else {
          @Suppress("DEPRECATION")
          type == UsageEvents.Event.MOVE_TO_FOREGROUND
        }
        val isPause = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          type == UsageEvents.Event.ACTIVITY_PAUSED || type == UsageEvents.Event.ACTIVITY_STOPPED
        } else {
          @Suppress("DEPRECATION")
          type == UsageEvents.Event.MOVE_TO_BACKGROUND
        }

        if (isResume) {
          // Track only one open session per package to avoid double counting multiple activities
          if (!openSessionStart.containsKey(pkg)) {
            openSessionStart[pkg] = event.timeStamp
            launchCountMap[pkg] = (launchCountMap[pkg] ?: 0) + 1
          }
          if (event.timeStamp > (lastUsedMap[pkg] ?: 0L)) {
            lastUsedMap[pkg] = event.timeStamp
          }
        } else if (isPause) {
          val startedAt = openSessionStart.remove(pkg)
          if (startedAt != null && event.timeStamp > startedAt) {
            val delta = event.timeStamp - startedAt
            // Ignore unrealistic single-session artifacts > 12h
            if (delta in 1L..43_200_000L) {
              durationMap[pkg] = (durationMap[pkg] ?: 0L) + delta
            }
          }
          if (event.timeStamp > (lastUsedMap[pkg] ?: 0L)) {
            lastUsedMap[pkg] = event.timeStamp
          }
        }
      }

      // Close any currently foregrounded session up to effectiveEnd (only when querying live today)
      if (effectiveEnd == now) {
        for ((pkg, startedAt) in openSessionStart) {
          if (effectiveEnd > startedAt) {
            val delta = effectiveEnd - startedAt
            if (delta in 1L..14_400_000L) {
              durationMap[pkg] = (durationMap[pkg] ?: 0L) + delta
            }
          }
        }
      }
    } catch (_: Exception) {
    }

    // Fallback to queryUsageStats if event log was empty for older days
    if (!hasEvents || durationMap.isEmpty()) {
      try {
        val stats = usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, startMs, effectiveEnd)
        if (stats != null) {
          for (s in stats) {
            val pkg = s.packageName ?: continue
            if (pkg == selfPkg || s.totalTimeInForeground <= 0L) continue
            durationMap[pkg] = maxOf(durationMap[pkg] ?: 0L, s.totalTimeInForeground)
            lastUsedMap[pkg] = maxOf(lastUsedMap[pkg] ?: 0L, s.lastTimeUsed)
          }
        }
      } catch (_: Exception) {
      }
    }

    val records = mutableListOf<AppUsageRecord>()
    for ((pkg, duration) in durationMap) {
      if (duration < 1_000L) continue
      if (launchable.isNotEmpty() && !launchable.contains(pkg)) continue
      records.add(
        AppUsageRecord(
          packageName = pkg,
          appName = getAppLabel(context, pkg),
          durationMs = duration,
          lastTimeUsedMs = lastUsedMap[pkg] ?: 0L,
          launchCount = launchCountMap[pkg] ?: 0
        )
      )
    }

    return records.sortedByDescending { it.durationMs }
  }

  fun getPackageUsageTodayMs(context: Context, packageName: String): Long {
    if (!hasUsageAccess(context)) return 0L
    val (startMs, endMs) = FocusMatePrefs.getCycleWindow(context, 0)
    val records = getUsageForWindow(context, startMs, endMs)
    return records.firstOrNull { it.packageName == packageName }?.durationMs ?: 0L
  }

  private fun getAppIconBase64(
    pm: PackageManager,
    packageName: String,
    appInfo: ApplicationInfo
  ): String? {
    iconCache.get(packageName)?.let { return it }
    return try {
      val drawable = pm.getApplicationIcon(appInfo)
      val bitmap = drawableToBitmap(drawable, 72)
      val stream = ByteArrayOutputStream()
      bitmap.compress(Bitmap.CompressFormat.PNG, 82, stream)
      val bytes = stream.toByteArray()
      val b64 = "data:image/png;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP)
      iconCache.put(packageName, b64)
      b64
    } catch (_: Exception) {
      null
    }
  }

  private fun drawableToBitmap(drawable: Drawable, sizePx: Int): Bitmap {
    if (drawable is BitmapDrawable && drawable.bitmap != null) {
      val src = drawable.bitmap
      return if (src.width == sizePx && src.height == sizePx) {
        src
      } else {
        Bitmap.createScaledBitmap(src, sizePx, sizePx, true)
      }
    }
    val bitmap = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    drawable.setBounds(0, 0, canvas.width, canvas.height)
    drawable.draw(canvas)
    return bitmap
  }
}
