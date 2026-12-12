// The Values game's glossary (values-game/CONTEXT.md) speaks the flow's
// words: the Sort, its Piles, the Pare-down or Top-up, Confirm, the Order
// and the Top 10. The old flow's words (Shortlist, Strong pass, Matchup,
// Top 3) are gone with it.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const GLOSSARY = fs.readFileSync(path.join(__dirname, "..", "..", "values-game", "CONTEXT.md"), "utf8");
// The terms the glossary defines: its "**Term**:" lines.
const defined = [...GLOSSARY.matchAll(/^\*\*(.+?)\*\*:$/gm)].map((m) => m[1]);

test("the glossary defines the new flow's words", () => {
  for (const term of ["Value", "Run", "Sort", "Pile", "Pare-down", "Top-up", "Confirm", "Order", "Top 10"]) assert.ok(defined.includes(term), `${term} is defined`);
});

test("the glossary no longer uses the old flow's words", () => {
  for (const word of ["Shortlist", "Strong pass", "Matchup", "Top 3"]) assert.ok(!GLOSSARY.includes(word), `${word} is gone`);
});
