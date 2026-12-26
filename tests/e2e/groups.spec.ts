import { randomUUID } from "node:crypto";

import { expect, type Page, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const local = url && ["localhost", "127.0.0.1"].includes(new URL(url).hostname);

test("группа, приглашение через регистрацию, подтверждение и бронь", async ({
  page,
  browser,
}) => {
  test.skip(
    !local || !key || process.env.GROUPS_E2E_LOCAL !== "1",
    "Только локальный Supabase",
  );
  const service = createClient(url!, key!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const guest = await browser.newPage({
    viewport: { width: 360, height: 780 },
  });
  const ids: string[] = [];
  const groupName = "Группа " + randomUUID();
  async function register(target: Page, name: string) {
    const email = randomUUID() + "@example.com";
    await target.getByLabel("Имя пользователя").fill(name);
    await target.getByLabel("Email", { exact: true }).fill(email);
    await target
      .getByLabel("Пароль", { exact: true })
      .fill("SecurePass123456!");
    await target.getByLabel("Подтверждение пароля").fill("SecurePass123456!");
    const response = target.waitForResponse("**/api/auth/register");
    await target.getByRole("button", { name: "Зарегистрироваться" }).click();
    const result = await response;
    expect(result.ok()).toBe(true);
    ids.push((await result.json()).data.user.id);
    await expect(target.getByText(email, { exact: true })).toBeVisible();
    return email;
  }
  try {
    await page.goto("/register");
    await register(page, "Владелец");
    await page.getByRole("button", { name: "Создать группу" }).click();
    await page.getByLabel("Название группы").fill(groupName);
    await page.getByRole("button", { name: "Создать", exact: true }).click();
    await page.getByRole("button", { name: "Добавить технику" }).click();
    const form = page.getByRole("dialog");
    await form.getByLabel("Название").fill("Эндуро");
    await form.getByLabel("Марка").fill("KTM");
    await form.getByLabel("Модель").fill("EXC");
    await form.getByLabel("Износ / наработка").fill("100");
    await form.getByRole("button", { name: "Сохранить" }).click();
    await expect(page.getByText("Техника добавлена")).toBeVisible();
    await page.getByRole("button", { name: "Пригласить по ссылке" }).click();
    const link = await form.getByLabel("Ссылка-приглашение").inputValue();
    expect(new URL(link).hash).toMatch(/^#invite=[a-f0-9]{64}$/);
    await form.getByRole("button", { name: "Закрыть" }).click();
    await guest.goto(link);
    await guest.getByRole("link", { name: "Зарегистрироваться" }).click();
    const email = await register(guest, "Участник");
    await expect(
      guest.getByText("Приглашение в группу «" + groupName + "»"),
    ).toBeVisible();
    await guest.getByRole("button", { name: "Отправить заявку" }).click();
    await expect(guest.getByText(/Ожидает подтверждения/)).toBeVisible();
    await expect(guest).toHaveURL(/\/profile$/);
    await expect(guest.getByText("Эндуро")).toHaveCount(0);
    await page.reload();
    await expect(page.getByText(email)).toBeVisible();
    await page.getByRole("button", { name: "Принять", exact: true }).click();
    await expect(page.getByText("Участник принят")).toBeVisible();
    await guest.reload();
    await expect(
      guest.getByRole("button", { name: "Пригласить по ссылке" }),
    ).toHaveCount(0);
    await guest.getByRole("button", { name: "Календарь бронирования" }).click();
    await guest.getByRole("button", { name: "Забронировать" }).click();
    await expect(guest.getByText("Техника забронирована")).toBeVisible();
  } finally {
    await guest.close();
    if (ids.length) {
      await service
        .from("groups")
        .delete()
        .eq("created_by", ids[0])
        .eq("name", groupName)
        .throwOnError();
      for (const id of ids) {
        const { error } = await service.auth.admin.deleteUser(id);
        expect(error).toBeNull();
      }
    }
  }
});
