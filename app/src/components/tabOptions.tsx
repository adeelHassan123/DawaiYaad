import { StyleSheet, type ColorValue } from 'react-native';

import { fonts, shared, sizes } from '@/theme';

import { Icon, type IconName } from './Icon';

export function tabIcon(name: IconName) {
  return function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return (
      <Icon
        name={name}
        size={size - 2}
        color={typeof color === 'string' ? color : shared.textSecondary}
      />
    );
  };
}

export function tabScreenOptions(accent: string, bottomInset: number) {
  return {
    headerShown: false,
    tabBarActiveTintColor: accent,
    tabBarInactiveTintColor: shared.textSecondary,
    tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 11 },
    tabBarStyle: {
      height: sizes.tabBarHeight + bottomInset,
      paddingTop: 6,
      paddingBottom: bottomInset + 6,
      backgroundColor: shared.surface,
      borderTopColor: shared.border,
      borderTopWidth: StyleSheet.hairlineWidth,
    },
  } as const;
}
