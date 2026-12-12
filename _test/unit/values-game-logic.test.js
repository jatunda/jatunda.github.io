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

// The Pare-down: a Run with n Values in A lot (the first n of the list
// from 20), dealt into columns.
const pareRun = (n, columns = COLUMNS) => {
  const lot = first(n, 20);
  let run = VG.startRun(VALUES, seeded(11));
  for (let k = 0; k < VALUES.length; k++) run = VG.answer(run, sorter(lot)(run.deck[run.i]), columns);
  return { run, lot };
};

test("letting a Value go takes it out of its column and puts it at the end of Let go", () => {
  const { run, lot } = pareRun(14);
  // Columns: [0 3 6 9 12] [1 4 7 10 13] [2 5 8 11].
  let next = VG.letGo(run, lot[3]);
  assert.equal(next.stage, "pare");
  assert.deepEqual(next.cols, [
    [lot[0], lot[6], lot[9], lot[12]],
    [lot[1], lot[4], lot[7], lot[10], lot[13]],
    [lot[2], lot[5], lot[8], lot[11]],
  ]);
  assert.deepEqual(next.letGo, [lot[3]]);
  next = VG.letGo(next, lot[2]);
  assert.deepEqual(next.letGo, [lot[3], lot[2]]);
});

test("the columns stay balanced: when one is 2 longer than the shortest, its last Value moves to the end of the shortest", () => {
  const { run, lot } = pareRun(14);
  // [0 3 6 9 12] [1 4 7 10 13] [2 5 8 11]: letting 2 go leaves the third
  // column 2 short of the others, so the first column's last moves across.
  let next = VG.letGo(run, lot[2]);
  assert.deepEqual(next.cols, [
    [lot[0], lot[3], lot[6], lot[9]],
    [lot[1], lot[4], lot[7], lot[10], lot[13]],
    [lot[5], lot[8], lot[11], lot[12]],
  ]);
  // A Value from the long column: no column is 2 longer, nothing moves.
  next = VG.letGo(next, lot[4]);
  assert.deepEqual(next.cols, [
    [lot[0], lot[3], lot[6], lot[9]],
    [lot[1], lot[7], lot[10], lot[13]],
    [lot[5], lot[8], lot[11], lot[12]],
  ]);
  // Two from the first column: its 2 short, so the second's last moves across.
  next = VG.letGo(VG.letGo(next, lot[0]), lot[9]);
  assert.deepEqual(next.cols, [
    [lot[3], lot[6], lot[13]],
    [lot[1], lot[7], lot[10]],
    [lot[5], lot[8], lot[11], lot[12]],
  ]);
  assert.deepEqual(next.letGo, [lot[2], lot[4], lot[0], lot[9]]);
});

test("bringing a Value back takes it out of Let go and puts it at the end of the shortest column", () => {
  const { run, lot } = pareRun(14);
  // [0 3 6 9 12] [1 4 7 10 13] [2 5 8 11]: let 4, 2 and 0 go.
  let next = VG.letGo(VG.letGo(VG.letGo(run, lot[4]), lot[2]), lot[0]);
  assert.deepEqual(next.cols, [
    [lot[3], lot[6], lot[9]],
    [lot[1], lot[7], lot[10], lot[13]],
    [lot[5], lot[8], lot[11], lot[12]],
  ]);
  // 4 comes back to the shortest column, not its own.
  next = VG.bringBack(next, lot[4]);
  assert.deepEqual(next.cols, [
    [lot[3], lot[6], lot[9], lot[4]],
    [lot[1], lot[7], lot[10], lot[13]],
    [lot[5], lot[8], lot[11], lot[12]],
  ]);
  assert.deepEqual(next.letGo, [lot[2], lot[0]]);
  // With all as short, the first of them.
  next = VG.bringBack(next, lot[0]);
  assert.deepEqual(next.cols[0], [lot[3], lot[6], lot[9], lot[4], lot[0]]);
  assert.deepEqual(next.letGo, [lot[2]]);
});

test("at 10 kept, letting go is refused", () => {
  const { run, lot } = pareRun(12);
  const ten = VG.letGo(VG.letGo(run, lot[0]), lot[1]);
  assert.equal(ten.cols.flat().length, 10);
  assert.throws(() => VG.letGo(ten, lot[2]), /10/);
  // Bringing one back opens it again.
  assert.equal(VG.letGo(VG.bringBack(ten, lot[0]), lot[2]).cols.flat().length, 10);
});

test("letting go and bringing back are refused off the Pare-down, and on a Value not kept or not let go", () => {
  assert.throws(() => VG.letGo(VG.startRun(VALUES, seeded(1)), "Honesty"), /Sort/);
  assert.throws(() => VG.bringBack(confirmRun(), "Honesty"), /Confirm/);
  const { run, lot } = pareRun(14);
  const one = VG.letGo(run, lot[0]);
  // Not in A lot, made up, or let go already.
  for (const value of [VALUES[0], "Nothing", lot[0]]) assert.throws(() => VG.letGo(one, value), new RegExp(value));
  // Not in A lot, made up, or kept.
  for (const value of [VALUES[0], "Nothing", lot[1]]) assert.throws(() => VG.bringBack(one, value), new RegExp(value));
});

