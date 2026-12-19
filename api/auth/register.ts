import {
  authPost,
  authUserResponse,
  checkAuthAvailability,
} from "../_lib/authEndpoint.js";
import { getEnv } from "../_lib/env.js";
import { ApiError } from "../_lib/errors.js";
import { createAnonClient, fetchWithTimeout } from "../_lib/supabase.js";
import { RegisterSchema } from "../_lib/validation/auth.js";

const registrationUnavailable =
  "Регистрация недоступна. Администратору нужно отключить подтверждение email в Supabase";

async function checkEmailAutoconfirm() {
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = getEnv();
  let settings: unknown;
  try {
    const response = await fetchWithTimeout(
      `${SUPABASE_URL.replace(/\/$/, "")}/auth/v1/settings`,
      { headers: { apikey: SUPABASE_ANON_KEY }, cache: "no-store" },
    );
    if (!response.ok) {
      const status = response.status === 429 ? 429 : 503;
      throw new ApiError(status, "Не удалось проверить настройки регистрации");
    }
    settings = await response.json();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(503, "Не удалось проверить настройки регистрации");
  }
  if (
    !settings ||
    typeof settings !== "object" ||
    !("mailer_autoconfirm" in settings) ||
    settings.mailer_autoconfirm !== true
  ) {
    throw new ApiError(500, registrationUnavailable);
  }
}

export const POST = authPost(
  RegisterSchema,
  async (req, { email, password, name }) => {
    await checkEmailAutoconfirm();

    const { data, error } = await createAnonClient().auth.signUp({
      email,
      password,
      options: { data: { name } },
    });
    if (error) {
      checkAuthAvailability(error);
      if (error.code === "weak_password") {
        throw new ApiError(
          400,
          "Supabase отклонил пароль. Увеличьте его длину",
        );
      }
      throw new ApiError(
        400,
        "Не удалось зарегистрироваться с указанными email и паролем",
      );
    }
    if (!data.session || !data.user) {
      throw new ApiError(500, registrationUnavailable);
    }
    return authUserResponse(req, data.user, data.session);
  },
);
