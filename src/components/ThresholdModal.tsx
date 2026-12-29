import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Radii, Space } from '@/constants/focusTheme';
import { useApp } from '@/context/AppContext';

interface ThresholdModalProps {
  visible: boolean;
  onClose: () => void;
  onAdd: (percent: number) => void;
}

const QUICK_VALUES = [5, 10, 15, 20, 25, 30, 40];

export function ThresholdModal({ visible, onClose, onAdd }: ThresholdModalProps) {
  const { palette } = useApp();
  const [text, setText] = useState('25');

  useEffect(() => {
    if (visible) setText('25');
  }, [visible]);

  const parsed = Math.min(95, Math.max(2, parseInt(text, 10) || 20));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: palette.overlay }]}>
        <View
          style={[
            styles.card,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}>
          <Text style={[styles.title, { color: palette.text }]}>Add Battery Threshold</Text>
          <Text style={[styles.sub, { color: palette.textSecondary }]}>
            Receive an alert when battery drops to or below this percentage.
          </Text>

          <TextInput
            value={text}
            onChangeText={(t) => setText(t.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            maxLength={2}
            style={[
              styles.input,
              {
                color: palette.text,
                backgroundColor: palette.surface,
                borderColor: palette.border,
              },
            ]}
          />

          <View style={styles.chips}>
            {QUICK_VALUES.map((v) => {
              const selected = parsed === v;
              return (
                <Pressable
                  key={v}
                  onPress={() => setText(String(v))}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected ? palette.primarySoft : palette.surface,
                      borderColor: selected ? palette.primary : palette.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.chipText,
                      { color: selected ? palette.primary : palette.textSecondary },
                    ]}>
                    {v}%
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.actions}>
            <Pressable
              onPress={onClose}
              style={[styles.btn, { backgroundColor: palette.surface }]}>
              <Text style={[styles.cancelText, { color: palette.text }]}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                onAdd(parsed);
                onClose();
              }}
              style={[styles.btn, { backgroundColor: palette.primary }]}>
              <Text style={styles.confirmText}>Add {parsed}%</Text>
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
  card: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: Space.xl,
    gap: Space.md,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  sub: {
    fontSize: 13,
    lineHeight: 19,
  },
  input: {
    height: 52,
    borderRadius: Radii.md,
    borderWidth: 1,
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '800',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space.sm,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    gap: Space.sm,
    marginTop: 4,
  },
  btn: {
    flex: 1,
    height: 46,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '700',
  },
  confirmText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
