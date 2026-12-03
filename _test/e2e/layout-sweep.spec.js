const { test, expect } = require("@playwright/test");
const { spreadCards, chooseDrill, levelButton, CAP_18, stackTheDeck, afterLayout } = require("./helpers");
const { SIZES, BOUNDARIES, LAYOUT_SWEEP, VERY_SHORT, label } = require("./sizes");

// The layout sweep: every Drill and Level (and Full Game at 12 to 21
// cards) at every window in LAYOUT_SWEEP, against the spec's layout rules
// ("Card layout"):
// - the page never scrolls sideways;
// - where the page does not scroll, every card, Value, the status line
//   and the buttons are inside the window;
// - where it scrolls, scrolled past the header to the board, they all fit
//   the window, and Next is not covered;
// - Spread cards are at least 44px on their short side, the tray's cards
//   3/4 of that, and Complete the Card's Values at least 44px.
// The spec's recorded exceptions: Full Game's 21 cards may be about 37 to
// 42px on 360 to 390px wide phones, a 500x400 window, or a very short
// window whose board grows for 18 cards (480x260: 3 rows, too narrow for 7
// columns of 44px cards). On a very short window, where the cards (or
// Complete the Card's Values), the status line and the buttons cannot all
// show at once at their minimum size, the board grows, so each card,
// Value and button can be scrolled to, whole and uncovered.
const MIN_SIDE = 44;
const FULL_GAME_21_MIN_SIDE = 37;
const FULL_GAME_21_UNDER_44 = [SIZES.phoneSmall, SIZES.phoneNarrow, SIZES.phoneShort, SIZES.smallWindow, BOUNDARIES.fullGameFitsAtDeal, SIZES.veryShort];

const LEVELLED = ["Find a Set", "Pair Up", "Pick the Completer", "Set or No Set"];

// Everything the layout rules cover, measured where the page is now.
const measure = (page) =>
  page.evaluate(() => {
    const box = (el) => el.getBoundingClientRect().toJSON();
    const shown = (el) => el.getClientRects().length > 0;
    const all = (selector) => [...document.querySelectorAll(selector)].filter(shown);
    const next = document.getElementById("next");
    const nextHit = (() => {
      if (!next || !shown(next)) return null;
      const r = next.getBoundingClientRect();
      return [r.top + r.height / 2, r.bottom - 3].every((y) => next.contains(document.elementFromPoint(r.left + r.width / 2, y)));
    })();
    return {
      scrolls: document.documentElement.scrollHeight > innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth,
      innerHeight,
      spread: all("#spread .card").map(box),
      tray: all("#given .card").map(box),
      values: all("#values .value").map(box),
      controls: [...all("#status"), ...all(".actions button")].map(box),
      board: box(document.getElementById("board")),
      nextHit,
    };
  });

const onScreen = (r, m) => r.left >= -1 && r.top >= -1 && r.right <= m.innerWidth + 1 && r.bottom <= m.innerHeight + 1;
const shortSide = (r) => Math.min(r.width, r.height);

// The card and Value sizes (soft, so one run lists every miss).
function expectSizes(m, size, where) {
  const fullGame21 = where === "Full Game, 21 cards" && FULL_GAME_21_UNDER_44.includes(size);
  const min = fullGame21 ? FULL_GAME_21_MIN_SIDE : MIN_SIDE;
  for (const [i, r] of m.spread.entries()) expect.soft(shortSide(r), `${where}: card ${i} short side`).toBeGreaterThanOrEqual(min - 0.5);
  for (const [i, r] of m.tray.entries()) expect.soft(shortSide(r), `${where}: tray card ${i} short side`).toBeGreaterThanOrEqual(MIN_SIDE * 0.75 - 1);
  for (const [i, r] of m.values.entries()) expect.soft(shortSide(r), `${where}: Value ${i} size`).toBeGreaterThanOrEqual(MIN_SIDE - 0.5);
}

