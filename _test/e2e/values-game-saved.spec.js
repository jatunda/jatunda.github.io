// The Values game's saved Top 3 (values-game/, ticket 04): a finished Run
// saves its Top 3 in this browser, a returning visitor opens on it with
// Try again, and a Run left partway is discarded. Each test ends with no
// console errors.
const { test, expect } = require("@playwright/test");
const { SIZES } = require("./sizes");

test.use({ viewport: SIZES.phone });

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
});
test.afterEach(() => {
  expect(errors).toEqual([]);
});

// Ticks a Shortlist and answers every Matchup by preference (a list, best
// first: the chooser always picks the Value earlier in it).
async function playRun(page, preference) {
  for (const value of preference) await page.getByRole("button", { name: value, exact: true }).click();
  await page.getByRole("button", { name: "Start" }).click();
  const heading = page.getByRole("heading", { name: "Which matters more?", exact: true });
  const top3 = page.getByRole("heading", { name: "Your top 3", exact: true });
  await expect(heading.or(top3)).toBeVisible();
  while (await heading.isVisible()) {
    const choice = await page.getByText(/^Choice \d+/).textContent();
    const [a, b] = (await page.locator("[data-choice]").allTextContents()).map((t) => t.trim());
    const pick = preference.indexOf(a) < preference.indexOf(b) ? a : b;
    await page.getByRole("button", { name: pick, exact: true }).click();
    await expect(page.getByText(choice, { exact: true })).toBeHidden();
  }
  await expect(top3).toBeVisible();
}

async function expectTop3(page, heading, names) {
  await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(3);
  for (const [i, name] of names.entries()) await expect(page.getByRole("listitem").nth(i)).toHaveAccessibleName(name);
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
}

test("after a finished Run, reloading shows the same Top 3 and Try again", async ({ page }) => {
  await page.goto("/values-game/");
  await playRun(page, ["Honesty", "Peace", "Growth", "Fun"]);
  await expectTop3(page, "Your top 3", ["1. Honesty", "2. Peace", "3. Growth"]);
  await page.reload();
  await expectTop3(page, "Your last top 3", ["1. Honesty", "2. Peace", "3. Growth"]);
  await expect(page.locator("[data-value]")).toHaveCount(0);
});

const KEY = "values-game:top3";
const savedText = (page) => page.evaluate((key) => localStorage.getItem(key), KEY);

test("reloading mid-Run shows the earlier saved Top 3, no Matchup, and leaves it unchanged", async ({ page }) => {
  await page.goto("/values-game/");
  await playRun(page, ["Trust", "Fun", "Learning", "Family"]);
  const before = await savedText(page);
  await page.getByRole("button", { name: "Try again" }).click();
  for (const value of ["Wisdom", "Courage", "Adventure", "Peace", "Growth"]) await page.getByRole("button", { name: value, exact: true }).click();
  await page.getByRole("button", { name: "Start" }).click();
  await page.locator("[data-choice]").first().click();
  await expect(page.getByText(/^Choice 2 /)).toBeVisible();
  await page.reload();
  await expectTop3(page, "Your last top 3", ["1. Trust", "2. Fun", "3. Learning"]);
  await expect(page.locator("[data-choice]")).toHaveCount(0);
  expect(await savedText(page)).toBe(before);
});

test("reloading mid-Run with nothing saved opens the Shortlist, no Matchup, and saves nothing", async ({ page }) => {
  await page.goto("/values-game/");
  for (const value of ["Wisdom", "Courage", "Adventure", "Peace"]) await page.getByRole("button", { name: value, exact: true }).click();
  await page.getByRole("button", { name: "Start" }).click();
  await page.locator("[data-choice]").first().click();
  await expect(page.getByText(/^Choice 2 /)).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Values game");
  await expect(page.locator('[data-value][aria-pressed="true"]')).toHaveCount(0);
  await expect(page.locator("[data-choice]")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test("Try again from a saved Top 3 opens an empty Shortlist, and finishing that Run replaces the saved Top 3", async ({ page }) => {
  await page.goto("/values-game/");
  await playRun(page, ["Honesty", "Peace", "Growth", "Fun"]);
  await page.reload();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Values game");
  await expect(page.locator("[data-value]").first()).toBeVisible();
  await expect(page.locator('[data-value][aria-pressed="true"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Start" })).toBeDisabled();
  await playRun(page, ["Learning", "Trust", "Courage", "Wisdom", "Family"]);
  await page.reload();
  await expectTop3(page, "Your last top 3", ["1. Learning", "2. Trust", "3. Courage"]);
  // The one key the page writes holds the new Top 3.
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([KEY]);
});

test("a visitor with nothing saved opens on the Shortlist", async ({ page }) => {
  await page.goto("/values-game/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Values game");
  await expect(page.locator("[data-value]").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
});

for (const garbage of ["{not json", JSON.stringify({ values: ["Honesty", "Peace"], ranked: true }), "42"])
  test(`a visitor with garbage saved (${garbage}) opens on the Shortlist`, async ({ page }) => {
    await page.addInitScript(([key, text]) => localStorage.setItem(key, text), [KEY, garbage]);
    await page.goto("/values-game/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Values game");
    await expect(page.locator("[data-value]").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
  });

test("a browser that blocks storage still opens on the Shortlist and finishes a Run", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    });
  });
  await page.goto("/values-game/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Values game");
  await playRun(page, ["Honesty", "Peace", "Growth", "Fun"]);
  await expectTop3(page, "Your top 3", ["1. Honesty", "2. Peace", "3. Growth"]);
});
