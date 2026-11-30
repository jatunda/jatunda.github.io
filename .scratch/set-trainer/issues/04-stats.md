# 04: Stats

**What to build:** A stats panel for the current Drill and Level, for this sitting only. It shows Puzzles attempted, the first-try success rate, the current streak and the average time per solved Puzzle. Each Puzzle is timed from the moment it appears until it's solved. A Puzzle counts as a first-try success only with no wrong picks and no Give up; a wrong pick or Give up resets the streak.

**Blocked by:** 02, 03

**Status:** ready-for-agent

- [ ] Stats are kept separately for each Drill and Level, in memory only.
- [ ] Attempted, first-try rate, streak and average solve time all display and update after each Puzzle.
- [ ] A wrong pick or Give up resets the streak and doesn't count as a first-try success.
- [ ] Logic module exposes stats computation from an attempt log; Node tests cover rate, streak reset and average time.
- [ ] Playwright: seeded correct then wrong-then-correct Puzzles produce the expected stats text.
