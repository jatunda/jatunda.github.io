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

Review follow-ups:

- The "?" slot count comes from the logic module's `SET_SIZE`, so the page doesn't hard-code a Set's size.
- Left as is:
  - The page tracks which rows are right and calls the Puzzle solved when all four are. This is per-Puzzle UI progress; each Value is still graded by `checkAnswer`.
  - `revealAnswer` returns `{ card }` here and `{ picks }` for the other Drills.
  - `ruleReason` builds the rule's wording in the logic module, because the wording is the rule. `failureReason` returns data that the page words.
  - A Value already picked wrong stays enabled, and picking it again counts as another wrong pick.
  - Number Values are named "1"/"2"/"3", read within the "number" group.
  - `say()` (repeat-safe live region) is only used by this Drill so far.

Drill dispatch refactor (follow-up, at the user's request): the seven Drill-specific `if`s are gone.

- Each `DRILLS` entry carries `generate(level, size, rng)` and `answerBy` (`"cards"` or `"values"`). `ready` is derived from `generate`, and `generatePuzzle` adds `drill` and `level` to the result.
- `checkAnswer` and `revealAnswer` dispatch through `ANSWERS[answerBy]`, which holds `{ check, reveal }`.
- The page dispatches through `ANSWER_UI[answerBy]`: `{ el, render, key, giveUp }`. Hints and Give up wording are one `TEXT` map keyed by Drill.
- A new Drill adds one `DRILLS` entry (plus a `TEXT` entry), and a new answer kind adds one `ANSWERS` and one `ANSWER_UI` entry. (Ticket 08 changed this for the No Set call: it is a `noSetCall` flag on the Drill, not an answer kind, because those Drills answer by cards too.)
