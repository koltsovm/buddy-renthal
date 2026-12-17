import { describe, expect, it } from "vitest";

import { getEnv } from "./env.js";

describe("getEnv", () => {
  it("lists every missing key", () => {
    expect(() => getEnv({})).toThrow(/SUPABASE_URL.*SUPABASE_ANON_KEY/);
  });

  it("rejects an invalid URL", () => {
    expect(() =>
      getEnv({ SUPABASE_URL: "not-a-url", SUPABASE_ANON_KEY: "k" }),
    ).toThrow("Missing or invalid env: SUPABASE_URL");
  });

  it("returns valid values", () => {
    expect(
      getEnv({
        SUPABASE_URL: "http://127.0.0.1:54321",
        SUPABASE_ANON_KEY: "k",
      }),
    ).toEqual({
      SUPABASE_URL: "http://127.0.0.1:54321",
      SUPABASE_ANON_KEY: "k",
    });
  });
});
