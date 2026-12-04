const { test, expect } = require("@playwright/test");
const { STATES, openSweepPage, playState } = require("./sweep-states");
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
const FULL_GAME_21_UNDER_44 = [SIZES.phoneNarrow, SIZES.phoneShort, SIZES.smallWindow, BOUNDARIES.fullGameFitsAtDeal, SIZES.veryShort];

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

// Plays one state (see playState) and checks it against the layout rules.
async function expectLaidOut(page, size, where, steps) {
  const { top, m, seen } = await playState(page, steps, VERY_SHORT.includes(size));
  expect.soft(top.scrollWidth, `${where}: no sideways scroll`).toBeLessThanOrEqual(top.innerWidth);
  // The cards and Values stay inside the board: the room the Instructions,
  // status line and buttons leave, so nothing sits under them.
  const inBoard = (r) => r.left >= m.board.left - 1 && r.top >= m.board.top - 1 && r.right <= m.board.right + 1 && r.bottom <= m.board.bottom + 1;
  for (const [i, r] of [...m.spread, ...m.tray, ...m.values].entries()) expect.soft(inBoard(r), `${where}: card or Value ${i} inside the board (${JSON.stringify(r)})`).toBe(true);
  const items = [...m.spread, ...m.tray, ...m.values, ...m.controls];
  if (seen) {
    // A grown board: each card, Value, the status line and each button,
    // scrolled to, whole and uncovered.
    expect.soft(seen, `${where}: each card, Value and button can be scrolled to, whole and uncovered`).toEqual(seen.map(() => true));
  } else {
    for (const [i, r] of items.entries()) expect.soft(onScreen(r, m), `${where}: item ${i} on screen${top.scrolls ? " scrolled to the board" : ""} (${JSON.stringify(r)})`).toBe(true);
    if (m.nextHit !== null) expect.soft(m.nextHit, `${where}: Next not covered`).toBe(true);
  }
  expectSizes(m, size, where);
}

// Plays every state of the sweep (see STATES), checking each.
async function playEverything(page, size) {
  await page.setViewportSize(size);
  await openSweepPage(page);
  for (const { name, steps } of STATES) await expectLaidOut(page, size, name, steps);
}

// Reduced motion: the page's own motion (shake, confetti) stays off.
test.use({ reducedMotion: "reduce" });

for (const size of LAYOUT_SWEEP) {
  test(`layout sweep at ${label(size)}: every Drill and Level keeps the layout rules`, async ({ page }) => {
    await playEverything(page, size);
  });
}
