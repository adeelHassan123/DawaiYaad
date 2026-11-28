import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';

import { supabase } from '@/lib/supabase';
import { cancelAllAlarms } from '@/services/alarms';
import { fetchMyPharmacy } from '@/services/pharmacy';
import type { Pharmacy, Profile, UserRole } from '@/types/models';

const AUTH_CACHE_PREFIX = 'auth-cache:v1:';

interface CachedAccount {
  profile: Profile;
  pharmacy: Pharmacy | null;
}

async function readCachedAccount(userId: string): Promise<CachedAccount | null> {
  try {
    const raw = await AsyncStorage.getItem(`${AUTH_CACHE_PREFIX}${userId}`);
    return raw ? (JSON.parse(raw) as CachedAccount) : null;
  } catch {
    return null;
  }
}

async function writeCachedAccount(userId: string, profile: Profile, pharmacy: Pharmacy | null): Promise<void> {
  await AsyncStorage.setItem(`${AUTH_CACHE_PREFIX}${userId}`, JSON.stringify({ profile, pharmacy })).catch(
    () => undefined,
  );
}

async function clearCachedAccount(userId: string | undefined): Promise<void> {
  if (!userId) return;
  await AsyncStorage.removeItem(`${AUTH_CACHE_PREFIX}${userId}`).catch(() => undefined);
}

interface AuthState {
  session: Session | null;
  profile: Profile | null;
  // The signed-in pharmacy user's own pharmacy row; null for other roles or before registering.
  pharmacy: Pharmacy | null;
  initialized: boolean;
  // Development builds only: browse a role's screens without signing in.
  previewRole: UserRole | null;
  setPreviewRole: (role: UserRole | null) => void;
  setAuth: (session: Session | null, profile: Profile | null, pharmacy: Pharmacy | null) => void;
  setProfile: (profile: Profile) => void;
  setPharmacy: (pharmacy: Pharmacy | null) => void;
  refreshProfile: () => Promise<void>;
  refreshPharmacy: () => Promise<void>;
  signOut: () => Promise<void>;
}

const SIGNUP_ROLES: readonly UserRole[] = ['patient', 'caregiver', 'pharmacy'];

// Used only if the profile row can't be read (e.g. offline at launch) so routing still works.
// RLS, not this value, decides what the user can actually access.
function fallbackProfile(session: Session): Profile {
  const meta = session.user.user_metadata as Record<string, unknown>;
  const role = SIGNUP_ROLES.find((r) => r === meta.role) ?? 'patient';
  return {
    id: session.user.id,
    role,
    full_name: typeof meta.full_name === 'string' ? meta.full_name : '',
    phone: typeof meta.phone === 'string' ? meta.phone : null,
    breakfast_time: '08:00:00',
    lunch_time: '13:30:00',
    dinner_time: '20:30:00',
    sleep_time: '23:00:00',
    created_at: session.user.created_at,
  };
}

async function loadProfile(session: Session): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', session.user.id)
    .maybeSingle();
  if (error || !data) return fallbackProfile(session);
  return data;
}

async function loadPharmacy(profile: Profile): Promise<Pharmacy | null> {
  if (profile.role !== 'pharmacy') return null;
  try {
    return await fetchMyPharmacy(profile.id);
  } catch {
    return null;
  }
}

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  profile: null,
  pharmacy: null,
  initialized: false,
  previewRole: null,
  setPreviewRole: (role) => set({ previewRole: __DEV__ ? role : null }),
  setAuth: (session, profile, pharmacy) => set({ session, profile, pharmacy, initialized: true }),
  setProfile: (profile) => {
    set({ profile });
    void writeCachedAccount(profile.id, profile, get().pharmacy);
  },
  setPharmacy: (pharmacy) => {
    set({ pharmacy });
    const profile = get().profile;
    if (profile) void writeCachedAccount(profile.id, profile, pharmacy);
  },
  refreshProfile: async () => {
    const { session } = get();
    if (!session) return;
    const profile = await loadProfile(session);
    set({ profile });
    void writeCachedAccount(profile.id, profile, get().pharmacy);
  },
  refreshPharmacy: async () => {
    const { profile } = get();
    if (!profile || profile.role !== 'pharmacy') return;
    const pharmacy = await fetchMyPharmacy(profile.id);
    set({ pharmacy });
    void writeCachedAccount(profile.id, profile, pharmacy);
  },
  signOut: async () => {
    const userId = get().session?.user.id ?? get().profile?.id;
    set({ previewRole: null });
    await clearCachedAccount(userId);
    // Alarms belong to this account; don't keep ringing after sign-out.
    await cancelAllAlarms().catch(() => undefined);
    await supabase.auth.signOut();
  },
}));

export function useEffectiveRole(): UserRole | null {
  return useAuthStore((s) => s.profile?.role ?? s.previewRole);
}

async function applySession(session: Session | null) {
  if (!session) {
    useAuthStore.getState().setAuth(null, null, null);
    return;
  }
  // Initialize immediately from local cache so alarm launches never block on network/Doze.
  const cached = await readCachedAccount(session.user.id);
  useAuthStore
    .getState()
    .setAuth(session, cached?.profile ?? fallbackProfile(session), cached?.pharmacy ?? null);

  const profile = await loadProfile(session);
  const pharmacy = await loadPharmacy(profile);
  if (useAuthStore.getState().session?.user.id !== session.user.id) return;
  useAuthStore.getState().setAuth(session, profile, pharmacy);
  void writeCachedAccount(session.user.id, profile, pharmacy);
}

export function startAuthListener(): () => void {
  supabase.auth.getSession().then(({ data }) => applySession(data.session));

  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'INITIAL_SESSION') return;
    if (event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
      useAuthStore.setState({ session });
      return;
    }
    // Supabase calls inside this callback can deadlock the auth client, so defer the fetch.
    setTimeout(() => {
      void applySession(session);
    }, 0);
  });

  return () => data.subscription.unsubscribe();
}
