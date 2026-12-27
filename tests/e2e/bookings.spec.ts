import { expect, test } from "@playwright/test";

import type { Slot } from "../../client/src/features/bookings/schedule";

test.use({ timezoneId: "Europe/Moscow" });

test("календарь техники, часы, смена месяца и полные дни", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2031-01-28T07:00:00Z"));
  const slots: Slot[] = [];
  await page.route("**/api/auth/session", (route) =>
    route.fulfill({
      json: {
        data: { user: { id: "u", name: "Иван", email: "test@example.com" } },
        error: null,
      },
    }),
  );
  await page.route("**/api/groups", (route) =>
    route.fulfill({
      json: { data: { groups: [], applications: [] }, error: null },
    }),
  );
  await page.route("**/api/bookings", (route) => {
    const body = route.request().postDataJSON();
    if (body.action === "list")
      return route.fulfill({
        json: {
          data: {
            equipment: [
              {
                id: "e",
                group_id: "g",
                brand: "KTM",
                name: "Эндуро",
                specs: "Мотоцикл",
                usage_unit: "engine_hours",
                initial_meter_reading: 100,
              },
            ],
            groups: [
              { group_id: "g", role: "member", groups: { name: "Лес" } },
            ],
            slots,
            reports: [],
            history: [],
          },
          error: null,
        },
      });
    if (body.action === "create")
      slots.push({
        id: "s",
        equipment_id: body.equipment_id,
        mine: true,
        starts_at: body.starts_at,
        ends_at: body.ends_at,
      });
    if (body.action === "edit") Object.assign(slots[0], body);
    if (body.action === "cancel") slots.pop();
    return route.fulfill({ json: { data: { saved: true }, error: null } });
  });
  await page.goto("/profile");
  const open = page.getByRole("button", { name: "Календарь бронирования" });
  await open.click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("button", { name: "2031-01-27" }),
  ).toBeDisabled();
  await dialog.getByRole("button", { name: "2031-01-30" }).click();
  await dialog.getByLabel(/Начало/).fill("14:30");
  const submit = dialog.getByRole("button", { name: "Забронировать" });
  await expect(submit).toBeDisabled();
  await dialog.getByLabel(/Конец/).fill("16:45");
  await expect(dialog.getByText("2 ч 15 мин")).toBeVisible();
  const revalidated = page.waitForResponse("**/api/auth/session");
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await revalidated;
  await expect(dialog.getByText("2 ч 15 мин")).toBeVisible();
  await submit.click();
  await expect(page.getByText("Техника забронирована")).toBeVisible();
  expect(slots[0]).toMatchObject({
    equipment_id: "e",
    starts_at: "2031-01-30T11:30:00.000Z",
    ends_at: "2031-01-30T13:45:00.000Z",
  });
  await page.reload();
  await open.click();
  await dialog.getByRole("button", { name: /2031-01-30, есть брони/ }).click();
  await dialog.getByLabel(/Конец/).fill("15:00");
  await expect(submit).toBeDisabled();
  await expect(dialog.getByText("Этот интервал уже занят")).toBeVisible();
  await dialog.getByLabel(/Конец/).fill("14:30");
  await expect(submit).toBeEnabled();
  await page.setViewportSize({ width: 360, height: 740 });
  await dialog.getByRole("button", { name: "Изменить" }).click();
  await dialog.getByRole("button", { name: /2031-01-31/ }).click();
  await dialog.getByRole("button", { name: "Следующий месяц" }).click();
  await dialog.getByRole("button", { name: "2031-02-02" }).click();
  await dialog.getByLabel("Полные дни").check();
  await expect(dialog.getByText("72 ч 0 мин")).toBeVisible();
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await dialog.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(page.getByText("Бронь изменена")).toBeVisible();
  expect(slots[0]).toMatchObject({
    starts_at: "2031-01-30T21:00:00.000Z",
    ends_at: "2031-02-02T21:00:00.000Z",
  });
  await open.click();
  page.once("dialog", (d) => d.accept());
  await dialog.getByRole("button", { name: "Отменить бронь" }).click();
  await expect(page.getByText("Бронь отменена")).toBeVisible();
  expect(slots).toHaveLength(0);
});
