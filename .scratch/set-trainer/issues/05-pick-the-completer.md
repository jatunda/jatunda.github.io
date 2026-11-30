# 05: Pick the Completer

**What to build:** The Pick the Completer Drill. Two given cards are shown above a Spread of 3 / 6 / 10 cards (Easy / Medium / Hard), and you choose the completing card. Exactly one card is correct. Hard includes at most 2 near misses. A wrong pick names the attribute that broke the Set, e.g. "color: red, green, green".

**Blocked by:** 04

**Status:** ready-for-agent

- [ ] Generation: the right Spread size, exactly one completing card, no duplicates, and at most 2 near misses on Hard (Node tests over many seeds).
- [ ] Logic module returns the broken attribute(s) and their values for a failed trio (Node tested).
- [ ] Selecting one card checks it immediately.
- [ ] A wrong pick gives the full wrong-answer feedback plus the explanation.
- [ ] Stats, Give up and keyboard selection work for this Drill.
- [ ] Playwright: seeded correct and wrong picks; the explanation appears; axe scan passes.

**Follow-ups from the ticket 02 review** (do these as part of this ticket):

- [ ] Keep each Drill's Levels in one place: `set_trainer/logic.js` lists them in both `DRILLS[].levels` and `SPREAD_SIZES`, so enabling a Drill means editing both. Move the Spread sizes into each `DRILLS` entry and derive the Levels from them.
- [ ] `checkAnswer` (`set_trainer/logic.js`) compares the pick count with the Drill's `pickSize` but then always checks three cards (`const [a, b, c] = …`). Make it check correctly for a one-card pick here (and two-card picks for Pair Up in ticket 06).
- [ ] Clearer names in `set_trainer/page.js`: `renderChoices()` draws the tabs, title, hint, Level buttons and mute (e.g. `renderSettings`); `choose(change)` applies a settings change (e.g. `applySettings`).
- [ ] The mute click handler in `set_trainer/page.js` repeats `choose`'s update → save → redraw steps without starting a new Puzzle. Share one path for both.
- [ ] Once Pick the Completer is enabled, add a Playwright test that the chosen Drill persists after a reload (ticket 02 could only test Level and mute). The test that Level buttons are hidden for Complete the Card and Full Game waits for ticket 07 or 09.

Ticket 04 review follow-ups:

- Page tests still assert internal CSS classes (`correct`, `wrong`, `revealed`, `shake`) in `_test/e2e/find-a-set.spec.js` and `_test/e2e/wrong-answer.spec.js`. Stats added no visible text or ARIA state for these. If this Drill adds some (e.g. a visible "wrong" reason), switch those assertions to it.
- `spreadCards` and `cardNames` now live in `_test/e2e/helpers.js`; `find-a-set.spec.js` still defines its own copies.
- Stats: a Puzzle left by switching Drill or Level isn't logged; a solve after a wrong pick leaves the streak at 0. Both follow the spec as written.
