import { z } from "zod";

import { requireUser } from "./_lib/auth.js";
import { authPost } from "./_lib/authEndpoint.js";
import { ApiError } from "./_lib/errors.js";
import { ok } from "./_lib/http.js";

const id = z.string().uuid();
const label = z.string().trim().min(1).max(100);
const meter = z
  .number()
  .min(0)
  .max(999999999.9)
  .refine((n) => Number.isInteger(n * 10));
const interval = {
  starts_at: z.string().datetime(),
  ends_at: z.string().datetime(),
};
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("list") }).strict(),
  z
    .object({
      action: z.literal("add"),
      group_id: id,
      name: label,
      brand: label,
      model: label,
      specs: z.enum(["Мотоцикл", "Квадроцикл", "Лодка", "Снегоход", "Другое"]),
      usage_unit: z.enum(["engine_hours", "km"]),
      initial_meter_reading: meter,
    })
    .strict(),
  z
    .object({ action: z.literal("create"), equipment_id: id, ...interval })
    .strict(),
  z.object({ action: z.literal("edit"), id, ...interval }).strict(),
  z.object({ action: z.literal("cancel"), id }).strict(),
  z
    .object({
      action: z.literal("report"),
      id,
      readings: z
        .object({ start: meter, end: meter })
        .strict()
        .refine((r) => r.end >= r.start, "Проверьте показания")
        .nullable(),
    })
    .strict(),
]);

function check(error: { code: string } | null) {
  if (!error) return;
  if (error.code === "23P01")
    throw new ApiError(400, "Этот интервал уже занят");
  if (error.code === "42501") throw new ApiError(403, "Недостаточно прав");
  throw new ApiError(500, "Ошибка при обращении к базе данных");
}

export const POST = authPost(schema, async (req, input) => {
  const { db, user } = await requireUser(req);
  const now = new Date().toISOString();
  const pending = () =>
    db
      .from("bookings")
      .select("id,starts_at,ends_at,equipment(name,usage_unit)")
      .eq("user_id", user.id)
      .eq("status", "active")
      .is("usage_report", null)
      .lte("ends_at", now)
      .order("ends_at");

  if (input.action === "list") {
    const [groups, equipment, slots, reports, history] = await Promise.all([
      db
        .from("group_members")
        .select("group_id,role,groups(name)")
        .eq("user_id", user.id),
      db
        .from("equipment")
        .select(
          "id,group_id,name,brand,model,specs,usage_unit,initial_meter_reading",
        )
        .is("deleted_at", null)
        .order("created_at"),
      db
        .from("bookings")
        .select("id,equipment_id,user_id,starts_at,ends_at")
        .eq("status", "active")
        .gt("ends_at", now)
        .order("starts_at"),
      pending(),
      db
        .from("bookings")
        .select("id,starts_at,ends_at,status,equipment(name)")
        .eq("user_id", user.id)
        .or(`status.eq.cancelled,ends_at.lte.${now}`)
        .order("ends_at", { ascending: false })
        .limit(50),
    ]);
    for (const result of [groups, equipment, slots, reports, history])
      check(result.error);
    return ok({
      groups: groups.data,
      equipment: equipment.data,
      reports: reports.data,
      history: history.data,
      slots: slots.data?.map(({ user_id, ...slot }) => ({
        ...slot,
        mine: user_id === user.id,
      })),
    });
  }
  if (input.action === "add") {
    const { action, ...equipment } = input;
    const { error } = await db.from("equipment").insert(equipment);
    check(error);
    return ok({ saved: true });
  }
  if (input.action === "create" || input.action === "edit") {
    const { starts_at, ends_at } = input;
    if (!(
      Date.parse(ends_at) > Date.parse(starts_at) &&
      Date.parse(starts_at) > Date.now()
    ))
      throw new ApiError(400, "Выберите будущий интервал");
    if (input.action === "create") {
      const equipment = await db
        .from("equipment")
        .select("group_id")
        .eq("id", input.equipment_id)
        .is("deleted_at", null)
        .maybeSingle();
      check(equipment.error);
      if (!equipment.data) throw new ApiError(404, "Техника недоступна");
      const reports = await pending().limit(1);
      check(reports.error);
      if (reports.data?.length) throw new ApiError(403, "Заполните мото-часы");
      const { error } = await db.from("bookings").insert({
        group_id: equipment.data.group_id,
        equipment_id: input.equipment_id,
        user_id: user.id,
        starts_at,
        ends_at,
      });
      check(error);
      return ok({ saved: true });
    }
  }

  const bookings = db.from("bookings");
  let update;
  if (input.action === "report") {
    update = bookings
      .update({
        usage_report: input.readings ? "used" : "not_used",
        meter_start: input.readings?.start ?? null,
        meter_end: input.readings?.end ?? null,
        reported_at: now,
      })
      .eq("user_id", user.id)
      .lte("ends_at", now)
      .is("usage_report", null);
  } else if (input.action === "edit") {
    update = bookings
      .update({ starts_at: input.starts_at, ends_at: input.ends_at })
      .eq("user_id", user.id)
      .gt("starts_at", now);
  } else {
    const membership = await db
      .from("group_members")
      .select("group_id")
      .eq("user_id", user.id)
      .eq("role", "admin");
    check(membership.error);
    const groups = membership.data?.map((row) => row.group_id);
    update = bookings
      .update({ status: "cancelled", cancelled_at: now, cancelled_by: user.id })
      .gt("ends_at", now);
    const ownFuture = `and(user_id.eq.${user.id},starts_at.gt.${now})`;
    update = update.or(
      groups?.length
        ? `${ownFuture},group_id.in.(${groups.join(",")})`
        : ownFuture,
    );
  }
  const result = await update
    .eq("id", input.id)
    .eq("status", "active")
    .select("id")
    .maybeSingle();
  check(result.error);
  if (!result.data) throw new ApiError(404, "Бронь недоступна для изменения");
  return ok({ saved: true });
});
