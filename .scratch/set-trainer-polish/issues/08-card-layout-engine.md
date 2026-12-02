# 08: Card layout: 3 rows or 3 columns, best fit, Full Game growth

Status: ready-for-agent
Blocked by: 03, 07

**What to build:**
- **Candidates:** for every Drill with a Spread, lay the Spread out in exactly 3 rows or 3 columns, with portrait (100×140) or landscape (140×100) cards. Landscape cards place the symbols side by side, like a real Set card.
- **Choice:** compute all four candidates for the play area's width and height and the card count, and pick the one with the biggest cards that all fit without scrolling. Ties go to 3 columns, then portrait. Then cap the card's long side at about 200px.
- **Available size:** the play area left after the Instructions, the status line and the action buttons. Give the status line a fixed reserved height (two lines), so a long wrong-answer message (ticket 02) does not push cards off screen and does not trigger a re-layout.
- **When to recompute:** on a new Puzzle and whenever the play area's size changes (a `ResizeObserver` on it, so a window resize, a rotation and collapsing the Instructions in ticket 10 are all covered). Not on selection, wrong picks or status text.
- **Given tray** (from ticket 07): always 3 items (given cards plus "?" slots). A row above the Spread in a 3-column layout, a column to its left in a 3-row layout. Its cards are about 75% of Spread card size, and its size counts toward the fit.
- **Complete the Card** has no Spread: its tray and Value grid keep today's layout, apart from the tray look from ticket 07. `chooseLayout` is not used there.
- **Fill order:** cards fill the short side first. In a 3-column grid that is row by row; in a 3-row grid it is column by column. Each group of 3 cards is one line.
- **Full Game growth:** the grid's direction (3 rows or 3 columns) is chosen when a game is dealt and when the play area's size changes, never on growth. `callNoSet` already appends the 3 new cards to the end of `table`, and with the fill order above that is one new line at the end of the long side, so existing cards keep their positions without a logic change. On growth, existing cards move as little as possible: keep the direction and the orientation, keep the card size if the new line still fits, and shrink the cards only as much as needed to fit.
- **Full Game plans for growth** (decided by Eric after the first build): when a game is dealt (and on a resize), pick the direction and orientation that give the biggest cards at **18** cards, then size the cards for the current count within them. On a 375×740 phone that is 3 columns of landscape cards (about 107 / 107 / 93 / 78px wide at 12 / 15 / 18 / 21) instead of 3 rows of portrait cards (78 / 60 / 48 / 40px). The direction never changes during a game except on a resize. The Puzzle Drills keep plain best fit for their count.
- **Full Game shrinking** keeps today's `findSet` behaviour (the rest of the table closes up). Ticket 13 changes it to fill the gaps from the last line; on shrinking, direction and orientation stay fixed and the cards grow back to the biggest size that fits (`chooseLayout` with `lines` and `orientation` but no `maxCardWidth`).
- Replace today's `--rows` and `max-width` CSS sizing (`setRows` in `page.js`, `.spread` and `.given` in `style.css`).

- [ ] Pure `chooseLayout({ width, height, count, given, lines, orientation, maxCardWidth })` in `logic.js` → `{ lines: "rows" | "columns", cols, rows, orientation: "portrait" | "landscape", cardWidth, cardHeight }`. `given` is 0 or 3 (tray items). `lines` and `orientation`, when passed, fix the direction and orientation (Full Game growth); then the result is the biggest size that fits, capped at the `maxCardWidth` passed in (the current size). Node tests: a tall narrow area picks 3 columns, a wide short area picks 3 rows, the 200px cap, the tray counted in both directions, a fixed `lines` and `orientation` with and without a `maxCardWidth`, and that the result always fits inside `width × height`.
- [ ] Landscape card drawing (a 140×100 viewBox, symbols in a row).
- [ ] e2e: for each Drill and Level, and Full Game at 21 cards (seeded, after No Set calls), there is no page scroll at 375×740 and at 1280×720 (`scrollHeight <= innerHeight` and `scrollWidth <= innerWidth`).
- [ ] e2e: in Full Game, after a correct No Set call, the first 12 cards keep their grid cells and keys, and (at a viewport where the new line fits at the current size) their exact screen positions.
- [ ] Check by eye: each Drill and Level at about 375×740, 768×1024, 1280×800 and 1920×1080. Full Game at 12, 15, 18 and 21 cards, in both grid directions.
