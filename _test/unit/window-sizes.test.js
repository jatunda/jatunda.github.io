// The page tests take their window sizes from one list, _test/e2e/sizes.js
// (each size with its reason), so layout work keeps testing the same
// sizes. A spec file that writes a size as numbers (setViewportSize({
// width: 375, ... }), test.use({ viewport: { width: 375, ... } }), or any
// { width: 375, height: 740 }) fails here.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const E2E = path.join(__dirname, "..", "e2e");
// A width or height given as a number in an object literal.
const BARE_SIZE = /\b(width|height)\s*:\s*\d/;

test("page tests take their window sizes from sizes.js, never as numbers", () => {
  const bare = [];
  for (const file of fs.readdirSync(E2E).filter((f) => f.endsWith(".spec.js")))
    fs.readFileSync(path.join(E2E, file), "utf8")
      .split("\n")
      .forEach((line, i) => {
        if (BARE_SIZE.test(line)) bare.push(`_test/e2e/${file}:${i + 1}: ${line.trim()}`);
      });
  assert.deepEqual(bare, [], "Window sizes come from _test/e2e/sizes.js (SIZES, or BOUNDARIES for an exact boundary or resize); add a size there with its reason, never inline:\n" + bare.join("\n"));
});

test("sizes.js gives every size a reason", () => {
  const { SIZES, BOUNDARIES } = require("../e2e/sizes");
  for (const [name, size] of Object.entries({ ...SIZES, ...BOUNDARIES })) {
    assert.ok(Number.isInteger(size.width) && Number.isInteger(size.height), `${name}: a width and a height`);
    assert.ok(typeof size.why === "string" && size.why.length > 10, `${name}: a one-line reason`);
  }
});
