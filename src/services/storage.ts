import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AppLimit, AppSettings, BatteryAlertConfig } from '@/types';

const KEYS = {
  SETTINGS: 'focusmate_settings_v1',
  APP_LIMITS: 'focusmate_app_limits_v1',
  BATTERY_CONFIG: 'focusmate_battery_config_v1',
};

export const DEFAULT_SETTINGS: AppSettings = {
  themeMode: 'dark',
  dailyGoalMinutes: 240,
  resetHour: 0,
  resetMinute: 0,
  showSystemApps: false,
  autoStartBatteryService: true,
  onboardingDismissed: false,
};

export const DEFAULT_BATTERY_CONFIG: BatteryAlertConfig = {
  enabled: true,
  thresholds: [20, 15, 10],
  voiceEnabled: true,
  vibrationEnabled: true,
  notificationEnabled: true,
  speechRate: 0.95,
  speechPitch: 1.0,
  messageTemplate:
    'Attention! Your phone battery is now at {percent} percent. Please connect your charger.',
  resetDelta: 5,
  lockScreenVisible: true,
};

/**
 * Starter templates shown as suggestions so users can quickly configure common apps
 * if those packages exist on their device — disabled by default until user enables them.
 */
export const SUGGESTED_LIMIT_TEMPLATES: {
  packageName: string;
  appName: string;
  suggestedMinutes: number;
}[] = [
  { packageName: 'com.instagram.android', appName: 'Instagram', suggestedMinutes: 30 },
  { packageName: 'com.google.android.youtube', appName: 'YouTube', suggestedMinutes: 60 },
  { packageName: 'com.dts.freefireth', appName: 'Free Fire', suggestedMinutes: 60 },
  { packageName: 'com.facebook.katana', appName: 'Facebook', suggestedMinutes: 30 },
  { packageName: 'com.android.chrome', appName: 'Chrome', suggestedMinutes: 45 },
];

export async function loadSettings(): Promise<AppSettings> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await AsyncStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
}

export async function loadAppLimits(): Promise<AppLimit[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.APP_LIMITS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveAppLimits(limits: AppLimit[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.APP_LIMITS, JSON.stringify(limits));
}

export async function loadBatteryConfig(): Promise<BatteryAlertConfig> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.BATTERY_CONFIG);
    if (!raw) return DEFAULT_BATTERY_CONFIG;
    const merged: BatteryAlertConfig = { ...DEFAULT_BATTERY_CONFIG, ...JSON.parse(raw) };
    if (!Array.isArray(merged.thresholds) || merged.thresholds.length === 0) {
      merged.thresholds = [...DEFAULT_BATTERY_CONFIG.thresholds];
    }
    merged.thresholds = [...new Set(merged.thresholds)]
      .filter((t) => Number.isFinite(t) && t >= 1 && t <= 99)
      .sort((a, b) => b - a);
    return merged;
  } catch {
    return DEFAULT_BATTERY_CONFIG;
  }
}

export async function saveBatteryConfig(config: BatteryAlertConfig): Promise<void> {
  await AsyncStorage.setItem(KEYS.BATTERY_CONFIG, JSON.stringify(config));
}

export async function clearAllStoredSettings(): Promise<void> {
  await AsyncStorage.multiRemove([KEYS.SETTINGS, KEYS.APP_LIMITS, KEYS.BATTERY_CONFIG]);
}
