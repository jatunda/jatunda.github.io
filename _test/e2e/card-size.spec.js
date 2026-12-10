const { test, expect } = require("@playwright/test");
const { STATES, openSweepPage, playState } = require("./sweep-states");
const { SIZES, BOUNDARIES, VERY_SHORT, label } = require("./sizes");
const BASE = require("./card-sizes-base.json");

// No card shrinks (spec "Feedback without text" and "Next and New game"):
// at every window in sizes.js, each state of the layout sweep (every Drill
// and Level, Full Game at 12 to 21 cards) has cards, tray cards and Values
// at least as big on their short side as before Set Trainer polish 2
// (card-sizes-base.json, measured at the base commit with the QA tool, the
// same states played the same way).
const TOLERANCE = 0.5; // sub-pixel rounding
const ALL_SIZES = Object.values({ ...SIZES, ...BOUNDARIES });

const smallest = (rects) => (rects.length ? Math.min(...rects.map((r) => Math.min(r.width, r.height))) : null);

// Reduced motion, as the base was measured.
test.use({ reducedMotion: "reduce" });

// Every window of sizes.js at the base (a size added since has no base
// to compare with).
test("every base window is still in sizes.js", () => {
  expect(ALL_SIZES.map(label)).toEqual(expect.arrayContaining(Object.keys(BASE.sizes)));
});

for (const size of ALL_SIZES.filter((s) => BASE.sizes[label(s)])) {
  test(`at ${label(size)} no Drill's cards are smaller than before`, async ({ page }) => {
    const base = BASE.sizes[label(size)];
    await page.setViewportSize(size);
    await openSweepPage(page);
    for (const { name, steps } of STATES) {
      const { m } = await playState(page, steps, VERY_SHORT.includes(size));
      const now = { smallestCard: smallest(m.spread), smallestTrayCard: smallest(m.tray), smallestValue: smallest(m.values) };
      for (const [key, was] of Object.entries(base[name])) {
        if (key === "scrolls" || was === null) continue;
        expect.soft(now[key], `${name}: ${key} at least the base`).toBeGreaterThanOrEqual(was - TOLERANCE);
      }
    }
  });
}
