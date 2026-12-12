// The Values game logic module (values-game/logic.js), through its
// interface: a Run is plain data, and each action takes a Run and returns
// a new one. Start a Run on the Sort, answer every card, and the Run moves
// on to Pare-down, Top-up or Confirm; from Confirm, Order the 10.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const VG = require("../../values-game/logic.js");
const VALUES = require("../../values-game/values.js");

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

test("a new Run is on the Sort, with every Value once in its deck", () => {
  const run = VG.startRun(VALUES, seeded(1));
  assert.equal(run.stage, "sort");
  assert.equal(run.deck.length, VALUES.length);
  assert.deepEqual([...run.deck].sort(), [...VALUES].sort());
});

test("a different random source gives a different order, and the same one the same order", () => {
  const a = VG.startRun(VALUES, seeded(1)).deck;
  assert.notDeepEqual(a, VG.startRun(VALUES, seeded(2)).deck);
  assert.notDeepEqual(a, VALUES);
  assert.deepEqual(a, VG.startRun(VALUES, seeded(1)).deck);
});

// The columns the page has room for, in these tests.
const COLUMNS = 3;

// Answers every card of run, each by pileOf(value), and returns the Run
// after the last card.
function sortAll(run, pileOf) {
  for (let n = 0; n < VALUES.length; n++) run = VG.answer(run, pileOf(run.deck[run.i]), COLUMNS);
  return run;
}

// The first n Values of the list, and a sorter that puts them in "lot"
// and the rest in rest (or, given some, the next ones in "some").
const first = (n, from = 0) => VALUES.slice(from, from + n);
const sorter = (lot, some = [], rest = "little") => (v) => (lot.includes(v) ? "lot" : some.includes(v) ? "some" : rest);

test("each answer puts the card in its Pile and shows the next card", () => {
  let run = VG.startRun(VALUES, seeded(3));
  const [a, b] = run.deck;
  run = VG.answer(run, "lot", COLUMNS);
  assert.equal(run.stage, "sort");
  assert.equal(run.i, 1);
  assert.equal(run.deck[run.i], b);
  assert.deepEqual(run.pile, { [a]: "lot" });
  run = VG.answer(run, "little", COLUMNS);
  assert.deepEqual(run.pile, { [a]: "lot", [b]: "little" });
});

test("exactly 10 in A lot goes to Confirm with those 10, in the list's own order", () => {
  const ten = first(10, 30);
  const run = sortAll(VG.startRun(VALUES, seeded(4)), sorter(ten));
  assert.equal(run.stage, "confirm");
  assert.deepEqual(run.ten, ten);
});

test("more than 10 in A lot goes to the Pare-down, dealt round-robin into the page's columns, none let go", () => {
  const lot = first(14, 20);
  const run = sortAll(VG.startRun(VALUES, seeded(5)), sorter(lot));
  assert.equal(run.stage, "pare");
  assert.deepEqual(run.cols, [
    [lot[0], lot[3], lot[6], lot[9], lot[12]],
    [lot[1], lot[4], lot[7], lot[10], lot[13]],
    [lot[2], lot[5], lot[8], lot[11]],
  ]);
  assert.deepEqual(run.letGo, []);
  // Two columns on a phone.
  let two = VG.startRun(VALUES, seeded(5));
  for (let n = 0; n < VALUES.length; n++) two = VG.answer(two, sorter(lot)(two.deck[two.i]), 2);
  assert.deepEqual(two.cols.map((c) => c.length), [7, 7]);
  assert.deepEqual(two.cols[1][0], lot[1]);
});

test("fewer than 10 in A lot goes to the Top-up with A lot picked, when A lot and Some make more than 10", () => {
  const lot = first(6, 10), some = first(15, 40);
  const run = sortAll(VG.startRun(VALUES, seeded(6)), sorter(lot, some));
  assert.equal(run.stage, "topup");
  assert.deepEqual(run.chosen, lot);
});

test("fewer than 10 in A lot goes to the Top-up with A lot and Some both picked, when they make 10 or fewer", () => {
  const lot = first(4, 10), some = first(3, 40);
  const run = sortAll(VG.startRun(VALUES, seeded(7)), sorter(lot, some));
  assert.equal(run.stage, "topup");
  assert.deepEqual(run.chosen, [...lot, ...some]);
  // Exactly 10 together: both, still.
  const run10 = sortAll(VG.startRun(VALUES, seeded(7)), sorter(first(4, 10), first(6, 40)));
  assert.deepEqual(run10.chosen, [...first(4, 10), ...first(6, 40)]);
});

