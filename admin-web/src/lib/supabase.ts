import { createClient } from '@supabase/supabase-js';

import type { Database } from '../types/database';

const rawUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const missingEnv = [
  !rawUrl && 'VITE_SUPABASE_URL',
  !anonKey && 'VITE_SUPABASE_ANON_KEY',
].filter((name): name is string => Boolean(name));

// The client needs the bare project URL; tolerate a pasted REST endpoint or trailing slash.
const url = (rawUrl ?? 'http://localhost')
  .trim()
  .replace(/\/rest\/v1\/?$/, '')
  .replace(/\/+$/, '');

export const supabase = createClient<Database>(url, (anonKey ?? 'missing').trim(), {
  auth: { persistSession: true, autoRefreshToken: true },
});
