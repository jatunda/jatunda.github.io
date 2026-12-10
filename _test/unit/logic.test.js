const { test } = require("node:test");
const assert = require("node:assert/strict");
const T = require("../../set_trainer/logic.js");

// Every index trio i < j < k below n.
function* trios(n) {
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++)
      for (let k = j + 1; k < n; k++) yield [i, j, k];
}

test("there are 81 distinct cards, each with four values 0-2", () => {
  assert.equal(T.ALL_CARDS.length, 81);
  const keys = new Set(T.ALL_CARDS.map((c) => c.join("")));
  assert.equal(keys.size, 81);
  for (const c of T.ALL_CARDS) {
    assert.equal(c.length, 4);
    for (const v of c) assert.ok([0, 1, 2].includes(v));
  }
});

test("isSet: every attribute all-same or all-different", () => {
  // all different on every attribute
  assert.equal(T.isSet([0, 0, 0, 0], [1, 1, 1, 1], [2, 2, 2, 2]), true);
  // same number, rest all different
  assert.equal(T.isSet([1, 0, 2, 0], [1, 1, 0, 2], [1, 2, 1, 1]), true);
  // three of four attributes same, one all different
  assert.equal(T.isSet([2, 1, 1, 0], [2, 1, 1, 1], [2, 1, 1, 2]), true);
  // shading is two-and-one: not a Set
  assert.equal(T.isSet([0, 0, 0, 0], [1, 1, 1, 0], [2, 2, 2, 1]), false);
  // number two-and-one: not a Set
  assert.equal(T.isSet([0, 1, 2, 0], [0, 1, 2, 1], [1, 1, 2, 2]), false);
});

test("isSet matches the brute-force rule across all trios", () => {
  // Independent oracle: count distinct values per attribute (1 or 3 allowed).
  let sets = 0;
  const C = T.ALL_CARDS;
  for (const [i, j, k] of trios(81)) {
    const ok = [0, 1, 2, 3].every((a) => new Set([C[i][a], C[j][a], C[k][a]]).size !== 2);
    assert.equal(T.isSet(C[i], C[j], C[k]), ok);
    if (ok) sets++;
  }
  assert.equal(sets, 1080); // known count of Sets in the 81-card deck
});

test("completingCard: worked example", () => {
  // 1 red solid diamond + 2 green solid ovals -> 3 purple solid squiggles
  assert.deepEqual(T.completingCard([0, 0, 0, 0], [1, 1, 1, 0]), [2, 2, 2, 0]);
});

test("every pair has exactly one completing card, and it forms a Set", () => {
  const C = T.ALL_CARDS;
  for (let i = 0; i < 81; i++)
    for (let j = 0; j < 81; j++) {
      if (i === j) continue;
      const matches = C.filter((k) => T.isSet(C[i], C[j], k));
      assert.equal(matches.length, 1);
      assert.deepEqual(T.completingCard(C[i], C[j]), matches[0]);
    }
});

const key = (c) => c.join("");
function containsSet(spread) {
  for (const [i, j, k] of trios(spread.length))
    if (T.isSet(spread[i], spread[j], spread[k])) return true;
  return false;
}

test("createRng: same seed gives the same sequence, values in [0, 1)", () => {
  const a = T.createRng("abc"), b = T.createRng("abc"), c = T.createRng("xyz");
  const sa = Array.from({ length: 20 }, a);
  const sb = Array.from({ length: 20 }, b);
  const sc = Array.from({ length: 20 }, c);
  assert.deepEqual(sa, sb);
  assert.notDeepEqual(sa, sc);
  for (const v of sa) assert.ok(v >= 0 && v < 1);
});

test("Find a Set: right Spread size, always a Set, no duplicates (many seeds)", () => {
  const sizes = { easy: 6, medium: 9, hard: 12 };
  for (const [level, size] of Object.entries(sizes)) {
    for (let seed = 0; seed < 500; seed++) {
      const p = T.generatePuzzle("find-a-set", level, T.createRng(seed));
      assert.equal(p.spread.length, size);
      assert.equal(new Set(p.spread.map(key)).size, size, "duplicate card");
      assert.ok(containsSet(p.spread), `no Set (seed ${seed}, ${level})`);
      assert.equal(p.hasSet, true);
    }
  }
});

test("Find a Set: generation is repeatable for a seed", () => {
  const p1 = T.generatePuzzle("find-a-set", "medium", T.createRng(42));
  const p2 = T.generatePuzzle("find-a-set", "medium", T.createRng(42));
  assert.deepEqual(p1, p2);
});

test("checkAnswer (Find a Set): accepts every valid Set, rejects every other trio", () => {
  for (let seed = 0; seed < 50; seed++) {
    const p = T.generatePuzzle("find-a-set", "hard", T.createRng(seed));
    const s = p.spread;
    for (const [i, j, k] of trios(s.length)) {
      const expected = [0, 1, 2, 3].every((a) => new Set([s[i][a], s[j][a], s[k][a]]).size !== 2);
      assert.equal(T.checkAnswer(p, { picks: [k, i, j] }).correct, expected);
    }
  }
});

test("checkAnswer (Find a Set): a pick that isn't three distinct cards is wrong", () => {
  const p = T.generatePuzzle("find-a-set", "medium", T.createRng(1));
  assert.equal(T.checkAnswer(p, { picks: [0, 1] }).correct, false);
  assert.equal(T.checkAnswer(p, { picks: [0, 0, 0] }).correct, false);
});

test("cardName reads like the real card", () => {
  // [number, shape, color, shading]
  assert.equal(T.cardName([1, 1, 0, 1]), "2 red striped ovals");
  assert.equal(T.cardName([0, 0, 2, 0]), "1 purple solid diamond");
  assert.equal(T.cardName([2, 2, 1, 2]), "3 green empty squiggles");
});

test("DRILLS: six Drills in order, Levels only for Drills 2-5", () => {
  assert.deepEqual(
    T.DRILLS.map((d) => d.name),
    ["Complete the Card", "Pick the Completer", "Pair Up", "Find a Set", "Set or No Set", "Full Game"]
  );
  assert.deepEqual(
    T.DRILLS.map((d) => d.levels.length > 0),
    [false, true, true, true, true, false]
  );
  for (const d of T.DRILLS.filter((d) => d.levels.length)) {
    assert.deepEqual(d.levels, T.LEVELS);
    assert.deepEqual(Object.keys(d.spreadSizes), T.LEVELS);
  }
  assert.deepEqual(T.LEVELS, ["easy", "medium", "hard"]);
});

test("DRILLS: only Drills that can generate Puzzles are ready", () => {
  for (const d of T.DRILLS) {
    if (!d.ready) continue;
    for (const level of d.levels) {
      assert.doesNotThrow(() => T.generatePuzzle(d.id, level, T.createRng(1)));
    }
  }
  assert.deepEqual(
    T.DRILLS.filter((d) => d.ready).map((d) => d.id),
    ["complete-the-card", "pick-the-completer", "pair-up", "find-a-set", "set-or-no-set", "full-game"]
  );
});

test("DRILLS: each is answered by cards (with a pick size) or by Values", () => {
  assert.deepEqual(
    T.DRILLS.map((d) => d.answerBy),
    ["values", "cards", "cards", "cards", "cards", "cards"]
  );
  for (const d of T.DRILLS) assert.equal(d.pickSize === null, d.answerBy === "values", d.id);
});

test("pick size: a Find a Set pick is three cards", () => {
  assert.equal(T.drillById("find-a-set").pickSize, 3);
  assert.equal(T.drillById("pair-up").pickSize, 2);
  assert.equal(T.drillById("pick-the-completer").pickSize, 1);
  assert.equal(T.drillById("nope"), undefined);
});

const DEFAULTS = { drill: "find-a-set", level: "medium", muted: false, confetti: "device", shake: "device", keyLabels: "device", autoAdvance: "1500" };

test("parseSettings: defaults when storage is empty or garbage", () => {
  assert.deepEqual(T.DEFAULT_SETTINGS, DEFAULTS);
  assert.deepEqual(T.parseSettings(null), DEFAULTS);
  assert.deepEqual(T.parseSettings(""), DEFAULTS);
  assert.deepEqual(T.parseSettings("{not json"), DEFAULTS);
  assert.deepEqual(T.parseSettings("42"), DEFAULTS);
  assert.deepEqual(T.parseSettings("null"), DEFAULTS);
});

test("parseSettings: keeps valid saved values, replaces invalid ones field by field", () => {
  assert.deepEqual(
    T.parseSettings(JSON.stringify({ drill: "find-a-set", level: "hard", muted: true })),
    { ...DEFAULTS, level: "hard", muted: true }
  );
  assert.deepEqual(
    T.parseSettings(JSON.stringify({ drill: "bogus", level: "extreme", muted: "yes" })),
    T.DEFAULT_SETTINGS
  );
  assert.equal(T.parseSettings(JSON.stringify({ drill: "pick-the-completer" })).drill, "pick-the-completer");
  // Full Game keeps the saved Level, though it has none of its own.
  assert.deepEqual(
    T.parseSettings(JSON.stringify({ drill: "full-game", level: "easy", muted: true })),
    { ...DEFAULTS, drill: "full-game", level: "easy", muted: true }
  );
});

test("parseSettings: Confetti, Shake and Key labels keep on, off or device", () => {
  for (const v of ["on", "off", "device"]) {
    const s = T.parseSettings(JSON.stringify({ confetti: v, shake: v, keyLabels: v }));
    assert.deepEqual([s.confetti, s.shake, s.keyLabels], [v, v, v]);
  }
  // Each field on its own: the others stay at their defaults.
  assert.deepEqual(T.parseSettings(JSON.stringify({ shake: "on" })), { ...DEFAULTS, shake: "on" });
  assert.deepEqual(T.parseSettings(JSON.stringify({ keyLabels: "off", confetti: "on" })), { ...DEFAULTS, keyLabels: "off", confetti: "on" });
});

test("parseSettings: an invalid Confetti, Shake or Key labels value falls back to device", () => {
  for (const bad of [true, false, "yes", "ON", "", 1, null, {}]) {
    const s = T.parseSettings(JSON.stringify({ confetti: bad, shake: bad, keyLabels: bad, level: "hard" }));
    assert.deepEqual(s, { ...DEFAULTS, level: "hard" }, JSON.stringify(bad));
  }
});

test("parseSettings: Auto-advance keeps off, instant, 1500 or 2500 and leaves the rest alone", () => {
  for (const v of ["off", "instant", "1500", "2500"]) {
    assert.deepEqual(T.parseSettings(JSON.stringify({ autoAdvance: v, level: "hard", shake: "on" })), { ...DEFAULTS, level: "hard", shake: "on", autoAdvance: v });
  }
});

test("parseSettings: a missing or invalid Auto-advance falls back to 1.5 s", () => {
  assert.equal(T.parseSettings(JSON.stringify({ level: "easy" })).autoAdvance, "1500");
  for (const bad of [1500, 2500, 0, "0", "3000", "Off", "", true, null, {}]) {
    const s = T.parseSettings(JSON.stringify({ autoAdvance: bad, muted: true, keyLabels: "off" }));
    assert.deepEqual(s, { ...DEFAULTS, muted: true, keyLabels: "off" }, JSON.stringify(bad));
  }
});

// The on/off part of the resolved settings: Confetti, Shake and Key labels.
const onOff = ({ confetti, shake, keyLabels }) => ({ confetti, shake, keyLabels });

// Every choice, under both answers from the device.
test("resolveSettings: on and off ignore the device; device follows it", () => {
  const resolve = (choice, device) => onOff(T.resolveSettings({ confetti: choice, shake: choice, keyLabels: choice, autoAdvance: "1500" }, device));
  for (const reducedMotion of [false, true]) {
    for (const finePointer of [false, true]) {
      const device = { reducedMotion, finePointer };
      assert.deepEqual(resolve("on", device), { confetti: true, shake: true, keyLabels: true });
      assert.deepEqual(resolve("off", device), { confetti: false, shake: false, keyLabels: false });
      // Confetti and Shake are off under reduced motion; Key labels show
      // with a fine pointer that can hover.
      assert.deepEqual(resolve("device", device), { confetti: !reducedMotion, shake: !reducedMotion, keyLabels: finePointer });
    }
  }
});

test("resolveSettings: each setting resolves on its own", () => {
  assert.deepEqual(
    onOff(T.resolveSettings({ confetti: "on", shake: "device", keyLabels: "off", autoAdvance: "1500" }, { reducedMotion: true, finePointer: true })),
    { confetti: true, shake: false, keyLabels: false }
  );
  assert.deepEqual(
    onOff(T.resolveSettings({ confetti: "device", shake: "off", keyLabels: "device", autoAdvance: "1500" }, { reducedMotion: false, finePointer: true })),
    { confetti: true, shake: false, keyLabels: true }
  );
});

// Auto-advance resolves to none (Off) or a delay and whether Next fills
// over it. Instant is a short beat, not 0 ms, so the solve's colour shows.
test("resolveSettings: Auto-advance gives no delay for Off, a short beat with no fill for Instant, and a filled delay otherwise", () => {
  const advance = (choice) => T.resolveSettings({ ...T.DEFAULT_SETTINGS, autoAdvance: choice }, { reducedMotion: false, finePointer: true }).autoAdvance;
  assert.equal(advance("off"), null);
  assert.deepEqual(advance("1500"), { ms: 1500, fill: true });
  assert.deepEqual(advance("2500"), { ms: 2500, fill: true });
  const instant = advance("instant");
  assert.equal(instant.fill, false);
  assert.ok(instant.ms >= 200 && instant.ms <= 500, `about 300 ms, got ${instant.ms}`);
  // The device doesn't change it.
  assert.deepEqual(T.resolveSettings({ ...T.DEFAULT_SETTINGS, autoAdvance: "2500" }, { reducedMotion: true, finePointer: false }).autoAdvance, { ms: 2500, fill: true });
});

