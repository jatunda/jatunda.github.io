// The Values game's layout and accessibility (values-game/, ticket 05):
// every screen fits a phone and a desktop window, with no sideways scroll
// and tap targets of 44px or more; long Values fit their card; a whole Run
// works with the keyboard alone; axe finds nothing on any screen; and the
// page makes no outside request and writes only its one storage key; a
// finished Shortlist of exactly 3 comes back unranked after a reload. Each
// test ends with no console errors and no request outside the page's own
// origin (every one is aborted and counted).
const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const { SIZES, label } = require("./sizes");
const { VALUES_GAME_KEY: KEY, guardValuesGame, pickByPreference } = require("./helpers");

// The content column's maximum width, 40rem at the page's 16px root.
const COLUMN_MAX = 640;
// The phone and desktop sizes every screen is checked at.
const PHONE = SIZES.phoneSmall;
const DESKTOP = SIZES.desktop;

const seen = guardValuesGame(test);

const button = (page, name) => page.getByRole("button", { name, exact: true });
const matchupHeading = (page) => page.getByRole("heading", { name: "Which matters more?", exact: true });
const top3Heading = (page) => page.getByRole("heading", { name: "Your top 3", exact: true });

// Answers every Matchup by preference (best first), with the mouse.
async function answerAll(page, preference) {
  await expect(matchupHeading(page).or(top3Heading(page))).toBeVisible();
  while (await matchupHeading(page).isVisible()) {
    const choice = await page.getByText(/^Choice \d+/).textContent();
    await button(page, await pickByPreference(page, preference)).click();
    await expect(page.getByText(choice, { exact: true })).toBeHidden();
  }
  await expect(top3Heading(page)).toBeVisible();
}

async function tickAndStart(page, values) {
  for (const value of values) await button(page, value).click();
  await button(page, "Start").click();
}

// Every screen of the page, each reached from a fresh page: its name, and
// how to get there.
const SCREENS = {
  "Shortlist": async () => {},
  "Shortlist, some ticked": async (page) => {
    for (const value of ["Honesty", "Responsibility"]) await button(page, value).click();
  },
  "Strong pass": async (page) => {
    await tickAndStart(page, ["Wisdom", "Courage", "Family", "Honesty", "Adventure", "Harmony", "Growth", "Loyalty", "Fun", "Education", "Humor", "Kindness"]);
    await button(page, "Honesty").click();
  },
  "Matchup": async (page) => {
    await tickAndStart(page, ["Honesty", "Responsibility", "Harmony", "Fun"]);
    await expect(matchupHeading(page)).toBeVisible();
  },
  "Top 3": async (page) => {
    await tickAndStart(page, ["Honesty", "Responsibility", "Harmony", "Fun"]);
    await answerAll(page, ["Responsibility", "Honesty", "Harmony", "Fun"]);
  },
  "Top 3, unranked": async (page) => {
    await tickAndStart(page, ["Honesty", "Responsibility", "Harmony"]);
    await expect(top3Heading(page)).toBeVisible();
  },
  "Your last top 3": async (page) => {
    await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ values: ["Responsibility", "Honesty", "Harmony"], ranked: true })), KEY);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Your last top 3", exact: true })).toBeVisible();
  },
};

for (const size of [PHONE, DESKTOP])
  for (const [screen, reach] of Object.entries(SCREENS))
    test(`${screen} at ${label(size)}: no sideways scroll, every control at least 44px`, async ({ page }) => {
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
    });

for (const [screen, reach] of Object.entries(SCREENS))
  test(`${screen} at ${label(DESKTOP)}: the content column is centred and no wider than its maximum`, async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto("/values-game/");
    await reach(page);
    // The column, and the Shortlist's Start bar contents, which line up with it.
    for (const selector of ["main", ".start-bar-inner"]) {
      if ((await page.locator(selector).count()) === 0) continue;
      const box = await page.locator(selector).boundingBox();
      expect(box.width, selector).toBeLessThanOrEqual(COLUMN_MAX);
      expect(box.width, selector).toBeGreaterThan(COLUMN_MAX / 2);
      expect(Math.abs(box.x + box.width / 2 - DESKTOP.width / 2), `${selector} centred`).toBeLessThanOrEqual(1);
    }
    // Every visible thing inside the column stays in it (but the Start
    // bar's ground, which runs the window's width by design).
    const column = await page.locator("main").boundingBox();
    const outsideColumn = await page.locator("main *:not(.start-bar)").evaluateAll(
      (els, [left, right]) => els.map((el) => [el.className || el.tagName, el.getBoundingClientRect()]).filter(([, r]) => r.width > 0 && (r.left < left - 0.5 || r.right > right + 0.5)).map(([n]) => n),
      [column.x, column.x + column.width],
    );
    expect(outsideColumn).toEqual([]);
  });

