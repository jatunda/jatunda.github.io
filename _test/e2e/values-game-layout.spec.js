// The Values game's layout basics (values-game/): every screen fits a
// phone and a desktop window, with no sideways scroll, every control at
// least 44px, and the content column centred, with the fixed foot's
// contents lined up with it. Each test ends with no console errors and no
// request outside the page's own origin.
const { test, expect } = require("@playwright/test");
const { SIZES, label } = require("./sizes");
const { guardValuesGame, sortCards } = require("./helpers");

// The content column's maximum width, 40rem at the page's 16px root.
const COLUMN_MAX = 640;

guardValuesGame(test);

const TEN = ["Humor", "Curiosity", "Growth", "Compassion", "Kindness", "Honesty", "Integrity", "Health", "Family", "Love"];
const button = (page, name) => page.getByRole("button", { name, exact: true });
const heading = (page, name) => page.getByRole("heading", { level: 1, name, exact: true });

// Every screen of a Run, each reached from a fresh page: its name, and how to get there.
const SCREENS = {
  "Sort": async () => {},
  "Narrow it to 10": async (page) => {
    await sortCards(page, () => "lot");
    await expect(heading(page, "Narrow it to 10")).toBeVisible();
  },
  "Narrow it to 10 at 10": async (page) => {
    const twelve = TEN.concat("Fun", "Wisdom");
    await sortCards(page, (v) => (twelve.includes(v) ? "lot" : "some"));
    await button(page, "Fun").click();
    await button(page, "Wisdom").click();
    await expect(page.getByText("Your 10", { exact: true })).toBeVisible();
  },
  "Make it 10": async (page) => {
    // 3 in A lot, the rest in A little: all three groups, 72 tiles.
    await sortCards(page, (v) => (TEN.slice(0, 3).includes(v) ? "lot" : "little"));
    await expect(heading(page, "Make it 10")).toBeVisible();
  },
  "Your 10": async (page) => {
    await sortCards(page, (v) => (TEN.includes(v) ? "lot" : "some"));
    await expect(heading(page, "Your 10")).toBeVisible();
  },
  "Order": async (page) => {
    await sortCards(page, (v) => (TEN.includes(v) ? "lot" : "some"));
    await button(page, "Put them in order").click();
    for (const v of TEN.slice(0, 3)) await button(page, v).click();
    await expect(heading(page, "Which comes next? (#4)")).toBeVisible();
  },
  "Your top 10": async (page) => {
    await sortCards(page, (v) => (TEN.includes(v) ? "lot" : "some"));
    await button(page, "Put them in order").click();
    for (const v of TEN.slice(0, 9)) await button(page, v).click();
    await expect(heading(page, "Your top 10")).toBeVisible();
  },
};

for (const size of [SIZES.phoneSmall, SIZES.desktop])
  for (const [screen, reach] of Object.entries(SCREENS))
    test(`${screen} at ${label(size)}: no sideways scroll, every control at least 44px, the column centred`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto("/values-game/");
      await reach(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);
      const boxes = await page.getByRole("button").evaluateAll((els) => els.map((el) => [el.textContent.trim(), el.getBoundingClientRect().width, el.getBoundingClientRect().height]));
      expect(boxes.length).toBeGreaterThan(0);
      for (const [name, w, h] of boxes) {
        expect(w, `${name} width`).toBeGreaterThanOrEqual(44);
        expect(h, `${name} height`).toBeGreaterThanOrEqual(44);
      }
      // The column, and the foot's contents, which line up with it.
      for (const selector of ["main", ".foot-inner"]) {
        const box = await page.locator(selector).boundingBox();
        expect(box.width, selector).toBeLessThanOrEqual(Math.min(COLUMN_MAX, size.width));
        expect(box.width, selector).toBeGreaterThan(Math.min(COLUMN_MAX, size.width) * 0.8);
        expect(Math.abs(box.x + box.width / 2 - size.width / 2), `${selector} centred`).toBeLessThanOrEqual(1);
      }
    });

test(`a new screen opens at the top, its step label in view: Back from the foot of Your top 10 at ${label(SIZES.landscapeSmall)}, where it scrolls`, async ({ page }) => {
  await page.setViewportSize(SIZES.landscapeSmall);
  await page.goto("/values-game/");
  await sortCards(page, (v) => (TEN.includes(v) ? "lot" : "some"));
  await button(page, "Put them in order").click();
  for (const v of TEN.slice(0, 9)) await button(page, v).click();
  await expect(heading(page, "Your top 10")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await button(page, "Back").click();
  await expect(heading(page, "Which comes next? (#9)")).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
