import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';
import {
  NotoNastaliqUrdu_400Regular,
  NotoNastaliqUrdu_700Bold,
} from '@expo-google-fonts/noto-nastaliq-urdu';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { InAppBanner } from '@/components/InAppBanner';
import { queryClient } from '@/lib/queryClient';
import { startAuthListener, useAuthStore, useEffectiveRole } from '@/stores/authStore';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
    NotoNastaliqUrdu_400Regular,
    NotoNastaliqUrdu_700Bold,
  });
  const initialized = useAuthStore((s) => s.initialized);
  const session = useAuthStore((s) => s.session);
  const previewRole = useAuthStore((s) => s.previewRole);
  const role = useEffectiveRole();

  useEffect(() => startAuthListener(), []);

  const ready = (fontsLoaded || fontError !== null) && initialized;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  const signedIn = session !== null || previewRole !== null;
  const isPatient = signedIn && (role === 'patient' || role === 'caregiver');
  const isPharmacy = signedIn && role === 'pharmacy';
  const isAdmin = signedIn && role === 'admin';

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="(auth)" />
          </Stack.Protected>
          <Stack.Protected guard={isPatient}>
            <Stack.Screen name="(patient)" />
            <Stack.Screen
              name="alarm"
              options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }}
            />
          </Stack.Protected>
          <Stack.Protected guard={isPharmacy}>
            <Stack.Screen name="(pharmacy)" />
          </Stack.Protected>
          <Stack.Protected guard={isAdmin}>
            <Stack.Screen name="admin-notice" />
          </Stack.Protected>
        </Stack>
        <InAppBanner />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
