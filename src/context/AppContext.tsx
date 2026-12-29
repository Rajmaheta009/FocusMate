import * as Battery from 'expo-battery';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, type AppStateStatus, Platform } from 'react-native';

import { getPalette, type FocusPalette } from '@/constants/focusTheme';
import {
  consumePendingBatteryAlerts,
  consumePendingViolations,
  getDailyUsage,
  getInstalledApps,
  getPermissionStatus,
  getRealBatteryInfo,
  getWeeklyUsageSummary,
  isNativeAndroidReady,
  startNativeBatteryService,
  stopNativeBatteryService,
  subscribeNativeEvents,
  syncAppLimitsToNative,
  syncBatteryConfigToNative,
  triggerTestBatteryAlert,
} from '@/native/focusMateNative';
import {
  getBatteryAlertHistory,
  getStoredWeeklyTotals,
  getTodayStoredAppUsage,
  getViolationHistory,
  insertBatteryAlerts,
  insertViolations,
  resetAllDatabaseTables,
  saveDailyUsageSnapshot,
} from '@/services/database';
import {
  BATTERY_ALERT_CHANNEL_ID,
  configureNotificationChannels,
  requestAppNotificationPermission,
  sendLocalNotification,
} from '@/services/notifications';
import {
  clearAllStoredSettings,
  DEFAULT_BATTERY_CONFIG,
  DEFAULT_SETTINGS,
  loadAppLimits,
  loadBatteryConfig,
  loadSettings,
  saveAppLimits,
  saveBatteryConfig,
  saveSettings,
} from '@/services/storage';
import type {
  AppLimit,
  AppSettings,
  AppUsageEntry,
  BatteryAlertConfig,
  BatteryAlertLog,
  BatteryInfo,
  DailySummary,
  InstalledApp,
  PermissionStatus,
  ViolationLog,
} from '@/types';
import { getDateKey } from '@/utils/format';

interface AppContextValue {
  hydrated: boolean;
  refreshing: boolean;
  palette: FocusPalette;
  settings: AppSettings;
  batteryConfig: BatteryAlertConfig;
  appLimits: AppLimit[];
  permissions: PermissionStatus;
  installedApps: InstalledApp[];
  todayUsage: AppUsageEntry[];
  weeklySummary: DailySummary[];
  battery: BatteryInfo;
  violations: ViolationLog[];
  batteryAlerts: BatteryAlertLog[];
  totalScreenMinutesToday: number;
  activeLimitsCount: number;
  lastRefreshedAt: number | null;
  errorMessage: string | null;

  refreshAll: (options?: { includeApps?: boolean }) => Promise<void>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  updateBatteryConfig: (patch: Partial<BatteryAlertConfig>) => Promise<void>;
  upsertAppLimit: (limit: Omit<AppLimit, 'updatedAt'>) => Promise<void>;
  toggleAppLimit: (packageName: string, enabled: boolean) => Promise<void>;
  deleteAppLimit: (packageName: string) => Promise<void>;
  toggleBatteryService: (enable: boolean) => Promise<void>;
  runTestBatteryAlert: (threshold: number) => Promise<boolean>;
  requestNotifications: () => Promise<boolean>;
  resetAllLocalData: () => Promise<void>;
}

const DEFAULT_PERMISSIONS: PermissionStatus = {
  isNativeAvailable: false,
  hasUsageAccess: false,
  hasAccessibility: false,
  hasNotificationPermission: false,
  isBatteryOptimizationIgnored: false,
  isBatteryServiceRunning: false,
  androidSdkInt: typeof Platform.Version === 'number' ? Platform.Version : 0,
};

