import { createHash, randomBytes } from "node:crypto";

import { z } from "zod";

import { requireUser } from "./_lib/auth.js";
import { authPost } from "./_lib/authEndpoint.js";
import { ApiError } from "./_lib/errors.js";
import { ok } from "./_lib/http.js";

const id = z.string().uuid();
const token = z.string().regex(/^[a-f0-9]{64}$/, "Некорректная ссылка");
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("list") }).strict(),
  z
    .object({
      action: z.literal("create"),
      name: z
        .string()
        .trim()
        .min(2, "Введите название от двух символов")
        .max(100),
    })
    .strict(),
  z.object({ action: z.literal("invite"), groupId: id }).strict(),
  z.object({ action: z.literal("revoke"), id }).strict(),
  z.object({ action: z.literal("preview"), token }).strict(),
  z.object({ action: z.literal("join"), token }).strict(),
  z.object({ action: z.literal("decide"), id, approve: z.boolean() }).strict(),
]);

function check(error: { code: string; message: string } | null) {
  if (!error) return;
  if (error.code === "42501") throw new ApiError(403, "Недостаточно прав");
  if (error.code === "23505")
    throw new ApiError(400, "Заявка уже ожидает подтверждения");
  if (error.message === "already_member")
    throw new ApiError(400, "Вы уже состоите в этой группе");
  if (error.message === "invalid_invitation")
    throw new ApiError(
      404,
      "Ссылка использована, отозвана или срок её действия истёк",
    );
  if (error.message === "request_unavailable")
    throw new ApiError(404, "Заявка уже обработана или недоступна");
  throw new ApiError(500, "Не удалось выполнить операцию с группой");
}

export const POST = authPost(schema, async (req, input) => {
  const { db, user } = await requireUser(req);
  switch (input.action) {
    case "list": {
      const [members, invites, requests, applications] = await Promise.all([
        db
          .from("group_members")
          .select("group_id,user_id,role,groups(name),profiles(display_name)")
          .order("joined_at"),
        db
          .from("group_invites")
          .select("id,group_id,expires_at")
          .is("used_at", null)
          .is("revoked_at", null)
          .gt("expires_at", new Date().toISOString())
          .order("expires_at"),
        db
          .from("group_join_requests")
          .select(
            "id,group_id,profiles!group_join_requests_user_id_fkey(display_name,email)",
          )
          .eq("status", "pending")
          .neq("user_id", user.id)
          .order("created_at"),
        db.rpc("my_group_requests"),
      ]);
      for (const result of [members, invites, requests, applications])
        check(result.error);
      const groups = members.data
        ?.filter((m) => m.user_id === user.id)
        .map((m) => ({
          id: m.group_id,
          name: m.groups?.name,
          admin: m.role === "admin",
          members: members.data
            ?.filter((row) => row.group_id === m.group_id)
            .map((row) => ({
              name: row.profiles?.display_name,
              admin: row.role === "admin",
            })),
          invites: invites.data?.filter((row) => row.group_id === m.group_id),
          requests: requests.data?.filter((row) => row.group_id === m.group_id),
        }));
      return ok({ groups, applications: applications.data });
    }
    case "create": {
      const { data, error } = await db.rpc("create_group", {
        p_name: input.name,
      });
      check(error);
      return ok({ id: data });
    }
    case "invite": {
      const secret = randomBytes(32).toString("hex");
      const { data, error } = await db
        .from("group_invites")
        .insert({
          group_id: input.groupId,
          created_by: user.id,
          token_hash: createHash("sha256").update(secret).digest("hex"),
        })
        .select("id,expires_at")
        .single();
      check(error);
      return ok({ ...data, token: secret });
    }
    case "revoke": {
      const now = new Date().toISOString();
      const { data, error } = await db
        .from("group_invites")
        .update({ revoked_at: now })
        .eq("id", input.id)
        .is("used_at", null)
        .is("revoked_at", null)
        .gt("expires_at", now)
        .select("id")
        .maybeSingle();
      check(error);
      if (!data) throw new ApiError(404, "Приглашение недоступно");
      return ok(data);
    }
    case "preview":
    case "join": {
      const { data, error } = await db.rpc("group_invitation", {
        p_token: input.token,
        p_submit: input.action === "join",
      });
      check(error);
      return ok({ name: data });
    }
    case "decide": {
      const { error } = await db.rpc("decide_group_request", {
        p_id: input.id,
        p_approve: input.approve,
      });
      check(error);
      return ok({ saved: true });
    }
  }
});