// The number of lines a Value's text takes in its box: more than 1 means
// the word broke mid-word.
const linesOf = (locator) =>
  locator.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
  });

// Every box a Value is drawn in, and whether its text stays inside it.
async function expectFits(page, value) {
  const shown = page.locator(".value", { hasText: value });
  await expect(shown.first()).toBeVisible();
  for (const one of await shown.all()) {
    expect(await linesOf(one), `${value} on one line`).toBe(1);
    const overflows = await one.evaluate((el) => {
      const box = el.parentElement.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(el);
      const text = range.getBoundingClientRect();
      return text.left < box.left || text.right > box.right;
    });
    expect(overflows, `${value} inside its box`).toBe(false);
  }
}

// Places where a Value's text wraps inside a word (between two letters,
// not at a space or a hyphen): none, or the word reads broken.
const midWordBreaks = (locator) =>
  locator.evaluate((el) => {
    const text = el.firstChild && el.firstChild.nodeType === 3 ? el.firstChild : null;
    if (!text) return [];
    const top = (i) => {
      const r = document.createRange();
      r.setStart(text, i);
      r.setEnd(text, i + 1);
      return Math.round(r.getBoundingClientRect().top);
    };
    const s = text.data, breaks = [];
    for (let i = 1; i < s.length; i++)
      if (/[A-Za-z]/.test(s[i - 1]) && /[A-Za-z]/.test(s[i]) && top(i) > top(i - 1)) breaks.push(`${s.slice(0, i)}|${s.slice(i)}`);
    return breaks;
  });

test(`every Value wraps only between words, on its tile and its Matchup card, at ${label(SIZES.phoneSmall)}`, async ({ page }) => {
  const VALUES = require("../../values-game/values.js");
  await page.setViewportSize(SIZES.phoneSmall);
  await page.goto("/values-game/");
  const broken = [];
  for (const value of VALUES)
    for (const b of await midWordBreaks(page.locator(`[data-value="${value}"] .value`))) broken.push(`tile ${b}`);
  // Every Value plays at least one Matchup in a Run of the whole list.
  for (const value of VALUES) await page.getByRole("button", { name: value, exact: true }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  // A Shortlist of 12 or more has a Strong pass first: pick them all.
  for (const value of VALUES) await page.getByRole("button", { name: value, exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const carded = new Set();
  while (await page.locator("[data-choice]").count()) {
    for (const card of await page.locator("[data-choice] .value").all()) {
      carded.add((await card.textContent()).trim());
      for (const b of await midWordBreaks(card)) broken.push(`card ${b}`);
    }
    const choice = await page.getByText(/^Choice \d+/).textContent();
    await page.locator("[data-choice]").first().click();
    if (await page.locator("[data-choice]").count()) await expect(page.getByText(choice, { exact: true })).toBeHidden();
  }
  expect(carded.size).toBe(VALUES.length);
  expect(broken).toEqual([]);
});

test.describe(`a long Value at ${label(SIZES.phoneSmall)}`, () => {
  const LONG = "Responsibility";
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(SIZES.phoneSmall);
    await page.goto("/values-game/");
  });

  test("fits its Shortlist tile without breaking mid-word", async ({ page }) => {
    await expectFits(page, LONG);
    await button(page, LONG).click();
    await expectFits(page, LONG);
  });

  test("fits its Matchup card without breaking mid-word", async ({ page }) => {
    await tickAndStart(page, [LONG, "Honesty", "Harmony", "Fun"]);
    const preference = [LONG, "Honesty", "Harmony", "Fun"];
    // The long Value always wins, so it is in a Matchup in each round.
    await expect(matchupHeading(page)).toBeVisible();
    let shown = 0;
    while (await matchupHeading(page).isVisible()) {
      if ((await page.locator("[data-choice]", { hasText: LONG }).count()) > 0) {
        shown++;
        await expectFits(page, LONG);
      }
      const choice = await page.getByText(/^Choice \d+/).textContent();
      await button(page, await pickByPreference(page, preference)).click();
      await expect(page.getByText(choice, { exact: true })).toBeHidden();
    }
    expect(shown).toBeGreaterThan(0);
  });

  test("fits its Top 3 card without breaking mid-word", async ({ page }) => {
    await tickAndStart(page, [LONG, "Honesty", "Harmony"]);
    await expectFits(page, LONG);
  });
});

// The focused element's text, trimmed ("" for none).
const focused = (page) => page.evaluate(() => (document.activeElement && document.activeElement !== document.body ? document.activeElement.textContent.trim() : ""));

// Presses Tab until the button named name has focus (at most limit times).
async function tabTo(page, name, limit = 80) {
  for (let i = 0; i < limit; i++) {
    if ((await focused(page)) === name) return;
    await page.keyboard.press("Tab");
  }
  throw new Error(`Tab never reached ${name}`);
}

for (const size of [SIZES.phone, DESKTOP])
  test(`Tab through the Shortlist at ${label(size)}: each focused tile is fully above the Start bar`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto("/values-game/");
    const tiles = await page.locator("[data-value]").count();
    expect(tiles).toBeGreaterThan(0);
    const hidden = [];
    for (let i = 0; i < tiles; i++) {
      await page.keyboard.press("Tab");
      const [name, top, bottom, barTop] = await page.evaluate(() => {
        const tile = document.activeElement.getBoundingClientRect();
        return [document.activeElement.dataset.value, tile.top, tile.bottom, document.querySelector(".start-bar").getBoundingClientRect().top];
      });
      expect(name, `Tab ${i + 1} reaches a tile`).toBeTruthy();
      if (top < 0 || bottom > barTop) hidden.push(`${name}: ${top}..${bottom}, bar at ${barTop}`);
    }
    expect(hidden).toEqual([]);
  });

