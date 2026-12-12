// The saved Top 3 (values-game/logic.js), through its interface: a Top 3
// turns into stored text and back; stored text that is missing, malformed
// or the wrong shape reads as nothing saved (null).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const VG = require("../../values-game/logic.js");

test("a ranked Top 3 survives the round trip through stored text", () => {
  const top3 = { values: ["Wisdom", "Courage", "Family"], ranked: true };
  const text = VG.top3ToText(top3);
  assert.equal(typeof text, "string");
  assert.deepEqual(VG.top3FromText(text), top3);
});

test("an unranked Top 3 survives the round trip through stored text", () => {
  const top3 = { values: ["Peace", "Trust", "Fun"], ranked: false };
  assert.deepEqual(VG.top3FromText(VG.top3ToText(top3)), top3);
});

test("missing stored text reads as nothing saved", () => {
  assert.equal(VG.top3FromText(null), null);
  assert.equal(VG.top3FromText(undefined), null);
  assert.equal(VG.top3FromText(""), null);
});

test("malformed stored text reads as nothing saved", () => {
  for (const text of ["{", "not json", "{\"values\": [", "undefined"]) assert.equal(VG.top3FromText(text), null, text);
});

for (const text of [
  "null",
  "42",
  "\"Wisdom\"",
  "[\"Wisdom\", \"Courage\", \"Family\"]",
  JSON.stringify({ ranked: true }),
  JSON.stringify({ values: ["Wisdom", "Courage", "Family"] }),
  JSON.stringify({ values: ["Wisdom", "Courage", "Family"], ranked: "yes" }),
  JSON.stringify({ values: ["Wisdom", "Courage"], ranked: true }),
  JSON.stringify({ values: ["Wisdom", "Courage", "Family", "Peace"], ranked: true }),
  JSON.stringify({ values: "Wisdom,Courage,Family", ranked: true }),
  JSON.stringify({ values: "abc", ranked: true }),
  JSON.stringify({ values: ["Wisdom", "Courage", 3], ranked: true }),
  JSON.stringify({ values: ["Wisdom", "Courage", ""], ranked: true }),
  JSON.stringify({ values: ["Wisdom", "Wisdom", "Family"], ranked: true }),
  JSON.stringify({ values: ["Wisdom", "Courage", "Family", "Wisdom"], ranked: true }),
])
  test(`wrong-shaped stored text reads as nothing saved: ${text}`, () => {
    let read;
    assert.doesNotThrow(() => (read = VG.top3FromText(text)));
    assert.equal(read, null);
  });

test("stored text with more than a Top 3 reads as just the Top 3", () => {
  const text = JSON.stringify({ values: ["Wisdom", "Courage", "Family"], ranked: true, when: "yesterday" });
  assert.deepEqual(VG.top3FromText(text), { values: ["Wisdom", "Courage", "Family"], ranked: true });
});
