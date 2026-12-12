// The Values game page (values-game/): a first Run from the Shortlist to
// a ranked Top 3, the page's own font, and the home page's link to it.
// Each test ends with no console errors and no request outside the
// page's own origin.
const { test, expect } = require("@playwright/test");
const { SIZES } = require("./sizes");
const { guardValuesGame, pickByPreference } = require("./helpers");

test.use({ viewport: SIZES.phone });

guardValuesGame(test);

// A Shortlist, listed in the hidden order this test's chooser prefers:
// it always picks the Value earlier here.
const PREFERENCE = ["Wisdom", "Courage", "Family", "Honesty", "Adventure", "Harmony", "Growth", "Loyalty", "Fun", "Education"];
// The spec's bound for a Shortlist of 10 (its table: 16).
const AT_MOST_FOR_10 = 16;

test("the page is titled Values game and lists the owner's Values, in order", async ({ page }) => {
  await page.goto("/values-game/");
  await expect(page).toHaveTitle("Values game");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Values game");
  await expect(page.getByText("Pick any values that resonate with you.")).toBeVisible();
  const names = await page.locator("[data-value]").allTextContents();
  expect(names.map((n) => n.trim())).toEqual(require("../../values-game/values.js"));
  // A word or short phrase each, once: "Courage", "Civic engagement", "Self-respect".
  for (const name of names) expect(name.trim()).toMatch(/^[A-Z][a-z]+([ -][a-z]+)*$/);
  expect(new Set(names).size).toBe(names.length);
});

test("a full Run: tick a Shortlist, answer every Matchup, see the ranked Top 3", async ({ page }) => {
  await page.goto("/values-game/");
  const start = page.getByRole("button", { name: "Start" });
  await expect(start).toBeDisabled();
  // Tick in an order unlike the preference, and untick one on the way.
  const [firstTick, ...rest] = [...PREFERENCE].reverse();
  await page.getByRole("button", { name: firstTick, exact: true }).click();
  await expect(page.getByText("1 ticked")).toBeVisible();
  await expect(start).toBeDisabled();
  for (const value of rest) await page.getByRole("button", { name: value, exact: true }).click();
  await expect(start).toBeEnabled();
  await page.getByRole("button", { name: "Harmony", exact: true }).click();
  await expect(page.getByRole("button", { name: "Harmony", exact: true })).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Harmony", exact: true }).click();
  await expect(page.getByRole("button", { name: "Wisdom", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("10 ticked")).toBeVisible();
  await start.click();

  const heading = page.getByRole("heading", { name: "Which matters more?", exact: true });
  const progress = page.locator(".progress-fill");
  let choice = 0;
  let lastWidth = -1;
  while (await heading.isVisible()) {
    choice++;
    expect(choice).toBeLessThanOrEqual(AT_MOST_FOR_10);
    await expect(page.getByText(`Choice ${choice} · at most ${AT_MOST_FOR_10}`)).toBeVisible();
    const width = await progress.evaluate((el) => el.getBoundingClientRect().width);
    expect(width).toBeGreaterThan(lastWidth);
    lastWidth = width;
    const cards = page.locator("[data-choice]");
    await expect(cards).toHaveCount(2);
    const [a, b] = (await cards.allTextContents()).map((t) => t.trim());
    expect(PREFERENCE).toContain(a);
    expect(PREFERENCE).toContain(b);
    await page.getByRole("button", { name: await pickByPreference(page, PREFERENCE), exact: true }).click();
    await expect(page.getByText(`Choice ${choice + 1} · at most`).or(page.getByRole("heading", { name: "Your top 3", exact: true }))).toBeVisible();
  }
  expect(choice).toBeGreaterThanOrEqual(PREFERENCE.length - 1);

  await expect(page.getByRole("heading", { name: "Your top 3", exact: true })).toBeVisible();
  const ranks = page.getByRole("listitem");
  await expect(ranks).toHaveCount(3);
  await expect(ranks.nth(0)).toHaveAccessibleName("1. Wisdom");
  await expect(ranks.nth(1)).toHaveAccessibleName("2. Courage");
  await expect(ranks.nth(2)).toHaveAccessibleName("3. Family");
  await expect(ranks.locator(".rank")).toHaveText(["1", "2", "3"]);

  // Try again starts a new Run from an empty Shortlist.
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Values game");
  await expect(page.locator('[data-value][aria-pressed="true"]')).toHaveCount(0);
  await expect(start).toBeDisabled();
});

test("Quicksand is served from the page's own folder", async ({ page }) => {
  const fonts = [];
  page.on("request", (r) => {
    if (r.resourceType() === "font") fonts.push(new URL(r.url()).pathname);
  });
  await page.goto("/values-game/");
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => ["400", "600", "700"].every((w) => document.fonts.check(`${w} 17px Quicksand`)))).toBe(true);
  expect(await page.getByRole("heading", { level: 1 }).evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/^"?Quicksand"?,/);
  expect(fonts.length).toBeGreaterThan(0);
  for (const path of fonts) expect(path).toMatch(/^\/values-game\/fonts\/quicksand-latin-(400|600|700)-normal\.woff2$/);
});

test("the page is light only: a phone set to dark mode still gets the Blush & plum light palette", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/values-game/");
  const [bg, ink, scheme] = await page.evaluate(() => {
    const b = getComputedStyle(document.body);
    return [b.backgroundColor, b.color, getComputedStyle(document.documentElement).colorScheme];
  });
  expect(bg).toBe("rgb(253, 244, 247)");
  expect(ink).toBe("rgb(70, 38, 58)");
  expect(scheme).toBe("light");
});

test("the home page links to the Values game in both of its page lists", async ({ page }) => {
  await page.goto("/index.html");
  const links = page.getByRole("link", { name: "Values game" });
  await expect(links).toHaveCount(2);
  await expect(page.locator("nav").getByRole("link", { name: "Values game" })).toHaveAttribute("href", "values-game/");
  await expect(page.locator("#main_content").getByRole("link", { name: "Values game" })).toHaveAttribute("href", "values-game/");
  await page.locator("#main_content").getByRole("link", { name: "Values game" }).click();
  await expect(page).toHaveURL(/\/values-game\/$/);
  await expect(page).toHaveTitle("Values game");
});

// Starts a Run on the whole PREFERENCE Shortlist: the Matchup shows Choice 1.
async function startLongRun(page) {
  await page.goto("/values-game/");
  for (const value of PREFERENCE) await page.getByRole("button", { name: value, exact: true }).click();
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByText(`Choice 1 · at most ${AT_MOST_FOR_10}`)).toBeVisible();
}

test("a double-click on a Matchup card makes one choice, not two", async ({ page }) => {
  await startLongRun(page);
  await page.locator("[data-choice]").first().dblclick();
  await expect(page.getByText(`Choice 2 · at most ${AT_MOST_FOR_10}`)).toBeVisible();
});

test("holding Enter on a Matchup card makes one choice, not one per repeat", async ({ page }) => {
  await startLongRun(page);
  await expect(page.locator("[data-choice]").first()).toBeFocused();
  // The first keydown, then 5 repeats while the key is held.
  for (let i = 0; i < 6; i++) await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect(page.getByText(`Choice 2 · at most ${AT_MOST_FOR_10}`)).toBeVisible();
});
