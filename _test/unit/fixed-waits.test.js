// A page test waits on a condition or steps page.clock, never a fixed
// time: a fixed wait (page.waitForTimeout) makes the suite slower and
// still passes on a slow machine only by luck. One that has to stay says
// why in a comment on its line. A spec or helper file under _test/e2e with
// a bare page.waitForTimeout fails here.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const E2E = path.join(__dirname, "..", "e2e");
const FIXED_WAIT = /\bwaitForTimeout\s*\(/;
// The call, then a // comment saying why.
const EXPLAINED = /\bwaitForTimeout\s*\(.*\/\/\s*\S/;

test("page tests wait on a condition or the page clock, never a bare fixed time", () => {
  const bare = [];
  for (const file of fs.readdirSync(E2E).filter((f) => f.endsWith(".js")))
    fs.readFileSync(path.join(E2E, file), "utf8")
      .split("\n")
      .forEach((line, i) => {
        if (FIXED_WAIT.test(line) && !EXPLAINED.test(line)) bare.push(`_test/e2e/${file}:${i + 1}: ${line.trim()}`);
      });
  assert.deepEqual(bare, [], "Wait on a condition (expect(...).toHaveText, expect.poll) or step the page's timers with page.clock (install it before page.goto, then runFor); a fixed wait that has to stay says why in a // comment on its line:\n" + bare.join("\n"));
});
