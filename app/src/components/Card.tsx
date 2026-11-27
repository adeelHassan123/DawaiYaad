import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { radii, shared, spacing, useRoleTheme } from '@/theme';

interface CardProps {
  children: ReactNode;
  onPress?: () => void;
  selected?: boolean;
  accessibilityLabel?: string;
  style?: ViewStyle;
}

export function Card({ children, onPress, selected = false, accessibilityLabel, style }: CardProps) {
  const theme = useRoleTheme();
  const selectedStyle = selected && { borderColor: theme.accent, borderWidth: 2 };

  if (!onPress) {
    return <View style={[styles.card, selectedStyle, style]}>{children}</View>;
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      style={({ pressed }) => [styles.card, selectedStyle, pressed && styles.pressed, style]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: shared.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: shared.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  pressed: { opacity: 0.85 },
});
