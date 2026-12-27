import "./ProfilePage.css";

import { useQueryClient } from "@tanstack/react-query";
import { type FormEvent, type ReactNode, useState } from "react";
import { Link } from "react-router-dom";

import { EquipmentBookings } from "@/features/bookings/EquipmentBookings";
import { GroupPanel } from "@/features/groups/GroupPanel";
import { useLogout } from "@/hooks/useAuth";
import { authApi } from "@/lib/authApi";
import { useAuthStore } from "@/stores/authStore";

import Brand from "./Brand";
import PasswordFields from "./PasswordFields";
import { passwordMismatchMessage } from "./passwordMatch";

type EditField = "email" | "password" | "avatar";
export default function ProfilePage({
  sessionNotice,
}: {
  sessionNotice: ReactNode;
}) {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const query = useQueryClient();
  const logout = useLogout();
  const [field, setField] = useState<EditField | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  function close() {
    if (!busy) {
      setField(null);
      setError("");
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    if (!field) return;
    const value = String(form.get("value") ?? "");
    const currentPassword = String(form.get("currentPassword") ?? "");
    if (field === "password" && value !== form.get("confirmPassword")) {
      setError(passwordMismatchMessage);
      return;
    }
    setBusy(true);
    try {
      const result = await authApi.update(
        field === "password"
          ? { password: value, currentPassword }
          : { [field]: value },
      );
      setUser(result.user);
      query.setQueryData(["auth", "session"], result.user);
      setField(null);
      setNotice(
        field === "email"
          ? "Запрос отправлен. Проверьте почту для подтверждения."
          : "Аккаунт обновлён",
      );
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось обновить аккаунт",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="profile-shell">
      <header className="profile-header">
        <Brand />
        <button
          className="profile-link"
          onClick={() => logout.mutate()}
          disabled={logout.isLoading}
        >
          {logout.isLoading ? "Выходим…" : "Выйти"}
        </button>
      </header>
      <div className="profile-content">
        <div className="profile-heading">
          <div>
            <h1>Личный кабинет</h1>
          </div>
          <Link className="profile-link" to="/">
            На главную
          </Link>
        </div>
        {sessionNotice}
        {notice && (
          <p role="status" className="profile-notice">
            {notice}
          </p>
        )}
        {!sessionNotice && !logout.isLoading && (
          <section className="profile-account" aria-label="Аккаунт">
            <button
              type="button"
              className="profile-avatar"
              aria-label="Изменить аватар"
              onClick={() => setField("avatar")}
            >
              {user?.avatar ? (
                <img src={user.avatar} alt="Аватар" />
              ) : (
                <span>{user?.name?.slice(0, 1).toUpperCase() || "?"}</span>
              )}
              <span className="profile-avatar-edit" aria-hidden="true">
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m15 5 4 4M4 20l5-1 11-11a3 3 0 0 0-4-4L5 15z" />
                </svg>
              </span>
            </button>
            <div className="profile-identity">
              <h2>{user?.name || "Участник"}</h2>
              <p>{user?.email}</p>
            </div>
            <div className="profile-actions">
              <button onClick={() => setField("email")}>Изменить email</button>
              <button onClick={() => setField("password")}>
                Изменить пароль
              </button>
            </div>
          </section>
        )}
        {user && !logout.isLoading && (
          <GroupPanel
            key={"groups-" + user.id}
            userId={user.id}
            suspended={!!sessionNotice}
          />
        )}
        {user && !logout.isLoading && (
          <EquipmentBookings
            key={user.id}
            userId={user.id}
            suspended={!!sessionNotice}
          />
        )}
      </div>
      {field && !sessionNotice && !logout.isLoading && (
        <dialog
          className="profile-dialog"
          ref={(node) => {
            if (node && !node.open) node.showModal();
          }}
          onCancel={(event) => {
            event.preventDefault();
            close();
          }}
        >
          <form onSubmit={(event) => void submit(event)}>
            <h2>
              {
                {
                  email: "Изменить email",
                  password: "Изменить пароль",
                  avatar: "Изменить аватар",
                }[field]
              }
            </h2>
            {field === "avatar" ? (
              <div>
                <p>Загрузка аватара пока недоступна.</p>
                <button type="button" className="profile-primary" disabled>
                  Загрузить изображение
                </button>
              </div>
            ) : field === "password" ? (
              <>
                <label>
                  Текущий пароль
                  <input
                    name="currentPassword"
                    type="password"
                    autoComplete="current-password"
                    required
                  />
                </label>
                <PasswordFields
                  profile
                  forceMismatch={error === passwordMismatchMessage}
                  onEdit={() => {
                    if (error === passwordMismatchMessage) setError("");
                  }}
                />
              </>
            ) : (
              <label>
                Новый email
                <input
                  name="value"
                  type="email"
                  autoComplete="email"
                  required
                />
              </label>
            )}
            {error && error !== passwordMismatchMessage && (
              <p role="alert">{error}</p>
            )}
            <div className="profile-actions">
              <button type="button" onClick={close} disabled={busy}>
                Отмена
              </button>
              {field !== "avatar" && (
                <button className="profile-primary" disabled={busy}>
                  {busy ? "Сохраняем…" : "Сохранить"}
                </button>
              )}
            </div>
          </form>
        </dialog>
      )}
    </main>
  );
}
