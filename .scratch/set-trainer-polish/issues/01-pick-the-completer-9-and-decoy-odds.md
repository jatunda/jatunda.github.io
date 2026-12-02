# 01: Pick the Completer has 9 cards on Hard; new decoy odds

Status: ready-for-agent

**What to build:**
- Pick the Completer Spread sizes go to 3 / 6 / 9 (Hard was 10).
- On Hard, in both Pick the Completer and Pair Up, the number of near-miss decoys is 0 with probability 1/2, 1 with probability 1/3 and 2 with probability 1/6. Today it is uniform (`Math.floor(rng() * 3)`).

- [ ] `DRILLS` entry for `pick-the-completer`: `hard: 9`.
- [ ] One shared helper draws the decoy count; both generators use it.
- [ ] Node test, per Drill: over 3000 seeded Hard Puzzles, the observed share of 0 / 1 / 2 decoys is within ±0.04 of 1/2, 1/3, 1/6 (that is over 4 standard deviations at this n, so it will not flake). Count decoys on the generated Spread, not the requested number: Pair Up can fall back to `pairUpFallback`, which ignores the decoy rule. Replace the "each count turns up often" check in `_test/unit/logic.test.js`.
- [ ] The helper itself is tested with a stubbed `rng`: values just below 1/2 and 5/6 give 0 and 1, values at or above give 1 and 2.
- [ ] Existing size, uniqueness and near-miss tests still pass with 9.