test(`a taller Start bar (large text) still lets the last tile scroll clear of it at ${label(SIZES.phoneSmall)}`, async ({ page }) => {
  await page.setViewportSize(SIZES.phoneSmall);
  await page.goto("/values-game/");
  // Large text makes the bar taller than any fixed room at the foot.
  await page.addStyleTag({ content: ".start-bar, .start-bar * { font-size: 40px; }" });
  const barHeight = await page.evaluate(() => document.querySelector(".start-bar").getBoundingClientRect().height);
  expect(barHeight, "the bar is taller than the page's 150px of fixed foot room").toBeGreaterThan(150);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const [bottom, barTop] = await page.evaluate(() => {
    const tiles = document.querySelectorAll("[data-value]");
    return [tiles[tiles.length - 1].getBoundingClientRect().bottom, document.querySelector(".start-bar").getBoundingClientRect().top];
  });
  expect(bottom).toBeLessThanOrEqual(barTop);
});

test(`a whole Run, then Try again, with the keyboard alone at ${label(PHONE)}`, async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto("/values-game/");
  const preference = ["Wisdom", "Courage", "Family", "Honesty", "Adventure", "Harmony"];
  // Tick with Space, and untick and tick one again with Enter.
  for (const value of preference) {
    await tabTo(page, value);
    await page.keyboard.press("Space");
    await expect(button(page, value)).toHaveAttribute("aria-pressed", "true");
  }
  await page.keyboard.press("Enter");
  await expect(button(page, "Harmony")).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Enter");
  await expect(page.getByText("6 ticked", { exact: true })).toBeVisible();
  await tabTo(page, "Start");
  await page.keyboard.press("Enter");

  // Each Matchup opens with focus on its first card: Enter picks it, or
  // Tab moves to the other.
  await expect(matchupHeading(page)).toBeVisible();
  let choices = 0;
  while (await matchupHeading(page).isVisible()) {
    choices++;
    const [first, second] = (await page.locator("[data-choice]").allTextContents()).map((t) => t.trim());
    expect(await focused(page), `Choice ${choices} opens on its first card`).toBe(first);
    const pick = await pickByPreference(page, preference);
    if (pick === second) await page.keyboard.press("Tab");
    expect(await focused(page)).toBe(pick);
    await page.keyboard.press("Enter");
    await expect(page.getByText(`Choice ${choices} ·`)).toBeHidden();
  }
  expect(choices).toBeGreaterThanOrEqual(preference.length - 1);
  // A new screen opens with focus on its heading, so a screen reader says
  // where it is, and Tab goes on from there.
  await expect(top3Heading(page)).toBeFocused();
  await expect(page.getByRole("listitem")).toHaveText(["1Wisdom", "2Courage", "3Family"]);

  // Try again, and the next Run starts from the keyboard too.
  await tabTo(page, "Try again", 10);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Values game");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(page.locator('[data-value][aria-pressed="true"]')).toHaveCount(0);
  for (const value of ["Loyalty", "Fun", "Harmony"]) {
    await tabTo(page, value);
    await page.keyboard.press("Space");
  }
  await tabTo(page, "Start");
  await page.keyboard.press("Enter");
  await expect(top3Heading(page)).toBeFocused();
});

