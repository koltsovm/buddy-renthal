import {
  type AuthError,
  isAuthApiError,
  isAuthRetryableFetchError,
  isAuthSessionMissingError,
  type Session,
  type User,
} from "@supabase/supabase-js";
import type { z } from "zod";

import {
  ACCESS_COOKIE,
  getCookie,
  REFRESH_COOKIE,
  withSessionCookies,
} from "./authCookies.js";
import { ApiError } from "./errors.js";
import { handle, ok, parseJson } from "./http.js";
import { createAnonClient } from "./supabase.js";

export function authPost<S extends z.ZodTypeAny>(
  schema: S,
  action: (req: Request, body: z.infer<S>) => Promise<Response>,
) {
  const run = handle(async (req) => {
    if (req.headers.get("Origin") !== new URL(req.url).origin) {
      throw new ApiError(403, "Источник запроса запрещён");
    }
    const mediaType = req.headers
      .get("Content-Type")
      ?.split(";")[0]
      .trim()
      .toLowerCase();
    if (mediaType !== "application/json") {
      throw new ApiError(415, "Ожидается запрос в формате JSON");
    }
    return action(req, await parseJson(req, schema));
  });
  return async (req: Request) => {
    const response = await run(req);
    response.headers.set("Cache-Control", "no-store");
    return response;
  };
}

export function checkAuthAvailability(error: AuthError) {
  if (isAuthSessionMissingError(error)) return;
  if (error.status === 429) {
    throw new ApiError(429, "Слишком много попыток, повторите позже");
  }
  if (
    isAuthRetryableFetchError(error) ||
    !isAuthApiError(error) ||
    !error.status ||
    error.status >= 500
  ) {
    throw new ApiError(
      503,
      "Сервис входа временно недоступен. Повторите попытку позже",
    );
  }
}

export function authUserResponse(
  req: Request,
  user: User,
  session?: Session,
): Response {
  const name: unknown = user.user_metadata.name;
  const avatar: unknown = user.user_metadata.avatar;
  const response = ok({
    user: {
      id: user.id,
      email: user.email ?? "",
      name: typeof name === "string" ? name : "",
      ...(typeof avatar === "string" ? { avatar } : {}),
    },
  });
  return session ? withSessionCookies(req, response, session) : response;
}

async function refreshAuthSession(
  req: Request,
  client: ReturnType<typeof createAnonClient>,
): Promise<Session | null> {
  const refreshToken = getCookie(req, REFRESH_COOKIE);
  if (!refreshToken) return null;

  const { data, error } = await client.auth.refreshSession({
    refresh_token: refreshToken,
  });
  if (error) {
    checkAuthAvailability(error);
    return null;
  }
  return data.session;
}

export async function findAuthSession(
  req: Request,
  client: ReturnType<typeof createAnonClient>,
) {
  const token = getCookie(req, ACCESS_COOKIE);
  if (token) {
    const { data, error } = await client.auth.getUser(token);
    if (error) checkAuthAvailability(error);
    if (data.user) return { user: data.user, token };
  }

  const session = await refreshAuthSession(req, client);
  return session
    ? { user: session.user, token: session.access_token, session }
    : null;
}
