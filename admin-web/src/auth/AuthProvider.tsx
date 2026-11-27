import type { Session } from '@supabase/supabase-js';
import { useEffect, useState, type ReactNode } from 'react';

import { supabase } from '../lib/supabase';
import { AuthContext, type AuthState } from './context';

async function loadRole(session: Session | null): Promise<AuthState> {
  if (!session) return { status: 'signed-out' };
  const { data } = await supabase
    .from('profiles')
    .select('role, full_name')
    .eq('id', session.user.id)
    .maybeSingle();
  return {
    status: 'signed-in',
    session,
    role: data?.role ?? null,
    name: data?.full_name || session.user.email || 'Admin',
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    const apply = (session: Session | null) => {
      void loadRole(session).then((next) => {
        if (active) setState(next);
      });
    };

    void supabase.auth.getSession().then(({ data }) => apply(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') return;
      // Avoid calling Supabase inside the auth callback itself.
      setTimeout(() => apply(session), 0);
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}
