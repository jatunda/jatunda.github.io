// Which e2e spec files the quick check (quick.js) runs for a set of changed
// files. A spec the change can affect must never be left out.
const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { affectedSpecs, touchedText, drillsOf, playwrightArgs, changedFiles, readE2e } = require("../quick.js");

const temps = [];
after(() => temps.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));

// What the quick check runs: EVERY spec, or a list of spec files.
const EVERY = "every spec";
const isSpec = (file) => file.endsWith(".spec.js");
function chosen(changed, e2eSources, context) {
  const result = affectedSpecs(changed, e2eSources, context);
  return result.all ? EVERY : result.specs;
}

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
  assert.deepEqual(chosen(["_test/e2e/stats.spec.js"], E2E), ["stats.spec.js"]);
});

// A small e2e folder for the pages: the Set Trainer specs (the layout
// sweep plays every Drill through sweep-states.js), and the legacy pages.
const PAGES = {
  "helpers.js": "// Full Game decks\nmodule.exports = { chooseDrill };",
  "sweep-states.js": 'const LEVELLED = ["Find a Set", "Pair Up"]; page.goto("/set_trainer.html?seed=c1");',
  "layout-sweep.spec.js": 'require("./sweep-states"); require("./helpers");',
  "layout.spec.js": 'page.goto("/set_trainer.html?seed=l1"); chooseDrill(page, "Pair Up");',
  "card-layout.spec.js": 'page.goto("/set_trainer.html?seed=c1");',
  "given-tray.spec.js": 'page.goto("/set_trainer.html?seed=t1");',
  "pair-up.spec.js": 'require("./helpers"); page.goto(`/set_trainer.html?seed=${seed}`); chooseDrill(page, "pair-up");',
  "full-game.spec.js": 'page.goto("/set_trainer.html?seed=g3"); chooseDrill(page, "Full Game");',
  "stats.spec.js": 'page.goto("/set_trainer.html?seed=s1"); page.route("**/index.html");',
  "legacy-pages.spec.js": 'openPage(page, "/index.html"); openPage(page, "/dnd_tristana2.html");',
};
const TRAINER_SPECS = Object.keys(PAGES).filter((f) => isSpec(f) && f !== "legacy-pages.spec.js").sort();

// The look of the Set Trainer: where things sit, and colour and markup,
// which the axe tests check.
for (const file of ["set_trainer/style.css", "set_trainer.html"]) {
  test(`a change to ${file} runs the specs that measure the layout and look, and the axe tests`, () => {
    const result = affectedSpecs([file], PAGES);
    assert.deepEqual(result.specs, ["card-layout.spec.js", "given-tray.spec.js", "layout-sweep.spec.js", "layout.spec.js"]);
    assert.match(result.axe, new RegExp(file.replace(".", "\\.")));
  });
}

// The page's scripts. Each Drill as the quick check knows it (from
// logic.js's DRILLS): its id, and the names of its code.
const DRILLS = [
  { id: "pair-up", words: ["pairUp", "pairHint"] },
  { id: "find-a-set", words: ["findASet", "setHint"] },
  { id: "full-game", words: ["fullGame", "gameHint"] },
];
// The touched text of each changed part (hunk) of each script, as
// touchedText gives it.
const scripts = (hunks) => ({ drills: DRILLS, defaultDrill: "find-a-set", hunks });

for (const file of ["set_trainer/page.js", "set_trainer/logic.js"]) {
  test(`a change to ${file} in one Drill runs the specs that play that Drill`, () => {
    const context = scripts({ [file]: ['    "pair-up": { instructions: () => "Tap two cards." },'] });
    assert.deepEqual(chosen([file], PAGES, context), ["layout-sweep.spec.js", "layout.spec.js", "pair-up.spec.js"]);
  });
}

