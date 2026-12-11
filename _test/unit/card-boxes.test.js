// A Spread card's box is read once the cards have landed: a Full Game deal
// slides new cards in from the deck, so a box read mid-deal is on its way
// there, not where the layout put it (four flaky or broken tests in Set
// Trainer polish 2). A test reads one after `await dealDone(page)` (helpers.js),
// within the 6 lines above the read; a test that means to see cards move
// says why with a `boxes-mid-deal:` comment there instead.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const E2E = path.join(__dirname, "..", "e2e");
const READS_BOX = /getBoundingClientRect|boundingBox\(/;
const SPREAD_CARD = /#spread|spreadCards\(/;
const SETTLED = /dealDone\(|boxes-mid-deal:/;

// Lines (as "file:line: text") that read a Spread card's box with no
// dealDone or boxes-mid-deal note in the 6 lines above.
function unsettledReads(files) {
  const bad = [];
  for (const [file, text] of files) {
    const lines = text.split("\n");
    lines.forEach((line, i) => {
      if (!READS_BOX.test(line) || !SPREAD_CARD.test(lines.slice(Math.max(0, i - 1), i + 1).join("\n"))) return;
      if (!SETTLED.test(lines.slice(Math.max(0, i - 6), i + 1).join("\n"))) bad.push(`${file}:${i + 1}: ${line.trim()}`);
    });
  }
  return bad;
}

test("page tests read a Spread card's box only once the deal has landed", () => {
  const files = fs.readdirSync(E2E).filter((f) => f.endsWith(".js")).map((f) => [`_test/e2e/${f}`, fs.readFileSync(path.join(E2E, f), "utf8")]);
  assert.deepEqual(unsettledReads(files), [], "await dealDone(page) before reading a Spread card's box, or say why with a boxes-mid-deal: comment");
});

test("the check finds a bare read, and passes one after dealDone or with a note", () => {
  const bare = 'const r = await page.evaluate(() => document.querySelector("#spread .card").getBoundingClientRect());';
  assert.equal(unsettledReads([["a", bare]]).length, 1);
  assert.equal(unsettledReads([["a", "const cards = [...document.querySelectorAll(\"#spread .card\")];\nfor (const c of cards) c.getBoundingClientRect();"]]).length, 1);
  assert.equal(unsettledReads([["a", `await dealDone(page);\n${bare}`]]).length, 0);
  assert.equal(unsettledReads([["a", `// boxes-mid-deal: watches the deal.\n${bare}`]]).length, 0);
  assert.equal(unsettledReads([["a", 'const b = await page.locator("#toast").boundingBox();']]).length, 0);
});
