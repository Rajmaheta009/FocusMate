import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ProgressRing } from '@/components/ProgressRing';
import { useApp } from '@/context/AppContext';

interface BatteryGaugeProps {
  percent: number;
  isCharging: boolean;
  size?: number;
}

export function BatteryGauge({ percent, isCharging, size = 186 }: BatteryGaugeProps) {
  const { palette } = useApp();
  const hasReading = percent >= 0;

  const gaugeColor = !hasReading
    ? palette.textMuted
    : isCharging
      ? palette.success
      : percent <= 10
        ? palette.danger
        : percent <= 20
          ? palette.warning
          : palette.primary;

  const statusLabel = !hasReading
    ? 'Unavailable'
    : isCharging
      ? 'Charging'
      : percent <= 10
        ? 'Emergency'
        : percent <= 15
          ? 'Critical'
          : percent <= 20
            ? 'Low'
            : 'Healthy';

  return (
    <ProgressRing
      size={size}
      strokeWidth={14}
      progress={hasReading ? percent / 100 : 0}
      color={gaugeColor}>
      <Ionicons
        name={isCharging ? 'battery-charging' : 'battery-half'}
        size={22}
        color={gaugeColor}
        style={styles.icon}
      />
      <Text style={[styles.percent, { color: palette.text }]}>
        {hasReading ? `${percent}%` : '—'}
      </Text>
      <Text style={[styles.status, { color: gaugeColor }]}>{statusLabel}</Text>
    </ProgressRing>
  );
}

const styles = StyleSheet.create({
  icon: {
    marginBottom: 4,
  },
  percent: {
    fontSize: 40,
    fontWeight: '800',
    letterSpacing: -1,
    lineHeight: 44,
  },
  status: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
});
