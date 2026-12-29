package com.focusmate.android

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Restarts BatteryMonitorService automatically after device reboot or app update
 * if the user left smart battery monitoring enabled.
 */
class BootCompletedReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val action = intent.action ?: return
    if (action == Intent.ACTION_BOOT_COMPLETED || action == Intent.ACTION_MY_PACKAGE_REPLACED) {
      val config = FocusMatePrefs.getBatteryConfig(context)
      if (config.enabled && FocusMatePrefs.isBatteryServiceEnabled(context)) {
        BatteryMonitorService.start(context)
      }
    }
  }
}
