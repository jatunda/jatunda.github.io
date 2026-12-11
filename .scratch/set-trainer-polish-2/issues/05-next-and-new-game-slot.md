# 05: Next / New game slot

Status: closed
Blocked by: 03

**What to build:** A bigger, easier Next that never moves anything.
- Next is invisible while it can't be used (also hidden from screen readers; Enter does nothing) but keeps its space; it appears in place.
- Mouse or trackpad (fine pointer): about 52 px tall, at least 160 px wide. Touch at phone width: Next takes the free width of the action row, about 56 px tall, and grows up to about 72 px into spare height the card layout leaves (cards limited by width or by their size cap). The cards never get smaller for Next, and Next's growth must not change the board's size (no relayout loop).
- Hint and No Set stay about as they are.
- Full Game: the slot holds **New game** instead, same size, green with readable white text, invisible during the game and shown when the deck runs out; Enter starts it. The game-over summary stays; its own New game button goes.
See the spec's "Next and New game".

**Seams:** the page in a browser (Playwright).

- [ ] E2E: the slot's box is the same before and after Next appears; Next is out of the accessibility tree while unusable
- [ ] E2E: Next meets the fine-pointer minimum size, and at phone width with touch it fills the free row width at 56 px or more
- [ ] E2E: at every size in `sizes.js`, card sizes are at least today's
- [ ] E2E: in Full Game, New game appears in the same slot at game over and Enter starts a new game

## Comments

**2026-12-10, Eric's decisions (implementation):**
- Removing the status line freed enough height for the taller Next only where the status line had its own row. Where it sat beside the buttons (laptop, landscape, short windows, Full Game), a 52–56 px Next would have made cards smaller. Accepted fix: the gap between the cards and the button row shrinks from 10 px to 2 px with a mouse, and to about 2 px on a touch phone, so cards keep their size and Next keeps its full size.
- Full Game at phone width (under 700 px): the slot never widens the row, so the row stays on one line during the game. On the narrowest phones New game is narrow: "(Enter)" drops and it shows a smaller "New / game" on two lines.
- "Phone width" means under 700 px wide (the compact bar's width). Touch phones held sideways at 740–844 px get the mouse sizes.
- With a mouse in a window under 700 px wide, Next may take just the row's free width, even under 160 px, so the cards keep their size: the current behaviour stays (2026-12-10, after code review). `_test/e2e/next-slot.spec.js` pins it ("with a mouse at 280x400" and "500x400").

**2026-12-11:** closed. Shipped to master and deployed to GitHub Pages in c069852.
