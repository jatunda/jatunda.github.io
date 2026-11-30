// Set Trainer logic module: the whole domain, no DOM.
// Runs as a browser script (window.SetTrainer) and under Node (module.exports).
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SetTrainer = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // A Card is [number, shape, color, shading], each Value 0-2.
  const ALL_CARDS = [];
  for (let n = 0; n < 3; n++)
    for (let s = 0; s < 3; s++)
      for (let c = 0; c < 3; c++)
        for (let h = 0; h < 3; h++) ALL_CARDS.push([n, s, c, h]);

  // Three values are all-same or all-different exactly when they sum to 0 mod 3.
  function isSet(a, b, c) {
    for (let i = 0; i < 4; i++) if ((a[i] + b[i] + c[i]) % 3 !== 0) return false;
    return true;
  }

  function completingCard(a, b) {
    return a.map((v, i) => (6 - v - b[i]) % 3);
  }

  // Seeded random function (FNV-1a hash of the seed, then mulberry32).
  function createRng(seed) {
    let h = 2166136261;
    for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    let s = h >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(items, rng) {
    const a = items.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  const sameCard = (x, y) => x.every((v, i) => v === y[i]);
  const isIn = (x, list) => list.some((y) => sameCard(x, y));
  const oneOff = (x, y) => x.filter((v, i) => v !== y[i]).length === 1;

  const SET_SIZE = 3; // cards in a Set
  const LEVELS = ["easy", "medium", "hard"];

  // The six Drills, in tab order. spreadSizes gives each Level's Spread size
  // (null for Drills without Levels); levels is derived from it. pickSize is
  // how many Spread cards make one answer (null for Complete the Card, which
  // is answered by Values). explains: a wrong answer comes with a reason
  // (Drills 1-3). ready: the Drill can generate Puzzles yet.
  const DRILLS = [
    { id: "complete-the-card", name: "Complete the Card", spreadSizes: null, pickSize: null, explains: true, ready: true },
    { id: "pick-the-completer", name: "Pick the Completer", spreadSizes: { easy: 3, medium: 6, hard: 10 }, pickSize: 1, explains: true, ready: true },
    { id: "pair-up", name: "Pair Up", spreadSizes: { easy: 5, medium: 8, hard: 12 }, pickSize: 2, explains: true, ready: true },
    { id: "find-a-set", name: "Find a Set", spreadSizes: { easy: 6, medium: 9, hard: 12 }, pickSize: 3, explains: false, ready: true },
    { id: "set-or-no-set", name: "Set or No Set", spreadSizes: { easy: 9, medium: 12, hard: 15 }, pickSize: 3, explains: false, ready: false },
    { id: "full-game", name: "Full Game", spreadSizes: null, pickSize: 3, explains: false, ready: false },
  ];
  for (const d of DRILLS) d.levels = d.spreadSizes ? LEVELS.filter((l) => l in d.spreadSizes) : [];

  const drillById = (id) => DRILLS.find((d) => d.id === id);

  // Saved settings: last Drill and Level, and mute.
  const DEFAULT_SETTINGS = { drill: "find-a-set", level: "medium", muted: false };

  // Reads stored settings (a JSON string, or null), keeping each valid field
  // and falling back to the default for anything missing or invalid.
  function parseSettings(raw) {
    let saved = null;
    try {
      saved = JSON.parse(raw);
    } catch (e) {
      // garbage in storage: use defaults
    }
    if (!saved || typeof saved !== "object") saved = {};
    const d = drillById(saved.drill);
    return {
      drill: d && d.ready ? d.id : DEFAULT_SETTINGS.drill,
      level: LEVELS.includes(saved.level) ? saved.level : DEFAULT_SETTINGS.level,
      muted: typeof saved.muted === "boolean" ? saved.muted : DEFAULT_SETTINGS.muted,
    };
  }

  const ATTRIBUTES = ["number", "shape", "color", "shading"];
  const VALUES = {
    number: [1, 2, 3],
    shape: ["diamond", "oval", "squiggle"],
    color: ["red", "green", "purple"],
    shading: ["solid", "striped", "empty"],
  };

  // For a trio that isn't a Set: each attribute that broke it (two values the
  // same, one different), with the three values in the order given, e.g.
  // [{ attribute: "color", values: ["red", "green", "green"] }].
  function failureReason(a, b, c) {
    return ATTRIBUTES.flatMap((attribute, i) =>
      (a[i] + b[i] + c[i]) % 3 === 0 ? [] : [{ attribute, values: [a, b, c].map((x) => String(VALUES[attribute][x[i]])) }]
    );
  }

  // Cards that differ from `card` on exactly one attribute: its 8 near misses.
  function nearMisses(card) {
    return ALL_CARDS.filter((x) => oneOff(x, card));
  }

  // Returns a Puzzle: { drill, level, given, spread, hasSet }. Complete the
  // Card has no Levels: any level is accepted and kept on the Puzzle.
  function generatePuzzle(drill, level, rng) {
    const d = drillById(drill);
    if (d && d.ready && drill === "complete-the-card") return completeTheCard(level, rng);
    const size = d && d.ready && d.spreadSizes && d.spreadSizes[level];
    if (!size) throw new Error(`Unknown Drill/Level: ${drill}/${level}`);
    if (drill === "pick-the-completer") return pickTheCompleter(level, size, rng);
    if (drill === "pair-up") return pairUp(level, size, rng);

    // Find a Set: plant one Set, fill the rest at random.
    const pool = shuffle(ALL_CARDS, rng);
    const a = pool[0], b = pool[1];
    const c = completingCard(a, b);
    const spread = [a, b, c];
    for (let i = 2; spread.length < size; i++) {
      if (!sameCard(pool[i], c)) spread.push(pool[i]);
    }
    return { drill, level, given: [], spread: shuffle(spread, rng), hasSet: true };
  }

  // Complete the Card: two given cards and no Spread; you name the Values.
  function completeTheCard(level, rng) {
    const pool = shuffle(ALL_CARDS, rng);
    return { drill: "complete-the-card", level, given: [pool[0], pool[1]], spread: [], hasSet: true };
  }

  // Pick the Completer: two given cards; the Spread holds their completing
  // card plus fillers. Only one card can complete a pair, so no filler does.
  // Hard plants 0-2 near misses (at random) as decoys; otherwise fillers are
  // never near misses, so Hard is the only Level with them.
  const MAX_HARD_NEAR_MISSES = 2;
  function pickTheCompleter(level, size, rng) {
    const pool = shuffle(ALL_CARDS, rng);
    const given = [pool[0], pool[1]];
    const completing = completingCard(given[0], given[1]);
    const misses = nearMisses(completing);
    const spread = [completing];
    if (level === "hard") {
      const planted = Math.floor(rng() * (MAX_HARD_NEAR_MISSES + 1));
      for (const m of shuffle(misses, rng)) {
        if (spread.length > planted) break;
        if (!isIn(m, given)) spread.push(m);
      }
    }
    for (const x of pool.slice(2)) {
      if (spread.length === size) break;
      if (!isIn(x, misses) && !isIn(x, spread)) spread.push(x);
    }
    return { drill: "pick-the-completer", level, given, spread: shuffle(spread, rng), hasSet: true };
  }

  // Pair Up near misses: Spread cards outside a valid pair (two cards that
  // make a Set with the given card) that match one of the pair's cards on
  // exactly 3 of 4 attributes, so they miss a Set by one attribute.
  function pairUpNearMissCount(given, spread) {
    const pairs = [...combinations(spread.length, 2)].filter(([i, j]) => isSet(given, spread[i], spread[j]));
    return spread.filter((x, k) =>
      pairs.some(([i, j]) => k !== i && k !== j && (oneOff(x, spread[i]) || oneOff(x, spread[j])))
    ).length;
  }

  // Pair Up: one given card; the Spread holds a planted valid pair plus
  // fillers. Hard plants 0-2 near misses (at random) as decoys. Fillers are
  // random cards that don't add a near miss; they may form extra valid pairs.
  // If fillers run out, the build starts again; after PAIR_UP_MAX_BUILDS
  // tries it falls back to pairUpFallback (which ignores the near-miss rule).
  const PAIR_UP_MAX_BUILDS = 20;
  function pairUp(level, size, rng) {
    for (let build = 0; build < PAIR_UP_MAX_BUILDS; build++) {
      const pool = shuffle(ALL_CARDS, rng);
      const given = pool[0];
      const spread = [pool[1], completingCard(given, pool[1])];
      const wanted = level === "hard" ? Math.floor(rng() * (MAX_HARD_NEAR_MISSES + 1)) : 0;
      // Adds x if it is new and brings the near-miss count to `want`.
      const tryAdd = (x, want) => {
        if (isIn(x, spread) || sameCard(x, given)) return;
        if (pairUpNearMissCount(given, [...spread, x]) === want) spread.push(x);
      };
      if (wanted > 0) {
        const candidates = shuffle([...nearMisses(spread[0]), ...nearMisses(spread[1])], rng);
        for (const m of candidates) {
          const count = pairUpNearMissCount(given, spread);
          if (count === wanted) break;
          tryAdd(m, count + 1);
        }
      }
      const reached = pairUpNearMissCount(given, spread);
      for (const x of pool.slice(2)) {
        if (spread.length === size) break;
        tryAdd(x, reached);
      }
      if (spread.length === size) return { drill: "pair-up", level, given: [given], spread: shuffle(spread, rng), hasSet: true };
    }
    const given = shuffle(ALL_CARDS, rng)[0];
    return { drill: "pair-up", level, given: [given], spread: pairUpFallback(given, size, rng), hasSet: true };
  }

  // A random Spread of `size` cards (never the given card). If it has no
  // valid pair, one card is replaced by the card that completes a pair with
  // another, so there is always a correct answer.
  function pairUpFallback(given, size, rng) {
    const spread = shuffle(ALL_CARDS.filter((x) => !sameCard(x, given)), rng).slice(0, size);
    const hasPair = [...combinations(size, 2)].some(([i, j]) => isSet(given, spread[i], spread[j]));
    if (!hasPair) {
      // Not in the Spread (else there'd be a pair) and never the given card.
      const k = 1 + Math.floor(rng() * (size - 1));
      spread[k] = completingCard(given, spread[0]);
    }
    return spread;
  }

  // Every way to choose k of the indices 0..n-1, in increasing order.
  function* combinations(n, k, start = 0) {
    if (k === 0) return yield [];
    for (let i = start; i <= n - k; i++)
      for (const rest of combinations(n, k - 1, i + 1)) yield [i, ...rest];
  }

  // The rule for one attribute of the completing card of a and b, in words:
  // { attribute, values: [a's, b's], answer, rule }, e.g. rule
  // "red + green → purple: when two differ, take the third".
  function ruleReason(a, b, i) {
    const attribute = ATTRIBUTES[i];
    const name = (v) => String(VALUES[attribute][v]);
    const values = [name(a[i]), name(b[i])];
    const answer = name(completingCard(a, b)[i]);
    const rule = a[i] === b[i]
      ? `both ${values[0]} → ${answer}: when two match, keep it`
      : `${values[0]} + ${values[1]} → ${answer}: when two differ, take the third`;
    return { attribute, values, answer, rule };
  }

  // Complete the Card is answered one attribute at a time:
  // answer { attribute: "color", value: 0-2 }. A wrong Value comes with
  // { reason } (see ruleReason).
  function checkValue(puzzle, answer) {
    const i = ATTRIBUTES.indexOf(answer.attribute);
    if (i < 0) return { correct: false };
    const [a, b] = puzzle.given;
    if (answer.value === completingCard(a, b)[i]) return { correct: true };
    return { correct: false, reason: ruleReason(a, b, i) };
  }

  // answer: { picks: [spread indices] }. The picks plus the given cards must
  // make three cards. Returns { correct }, plus { reason } (see failureReason)
  // for a wrong trio in a Drill that explains mistakes. Complete the Card
  // takes a Value instead (see checkValue).
  function checkAnswer(puzzle, answer) {
    if (puzzle.drill === "complete-the-card") return checkValue(puzzle, answer);
    const picks = answer.picks || [];
    const drill = drillById(puzzle.drill);
    const size = drill.pickSize;
    if (picks.length !== size || new Set(picks).size !== size) return { correct: false };
    const cards = picks.map((i) => puzzle.spread[i]);
    if (cards.some((c) => !c)) return { correct: false };
    const [a, b, c] = [...puzzle.given, ...cards];
    if (isSet(a, b, c)) return { correct: true };
    return drill.explains ? { correct: false, reason: failureReason(a, b, c) } : { correct: false };
  }

  // An answer the player could have given: { picks: [spread indices] } that
  // checkAnswer accepts, or { picks: [] } when there is none. Used by Give up.
  // Complete the Card: { card } (the completing card), whose Values checkAnswer
  // accepts.
  function revealAnswer(puzzle) {
    if (puzzle.drill === "complete-the-card") return { card: completingCard(puzzle.given[0], puzzle.given[1]) };
    const size = drillById(puzzle.drill).pickSize;
    for (const picks of combinations(puzzle.spread.length, size))
      if (checkAnswer(puzzle, { picks }).correct) return { picks };
    return { picks: [] };
  }

  // Stats are kept per Drill and Level; a Drill without Levels has one set.
  function statsKey(drill, level) {
    const d = drillById(drill);
    return d && d.levels.length ? `${drill}/${level}` : drill;
  }

  // log: one entry per finished Puzzle, oldest first:
  // { ms (time from appearing to solved or given up), wrongPicks, gaveUp }.
  // A first-try success has no wrong pick and no Give up; anything else ends
  // the streak. Average time covers solved Puzzles only (null if none).
  function computeStats(log) {
    const firstTry = (e) => e.wrongPicks === 0 && !e.gaveUp;
    let streak = 0;
    while (streak < log.length && firstTry(log[log.length - 1 - streak])) streak++;
    const solvedTimes = log.filter((e) => !e.gaveUp).map((e) => e.ms);
    return {
      attempted: log.length,
      firstTryRate: log.length ? log.filter(firstTry).length / log.length : null,
      streak,
      avgSolveMs: solvedTimes.length ? solvedTimes.reduce((a, b) => a + b, 0) / solvedTimes.length : null,
    };
  }

  function cardName(card) {
    const [n, s, c, h] = card;
    const count = VALUES.number[n];
    const shape = VALUES.shape[s] + (count > 1 ? "s" : "");
    return `${count} ${VALUES.color[c]} ${VALUES.shading[h]} ${shape}`;
  }

  return {
    ALL_CARDS, SET_SIZE, ATTRIBUTES, VALUES, isSet, completingCard, failureReason, ruleReason, cardName,
    LEVELS, DRILLS, drillById, DEFAULT_SETTINGS, parseSettings,
    createRng, generatePuzzle, checkAnswer, revealAnswer,
    statsKey, computeStats,
    pairUpFallback, // exported for its unit test
  };
});
