import "./ProfilePage.css";

import { useQueryClient } from "@tanstack/react-query";
import { type FormEvent, type ReactNode, useState } from "react";
import { Link } from "react-router-dom";

import { useLogout } from "@/hooks/useAuth";
import { authApi } from "@/lib/authApi";
import { useAuthStore } from "@/stores/authStore";

import PasswordFields from "./PasswordFields";
import { passwordMismatchMessage } from "./passwordMatch";

type EditField = "email" | "password" | "avatar";
type Equipment = {
  name: string;
  brand: string;
  model: string;
  wear: number;
  unit: string;
  category: string;
  image?: string;
};

const examples: Equipment[] = [
  {
    brand: "KTM",
    model: "EXC 250",
    wear: 120,
    unit: "Моточасы",
    name: "Эндуро 250",
    category: "Мотоцикл",
    image: "/images/enduro.webp",
  },
  {
    brand: "CFMOTO",
    model: "CFORCE 450",
    wear: 1800,
    unit: "Километры",
    name: "Квадроцикл 450",
    category: "Квадроцикл",
    image: "/images/quad.webp",
  },
];

export default function ProfilePage({
  sessionNotice,
}: {
  sessionNotice: ReactNode;
}) {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const query = useQueryClient();
  const logout = useLogout();
  const [field, setField] = useState<EditField | "equipment" | null>(null);
  const [equipment, setEquipment] = useState(examples);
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
    if (field === "equipment") {
      const name = String(form.get("name")).trim();
      if (!name) return;
      const category = String(form.get("category"));
      const brand = String(form.get("brand")).trim();
      const model = String(form.get("model")).trim();
      if (!brand || !model) return;
      const image =
        category === "Мотоцикл"
          ? "/images/enduro.webp"
          : category === "Квадроцикл"
            ? "/images/quad.webp"
            : category === "Снегоход"
              ? "/images/snowmobile.webp"
              : category === "Лодка"
                ? "/images/boat.webp"
                : undefined;
      setEquipment((items) => [
        ...items,
        {
          name,
          brand,
          model,
          wear: Number(form.get("wear")),
          unit: String(form.get("unit")),
          category,
          image,
        },
      ]);
      setField(null);
      setNotice("Техника добавлена в демонстрационный список");
      return;
    }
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
        <Link to="/" className="profile-brand">
          <span className="profile-mark">Б</span> Братский прокат
        </Link>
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
            <p className="profile-kicker">Рабочее пространство</p>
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
          <>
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
                <button onClick={() => setField("email")}>
                  Изменить email
                </button>
                <button onClick={() => setField("password")}>
                  Изменить пароль
                </button>
              </div>
            </section>
            <section className="profile-equipment">
              <div className="profile-section-heading">
                <div>
                  <h2>Моя техника</h2>
                  <p>Демонстрационный список техники</p>
                </div>
                <button
                  className="profile-primary"
                  onClick={() => setField("equipment")}
                >
                  + Добавить технику
                </button>
              </div>
              <div className="profile-grid">
                {equipment.map((item, index) => (
                  <article
                    className="profile-card"
                    key={`${item.name}-${index}`}
                  >
                    {item.image && <img src={item.image} alt="" />}
                    <div>
                      <p>{item.category}</p>
                      <h3>{item.name}</h3>
                      <p>
                        {item.brand} {item.model}
                      </p>
                      <p>
                        Пробег / наработка · {item.wear}{" "}
                        {item.unit === "Километры" ? "км" : "моточ."}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </>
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
                  equipment: "Добавить технику",
                }[field]
              }
            </h2>
            {field === "equipment" ? (
              <>
                <label>
                  Название
                  <input name="name" required maxLength={100} />
                </label>
                <label>
                  Марка
                  <input name="brand" required maxLength={100} />
                </label>
                <label>
                  Модель
                  <input name="model" required maxLength={100} />
                </label>
                <label>
                  Категория
                  <select name="category">
                    <option>Мотоцикл</option>
                    <option>Квадроцикл</option>
                    <option>Лодка</option>
                    <option>Снегоход</option>
                    <option>Другое</option>
                  </select>
                </label>
                <label>
                  Износ / наработка
                  <input
                    name="wear"
                    type="number"
                    min="0"
                    step="any"
                    required
                  />
                </label>
                <label>
                  Единицы измерения
                  <select name="unit">
                    <option>Километры</option>
                    <option>Моточасы</option>
                  </select>
                </label>
              </>
            ) : field === "avatar" ? (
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
