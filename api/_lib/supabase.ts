import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "./database.types.js";
import { getEnv } from "./env.js";

const AUTH_OPTIONS = {
  persistSession: false,
  autoRefreshToken: false,
  detectSessionInUrl: false,
};

export const SUPABASE_TIMEOUT_MS = 5000;

// Зависший Supabase не должен держать функцию до лимита Vercel: обрываем запрос по таймауту.
// supabase-js превращает такой обрыв в AuthRetryableFetchError, и handle отвечает 500.
export function fetchWithTimeout(
  input: Parameters<typeof fetch>[0],
  init: RequestInit = {},
): Promise<Response> {
  const timeout = AbortSignal.timeout(SUPABASE_TIMEOUT_MS);
  const signal = init.signal
    ? AbortSignal.any([init.signal, timeout])
    : timeout;
  return fetch(input, { ...init, signal });
}

export function createAnonClient(): SupabaseClient<Database> {
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = getEnv();
  return createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: AUTH_OPTIONS,
    global: { fetch: fetchWithTimeout },
  });
}

export function createUserClient(
  accessToken: string,
): SupabaseClient<Database> {
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = getEnv();
  return createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: AUTH_OPTIONS,
    global: {
      fetch: fetchWithTimeout,
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  });
}
