import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AuthApiError } from "@/lib/authApi";

import RegisterPage from "./RegisterPage";

afterEach(cleanup);

const mockMutate = vi.fn();
let registrationError: AuthApiError | null = null;

vi.mock("@/hooks/useAuth", () => ({
  useRegister: () => ({
    mutate: mockMutate,
    isLoading: false,
    isError: Boolean(registrationError),
    error: registrationError,
  }),
}));

const createWrapper = () => {
  const queryClient = new QueryClient();
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={["/register"]}>{children}</MemoryRouter>
      </QueryClientProvider>
    );
  };
};

describe("RegisterPage", () => {
  beforeEach(() => {
    mockMutate.mockReset();
    registrationError = null;
  });

  it("should render registration form with title", () => {
    const wrapper = createWrapper();
    render(<RegisterPage />, { wrapper });

    expect(screen.getByRole("heading", { name: /Регистрация/i })).toBeTruthy();
    expect(screen.getByPlaceholderText(/Иван Иванов/i)).toBeTruthy();
    expect(screen.getByPlaceholderText(/ivan@example.com/i)).toBeTruthy();
    expect(screen.getAllByPlaceholderText(/••••••••••••••••/i)).toHaveLength(2);
  });

  it("should call useRegister mutate on form submit", () => {
    const wrapper = createWrapper();
    const { container } = render(<RegisterPage />, { wrapper });

    const nameInput = container.querySelector(
      'input[name="name"]',
    ) as HTMLInputElement;
    const emailInput = container.querySelector(
      'input[name="email"]',
    ) as HTMLInputElement;
    const passwordInputs = container.querySelectorAll('input[type="password"]');
    const submitButton = container.querySelector(
      "button[type='submit']",
    ) as HTMLButtonElement;

    fireEvent.change(nameInput, { target: { value: "Иван Иванов" } });
    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.change(passwordInputs[0], {
      target: { value: "SecurePass123456!" },
    });
    fireEvent.change(passwordInputs[1], {
      target: { value: "SecurePass123456!" },
    });
    fireEvent.submit(submitButton.form!);

    expect(mockMutate).toHaveBeenCalledWith({
      name: "Иван Иванов",
      email: "test@example.com",
      password: "SecurePass123456!",
    });
  });

  it("does not register when the passwords differ", () => {
    render(<RegisterPage />, { wrapper: createWrapper() });
    fireEvent.change(screen.getByLabelText("Имя пользователя"), {
      target: { value: "Иван" },
    });
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "ivan@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Пароль"), {
      target: { value: "first" },
    });
    fireEvent.change(screen.getByLabelText("Подтверждение пароля"), {
      target: { value: "second" },
    });
    expect(screen.getByRole("alert").textContent).toBe(
      "введенные пароли не совпадают",
    );
    expect(screen.getByLabelText("Пароль").getAttribute("aria-invalid")).toBe(
      "true",
    );
    expect(
      screen
        .getByLabelText("Подтверждение пароля")
        .getAttribute("aria-invalid"),
    ).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Зарегистрироваться" }));
    expect(screen.getByText("введенные пароли не совпадают")).toBeTruthy();
    expect(mockMutate).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Пароль"), {
      target: { value: "second" },
    });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(
      screen
        .getByLabelText("Подтверждение пароля")
        .getAttribute("aria-invalid"),
    ).toBeNull();
  });

  it("keeps entered values visible when registration fails", () => {
    const { rerender } = render(<RegisterPage />, { wrapper: createWrapper() });
    const name = screen.getByLabelText("Имя пользователя") as HTMLInputElement;
    const email = screen.getByLabelText("Email") as HTMLInputElement;
    fireEvent.change(name, { target: { value: "Иван" } });
    fireEvent.change(email, { target: { value: "ivan@example.com" } });
    registrationError = new AuthApiError(503, "Сервис недоступен");
    rerender(<RegisterPage />);
    expect(screen.getByRole("alert").textContent).toBe("Сервис недоступен");
    expect(name.value).toBe("Иван");
    expect(email.value).toBe("ivan@example.com");
  });

  it("should render 'Войти' link", () => {
    const wrapper = createWrapper();
    render(<RegisterPage />, { wrapper });

    const loginLinks = screen.getAllByText(/Войти/i);
    expect(loginLinks.length).toBeGreaterThan(0);
  });
});
