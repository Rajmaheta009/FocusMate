package com.focusmate.android

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

data class AppLimitRule(
  val packageName: String,
  val appName: String,
  val limitMinutes: Int,
  val enabled: Boolean,
  val warnAtFiveMinutes: Boolean
)

data class BatteryConfig(
  val enabled: Boolean = true,
  val thresholds: List<Int> = listOf(20, 15, 10),
  val voiceEnabled: Boolean = true,
  val vibrationEnabled: Boolean = true,
  val notificationEnabled: Boolean = true,
  val speechRate: Float = 0.95f,
  val speechPitch: Float = 1.0f,
  val messageTemplate: String = "Attention! Your phone battery is now at {percent} percent. Please connect your charger.",
  val resetDelta: Int = 5,
  val lockScreenVisible: Boolean = true
)

/**
 * Thread-safe SharedPreferences store shared between React Native (FocusMateModule),
 * FocusMateAccessibilityService, BatteryMonitorService, and BlockingActivity.
 */
object FocusMatePrefs {
  private const val PREFS_NAME = "focusmate_native_prefs"

  private const val KEY_APP_LIMITS = "app_limits_json"
  private const val KEY_RESET_HOUR = "reset_hour"
  private const val KEY_RESET_MINUTE = "reset_minute"
  private const val KEY_BATTERY_CONFIG = "battery_config_json"
  private const val KEY_BATTERY_SERVICE_ENABLED = "battery_service_enabled"
  private const val KEY_FIRED_THRESHOLDS = "fired_battery_thresholds"
  private const val KEY_OVERRIDES = "temp_overrides_json"
  private const val KEY_WARNED_5MIN = "warned_5min_json"
  private const val KEY_WARNED_REACHED = "warned_reached_json"
  private const val KEY_PENDING_VIOLATIONS = "pending_violations_json"
  private const val KEY_PENDING_BATTERY_ALERTS = "pending_battery_alerts_json"
  private const val KEY_LAST_CYCLE_KEY = "last_cycle_key"
  private const val KEY_LAST_BATTERY_PERCENT = "last_battery_percent"
  private const val KEY_LAST_BATTERY_CHARGING = "last_battery_charging"

  private fun prefs(context: Context): SharedPreferences =
    context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

  /**
   * Returns the start and end epoch millis for the current usage cycle
   * based on the user's configured daily reset time (hour:minute).
   */
  fun getCycleWindow(context: Context, dayOffset: Int = 0): Pair<Long, Long> {
    val (hour, minute) = getResetTime(context)
    val now = Calendar.getInstance()
    val start = Calendar.getInstance().apply {
      set(Calendar.HOUR_OF_DAY, hour)
      set(Calendar.MINUTE, minute)
      set(Calendar.SECOND, 0)
      set(Calendar.MILLISECOND, 0)
    }
    if (now.before(start)) {
      start.add(Calendar.DAY_OF_YEAR, -1)
    }
    if (dayOffset != 0) {
      start.add(Calendar.DAY_OF_YEAR, dayOffset)
    }
    val end = (start.clone() as Calendar).apply {
      add(Calendar.DAY_OF_YEAR, 1)
    }
    return Pair(start.timeInMillis, end.timeInMillis)
  }

  fun getCycleKey(context: Context): String {
    val (startMs, _) = getCycleWindow(context, 0)
    val fmt = SimpleDateFormat("yyyy-MM-dd_HH:mm", Locale.US)
    return fmt.format(Date(startMs))
  }

  fun getNextResetTimeLabel(context: Context): String {
    val (_, endMs) = getCycleWindow(context, 0)
    val fmt = SimpleDateFormat("h:mm a", Locale.getDefault())
    return fmt.format(Date(endMs))
  }

  fun getResetTime(context: Context): Pair<Int, Int> {
    val p = prefs(context)
    return Pair(p.getInt(KEY_RESET_HOUR, 0), p.getInt(KEY_RESET_MINUTE, 0))
  }

  fun saveAppLimits(context: Context, limitsJson: String, resetHour: Int, resetMinute: Int) {
    val p = prefs(context)
    val editor = p.edit()
      .putString(KEY_APP_LIMITS, limitsJson)
      .putInt(KEY_RESET_HOUR, resetHour.coerceIn(0, 23))
      .putInt(KEY_RESET_MINUTE, resetMinute.coerceIn(0, 59))
    editor.apply()
    ensureCurrentCycle(context)
  }

  fun getAppLimits(context: Context): Map<String, AppLimitRule> {
    val raw = prefs(context).getString(KEY_APP_LIMITS, "[]") ?: "[]"
    val map = mutableMapOf<String, AppLimitRule>()
    try {
      val arr = JSONArray(raw)
      for (i in 0 until arr.length()) {
        val obj = arr.optJSONObject(i) ?: continue
        val pkg = obj.optString("packageName", "").trim()
        if (pkg.isEmpty()) continue
        map[pkg] = AppLimitRule(
          packageName = pkg,
          appName = obj.optString("appName", pkg),
          limitMinutes = obj.optInt("limitMinutes", 60).coerceAtLeast(1),
          enabled = obj.optBoolean("enabled", false),
          warnAtFiveMinutes = obj.optBoolean("warnAtFiveMinutes", true)
        )
      }
    } catch (_: Exception) {
    }
    return map
  }

