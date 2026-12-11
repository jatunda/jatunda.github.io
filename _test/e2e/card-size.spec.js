const { test, expect } = require("@playwright/test");
const { STATES, openSweepPage, playState } = require("./sweep-states");
const { SIZES, BOUNDARIES, VERY_SHORT, label } = require("./sizes");
const BASE = require("./card-sizes-base.json");
const { LAYOUT } = require("../../set_trainer/logic.js");

// No card shrinks (spec "Feedback without text" and "Next and New game"):
// at every window in sizes.js, each state of the layout sweep (every Drill
// and Level, Full Game at 12 to 21 cards) has cards, tray cards and Values
// at least as big on their short side as before Set Trainer polish 2
// (card-sizes-base.json, measured at the base commit with the QA tool, the
// same states played the same way).
// The one exception (Eric's decision, 2026-12-10): with the status line
// gone, a state whose page scrolled at the base may now fit the window
// without scrolling, with smaller cards, as the layout rules say (spec
// "Card layout"). Then only the rules' floor holds: Spread cards at least
// 44px on their short side, and tray cards as big as 44px cards make them.
// A state that still scrolls, or never did, keeps the base's floor.
const TOLERANCE = 0.5; // sub-pixel rounding
// The floor is the spec's ("Card layout" and "Next and New game": at least
// 44 px on their short side), not read from the code under test; the tray's
// is what the layout's tray scale makes of it.
const MIN_CARD_SIDE = 44;
const FITS_NOW_FLOOR = { smallestCard: MIN_CARD_SIDE, smallestTrayCard: MIN_CARD_SIDE * LAYOUT.trayScale };

// The smallest short side a state's key (smallestCard, ...) may have now:
// the base's, or where the page stopped scrolling, the layout rules'.
function floor(base, key, scrollsNow) {
  const fitsNow = base.scrolls && !scrollsNow && key in FITS_NOW_FLOOR;
  return fitsNow ? Math.min(base[key], FITS_NOW_FLOOR[key]) : base[key];
}
const ALL_SIZES = Object.values({ ...SIZES, ...BOUNDARIES });

const smallest = (rects) => (rects.length ? Math.min(...rects.map((r) => Math.min(r.width, r.height))) : null);

// Reduced motion, as the base was measured.
test.use({ reducedMotion: "reduce" });

// Every window of sizes.js at the base (a size added since has no base
// to compare with).
test("the layout's smallest card is the spec's 44px", () => {
  expect(LAYOUT.minCardSide).toBe(MIN_CARD_SIDE);
});

test("every base window is still in sizes.js", () => {
  expect(ALL_SIZES.map(label)).toEqual(expect.arrayContaining(Object.keys(BASE.sizes)));
});

// Every window with a mouse, and the phone-width ones (under the sidebar's
// 700px) with a touch screen too, where Next is taller (spec "Next and New
// game").
const SIDEBAR_WIDTH = BOUNDARIES.sidebarSmallest.width;
for (const touch of [false, true]) {
  test.describe(touch ? "touch" : "mouse", () => {
    if (touch) test.use({ hasTouch: true, isMobile: true });
    for (const size of ALL_SIZES.filter((s) => BASE.sizes[label(s)] && (!touch || s.width < SIDEBAR_WIDTH))) {
      test(`at ${label(size)} no Drill's cards are smaller than before`, async ({ page }) => {
        const base = BASE.sizes[label(size)];
        await page.setViewportSize(size);
        await openSweepPage(page);
        for (const { name, steps } of STATES) {
          const { top, m } = await playState(page, steps, VERY_SHORT.includes(size));
          const now = { smallestCard: smallest(m.spread), smallestTrayCard: smallest(m.tray), smallestValue: smallest(m.values) };
          for (const [key, was] of Object.entries(base[name])) {
            if (key === "scrolls" || was === null) continue;
            const least = floor(base[name], key, top.scrolls);
            const why = least < was ? "44px cards: the page scrolled at the base and fits now" : "the base";
            expect.soft(now[key], `${name}: ${key} at least ${why}`).toBeGreaterThanOrEqual(least - TOLERANCE);
          }
        }
      });
    }
  });
}
