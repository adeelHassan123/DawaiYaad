import type { User } from 'npm:@supabase/supabase-js@2';

import { adminClient } from './supabaseAdmin.ts';

export type UserRole = 'patient' | 'caregiver' | 'pharmacy' | 'admin';

export interface Caller {
  user: User;
  role: UserRole;
}

// The gateway's JWT check is off for these functions (it doesn't support the newer signing
// keys), so every function must call this before doing anything.
export async function getCaller(req: Request): Promise<Caller | null> {
  const header = req.headers.get('Authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return null;

  const admin = adminClient();
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return null;

  const { data: profile } = await admin
    .from('profiles')
    .select('role')
    .eq('id', data.user.id)
    .maybeSingle();
  if (!profile) return null;

  return { user: data.user, role: profile.role as UserRole };
}
