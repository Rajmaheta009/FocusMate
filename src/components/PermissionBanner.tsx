import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Radii, Space } from '@/constants/focusTheme';
import { useApp } from '@/context/AppContext';

interface PermissionBannerProps {
  title: string;
  description: string;
  actionLabel: string;
  tone?: 'warning' | 'primary' | 'danger';
  icon?: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
}

export function PermissionBanner({
  title,
  description,
  actionLabel,
  tone = 'warning',
  icon = 'shield-outline',
  onPress,
}: PermissionBannerProps) {
  const { palette } = useApp();

  const colors = {
    warning: { bg: palette.warningSoft, fg: palette.warning, border: palette.warning },
    primary: { bg: palette.primarySoft, fg: palette.primary, border: palette.primary },
    danger: { bg: palette.dangerSoft, fg: palette.danger, border: palette.danger },
  }[tone];

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.banner,
        {
          backgroundColor: colors.bg,
          borderColor: `${colors.border}55`,
          opacity: pressed ? 0.85 : 1,
        },
      ]}>
      <View style={[styles.iconWrap, { backgroundColor: `${colors.fg}22` }]}>
        <Ionicons name={icon} size={20} color={colors.fg} />
      </View>
      <View style={styles.content}>
        <Text style={[styles.title, { color: palette.text }]}>{title}</Text>
        <Text style={[styles.desc, { color: palette.textSecondary }]}>{description}</Text>
        <Text style={[styles.action, { color: colors.fg }]}>{actionLabel} →</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Space.md,
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: Space.lg,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
  },
  desc: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  action: {
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 4,
  },
});
