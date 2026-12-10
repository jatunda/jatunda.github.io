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
