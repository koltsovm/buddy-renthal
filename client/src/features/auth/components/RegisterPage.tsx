import "./Auth.css";

import React from "react";
import { Link } from "react-router-dom";

import { useInviteHash } from "@/features/groups/invite";
import { useRegister } from "@/hooks/useAuth";
import { AuthApiError, type RegisterRequest } from "@/lib/authApi";

import PasswordFields from "./PasswordFields";
import { emailSchema, nameSchema, registerSchema } from "./registerValidation";

export default function RegisterPage() {
  const invite = useInviteHash();
  const registerMutation = useRegister();
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  function validateField(name: "name" | "email", value: string) {
    const result = (name === "name" ? nameSchema : emailSchema).safeParse(
      value,
    );
    const message = result.success
      ? undefined
      : result.error.errors[0]?.message;
    setErrors((previous) => {
      if (previous[name] === message) return previous;
      const next = { ...previous };
      if (message) next[name] = message;
      else delete next[name];
      return next;
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = registerSchema.safeParse({
      name: form.get("name"),
      email: form.get("email"),
      password: form.get("password"),
      confirmPassword: form.get("confirmPassword"),
    });
    if (!result.success) {
      const next: Record<string, string> = {};
      for (const issue of result.error.errors) {
        const field = issue.path[0];
        if (typeof field === "string") next[field] = issue.message;
      }
      setErrors(next);
      return;
    }
    const { name, email, password } = result.data;
    const registerData: RegisterRequest = { name, email, password };
    registerMutation.mutate(registerData);
  }
  return (
    <div className="rl-register-content">
      <div className="rl-register-heading">
        <h1 id="registration-title">Регистрация</h1>
        <p>
          {invite
            ? "Создайте аккаунт, чтобы принять приглашение"
            : "Создайте свой аккаунт"}
        </p>
      </div>

      <form className="rl-register-form" onSubmit={handleSubmit}>
        <div>
          <label htmlFor="name" className="rl-field-label">
            Имя пользователя
          </label>
          <input
            id="name"
            name="name"
            autoComplete="name"
            type="text"
            placeholder="Иван Иванов"
            onChange={(e) => validateField("name", e.target.value)}
            className={`rl-field ${errors.name ? "is-invalid" : ""}`}
          />
          {errors.name && <p className="rl-field-error">{errors.name}</p>}
        </div>

        <div>
          <label htmlFor="email" className="rl-field-label">
            Email
          </label>
          <input
            id="email"
            name="email"
            autoComplete="email"
            type="email"
            placeholder="ivan@example.com"
            onChange={(e) => validateField("email", e.target.value)}
            className={`rl-field ${errors.email ? "is-invalid" : ""}`}
          />
          {errors.email && <p className="rl-field-error">{errors.email}</p>}
        </div>

        <PasswordFields
          forceMismatch={Boolean(errors.confirmPassword)}
          onEdit={() => {
            if (errors.password || errors.confirmPassword) {
              setErrors((previous) => {
                const next = { ...previous };
                delete next.password;
                delete next.confirmPassword;
                return next;
              });
            }
          }}
        />
        {errors.password && (
          <p role="alert" className="rl-field-error">
            {errors.password}
          </p>
        )}

        {registerMutation.isError && (
          <p role="alert" className="rl-field-error">
            {registerMutation.error instanceof AuthApiError
              ? registerMutation.error.message
              : "Не удалось зарегистрироваться. Повторите попытку"}
          </p>
        )}

        <button
          type="submit"
          disabled={registerMutation.isLoading}
          className="rl-register-submit"
        >
          {registerMutation.isLoading ? "Регистрация..." : "Зарегистрироваться"}
        </button>
      </form>

      <p className="rl-register-login">
        Уже есть аккаунт?{" "}
        <Link to={"/login" + invite} className="rl-register-link">
          Войти
        </Link>
      </p>
    </div>
  );
}
