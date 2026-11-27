import { Pressable, StyleSheet, View } from 'react-native';

import { radii, shared, sizes, spacing, useRoleTheme } from '@/theme';

import { Text } from './Text';

export type SegmentTone = 'accent' | 'success' | 'warning' | 'danger';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  tone?: SegmentTone;
}

interface SegmentedControlProps<T extends string> {
  options: readonly SegmentOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: SegmentedControlProps<T>) {
  const theme = useRoleTheme();
  const toneColors: Record<SegmentTone, { bg: string; fg: string }> = {
    accent: { bg: theme.accent, fg: shared.white },
    success: { bg: shared.successBg, fg: shared.successText },
    warning: { bg: shared.warningBg, fg: shared.warningText },
    danger: { bg: shared.dangerBg, fg: shared.danger },
  };

  return (
    <View style={styles.track} accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel}>
      {options.map((option) => {
        const selected = option.value === value;
        const colors = toneColors[option.tone ?? 'accent'];
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            style={[styles.segment, selected && { backgroundColor: colors.bg }]}
          >
            <Text
              variant="label"
              color={selected ? colors.fg : shared.textSecondary}
              numberOfLines={1}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: shared.surface,
    borderWidth: 1,
    borderColor: shared.border,
    borderRadius: radii.input,
    padding: spacing.xxs + 1,
    gap: spacing.xxs + 1,
  },
  segment: {
    flex: 1,
    minHeight: sizes.touch - 4,
    borderRadius: radii.input - 3,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
});
