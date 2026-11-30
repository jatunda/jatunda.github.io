# 05: Pick the Completer

**What to build:** The Pick the Completer Drill. Two given cards are shown above a Spread of 3 / 6 / 10 cards (Easy / Medium / Hard), and you choose the completing card. Exactly one card is correct. Hard includes at most 2 near misses. A wrong pick names the attribute that broke the Set, e.g. "color: red, green, green".

**Blocked by:** 04

**Status:** ready-for-agent

- [ ] Generation: the right Spread size, exactly one completing card, no duplicates, and at most 2 near misses on Hard (Node tests over many seeds).
- [ ] Logic module returns the broken attribute(s) and their values for a failed trio (Node tested).
- [ ] Selecting one card checks it immediately.
- [ ] A wrong pick gives the full wrong-answer feedback plus the explanation.
- [ ] Stats, Give up and keyboard selection work for this Drill.
- [ ] Playwright: seeded correct and wrong picks; the explanation appears; axe scan passes.
