import { z } from "zod";

import { ApiError, validateRequest } from "./errors.js";

export type ApiResponse<T> =
  { data: T; error: null } | { data: null; error: string };

function json<T>(body: ApiResponse<T>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

export function ok<T>(data: T, status = 200): Response {
  return json({ data, error: null }, status);
}

export function fail(status: number, error: string): Response {
  return json({ data: null, error }, status);
}

export async function parseJson<S extends z.ZodTypeAny>(
  req: Request,
  schema: S,
): Promise<z.infer<S>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ApiError(400, "Invalid JSON");
  }
  return validateRequest(schema, body);
}

export function handle(
  fn: (req: Request) => Promise<Response>,
): (req: Request) => Promise<Response> {
  return async (req) => {
    try {
      return await fn(req);
    } catch (err) {
      if (err instanceof ApiError) {
        return fail(err.status, err.message || err.error);
      }
      if (err instanceof z.ZodError) {
        return fail(400, err.errors.map((e) => e.message).join(", "));
      }
      console.error(err);
      return fail(500, "Internal Server Error");
    }
  };
}
