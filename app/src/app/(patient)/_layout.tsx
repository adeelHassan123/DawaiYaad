import { useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useEffect } from 'react';

import { supabase } from '@/lib/supabase';
import { ensureNotifications, notify } from '@/services/notify';
import { useAuthStore } from '@/stores/authStore';

// Announces pharmacy replies and refreshes reply/reservation screens while the app is open.
function usePatientLiveUpdates(patientId: string | undefined) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!patientId) return;
    void ensureNotifications();

    const channel = supabase
      .channel(`patient-updates:${patientId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'quotes' }, (payload) => {
        const quote = payload.new as { request_id: string; verdict: string };
        void (async () => {
          const { data } = await supabase
            .from('requests')
            .select('prescription_id, pharmacy:pharmacies(name)')
            .eq('id', quote.request_id)
            .maybeSingle();
          if (!data) return;
          void queryClient.invalidateQueries({ queryKey: ['replies', data.prescription_id] });
          void queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
          const pharmacy = Array.isArray(data.pharmacy) ? data.pharmacy[0] : data.pharmacy;
          const name = pharmacy?.name ?? 'a pharmacy';
          if (quote.verdict === 'unreadable') {
            await notify(`${name} could not read your prescription`, 'Open DawaiYaad to see their note.');
          } else {
            await notify(`Verified by ${name}`, 'A licensed pharmacist checked your prescription.');
          }
        })();
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'requests' }, (payload) => {
        const request = payload.new as { prescription_id: string };
        void queryClient.invalidateQueries({ queryKey: ['replies', request.prescription_id] });
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'reservations', filter: `patient_id=eq.${patientId}` },
        (payload) => {
          const reservation = payload.new as { prescription_id?: string; status?: string };
          if (!reservation.prescription_id) return;
          void queryClient.invalidateQueries({ queryKey: ['reservation', reservation.prescription_id] });
          void queryClient.invalidateQueries({ queryKey: ['prescriptions'] });
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [patientId, queryClient]);
}

export default function PatientLayout() {
  const patientId = useAuthStore((s) => s.profile?.id);
  usePatientLiveUpdates(patientId);

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="scan" options={{ animation: 'slide_from_bottom' }} />
    </Stack>
  );
}
