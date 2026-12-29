import * as Battery from 'expo-battery';
import * as Haptics from 'expo-haptics';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Speech from 'expo-speech';
import { Platform, Vibration } from 'react-native';

import {
  FocusMateNativeModule,
  isFocusMateNativeAvailable,
} from '../../modules/focus-mate-native/src';
import type {
  AppLimit,
  AppUsageEntry,
  BatteryAlertConfig,
  BatteryAlertLog,
  BatteryInfo,
  DailySummary,
  InstalledApp,
  PermissionStatus,
  ViolationLog,
} from '@/types';
import { formatShortDayLabel, getDateKey } from '@/utils/format';

export const isNativeAndroidReady = Platform.OS === 'android' && isFocusMateNativeAvailable;

export async function getPermissionStatus(): Promise<PermissionStatus> {
  if (isNativeAndroidReady && FocusMateNativeModule) {
    try {
      const s = await FocusMateNativeModule.getPermissionStatus();
      return {
        isNativeAvailable: true,
        ...s,
      };
    } catch {
      // Fallback below
    }
  }
  return {
    isNativeAvailable: false,
    hasUsageAccess: false,
    hasAccessibility: false,
    hasNotificationPermission: false,
    isBatteryOptimizationIgnored: false,
    isBatteryServiceRunning: false,
    androidSdkInt: typeof Platform.Version === 'number' ? Platform.Version : 0,
  };
}

