import {
  focusManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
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
  vi.stubGlobal("fetch", (url: string, init: RequestInit) =>
    url === "/api/groups"
      ? Promise.resolve(
          Response.json({
            data: { groups: [], applications: [] },
            error: null,
          }),
        )
      : url === "/api/bookings"
        ? Promise.resolve(
            Response.json({
              data: {
                groups: [],
                equipment: [],
                slots: [],
                reports: [],
                history: [],
              },
              error: null,
            }),
          )
        : fetchMock(url, init),
  );
});

afterEach(() => {
  cleanup();
  focusManager.setFocused(undefined);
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

  it("hides private fields during focus revalidation and clears them after a rejected retry", async () => {
    let finishRevalidation!: (response: Response) => void;
    let finishRetry!: (response: Response) => void;
    fetchMock
      .mockResolvedValueOnce(sessionResponse())
      .mockReturnValueOnce(
        new Promise<Response>((resolve) => {
          finishRevalidation = resolve;
        }),
      )
      .mockReturnValueOnce(
        new Promise<Response>((resolve) => {
          finishRetry = resolve;
        }),
      );

    const client = renderRoutes("/profile");
    await screen.findByText(user.email);
    expect(screen.getByText(user.name)).toBeTruthy();
    client.setQueryDefaults(privateQueryKey, { cacheTime: Infinity });
    client.setQueryData(privateQueryKey, { private: true });

    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await screen.findByRole("status");
    expect(screen.queryByText(user.email)).toBeNull();
    expect(screen.queryByText(user.name)).toBeNull();

    await act(async () =>
      finishRevalidation(
        Response.json({ data: null, error: "Unavailable" }, { status: 503 }),
      ),
    );
    await screen.findByRole("alert");
    expect(screen.queryByText(user.email)).toBeNull();
    expect(screen.queryByText(user.name)).toBeNull();
    expect(
      screen.getByRole<HTMLButtonElement>("button", { name: "Выйти" }).disabled,
    ).toBe(false);
    expect(useAuthStore.getState().user).toEqual(user);
    expect(client.getQueryData(privateQueryKey)).toEqual({ private: true });

    fireEvent.click(screen.getByRole("button", { name: "Повторить попытку" }));
    await screen.findByRole("status");
    expect(screen.queryByText(user.email)).toBeNull();
    expect(screen.queryByText(user.name)).toBeNull();

    await act(async () =>
      finishRetry(
        Response.json({ data: null, error: "Unauthorized" }, { status: 401 }),
      ),
    );
    await screen.findByRole("heading", { name: "Вход" });
    expect(useAuthStore.getState().user).toBeNull();
    expect(client.getQueryData(privateQueryKey)).toBeUndefined();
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
  it("rechecks the session after a failed logout cancels an earlier check", async () => {
    let finishSession!: (response: Response) => void;
    let finishLogout!: (response: Response) => void;
    let finishNewCheck!: (response: Response) => void;
    fetchMock
      .mockResolvedValueOnce(sessionResponse())
      .mockReturnValueOnce(
        new Promise<Response>((resolve) => {
          finishSession = resolve;
        }),
      )
      .mockReturnValueOnce(
        new Promise<Response>((resolve) => {
          finishLogout = resolve;
        }),
      )
      .mockReturnValueOnce(
        new Promise<Response>((resolve) => {
          finishNewCheck = resolve;
        }),
      );

    const client = renderRoutes("/profile");
    await screen.findByText(user.email);
    act(() => {
      void client.refetchQueries({ queryKey: sessionKey });
    });
    await screen.findByRole("status");

    fireEvent.click(screen.getByRole("button", { name: "Выйти" }));
    await screen.findByRole("button", { name: "Выходим…" });
    expect(screen.queryByText(user.email)).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Повторить попытку" }),
    ).toBeNull();

    await act(async () => finishSession(sessionResponse()));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    await act(async () =>
      finishLogout(
        Response.json({ data: null, error: "Unavailable" }, { status: 503 }),
      ),
    );

    await screen.findByRole("status");
    expect(screen.queryByText(user.email)).toBeNull();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(4));
    await act(async () => finishNewCheck(sessionResponse()));
    await screen.findByText(user.email);
  });
});

describe("registration dialog", () => {
  it("opens over the landing page and closes on cancel", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ data: null, error: "Unauthorized" }, { status: 401 }),
    );
    renderRoutes("/");
    const registration = await screen.findByRole("link", {
      name: "Регистрация",
    });
    fireEvent.click(registration);
    const dialog = await screen.findByRole("dialog", { name: "Регистрация" });
    expect(screen.getByRole("heading", { name: /Техника ждёт/ })).toBeTruthy();
    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("renders a direct registration link over the landing page", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ data: null, error: "Unauthorized" }, { status: 401 }),
    );
    renderRoutes("/register");
    await screen.findByRole("dialog", { name: "Регистрация" });
    expect(screen.getByRole("heading", { name: /Техника ждёт/ })).toBeTruthy();
  });
});
