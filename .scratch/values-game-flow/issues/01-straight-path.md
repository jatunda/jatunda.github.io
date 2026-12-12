# 01: Sort to Top 10, the straight path

Status: ready-for-agent

Parent: `.scratch/values-game-flow/spec.md`

**What to build:** The Values game becomes the new flow along its simplest route.
- **The old flow goes:** the Shortlist, the Strong pass, the Matchups, the Top 3 method and their tests are removed, and the glossary moves to the new words (Sort, Pile, Pare-down, Top-up, Confirm, Order, Top 10).
- **Sort:** the visitor answers all 72 Values one card at a time, in a new random order each Run, with *A little*, *Some* or *A lot*. The progress bar, the Undo/Back button and "N of 72" sit in a fixed foot. The next card waits underneath the current one (no toss yet: the answer just shows the next card).
- **The straight path:** with exactly 10 in *A lot*, the visitor goes to Your 10 (Confirm), puts the 10 in order by tapping (Order; the tenth is placed after the ninth tap), and sees Your top 10, ranked, with Try again.
- **Undo/Back:** the button is in the fixed foot of every screen. It reads "Undo" for a tap on this screen and "Back" for the screen before, reaches back to the first card, and is disabled when there's nothing to undo. Try again clears it.
- **Stand-in:** more or fewer than 10 *A lot* lead to a plain stand-in screen saying that step is coming, with Back working, until tickets 02 and 03 replace it.
- **Logic:** the logic module holds the Run and its rules as the spec describes (`startRun`, `answer`, `startOrder`, `place`; every action returns a new Run), with the routing after the last card for all three cases.

**Seams:** Seam 1 (logic module in Node) and Seam 2 (page in a browser).

- [ ] Unit: the shuffle holds every Value once, and a different random source gives a different order.
- [ ] Unit: routing after the last card: more than 10 *A lot* goes to Pare-down, fewer to Top-up, exactly 10 to Confirm.
- [ ] Unit: Order places tapped Values, and the ninth place finishes the Run with the tenth.
- [ ] Unit: no action changes the Run it was given; actions outside their stage, or on a Value the Run doesn't hold, are refused.
- [ ] E2E: a full Run with exactly 10 *A lot* ends on Your top 10 in the tapped order; Try again opens a fresh first card with nothing to undo.
- [ ] E2E: the Sort shows the question, the three answers left to right, the next card underneath (none under the last), and the progress bar and "N of 72" advancing.
- [ ] E2E: Undo and Back: the labels, Undo on the Sort and in Order, Back from Order to Confirm and on to the last card, and disabled with nothing to undo.
- [ ] E2E: the old flow's screens and tests are gone; the glossary uses the new words.
