import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';

import type {
  AppUsageEntry,
  BatteryAlertLog,
  DailySummary,
  ViolationLog,
} from '@/types';
import { getDateKey } from '@/utils/format';

const DB_NAME = 'focusmate.db';
let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDb(): Promise<SQLite.SQLiteDatabase | null> {
  if (Platform.OS === 'web') {
    return null;
  }
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await db.execAsync(`
        PRAGMA journal_mode = WAL;

        CREATE TABLE IF NOT EXISTS daily_app_usage (
          date_key TEXT NOT NULL,
          package_name TEXT NOT NULL,
          app_name TEXT NOT NULL,
          duration_ms INTEGER NOT NULL,
          launch_count INTEGER NOT NULL DEFAULT 0,
          updated_at INTEGER NOT NULL,
          PRIMARY KEY (date_key, package_name)
        );

        CREATE TABLE IF NOT EXISTS daily_totals (
          date_key TEXT PRIMARY KEY,
          total_minutes REAL NOT NULL,
          app_count INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS limit_violations (
          id TEXT PRIMARY KEY,
          package_name TEXT NOT NULL,
          app_name TEXT NOT NULL,
          used_minutes INTEGER NOT NULL,
          limit_minutes INTEGER NOT NULL,
          action TEXT NOT NULL,
          timestamp INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS battery_alerts (
          id TEXT PRIMARY KEY,
          battery_percent INTEGER NOT NULL,
          threshold INTEGER NOT NULL,
          spoke_voice INTEGER NOT NULL,
          vibrated INTEGER NOT NULL,
          notified INTEGER NOT NULL,
          timestamp INTEGER NOT NULL
        );
      `);
      return db;
    })();
  }
  try {
    return await dbPromise;
  } catch {
    return null;
  }
}

export async function saveDailyUsageSnapshot(
  dateKey: string,
  entries: AppUsageEntry[]
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const now = Date.now();
  const totalMinutes = entries.reduce((sum, item) => sum + item.durationMinutes, 0);

  await db.withTransactionAsync(async () => {
    for (const item of entries) {
      await db.runAsync(
        `INSERT OR REPLACE INTO daily_app_usage
          (date_key, package_name, app_name, duration_ms, launch_count, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [dateKey, item.packageName, item.appName, Math.round(item.durationMs), item.launchCount, now]
      );
    }
    await db.runAsync(
      `INSERT OR REPLACE INTO daily_totals (date_key, total_minutes, app_count, updated_at)
       VALUES (?, ?, ?, ?)`,
      [dateKey, totalMinutes, entries.length, now]
    );
  });
}

export async function getStoredWeeklyTotals(): Promise<DailySummary[]> {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.getAllAsync<{
    date_key: string;
    total_minutes: number;
    app_count: number;
  }>(
    `SELECT date_key, total_minutes, app_count
     FROM daily_totals
     ORDER BY date_key DESC
     LIMIT 7`
  );
  return rows
    .reverse()
    .map((r, idx, arr) => ({
      dateKey: r.date_key,
      label: r.date_key.slice(5),
      dayOffset: idx - (arr.length - 1),
      totalMinutes: r.total_minutes,
      appCount: r.app_count,
    }));
}

export async function getTodayStoredAppUsage(): Promise<AppUsageEntry[]> {
  const db = await getDb();
  if (!db) return [];
  const dateKey = getDateKey();
  const rows = await db.getAllAsync<{
    package_name: string;
    app_name: string;
    duration_ms: number;
    launch_count: number;
    updated_at: number;
  }>(
    `SELECT package_name, app_name, duration_ms, launch_count, updated_at
     FROM daily_app_usage
     WHERE date_key = ?
     ORDER BY duration_ms DESC`,
    [dateKey]
  );
  return rows.map((r) => ({
    packageName: r.package_name,
    appName: r.app_name,
    durationMs: r.duration_ms,
    durationMinutes: r.duration_ms / 60_000,
    lastTimeUsedMs: r.updated_at,
    launchCount: r.launch_count,
  }));
}

export async function insertViolations(logs: ViolationLog[]): Promise<void> {
  if (logs.length === 0) return;
  const db = await getDb();
  if (!db) return;
  for (const log of logs) {
    await db.runAsync(
      `INSERT OR IGNORE INTO limit_violations
        (id, package_name, app_name, used_minutes, limit_minutes, action, timestamp)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        log.id,
        log.packageName,
        log.appName,
        log.usedMinutes,
        log.limitMinutes,
        log.action,
        log.timestamp,
      ]
    );
  }
}

export async function getViolationHistory(limit = 50): Promise<ViolationLog[]> {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.getAllAsync<{
    id: string;
    package_name: string;
    app_name: string;
    used_minutes: number;
    limit_minutes: number;
    action: ViolationLog['action'];
    timestamp: number;
  }>(
    `SELECT id, package_name, app_name, used_minutes, limit_minutes, action, timestamp
     FROM limit_violations
     ORDER BY timestamp DESC
     LIMIT ?`,
    [limit]
  );
  return rows.map((r) => ({
    id: r.id,
    packageName: r.package_name,
    appName: r.app_name,
    usedMinutes: r.used_minutes,
    limitMinutes: r.limit_minutes,
    action: r.action,
    timestamp: r.timestamp,
  }));
}

export async function insertBatteryAlerts(logs: BatteryAlertLog[]): Promise<void> {
  if (logs.length === 0) return;
  const db = await getDb();
  if (!db) return;
  for (const log of logs) {
    await db.runAsync(
      `INSERT OR IGNORE INTO battery_alerts
        (id, battery_percent, threshold, spoke_voice, vibrated, notified, timestamp)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        log.id,
        log.batteryPercent,
        log.threshold,
        log.spokeVoice ? 1 : 0,
        log.vibrated ? 1 : 0,
        log.notified ? 1 : 0,
        log.timestamp,
      ]
    );
  }
}

export async function getBatteryAlertHistory(limit = 50): Promise<BatteryAlertLog[]> {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.getAllAsync<{
    id: string;
    battery_percent: number;
    threshold: number;
    spoke_voice: number;
    vibrated: number;
    notified: number;
    timestamp: number;
  }>(
    `SELECT id, battery_percent, threshold, spoke_voice, vibrated, notified, timestamp
     FROM battery_alerts
     ORDER BY timestamp DESC
     LIMIT ?`,
    [limit]
  );
  return rows.map((r) => ({
    id: r.id,
    batteryPercent: r.battery_percent,
    threshold: r.threshold,
    spokeVoice: r.spoke_voice === 1,
    vibrated: r.vibrated === 1,
    notified: r.notified === 1,
    timestamp: r.timestamp,
  }));
}

export async function resetAllDatabaseTables(): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.execAsync(`
    DELETE FROM daily_app_usage;
    DELETE FROM daily_totals;
    DELETE FROM limit_violations;
    DELETE FROM battery_alerts;
  `);
}