test("continuing from the Pare-down at 10 goes to Confirm with the 10 kept, in the list's own order", () => {
  const { run, lot } = pareRun(13);
  const ten = VG.letGo(VG.letGo(VG.letGo(run, lot[5]), lot[0]), lot[11]);
  const next = VG.toContinue(ten);
  assert.equal(next.stage, "confirm");
  assert.deepEqual(next.ten, lot.filter((v) => ![lot[5], lot[0], lot[11]].includes(v)));
});

test("continuing is refused above 10 kept, and off the Pare-down", () => {
  const { run, lot } = pareRun(12);
  assert.throws(() => VG.toContinue(run), /10/);
  assert.throws(() => VG.toContinue(VG.letGo(run, lot[0])), /10/);
  assert.throws(() => VG.toContinue(VG.startRun(VALUES, seeded(1))), /Sort/);
  assert.throws(() => VG.toContinue(confirmRun()), /Confirm/);
});

test("letting go, bringing back and continuing leave the Run they were given alone", () => {
  const { run, lot } = pareRun(12);
  // [0 3 6 9] [1 4 7 10] [2 5 8 11]: letting 2 and 5 go moves 9 across.
  let next = leavesAlone(run, (r) => VG.letGo(r, lot[2]));
  next = leavesAlone(next, (r) => VG.letGo(r, lot[5]));
  next = leavesAlone(next, (r) => VG.bringBack(r, lot[2]));
  next = VG.letGo(next, lot[8]);
  leavesAlone(next, VG.toContinue);
});

// A Run on the Top-up: lot in A lot, some in Some, the rest in A little.
const topupRun = (lot, some) => sortAll(VG.startRun(VALUES, seeded(11)), sorter(lot, some));

test("toggle picks an unpicked Value and unpicks a picked one, preselected or not", () => {
  const lot = first(6, 10), some = first(15, 40);
  let run = VG.toggle(topupRun(lot, some), some[2]);
  assert.equal(run.stage, "topup");
  assert.deepEqual(run.chosen, [...lot, some[2]]);
  run = VG.toggle(run, lot[1]);
  assert.deepEqual(run.chosen, [lot[0], ...lot.slice(2), some[2]]);
  run = VG.toggle(run, some[2]);
  assert.deepEqual(run.chosen, [lot[0], ...lot.slice(2)]);
});

test("at 10 picked, a pick past 10 is refused, and unpicking still works", () => {
  const lot = first(6, 10), some = first(15, 40);
  let run = topupRun(lot, some);
  for (const v of some.slice(0, 4)) run = VG.toggle(run, v);
  assert.equal(run.chosen.length, 10);
  assert.throws(() => VG.toggle(run, some[4]), /10/);
  assert.equal(VG.toggle(run, some[0]).chosen.length, 9);
});

test("toggle is refused off the Top-up", () => {
  assert.throws(() => VG.toggle(confirmRun(), "Honesty"), /Top-up/);
  assert.throws(() => VG.toggle(VG.startRun(VALUES, seeded(1)), "Honesty"), /Top-up/);
});

test("toggle is refused on a Value the Top-up doesn't offer: made up, or from A little while A lot and Some make 10 or more", () => {
  const lot = first(6, 10), some = first(4, 40);
  const run = topupRun(lot, some);
  const little = VALUES.find((v) => !lot.includes(v) && !some.includes(v));
  assert.throws(() => VG.toggle(run, "Nothing"), /Nothing/);
  assert.throws(() => VG.toggle(VG.toggle(run, lot[0]), little), new RegExp(little));
  // With A lot and Some under 10, A little is offered.
  const short = topupRun(first(4, 10), first(3, 40));
  assert.deepEqual(VG.toggle(short, little).chosen, [...first(4, 10), ...first(3, 40), little]);
});

test("continuing from the Top-up is refused below 10", () => {
  const lot = first(6, 10), some = first(15, 40);
  let run = topupRun(lot, some);
  assert.throws(() => VG.toContinue(run), /10/);
  for (const v of some.slice(0, 3)) run = VG.toggle(run, v);
  assert.throws(() => VG.toContinue(run), /10/);
});

test("continuing from the Top-up at 10 goes to Confirm with the 10 picked, in the list's own order", () => {
  // lot and some are runs of the list, so the list's own order is by index.
  const lot = first(6, 10), some = first(15, 40);
  let run = topupRun(lot, some);
  for (const v of [some[7], some[1], lot[2], some[9], some[4], some[0]]) run = VG.toggle(run, v);
  run = VG.toContinue(run);
  assert.equal(run.stage, "confirm");
  assert.deepEqual(run.ten, [lot[0], lot[1], lot[3], lot[4], lot[5], some[0], some[1], some[4], some[7], some[9]]);
});

test("continuing is refused off the Top-up", () => {
  assert.throws(() => VG.toContinue(confirmRun()), /Top-up/);
  assert.throws(() => VG.toContinue(VG.startRun(VALUES, seeded(1))), /Top-up/);
});

test("toggle and continuing leave the Run they were given alone", () => {
  const lot = first(6, 10), some = first(15, 40);
  let run = leavesAlone(topupRun(lot, some), (r) => VG.toggle(r, lot[0]));
  run = leavesAlone(run, (r) => VG.toggle(r, lot[0]));
  for (const v of some.slice(0, 4)) run = leavesAlone(run, (r) => VG.toggle(r, v));
  leavesAlone(run, VG.toContinue);
});
