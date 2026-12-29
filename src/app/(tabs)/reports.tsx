import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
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
import { SectionHeader } from '@/components/SectionHeader';
import { StatusPill } from '@/components/StatusPill';
import { WeeklyBarChart } from '@/components/WeeklyBarChart';
import { Radii, Space } from '@/constants/focusTheme';
import { useApp } from '@/context/AppContext';
import { formatDuration, formatTimestamp } from '@/utils/format';

type ReportTab = 'usage' | 'violations' | 'battery';

export default function ReportsScreen() {
  const {
    palette,
    refreshing,
    refreshAll,
    settings,
    todayUsage,
    weeklySummary,
    totalScreenMinutesToday,
    violations,
    batteryAlerts,
  } = useApp();

  const [tab, setTab] = useState<ReportTab>('usage');

  const weeklyTotal = weeklySummary.reduce((sum, d) => sum + d.totalMinutes, 0);
  const weeklyAvg = weeklySummary.length > 0 ? weeklyTotal / weeklySummary.length : 0;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refreshAll()}
            tintColor={palette.primary}
            colors={[palette.primary]}
          />
        }>
        <View>
          <Text style={[styles.heading, { color: palette.text }]}>Reports & History</Text>
          <Text style={[styles.subheading, { color: palette.textSecondary }]}>
            Stored privately in local SQLite on your device
          </Text>
        </View>

        {/* Summary Row */}
        <View style={styles.summaryRow}>
          <Card style={styles.summaryCard}>
            <Text style={[styles.sumLabel, { color: palette.textSecondary }]}>TODAY</Text>
            <Text style={[styles.sumValue, { color: palette.primary }]}>
              {todayUsage.length > 0 ? formatDuration(totalScreenMinutesToday) : '—'}
            </Text>
          </Card>
          <Card style={styles.summaryCard}>
            <Text style={[styles.sumLabel, { color: palette.textSecondary }]}>7D TOTAL</Text>
            <Text style={[styles.sumValue, { color: palette.text }]}>
              {weeklySummary.length > 0 ? formatDuration(weeklyTotal) : '—'}
            </Text>
          </Card>
          <Card style={styles.summaryCard}>
            <Text style={[styles.sumLabel, { color: palette.textSecondary }]}>7D AVG</Text>
            <Text style={[styles.sumValue, { color: palette.success }]}>
              {weeklySummary.length > 0 ? formatDuration(weeklyAvg) : '—'}
            </Text>
          </Card>
        </View>

        {/* Weekly Chart */}
        <Card>
          <SectionHeader
            title="Daily Screen Time"
            subtitle="Last 7 reset cycles"
          />
          <WeeklyBarChart
            data={weeklySummary}
            dailyGoalMinutes={settings.dailyGoalMinutes}
            height={176}
          />
        </Card>

        {/* Segmented Tabs */}
        <View style={[styles.tabs, { backgroundColor: palette.card, borderColor: palette.border }]}>
          {(
            [
              { id: 'usage', label: `Apps (${todayUsage.length})` },
              { id: 'violations', label: `Limits (${violations.length})` },
              { id: 'battery', label: `Battery (${batteryAlerts.length})` },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setTab(item.id)}
                style={[styles.tabItem, active && { backgroundColor: palette.primary }]}>
                <Text
                  style={[
                    styles.tabText,
                    { color: active ? '#FFFFFF' : palette.textSecondary },
                  ]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Tab Content */}
        {tab === 'usage' ? (
          <Card padded={false}>
            {todayUsage.length === 0 ? (
              <EmptyState
                icon="bar-chart-outline"
                title="No usage breakdown yet"
                description="Once Usage Access is granted in the Android APK, per-application usage and launch counts appear here."
              />
            ) : (
              todayUsage.map((app, idx) => {
                const max = Math.max(1, todayUsage[0].durationMinutes);
                const pct = Math.min(100, (app.durationMinutes / max) * 100);
                return (
                  <View
                    key={app.packageName}
                    style={[
                      styles.row,
                      idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border },
                    ]}>
                    <AppIcon
                      appName={app.appName}
                      packageName={app.packageName}
                      iconBase64={app.iconBase64}
                      size={38}
                    />
                    <View style={styles.rowMain}>
                      <View style={styles.rowTop}>
                        <Text style={[styles.rowTitle, { color: palette.text }]} numberOfLines={1}>
                          {app.appName}
                        </Text>
                        <Text style={[styles.rowValue, { color: palette.text }]}>
                          {formatDuration(app.durationMinutes)}
                        </Text>
                      </View>
                      <View style={styles.rowBottom}>
                        <View style={[styles.barTrack, { backgroundColor: palette.surface }]}>
                          <View
                            style={[
                              styles.barFill,
                              { width: `${Math.max(3, pct)}%`, backgroundColor: palette.primary },
                            ]}
                          />
                        </View>
                        {app.launchCount > 0 ? (
                          <Text style={[styles.launchText, { color: palette.textMuted }]}>
                            {app.launchCount}x
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </Card>
        ) : null}

        {tab === 'violations' ? (
          <Card padded={false}>
            {violations.length === 0 ? (
              <EmptyState
                icon="shield-checkmark-outline"
                title="No limit violations logged"
                description="Blocked attempts and 5-minute emergency overrides are logged locally here."
              />
            ) : (
              violations.map((v, idx) => (
                <View
                  key={v.id}
                  style={[
                    styles.row,
                    idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border },
                  ]}>
                  <View
                    style={[
                      styles.eventIcon,
                      {
                        backgroundColor:
                          v.action === 'override_5m'
                            ? palette.warningSoft
                            : palette.dangerSoft,
                      },
                    ]}>
                    <Ionicons
                      name={v.action === 'override_5m' ? 'timer-outline' : 'ban-outline'}
                      size={18}
                      color={v.action === 'override_5m' ? palette.warning : palette.danger}
                    />
                  </View>
                  <View style={styles.rowMain}>
                    <View style={styles.rowTop}>
                      <Text style={[styles.rowTitle, { color: palette.text }]}>{v.appName}</Text>
                      <StatusPill
                        label={v.action === 'override_5m' ? 'Override 5m' : 'Blocked'}
                        tone={v.action === 'override_5m' ? 'warning' : 'danger'}
                      />
                    </View>
                    <Text style={[styles.rowSub, { color: palette.textSecondary }]}>
                      {v.usedMinutes}m used / {v.limitMinutes}m limit · {formatTimestamp(v.timestamp)}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </Card>
        ) : null}

        {tab === 'battery' ? (
          <Card padded={false}>
            {batteryAlerts.length === 0 ? (
              <EmptyState
                icon="battery-half-outline"
                title="No battery alerts triggered yet"
                description="Triggered low, critical, emergency, and test alerts will be recorded in SQLite here."
              />
            ) : (
              batteryAlerts.map((b, idx) => {
                const tone =
                  b.threshold <= 10 ? 'danger' : b.threshold <= 15 ? 'warning' : 'primary';
                const color =
                  tone === 'danger'
                    ? palette.danger
                    : tone === 'warning'
                      ? palette.warning
                      : palette.primary;
                return (
                  <View
                    key={b.id}
                    style={[
                      styles.row,
                      idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border },
                    ]}>
                    <View style={[styles.eventIcon, { backgroundColor: `${color}22` }]}>
                      <Ionicons name="battery-dead-outline" size={18} color={color} />
                    </View>
                    <View style={styles.rowMain}>
                      <View style={styles.rowTop}>
                        <Text style={[styles.rowTitle, { color: palette.text }]}>
                          Battery at {b.batteryPercent}%
                        </Text>
                        <StatusPill label={`≤ ${b.threshold}%`} tone={tone} />
                      </View>
                      <Text style={[styles.rowSub, { color: palette.textSecondary }]}>
                        {[
                          b.notified ? 'Notified' : null,
                          b.spokeVoice ? 'Voice' : null,
                          b.vibrated ? 'Vibrated' : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'Logged'}{' '}
                        · {formatTimestamp(b.timestamp)}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </Card>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function EmptyState({
  icon,
  title,
  description,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
}) {
  const { palette } = useApp();
  return (
    <View style={styles.emptyBox}>
      <Ionicons name={icon} size={28} color={palette.textMuted} />
      <Text style={[styles.emptyTitle, { color: palette.text }]}>{title}</Text>
      <Text style={[styles.emptyDesc, { color: palette.textSecondary }]}>{description}</Text>
    </View>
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
  heading: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  subheading: {
    fontSize: 13,
    marginTop: 2,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: Space.sm,
  },
  summaryCard: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: Space.lg,
  },
  sumLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  sumValue: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  tabs: {
    flexDirection: 'row',
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  tabItem: {
    flex: 1,
    height: 38,
    borderRadius: Radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    padding: Space.lg,
  },
  rowMain: {
    flex: 1,
    gap: 5,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.sm,
  },
  rowTitle: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '700',
  },
  rowValue: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  rowSub: {
    fontSize: 12,
  },
  rowBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
  },
  barTrack: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 3,
  },
  launchText: {
    fontSize: 11,
    fontWeight: '600',
    minWidth: 24,
    textAlign: 'right',
  },
  eventIcon: {
    width: 38,
    height: 38,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBox: {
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
});
