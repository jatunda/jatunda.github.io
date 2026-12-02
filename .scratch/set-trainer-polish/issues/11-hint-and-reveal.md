# 11: Hint and Reveal answer replace Give up

Status: ready-for-agent
Blocked by: 02

**What to build:** The Give up button becomes **Hint**. Each press reveals more. When the next step would give the full answer, the label becomes **Reveal answer**, which does what Give up did: in a Puzzle it shows the answer and fails the Puzzle; in Full Game it shows a Set (or says there is none), marks the game as Revealed, and the game goes on. The button is neutral in both states, not red. No key is bound to it. Hint steps per Drill:

| Drill | Each Hint | Becomes Reveal answer when |
|---|---|---|
| Complete the Card | Fills in the next unsolved attribute row (marked as revealed; it counts as right) | One unsolved row is left |
| Pick the Completer, Easy | No Hints: the button is Reveal answer from the start | Always |
| Pick the Completer, Medium and Hard | Names one attribute of the completing card ("It is purple.") and dims the Spread cards that attribute rules out | 3 Hints used, or the next Hint would leave only the answer undimmed |
| Pair Up | Outlines one card of a valid pair and names it | After 1 Hint |
| Find a Set | Outlines the 1st card of a Set, then the 2nd (the same Set) | After 2 Hints |
| Set or No Set | No Hints: the button is Reveal answer from the start (any Hint would give away whether a Set exists) | Always |
| Full Game | Like Find a Set, for the current table. On a table with no Set, the button still reads Hint, so the label leaks nothing. Pressing it says "There is no Set here. Make a No Set call." and counts as a Hint | After 2 Hints on a table with a Set |

**Pick the Completer details (Medium and Hard):**
- Attributes are tried in the order number, shape, color, shading. Skip an attribute that would dim no card that is still undimmed.
- If no attribute is left that dims a card without leaving only the answer undimmed, the button is Reveal answer.
- Dimmed cards stay tappable. Tapping one is a wrong pick as usual.

**General:**
- Hinted cards are outlined only, not selected: you still pick them. The outline is distinct from the selection and the Reveal outline, and not by color alone. The Hint text goes in the status line, so screen readers hear it.
- Hint state resets with each new Puzzle, and in Full Game whenever the table changes.
- **Stats:** a log entry gains `hints` (in Full Game, the total for the game). First-try needs no wrong pick, no Hint and no Reveal. A Hinted solve is solved, counts toward the times, and ends the streak. Rename `gaveUp` to `revealed` throughout `logic.js`, `page.js` and the tests (glossary: **Reveal**, avoid "give up"), including the `giveUp*` functions and `#give-up` id.

- [ ] The Hint ladder is pure in `logic.js`: `nextHint(puzzle, hintsSoFar, progress)` → `{ kind: "hint", ... }` (what to outline, dim or fill, and the message) or `{ kind: "reveal" }`. `progress` is `rowsRight` for Complete the Card and unused otherwise. Node-tested per Drill, including: the Pick the Completer order, skip and stop rules; Pick the Completer Easy always `reveal`; Find a Set's two Hints naming cards of one Set; Full Game's no-Set table; Set or No Set always `reveal`.
- [ ] `computeStats` Node tests: a Hinted solve is not first-try, ends the streak and counts in Avg (and Median, if ticket 05 has landed).
- [ ] e2e: per Drill, Hint until the label reads Reveal answer, then Reveal. The stats show a Hinted solve as not first-try. Update the tests that click "Give up".
