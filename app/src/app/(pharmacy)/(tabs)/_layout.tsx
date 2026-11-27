import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tabIcon, tabScreenOptions } from '@/components/tabOptions';
import { useRoleTheme } from '@/theme';

export default function PharmacyTabsLayout() {
  const theme = useRoleTheme();
  const insets = useSafeAreaInsets();

  return (
    <Tabs screenOptions={tabScreenOptions(theme.accent, insets.bottom)}>
      <Tabs.Screen name="requests" options={{ title: 'Requests', tabBarIcon: tabIcon('inbox') }} />
      <Tabs.Screen name="pickup" options={{ title: 'Pickup scan', tabBarIcon: tabIcon('maximize') }} />
      <Tabs.Screen
        name="my-pharmacy"
        options={{ title: 'My pharmacy', tabBarIcon: tabIcon('briefcase') }}
      />
    </Tabs>
  );
}
