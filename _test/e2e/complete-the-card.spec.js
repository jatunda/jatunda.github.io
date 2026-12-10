const { test, expect } = require("@playwright/test");
const { checkAxe, WORDS, parse, givenCards, names, readStats, hintButton, revealButton, chooseDrill, pageScrolls, afterLayout, autoAdvance } = require("./helpers");
const { SIZES, label } = require("./sizes");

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
  // Plain English, and where the given Values differ, the right Value is never named.
  const message = x === y ? `Wrong: both are ${x}, so it's ${x} too` : `Wrong: ${x} and ${y} are different, so it's the third color`;
  await expect(page.getByRole("status")).toHaveText(message);
  if (x !== y) await expect(page.getByRole("status")).not.toContainText(z);
  await expect(page.locator("#next"), "Next unseen: the Puzzle goes on").toBeHidden();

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
  // Values can't be picked once the Puzzle is over: the others are out of
  // play, and a key on one only says so.
  const out = (next.answer[3] + 1) % 3;
  await expect(valueButton(page, 3, out)).toHaveClass(/struck/);
  await page.keyboard.press(valueKey(3, out));
  await expect(page.getByRole("status")).toHaveText(/^Not this one: /);
  expect(await readStats(page)).toMatchObject({ Attempted: "1", "First try": "0%" });
});

test("each Hint fills in the next row and says it; with one row left the button is Reveal answer", async ({ page }) => {
  const { a, b, answer } = await open(page, "c5");
  for (let r = 0; r < 3; r++) {
    await hintButton(page).click();
    await expect(valueButton(page, r, answer[r])).toHaveClass(/revealed/);
    await expect(page.getByRole("status")).toHaveText(reasoning(r, WORDS[r][a[r]], WORDS[r][b[r]], WORDS[r][answer[r]]));
    // A Hinted row is done: its other Values are out of play.
    for (const v of [1, 2]) await expect(valueButton(page, r, (answer[r] + v) % 3)).toHaveClass(/struck/);
    await expect(valueButton(page, r, answer[r])).not.toHaveClass(/struck/);
  }
  await expect(hintButton(page)).toHaveCount(0);
  await revealButton(page).click();
  await expect(page.getByRole("status")).toContainText("Here is the completing card: ");
  await expect(valueButton(page, 3, answer[3])).toHaveClass(/revealed/);
  expect(await readStats(page)).toMatchObject({ Attempted: "1", "First try": "0%", Streak: "0" });
});

test("a tap or key on an out-of-play Value gives the row's reasoning, and is no pick", async ({ page }) => {
  await page.clock.install();
  const { a, b, answer } = await open(page, "c5");
  const r = 2; // color
  await valueButton(page, r, answer[r]).click();
  const [x, y, z] = [a[r], b[r], answer[r]].map((v) => WORDS[r][v]);
  const why = reasoning(r, x, y, z);
  const text = `Not this one: ${why[0].toLowerCase()}${why.slice(1)}`;
  const toast = page.locator("#toast");
  const [first, second] = [1, 2].map((v) => (answer[r] + v) % 3);
  for (const v of [first, second]) await expect(valueButton(page, r, v)).toHaveClass(/struck/);

  await valueButton(page, r, first).click();
  await expect(toast).toBeVisible();
  await expect(toast).toHaveText(text);
  await expect(page.getByRole("status")).toHaveText(text);
  await page.keyboard.press(valueKey(r, second));
  await expect(toast).toHaveText(text);
  for (const v of [first, second]) {
    await expect(valueButton(page, r, v)).toHaveAttribute("aria-pressed", "false");
    await expect(valueButton(page, r, v)).not.toHaveClass(/wrong|shake/);
  }
  // The row stays right, and the taps were no wrong picks: a first try.
  await expect(valueButton(page, r, answer[r])).toHaveAttribute("aria-pressed", "true");
  for (const i of [0, 1, 3]) await valueButton(page, i, answer[i]).click();
  await expect(page.getByRole("status")).toHaveText("Set!");
  expect(await readStats(page)).toMatchObject({ Attempted: "1", "First try": "100%", Streak: "1" });
});

// The Hint line's reasoning for attribute row r, given Values x and y and
// the answer z (as words), e.g. "Red and green are different, so the third
// is purple." or "Both cards have 2 symbols, so the third has 2 symbols too."
function reasoning(r, x, y, z) {
  const phrase = (w) => [`${w} symbol${w === "1" ? "" : "s"}`, `${w === "oval" ? "an" : "a"} ${w}`, w, w][r];
  const verb = r === 0 ? "has" : "is";
  if (x === y) return `Both cards ${r === 0 ? "have" : "are"} ${r === 0 ? phrase(x) : x}, so the third ${verb} ${r === 0 ? phrase(x) : x} too.`;
  return `${x[0].toUpperCase() + x.slice(1)} and ${y} are different, so the third ${verb} ${phrase(z)}.`;
}

