import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/AppIcon';
import { Card } from '@/components/Card';
import { LimitEditorModal } from '@/components/LimitEditorModal';
import { PermissionBanner } from '@/components/PermissionBanner';
import { SectionHeader } from '@/components/SectionHeader';
import { StatusPill } from '@/components/StatusPill';
import { Radii, Space } from '@/constants/focusTheme';
import { useApp } from '@/context/AppContext';
import { previewBlockingScreen, tapHaptic } from '@/native/focusMateNative';
import { SUGGESTED_LIMIT_TEMPLATES } from '@/services/storage';
import { formatDuration, formatTimeOfDay } from '@/utils/format';

interface EditingTarget {
  packageName: string;
  appName: string;
  iconBase64?: string | null;
  limitMinutes: number;
  enabled: boolean;
  warnAtFiveMinutes: boolean;
  hasExisting: boolean;
}

export default function LimitsScreen() {
  const {
    palette,
    refreshing,
    refreshAll,
    permissions,
    settings,
    installedApps,
    todayUsage,
    appLimits,
    upsertAppLimit,
    toggleAppLimit,
    deleteAppLimit,
  } = useApp();

  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'limited'>('all');
  const [editing, setEditing] = useState<EditingTarget | null>(null);

  const usageMap = useMemo(() => {
    const m = new Map<string, number>();
    todayUsage.forEach((u) => m.set(u.packageName, u.durationMinutes));
    return m;
  }, [todayUsage]);

  const limitMap = useMemo(() => {
    const m = new Map<string, (typeof appLimits)[number]>();
    appLimits.forEach((l) => m.set(l.packageName, l));
    return m;
  }, [appLimits]);

  const combinedApps = useMemo(() => {
    const seen = new Set<string>();
    const list: {
      packageName: string;
      appName: string;
      iconBase64: string | null;
      isSystemApp: boolean;
      usedMinutes: number;
    }[] = [];

    const add = (
      pkg: string,
      name: string,
      icon: string | null,
      isSystem: boolean
    ) => {
      if (seen.has(pkg)) return;
      if (isSystem && !settings.showSystemApps && !limitMap.has(pkg)) return;
      seen.add(pkg);
      list.push({
        packageName: pkg,
        appName: name,
        iconBase64: icon,
        isSystemApp: isSystem,
        usedMinutes: usageMap.get(pkg) ?? 0,
      });
    };

    installedApps.forEach((a) => add(a.packageName, a.appName, a.iconBase64, a.isSystemApp));
    todayUsage.forEach((u) => add(u.packageName, u.appName, u.iconBase64 ?? null, false));
    appLimits.forEach((l) => add(l.packageName, l.appName, null, false));

    const q = query.trim().toLowerCase();
    return list
      .filter((item) => {
        if (filterMode === 'limited' && !limitMap.has(item.packageName)) return false;
        if (!q) return true;
        return (
          item.appName.toLowerCase().includes(q) ||
          item.packageName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aLim = limitMap.get(a.packageName)?.enabled ? 1 : 0;
        const bLim = limitMap.get(b.packageName)?.enabled ? 1 : 0;
        if (aLim !== bLim) return bLim - aLim;
        if (b.usedMinutes !== a.usedMinutes) return b.usedMinutes - a.usedMinutes;
        return a.appName.localeCompare(b.appName);
      });
  }, [installedApps, todayUsage, appLimits, settings.showSystemApps, limitMap, usageMap, query, filterMode]);

  const openEditor = (pkg: string, name: string, icon?: string | null, defaultMinutes = 30) => {
    const existing = limitMap.get(pkg);
    setEditing({
      packageName: pkg,
      appName: name,
      iconBase64: icon ?? null,
      limitMinutes: existing?.limitMinutes ?? defaultMinutes,
      enabled: existing?.enabled ?? true,
      warnAtFiveMinutes: existing?.warnAtFiveMinutes ?? true,
      hasExisting: Boolean(existing),
    });
  };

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
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.heading, { color: palette.text }]}>App Limits</Text>
            <Text style={[styles.subheading, { color: palette.textSecondary }]}>
              Resets daily at {formatTimeOfDay(settings.resetHour, settings.resetMinute)}
            </Text>
          </View>
          {permissions.isNativeAvailable ? (
            <Pressable
              onPress={() => void previewBlockingScreen('Instagram', 30, 30)}
              style={[styles.previewBtn, { backgroundColor: palette.card, borderColor: palette.border }]}>
              <Ionicons name="eye-outline" size={16} color={palette.primary} />
              <Text style={[styles.previewBtnText, { color: palette.primary }]}>Test Block</Text>
            </Pressable>
          ) : null}
        </View>

        {!permissions.isNativeAvailable ? (
          <PermissionBanner
            title="Configure Limits Now"
            description="Limits you set here are saved locally and sync straight into the native Android AccessibilityService once you install the FocusMate APK."
            actionLabel="Permission guide"
            icon="lock-closed-outline"
            tone="primary"
            onPress={() => router.push('/permissions')}
          />
        ) : !permissions.hasAccessibility ? (
          <PermissionBanner
            title="Accessibility Permission Required to Block"
            description="FocusMate only observes app-open events (never screen text) to launch the blocking screen when a daily limit expires."
            actionLabel="Enable Accessibility"
            icon="lock-closed-outline"
            tone="warning"
            onPress={() => router.push('/permissions')}
          />
        ) : null}

        {/* Search & Filter */}
        <View style={styles.controlsRow}>
          <View
            style={[
              styles.searchWrap,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}>
            <Ionicons name="search" size={17} color={palette.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search apps..."
              placeholderTextColor={palette.textMuted}
              style={[styles.searchInput, { color: palette.text }]}
            />
            {query.length > 0 ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <Ionicons name="close-circle" size={17} color={palette.textMuted} />
              </Pressable>
            ) : null}
          </View>

          <View style={[styles.segment, { backgroundColor: palette.card, borderColor: palette.border }]}>
            {(['all', 'limited'] as const).map((mode) => {
              const active = filterMode === mode;
              return (
                <Pressable
                  key={mode}
                  onPress={() => setFilterMode(mode)}
                  style={[
                    styles.segItem,
                    active && { backgroundColor: palette.primary },
                  ]}>
                  <Text
                    style={[
                      styles.segText,
                      { color: active ? '#FFFFFF' : palette.textSecondary },
                    ]}>
                    {mode === 'all' ? 'All' : 'Active'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Quick-Add Popular Presets */}
        <View style={styles.section}>
          <SectionHeader
            title="Quick Presets"
            subtitle="One-tap templates for commonly distracting apps"
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.templateRow}>
            {SUGGESTED_LIMIT_TEMPLATES.map((tpl) => {
              const existing = limitMap.get(tpl.packageName);
              return (
                <Pressable
                  key={tpl.packageName}
                  onPress={() => {
                    void tapHaptic();
                    openEditor(tpl.packageName, tpl.appName, null, tpl.suggestedMinutes);
                  }}
                  style={({ pressed }) => [
                    styles.templateChip,
                    {
                      backgroundColor: existing?.enabled
                        ? palette.primarySoft
                        : palette.card,
                      borderColor: existing?.enabled
                        ? palette.primary
                        : palette.border,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}>
                  <AppIcon
                    appName={tpl.appName}
                    packageName={tpl.packageName}
                    size={28}
                  />
                  <View>
                    <Text style={[styles.tplName, { color: palette.text }]}>{tpl.appName}</Text>
                    <Text style={[styles.tplMeta, { color: existing?.enabled ? palette.primary : palette.textSecondary }]}>
                      {existing ? `${existing.limitMinutes}m` : `${tpl.suggestedMinutes}m preset`}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* App List */}
        <View style={styles.section}>
          <SectionHeader
            title={filterMode === 'limited' ? 'Configured Limits' : 'Apps'}
            subtitle={`${combinedApps.length} shown`}
          />

          <Card padded={false}>
            {combinedApps.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="hourglass-outline" size={28} color={palette.textMuted} />
                <Text style={[styles.emptyTitle, { color: palette.text }]}>
                  {filterMode === 'limited' ? 'No limits configured yet' : 'No apps found'}
                </Text>
                <Text style={[styles.emptyDesc, { color: palette.textSecondary }]}>
                  {filterMode === 'limited'
                    ? 'Tap any Quick Preset above or switch to "All" to configure a daily limit.'
                    : permissions.isNativeAvailable
                      ? 'Try clearing your search or pull down to reload installed Android apps.'
                      : 'Install the FocusMate Android APK to auto-discover all installed apps, or tap any Quick Preset above.'}
                </Text>
              </View>
            ) : (
              combinedApps.map((app, idx) => {
                const limit = limitMap.get(app.packageName);
                const enabled = Boolean(limit?.enabled);
                const limitMins = limit?.limitMinutes ?? 0;
                const remaining = enabled ? Math.max(0, limitMins - app.usedMinutes) : 0;
                const isReached = enabled && app.usedMinutes >= limitMins;
                const isWarning = enabled && !isReached && remaining <= 5;
                const ratio = enabled && limitMins > 0 ? Math.min(1, app.usedMinutes / limitMins) : 0;

                return (
                  <Pressable
                    key={app.packageName}
                    onPress={() => openEditor(app.packageName, app.appName, app.iconBase64, 30)}
                    style={({ pressed }) => [
                      styles.appRow,
                      idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border },
                      pressed && { backgroundColor: palette.cardElevated },
                    ]}>
                    <AppIcon
                      appName={app.appName}
                      packageName={app.packageName}
                      iconBase64={app.iconBase64}
                      size={42}
                    />
                    <View style={styles.appMain}>
                      <View style={styles.appLine}>
                        <Text style={[styles.appName, { color: palette.text }]} numberOfLines={1}>
                          {app.appName}
                        </Text>
                        {isReached ? (
                          <StatusPill label="Limit hit" tone="danger" />
                        ) : isWarning ? (
                          <StatusPill label={`${Math.ceil(remaining)}m left`} tone="warning" />
                        ) : enabled ? (
                          <StatusPill label={formatDuration(limitMins)} tone="primary" />
                        ) : null}
                      </View>
                      <Text style={[styles.appSub, { color: palette.textSecondary }]} numberOfLines={1}>
                        {app.usedMinutes > 0
                          ? `Used ${formatDuration(app.usedMinutes)} today`
                          : permissions.hasUsageAccess
                            ? '0m used today'
                            : 'Tap to set daily limit'}
                        {enabled && !isReached ? ` · ${formatDuration(remaining)} left` : ''}
                      </Text>
                      {enabled ? (
                        <View style={[styles.track, { backgroundColor: palette.surface }]}>
                          <View
                            style={[
                              styles.fill,
                              {
                                width: `${Math.max(3, ratio * 100)}%`,
                                backgroundColor: isReached
                                  ? palette.danger
                                  : isWarning
                                    ? palette.warning
                                    : palette.primary,
                              },
                            ]}
                          />
                        </View>
                      ) : null}
                    </View>
                    {limit ? (
                      <Switch
                        value={limit.enabled}
                        onValueChange={(v) => {
                          void tapHaptic();
                          void toggleAppLimit(app.packageName, v);
                        }}
                        trackColor={{ false: palette.border, true: palette.primary }}
                        thumbColor="#FFFFFF"
                      />
                    ) : (
                      <Ionicons name="add-circle-outline" size={22} color={palette.primary} />
                    )}
                  </Pressable>
                );
              })
            )}
          </Card>
        </View>
      </ScrollView>

      {editing ? (
        <LimitEditorModal
          visible={Boolean(editing)}
          appName={editing.appName}
          packageName={editing.packageName}
          iconBase64={editing.iconBase64}
          initialMinutes={editing.limitMinutes}
          initialEnabled={editing.enabled}
          initialWarnFive={editing.warnAtFiveMinutes}
          hasExistingLimit={editing.hasExisting}
          onClose={() => setEditing(null)}
          onSave={async (payload) => {
            await upsertAppLimit({
              packageName: editing.packageName,
              appName: editing.appName,
              limitMinutes: payload.limitMinutes,
              enabled: payload.enabled,
              warnAtFiveMinutes: payload.warnAtFiveMinutes,
            });
            setEditing(null);
          }}
          onDelete={async () => {
            await deleteAppLimit(editing.packageName);
            setEditing(null);
          }}
        />
      ) : null}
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space.md,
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
  previewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  previewBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  controlsRow: {
    flexDirection: 'row',
    gap: Space.sm,
    alignItems: 'center',
  },
  searchWrap: {
    flex: 1,
    height: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: Space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  segment: {
    flexDirection: 'row',
    height: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 3,
  },
  segItem: {
    paddingHorizontal: 12,
    borderRadius: Radii.sm,
    justifyContent: 'center',
  },
  segText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  section: {
    gap: Space.xs,
  },
  templateRow: {
    gap: Space.sm,
    paddingVertical: 2,
  },
  templateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  tplName: {
    fontSize: 13,
    fontWeight: '700',
  },
  tplMeta: {
    fontSize: 11,
    fontWeight: '600',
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
  appRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    padding: Space.lg,
  },
  appMain: {
    flex: 1,
    gap: 4,
  },
  appLine: {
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
  appSub: {
    fontSize: 12,
  },
  track: {
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: 4,
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
});
