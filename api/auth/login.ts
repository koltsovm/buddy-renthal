import {
  authPost,
  authUserResponse,
  checkAuthAvailability,
} from "../_lib/authEndpoint.js";
import { ApiError } from "../_lib/errors.js";
import { createAnonClient } from "../_lib/supabase.js";
import { LoginSchema } from "../_lib/validation/auth.js";

export const POST = authPost(LoginSchema, async (req, credentials) => {
  const { data, error } =
    await createAnonClient().auth.signInWithPassword(credentials);
  if (error) {
    checkAuthAvailability(error);
    throw new ApiError(401, "Неверный email или пароль");
  }
  if (!data.session || !data.user) {
    throw new ApiError(500, "Сервис входа не выдал сессию");
  }
  return authUserResponse(req, data.user, data.session);
});
