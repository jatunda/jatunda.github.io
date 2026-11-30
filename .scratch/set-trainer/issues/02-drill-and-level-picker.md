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

**Follow-ups from the ticket 01 review** (do these as part of this ticket):

- [ ] Cards keep playing-card proportions on short screens: `.card` in `set_trainer/style.css` combines `aspect-ratio` with `max-height: 34vh`, which squashes the card while the SVG stays in proportion.
- [ ] Rename the shuffled pool in `generatePuzzle` (`set_trainer/logic.js`) from `deck` to e.g. `pool`, so it doesn't clash with the Full Game deck.
- [ ] Move the "a pick is three cards" rule out of `set_trainer/page.js` (`if (selected.length === 3) check();`) into the logic module, e.g. by exposing the pick size per Drill. The page module holds no game rules.
- [ ] Easy (6) and Hard (12) Find a Set sizes already exist in the logic module and its unit tests; wire them to the Level buttons rather than re-adding them.
- [ ] Optional cleanups: assert visible feedback in the page tests instead of the `correct`/`wrong` CSS classes; share the trio loop between unit tests; derive `COLORS` order in `page.js` from `T.VALUES.color`; clearer names (`el` → `svgEl`, `busy`, single letters in `cardName`); hold the page's Puzzle state in one object.
