import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/AppIcon';
import { Card } from '@/components/Card';
import { PermissionBanner } from '@/components/PermissionBanner';
import { ProgressRing } from '@/components/ProgressRing';
import { SectionHeader } from '@/components/SectionHeader';
import { StatusPill } from '@/components/StatusPill';
import { WeeklyBarChart } from '@/components/WeeklyBarChart';
import { Radii, Space } from '@/constants/focusTheme';
import { useApp } from '@/context/AppContext';
import { formatDuration, formatTimeOfDay } from '@/utils/format';

export default function HomeScreen() {
  const {
    palette,
    refreshing,
    refreshAll,
    permissions,
    settings,
    battery,
    batteryConfig,
    todayUsage,
    weeklySummary,
    installedApps,
    totalScreenMinutesToday,
    activeLimitsCount,
    appLimits,
    lastRefreshedAt,
    errorMessage,
  } = useApp();

  const hasUsageData = permissions.hasUsageAccess || todayUsage.length > 0;
  const remainingMinutes = Math.max(0, settings.dailyGoalMinutes - totalScreenMinutesToday);
  const overGoal = hasUsageData && totalScreenMinutesToday > settings.dailyGoalMinutes;
  const goalProgress =
    settings.dailyGoalMinutes > 0 && hasUsageData
      ? totalScreenMinutesToday / settings.dailyGoalMinutes
      : 0;

  const weeklyTotalMinutes = weeklySummary.reduce((sum, d) => sum + d.totalMinutes, 0);
  const weeklyAverageMinutes =
    weeklySummary.length > 0 ? weeklyTotalMinutes / weeklySummary.length : 0;

  const topApps = todayUsage.slice(0, 4);
  const limitMap = new Map(appLimits.map((l) => [l.packageName, l]));
  const monitoredAppsCount = installedApps.length > 0 ? installedApps.length : todayUsage.length;

  const batteryTone =
    battery.percent < 0
      ? 'neutral'
      : battery.isCharging
        ? 'success'
        : battery.percent <= 10
          ? 'danger'
          : battery.percent <= 20
            ? 'warning'
            : 'success';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refreshAll({ includeApps: true })}
            tintColor={palette.primary}
            colors={[palette.primary]}
          />
        }>
        {/* Top Greeting Header */}
        <View style={styles.topRow}>
          <View>
            <Text style={[styles.brand, { color: palette.primary }]}>FOCUSMATE</Text>
            <Text style={[styles.heading, { color: palette.text }]}>Dashboard</Text>
          </View>
          <Pressable
            onPress={() => router.push('/permissions')}
            style={({ pressed }) => [
              styles.shieldBtn,
              {
                backgroundColor: palette.card,
                borderColor: palette.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}>
            <Ionicons
              name={
                permissions.hasUsageAccess && permissions.hasAccessibility
                  ? 'shield-checkmark'
                  : 'shield-outline'
              }
              size={18}
              color={
                permissions.hasUsageAccess && permissions.hasAccessibility
                  ? palette.success
                  : palette.warning
              }
            />
            <Text style={[styles.shieldText, { color: palette.text }]}>Setup</Text>
          </Pressable>
        </View>

        {/* Honest Permission / Runtime Status Banner */}
        {!permissions.isNativeAvailable ? (
          <PermissionBanner
            title="Running in Preview Mode"
            description="Native app usage monitoring and background battery guard require the FocusMate Android APK. Live device battery reading is active where supported."
            actionLabel="View setup guide"
            icon="phone-portrait-outline"
            tone="primary"
            onPress={() => router.push('/permissions')}
          />
        ) : !permissions.hasUsageAccess ? (
          <PermissionBanner
            title="Usage Access Needed"
            description="Grant Usage Access so FocusMate can read real daily screen time from Android UsageStatsManager."
            actionLabel="Grant Usage Access"
            icon="stats-chart-outline"
            tone="warning"
            onPress={() => router.push('/permissions')}
          />
        ) : !permissions.hasAccessibility && activeLimitsCount > 0 ? (
          <PermissionBanner
            title="Enable App Blocking Service"
            description={`You have ${activeLimitsCount} active limit(s). Enable the Accessibility Service so FocusMate can display its blocking screen when a limit is hit.`}
            actionLabel="Enable Protection"
            icon="lock-closed-outline"
            tone="warning"
            onPress={() => router.push('/permissions')}
          />
        ) : null}

        {errorMessage ? (
          <Card style={{ backgroundColor: palette.dangerSoft, borderColor: `${palette.danger}55` }}>
            <Text style={{ color: palette.danger, fontSize: 13, fontWeight: '600' }}>
              {errorMessage}
            </Text>
          </Card>
        ) : null}

        {/* Hero Screen Time Card */}
        <Card style={styles.heroCard}>
          <View style={styles.heroLeft}>
            <ProgressRing
              size={140}
              strokeWidth={12}
              progress={goalProgress}
              color={overGoal ? palette.danger : palette.primary}>
              <Text style={[styles.ringLabel, { color: palette.textSecondary }]}>TODAY</Text>
              <Text style={[styles.ringValue, { color: palette.text }]}>
                {hasUsageData ? formatDuration(totalScreenMinutesToday) : '—'}
              </Text>
              <Text style={[styles.ringSub, { color: overGoal ? palette.danger : palette.textMuted }]}>
                {hasUsageData
                  ? `${Math.round(goalProgress * 100)}% of goal`
                  : 'No data yet'}
              </Text>
            </ProgressRing>
          </View>

          <View style={styles.heroRight}>
            <View style={styles.metricBlock}>
              <Text style={[styles.metricLabel, { color: palette.textSecondary }]}>DAILY GOAL</Text>
              <Text style={[styles.metricValue, { color: palette.text }]}>
                {formatDuration(settings.dailyGoalMinutes)}
              </Text>
            </View>

            <View style={styles.metricBlock}>
              <Text style={[styles.metricLabel, { color: palette.textSecondary }]}>
                {overGoal ? 'OVER GOAL' : 'REMAINING'}
              </Text>
              <Text
                style={[
                  styles.metricValue,
                  {
                    color: !hasUsageData
                      ? palette.textMuted
                      : overGoal
                        ? palette.danger
                        : palette.success,
                  },
                ]}>
                {hasUsageData
                  ? formatDuration(
                      overGoal
                        ? totalScreenMinutesToday - settings.dailyGoalMinutes
                        : remainingMinutes
                    )
                  : '—'}
              </Text>
            </View>

            <View style={styles.metricBlock}>
              <Text style={[styles.metricLabel, { color: palette.textSecondary }]}>
                RESET TIME
              </Text>
              <Text style={[styles.metricSmall, { color: palette.primary }]}>
                Daily at {formatTimeOfDay(settings.resetHour, settings.resetMinute)}
              </Text>
            </View>
          </View>
        </Card>

        {/* Quick Status Grid */}
        <View style={styles.grid}>
          <Pressable
            style={styles.gridItem}
            onPress={() => router.push('/(tabs)/battery')}>
            <Card style={styles.statCard}>
              <View style={styles.statTop}>
                <Ionicons
                  name={battery.isCharging ? 'battery-charging' : 'battery-half'}
                  size={18}
                  color={
                    batteryTone === 'success'
                      ? palette.success
                      : batteryTone === 'warning'
                        ? palette.warning
                        : batteryTone === 'danger'
                          ? palette.danger
                          : palette.textMuted
                  }
                />
                <StatusPill
                  label={
                    battery.isCharging
                      ? 'Charging'
                      : batteryConfig.enabled
                        ? 'Guarded'
                        : 'Paused'
                  }
                  tone={batteryConfig.enabled ? batteryTone : 'neutral'}
                />
              </View>
              <Text style={[styles.statValue, { color: palette.text }]}>
                {battery.percent >= 0 ? `${battery.percent}%` : '—'}
              </Text>
              <Text style={[styles.statLabel, { color: palette.textSecondary }]}>
                Battery Level
              </Text>
            </Card>
          </Pressable>

          <Pressable
            style={styles.gridItem}
            onPress={() => router.push('/(tabs)/limits')}>
            <Card style={styles.statCard}>
              <View style={styles.statTop}>
                <Ionicons name="hourglass-outline" size={18} color={palette.primary} />
                <StatusPill
                  label={permissions.hasAccessibility ? 'Enforced' : 'Pending'}
                  tone={permissions.hasAccessibility ? 'success' : 'warning'}
                />
              </View>
              <Text style={[styles.statValue, { color: palette.text }]}>{activeLimitsCount}</Text>
              <Text style={[styles.statLabel, { color: palette.textSecondary }]}>
                Active Restrictions
              </Text>
            </Card>
          </Pressable>

          <Card style={styles.gridItem}>
            <View style={styles.statTop}>
              <Ionicons name="apps-outline" size={18} color={palette.success} />
              <Text style={[styles.miniTag, { color: palette.textMuted }]}>LOCAL</Text>
            </View>
            <Text style={[styles.statValue, { color: palette.text }]}>
              {monitoredAppsCount > 0 ? monitoredAppsCount : '—'}
            </Text>
            <Text style={[styles.statLabel, { color: palette.textSecondary }]}>
              Monitored Apps
            </Text>
          </Card>

          <Pressable
            style={styles.gridItem}
            onPress={() => router.push('/(tabs)/reports')}>
            <Card style={styles.statCard}>
              <View style={styles.statTop}>
                <Ionicons name="calendar-outline" size={18} color={palette.warning} />
                <Text style={[styles.miniTag, { color: palette.textMuted }]}>7D AVG</Text>
              </View>
              <Text style={[styles.statValue, { color: palette.text }]}>
                {weeklySummary.length > 0 ? formatDuration(weeklyAverageMinutes) : '—'}
              </Text>
              <Text style={[styles.statLabel, { color: palette.textSecondary }]}>
                Weekly Avg
              </Text>
            </Card>
          </Pressable>
        </View>

        {/* Most Used Apps */}
        <View style={styles.section}>
          <SectionHeader
            title="Most Used Today"
            subtitle={
              lastRefreshedAt
                ? `Updated ${new Date(lastRefreshedAt).toLocaleTimeString([], {
                    hour: 'numeric',
                    minute: '2-digit',
                  })}`
                : undefined
            }
            actionLabel="Manage Limits"
            onAction={() => router.push('/(tabs)/limits')}
          />

          <Card padded={false}>
            {topApps.length === 0 ? (
              <View style={styles.emptyBlock}>
                <Ionicons name="analytics-outline" size={28} color={palette.textMuted} />
                <Text style={[styles.emptyTitle, { color: palette.text }]}>
                  No usage data yet
                </Text>
                <Text style={[styles.emptyDesc, { color: palette.textSecondary }]}>
                  {permissions.isNativeAvailable
                    ? 'Grant Usage Access to display real Android screen time for your installed apps.'
                    : 'Install the FocusMate Android APK to track real UsageStatsManager activity. No sample data is shown.'}
                </Text>
              </View>
            ) : (
              topApps.map((app, index) => {
                const limit = limitMap.get(app.packageName);
                const denominator =
                  limit && limit.enabled
                    ? limit.limitMinutes
                    : Math.max(1, topApps[0].durationMinutes);
                const ratio = Math.min(1, app.durationMinutes / denominator);
                const isOver = Boolean(limit && limit.enabled && app.durationMinutes >= limit.limitMinutes);
                const isNear = Boolean(
                  limit &&
                    limit.enabled &&
                    !isOver &&
                    limit.limitMinutes - app.durationMinutes <= 5
                );
                const barColor = isOver
                  ? palette.danger
                  : isNear
                    ? palette.warning
                    : palette.primary;

                return (
                  <View
                    key={app.packageName}
                    style={[
                      styles.appRow,
                      index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border },
                    ]}>
                    <AppIcon
                      appName={app.appName}
                      packageName={app.packageName}
                      iconBase64={app.iconBase64}
                      size={40}
                    />
                    <View style={styles.appInfo}>
                      <View style={styles.appTopLine}>
                        <Text style={[styles.appName, { color: palette.text }]} numberOfLines={1}>
                          {app.appName}
                        </Text>
                        <Text
                          style={[
                            styles.appDuration,
                            { color: isOver ? palette.danger : palette.text },
                          ]}>
                          {formatDuration(app.durationMinutes)}
                          {limit && limit.enabled ? ` / ${formatDuration(limit.limitMinutes)}` : ''}
                        </Text>
                      </View>
                      <View style={[styles.barTrack, { backgroundColor: palette.surface }]}>
                        <View
                          style={[
                            styles.barFill,
                            { width: `${Math.max(4, ratio * 100)}%`, backgroundColor: barColor },
                          ]}
                        />
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </Card>
        </View>

        {/* Weekly Trend */}
        <View style={styles.section}>
          <SectionHeader
            title="Weekly Overview"
            subtitle={
              weeklySummary.length > 0
                ? `${formatDuration(weeklyTotalMinutes)} total across ${weeklySummary.length} day(s)`
                : 'Builds automatically as you use FocusMate'
            }
            actionLabel="Full Report"
            onAction={() => router.push('/(tabs)/reports')}
          />
          <Card>
            <WeeklyBarChart
              data={weeklySummary}
              dailyGoalMinutes={settings.dailyGoalMinutes}
              height={164}
            />
          </Card>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scroll: {
    padding: Space.lg,
    gap: Space.lg,
    paddingBottom: Space.xxxl,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.6,
  },
  heading: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.6,
    marginTop: 1,
  },
  shieldBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  shieldText: {
    fontSize: 13,
    fontWeight: '700',
  },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xl,
  },
  heroLeft: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  ringValue: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.6,
    marginTop: 2,
  },
  ringSub: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  heroRight: {
    flex: 1,
    gap: Space.md,
  },
  metricBlock: {
    gap: 2,
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  metricValue: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  metricSmall: {
    fontSize: 13,
    fontWeight: '700',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.md,
  },
  gridItem: {
    width: '48%',
    flexGrow: 1,
  },
  statCard: {
    gap: Space.xs,
  },
  statTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  miniTag: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  section: {
    gap: Space.xs,
  },
  emptyBlock: {
    padding: Space.xxl,
    alignItems: 'center',
    gap: Space.sm,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  emptyDesc: {
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
  },
  appRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    padding: Space.lg,
  },
  appInfo: {
    flex: 1,
    gap: 8,
  },
  appTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.sm,
  },
  appName: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '700',
  },
  appDuration: {
    fontSize: 13,
    fontWeight: '700',
  },
  barTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 3,
  },
});
