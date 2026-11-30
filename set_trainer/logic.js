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

  const LEVELS = ["easy", "medium", "hard"];

  const SPREAD_SIZES = {
    "find-a-set": { easy: 6, medium: 9, hard: 12 },
  };

  // The six Drills, in tab order. pickSize is how many Spread cards make one
  // answer (null for Complete the Card, which is answered by Values).
  // ready: the Drill can generate Puzzles yet.
  const DRILLS = [
    { id: "complete-the-card", name: "Complete the Card", levels: [], pickSize: null, ready: false },
    { id: "pick-the-completer", name: "Pick the Completer", levels: LEVELS, pickSize: 1, ready: false },
    { id: "pair-up", name: "Pair Up", levels: LEVELS, pickSize: 2, ready: false },
    { id: "find-a-set", name: "Find a Set", levels: LEVELS, pickSize: 3, ready: true },
    { id: "set-or-no-set", name: "Set or No Set", levels: LEVELS, pickSize: 3, ready: false },
    { id: "full-game", name: "Full Game", levels: [], pickSize: 3, ready: false },
  ];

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

  // Returns a Puzzle: { drill, level, given, spread, hasSet }.
  function generatePuzzle(drill, level, rng) {
    const size = SPREAD_SIZES[drill] && SPREAD_SIZES[drill][level];
    if (!size) throw new Error(`Unknown Drill/Level: ${drill}/${level}`);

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

  // answer: { picks: [spread indices] }. Returns { correct }.
  function checkAnswer(puzzle, answer) {
    const picks = answer.picks || [];
    const size = drillById(puzzle.drill).pickSize;
    if (picks.length !== size || new Set(picks).size !== size) return { correct: false };
    const [a, b, c] = picks.map((i) => puzzle.spread[i]);
    return { correct: isSet(a, b, c) };
  }

  // An answer the player could have given: { picks: [spread indices] } of the
  // first Set in the Spread, or { picks: [] } when it holds none. Used by Give up.
  function revealAnswer(puzzle) {
    const s = puzzle.spread;
    for (let i = 0; i < s.length; i++)
      for (let j = i + 1; j < s.length; j++)
        for (let k = j + 1; k < s.length; k++)
          if (isSet(s[i], s[j], s[k])) return { picks: [i, j, k] };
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

  const VALUES = {
    number: [1, 2, 3],
    shape: ["diamond", "oval", "squiggle"],
    color: ["red", "green", "purple"],
    shading: ["solid", "striped", "empty"],
  };

  function cardName(card) {
    const [n, s, c, h] = card;
    const count = VALUES.number[n];
    const shape = VALUES.shape[s] + (count > 1 ? "s" : "");
    return `${count} ${VALUES.color[c]} ${VALUES.shading[h]} ${shape}`;
  }

  return {
    ALL_CARDS, VALUES, isSet, completingCard, cardName,
    LEVELS, DRILLS, drillById, DEFAULT_SETTINGS, parseSettings,
    createRng, generatePuzzle, checkAnswer, revealAnswer,
    statsKey, computeStats,
  };
});
