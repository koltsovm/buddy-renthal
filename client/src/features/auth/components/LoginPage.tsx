import "./Auth.css";

import { ArrowLeft } from "lucide-react";
import React from "react";
import { Link, useNavigate } from "react-router-dom";

import { useInviteHash } from "@/features/groups/invite";
import { useLogin } from "@/hooks/useAuth";

import Brand from "./Brand";

export default function LoginPage() {
  const invite = useInviteHash();
  const navigate = useNavigate();
  const loginMutation = useLogin();

  const handleSignIn = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;

    loginMutation.mutate({ email, password });
  };

  return (
    <main className="rl-login-page">
      <Brand />
      <div className="rl-login-panel">
        <button type="button" className="rl-back" onClick={() => navigate("/")}>
          <ArrowLeft size={18} aria-hidden="true" /> Вернуться на главную
        </button>
        <div className="rl-register-heading">
          <h1>Вход</h1>
          <p>
            {invite
              ? "Войдите, чтобы принять приглашение в группу"
              : "Войдите в свой аккаунт"}
          </p>
        </div>
        <form className="rl-register-form" onSubmit={handleSignIn}>
          <div>
            <label htmlFor="email" className="rl-field-label">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              placeholder="Email"
              autoComplete="email"
              required
              className="rl-field"
            />
          </div>
          <div>
            <label htmlFor="password" className="rl-field-label">
              Пароль
            </label>
            <input
              id="password"
              name="password"
              type="password"
              placeholder="Пароль"
              autoComplete="current-password"
              required
              className="rl-field"
            />
          </div>
          <button
            type="submit"
            disabled={loginMutation.isLoading}
            className="rl-register-submit"
          >
            {loginMutation.isLoading ? "Вход..." : "Войти"}
          </button>
        </form>
        <p className="rl-register-login">
          Нет аккаунта?{" "}
          <Link to={"/register" + invite} className="rl-register-link">
            Зарегистрироваться
          </Link>
        </p>
      </div>
    </main>
  );
}
