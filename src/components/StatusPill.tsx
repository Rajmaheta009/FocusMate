import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Radii } from '@/constants/focusTheme';
import { useApp } from '@/context/AppContext';

export type PillTone = 'primary' | 'success' | 'warning' | 'danger' | 'neutral';

interface StatusPillProps {
  label: string;
  tone?: PillTone;
  dot?: boolean;
}

export function StatusPill({ label, tone = 'neutral', dot = false }: StatusPillProps) {
  const { palette } = useApp();

  const colors = {
    primary: { bg: palette.primarySoft, fg: palette.primary },
    success: { bg: palette.successSoft, fg: palette.success },
    warning: { bg: palette.warningSoft, fg: palette.warning },
    danger: { bg: palette.dangerSoft, fg: palette.danger },
    neutral: { bg: palette.surface, fg: palette.textSecondary },
  }[tone];

  return (
    <View style={[styles.pill, { backgroundColor: colors.bg }]}>
      {dot ? <View style={[styles.dot, { backgroundColor: colors.fg }]} /> : null}
      <Text style={[styles.label, { color: colors.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
