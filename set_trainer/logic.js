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

  const SPREAD_SIZES = {
    "find-a-set": { easy: 6, medium: 9, hard: 12 },
  };

  // Returns a Puzzle: { drill, level, given, spread, hasSet }.
  function generatePuzzle(drill, level, rng) {
    const size = SPREAD_SIZES[drill] && SPREAD_SIZES[drill][level];
    if (!size) throw new Error(`Unknown Drill/Level: ${drill}/${level}`);

    // Find a Set: plant one Set, fill the rest at random.
    const deck = shuffle(ALL_CARDS, rng);
    const a = deck[0], b = deck[1];
    const c = completingCard(a, b);
    const spread = [a, b, c];
    for (let i = 2; spread.length < size; i++) {
      if (!sameCard(deck[i], c)) spread.push(deck[i]);
    }
    return { drill, level, given: [], spread: shuffle(spread, rng), hasSet: true };
  }

  // answer: { picks: [spread indices] }. Returns { correct }.
  function checkAnswer(puzzle, answer) {
    const picks = answer.picks || [];
    if (picks.length !== 3 || new Set(picks).size !== 3) return { correct: false };
    const [a, b, c] = picks.map((i) => puzzle.spread[i]);
    return { correct: isSet(a, b, c) };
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
    createRng, generatePuzzle, checkAnswer,
  };
});
