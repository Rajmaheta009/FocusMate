package com.focusmate.android

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.speech.tts.TextToSpeech
import java.util.Locale

/**
 * Shared notification channel setup, lock-screen-visible alerts,
 * native Android TextToSpeech, and vibration helper.
 */
object BatteryAlertHelper {
  const val CHANNEL_BATTERY_SERVICE = "focusmate_battery_service"
  const val CHANNEL_BATTERY_ALERTS = "focusmate_battery_alerts"
  const val CHANNEL_APP_LIMITS = "focusmate_app_limits"
  const val SERVICE_NOTIFICATION_ID = 4100

  private var tts: TextToSpeech? = null
  private var ttsReady = false
  private val pendingSpeech = mutableListOf<Triple<String, Float, Float>>()
  private val mainHandler = Handler(Looper.getMainLooper())

  fun ensureNotificationChannels(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return

    val serviceChannel = NotificationChannel(
      CHANNEL_BATTERY_SERVICE,
      "Battery Protection Service",
      NotificationManager.IMPORTANCE_LOW
    ).apply {
      description = "Persistent status indicator for FocusMate local battery monitoring."
      setShowBadge(false)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }

    val batteryAlertChannel = NotificationChannel(
      CHANNEL_BATTERY_ALERTS,
      "Smart Battery Alerts",
      NotificationManager.IMPORTANCE_HIGH
    ).apply {
      description = "Low, critical, and emergency battery level alerts with sound and lock-screen visibility."
      enableVibration(true)
      vibrationPattern = longArrayOf(0, 300, 150, 300, 150, 450)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }

    val appLimitsChannel = NotificationChannel(
      CHANNEL_APP_LIMITS,
      "App Limit Warnings",
      NotificationManager.IMPORTANCE_HIGH
    ).apply {
      description = "Warnings when 5 minutes remain or a configured daily app limit is reached."
      enableVibration(true)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }

    nm.createNotificationChannel(serviceChannel)
    nm.createNotificationChannel(batteryAlertChannel)
    nm.createNotificationChannel(appLimitsChannel)
  }

  fun buildServiceNotification(context: Context, percent: Int, isCharging: Boolean): Notification {
    ensureNotificationChannels(context)
    val contentIntent = createOpenAppPendingIntent(context)
    val statusText = when {
      percent < 0 -> "Monitoring battery level locally"
      isCharging -> "Battery $percent% · Charging (alerts armed)"
      else -> "Battery $percent% · Protection active"
    }
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(context, CHANNEL_BATTERY_SERVICE)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(context)
    }
    return builder
      .setContentTitle("FocusMate Battery Guard")
      .setContentText(statusText)
      .setSmallIcon(android.R.drawable.ic_lock_idle_charging)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setContentIntent(contentIntent)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .build()
  }

  fun showBatteryAlertNotification(
    context: Context,
    percent: Int,
    threshold: Int,
    message: String,
    lockScreenVisible: Boolean
  ) {
    ensureNotificationChannels(context)
    val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
    val severity = when {
      threshold <= 10 -> "Emergency Battery Warning"
      threshold <= 15 -> "Critical Battery Warning"
      else -> "Low Battery Warning"
    }
    val visibility = if (lockScreenVisible) Notification.VISIBILITY_PUBLIC else Notification.VISIBILITY_PRIVATE
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(context, CHANNEL_BATTERY_ALERTS)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(context).setPriority(Notification.PRIORITY_HIGH)
    }
    val notification = builder
      .setContentTitle("$severity · $percent%")
      .setContentText(message)
      .setStyle(Notification.BigTextStyle().bigText(message))
      .setSmallIcon(android.R.drawable.ic_dialog_alert)
      .setAutoCancel(true)
      .setContentIntent(createOpenAppPendingIntent(context))
      .setVisibility(visibility)
      .build()

    nm.notify(4200 + threshold, notification)
  }

  fun showAppLimitNotification(
    context: Context,
    title: String,
    message: String,
    notificationId: Int
  ) {
    ensureNotificationChannels(context)
    val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(context, CHANNEL_APP_LIMITS)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(context).setPriority(Notification.PRIORITY_HIGH)
    }
    val notification = builder
      .setContentTitle(title)
      .setContentText(message)
      .setStyle(Notification.BigTextStyle().bigText(message))
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setAutoCancel(true)
      .setContentIntent(createOpenAppPendingIntent(context))
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .build()

    nm.notify(notificationId, notification)
  }

  fun speak(context: Context, text: String, rate: Float = 0.95f, pitch: Float = 1.0f) {
    val appCtx = context.applicationContext
    mainHandler.post {
      try {
        if (tts == null) {
          pendingSpeech.add(Triple(text, rate, pitch))
          tts = TextToSpeech(appCtx) { status ->
            if (status == TextToSpeech.SUCCESS) {
              ttsReady = true
              tts?.language = Locale.getDefault()
              if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                tts?.setAudioAttributes(
                  AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build()
                )
              }
              val queued = pendingSpeech.toList()
              pendingSpeech.clear()
              for ((qText, qRate, qPitch) in queued) {
                speakInternal(qText, qRate, qPitch)
              }
            }
          }
        } else if (ttsReady) {
          speakInternal(text, rate, pitch)
        } else {
          pendingSpeech.add(Triple(text, rate, pitch))
        }
      } catch (_: Exception) {
      }
    }
  }

  private fun speakInternal(text: String, rate: Float, pitch: Float) {
    try {
      tts?.setSpeechRate(rate.coerceIn(0.5f, 1.8f))
      tts?.setPitch(pitch.coerceIn(0.6f, 1.6f))
      tts?.speak(text, TextToSpeech.QUEUE_ADD, null, "fm_${System.currentTimeMillis()}")
    } catch (_: Exception) {
    }
  }

  fun stopSpeaking() {
    mainHandler.post {
      try {
        pendingSpeech.clear()
        tts?.stop()
      } catch (_: Exception) {
      }
    }
  }

  fun shutdownTts() {
    mainHandler.post {
      try {
        pendingSpeech.clear()
        tts?.stop()
        tts?.shutdown()
      } catch (_: Exception) {
      } finally {
        tts = null
        ttsReady = false
      }
    }
  }

  fun vibrate(context: Context, pattern: LongArray = longArrayOf(0, 320, 140, 320, 140, 480)) {
    try {
      val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val manager = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
        manager?.defaultVibrator
      } else {
        @Suppress("DEPRECATION")
        context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
      } ?: return

      if (!vibrator.hasVibrator()) return

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        vibrator.vibrate(VibrationEffect.createWaveform(pattern, -1))
      } else {
        @Suppress("DEPRECATION")
        vibrator.vibrate(pattern, -1)
      }
    } catch (_: Exception) {
    }
  }

  private fun createOpenAppPendingIntent(context: Context): PendingIntent {
    val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
      ?: Intent(Intent.ACTION_MAIN)
    launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    } else {
      PendingIntent.FLAG_UPDATE_CURRENT
    }
    return PendingIntent.getActivity(context, 0, launchIntent, flags)
  }
}
