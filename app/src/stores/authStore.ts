import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';

import { supabase } from '@/lib/supabase';
import { cancelAllAlarms } from '@/services/alarms';
import { fetchMyPharmacy } from '@/services/pharmacy';
import type { Pharmacy, Profile, UserRole } from '@/types/models';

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
  setProfile: (profile) => set({ profile }),
  setPharmacy: (pharmacy) => set({ pharmacy }),
  refreshProfile: async () => {
    const { session } = get();
    if (!session) return;
    set({ profile: await loadProfile(session) });
  },
  refreshPharmacy: async () => {
    const { profile } = get();
    if (!profile || profile.role !== 'pharmacy') return;
    set({ pharmacy: await fetchMyPharmacy(profile.id) });
  },
  signOut: async () => {
    set({ previewRole: null });
    // Alarms belong to this account; don't keep ringing after sign-out.
    await cancelAllAlarms().catch(() => undefined);
    await supabase.auth.signOut();
  },
}));

export function useEffectiveRole(): UserRole | null {
  return useAuthStore((s) => s.profile?.role ?? s.previewRole);
}

async function applySession(session: Session | null) {
  const profile = session ? await loadProfile(session) : null;
  const pharmacy = profile ? await loadPharmacy(profile) : null;
  useAuthStore.getState().setAuth(session, profile, pharmacy);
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