const EMPTY_BATTERY: BatteryInfo = {
  percent: -1,
  isCharging: false,
  chargingType: 'none',
  temperatureC: 0,
  voltageMv: 0,
  health: 'unknown',
  technology: 'Unknown',
  source: 'unavailable',
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [batteryConfig, setBatteryConfig] = useState<BatteryAlertConfig>(DEFAULT_BATTERY_CONFIG);
  const [appLimits, setAppLimits] = useState<AppLimit[]>([]);
  const [permissions, setPermissions] = useState<PermissionStatus>(DEFAULT_PERMISSIONS);
  const [installedApps, setInstalledApps] = useState<InstalledApp[]>([]);
  const [todayUsage, setTodayUsage] = useState<AppUsageEntry[]>([]);
  const [weeklySummary, setWeeklySummary] = useState<DailySummary[]>([]);
  const [battery, setBattery] = useState<BatteryInfo>(EMPTY_BATTERY);
  const [violations, setViolations] = useState<ViolationLog[]>([]);
  const [batteryAlerts, setBatteryAlerts] = useState<BatteryAlertLog[]>([]);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const settingsRef = useRef(settings);
  const limitsRef = useRef(appLimits);
  const batteryConfigRef = useRef(batteryConfig);
  settingsRef.current = settings;
  limitsRef.current = appLimits;
  batteryConfigRef.current = batteryConfig;

  const syncPendingLogs = useCallback(async () => {
    try {
      const [pendingViolations, pendingAlerts] = await Promise.all([
        consumePendingViolations(),
        consumePendingBatteryAlerts(),
      ]);
      if (pendingViolations.length > 0) {
        await insertViolations(pendingViolations);
      }
      if (pendingAlerts.length > 0) {
        await insertBatteryAlerts(pendingAlerts);
      }
      const [vHistory, bHistory] = await Promise.all([
        getViolationHistory(60),
        getBatteryAlertHistory(60),
      ]);
      setViolations(vHistory);
      setBatteryAlerts(bHistory);
    } catch {
      // Keep UI responsive even if SQLite read fails on web
    }
  }, []);

  const refreshAll = useCallback(
    async (options?: { includeApps?: boolean }) => {
      setRefreshing(true);
      setErrorMessage(null);
      try {
        const [permStatus, batteryInfo] = await Promise.all([
          getPermissionStatus(),
          getRealBatteryInfo(),
        ]);
        setPermissions(permStatus);
        setBattery(batteryInfo);

        await syncPendingLogs();

        if (permStatus.isNativeAvailable) {
          let apps = installedApps;
          if (options?.includeApps || apps.length === 0) {
            apps = await getInstalledApps(true);
            setInstalledApps(apps);
          }

          if (permStatus.hasUsageAccess) {
            const [daily, weekly] = await Promise.all([
              getDailyUsage(0),
              getWeeklyUsageSummary(),
            ]);

            const iconMap = new Map<string, string | null>();
            apps.forEach((a) => iconMap.set(a.packageName, a.iconBase64));
            const enriched: AppUsageEntry[] = daily.map((entry) => ({
              ...entry,
              iconBase64: iconMap.get(entry.packageName) ?? null,
            }));

            setTodayUsage(enriched);
            setWeeklySummary(weekly);

            // Persist real snapshot locally to SQLite for offline report continuity
            await saveDailyUsageSnapshot(getDateKey(), enriched);
          } else {
            const storedToday = await getTodayStoredAppUsage();
            const storedWeekly = await getStoredWeeklyTotals();
            setTodayUsage(storedToday);
            setWeeklySummary(storedWeekly);
          }
        } else {
          // Preview/Expo Go mode: load only real previously stored SQLite snapshots (empty if none)
          const [storedToday, storedWeekly] = await Promise.all([
            getTodayStoredAppUsage(),
            getStoredWeeklyTotals(),
          ]);
          setTodayUsage(storedToday);
          setWeeklySummary(storedWeekly);
        }

        setLastRefreshedAt(Date.now());
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Failed to refresh device data.');
      } finally {
        setRefreshing(false);
      }
    },
    [installedApps, syncPendingLogs]
  );

  // Initial hydration
  useEffect(() => {
    let mounted = true;
    (async () => {
      await configureNotificationChannels();
      const [loadedSettings, loadedLimits, loadedBatteryConfig] = await Promise.all([
        loadSettings(),
        loadAppLimits(),
        loadBatteryConfig(),
      ]);
      if (!mounted) return;

      setSettings(loadedSettings);
      setAppLimits(loadedLimits);
      setBatteryConfig(loadedBatteryConfig);

      if (isNativeAndroidReady) {
        await syncAppLimitsToNative(
          loadedLimits,
          loadedSettings.resetHour,
          loadedSettings.resetMinute
        );
        await syncBatteryConfigToNative(loadedBatteryConfig);
        if (loadedBatteryConfig.enabled && loadedSettings.autoStartBatteryService) {
          await startNativeBatteryService();
        }
      }

      const [permStatus, batteryInfo, vHistory, bHistory] = await Promise.all([
        getPermissionStatus(),
        getRealBatteryInfo(),
        getViolationHistory(60),
        getBatteryAlertHistory(60),
      ]);
      if (!mounted) return;

      setPermissions(permStatus);
      setBattery(batteryInfo);
      setViolations(vHistory);
      setBatteryAlerts(bHistory);

      if (permStatus.isNativeAvailable) {
        const apps = await getInstalledApps(true);
        if (mounted) setInstalledApps(apps);
        if (permStatus.hasUsageAccess) {
          const [daily, weekly] = await Promise.all([
            getDailyUsage(0),
            getWeeklyUsageSummary(),
          ]);
          const iconMap = new Map<string, string | null>();
          apps.forEach((a) => iconMap.set(a.packageName, a.iconBase64));
          const enriched = daily.map((e) => ({
            ...e,
            iconBase64: iconMap.get(e.packageName) ?? null,
          }));
          if (mounted) {
            setTodayUsage(enriched);
            setWeeklySummary(weekly);
          }
          await saveDailyUsageSnapshot(getDateKey(), enriched);
        }
      }

      if (mounted) {
        setLastRefreshedAt(Date.now());
        setHydrated(true);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  // Re-check permissions & refresh real data when returning from Android Settings
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active' && hydrated) {
        void refreshAll();
      }
    });
    return () => sub.remove();
  }, [hydrated, refreshAll]);

  // Listen to live battery/alert/violation events from native Kotlin module
  useEffect(() => {
    const unsubscribeNative = subscribeNativeEvents({
      onBatteryChanged: (info) => setBattery(info),
      onBatteryAlert: () => void syncPendingLogs(),
      onLimitViolation: () => void syncPendingLogs(),
    });

    // Fallback live listeners via expo-battery when native service isn't compiled in
    let levelSub: { remove(): void } | null = null;
    let stateSub: { remove(): void } | null = null;
    if (!isNativeAndroidReady && Platform.OS !== 'web') {
      try {
        levelSub = Battery.addBatteryLevelListener(({ batteryLevel }) => {
          setBattery((prev) => ({
            ...prev,
            percent: Math.round(batteryLevel * 100),
            source: 'expo-battery',
          }));
        });
        stateSub = Battery.addBatteryStateListener(({ batteryState }) => {
          const isCharging =
            batteryState === Battery.BatteryState.CHARGING ||
            batteryState === Battery.BatteryState.FULL;
          setBattery((prev) => ({
            ...prev,
            isCharging,
            chargingType: isCharging ? 'ac' : 'none',
            source: 'expo-battery',
          }));
        });
      } catch {
        // Ignore on unsupported devices
      }
    }

    return () => {
      unsubscribeNative();
      levelSub?.remove();
      stateSub?.remove();
    };
  }, [syncPendingLogs]);

  const updateSettings = useCallback(async (patch: Partial<AppSettings>) => {
    const next = { ...settingsRef.current, ...patch };
    setSettings(next);
    await saveSettings(next);
    if (isNativeAndroidReady && (patch.resetHour !== undefined || patch.resetMinute !== undefined)) {
      await syncAppLimitsToNative(limitsRef.current, next.resetHour, next.resetMinute);
    }
  }, []);

  const updateBatteryConfig = useCallback(async (patch: Partial<BatteryAlertConfig>) => {
    const next: BatteryAlertConfig = {
      ...batteryConfigRef.current,
      ...patch,
    };
    if (patch.thresholds) {
      next.thresholds = [...new Set(patch.thresholds)]
        .filter((t) => Number.isFinite(t) && t >= 1 && t <= 99)
        .sort((a, b) => b - a);
    }
    setBatteryConfig(next);
    await saveBatteryConfig(next);
    await syncBatteryConfigToNative(next);

    if (isNativeAndroidReady && patch.enabled !== undefined) {
      if (patch.enabled) {
        await startNativeBatteryService();
      } else {
        await stopNativeBatteryService();
      }
      const p = await getPermissionStatus();
      setPermissions(p);
    }
  }, []);

  const upsertAppLimit = useCallback(async (limit: Omit<AppLimit, 'updatedAt'>) => {
    const now = Date.now();
    const record: AppLimit = { ...limit, updatedAt: now };
    const existing = limitsRef.current.filter((l) => l.packageName !== limit.packageName);
    const next = [...existing, record].sort((a, b) => a.appName.localeCompare(b.appName));
    setAppLimits(next);
    await saveAppLimits(next);
    await syncAppLimitsToNative(next, settingsRef.current.resetHour, settingsRef.current.resetMinute);
  }, []);

  const toggleAppLimit = useCallback(async (packageName: string, enabled: boolean) => {
    const next = limitsRef.current.map((l) =>
      l.packageName === packageName ? { ...l, enabled, updatedAt: Date.now() } : l
    );
    setAppLimits(next);
    await saveAppLimits(next);
    await syncAppLimitsToNative(next, settingsRef.current.resetHour, settingsRef.current.resetMinute);
  }, []);

  const deleteAppLimit = useCallback(async (packageName: string) => {
    const next = limitsRef.current.filter((l) => l.packageName !== packageName);
    setAppLimits(next);
    await saveAppLimits(next);
    await syncAppLimitsToNative(next, settingsRef.current.resetHour, settingsRef.current.resetMinute);
  }, []);

  const toggleBatteryService = useCallback(async (enable: boolean) => {
    if (!isNativeAndroidReady) {
      await updateSettings({ autoStartBatteryService: enable });
      return;
    }
    if (enable) {
      await startNativeBatteryService();
    } else {
      await stopNativeBatteryService();
    }
    await updateSettings({ autoStartBatteryService: enable });
    const permStatus = await getPermissionStatus();
    setPermissions(permStatus);
  }, [updateSettings]);

  const runTestBatteryAlert = useCallback(async (threshold: number): Promise<boolean> => {
    const cfg = batteryConfigRef.current;
    const msg = cfg.messageTemplate.replace('{percent}', String(threshold));
    const ok = await triggerTestBatteryAlert(threshold, cfg);

    // If running outside native Kotlin module, also post local notification + record history in SQLite
    if (!isNativeAndroidReady) {
      let notified = false;
      if (cfg.notificationEnabled) {
        notified = await sendLocalNotification(
          `FocusMate Test Alert · ${threshold}%`,
          msg,
          BATTERY_ALERT_CHANNEL_ID
        );
      }
      const entry: BatteryAlertLog = {
        id: `${Date.now()}_test_${threshold}`,
        batteryPercent: threshold,
        threshold,
        spokeVoice: cfg.voiceEnabled,
        vibrated: cfg.vibrationEnabled,
        notified,
        timestamp: Date.now(),
      };
      await insertBatteryAlerts([entry]);
      const history = await getBatteryAlertHistory(60);
      setBatteryAlerts(history);
    } else {
      await syncPendingLogs();
    }
    return ok;
  }, [syncPendingLogs]);

  const requestNotifications = useCallback(async (): Promise<boolean> => {
    const granted = await requestAppNotificationPermission();
    const permStatus = await getPermissionStatus();
    setPermissions(permStatus);
    return granted;
  }, []);

  const resetAllLocalData = useCallback(async () => {
    await clearAllStoredSettings();
    await resetAllDatabaseTables();
    setSettings(DEFAULT_SETTINGS);
    setBatteryConfig(DEFAULT_BATTERY_CONFIG);
    setAppLimits([]);
    setViolations([]);
    setBatteryAlerts([]);
    setWeeklySummary([]);
    setTodayUsage([]);
    if (isNativeAndroidReady) {
      await syncAppLimitsToNative([], DEFAULT_SETTINGS.resetHour, DEFAULT_SETTINGS.resetMinute);
      await syncBatteryConfigToNative(DEFAULT_BATTERY_CONFIG);
    }
  }, []);

  const palette = useMemo(() => getPalette(settings.themeMode), [settings.themeMode]);

  const totalScreenMinutesToday = useMemo(
    () => todayUsage.reduce((sum, item) => sum + item.durationMinutes, 0),
    [todayUsage]
  );

  const activeLimitsCount = useMemo(
    () => appLimits.filter((l) => l.enabled).length,
    [appLimits]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      hydrated,
      refreshing,
      palette,
      settings,
      batteryConfig,
      appLimits,
      permissions,
      installedApps,
      todayUsage,
      weeklySummary,
      battery,
      violations,
      batteryAlerts,
      totalScreenMinutesToday,
      activeLimitsCount,
      lastRefreshedAt,
      errorMessage,
      refreshAll,
      updateSettings,
      updateBatteryConfig,
      upsertAppLimit,
      toggleAppLimit,
      deleteAppLimit,
      toggleBatteryService,
      runTestBatteryAlert,
      requestNotifications,
      resetAllLocalData,
    }),
    [
      hydrated,
      refreshing,
      palette,
      settings,
      batteryConfig,
      appLimits,
      permissions,
      installedApps,
      todayUsage,
      weeklySummary,
      battery,
      violations,
      batteryAlerts,
      totalScreenMinutesToday,
      activeLimitsCount,
      lastRefreshedAt,
      errorMessage,
      refreshAll,
      updateSettings,
      updateBatteryConfig,
      upsertAppLimit,
      toggleAppLimit,
      deleteAppLimit,
      toggleBatteryService,
      runTestBatteryAlert,
      requestNotifications,
      resetAllLocalData,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
