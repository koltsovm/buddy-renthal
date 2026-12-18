import {
  AuthApiError,
  AuthRetryableFetchError,
  type SupabaseClient,
} from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

import { getAccessToken, requireUser } from "./auth.js";
import type { Database } from "./database.types.js";
import { ApiError } from "./errors.js";

const withAuth = (value?: string) =>
  new Request(
    "http://localhost/api/x",
    value === undefined ? {} : { headers: { Authorization: value } },
  );

const fakeClient = (result: unknown) =>
  ({
    auth: { getUser: vi.fn().mockResolvedValue(result) },
  }) as unknown as SupabaseClient<Database>;

describe("getAccessToken", () => {
  it.each([
    [undefined, null],
    ["Basic abc", null],
    ["Bearer ", null],
    ["Bearer abc", "abc"],
    ["bearer abc", "abc"],
  ])("%s -> %s", (header, expected) => {
    expect(getAccessToken(withAuth(header))).toBe(expected);
  });

  it("supports the access cookie while respecting the explicit Bearer header", () => {
    const request = withAuth();
    request.headers.set("Cookie", "other=x; buddy_access_token=cookie-token");
    expect(getAccessToken(request)).toBe("cookie-token");
    request.headers.set("Authorization", "Bearer explicit-token");
    expect(getAccessToken(request)).toBe("explicit-token");
  });
});

describe("requireUser", () => {
  it("throws 401 without Authorization header", async () => {
    const makeClient = vi.fn();
    const err = await requireUser(withAuth(), makeClient).catch(
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(401);
    expect(makeClient).not.toHaveBeenCalled();
  });

  it("throws 401 when Supabase rejects the token", async () => {
    const client = fakeClient({
      data: { user: null },
      error: { message: "invalid JWT" },
    });
    await expect(
      requireUser(withAuth("Bearer bad"), () => client),
    ).rejects.toMatchObject({
      status: 401,
    });
  });

  it("rethrows a Supabase outage instead of answering 401", async () => {
    const outage = new AuthRetryableFetchError("Bad Gateway", 502);
    const client = fakeClient({ data: { user: null }, error: outage });
    await expect(
      requireUser(withAuth("Bearer tok"), () => client),
    ).rejects.toBe(outage);
  });

  it("answers 429 when Supabase rate-limits the check", async () => {
    const client = fakeClient({
      data: { user: null },
      error: new AuthApiError(
        "Too many requests",
        429,
        "over_request_rate_limit",
      ),
    });
    await expect(
      requireUser(withAuth("Bearer tok"), () => client),
    ).rejects.toMatchObject({
      status: 429,
      error: "Слишком много попыток, повторите вход позже",
    });
  });

  it("returns the user and the user-scoped client", async () => {
    const user = { id: "u1", email: "a@b.c" };
    const client = fakeClient({ data: { user }, error: null });
    const makeClient = vi.fn().mockReturnValue(client);

    const result = await requireUser(withAuth("Bearer tok"), makeClient);

    expect(makeClient).toHaveBeenCalledWith("tok");
    expect(client.auth.getUser).toHaveBeenCalledWith("tok");
    expect(result).toEqual({ user, db: client });
  });
});
