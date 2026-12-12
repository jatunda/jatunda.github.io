# 02: Shortlist rules

Status: ready-for-agent
Blocked by: 01

Parent: `.scratch/values-game/spec.md`

**What to build:** The Shortlist screen guides the visitor. A short instruction line says to tick every Value that matters to them. A live count shows how many are ticked. Below 3, Start is disabled and a message says at least 3 are needed. Ticking exactly 3 and pressing Start skips the Matchups and shows those 3 as an unranked Top 3.

**Seams:** Seam 1 (logic module) and Seam 2 (page in a browser).

- [ ] Unit test: a Shortlist of exactly 3 gives an unranked Top 3 with no Matchups. A Shortlist of fewer than 3 is rejected.
- [ ] E2E: the instruction line shows on the Shortlist screen.
- [ ] E2E: the count follows both ticking and unticking.
- [ ] E2E: with 0, 1 or 2 ticked, Start is disabled and the "at least 3" message shows. With 3 or more, Start is enabled and the message is gone.
- [ ] E2E: exactly 3 ticked leads straight to an unranked Top 3 (no ranks shown), with no Matchup screen.
- [ ] The full gate passes.
