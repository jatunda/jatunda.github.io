// A page test waits on a condition or steps page.clock, never a fixed
// time: a fixed wait (page.waitForTimeout) makes the suite slower and
// still passes on a slow machine only by luck. One that has to stay says
// why in a comment on its line. A spec or helper file under _test/e2e,
// or a subfolder of it, with a bare page.waitForTimeout fails here.
const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const E2E = path.join(__dirname, "..", "e2e");
const FIXED_WAIT = /\bwaitForTimeout\s*\(/;
// The call, then a // comment saying why.
const EXPLAINED = /\bwaitForTimeout\s*\(.*\/\/\s*\S/;

// Each line with a bare fixed wait in the .js files under dir, as
// "_test/e2e/<file>:<line>: <code>".
function bareWaits(dir) {
  const bare = [];
  for (const file of fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(".js")))
    fs.readFileSync(path.join(dir, file), "utf8")
      .split("\n")
      .forEach((line, i) => {
        if (FIXED_WAIT.test(line) && !EXPLAINED.test(line)) bare.push(`_test/e2e/${file.split(path.sep).join("/")}:${i + 1}: ${line.trim()}`);
      });
  return bare;
}

test("page tests wait on a condition or the page clock, never a bare fixed time", () => {
  const bare = bareWaits(E2E);
  assert.deepEqual(bare, [], "Wait on a condition (expect(...).toHaveText, expect.poll) or step the page's timers with page.clock (install it before page.goto, then runFor); a fixed wait that has to stay says why in a // comment on its line:\n" + bare.join("\n"));
});

const temps = [];
after(() => temps.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));

test("a bare fixed wait is found in a subfolder too, and an explained one is let through", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "e2e-"));
  temps.push(dir);
  fs.mkdirSync(path.join(dir, "drills"));
  fs.writeFileSync(path.join(dir, "a.spec.js"), "await page.waitForTimeout(50); // the browser has no event for this\n");
  fs.writeFileSync(path.join(dir, "drills", "b.spec.js"), "ok();\nawait page.waitForTimeout(500);\n");
  assert.deepEqual(bareWaits(dir), ["_test/e2e/drills/b.spec.js:2: await page.waitForTimeout(500);"]);
});
