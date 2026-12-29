export type ThemeMode = 'dark' | 'light';

export interface PermissionStatus {
  isNativeAvailable: boolean;
  hasUsageAccess: boolean;
  hasAccessibility: boolean;
  hasNotificationPermission: boolean;
  isBatteryOptimizationIgnored: boolean;
  isBatteryServiceRunning: boolean;
  androidSdkInt: number;
}

export interface InstalledApp {
  packageName: string;
  appName: string;
  isSystemApp: boolean;
  category: number;
  iconBase64: string | null;
}

export interface AppUsageEntry {
  packageName: string;
  appName: string;
  durationMs: number;
  durationMinutes: number;
  lastTimeUsedMs: number;
  launchCount: number;
  iconBase64?: string | null;
}

export interface DailySummary {
  dateKey: string;
  label: string;
  dayOffset: number;
  totalMinutes: number;
  appCount: number;
}

export interface AppLimit {
  packageName: string;
  appName: string;
  limitMinutes: number;
  enabled: boolean;
  warnAtFiveMinutes: boolean;
  updatedAt: number;
}

export interface BatteryInfo {
  percent: number;
  isCharging: boolean;
  chargingType: 'ac' | 'usb' | 'wireless' | 'none';
  temperatureC: number;
  voltageMv: number;
  health: string;
  technology: string;
  source: 'native' | 'expo-battery' | 'unavailable';
}

export interface BatteryAlertConfig {
  enabled: boolean;
  thresholds: number[];
  voiceEnabled: boolean;
  vibrationEnabled: boolean;
  notificationEnabled: boolean;
  speechRate: number;
  speechPitch: number;
  messageTemplate: string;
  resetDelta: number;
  lockScreenVisible: boolean;
}

export interface AppSettings {
  themeMode: ThemeMode;
  dailyGoalMinutes: number;
  resetHour: number;
  resetMinute: number;
  showSystemApps: boolean;
  autoStartBatteryService: boolean;
  onboardingDismissed: boolean;
}

export interface ViolationLog {
  id: string;
  packageName: string;
  appName: string;
  usedMinutes: number;
  limitMinutes: number;
  action: 'blocked' | 'override_5m' | 'warned_5m';
  timestamp: number;
}

export interface BatteryAlertLog {
  id: string;
  batteryPercent: number;
  threshold: number;
  spokeVoice: boolean;
  vibrated: boolean;
  notified: boolean;
  timestamp: number;
}
