import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useAuthStore } from "@/stores/authStore";

import AppRoutes from "./routes";

const user = { id: "u1", email: "rider@example.com", name: "Иван" };
const sessionKey = ["auth", "session"];
const privateQueryKey = ["private-data"];
const fetchMock = vi.fn();

function sessionResponse() {
  return Response.json({ data: { user }, error: null });
}

function renderRoutes(path: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { cacheTime: 0 } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return client;
}

beforeEach(() => {
  useAuthStore.getState().setUser(null);
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("auth routes", () => {
  it("keeps the profile hidden until the server confirms the session", async () => {
    let finishSession!: (response: Response) => void;
    fetchMock.mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        finishSession = resolve;
      }),
    );
    renderRoutes("/profile");

    expect(screen.getByRole("status").textContent).toMatch(/Проверяем сессию/);
    expect(
      screen.queryByRole("heading", { name: "Личный кабинет" }),
    ).toBeNull();

    await act(async () => finishSession(sessionResponse()));
    await screen.findByRole("heading", { name: "Личный кабинет" });
    expect(screen.getByText(user.email)).toBeTruthy();
    expect(screen.getByText(user.name)).toBeTruthy();
  });

  it("redirects a guest to login", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ data: null, error: "Unauthorized" }, { status: 401 }),
    );
    renderRoutes("/profile");
    await screen.findByRole("heading", { name: "Вход" });
  });

  it("redirects an authenticated visitor away from the guest routes", async () => {
    fetchMock.mockResolvedValueOnce(sessionResponse());
    renderRoutes("/register");
    await screen.findByRole("heading", { name: "Личный кабинет" });
    expect(screen.queryByRole("heading", { name: "Регистрация" })).toBeNull();
  });

  it("offers a retry instead of redirecting a temporary session failure", async () => {
    fetchMock
      .mockResolvedValueOnce(
        Response.json({ data: null, error: "Unavailable" }, { status: 503 }),
      )
      .mockResolvedValueOnce(sessionResponse());
    renderRoutes("/profile");
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Вход" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Повторить попытку" }));
    await screen.findByRole("heading", { name: "Личный кабинет" });
  });

  it("does not restore a previous session after logout starts", async () => {
    let finishSession!: (response: Response) => void;
    fetchMock
      .mockResolvedValueOnce(sessionResponse())
      .mockReturnValueOnce(
        new Promise<Response>((resolve) => {
          finishSession = resolve;
        }),
      )
      .mockImplementationOnce(async () =>
        Response.json({ data: { success: true }, error: null }),
      );

    const client = renderRoutes("/profile");
    await screen.findByRole("heading", { name: "Личный кабинет" });
    client.setQueryData(privateQueryKey, { private: true });
    act(() => {
      void client.refetchQueries({ queryKey: sessionKey });
    });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    fireEvent.click(screen.getByRole("button", { name: "Выйти" }));
    await act(async () => finishSession(sessionResponse()));
    await screen.findByRole("heading", { name: "Вход" });

    expect(useAuthStore.getState().user).toBeNull();
    expect(client.getQueryData(privateQueryKey)).toBeUndefined();
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/auth/session",
      "/api/auth/session",
      "/api/auth/logout",
    ]);
  });
});
