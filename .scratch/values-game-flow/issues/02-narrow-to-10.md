# 02: Narrow it to 10

Status: ready-for-agent
Blocked by: 01

Parent: `.scratch/values-game-flow/spec.md`

**What to build:** A visitor with more than 10 Values in *A lot* gets Narrow it to 10 (the Pare-down) in place of the stand-in.
- **Columns:** the *A lot* Values are dealt round-robin into hand-kept columns, as many 9rem columns as fit: 2 on a phone and up to 4 on a desktop.
- **Letting go:** tapping a Value lets it go. It leaves its column, the column closes up, and it appears greyed at the end of "Let go".
- **Balancing:** whenever a column is 2 or more longer than the shortest, its last Value moves to the end of the shortest.
- **Bringing back:** tapping a greyed Value brings it back to the end of the shortest column.
- **At 10:** the 10 look picked (plum edge, blush ring, soft shadow, tick) and refuse taps. The count reads "14 left · let go of 4 more", then "Your 10", and Continue works only at 10 and leads to Your 10.
- Every tap is undoable with Undo. Motion comes in ticket 05; here changes are instant.

The balancing rule, from the prototype (branch `prototype/values-game-flow`):

```js
// After every letGo: while one column is 2 or more longer than the shortest,
// its last Value moves to the end of the shortest.
function balance(cols) {
  for (;;) {
    const lens = cols.map((c) => c.length), L = lens.indexOf(Math.max(...lens)), S = lens.indexOf(Math.min(...lens));
    if (lens[L] - lens[S] < 2) return;
    cols[S].push(cols[L].pop());
  }
}
```

**Seams:** Seam 1 (logic module in Node) and Seam 2 (page in a browser).

- [ ] Unit: the round-robin deal; `letGo` appends to "Let go"; `bringBack` adds to the end of the shortest column.
- [ ] Unit: balancing, checked by column contents after a sequence of moves, including a case where a column's last Value moves across.
- [ ] Unit: `letGo` at 10 is refused; continuing below or above 10 is refused.
- [ ] E2E: a Run with 16 *A lot* narrows to 10, continues to Your 10 and on to a Top 10 drawn only from those 10.
- [ ] E2E: a greyed Value brought back returns to the columns; the count line follows every tap.
- [ ] E2E: at 10 the 10 look picked and a tap on one changes nothing; Continue is enabled only at 10.
- [ ] E2E: the column count is 2 at `phone` and 4 at `desktop`.
- [ ] E2E: Undo takes back a let-go and a bring-back; Back from the first Narrow it to 10 screen returns to the last card.
