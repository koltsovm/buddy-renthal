import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

const password = "SecurePass123456!";
const name = "Иван Иванов";

// Обычный запуск работает с Vite, без ключей и писем.
// С локальным API можно пройти тот же сценарий без перехвата запросов.
const live = process.env.AUTH_E2E_LOCAL === "1";

test.beforeEach(async ({ page }) => {
  if (live) return;

  let currentUser: { id: string; email: string; name: string } | null = null;
  let registeredEmail = "";
  await page.route("**/api/auth/*", async (route) => {
    const request = route.request();
    expect(request.method()).toBe("POST");
    const action = new URL(request.url()).pathname.split("/").pop();
    const body = request.postDataJSON();
    if (action === "register") {
      expect(body).toEqual({ name, email: expect.any(String), password });
      registeredEmail = body.email;
      currentUser = { id: "test-user", email: registeredEmail, name };
    } else if (action === "login") {
      if (body.email === registeredEmail && body.password === password) {
        currentUser = { id: "test-user", email: registeredEmail, name };
      }
    } else if (action === "logout") {
      currentUser = null;
      return route.fulfill({ json: { data: { success: true }, error: null } });
    } else {
      expect(action).toBe("session");
    }
    return currentUser
      ? route.fulfill({ json: { data: { user: currentUser }, error: null } })
      : route.fulfill({
          status: 401,
          json: { data: null, error: "Войдите снова" },
        });
  });
});

test("лендинг доступен гостям, личный кабинет требует входа", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Братский прокат/);
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Войти", exact: true })
    .click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/profile");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Вход" })).toBeVisible();
});

test("регистрация, восстановление сессии, выход и повторный вход", async ({
  page,
  context,
}) => {
  const email = `auth-${randomUUID()}@example.com`;
  await page.goto("/register");
  await page.getByLabel("Имя пользователя").fill(name);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Пароль", { exact: true }).fill(password);
  await page.getByLabel("Подтверждение пароля").fill(password);
  await page.getByRole("button", { name: "Зарегистрироваться" }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByText(name, { exact: true })).toBeVisible();
  await expect(page.getByText(email, { exact: true })).toBeVisible();

  if (live) {
    const cookies = await context.cookies(
      new URL("/api/auth/session", page.url()).href,
    );
    expect(
      cookies.filter((c) => c.name.startsWith("buddy_")).map((c) => c.httpOnly),
    ).toEqual([true, true]);
    // Имитируем истечение access token, оставляем только refresh.
    await context.clearCookies({ name: "buddy_access_token" });
  }
  await page.reload();
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  await page.goto("/login");
  await expect(page).toHaveURL(/\/profile$/);
  await page.getByRole("button", { name: "Выйти", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/profile");
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Пароль", { exact: true }).fill("incorrect-password!");
  const failed = page.waitForResponse("**/api/auth/login");
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  expect((await failed).status()).toBe(401);
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("Пароль", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByText(email, { exact: true })).toBeVisible();
});

test("прокрутка раскрывает историю выезда и приводит к регистрации", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.locator('a[href="#how-it-works"]').first().click();
  const story = page.locator("#how-it-works");
  await expect(
    story.getByRole("heading", { name: "Соберите свою группу" }),
  ).toBeVisible();
  await story.evaluate((el) => {
    window.scrollBy(
      0,
      (el.getBoundingClientRect().height - window.innerHeight) * 0.8,
    );
  });
  await expect(
    story.getByRole("heading", { name: "Записывайте расходы" }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page
    .getByRole("link", { name: "Зарегистрироваться", exact: true })
    .last()
    .click();
  await expect(page).toHaveURL(/\/register$/);
});

test("при уменьшении движения все этапы доступны для чтения", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const story = page.locator("#how-it-works");
  for (const title of [
    "Соберите свою группу",
    "Выберите время",
    "Запишите моточасы",
    "Записывайте расходы",
  ]) {
    await expect(story.getByRole("heading", { name: title })).toBeVisible();
  }
});
