# 10: Eye check before going live

Status: ready-for-agent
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
- Ruled-out explanations ("Not this one: …", "There is no Set here.") get a calmer colour than wrong answers. **To do.**
- The Set Trainer tab icon at 16 px stays as it is.
- Set or No Set's buttons wrapping unevenly at 320×480: rebalance. **To do.** QA only this change, not the whole round.
- "Pick the Completer" cut short in the phone bar at 360 px: fine as it is.
- The helpers' own choices are all confirmed: focus after Backspace, No Set dropping "(Space)" under 360 px, the popover's 36–64 px cards, Instant waiting about 300 ms, and no Stat for a struck tap in Pick the Completer.
