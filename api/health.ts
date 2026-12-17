import { getEnv } from "./_lib/env.js";
import { handle, ok } from "./_lib/http.js";

export async function checkHealth(
  fetchFn: typeof fetch = fetch,
): Promise<Response> {
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = getEnv();
  const timestamp = new Date().toISOString();
  try {
    const res = await fetchFn(`${SUPABASE_URL}/auth/v1/health`, {
      headers: { apikey: SUPABASE_ANON_KEY },
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) return ok({ status: "ok", db: "ok", timestamp });
  } catch {
    // Supabase недоступен — отвечаем degraded ниже.
  }
  return ok({ status: "degraded", db: "unreachable", timestamp }, 503);
}

export const GET = handle(() => checkHealth());
