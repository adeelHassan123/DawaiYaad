import { StyleSheet, View } from 'react-native';

import { formatClock } from '@/lib/time';
import { radii, shared, sizes, spacing, useRoleTheme } from '@/theme';

import { IconButton } from './IconButton';
import { Text } from './Text';

interface TimeStepperProps {
  label: string;
  minutes: number;
  onChange: (minutes: number) => void;
  step?: number;
}

export function TimeStepper({ label, minutes, onChange, step = 15 }: TimeStepperProps) {
  const theme = useRoleTheme();

  return (
    <View style={styles.row}>
      <Text variant="bodyStrong" style={styles.label}>
        {label}
      </Text>
      <View style={styles.control}>
        <IconButton
          icon="minus"
          accessibilityLabel={`${label} ${step} minutes earlier`}
          onPress={() => onChange(minutes - step)}
          color={theme.accent}
        />
        <Text variant="bodyStrong" style={styles.value} align="center" accessibilityLiveRegion="polite">
          {formatClock(minutes)}
        </Text>
        <IconButton
          icon="plus"
          accessibilityLabel={`${label} ${step} minutes later`}
          onPress={() => onChange(minutes + step)}
          color={theme.accent}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: sizes.touch, gap: spacing.sm },
  label: { flex: 1 },
  control: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: shared.border,
    borderRadius: radii.input,
    backgroundColor: shared.surface,
  },
  value: { minWidth: 84 },
});