export async function openUsageAccessSettings(): Promise<boolean> {
  if (isNativeAndroidReady && FocusMateNativeModule) {
    return FocusMateNativeModule.openUsageAccessSettings();
  }
  if (Platform.OS === 'android') {
    try {
      await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.USAGE_ACCESS_SETTINGS);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function openAccessibilitySettings(): Promise<boolean> {
  if (isNativeAndroidReady && FocusMateNativeModule) {
    return FocusMateNativeModule.openAccessibilitySettings();
  }
  if (Platform.OS === 'android') {
    try {
      await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.ACCESSIBILITY_SETTINGS);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function openNotificationSettings(): Promise<boolean> {
  if (isNativeAndroidReady && FocusMateNativeModule) {
    return FocusMateNativeModule.openNotificationSettings();
  }
  if (Platform.OS === 'android') {
    try {
      await IntentLauncher.startActivityAsync(
        IntentLauncher.ActivityAction.APP_NOTIFICATION_SETTINGS
      );
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function openBatteryOptimizationSettings(): Promise<boolean> {
  if (isNativeAndroidReady && FocusMateNativeModule) {
    return FocusMateNativeModule.openBatteryOptimizationSettings();
  }
  if (Platform.OS === 'android') {
    try {
      await IntentLauncher.startActivityAsync(
        IntentLauncher.ActivityAction.IGNORE_BATTERY_OPTIMIZATION_SETTINGS
      );
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function getInstalledApps(includeIcons = true): Promise<InstalledApp[]> {
  if (!isNativeAndroidReady || !FocusMateNativeModule) {
    return [];
  }
  try {
    return await FocusMateNativeModule.getInstalledApps(includeIcons);
  } catch {
    return [];
  }
}

export async function getDailyUsage(dayOffset = 0): Promise<AppUsageEntry[]> {
  if (!isNativeAndroidReady || !FocusMateNativeModule) {
    return [];
  }
  try {
    return await FocusMateNativeModule.getDailyUsage(dayOffset);
  } catch {
    return [];
  }
}

export async function getWeeklyUsageSummary(): Promise<DailySummary[]> {
  if (!isNativeAndroidReady || !FocusMateNativeModule) {
    return [];
  }
  try {
    const raw = await FocusMateNativeModule.getWeeklyUsageSummary();
    return raw.map((d) => ({
      dateKey: getDateKey(d.startMs),
      label: d.dayOffset === 0 ? 'Today' : formatShortDayLabel(d.startMs),
      dayOffset: d.dayOffset,
      totalMinutes: d.totalMinutes,
      appCount: d.appCount,
    }));
  } catch {
    return [];
  }
}

export async function syncAppLimitsToNative(
  limits: AppLimit[],
  resetHour: number,
  resetMinute: number
): Promise<boolean> {
  if (!isNativeAndroidReady || !FocusMateNativeModule) return false;
  try {
    return await FocusMateNativeModule.syncAppLimits(
      JSON.stringify(limits),
      resetHour,
      resetMinute
    );
  } catch {
    return false;
  }
}

export async function syncBatteryConfigToNative(config: BatteryAlertConfig): Promise<boolean> {
  if (!isNativeAndroidReady || !FocusMateNativeModule) return false;
  try {
    return await FocusMateNativeModule.syncBatteryConfig(JSON.stringify(config));
  } catch {
    return false;
  }
}

export async function consumePendingViolations(): Promise<ViolationLog[]> {
  if (!isNativeAndroidReady || !FocusMateNativeModule) return [];
  try {
    const json = await FocusMateNativeModule.getPendingViolationsJson();
    const parsed = JSON.parse(json);
    if (Array.isArray(parsed) && parsed.length > 0) {
      await FocusMateNativeModule.clearPendingViolations();
      return parsed;
    }
    return [];
  } catch {
    return [];
  }
}

export async function consumePendingBatteryAlerts(): Promise<BatteryAlertLog[]> {
  if (!isNativeAndroidReady || !FocusMateNativeModule) return [];
  try {
    const json = await FocusMateNativeModule.getPendingBatteryAlertsJson();
    const parsed = JSON.parse(json);
    if (Array.isArray(parsed) && parsed.length > 0) {
      await FocusMateNativeModule.clearPendingBatteryAlerts();
      return parsed;
    }
    return [];
  } catch {
    return [];
  }
}

export async function getRealBatteryInfo(): Promise<BatteryInfo> {
  if (isNativeAndroidReady && FocusMateNativeModule) {
    try {
      const info = await FocusMateNativeModule.getBatteryInfo();
      if (info && typeof info.percent === 'number' && info.percent >= 0) {
        return {
          ...info,
          source: 'native',
        };
      }
    } catch {
      // Fallback to expo-battery
    }
  }

  try {
    const available = await Battery.isAvailableAsync();
    if (!available) {
      return emptyBatteryInfo();
    }
    const powerState = await Battery.getPowerStateAsync();
    const level = powerState.batteryLevel;
    if (level < 0) {
      return emptyBatteryInfo();
    }
    const isCharging =
      powerState.batteryState === Battery.BatteryState.CHARGING ||
      powerState.batteryState === Battery.BatteryState.FULL;
    return {
      percent: Math.round(level * 100),
      isCharging,
      chargingType: isCharging ? 'ac' : 'none',
      temperatureC: 0,
      voltageMv: 0,
      health: 'unknown',
      technology: 'Li-ion',
      source: 'expo-battery',
    };
  } catch {
    return emptyBatteryInfo();
  }
}

function emptyBatteryInfo(): BatteryInfo {
  return {
    percent: -1,
    isCharging: false,
    chargingType: 'none',
    temperatureC: 0,
    voltageMv: 0,
    health: 'unknown',
    technology: 'Unknown',
    source: 'unavailable',
  };
}

export async function startNativeBatteryService(): Promise<boolean> {
  if (!isNativeAndroidReady || !FocusMateNativeModule) return false;
  try {
    return await FocusMateNativeModule.startBatteryMonitoring();
  } catch {
    return false;
  }
}

export async function stopNativeBatteryService(): Promise<boolean> {
  if (!isNativeAndroidReady || !FocusMateNativeModule) return false;
  try {
    return await FocusMateNativeModule.stopBatteryMonitoring();
  } catch {
    return false;
  }
}

export async function triggerTestBatteryAlert(
  threshold: number,
  config: BatteryAlertConfig
): Promise<boolean> {
  if (isNativeAndroidReady && FocusMateNativeModule) {
    try {
      await FocusMateNativeModule.syncBatteryConfig(JSON.stringify(config));
      return await FocusMateNativeModule.testBatteryAlert(threshold);
    } catch {
      return false;
    }
  }

  // Preview fallback using expo-speech + Vibration so user can still hear/feel alerts in Expo Go
  const msg = config.messageTemplate.replace('{percent}', String(threshold));
  if (config.vibrationEnabled && Platform.OS !== 'web') {
    Vibration.vibrate([0, 300, 140, 300]);
  }
  if (config.voiceEnabled && Platform.OS !== 'web') {
    Speech.stop();
    Speech.speak(msg, { rate: config.speechRate, pitch: config.speechPitch });
  }
  return true;
}

export async function previewVoiceMessage(text: string, rate: number, pitch: number): Promise<void> {
  if (isNativeAndroidReady && FocusMateNativeModule) {
    await FocusMateNativeModule.speakText(text, rate, pitch);
    return;
  }
  if (Platform.OS !== 'web') {
    Speech.stop();
    Speech.speak(text, { rate, pitch });
  }
}

export async function previewBlockingScreen(
  appName: string,
  usedMinutes: number,
  limitMinutes: number
): Promise<boolean> {
  if (isNativeAndroidReady && FocusMateNativeModule) {
    try {
      return await FocusMateNativeModule.showBlockingPreview(appName, usedMinutes, limitMinutes);
    } catch {
      return false;
    }
  }
  return false;
}

export async function tapHaptic(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Haptics.selectionAsync();
  } catch {
    // Ignore unsupported devices
  }
}

export function subscribeNativeEvents(handlers: {
  onBatteryChanged?: (info: BatteryInfo) => void;
  onBatteryAlert?: () => void;
  onLimitViolation?: () => void;
}): () => void {
  if (!isNativeAndroidReady || !FocusMateNativeModule) {
    return () => {};
  }
  const subs = [
    FocusMateNativeModule.addListener('onBatteryChanged', (ev) => {
      if (handlers.onBatteryChanged && typeof ev.percent === 'number') {
        handlers.onBatteryChanged({
          percent: ev.percent,
          isCharging: Boolean(ev.isCharging),
          chargingType: (ev.chargingType as BatteryInfo['chargingType']) ?? 'none',
          temperatureC: Number(ev.temperatureC ?? 0),
          voltageMv: Number(ev.voltageMv ?? 0),
          health: String(ev.health ?? 'unknown'),
          technology: String(ev.technology ?? 'Unknown'),
          source: 'native',
        });
      }
    }),
    FocusMateNativeModule.addListener('onBatteryAlertTriggered', () => {
      handlers.onBatteryAlert?.();
    }),
    FocusMateNativeModule.addListener('onLimitViolation', () => {
      handlers.onLimitViolation?.();
    }),
  ];
  return () => {
    subs.forEach((s) => s.remove());
  };
}
