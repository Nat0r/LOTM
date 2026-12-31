import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { spawnSync } from "node:child_process";
const errors: string[] = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on("pageerror", (err) => errors.push(err.stack || err.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
});
test.afterEach(() => expect(errors).toEqual([]));
async function manual(page: Page, n: number, past = false) {
  await page.getByLabel("Прогресс чтения").click();
  const form = page.getByRole("dialog");
  if (past)
    await form.getByRole("checkbox", { name: "Исторический просмотр" }).click();
  await form.getByRole("spinbutton").fill(String(n));
  await form
    .getByRole("button", {
      name: past ? "Показать срез" : "Подтвердить прогресс",
    })
    .click();
  await expect(form.getByRole("spinbutton")).toHaveCount(0);
  await closeNews(page);
}
async function closeNews(page: Page) {
  const news = page.locator("dialog.news");
  if (await news.count()) await page.keyboard.press("Escape");
  await expect(news).toHaveCount(0);
}
test("reader → confirmation → map → profile → historical view", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("Начать чтение").click();
  await expect(page.getByText(/Демонстрационный/)).toBeVisible();
  await page.locator(".scroll").evaluate((el) => (el.scrollTop = 500));
  await page.reload();
  await expect(page.getByText("Отметить главу прочитанной")).toBeVisible();
  expect(
    (await (await page.request.get("/api/world?at=213")).json()).records,
  ).toHaveLength(0);
  await page.getByText("Отметить главу прочитанной").click();
  await expect(page.locator("dialog.news")).toContainText("Клейн Моретти");
  await closeNews(page);
  await page.reload();
  await page.getByText("Карта мира").click();
  await expect(page.locator(".pin")).toHaveCount(2);
  await page.locator('[title="Тинген"]').click();
  await expect(page.getByRole("dialog")).toContainText("Клейн Моретти");
  await page.getByText("Клейн Моретти").click();
  await expect(page.getByRole("dialog")).not.toContainText("Псевдоним");
  await page.keyboard.press("Escape");
  await page.getByTitle("Приблизить").click();
  await page.mouse.move(640, 380);
  await page.mouse.down();
  await page.mouse.move(740, 420, { steps: 8 });
  await page.mouse.up();
  await manual(page, 7);
  await page.getByText("Архив", { exact: true }).click();
  await page.getByText("Персонажи", { exact: true }).click();
  await page.locator("h3").getByText("Клейн Моретти").click();
  await expect(page.getByRole("dialog")).toContainText("Шут");
  await page.keyboard.press("Escape");
  await manual(page, 1, true);
  await page.reload();
  await expect(page.locator("h3")).toHaveCount(2);
  await expect(page.locator("body")).not.toContainText("Одри");
  const data = await (await page.request.get("/api/world?at=213")).json();
  expect(data.limit).toBe(1);
  expect(JSON.stringify(data)).not.toContain("Шут");
  await page.getByText("Вернуться").click();
  await expect(page.locator("h3")).toHaveCount(7);
});
test("mobile, local text, bookmarks, themes and notes survive reload", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.getByText("Начать чтение").click();
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "one.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Мой локальный текст. ".repeat(400)),
    });
  await expect(page.locator(".prose")).toContainText("Мой локальный");
  await page.getByLabel("Вид текста").click();
  await page.getByText("Бумага").click();
  await page.getByLabel("Закрыть").click();
  await page.locator(".scroll").evaluate((el) => (el.scrollTop = 750));
  await page.getByLabel("Закладка", { exact: true }).click();
  await page.getByLabel("Добавить заметку").click();
  await page.locator("textarea").fill("Версия читателя");
  await page.getByText("Сохранить", { exact: true }).click();
  await page.reload();
  await expect(page.locator(".paper .prose")).toContainText("Мой локальный");
  await expect
    .poll(() => page.locator(".scroll").evaluate((el) => el.scrollTop))
    .toBeGreaterThan(500);
  await page.getByLabel("Меню").click();
  await page.getByRole("dialog").getByText("Заметки", { exact: true }).click();
  await expect(page.locator(".note")).toContainText("Версия читателя");
  await expect(page.locator(".mark")).toHaveCount(1);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
});
test("public API isolation and no editing endpoints", async ({
  request,
  browser,
}) => {
  expect((await request.get("/api/admin")).status()).toBe(404);
  expect((await request.get("/api/admin/preview/7")).status()).toBe(404);
  for (const path of ["/server/seed.ts", "/data/atlas.sqlite", "/.env"])
    expect((await request.get(path)).status()).toBe(404);
  expect(
    (
      await request.post("/api/confirm", { data: { confirmed: 9999 } })
    ).status(),
  ).toBe(400);
  const response = await request.post("/api/confirm", {
    data: { confirmed: 7 },
  });
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(await response.text()).toContain("Одри");
  const other = await browser.newContext();
  const world = await other.request.get("http://127.0.0.1:4197/api/world?at=7");
  expect((await world.json()).records).toHaveLength(0);
  await other.close();
  expect(
    (await request.post("/api/admin", { data: { book: {} } })).status(),
  ).toBe(404);
  expect(
    (
      await request.post("/api/upload", {
        multipart: {
          jpg: {
            name: "test.jpg",
            mimeType: "image/jpeg",
            buffer: Buffer.from([255, 216, 255, 217]),
          },
        },
      })
    ).status(),
  ).toBe(403);
});
test("archive screens and audio controls", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Уже читаю или слушаю").click();
  await page.getByRole("spinbutton").fill("6");
  await page.getByText("Режим аудиокниги").click();
  await page.getByText("Подтвердить прогресс").click();
  await page.getByLabel("Следующая прослушана").click();
  await expect(page.getByText("Прослушано 7")).toBeVisible();
  for (const hash of [
    "people",
    "mystery",
    "groups",
    "events",
    "items",
    "history",
    "log",
  ]) {
    await page.goto("/#" + hash);
    await page.locator(".entryLink").first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
  }
  await page.goto("/#map");
  await expect(page.locator('.pin[title="Море Соня"]')).toBeVisible();
  await expect(page.locator('.pin[title="Дубовый остров"]')).toHaveCount(0);
  await page.getByLabel("Найти место").fill("пекарня");
  await page
    .getByRole("button", { name: /Пекарня Смирин/ })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toContainText("Посещено");
});
test("settings and reader offer no editor or photo import", async ({
  page,
}) => {
  await page.goto("/#admin");
  await expect(page.getByText("Начать чтение")).toBeVisible();
  await page.goto("/#settings");
  await expect(page.getByRole("heading", { name: "Настройки" })).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Вход для редактора");
  await page.goto("/#reader");
  const input = page.getByLabel("Загрузить том I");
  await expect(input).toHaveAttribute("accept", ".txt,.fb2");
  await input.setInputFiles({
    name: "portrait.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from([255, 216, 255, 217]),
  });
  await expect(page.getByRole("status")).toContainText(
    "только текстовые файлы",
  );
});
test("a second tab follows confirmations and historical limits", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await expect(page.getByText("Начать чтение")).toBeVisible();
  const side = await context.newPage();
  await side.goto("/#people");
  await expect(side.getByText("Здесь пока лишь серый туман")).toBeVisible();
  await manual(page, 3);
  await expect(side.locator("h3")).toHaveCount(4);
  await manual(page, 1, true);
  await expect(side.locator("h3")).toHaveCount(2);
  await side.close();
});

