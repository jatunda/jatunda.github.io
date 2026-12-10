// The layout sweep's states and how it plays and measures one, shared by
// layout-sweep.spec.js and the QA tools (_test/qa), so both see the same
// states measured the same way.
const { CAP_18, stackTheDeck } = require("./helpers");

const LEVELLED = ["Find a Set", "Pair Up", "Pick the Completer", "Set or No Set"];

// Every state the sweep checks, in the order it plays them: each Drill and
// Level, Complete the Card, then Full Game from 12 to 21 cards (No Set
// calls on the stacked deck grow the table). Each state's steps start from
// the state before it (see playState).
const STATES = [
  ...LEVELLED.flatMap((drill) => ["Easy", "Medium", "Hard"].map((level) => ({ name: `${drill}, ${level}`, steps: [...(level === "Easy" ? [{ drill }] : []), { level }] }))),
  { name: "Complete the Card", steps: [{ drill: "Complete the Card", until: "values" }] },
  { name: "Full Game, 12 cards", steps: [{ drill: "Full Game", until: 12 }] },
  ...[15, 18, 21].map((count) => ({ name: `Full Game, ${count} cards`, steps: [{ noSet: count }] })),
];

// Opens the page the sweep plays: a fixed seed, and the deck stacked so
// Full Game's No Set calls deal up to 21 cards.
async function openSweepPage(page) {
  await page.addInitScript(stackTheDeck, { top: CAP_18 });
  await page.goto("/set_trainer.html?seed=c1");
}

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
// card, Value, the Hint line and each button can be scrolled to, whole
// and uncovered. Ends scrolled back to the top.
// reach (for the QA tools, _test/qa): also returns unreachable, the names
// of those that cannot be scrolled to whole and uncovered, on any window.
const playState = (page, steps, veryShort, { reach = false } = {}) =>
  page.evaluate(
    async ({ steps, veryShort, reach }) => {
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
      // The buttons, the Next slot for its button. The Previous answer
      // button is left out while it is invisible (there is none yet): not
      // drawn, it is never under the pointer and covers nothing. Shown (Full
      // Game after a No Set call), it is checked like the others.
      const CONTROLS = ".actions > button:not(#previous:disabled), #next-slot";
      const all = (selector) => [...document.querySelectorAll(selector)].filter(shown);
      // Next's place is its slot: Next is invisible until it can be used
      // (and so never under the pointer), and the slot holds New game in
      // Full Game.
      const measure = () => {
        const next = document.getElementById("next-slot");
        return {
          scrolls: document.documentElement.scrollHeight > innerHeight,
          scrollHeight: document.documentElement.scrollHeight,
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth,
          innerHeight,
          spread: all("#spread .card").map(box),
          tray: all("#given .card").map(box),
          values: all("#values .value").map(box),
          controls: [...all("#hint-line"), ...all(CONTROLS)].map(box),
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
      const ITEMS = `#spread .card, #given .card, #values .value, #hint-line, ${CONTROLS}`;
      const reachable = (el) => {
        el.scrollIntoView({ block: "nearest" });
        return inWindow(el.getBoundingClientRect()) && uncovered(el);
      };
      let seen = null;
      if (veryShort && ![...m.spread, ...m.tray, ...m.values, ...m.controls].every(inWindow)) {
        seen = all(ITEMS).map(reachable);
      }
      let unreachable;
      if (reach) {
        const name = (el) => el.id || el.getAttribute("aria-label") || el.textContent.trim();
        unreachable = all(ITEMS).filter((el) => !reachable(el)).map(name);
      }
      scrollTo(0, 0);
      return { top, m, seen, unreachable };
    },
    { steps, veryShort, reach }
  );

module.exports = { STATES, openSweepPage, playState };
