const { test, expect } = require("@playwright/test");
const { CAP_18, stackTheDeck } = require("./helpers");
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

const LEVELLED = ["Find a Set", "Pair Up", "Pick the Completer", "Set or No Set"];

// One state of the sweep, in one round trip (many locator calls per state
// made the sweep slow): in the page, does each step as a user would, waits
// until it is done and the page has laid out again, then measures
// everything the layout rules cover. A step is { drill, until } (its tab on
// a wide window, the Drill select on a phone; until: "values" or 12, what
// shows the Drill is dealt), { level }, or { noSet: n }, a No Set call that
// deals up to n cards. A click goes only to a shown, enabled control that
// is not covered where it is tapped (scrolled into view first), as
// Playwright's click checks; otherwise the state fails with the reason.
// Nothing waits for an animation to end (Playwright's click waits for a
// still element).
// Returns { top, m, seen }: the measures at the top of the page, scrolled
// past the header to the board when the page scrolls (else top again), and,
// on a very short window where not everything is on screen, whether each
// card, Value, the status line and each button can be scrolled to, whole
// and uncovered. Ends scrolled back to the top.
const playState = (page, steps, veryShort) =>
  page.evaluate(
    async ({ steps, veryShort }) => {
      // Waits until done(), then until the page has laid out again: the
      // ResizeObserver's callbacks (page.js lays the cards out in them) run
      // in the frame's rendering, after its animation frame callbacks, so a
      // task queued from one runs after the new layout.
      const frame = () => new Promise((r) => requestAnimationFrame(r));
      const settle = async (done, what) => {
        for (const start = Date.now(); !done(); await frame()) if (Date.now() - start > 5000) throw new Error(`timed out waiting for ${what}`);
        await frame();
        await new Promise((r) => setTimeout(r));
      };
      const shown = (el) => el.getClientRects().length > 0;
      const inWindow = (r) => r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
      const uncovered = (el) => {
        const r = el.getBoundingClientRect();
        return [r.top + r.height / 2, r.bottom - 3].every((y) => el.contains(document.elementFromPoint(r.left + r.width / 2, y)));
      };
      const click = (el, what) => {
        if (!el || !shown(el) || el.disabled) throw new Error(`${what} is not shown and enabled`);
        if (!inWindow(el.getBoundingClientRect())) el.scrollIntoView({ block: "nearest", inline: "nearest" });
        const r = el.getBoundingClientRect();
        if (!el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))) throw new Error(`${what} is covered`);
        el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
        el.focus();
        el.click();
      };
      const spreadCount = () => document.querySelectorAll("#spread .card").length;
      for (const step of steps) {
        if (step.drill) {
          const tab = [...document.querySelectorAll('[role="tab"]')].find((t) => t.textContent === step.drill);
          if (shown(tab)) click(tab, `the ${step.drill} tab`);
          else {
            const select = document.getElementById("drill-select");
            if (!shown(select) || select.disabled) throw new Error("the Drill select is not shown and enabled");
            select.value = [...select.options].find((o) => o.textContent === step.drill).value;
            for (const type of ["input", "change"]) select.dispatchEvent(new Event(type, { bubbles: true }));
          }
          const until = { values: () => shown(document.getElementById("values")), 12: () => spreadCount() === 12 }[step.until] || (() => true);
          await settle(() => document.querySelector('[role="tab"][aria-selected="true"]').textContent === step.drill && until(), `the ${step.drill} Drill`);
        } else if (step.level) {
          const button = document.querySelector(`#levels button[aria-label="${step.level}"]`);
          click(button, `the ${step.level} Level`);
          await settle(() => button.getAttribute("aria-pressed") === "true", `the ${step.level} Level pressed`);
        } else if (step.noSet) {
          click(document.getElementById("no-set"), "No Set");
          await settle(() => spreadCount() === step.noSet, `${step.noSet} cards`);
        }
      }

      const box = (el) => el.getBoundingClientRect().toJSON();
      const all = (selector) => [...document.querySelectorAll(selector)].filter(shown);
      const measure = () => {
        const next = document.getElementById("next");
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
          nextHit: next && shown(next) ? uncovered(next) : null,
        };
      };
      const top = measure();
      let m = top;
      if (top.scrolls) {
        // Scrolled past the header to the board.
        document.getElementById("board").scrollIntoView({ block: "start" });
        m = measure();
      }
      let seen = null;
      if (veryShort && ![...m.spread, ...m.tray, ...m.values, ...m.controls].every(inWindow)) {
        seen = all("#spread .card, #given .card, #values .value, #status, .actions button").map((el) => {
          el.scrollIntoView({ block: "nearest" });
          return inWindow(el.getBoundingClientRect()) && uncovered(el);
        });
      }
      scrollTo(0, 0);
      return { top, m, seen };
    },
    { steps, veryShort }
  );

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

// Plays every Drill and Level, then Full Game from 12 to 21 cards (the
// deck stacked so No Set calls grow the table), checking each state.
async function playEverything(page, size) {
  await page.setViewportSize(size);
  await page.addInitScript(stackTheDeck, { top: CAP_18 });
  await page.goto("/set_trainer.html?seed=c1");
  for (const drill of LEVELLED) {
    for (const level of ["Easy", "Medium", "Hard"]) {
      await expectLaidOut(page, size, `${drill}, ${level}`, [...(level === "Easy" ? [{ drill }] : []), { level }]);
    }
  }
  await expectLaidOut(page, size, "Complete the Card", [{ drill: "Complete the Card", until: "values" }]);
  await expectLaidOut(page, size, "Full Game, 12 cards", [{ drill: "Full Game", until: 12 }]);
  for (const count of [15, 18, 21]) await expectLaidOut(page, size, `Full Game, ${count} cards`, [{ noSet: count }]);
}

// Reduced motion: the page's own motion (shake, confetti) stays off.
test.use({ reducedMotion: "reduce" });

for (const size of LAYOUT_SWEEP) {
  test(`layout sweep at ${label(size)}: every Drill and Level keeps the layout rules`, async ({ page }) => {
    await playEverything(page, size);
  });
}
