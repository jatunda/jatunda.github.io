# 04: Saved Top 10

Status: ready-for-agent
Blocked by: 01

Parent: `.scratch/values-game-flow/spec.md`

**What to build:** A finished Top 10 is kept for the visitor's next visit, and the words describing the game match the new flow.
- **Saving:** it's saved under the new storage key `values-game:top10` only when a Run finishes, replacing any earlier one. Backing out of the Top 10 into Order keeps the saved result, and finishing again replaces it.
- **Returning:** a returning visitor opens on "Your last top 10", with Try again and the Undo/Back button disabled.
- **Ignored:** an old saved Top 3 (under `values-game:top3`), garbage, or storage that is blocked all mean the visitor opens on the first card. The page never reads or writes the old key.
- **Leaving:** reloading or leaving mid-Run discards the Run.
- **Wording:** the page's meta description and the home page link's text in both its page lists change from "find the three … two at a time" to the new flow, for example "sort your personal values and find your top 10".

**Seams:** Seam 1 (logic module in Node) and Seam 2 (page in a browser).

- [ ] Unit: `top10ToText`/`top10FromText` round-trip; missing, broken, wrong-length, duplicate or old-Top-3 text reads as nothing.
- [ ] E2E: after a finished Run, a reload shows Your last top 10 in the same order, with Try again; Try again then a finished Run replaces it.
- [ ] E2E: a reload mid-Run opens on the saved Top 10 if there is one, else the first card, and changes nothing saved.
- [ ] E2E: an old Top 3 or garbage in storage opens on the first card; a browser that blocks storage still finishes a Run.
- [ ] E2E: a whole Run writes only `values-game:top10`; Back from the Top 10 into Order keeps it.
- [ ] E2E: the meta description and both home page links use the new wording.
