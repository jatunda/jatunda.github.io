# 04: Stats

**What to build:** A stats panel for the current Drill and Level, for this sitting only. It shows Puzzles attempted, the first-try success rate, the current streak and the average time per solved Puzzle. Each Puzzle is timed from the moment it appears until it's solved. A Puzzle counts as a first-try success only with no wrong picks and no Give up; a wrong pick or Give up resets the streak.

**Blocked by:** 02, 03

**Status:** ready-for-agent

- [x] Stats are kept separately for each Drill and Level, in memory only.
- [x] Attempted, first-try rate, streak and average solve time all display and update after each Puzzle.
- [x] A wrong pick or Give up resets the streak and doesn't count as a first-try success.
- [x] Logic module exposes stats computation from an attempt log; Node tests cover rate, streak reset and average time.
- [x] Playwright: seeded correct then wrong-then-correct Puzzles produce the expected stats text.

## Comments

Ticket 03 review follow-ups:

- The page's `state.over` flag means "solved or given up". Give up is a failed Puzzle, so stats must log the Give up itself (`giveUp()` in `set_trainer/page.js`), not infer success from `state.over`.
- Page tests still check internal CSS classes (`correct`, `wrong`, `revealed`, `shake`). If the stats work adds visible text or ARIA state for these, switch the assertions to it.
