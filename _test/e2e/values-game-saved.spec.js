// The Values game's saved Top 10 (values-game/, ticket 04): a finished Run
// saves its Top 10 in this browser, a returning visitor opens on it with
// Try again, and a Run left partway is discarded. Each test ends with no
// console errors and no request outside the page's own origin.
const { test, expect } = require("@playwright/test");
const { SIZES } = require("./sizes");
const { guardValuesGame, sortCards, tapInTurn } = require("./helpers");
const VG = require("../../values-game/logic.js");

test.use({ viewport: SIZES.phone });

guardValuesGame(test);

// The one storage key the page uses.
const KEY = "values-game:top10";

const button = (page, name) => page.getByRole("button", { name, exact: true });
const heading = (page, name) => page.getByRole("heading", { level: 1, name, exact: true });
const firstCard = (page) => heading(page, "How much does this matter to you?");

// A whole Run on the straight path: exactly ten in A lot, then tapped
// into order (the tenth is placed for the visitor). Ends on Your top 10.
async function finishRun(page, ranked) {
  await sortCards(page, (v) => (ranked.includes(v) ? "lot" : "some"));
  await button(page, "Put them in order").click();
  await tapInTurn(page, ranked.slice(0, 9));
  await expect(heading(page, "Your top 10")).toBeVisible();
}

// The screen shows this Top 10 under heading, ranked, with Try again and
// Undo/Back disabled.
async function expectTop10(page, name, ranked) {
  await expect(heading(page, name)).toBeVisible();
  const items = page.getByRole("list", { name }).getByRole("listitem");
  await expect(items).toHaveCount(10);
  for (const [i, v] of ranked.entries()) await expect(items.nth(i)).toHaveAccessibleName(`${i + 1}. ${v}`);
  await expect(button(page, "Try again")).toBeVisible();
  await expect(page.locator(".foot .undo")).toBeDisabled();
}

const A = ["Family", "Honesty", "Love", "Health", "Kindness", "Integrity", "Growth", "Compassion", "Humor", "Curiosity"];
const B = ["Wisdom", "Courage", "Adventure", "Harmony", "Patience", "Beauty", "Fun", "Empathy", "Loyalty", "Education"];

test("after a finished Run, reloading shows Your last top 10 in the same order, with Try again and Undo/Back disabled", async ({ page }) => {
  await page.goto("/values-game/");
  await finishRun(page, A);
  await page.reload();
  await expectTop10(page, "Your last top 10", A);
});

const storage = (page) => page.evaluate(() => ({ ...localStorage }));

test("Try again from Your last top 10 opens the first card with nothing to undo, and finishing that Run replaces the saved Top 10", async ({ page }) => {
  // Two whole Runs, each with its screen fades and glides.
  test.slow();
  await page.goto("/values-game/");
  await finishRun(page, A);
  await page.reload();
  await button(page, "Try again").click();
  await expect(firstCard(page)).toBeVisible();
  await expect(page.getByText("1 of 72", { exact: true })).toBeVisible();
  await expect(page.locator(".foot .undo")).toBeDisabled();
  await finishRun(page, B);
  await page.reload();
  await expectTop10(page, "Your last top 10", B);
  // The one key the page writes holds the new Top 10.
  expect(Object.keys(await storage(page))).toEqual([KEY]);
});

test("reloading mid-Run opens on the saved Top 10 and leaves it unchanged", async ({ page }) => {
  await page.goto("/values-game/");
  await finishRun(page, A);
  const before = await storage(page);
  await button(page, "Try again").click();
  // Partway through a second Run: into the Order, three placed.
  await sortCards(page, (v) => (B.includes(v) ? "lot" : "some"));
  await button(page, "Put them in order").click();
  await tapInTurn(page, B.slice(0, 3));
  await expect(page.getByText("3 of 10 placed", { exact: true })).toBeVisible();
  await page.reload();
  await expectTop10(page, "Your last top 10", A);
  expect(await storage(page)).toEqual(before);
});

test("reloading mid-Run with nothing saved opens on the first card and saves nothing", async ({ page }) => {
  await page.goto("/values-game/");
  await sortCards(page, () => "some", 5);
  await expect(page.getByText("6 of 72", { exact: true })).toBeVisible();
  await page.reload();
  await expect(firstCard(page)).toBeVisible();
  await expect(page.getByText("1 of 72", { exact: true })).toBeVisible();
  await expect(button(page, "Try again")).toHaveCount(0);
  expect(await storage(page)).toEqual({});
});

test("Back from Your top 10 into the Order keeps the saved Top 10; finishing again replaces it", async ({ page }) => {
  // Two whole Runs, each with its screen fades and glides.
  test.slow();
  await page.goto("/values-game/");
  await finishRun(page, A);
  await button(page, "Back").click();
  await expect(heading(page, "Which comes next? (#9)")).toBeVisible();
  expect(VG.top10FromText((await storage(page))[KEY])).toEqual(A);
  await page.reload();
  await expectTop10(page, "Your last top 10", A);
  await button(page, "Try again").click();
  await finishRun(page, B);
  await button(page, "Back").click();
  // A different ninth and tenth this time.
  await button(page, B[9]).click();
  await expect(heading(page, "Your top 10")).toBeVisible();
  const again = B.slice(0, 8).concat(B[9], B[8]);
  expect(VG.top10FromText((await storage(page))[KEY])).toEqual(again);
  await page.reload();
  await expectTop10(page, "Your last top 10", again);
});

// Stored text a visitor may have that is no Top 10, by key: an old Top 3
// (and only that), and garbage under the Top 10's own key.
const NOT_A_TOP10 = [
  ["values-game:top3", JSON.stringify({ values: ["Honesty", "Harmony", "Growth"], ranked: true })],
  [KEY, "{not json"],
  [KEY, JSON.stringify(A.slice(0, 9))],
  [KEY, JSON.stringify({ values: ["Honesty", "Harmony", "Growth"], ranked: true })],
];
for (const [key, text] of NOT_A_TOP10)
  test(`a visitor with ${text} under ${key} opens on the first card, and it stays as it was`, async ({ page }) => {
    await page.addInitScript(([k, t]) => localStorage.setItem(k, t), [key, text]);
    await page.goto("/values-game/");
    await expect(firstCard(page)).toBeVisible();
    await expect(page.getByText("1 of 72", { exact: true })).toBeVisible();
    await expect(button(page, "Try again")).toHaveCount(0);
    expect(await storage(page)).toEqual({ [key]: text });
  });

test("a visitor with an old Top 3 who finishes a Run saves only the Top 10, and the old key is left alone", async ({ page }) => {
  const top3 = JSON.stringify({ values: ["Honesty", "Harmony", "Growth"], ranked: true });
  await page.addInitScript((t) => localStorage.setItem("values-game:top3", t), top3);
  await page.goto("/values-game/");
  await finishRun(page, A);
  expect(await storage(page)).toEqual({ "values-game:top3": top3, [KEY]: VG.top10ToText(A) });
});

test("a browser that blocks storage opens on the first card and still finishes a Run", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    });
  });
  await page.goto("/values-game/");
  await expect(firstCard(page)).toBeVisible();
  await finishRun(page, A);
  const items = page.getByRole("list", { name: "Your top 10" }).getByRole("listitem");
  await expect(items).toHaveCount(10);
  await expect(button(page, "Try again")).toBeVisible();
});
