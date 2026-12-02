# 08: Card layout: 3 rows or 3 columns, best fit, Full Game growth

Status: ready-for-agent
Blocked by: 03, 07

**What to build:**
- **Candidates:** for every card Drill, lay the Spread out in exactly 3 rows or 3 columns, with portrait (100×140) or landscape (140×100) cards. Landscape cards place the symbols side by side, like a real Set card.
- **Choice:** compute all four candidates for the play area's width and height and the card count, and pick the one with the biggest cards that all fit without scrolling. Then cap the card's long side at about 200px. Recompute on resize and on a new Puzzle.
- **Given tray** (from ticket 07): a row above the Spread in a 3-column layout, a column to its left in a 3-row layout. Its cards are about 75% of Spread card size, and its size counts toward the fit.
- **Fill order:** cards fill the short side first. In a 3-column grid that is row by row; in a 3-row grid it is column by column. Each group of 3 cards is one line.
- **Full Game growth:** the grid's direction is chosen when a game is dealt. Dealt cards (a correct No Set call) add one line at the end of the long side; existing cards keep their positions. Reflow only on resize.
- Replace today's `--rows` and `max-width` CSS sizing.

**Open (confirm with Eric before building):** when a found Set is not refilled (more than 12 cards on the table, or the deck empty), the logic currently closes up the table, which moves cards. Proposed: move the cards of the last line into the gaps, so the grid loses one line and other cards stay put. This changes `findSet` in `logic.js` (table order) and its tests.

- [ ] Pure `chooseLayout({ width, height, count, given })` in `logic.js` → `{ lines: "rows" | "columns", cols, rows, orientation, cardWidth }`, with Node tests, including the cap and the tray.
- [ ] Landscape card drawing.
- [ ] Check by eye: each Drill and Level at about 375×740, 768×1024, 1280×800 and 1920×1080. Full Game at 12, 15, 18 and 21 cards, in both grid directions.
