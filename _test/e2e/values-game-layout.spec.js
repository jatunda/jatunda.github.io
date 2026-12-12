// The Values game's layout and accessibility basics (values-game/): every
// screen fits a phone and a desktop window, with no sideways scroll, every
// control at least 44px, the content column centred, the fixed foot's
// contents lined up with it and the foot in view scrolled to the top and
// the bottom, and axe finding nothing in light or dark mode; the Top 10
// fits above the foot in every window at least 480px tall. Each test ends
// with no console errors and no request outside the page's own origin.
const { test, expect } = require("@playwright/test");
const { SIZES, label } = require("./sizes");
const { guardValuesGame, sortCards, tapInTurn, motionSettled, checkAxe } = require("./helpers");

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
  "Make it 10 at 10": async (page) => {
    // 7 in A lot and 5 in Some: 7 picked, then 3 more.
    await sortCards(page, (v) => (TEN.slice(0, 7).includes(v) ? "lot" : ["Fun", "Wisdom", "Courage", "Beauty", "Loyalty"].includes(v) ? "some" : "little"));
    await expect(heading(page, "Make it 10")).toBeVisible();
    await tapInTurn(page, ["Fun", "Wisdom", "Courage"]);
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
    await tapInTurn(page, TEN.slice(0, 3));
    await expect(heading(page, "Which comes next? (#4)")).toBeVisible();
  },
  "Your top 10": async (page) => {
    await sortCards(page, (v) => (TEN.includes(v) ? "lot" : "some"));
    await button(page, "Put them in order").click();
    await tapInTurn(page, TEN.slice(0, 9));
    await expect(heading(page, "Your top 10")).toBeVisible();
  },
  "Your last top 10": async (page) => {
    await page.evaluate((t) => localStorage.setItem("values-game:top10", t), JSON.stringify(TEN));
    await page.reload();
    await expect(heading(page, "Your last top 10")).toBeVisible();
  },
};

for (const size of [SIZES.phoneSmall, SIZES.desktop])
  for (const [screen, reach] of Object.entries(SCREENS))
    test(`${screen} at ${label(size)}: no sideways scroll, every control at least 44px, the column centred, the foot in view, axe finds nothing`, async ({ page }) => {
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
      // The foot sits at the window's foot, scrolled to the top and to the
      // bottom; at the bottom the screen's last part ends above it.
      await motionSettled(page);
      for (const end of ["top", "bottom"]) {
        await page.evaluate((e) => window.scrollTo(0, e === "top" ? 0 : document.documentElement.scrollHeight), end);
        const at = await page.evaluate(() => ({
          foot: document.querySelector(".foot").getBoundingClientRect(),
          last: [...document.querySelector("main").children].filter((n) => !n.classList.contains("foot")).pop().getBoundingClientRect().bottom,
        }));
        expect(at.foot.bottom, `foot, scrolled to the ${end}`).toBe(size.height);
        expect(at.foot.top, `foot, scrolled to the ${end}`).toBeGreaterThan(size.height / 3);
        if (end === "bottom") expect(at.last, "the screen's last part, scrolled to the bottom").toBeLessThanOrEqual(at.foot.top);
      }
      // axe, in light mode and in dark (the page stays light).
      for (const colorScheme of ["light", "dark"]) {
        await page.emulateMedia({ colorScheme });
        await checkAxe(page);
      }
    });

test(`a new screen opens at the top, its step label in view: Back from the foot of Your top 10 at ${label(SIZES.landscapeSmall)}, where it scrolls`, async ({ page }) => {
  await page.setViewportSize(SIZES.landscapeSmall);
  await page.goto("/values-game/");
  await sortCards(page, (v) => (TEN.includes(v) ? "lot" : "some"));
  await button(page, "Put them in order").click();
  await tapInTurn(page, TEN.slice(0, 9));
  await expect(heading(page, "Your top 10")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await button(page, "Back").click();
  await expect(heading(page, "Which comes next? (#9)")).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

// The Top 10's rows are its longest Values, so the widest rows: a
// returning visitor's saved Top 10 opens on the same screen as a Run's.
const LONGEST = ["Career excellence", "Civic engagement", "Social connection", "Self-expression", "Self-discipline", "Self-awareness", "Responsibility", "Nonconformity", "Inclusiveness", "Contribution"];
const FITS = [SIZES.phoneSmall, SIZES.phoneNarrow, SIZES.phoneShort, SIZES.phone, SIZES.phoneTall, SIZES.tablet, SIZES.laptopShort, SIZES.laptop, SIZES.laptopTall, SIZES.desktop];
const SCROLLS = Object.values(SIZES).filter((s) => !FITS.includes(s));

// Where the Top 10's heading and last row are, and the foot's top and
// bottom, in the window.
const top10Boxes = (page) =>
  page.evaluate(() => ({
    heading: document.querySelector("h1").getBoundingClientRect().top,
    last: document.querySelector(".top10 li:last-child").getBoundingClientRect().bottom,
    footTop: document.querySelector(".foot").getBoundingClientRect().top,
    footBottom: document.querySelector(".foot").getBoundingClientRect().bottom,
    scrolls: document.documentElement.scrollHeight > innerHeight,
  }));

test("the Top 10's heading and all 10 rows fit above the foot without scrolling in every window at least 480px tall; shorter ones scroll, the foot fixed", async ({ page }) => {
  await page.addInitScript((t) => localStorage.setItem("values-game:top10", t), JSON.stringify(LONGEST));
  await page.goto("/values-game/");
  await expect(heading(page, "Your last top 10")).toBeVisible();
  for (const size of FITS) {
    await page.setViewportSize(size);
    const at = await top10Boxes(page);
    expect(at.heading, label(size)).toBeGreaterThanOrEqual(0);
    expect(at.last, label(size)).toBeLessThanOrEqual(at.footTop);
    expect(at.scrolls, `${label(size)} scrolls`).toBe(false);
  }
  for (const size of SCROLLS) {
    await page.setViewportSize(size);
    expect((await top10Boxes(page)).scrolls, `${label(size)} scrolls`).toBe(true);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const at = await top10Boxes(page);
    expect(at.footBottom, label(size)).toBe(size.height);
    expect(at.last, `${label(size)}: the last row clear of the foot, scrolled down`).toBeLessThanOrEqual(at.footTop);
    await page.evaluate(() => window.scrollTo(0, 0));
  }
});
