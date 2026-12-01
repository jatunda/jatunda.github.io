# 08: Set or No Set

**What to build:** The Set or No Set Drill. Spreads are 9 / 12 / 15 cards, and contain a Set half the time. When the coin says "no Set", the Spread is built with no Set at all (add random cards one by one, skipping any that would complete a Set with two already chosen; retry if stuck). A No Set button (Enter) makes a No Set call. A correct call solves the Puzzle; a wrong call buzzes and you keep looking.

**Blocked by:** 04

**Status:** done

- [x] Generation: the right Spread size; "no Set" Spreads contain no Set; the Set rate is close to 50% over many seeds (Node tests).
- [x] The No Set button and Enter both make the call; correct and wrong calls are handled as described.
- [x] Finding a Set in a Spread that has one solves the Puzzle.
- [x] Give up reveals a Set, or confirms there is none.
- [x] Stats work.
- [x] Playwright: a seeded correct call, a seeded wrong call, and a Set found; axe scan passes.

## Comments

Implementation notes (ticket 08):

- Logic: `set-or-no-set` gets `generate: setOrNoSet`. `rng() < 0.5` flips the coin. "Set" uses `plantedSet` (factored out of Find a Set). "No Set" uses `setFreeSpread`: shuffle all 81, skip blocked cards, and block the completing card of each new card with every card already chosen; it starts again if it runs out (it is measured to reach 15+ every time in 20,000 greedy builds, so the retry almost never fires).
- The No Set call is `checkAnswer(puzzle, { noSet: true })`, correct when the Spread has no Set (checked from the Spread, not `hasSet`, so Full Game can reuse it). It is allowed only in Drills whose `DRILLS` entry has `noSetCall: true` (Set or No Set, Full Game); other Drills reject it. It is not an `answerBy` kind, because these Drills answer by cards as well.
- Give up needed no change: `revealAnswer` already returns `{ picks: [] }` and the page says "There is no Set here".
- Page: a "No Set (Enter)" button, shown only where `noSetCall`. A right call says "Right: no Set." and auto-advances. A wrong call says "There is a Set here. Keep looking.", buzzes, shakes the Spread and counts as a wrong pick. Enter makes the call while the Puzzle is open and moves on once it is over; N still moves on.
- Enter is ignored while a button has focus (the button handles it), as before. So after a mouse click on a card or Level button, Enter activates that button rather than making the call. The No Set button and keyboard-only play are unaffected.
- Review follow-ups: a wrong call keeps any half-made card selection (a right call clears it). `hasSet` moved into the e2e helpers, and the unit helper is now `firstPuzzleWith`. The ticket 07 note on answer kinds now points here.
- For ticket 09: a wrong No Set call adds to `wrongPicks`. Full Game must count wrong picks and wrong No Set calls separately (story 38), so it will need its own counter.
- The actions row wraps at phone width (three buttons overflowed 360px by 24px). A Playwright test checks no sideways scroll on Hard.
