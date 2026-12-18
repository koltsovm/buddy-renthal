import { withSessionCookies } from "../_lib/authCookies.js";
import {
  authPost,
  authUserResponse,
  findAuthSession,
} from "../_lib/authEndpoint.js";
import { fail } from "../_lib/http.js";
import { createAnonClient } from "../_lib/supabase.js";
import { EmptyAuthSchema } from "../_lib/validation/auth.js";

export const POST = authPost(EmptyAuthSchema, async (req) => {
  const auth = await findAuthSession(req, createAnonClient());
  return auth
    ? authUserResponse(req, auth.user, auth.session)
    : withSessionCookies(req, fail(401, "Войдите в аккаунт"), null);
});