// Light only, but a phone set to dark mode must still pass.
for (const colorScheme of ["light", "dark"])
  for (const [screen, reach] of Object.entries(SCREENS))
    test(`${screen}, ${colorScheme}: axe finds no violations`, async ({ page }) => {
      await page.setViewportSize(PHONE);
      await page.emulateMedia({ colorScheme });
      await page.goto("/values-game/");
      await reach(page);
      await page.evaluate(() => document.fonts.ready);
      const results = await new AxeBuilder({ page }).setLegacyMode().analyze();
      expect(results.violations.map((v) => [v.id, v.impact, v.nodes.map((n) => n.target.join(" "))])).toEqual([]);
    });

test("tick boxes, Matchup cards and the Top 3 are labelled for screen readers", async ({ page }) => {
  await page.goto("/values-game/");
  // Each tick box is a toggle named by its Value, saying whether it's ticked.
  const tile = button(page, "Honesty");
  await expect(tile).toHaveAttribute("aria-pressed", "false");
  await tile.click();
  await expect(tile).toHaveAttribute("aria-pressed", "true");
  // The Matchup's two cards are named by their Values, in a group named
  // by the question.
  await tickAndStart(page, ["Responsibility", "Harmony", "Fun"]);
  const group = page.getByRole("group", { name: "Which matters more?", exact: true });
  await expect(group.locator("[data-choice]")).toHaveCount(2);
  const names = (await page.locator("[data-choice]").allTextContents()).map((t) => t.trim());
  for (const name of names) await expect(group.getByRole("button", { name, exact: true })).toBeVisible();
  // The ranked Top 3: a list named by its heading, each item its rank and Value.
  await answerAll(page, ["Responsibility", "Honesty", "Harmony", "Fun"]);
  const list = page.getByRole("list", { name: "Your top 3", exact: true });
  await expect(list.getByRole("listitem")).toHaveCount(3);
  await expect(list.getByRole("listitem").nth(0)).toHaveAccessibleName("1. Responsibility");
  await expect(list.getByRole("listitem").nth(1)).toHaveAccessibleName("2. Honesty");
  await expect(list.getByRole("listitem").nth(2)).toHaveAccessibleName("3. Harmony");
});

// Everything the page could have stored in this browser, by kind.
const storedByPage = (page) =>
  page.evaluate(async () => ({
    localStorage: Object.keys(localStorage),
    sessionStorage: Object.keys(sessionStorage),
    cookies: document.cookie,
    indexedDB: (await indexedDB.databases()).map((db) => db.name),
    caches: await caches.keys(),
  }));

test("a whole Run makes no request outside the page's own origin and stores only the saved Top 3", async ({ page }) => {
  const requests = [];
  page.on("request", (r) => requests.push(r.url()));
  await page.goto("/values-game/");
  await tickAndStart(page, ["Honesty", "Harmony", "Fun", "Loyalty", "Wisdom"]);
  await answerAll(page, ["Wisdom", "Loyalty", "Honesty", "Harmony", "Fun"]);
  await page.getByRole("button", { name: "Try again" }).click();
  await page.evaluate(() => document.fonts.ready);
  // Every outside request is aborted and counted (beforeEach): none.
  expect(seen.outside).toHaveLength(0);
  expect(requests.length).toBeGreaterThan(0);
  for (const url of requests) expect(new URL(url).origin).toBe(new URL(page.url()).origin);
  expect(await storedByPage(page)).toEqual({ localStorage: [KEY], sessionStorage: [], cookies: "", indexedDB: [], caches: [] });
});

test("a Shortlist of exactly 3, finished, then a reload shows Your last top 3 unranked", async ({ page }) => {
  await page.goto("/values-game/");
  await tickAndStart(page, ["Loyalty", "Honesty", "Family"]);
  await expect(top3Heading(page)).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Your last top 3", exact: true })).toBeVisible();
  const items = page.getByRole("list", { name: "Your last top 3", exact: true }).getByRole("listitem");
  await expect(items).toHaveCount(3);
  expect((await items.allTextContents()).map((t) => t.trim()).sort()).toEqual(["Family", "Honesty", "Loyalty"]);
  await expect(page.locator(".rank")).toHaveCount(0);
  await expect(page.getByText("You picked exactly 3, so they aren't ranked.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});