  fun ensureCurrentCycle(context: Context) {
    val p = prefs(context)
    val currentKey = getCycleKey(context)
    val savedKey = p.getString(KEY_LAST_CYCLE_KEY, null)
    if (savedKey != currentKey) {
      p.edit()
        .putString(KEY_LAST_CYCLE_KEY, currentKey)
        .putString(KEY_WARNED_5MIN, "[]")
        .putString(KEY_WARNED_REACHED, "[]")
        .putString(KEY_OVERRIDES, "{}")
        .apply()
    }
  }

  fun hasWarned5Min(context: Context, packageName: String): Boolean {
    ensureCurrentCycle(context)
    return getStringSetFromJson(context, KEY_WARNED_5MIN).contains(packageName)
  }

  fun markWarned5Min(context: Context, packageName: String) {
    ensureCurrentCycle(context)
    val set = getStringSetFromJson(context, KEY_WARNED_5MIN).toMutableSet()
    set.add(packageName)
    saveStringSetAsJson(context, KEY_WARNED_5MIN, set)
  }

  fun hasWarnedReached(context: Context, packageName: String): Boolean {
    ensureCurrentCycle(context)
    return getStringSetFromJson(context, KEY_WARNED_REACHED).contains(packageName)
  }

  fun markWarnedReached(context: Context, packageName: String) {
    ensureCurrentCycle(context)
    val set = getStringSetFromJson(context, KEY_WARNED_REACHED).toMutableSet()
    set.add(packageName)
    saveStringSetAsJson(context, KEY_WARNED_REACHED, set)
  }

  fun setTemporaryOverride(context: Context, packageName: String, durationMinutes: Int) {
    ensureCurrentCycle(context)
    val raw = prefs(context).getString(KEY_OVERRIDES, "{}") ?: "{}"
    val obj = try {
      JSONObject(raw)
    } catch (_: Exception) {
      JSONObject()
    }
    val expiry = System.currentTimeMillis() + durationMinutes.coerceAtLeast(1) * 60_000L
    obj.put(packageName, expiry)
    prefs(context).edit().putString(KEY_OVERRIDES, obj.toString()).apply()
  }

  fun clearOverride(context: Context, packageName: String) {
    val raw = prefs(context).getString(KEY_OVERRIDES, "{}") ?: "{}"
    val obj = try {
      JSONObject(raw)
    } catch (_: Exception) {
      return
    }
    obj.remove(packageName)
    prefs(context).edit().putString(KEY_OVERRIDES, obj.toString()).apply()
  }

  fun isOverrideActive(context: Context, packageName: String): Boolean {
    ensureCurrentCycle(context)
    val raw = prefs(context).getString(KEY_OVERRIDES, "{}") ?: "{}"
    val obj = try {
      JSONObject(raw)
    } catch (_: Exception) {
      return false
    }
    val expiry = obj.optLong(packageName, 0L)
    if (expiry <= 0L) return false
    if (System.currentTimeMillis() > expiry) {
      obj.remove(packageName)
      prefs(context).edit().putString(KEY_OVERRIDES, obj.toString()).apply()
      return false
    }
    return true
  }

  fun saveBatteryConfig(context: Context, configJson: String) {
    prefs(context).edit().putString(KEY_BATTERY_CONFIG, configJson).apply()
  }

  fun getBatteryConfig(context: Context): BatteryConfig {
    val raw = prefs(context).getString(KEY_BATTERY_CONFIG, null) ?: return BatteryConfig()
    return try {
      val obj = JSONObject(raw)
      val thresholdsArr = obj.optJSONArray("thresholds")
      val list = mutableListOf<Int>()
      if (thresholdsArr != null) {
        for (i in 0 until thresholdsArr.length()) {
          val v = thresholdsArr.optInt(i, -1)
          if (v in 1..99) list.add(v)
        }
      }
      val finalList = if (list.isEmpty()) listOf(20, 15, 10) else list.distinct().sortedDescending()
      BatteryConfig(
        enabled = obj.optBoolean("enabled", true),
        thresholds = finalList,
        voiceEnabled = obj.optBoolean("voiceEnabled", true),
        vibrationEnabled = obj.optBoolean("vibrationEnabled", true),
        notificationEnabled = obj.optBoolean("notificationEnabled", true),
        speechRate = obj.optDouble("speechRate", 0.95).toFloat().coerceIn(0.5f, 1.8f),
        speechPitch = obj.optDouble("speechPitch", 1.0).toFloat().coerceIn(0.6f, 1.6f),
        messageTemplate = obj.optString(
          "messageTemplate",
          "Attention! Your phone battery is now at {percent} percent. Please connect your charger."
        ),
        resetDelta = obj.optInt("resetDelta", 5).coerceIn(2, 20),
        lockScreenVisible = obj.optBoolean("lockScreenVisible", true)
      )
    } catch (_: Exception) {
      BatteryConfig()
    }
  }

