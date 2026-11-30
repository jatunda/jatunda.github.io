# 06: Pair Up

**What to build:** The Pair Up Drill. One given card is shown above a Spread of 5 / 8 / 12 cards, and you pick two cards that form a Set with it. Any valid pair counts, and at least one always exists. Hard includes at most 2 near misses. A wrong pair names the attribute that broke the Set.

**Blocked by:** 04

**Status:** ready-for-agent

- [ ] Generation: the right Spread size, at least one valid pair, no duplicates, and at most 2 near misses on Hard (Node tests over many seeds).
- [ ] Any valid pair is accepted; the check fires on the second selected card.
- [ ] A wrong pair gives the full wrong-answer feedback plus the broken-attribute explanation.
- [ ] Give up reveals a valid pair. Stats and keyboard selection work.
- [ ] Playwright: a seeded valid pair is accepted; a wrong pair shows the explanation; axe scan passes.
