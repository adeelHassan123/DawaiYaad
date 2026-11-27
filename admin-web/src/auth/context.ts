import type { Session } from '@supabase/supabase-js';
import { createContext, useContext } from 'react';

import type { Tables } from '../types/database';

export type AuthState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | {
      status: 'signed-in';
      session: Session;
      role: Tables<'profiles'>['role'] | null;
      name: string;
    };

export const AuthContext = createContext<AuthState>({ status: 'loading' });

export function useAuth(): AuthState {
  return useContext(AuthContext);
}
