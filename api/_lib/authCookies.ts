import type { Session } from "@supabase/supabase-js";

export const ACCESS_COOKIE = "buddy_access_token";
export const REFRESH_COOKIE = "buddy_refresh_token";

const REFRESH_MAX_AGE = 60 * 60 * 24 * 30;

export function getCookie(req: Request, name: string): string | null {
  for (const part of req.headers.get("Cookie")?.split(";") ?? []) {
    const cookie = part.trim();
    if (cookie.startsWith(`${name}=`)) {
      return cookie.slice(name.length + 1) || null;
    }
  }
  return null;
}

export function withSessionCookies(
  req: Request,
  response: Response,
  session: Session | null,
): Response {
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  const attributes = `Path=/api; HttpOnly; SameSite=Lax${secure}`;
  response.headers.append(
    "Set-Cookie",
    `${ACCESS_COOKIE}=${session?.access_token ?? ""}; Max-Age=${session?.expires_in ?? 0}; ${attributes}`,
  );
  response.headers.append(
    "Set-Cookie",
    `${REFRESH_COOKIE}=${session?.refresh_token ?? ""}; Max-Age=${session ? REFRESH_MAX_AGE : 0}; ${attributes}`,
  );
  return response;
}
