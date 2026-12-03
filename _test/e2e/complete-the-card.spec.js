const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const { WORDS, parse, givenCards, names, readStats, hintButton, revealButton, chooseDrill, pageScrolls } = require("./helpers");

const ATTRIBUTES = ["number", "shape", "color", "shading"];
// The key for attribute row r, Value v: one keyboard row per attribute.
const valueKey = (r, v) => ["123", "qwe", "asd", "zxc"][r][v];

const valuesGroup = (page) => page.getByRole("group", { name: "Completing card" });
const row = (page, attribute) => valuesGroup(page).getByRole("group", { name: attribute });
const valueButton = (page, r, v) => row(page, ATTRIBUTES[r]).getByRole("button", { name: WORDS[r][v], exact: true });

// Opens Complete the Card and works out the answer from the given cards' names.
async function open(page, seed) {
  await page.goto(`/set_trainer.html?seed=${seed}`);
  await chooseDrill(page, "Complete the Card");
  await expect(givenCards(page)).toHaveCount(2);
  const [a, b] = (await names(givenCards(page))).map(parse);
  const answer = a.map((v, i) => (6 - v - b[i]) % 3);
  return { a, b, answer };
}

test("two given cards and four rows of three Values, each a named button showing a symbol; no Levels, no Spread", async ({ page }) => {
  await open(page, "c1");
  await expect(page.getByRole("group", { name: "Level" })).toBeHidden();
  await expect(page.getByRole("group", { name: "Spread" }).getByRole("button")).toHaveCount(0);
  for (const [r, attribute] of ATTRIBUTES.entries()) {
    const buttons = row(page, attribute).getByRole("button");
    await expect(buttons).toHaveCount(3);
    for (const [v, word] of WORDS[r].entries()) {
      const btn = buttons.nth(v);
      await expect(btn).toHaveAccessibleName(word);
      // The picture replaces the visible word: one hidden SVG, no text.
      await expect(btn.locator("svg")).toHaveCount(1);
      await expect(btn.locator("svg")).toHaveAttribute("aria-hidden", "true");
      await expect(btn).toHaveText("");
    }
  }
});

test("a wrong Value explains the rule in plain English; keep picking until the row is right, then the card is drawn", async ({ page }) => {
  const { a, b, answer } = await open(page, "c2");
  const r = 2; // color
  const wrong = (answer[r] + 1) % 3;
  await valueButton(page, r, wrong).click();

  const [x, y, z] = [a[r], b[r], answer[r]].map((v) => WORDS[r][v]);
  // Plain English, and the right Value is never named.
  const message = x === y
    ? "Not that one: both cards have the same color, so the third card does too."
    : `Not that one: ${x} and ${y} are different, so the third card is the other color.`;
  await expect(page.getByRole("status")).toHaveText(message);
  if (x !== y) await expect(page.getByRole("status")).not.toContainText(z);
  await expect(page.getByRole("button", { name: /Next/ })).toBeDisabled();

  // Still in play: the right Value now counts for that row.
  await valueButton(page, r, answer[r]).click();
  await expect(valueButton(page, r, answer[r])).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("status")).toHaveText(`Right: color ${z}.`);
  for (const i of [0, 1, 3]) await valueButton(page, i, answer[i]).click();
  await expect(page.getByRole("status")).toHaveText("Set!");

  const card = WORDS.map((w, i) => w[answer[i]]);
  const name = `${card[0]} ${card[2]} ${card[3]} ${card[1]}${card[0] === "1" ? "" : "s"}`;
  await expect(page.getByRole("group", { name: "Given cards" }).getByRole("img", { name })).toBeVisible();
  // A wrong pick means it wasn't a first try.
  expect(await readStats(page)).toMatchObject({ Attempted: "1", "First try": "0%", Streak: "0" });
});