// --- Instructions: open or collapsed ---

test("instructionsOpen: open until the Drill is completed 3 times, then collapsed", () => {
  assert.equal(T.instructionsOpen({ completed: 0 }), true);
  assert.equal(T.instructionsOpen({ completed: 2 }), true);
  assert.equal(T.instructionsOpen({ completed: 3 }), false);
  assert.equal(T.instructionsOpen({ completed: 4 }), false);
});

test("instructionsOpen: a saved toggle wins over the count, both ways", () => {
  assert.equal(T.instructionsOpen({ saved: false, completed: 0 }), false);
  assert.equal(T.instructionsOpen({ saved: true, completed: 4 }), true);
});

test("parseInstructions: keeps a valid saved Drill entry", () => {
  const saved = { "find-a-set": { completed: 4, open: true }, "pair-up": { completed: 1 } };
  assert.deepEqual(T.parseInstructions(JSON.stringify(saved)), saved);
});

test("parseInstructions: nothing saved when storage is empty or garbage", () => {
  for (const raw of [null, "", "{not json", "42", "null", "[1]", '"text"']) assert.deepEqual(T.parseInstructions(raw), {}, String(raw));
});

test("parseInstructions: a missing or unknown Drill has no entry", () => {
  const parsed = T.parseInstructions(JSON.stringify({ "find-a-set": { completed: 2 }, bogus: { completed: 5, open: false } }));
  assert.deepEqual(parsed, { "find-a-set": { completed: 2 } });
});

test("parseInstructions: wrong types fall back field by field", () => {
  const bad = (entry) => T.parseInstructions(JSON.stringify({ "pair-up": entry }))["pair-up"];
  // completed must be a whole number 0 or more; else 0.
  for (const completed of [-1, 1.5, "3", null, true, undefined]) assert.deepEqual(bad({ completed, open: false }), { completed: 0, open: false }, String(completed));
  // open must be a boolean; else not saved (never toggled).
  for (const open of ["true", 1, null, {}]) assert.deepEqual(bad({ completed: 3, open }), { completed: 3 }, String(open));
  // An entry that is not an object is no entry.
  for (const entry of [5, "x", true, [3]]) assert.equal(bad(entry), undefined, JSON.stringify(entry));
});

test("revealAnswer (Find a Set): returns a pick that checkAnswer accepts (many seeds)", () => {
  for (const level of T.LEVELS) {
    for (let s = 0; s < 100; s++) {
      const p = T.generatePuzzle("find-a-set", level, T.createRng("reveal-" + level + s));
      const answer = T.revealAnswer(p);
      assert.equal(T.checkAnswer(p, answer).correct, true, `seed ${s} ${level}`);
    }
  }
});

test("revealAnswer: a Spread with no Set reveals no picks", () => {
  // Four cards, no three of which form a Set.
  const spread = [[0, 0, 0, 0], [1, 0, 0, 0], [0, 1, 0, 0], [1, 1, 0, 0]];
  const p = { drill: "set-or-no-set", level: "easy", given: [], spread, hasSet: false };
  assert.deepEqual(T.revealAnswer(p), { picks: [] });
});

// --- Hard decoys ---

// A stub rng that always returns v.
const fixedRng = (v) => () => v;

test("hardDecoyCount: 0 below 1/2, 1 from 1/2 to below 5/6, 2 from 5/6", () => {
  assert.equal(T.hardDecoyCount(fixedRng(0)), 0);
  assert.equal(T.hardDecoyCount(fixedRng(0.4999)), 0);
  assert.equal(T.hardDecoyCount(fixedRng(0.5)), 1);
  assert.equal(T.hardDecoyCount(fixedRng(0.8333)), 1);
  assert.equal(T.hardDecoyCount(fixedRng(5 / 6)), 2);
  assert.equal(T.hardDecoyCount(fixedRng(0.9999)), 2);
});

// Over n Hard Puzzles the share of 0 / 1 / 2 decoys is within 0.04 of
// 1/2, 1/3, 1/6 (over 4 standard deviations at n = 3000).
function assertDecoyShares(counts, n) {
  const want = [1 / 2, 1 / 3, 1 / 6];
  want.forEach((w, k) => {
    const share = (counts[k] || 0) / n;
    assert.ok(Math.abs(share - w) <= 0.04, `share of ${k} decoys is ${share} (counts ${counts})`);
  });
}

// --- Pick the Completer ---

// Attributes on which two cards differ.
const diffCount = (x, y) => x.filter((v, i) => v !== y[i]).length;

test("Pick the Completer: Spread size, one completing card, no duplicates, near misses only on Hard", () => {
  const sizes = { easy: 3, medium: 6, hard: 9 };
  for (const [level, size] of Object.entries(sizes)) {
    for (let seed = 0; seed < 500; seed++) {
      const p = T.generatePuzzle("pick-the-completer", level, T.createRng("ptc" + seed));
      const [a, b] = p.given;
      assert.equal(p.given.length, 2);
      assert.equal(p.spread.length, size);
      const all = [...p.given, ...p.spread].map(key);
      assert.equal(new Set(all).size, size + 2, `duplicate card (seed ${seed}, ${level})`);
      assert.equal(p.spread.filter((c) => T.isSet(a, b, c)).length, 1, `seed ${seed}, ${level}`);
      const c = T.completingCard(a, b);
      const nearMisses = p.spread.filter((x) => diffCount(x, c) === 1).length;
      if (level === "hard") assert.ok(nearMisses <= 2, `${nearMisses} near misses (seed ${seed})`);
      else assert.equal(nearMisses, 0, `near miss on ${level} (seed ${seed})`);
      assert.equal(p.hasSet, true);
    }
  }
});

test("Pick the Completer, Hard: 0 / 1 / 2 near misses about 1/2, 1/3, 1/6 of the time", () => {
  const n = 3000;
  const counts = [0, 0, 0];
  for (let seed = 0; seed < n; seed++) {
    const p = T.generatePuzzle("pick-the-completer", "hard", T.createRng("ptcd" + seed));
    const c = T.completingCard(p.given[0], p.given[1]);
    counts[p.spread.filter((x) => diffCount(x, c) === 1).length]++;
  }
  assertDecoyShares(counts, n);
});

test("Pick the Completer: checkAnswer accepts only the completing card", () => {
  for (const level of T.LEVELS) {
    for (let seed = 0; seed < 100; seed++) {
      const p = T.generatePuzzle("pick-the-completer", level, T.createRng("chk" + seed));
      const [a, b] = p.given;
      p.spread.forEach((card, i) => {
        const result = T.checkAnswer(p, { picks: [i] });
        assert.equal(result.correct, T.isSet(a, b, card));
        if (result.correct) assert.equal(result.reason, undefined);
        else assert.deepEqual(result.reason, T.failureReason(a, b, card));
      });
      assert.equal(T.checkAnswer(p, { picks: [] }).correct, false);
      assert.equal(T.checkAnswer(p, { picks: [0, 1] }).correct, false);
    }
  }
});

test("Pick the Completer: revealAnswer picks the completing card", () => {
  for (let seed = 0; seed < 100; seed++) {
    const p = T.generatePuzzle("pick-the-completer", "hard", T.createRng("rev" + seed));
    const answer = T.revealAnswer(p);
    assert.equal(answer.picks.length, 1);
    assert.equal(T.checkAnswer(p, answer).correct, true);
  }
});

// --- Pair Up ---

// Index pairs i < j of the Spread that make a Set with the given card.
function validPairs(p) {
  const pairs = [];
  for (let i = 0; i < p.spread.length; i++)
    for (let j = i + 1; j < p.spread.length; j++)
      if (T.isSet(p.given[0], p.spread[i], p.spread[j])) pairs.push([i, j]);
  return pairs;
}

// Near misses: Spread cards outside a valid pair that match one of its cards
// on exactly 3 of 4 attributes (so with the given card and the pair's other
// card they miss a Set by one attribute).
function pairUpNearMisses(p) {
  const pairs = validPairs(p);
  return p.spread.filter((x, k) =>
    pairs.some(([i, j]) => k !== i && k !== j && (diffCount(x, p.spread[i]) === 1 || diffCount(x, p.spread[j]) === 1))
  ).length;
}

test("Pair Up: Spread size, at least one valid pair, no duplicates, near misses only on Hard", () => {
  const sizes = { easy: 6, medium: 9, hard: 12 };
  for (const [level, size] of Object.entries(sizes)) {
    for (let seed = 0; seed < 500; seed++) {
      const p = T.generatePuzzle("pair-up", level, T.createRng("pu" + seed));
      assert.equal(p.given.length, 1);
      assert.equal(p.spread.length, size);
      const all = [...p.given, ...p.spread].map(key);
      assert.equal(new Set(all).size, size + 1, `duplicate card (seed ${seed}, ${level})`);
      assert.ok(validPairs(p).length >= 1, `no valid pair (seed ${seed}, ${level})`);
      const misses = pairUpNearMisses(p);
      if (level === "hard") assert.ok(misses <= 2, `${misses} near misses (seed ${seed})`);
      else assert.equal(misses, 0, `near miss on ${level} (seed ${seed})`);
      assert.equal(p.hasSet, true);
    }
  }
});

// Counted on the generated Spread, so a fallback Spread (which ignores the
// near-miss rule) counts as whatever it holds.
test("Pair Up, Hard: 0 / 1 / 2 near misses about 1/2, 1/3, 1/6 of the time", () => {
  const n = 3000;
  const counts = [];
  for (let seed = 0; seed < n; seed++) {
    const misses = pairUpNearMisses(T.generatePuzzle("pair-up", "hard", T.createRng("pud" + seed)));
    counts[misses] = (counts[misses] || 0) + 1;
  }
  assertDecoyShares(counts, n);
});

// Most random 6-card Spreads have no valid pair, so this also checks the
// fallback's swap-in of a correct answer.
test("Pair Up fallback: right size, no duplicates, always a valid pair (many seeds)", () => {
  for (const size of [6, 9, 12]) {
    for (let seed = 0; seed < 500; seed++) {
      const rng = T.createRng("fb" + size + "-" + seed);
      const given = T.ALL_CARDS[seed % 81];
      const spread = T.pairUpFallback(given, size, rng);
      const p = { drill: "pair-up", level: "hard", given: [given], spread, hasSet: true };
      assert.equal(spread.length, size);
      assert.equal(new Set([given, ...spread].map(key)).size, size + 1, `duplicate (seed ${seed}, size ${size})`);
      assert.ok(validPairs(p).length >= 1, `no valid pair (seed ${seed}, size ${size})`);
    }
  }
});

test("Pair Up: generation is repeatable for a seed", () => {
  const a = T.generatePuzzle("pair-up", "hard", T.createRng("same"));
  const b = T.generatePuzzle("pair-up", "hard", T.createRng("same"));
  assert.deepEqual(a, b);
});

test("Pair Up: checkAnswer accepts every valid pair and explains every wrong one", () => {
  for (const level of T.LEVELS) {
    for (let seed = 0; seed < 100; seed++) {
      const p = T.generatePuzzle("pair-up", level, T.createRng("puchk" + seed));
      const g = p.given[0];
      for (let i = 0; i < p.spread.length; i++)
        for (let j = 0; j < p.spread.length; j++) {
          if (i === j) continue;
          const result = T.checkAnswer(p, { picks: [i, j] });
          assert.equal(result.correct, T.isSet(g, p.spread[i], p.spread[j]));
          if (result.correct) assert.equal(result.reason, undefined);
          else assert.deepEqual(result.reason, T.failureReason(g, p.spread[i], p.spread[j]));
        }
      assert.equal(T.checkAnswer(p, { picks: [0] }).correct, false);
      assert.equal(T.checkAnswer(p, { picks: [0, 0] }).correct, false);
      assert.equal(T.checkAnswer(p, { picks: [0, 1, 2] }).correct, false);
    }
  }
});

test("Pair Up: any of several valid pairs is accepted", () => {
  // Given 1 red solid diamond; two pairs complete it.
  const given = [[0, 0, 0, 0]];
  const spread = [[1, 1, 1, 1], [2, 2, 2, 2], [0, 1, 0, 0], [0, 2, 0, 0], [1, 0, 0, 0]];
  const p = { drill: "pair-up", level: "easy", given, spread, hasSet: true };
  assert.equal(T.checkAnswer(p, { picks: [0, 1] }).correct, true);
  assert.equal(T.checkAnswer(p, { picks: [3, 2] }).correct, true);
  // 1 red solid diamond + 2 green striped ovals + 2 red solid diamonds: every attribute breaks.
  assert.deepEqual(T.checkAnswer(p, { picks: [0, 4] }), {
    correct: false,
    reason: [
      { attribute: "number", values: ["1", "2", "2"] },
      { attribute: "shape", values: ["diamond", "oval", "diamond"] },
      { attribute: "color", values: ["red", "green", "red"] },
      { attribute: "shading", values: ["solid", "striped", "solid"] },
    ],
  });
});

test("Pair Up: revealAnswer picks a valid pair", () => {
  for (const level of T.LEVELS) {
    for (let seed = 0; seed < 100; seed++) {
      const p = T.generatePuzzle("pair-up", level, T.createRng("purev" + seed));
      const answer = T.revealAnswer(p);
      assert.equal(answer.picks.length, 2);
      assert.equal(T.checkAnswer(p, answer).correct, true);
    }
  }
});

