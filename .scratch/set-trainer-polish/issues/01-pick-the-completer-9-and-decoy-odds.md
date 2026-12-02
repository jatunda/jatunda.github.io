# 01: Pick the Completer has 9 cards on Hard; new decoy odds

Status: ready-for-agent

**What to build:**
- Pick the Completer Spread sizes go to 3 / 6 / 9 (Hard was 10).
- On Hard, in both Pick the Completer and Pair Up, the number of near-miss decoys is 0 with probability 1/2, 1 with probability 1/3 and 2 with probability 1/6. Today it is uniform (`Math.floor(rng() * 3)`).

- [ ] `DRILLS` entry for `pick-the-completer`: `hard: 9`.
- [ ] One shared helper draws the decoy count; both generators use it.
- [ ] Node test: over many seeds, the observed share of 0 / 1 / 2 decoys is near 50 / 33 / 17%, with a tolerance that is reliable at the loop size. Replace the "each count turns up often" check.
- [ ] Existing size, uniqueness and near-miss tests still pass with 9.