test("Values are on keys; Reveal answer fills in the answer and counts in the stats", async ({ page }) => {
  const { answer } = await open(page, "c3");
  for (let r = 0; r < 4; r++) await page.keyboard.press(valueKey(r, answer[r]));
  await expect(page.getByRole("status")).toHaveText("Set!");
  expect(await readStats(page)).toMatchObject({ Attempted: "1", "First try": "100%", Streak: "1" });

  // Esc gave focus back to the Stats button, where Enter is the button's own.
  await page.getByRole("button", { name: /^Next/ }).click();
  await expect(valueButton(page, 0, 0)).toHaveAttribute("aria-pressed", "false");
  const next = await open(page, "c3"); // reload, fresh sitting
  await valueButton(page, 0, next.answer[0]).click();
  await hintButton(page).click();
  await hintButton(page).click();
  await revealButton(page).click();
  await expect(page.getByRole("status")).toContainText("Here is the completing card: ");
  for (let r = 0; r < 4; r++) {
    await expect(valueButton(page, r, next.answer[r])).toHaveClass(/correct|revealed/);
  }
  await expect(page.getByRole("group", { name: "Given cards" }).getByRole("img")).toHaveCount(3);
  expect(await readStats(page)).toMatchObject({ Attempted: "1", "First try": "0%" });
  // Values can't be picked once the Puzzle is over.
  await page.keyboard.press(valueKey(1, (next.answer[1] + 1) % 3));
  await expect(page.getByRole("status")).toContainText("Here is the completing card: ");
});

// "It has 3 symbols.", "It is an oval.", "It is purple." for attribute row r.
function hintText(r, v) {
  const w = WORDS[r][v];
  if (r === 0) return `It has ${w} symbol${w === "1" ? "" : "s"}.`;
  if (r === 1) return `It is ${w === "oval" ? "an" : "a"} ${w}.`;
  return `It is ${w}.`;
}

test("each Hint fills in the next row and says it; with one row left the button is Reveal answer", async ({ page }) => {
  const { answer } = await open(page, "c5");
  for (let r = 0; r < 3; r++) {
    await hintButton(page).click();
    await expect(valueButton(page, r, answer[r])).toHaveClass(/revealed/);
    await expect(page.getByRole("status")).toHaveText(hintText(r, answer[r]));
    // A Hinted row is done: its other Values are out of play.
    await expect(valueButton(page, r, (answer[r] + 1) % 3)).toBeDisabled();
  }
  await expect(hintButton(page)).toHaveCount(0);
  await revealButton(page).click();
  await expect(page.getByRole("status")).toContainText("Here is the completing card: ");
  await expect(valueButton(page, 3, answer[3])).toHaveClass(/revealed/);
  expect(await readStats(page)).toMatchObject({ Attempted: "1", "First try": "0%", Streak: "0" });
});

test("a Hinted solve is solved, but not first-try", async ({ page }) => {
  const { answer } = await open(page, "c6");
  await hintButton(page).click();
  // Rows picked right count too: with one row left, the button is Reveal answer.
  for (const r of [1, 2]) await valueButton(page, r, answer[r]).click();
  await expect(revealButton(page)).toBeVisible();
  await valueButton(page, 3, answer[3]).click();
  await expect(page.getByRole("status")).toHaveText("Set!");
  expect(await readStats(page)).toMatchObject({ Attempted: "1", "First try": "0%", Streak: "0", "Avg time": expect.stringMatching(/ s$/) });
});

test("axe: no serious or critical violations, including after a wrong Value", async ({ page }) => {
  const { answer } = await open(page, "c4");
  const scan = async () => {
    const results = await new AxeBuilder({ page }).analyze();
    const bad = results.violations.filter((v) => ["serious", "critical"].includes(v.impact));
    expect(bad, JSON.stringify(bad.map((v) => [v.id, v.nodes.map((n) => n.target)]), null, 1)).toEqual([]);
  };
  await scan();
  await valueButton(page, 3, (answer[3] + 2) % 3).click();
  await expect(page.getByRole("status")).toContainText("Not that one");
  await valueButton(page, 0, answer[0]).click();
  await scan();
});

// The board shows the tray and the Value grid whole: no scroll box inside
// it. On a window too short for that (Value buttons under 44px, Eric's
// rule for every Drill), the page scrolls, and scrolled down to the board
// the given cards, the Values, the status line and the buttons all fit.
const EVIDENCE = process.env.EVIDENCE_DIR;
async function expectAllOnScreen(page, where) {
  const m = await page.evaluate(() => {
    const box = (el) => el.getBoundingClientRect().toJSON();
    const shown = (el) => el.getClientRects().length > 0;
    const board = document.getElementById("board");
    return {
      inner: board.scrollHeight - board.clientHeight,
      items: [...document.querySelectorAll("#given .card, #values .value, #status"), ...document.querySelectorAll(".actions button")].filter(shown).map(box),
      values: [...document.querySelectorAll("#values .value")].map(box),
      given: [...document.querySelectorAll("#given .card")].map(box),
      innerWidth,
      innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
    };
  });
  expect(m.inner, `${where}: no scroll box in the board`).toBeLessThanOrEqual(0);
  expect(m.scrollWidth, `${where}: no sideways scroll`).toBeLessThanOrEqual(m.innerWidth);
  expect(m.values).toHaveLength(12);
  for (const v of m.values) expect(Math.min(v.width, v.height), `${where}: Value button size`).toBeGreaterThanOrEqual(44);
  // The tray's 3 cards sit side by side, 10px apart.
  for (let i = 1; i < m.given.length; i++) expect(m.given[i].left - m.given[i - 1].right, `${where}: tray gap ${i}`).toBeCloseTo(10, 0);
  for (const [i, c] of m.items.entries())
    expect(c.left >= -1 && c.top >= -1 && c.right <= m.innerWidth + 1 && c.bottom <= m.innerHeight + 1, `${where}: item ${i} on screen`).toBe(true);
}

