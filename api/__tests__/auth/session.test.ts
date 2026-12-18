import { randomUUID } from "node:crypto";

import { createClient } from "@supabase/supabase-js";
import { expect, it } from "vitest";

import { POST as login } from "../../auth/login.js";
import { POST as logout } from "../../auth/logout.js";
import { POST as register } from "../../auth/register.js";
import { POST as session } from "../../auth/session.js";

const origin = "http://localhost:3000";
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

// Создаём и удаляем пользователя только в локальном стеке с отключёнными письмами.
const isLocal =
  url && ["127.0.0.1", "localhost"].includes(new URL(url).hostname);

function request(action: string, body: object, cookie = "") {
  return new Request(`${origin}/api/auth/${action}`, {
    method: "POST",
    headers: { origin, "content-type": "application/json", cookie },
    body: JSON.stringify(body),
  });
}

function cookies(response: Response, refreshOnly = false) {
  const values = response.headers.getSetCookie().map((c) => c.split(";")[0]);
  expect(values.length).toBe(2);
  return values
    .filter((c) => !refreshOnly || c.startsWith("buddy_refresh_token="))
    .join("; ");
}

it.skipIf(!key || !isLocal)(
  "creates a profile, refreshes the session and revokes only the current device",
  async () => {
    const service = createClient(url!, key!, {
      auth: { persistSession: false },
    });
    const email = `test-${randomUUID()}@example.com`;
    const name = "Пользователь";
    const credentials = { email, password: `${randomUUID()}!` };

    const created = await register(
      request("register", { ...credentials, name }),
    );
    expect(created.status).toBe(200);
    const {
      data: { user },
    } = await created.json();
    try {
      expect(user).toEqual({ id: expect.any(String), email, name });
      const row = await service
        .from("profiles")
        .select("display_name, email")
        .eq("id", user.id)
        .single();
      expect(row.data).toEqual({ display_name: name, email });
      const other = await login(request("login", credentials));
      expect(other.status).toBe(200);

      const refreshed = await session(
        request("session", {}, cookies(created, true)),
      );
      expect(refreshed.status).toBe(200);
      expect(await refreshed.json()).toEqual({ data: { user }, error: null });

      const signedOut = await logout(request("logout", {}, cookies(refreshed)));
      expect(signedOut.status).toBe(200);
      expect(
        signedOut.headers.getSetCookie().filter((c) => c.includes("Max-Age=0"))
          .length,
      ).toBe(2);

      const revoked = await session(
        request("session", {}, cookies(refreshed, true)),
      );
      expect(revoked.status).toBe(401);
      const stillActive = await session(
        request("session", {}, cookies(other, true)),
      );
      expect(stillActive.status).toBe(200);
    } finally {
      const { error } = await service.auth.admin.deleteUser(user.id);
      expect(error).toBeNull();
    }
  },
);
