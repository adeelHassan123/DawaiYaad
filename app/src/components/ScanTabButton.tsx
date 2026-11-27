import { Pressable, StyleSheet, View } from 'react-native';

import { shared, sizes, useRoleTheme } from '@/theme';

import { Icon } from './Icon';

export function ScanTabButton({ onPress }: { onPress: () => void }) {
  const theme = useRoleTheme();

  return (
    <View style={styles.slot}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="Scan a prescription"
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: pressed ? theme.accentPressed : theme.accent },
        ]}
      >
        <Icon name="camera" size={26} color={shared.white} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { flex: 1, alignItems: 'center' },
  button: {
    width: sizes.scanButton,
    height: sizes.scanButton,
    borderRadius: sizes.scanButton / 2,
    marginTop: -sizes.scanButton / 3,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: shared.surface,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
});
