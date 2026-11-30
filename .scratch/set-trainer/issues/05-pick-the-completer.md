# 05: Pick the Completer

**What to build:** The Pick the Completer Drill. Two given cards are shown above a Spread of 3 / 6 / 10 cards (Easy / Medium / Hard), and you choose the completing card. Exactly one card is correct. Hard includes at most 2 near misses. A wrong pick names the attribute that broke the Set, e.g. "color: red, green, green".

**Blocked by:** 04

**Status:** resolved

- [x] Generation: the right Spread size, exactly one completing card, no duplicates, and at most 2 near misses on Hard (Node tests over many seeds).
- [x] Logic module returns the broken attribute(s) and their values for a failed trio (Node tested).
- [x] Selecting one card checks it immediately.
- [x] A wrong pick gives the full wrong-answer feedback plus the explanation.
- [x] Stats, Give up and keyboard selection work for this Drill.
- [x] Playwright: seeded correct and wrong picks; the explanation appears; axe scan passes.

**Follow-ups from the ticket 02 review** (do these as part of this ticket):

- [x] Keep each Drill's Levels in one place: `set_trainer/logic.js` lists them in both `DRILLS[].levels` and `SPREAD_SIZES`, so enabling a Drill means editing both. Move the Spread sizes into each `DRILLS` entry and derive the Levels from them.
- [x] `checkAnswer` (`set_trainer/logic.js`) compares the pick count with the Drill's `pickSize` but then always checks three cards (`const [a, b, c] = …`). Make it check correctly for a one-card pick here (and two-card picks for Pair Up in ticket 06).
- [x] Clearer names in `set_trainer/page.js`: `renderChoices()` draws the tabs, title, hint, Level buttons and mute (e.g. `renderSettings`); `choose(change)` applies a settings change (e.g. `applySettings`).
- [x] The mute click handler in `set_trainer/page.js` repeats `choose`'s update → save → redraw steps without starting a new Puzzle. Share one path for both.
- [x] Once Pick the Completer is enabled, add a Playwright test that the chosen Drill persists after a reload (ticket 02 could only test Level and mute). The test that Level buttons are hidden for Complete the Card and Full Game waits for ticket 07 or 09.

Ticket 04 review follow-ups:

- Page tests still assert internal CSS classes (`correct`, `wrong`, `revealed`, `shake`) in `_test/e2e/find-a-set.spec.js` and `_test/e2e/wrong-answer.spec.js`. Stats added no visible text or ARIA state for these. If this Drill adds some (e.g. a visible "wrong" reason), switch those assertions to it.
- `spreadCards` and `cardNames` now live in `_test/e2e/helpers.js`; `find-a-set.spec.js` still defines its own copies.
- Stats: a Puzzle left by switching Drill or Level isn't logged; a solve after a wrong pick leaves the streak at 0. Both follow the spec as written.

## Comments

Review follow-ups (left for later):

- `failureReason` returns Values as display strings ("1", "red"), so the logic module makes a presentation choice. This is fine while the page is the only caller.
- Drill-specific code is still in `generatePuzzle` (an `if` on the Drill id) and in the page's `HINTS`/`REVEALED` maps. As more Drills are added, consider making a generator a field on each `DRILLS` entry.
- Design choice: Hard always plants exactly 2 near misses. Easy and Medium never have any. The spec says "up to two". If Hard feels too predictable, pick 0–2 at random.
- Older page tests still use `.revealed`, `correct` and `wrong` classes to find cards. Give up now names the revealed cards in the status, and the tests check that text.