test("every Drill that answers with cards explains a wrong trio", () => {
  const cardDrills = T.DRILLS.filter((d) => d.answerBy === "cards" && !d.game);
  assert.deepEqual(cardDrills.map((d) => d.id), ["pick-the-completer", "pair-up", "find-a-set", "set-or-no-set"]);
  for (const d of cardDrills) {
    let explained = 0;
    for (let seed = 0; seed < 20; seed++) {
      const p = T.generatePuzzle(d.id, "hard", T.createRng("why" + seed));
      for (const picks of trios(p.spread.length)) {
        const ps = picks.slice(0, d.pickSize);
        if (new Set(ps).size !== d.pickSize) continue;
        const r = T.checkAnswer(p, { picks: ps });
        if (r.correct) continue;
        assert.deepEqual(r.reason, T.failureReason(...p.given, ...ps.map((i) => p.spread[i])), `${d.id} ${ps}`);
        explained++;
      }
    }
    assert.ok(explained > 0, d.id);
  }
});

test("failureReason names exactly the broken attributes, with their values in order", () => {
  // 1 red solid diamond, 2 green solid ovals, 3 green solid squiggles: color is two-and-one.
  assert.deepEqual(T.failureReason([0, 0, 0, 0], [1, 1, 1, 0], [2, 2, 1, 0]), [
    { attribute: "color", values: ["red", "green", "green"] },
  ]);
  // number and shading both broken
  assert.deepEqual(T.failureReason([0, 0, 0, 0], [0, 1, 1, 1], [1, 2, 2, 1]), [
    { attribute: "number", values: ["1", "1", "2"] },
    { attribute: "shading", values: ["solid", "striped", "striped"] },
  ]);
  assert.deepEqual(T.failureReason([0, 0, 0, 0], [1, 1, 1, 1], [2, 2, 2, 2]), []);
});

test("wrongTrioMessage: one short part per broken attribute, naming the Value two cards share", () => {
  // 1 red solid diamond, 2 green solid ovals, 3 green solid squiggles
  assert.equal(T.wrongTrioMessage(T.failureReason([0, 0, 0, 0], [1, 1, 1, 0], [2, 2, 1, 0])), "Wrong: 2 are green");
  // the odd one in the middle: empty, striped, empty
  assert.equal(T.wrongTrioMessage(T.failureReason([0, 0, 0, 2], [1, 1, 1, 1], [2, 2, 2, 2])), "Wrong: 2 are empty");
});

test("wrongTrioMessage: number reads \"2 have 3 symbols\", with \"1 symbol\" for one", () => {
  // 2, 2, 3 symbols; everything else a Set
  assert.equal(T.wrongTrioMessage(T.failureReason([1, 0, 0, 0], [1, 1, 1, 1], [2, 2, 2, 2])), "Wrong: 2 have 2 symbols");
  // 3, 1, 1 symbols
  assert.equal(T.wrongTrioMessage(T.failureReason([2, 0, 0, 0], [0, 1, 1, 1], [0, 2, 2, 2])), "Wrong: 2 have 1 symbol");
  // 3, 3, 1 symbols
  assert.equal(T.wrongTrioMessage(T.failureReason([2, 0, 0, 0], [2, 1, 1, 1], [0, 2, 2, 2])), "Wrong: 2 have 3 symbols");
});

test("wrongTrioMessage: shapes in the plural", () => {
  // diamond, oval, oval
  assert.equal(T.wrongTrioMessage(T.failureReason([0, 0, 0, 0], [1, 1, 1, 1], [2, 1, 2, 2])), "Wrong: 2 are ovals");
  // oval, squiggle, squiggle
  assert.equal(T.wrongTrioMessage(T.failureReason([0, 1, 0, 0], [1, 2, 1, 1], [2, 2, 2, 2])), "Wrong: 2 are squiggles");
  // diamond, diamond, squiggle
  assert.equal(T.wrongTrioMessage(T.failureReason([0, 0, 0, 0], [1, 0, 1, 1], [2, 2, 2, 2])), "Wrong: 2 are diamonds");
});

test("wrongTrioMessage: several broken attributes, in attribute order, joined with commas", () => {
  // green, green, red and solid, solid, empty; number and shape a Set
  assert.equal(T.wrongTrioMessage(T.failureReason([0, 0, 1, 0], [1, 1, 1, 0], [2, 2, 0, 2])), "Wrong: 2 are green, 2 are solid");
  // 2, 2, 3 symbols; diamond, oval, oval; red, red, green; shading a Set
  assert.equal(T.wrongTrioMessage(T.failureReason([1, 0, 0, 0], [1, 1, 0, 1], [2, 1, 1, 2])), "Wrong: 2 have 2 symbols, 2 are ovals, 2 are red");
  // all four broken: 1, 1, 2; diamond, diamond, oval; red, red, green; solid, solid, striped
  assert.equal(
    T.wrongTrioMessage(T.failureReason([0, 0, 0, 0], [0, 0, 0, 0], [1, 1, 1, 1])),
    "Wrong: 2 have 1 symbol, 2 are diamonds, 2 are red, 2 are solid"
  );
});

test("wrongNoSetMessage: a wrong No Set call", () => {
  assert.equal(T.wrongNoSetMessage(), "Wrong: there is a Set");
});

test("failureReason agrees with the brute-force rule across all trios", () => {
  const C = T.ALL_CARDS;
  const names = ["number", "shape", "color", "shading"];
  for (let i = 0; i < 81; i += 4)
    for (let j = 0; j < 81; j++)
      for (let k = 0; k < 81; k++) {
        const broken = names.filter((_, a) => new Set([C[i][a], C[j][a], C[k][a]]).size === 2);
        assert.deepEqual(T.failureReason(C[i], C[j], C[k]).map((r) => r.attribute), broken);
      }
});

// --- Stats ---

const solved = (ms, wrongPicks = 0) => ({ ms, wrongPicks, hints: 0, revealed: false });
const hinted = (ms, hints = 1) => ({ ms, wrongPicks: 0, hints, revealed: false });
const revealed = (ms, wrongPicks = 0) => ({ ms, wrongPicks, hints: 0, revealed: true });

test("computeStats: an empty log has nothing to report", () => {
  assert.deepEqual(T.computeStats([]), { attempted: 0, firstTryRate: null, streak: 0, avgSolveMs: null, medianSolveMs: null });
});

test("computeStats: first-try rate counts only Puzzles with no wrong pick, no Hint and no Reveal", () => {
  const s = T.computeStats([solved(1000), solved(2000, 1), revealed(3000), solved(4000)]);
  assert.equal(s.attempted, 4);
  assert.equal(s.firstTryRate, 0.5);
});

test("computeStats: a wrong pick resets the streak", () => {
  assert.equal(T.computeStats([solved(1), solved(1), solved(1)]).streak, 3);
  assert.equal(T.computeStats([solved(1), solved(1), solved(1, 2)]).streak, 0);
  assert.equal(T.computeStats([solved(1), solved(1, 1), solved(1), solved(1)]).streak, 2);
});

test("computeStats: a Reveal resets the streak, even with no wrong pick", () => {
  assert.equal(T.computeStats([solved(1), solved(1), revealed(1)]).streak, 0);
  assert.equal(T.computeStats([revealed(1), solved(1)]).streak, 1);
});

test("computeStats: average time is over solved Puzzles only, wrong picks included", () => {
  const s = T.computeStats([solved(2000), solved(5000, 3), revealed(60000)]);
  assert.equal(s.avgSolveMs, 3500);
  assert.equal(T.computeStats([revealed(1000)]).avgSolveMs, null);
});

test("computeStats: a Hinted solve is not first-try and ends the streak", () => {
  const s = T.computeStats([solved(1000), solved(1000), hinted(1000)]);
  assert.equal(s.firstTryRate, 2 / 3);
  assert.equal(s.streak, 0);
  assert.equal(T.computeStats([hinted(1000), solved(1000)]).streak, 1);
});

test("computeStats: a Hinted solve counts in the average and median times", () => {
  const s = T.computeStats([solved(1000), hinted(5000, 2), revealed(90000)]);
  assert.equal(s.avgSolveMs, 3000);
  assert.equal(s.medianSolveMs, 3000);
});

test("computeStats: median time of an odd count is the middle solved time, in any log order", () => {
  assert.equal(T.computeStats([solved(80000), solved(900), solved(1000)]).medianSolveMs, 1000);
});

test("computeStats: median time of an even count is the mean of the middle two", () => {
  assert.equal(T.computeStats([solved(8000), solved(1000), solved(2000), solved(5000)]).medianSolveMs, 3500);
});

test("computeStats: median time is over solved Puzzles only; none solved is null", () => {
  assert.equal(T.computeStats([revealed(100), solved(3000), revealed(200), solved(7000, 2), solved(4000)]).medianSolveMs, 4000);
  assert.equal(T.computeStats([revealed(1000), revealed(2000)]).medianSolveMs, null);
});

test("statsKey: separate per Drill and Level; Drills without Levels ignore the Level", () => {
  const keys = new Set();
  for (const d of T.DRILLS)
    for (const l of T.LEVELS) keys.add(T.statsKey(d.id, l));
  const expected = T.DRILLS.reduce((n, d) => n + Math.max(d.levels.length, 1), 0);
  assert.equal(keys.size, expected);
  assert.equal(T.statsKey("full-game", "easy"), T.statsKey("full-game", "hard"));
  assert.notEqual(T.statsKey("find-a-set", "easy"), T.statsKey("find-a-set", "hard"));
});

// --- Complete the Card ---

test("Complete the Card: two distinct given cards, no Spread, any Level", () => {
  for (let seed = 0; seed < 300; seed++) {
    for (const level of ["easy", "medium", "hard", undefined]) {
      const p = T.generatePuzzle("complete-the-card", level, T.createRng("ctc" + seed));
      assert.equal(p.drill, "complete-the-card");
      assert.equal(p.given.length, 2);
      assert.notEqual(key(p.given[0]), key(p.given[1]));
      assert.deepEqual(p.spread, []);
      assert.equal(p.hasSet, true);
    }
  }
  const x = T.generatePuzzle("complete-the-card", "easy", T.createRng("same"));
  const y = T.generatePuzzle("complete-the-card", "easy", T.createRng("same"));
  assert.deepEqual(x, y);
});

test("Complete the Card: checkAnswer grades one attribute Value at a time", () => {
  for (let seed = 0; seed < 200; seed++) {
    const p = T.generatePuzzle("complete-the-card", "medium", T.createRng("ctck" + seed));
    const c = T.completingCard(p.given[0], p.given[1]);
    T.ATTRIBUTES.forEach((attribute, i) => {
      for (let value = 0; value < 3; value++) {
        const result = T.checkAnswer(p, { attribute, value });
        assert.equal(result.correct, value === c[i]);
        if (result.correct) assert.equal(result.reason, undefined);
        else assert.deepEqual(result.reason, T.ruleReason(p.given[0], p.given[1], i));
      }
    });
    assert.equal(T.checkAnswer(p, { attribute: "size", value: 0 }).correct, false);
    assert.equal(T.checkAnswer(p, { attribute: "color", value: 3 }).correct, false);
    assert.equal(T.checkAnswer(p, { picks: [0] }).correct, false);
  }
});

test("ruleReason gives one attribute's given Values and the right Value, in words", () => {
  // red + green, both striped
  const a = [0, 1, 0, 1], b = [1, 1, 1, 1];
  assert.deepEqual(T.ruleReason(a, b, 2), {
    attribute: "color",
    values: ["red", "green"],
    answer: "purple",
  });
  assert.deepEqual(T.ruleReason(a, b, 3), {
    attribute: "shading",
    values: ["striped", "striped"],
    answer: "striped",
  });
  assert.equal(T.ruleReason(a, b, 0).answer, "3");
  assert.equal(T.ruleReason([2, 0, 0, 0], [2, 1, 0, 0], 1).answer, "squiggle");
});

test("wrongValueMessage: when the two Values differ, it says so and points at the third Value without naming it", () => {
  const a = [0, 0, 0, 0], b = [1, 1, 1, 1];
  assert.equal(T.wrongValueMessage(T.ruleReason(a, b, 2)), "Wrong: red and green are different, so it's the third color");
  assert.equal(T.wrongValueMessage(T.ruleReason(a, b, 0)), "Wrong: 1 and 2 are different, so it's the third number");
  assert.equal(T.wrongValueMessage(T.ruleReason(a, b, 1)), "Wrong: diamond and oval are different, so it's the third shape");
  assert.equal(T.wrongValueMessage(T.ruleReason(a, b, 3)), "Wrong: solid and striped are different, so it's the third shading");
});

test("wrongValueMessage: when the two Values match, the third card matches too", () => {
  const a = [1, 1, 0, 1], b = [1, 1, 1, 1];
  assert.equal(T.wrongValueMessage(T.ruleReason(a, b, 1)), "Wrong: both are oval, so it's oval too");
  assert.equal(T.wrongValueMessage(T.ruleReason(a, b, 3)), "Wrong: both are striped, so it's striped too");
  assert.equal(T.wrongValueMessage(T.ruleReason([0, 0, 2, 0], [1, 1, 2, 1], 2)), "Wrong: both are purple, so it's purple too");
  assert.equal(T.wrongValueMessage(T.ruleReason(a, b, 0)), "Wrong: both have 2 symbols, so it has 2 symbols too");
  assert.equal(T.wrongValueMessage(T.ruleReason([0, 0, 0, 0], [0, 1, 1, 1], 0)), "Wrong: both have 1 symbol, so it has 1 symbol too");
});

