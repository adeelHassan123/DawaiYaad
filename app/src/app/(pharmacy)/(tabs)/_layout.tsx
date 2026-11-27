import { useQueryClient } from '@tanstack/react-query';
import { Tabs } from 'expo-router';
import { useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tabIcon, tabScreenOptions } from '@/components/tabOptions';
import { supabase } from '@/lib/supabase';
import { ensureNotifications, notify } from '@/services/notify';
import { patientLabel } from '@/services/pharmacyInbox';
import { useAuthStore } from '@/stores/authStore';
import { useRoleTheme } from '@/theme';

// Keeps the inbox fresh and announces new requests while any pharmacy tab is open.
function usePharmacyLiveUpdates(pharmacyId: string | undefined) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!pharmacyId) return;
    void ensureNotifications();
    const refresh = () => void queryClient.invalidateQueries({ queryKey: ['inbox', pharmacyId] });

    const channel = supabase
      .channel(`pharmacy-inbox:${pharmacyId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'requests', filter: `pharmacy_id=eq.${pharmacyId}` },
        (payload) => {
          refresh();
          const requestId = (payload.new as { id: string }).id;
          patientLabel(requestId)
            .catch(() => 'a patient')
            .then((label) =>
              notify(`New prescription from ${label}`, 'Open DawaiYaad to verify it and reply.'),
            );
        },
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'requests', filter: `pharmacy_id=eq.${pharmacyId}` },
        refresh,
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quotes' }, refresh)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'reservations',
          filter: `pharmacy_id=eq.${pharmacyId}`,
        },
        (payload) => {
          refresh();
          if (payload.eventType === 'INSERT') {
            const code = (payload.new as { pickup_code?: string }).pickup_code;
            void notify('New reservation', code ? `Pickup code ${code}` : undefined);
          }
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [pharmacyId, queryClient]);
}

export default function PharmacyTabsLayout() {
  const theme = useRoleTheme();
  const insets = useSafeAreaInsets();
  const pharmacyId = useAuthStore((s) => s.pharmacy?.id);
  usePharmacyLiveUpdates(pharmacyId);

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
