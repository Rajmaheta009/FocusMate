package com.focusmate.android

import android.app.NotificationManager
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.os.BatteryManager
import android.os.Build
import android.os.IBinder

/**
 * Foreground service that listens to real Android battery broadcasts
 * (ACTION_BATTERY_CHANGED, ACTION_POWER_CONNECTED, ACTION_POWER_DISCONNECTED)
 * even when the FocusMate UI is closed.
 *
 * Uses duplicate prevention and charging hysteresis reset so users get
 * reliable low-battery notifications, TextToSpeech announcements, and vibration
 * without repeated spam.
 */
class BatteryMonitorService : Service() {
  companion object {
    @Volatile
    var isRunning: Boolean = false
      private set

    fun start(context: Context) {
      val appCtx = context.applicationContext
      FocusMatePrefs.setBatteryServiceEnabled(appCtx, true)
      val intent = Intent(appCtx, BatteryMonitorService::class.java)
      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          appCtx.startForegroundService(intent)
        } else {
          appCtx.startService(intent)
        }
      } catch (_: Exception) {
      }
    }

    fun stop(context: Context) {
      val appCtx = context.applicationContext
      FocusMatePrefs.setBatteryServiceEnabled(appCtx, false)
      try {
        appCtx.stopService(Intent(appCtx, BatteryMonitorService::class.java))
      } catch (_: Exception) {
      }
    }

    fun readStickyBatteryInfo(context: Context): Map<String, Any?> {
      val filter = IntentFilter(Intent.ACTION_BATTERY_CHANGED)
      val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        context.applicationContext.registerReceiver(null, filter, Context.RECEIVER_NOT_EXPORTED)
      } else {
        context.applicationContext.registerReceiver(null, filter)
      }
      if (intent == null) {
        return mapOf(
          "percent" to -1,
          "isCharging" to false,
          "chargingType" to "none",
          "temperatureC" to 0.0,
          "voltageMv" to 0,
          "health" to "unknown",
          "technology" to "Unknown"
        )
      }
      val level = intent.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
      val scale = intent.getIntExtra(BatteryManager.EXTRA_SCALE, 100)
      val percent = if (level >= 0 && scale > 0) ((level * 100f) / scale).toInt().coerceIn(0, 100) else -1
      val status = intent.getIntExtra(BatteryManager.EXTRA_STATUS, BatteryManager.BATTERY_STATUS_UNKNOWN)
      val isCharging = status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL
      val plugged = intent.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0)
      val chargingType = when (plugged) {
        BatteryManager.BATTERY_PLUGGED_AC -> "ac"
        BatteryManager.BATTERY_PLUGGED_USB -> "usb"
        BatteryManager.BATTERY_PLUGGED_WIRELESS -> "wireless"
        else -> "none"
      }
      val tempTenths = intent.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0)
      val voltageMv = intent.getIntExtra(BatteryManager.EXTRA_VOLTAGE, 0)
      val healthCode = intent.getIntExtra(BatteryManager.EXTRA_HEALTH, BatteryManager.BATTERY_HEALTH_UNKNOWN)
      val health = when (healthCode) {
        BatteryManager.BATTERY_HEALTH_GOOD -> "good"
        BatteryManager.BATTERY_HEALTH_OVERHEAT -> "overheat"
        BatteryManager.BATTERY_HEALTH_DEAD -> "dead"
        BatteryManager.BATTERY_HEALTH_OVER_VOLTAGE -> "over_voltage"
        BatteryManager.BATTERY_HEALTH_COLD -> "cold"
        else -> "unknown"
      }
      val technology = intent.getStringExtra(BatteryManager.EXTRA_TECHNOLOGY) ?: "Li-ion"

      return mapOf(
        "percent" to percent,
        "isCharging" to isCharging,
        "chargingType" to chargingType,
        "temperatureC" to (tempTenths / 10.0),
        "voltageMv" to voltageMv,
        "health" to health,
        "technology" to technology
      )
    }
  }

  private var receiverRegistered = false
  private val batteryReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      when (intent.action) {
        Intent.ACTION_BATTERY_CHANGED,
        Intent.ACTION_POWER_CONNECTED,
        Intent.ACTION_POWER_DISCONNECTED -> {
          handleBatteryUpdate(intent)
        }
      }
    }
  }

  override fun onCreate() {
    super.onCreate()
    isRunning = true
    BatteryAlertHelper.ensureNotificationChannels(this)

    val initialInfo = readStickyBatteryInfo(this)
    val pct = initialInfo["percent"] as? Int ?: -1
    val charging = initialInfo["isCharging"] as? Boolean ?: false
    val notification = BatteryAlertHelper.buildServiceNotification(this, pct, charging)

    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        startForeground(
          BatteryAlertHelper.SERVICE_NOTIFICATION_ID,
          notification,
          ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
        )
      } else {
        startForeground(BatteryAlertHelper.SERVICE_NOTIFICATION_ID, notification)
      }
    } catch (_: Exception) {
      startForeground(BatteryAlertHelper.SERVICE_NOTIFICATION_ID, notification)
    }

    registerBatteryReceiver()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (!receiverRegistered) {
      registerBatteryReceiver()
    }
    return START_STICKY
  }

  override fun onDestroy() {
    super.onDestroy()
    isRunning = false
    if (receiverRegistered) {
      try {
        unregisterReceiver(batteryReceiver)
      } catch (_: Exception) {
      }
      receiverRegistered = false
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  private fun registerBatteryReceiver() {
    if (receiverRegistered) return
    val filter = IntentFilter().apply {
      addAction(Intent.ACTION_BATTERY_CHANGED)
      addAction(Intent.ACTION_POWER_CONNECTED)
      addAction(Intent.ACTION_POWER_DISCONNECTED)
    }
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        registerReceiver(batteryReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
      } else {
        registerReceiver(batteryReceiver, filter)
      }
      receiverRegistered = true
    } catch (_: Exception) {
    }
  }

  private fun handleBatteryUpdate(intent: Intent) {
    val info = readStickyBatteryInfo(this)
    val percent = info["percent"] as? Int ?: -1
    val isCharging = info["isCharging"] as? Boolean ?: false
    if (percent < 0) return

    FocusMatePrefs.setLastBatteryState(this, percent, isCharging)

    // Update persistent foreground status notification
    try {
      val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
      nm?.notify(
        BatteryAlertHelper.SERVICE_NOTIFICATION_ID,
        BatteryAlertHelper.buildServiceNotification(this, percent, isCharging)
      )
    } catch (_: Exception) {
    }

    val config = FocusMatePrefs.getBatteryConfig(this)
    if (!config.enabled) return

    val fired = FocusMatePrefs.getFiredThresholds(this).toMutableSet()

    // Reset fired alert flags when battery recovers above threshold + hysteresis delta
    var firedChanged = false
    val toReset = fired.filter { threshold -> percent >= (threshold + config.resetDelta) }
    if (toReset.isNotEmpty()) {
      fired.removeAll(toReset.toSet())
      firedChanged = true
    }

    // Do not fire low-battery warnings while charger is connected
    if (!isCharging) {
      val sortedThresholds = config.thresholds.sortedDescending()
      // Find the lowest crossed threshold that has not yet been alerted
      val crossedNotFired = sortedThresholds.filter { percent <= it && !fired.contains(it) }
      if (crossedNotFired.isNotEmpty()) {
        // Trigger the most urgent newly crossed threshold and mark all higher crossed thresholds as fired
        val targetThreshold = crossedNotFired.minOrNull() ?: crossedNotFired.first()
        fired.addAll(crossedNotFired)
        firedChanged = true

        val message = config.messageTemplate.replace("{percent}", percent.toString())
        if (config.notificationEnabled) {
          BatteryAlertHelper.showBatteryAlertNotification(
            context = this,
            percent = percent,
            threshold = targetThreshold,
            message = message,
            lockScreenVisible = config.lockScreenVisible
          )
        }
        if (config.vibrationEnabled) {
          val pattern = if (targetThreshold <= 10) {
            longArrayOf(0, 400, 120, 400, 120, 600)
          } else {
            longArrayOf(0, 300, 140, 300)
          }
          BatteryAlertHelper.vibrate(this, pattern)
        }
        if (config.voiceEnabled) {
          BatteryAlertHelper.speak(this, message, config.speechRate, config.speechPitch)
        }

        FocusMatePrefs.appendPendingBatteryAlert(
          context = this,
          percent = percent,
          threshold = targetThreshold,
          spokeVoice = config.voiceEnabled,
          vibrated = config.vibrationEnabled,
          notified = config.notificationEnabled
        )
        FocusMateModule.emitBatteryAlert(percent, targetThreshold)
      }
    }

    if (firedChanged) {
      FocusMatePrefs.saveFiredThresholds(this, fired)
    }
    FocusMateModule.emitBatteryInfo(info)
  }
}
