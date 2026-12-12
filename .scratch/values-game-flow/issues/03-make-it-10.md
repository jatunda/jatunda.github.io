# 03: Make it 10

Status: ready-for-agent
Blocked by: 01

Parent: `.scratch/values-game-flow/spec.md`

**What to build:** A visitor with fewer than 10 Values in *A lot* gets Make it 10 (the Top-up) in place of the stand-in.
- **Groups:** the tiles sit in groups: "Matter a lot", "Matter some", and "Matter a little" only when *A lot* plus *Some* make fewer than 10.
- **Preselection:** the *A lot* Values start picked, and so do the *Some* Values when *A lot* plus *Some* make 10 or fewer.
- **Toggles:** every tile is a toggle, and none is locked; preselected ones can be unpicked.
- **At 10:** the unpicked tiles close, and the picked ones look picked (glow and tick). The count reads "7 of 10 · add 3 more", then "Your 10", and Continue works only at 10 and leads to Your 10.
- Every tap is undoable with Undo.

**Seams:** Seam 1 (logic module in Node) and Seam 2 (page in a browser).

- [ ] Unit: preselection with *A lot* plus *Some* at 10 or fewer (both picked) and with more (only *A lot* picked).
- [ ] Unit: `toggle` picks and unpicks, including a preselected Value; a pick past 10 is refused; continuing below 10 is refused.
- [ ] E2E: a Run with 6 *A lot* tops up to 10 from "Matter some" and finishes with a Top 10 of those 10.
- [ ] E2E: a Run with 4 *A lot* and 3 *Some* shows all 7 picked and the "Matter a little" group, and tops up from it.
- [ ] E2E: at 10 the unpicked tiles are disabled and Continue is enabled; unpicking one reopens them.
- [ ] E2E: Undo takes back a pick; Back from the first Make it 10 screen returns to the last card.
