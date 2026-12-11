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

  // The six Drills, in tab order. Each Drill carries its own data, so the
  // rest of the code never asks which Drill it is:
  // - spreadSizes: each Level's Spread size (null for Drills without Levels);
  //   levels is derived from it.
  // - answerBy: "cards" (pick Spread cards) or "values" (name each Value of
  //   the completing card). See ANSWERS.
  // - pickSize: how many Spread cards make one answer ("cards" Drills).
  // - explains: a wrong answer comes with a reason (every Drill).
  // - noSetCall: you may also answer with a No Set call ({ noSet: true }).
  // - generate(level, size, rng): returns { given, spread, hasSet }; null
  //   for a Drill that doesn't serve Puzzles.
  // - game: plays one whole game (see newGame) instead of Puzzles.
  // - hint(puzzle, hintsSoFar, progress): the Drill's Hint ladder (see nextHint).
  // - ready (derived): the Drill can be played.
  const DRILLS = [
    { id: "complete-the-card", name: "Complete the Card", spreadSizes: null, answerBy: "values", pickSize: null, explains: true, noSetCall: false, generate: completeTheCard, game: false, hint: valueHint },
    { id: "pick-the-completer", name: "Pick the Completer", spreadSizes: { easy: 3, medium: 6, hard: 9 }, answerBy: "cards", pickSize: 1, explains: true, noSetCall: false, generate: pickTheCompleter, game: false, hint: completerHint },
    { id: "pair-up", name: "Pair Up", spreadSizes: { easy: 6, medium: 9, hard: 12 }, answerBy: "cards", pickSize: 2, explains: true, noSetCall: false, generate: pairUp, game: false, hint: pairHint },
    { id: "find-a-set", name: "Find a Set", spreadSizes: { easy: 6, medium: 9, hard: 12 }, answerBy: "cards", pickSize: 3, explains: true, noSetCall: false, generate: findASet, game: false, hint: setHint },
    { id: "set-or-no-set", name: "Set or No Set", spreadSizes: { easy: 6, medium: 9, hard: 12 }, answerBy: "cards", pickSize: 3, explains: true, noSetCall: true, generate: setOrNoSet, game: false, hint: noHints },
    { id: "full-game", name: "Full Game", spreadSizes: null, answerBy: "cards", pickSize: 3, explains: true, noSetCall: true, generate: null, game: true, hint: gameHint },
  ];
  for (const d of DRILLS) {
    d.levels = d.spreadSizes ? LEVELS.filter((l) => l in d.spreadSizes) : [];
    d.ready = d.generate !== null || d.game;
  }

  const drillById = (id) => DRILLS.find((d) => d.id === id);

  // Saved settings: last Drill and Level, mute, the three settings that
  // can follow the device (Confetti, Shake, Key labels): "on", "off" or
  // "device" (Device default), and Auto-advance.
  const CHOICES = ["on", "off", "device"];
  // Auto-advance: "off", "instant", or a delay in ms, stored as a string
  // (the radio's value). The default, 1.5 s, was the only delay before.
  const AUTO_ADVANCE_CHOICES = ["off", "instant", "1500", "2500"];
  const DEFAULT_SETTINGS = { drill: "find-a-set", level: "medium", muted: false, confetti: "device", shake: "device", keyLabels: "device", autoAdvance: "1500" };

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
      confetti: CHOICES.includes(saved.confetti) ? saved.confetti : DEFAULT_SETTINGS.confetti,
      shake: CHOICES.includes(saved.shake) ? saved.shake : DEFAULT_SETTINGS.shake,
      keyLabels: CHOICES.includes(saved.keyLabels) ? saved.keyLabels : DEFAULT_SETTINGS.keyLabels,
      autoAdvance: AUTO_ADVANCE_CHOICES.includes(saved.autoAdvance) ? saved.autoAdvance : DEFAULT_SETTINGS.autoAdvance,
    };
  }

  // Instant Auto-advance still waits a short beat, with no fill, so the
  // solve's colour shows before the next Puzzle replaces it.
  const INSTANT_ADVANCE_MS = 300;

  // The on/off answer for Confetti, Shake and Key labels, given what the
  // device asks for: { reducedMotion, finePointer } (a fine pointer that
  // can hover, such as a mouse or trackpad). Auto-advance resolves to null
  // (Off: Next waits) or { ms, fill }: the delay, and whether Next fills
  // over it.
  function resolveSettings(settings, device) {
    const resolve = (choice, deviceAnswer) => (choice === "device" ? deviceAnswer : choice === "on");
    const advance = settings.autoAdvance;
    return {
      confetti: resolve(settings.confetti, !device.reducedMotion),
      shake: resolve(settings.shake, !device.reducedMotion),
      keyLabels: resolve(settings.keyLabels, device.finePointer),
      autoAdvance:
        advance === "off" ? null : advance === "instant" ? { ms: INSTANT_ADVANCE_MS, fill: false } : { ms: Number(advance), fill: true },
    };
  }

  // Whether a Drill's Instructions start open: the way you last left them
  // (saved, a boolean) if you ever toggled them, else open until you have
  // completed the Drill COLLAPSE_AFTER times.
  const COLLAPSE_AFTER = 3;
  function instructionsOpen({ saved, completed }) {
    if (typeof saved === "boolean") return saved;
    return completed < COLLAPSE_AFTER;
  }

  // Reads the stored Instructions state (a JSON string, or null):
  // { [drillId]: { completed, open? } }, completed being how many times you
  // completed the Drill and open how you last left its Instructions, if you
  // ever toggled them.
  function parseInstructions(raw) {
    let saved = null;
    try {
      saved = JSON.parse(raw);
    } catch (e) {
      // garbage in storage: nothing saved
    }
    // (A number or string saved here has no Drill entries either.)
    if (!saved) saved = {};
    const out = {};
    for (const d of DRILLS) {
      const entry = saved[d.id];
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
      const n = entry.completed;
      out[d.id] = { completed: Number.isInteger(n) && n >= 0 ? n : 0 };
      if (typeof entry.open === "boolean") out[d.id].open = entry.open;
    }
    return out;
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

  // The toast for a wrong trio, from its failureReason: one short part per
  // broken attribute, naming the Value two of the cards share, e.g.
  // "Wrong: 2 are red, 2 are diamonds" or "Wrong: 2 have 3 symbols".
  function wrongTrioMessage(reason) {
    return `Wrong: ${reason.map(twoAre).join(", ")}`;
  }

  // The toast for a wrong No Set call.
  function wrongNoSetMessage() {
    return "Wrong: there is a Set";
  }

  // A Value in words after "has" (a number: "1 symbol", "2 symbols") or
  // "is" (a shape: "a diamond", "an oval"; else the Value itself). The
  // number may be given as a number or a string.
  function valuePhrase(attribute, value) {
    if (attribute === "number") return `${value} symbol${String(value) === "1" ? "" : "s"}`;
    if (attribute === "shape") return `${value === "oval" ? "an" : "a"} ${value}`;
    return String(value);
  }

  // How a sentence says a card's Value: a number is something a card has
  // ("it has 2 symbols", "both have 1 symbol"), any other Value something
  // it is ("it's red", "both are oval"). same: a Value the cards share, in
  // words after many ("2 symbols", "oval").
  const WORDING = {
    number: { one: "has", many: "have", it: "it has", same: (x) => valuePhrase("number", x) },
    other: { one: "is", many: "are", it: "it's", same: (x) => x },
  };
  const wording = (attribute) => (attribute === "number" ? WORDING.number : WORDING.other);

  // "2 are green" for one broken attribute: the Value two cards share
  // ("2 have 3 symbols", "2 are diamonds").
  function twoAre({ attribute, values }) {
    const [x, y] = values;
    const two = x === y || x === values[2] ? x : y;
    const w = wording(attribute);
    return `2 ${w.many} ${attribute === "shape" ? `${two}s` : w.same(two)}`;
  }

  // Cards that differ from `card` on exactly one attribute: its 8 near misses.
  function nearMisses(card) {
    return ALL_CARDS.filter((x) => oneOff(x, card));
  }

  // Returns a Puzzle: { drill, level, given, spread, hasSet }. A Drill
  // without Levels accepts any level and keeps it on the Puzzle.
  function generatePuzzle(drill, level, rng) {
    const d = drillById(drill);
    const size = d && d.ready && (d.spreadSizes ? d.spreadSizes[level] : null);
    if (!d || !d.ready || size === undefined) throw new Error(`Unknown Drill/Level: ${drill}/${level}`);
    return { drill, level, ...d.generate(level, size, rng) };
  }

  // Find a Set: plant one Set, fill the rest at random.
  function findASet(level, size, rng) {
    return { given: [], spread: plantedSet(size, rng), hasSet: true };
  }

  // A Spread of `size` cards: one planted Set, the rest at random.
  function plantedSet(size, rng) {
    const pool = shuffle(ALL_CARDS, rng);
    const a = pool[0], b = pool[1];
    const c = completingCard(a, b);
    const spread = [a, b, c];
    for (let i = 2; spread.length < size; i++) {
      if (!sameCard(pool[i], c)) spread.push(pool[i]);
    }
    return shuffle(spread, rng);
  }

  // Set or No Set: a fair coin says whether the Spread has a Set.
  function setOrNoSet(level, size, rng) {
    const hasSet = rng() < 0.5;
    return { given: [], spread: hasSet ? plantedSet(size, rng) : setFreeSpread(size, rng), hasSet };
  }

  // A Spread of `size` cards with no Set: add random cards one at a time,
  // skipping any that completes a Set with two already chosen. A Set-free
  // collection of 20 cards exists, and a build almost always reaches 15 or
  // more; if one gets stuck short of `size`, start again.
  function setFreeSpread(size, rng) {
    for (;;) {
      const spread = [];
      const blocked = new Set(); // cards that would complete a Set
      for (const x of shuffle(ALL_CARDS, rng)) {
        if (blocked.has(x.join(""))) continue;
        for (const y of spread) blocked.add(completingCard(x, y).join(""));
        spread.push(x);
        if (spread.length === size) return spread;
      }
    }
  }

  // Complete the Card: two given cards and no Spread; you name the Values.
  function completeTheCard(level, size, rng) {
    const pool = shuffle(ALL_CARDS, rng);
    return { given: [pool[0], pool[1]], spread: [], hasSet: true };
  }

  // How many near misses a Hard Puzzle plants as decoys (Pick the Completer
  // and Pair Up): 0 half the time, 1 a third of the time, 2 a sixth.
  function hardDecoyCount(rng) {
    const r = rng();
    if (r < 1 / 2) return 0;
    if (r < 5 / 6) return 1;
    return 2;
  }

  // Pick the Completer: two given cards; the Spread holds their completing
  // card plus fillers. Only one card can complete a pair, so no filler does.
  // Hard plants 0-2 near misses (hardDecoyCount) as decoys; otherwise fillers
  // are never near misses, so Hard is the only Level with them.
  function pickTheCompleter(level, size, rng) {
    const pool = shuffle(ALL_CARDS, rng);
    const given = [pool[0], pool[1]];
    const completing = completingCard(given[0], given[1]);
    const misses = nearMisses(completing);
    const spread = [completing];
    if (level === "hard") {
      const planted = hardDecoyCount(rng);
      for (const m of shuffle(misses, rng)) {
        if (spread.length > planted) break;
        if (!isIn(m, given)) spread.push(m);
      }
    }
    for (const x of pool.slice(2)) {
      if (spread.length === size) break;
      if (!isIn(x, misses) && !isIn(x, spread)) spread.push(x);
    }
    return { given, spread: shuffle(spread, rng), hasSet: true };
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
  // fillers. Hard plants 0-2 near misses (hardDecoyCount) as decoys. Fillers are
  // random cards that don't add a near miss; they may form extra valid pairs.
  // If fillers run out, the build starts again; after PAIR_UP_MAX_BUILDS
  // tries it falls back to pairUpFallback (which ignores the near-miss rule).
  const PAIR_UP_MAX_BUILDS = 20;
  function pairUp(level, size, rng) {
    for (let build = 0; build < PAIR_UP_MAX_BUILDS; build++) {
      const pool = shuffle(ALL_CARDS, rng);
      const given = pool[0];
      const spread = [pool[1], completingCard(given, pool[1])];
      const wanted = level === "hard" ? hardDecoyCount(rng) : 0;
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
      if (spread.length === size) return { given: [given], spread: shuffle(spread, rng), hasSet: true };
    }
    const given = shuffle(ALL_CARDS, rng)[0];
    return { given: [given], spread: pairUpFallback(given, size, rng), hasSet: true };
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

  // The rule for one attribute of the completing card of a and b:
  // { attribute, values: [a's, b's], answer }, e.g. { attribute: "color",
  // values: ["red", "green"], answer: "purple" }. See wrongValueMessage.
  function ruleReason(a, b, i) {
    const attribute = ATTRIBUTES[i];
    const name = (v) => String(VALUES[attribute][v]);
    return { attribute, values: [name(a[i]), name(b[i])], answer: name(completingCard(a, b)[i]) };
  }

  // The toast for a wrong Value, from its ruleReason. Where the two given
  // Values differ it never names the right Value: "Wrong: red and green are
  // different, so it's the third color". Where they match it is the same
  // Value: "Wrong: both are oval, so it's oval too".
  function wrongValueMessage({ attribute, values }) {
    const [x, y] = values;
    if (x !== y) return `Wrong: ${x} and ${y} are different, so it's the third ${attribute}`;
    const w = wording(attribute);
    return `Wrong: both ${w.many} ${w.same(x)}, so ${w.it} ${w.same(x)} too`;
  }

  // Complete the Card's Hint reasoning for one attribute, from its
  // ruleReason: "Both cards are red, so the third is red too." / "Red and
  // green are different, so the third is purple." / "1 and 2 are
  // different, so the third has 3 symbols."
  function hintReasoning(reason) {
    const why = reasoning(reason);
    return why.charAt(0).toUpperCase() + why.slice(1);
  }

  // hintReasoning's sentence as it reads after "Not this one: ".
  function reasoning({ attribute, values, answer }) {
    const [x, y] = values;
    const w = wording(attribute);
    if (x === y) return `both cards ${w.many} ${w.same(x)}, so the third ${w.one} ${w.same(x)} too.`;
    return `${x} and ${y} are different, so the third ${w.one} ${valuePhrase(attribute, answer)}.`;
  }

  // Ruled-out options. A struck option is { index, reason }: its Spread
  // position (or, for a Value, its Value 0-2 in the row) and why it is
  // ruled out, one of
  // - { kind: "hint", attribute, value, answer }: a Pick the Completer Hint
  //   struck the card (its Value and the completing card's, as words);
  // - { kind: "outOfPlay", ...ruleReason }: a Value in a row that is done;
  // - { kind: "noSet" }: the Spread has no Set.

  // Every position of a Spread with no Set, struck.
  function noSetStrike(spread) {
    return spread.map((x, index) => ({ index, reason: { kind: "noSet" } }));
  }

  // Complete the Card: the two Values of attribute row `row` that are not
  // the completing card's, once the row is done.
  function valueStrike(puzzle, row) {
    const [a, b] = puzzle.given;
    const reason = { kind: "outOfPlay", ...ruleReason(a, b, row) };
    const answer = completingCard(a, b)[row];
    return [0, 1, 2].filter((v) => v !== answer).map((index) => ({ index, reason }));
  }

  // The toast for a tap on a struck option, from its reason: "Not this
  // one: it's green, but the third card is red." / "Not this one: red and
  // green are different, so the third is purple." / "There is no Set here."
  function ruledOutMessage(reason) {
    if (reason.kind === "noSet") return "There is no Set here.";
    if (reason.kind === "outOfPlay") return `Not this one: ${reasoning(reason)}`;
    const { attribute, value, answer } = reason;
    const w = wording(attribute);
    return `Not this one: ${w.it} ${valuePhrase(attribute, value)}, but the third card ${w.one} ${valuePhrase(attribute, answer)}.`;
  }

  // How each kind of answer (a Drill's answerBy) is checked and revealed.
  //
  // "values": one attribute at a time, answer { attribute: "color",
  // value: 0-2 }. A wrong Value comes with { reason } (see ruleReason).
  // Revealed as { card }: the completing card, whose Values check accepts.
  //
  // "cards": answer { picks: [spread indices] }. The picks plus the given
  // cards must make three cards. A wrong trio comes with { reason } (see
  // failureReason) in a Drill that explains mistakes. Revealed as { picks }
  // that check accepts, or { picks: [] } when there is none.
  const ANSWERS = {
    values: { check: checkValue, reveal: (puzzle) => ({ card: completingCard(puzzle.given[0], puzzle.given[1]) }) },
    cards: { check: checkPicks, reveal: revealPicks },
  };

  // Returns { correct }, plus { reason } for a wrong answer where the Drill
  // explains. See ANSWERS for each answer's shape. In a Drill that takes a
  // No Set call, { noSet: true } is correct when the Spread has no Set.
  function checkAnswer(puzzle, answer) {
    const drill = drillById(puzzle.drill);
    if (answer.noSet) return { correct: drill.noSetCall && !containsSet(puzzle.spread) };
    return ANSWERS[drill.answerBy].check(puzzle, answer);
  }

  function containsSet(cards) {
    for (const [i, j, k] of combinations(cards.length, SET_SIZE))
      if (isSet(cards[i], cards[j], cards[k])) return true;
    return false;
  }

  // An answer the player could have given; used by Reveal answer. See ANSWERS.
  function revealAnswer(puzzle) {
    return ANSWERS[drillById(puzzle.drill).answerBy].reveal(puzzle);
  }

  // The next Hint for a Puzzle, after hintsSoFar Hints: { kind: "hint",
  // outline, strike, fill, message } or, when the next step would give the
  // whole answer, { kind: "reveal" }. outline: Spread indices to outline
  // (all so far); strike: the Spread positions ruled out (all so far, see
  // ruledOutMessage), or every position on a table with no Set; fill: a
  // Value to fill in, { row, attribute, value }, or null; message: the
  // Hint in words. progress is the Drill's own state (Complete the Card:
  // rowsRight, which attribute rows are right). See each Drill's hint.
  function nextHint(puzzle, hintsSoFar, progress) {
    return drillById(puzzle.drill).hint(puzzle, hintsSoFar, progress);
  }
  const REVEAL = { kind: "reveal" };
  const hintOf = (fields) => ({ kind: "hint", outline: [], strike: [], fill: null, ...fields });

  // Set or No Set (and Pick the Completer on Easy): any Hint would give
  // the answer away, so there are none.
  function noHints() {
    return REVEAL;
  }

  // One attribute of the completing card in words, e.g. "It is purple."
  // or "It has 2 symbols."
  function attributeHint(attribute, v) {
    return `It ${wording(attribute).one} ${valuePhrase(attribute, VALUES[attribute][v])}.`;
  }

  // Complete the Card: fill in the next unsolved row, until one is left.
  function valueHint(puzzle, hintsSoFar, rowsRight) {
    const unsolved = ATTRIBUTES.map((a, r) => r).filter((r) => !rowsRight[r]);
    if (unsolved.length <= 1) return REVEAL;
    const row = unsolved[0];
    const attribute = ATTRIBUTES[row];
    const value = completingCard(puzzle.given[0], puzzle.given[1])[row];
    const [a, b] = puzzle.given;
    return hintOf({ fill: { row, attribute, value }, message: hintReasoning(ruleReason(a, b, row)) });
  }

  // Pick the Completer, Medium and Hard: name one attribute of the
  // completing card and strike the Spread cards it rules out. Attributes
  // are tried in order, skipping any that would strike no card not yet
  // struck, or leave only the answer unstruck. A struck card keeps the
  // reason of the Hint that first struck it. Easy has no Hints (3 cards:
  // any Hint nearly gives it away).
  function completerHint(puzzle, hintsSoFar) {
    if (puzzle.level === "easy") return REVEAL;
    const answer = completingCard(puzzle.given[0], puzzle.given[1]);
    let left = puzzle.spread.map((x, i) => i);
    const reasons = []; // by Spread index
    let used = 0;
    for (let a = 0; a < ATTRIBUTES.length; a++) {
      const keep = left.filter((i) => puzzle.spread[i][a] === answer[a]);
      if (keep.length === left.length || keep.length <= 1) continue;
      const attribute = ATTRIBUTES[a];
      const name = (v) => String(VALUES[attribute][v]);
      for (const i of left) if (!keep.includes(i)) reasons[i] = { kind: "hint", attribute, value: name(puzzle.spread[i][a]), answer: name(answer[a]) };
      left = keep;
      if (used++ < hintsSoFar) continue;
      const strike = reasons.flatMap((reason, index) => (reason ? [{ index, reason }] : []));
      return hintOf({ strike, message: attributeHint(attribute, answer[a]) });
    }
    return REVEAL;
  }

  // Pair Up: one card of a valid pair.
  function pairHint(puzzle, hintsSoFar) {
    if (hintsSoFar >= 1) return REVEAL;
    const outline = revealPicks(puzzle).picks.slice(0, 1);
    return hintOf({ outline, message: `One card of a pair: ${cardName(puzzle.spread[outline[0]])}.` });
  }

  // Full Game: like Find a Set, for the current table. A table with no Set
  // still gets a Hint (never Reveal answer), so the button's label leaks
  // nothing: it strikes every card (and says there is no Set).
  function gameHint(puzzle, hintsSoFar) {
    if (!containsSet(puzzle.spread)) return hintOf({ strike: noSetStrike(puzzle.spread), message: "There is no Set here. Make a No Set call." });
    return setHint(puzzle, hintsSoFar);
  }

  // Find a Set: the 1st card of a Set, then its 2nd.
  function setHint(puzzle, hintsSoFar) {
    if (hintsSoFar >= SET_SIZE - 1) return REVEAL;
    const outline = revealPicks(puzzle).picks.slice(0, hintsSoFar + 1);
    const names = outline.map((i) => cardName(puzzle.spread[i]));
    return hintOf({ outline, message: names.length === 1 ? `One card of a Set: ${names[0]}.` : `Two cards of a Set: ${names.join(" and ")}.` });
  }

  function checkValue(puzzle, answer) {
    const i = ATTRIBUTES.indexOf(answer.attribute);
    if (i < 0) return { correct: false };
    const [a, b] = puzzle.given;
    if (answer.value === completingCard(a, b)[i]) return { correct: true };
    return { correct: false, reason: ruleReason(a, b, i) };
  }

  // The cards at `picks` in `spread`, or null unless picks are `size`
  // distinct indices of cards in it.
  function pickedCards(spread, picks, size) {
    if (picks.length !== size || new Set(picks).size !== size) return null;
    const cards = picks.map((i) => spread[i]);
    return cards.every(Boolean) ? cards : null;
  }

  function checkPicks(puzzle, answer) {
    const drill = drillById(puzzle.drill);
    const cards = pickedCards(puzzle.spread, answer.picks || [], drill.pickSize);
    if (!cards) return { correct: false };
    const [a, b, c] = [...puzzle.given, ...cards];
    if (isSet(a, b, c)) return { correct: true };
    return drill.explains ? { correct: false, reason: failureReason(a, b, c) } : { correct: false };
  }

  function revealPicks(puzzle) {
    const size = drillById(puzzle.drill).pickSize;
    for (const picks of combinations(puzzle.spread.length, size))
      if (checkPicks(puzzle, { picks }).correct) return { picks };
    return { picks: [] };
  }

  // The Previous answer: what its popover shows, from a finished Puzzle and
  // its answer (solved or Revealed: { picks }, { card } or { noSet: true },
  // see ANSWERS), or from a Full Game table (a Puzzle whose Spread is the
  // table, before the call) and the Set taken from it or a right No Set
  // call. Returns { given, cards, outline, strike, whole }: the given
  // cards, then the cards to show (a Puzzle's answer cards, or the whole
  // Spread or table, whole: true, to lay out as it was); outline: indices
  // of cards to mark as the Set (Reveal's outline); strike: the struck
  // positions (see noSetStrike). Never any wrong pick.
  function previousAnswer(puzzle, answer) {
    const none = { given: [], cards: puzzle.spread, outline: [], strike: [], whole: true };
    if (answer.noSet || (answer.picks && !answer.picks.length)) return { ...none, strike: noSetStrike(puzzle.spread) };
    if (drillById(puzzle.drill).game) return { ...none, outline: answer.picks };
    const cards = answer.card ? [answer.card] : answer.picks.map((i) => puzzle.spread[i]);
    return { given: puzzle.given, cards, outline: [], strike: [], whole: false };
  }

  // --- Full Game ---
  //
  // A game is a value: { deck, table, setsFound, wrongPicks, wrongNoSetCalls,
  // over }. deck is the undealt cards, top first; table is the cards in play,
  // in their places on screen. findSet and callNoSet return
  // { correct, game } with a new game value and never change the old one;
  // a wrong trio from findSet also comes with its { reason } (failureReason).
  const TABLE_SIZE = 12;

  function newGame(rng) {
    const deck = shuffle(ALL_CARDS, rng);
    return withOver({ deck: deck.slice(TABLE_SIZE), table: deck.slice(0, TABLE_SIZE), setsFound: 0, wrongPicks: 0, wrongNoSetCalls: 0 });
  }

  // The game ends when the deck is empty and the table has no Set.
  function withOver(game) {
    return { ...game, over: game.deck.length === 0 && !containsSet(game.table) };
  }

  function refuseIfOver(game) {
    if (game.over) throw new Error("The game is over");
  }

  // picks: three table indices. A found Set leaves the table; while the
  // table is then under 12 and the deck has cards, new cards fill its places.
  // Otherwise the table loses its last line, as players do it: the cards
  // left in the last line (last 3 cards) move into the gaps before it, in
  // order, so every other card keeps its place.
  function findSet(game, picks) {
    refuseIfOver(game);
    const cards = pickedCards(game.table, picks, SET_SIZE);
    if (!cards || !isSet(...cards)) {
      const wrong = { correct: false, game: { ...game, wrongPicks: game.wrongPicks + 1 } };
      return cards ? { ...wrong, reason: failureReason(...cards) } : wrong;
    }
    const refill = game.table.length - SET_SIZE < TABLE_SIZE && game.deck.length >= SET_SIZE;
    const deck = game.deck.slice();
    const table = refill
      ? game.table.map((c, i) => (picks.includes(i) ? deck.shift() : c))
      : fillFromLastLine(game.table, picks);
    return { correct: true, game: withOver({ ...game, deck, table, setsFound: game.setsFound + 1 }) };
  }

  function fillFromLastLine(table, picks) {
    const lastLine = table.length - SET_SIZE;
    const movers = table.filter((c, i) => i >= lastLine && !picks.includes(i));
    return table.slice(0, lastLine).map((c, i) => (picks.includes(i) ? movers.shift() : c));
  }

  // A right No Set call deals 3 more cards (the deck always has them: with
  // the deck empty and no Set, the game is already over). A wrong one counts.
  function callNoSet(game) {
    refuseIfOver(game);
    if (containsSet(game.table)) return { correct: false, game: { ...game, wrongNoSetCalls: game.wrongNoSetCalls + 1 } };
    const table = [...game.table, ...game.deck.slice(0, SET_SIZE)];
    return { correct: true, game: withOver({ ...game, table, deck: game.deck.slice(SET_SIZE) }) };
  }

  // Stats are kept per Drill and Level; a Drill without Levels has one set.
  function statsKey(drill, level) {
    const d = drillById(drill);
    return d && d.levels.length ? `${drill}/${level}` : drill;
  }

  // The middle of the numbers once sorted (the mean of the middle two for
  // an even count); null for none.
  function median(numbers) {
    if (!numbers.length) return null;
    const sorted = [...numbers].sort((a, b) => a - b);
    const mid = sorted.length >> 1;
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  // log: one entry per finished Puzzle, oldest first:
  // { ms (time from appearing to solved or Revealed), wrongPicks, hints,
  // revealed }. A first-try success has no wrong pick, no Hint and no
  // Reveal; anything else ends the streak. A Hinted solve is still solved.
  // Average and median time cover solved Puzzles only (null if none).
  function computeStats(log) {
    const firstTry = (e) => e.wrongPicks === 0 && !e.hints && !e.revealed;
    let streak = 0;
    while (streak < log.length && firstTry(log[log.length - 1 - streak])) streak++;
    const solvedTimes = log.filter((e) => !e.revealed).map((e) => e.ms);
    return {
      attempted: log.length,
      firstTryRate: log.length ? log.filter(firstTry).length / log.length : null,
      streak,
      avgSolveMs: solvedTimes.length ? solvedTimes.reduce((a, b) => a + b, 0) / solvedTimes.length : null,
      medianSolveMs: median(solvedTimes),
    };
  }

  // --- Card layout ---
  //
  // A Spread is laid out in exactly 3 rows or 3 columns (lines), of portrait
  // (100 x 140) or landscape (140 x 100) cards. Cards fill the short side
  // first: each group of 3 cards is one line, so new cards make a new line
  // at the end of the long side. The given tray (3 items at trayScale of the
  // card size) sits above the Spread in a 3-column grid and left of it in a
  // 3-row grid. Cards under minCardSide on their short side are too small
  // to play (see chooseLayoutOrScroll). All sizes are in CSS pixels.
  const LAYOUT = {
    gap: 10, trayPadding: 10, trayGap: 14, trayScale: 0.75, maxLongSide: 200, minCardSide: 44,
    // Complete the Card's Value grid and tray (see chooseValuesLayout).
    valueSide: 44, valueGap: 12, valuesTop: 6, trayMaxWidth: 300,
  };
  // A card's width and height in each orientation (page.js draws cards
  // in this shape).
  const CARD_SHAPES = { portrait: [100, 140], landscape: [140, 100] };

  // The biggest card scale (1 = 100 x 140) at which `count` cards and the
  // tray fit width x height in this direction and orientation, cards gap
  // apart: every edge of the layout is a + b * scale, so each gives a limit
  // on the scale. page.js also sizes the Previous answer's table with it.
  function fitScale({ width, height, count, given }, lines, orientation, gap = LAYOUT.gap) {
    const { trayPadding, trayGap, trayScale } = LAYOUT;
    const [w, h] = CARD_SHAPES[orientation];
    const long = Math.ceil(count / SET_SIZE);
    const [cols, rows] = lines === "columns" ? [SET_SIZE, long] : [long, SET_SIZE];
    // [fixed px, px per unit of scale] for the grid, and for the tray along
    // and across the line of its items.
    const gridW = [(cols - 1) * gap, cols * w];
    const gridH = [(rows - 1) * gap, rows * h];
    const tray = (n, size) => [(n - 1) * gap + 2 * trayPadding, n * size * trayScale];
    const sum = (a, b, extra) => [a[0] + b[0] + extra, a[1] + b[1]];
    let edges;
    if (!given) edges = [[gridW, width], [gridH, height]];
    else if (lines === "columns") edges = [[gridW, width], [tray(SET_SIZE, w), width], [sum(tray(1, h), gridH, trayGap), height]];
    else edges = [[sum(tray(1, w), gridW, trayGap), width], [gridH, height], [tray(SET_SIZE, h), height]];
    const scale = Math.min(...edges.map(([[fixed, perUnit], limit]) => (limit - fixed) / perUnit));
    return { lines, cols, rows, orientation, scale: Math.max(0, scale) };
  }

  // The card size in whole pixels for a scale, its long side capped at
  // maxLongSide and its drawn width at maxCardWidth (a card drawn that
  // wide comes back the same size, not a pixel shorter).
  function sized({ scale, ...layout }, maxCardWidth = Infinity) {
    const [w, h] = CARD_SHAPES[layout.orientation];
    // The biggest scale that still rounds down to max pixels.
    const upTo = (max, side) => (max + 1 - 2e-6) / side;
    const s = Math.min(scale, LAYOUT.maxLongSide / Math.max(w, h), upTo(maxCardWidth, w));
    // Rounded down, so it still fits (the epsilon keeps 200 from becoming 199).
    const px = (v) => Math.floor(v * s + 1e-6);
    return { ...layout, cardWidth: px(w), cardHeight: px(h) };
  }

  // The space a layout takes, tray included: { usedWidth, usedHeight }.
  function usedSpace({ lines, cols, rows, cardWidth, cardHeight }, given) {
    const { gap, trayPadding, trayGap, trayScale } = LAYOUT;
    const gridW = cols * cardWidth + (cols - 1) * gap;
    const gridH = rows * cardHeight + (rows - 1) * gap;
    if (!given) return { usedWidth: gridW, usedHeight: gridH };
    // The tray's size along its 3 items, and across them.
    const along = (size) => SET_SIZE * size * trayScale + (SET_SIZE - 1) * gap + 2 * trayPadding;
    const across = (size) => size * trayScale + 2 * trayPadding;
    return lines === "columns"
      ? { usedWidth: Math.max(gridW, along(cardWidth)), usedHeight: across(cardHeight) + trayGap + gridH }
      : { usedWidth: across(cardWidth) + trayGap + gridW, usedHeight: Math.max(gridH, along(cardHeight)) };
  }

  // The layout for `count` Spread cards and `given` tray items (0 or 3) in
  // the play area's width x height: of 3 rows or 3 columns, portrait or
  // landscape, the one with the biggest cards that all fit. Ties go to 3
  // columns, then portrait. Passing lines and orientation fixes them (Full
  // Game growth): the cards are then the biggest that fit, and no wider
  // than maxCardWidth (the current size), if given.
  // Passing planCount instead (a Full Game plans for growth) picks the
  // direction and orientation with the biggest cards at planCount cards,
  // then sizes the cards for `count` within them.
  // Returns { lines: "rows" | "columns", cols, rows, orientation:
  // "portrait" | "landscape", cardWidth, cardHeight, usedWidth, usedHeight }
  // (used: the space the cards and tray take).
  function chooseLayout({ width, height, count, given = 0, lines, orientation, maxCardWidth, planCount }) {
    if (planCount) {
      const plan = chooseLayout({ width, height, count: planCount, given });
      return chooseLayout({ width, height, count, given, lines: plan.lines, orientation: plan.orientation });
    }
    const area = { width, height, count, given };
    const candidates = [];
    for (const l of lines ? [lines] : ["columns", "rows"])
      for (const o of orientation ? [orientation] : ["portrait", "landscape"]) candidates.push(fitScale(area, l, o));
    // The first biggest: candidates are in tie-break order.
    const best = candidates.reduce((a, b) => (b.scale > a.scale ? b : a));
    const layout = sized(best, maxCardWidth);
    return { ...layout, ...usedSpace(layout, given) };
  }

  // The layout for the board as the page stands (width x height, under
  // the header, Instructions and deck count), or, where that makes the
  // cards smaller than minCardSide on their short side, for scrollArea
  // ({ width, height }): the board when the page scrolls those off and only
  // the buttons share the window with the cards. With
  // planCount (a Full Game), the cards' size at planCount cards decides,
  // so the page does not start scrolling as the table grows. Passing
  // scroll (true or false) keeps the page as it is (a Full Game's growth).
  // Where even scrollArea makes the cards too small (a very short window),
  // the board grows (see growLayout), and the page makes it boardHeight
  // tall. With planCount, it grows at the deal for planCount cards, so
  // a Full Game's new lines up to planCount do not grow it again (they
  // would push the buttons below the window): the page
  // then passes the board as it stands as scrollArea.
  // Takes chooseLayout's options and returns its layout with scroll: true
  // or false, and boardHeight: the height of the board it is for (height,
  // scrollArea's height, or taller where the board grows).
  function chooseLayoutOrScroll({ scrollArea, scroll, ...options }) {
    const fit = chooseLayout(options);
    if (scroll === undefined) scroll = tooSmall(options.planCount ? chooseLayout({ ...options, count: options.planCount }) : fit);
    if (!scroll) return { ...fit, scroll: false, boardHeight: options.height };
    const scrolled = { ...options, ...scrollArea };
    const planned = chooseLayout(options.planCount ? { ...scrolled, count: options.planCount } : scrolled);
    if (!tooSmall(planned)) return { ...chooseLayout(scrolled), scroll: true, boardHeight: scrolled.height };
    let board = scrolled;
    if (options.planCount) {
      const plan = growLayout({ ...scrolled, count: options.planCount });
      const height = Math.max(scrolled.height, plan.usedHeight);
      board = { ...scrolled, height, lines: plan.lines, orientation: plan.orientation, planCount: undefined };
    }
    const layout = growLayout(board);
    return { ...layout, scroll: true, boardHeight: Math.max(board.height, layout.usedHeight) };
  }

  const tooSmall = (layout) => Math.min(layout.cardWidth, layout.cardHeight) < LAYOUT.minCardSide;

  // chooseLayout for a board that may grow taller than height (a very
  // short window, scrolled): the cards are as big as fit width x height,
  // but at least minCardSide on their short side where the width allows,
  // and of the layouts that keep them that big, the one with the shortest
  // board wins. usedHeight says how tall the board must be. maxCardWidth
  // works as in chooseLayout: a Full Game's new line never makes the cards
  // bigger, even where they were under minCardSide.
  function growLayout({ width, height, count, given = 0, lines, orientation, maxCardWidth }) {
    const area = { width, height, count, given };
    const minScale = LAYOUT.minCardSide / Math.min(...CARD_SHAPES.portrait);
    const candidates = [];
    for (const l of lines ? [lines] : ["columns", "rows"])
      for (const o of orientation ? [orientation] : ["portrait", "landscape"]) {
        const widthScale = fitScale({ ...area, height: Infinity }, l, o).scale;
        const fits = fitScale(area, l, o);
        const layout = sized({ ...fits, scale: Math.max(fits.scale, Math.min(minScale, widthScale)) }, maxCardWidth);
        candidates.push({ ...layout, ...usedSpace(layout, given) });
      }
    // The first shortest: candidates are in tie-break order. Where the
    // width allows none, the first: a Full Game's 21 cards, its direction
    // kept (the only candidate), or a board under about 150px wide, where
    // 3 columns of portrait cards are the biggest.
    const big = candidates.filter((l) => !tooSmall(l));
    if (!big.length) return candidates[0];
    return big.reduce((a, b) => (b.usedHeight < a.usedHeight ? b : a));
  }

  // Complete the Card: the given tray (3 cards in a row) and the Value grid
  // (4 rows of 3 Value buttons, valueSide tall, under valuesTop of room for
  // the key chips; at least valuesMinWidth wide, which the page measures:
  // a label and 3 Value buttons of valueSide). The tray sits above the
  // grid or left of it, whichever gives bigger cards (ties: above), at most
  // trayMaxWidth wide, and its cards are as big as fit width x height.
  // Where the grid does not fit, or the tray's cards would be under 3/4 of
  // minCardSide, the page scrolls, as for a Spread (see
  // chooseLayoutOrScroll), and the layout is for scrollArea. Scrolled, the
  // board may grow (the page scrolls on): the tray left of the grid may be
  // as tall as the grid, and the tray's cards are never under 3/4 of
  // minCardSide wide; where the grid or tray do not fit scrollArea's
  // height, usedHeight says how tall the board must be.
  // Returns { tray: "above" | "left", cardWidth, cardHeight, scroll,
  // usedHeight } (usedHeight: the height the tray and grid take).
  function chooseValuesLayout({ width, height, scrollArea, valuesMinWidth, scroll = false }) {
    const { gap, trayPadding, trayGap, valueSide, valueGap, valuesTop, trayMaxWidth } = LAYOUT;
    const [w, h] = CARD_SHAPES.portrait;
    const valuesHeight = valuesTop + 4 * valueSide + 3 * valueGap;
    const scrolled = () => chooseValuesLayout({ ...scrollArea, valuesMinWidth, scroll: true });
    if (!scroll && valuesHeight > height) return scrolled();
    // The tray's cards are not tapped: 3/4 of a Spread card's minimum will do.
    const minTrayScale = (LAYOUT.minCardSide * LAYOUT.trayScale) / w;
    // The tray's 3 cards along it, and 1 across it.
    const along = (room) => (Math.min(room, trayMaxWidth) - 2 * gap - 2 * trayPadding) / (3 * w);
    const across = (room) => (room - 2 * trayPadding) / h;
    const scales = {
      above: Math.min(along(width), across(height - valuesHeight - trayGap)),
      left: Math.min(along(width - trayGap - valuesMinWidth), across(Math.max(height, valuesHeight))),
    };
    // Scrolled, the tray above the grid keeps its minimum and the board
    // grows to hold it. (Left of the grid it cannot grow the board
    // sideways, but under the minimum it loses to the tray above anyway.)
    if (scroll) scales.above = Math.max(scales.above, minTrayScale);
    const tray = scales.left > scales.above ? "left" : "above";
    const px = (v) => Math.floor(v * scales[tray] + 1e-6);
    if (!scroll && px(w) < LAYOUT.minCardSide * LAYOUT.trayScale) return scrolled();
    const trayHeight = px(h) + 2 * trayPadding;
    const usedHeight = tray === "left" ? Math.max(trayHeight, valuesHeight) : trayHeight + trayGap + valuesHeight;
    return { tray, cardWidth: px(w), cardHeight: px(h), scroll, usedHeight };
  }

  // Where the cards (tray and Spread together) start in the board
  // (area: { width, height }): the layout with leadX and leadY, the free
  // room left of and above them. They sit centred, but when a Full Game
  // grows or shrinks at the same card size (grownFrom: the layout before
  // the change), they stay where they were, or, where a new line does not
  // fit there, move back only until it does (never re-centred).
  function placeCards(layout, area, grownFrom = null) {
    const keep = grownFrom !== null && layout.cardWidth === grownFrom.cardWidth;
    const lead = (free, last) => (keep ? Math.min(last, free) : Math.floor(free / 2));
    return {
      ...layout,
      leadX: lead(area.width - layout.usedWidth, keep && grownFrom.leadX),
      leadY: lead(area.height - layout.usedHeight, keep && grownFrom.leadY),
    };
  }

  // --- Card keys ---
  //
  // The keyboard rows card keys come from, top to bottom.
  const KEY_ROWS = ["1234567890", "qwertyuiop", "asdfghjkl", "zxcvbnm"];

  // One key per Spread position of a layout ({ lines, cols, rows }), in
  // table order (row by row in 3 columns, column by column in 3 rows), so
  // the keys sit on the keyboard as the cards sit on the table. With 3 or
  // fewer grid rows the keys start at the q row, where the fingers rest;
  // with 4 or more they start at the number row. 3 columns: grid row i
  // uses keyboard row i % 4 (counted from the start row), a block of 3
  // keys that moves 3 keys right every 4 rows. 3 rows: grid row r uses
  // keyboard row r, grid column j keyboard column j. New lines go at the
  // end, so growth moves no key, except from 3 rows to 4, when the keys
  // move up to the number row (and back when a Full Game shrinks to 3).
  function keysForLayout({ lines, cols, rows }) {
    const top = rows <= 3 ? 1 : 0;
    const keys = [];
    if (lines === "rows") for (let j = 0; j < cols; j++) for (let r = 0; r < rows; r++) keys.push(KEY_ROWS[top + r][j]);
    else for (let i = 0; i < rows; i++) for (let c = 0; c < cols; c++) keys.push(KEY_ROWS[top + (i % 4)][3 * Math.floor(i / 4) + c]);
    return keys;
  }

  function cardName(card) {
    const [n, s, c, h] = card;
    const count = VALUES.number[n];
    const shape = VALUES.shape[s] + (count > 1 ? "s" : "");
    return `${count} ${VALUES.color[c]} ${VALUES.shading[h]} ${shape}`;
  }

  return {
    ALL_CARDS, SET_SIZE, ATTRIBUTES, VALUES, isSet, completingCard, failureReason, ruleReason, wrongTrioMessage, wrongNoSetMessage, wrongValueMessage, hintReasoning, cardName,
    noSetStrike, valueStrike, ruledOutMessage, previousAnswer,
    LEVELS, DRILLS, drillById, DEFAULT_SETTINGS, parseSettings, resolveSettings, instructionsOpen, parseInstructions,
    createRng, generatePuzzle, checkAnswer, revealAnswer, nextHint,
    statsKey, computeStats,
    newGame, findSet, callNoSet, containsSet,
    LAYOUT, CARD_SHAPES, fitScale, chooseLayout, chooseLayoutOrScroll, chooseValuesLayout, placeCards, keysForLayout,
    hardDecoyCount, pairUpFallback, // exported for their unit tests
  };
});