  fun setBatteryServiceEnabled(context: Context, enabled: Boolean) {
    prefs(context).edit().putBoolean(KEY_BATTERY_SERVICE_ENABLED, enabled).apply()
  }

  fun isBatteryServiceEnabled(context: Context): Boolean =
    prefs(context).getBoolean(KEY_BATTERY_SERVICE_ENABLED, true)

  fun getFiredThresholds(context: Context): Set<Int> {
    val raw = prefs(context).getString(KEY_FIRED_THRESHOLDS, "[]") ?: "[]"
    val out = mutableSetOf<Int>()
    try {
      val arr = JSONArray(raw)
      for (i in 0 until arr.length()) {
        out.add(arr.optInt(i))
      }
    } catch (_: Exception) {
    }
    return out
  }

  fun saveFiredThresholds(context: Context, thresholds: Set<Int>) {
    val arr = JSONArray()
    thresholds.forEach { arr.put(it) }
    prefs(context).edit().putString(KEY_FIRED_THRESHOLDS, arr.toString()).apply()
  }

  fun setLastBatteryState(context: Context, percent: Int, isCharging: Boolean) {
    prefs(context).edit()
      .putInt(KEY_LAST_BATTERY_PERCENT, percent)
      .putBoolean(KEY_LAST_BATTERY_CHARGING, isCharging)
      .apply()
  }

  fun getLastBatteryPercent(context: Context): Int =
    prefs(context).getInt(KEY_LAST_BATTERY_PERCENT, -1)

  fun appendPendingViolation(
    context: Context,
    packageName: String,
    appName: String,
    usedMinutes: Int,
    limitMinutes: Int,
    action: String
  ) {
    val arr = readJsonArray(context, KEY_PENDING_VIOLATIONS)
    val item = JSONObject().apply {
      put("id", "${System.currentTimeMillis()}_${packageName}")
      put("packageName", packageName)
      put("appName", appName)
      put("usedMinutes", usedMinutes)
      put("limitMinutes", limitMinutes)
      put("action", action)
      put("timestamp", System.currentTimeMillis())
    }
    arr.put(item)
    // Cap queue size at 200 to stay lightweight
    val trimmed = trimArray(arr, 200)
    prefs(context).edit().putString(KEY_PENDING_VIOLATIONS, trimmed.toString()).apply()
  }

  fun getPendingViolationsJson(context: Context): String =
    prefs(context).getString(KEY_PENDING_VIOLATIONS, "[]") ?: "[]"

  fun clearPendingViolations(context: Context) {
    prefs(context).edit().putString(KEY_PENDING_VIOLATIONS, "[]").apply()
  }

  fun appendPendingBatteryAlert(
    context: Context,
    percent: Int,
    threshold: Int,
    spokeVoice: Boolean,
    vibrated: Boolean,
    notified: Boolean
  ) {
    val arr = readJsonArray(context, KEY_PENDING_BATTERY_ALERTS)
    val item = JSONObject().apply {
      put("id", "${System.currentTimeMillis()}_bat_${threshold}")
      put("batteryPercent", percent)
      put("threshold", threshold)
      put("spokeVoice", spokeVoice)
      put("vibrated", vibrated)
      put("notified", notified)
      put("timestamp", System.currentTimeMillis())
    }
    arr.put(item)
    val trimmed = trimArray(arr, 200)
    prefs(context).edit().putString(KEY_PENDING_BATTERY_ALERTS, trimmed.toString()).apply()
  }

  fun getPendingBatteryAlertsJson(context: Context): String =
    prefs(context).getString(KEY_PENDING_BATTERY_ALERTS, "[]") ?: "[]"

  fun clearPendingBatteryAlerts(context: Context) {
    prefs(context).edit().putString(KEY_PENDING_BATTERY_ALERTS, "[]").apply()
  }

  private fun readJsonArray(context: Context, key: String): JSONArray {
    val raw = prefs(context).getString(key, "[]") ?: "[]"
    return try {
      JSONArray(raw)
    } catch (_: Exception) {
      JSONArray()
    }
  }

  private fun trimArray(arr: JSONArray, maxSize: Int): JSONArray {
    if (arr.length() <= maxSize) return arr
    val out = JSONArray()
    for (i in (arr.length() - maxSize) until arr.length()) {
      out.put(arr.get(i))
    }
    return out
  }

  private fun getStringSetFromJson(context: Context, key: String): Set<String> {
    val arr = readJsonArray(context, key)
    val set = mutableSetOf<String>()
    for (i in 0 until arr.length()) {
      val s = arr.optString(i, "")
      if (s.isNotEmpty()) set.add(s)
    }
    return set
  }

  private fun saveStringSetAsJson(context: Context, key: String, set: Set<String>) {
    val arr = JSONArray()
    set.forEach { arr.put(it) }
    prefs(context).edit().putString(key, arr.toString()).apply()
  }
}
