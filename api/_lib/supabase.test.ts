import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchWithTimeout, SUPABASE_TIMEOUT_MS } from "./supabase.js";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("fetchWithTimeout", () => {
  it("aborts a request that hangs longer than the timeout", async () => {
    vi.useFakeTimers();
    const hangingFetch = vi.fn(
      (_input: unknown, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(init.signal?.reason),
          );
        }),
    );
    vi.stubGlobal("fetch", hangingFetch);

    const pending = fetchWithTimeout("http://supabase.test/auth/v1/user");
    const assertion = expect(pending).rejects.toMatchObject({
      name: "TimeoutError",
    });
    await vi.advanceTimersByTimeAsync(SUPABASE_TIMEOUT_MS + 1);
    await assertion;
  });

  it("keeps the caller signal and other options", async () => {
    const okFetch = vi.fn(
      async (_input: unknown, _init?: RequestInit) => new Response("ok"),
    );
    vi.stubGlobal("fetch", okFetch);
    const caller = new AbortController();

    await fetchWithTimeout("http://supabase.test", {
      method: "POST",
      signal: caller.signal,
    });

    const init = okFetch.mock.calls[0][1] ?? {};
    expect(init.method).toBe("POST");
    caller.abort();
    expect(init.signal?.aborted).toBe(true);
  });
});
