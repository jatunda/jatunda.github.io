# 09: Full Game

**What to build:** The Full Game Drill (no Levels). Shuffle all 81 cards and deal 12. A found Set is removed and refilled with 3 cards, but only while the table is under 12 and the deck has cards. A correct No Set call deals 3 more cards; a wrong one buzzes. The game ends when the deck is empty and the table has no Set. The page shows the cards left in the deck. The end screen shows total time, Sets found, wrong picks, wrong No Set calls and a New game button. Also includes a simulation that measures how often a 12-card table has no Set during games versus random deals, and reports the numbers.

**Blocked by:** 08

**Status:** done

- [x] Full Game state in the logic module: deal, find Set, No Set call, game over. Node tests cover refill-to-12-only, the extra deal, and the end condition; a simulated game always ends with the deck empty.
- [x] Deck counter, end screen and New game work.
- [x] Simulation script reports both no-Set rates over many games/deals. The numbers are recorded in this ticket's comments and not asserted as pass/fail.
- [x] Playwright: a seeded game supports a correct Set and a No Set call, and the end screen appears; axe scan on the game and end screen passes.

## Comments

Simulation results (ticket 09). Run with `npm run sim` in `_test/` (`node sim/no-set-rate.js [games] [deals] [seed]`). The simulated player takes a Set chosen at random from those on the table, and makes a No Set call when there is none. Every 12-card table the player faces counts once.

| | seed `no-set-rate` (default) | seed `second-seed` |
|---|---|---|
| 12-card tables with no Set, in games (20,000 games, ~478,000 tables) | 6.27% (95% CI 6.18–6.36%) | 6.42% (6.33–6.51%) |
| Games with at least one No Set call | 68.3% | 69.1% |
| No Set calls per game | 1.52 | 1.55 |
| Random 12-card deals with no Set (200,000 deals) | 3.25% (3.18–3.33%) | 3.24% (3.16–3.31%) |

- The random-deal rate agrees with the commonly cited figure of about 3%.
- In games, a 12-card table has no Set about twice as often (~6.3% vs ~3.2%), so the spec's expectation holds for this player. A likely reason (not tested here): taking Sets out leaves tables made of cards that didn't form Sets.
- The in-game rate depends on how the player picks among several Sets; a different strategy (e.g. always the first Set found) may give a different number. Only the random-Set player was measured.
- The in-game interval counts each game as one sample (clustered standard error), since tables within one game are not independent. A plain binomial interval was too narrow: the two seeds' intervals didn't overlap with it.

Implementation notes (ticket 09):

- Logic: a game is a value `{ deck, table, setsFound, wrongPicks, wrongNoSetCalls, over }`. `newGame(rng)`, `findSet(game, picks)` and `callNoSet(game)` return `{ correct, game }` with a new value; moves on a finished game throw. A found Set's places are refilled from the deck when the table would drop under 12 (new cards go in the same places); otherwise the table closes up. `over` = deck empty and no Set on the table.
- `DRILLS` gains a `game` flag; `ready` is now "can generate or is a game", so Full Game is playable and a saved `full-game` Drill is kept.
- Page: the whole game is one Puzzle whose Spread is the table, so card buttons, keys, wrong-pick feedback and Give up are shared. Next is hidden; a "Cards left in the deck" line and an end screen (time, Sets found, wrong picks, wrong No Set calls, New game) are added. N also starts a new game once it is over, and New game gets focus when the game ends.
- Card keys run to 21 (1–9, a–l), since a table can reach 21 cards (18 with no Set, then 3 more). n stays Next.
- Give up in Full Game shows a Set (or says to make a No Set call) and the game goes on; you then take the Set yourself. It marks the game as given up for the stats.
- Stats: each finished game is one entry in the stats log (wrong picks + wrong No Set calls as its wrong picks), so Attempted counts games and Avg time is per game.
- Newly dealt cards get a short highlight so you can see what changed.
- Review follow-ups: a No Set call is ignored while a wrong pick is still flashing (it used to buzz twice), and the highlight on new cards uses a `--dealt-bg` colour token.
- Open from review: `CONTEXT.md` lists "table" under Spread's _Avoid_, but the spec and this ticket use "table" for the Full Game cards in play, and so does the code (`game.table`). Settle which word is right before renaming.
