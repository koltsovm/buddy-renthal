import { afterEach, expect, it, vi } from "vitest";

import { authApi } from "./authApi";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("releases a stalled request so a queued logout can proceed", async () => {
  vi.useFakeTimers();
  const fetchMock = vi
    .fn()
    .mockImplementationOnce(
      (_url: string, { signal }: RequestInit) =>
        new Promise((_resolve, reject) => {
          signal?.addEventListener("abort", () => reject(signal.reason), {
            once: true,
          });
        }),
    )
    .mockImplementationOnce(async () =>
      Response.json({ data: { success: true }, error: null }),
    );
  vi.stubGlobal("fetch", fetchMock);

  const error = authApi.session().catch((reason: unknown) => reason);
  const logout = authApi.logout();

  await vi.advanceTimersByTimeAsync(19_999);
  expect(fetchMock).toHaveBeenCalledTimes(1);

  await vi.advanceTimersByTimeAsync(1);
  expect(await error).toMatchObject({ name: "AbortError" });
  expect(await logout).toEqual({ success: true });
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
    "/api/auth/session",
    "/api/auth/logout",
  ]);
});

it("reports an unavailable API when Vite returns a non-JSON response", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response("", { status: 404 })),
  );
  const result = authApi.register({
    name: "Иван",
    email: "ivan@example.com",
    password: "password",
  });
  await expect(result).rejects.toMatchObject({
    name: "AuthApiError",
    status: 404,
    message: "API входа недоступен. Проверьте запуск сервера",
  });
});
