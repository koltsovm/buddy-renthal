import {
  AuthApiError,
  AuthRetryableFetchError,
  AuthSessionMissingError,
} from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { POST as login } from "../auth/login.js";
import { POST as logout } from "../auth/logout.js";
import { POST as register } from "../auth/register.js";
import { POST as session } from "../auth/session.js";
import { POST as update } from "../auth/update.js";
import { ACCESS_COOKIE, REFRESH_COOKIE } from "./authCookies.js";

const { auth, fetchSettings } = vi.hoisted(() => ({
  auth: {
    signInWithPassword: vi.fn(),
    signUp: vi.fn(),
    getUser: vi.fn(),
    refreshSession: vi.fn(),
    setSession: vi.fn(),
    updateUser: vi.fn(),
    signOut: vi.fn(),
    admin: { signOut: vi.fn() },
  },
  fetchSettings: vi.fn(),
}));

vi.mock("./supabase.js", () => ({
  createAnonClient: () => ({ auth }),
  fetchWithTimeout: fetchSettings,
}));

vi.mock("./env.js", () => ({
  getEnv: () => ({
    SUPABASE_URL: "https://supabase.example",
    SUPABASE_ANON_KEY: "anon",
  }),
}));

const origin = "https://buddy.example";
const user = {
  id: "u1",
  email: "rider@example.com",
  user_metadata: { name: "Иван", privateField: "hidden" },
};
const issued = {
  user,
  access_token: "new-access",
  refresh_token: "new-refresh",
  expires_in: 3600,
};
const publicUser = { id: user.id, email: user.email, name: "Иван" };
const credentials = { email: user.email, password: "A-longer-password!" };

