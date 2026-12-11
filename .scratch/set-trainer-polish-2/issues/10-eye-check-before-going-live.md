# 10: Eye check before going live

Status: closed
Blocked by: 01, 02, 06, 07, 08, 09

**What to build:** One QA pass by eye over the whole round, with the committed tools in `_test/qa/` (screenshots, pixel compare against the base ref), at the window sizes each screen change touches, plus one code review of the round. Eric reviews the screenshots before anything goes live. See the spec's Testing Decisions ("Eye check").

**Seams:** none (by eye).

- [ ] Screenshots: Next / New game sizes and colour on phone and desktop
- [ ] Screenshots: the toast's position, drift and fade; the smaller shake
- [ ] Screenshots: the strike-through on cards and Values; the Complete the Card Hint line
- [ ] Screenshots: the Previous answer popover (Puzzle, "no Set" and Full Game cases)
- [ ] Screenshots: the Full Game deal animation
- [ ] Screenshots: the phone bar with the Stats icon at 360 px
- [ ] Screenshots: both icons in a light and a dark browser tab, at 16 and 32 px, and as a 180 px home-screen icon on black
- [ ] Pixel compare against the base ref shows no unintended changes
- [ ] Eric has reviewed the screenshots

## Comments

**2026-12-11, Eric's eye check:** the screenshots are approved. On QA's concerns:
- The strike-through look is fine as it is.
- No need to clear a wrong-answer toast on a solve.
- Ruled-out explanations ("Not this one: …", "There is no Set here.") get a calmer colour than wrong answers. **Done** (841ff2b): the page's grey `--muted`, 8.8:1 contrast.
- The Set Trainer tab icon at 16 px stays as it is.
- Set or No Set's buttons wrapping unevenly at 320×480: rebalance. **Done** (8c020c7): under 700 px, Hint and No Set share each wrapped line's free width. QA of only these two changes: before/after screenshots looked right.
- "Pick the Completer" cut short in the phone bar at 360 px: fine as it is.
- The helpers' own choices are all confirmed: focus after Backspace, No Set dropping "(Space)" under 360 px, the popover's 36–64 px cards, Instant waiting about 300 ms, and no Stat for a struck tap in Pick the Completer.

**2026-12-11, code review of the eye-check changes (be048b1..6afc6fb):** Ready, with no P0–P2. Every reader was Claude (the codex CLI isn't installed). Three P3s, all fixed:
- The spec still said the toast is for wrong answers only, and that Hint and No Set keep their size. The spec now records both decisions.
- `PHONE_WIDTH = 700` was written out in two specs. Both now use `BOUNDARIES.sidebarSmallest.width`.
- `sayWrong(text, ruledOut)` had a boolean flag and a name that covered only one kind. It is now `showToast(text, kind)`, with kind `"wrong"` or `"ruled-out"`.

The Adversarial reader checked every width from 260 to 699 px, 1 px at a time: every line of the button row fills the row.

**2026-12-11:** closed. Shipped to master and deployed to GitHub Pages in c069852.
