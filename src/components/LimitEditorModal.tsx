import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppIcon } from '@/components/AppIcon';
import { Radii, Space } from '@/constants/focusTheme';
import { useApp } from '@/context/AppContext';
import { formatDurationVerbose } from '@/utils/format';

interface LimitEditorModalProps {
  visible: boolean;
  appName: string;
  packageName: string;
  iconBase64?: string | null;
  initialMinutes: number;
  initialEnabled: boolean;
  initialWarnFive: boolean;
  hasExistingLimit: boolean;
  onClose: () => void;
  onSave: (payload: {
    limitMinutes: number;
    enabled: boolean;
    warnAtFiveMinutes: boolean;
  }) => void;
  onDelete?: () => void;
}

const PRESETS = [15, 30, 45, 60, 90, 120];

export function LimitEditorModal({
  visible,
  appName,
  packageName,
  iconBase64,
  initialMinutes,
  initialEnabled,
  initialWarnFive,
  hasExistingLimit,
  onClose,
  onSave,
  onDelete,
}: LimitEditorModalProps) {
  const { palette } = useApp();
  const [minutesText, setMinutesText] = useState(String(initialMinutes));
  const [enabled, setEnabled] = useState(initialEnabled);
  const [warnFive, setWarnFive] = useState(initialWarnFive);

  useEffect(() => {
    if (visible) {
      setMinutesText(String(Math.max(1, initialMinutes || 30)));
      setEnabled(initialEnabled);
      setWarnFive(initialWarnFive);
    }
  }, [visible, initialMinutes, initialEnabled, initialWarnFive]);

  const parsedMinutes = Math.min(720, Math.max(1, parseInt(minutesText, 10) || 30));

  const adjust = (delta: number) => {
    const current = parseInt(minutesText, 10) || 30;
    const next = Math.min(720, Math.max(5, current + delta));
    setMinutesText(String(next));
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: palette.overlay }]}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}>
          <View style={styles.header}>
            <AppIcon
              appName={appName}
              packageName={packageName}
              iconBase64={iconBase64}
              size={44}
            />
            <View style={styles.headerText}>
              <Text style={[styles.appName, { color: palette.text }]} numberOfLines={1}>
                {appName}
              </Text>
              <Text style={[styles.pkg, { color: palette.textMuted }]} numberOfLines={1}>
                {packageName}
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={22} color={palette.textSecondary} />
            </Pressable>
          </View>

          <Text style={[styles.label, { color: palette.textSecondary }]}>
            Daily Limit ({formatDurationVerbose(parsedMinutes)})
          </Text>

          <View style={styles.stepperRow}>
            <Pressable
              onPress={() => adjust(-5)}
              style={[styles.stepBtn, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Ionicons name="remove" size={20} color={palette.text} />
            </Pressable>
            <TextInput
              value={minutesText}
              onChangeText={(t) => setMinutesText(t.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              maxLength={3}
              style={[
                styles.input,
                {
                  color: palette.text,
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                },
              ]}
            />
            <Pressable
              onPress={() => adjust(5)}
              style={[styles.stepBtn, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Ionicons name="add" size={20} color={palette.text} />
            </Pressable>
          </View>

          <View style={styles.presetRow}>
            {PRESETS.map((p) => {
              const selected = parsedMinutes === p;
              return (
                <Pressable
                  key={p}
                  onPress={() => setMinutesText(String(p))}
                  style={[
                    styles.presetChip,
                    {
                      backgroundColor: selected ? palette.primarySoft : palette.surface,
                      borderColor: selected ? palette.primary : palette.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.presetText,
                      { color: selected ? palette.primary : palette.textSecondary },
                    ]}>
                    {p}m
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.toggleRow, { borderColor: palette.border }]}>
            <View style={styles.toggleText}>
              <Text style={[styles.toggleTitle, { color: palette.text }]}>
                Enforce daily limit
              </Text>
              <Text style={[styles.toggleSub, { color: palette.textSecondary }]}>
                Block access once this daily allowance is used
              </Text>
            </View>
            <Switch
              value={enabled}
              onValueChange={setEnabled}
              trackColor={{ false: palette.border, true: palette.primary }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={[styles.toggleRow, { borderColor: palette.border }]}>
            <View style={styles.toggleText}>
              <Text style={[styles.toggleTitle, { color: palette.text }]}>
                5-minute warning
              </Text>
              <Text style={[styles.toggleSub, { color: palette.textSecondary }]}>
                Send a notification before time runs out
              </Text>
            </View>
            <Switch
              value={warnFive}
              onValueChange={setWarnFive}
              trackColor={{ false: palette.border, true: palette.primary }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={styles.actions}>
            {hasExistingLimit && onDelete ? (
              <Pressable
                onPress={onDelete}
                style={[styles.deleteBtn, { backgroundColor: palette.dangerSoft }]}>
                <Ionicons name="trash-outline" size={18} color={palette.danger} />
              </Pressable>
            ) : null}
            <Pressable
              onPress={onClose}
              style={[styles.secondaryBtn, { backgroundColor: palette.surface }]}>
              <Text style={[styles.secondaryBtnText, { color: palette.text }]}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() =>
                onSave({
                  limitMinutes: parsedMinutes,
                  enabled,
                  warnAtFiveMinutes: warnFive,
                })
              }
              style={[styles.primaryBtn, { backgroundColor: palette.primary }]}>
              <Text style={styles.primaryBtnText}>Save Limit</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: Space.xl,
  },
  sheet: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: Space.xl,
    gap: Space.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  appName: {
    fontSize: 18,
    fontWeight: '700',
  },
  pkg: {
    fontSize: 11.5,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
  },
  stepBtn: {
    width: 48,
    height: 48,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    height: 48,
    borderRadius: Radii.md,
    borderWidth: 1,
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '800',
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.sm,
  },
  presetChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  presetText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    paddingTop: Space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  toggleText: {
    flex: 1,
    gap: 2,
  },
  toggleTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  toggleSub: {
    fontSize: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: Space.sm,
    marginTop: Space.sm,
  },
  deleteBtn: {
    width: 48,
    height: 48,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtn: {
    flex: 1,
    height: 48,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  primaryBtn: {
    flex: 1.4,
    height: 48,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
