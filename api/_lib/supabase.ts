import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { getEnv } from './env.js';

const AUTH_OPTIONS = {
  persistSession: false,
  autoRefreshToken: false,
  detectSessionInUrl: false,
};

export function createAnonClient(): SupabaseClient {
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = getEnv();
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: AUTH_OPTIONS });
}

export function createUserClient(accessToken: string): SupabaseClient {
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = getEnv();
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: AUTH_OPTIONS,
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}
