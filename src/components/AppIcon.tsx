import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { getAppInitials, getAvatarColor } from '@/utils/format';

interface AppIconProps {
  appName: string;
  packageName: string;
  iconBase64?: string | null;
  size?: number;
}

export function AppIcon({ appName, packageName, iconBase64, size = 42 }: AppIconProps) {
  const borderRadius = Math.round(size * 0.28);

  if (iconBase64) {
    return (
      <Image
        source={{ uri: iconBase64 }}
        style={[
          styles.image,
          {
            width: size,
            height: size,
            borderRadius,
          },
        ]}
      />
    );
  }

  const bg = getAvatarColor(packageName || appName);
  return (
    <View
      style={[
        styles.fallback,
        {
          width: size,
          height: size,
          borderRadius,
          backgroundColor: bg,
        },
      ]}>
      <Text style={[styles.initials, { fontSize: Math.round(size * 0.36) }]}>
        {getAppInitials(appName)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  image: {
    resizeMode: 'cover',
  },
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: '#FFFFFF',
    fontWeight: '800',
    letterSpacing: -0.3,
  },
});