test("a Drill is also known by the names of its code", () => {
  const context = scripts({ "set_trainer/logic.js": ["  function pairHint(puzzle, hintsSoFar) {\n    return null;"] });
  assert.deepEqual(chosen(["set_trainer/logic.js"], PAGES, context), ["layout-sweep.spec.js", "layout.spec.js", "pair-up.spec.js"]);
});

test("a name of a Drill's code counts only as a whole word", () => {
  const context = scripts({ "set_trainer/page.js": ["  repairHint(puzzle);"] });
  assert.deepEqual(chosen(["set_trainer/page.js"], PAGES, context), TRAINER_SPECS);
});

test("a spec opens the Set Trainer through any chain of e2e files it requires", () => {
  const deeper = { ...PAGES, "deep.spec.js": 'require("./middle");', "middle.js": 'require("./sweep-states");' };
  const context = scripts({ "set_trainer/page.js": ["  say(text);"] });
  assert.ok(chosen(["set_trainer/page.js"], deeper, context).includes("deep.spec.js"));
});

// Every spec requires helpers.js, which talks of Full Game decks: only
// what a spec itself names counts.
test("a spec plays the Drills it names itself, not those its helpers name", () => {
  const context = scripts({ "set_trainer/page.js": ["  gameHint(puzzle);"] });
  assert.deepEqual(chosen(["set_trainer/page.js"], PAGES, context), ["full-game.spec.js", "layout-sweep.spec.js"]);
});

// The page opens on it, so a Set Trainer spec that names no Drill plays it.
test("a change in the default Drill also runs the Set Trainer specs that name no Drill", () => {
  const context = scripts({ "set_trainer/page.js": ["  setHint(puzzle);"] });
  assert.deepEqual(chosen(["set_trainer/page.js"], PAGES, context), ["card-layout.spec.js", "given-tray.spec.js", "layout-sweep.spec.js", "stats.spec.js"]);
});

test("a change in a part of a script that names no Drill runs every Set Trainer spec", () => {
  const context = scripts({ "set_trainer/page.js": ['    "pair-up": { instructions: () => "Tap two cards." },', "  function say(text) {\n    statusEl.textContent = text;"] });
  assert.deepEqual(chosen(["set_trainer/page.js"], PAGES, context), TRAINER_SPECS);
});

// E.g. a new or renamed script, which git shows as no change in a part.
test("a changed script with no changed part known runs every Set Trainer spec", () => {
  assert.deepEqual(chosen(["set_trainer/logic.js"], PAGES, scripts({})), TRAINER_SPECS);
});

// The pages at the top of the site: file name -> source.
const SITE = {
  "index.html": '<link href="stylesheets/stylesheet.css"><link rel="icon" href="favicon.ico">',
  "dnd_tristana2.html": '<link href="stylesheets/stylesheet.css"><script src="javascripts/dnd_tristana2.js"></script>',
  "set_trainer.html": '<link rel="icon" href="favicon.ico"><link href="set_trainer/style.css">',
  "test.html": '<link href="stylesheets/general.css">',
};

// The other pages at the top of the site.
test("a change to another page runs the specs that open it", () => {
  assert.deepEqual(chosen(["dnd_tristana2.html"], PAGES), ["legacy-pages.spec.js"]);
  assert.deepEqual(chosen(["index.html"], PAGES), ["legacy-pages.spec.js", "stats.spec.js"]);
});

// A spec may still reach it, by a link from another page.
test("a change to a page no spec opens runs every spec", () => {
  assert.equal(chosen(["test.html"], PAGES), EVERY);
  assert.equal(chosen(["stylesheets/general.css"], PAGES, { pages: SITE }), EVERY);
});

test("a change to a file a page loads runs the specs that open the pages that load it", () => {
  assert.deepEqual(chosen(["javascripts/dnd_tristana2.js"], PAGES, { pages: SITE }), ["legacy-pages.spec.js"]);
  assert.deepEqual(chosen(["stylesheets/stylesheet.css"], PAGES, { pages: SITE }), ["legacy-pages.spec.js", "stats.spec.js"]);
  assert.deepEqual(chosen(["favicon.ico"], PAGES, { pages: SITE }), Object.keys(PAGES).filter(isSpec).sort());
});

