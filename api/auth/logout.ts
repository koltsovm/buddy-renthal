import { isAuthSessionMissingError } from "@supabase/supabase-js";

import { withSessionCookies } from "../_lib/authCookies.js";
import {
  authPost,
  checkAuthAvailability,
  findAuthSession,
} from "../_lib/authEndpoint.js";
import { ApiError } from "../_lib/errors.js";
import { fail, ok } from "../_lib/http.js";
import { createAnonClient } from "../_lib/supabase.js";
import { EmptyAuthSchema } from "../_lib/validation/auth.js";

export const POST = authPost(EmptyAuthSchema, async (req) => {
  const client = createAnonClient();
  const auth = await findAuthSession(req, client);
  if (auth) {
    const { error } = await client.auth.admin.signOut(auth.token, "local");
    if (error && !isAuthSessionMissingError(error)) {
      try {
        checkAuthAvailability(error);
        throw new ApiError(
          503,
          "Не удалось завершить сессию. Повторите попытку",
        );
      } catch (failure) {
        // Preserve the rotated refresh token if revocation needs a retry.
        if (auth.session && failure instanceof ApiError) {
          return withSessionCookies(
            req,
            fail(failure.status, failure.message),
            auth.session,
          );
        }
        throw failure;
      }
    }
  }
  return withSessionCookies(req, ok({ success: true }), null);
});
