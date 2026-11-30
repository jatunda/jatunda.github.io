# 06: Pair Up

**What to build:** The Pair Up Drill. One given card is shown above a Spread of 5 / 8 / 12 cards, and you pick two cards that form a Set with it. Any valid pair counts, and at least one always exists. Hard includes at most 2 near misses. A wrong pair names the attribute that broke the Set.

**Blocked by:** 04

**Status:** done

- [x] Generation: the right Spread size, at least one valid pair, no duplicates, and at most 2 near misses on Hard (Node tests over many seeds).
- [x] Any valid pair is accepted; the check fires on the second selected card.
- [x] A wrong pair gives the full wrong-answer feedback plus the broken-attribute explanation.
- [x] Give up reveals a valid pair. Stats and keyboard selection work.
- [x] Playwright: a seeded valid pair is accepted; a wrong pair shows the explanation; axe scan passes.

## Comments

Implementation notes:

- Near miss (Pair Up): a Spread card outside a valid pair that matches one of the pair's cards on exactly 3 of 4 attributes, so with the given card and the pair's other card it misses a Set by one attribute. Counted over every valid pair in the Spread, not only the planted one.
- Generation plants one valid pair. Hard then plants 0, 1 or 2 near misses, chosen at random. Fillers are random cards that don't raise the near-miss count, so Easy and Medium have none. Fillers may form extra valid pairs: about 22% of Hard Puzzles have more than one (measured over 2000 seeds). If fillers run out the build restarts from a fresh shuffle.
- The given row shows one "?" slot per card in the answer (two for Pair Up, one for Pick the Completer).

Review follow-ups:

- CONTEXT.md: **Near miss** now covers Pair Up (one attribute off either card of a valid pair), and **Valid pair** is a glossary term.
- Shared `isIn`/`oneOff` helpers in `logic.js`; pair finding uses `combinations`. Page tests share `givenCards`, `findPairs` and `cardKey` from `helpers.js`.
- The `pairUp` restart loop never fired over 6000 generated Puzzles (2000 per Level). It is now capped at 20 builds; after that, `pairUpFallback` deals a random Spread and, if it has no valid pair, swaps one card for the card completing a pair with another. The fallback keeps the valid-pair guarantee but not the near-miss limits.
- Left as is: Easy/Medium have no near misses, and Hard aims for an exact 0/1/2 at random, matching Pick the Completer. The spec says only "at most 2" on Hard and "fill the rest at random" otherwise. The page picks the "?" slot count from `pickSize`, which is presentation of Drill data. Drill-specific `if`s in `generatePuzzle` and the page's `HINTS`/`REVEALED` maps keep growing with each Drill (noted in ticket 05).
- Page tests check the explanation and retry on a wrong pair, not the buzz/shake (those are covered in `wrong-answer.spec.js` for Find a Set).