// A Run on Confirm with these 10 in A lot.
const TEN = ["Honesty", "Family", "Courage", "Wisdom", "Kindness", "Health", "Love", "Growth", "Fun", "Purpose"];
const confirmRun = () => sortAll(VG.startRun(VALUES, seeded(8)), sorter(TEN));

test("Order starts with nothing placed, and places each tapped Value next", () => {
  let run = VG.startOrder(confirmRun());
  assert.equal(run.stage, "order");
  assert.deepEqual(run.ranked, []);
  run = VG.place(run, "Love");
  run = VG.place(run, "Courage");
  assert.equal(run.stage, "order");
  assert.deepEqual(run.ranked, ["Love", "Courage"]);
});

test("the ninth place also places the tenth, and finishes the Run", () => {
  let run = VG.startOrder(confirmRun());
  const taps = ["Purpose", "Fun", "Growth", "Love", "Health", "Kindness", "Wisdom", "Courage"];
  for (const v of taps) run = VG.place(run, v);
  assert.equal(run.stage, "order");
  run = VG.place(run, "Honesty");
  assert.equal(run.stage, "done");
  assert.deepEqual(run.ranked, [...taps, "Honesty", "Family"]);
});

// Calls act on run and checks that run is just as it was.
function leavesAlone(run, act) {
  const before = JSON.stringify(run);
  const after = act(run);
  assert.equal(JSON.stringify(run), before);
  assert.notEqual(after, run);
  return after;
}

test("no action changes the Run it was given", () => {
  let run = leavesAlone(VG.startRun(VALUES, seeded(9)), (r) => VG.answer(r, sorter(TEN)(r.deck[0]), COLUMNS));
  for (let n = 1; n < VALUES.length - 1; n++) run = VG.answer(run, sorter(TEN)(run.deck[run.i]), COLUMNS);
  run = leavesAlone(run, (r) => VG.answer(r, sorter(TEN)(r.deck[r.i]), COLUMNS));
  assert.equal(run.stage, "confirm");
  run = leavesAlone(run, VG.startOrder);
  for (const v of TEN.slice(0, 8)) run = leavesAlone(run, (r) => VG.place(r, v));
  run = leavesAlone(run, (r) => VG.place(r, TEN[8]));
  assert.equal(run.stage, "done");
  // Routing to the Pare-down and the Top-up leaves the last Sort Run alone too.
  for (const lot of [first(12), first(3)]) {
    let r = VG.startRun(VALUES, seeded(9));
    for (let n = 1; n < VALUES.length; n++) r = VG.answer(r, sorter(lot)(r.deck[r.i]), COLUMNS);
    leavesAlone(r, (x) => VG.answer(x, sorter(lot)(x.deck[x.i]), COLUMNS));
  }
});

test("an answer is refused past the Sort, and an answer that is not a Pile is refused", () => {
  const run = confirmRun();
  assert.throws(() => VG.answer(run, "lot", COLUMNS), /Sort/);
  assert.throws(() => VG.answer(VG.startRun(VALUES, seeded(1)), "none", COLUMNS), /Pile/);
});

test("the last answer is refused with fewer than 2 columns when the Pare-down opens", () => {
  const lot = first(12);
  let run = VG.startRun(VALUES, seeded(10));
  for (let n = 1; n < VALUES.length; n++) run = VG.answer(run, sorter(lot)(run.deck[run.i]), COLUMNS);
  for (const columns of [1, undefined, 2.5]) assert.throws(() => VG.answer(run, sorter(lot)(run.deck[run.i]), columns), /columns/);
});

test("Order is refused off Confirm, and placing is refused off the Order or on a Value it doesn't hold", () => {
  assert.throws(() => VG.startOrder(VG.startRun(VALUES, seeded(1))), /Confirm/);
  assert.throws(() => VG.place(confirmRun(), "Honesty"), /Order/);
  const order = VG.place(VG.startOrder(confirmRun()), "Honesty");
  // Not one of the 10, made up, or placed already.
  for (const value of ["Thrift", "Nothing", "Honesty"]) assert.throws(() => VG.place(order, value), new RegExp(value));
});