// Checks the Drill (and Level, and card count) on screen against the
// layout rules; sizes: whether to check the card sizes too.
async function expectLaidOut(page, size, where) {
  const top = await measure(page);
  expect.soft(top.scrollWidth, `${where}: no sideways scroll`).toBeLessThanOrEqual(top.innerWidth);
  let m = top;
  if (top.scrolls) {
    // Scrolled past the header to the board.
    await page.locator("#board").evaluate((b) => b.scrollIntoView({ block: "start" }));
    m = await measure(page);
  }
  // The cards and Values stay inside the board: the room the Instructions,
  // status line and buttons leave, so nothing sits under them.
  const inBoard = (r) => r.left >= m.board.left - 1 && r.top >= m.board.top - 1 && r.right <= m.board.right + 1 && r.bottom <= m.board.bottom + 1;
  for (const [i, r] of [...m.spread, ...m.tray, ...m.values].entries()) expect.soft(inBoard(r), `${where}: card or Value ${i} inside the board (${JSON.stringify(r)})`).toBe(true);
  const items = [...m.spread, ...m.tray, ...m.values, ...m.controls];
  if (VERY_SHORT.includes(size) && !items.every((r) => onScreen(r, m))) {
    // A grown board: each card, Value, the status line and each button,
    // scrolled to, whole and uncovered.
    const seen = await page.evaluate(() =>
      [...document.querySelectorAll("#spread .card, #given .card, #values .value, #status, .actions button")]
        .filter((el) => el.getClientRects().length > 0)
        .map((el) => {
          el.scrollIntoView({ block: "nearest" });
          const r = el.getBoundingClientRect();
          const hit = [r.top + r.height / 2, r.bottom - 3].every((y) => el.contains(document.elementFromPoint(r.left + r.width / 2, y)));
          return r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && hit;
        })
    );
    expect.soft(seen, `${where}: each card, Value and button can be scrolled to, whole and uncovered`).toEqual(seen.map(() => true));
  } else {
    for (const [i, r] of items.entries()) expect.soft(onScreen(r, m), `${where}: item ${i} on screen${top.scrolls ? " scrolled to the board" : ""} (${JSON.stringify(r)})`).toBe(true);
    if (m.nextHit !== null) expect.soft(m.nextHit, `${where}: Next not covered`).toBe(true);
  }
  expectSizes(m, size, where);
  await page.evaluate(() => scrollTo(0, 0));
}

// Plays every Drill and Level, then Full Game from 12 to 21 cards (the
// deck stacked so No Set calls grow the table), calling check(where) at each.
async function playEverything(page, size, check) {
  await page.setViewportSize(size);
  await page.addInitScript(stackTheDeck, { top: CAP_18 });
  await page.goto("/set_trainer.html?seed=c1");
  for (const drill of LEVELLED) {
    await chooseDrill(page, drill);
    for (const level of ["Easy", "Medium", "Hard"]) {
      await levelButton(page, level).click();
      await expect(levelButton(page, level)).toHaveAttribute("aria-pressed", "true");
      await afterLayout(page);
      await check(`${drill}, ${level}`);
    }
  }
  await chooseDrill(page, "Complete the Card");
  await expect(page.getByRole("group", { name: "Completing card" })).toBeVisible();
  await afterLayout(page);
  await check("Complete the Card");
  await chooseDrill(page, "Full Game");
  await expect(spreadCards(page)).toHaveCount(12);
  await afterLayout(page);
  await check("Full Game, 12 cards");
  for (const count of [15, 18, 21]) {
    await page.getByRole("button", { name: /^No Set/ }).click();
    await expect(spreadCards(page)).toHaveCount(count);
    await afterLayout(page);
    await check(`Full Game, ${count} cards`);
  }
}

for (const size of LAYOUT_SWEEP) {
  test(`layout sweep at ${label(size)}: every Drill and Level keeps the layout rules`, async ({ page }) => {
    await playEverything(page, size, (where) => expectLaidOut(page, size, where));
  });
}
