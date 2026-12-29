import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Radii, Space } from '@/constants/focusTheme';
import { useApp } from '@/context/AppContext';

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  elevated?: boolean;
  padded?: boolean;
}

export function Card({ children, style, elevated = false, padded = true }: CardProps) {
  const { palette } = useApp();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: elevated ? palette.cardElevated : palette.card,
          borderColor: palette.border,
          padding: padded ? Space.lg : 0,
        },
        style,
      ]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radii.lg,
    borderWidth: 1,
  },
});
