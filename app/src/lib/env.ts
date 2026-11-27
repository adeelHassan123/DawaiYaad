// EXPO_PUBLIC_* values are inlined at bundle time, so each one must be read by its full name.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

const missing = [
  !supabaseUrl && 'EXPO_PUBLIC_SUPABASE_URL',
  !supabaseAnonKey && 'EXPO_PUBLIC_SUPABASE_ANON_KEY',
].filter((name): name is string => Boolean(name));

if (missing.length > 0) {
  throw new Error(
    `Missing environment variables: ${missing.join(', ')}. ` +
      'Copy app/.env.example to app/.env, fill in the values from Supabase Dashboard > ' +
      'Project Settings > API, then restart Metro with `npx expo start -c`.',
  );
}

// The client needs the bare project URL; tolerate a pasted REST endpoint or trailing slash.
function projectUrl(raw: string): string {
  return raw.trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
}

export const env = {
  supabaseUrl: projectUrl(supabaseUrl as string),
  supabaseAnonKey: (supabaseAnonKey as string).trim(),
};
