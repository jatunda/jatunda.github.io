// The Values game page (values-game/): a Run along the straight path
// (exactly 10 in A lot: Sort, Your 10, Order, Your top 10), the page's own
// font, light only, and the home page's link to it. Each test ends with
// no console errors and no request outside the page's own origin.
const { test, expect } = require("@playwright/test");
const { SIZES } = require("./sizes");
const { guardValuesGame, currentCard, sortCards, tapInTurn } = require("./helpers");

test.use({ viewport: SIZES.phone });

guardValuesGame(test);

const VALUES = require("../../values-game/values.js");
// The 10 this test's visitor cares about a lot, in the list's own order.
const TEN = ["Humor", "Curiosity", "Growth", "Compassion", "Kindness", "Honesty", "Integrity", "Health", "Family", "Love"];
const straight = (v) => (TEN.includes(v) ? "lot" : "some");

const button = (page, name) => page.getByRole("button", { name, exact: true });
const heading = (page, name) => page.getByRole("heading", { level: 1, name, exact: true });

test("a full Run with exactly 10 in A lot ends on Your top 10 in the tapped order; Try again opens a fresh first card", async ({ page }) => {
  await page.goto("/values-game/");
  await expect(page).toHaveTitle("Values game");
  await expect(heading(page, "How much does this matter to you?")).toBeVisible();
  // Every Value is shown once.
  const shown = [];
  for (let k = 0; k < VALUES.length; k++) {
    shown.push(await currentCard(page));
    await sortCards(page, straight, 1);
  }
  expect([...shown].sort()).toEqual([...VALUES].sort());

  // Your 10: the 10, in the list's own order.
  await expect(heading(page, "Your 10")).toBeVisible();
  await expect(page.getByText("Step 3 of 4", { exact: true })).toBeVisible();
  await expect(page.getByText("Take a moment with these. Next you’ll put them in order.", { exact: true })).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveText(TEN);
  await button(page, "Put them in order").click();

  // Order: tap them in, most important first; the tenth is placed after the ninth tap.
  const order = ["Family", "Honesty", "Love", "Health", "Kindness", "Integrity", "Growth", "Compassion", "Humor"];
  await expect(page.getByText("Step 4 of 4", { exact: true })).toBeVisible();
  for (const [k, value] of order.entries()) {
    await expect(heading(page, k === 0 ? "Which matters most?" : `Which comes next? (#${k + 1})`)).toBeVisible();
    await expect(page.getByText(`${k} of 10 placed`, { exact: true })).toBeVisible();
    await tapInTurn(page, [value]);
    if (k < order.length - 1) await expect(page.getByRole("list", { name: "Placed so far" }).getByRole("listitem")).toHaveText(order.slice(0, k + 1).map((v, i) => `${i + 1}${v}`));
  }

  await expect(heading(page, "Your top 10")).toBeVisible();
  const ranked = [...order, "Curiosity"];
  const items = page.getByRole("list", { name: "Your top 10" }).getByRole("listitem");
  await expect(items).toHaveText(ranked.map((v, i) => `${i + 1}${v}`));
  for (const [i, v] of ranked.entries()) await expect(items.nth(i)).toHaveAccessibleName(`${i + 1}. ${v}`);

  await button(page, "Try again").click();
  await expect(heading(page, "How much does this matter to you?")).toBeVisible();
  await expect(page.getByText("1 of 72", { exact: true })).toBeVisible();
  await expect(page.locator(".foot").getByRole("button").first()).toBeDisabled();
});

test("the page opens on the Sort's first card: the old flow's Shortlist and Matchups are gone", async ({ page }) => {
  await page.goto("/values-game/");
  await expect(heading(page, "How much does this matter to you?")).toBeVisible();
  await expect(page.getByText("1 of 72", { exact: true })).toBeVisible();
  await expect(page.getByText("Pick any values that resonate with you.")).toHaveCount(0);
  await expect(button(page, "Start")).toHaveCount(0);
  // One card on top; the 72 are not laid out as tiles.
  await expect(page.locator('[data-card="top"]')).toHaveCount(1);
  await expect(page.getByRole("button")).toHaveText(["A little", "Some", "A lot", "Undo"]);
});

test("Quicksand is served from the page's own folder", async ({ page }) => {
  const fonts = [];
  page.on("request", (r) => {
    if (r.resourceType() === "font") fonts.push(new URL(r.url()).pathname);
  });
  await page.goto("/values-game/");
  // The first card shows no 400 text: load each weight, as a later screen would.
  await page.evaluate(() => Promise.all(["400", "600", "700"].map((w) => document.fonts.load(`${w} 17px Quicksand`))));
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

test("the words describing the game match the flow: sort your values and find your top 10", async ({ page }) => {
  await page.goto("/index.html");
  const item = page.locator("#main_content li").filter({ has: page.getByRole("link", { name: "Values game" }) });
  await expect(item).toHaveText("Values game - sort your personal values and find your top 10");
  await expect(page.locator("body")).not.toContainText("two at a time");
  await page.goto("/values-game/");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", "Sort your personal values and find your top 10.");
});
