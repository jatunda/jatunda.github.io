// Values game logic module: the Run and its rules, no DOM or storage.
// Runs as a browser script (window.ValuesGame) and under Node (module.exports).
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ValuesGame = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // A shuffled copy of items (Fisher-Yates), drawing from random.
  function shuffled(items, random) {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  // A new Run on the Sort: values (the list, in its own order) shuffled
  // into the deck by random (numbers in [0, 1), like Math.random).
  // The Run's shape:
  //   stage: "sort" | "pare" | "topup" | "confirm" | "order" | "done"
  //   values: the list in its own order; deck: shuffled; i: the next card;
  //   pile: { [value]: "little" | "some" | "lot" };
  //   cols, letGo: the Pare-down; chosen: the Top-up;
  //   ten: the 10, in the list's order; ranked: the Order so far.
  function startRun(values, random) {
    return { stage: "sort", values: values.slice(), deck: shuffled(values, random), i: 0, pile: {}, cols: [], letGo: [], chosen: [], ten: [], ranked: [] };
  }

  // The size of a Top 10.
  const GOAL = 10;

  // The three Piles a card can go in.
  const PILES = ["little", "some", "lot"];

  // Refuses an action (what, as in "An answer") outside its stage.
  const STAGE_NAMES = { sort: "the Sort", pare: "the Pare-down", topup: "the Top-up", confirm: "Confirm", order: "the Order", done: "a finished Run" };
  function inStage(run, stage, what) {
    if (run.stage !== stage) throw new Error(`${what} is only allowed on ${STAGE_NAMES[stage]}, not on ${STAGE_NAMES[run.stage]}`);
  }

  // The Values in a Pile, in the list's own order.
  const inPile = (run, pile) => run.values.filter((v) => run.pile[v] === pile);

  // The Run after the current card is put in pile ("little", "some" or
  // "lot"). The last card moves the Run on: more than 10 in "lot" to the
  // Pare-down, dealt round-robin into columns (2 or more, the tile columns
  // the page has room for); fewer to the Top-up; exactly 10 to Confirm.
  function answer(run, pile, columns) {
    inStage(run, "sort", "An answer");
    if (!PILES.includes(pile)) throw new Error(`${pile} is not a Pile`);
    const next = { ...run, pile: { ...run.pile, [run.deck[run.i]]: pile }, i: run.i + 1 };
    if (next.i < next.deck.length) return next;
    const lot = inPile(next, "lot");
    if (lot.length > GOAL) {
      if (!(Number.isInteger(columns) && columns >= 2)) throw new RangeError(`The Pare-down needs 2 or more columns, not ${columns}`);
      const cols = Array.from({ length: columns }, (_, c) => lot.filter((_, k) => k % columns === c));
      return { ...next, stage: "pare", cols, letGo: [] };
    }
    if (lot.length < GOAL) {
      const some = inPile(next, "some");
      return { ...next, stage: "topup", chosen: lot.length + some.length <= GOAL ? lot.concat(some) : lot };
    }
    return { ...next, stage: "confirm", ten: lot };
  }

  // From Confirm to the Order, with nothing placed yet.
  function startOrder(run) {
    inStage(run, "confirm", "Starting the Order");
    return { ...run, stage: "order", ranked: [] };
  }

  // The Run after value, one of the 10 not yet placed, is placed next.
  // The ninth place also places the tenth, and the Run is done.
  function place(run, value) {
    inStage(run, "order", "Placing");
    if (!run.ten.includes(value) || run.ranked.includes(value)) throw new Error(`${value} is not one of the 10 left to place`);
    const ranked = run.ranked.concat(value);
    if (ranked.length < GOAL - 1) return { ...run, ranked };
    return { ...run, stage: "done", ranked: ranked.concat(run.ten.filter((v) => !ranked.includes(v))) };
  }

  // Keeps the Pare-down columns (changed in place) balanced: while one is
  // 2 or more longer than the shortest, its last Value moves to the end of
  // the shortest.
  function balance(cols) {
    for (;;) {
      const lens = cols.map((c) => c.length);
      const L = lens.indexOf(Math.max(...lens));
      const S = lens.indexOf(Math.min(...lens));
      if (lens[L] - lens[S] < 2) return;
      cols[S].push(cols[L].pop());
    }
  }

  // The Run after value, kept in a Pare-down column, is let go: it leaves
  // its column, the columns are balanced, and it goes to the end of Let go.
  // Refused at 10 kept: a Run never holds fewer.
  function letGo(run, value) {
    inStage(run, "pare", "Letting go");
    if (!run.cols.some((c) => c.includes(value))) throw new Error(`${value} is not kept in the Pare-down`);
    if (run.cols.flat().length <= GOAL) throw new Error(`Letting go is refused at ${GOAL} kept`);
    const cols = run.cols.map((c) => c.filter((v) => v !== value));
    balance(cols);
    return { ...run, cols, letGo: run.letGo.concat(value) };
  }

  // The Run after value, let go, is brought back to the end of the
  // shortest column (the first, when several are as short).
  function bringBack(run, value) {
    inStage(run, "pare", "Bringing back");
    if (!run.letGo.includes(value)) throw new Error(`${value} is not let go in the Pare-down`);
    const lens = run.cols.map((c) => c.length);
    const S = lens.indexOf(Math.min(...lens));
    const cols = run.cols.map((c, k) => (k === S ? c.concat(value) : c));
    return { ...run, cols, letGo: run.letGo.filter((v) => v !== value) };
  }

  // The Values the Top-up offers: A lot and Some, and A little too when
  // those two make fewer than 10.
  function offered(run) {
    const lotAndSome = inPile(run, "lot").length + inPile(run, "some").length;
    return run.values.filter((v) => run.pile[v] !== "little" || lotAndSome < GOAL);
  }

  // The Top-up's Run after value is picked, or unpicked if it was picked
  // already. None is locked: the preselected Values can be unpicked too.
  // A pick past 10, or of a Value not offered, is refused.
  function toggle(run, value) {
    inStage(run, "topup", "Picking");
    if (!offered(run).includes(value)) throw new Error(`${value} is not offered on the Top-up`);
    if (run.chosen.includes(value)) return { ...run, chosen: run.chosen.filter((v) => v !== value) };
    if (run.chosen.length >= GOAL) throw new Error(`${GOAL} are picked already: unpick one before picking ${value}`);
    return { ...run, chosen: run.chosen.concat(value) };
  }

  // The Values each stage with a Continue keeps so far: the Pare-down's
  // columns and the Top-up's picks. (The one place to add a stage that
  // ends in Continue.)
  const KEPT = { pare: (run) => run.cols.flat(), topup: (run) => run.chosen };

  // From the Pare-down or the Top-up to Confirm, with the 10 kept in the
  // list's own order; refused unless exactly 10 are kept.
  function toContinue(run) {
    if (!KEPT[run.stage]) throw new Error(`Continuing is only allowed on ${Object.keys(KEPT).map((stage) => STAGE_NAMES[stage]).join(" or ")}, not on ${STAGE_NAMES[run.stage]}`);
    const kept = KEPT[run.stage](run);
    if (kept.length !== GOAL) throw new Error(`Continuing needs exactly ${GOAL}, not ${kept.length}`);
    return { ...run, stage: "confirm", ten: run.values.filter((v) => kept.includes(v)) };
  }

  // A finished Top 10 (its 10 Values, ranked) as text to store.
  function top10ToText(top10) {
    return JSON.stringify(top10);
  }

  // The Top 10 stored text holds. Text that is missing, broken or not
  // exactly 10 different Values (an old Top 3, say) reads as nothing: null.
  function top10FromText(text) {
    let saved;
    try {
      saved = JSON.parse(text);
    } catch {
      return null;
    }
    if (!Array.isArray(saved) || saved.length !== GOAL || new Set(saved).size !== GOAL) return null;
    if (!saved.every((v) => typeof v === "string" && v !== "")) return null;
    return saved;
  }

  return { GOAL, startRun, answer, letGo, bringBack, toggle, offered, toContinue, startOrder, place, top10ToText, top10FromText };
});
