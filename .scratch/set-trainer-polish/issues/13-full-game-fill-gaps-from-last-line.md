# 13: Full Game: fill gaps from the last line when a Set is not refilled

Status: needs-info
Blocked by: 08

**Open: confirm with Eric before building.**

**Situation:** a found Set is not refilled when the table has more than 12 cards or the deck is empty. This is common, not an edge case: every Set found right after a correct No Set call (15 cards) hits it. Today `findSet` closes up the table (`table.filter(...)`), so every card after the first gap moves, and with ticket 09 its key changes.

**Proposed:** move the cards of the last line into the 3 gaps, so the grid loses its last line and every other card keeps its position and key. If some of the found cards were in the last line, only the remaining last-line cards move, into the gaps outside the last line.

**Question for Eric:** take the proposal, or keep the close-up? And after shrinking, should the grid's direction (ticket 08) stay as it was, or be re-chosen?

**What to build (if confirmed):**
- [ ] `findSet` in `logic.js` builds the new table by the rule above. Table order stays "screen order", so the page needs no special case.
- [ ] Node tests: found Set entirely outside the last line; partly in it; entirely in it; deck empty with 12 cards; table of 18 and 21.
- [ ] e2e: after a correct No Set call and a found Set, the cards not in the Set and not in the last line keep their screen positions and keys.
