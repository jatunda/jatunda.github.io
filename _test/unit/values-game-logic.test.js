// The Values game logic module (values-game/logic.js), through its
// interface: start a Run from a Shortlist and a random source, then answer
// each Matchup until the Top 3 comes out.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const VG = require("../../values-game/logic.js");

// A seeded random source in [0, 1) (mulberry32), so a Run can be replayed.
function seeded(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A Shortlist of n made-up Values, "V0" to "V(n-1)".
const shortlistOf = (n) => Array.from({ length: n }, (_, i) => `V${i}`);

// Plays a whole Run with a chooser that always picks the Value earlier in
// its hidden preference order. Returns the Matchups shown and the Top 3.
function play(shortlist, preference, random) {
  const rank = new Map(preference.map((v, i) => [v, i]));
  const matchups = [];
  let run = VG.startRun(shortlist, random);
  while (!run.top3) {
    assert.ok(run.matchup, "a Run that isn't done shows a Matchup");
    assert.ok(matchups.length <= shortlist.length * shortlist.length, "the Run ends");
    const [a, b] = run.matchup;
    matchups.push([a, b]);
    run = VG.choose(run, rank.get(a) < rank.get(b) ? a : b);
  }
  return { matchups, top3: run.top3 };
}

// A hidden preference for a seed: the Shortlist in a seed-dependent order,
// unrelated to the order the Run's random source gives.
function preferenceFor(shortlist, seed) {
  const random = seeded(seed * 7919 + 1);
  const order = shortlist.slice();
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

const SIZES = Array.from({ length: 57 }, (_, i) => i + 4); // 4 to 60
const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);

test("a consistent chooser gets exactly its top three, ranked in order", () => {
  for (const n of SIZES)
    for (const seed of SEEDS) {
      const shortlist = shortlistOf(n);
      const preference = preferenceFor(shortlist, seed);
      const { top3 } = play(shortlist, preference, seeded(seed));
      assert.deepEqual(top3, { values: preference.slice(0, 3), ranked: true }, `n=${n}, seed=${seed}`);
    }
});

test("different seeds give different Matchup orders", () => {
  const shortlist = shortlistOf(20);
  const preference = preferenceFor(shortlist, 1);
  const orders = new Set(SEEDS.map((seed) => JSON.stringify(play(shortlist, preference, seeded(seed)).matchups)));
  assert.equal(orders.size, SEEDS.length);
});

// The spec's proven bound for a Shortlist of n: n + 2m + ceil(log2 m) - 4,
// with m = ceil(log2 n).
function bound(n) {
  const m = Math.ceil(Math.log2(n));
  return n + 2 * m + Math.ceil(Math.log2(m)) - 4;
}

test("the bound is the spec's worked values", () => {
  // From the spec's table: a check on the test's own formula.
  assert.deepEqual([4, 5, 8, 10, 20, 30, 40, 50, 60].map(bound), [5, 9, 12, 16, 29, 39, 51, 61, 71]);
});

test("a Run never has more Matchups than the bound, and says the bound", () => {
  for (const n of SIZES)
    for (const seed of SEEDS) {
      const shortlist = shortlistOf(n);
      const run = VG.startRun(shortlist, seeded(seed));
      assert.equal(run.atMost, bound(n), `n=${n}`);
      const { matchups } = play(shortlist, preferenceFor(shortlist, seed), seeded(seed));
      assert.ok(matchups.length <= bound(n), `n=${n}, seed=${seed}: ${matchups.length} Matchups, bound ${bound(n)}`);
    }
});

test("Matchups are numbered from 1 as the Run goes", () => {
  const shortlist = shortlistOf(10);
  let run = VG.startRun(shortlist, seeded(3));
  for (let choice = 1; run.matchup; choice++) {
    assert.equal(run.choice, choice);
    run = VG.choose(run, run.matchup[0]);
  }
});

test("no pair of Values is shown twice, and every Matchup holds two Shortlist Values", () => {
  for (const n of SIZES)
    for (const seed of SEEDS) {
      const shortlist = shortlistOf(n);
      const { matchups } = play(shortlist, preferenceFor(shortlist, seed), seeded(seed));
      const pairs = new Set();
      for (const [a, b] of matchups) {
        assert.ok(shortlist.includes(a) && shortlist.includes(b) && a !== b, `n=${n}, seed=${seed}: ${a} vs ${b}`);
        const key = [a, b].sort().join("|");
        assert.ok(!pairs.has(key), `n=${n}, seed=${seed}: ${key} shown twice`);
        pairs.add(key);
      }
    }
});

test("a Shortlist of exactly 3 gives those 3 as an unranked Top 3, with no Matchups", () => {
  const run = VG.startRun(["Peace", "Fun", "Trust"], seeded(1));
  assert.equal(run.matchup, null);
  assert.deepEqual(run.top3, { values: ["Peace", "Fun", "Trust"], ranked: false });
});

test("a Shortlist of fewer than 3 is rejected", () => {
  for (const n of [0, 1, 2]) assert.throws(() => VG.startRun(shortlistOf(n), seeded(1)), RangeError, `n=${n}`);
});

test("only a Value in the current Matchup can win it", () => {
  const run = VG.startRun(shortlistOf(6), seeded(1));
  const outsider = shortlistOf(6).find((v) => !run.matchup.includes(v));
  assert.throws(() => VG.choose(run, outsider), /is not in this Matchup/);
  assert.throws(() => VG.choose(run, "Nope"), /is not in this Matchup/);
});

test("a finished Run takes no more choices", () => {
  let run = VG.startRun(shortlistOf(4), seeded(1));
  while (run.matchup) run = VG.choose(run, run.matchup[0]);
  assert.throws(() => VG.choose(run, run.top3.values[0]), /is not in this Matchup/);
  const exactly3 = VG.startRun(shortlistOf(3), seeded(1));
  assert.throws(() => VG.choose(exactly3, exactly3.top3.values[0]), /is not in this Matchup/);
});

test("the Shortlist passed in is left as it was", () => {
  const shortlist = shortlistOf(8);
  VG.startRun(shortlist, seeded(1));
  assert.deepEqual(shortlist, shortlistOf(8));
});

test("any Shortlist Value can open the Run, in either place", () => {
  const shortlist = shortlistOf(4);
  const firstShown = Array.from({ length: 200 }, (_, seed) => VG.startRun(shortlist, seeded(seed)).matchup);
  assert.deepEqual(new Set(firstShown.map((m) => m[0])), new Set(shortlist), "on the left");
  assert.deepEqual(new Set(firstShown.map((m) => m[1])), new Set(shortlist), "on the right");
});

test("a Shortlist of 12 or more has a Strong pass; 11 or fewer go straight to the Matchups", () => {
  assert.equal(VG.needsStrongPass(shortlistOf(11)), false);
  assert.equal(VG.needsStrongPass(shortlistOf(12)), true);
  assert.equal(VG.needsStrongPass(shortlistOf(72)), true);
});