test("volume I import and paragraph deep link across the historical boundary", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("Начать чтение").click();
  page.once("dialog", (d) => d.accept());
  await page.getByLabel("Загрузить том I").setInputFiles({
    name: "book.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(
      Array.from(
        { length: 213 },
        (_, i) =>
          "Глава " +
          (i + 1) +
          "\nТестовая страница " +
          (i + 1) +
          "\n" +
          (i === 12 ? "Ночные Ястребы упомянуты здесь." : "Второй абзац"),
      ).join("\n"),
    ),
  });
  await expect(page.locator(".prose")).toContainText("Тестовая страница 1");
  await manual(page, 13);
  await page.goto("/#groups");
  await page.getByRole("heading", { name: "Ночные Ястребы" }).click();
  const d = page.getByRole("dialog");
  await expect(d).toContainText("Глава 13 · Абзац 2");
  await expect(d).toContainText("Данн Смит представляется");
  await expect(d).not.toContainText("Глава 14");
  await expect(d.getByText("WebNovel").last()).toHaveAttribute(
    "href",
    /\d+#:~:text=Nighthawk/,
  );
  await d.getByText("К абзацу").click();
  await expect(page.locator(".highlight")).toHaveText(
    "Ночные Ястребы упомянуты здесь.",
  );
  await page.getByLabel("Глава", { exact: true }).selectOption("213");
  await expect(page.locator(".prose")).toContainText("Тестовая страница 213");
  await expect(page.locator(".sceneIntro")).toHaveCount(0);
  await expect(page.getByText("Оригинал на WebNovel")).toHaveAttribute(
    "href",
    /33321795180353569$/,
  );
  expect((await (await page.request.get("/api/world")).json()).limit).toBe(13);
});
test("FB2 import, matching a first name and returning to an earlier chapter", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("Начать чтение").click();
  page.once("dialog", (d) => d.accept());
  const book =
    '<FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0"><body><section><title><p>Том I</p></title><section><title><p>Глава 1</p></title><p>Локальный текст</p><p>Клейн читает.</p></section><section><title><p>Глава 2</p></title><p>Клейн пишет.</p></section></section></body></FictionBook>';
  await page.getByLabel("Загрузить том I").setInputFiles({
    name: "book.fb2",
    mimeType: "application/xml",
    buffer: Buffer.from(book),
  });
  await expect(page.locator(".prose")).toContainText("Локальный текст");
  await manual(page, 2);
  await page.goto("/#people");
  await page.getByRole("heading", { name: "Клейн Моретти" }).click();
  await expect(page.locator(".references")).toContainText("Клейн пишет.");
  await page.keyboard.press("Escape");
  await manual(page, 1, true);
  await page.getByRole("heading", { name: "Клейн Моретти" }).click();
  await expect(page.locator(".references")).toContainText("Клейн читает.");
  await expect(page.locator(".references")).not.toContainText("Клейн пишет.");
});
test("path tree grows with chapters and leads to profiles", async ({
  page,
}) => {
  await page.goto("/");
  await manual(page, 6);
  await page.goto("/#paths");
  await expect(page.locator(".branch")).toHaveCount(2);
  await expect(page.locator(".rungLink")).toHaveCount(2);
  await manual(page, 213);
  await expect(page.locator(".branch")).toHaveCount(20);
  await expect(page.locator(".cross")).toHaveCount(5);
  await expect(page.locator(".rung.gap")).not.toHaveCount(0);
  await page.getByPlaceholder("Путь, ступень или персонаж").fill("клоун");
  await expect(page.locator(".branch:not(.dim)")).toHaveCount(1);
  await page.getByLabel("Последовательность 8 · Клоун").click();
  await expect(page.locator(".ladder")).toContainText("Глава 75");
  await page.locator(".ladder .climbers button").click();
  await expect(page.getByRole("dialog")).toContainText("Главный герой");
  await page.keyboard.press("Escape");
  await manual(page, 21, true);
  await expect(page.getByText("Совпадений нет.")).toBeVisible();
});
test("tarot table seats members and opens their files", async ({ page }) => {
  await page.goto("/#tarot");
  await expect(page.getByText("Здесь пока лишь серый туман")).toBeVisible();
  await manual(page, 7);
  await expect(page.locator(".member")).toHaveCount(3);
  await expect(page.locator(".chair")).toHaveCount(22);
  await manual(page, 158);
  await expect(page.locator(".heavens .taken")).toHaveCount(4);
  await expect(page.locator(".card")).toHaveCount(5);
  await page.locator(".member").getByText("Солнце").click();
  await expect(page.locator(".spotlight")).toContainText("Путь Солнца");
  await page.locator(".hand").press("ArrowLeft");
  await expect(page.locator(".spotlight")).not.toContainText("Путь Солнца");
  // A click on the empty hall leaves the table alone.
  await page.locator(".castle").click({ position: { x: 20, y: 300 } });
  await expect(page.locator(".spotlight")).toHaveCount(0);
  await expect(page.locator(".mist[data-ready]")).toHaveCount(2);
  await page.locator(".card").nth(3).click();
  await page.getByRole("button", { name: "Открыть досье" }).click();
  await expect(page.getByRole("dialog")).toContainText("Житель Города Серебра");
});
test("tarot table has room for every chair", async ({ page }) => {
  // The first volume seats four guests, later ones will bring more.
  await page.route("**/api/confirm", async (route) => {
    const response = await route.fetch();
    const world = await response.json();
    const sample = world.records.find((r: { id: string }) => r.id === "t4");
    for (let i = 5; sample && i <= 22; i++)
      world.records.push({ ...sample, id: "t" + i, name: "Гость " + i });
    await route.fulfill({ response, json: world });
  });
  await page.goto("/#tarot");
  await manual(page, 158);
  for (const size of [
    { width: 1366, height: 900 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(size);
    await expect(page.locator(".member")).toHaveCount(22);
    const clash = await page.locator(".member .figure").evaluateAll((all) => {
      const boxes = all.map((e) => e.getBoundingClientRect());
      const center = (b: DOMRect) => [b.x + b.width / 2, b.y + b.height / 2];
      return boxes.flatMap((a, i) => {
        const outside = a.left < 0 || a.right > innerWidth ? ["edge " + i] : [];
        const close = boxes.slice(i + 1).flatMap((b, k) => {
          const [x, y] = center(a),
            [u, v] = center(b);
          const gap = Math.hypot(x - u, y - v) - (a.width + b.width) / 2;
          return gap < -3 ? [i + "–" + (i + 1 + k) + " " + gap.toFixed()] : [];
        });
        return [...outside, ...close];
      });
    });
    expect(clash).toEqual([]);
    // Whichever card is raised, a finger must still reach its neighbours.
    for (const steps of [1, 1, 9, 11]) {
      for (let i = 0; i < steps; i++)
        await page.locator(".hand").press("ArrowRight");
      await page.locator(".castleNote").scrollIntoViewIfNeeded();
      await page.waitForTimeout(400);
      const narrow = await page.locator(".hand").evaluate((hand) => {
        const cards = [...hand.querySelectorAll(".card")];
        const raised = cards.findIndex((c) => c.closest(".on"));
        return [raised - 1, raised, raised + 1].flatMap((n) => {
          const card = cards[n];
          if (!card) return [];
          const b = card.getBoundingClientRect();
          let free = 0;
          for (let x = Math.ceil(b.left); x < b.right; x++)
            if (
              card.contains(document.elementFromPoint(x, b.top + b.height / 2))
            )
              free++;
          return free < 24 ? [n + ": " + free + "px"] : [];
        });
      });
      expect(narrow).toEqual([]);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(size.width);
  }
});
test("canon Tarot seats stay labelled and the Hermit receives card IX", async ({
  page,
}) => {
  await page.goto("/#tarot");
  await manual(page, 563);
  await expect(page.locator(".member")).toHaveCount(7);
  expect((await page.request.get("/api/portrait/k8")).status()).toBe(404);
  await manual(page, 564);
  const card = page
    .getByRole("button", { name: "Карта · Отшельник" })
    .locator("img");
  await expect(card).toHaveAttribute("src", "/api/portrait/k8");
  await expect
    .poll(() => card.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  expect(await (await page.request.get("/api/portrait/k8")).body()).toEqual(
    await (await page.request.get("/api/tarot/9")).body(),
  );
  for (const size of [
    { width: 1366, height: 768 },
    { width: 390, height: 844 },
    { width: 320, height: 740 },
  ]) {
    await page.setViewportSize(size);
    await expect(page.locator(".member .plate:visible")).toHaveCount(8);
    await expect
      .poll(() =>
        page.locator(".member .plate").evaluateAll((labels) =>
          labels.every((el) => {
            const rect = el.getBoundingClientRect();
            return rect.left >= 0 && rect.right <= innerWidth;
          }),
        ),
      )
      .toBe(true);
    for (const [name, chair] of [
      ["Шут", 0],
      ["Мир", 21],
      ["Справедливость", 2],
      ["Повешенный", 1],
      ["Маг", 6],
      ["Солнце", 5],
      ["Отшельник", 8],
      ["Луна", 9],
    ] as const) {
      await expect(
        page
          .locator(".member")
          .filter({ has: page.getByText(name, { exact: true }) }),
      ).toHaveAttribute("data-seat", String(chair));
    }
    const seat = page.locator(".member").filter({ hasText: "Отшельник" });
    await expect(seat).toBeVisible();
    await seat.click();
    await expect(page.locator(".spotlight")).toContainText("Каттлея");
    await page.keyboard.press("Escape");
  }
});
test("mysteries are sorted by verdict and keep every clue", async ({
  page,
}) => {
  await page.goto("/");
  await manual(page, 213);
  await page.goto("/#mystery");
  await page.getByRole("button", { name: /^Есть ответ/ }).click();
  await expect(page.locator(".verdict.v1, .verdict.v2")).toHaveCount(0);
  await page.getByRole("heading", { name: "Кто подстраивает" }).click();
  const file = page.getByRole("dialog");
  await expect(file.locator(".caseAnswer")).toContainText("Инс Зангвилл");
  await expect(file.locator(".clue")).toHaveCount(2);
});
test("lands without coordinates appear on the map", async ({ page }) => {
  await page.goto("/");
  await manual(page, 136);
  await page.goto("/#map");
  await expect(page.locator(".pin.lost")).toHaveCount(1);
  await manual(page, 137);
  await expect(page.locator(".pin.lost")).toHaveCount(2);
  await page.locator('[title^="Город Серебра"]').click();
  await expect(page.getByRole("dialog")).toContainText("разряды молний");
});
test("the Sonia Sea view charts island stops and hides future pins", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#map");
  await manual(page, 572);
  const island = page.locator('.pin[title="Остров Галагос"]');
  await expect(island).toHaveCount(0);
  await manual(page, 573);
  await page.getByRole("button", { name: "Вся карта" }).click();
  await expect(
    page.locator('.pin[title^="Земли, забытые богами"]'),
  ).toBeInViewport();
  await page.getByRole("button", { name: "Приблизить море Соня" }).click();
  await expect(island).toBeInViewport();
  await island.click();
  await expect(page.getByRole("dialog")).toContainText(
    "Открыто после главы 573",
  );
});
test("progress beyond the last chapter is trimmed", async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("fog:lotm:v1"))
      localStorage.setItem(
        "fog:lotm:v1",
        JSON.stringify({ current: 800, done: 790, max: 790 }),
      );
  });
  // The refused request is expected here and is reported by the browser.
  await page.goto("/");
  await expect(page.getByText("Том IV · 6 из 6")).toBeVisible();
  await page.goto("/#reader");
  await expect(page.getByLabel("Глава", { exact: true })).toHaveValue("738");
  await expect(page.getByLabel("Том", { exact: true })).toHaveValue("4");
  expect(errors.splice(0).every((e) => e.includes("400"))).toBe(true);
});
test("next chapter marks the current one and the news wait on the main page", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("Начать чтение").click();
  await expect(page.locator(".prose")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByLabel("Глава", { exact: true })).toHaveValue("2");
  expect((await (await page.request.get("/api/world")).json()).limit).toBe(0);
  await page.getByLabel("Глава", { exact: true }).selectOption("1");
  await page.getByRole("button", { name: "Следующая глава" }).click();
  await expect(page.getByLabel("Глава", { exact: true })).toHaveValue("2");
  await expect(page.locator("dialog")).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText("Серый туман");
  expect((await (await page.request.get("/api/world")).json()).limit).toBe(1);
  await page.goto("/#home");
  await page.getByText(/Новых открытий: \d+/).click();
  await page.locator(".newsCard").getByText("Клейн Моретти").click();
  await expect(page.locator(".profile")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog.news")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText(/Новых открытий/)).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("Гадание дня")).toBeVisible();
  await expect(page.getByText(/Новых открытий/)).toHaveCount(0);
});
test("names in the text open a card only for known people", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("Начать чтение").click();
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "one.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Клейн пишет. Одри ждёт."),
    });
  await expect(page.locator(".prose")).toContainText("Одри");
  await expect(page.locator(".mention")).toHaveCount(0);
  await manual(page, 1);
  await expect(page.locator(".mention")).toHaveText(["Клейн"]);
  await page.locator(".mention").click();
  await expect(page.locator(".peek")).toContainText("Главный герой");
  await page.getByLabel("Вид текста").click();
  await expect(page.locator(".peek")).toHaveCount(0);
  await page.getByText("Карточки по нажатию").click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".mention")).toHaveCount(0);
});
test("search covers records and own text within the limit", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("Начать чтение").click();
  page.once("dialog", (d) => d.accept());
  await page.getByLabel("Загрузить том I").setInputFiles({
    name: "book.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(
      "Глава 1\nРевольвер на столе\nГлава 2\nСнова револьвер\nГлава 3\nРевольвер спрятан",
    ),
  });
  await manual(page, 2);
  await page.keyboard.press("Control+k");
  const search = page.locator("dialog.finderBox");
  await search.getByLabel("Общий поиск").fill("револьвер");
  await expect(search.locator(".quoteHit")).toHaveCount(2);
  expect((await search.boundingBox())!.height).toBeGreaterThan(300);
  await search.getByLabel("Общий поиск").fill("одри");
  await expect(search.getByText("Совпадений нет.")).toBeVisible();
  await search.getByLabel("Общий поиск").fill("бенсон");
  await search.locator(".relation").first().click();
  await expect(page.locator(".profile")).toContainText("Бенсон");
});
test("case board and relations follow the reader", async ({ page }) => {
  await page.goto("/");
  await manual(page, 213);
  await page.goto("/#board");
  await page
    .getByLabel("Дело")
    .selectOption({ label: "Кто подстраивает совпадения?" });
  await expect(page.locator(".pinned.answer")).toContainText("Инс Зангвилл");
  const clue = page.locator(".pinned.paper").first();
  const before = (await clue.boundingBox())!;
  await page.mouse.move(before.x + 40, before.y + 24);
  await page.mouse.down();
  await page.mouse.move(before.x + 150, before.y + 90, { steps: 6 });
  await page.mouse.up();
  await page.reload();
  await page
    .getByLabel("Дело")
    .selectOption({ label: "Кто подстраивает совпадения?" });
  await expect(page.getByText("Разложить заново")).toBeVisible();
  const after = (await clue.boundingBox())!;
  expect(Math.abs(after.x - before.x - 110)).toBeLessThan(12);
  await page.goto("/#bonds");
  await expect(page.locator(".soul")).toHaveCount(36);
  await page.locator(".soul").filter({ hasText: "Инс Зангвилл" }).click();
  await expect(page.locator(".bondsCard")).toContainText("Разрушал его планы");
  await page.locator(".web").click({ position: { x: 4, y: 4 } });
  await expect(page.locator(".bondsCard")).toHaveCount(0);
});
test("a clue opens its paragraph and a new one is pinned once", async ({
  page,
}) => {
  await page.goto("/");
  await manual(page, 45);
  await page.goto("/#board");
  await page.getByLabel("Дело").selectOption("d1");
  await expect(page.locator(".pinned.paper").first()).toBeVisible();
  await expect(page.locator(".pinned.fresh")).toHaveCount(0);
  await manual(page, 46);
  await expect(page.locator(".pinned.fresh")).not.toHaveCount(0);
  await page.reload();
  await page.getByLabel("Дело").selectOption("d1");
  await expect(page.locator(".pinned.paper").first()).toBeVisible();
  await expect(page.locator(".pinned.fresh")).toHaveCount(0);
  await page.locator(".pinned.paper").first().press("Enter");
  await expect(page.locator(".evidence")).toBeVisible();
  await page.getByText("К абзацу").click();
  await expect(page.locator(".prose")).toBeVisible();
});
test("a paragraph of an unread clue is never revealed", async ({ request }) => {
  await request.post("/api/confirm", { data: { confirmed: 213 } });
  const world = await (await request.get("/api/world?at=213")).json();
  const late = world.records
    .flatMap((r: { id: string; history: { at: number; property: string }[] }) =>
      r.history.map((f) => ({ id: r.id, at: f.at, property: f.property })),
    )
    .find((f: { at: number }) => f.at > 100);
  expect(late).toBeTruthy();
  await request.post("/api/confirm", { data: { confirmed: 50 } });
  const answer = await request.post("/api/passage", { data: late });
  expect(await answer.json()).toEqual({});
  // The answer to an invented clue looks the same as to an unread one.
  const invented = await request.post("/api/passage", {
    data: { id: "nothing", at: 3, property: "Улика" },
  });
  expect(await invented.json()).toEqual({});
});
test("new guests of the club arrive only once", async ({ page }) => {
  await page.goto("/");
  await manual(page, 7);
  await page.goto("/#tarot");
  await expect(page.locator(".member.arriving")).toHaveCount(3);
  await page.locator(".castle").click({ position: { x: 20, y: 300 } });
  await expect(page.locator(".member.arriving")).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".member")).toHaveCount(3);
  await expect(page.locator(".member.arriving")).toHaveCount(0);
});
test("fortune turns a card and swings the pendulum", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Гадание дня").click();
  await page.getByLabel("Открыть карту дня").click();
  await expect(page.locator(".dayText p")).not.toBeEmpty();
  await page.getByRole("button", { name: "Маятник" }).click();
  await page.locator(".fortune input").fill("Стоит ли читать дальше?");
  await page.getByText("Спросить маятник").click();
  await expect(page.locator(".fortune").getByRole("status")).toContainText(
    /да|нет|недостаточно|подождать/i,
    { timeout: 6000 },
  );
});
test("chapter cast opens a profile only after confirmation", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("Начать чтение").click();
  await expect(page.locator(".prose")).toBeVisible();
  await expect(page.locator(".cast")).toHaveCount(0);
  await page.getByText("Отметить главу прочитанной").click();
  await closeNews(page);
  await page.locator(".cast").getByText("Клейн Моретти").click();
  await expect(page.getByRole("dialog")).toContainText("Главный герой");
});
test("backup moves progress and notes to a clean browser", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  await expect(page.getByText("Начать чтение")).toBeVisible();
  await manual(page, 7);
  await page.goto("/#notes");
  await page.getByText("Новая заметка").click();
  await page.locator("textarea").fill("Теория для копии");
  await page.getByText("Сохранить", { exact: true }).click();
  await page.goto("/#settings");
  const saved = page.waitForEvent("download");
  await page.getByText("Скачать копию").click();
  const file = await (await saved).path();
  const context = await browser.newContext();
  const clean = await context.newPage();
  await clean.goto("http://127.0.0.1:4197/#settings");
  clean.once("dialog", (d) => d.accept());
  await clean.getByLabel("Восстановить из копии").setInputFiles(file);
  await expect(clean.getByText("До главы 7")).toBeVisible();
  await clean.goto("http://127.0.0.1:4197/#notes");
  await expect(clean.locator(".note")).toContainText("Теория для копии");
  await context.close();
});
test("a second copy reports the occupied port instead of success", () => {
  const second = spawnSync(process.execPath, ["server/index.ts"], {
    env: { ...process.env, PORT: "4197", DB_PATH: ":memory:" },
    encoding: "utf8",
  });
  expect(second.status).toBe(1);
  expect(second.stderr).toContain("Порт 4197 занят");
  expect(second.stdout).not.toContain("http://");
});
test("geographical layer is masked by guest progress", async ({ request }) => {
  expect((await request.get("/api/plate?at=213")).status()).toBe(404);
  await request.post("/api/confirm", { data: { confirmed: 1 } });
  const first = await (await request.get("/api/plate?at=213")).body();
  await request.post("/api/confirm", { data: { confirmed: 213 } });
  const last = await (await request.get("/api/plate?at=213")).body();
  expect(last.length).toBeGreaterThan(first.length);
  expect(
    first.equals(await (await request.get("/api/plate?at=1")).body()),
  ).toBe(true);
});
test("the main page shows the view of the volume that is being read", async ({
  page,
}) => {
  // Short volumes make every boundary easy to reach.
  for (const path of ["confirm", "world*"])
    await page.route("**/api/" + path, async (route) => {
      const response = await route.fetch();
      const world = await response.json();
      world.volumes = [
        { volume: 1, start: 1, end: 5 },
        { volume: 2, start: 6, end: 9 },
        { volume: 3, start: 10, end: 12 },
        { volume: 4, start: 13, end: 213 },
      ];
      await route.fulfill({ response, json: world });
    });
  const view = page.locator(".backdrop");
  await page.goto("/");
  await expect(view).toHaveAttribute("data-scene", "1");
  for (const [chapter, scene, line] of [
    [5, 1, "Том I · 5 из 5"],
    [6, 2, "Том II · 0 из 4"],
    [11, 3, "Том III · 0 из 3"],
    // A volume without its own picture keeps the last one.
    [14, 3, "Том IV · 0 из 201"],
  ] as const) {
    if (chapter === 5) await manual(page, 5);
    await page.goto("/#reader");
    const volume = page.getByLabel("Том", { exact: true });
    await volume.selectOption({ label: line.split(" ", 2).join(" ") });
    await page
      .getByLabel("Глава", { exact: true })
      .selectOption(String(chapter));
    await page.goto("/#home");
    await expect(view).toHaveAttribute("data-scene", String(scene));
    await expect(page.locator(".portal p")).toContainText(line);
    // The old view leaves after the new one has arrived.
    await expect(view.locator("img")).toHaveCount(1, { timeout: 8000 });
    expect(
      await view.locator("img").evaluate((img: HTMLImageElement) => {
        return img.decode().then(() => img.naturalWidth);
      }),
    ).toBeGreaterThan(800);
  }
});

