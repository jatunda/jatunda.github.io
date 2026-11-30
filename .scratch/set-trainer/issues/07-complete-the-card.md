# 07: Complete the Card

**What to build:** The Complete the Card Drill (no Levels). Two cards are shown with four rows (number, shape, color, shading) of three Value buttons each. Each row is graded the moment you pick. A wrong pick buzzes and explains the rule for that attribute (e.g. "red + green → purple: when two differ, take the third"; "both striped → striped: when two match, keep it"), and you keep picking until the row is right. Once all four rows are right, the completing card is drawn and the Puzzle is solved.

**Blocked by:** 04

**Status:** done

- [x] Four rows of three named Value buttons; each pick is graded immediately.
- [x] A wrong pick gives the wrong-answer feedback plus the rule explanation; you can keep picking in that row.
- [x] Any wrong pick means the Puzzle isn't a first-try success.
- [x] Once all rows are correct, the completing card is shown and the Puzzle counts as solved.
- [x] Give up fills in the answer. Values have keyboard shortcuts. Stats work.
- [x] Playwright: seeded wrong-then-right picks show the explanation and then solve; axe scan passes.

## Comments

Implementation notes:

- Logic: `generatePuzzle("complete-the-card", level, rng)` deals two given cards and an empty Spread (any Level is accepted). `checkAnswer` takes `{ attribute: "color", value: 0-2 }`; a wrong Value returns `reason` from `ruleReason(a, b, i)`: `{ attribute, values, answer, rule }`, where `rule` is the words, e.g. "red + green → purple: when two differ, take the third". `revealAnswer` returns `{ card }`.
- Page: Value rows are a "Completing card" group with one group per attribute. Each button is named by its Value and has a key hint beside it (keys 1-9, a-c, row by row). A right Value locks its row (the other two are disabled). A wrong one flashes red, buzzes, shakes the rows and shows "Wrong color (…rule…). Try again." When all four rows are right, the completing card replaces the "?" slot.
- The "?" slot count is now `3 - given.length` (cards still needed for a Set), not `pickSize`.
- A repeated status message is cleared and set again so screen readers announce it twice (`say`).
