# 02: Choosing a Drill and Level

**What to build:** Tabs for all six Drills (only Find a Set is active until its Drill ticket lands; the rest are shown but disabled), and Easy/Medium/Hard buttons. Find a Set uses 6/9/12 cards. Switching Drill or Level immediately starts a fresh Puzzle. The page remembers the last Drill, Level and mute setting across reloads.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] The six Drill tabs show, in order: Complete the Card, Pick the Completer, Pair Up, Find a Set, Set or No Set, Full Game.
- [ ] Level buttons show for Drills 2–5 and are hidden for Complete the Card and Full Game.
- [ ] Find a Set Spreads are 6 / 9 / 12 cards on Easy / Medium / Hard.
- [ ] Switching Drill or Level starts a new Puzzle immediately.
- [ ] The last Drill, Level and mute setting persist after a reload. If browser storage is blocked, the page still works, using defaults.
- [ ] Playwright: Level switch changes the Spread size; the selection persists after a reload; axe scan passes.
