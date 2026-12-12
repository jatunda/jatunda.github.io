# 06: Strong pass

Status: ready-for-agent
Blocked by: 03

Parent: `.scratch/values-game/spec.md`

**What to build:** A Shortlist of 12 or more goes to a second tick screen, "Which strongly resonate?", before the Matchups. It lists the Shortlist in the list's order, none picked, with the line "Pick at least 3 that strongly resonate with you." A live count reads "N picked · pick at least 3 to continue"; Continue is disabled below 3. The Matchups play only the picks, and exactly 3 picks give an unranked Top 3. The results show only the Top 3. A Shortlist of 11 or fewer goes straight to the Matchups. The Shortlist's own wording stays as it is.

**Seams:** Seam 1 (logic module) and Seam 2 (page in a browser).

- [x] Unit test: 11 Values need no Strong pass; 12 and 72 do.
- [x] E2E: 11 ticked goes straight to a Matchup.
- [x] E2E: 12 ticked opens the Strong pass with only those Values, in the list's order, none picked, focus on its heading.
- [x] E2E: below 3 picked Continue is disabled and the "at least 3" message shows; from 3 it is enabled.
- [x] E2E: the Matchups play only the picks (4 picks: at most 5 Matchups), and the results show only the Top 3.
- [x] E2E: exactly 3 picks give an unranked Top 3.
- [x] E2E: the Strong pass screen fits a phone and a desktop with 44px targets, and passes axe (layout spec's screen list).

## Comments

Owner's decision after the first build: idea 1 of three discussed (a second list pass; a one-at-a-time yes/no step; one pass with three levels). Threshold 12; at least 3 picks, Continue greyed out below that; picks not shown on the results; the first screen's wording unchanged.
