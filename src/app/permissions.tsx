import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card } from '@/components/Card';
import { StatusPill } from '@/components/StatusPill';
import { Radii, Space } from '@/constants/focusTheme';
import { useApp } from '@/context/AppContext';
import {
  openAccessibilitySettings,
  openBatteryOptimizationSettings,
  openNotificationSettings,
  openUsageAccessSettings,
} from '@/native/focusMateNative';

interface PermCardProps {
  title: string;
  subtitle: string;
  whyNeeded: string;
  granted: boolean;
  icon: keyof typeof Ionicons.glyphMap;
  actionLabel: string;
  onPress: () => void;
  nativeOnly?: boolean;
  isNativeAvailable: boolean;
}

function PermissionCard({
  title,
  subtitle,
  whyNeeded,
  granted,
  icon,
  actionLabel,
  onPress,
  nativeOnly = false,
  isNativeAvailable,
}: PermCardProps) {
  const { palette } = useApp();
  const statusTone = granted ? 'success' : nativeOnly && !isNativeAvailable ? 'neutral' : 'warning';
  const statusLabel = granted
    ? 'Granted'
    : nativeOnly && !isNativeAvailable
      ? 'APK Only'
      : 'Needed';

  return (
    <Card style={styles.permCard}>
      <View style={styles.permHeader}>
        <View
          style={[
            styles.iconCircle,
            { backgroundColor: granted ? palette.successSoft : palette.primarySoft },
          ]}>
          <Ionicons
            name={icon}
            size={20}
            color={granted ? palette.success : palette.primary}
          />
        </View>
        <View style={styles.permTitleWrap}>
          <Text style={[styles.permTitle, { color: palette.text }]}>{title}</Text>
          <Text style={[styles.permSub, { color: palette.textSecondary }]}>{subtitle}</Text>
        </View>
        <StatusPill label={statusLabel} tone={statusTone} dot />
      </View>

      <Text style={[styles.whyText, { color: palette.textSecondary }]}>{whyNeeded}</Text>

      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.actionBtn,
          {
            backgroundColor: granted ? palette.surface : palette.primary,
            opacity: pressed ? 0.85 : 1,
          },
        ]}>
        <Text
          style={[
            styles.actionBtnText,
            { color: granted ? palette.text : '#FFFFFF' },
          ]}>
          {granted ? 'Manage in Settings' : actionLabel}
        </Text>
        <Ionicons
          name="open-outline"
          size={15}
          color={granted ? palette.textSecondary : '#FFFFFF'}
        />
      </Pressable>
    </Card>
  );
}

export default function PermissionsScreen() {
  const { palette, permissions, requestNotifications, refreshAll } = useApp();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={[styles.backBtn, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Ionicons name="close" size={20} color={palette.text} />
        </Pressable>
        <View style={styles.headerTitleWrap}>
          <Text style={[styles.title, { color: palette.text }]}>Android Permissions</Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            All processing stays locally on your phone
          </Text>
        </View>
        <Pressable
          onPress={() => void refreshAll({ includeApps: true })}
          hitSlop={10}
          style={[styles.backBtn, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <Ionicons name="refresh" size={18} color={palette.primary} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}>
        {!permissions.isNativeAvailable ? (
          <Card style={{ borderColor: `${palette.warning}66`, backgroundColor: palette.warningSoft }}>
            <Text style={[styles.noticeTitle, { color: palette.warning }]}>
              Preview Mode Detected (Expo Go / Web)
            </Text>
            <Text style={[styles.noticeBody, { color: palette.textSecondary }]}>
              Custom Kotlin modules (UsageStatsManager, AccessibilityService, foreground battery
              broadcast service) require installing the FocusMate APK built with EAS Build. You can
              preview the UI and configure preferences here right now.
            </Text>
          </Card>
        ) : null}

        <PermissionCard
          title="Usage Access"
          subtitle="Reads daily screen time via UsageStatsManager"
          whyNeeded="Allows FocusMate to retrieve today's and the past 7 days of foreground usage duration for installed apps. Data is stored only on your device."
          granted={permissions.hasUsageAccess}
          icon="stats-chart-outline"
          actionLabel="Open Usage Access Settings"
          onPress={() => void openUsageAccessSettings()}
          nativeOnly
          isNativeAvailable={permissions.isNativeAvailable}
        />

        <PermissionCard
          title="Accessibility Service"
          subtitle="Enforces your configured daily app limits"
          whyNeeded="Disclosure: FocusMate listens strictly to window-state change events (package name only) to show its blocking screen when an app reaches your configured limit. It has canRetrieveWindowContent disabled, does NOT read screen text, messages, passwords, or keystrokes, and never uploads data."
          granted={permissions.hasAccessibility}
          icon="lock-closed-outline"
          actionLabel="Open Accessibility Settings"
          onPress={() => void openAccessibilitySettings()}
          nativeOnly
          isNativeAvailable={permissions.isNativeAvailable}
        />

        <PermissionCard
          title="Notifications"
          subtitle="Low-battery alerts & 5-minute app warnings"
          whyNeeded="Used to show battery threshold alerts (visible on lock screen per your Android privacy settings), the persistent Battery Guard status bar item, and 5-minute limit warnings."
          granted={permissions.hasNotificationPermission}
          icon="notifications-outline"
          actionLabel="Allow Notifications"
          onPress={async () => {
            const granted = await requestNotifications();
            if (!granted) {
              await openNotificationSettings();
            }
          }}
          isNativeAvailable={permissions.isNativeAvailable}
        />

        <PermissionCard
          title="Ignore Battery Optimization"
          subtitle="Keeps Battery Guard reliable in the background"
          whyNeeded="Many Android manufacturers aggressively pause background services. Exempting FocusMate lets the native battery receiver stay ready for 20%, 15%, and 10% alerts."
          granted={permissions.isBatteryOptimizationIgnored}
          icon="battery-charging-outline"
          actionLabel="Disable Optimization"
          onPress={() => void openBatteryOptimizationSettings()}
          nativeOnly
          isNativeAvailable={permissions.isNativeAvailable}
        />

        <Card style={styles.privacyBox}>
          <Ionicons name="shield-checkmark-outline" size={20} color={palette.success} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[styles.privacyTitle, { color: palette.text }]}>
              Important Android Transparency Note
            </Text>
            <Text style={[styles.privacyText, { color: palette.textSecondary }]}>
              FocusMate has zero ads, zero analytics, zero accounts, and zero cloud servers. No
              app restriction on Android can be mathematically impossible to bypass (users always
              retain OS control via Settings), so FocusMate focuses on transparent, reliable
              self-control with an optional logged 5-minute emergency override.
            </Text>
          </View>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleWrap: {
    flex: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 12,
    marginTop: 1,
  },
  scroll: {
    padding: Space.lg,
    gap: Space.md,
    paddingBottom: Space.xxxl,
  },
  noticeTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  noticeBody: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  permCard: {
    gap: Space.md,
  },
  permHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permTitleWrap: {
    flex: 1,
    gap: 2,
  },
  permTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  permSub: {
    fontSize: 12,
  },
  whyText: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  actionBtn: {
    height: 44,
    borderRadius: Radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  privacyBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Space.md,
  },
  privacyTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  privacyText: {
    fontSize: 12,
    lineHeight: 17.5,
  },
});
