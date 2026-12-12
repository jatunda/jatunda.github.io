# 04: Saved Top 3 and Try again

Status: ready-for-agent
Blocked by: 02

Parent: `.scratch/values-game/spec.md`

**What to build:** A finished Run saves its Top 3 (the three Values, and whether they are ranked) under one local storage key for this page, replacing any earlier one. A returning visitor opens the page to their latest Top 3 with a "Try again" button. Try again opens an empty Shortlist. A visitor with nothing saved opens on the Shortlist screen. Reloading or closing the tab mid-Run discards the Run, and the saved Top 3 is kept untouched. An unreadable saved value counts as nothing saved.

**Seams:** Seam 1 (logic module) and Seam 2 (page in a browser).

- [x] The logic module turns stored text into a Top 3, or nothing, and turns a Top 3 into stored text.
- [x] Unit test: a ranked and an unranked Top 3 each survive the round trip. Missing, malformed or wrong-shaped text reads as nothing saved.
- [x] E2E: after a finished Run, reloading shows the same Top 3 and Try again.
- [x] E2E: reloading mid-Run shows the earlier saved Top 3 (or the Shortlist screen if none was saved) and no Matchup. The saved Top 3 is unchanged.
- [x] E2E: Try again opens a Shortlist with nothing ticked. Finishing that Run replaces the saved Top 3.
- [x] E2E: a visitor with nothing saved, or with garbage under the key, opens on the Shortlist screen with no console errors.
- [x] The full gate passes.
