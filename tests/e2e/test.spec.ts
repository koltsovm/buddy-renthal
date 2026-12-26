import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

const password = "SecurePass123456!";
const name = "Иван Иванов";

// Обычный запуск работает с Vite, без ключей и писем.
// С локальным API можно пройти тот же сценарий без перехвата запросов.
const live = process.env.AUTH_E2E_LOCAL === "1";

test.beforeEach(async ({ page }) => {
  if (live) return;

  await page.route("**/api/groups", (route) =>
    route.fulfill({
      json: { data: { groups: [], applications: [] }, error: null },
    }),
  );
  await page.route("**/api/bookings", (route) =>
    route.fulfill({
      json: {
        data: {
          groups: [],
          equipment: [],
          slots: [],
          reports: [],
          history: [],
        },
        error: null,
      },
    }),
  );
  let currentUser: { id: string; email: string; name: string } | null = null;
  let registeredEmail = "";
  let registeredPassword = password;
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
      if (
        body.email === registeredEmail &&
        body.password === registeredPassword
      ) {
        currentUser = { id: "test-user", email: registeredEmail, name };
      }
    } else if (action === "update") {
      if (body.currentPassword !== registeredPassword) {
        return route.fulfill({
          status: 400,
          json: { data: null, error: "Неверный текущий пароль" },
        });
      }
      registeredPassword = body.password;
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
  await page.goto("/");
  await page.getByRole("link", { name: "Регистрация", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Регистрация" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /Техника ждёт/ }),
  ).toBeVisible();
  await page.getByLabel("Имя пользователя").fill(name);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Пароль", { exact: true }).fill(password);
  await page.getByLabel("Подтверждение пароля").fill("different");
  await expect(page.getByRole("alert")).toHaveText(
    "введенные пароли не совпадают",
  );
  await expect(page.getByLabel("Пароль", { exact: true })).toHaveCSS(
    "border-color",
    "rgb(255, 116, 104)",
  );
  await page.getByLabel("Подтверждение пароля").fill(password);
  await expect(page.getByRole("alert")).toHaveCount(0);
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
  await expect(page.getByRole("dialog", { name: "Регистрация" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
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

test("смена пароля требует текущий пароль и подтверждение нового", async ({
  page,
}) => {
  const email = `auth-${randomUUID()}@example.com`;
  const nextPassword = "AnotherSecurePass123!";
  await page.goto("/register");
  await page.getByLabel("Имя пользователя").fill(name);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Пароль", { exact: true }).fill(password);
  await page.getByLabel("Подтверждение пароля").fill(password);
  await page.getByRole("button", { name: "Зарегистрироваться" }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await page.getByRole("button", { name: "Изменить пароль" }).click();
  await page.getByLabel("Текущий пароль").fill("wrong-password");
  await page.getByLabel("Новый пароль", { exact: true }).fill(nextPassword);
  await page.getByLabel("Подтвердите новый пароль").fill("different");
  await expect(page.getByRole("alert")).toHaveText(
    "введенные пароли не совпадают",
  );
  await expect(page.getByLabel("Новый пароль", { exact: true })).toHaveCSS(
    "border-color",
    "rgb(255, 116, 104)",
  );
  await expect(page.getByLabel("Подтвердите новый пароль")).toHaveCSS(
    "border-color",
    "rgb(255, 116, 104)",
  );
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "введенные пароли не совпадают",
  );
  await page.getByLabel("Подтвердите новый пароль").fill(nextPassword);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByRole("alert")).toHaveText("Неверный текущий пароль");
  await page.getByLabel("Текущий пароль").fill(password);
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Выйти", exact: true }).click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Пароль", { exact: true }).fill(nextPassword);
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await expect(page).toHaveURL(/\/profile$/);
});

test("галерея и примеры работают с клавиатуры и на узком экране", async ({
  page,
}) => {
  await page.goto("/");
  const gallery = page.getByRole("group", { name: "Виды техники" });
  await gallery.getByRole("button", { name: "Предыдущее фото" }).press("Enter");
  await expect(
    gallery.getByRole("button", { name: "Гидроцикл" }),
  ).toHaveAttribute("aria-pressed", "true");
  await gallery.getByRole("button", { name: "Следующее фото" }).click();
  await expect(gallery.getByRole("button", { name: "Эндуро" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.evaluate(() => document.fonts.ready);
  await expect(
    gallery.getByRole("button", { name: "Гидроцикл" }),
  ).toBeInViewport({ ratio: 1 });
  await gallery.getByRole("button", { name: "Лодка" }).click();
  await expect(page.locator('.rl-backdrop img[data-active="true"]')).toHaveCSS(
    "transition-duration",
    "0s",
  );
  await page.getByRole("link", { name: "Как это работает" }).click();
  const guide = page.getByRole("region", { name: "Как это работает" });
  await expect(guide).toBeInViewport();
  await guide.getByRole("button", { name: /Выберите время/ }).click();
  await expect(guide.getByRole("heading", { name: "Календарь" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});