test("a changed helper runs every spec that imports it", () => {
  assert.deepEqual(chosen(["_test/e2e/helpers.js"], E2E), ["keys.spec.js", "stats.spec.js"]);
});

test("a changed module runs the specs that import it through another module", () => {
  assert.deepEqual(chosen(["_test/e2e/sizes.js"], E2E), ["keys.spec.js", "layout.spec.js", "stats.spec.js"]);
});

test("a chain of imports is followed whatever order the files come in", () => {
  const chain = {
    "top.spec.js": 'require("./middle");',
    "middle.js": 'require("./lower");',
    "lower.js": 'require("./base");',
    "base.js": "",
  };
  assert.deepEqual(chosen(["_test/e2e/base.js"], chain), ["top.spec.js"]);
});

test("an import is found however its relative path is written", () => {
  const ways = {
    "a.spec.js": "require('../e2e/helpers')",
    "b.spec.js": 'require( "./sub/../helpers.js" )',
    "helpers.js": "",
  };
  assert.deepEqual(chosen(["_test/e2e/helpers.js"], ways), ["a.spec.js", "b.spec.js"]);
});

test("a spec in a subfolder reaches a helper by a path from its own folder", () => {
  const nested = {
    "drills/x.spec.js": 'require("../helpers")',
    "drills/y.spec.js": 'require("./helpers")',
    "drills/helpers.js": "",
    "helpers.js": "",
  };
  assert.deepEqual(chosen(["_test/e2e/helpers.js"], nested), ["drills/x.spec.js"]);
});

test("a file outside the e2e folder is not taken for an e2e file of a similar name", () => {
  const near = {
    "a.spec.js": 'require("./helpers")',
    "b.spec.js": 'require("../xxxxhelpers")',
    "helpers.js": "",
  };
  assert.deepEqual(chosen(["_test/e2e/helpers.js"], near), ["a.spec.js"]);
});

test("a spec-named file outside the e2e folder runs every spec", () => {
  assert.equal(chosen(["set_trainer/stats.spec.js"], E2E), EVERY);
});

// A spec could read it some other way (fs, a fixture), so play safe.
test("a changed e2e file that no spec requires runs every spec", () => {
  assert.equal(chosen(["_test/e2e/fixture.json"], E2E), EVERY);
});

// Notes, the tracker, unit tests and tools that the browser never loads.
for (const file of ["CLAUDE.md", "docs/agents/domain.md", ".scratch/test-speed/spec.md", ".scratch/test-speed/notes.txt", "_test/unit/logic.test.js", "_test/sim/no-set-rate.js", "_test/quick.js", "_test/build-icons.js", "_test/qa/compare.js", "_test/qa/README.md"]) {
  test(`a change to ${file} runs no spec`, () => {
    assert.deepEqual(chosen([file], E2E), []);
  });
}

test("several changed files run every spec any of them affects", () => {
  assert.deepEqual(chosen(["CLAUDE.md", "_test/e2e/layout.spec.js", "_test/e2e/stats.spec.js"], E2E), ["layout.spec.js", "stats.spec.js"]);
});

// Deleted, or missed when the e2e folder was read: either way the run
// cannot tell what else it covered.
test("a changed spec file that is not among the e2e files runs every spec", () => {
  assert.equal(chosen(["_test/e2e/gone.spec.js"], E2E), EVERY);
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

// Playwright finds specs in subfolders of the e2e folder too.
test("the e2e files are read from every subfolder, by their path from the e2e folder", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "e2e-"));
  temps.push(dir);
  write(dir, "a.spec.js", "a");
  write(dir, "drills/b.spec.js", "b");
  write(dir, "drills/deep/helpers.js", "h");
  write(dir, "notes.md", "n");
  assert.deepEqual(readE2e(dir), { "a.spec.js": "a", "drills/b.spec.js": "b", "drills/deep/helpers.js": "h" });
});

