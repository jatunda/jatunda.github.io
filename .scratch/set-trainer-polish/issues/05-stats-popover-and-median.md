# 05: Stats in a popover; add Median time

Status: ready-for-agent
Blocked by: 03

**What to build:**
- Remove the inline stats section. The small stats icon (accessible name "Stats", `aria-expanded`) opens a popover with Attempted, First try, Streak, Avg time and **Median time**, for the current Drill and Level. It closes on Esc or a click outside, and focus returns to the icon. It shares its popover code with ticket 04 (see there).
- If a Puzzle ends while the popover is open, the numbers update.
- Median time covers solved Puzzles only, like Avg. Show "–" when there are none.
- Full Game's game-over summary stays on the page.

- [ ] `computeStats` returns `medianSolveMs` (Node tests: odd count, even count (mean of the middle two), none → `null`, given-up Puzzles excluded). The flag is `gaveUp` until ticket 11 renames it to `revealed`.
- [ ] e2e: `stats.spec.js` and other stats reads open the popover. axe scan of the open popover.