test("hintReasoning: different Values give the third, for each attribute", () => {
  const a = [0, 0, 0, 0], b = [1, 1, 1, 1];
  assert.equal(T.hintReasoning(T.ruleReason(a, b, 0)), "1 and 2 are different, so the third has 3 symbols.");
  assert.equal(T.hintReasoning(T.ruleReason(a, b, 1)), "Diamond and oval are different, so the third is a squiggle.");
  assert.equal(T.hintReasoning(T.ruleReason(a, b, 2)), "Red and green are different, so the third is purple.");
  assert.equal(T.hintReasoning(T.ruleReason(a, b, 3)), "Solid and striped are different, so the third is empty.");
  assert.equal(T.hintReasoning(T.ruleReason([2, 1, 2, 2], [1, 2, 0, 1], 0)), "3 and 2 are different, so the third has 1 symbol.");
});

test("hintReasoning: the same Value twice gives that Value, for each attribute", () => {
  const a = [1, 1, 0, 1], b = [1, 1, 0, 1];
  assert.equal(T.hintReasoning(T.ruleReason(a, b, 0)), "Both cards have 2 symbols, so the third has 2 symbols too.");
  assert.equal(T.hintReasoning(T.ruleReason(a, b, 1)), "Both cards are oval, so the third is oval too.");
  assert.equal(T.hintReasoning(T.ruleReason(a, b, 2)), "Both cards are red, so the third is red too.");
  assert.equal(T.hintReasoning(T.ruleReason(a, b, 3)), "Both cards are striped, so the third is striped too.");
  assert.equal(T.hintReasoning(T.ruleReason([0, 0, 0, 0], [0, 1, 1, 1], 0)), "Both cards have 1 symbol, so the third has 1 symbol too.");
});

test("wrongValueMessage never names the right Value when the two Values differ", () => {
  const C = T.ALL_CARDS;
  for (let i = 0; i < 81; i += 5)
    for (let j = 0; j < 81; j += 3)
      for (let k = 0; k < 4; k++) {
        const reason = T.ruleReason(C[i], C[j], k);
        if (reason.values[0] === reason.values[1]) continue; // "both are oval, so it's oval too"
        const words = T.wrongValueMessage(reason).replace(/[.,:]/g, "").split(" ");
        assert.ok(!words.includes(reason.answer), T.wrongValueMessage(reason));
      }
});

test("Complete the Card: revealAnswer gives the completing card", () => {
  for (let seed = 0; seed < 50; seed++) {
    const p = T.generatePuzzle("complete-the-card", "medium", T.createRng("ctcr" + seed));
    const { card } = T.revealAnswer(p);
    assert.deepEqual(card, T.completingCard(p.given[0], p.given[1]));
    T.ATTRIBUTES.forEach((attribute, i) => assert.equal(T.checkAnswer(p, { attribute, value: card[i] }).correct, true));
  }
});

test("Complete the Card: stats are kept per Drill, whatever the Level", () => {
  assert.equal(T.statsKey("complete-the-card", "easy"), T.statsKey("complete-the-card", "hard"));
});

// --- Set or No Set ---

test("Set or No Set: Spread size, no duplicates, hasSet matches the Spread (many seeds)", () => {
  const sizes = { easy: 6, medium: 9, hard: 12 };
  for (const [level, size] of Object.entries(sizes)) {
    for (let seed = 0; seed < 300; seed++) {
      const p = T.generatePuzzle("set-or-no-set", level, T.createRng("sns" + seed));
      assert.equal(p.spread.length, size);
      assert.equal(new Set(p.spread.map(key)).size, size, "duplicate card");
      assert.deepEqual(p.given, []);
      assert.equal(p.hasSet, containsSet(p.spread), `seed ${seed} ${level}`);
    }
  }
});

test("Set or No Set: a Spread has a Set close to half the time", () => {
  for (const level of T.LEVELS) {
    const n = 1000;
    let withSet = 0;
    for (let seed = 0; seed < n; seed++) {
      if (T.generatePuzzle("set-or-no-set", level, T.createRng("rate" + seed)).hasSet) withSet++;
    }
    // A fair coin: sd is sqrt(0.25 / 1000), about 0.016, so +-0.05 is over 3 sd.
    assert.ok(Math.abs(withSet / n - 0.5) < 0.05, `${level}: ${withSet}/${n}`);
  }
});

test("Set or No Set: generation is repeatable for a seed", () => {
  const p1 = T.generatePuzzle("set-or-no-set", "hard", T.createRng(7));
  const p2 = T.generatePuzzle("set-or-no-set", "hard", T.createRng(7));
  assert.deepEqual(p1, p2);
});

// The first seed whose Puzzle has (or hasn't) a Set.
function firstPuzzleWith(level, wantSet) {
  for (let seed = 0; ; seed++) {
    const p = T.generatePuzzle("set-or-no-set", level, T.createRng("pick" + seed));
    if (p.hasSet === wantSet) return p;
  }
}

test("Set or No Set: a No Set call is correct only when the Spread has no Set", () => {
  assert.deepEqual(T.checkAnswer(firstPuzzleWith("medium", false), { noSet: true }), { correct: true });
  assert.deepEqual(T.checkAnswer(firstPuzzleWith("medium", true), { noSet: true }), { correct: false });
});

test("Set or No Set: finding a Set solves it; a wrong trio gets its reason", () => {
  const p = firstPuzzleWith("hard", true);
  const s = p.spread;
  for (const [i, j, k] of trios(s.length)) {
    const expected = [0, 1, 2, 3].every((a) => new Set([s[i][a], s[j][a], s[k][a]]).size !== 2);
    const result = T.checkAnswer(p, { picks: [i, j, k] });
    assert.equal(result.correct, expected);
    if (!expected) assert.deepEqual(result.reason, T.failureReason(s[i], s[j], s[k]));
  }
});

test("Set or No Set: revealAnswer gives a Set, or no picks when there is none", () => {
  for (let seed = 0; seed < 100; seed++) {
    const p = T.generatePuzzle("set-or-no-set", "medium", T.createRng("snsr" + seed));
    const answer = T.revealAnswer(p);
    if (p.hasSet) assert.equal(T.checkAnswer(p, answer).correct, true);
    else assert.deepEqual(answer, { picks: [] });
  }
});

test("DRILLS: only Set or No Set and Full Game take a No Set call", () => {
  assert.deepEqual(
    T.DRILLS.filter((d) => d.noSetCall).map((d) => d.id),
    ["set-or-no-set", "full-game"]
  );
  // Other Drills reject the call, even when the Spread has no Set.
  const p = T.generatePuzzle("find-a-set", "easy", T.createRng(1));
  assert.deepEqual(T.checkAnswer({ ...p, spread: [[0, 0, 0, 0], [1, 0, 0, 0], [0, 1, 0, 0]] }, { noSet: true }), { correct: false });
});

// --- Full Game ---

const deal = (n, from = T.ALL_CARDS) => from.slice(0, n);
// A Full Game value built by hand, for testing one rule at a time.
function gameOf(table, deck) {
  return { deck, table, setsFound: 0, wrongPicks: 0, wrongNoSetCalls: 0, over: false };
}
// The first Set on a table (index trio), or null.
function firstSet(cards) {
  for (const t of trios(cards.length)) if (T.isSet(...t.map((i) => cards[i]))) return t;
  return null;
}
// A Set-free table of `n` cards, and the rest of the deck. Built greedily
// from a seeded shuffle; repeatable.
function setFreeTable(n, seed = "sf") {
  for (let s = 0; ; s++) {
    const p = T.generatePuzzle("set-or-no-set", "hard", T.createRng(seed + s));
    if (p.hasSet) continue;
    const table = p.spread.slice(0, n);
    const deck = T.ALL_CARDS.filter((c) => !table.some((t) => key(t) === key(c)));
    return { table, deck };
  }
}

test("Full Game: a new game deals 12 cards from a shuffled 81-card deck", () => {
  const g = T.newGame(T.createRng("g1"));
  assert.equal(g.table.length, 12);
  assert.equal(g.deck.length, 69);
  assert.equal(new Set([...g.table, ...g.deck].map(key)).size, 81);
  assert.deepEqual([g.setsFound, g.wrongPicks, g.wrongNoSetCalls, g.over], [0, 0, 0, false]);
  assert.deepEqual(T.newGame(T.createRng("g1")), g);
  assert.notDeepEqual(T.newGame(T.createRng("g2")).table, g.table);
});

test("Full Game: is ready, takes a No Set call, and has no Levels", () => {
  const d = T.drillById("full-game");
  assert.equal(d.ready, true);
  assert.equal(d.game, true);
  assert.equal(d.noSetCall, true);
  assert.deepEqual(d.levels, []);
  assert.deepEqual(T.DRILLS.filter((x) => x.game).map((x) => x.id), ["full-game"]);
});

test("Full Game: a found Set at 12 cards is replaced in place from the deck", () => {
  const g = T.newGame(T.createRng("g3"));
  const picks = firstSet(g.table);
  assert.ok(picks, "seed g3 should deal a Set");
  const { correct, game } = T.findSet(g, picks);
  assert.equal(correct, true);
  assert.equal(game.table.length, 12);
  assert.equal(game.deck.length, 66);
  assert.equal(game.setsFound, 1);
  // The new cards are the top of the deck, in the found Set's places.
  picks.forEach((i, n) => assert.deepEqual(game.table[i], g.deck[n]));
  g.table.forEach((c, i) => picks.includes(i) || assert.deepEqual(game.table[i], c));
  assert.deepEqual(g.table.length, 12, "the old game value is unchanged");
});

// A table of n cards with the Set 0000/1111/2222 at the given indices and
// other cards everywhere else.
const SET_CARDS = [[0, 0, 0, 0], [1, 1, 1, 1], [2, 2, 2, 2]];
function tableWithSetAt(n, picks) {
  const others = T.ALL_CARDS.filter((c) => !SET_CARDS.some((x) => key(x) === key(c)));
  let o = 0;
  return Array.from({ length: n }, (_, i) => (picks.includes(i) ? SET_CARDS[picks.indexOf(i)] : others[o++]));
}

