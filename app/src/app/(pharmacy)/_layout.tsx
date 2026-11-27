import { Stack } from 'expo-router';
import { useEffect } from 'react';

import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/stores/authStore';
import type { Pharmacy } from '@/types/models';

function useLivePharmacyRow(pharmacyId: string | undefined) {
  const setPharmacy = useAuthStore((s) => s.setPharmacy);

  useEffect(() => {
    if (!pharmacyId) return;
    const channel = supabase
      .channel(`pharmacy:${pharmacyId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'pharmacies', filter: `id=eq.${pharmacyId}` },
        (payload) => setPharmacy(payload.new as Pharmacy),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [pharmacyId, setPharmacy]);
}

export default function PharmacyLayout() {
  const pharmacy = useAuthStore((s) => s.pharmacy);
  const previewRole = useAuthStore((s) => s.previewRole);
  useLivePharmacyRow(pharmacy?.id);

  // Dev preview has no pharmacy row; show the approved screens so they can be browsed.
  const approved = pharmacy?.status === 'approved' || (previewRole === 'pharmacy' && !pharmacy);
  const submitted = Boolean(pharmacy?.submitted_at);

  // Order matters: when a guard flips, the stack falls back to the first allowed screen.
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Protected guard={approved}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="verify" />
      </Stack.Protected>
      <Stack.Protected guard={!approved && submitted}>
        <Stack.Screen name="pending" />
      </Stack.Protected>
      <Stack.Protected guard={!approved}>
        <Stack.Screen name="register" />
      </Stack.Protected>
    </Stack>
  );
}
