# 11: Hint and Reveal answer replace Give up

Status: ready-for-agent
Blocked by: 02

**What to build:** The Give up button becomes **Hint**. Each press reveals more. When the next step would give the full answer, the label becomes **Reveal answer**, which does what Give up did and fails the Puzzle. The button is neutral in both states, not red. Hint steps per Drill:

| Drill | Each Hint | Becomes Reveal answer when |
|---|---|---|
| Complete the Card | Fills in the next unsolved attribute row (marked as revealed) | One unsolved row is left |
| Pick the Completer | Names one attribute of the completing card ("It is purple.") and dims the Spread cards that attribute rules out | 3 Hints used, or the next Hint would leave only the answer undimmed |
| Pair Up | Outlines one card of a valid pair and names it | After 1 Hint |
| Find a Set | Outlines the 1st card of a Set, then the 2nd | After 2 Hints |
| Set or No Set | No Hints: the button is Reveal answer from the start (any Hint would give away whether a Set exists) | Always |
| Full Game | Like Find a Set, for the current table. On a table with no Set, the button still reads Hint, so the label leaks nothing. Pressing it says "There is no Set here. Make a No Set call." | After 2 Hints on a table with a Set |

- Hinted cards are outlined only, not selected: you still pick them.
- Hint state resets with each new Puzzle, and in Full Game whenever the table changes.
- **Stats:** a log entry gains `hints`. First-try needs no wrong pick, no Hint and no Reveal. A Hinted solve is solved, counts toward the times, and ends the streak. Rename `gaveUp` to `revealed` throughout (glossary: **Reveal**, avoid "give up").

- [ ] The Hint ladder is pure in `logic.js`: `nextHint(puzzle, hintsSoFar, progress)` → a step, or "reveal". Node-tested per Drill, including the Pick the Completer dimming rule and Full Game's no-Set table.
- [ ] e2e: per Drill, Hint then Reveal answer. The stats show a Hinted solve as not first-try. Update the tests that click "Give up".
