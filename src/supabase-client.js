import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL || '';
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const supabaseConfigured = Boolean(url && anonKey);

export const supabase = supabaseConfigured
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        storageKey: 'xistudio-owner-auth',
      },
    })
  : null;

// After a password sign-in, mirror the access token into a cookie so the app
// server can authenticate admin requests without exposing anything sensitive.
export async function mirrorSessionCookie() {
  if (!supabase) return;
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (token) document.cookie = `reelr_sb_session=${encodeURIComponent(token)}; path=/; max-age=604800; SameSite=Lax`;
  else document.cookie = 'reelr_sb_session=; path=/; max-age=0; SameSite=Lax';
}
