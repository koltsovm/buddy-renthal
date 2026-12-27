import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { authApi } from "@/lib/authApi";

import ProfilePage from "./ProfilePage";

afterEach(cleanup);

vi.mock("@/features/groups/GroupPanel", () => ({ GroupPanel: () => null }));

vi.mock("@/features/bookings/EquipmentBookings", () => ({
  EquipmentBookings: () => null,
}));

vi.mock("@/lib/authApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/authApi")>()),
  authApi: { update: vi.fn() },
}));

beforeEach(() => {
  vi.clearAllMocks();
});

function openPasswordForm() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <ProfilePage sessionNotice={null} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Изменить пароль" }));
  return {
    current: screen.getByLabelText("Текущий пароль"),
    next: screen.getByLabelText("Новый пароль"),
    confirm: screen.getByLabelText("Подтвердите новый пароль"),
  };
}

it("does not submit mismatched new passwords", () => {
  const { current, next, confirm } = openPasswordForm();
  fireEvent.change(current, { target: { value: "old" } });
  fireEvent.change(next, { target: { value: "new" } });
  fireEvent.change(confirm, { target: { value: "different" } });
  expect(screen.getByRole("alert").textContent).toBe(
    "введенные пароли не совпадают",
  );
  expect(next.getAttribute("aria-invalid")).toBe("true");
  expect(confirm.getAttribute("aria-invalid")).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "Сохранить" }));
  expect(screen.getByRole("alert").textContent).toBe(
    "введенные пароли не совпадают",
  );
  expect(authApi.update).not.toHaveBeenCalled();
  fireEvent.change(confirm, { target: { value: "new" } });
  expect(screen.queryByRole("alert")).toBeNull();
  expect(next.getAttribute("aria-invalid")).toBeNull();
  expect(confirm.getAttribute("aria-invalid")).toBeNull();
  fireEvent.change(next, { target: { value: "changed" } });
  expect(screen.getByRole("alert").textContent).toBe(
    "введенные пароли не совпадают",
  );
});

it("submits the current and new passwords after confirmation", async () => {
  vi.mocked(authApi.update).mockResolvedValue({
    user: { id: "u1", name: "Иван", email: "ivan@example.com" },
  });
  const { current, next, confirm } = openPasswordForm();
  fireEvent.change(current, { target: { value: "old" } });
  fireEvent.change(next, { target: { value: "new" } });
  fireEvent.change(confirm, { target: { value: "new" } });
  fireEvent.click(screen.getByRole("button", { name: "Сохранить" }));
  await waitFor(() =>
    expect(authApi.update).toHaveBeenCalledWith({
      password: "new",
      currentPassword: "old",
    }),
  );
});