test("the latest favourite moves to the first place", async ({ page }) => {
  await page.goto("/");
  await manual(page, 60);
  await page.goto("/#people");
  const names = page.locator(".character h3");
  const star = (name: string) =>
    page
      .locator(".character")
      .filter({ has: page.getByRole("heading", { name, exact: true }) })
      .getByLabel("Избранное")
      .click();
  const before = await names.allTextContents();
  const [first, second] = before.slice(-2);
  await star(first);
  await expect(names.first()).toHaveText(first);
  await star(second);
  await expect(names.first()).toHaveText(second);
  await expect(names.nth(1)).toHaveText(first);
  await page.reload();
  await expect(names.first()).toHaveText(second);
  await star(second);
  await star(first);
  await expect(names).toHaveText(before);
});
test("volume II opens its people, seats and paths", async ({ page }) => {
  await page.goto("/");
  await manual(page, 214);
  await page.goto("/#people");
  await expect(page.getByText("Эмлин Уайт")).toHaveCount(0);
  await manual(page, 482);
  await expect(
    page.getByRole("heading", { name: "Эмлин Уайт", exact: true }),
  ).toBeVisible();
  await page.goto("/#tarot");
  await expect(page.locator(".member")).toHaveCount(7);
  await page.goto("/#paths");
  await expect(page.locator(".branch")).toHaveCount(22);
  await page.goto("/#bonds");
  await expect(page.locator(".soul").first()).toBeVisible();
});

