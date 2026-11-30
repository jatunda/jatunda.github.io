# 08: Set or No Set

**What to build:** The Set or No Set Drill. Spreads are 9 / 12 / 15 cards, and contain a Set half the time. When the coin says "no Set", the Spread is built with no Set at all (add random cards one by one, skipping any that would complete a Set with two already chosen; retry if stuck). A No Set button (Enter) makes a No Set call. A correct call solves the Puzzle; a wrong call buzzes and you keep looking.

**Blocked by:** 04

**Status:** ready-for-agent

- [ ] Generation: the right Spread size; "no Set" Spreads contain no Set; the Set rate is close to 50% over many seeds (Node tests).
- [ ] The No Set button and Enter both make the call; correct and wrong calls are handled as described.
- [ ] Finding a Set in a Spread that has one solves the Puzzle.
- [ ] Give up reveals a Set, or confirms there is none.
- [ ] Stats work.
- [ ] Playwright: a seeded correct call, a seeded wrong call, and a Set found; axe scan passes.