// On a phone the Hint line has a row of its own under the buttons; on a
// laptop it sits beside them.
for (const size of [SIZES.phone, SIZES.laptop]) {
  test(`at ${label(size)}, the Hint line shows the latest Hint's reasoning in a room that keeps its height; a right Value leaves it, the next Puzzle clears it`, async ({ page }) => {
    await page.setViewportSize(size);
    const { a, b, answer } = await open(page, "c5");
    const line = page.locator("#hint-line");
    const text = line.locator(".hint-text");
    // The Hint line's height (its width follows the buttons beside it) and the board's box.
    const boxes = () => page.evaluate(() => [document.getElementById("hint-line").getBoundingClientRect().height, JSON.stringify(document.getElementById("board").getBoundingClientRect())]);
    await expect(line).toBeVisible();
    await expect(text).toHaveText("");
    const empty = await boxes();

    await valueButton(page, 3, answer[3]).click(); // a right Value: nothing to say
    await expect(text).toHaveText("");
    for (const r of [0, 1]) {
      await hintButton(page).click();
      const [x, y, z] = [a[r], b[r], answer[r]].map((v) => WORDS[r][v]);
      await expect(text).toHaveText(reasoning(r, x, y, z));
      // The live region says it too.
      await expect(page.getByRole("status")).toHaveText(reasoning(r, x, y, z));
      expect(await boxes(), "the Hint line keeps its height, the board its box").toEqual(empty);
    }
    await valueButton(page, 2, answer[2]).click();
    await expect(text).toHaveText(reasoning(1, ...[a[1], b[1], answer[1]].map((v) => WORDS[1][v])));

    await page.getByRole("button", { name: /^Next/ }).click();
    await expect(valueButton(page, 0, 0)).toHaveAttribute("aria-pressed", "false");
    await expect(text).toHaveText("");
    expect(await boxes()).toEqual(empty);

    // Only Complete the Card has it.
    await chooseDrill(page, "Find a Set");
    await expect(line).toBeHidden();
  });
}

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
  await checkAxe(page);
  await valueButton(page, 3, (answer[3] + 2) % 3).click();
  await expect(page.getByRole("status")).toContainText("Wrong: ");
  await valueButton(page, 0, answer[0]).click();
  await checkAxe(page);
});

// The board shows the tray and the Value grid whole: no scroll box inside
// it. On a window too short for that (Value buttons under 44px, Eric's
// rule for every Drill), the page scrolls, and scrolled down to the board
// the given cards, the Values, the buttons and the Hint line all fit.
const EVIDENCE = process.env.EVIDENCE_DIR;
async function expectAllOnScreen(page, where) {
  const m = await page.evaluate(() => {
    const box = (el) => el.getBoundingClientRect().toJSON();
    const shown = (el) => el.getClientRects().length > 0;
    const board = document.getElementById("board");
    return {
      inner: board.scrollHeight - board.clientHeight,
      items: [...document.querySelectorAll("#given .card, #values .value, #hint-line"), ...document.querySelectorAll(".actions button")].filter(shown).map(box),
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

for (const viewport of [SIZES.landscapeSmall, SIZES.landscapeAndroid, SIZES.landscape]) {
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

for (const viewport of [SIZES.phoneShort, SIZES.phone, SIZES.laptopShort, SIZES.laptop]) {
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
// scrolls further. Under about 300px tall the Value grid, Hint line and
// buttons cannot all be on screen at once: each Value, scrolled to, is
// whole and uncovered, and at the bottom so are the last row and Next.
// The tray's cards stay at least 33px wide (3/4 of 44px).
for (const viewport of [SIZES.veryShort, SIZES.veryShortWide, SIZES.veryShortSmall, SIZES.veryShortTallest, SIZES.tiny]) {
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
      // Next's place: its slot (Next is unseen until the Puzzle ends).
      const atBottom = await check("#values .value-row:last-child .value, #next-slot", false);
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
      await page.clock.install();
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
        // Hint has turned into Reveal answer, which can wrap the buttons:
        // the next frame's layout grows the gameplay and moves Next down.
        // Next is tapped where that frame shows it; clicked mid-move,
        // Playwright would scroll it to the window's bottom edge first.
        await afterLayout(page);
        return before;
      };
      for (const how of ["auto-advance", "Next"]) {
        const before = await solve();
        await (how === "Next" ? page.locator("#next").click() : autoAdvance(page));
        await expect.poll(async () => (await names(givenCards(page)))[0], `${how}: a new Puzzle`).not.toBe(before);
        await afterLayout(page);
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
for (const viewport of [SIZES.veryShort, SIZES.tiny]) {
  test.describe(`a very short window, ${viewport.width}x${viewport.height}, Hint turns into Reveal answer`, () => {
    test.use({ viewport });
    // Clicked in place: Playwright's click would scroll Hint into view.
    const hintToReveal = async (page) => {
      for (let i = 0; i < 3; i++) await page.locator("#hint").evaluate((el) => el.click());
      await expect(revealButton(page)).toBeVisible();
      await afterLayout(page);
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
      await afterLayout(page);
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
  test.use({ viewport: SIZES.veryShortSmall });

  test("the gameplay grown for the short window shrinks back: scrolled to the board, everything fits", async ({ page }) => {
    await open(page, "c1");
    await page.setViewportSize(SIZES.landscapeSmall);
    // The new layout comes a frame after the resize.
    await expect(async () => {
      await page.locator("#board").evaluate((b) => b.scrollIntoView({ block: "start" }));
      await expectAllOnScreen(page, "568x320 after 400x240");
    }).toPass({ timeout: 3000 });
  });
});