test("the third-volume voyage opens by arrival and preserves the map view in another tab", async ({
  page,
}) => {
  await page.goto("/");
  await manual(page, 496);
  const map = await page.context().newPage();
  await map.goto("/#map");
  const route = map.getByRole("button", { name: "Маршрут путешествия" });
  const plate = map.locator("img.leaflet-image-layer").first();
  await expect(plate).toHaveAttribute("src", "/api/plate?at=496");
  await expect(route).toHaveCount(0);
  const width = async () => (await plate.boundingBox())!.width;
  const initial = await width();
  await map.getByTitle("Приблизить").click();
  await expect.poll(width).toBeGreaterThan(initial);
  await expect(map.locator(".leaflet-map-pane.leaflet-zoom-anim")).toHaveCount(0);
  const zoomed = await width();
  await manual(page, 497);
  await expect(plate).toHaveAttribute("src", "/api/plate?at=497");
  await expect.poll(width).toBeCloseTo(zoomed, 0);

  await route.click();
  const itinerary = map.getByRole("region", { name: "Маршрут путешествия" });
  await expect(
    itinerary.getByRole("button", { name: "Гавань Дамир" }),
  ).toBeVisible();
  await expect(itinerary.getByText("Гавань Банси")).toHaveCount(0);
  await itinerary.getByRole("button", { name: "Глава 497" }).click();
  await expect(map.getByLabel("Глава", { exact: true })).toHaveValue("497");
  await expect(map.getByLabel("Том", { exact: true })).toHaveValue("3");
  await map.close();
});

