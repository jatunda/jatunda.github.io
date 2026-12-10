# 05: Next / New game slot

Status: ready-for-agent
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
