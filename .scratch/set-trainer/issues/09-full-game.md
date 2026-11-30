# 09: Full Game

**What to build:** The Full Game Drill (no Levels). Shuffle all 81 cards and deal 12. A found Set is removed and refilled with 3 cards, but only while the table is under 12 and the deck has cards. A correct No Set call deals 3 more cards; a wrong one buzzes. The game ends when the deck is empty and the table has no Set. The page shows the cards left in the deck. The end screen shows total time, Sets found, wrong picks, wrong No Set calls and a New game button. Also includes a simulation that measures how often a 12-card table has no Set during games versus random deals, and reports the numbers.

**Blocked by:** 08

**Status:** ready-for-agent

- [ ] Full Game state in the logic module: deal, find Set, No Set call, game over. Node tests cover refill-to-12-only, the extra deal, and the end condition; a simulated game always ends with the deck empty.
- [ ] Deck counter, end screen and New game work.
- [ ] Simulation script reports both no-Set rates over many games/deals. The numbers are recorded in this ticket's comments and not asserted as pass/fail.
- [ ] Playwright: a seeded game supports a correct Set and a No Set call, and the end screen appears; axe scan on the game and end screen passes.
