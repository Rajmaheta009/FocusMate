import { requireOptionalNativeModule } from 'expo-modules-core';

export interface NativePermissionStatus {
  hasUsageAccess: boolean;
  hasAccessibility: boolean;
  hasNotificationPermission: boolean;
  isBatteryOptimizationIgnored: boolean;
  isBatteryServiceRunning: boolean;
  androidSdkInt: number;
}

export interface NativeInstalledApp {
  packageName: string;
  appName: string;
  isSystemApp: boolean;
  category: number;
  iconBase64: string | null;
}

export interface NativeAppUsage {
  packageName: string;
  appName: string;
  durationMs: number;
  durationMinutes: number;
  lastTimeUsedMs: number;
  launchCount: number;
}

export interface NativeDailySummary {
  dayOffset: number;
  startMs: number;
  endMs: number;
  totalMs: number;
  totalMinutes: number;
  appCount: number;
}

export interface NativeBatteryInfo {
  percent: number;
  isCharging: boolean;
  chargingType: 'ac' | 'usb' | 'wireless' | 'none';
  temperatureC: number;
  voltageMv: number;
  health: string;
  technology: string;
}

export interface FocusMateNativeModuleInterface {
  getPermissionStatus(): Promise<NativePermissionStatus>;
  openUsageAccessSettings(): Promise<boolean>;
  openAccessibilitySettings(): Promise<boolean>;
  openNotificationSettings(): Promise<boolean>;
  openBatteryOptimizationSettings(): Promise<boolean>;
  openAppInfoSettings(): Promise<boolean>;
  getInstalledApps(includeIcons: boolean): Promise<NativeInstalledApp[]>;
  getDailyUsage(dayOffset: number): Promise<NativeAppUsage[]>;
  getWeeklyUsageSummary(): Promise<NativeDailySummary[]>;
  syncAppLimits(limitsJson: string, resetHour: number, resetMinute: number): Promise<boolean>;
  syncBatteryConfig(configJson: string): Promise<boolean>;
  setTemporaryOverride(packageName: string, durationMinutes: number): Promise<boolean>;
  clearOverride(packageName: string): Promise<boolean>;
  getPendingViolationsJson(): Promise<string>;
  clearPendingViolations(): Promise<boolean>;
  getPendingBatteryAlertsJson(): Promise<string>;
  clearPendingBatteryAlerts(): Promise<boolean>;
  getBatteryInfo(): Promise<NativeBatteryInfo>;
  startBatteryMonitoring(): Promise<boolean>;
  stopBatteryMonitoring(): Promise<boolean>;
  isBatteryMonitoringRunning(): Promise<boolean>;
  testBatteryAlert(threshold: number): Promise<boolean>;
  speakText(text: string, rate: number, pitch: number): Promise<boolean>;
  stopSpeaking(): Promise<boolean>;
  vibrate(pattern: number[]): Promise<boolean>;
  showBlockingPreview(appName: string, usedMinutes: number, limitMinutes: number): Promise<boolean>;
  addListener(eventName: string, listener: (event: Record<string, unknown>) => void): { remove(): void };
}

export const FocusMateNativeModule =
  requireOptionalNativeModule<FocusMateNativeModuleInterface>('FocusMateNative');

export const isFocusMateNativeAvailable = FocusMateNativeModule !== null;
