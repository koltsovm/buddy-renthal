import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Database } from "../../_lib/database.types.js";
import { createAnonClient, createUserClient } from "../../_lib/supabase.js";
import { POST } from "../../bookings.js";

// Интеграционные тесты RLS: только против локального стека (`npx supabase start`).
// Без SUPABASE_SERVICE_ROLE_KEY весь файл пропускается.
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

type Db = SupabaseClient<Database>;
type UserKey = "a" | "b" | "c";

const PASSWORD = "password123";
const at = (hhmm: string) => `2030-01-01T${hhmm}:00Z`;

describe.skipIf(!SERVICE_ROLE_KEY)(
  "RLS and constraints of the core schema",
  () => {
    const stamp = Date.now();
    const users: Record<UserKey, { email: string; name: string; id: string }> =
      {
        a: { email: `rls-${stamp}-a@example.com`, name: "Админ", id: "" },
        b: { email: `rls-${stamp}-b@example.com`, name: "Участник", id: "" },
        c: { email: `rls-${stamp}-c@example.com`, name: "Чужой", id: "" },
      };

    let service: Db;
    let asA: Db;
    let asB: Db;
    let asC: Db;
    let g1 = "";
    let g2 = "";
    let e1 = "";
    let bBooking = "";

    async function signIn(email: string): Promise<Db> {
      const { data, error } = await createAnonClient().auth.signInWithPassword({
        email,
        password: PASSWORD,
      });
      if (error) throw error;
      return createUserClient(data.session.access_token);
    }

    function booking(userId: string, from: string, to: string) {
      return {
        group_id: g1,
        equipment_id: e1,
        user_id: userId,
        starts_at: at(from),
        ends_at: at(to),
      };
    }

    beforeAll(async () => {
      service = createClient<Database>(
        process.env.SUPABASE_URL!,
        SERVICE_ROLE_KEY!,
        {
          auth: { persistSession: false },
        },
      );

      for (const user of Object.values(users)) {
        const { data, error } = await service.auth.admin.createUser({
          email: user.email,
          password: PASSWORD,
          email_confirm: true,
          user_metadata: { name: user.name },
        });
        if (error) throw error;
        user.id = data.user.id;
      }
      [asA, asB, asC] = await Promise.all([
        signIn(users.a.email),
        signIn(users.b.email),
        signIn(users.c.email),
      ]);

      const groups = await service
        .from("groups")
        .insert([
          { name: "Группа 1", created_by: users.a.id },
          { name: "Группа 2", created_by: users.c.id },
        ])
        .select("id")
        .throwOnError();
      [g1, g2] = groups.data!.map((g) => g.id);

      await service
        .from("group_members")
        .insert([
          { group_id: g1, user_id: users.a.id, role: "admin" },
          { group_id: g1, user_id: users.b.id, role: "member" },
          { group_id: g2, user_id: users.c.id, role: "admin" },
        ])
        .throwOnError();

      const equipment = await service
        .from("equipment")
        .insert({
          group_id: g1,
          name: "Эндуро",
          brand: "KTM",
          usage_unit: "engine_hours",
        })
        .select("id")
        .single()
        .throwOnError();
      e1 = equipment.data!.id;

      await service
        .from("group_invites")
        .insert({
          group_id: g1,
          token_hash: `test-hash-${stamp}`,
          created_by: users.a.id,
        })
        .throwOnError();
    });

    afterAll(async () => {
      if (!service) return;
      const groupIds = [g1, g2].filter(Boolean);
      if (groupIds.length)
        await service.from("groups").delete().in("id", groupIds);
      for (const user of Object.values(users)) {
        if (user.id) await service.auth.admin.deleteUser(user.id);
      }
    });

    it("creates a profile on sign-up", async () => {
      const { data } = await service
        .from("profiles")
        .select("display_name, email")
        .eq("id", users.a.id)
        .single()
        .throwOnError();
      expect(data).toEqual({ display_name: "Админ", email: users.a.email });
    });

    it("hides another group's data from an outsider", async () => {
      const results = await Promise.all([
        asC.from("groups").select("id").eq("id", g1),
        asC.from("equipment").select("id").eq("group_id", g1),
        asC.from("bookings").select("id").eq("group_id", g1),
        asC.from("group_members").select("user_id").eq("group_id", g1),
      ]);
      for (const { data, error } of results) {
        expect(error).toBeNull();
        expect(data).toEqual([]);
      }
    });

    it("shows profiles only to people who share a group", async () => {
      const seen = await asB.from("profiles").select("id").eq("id", users.a.id);
      expect(seen.data).toHaveLength(1);
      const hidden = await asC
        .from("profiles")
        .select("id")
        .eq("id", users.b.id);
      expect(hidden.error).toBeNull();
      expect(hidden.data).toEqual([]);
    });

    it("lets a member see the group's equipment", async () => {
      const { data } = await asB
        .from("equipment")
        .select("id")
        .eq("group_id", g1);
      expect(data).toHaveLength(1);
    });

    it("lets only the admin add equipment", async () => {
      const item = {
        group_id: g1,
        name: "Квадроцикл",
        brand: "CFMOTO",
        usage_unit: "km" as const,
      };
      const byMember = await asB.from("equipment").insert(item);
      expect(byMember.error?.code).toBe("42501");
      const byAdmin = await asA.from("equipment").insert(item);
      expect(byAdmin.error).toBeNull();
    });

    it("lets a member book only for themselves and only in their group", async () => {
      const own = await asB
        .from("bookings")
        .insert(booking(users.b.id, "10:00", "12:00"))
        .select("id")
        .single();
      expect(own.error).toBeNull();
      bBooking = own.data!.id;

      const forOther = await asB
        .from("bookings")
        .insert(booking(users.a.id, "14:00", "15:00"));
      expect(forOther.error).not.toBeNull();
      const outsider = await asC
        .from("bookings")
        .insert(booking(users.c.id, "16:00", "17:00"));
      expect(outsider.error).not.toBeNull();
    });

    it("rejects overlapping bookings and allows back-to-back ones", async () => {
      const overlap = await asA
        .from("bookings")
        .insert(booking(users.a.id, "11:00", "13:00"));
      expect(overlap.error?.code).toBe("23P01");
      const adjacent = await asA
        .from("bookings")
        .insert(booking(users.a.id, "12:00", "14:00"));
      expect(adjacent.error).toBeNull();
    });

    it("frees the slot of a cancelled booking", async () => {
      const cancel = await asB
        .from("bookings")
        .update({
          status: "cancelled",
          cancelled_at: new Date().toISOString(),
          cancelled_by: users.b.id,
        })
        .eq("id", bBooking)
        .select("id");
      expect(cancel.error).toBeNull();
      expect(cancel.data).toHaveLength(1);

      const rebook = await asA
        .from("bookings")
        .insert(booking(users.a.id, "10:00", "11:00"));
      expect(rebook.error).toBeNull();
    });

    it("checks meter readings of a usage report", async () => {
      const { data } = await service
        .from("bookings")
        .select("id")
        .eq("group_id", g1)
        .eq("status", "active")
        .limit(1)
        .single()
        .throwOnError();
      const id = data!.id;
      const reportedAt = new Date().toISOString();
      const report = (
        patch: Database["public"]["Tables"]["bookings"]["Update"],
      ) =>
        service
          .from("bookings")
          .update({ ...patch, reported_at: reportedAt })
          .eq("id", id);

      const backwards = await report({
        usage_report: "used",
        meter_start: 10,
        meter_end: 5,
      });
      expect(backwards.error?.code).toBe("23514");
      const notUsedWithReadings = await report({
        usage_report: "not_used",
        meter_start: 1,
        meter_end: 2,
      });
      expect(notUsedWithReadings.error?.code).toBe("23514");
      const valid = await report({
        usage_report: "used",
        meter_start: 10,
        meter_end: 12.5,
      });
      expect(valid.error).toBeNull();
    });

    it("allows only one admin per group", async () => {
      const { error } = await service
        .from("group_members")
        .insert({ group_id: g1, user_id: users.c.id, role: "admin" });
      expect(error?.code).toBe("23505");
    });

    it("shows invites only to the admin", async () => {
      const byMember = await asB
        .from("group_invites")
        .select("id")
        .eq("group_id", g1);
      expect(byMember.data).toEqual([]);
      const byAdmin = await asA
        .from("group_invites")
        .select("id")
        .eq("group_id", g1);
      expect(byAdmin.data).toHaveLength(1);
    });

    it("hides groups from anonymous users", async () => {
      const { data, error } = await createAnonClient()
        .from("groups")
        .select("id");
      expect(error).toBeNull();
      expect(data).toEqual([]);
    });

    async function signInApi(key: UserKey) {
      const { data, error } = await createAnonClient().auth.signInWithPassword({
        email: users[key].email,
        password: PASSWORD,
      });
      if (error) throw error;
      const origin = "http://localhost:3000";
      return (body: object) =>
        POST(
          new Request(origin + "/api/bookings", {
            method: "POST",
            headers: {
              Origin: origin,
              "Content-Type": "application/json",
              Cookie: "buddy_access_token=" + data.session.access_token,
            },
            body: JSON.stringify(body),
          }),
        );
    }
    it("books through the API with group isolation, conflict checks and usage reports", async () => {
      const [admin, member, other] = await Promise.all([
        signInApi("a"),
        signInApi("b"),
        signInApi("c"),
      ]);
      const add = {
        action: "add",
        group_id: g1,
        name: "Лодка",
        brand: "Test",
        model: "100",
        usage_unit: "km",
        initial_meter_reading: 0,
        specs: "Лодка",
      };
      expect((await member(add)).status).toBe(403);
      expect((await admin(add)).status).toBe(200);
      const schedule = await (await member({ action: "list" })).json();
      expect(schedule.data.groups[0].groups.name).toBe("Группа 1");
      const equipment_id = schedule.data.equipment.find(
        (item: { name: string }) => item.name === "Лодка",
      ).id;
      const start = Date.now() + 86400000;
      const date = (hours: number) =>
        new Date(start + hours * 3600000).toISOString();
      const create = {
        action: "create",
        equipment_id,
        starts_at: date(0),
        ends_at: date(27),
      };
      expect((await other(create)).status).toBe(404);
      expect((await member({ ...create, ends_at: date(0) })).status).toBe(400);
      const race = await Promise.all([member(create), member(create)]);
      expect(race.map((r) => r.status).sort()).toEqual([200, 400]);
      const list = await (await member({ action: "list" })).json();
      const slot = list.data.slots.find(
        (s: { equipment_id: string }) => s.equipment_id === equipment_id,
      );
      expect(slot.mine).toBe(true);
      const edit = {
        action: "edit",
        id: slot.id,
        starts_at: date(1),
        ends_at: date(2),
      };
      expect((await admin(edit)).status).toBe(404);
      expect((await member(edit)).status).toBe(200);
      expect((await member({ ...create, starts_at: date(2) })).status).toBe(
        200,
      );
      const cancel = { action: "cancel", id: slot.id };
      expect((await other(cancel)).status).toBe(404);
      expect((await admin(cancel)).status).toBe(200);
      const past = await service
        .from("bookings")
        .insert({
          equipment_id,
          group_id: g1,
          user_id: users.b.id,
          starts_at: date(-48),
          ends_at: date(-47),
        })
        .select("id")
        .single()
        .throwOnError();
      const report = {
        action: "report",
        id: past.data.id,
        readings: { start: 10, end: 15 },
      };
      const next = {
        ...create,
        equipment_id: e1,
        starts_at: date(72),
        ends_at: date(73),
      };
      expect((await member(next)).status).toBe(403);
      const blocked = await (await member({ action: "list" })).json();
      expect(blocked.data.reports[0].equipment.usage_unit).toBe("km");
      expect((await admin(report)).status).toBe(404);
      expect((await member(report)).status).toBe(200);
      expect((await member(next)).status).toBe(200);
    }, 15000);

    // Последний: после него B больше не участник G1.
    it("lets a member leave but not remove the admin", async () => {
      await asB
        .from("group_members")
        .delete()
        .eq("group_id", g1)
        .eq("user_id", users.a.id);
      const admin = await service
        .from("group_members")
        .select("user_id")
        .eq("group_id", g1)
        .eq("user_id", users.a.id);
      expect(admin.data).toHaveLength(1);

      const leave = await asB
        .from("group_members")
        .delete()
        .eq("group_id", g1)
        .eq("user_id", users.b.id)
        .select("user_id");
      expect(leave.error).toBeNull();
      expect(leave.data).toHaveLength(1);
    });
  },
);
