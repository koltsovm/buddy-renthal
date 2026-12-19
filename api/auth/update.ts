import { z } from "zod";

import { getCookie, REFRESH_COOKIE } from "../_lib/authCookies.js";
import {
  authPost,
  authUserResponse,
  checkAuthAvailability,
  findAuthSession,
} from "../_lib/authEndpoint.js";
import { ApiError } from "../_lib/errors.js";
import { createAnonClient } from "../_lib/supabase.js";

const schema = z
  .object({
    email: z.string().email().optional(),
    password: z.string().min(1).optional(),
    currentPassword: z.string().min(1).optional(),
    avatar: z
      .string()
      .max(180000)
      .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/)
      .optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0)
  .refine(
    (value) => Boolean(value.password) === Boolean(value.currentPassword),
    "Для смены пароля введите текущий и новый пароль",
  );

export const POST = authPost(schema, async (req, input) => {
  const client = createAnonClient();
  const auth = await findAuthSession(req, client);
  if (!auth) throw new ApiError(401, "Войдите в аккаунт");
  const { email, password, currentPassword, avatar } = input;
  if (password && currentPassword) {
    if (!auth.user.email) throw new ApiError(400, "У аккаунта нет email");
    // Verify credentials in a separate client to preserve the current session.
    const verifier = createAnonClient();
    const { data: verified, error: verificationError } =
      await verifier.auth.signInWithPassword({
        email: auth.user.email,
        password: currentPassword,
      });
    if (verificationError) checkAuthAvailability(verificationError);
    if (verificationError || verified.user?.id !== auth.user.id)
      throw new ApiError(400, "Неверный текущий пароль");
    const { error: signOutError } = await verifier.auth.signOut({
      scope: "local",
    });
    if (signOutError) {
      checkAuthAvailability(signOutError);
      throw new ApiError(503, "Не удалось завершить проверку пароля");
    }
  }
  const { data: sessionData, error: sessionError } =
    await client.auth.setSession({
      access_token: auth.token,
      refresh_token:
        auth.session?.refresh_token ?? getCookie(req, REFRESH_COOKIE) ?? "",
    });
  if (sessionError || !sessionData.session)
    throw new ApiError(401, "Войдите в аккаунт повторно");
  const { data, error } = await client.auth.updateUser({
    ...(email ? { email } : {}),
    ...(password ? { password } : {}),
    ...(avatar ? { data: { avatar } } : {}),
  });
  if (error) {
    checkAuthAvailability(error);
    throw new ApiError(400, error.message);
  }
  if (!data.user) throw new ApiError(500, "Не удалось обновить аккаунт");
  return authUserResponse(req, data.user, sessionData.session);
});
