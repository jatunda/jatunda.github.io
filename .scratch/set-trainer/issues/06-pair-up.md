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
