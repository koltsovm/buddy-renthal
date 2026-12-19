export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterRequest extends LoginCredentials {
  name: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatar?: string;
}

export class AuthApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "AuthApiError";
  }
}

const requestTimeoutMs = 20_000;
let previousRequest: Promise<unknown> = Promise.resolve();

function post<T>(action: string, body: object): Promise<T> {
  const request = async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);
    try {
      const response = await fetch(`/api/auth/${action}`, {
        method: "POST",
        credentials: "same-origin",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (action === "session" && response.status === 401) {
        throw new AuthApiError(401, "Войдите в аккаунт");
      }
      let result: { data: T | null; error: string | null };
      try {
        result = await response.json();
      } catch {
        throw new AuthApiError(
          response.status,
          "API входа недоступен. Проверьте запуск сервера",
        );
      }
      if (!response.ok || result.data === null) {
        throw new AuthApiError(
          response.status,
          result.error ?? "Сервис входа временно недоступен",
        );
      }
      return result.data;
    } finally {
      clearTimeout(timeout);
    }
  };

  // Let any response finish updating cookies before sending the next request.
  const next = previousRequest.then(
    async () => navigator.locks?.request("buddy-auth", request) ?? request(),
  );
  previousRequest = next.catch(() => undefined);
  return next;
}

export const authApi = {
  login: (credentials: LoginCredentials) =>
    post<{ user: AuthUser }>("login", credentials),
  register: (data: RegisterRequest) =>
    post<{ user: AuthUser }>("register", data),
  session: async (): Promise<AuthUser | null> => {
    try {
      return (await post<{ user: AuthUser }>("session", {})).user;
    } catch (error) {
      if (error instanceof AuthApiError && error.status === 401) return null;
      throw error;
    }
  },
  update: (data: {
    email?: string;
    password?: string;
    currentPassword?: string;
    avatar?: string;
  }) => post<{ user: AuthUser }>("update", data),
  logout: () => post<{ success: true }>("logout", {}),
};
