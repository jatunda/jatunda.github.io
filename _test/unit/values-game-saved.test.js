// The saved Top 10 (values-game/logic.js), through its interface: a Top 10
// turns into stored text and back; stored text that is missing, broken or
// not exactly 10 different Values reads as nothing saved (null).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const VG = require("../../values-game/logic.js");

const TOP10 = ["Family", "Honesty", "Love", "Health", "Kindness", "Integrity", "Growth", "Compassion", "Humor", "Curiosity"];

test("a Top 10 survives the round trip through stored text, in its order", () => {
  const text = VG.top10ToText(TOP10);
  assert.equal(typeof text, "string");
  assert.deepEqual(VG.top10FromText(text), TOP10);
});

// Reading text never throws: what isn't a Top 10 reads as null.
function assertNothingSaved(text) {
  let read;
  assert.doesNotThrow(() => (read = VG.top10FromText(text)), String(text));
  assert.equal(read, null, String(text));
}

test("missing stored text reads as nothing saved", () => {
  for (const text of [null, undefined, ""]) assertNothingSaved(text);
});

test("broken stored text reads as nothing saved", () => {
  for (const text of ["[", "not json", "[\"Family\", \"Honesty\"", "undefined"]) assertNothingSaved(text);
});

test("an old saved Top 3 reads as nothing saved", () => {
  assertNothingSaved(JSON.stringify({ values: ["Wisdom", "Courage", "Family"], ranked: true }));
});

for (const top of [TOP10.slice(0, 9), TOP10.concat("Wisdom"), TOP10.slice(0, 3)])
  test(`a list of ${top.length} Values, not 10, reads as nothing saved`, () => assertNothingSaved(JSON.stringify(top)));

test("a list of 10 with a Value twice reads as nothing saved", () => {
  assertNothingSaved(JSON.stringify(TOP10.slice(0, 9).concat("Family")));
});

test("a list of 11 that holds 10 different Values, one twice, reads as nothing saved", () => {
  assertNothingSaved(JSON.stringify(TOP10.concat("Family")));
});

for (const odd of [3, "", null, ["Family"]])
  test(`a list of 10 holding ${JSON.stringify(odd)}, not a Value, reads as nothing saved`, () => assertNothingSaved(JSON.stringify(TOP10.slice(0, 9).concat([odd]))));

for (const text of ["null", "42", JSON.stringify("abcdefghij"), JSON.stringify(Object.assign({}, TOP10))])
  test(`stored text that isn't a list (${text}) reads as nothing saved`, () => assertNothingSaved(text));