// A script as git diff -U0 shows a change to it, and the script after it.
const SCRIPT = [
  "(function () {",
  "  const DRILLS = [];",
  "",
  "  function pairHint(puzzle) {",
  "    if (puzzle) {",
  "      return 1;",
  "    }",
  "  }",
  "})();",
].join("\n");

test("the touched text of a change is its lines, after the lines that open the blocks around it", () => {
  const diff = "diff --git a/s.js b/s.js\n--- a/s.js\n+++ b/s.js\n@@ -6 +6 @@ function x\n-      return 0;\n+      return 1;\n";
  assert.deepEqual(touchedText(diff, SCRIPT), ["(function () {\n  function pairHint(puzzle) {\n    if (puzzle) {\n      return 0;\n      return 1;"]);
});

test("a part that only removes lines is placed after the line it follows, and each part has its own text", () => {
  const after = SCRIPT.replace("      return 1;\n", "").replace("DRILLS = [];", "DRILLS = [1];");
  const diff = "@@ -2 +2 @@\n-  const DRILLS = [];\n+  const DRILLS = [1];\n@@ -6 +5,0 @@\n-      return 1;\n";
  assert.deepEqual(touchedText(diff, after), [
    "(function () {\n  const DRILLS = [];\n  const DRILLS = [1];",
    "(function () {\n  function pairHint(puzzle) {\n    if (puzzle) {\n      return 1;",
  ]);
});

// The quick check takes the Drills from the page's own logic.js.
test("each Drill is known by its id and the names of its code in logic.js", () => {
  const drills = drillsOf(require("../../set_trainer/logic.js"));
  assert.deepEqual(drills.map((d) => d.id), ["complete-the-card", "pick-the-completer", "pair-up", "find-a-set", "set-or-no-set", "full-game"]);
  assert.deepEqual(drills.find((d) => d.id === "pair-up").words, ["pairUp", "pairHint"]);
  assert.deepEqual(drills.find((d) => d.id === "full-game").words, ["fullGame", "gameHint"]);
});

// Playwright tests a --grep pattern against "<project> <file> <describe
// titles> <test title>"; the project has no name.
const grepOf = (args) => new RegExp(args[args.indexOf("--grep") + 1]);

test("the Playwright arguments: every spec, or the chosen spec files", () => {
  assert.deepEqual(playwrightArgs({ all: true, why: "x" }), []);
  // e2e/ in front, so a filter for layout.spec.js does not also match card-layout.spec.js.
  assert.deepEqual(playwrightArgs({ all: false, specs: ["layout.spec.js", "drills/pair-up.spec.js"], why: {}, axe: null }), ["e2e/layout.spec.js", "e2e/drills/pair-up.spec.js"]);
});

test("with the axe tests, the Playwright arguments pick the chosen spec files and every axe test", () => {
  const grep = grepOf(playwrightArgs({ all: false, specs: ["layout.spec.js", "drills/pair-up.spec.js"], why: {}, axe: "style.css" }));
  for (const title of [" layout.spec.js phone tabs fit", " drills/pair-up.spec.js Pair Up is dealt", " stats.spec.js axe: no serious or critical violations", " auto-advance.spec.js fill axe: Next stays readable"])
    assert.match(title, grep);
  for (const title of [" card-layout.spec.js phone tabs fit", " stats.spec.js the axes of a chart", " pair-up.spec.js Pair Up is dealt"])
    assert.doesNotMatch(title, grep);
});

test("a blank line in a change does not hide the blocks around it", () => {
  const diff = "@@ -6 +6,2 @@\n-      return 0;\n+\n+      return 1;\n";
  assert.deepEqual(touchedText(diff, SCRIPT.replace("      return 1;", "\n      return 1;")), ["(function () {\n  function pairHint(puzzle) {\n    if (puzzle) {\n      return 0;\n\n      return 1;"]);
});
