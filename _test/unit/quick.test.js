// Which e2e spec files the quick check (quick.js) runs for a set of changed
// files. A spec the change can affect must never be left out.
const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { affectedSpecs, changedFiles } = require("../quick.js");

const temps = [];
after(() => temps.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));

// A small e2e folder: two specs share helpers, which uses sizes.
const E2E = {
  "helpers.js": 'const { SIZES } = require("./sizes");',
  "sizes.js": "module.exports = {};",
  "stats.spec.js": 'const { checkAxe } = require("./helpers");',
  "keys.spec.js": 'const {\n  cardKey,\n} = require("./helpers.js");',
  "layout.spec.js": 'const { SIZES } = require("./sizes");',
  "legacy-pages.spec.js": 'const fs = require("node:fs");',
};

test("a changed spec file runs only that spec", () => {
  assert.deepEqual(affectedSpecs(["_test/e2e/stats.spec.js"], E2E), { all: false, specs: ["stats.spec.js"] });
});

// The page loads these; no spec imports them, so any spec may see the change.
for (const file of ["set_trainer/page.js", "set_trainer/logic.js", "set_trainer/style.css", "set_trainer.html"]) {
  test(`a change to ${file} runs every spec`, () => {
    assert.deepEqual(affectedSpecs([file], E2E), { all: true });
  });
}

test("a changed helper runs every spec that imports it", () => {
  assert.deepEqual(affectedSpecs(["_test/e2e/helpers.js"], E2E), { all: false, specs: ["keys.spec.js", "stats.spec.js"] });
});

test("a changed module runs the specs that import it through another module", () => {
  assert.deepEqual(affectedSpecs(["_test/e2e/sizes.js"], E2E), { all: false, specs: ["keys.spec.js", "layout.spec.js", "stats.spec.js"] });
});

test("a chain of imports is followed whatever order the files come in", () => {
  const chain = {
    "top.spec.js": 'require("./middle");',
    "middle.js": 'require("./lower");',
    "lower.js": 'require("./base");',
    "base.js": "",
  };
  assert.deepEqual(affectedSpecs(["_test/e2e/base.js"], chain), { all: false, specs: ["top.spec.js"] });
});

// A spec could read it some other way (fs, a fixture), so play safe.
test("an import is found however its relative path is written", () => {
  const ways = {
    "a.spec.js": "require('../e2e/helpers')",
    "b.spec.js": 'require( "./sub/../helpers.js" )',
    "helpers.js": "",
  };
  assert.deepEqual(affectedSpecs(["_test/e2e/helpers.js"], ways), { all: false, specs: ["a.spec.js", "b.spec.js"] });
});

test("a file outside the e2e folder is not taken for an e2e file of a similar name", () => {
  const near = {
    "a.spec.js": 'require("./helpers")',
    "b.spec.js": 'require("../xxxxhelpers")',
    "helpers.js": "",
  };
  assert.deepEqual(affectedSpecs(["_test/e2e/helpers.js"], near), { all: false, specs: ["a.spec.js"] });
});

test("a spec-named file outside the e2e folder runs every spec", () => {
  assert.deepEqual(affectedSpecs(["set_trainer/stats.spec.js"], E2E), { all: true });
});

test("a changed e2e file that no spec requires runs every spec", () => {
  assert.deepEqual(affectedSpecs(["_test/e2e/fixture.json"], E2E), { all: true });
});

// Notes, the tracker, unit tests and tools that the browser never loads.
for (const file of ["CLAUDE.md", "docs/agents/domain.md", ".scratch/test-speed/spec.md", ".scratch/test-speed/notes.txt", "_test/unit/logic.test.js", "_test/sim/no-set-rate.js", "_test/quick.js", "_test/qa/compare.js", "_test/qa/README.md"]) {
  test(`a change to ${file} runs no spec`, () => {
    assert.deepEqual(affectedSpecs([file], E2E), { all: false, specs: [] });
  });
}

test("several changed files run every spec any of them affects", () => {
  assert.deepEqual(affectedSpecs(["CLAUDE.md", "_test/e2e/layout.spec.js", "_test/e2e/stats.spec.js"], E2E), { all: false, specs: ["layout.spec.js", "stats.spec.js"] });
});

test("a deleted spec file is not run", () => {
  assert.deepEqual(affectedSpecs(["_test/e2e/gone.spec.js"], E2E), { all: false, specs: [] });
});

// A git checkout with one commit holding the given files.
function makeRepo(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "quick-"));
  temps.push(dir);
  const git = (...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd: dir });
  git("init", "-q");
  for (const [file, text] of Object.entries(files)) write(dir, file, text);
  git("add", "-A");
  git("commit", "-q", "-m", "base");
  return { dir, git };
}
function write(dir, file, text) {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), text);
}

test("the changed files are the staged, unstaged and new files, and both names of a move", () => {
  const { dir, git } = makeRepo({ ".gitignore": "out/\n", "a.js": "a", "b.js": "b", "c.js": "c", "d.js": "d", "same.js": "s" });
  write(dir, "out/report.html", "ignored");
  write(dir, "a.js", "a2");
  write(dir, "b.js", "b2");
  git("add", "b.js");
  write(dir, "sub/new.js", "n");
  git("mv", "c.js", "moved.js");
  fs.rmSync(path.join(dir, "d.js"));
  assert.deepEqual(changedFiles(dir, "HEAD").sort(), ["a.js", "b.js", "c.js", "d.js", "moved.js", "sub/new.js"]);
});

test("with a ref, the changed files include what was committed since it", () => {
  const { dir, git } = makeRepo({ "a.js": "a", "b.js": "b" });
  write(dir, "a.js", "a2");
  git("commit", "-q", "-am", "next");
  write(dir, "b.js", "b2");
  assert.deepEqual(changedFiles(dir, "HEAD~1").sort(), ["a.js", "b.js"]);
  assert.deepEqual(changedFiles(dir, "HEAD"), ["b.js"]);
});
