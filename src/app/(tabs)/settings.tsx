import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card } from '@/components/Card';
import { ConfirmModal } from '@/components/ConfirmModal';
import { SectionHeader } from '@/components/SectionHeader';
import { StatusPill } from '@/components/StatusPill';
import { Radii, Space } from '@/constants/focusTheme';
import { useApp } from '@/context/AppContext';
import {
  openAccessibilitySettings,
  openNotificationSettings,
  openUsageAccessSettings,
  tapHaptic,
} from '@/native/focusMateNative';
import { formatDuration, formatTimeOfDay } from '@/utils/format';

const RESET_HOUR_OPTIONS = [0, 2, 3, 4, 5, 6];

export default function SettingsScreen() {
  const {
    palette,
    settings,
    permissions,
    updateSettings,
    resetAllLocalData,
  } = useApp();

  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  const adjustGoal = (delta: number) => {
    const next = Math.min(720, Math.max(30, settings.dailyGoalMinutes + delta));
    void tapHaptic();
    void updateSettings({ dailyGoalMinutes: next });
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View>
          <Text style={[styles.heading, { color: palette.text }]}>Settings</Text>
          <Text style={[styles.subheading, { color: palette.textSecondary }]}>
            Appearance, monitoring rules & local privacy
          </Text>
        </View>

        {/* Appearance & Goal */}
        <View style={styles.section}>
          <SectionHeader title="Preferences" />
          <Card padded={false}>
            <View style={styles.row}>
              <View style={[styles.iconBox, { backgroundColor: palette.primarySoft }]}>
                <Ionicons
                  name={settings.themeMode === 'dark' ? 'moon' : 'sunny'}
                  size={18}
                  color={palette.primary}
                />
              </View>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: palette.text }]}>App Theme</Text>
                <Text style={[styles.rowSub, { color: palette.textSecondary }]}>
                  {settings.themeMode === 'dark' ? 'Deep Navy Dark' : 'Clean Light'}
                </Text>
              </View>
              <View style={[styles.themeSwitch, { backgroundColor: palette.surface }]}>
                {(['dark', 'light'] as const).map((mode) => {
                  const active = settings.themeMode === mode;
                  return (
                    <Pressable
                      key={mode}
                      onPress={() => {
                        void tapHaptic();
                        void updateSettings({ themeMode: mode });
                      }}
                      style={[
                        styles.themeOption,
                        active && { backgroundColor: palette.primary },
                      ]}>
                      <Text
                        style={[
                          styles.themeOptionText,
                          { color: active ? '#FFFFFF' : palette.textSecondary },
                        ]}>
                        {mode === 'dark' ? 'Dark' : 'Light'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View
              style={[
                styles.row,
                { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border },
              ]}>
              <View style={[styles.iconBox, { backgroundColor: palette.successSoft }]}>
                <Ionicons name="flag-outline" size={18} color={palette.success} />
              </View>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: palette.text }]}>Daily Screen-Time Goal</Text>
                <Text style={[styles.rowSub, { color: palette.textSecondary }]}>
                  {formatDuration(settings.dailyGoalMinutes)} per day
                </Text>
              </View>
              <View style={styles.stepper}>
                <Pressable
                  onPress={() => adjustGoal(-30)}
                  style={[styles.stepBtn, { backgroundColor: palette.surface }]}>
                  <Ionicons name="remove" size={18} color={palette.text} />
                </Pressable>
                <Pressable
                  onPress={() => adjustGoal(30)}
                  style={[styles.stepBtn, { backgroundColor: palette.surface }]}>
                  <Ionicons name="add" size={18} color={palette.text} />
                </Pressable>
              </View>
            </View>

            <View
              style={[
                styles.resetRow,
                { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border },
              ]}>
              <Text style={[styles.rowTitle, { color: palette.text }]}>
                Daily Reset Time ({formatTimeOfDay(settings.resetHour, settings.resetMinute)})
              </Text>
              <Text style={[styles.rowSub, { color: palette.textSecondary, marginBottom: 8 }]}>
                App limits & daily counters reset at this time each day
              </Text>
              <View style={styles.hourChips}>
                {RESET_HOUR_OPTIONS.map((hour) => {
                  const active = settings.resetHour === hour;
                  return (
                    <Pressable
                      key={hour}
                      onPress={() => {
                        void tapHaptic();
                        void updateSettings({ resetHour: hour, resetMinute: 0 });
                      }}
                      style={[
                        styles.hourChip,
                        {
                          backgroundColor: active ? palette.primarySoft : palette.surface,
                          borderColor: active ? palette.primary : palette.border,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.hourChipText,
                          { color: active ? palette.primary : palette.textSecondary },
                        ]}>
                        {formatTimeOfDay(hour, 0).replace(':00 ', ' ')}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View
              style={[
                styles.row,
                { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border },
              ]}>
              <View style={[styles.iconBox, { backgroundColor: palette.warningSoft }]}>
                <Ionicons name="apps-outline" size={18} color={palette.warning} />
              </View>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: palette.text }]}>Show System Apps</Text>
                <Text style={[styles.rowSub, { color: palette.textSecondary }]}>
                  Include pre-installed system apps in App Limits list
                </Text>
              </View>
              <Switch
                value={settings.showSystemApps}
                onValueChange={(v) => void updateSettings({ showSystemApps: v })}
                trackColor={{ false: palette.border, true: palette.primary }}
                thumbColor="#FFFFFF"
              />
            </View>
          </Card>
        </View>

        {/* Permission Statuses */}
        <View style={styles.section}>
          <SectionHeader
            title="Android Permissions"
            actionLabel="Setup Guide"
            onAction={() => router.push('/permissions')}
          />
          <Card padded={false}>
            <PermRow
              title="Usage Access"
              granted={permissions.hasUsageAccess}
              nativeAvailable={permissions.isNativeAvailable}
              onPress={() => void openUsageAccessSettings()}
            />
            <PermRow
              title="Accessibility Service"
              granted={permissions.hasAccessibility}
              nativeAvailable={permissions.isNativeAvailable}
              onPress={() => void openAccessibilitySettings()}
              borderTop
            />
            <PermRow
              title="Notifications"
              granted={permissions.hasNotificationPermission}
              nativeAvailable={true}
              onPress={() => void openNotificationSettings()}
              borderTop
            />
          </Card>
        </View>

        {/* Privacy & Data */}
        <View style={styles.section}>
          <SectionHeader title="Privacy & Data" />
          <Card style={styles.privacyCard}>
            <View style={styles.privacyHeader}>
              <Ionicons name="shield-checkmark" size={20} color={palette.success} />
              <Text style={[styles.privacyTitle, { color: palette.text }]}>
                100% Local & Private
              </Text>
            </View>
            <Text style={[styles.privacyText, { color: palette.textSecondary }]}>
              FocusMate operates entirely offline with zero ads, zero tracking SDKs, zero cloud
              uploads, and no account sign-in. Accessibility access is strictly scoped to package
              window-state changes to enforce your own daily limits—window text and keystrokes are
              never read.
            </Text>
          </Card>

          <Pressable
            onPress={() => setConfirmResetOpen(true)}
            style={({ pressed }) => [
              styles.dangerBtn,
              {
                backgroundColor: palette.dangerSoft,
                borderColor: `${palette.danger}55`,
                opacity: pressed ? 0.8 : 1,
              },
            ]}>
            <Ionicons name="trash-outline" size={18} color={palette.danger} />
            <Text style={[styles.dangerBtnText, { color: palette.danger }]}>
              Reset All Local Data
            </Text>
          </Pressable>
        </View>

        {/* About */}
        <Card style={styles.aboutCard}>
          <Text style={[styles.aboutName, { color: palette.text }]}>FocusMate</Text>
          <Text style={[styles.aboutMeta, { color: palette.textSecondary }]}>
            Version {appVersion} · Personal Digital Wellbeing & Battery Guard
          </Text>
          <Text style={[styles.aboutMeta, { color: palette.textMuted }]}>
            Runtime: {permissions.isNativeAvailable ? 'Native Android Build' : 'Expo Preview Mode'}
          </Text>
        </Card>
      </ScrollView>

      <ConfirmModal
        visible={confirmResetOpen}
        title="Reset All Local Data?"
        message="This will delete all saved app limits, usage snapshots, limit violation logs, battery alert history, and settings stored on this device. This cannot be undone."
        confirmLabel="Reset Data"
        destructive
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={async () => {
          await resetAllLocalData();
          setConfirmResetOpen(false);
        }}
      />
    </SafeAreaView>
  );
}

function PermRow({
  title,
  granted,
  nativeAvailable,
  onPress,
  borderTop = false,
}: {
  title: string;
  granted: boolean;
  nativeAvailable: boolean;
  onPress: () => void;
  borderTop?: boolean;
}) {
  const { palette } = useApp();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.row,
        borderTop && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border },
      ]}>
      <Text style={[styles.rowTitle, { color: palette.text, flex: 1 }]}>{title}</Text>
      <StatusPill
        label={granted ? 'Active' : nativeAvailable ? 'Off' : 'APK Only'}
        tone={granted ? 'success' : nativeAvailable ? 'warning' : 'neutral'}
        dot
      />
      <Ionicons name="chevron-forward" size={16} color={palette.textMuted} />
    </Pressable>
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
  section: {
    gap: Space.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    padding: Space.lg,
  },
  resetRow: {
    padding: Space.lg,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: Radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  rowSub: {
    fontSize: 12,
  },
  themeSwitch: {
    flexDirection: 'row',
    borderRadius: Radii.sm,
    padding: 3,
    gap: 2,
  },
  themeOption: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 7,
  },
  themeOptionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  stepper: {
    flexDirection: 'row',
    gap: 6,
  },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hourChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.sm,
  },
  hourChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  hourChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  privacyCard: {
    gap: Space.sm,
  },
  privacyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  privacyTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  privacyText: {
    fontSize: 12.5,
    lineHeight: 18.5,
  },
  dangerBtn: {
    height: 48,
    borderRadius: Radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: Space.sm,
  },
  dangerBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  aboutCard: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: Space.xl,
  },
  aboutName: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  aboutMeta: {
    fontSize: 12,
    textAlign: 'center',
  },
});