test("an open character dossier follows confirmed and historical progress across tabs", async ({
  page,
}) => {
  await page.goto("/");
  await manual(page, 663);
  const archive = await page.context().newPage();
  await archive.goto("/#people");
  await archive.getByRole("heading", { name: "Клейн Моретти", exact: true }).click();
  const dossier = archive.locator("dialog .profile");
  await expect(dossier.getByText("6 · Безликий", { exact: true }).first()).toBeVisible();
  await expect(dossier.getByText("5 · Кукловод", { exact: true })).toHaveCount(0);
  await manual(page, 664);
  await expect(dossier.getByText("5 · Кукловод", { exact: true }).first()).toBeVisible();
  await manual(page, 663, true);
  await expect(dossier.getByText("5 · Кукловод", { exact: true })).toHaveCount(0);
  await expect(dossier.getByText("6 · Безликий", { exact: true }).first()).toBeVisible();
  await archive.close();
});

test("the mobile case list opens a clue and jumps to its chapter", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await manual(page, 45);
  await page.goto("/#board");
  await page.getByLabel("Дело").selectOption("d1");
  await page.locator(".stringOfNotes .pinned.paper p").first().click();
  const clue = page.getByRole("dialog");
  await expect(clue.locator(".evidenceText")).toBeVisible();
  await clue.getByRole("button", { name: "К абзацу" }).click();
  await expect(page.locator(".prose")).toBeVisible();
});