for (const viewport of [{ width: 568, height: 320 }, { width: 640, height: 360 }, { width: 740, height: 375 }]) {
  test.describe(`a short window, ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test("scrolled to the board, the given cards, the Values and the buttons all fit the window", async ({ page }) => {
      await open(page, "c1");
      expect(await pageScrolls(page), "the page scrolls").toBe(true);
      await page.locator("#board").evaluate((b) => b.scrollIntoView({ block: "start" }));
      if (EVIDENCE) await page.screenshot({ path: `${EVIDENCE}/h5-${viewport.width}x${viewport.height}-complete-the-card-scrolled.png` });
      await expectAllOnScreen(page, `${viewport.width}x${viewport.height}`);
    });
  });
}

for (const viewport of [{ width: 375, height: 667 }, { width: 375, height: 740 }, { width: 1024, height: 519 }, { width: 1280, height: 720 }]) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test("the page does not scroll, and the tray and Values all show", async ({ page }) => {
      await open(page, "c1");
      if (EVIDENCE) await page.screenshot({ path: `${EVIDENCE}/h5-${viewport.width}x${viewport.height}-complete-the-card.png` });
      expect(await pageScrolls(page), "the page scrolls").toBe(false);
      await expectAllOnScreen(page, `${viewport.width}x${viewport.height}`);
    });
  });
}

// A window so short that even the scrolled board has no room for the tray
// and the Value grid together: the gameplay grows to hold them, so nothing
// is covered (the Hint and Next row covered the last Values), and the page
// scrolls further. Under about 300px tall the Value grid, status line and
// buttons cannot all be on screen at once: each Value, scrolled to, is
// whole and uncovered, and at the bottom so are the last row and Next.
// The tray's cards stay at least 33px wide (3/4 of 44px).
for (const viewport of [{ width: 480, height: 260 }, { width: 568, height: 240 }, { width: 400, height: 240 }, { width: 653, height: 280 }, { width: 280, height: 400 }]) {
  test.describe(`a very short window, ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test("every Value and Next can be scrolled to, whole and not covered; the tray's cards are at least 33px wide", async ({ page }) => {
      await open(page, "c1");
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      if (EVIDENCE) await page.screenshot({ path: `${EVIDENCE}/k1-${viewport.width}x${viewport.height}-complete-the-card-bottom.png` });
      // On screen, and its centre and the middle of its bottom edge (3px
      // in) hit it; scrollTo: scrolled to first (as little as it takes).
      const check = (selectors, scrollTo) =>
        page.evaluate(
          ([selectors, scrollTo]) =>
            [...document.querySelectorAll(selectors)].map((el) => {
              if (scrollTo) el.scrollIntoView({ block: "nearest" });
              const r = el.getBoundingClientRect();
              const hit = [r.top + r.height / 2, r.bottom - 3].every((y) => el.contains(document.elementFromPoint(r.left + r.width / 2, y)));
              return { on: r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, hit };
            }),
          [selectors, scrollTo],
        );
      const expectSeen = (items, where) => {
        for (const [i, { on, hit }] of items.entries()) {
          expect(on, `${where}: item ${i} on screen`).toBe(true);
          expect(hit, `${where}: item ${i} not covered`).toBe(true);
        }
      };
      const atBottom = await check("#values .value-row:last-child .value, #next", false);
      expect(atBottom).toHaveLength(4);
      expectSeen(atBottom, "at the bottom");
      const values = await check("#values .value", true);
      expect(values).toHaveLength(12);
      expectSeen(values, "scrolled to");
      for (const w of await page.locator("#given .card").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width)))
        expect(w, "tray card width").toBeGreaterThanOrEqual(33);
    });

    // The gameplay is grown here (it holds the tray and the Value grid): a
    // new Puzzle keeps the page where the player scrolled it, so Next stays
    // under their thumb.
    test("scrolled to the bottom, a new Puzzle (auto-advance, then Next) keeps the scroll position and Next on screen", async ({ page }) => {
      await open(page, "c1");
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      const y = await page.evaluate(() => scrollY);
      expect(y, "the page is scrolled").toBeGreaterThan(0);
      const nextOnScreen = () => page.locator("#next").evaluate((el) => {
        const r = el.getBoundingClientRect();
        return r.top >= -1 && r.bottom <= innerHeight + 1;
      });
      const solve = async () => {
        const before = (await names(givenCards(page)))[0];
        const [a, b] = (await names(givenCards(page))).map(parse);
        for (let r = 0; r < 4; r++) await page.keyboard.press(valueKey(r, (6 - a[r] - b[r]) % 3));
        await expect(page.locator("#status")).toHaveText("Set!");
        return before;
      };
      for (const how of ["auto-advance", "Next"]) {
        const before = await solve();
        if (how === "Next") await page.locator("#next").click();
        await expect.poll(async () => (await names(givenCards(page)))[0], `${how}: a new Puzzle`).not.toBe(before);
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        expect(await page.evaluate(() => scrollY), `${how}: scroll position`).toBe(y);
        if (EVIDENCE) await page.screenshot({ path: `${EVIDENCE}/l1-${viewport.width}x${viewport.height}-after-${how === "Next" ? "next" : "advance"}.png` });
        expect(await nextOnScreen(), `${how}: Next on screen`).toBe(true);
      }
    });
  });
}