// When the found Set is not refilled, the last line (last 3 cards) fills
// the gaps: kept is the old index of each card in the new table, worked
// out by hand.
for (const { name, n, deck, picks, kept } of [
  { name: "15 cards, Set outside the last line", n: 15, deck: 30, picks: [1, 5, 9], kept: [0, 12, 2, 3, 4, 13, 6, 7, 8, 14, 10, 11] },
  { name: "15 cards, one Set card in the last line", n: 15, deck: 30, picks: [13, 2, 7], kept: [0, 1, 12, 3, 4, 5, 6, 14, 8, 9, 10, 11] },
  { name: "15 cards, two Set cards in the last line", n: 15, deck: 30, picks: [12, 4, 14], kept: [0, 1, 2, 3, 13, 5, 6, 7, 8, 9, 10, 11] },
  { name: "15 cards, Set is the last line", n: 15, deck: 30, picks: [14, 12, 13], kept: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
  { name: "12 cards, deck empty", n: 12, deck: 0, picks: [10, 0, 3], kept: [9, 1, 2, 11, 4, 5, 6, 7, 8] },
  { name: "18 cards", n: 18, deck: 30, picks: [0, 1, 2], kept: [15, 16, 17, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] },
  { name: "21 cards", n: 21, deck: 30, picks: [5, 20, 10], kept: [0, 1, 2, 3, 4, 18, 6, 7, 8, 9, 19, 11, 12, 13, 14, 15, 16, 17] },
]) {
  test(`Full Game: a found Set not refilled is filled from the last line (${name})`, () => {
    const table = tableWithSetAt(n, picks);
    const rest = T.ALL_CARDS.filter((c) => !table.some((t) => key(t) === key(c))).slice(0, deck);
    const { correct, game } = T.findSet(gameOf(table, rest), picks);
    assert.equal(correct, true);
    assert.deepEqual(game.table.map(key), kept.map((i) => key(table[i])));
    assert.deepEqual(game.deck, rest);
    // Every card not in the Set and not in the last line keeps its index.
    table.forEach((c, i) => picks.includes(i) || i >= n - 3 || assert.equal(key(game.table[i]), key(c)));
  });
}

test("Full Game: a found Set above 12 cards after a No Set call is not replaced", () => {
  const { table, deck } = setFreeTable(12);
  const g0 = T.callNoSet(gameOf(table, deck)).game; // now 15 cards
  const picks = firstSet(g0.table);
  const { game } = T.findSet(g0, picks);
  assert.equal(game.table.length, 12);
  assert.equal(game.deck.length, g0.deck.length);
});

test("Full Game: a wrong pick counts and changes nothing else", () => {
  const g = T.newGame(T.createRng("g4"));
  const [i, j] = [0, 1];
  const k = g.table.findIndex((c, n) => n > 1 && !T.isSet(g.table[i], g.table[j], c));
  for (const picks of [[i, j, k], [0, 0, 1], [0, 1], [0, 1, 99]]) {
    const { correct, game } = T.findSet(g, picks);
    assert.equal(correct, false, JSON.stringify(picks));
    assert.equal(game.wrongPicks, 1);
    assert.deepEqual(game.table, g.table);
    assert.deepEqual(game.deck, g.deck);
  }
});

test("Full Game: a wrong trio comes with its reason", () => {
  const g = T.newGame(T.createRng("g4"));
  const k = g.table.findIndex((c, n) => n > 1 && !T.isSet(g.table[0], g.table[1], c));
  assert.deepEqual(T.findSet(g, [0, 1, k]).reason, T.failureReason(g.table[0], g.table[1], g.table[k]));
  // Not three cards: no trio to explain.
  assert.equal(T.findSet(g, [0, 1]).reason, undefined);
});

test("Full Game: a correct No Set call deals 3 more; a wrong one only counts", () => {
  const { table, deck } = setFreeTable(12);
  const right = T.callNoSet(gameOf(table, deck));
  assert.equal(right.correct, true);
  assert.deepEqual(right.game.table, [...table, ...deck.slice(0, 3)]);
  assert.deepEqual(right.game.deck, deck.slice(3));
  assert.equal(right.game.wrongNoSetCalls, 0);

  const g = T.newGame(T.createRng("g3")); // has a Set
  const wrong = T.callNoSet(g);
  assert.equal(wrong.correct, false);
  assert.equal(wrong.game.wrongNoSetCalls, 1);
  assert.equal(wrong.game.wrongPicks, 0);
  assert.deepEqual(wrong.game.table, g.table);
});

test("Full Game: the game ends when the deck is empty and the table has no Set", () => {
  const { table, deck } = setFreeTable(9);
  const set = [[0, 0, 0, 0], [1, 1, 1, 1], [2, 2, 2, 2]];
  const rest = table.filter((c) => !set.some((x) => key(x) === key(c))).slice(0, 2); // 2 cards can't add a Set
  // Deck empty with a Set on the table: not over until it is taken.
  const last = gameOf([...set, ...rest], []);
  const done = T.findSet(last, [0, 1, 2]).game;
  assert.deepEqual(done.table, rest);
  assert.equal(done.over, true);
  // A Set left on the table keeps the game going.
  const twoSets = gameOf([...set, ...set.map((c) => [c[0], c[1], c[2], (c[3] + 1) % 3])], []);
  assert.equal(T.findSet(twoSets, [0, 1, 2]).game.over, false);
  // A Set-free table with cards in the deck is not over: call No Set.
  assert.equal(T.callNoSet(gameOf(table, deck)).game.over, false);
  // Moves on a finished game are refused.
  assert.throws(() => T.findSet(done, [0, 1]));
  assert.throws(() => T.callNoSet(done));
});

test("Full Game: a simulated game always ends with the deck empty (many seeds)", () => {
  for (let s = 0; s < 200; s++) {
    let g = T.newGame(T.createRng("sim" + s));
    let moves = 0;
    while (!g.over) {
      const picks = firstSet(g.table);
      g = picks ? T.findSet(g, picks).game : T.callNoSet(g).game;
      assert.ok(++moves < 100, "game should end");
      // Cards are conserved: table + deck + found = 81, all distinct.
      assert.equal(g.table.length + g.deck.length + 3 * g.setsFound, 81);
      assert.ok(g.table.length <= 21, "21 cards always hold a Set");
    }
    assert.deepEqual(g.deck, []);
    assert.equal(firstSet(g.table), null);
    assert.deepEqual([g.wrongPicks, g.wrongNoSetCalls], [0, 0]);
  }
});

// --- Card layout ---

// The space a layout takes, worked out from the layout geometry in
// CONTEXT-free terms: cards 10px apart; the given tray holds 3 items at 75%
// of the card size, with 10px padding, 14px from the Spread, above it in a
// 3-column grid and left of it in a 3-row grid.
function layoutSize({ cols, rows, lines, cardWidth: w, cardHeight: h }, given) {
  const gridW = cols * w + (cols - 1) * 10;
  const gridH = rows * h + (rows - 1) * 10;
  if (!given) return { w: gridW, h: gridH };
  const [tw, th] = [0.75 * w, 0.75 * h];
  if (lines === "columns") return { w: Math.max(gridW, 3 * tw + 20 + 20), h: th + 20 + 14 + gridH };
  return { w: tw + 20 + 14 + gridW, h: Math.max(gridH, 3 * th + 20 + 20) };
}

test("chooseLayout: a tall narrow area picks 3 columns, filled row by row", () => {
  const l = T.chooseLayout({ width: 340, height: 600, count: 12, given: 0 });
  assert.equal(l.lines, "columns");
  assert.deepEqual([l.cols, l.rows], [3, 4]);
  assert.equal(l.orientation, "portrait");
  // 4 rows of 140k plus 3 gaps in 600px: k = 570 / 560, so 101 wide.
  assert.equal(l.cardWidth, 101);
});

test("chooseLayout: a wide short area picks 3 rows, filled column by column", () => {
  const l = T.chooseLayout({ width: 900, height: 330, count: 12, given: 0 });
  assert.equal(l.lines, "rows");
  assert.deepEqual([l.cols, l.rows], [4, 3]);
  // Landscape: 3 rows of 100k plus 2 gaps in 330px gives k = 1.033;
  // portrait would be only 310 / 420.
  assert.equal(l.orientation, "landscape");
  assert.deepEqual([l.cardWidth, l.cardHeight], [144, 103]);
});

test("chooseLayout: a card's long side is capped at 200px", () => {
  const tall = T.chooseLayout({ width: 2000, height: 2000, count: 3, given: 0 });
  assert.deepEqual([tall.cardWidth, tall.cardHeight], [142, 200]);
  const wide = T.chooseLayout({ width: 3000, height: 500, count: 9, given: 0, orientation: "landscape" });
  assert.deepEqual([wide.cardWidth, wide.cardHeight], [200, 142]);
});

test("chooseLayout: ties go to 3 columns, then portrait", () => {
  // 3 cards in a square: a 3-column row of portrait cards and a 3-row
  // column of landscape cards are mirror images, so they fit the same size.
  const square = T.chooseLayout({ width: 1000, height: 1000, count: 3, given: 0 });
  assert.deepEqual([square.lines, square.orientation], ["columns", "portrait"]);
  // 140 x 440: one column of 3 fits 100 x 140 portrait cards (3 * 140 + 20
  // tall) and 140 x 100 landscape ones (140 wide) alike.
  const column = T.chooseLayout({ width: 140, height: 440, count: 3, given: 0 });
  assert.deepEqual([column.lines, column.orientation, column.cardWidth], ["rows", "portrait", 100]);
});

test("chooseLayout: the given tray counts toward the fit, above or to the left", () => {
  // 3 columns: the tray row (75% cards, 2 x 10px padding, 14px gap) takes
  // 105k + 34 of the height: 3 * 140k + 20 + 105k + 34 <= 600, k = 546 / 525.
  const above = T.chooseLayout({ width: 340, height: 600, count: 9, given: 3, lines: "columns", orientation: "portrait" });
  assert.equal(above.cardWidth, 104);
  const bare = T.chooseLayout({ width: 340, height: 600, count: 9, given: 0, lines: "columns", orientation: "portrait" });
  assert.equal(bare.cardWidth, 106); // the width: 3 * 100k + 20 <= 340
  // 3 rows: the tray column takes 105k + 34 of the width (landscape):
  // 3 * 140k + 20 + 105k + 34 <= 500, k = 446 / 525.
  const left = T.chooseLayout({ width: 500, height: 330, count: 9, given: 3, lines: "rows", orientation: "landscape" });
  assert.equal(left.cardWidth, 118);
  // The tray's 3 items, across the grid, can also be the tightest edge:
  // 3 * 75k + 2 * 10 + 2 * 10 <= 80 gives k = 0.178 (the grid allows 0.2).
  const thin = T.chooseLayout({ width: 80, height: 2000, count: 3, given: 3, lines: "columns", orientation: "portrait" });
  assert.equal(thin.cardWidth, 17);
});

test("chooseLayout: fixed lines and orientation (Full Game growth)", () => {
  // A 3-row grid of 12 landscape cards in 900 x 330 is 144 wide (the
  // height allows no more). A fifth column fits at that size, so it is kept.
  const area = { width: 900, height: 330, given: 0, lines: "rows", orientation: "landscape" };
  const kept = T.chooseLayout({ ...area, count: 15, maxCardWidth: 144 });
  assert.deepEqual([kept.lines, kept.orientation, kept.cols, kept.rows], ["rows", "landscape", 5, 3]);
  assert.equal(kept.cardWidth, 144);
  // Where bigger cards would fit, the current size is still kept.
  assert.equal(T.chooseLayout({ ...area, count: 15, maxCardWidth: 120 }).cardWidth, 120);
  const tall = { width: 1000, height: 2000, count: 15, given: 0, lines: "columns", orientation: "portrait" };
  assert.deepEqual([T.chooseLayout({ ...tall, maxCardWidth: 116 }).cardWidth, T.chooseLayout(tall).cardWidth], [116, 142]);
  // A seventh column does not fit at 144: the cards shrink only as needed,
  // 7 * 140k + 60 <= 900, k = 0.857 (120 wide).
  assert.equal(T.chooseLayout({ ...area, count: 21, maxCardWidth: 144 }).cardWidth, 120);
  // Without maxCardWidth (shrinking), the cards grow to the biggest that fits.
  assert.equal(T.chooseLayout({ ...area, count: 15 }).cardWidth, 144);
  assert.equal(T.chooseLayout({ ...area, count: 6 }).cardWidth, 144);
  // The direction and orientation stay even where another would be bigger.
  const forced = T.chooseLayout({ width: 340, height: 700, count: 12, given: 0, lines: "rows", orientation: "landscape" });
  assert.deepEqual([forced.lines, forced.orientation, forced.cols], ["rows", "landscape", 4]);
});

test("chooseLayout: maxCardWidth keeps a card at the 200px cap exactly", () => {
  // Portrait cards at the cap are 142.86 x 200, drawn 142 x 200. Capped
  // at exactly 142 / 100 of the base size, they would come back 142 x 198.
  const area = { width: 1800, height: 900, given: 0, lines: "rows", orientation: "portrait" };
  const at12 = T.chooseLayout({ ...area, count: 12 });
  assert.deepEqual([at12.cardWidth, at12.cardHeight], [142, 200]);
  const at15 = T.chooseLayout({ ...area, count: 15, maxCardWidth: 142 });
  assert.deepEqual([at15.cardWidth, at15.cardHeight], [142, 200]);
});

test("chooseLayout: planCount picks the direction and orientation for that many cards (Full Game)", () => {
  // A phone's board, 343 x 430. At 12 cards plain best fit is 3 rows of
  // portrait cards, 78 wide; at 18 those would be 48 wide, while 3 columns
  // of landscape cards are 88 wide. Planned for 18, a new game starts in
  // 3 columns of landscape cards, sized for its 12 cards.
  const pick = (l) => [l.lines, l.orientation, l.cardWidth];
  const phone = { width: 343, height: 430, given: 0 };
  const plain = T.chooseLayout({ ...phone, count: 12 });
  assert.deepEqual([plain.lines, plain.orientation, plain.cardWidth], ["rows", "portrait", 78]);
  const planned = T.chooseLayout({ ...phone, count: 12, planCount: 18 });
  assert.deepEqual([planned.lines, planned.orientation, planned.cols, planned.rows], ["columns", "landscape", 3, 4]);
  // The width allows 3 * 140k + 20 <= 343: k = 0.769, 107 wide.
  assert.deepEqual([planned.cardWidth, planned.cardHeight], [107, 76]);
  // The orientation is planned too: in 350 x 600, 12 cards are biggest in
  // 3 columns of portrait cards (101 wide, 141 tall), 18 in 3 columns of
  // landscape cards, so a new game starts with those, 110 wide.
  const narrow = { width: 350, height: 600, given: 0 };
  assert.deepEqual(pick(T.chooseLayout({ ...narrow, count: 12 })), ["columns", "portrait", 101]);
  assert.deepEqual(pick(T.chooseLayout({ ...narrow, count: 12, planCount: 18 })), ["columns", "landscape", 110]);
  // A desktop board, 1248 x 560: 3 rows of landscape cards either way,
  // at the size 12 cards allow (the 200px cap).
  const desk = T.chooseLayout({ width: 1248, height: 560, given: 0, count: 12, planCount: 18 });
  assert.deepEqual([desk.lines, desk.orientation, desk.cardWidth], ["rows", "landscape", 200]);
});

test("chooseLayout: the result always fits inside width x height", () => {
  // Even where nothing fits, a card is never a negative size.
  const none = T.chooseLayout({ width: 10, height: 10, count: 21, given: 3, lines: "rows", orientation: "portrait" });
  assert.deepEqual([none.cardWidth, none.cardHeight], [0, 0]);
  const rng = T.createRng("layout");
  for (let n = 0; n < 2000; n++) {
    const width = 60 + Math.floor(rng() * 1900);
    const height = 60 + Math.floor(rng() * 1100);
    const count = 3 * (1 + Math.floor(rng() * 7)) - Math.floor(rng() * 2); // 2 to 21
    const given = rng() < 0.5 ? 0 : 3;
    const l = T.chooseLayout({ width, height, count, given });
    // 3 on the short side, and as many lines of 3 as the cards need.
    const [short, long] = l.lines === "columns" ? [l.cols, l.rows] : [l.rows, l.cols];
    assert.deepEqual([short, long], [3, Math.ceil(count / 3)], JSON.stringify(l));
    const size = layoutSize(l, given);
    const where = JSON.stringify({ width, height, count, given, l });
    assert.ok(size.w <= width + 1e-3 && size.h <= height + 1e-3, where);
    assert.deepEqual([l.usedWidth, l.usedHeight], [size.w, size.h], where);
    assert.ok(Math.max(l.cardWidth, l.cardHeight) <= 200, where);
    // Portrait cards are taller than wide, landscape ones wider than tall.
    assert.equal(l.cardWidth < l.cardHeight, l.orientation === "portrait", where);
  }
});

test("chooseLayoutOrScroll: where the board makes the cards too small, the page scrolls and the cards get the scrolled board", () => {
  // 15 cards on a phone on its side: the 100px board left under the
  // header and Instructions gives 37 x 26 cards. With the page scrolling,
  // only the status line and buttons share the window: a 245px board.
  const l = T.chooseLayoutOrScroll({ width: 536, height: 100, scrollArea: { width: 536, height: 245 }, count: 15, given: 0 });
  assert.equal(l.scroll, true);
  // 3 rows of landscape cards: 3 * 100k + 20 <= 245, k = 0.75; the width
  // allows 5 * 140k + 40 <= 536, k = 0.709 (99 wide).
  assert.deepEqual([l.lines, l.orientation, l.cardWidth, l.cardHeight], ["rows", "landscape", 99, 70]);
  assert.ok(l.usedHeight <= 245);
});

test("chooseLayoutOrScroll: where the cards are big enough, the page does not scroll", () => {
  // A phone held upright: 12 cards in 343 x 430 are 78 x 110 (see the
  // planCount test), so the board under the header is kept.
  const l = T.chooseLayoutOrScroll({ width: 343, height: 430, scrollArea: { width: 343, height: 600 }, count: 12, given: 0 });
  assert.equal(l.scroll, false);
  assert.deepEqual([l.lines, l.orientation, l.cardWidth], ["rows", "portrait", 78]);
});

test("chooseLayoutOrScroll: cards 44px on their short side are big enough; 43px are not", () => {
  // 9 landscape cards, 3 rows of 100k plus 2 gaps: 152px gives 61 x 44
  // cards, 151px gives 61 x 43, so the page scrolls: in 300px, portrait
  // cards are 66 x 93 (3 * 140k + 20 <= 300).
  const at = (height) => T.chooseLayoutOrScroll({ width: 1000, height, scrollArea: { width: 1000, height: 300 }, count: 9, given: 0 });
  assert.deepEqual([at(152).scroll, at(152).cardHeight], [false, 44]);
  assert.deepEqual([at(151).scroll, at(151).cardHeight], [true, 93]);
});

test("chooseLayoutOrScroll: a Full Game decides on scrolling for planCount cards, so the page does not start scrolling as the table grows", () => {
  // 12 cards in 260 x 240 are 52 x 73, big enough; at 18 cards they
  // would be 35 x 49 (6 columns of 100k plus 5 gaps <= 260). Planned for
  // 18, the page scrolls from the deal. In the scrolled 260 x 400 board,
  // 18 cards are best in 3 columns of landscape cards (3 * 140k + 20 <=
  // 260, k = 0.571; 6 * 100k + 50 <= 400 allows more), and 12 cards there
  // get the same width limit: 80 x 57.
  const l = T.chooseLayoutOrScroll({ width: 260, height: 240, scrollArea: { width: 260, height: 400 }, count: 12, given: 0, planCount: 18 });
  assert.equal(l.scroll, true);
  assert.deepEqual([l.lines, l.orientation, l.cardWidth, l.cardHeight], ["columns", "landscape", 80, 57]);
});

test("chooseLayoutOrScroll: passing scroll keeps the page as it is within a Full Game", () => {
  // A scrolling game down to 9 cards: in the 300 x 240 board under the
  // header they would be big enough (3 rows of 140k plus 2 gaps <= 240,
  // k = 0.785), but the page keeps scrolling, and the cards get the
  // scrolled 300 x 400 board in the game's direction and orientation:
  // 3 rows of 140k plus 2 gaps <= 400, k = 0.905 (3 * 100k + 20 <= 300
  // allows 0.933): 90 x 126.
  const l = T.chooseLayoutOrScroll({ width: 300, height: 240, scrollArea: { width: 300, height: 400 }, count: 9, given: 0, lines: "columns", orientation: "portrait", scroll: true });
  assert.equal(l.scroll, true);
  assert.deepEqual([l.cardWidth, l.cardHeight], [90, 126]);
  // A game that did not scroll at its deal keeps the board under the
  // header at 21 cards, though they are under 44px there: the 260 x 240
  // board, 3 columns of landscape cards, 7 rows of 100k plus 6 gaps <=
  // 240, k = 0.257 (36 x 25).
  const grown = T.chooseLayoutOrScroll({ width: 260, height: 240, scrollArea: { width: 260, height: 400 }, count: 21, given: 0, lines: "columns", orientation: "landscape", scroll: false });
  assert.equal(grown.scroll, false);
  assert.deepEqual([grown.cardWidth, grown.cardHeight], [36, 25]);
});

test("chooseLayoutOrScroll: where even the scrolled board makes the cards too small, the board grows and the cards keep 44px", () => {
  // Set or No Set on a 400 x 240 window: its buttons wrap, and the
  // scrolled board is 380 x 60. 9 cards there would be 16px (3 lines of
  // 100k plus 2 gaps <= 60, k = 0.133). Grown, the cards are 44px on their
  // short side, in the layout that needs the shortest board: 3 rows of
  // landscape cards (61 x 44), 3 * 44 + 20 = 152px tall (portrait: 3 * 61
  // + 20 = 203). Ties go to 3 columns, as in chooseLayout.
  const l = T.chooseLayoutOrScroll({ width: 380, height: 20, scrollArea: { width: 380, height: 60 }, count: 9, given: 0 });
  assert.equal(l.scroll, true);
  assert.deepEqual([l.lines, l.orientation, l.cardWidth, l.cardHeight, l.usedHeight], ["columns", "landscape", 61, 44, 152]);
});

test("chooseLayoutOrScroll: a grown board picks its layout for the cards it shows, so a different count can pick a different one", () => {
  // 21 cards in the same 380 x 60 board: 3 columns of landscape cards
  // would be 7 rows (7 * 44 + 60 = 368px); 3 rows of portrait cards are
  // 7 * 44 + 60 = 368px wide, which fits, and only 3 * 61 + 20 = 203px tall.
  const l = T.chooseLayoutOrScroll({ width: 380, height: 20, scrollArea: { width: 380, height: 60 }, count: 21, given: 0 });
  assert.deepEqual([l.lines, l.orientation, l.cardWidth, l.cardHeight, l.usedHeight], ["rows", "portrait", 44, 61, 203]);
});

test("chooseLayoutOrScroll: a grown board keeps a Full Game's direction and orientation; where the width does not allow 44px, the cards are as big as it allows", () => {
  // Planned for 18 cards in the 380 x 60 board: 3 rows of portrait
  // cards (6 * 44 + 50 = 314px wide, 203px tall; 3 columns of landscape
  // cards would be 6 * 44 + 50 = 314px tall). 12 cards there are 44 x 61.
  const deal = T.chooseLayoutOrScroll({ width: 380, height: 20, scrollArea: { width: 380, height: 60 }, count: 12, given: 0, planCount: 18 });
  assert.deepEqual([deal.scroll, deal.lines, deal.orientation, deal.cardWidth, deal.cardHeight, deal.usedHeight], [true, "rows", "portrait", 44, 61, 203]);
  // The board grows where 12 cards would fit but 18 would not: in 380 x
  // 160, 12 cards are 65 x 46 (3 rows of landscape cards), but 18 would
  // be at most 54 x 39, so the game is planned for 18 on a grown board.
  const tall = T.chooseLayoutOrScroll({ width: 380, height: 20, scrollArea: { width: 380, height: 160 }, count: 12, given: 0, planCount: 18 });
  assert.deepEqual([tall.lines, tall.orientation, tall.cardWidth, tall.cardHeight, tall.usedHeight], ["rows", "portrait", 44, 61, 203]);
  // A game kept in 3 rows of landscape cards, 400px wide, at 21 cards: 7
  // columns of 140k plus 6 gaps <= 400, k = 0.347: 48 x 34 (the spec's
  // 21-card exception), and the board grows to 3 * 34 + 20 = 122px.
  const kept = T.chooseLayoutOrScroll({ width: 400, height: 20, scrollArea: { width: 400, height: 60 }, count: 21, given: 0, lines: "rows", orientation: "landscape", scroll: true });
  assert.deepEqual([kept.cardWidth, kept.cardHeight, kept.usedHeight], [48, 34, 122]);
});

test("chooseLayoutOrScroll: a Full Game's grown board is grown at the deal for planCount cards, so new lines up to planCount do not grow it", () => {
  // A 260 x 150 scrolled board. 18 cards of 44px need 3 columns of
  // landscape cards, 6 rows of 61 x 44: 6 * 44 + 50 = 314px. The deal's
  // board is that tall, and its 12 cards are the biggest that fit there:
  // 3 * 140k + 20 <= 260, k = 0.571 (80 x 57), 4 rows 258px tall.
  const area = { width: 260, height: 20, given: 0 };
  const deal = T.chooseLayoutOrScroll({ ...area, scrollArea: { width: 260, height: 150 }, count: 12, planCount: 18 });
  assert.deepEqual([deal.scroll, deal.lines, deal.orientation, deal.cardWidth, deal.cardHeight, deal.boardHeight], [true, "columns", "landscape", 80, 57, 314]);
  // New lines on the board as it stands (the page passes it as
  // scrollArea): up to 18 cards it keeps its height; 21 cards keep 44px
  // and grow it to 7 * 44 + 60 = 368px.
  const kept = { ...area, scrollArea: { width: 260, height: deal.boardHeight }, lines: deal.lines, orientation: deal.orientation, scroll: true };
  const at = (count, maxCardWidth) => T.chooseLayoutOrScroll({ ...kept, count, maxCardWidth });
  assert.deepEqual([at(15, 80).cardWidth, at(15, 80).boardHeight], [76, 314]);
  assert.deepEqual([at(18, 76).cardHeight, at(18, 76).boardHeight], [44, 314]);
  assert.deepEqual([at(21, 61).cardHeight, at(21, 61).boardHeight], [44, 368]);
  // The deal keeps the plan's direction and orientation on the grown board.
  // 210 wide: 18 cards of 44px are 3 columns of landscape cards, 314px
  // tall; there, 12 cards are 63 x 45 (3 * 140k + 20 <= 210, k = 0.452).
  // (For 12 cards alone, 3 rows of portrait cards make a shorter board.)
  const narrow = T.chooseLayoutOrScroll({ width: 210, height: 20, given: 0, scrollArea: { width: 210, height: 100 }, count: 12, planCount: 18 });
  assert.deepEqual([narrow.lines, narrow.orientation, narrow.cardWidth, narrow.cardHeight, narrow.boardHeight], ["columns", "landscape", 63, 45, 314]);
  // A board that needs no growth is the board as it stands.
  assert.equal(T.chooseLayoutOrScroll({ ...area, scrollArea: { width: 260, height: 400 }, count: 12, planCount: 18 }).boardHeight, 400);
  assert.equal(T.chooseLayoutOrScroll({ width: 900, height: 700, scrollArea: { width: 900, height: 800 }, count: 12, given: 0 }).boardHeight, 700);
});

test("chooseLayoutOrScroll: a Full Game's new line on a grown board never makes the cards bigger", () => {
  // 3 rows of portrait cards in the 380 x 60 board grow to 44 x 61 at 21
  // cards (see above). Cards 40px wide before the new line (as the 21-card
  // exception leaves them, 7 columns too wide for 44px) stay 40 wide,
  // 57 tall (the biggest card drawn 40 wide, as in chooseLayout), and the
  // board 3 * 57 + 20 = 191px.
  const kept = { width: 380, height: 20, scrollArea: { width: 380, height: 60 }, given: 0, lines: "rows", orientation: "portrait", scroll: true };
  assert.equal(T.chooseLayoutOrScroll({ ...kept, count: 21 }).cardWidth, 44);
  const l = T.chooseLayoutOrScroll({ ...kept, count: 21, maxCardWidth: 40 });
  assert.deepEqual([l.cardWidth, l.cardHeight, l.usedHeight], [40, 57, 191]);
});

// The Value grid's minimum width as the page measures it at the default
// font size: a 72px label (4.5em) and 3 Value buttons of 44px, 8px apart.
const VALUES_MIN_WIDTH = 228;

test("chooseValuesLayout: Complete the Card on a phone held upright: the tray above the Value grid, as wide as the tray allows", () => {
  // The Value grid is 4 rows of 44px with 12px gaps under 6px of room:
  // 218px. In 343 x 380, the tray above may be 380 - 218 - 14 = 148px
  // tall (cards of 140k plus 20 padding: k = 0.914), but it is at most
  // 300px wide (3 cards of 100k, 2 gaps and the padding: k = 0.867).
  const l = T.chooseValuesLayout({ valuesMinWidth: VALUES_MIN_WIDTH, width: 343, height: 380, scrollArea: { width: 343, height: 540 } });
  assert.deepEqual([l.tray, l.cardWidth, l.cardHeight, l.scroll], ["above", 86, 121, false]);
});

test("chooseValuesLayout: on a wide, short board the tray goes left of the Value grid, where its cards are bigger", () => {
  // 992 x 305 (a laptop at 1024 x 519): above the 218px grid, the tray's
  // cards would be 37 x 53 ((305 - 218 - 14 - 20) / 140). Left of it, the
  // tray may be 305px tall and leaves the grid its 228px (a 72px label and
  // 3 buttons of 44px with 8px gaps): the 300px cap decides, 86 x 121.
  const l = T.chooseValuesLayout({ valuesMinWidth: VALUES_MIN_WIDTH, width: 992, height: 305, scrollArea: { width: 992, height: 445 } });
  assert.deepEqual([l.tray, l.cardWidth, l.cardHeight, l.scroll], ["left", 86, 121, false]);
});

test("chooseValuesLayout: where the Value grid does not fit the board, the page scrolls and the grid and tray get the scrolled board", () => {
  // A phone on its side (740 x 375): the 160px board under the header has
  // no room for the 218px Value grid. Scrolled, the board is 708 x 300:
  // the tray left of the grid, 86 x 121 (the 300px cap).
  const l = T.chooseValuesLayout({ valuesMinWidth: VALUES_MIN_WIDTH, width: 708, height: 160, scrollArea: { width: 708, height: 300 } });
  assert.deepEqual([l.tray, l.cardWidth, l.cardHeight, l.scroll], ["left", 86, 121, true]);
});

test("chooseValuesLayout: where the tray's cards would be under 3/4 of 44px, the page scrolls", () => {
  // 288 x 260: the grid fits, but above it the tray's cards are 5px wide
  // ((260 - 218 - 14 - 20) / 140) and left of it there is no room. In the
  // scrolled 288 x 400 board, above: (288 - 40) / 300 = 0.827, 82 x 115.
  const l = T.chooseValuesLayout({ valuesMinWidth: VALUES_MIN_WIDTH, width: 288, height: 260, scrollArea: { width: 288, height: 400 } });
  assert.deepEqual([l.tray, l.cardWidth, l.cardHeight, l.scroll], ["above", 82, 115, true]);
  // 33px cards (3/4 of 44, as a Spread's tray) are big enough, 32px are
  // not: 300 x 299 leaves the tray 47px across (33 x 47), 300 x 298 46px
  // (32 x 46).
  const at = (height) => T.chooseValuesLayout({ valuesMinWidth: VALUES_MIN_WIDTH, width: 300, height, scrollArea: { width: 300, height: 400 } });
  assert.deepEqual([at(299).cardWidth, at(299).scroll], [33, false]);
  assert.deepEqual([at(298).scroll, at(298).cardWidth], [true, 86]);
});

test("chooseValuesLayout: where even the scrolled board is too short for the Value grid, the tray goes beside it and the board must grow to the grid's height", () => {
  // 480 x 260: the scrolled board is 448 x 185, short of the 218px grid.
  // Left of the grid the tray has 448 - 14 - 228 = 206px: (206 - 40) / 300
  // = 0.553, 55 x 77, and may be as tall as the grid. usedHeight, the
  // height the tray and grid take, is the grid's 218px.
  const l = T.chooseValuesLayout({ valuesMinWidth: VALUES_MIN_WIDTH, width: 448, height: 40, scrollArea: { width: 448, height: 185 } });
  assert.deepEqual([l.tray, l.cardWidth, l.cardHeight, l.scroll, l.usedHeight], ["left", 55, 77, true, 218]);
  // The same in a board only 80px tall: the tray is limited by the grid's
  // height, not the board's (its cards would be (80 - 20) / 140 = 0.43).
  const low = T.chooseValuesLayout({ valuesMinWidth: VALUES_MIN_WIDTH, width: 448, height: 40, scrollArea: { width: 448, height: 80 } });
  assert.deepEqual([low.tray, low.cardWidth, low.usedHeight], ["left", 55, 218]);
});

test("chooseValuesLayout: scrolled, the tray's cards are never under 33px wide; the board must grow to hold them above the grid", () => {
  // 280 x 400: the scrolled board is 248 x 275. Above the grid the tray
  // has 275 - 218 - 14 = 43px (16px cards); left of it, no room. At the
  // 33 x 46 floor it takes 46 + 20 = 66px: 66 + 14 + 218 = 298px in all.
  const l = T.chooseValuesLayout({ valuesMinWidth: VALUES_MIN_WIDTH, width: 248, height: 100, scrollArea: { width: 248, height: 275 } });
  assert.deepEqual([l.tray, l.cardWidth, l.cardHeight, l.scroll, l.usedHeight], ["above", 33, 46, true, 298]);
  // 400 x 240 (a 368 x 115 scrolled board): left of the grid the tray's
  // cards would be 28px wide ((368 - 242 - 40) / 300), so it goes above.
  const s = T.chooseValuesLayout({ valuesMinWidth: VALUES_MIN_WIDTH, width: 368, height: 40, scrollArea: { width: 368, height: 115 } });
  assert.deepEqual([s.tray, s.cardWidth, s.usedHeight], ["above", 33, 298]);
});

test("chooseValuesLayout: usedHeight is the height the tray and Value grid take where they fit", () => {
  // The 343 x 380 phone board: tray above, 121 + 20 + 14 + 218 = 373.
  assert.equal(T.chooseValuesLayout({ valuesMinWidth: VALUES_MIN_WIDTH, width: 343, height: 380, scrollArea: { width: 343, height: 540 } }).usedHeight, 373);
});

test("placeCards: the cards sit centred in the board, rounded down", () => {
  const l = T.placeCards({ cardWidth: 100, usedWidth: 320, usedHeight: 450 }, { width: 401, height: 500 });
  assert.deepEqual([l.leadX, l.leadY], [40, 25]);
  assert.equal(l.cardWidth, 100); // the rest of the layout is kept
});

test("placeCards: a Full Game growing at the same card size keeps the cards in place, moving back only as far as the new line needs", () => {
  const before = { cardWidth: 100, usedWidth: 320, usedHeight: 450, leadX: 40, leadY: 25 };
  const area = { width: 401, height: 600 };
  // A new row that fits below: the grid stays where it was.
  const kept = T.placeCards({ cardWidth: 100, usedWidth: 320, usedHeight: 560 }, area, before);
  assert.deepEqual([kept.leadX, kept.leadY], [40, 25]);
  // A new row that does not fit there: the grid moves up until it does
  // (its bottom edge on the board's), not back to the centre.
  const moved = T.placeCards({ cardWidth: 100, usedWidth: 320, usedHeight: 590 }, area, before);
  assert.deepEqual([moved.leadX, moved.leadY], [40, 10]);
  // Cards that shrank for the new line: a new layout, centred.
  const shrunk = T.placeCards({ cardWidth: 90, usedWidth: 290, usedHeight: 560 }, area, before);
  assert.deepEqual([shrunk.leadX, shrunk.leadY], [55, 20]);
});

// --- Card keys ---

// The layout for n Spread cards in 3 columns or 3 rows.
const grid = (lines, n) => {
  const long = Math.ceil(n / 3);
  return lines === "columns" ? { lines, cols: 3, rows: long } : { lines, cols: long, rows: 3 };
};

test("keysForLayout: a 3-column grid uses blocks of 3 keys, 4 keyboard rows deep", () => {
  const keys = T.keysForLayout(grid("columns", 21));
  // Table order is row by row: rows 1-4 on the left block, rows 5-7 one block right.
  assert.deepEqual(keys.join(" "), "1 2 3 q w e a s d z x c 4 5 6 r t y f g h");
  assert.deepEqual(T.keysForLayout(grid("columns", 15)).join(" "), "1 2 3 q w e a s d z x c 4 5 6");
});

test("keysForLayout: a 3-row grid gives each grid row a keyboard row from q down, filled column by column", () => {
  // Table order is column by column: q a z, w s x, ...
  assert.deepEqual(T.keysForLayout(grid("rows", 9)).join(""), "qazwsxedc");
  assert.deepEqual(T.keysForLayout(grid("rows", 21)).join(""), "qazwsxedcrfvtgbyhnujm");
});

test("keysForLayout: a 3-column grid of 3 or fewer rows starts at the q row", () => {
  assert.deepEqual(T.keysForLayout(grid("columns", 3)).join(" "), "q w e");
  assert.deepEqual(T.keysForLayout(grid("columns", 6)).join(" "), "q w e a s d");
  assert.deepEqual(T.keysForLayout(grid("columns", 9)).join(" "), "q w e a s d z x c");
});

test("keysForLayout: a 3-column grid of exactly 4 rows starts at the number row", () => {
  assert.deepEqual(T.keysForLayout(grid("columns", 12)).join(" "), "1 2 3 q w e a s d z x c");
});

test("keysForLayout: the Value grid (4 attribute rows of 3) keeps the number row", () => {
  assert.deepEqual(T.keysForLayout({ lines: "columns", cols: 3, rows: T.ATTRIBUTES.length }).join(" "), "1 2 3 q w e a s d z x c");
});

test("keysForLayout: keys are unique for every Spread size, and growth keeps the first keys", () => {
  const sizes = new Set([12, 15, 18, 21]);
  for (const d of T.DRILLS) for (const n of Object.values(d.spreadSizes || {})) sizes.add(n);
  for (const lines of ["columns", "rows"]) {
    for (const n of sizes) {
      const keys = T.keysForLayout(grid(lines, n)).slice(0, n);
      assert.equal(keys.length, n, `${lines} ${n}`);
      assert.ok(keys.every((k) => typeof k === "string" && k.length === 1), `${lines} ${n}: ${keys}`);
      assert.equal(new Set(keys).size, n, `${lines} ${n}: ${keys}`);
    }
    // Full Game growth: n to n + 3 leaves the first n keys where they were.
    for (const n of [12, 15, 18]) {
      assert.deepEqual(T.keysForLayout(grid(lines, n + 3)).slice(0, n), T.keysForLayout(grid(lines, n)).slice(0, n), `${lines} ${n}`);
    }
  }
});

// --- Hints ---

const REVEAL = { kind: "reveal" };

test("nextHint: Set or No Set has no Hints, with or without a Set", () => {
  for (const wantSet of [true, false]) {
    const p = firstPuzzleWith("medium", wantSet);
    assert.deepEqual(T.nextHint(p, 0), REVEAL);
  }
});

// The card names of a Hint's outlined cards.
const outlined = (p, hint) => hint.outline.map((i) => T.cardName(p.spread[i]));

test("nextHint: Find a Set outlines one card of a Set, then two of the same Set, then reveals", () => {
  for (let seed = 0; seed < 30; seed++) {
    const p = T.generatePuzzle("find-a-set", "hard", T.createRng("fash" + seed));
    const first = T.nextHint(p, 0);
    const second = T.nextHint(p, 1);
    assert.equal(first.kind, "hint");
    assert.equal(first.outline.length, 1);
    assert.equal(second.kind, "hint");
    assert.equal(second.outline.length, 2);
    assert.equal(second.outline[0], first.outline[0]);
    // The message names the outlined cards, so the Hint is not only an outline.
    assert.equal(first.message, `One card of a Set: ${outlined(p, first)[0]}.`);
    assert.equal(second.message, `Two cards of a Set: ${outlined(p, second).join(" and ")}.`);
    // The two outlined cards and some third card make a Set.
    const [i, j] = second.outline;
    assert.ok(p.spread.some((x, k) => k !== i && k !== j && T.isSet(p.spread[i], p.spread[j], x)), `seed ${seed}`);
    assert.deepEqual(T.nextHint(p, 2), REVEAL);
  }
});

// A Full Game Puzzle as the page makes it: the table is the Spread.
const gameTable = (table) => ({ drill: "full-game", level: "medium", given: [], spread: table, hasSet: null });

test("nextHint: Full Game on a table with a Set works like Find a Set", () => {
  const p = gameTable(T.newGame(T.createRng("fgh")).table);
  assert.ok(T.containsSet(p.spread));
  const second = T.nextHint(p, 1);
  assert.equal(T.nextHint(p, 0).outline.length, 1);
  assert.equal(second.kind, "hint");
  assert.equal(second.outline.length, 2);
  assert.deepEqual(T.nextHint(p, 2), REVEAL);
});

test("nextHint: Full Game on a table with no Set always gives a Hint that strikes every card", () => {
  const p = gameTable(firstPuzzleWith("hard", false).spread);
  for (const n of [0, 1, 2, 5]) {
    const hint = T.nextHint(p, n);
    assert.equal(hint.kind, "hint");
    assert.deepEqual(hint.outline, []);
    assert.deepEqual(hint.strike, p.spread.map((x, index) => ({ index, reason: { kind: "noSet" } })));
    // Said in words for screen readers.
    assert.equal(hint.message, "There is no Set here. Make a No Set call.");
  }
});

test("nextHint: Full Game on a table with a Set strikes no card", () => {
  const p = gameTable(T.newGame(T.createRng("fgh")).table);
  assert.deepEqual([0, 1].map((n) => T.nextHint(p, n).strike), [[], []]);
});

test("noSetStrike: every position of a Spread, struck as no Set", () => {
  const spread = firstPuzzleWith("medium", false).spread;
  assert.deepEqual(T.noSetStrike(spread), spread.map((x, index) => ({ index, reason: { kind: "noSet" } })));
  assert.deepEqual(T.noSetStrike([]), []);
});

test("nextHint: Pair Up outlines and names one card of a valid pair, then reveals", () => {
  for (let seed = 0; seed < 30; seed++) {
    const p = T.generatePuzzle("pair-up", "hard", T.createRng("puh" + seed));
    const hint = T.nextHint(p, 0);
    assert.equal(hint.kind, "hint");
    assert.equal(hint.outline.length, 1);
    const [i] = hint.outline;
    assert.ok(p.spread.some((x, k) => k !== i && T.isSet(p.given[0], p.spread[i], x)), `seed ${seed}`);
    assert.equal(hint.message, `One card of a pair: ${outlined(p, hint)[0]}.`);
    assert.deepEqual(T.nextHint(p, 1), REVEAL);
  }
});

// Complete the Card for 1 red solid diamond and 2 green striped ovals: the
// completing card is 3 purple empty squiggles.
const ctc = { drill: "complete-the-card", level: "medium", given: [[0, 0, 0, 0], [1, 1, 1, 1]], spread: [], hasSet: true };

test("nextHint: Complete the Card fills in the next unsolved row with its right Value", () => {
  const first = T.nextHint(ctc, 0, [false, false, false, false]);
  assert.equal(first.kind, "hint");
  assert.deepEqual(first.fill, { row: 0, attribute: "number", value: 2 });
  // The message is the Hint's reasoning (the page's Hint line shows it).
  assert.equal(first.message, "1 and 2 are different, so the third has 3 symbols.");
  // Rows already right (picked or Hinted) are skipped.
  const later = T.nextHint(ctc, 1, [true, true, false, false]);
  assert.deepEqual(later.fill, { row: 2, attribute: "color", value: 2 });
  assert.equal(later.message, "Red and green are different, so the third is purple.");
});

test("nextHint: Complete the Card reveals once one unsolved row is left", () => {
  assert.deepEqual(T.nextHint(ctc, 0, [true, false, true, true]), REVEAL);
  assert.deepEqual(T.nextHint(ctc, 3, [true, true, true, false]), REVEAL);
  assert.equal(T.nextHint(ctc, 2, [false, true, false, true]).fill.row, 0);
});

// Pick the Completer for 1 red solid diamond and 2 green striped ovals
// (answer: 3 purple empty squiggles, the card [2, 2, 2, 2]).
const ptc = (level, spread) => ({ drill: "pick-the-completer", level, given: [[0, 0, 0, 0], [1, 1, 1, 1]], spread, hasSet: true });

test("nextHint: Pick the Completer on Easy has no Hints", () => {
  for (let seed = 0; seed < 20; seed++) {
    const p = T.generatePuzzle("pick-the-completer", "easy", T.createRng("ptce" + seed));
    assert.deepEqual(T.nextHint(p, 0), REVEAL);
  }
});

// The struck positions of a Hint.
const struck = (hint) => hint.strike.map((s) => s.index);

test("nextHint: Pick the Completer names number, shape, then color, striking the cards each rules out", () => {
  const p = ptc("medium", [
    [2, 2, 2, 2], // the answer
    [0, 2, 2, 1], // wrong number
    [2, 0, 1, 2], // wrong shape
    [2, 2, 0, 0], // wrong color
    [1, 1, 2, 2], // wrong number
    [2, 2, 2, 0], // wrong shading only
  ]);
  const hints = [0, 1, 2].map((n) => T.nextHint(p, n));
  assert.deepEqual(hints.map((h) => h.message), ["It has 3 symbols.", "It is a squiggle.", "It is purple."]);
  assert.deepEqual(hints.map(struck), [[1, 4], [1, 2, 4], [1, 2, 3, 4]]);
  // Each struck card keeps the reason of the Hint that first struck it:
  // the attribute, the card's Value and the completing card's.
  const reason = (attribute, value, answer) => ({ kind: "hint", attribute, value, answer });
  assert.deepEqual(hints[2].strike, [
    { index: 1, reason: reason("number", "1", "3") },
    { index: 2, reason: reason("shape", "diamond", "squiggle") },
    { index: 3, reason: reason("color", "red", "purple") },
    { index: 4, reason: reason("number", "2", "3") },
  ]);
  assert.deepEqual(hints[0].strike, hints[2].strike.filter((s) => s.reason.attribute === "number"));
  // Shading would leave only the answer: Reveal answer.
  assert.deepEqual(T.nextHint(p, 3), REVEAL);
});

test("nextHint: Pick the Completer skips an attribute that would strike no card not yet struck", () => {
  const p = ptc("hard", [
    [0, 2, 1, 2], // wrong number and color
    [2, 2, 2, 2], // the answer
    [2, 2, 0, 1], // wrong color and shading
    [2, 2, 2, 1], // wrong shading only
  ]);
  // Number, then no card differs on shape: color.
  assert.deepEqual([0, 1].map((n) => T.nextHint(p, n).message), ["It has 3 symbols.", "It is purple."]);
  assert.deepEqual(struck(T.nextHint(p, 1)), [0, 2]);
  // Card 0 differs on color too, but number struck it first.
  assert.equal(T.nextHint(p, 1).strike[0].reason.attribute, "number");
  assert.deepEqual(T.nextHint(p, 2), REVEAL);
});

test("nextHint: Pick the Completer skips an attribute that would leave only the answer", () => {
  const p = ptc("medium", [
    [2, 2, 2, 2], // the answer
    [0, 1, 0, 2], // wrong number, shape and color
    [1, 2, 2, 2], // wrong number only
  ]);
  // Number would strike both other cards; shape strikes one.
  const hint = T.nextHint(p, 0);
  assert.equal(hint.message, "It is a squiggle.");
  assert.deepEqual(hint.strike, [{ index: 1, reason: { kind: "hint", attribute: "shape", value: "oval", answer: "squiggle" } }]);
  assert.deepEqual(T.nextHint(p, 1), REVEAL);
});

test("nextHint: a named attribute reads naturally for every Value", () => {
  // Complete the Card with given cards that make the completing card
  // 1 red solid oval: [0, 1, 0, 0].
  const p = { ...ctc, given: [[1, 0, 2, 1], [2, 2, 1, 2]] };
  const messages = [0, 1, 2].map((r) => T.nextHint(p, r, T.ATTRIBUTES.map((a, i) => i < r)).message);
  assert.deepEqual(messages, ["2 and 3 are different, so the third has 1 symbol.", "Diamond and squiggle are different, so the third is an oval.", "Purple and green are different, so the third is red."]);
});

test("nextHint: Hints of Find a Set, Pair Up and Complete the Card strike nothing", () => {
  const fas = T.generatePuzzle("find-a-set", "hard", T.createRng("fas-strike"));
  const pu = T.generatePuzzle("pair-up", "hard", T.createRng("pu-strike"));
  assert.deepEqual([T.nextHint(fas, 0), T.nextHint(fas, 1), T.nextHint(pu, 0), T.nextHint(ctc, 0, [false, false, false, false])].map((h) => h.strike), [[], [], [], []]);
});

// --- Ruled-out options ---

test("valueStrike: the other two Values of a row are out of play, each with the row's reasoning", () => {
  // Completing card of ctc: 3 purple empty squiggles ([2, 2, 2, 2]).
  const color = { kind: "outOfPlay", attribute: "color", values: ["red", "green"], answer: "purple" };
  assert.deepEqual(T.valueStrike(ctc, 2), [{ index: 0, reason: color }, { index: 1, reason: color }]);
  // Both given cards red: red is the answer, green and purple are out.
  const same = { ...ctc, given: [[0, 0, 0, 0], [1, 1, 0, 1]] };
  const red = { kind: "outOfPlay", attribute: "color", values: ["red", "red"], answer: "red" };
  assert.deepEqual(T.valueStrike(same, 2), [{ index: 1, reason: red }, { index: 2, reason: red }]);
  assert.deepEqual(T.valueStrike(ctc, 0).map((s) => s.index), [0, 1]);
});

test("ruledOutMessage: a card a Hint ruled out names its Value and the completing card's", () => {
  const msg = (attribute, value, answer) => T.ruledOutMessage({ kind: "hint", attribute, value, answer });
  assert.equal(msg("color", "green", "red"), "Not this one: it's green, but the third card is red.");
  assert.equal(msg("number", "1", "3"), "Not this one: it has 1 symbol, but the third card has 3 symbols.");
  assert.equal(msg("number", "2", "1"), "Not this one: it has 2 symbols, but the third card has 1 symbol.");
  assert.equal(msg("shape", "diamond", "oval"), "Not this one: it's a diamond, but the third card is an oval.");
  assert.equal(msg("shading", "striped", "empty"), "Not this one: it's striped, but the third card is empty.");
});

test("ruledOutMessage: an out-of-play Value gives the row's reasoning", () => {
  const [color] = T.valueStrike(ctc, 2);
  assert.equal(T.ruledOutMessage(color.reason), "Not this one: red and green are different, so the third is purple.");
  const [number] = T.valueStrike(ctc, 0);
  assert.equal(T.ruledOutMessage(number.reason), "Not this one: 1 and 2 are different, so the third has 3 symbols.");
  const [same] = T.valueStrike({ ...ctc, given: [[0, 0, 0, 0], [1, 1, 0, 1]] }, 2);
  assert.equal(T.ruledOutMessage(same.reason), "Not this one: both cards are red, so the third is red too.");
});

test("ruledOutMessage: a no-Set strike says there is no Set", () => {
  assert.equal(T.ruledOutMessage({ kind: "noSet" }), "There is no Set here.");
});

// --- Previous answer ---

// Cards by their four values, as worked examples (independent of the generators).
const RED_DIAMOND = [0, 0, 0, 0]; // 1 red solid diamond
const GREEN_OVALS = [1, 1, 1, 0]; // 2 green solid ovals
const PURPLE_SQUIGGLES = [2, 2, 2, 0]; // 3 purple solid squiggles (completes the two above)
const FILLER_A = [0, 1, 2, 1];
const FILLER_B = [1, 2, 0, 2];
const FILLER_C = [2, 0, 1, 1];

test("previousAnswer: a Find a Set solve shows only the three picked cards", () => {
  const puzzle = { drill: "find-a-set", level: "easy", given: [], spread: [FILLER_A, RED_DIAMOND, FILLER_B, GREEN_OVALS, FILLER_C, PURPLE_SQUIGGLES], hasSet: true };
  assert.deepEqual(T.previousAnswer(puzzle, { picks: [1, 3, 5] }), {
    given: [],
    cards: [RED_DIAMOND, GREEN_OVALS, PURPLE_SQUIGGLES],
    outline: [],
    strike: [],
    whole: false,
  });
});

test("previousAnswer: a Pair Up or Pick the Completer solve shows the given cards and the answer cards", () => {
  const pairUp = { drill: "pair-up", level: "easy", given: [RED_DIAMOND], spread: [FILLER_A, PURPLE_SQUIGGLES, FILLER_B, FILLER_C, GREEN_OVALS, [1, 1, 1, 1]], hasSet: true };
  assert.deepEqual(T.previousAnswer(pairUp, { picks: [4, 1] }), { given: [RED_DIAMOND], cards: [GREEN_OVALS, PURPLE_SQUIGGLES], outline: [], strike: [], whole: false });
  const completer = { drill: "pick-the-completer", level: "easy", given: [RED_DIAMOND, GREEN_OVALS], spread: [FILLER_A, PURPLE_SQUIGGLES, FILLER_B], hasSet: true };
  assert.deepEqual(T.previousAnswer(completer, { picks: [1] }), { given: [RED_DIAMOND, GREEN_OVALS], cards: [PURPLE_SQUIGGLES], outline: [], strike: [], whole: false });
});

test("previousAnswer: Complete the Card shows the two given cards and the completing card", () => {
  const puzzle = { drill: "complete-the-card", level: "medium", given: [RED_DIAMOND, GREEN_OVALS], spread: [], hasSet: true };
  assert.deepEqual(T.previousAnswer(puzzle, { card: PURPLE_SQUIGGLES }), { given: [RED_DIAMOND, GREEN_OVALS], cards: [PURPLE_SQUIGGLES], outline: [], strike: [], whole: false });
});

// A 6-card Spread with no Set (checked below).
const NO_SET_SPREAD = [[0, 0, 0, 0], [0, 0, 0, 1], [0, 0, 1, 0], [0, 0, 1, 1], [0, 1, 0, 0], [0, 1, 0, 1]];

test("previousAnswer: a no-Set answer shows that Spread with every card struck through, also when Revealed", () => {
  assert.equal(containsSet(NO_SET_SPREAD), false);
  const puzzle = { drill: "set-or-no-set", level: "easy", given: [], spread: NO_SET_SPREAD, hasSet: false };
  const struck = NO_SET_SPREAD.map((x, index) => ({ index, reason: { kind: "noSet" } }));
  const shown = { given: [], cards: NO_SET_SPREAD, outline: [], strike: struck, whole: true };
  assert.deepEqual(T.previousAnswer(puzzle, { noSet: true }), shown);
  // Reveal answer on a Spread with no Set reveals no picks.
  assert.deepEqual(T.previousAnswer(puzzle, { picks: [] }), shown);
});

test("previousAnswer: a Full Game Set shows the whole table it was taken from, with the Set marked", () => {
  const table = [FILLER_A, RED_DIAMOND, FILLER_B, GREEN_OVALS, FILLER_C, PURPLE_SQUIGGLES, ...NO_SET_SPREAD];
  const puzzle = { drill: "full-game", level: "medium", given: [], spread: table, hasSet: null };
  assert.deepEqual(T.previousAnswer(puzzle, { picks: [5, 1, 3] }), { given: [], cards: table, outline: [5, 1, 3], strike: [], whole: true });
});

test("previousAnswer: a right Full Game No Set call shows the whole table struck through", () => {
  const puzzle = { drill: "full-game", level: "medium", given: [], spread: NO_SET_SPREAD, hasSet: null };
  const struck = NO_SET_SPREAD.map((x, index) => ({ index, reason: { kind: "noSet" } }));
  assert.deepEqual(T.previousAnswer(puzzle, { noSet: true }), { given: [], cards: NO_SET_SPREAD, outline: [], strike: struck, whole: true });
});
