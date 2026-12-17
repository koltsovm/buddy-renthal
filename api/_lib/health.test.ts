import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { checkHealth } from "../health.js";

const SUPABASE_URL = "http://127.0.0.1:54321";

beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", SUPABASE_URL);
  vi.stubEnv("SUPABASE_ANON_KEY", "anon-key");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

const fakeFetch = (impl: () => Promise<unknown>) =>
  vi.fn(impl) as unknown as typeof fetch;

describe("checkHealth", () => {
  it("returns 200 when Supabase answers", async () => {
    const res = await checkHealth(fakeFetch(async () => ({ ok: true })));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.error).toBeNull();
    expect(body.data).toMatchObject({ status: "ok", db: "ok" });
    expect(typeof body.data.timestamp).toBe("string");
  });

  it("returns 503 on a non-2xx answer", async () => {
    const res = await checkHealth(
      fakeFetch(async () => ({ ok: false, status: 500 })),
    );
    expect(res.status).toBe(503);
    expect((await res.json()).data).toMatchObject({
      status: "degraded",
      db: "unreachable",
    });
  });

  it("returns 503 when fetch throws", async () => {
    const res = await checkHealth(
      fakeFetch(async () => {
        throw new Error("ECONNREFUSED");
      }),
    );
    expect(res.status).toBe(503);
  });

  it("calls the Supabase auth health endpoint with apikey", async () => {
    const fetchFn = fakeFetch(async () => ({ ok: true }));
    await checkHealth(fetchFn);
    expect(fetchFn).toHaveBeenCalledWith(
      `${SUPABASE_URL}/auth/v1/health`,
      expect.objectContaining({ headers: { apikey: "anon-key" } }),
    );
  });
});