// On these windows Hint's turn into Reveal answer wraps the buttons row
// and the gameplay grows (Eric's decision: accepted). Where Next was on
// screen (the page scrolled to the bottom), the page follows so Next
// stays on screen; anywhere else the page does not move.
for (const viewport of [{ width: 480, height: 260 }, { width: 280, height: 400 }]) {
  test.describe(`a very short window, ${viewport.width}x${viewport.height}, Hint turns into Reveal answer`, () => {
    test.use({ viewport });
    const settle = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    // Clicked in place: Playwright's click would scroll Hint into view.
    const hintToReveal = async (page) => {
      for (let i = 0; i < 3; i++) await page.locator("#hint").evaluate((el) => el.click());
      await expect(revealButton(page)).toBeVisible();
      await settle(page);
    };

    test("scrolled to the bottom: Next stays wholly on screen", async ({ page }) => {
      await open(page, "c1");
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await hintToReveal(page);
      if (EVIDENCE) await page.screenshot({ path: `${EVIDENCE}/m1-${viewport.width}x${viewport.height}-bottom-reveal.png` });
      const r = await page.locator("#next").evaluate((el) => {
        const b = el.getBoundingClientRect();
        return { top: b.top, bottom: b.bottom, innerHeight };
      });
      expect(r.top, "Next top").toBeGreaterThanOrEqual(0);
      expect(r.bottom, "Next bottom").toBeLessThanOrEqual(r.innerHeight);
    });

    test("followed, then scrolled to the top: Reveal answer and Next leave the page there", async ({ page }) => {
      await open(page, "c1");
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await hintToReveal(page);
      await page.evaluate(() => scrollTo(0, 0));
      await page.locator("#hint").evaluate((el) => el.click());
      await expect(page.locator("#next")).toBeEnabled();
      await page.locator("#next").evaluate((el) => el.click());
      await expect(hintButton(page)).toBeVisible();
      await settle(page);
      expect(await page.evaluate(() => scrollY)).toBe(0);
    });

    test("at the top: the page does not move", async ({ page }) => {
      await open(page, "c1");
      await page.evaluate(() => scrollTo(0, 0));
      await hintToReveal(page);
      if (EVIDENCE) await page.screenshot({ path: `${EVIDENCE}/m1-${viewport.width}x${viewport.height}-top-reveal.png` });
      expect(await page.evaluate(() => scrollY)).toBe(0);
    });
  });
}

test.describe("a very short window, then a taller one", () => {
  test.use({ viewport: { width: 400, height: 240 } });

  test("the gameplay grown for the short window shrinks back: scrolled to the board, everything fits", async ({ page }) => {
    await open(page, "c1");
    await page.setViewportSize({ width: 568, height: 320 });
    // The new layout comes a frame after the resize.
    await expect(async () => {
      await page.locator("#board").evaluate((b) => b.scrollIntoView({ block: "start" }));
      await expectAllOnScreen(page, "568x320 after 400x240");
    }).toPass({ timeout: 3000 });
  });
});