function request(
  body: object = {},
  options: {
    origin?: string | null;
    cookie?: string;
    contentType?: string;
    protocolOrigin?: string;
  } = {},
) {
  const requestOrigin = options.protocolOrigin ?? origin;
  const headers = new Headers({
    "Content-Type": options.contentType ?? "application/json",
  });
  if (options.origin !== null)
    headers.set("Origin", options.origin ?? requestOrigin);
  if (options.cookie) headers.set("Cookie", options.cookie);
  return new Request(`${requestOrigin}/api/auth/test`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

function expectCookies(
  response: Response,
  maxAgeAccess: number,
  maxAgeRefresh: number,
  secure = true,
) {
  const cookies = response.headers.getSetCookie();
  expect(cookies).toHaveLength(2);
  const flags = `Path=/api; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
  expect(cookies[0]).toBe(
    `${ACCESS_COOKIE}=${maxAgeAccess ? issued.access_token : ""}; Max-Age=${maxAgeAccess}; ${flags}`,
  );
  expect(cookies[1]).toBe(
    `${REFRESH_COOKIE}=${maxAgeRefresh ? issued.refresh_token : ""}; Max-Age=${maxAgeRefresh}; ${flags}`,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  fetchSettings.mockImplementation(async () =>
    Response.json({ mailer_autoconfirm: true }),
  );
});

describe.each([login, register, session, logout])(
  "auth POST protections",
  (endpoint) => {
    it.each([null, "https://foreign.example", "https://buddy.example:444"])(
      "rejects Origin %s",
      async (crossOrigin) => {
        const response = await endpoint(request({}, { origin: crossOrigin }));
        expect(response.status).toBe(403);
        expect(response.headers.get("Cache-Control")).toBe("no-store");
        expect(response.headers.get("Access-Control-Allow-Origin")).toBeNull();
        expect(response.headers.getSetCookie()).toEqual([]);
        expect(fetchSettings).not.toHaveBeenCalled();
        expect(auth.getUser).not.toHaveBeenCalled();
      },
    );

    it("requires JSON", async () => {
      const response = await endpoint(
        request({}, { contentType: "text/plain" }),
      );
      expect(response.status).toBe(415);
    });

    it("rejects malformed or unexpected JSON", async () => {
      const malformedRequest = new Request(`${origin}/api/auth/demo`, {
        method: "POST",
        headers: { Origin: origin, "Content-Type": "application/json" },
        body: "{",
      });
      expect((await endpoint(malformedRequest)).status).toBe(400);
      expect((await endpoint(request({ unexpected: true }))).status).toBe(400);
    });
  },
);

describe("login and registration", () => {
  it("sets HTTP-only cookies and responds with the public user", async () => {
    auth.signInWithPassword.mockResolvedValue({
      data: { user, session: issued },
      error: null,
    });
    const response = await login(request(credentials));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({
      data: { user: publicUser },
      error: null,
    });
    expectCookies(response, 3600, 2592000);
  });

  it("trims the name and passes it through Supabase auth metadata", async () => {
    auth.signUp.mockResolvedValue({
      data: { user, session: issued },
      error: null,
    });
    const response = await register(
      request(
        { ...credentials, name: "  Иван  " },
        { protocolOrigin: "http://localhost:3000" },
      ),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      data: { user: publicUser },
      error: null,
    });
    expect(fetchSettings).toHaveBeenCalledWith(
      "https://supabase.example/auth/v1/settings",
      expect.objectContaining({ headers: { apikey: "anon" } }),
    );
    expect(auth.signUp).toHaveBeenCalledWith({
      ...credentials,
      options: { data: { name: "Иван" } },
    });
    expectCookies(response, 3600, 2592000, false);
  });

  it.each([
    { name: " ".repeat(100) },
    { name: "И".repeat(101) },
    { password: "" },
  ])(
    "rejects invalid registration input %o before calling Supabase",
    async (invalid) => {
      const response = await register(
        request({ ...credentials, name: "Иван", ...invalid }),
      );
      expect(response.status).toBe(400);
      expect(fetchSettings).not.toHaveBeenCalled();
      expect(auth.signUp).not.toHaveBeenCalled();
    },
  );

  it("accepts a short password without special characters", async () => {
    auth.signUp.mockResolvedValue({
      data: { user, session: issued },
      error: null,
    });
    const response = await register(
      request({ email: user.email, name: "Иван", password: "short" }),
    );
    expect(response.status).toBe(200);
    expect(auth.signUp).toHaveBeenCalledWith(
      expect.objectContaining({ password: "short" }),
    );
  });

  it("reports a password rejected by Supabase", async () => {
    auth.signUp.mockResolvedValue({
      data: { user: null, session: null },
      error: new AuthApiError("weak password", 422, "weak_password"),
    });
    const response = await register(
      request({ email: user.email, name: "Иван", password: "short" }),
    );
    expect(response.status).toBe(400);
    expect((await response.json()).error).toMatch(/Увеличьте его длину/);
  });

  it("does not start signup if confirmations are enabled", async () => {
    fetchSettings.mockImplementation(async () =>
      Response.json({ mailer_autoconfirm: false }),
    );
    const response = await register(request({ ...credentials, name: "Иван" }));
    expect(response.status).toBe(500);
    expect((await response.json()).error).toMatch(/подтверждение email/);
    expect(auth.signUp).not.toHaveBeenCalled();
  });

  it("reports missing session as a configuration error", async () => {
    auth.signUp.mockResolvedValue({
      data: { user, session: null },
      error: null,
    });
    const response = await register(request({ ...credentials, name: "Иван" }));
    expect(response.status).toBe(500);
    expect(response.headers.getSetCookie()).toEqual([]);
    expect((await response.json()).error).toMatch(/подтверждение email/);
  });

  it("reports rejected credentials as 401", async () => {
    auth.signInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: new AuthApiError(
        "invalid credentials",
        400,
        "invalid_credentials",
      ),
    });
    expect((await login(request(credentials))).status).toBe(401);
  });
});

describe("password update", () => {
  const cookie = `${ACCESS_COOKIE}=access; ${REFRESH_COOKIE}=refresh`;

  it.each([
    { password: "new" },
    { currentPassword: "old" },
    { password: "new", currentPassword: "" },
  ])("requires both passwords before contacting Supabase", async (body) => {
    expect((await update(request(body, { cookie }))).status).toBe(400);
    expect(auth.getUser).not.toHaveBeenCalled();
  });

  it("rejects an incorrect current password without updating the account", async () => {
    auth.getUser.mockResolvedValue({ data: { user }, error: null });
    auth.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: new AuthApiError(
        "invalid credentials",
        400,
        "invalid_credentials",
      ),
    });
    const response = await update(
      request({ password: "new", currentPassword: "wrong" }, { cookie }),
    );
    expect(response.status).toBe(400);
    expect((await response.json()).error).toMatch(/Неверный текущий пароль/);
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it("verifies the current password before updating", async () => {
    auth.getUser.mockResolvedValue({ data: { user }, error: null });
    auth.signInWithPassword.mockResolvedValue({
      data: { user, session: issued },
      error: null,
    });
    auth.signOut.mockResolvedValue({ error: null });
    auth.setSession.mockResolvedValue({
      data: { session: issued },
      error: null,
    });
    auth.updateUser.mockResolvedValue({ data: { user }, error: null });
    const response = await update(
      request({ password: "new", currentPassword: "old" }, { cookie }),
    );
    expect(response.status).toBe(200);
    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: user.email,
      password: "old",
    });
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "new" });
  });
});

describe("session and logout", () => {
  const cookie = `${ACCESS_COOKIE}=old-access; ${REFRESH_COOKIE}=old-refresh`;
  const refreshCookie = `${REFRESH_COOKIE}=old-refresh`;

  it("validates the access cookie without rotating a current session", async () => {
    auth.getUser.mockResolvedValue({ data: { user }, error: null });
    const response = await session(request({}, { cookie }));
    expect(await response.json()).toEqual({
      data: { user: publicUser },
      error: null,
    });
    expect(auth.getUser).toHaveBeenCalledWith("old-access");
    expect(auth.refreshSession).not.toHaveBeenCalled();
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it.each([cookie, refreshCookie])(
    "rotates both cookies once after refresh with %s",
    async (cookie) => {
      auth.getUser.mockResolvedValue({
        data: { user: null },
        error: new AuthApiError("expired JWT", 401, "bad_jwt"),
      });
      auth.refreshSession.mockResolvedValue({
        data: { session: issued },
        error: null,
      });
      const response = await session(request({}, { cookie }));
      expect(response.status).toBe(200);
      expect(auth.refreshSession).toHaveBeenCalledTimes(1);
      expect(auth.refreshSession).toHaveBeenCalledWith({
        refresh_token: "old-refresh",
      });
      expectCookies(response, 3600, 2592000);
    },
  );

  it("deletes old cookies when the Supabase session is gone", async () => {
    auth.getUser.mockResolvedValue({
      data: { user: null },
      error: new AuthSessionMissingError(),
    });
    auth.refreshSession.mockResolvedValue({
      data: { session: null },
      error: new AuthApiError("invalid token", 400, "refresh_token_not_found"),
    });
    const response = await session(request({}, { cookie }));
    expect(response.status).toBe(401);
    expectCookies(response, 0, 0);
  });

  it.each([
    [new AuthApiError("rate-limited", 429, "over_request_rate_limit"), 429],
    [new AuthRetryableFetchError("network", 0), 503],
    [new AuthApiError("upstream error", 500, "unexpected_failure"), 503],
  ])(
    "preserves cookies for a temporary auth error %s",
    async (error, status) => {
      auth.getUser.mockResolvedValue({ data: { user: null }, error });
      auth.refreshSession.mockResolvedValue({ data: { session: null }, error });
      for (const supplied of [cookie, refreshCookie]) {
        const response = await session(request({}, { cookie: supplied }));
        expect(response.status).toBe(status);
        expect(response.headers.getSetCookie()).toEqual([]);
      }
      expect(auth.refreshSession).toHaveBeenCalledTimes(1);
    },
  );

  it("revokes the refreshed current Supabase session before clearing cookies", async () => {
    auth.refreshSession.mockResolvedValue({
      data: { session: issued },
      error: null,
    });
    auth.admin.signOut.mockResolvedValue({ error: null });
    const response = await logout(request({}, { cookie: refreshCookie }));
    expect(auth.admin.signOut).toHaveBeenCalledTimes(1);
    expect(auth.admin.signOut).toHaveBeenCalledWith("new-access", "local");
    expect(await response.json()).toEqual({
      data: { success: true },
      error: null,
    });
    expectCookies(response, 0, 0);
  });

  it("keeps the refreshed session for retry if revocation temporarily fails", async () => {
    auth.refreshSession.mockResolvedValue({
      data: { session: issued },
      error: null,
    });
    auth.admin.signOut.mockResolvedValue({
      error: new AuthRetryableFetchError("network", 0),
    });
    const response = await logout(request({}, { cookie: refreshCookie }));
    expect(response.status).toBe(503);
    expectCookies(response, 3600, 2592000);
  });

  it("clears cookies when already signed out", async () => {
    const response = await logout(request());
    expect(response.status).toBe(200);
    expect(auth.admin.signOut).not.toHaveBeenCalled();
    expectCookies(response, 0, 0);
  });
});
