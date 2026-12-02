# 13: Full Game: fill gaps from the last line when a Set is not refilled

Status: ready-for-agent
Blocked by: 08

**Situation:** a found Set is not refilled when the table has more than 12 cards or the deck is empty. This is common: every Set found right after a correct No Set call (15 cards) hits it. Today `findSet` closes up the table (`table.filter(...)`), so every card after the first gap moves, and with ticket 09 its key changes.

**What to build (confirmed by Eric: do it the way players do in a real game):** move the cards of the last line into the 3 gaps, so the grid loses its last line and every other card keeps its position and key. If some of the found cards were in the last line, only the remaining last-line cards move, into the gaps outside the last line.

- After shrinking, the grid keeps its direction and orientation, so every card stays in its grid cell and keeps its key. The cards grow back to the biggest size that fits the smaller table (capped as usual), so they may all shift a little on screen. Direction and orientation are re-chosen only on a new game or a resize (ticket 08).
- With 12 or fewer cards and the deck empty, the same rule applies (12 → 9, 9 → 6, …).

- [ ] `findSet` in `logic.js` builds the new table by the rule above. Table order stays "screen order", so the page needs no special case.
- [ ] Node tests: found Set entirely outside the last line; partly in it; entirely in it; deck empty with 12 cards; table of 18 and 21. In each, every card not in the Set and not in the last line keeps its index.
- [ ] e2e: after a correct No Set call and a found Set, the cards not in the Set and not in the last line keep their screen positions and keys.
