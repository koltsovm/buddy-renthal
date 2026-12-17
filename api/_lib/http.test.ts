import { describe, expect, it, vi } from "vitest";
import { z, ZodError } from "zod";

import { ApiError } from "./errors.js";
import { fail, handle, ok, parseJson } from "./http.js";

const post = (body: string) =>
  new Request("http://localhost/api/x", { method: "POST", body });

describe("ok / fail", () => {
  it("ok returns 200 with { data, error: null }", async () => {
    const res = ok({ a: 1 });
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe(
      "application/json; charset=utf-8",
    );
    expect(await res.json()).toEqual({ data: { a: 1 }, error: null });
  });

  it("ok accepts a custom status", () => {
    expect(ok("x", 201).status).toBe(201);
  });

  it("fail returns status with { data: null, error }", async () => {
    const res = fail(404, "Not found");
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ data: null, error: "Not found" });
  });
});

describe("handle", () => {
  const req = new Request("http://localhost/api/x");

  it("maps ApiError to its status", async () => {
    const res = await handle(async () => {
      throw new ApiError(403, "Forbidden");
    })(req);
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ data: null, error: "Forbidden" });
  });

  it("maps ZodError to 400", async () => {
    const res = await handle(async () => {
      throw new ZodError([]);
    })(req);
    expect(res.status).toBe(400);
  });

  it("hides internal error text behind 500", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await handle(async () => {
      throw new Error("secret db detail");
    })(req);
    expect(res.status).toBe(500);
    const text = await res.text();
    expect(JSON.parse(text)).toEqual({
      data: null,
      error: "Internal Server Error",
    });
    expect(text).not.toContain("secret db detail");
    spy.mockRestore();
  });
});

describe("parseJson", () => {
  const schema = z.object({ name: z.string() });

  it("rejects invalid JSON with 400", async () => {
    await expect(parseJson(post("not json"), schema)).rejects.toMatchObject({
      status: 400,
      error: "Invalid JSON",
    });
  });

  it("rejects a body that fails the schema with 400", async () => {
    const err = await parseJson(post('{"name":1}'), schema).catch(
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(400);
  });

  it("returns the parsed body", async () => {
    await expect(parseJson(post('{"name":"Bob"}'), schema)).resolves.toEqual({
      name: "Bob",
    });
  });
});
