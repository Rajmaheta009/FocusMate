import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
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

import { BatteryGauge } from '@/components/BatteryGauge';
import { Card } from '@/components/Card';
import { PermissionBanner } from '@/components/PermissionBanner';
import { SectionHeader } from '@/components/SectionHeader';
import { StatusPill } from '@/components/StatusPill';
import { ThresholdModal } from '@/components/ThresholdModal';
import { Radii, Space } from '@/constants/focusTheme';
import { useApp } from '@/context/AppContext';
import { previewVoiceMessage, tapHaptic } from '@/native/focusMateNative';

export default function BatteryScreen() {
  const {
    palette,
    refreshing,
    refreshAll,
    battery,
    batteryConfig,
    permissions,
    updateBatteryConfig,
    toggleBatteryService,
    runTestBatteryAlert,
  } = useApp();

  const [thresholdModalVisible, setThresholdModalVisible] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testNotice, setTestNotice] = useState<string | null>(null);

  const handleAddThreshold = (percent: number) => {
    void updateBatteryConfig({
      thresholds: [...batteryConfig.thresholds, percent],
    });
  };

  const handleRemoveThreshold = (percent: number) => {
    if (batteryConfig.thresholds.length <= 1) return;
    void updateBatteryConfig({
      thresholds: batteryConfig.thresholds.filter((t) => t !== percent),
    });
  };

  const handleTestAlert = async () => {
    setTesting(true);
    setTestNotice(null);
    try {
      const sampleLevel = batteryConfig.thresholds[0] ?? 20;
      await runTestBatteryAlert(sampleLevel);
      setTestNotice(`Triggered test alert for ${sampleLevel}% (check notification, voice & vibration).`);
    } finally {
      setTesting(false);
    }
  };

  const adjustRate = (delta: number) => {
    const next = Math.round(Math.min(1.6, Math.max(0.6, batteryConfig.speechRate + delta)) * 20) / 20;
    void updateBatteryConfig({ speechRate: next });
  };

  const adjustPitch = (delta: number) => {
    const next = Math.round(Math.min(1.5, Math.max(0.7, batteryConfig.speechPitch + delta)) * 20) / 20;
    void updateBatteryConfig({ speechPitch: next });
  };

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
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.heading, { color: palette.text }]}>Battery Alerts</Text>
            <Text style={[styles.subheading, { color: palette.textSecondary }]}>
              Smart voice, vibration & lock-screen alerts
            </Text>
          </View>
          <StatusPill
            label={
              permissions.isNativeAvailable
                ? permissions.isBatteryServiceRunning
                  ? 'Guard Active'
                  : 'Service Off'
                : 'Preview'
            }
            tone={
              permissions.isNativeAvailable
                ? permissions.isBatteryServiceRunning
                  ? 'success'
                  : 'warning'
                : 'neutral'
            }
            dot
          />
        </View>

        {/* Live Battery Gauge Hero */}
        <Card style={styles.heroCard}>
          <BatteryGauge percent={battery.percent} isCharging={battery.isCharging} size={184} />
          <View style={styles.metaGrid}>
            <View style={styles.metaItem}>
              <Text style={[styles.metaLabel, { color: palette.textMuted }]}>POWER</Text>
              <Text style={[styles.metaVal, { color: palette.text }]}>
                {battery.isCharging ? battery.chargingType.toUpperCase() : 'Battery'}
              </Text>
            </View>
            <View style={styles.metaItem}>
              <Text style={[styles.metaLabel, { color: palette.textMuted }]}>TEMP</Text>
              <Text style={[styles.metaVal, { color: palette.text }]}>
                {battery.temperatureC > 0 ? `${battery.temperatureC.toFixed(1)}°C` : '—'}
              </Text>
            </View>
            <View style={styles.metaItem}>
              <Text style={[styles.metaLabel, { color: palette.textMuted }]}>HEALTH</Text>
              <Text style={[styles.metaVal, { color: palette.text }]}>
                {battery.health !== 'unknown'
                  ? battery.health.replace('_', ' ').toUpperCase()
                  : '—'}
              </Text>
            </View>
            <View style={styles.metaItem}>
              <Text style={[styles.metaLabel, { color: palette.textMuted }]}>VOLTAGE</Text>
              <Text style={[styles.metaVal, { color: palette.text }]}>
                {battery.voltageMv > 0 ? `${(battery.voltageMv / 1000).toFixed(2)}V` : '—'}
              </Text>
            </View>
          </View>
        </Card>

        {permissions.isNativeAvailable && !permissions.isBatteryOptimizationIgnored ? (
          <PermissionBanner
            title="Prevent Android From Sleeping Alerts"
            description="Disable battery optimization for FocusMate so native battery broadcasts keep firing reliably when the app is closed."
            actionLabel="Allow Background Guard"
            icon="flash-outline"
            tone="warning"
            onPress={() => router.push('/permissions')}
          />
        ) : null}

        {/* Test Alert Action */}
        <Pressable
          onPress={() => void handleTestAlert()}
          disabled={testing}
          style={({ pressed }) => [
            styles.testBtn,
            { backgroundColor: palette.primary, opacity: pressed || testing ? 0.8 : 1 },
          ]}>
          <Ionicons name="volume-high-outline" size={20} color="#FFFFFF" />
          <Text style={styles.testBtnText}>
            {testing ? 'Triggering Alert...' : 'Test Battery Alert (Notification + Voice + Vibrate)'}
          </Text>
        </Pressable>

        {testNotice ? (
          <Text style={[styles.testNotice, { color: palette.success }]}>{testNotice}</Text>
        ) : null}

        {/* Alert Thresholds */}
        <View style={styles.section}>
          <SectionHeader
            title="Alert Thresholds"
            subtitle={`Resets automatically after charging +${batteryConfig.resetDelta}% above threshold`}
            actionLabel="+ Add"
            onAction={() => setThresholdModalVisible(true)}
          />
          <Card style={styles.thresholdWrap}>
            {batteryConfig.thresholds.map((t) => {
              const tone = t <= 10 ? palette.danger : t <= 15 ? palette.warning : palette.primary;
              const tierLabel = t <= 10 ? 'Emergency' : t <= 15 ? 'Critical' : 'Low';
              return (
                <View
                  key={t}
                  style={[
                    styles.thresholdChip,
                    { backgroundColor: `${tone}1A`, borderColor: `${tone}55` },
                  ]}>
                  <Text style={[styles.thresholdPct, { color: tone }]}>{t}%</Text>
                  <Text style={[styles.thresholdTier, { color: palette.textSecondary }]}>
                    {tierLabel}
                  </Text>
                  {batteryConfig.thresholds.length > 1 ? (
                    <Pressable onPress={() => handleRemoveThreshold(t)} hitSlop={8}>
                      <Ionicons name="close-circle" size={16} color={palette.textMuted} />
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </Card>
        </View>

        {/* Toggles */}
        <View style={styles.section}>
          <SectionHeader title="Alert Channels" />
          <Card padded={false}>
            <ToggleRow
              title="Enable Battery Alerts"
              subtitle="Master toggle for native background monitoring"
              icon="shield-checkmark-outline"
              value={batteryConfig.enabled}
              onValueChange={(v) => {
                void tapHaptic();
                void updateBatteryConfig({ enabled: v });
                void toggleBatteryService(v);
              }}
            />
            <ToggleRow
              title="Voice Announcement (TTS)"
              subtitle="Speaks battery percentage using Android TextToSpeech"
              icon="mic-outline"
              value={batteryConfig.voiceEnabled}
              onValueChange={(v) => void updateBatteryConfig({ voiceEnabled: v })}
              borderTop
            />
            <ToggleRow
              title="Vibration Alert"
              subtitle="Distinctive haptic pattern for low & emergency levels"
              icon="phone-portrait-outline"
              value={batteryConfig.vibrationEnabled}
              onValueChange={(v) => void updateBatteryConfig({ vibrationEnabled: v })}
              borderTop
            />
            <ToggleRow
              title="Android Notification"
              subtitle="High-priority alert showing current battery %"
              icon="notifications-outline"
              value={batteryConfig.notificationEnabled}
              onValueChange={(v) => void updateBatteryConfig({ notificationEnabled: v })}
              borderTop
            />
            <ToggleRow
              title="Lock-Screen Visibility"
              subtitle="Show battery alerts on lock screen (per OS privacy)"
              icon="lock-open-outline"
              value={batteryConfig.lockScreenVisible}
              onValueChange={(v) => void updateBatteryConfig({ lockScreenVisible: v })}
              borderTop
            />
          </Card>
        </View>

        {/* Voice Preferences */}
        <View style={styles.section}>
          <SectionHeader
            title="Voice Announcement Settings"
            actionLabel="Hear Preview"
            onAction={() => {
              const sample = batteryConfig.messageTemplate.replace('{percent}', '20');
              void previewVoiceMessage(sample, batteryConfig.speechRate, batteryConfig.speechPitch);
            }}
          />
          <Card style={styles.voiceCard}>
            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
              Message Template (use {'{percent}'} placeholder)
            </Text>
            <TextInput
              value={batteryConfig.messageTemplate}
              onChangeText={(text) => void updateBatteryConfig({ messageTemplate: text })}
              multiline
              style={[
                styles.templateInput,
                {
                  color: palette.text,
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                },
              ]}
            />

            <View style={styles.stepperGroup}>
              <View style={styles.stepperBox}>
                <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                  Speech Rate
                </Text>
                <View style={styles.stepper}>
                  <Pressable
                    onPress={() => adjustRate(-0.05)}
                    style={[styles.stepBtn, { backgroundColor: palette.surface }]}>
                    <Ionicons name="remove" size={18} color={palette.text} />
                  </Pressable>
                  <Text style={[styles.stepVal, { color: palette.text }]}>
                    {batteryConfig.speechRate.toFixed(2)}x
                  </Text>
                  <Pressable
                    onPress={() => adjustRate(0.05)}
                    style={[styles.stepBtn, { backgroundColor: palette.surface }]}>
                    <Ionicons name="add" size={18} color={palette.text} />
                  </Pressable>
                </View>
              </View>

              <View style={styles.stepperBox}>
                <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                  Voice Pitch
                </Text>
                <View style={styles.stepper}>
                  <Pressable
                    onPress={() => adjustPitch(-0.05)}
                    style={[styles.stepBtn, { backgroundColor: palette.surface }]}>
                    <Ionicons name="remove" size={18} color={palette.text} />
                  </Pressable>
                  <Text style={[styles.stepVal, { color: palette.text }]}>
                    {batteryConfig.speechPitch.toFixed(2)}x
                  </Text>
                  <Pressable
                    onPress={() => adjustPitch(0.05)}
                    style={[styles.stepBtn, { backgroundColor: palette.surface }]}>
                    <Ionicons name="add" size={18} color={palette.text} />
                  </Pressable>
                </View>
              </View>
            </View>
          </Card>
        </View>
      </ScrollView>

      <ThresholdModal
        visible={thresholdModalVisible}
        onClose={() => setThresholdModalVisible(false)}
        onAdd={handleAddThreshold}
      />
    </SafeAreaView>
  );
}

function ToggleRow({
  title,
  subtitle,
  icon,
  value,
  onValueChange,
  borderTop = false,
}: {
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  value: boolean;
  onValueChange: (val: boolean) => void;
  borderTop?: boolean;
}) {
  const { palette } = useApp();
  return (
    <View
      style={[
        styles.toggleRow,
        borderTop && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border },
      ]}>
      <View style={[styles.rowIcon, { backgroundColor: palette.primarySoft }]}>
        <Ionicons name={icon} size={18} color={palette.primary} />
      </View>
      <View style={styles.toggleText}>
        <Text style={[styles.toggleTitle, { color: palette.text }]}>{title}</Text>
        <Text style={[styles.toggleSub, { color: palette.textSecondary }]}>{subtitle}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: palette.border, true: palette.primary }}
        thumbColor="#FFFFFF"
      />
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
  heroCard: {
    alignItems: 'center',
    gap: Space.lg,
    paddingVertical: Space.xl,
  },
  metaGrid: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
    paddingTop: Space.sm,
  },
  metaItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  metaLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  metaVal: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  testBtn: {
    height: 50,
    borderRadius: Radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: Space.md,
  },
  testBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  testNotice: {
    fontSize: 12.5,
    textAlign: 'center',
    fontWeight: '600',
    marginTop: -8,
  },
  section: {
    gap: Space.xs,
  },
  thresholdWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.sm,
  },
  thresholdChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  thresholdPct: {
    fontSize: 14,
    fontWeight: '800',
  },
  thresholdTier: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    padding: Space.lg,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: Radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleText: {
    flex: 1,
    gap: 2,
  },
  toggleTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  toggleSub: {
    fontSize: 12,
  },
  voiceCard: {
    gap: Space.md,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  templateInput: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: Space.md,
    fontSize: 13.5,
    lineHeight: 19,
    minHeight: 72,
    textAlignVertical: 'top',
  },
  stepperGroup: {
    flexDirection: 'row',
    gap: Space.md,
  },
  stepperBox: {
    flex: 1,
    gap: 6,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepVal: {
    fontSize: 13.5,
    fontWeight: '700',
  },
});
