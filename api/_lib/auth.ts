import {
  isAuthApiError,
  isAuthRetryableFetchError,
  type SupabaseClient,
  type User,
} from "@supabase/supabase-js";

import { ACCESS_COOKIE, getCookie } from "./authCookies.js";
import type { Database } from "./database.types.js";
import { ApiError } from "./errors.js";
import { createUserClient } from "./supabase.js";

const BEARER_RE = /^Bearer\s+(\S+)\s*$/i;

export function getAccessToken(req: Request): string | null {
  const header = req.headers.get("Authorization");
  if (header === null) return getCookie(req, ACCESS_COOKIE);
  const match = BEARER_RE.exec(header);
  return match ? match[1] : null;
}

export async function requireUser(
  req: Request,
  makeClient: (token: string) => SupabaseClient<Database> = createUserClient,
): Promise<{ user: User; db: SupabaseClient<Database> }> {
  const token = getAccessToken(req);
  if (!token) throw new ApiError(401, "Unauthorized");

  const db = makeClient(token);
  const { data, error } = await db.auth.getUser(token);
  // Сбой сети или 5xx у Supabase — не повод разлогинивать пользователя: пусть станет 500.
  if (isAuthRetryableFetchError(error)) throw error;
  if (isAuthApiError(error) && error.status === 429) {
    throw new ApiError(429, "Слишком много попыток, повторите вход позже");
  }
  if (isAuthApiError(error) && (error.status ?? 0) >= 500) {
    throw new ApiError(503, "Сервис входа временно недоступен");
  }
  if (error || !data.user) throw new ApiError(401, "Unauthorized");

  return { user: data.user, db };
}
