// The page tests take their window sizes from one list, _test/e2e/sizes.js
// (each size with its reason), so layout work keeps testing the same
// sizes. A spec file that writes a size as numbers (setViewportSize({
// width: 375, ... }), test.use({ viewport: { width: 375, ... } }), or any
// { width: 375, height: 740 }) fails here. A size that isn't a window's
// (a button's or a card's) says so with a `not a window:` comment on its
// line or the line above.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const E2E = path.join(__dirname, "..", "e2e");
// A width or height given as a number in an object literal.
const BARE_SIZE = /\b(width|height)\s*:\s*\d/;
const NOT_A_WINDOW = /not a window:/;

// Lines (as "file:line: text") that write a size as numbers, unless marked
// as not a window's.
function bareSizes(files) {
  const bare = [];
  for (const [file, text] of files) {
    const lines = text.split("\n");
    lines.forEach((line, i) => {
      if (BARE_SIZE.test(line) && !NOT_A_WINDOW.test(lines.slice(Math.max(0, i - 1), i + 1).join("\n"))) bare.push(`${file}:${i + 1}: ${line.trim()}`);
    });
  }
  return bare;
}

test("page tests take their window sizes from sizes.js, never as numbers", () => {
  const files = fs.readdirSync(E2E).filter((f) => f.endsWith(".spec.js")).map((f) => [`_test/e2e/${f}`, fs.readFileSync(path.join(E2E, f), "utf8")]);
  const bare = bareSizes(files);
  assert.deepEqual(bare, [], "Window sizes come from _test/e2e/sizes.js (SIZES, or BOUNDARIES for an exact boundary or resize); add a size there with its reason, never inline. A button's or card's size is fine: mark it with a `// not a window: <what it is>` comment:\n" + bare.join("\n"));
});

test("the check finds a window size, and passes one marked as not a window's", () => {
  assert.equal(bareSizes([["a", "await page.setViewportSize({ width: 375, height: 740 });"]]).length, 1);
  assert.equal(bareSizes([["a", "const FINE_MIN = { width: 160, height: 50 }; // not a window: Next's least size"]]).length, 0);
  assert.equal(bareSizes([["a", "// not a window: Next's least size\nconst FINE_MIN = { width: 160, height: 50 };"]]).length, 0);
});

test("sizes.js gives every size a reason", () => {
  const { SIZES, BOUNDARIES } = require("../e2e/sizes");
  for (const [name, size] of Object.entries({ ...SIZES, ...BOUNDARIES })) {
    assert.ok(Number.isInteger(size.width) && Number.isInteger(size.height), `${name}: a width and a height`);
    assert.ok(typeof size.why === "string" && size.why.length > 10, `${name}: a one-line reason`);
  }
});
