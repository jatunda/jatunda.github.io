// The quick check while working: unit tests plus the e2e specs most likely
// to see the working-tree changes, a fast first look. It may leave out a
// spec a change reaches in some roundabout way (a Drill's code that another
// Drill calls, say); the full gate (npm test) runs every spec before every
// commit and catches that. The rules, by changed file:
// - notes, the tracker, unit tests, tools the browser never loads (the
//   icon generator too: specs see the icons it writes, not it): no spec;
// - an e2e spec: itself; another e2e file: the specs that require it;
// - set_trainer/style.css, set_trainer.html: the specs that measure the
//   layout and look, and every axe test (colour, markup);
// - set_trainer/page.js, logic.js: the layout sweep and the specs that
//   name each Drill the changed parts name, or every Set Trainer spec if a
//   part names none;
// - another page, or a file pages load: the specs that open those pages;
// - anything else (the test setup, a file not known): every spec.
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync, spawnSync } = require("node:child_process");

const E2E_DIR = "_test/e2e/";
const isSpec = (name) => name.endsWith(".spec.js");

// Files no spec can see: notes and the tracker (Markdown is not served as a
// page in the tests), unit tests, and tools the browser never loads (the
// simulation, the QA tools, the icon generator, this file).
function seenByNoSpec(file) {
  return file.endsWith(".md")
    || file.startsWith(".scratch/")
    || file.startsWith("_test/unit/")
    || file.startsWith("_test/sim/")
    || file.startsWith("_test/qa/")
    || file === "_test/build-icons.js"
    || file === "_test/quick.js";
}

// The e2e files (paths relative to _test/e2e) that the file there named
// name requires by a path relative to its own folder ("./helpers",
// "../e2e/sizes.js", ...).
function localRequires(name, source) {
  const names = [];
  for (const m of source.matchAll(/require\(\s*["'](\.[^"']*)["']\s*\)/g)) {
    const file = path.posix.join(E2E_DIR, path.posix.dirname(name), m[1]);
    if (!file.startsWith(E2E_DIR)) continue;
    const dep = file.slice(E2E_DIR.length);
    names.push(dep.endsWith(".js") ? dep : `${dep}.js`);
  }
  return names;
}

// The specs that measure where things sit and how they look. Colour and
// markup are also checked by the axe tests, which most specs have one of.
const LOOK_SPECS = ["layout-sweep.spec.js", "layout.spec.js", "card-layout.spec.js", "given-tray.spec.js"];

// The e2e files that reach name through requires: every file that requires
// a reached file is reached too, so a spec reaches a change through any
// helper chain.
function requiredBy(name, e2eSources) {
  const reached = new Set([name]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const [other, source] of Object.entries(e2eSources)) {
      if (!reached.has(other) && localRequires(other, source).some((dep) => reached.has(dep))) {
        reached.add(other);
        grew = true;
      }
    }
  }
  return [...reached];
}

const SCRIPTS = ["set_trainer/page.js", "set_trainer/logic.js"];
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// A Drill's id or its name, in any case: "pair-up", "Pair Up".
const drillName = (id) => new RegExp(`\\b${id.split("-").map(escape).join("[- ]")}\\b`, "i");

// Whether text names the Drill: its id or name, or the name of its code
// (a word, in its own case: pairHint, not repairHint).
const names = (drill, text) => drillName(drill.id).test(text) || drill.words.some((w) => new RegExp(`\\b${escape(w)}\\b`).test(text));

// The e2e files a spec requires, directly or through another, and itself.
function requiresOf(spec, e2eSources) {
  const reached = new Set([spec]);
  for (const file of reached) for (const dep of localRequires(file, e2eSources[file] || "")) reached.add(dep);
  return [...reached];
}

const TRAINER_PAGE = "set_trainer.html";
// A page ("index.html").
const isPage = (file) => file.endsWith(".html");
// Whether a spec opens the page: it, or an e2e file it requires, names it.
const opens = (spec, page, e2eSources) => requiresOf(spec, e2eSources).some((f) => (e2eSources[f] || "").includes(page));

// The layout sweep plays every Drill (its states are in sweep-states.js).
const SWEEP = "layout-sweep.spec.js";

// Whether a spec plays the Drill: it names it itself (the helpers every
// spec requires talk of Drills too), or it is the layout sweep. The page
// opens on the default Drill, so a Set Trainer spec that names no Drill
// plays that one.
function plays(spec, drill, { drills, defaultDrill }, e2eSources) {
  if (spec === SWEEP) return true;
  const named = (d) => drillName(d.id).test(e2eSources[spec]);
  if (named(drill)) return true;
  return drill.id === defaultDrill && opens(spec, TRAINER_PAGE, e2eSources) && !drills.some(named);
}

// Which e2e specs the quick check runs, and why.
// changed: repo-relative paths. e2eSources: path in _test/e2e -> source.
// drills: each Drill's { id, words } (drillsOf), defaultDrill: the id the
// page opens on, hunks: script path -> the touched text of each changed
// part (touchedText), pages: each page at the top of the site -> source.
// Returns { all: true, why } (every spec, and the rule that chose that), or
// { all: false, specs, why, axe }: the spec files, why[spec] the rule that
// chose each, and axe, the rule that also runs the axe tests of every spec
// (null if none does).
function affectedSpecs(changed, e2eSources, { drills = [], defaultDrill = null, hunks = {}, pages = {} } = {}) {
  const allSpecs = Object.keys(e2eSources).filter(isSpec);
  const why = {};
  let axe = null;
  const add = (spec, reason) => (why[spec] ||= reason);
  const every = (reason) => ({ all: true, why: reason });
  for (const file of changed) {
    if (seenByNoSpec(file)) continue;

    if (file.startsWith(E2E_DIR)) {
      const name = file.slice(E2E_DIR.length);
      if (isSpec(name)) {
        // Not among the e2e files (deleted, or not read): play safe.
        if (!(name in e2eSources)) return every(`${file} is not among the e2e files read`);
        add(name, "changed");
        continue;
      }
      const reachedSpecs = requiredBy(name, e2eSources).filter(isSpec);
      // No spec requires it: a spec may still read it some other way.
      if (reachedSpecs.length === 0) return every(`no spec requires ${file}`);
      reachedSpecs.forEach((spec) => add(spec, `requires ${file}, directly or through another e2e file`));
      continue;
    }

    if (file === "set_trainer/style.css" || file === TRAINER_PAGE) {
      for (const spec of LOOK_SPECS) if (spec in e2eSources) add(spec, `${file} changes the look, which it measures`);
      axe ||= `${file} can change the colours and markup they check`;
      continue;
    }

    if (SCRIPTS.includes(file)) {
      const parts = hunks[file] || [];
      const touched = new Set();
      // A part in no one Drill (or no part known) may change any of them.
      let inNoDrill = parts.length === 0;
      for (const text of parts) {
        const inDrills = drills.filter((drill) => names(drill, text));
        if (inDrills.length === 0) inNoDrill = true;
        inDrills.forEach((drill) => touched.add(drill));
      }
      if (inNoDrill) {
        for (const spec of allSpecs.filter((spec) => opens(spec, TRAINER_PAGE, e2eSources)))
          add(spec, `${file} changes a part that names no Drill, and it opens ${TRAINER_PAGE}`);
        continue;
      }
      for (const drill of touched) {
        for (const spec of allSpecs.filter((spec) => plays(spec, drill, { drills, defaultDrill }, e2eSources)))
          add(spec, `${file} changes ${drill.id}, which it plays`);
      }
      continue;
    }

    // Another page, or a file the pages at the top of the site load (named
    // in quotes in their source): the specs that open those pages. A page
    // no spec opens may still be reached by a link, so play safe.
    const loaders = isPage(file) ? [file] : Object.keys(pages).filter((page) => pages[page].includes(`"${file}"`));
    for (const page of loaders) {
      const openers = allSpecs.filter((spec) => opens(spec, page, e2eSources));
      const loads = page === file ? "" : `, which loads ${file}`;
      if (openers.length === 0) return every(`no spec opens ${page}${loads}`);
      openers.forEach((spec) => add(spec, `opens ${page}${loads}`));
    }
    if (loaders.length > 0) continue;

    // Anything else (the test setup, a file we do not know) may change
    // what any spec sees.
    return every(`${file} is not a file the quick check maps to specs`);
  }
  return { all: false, specs: Object.keys(why).sort(), why, axe };
}

const indent = (line) => line.length - line.trimStart().length;

// The touched text of each changed part (hunk) of a file, from its
// git diff -U0 and its source after the change: the removed and added
// lines, after the lines that open the blocks around them (each line above
// that is indented less than everything below it, up to the top), so a
// change inside a function names the function.
function touchedText(diff, newSource) {
  const newLines = newSource.split("\n");
  const parts = [];
  let part = null;
  for (const line of diff.split("\n")) {
    const hunk = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/);
    if (hunk) {
      // The new lines start at line start; with none added, the change
      // sits after line start.
      const start = Number(hunk[1]);
      part = { above: hunk[2] === "0" ? start : start - 1, lines: [] };
      parts.push(part);
    } else if (part && /^[-+]/.test(line)) {
      part.lines.push(line.slice(1));
    }
  }
  return parts.map(({ above, lines }) => {
    let level = Math.min(...lines.filter((l) => l.trim()).map(indent));
    const openers = [];
    for (let i = above - 1; i >= 0 && level > 0; i--) {
      const line = newLines[i];
      if (line.trim() && indent(line) < level) {
        openers.unshift(line);
        level = indent(line);
      }
    }
    return [...openers, ...lines].join("\n");
  });
}

// The Drills of logic.js (its exports), as affectedSpecs takes them: each
// one's id, and the names of its code: the id in camelCase ("pairUp", which
// names its Puzzle generator) and its Hint ladder's ("pairHint").
function drillsOf(logic) {
  return logic.DRILLS.map((d) => ({ id: d.id, words: [d.id.replace(/-(\w)/g, (_, c) => c.toUpperCase()), d.hint.name] }));
}

// The arguments that make Playwright run what affectedSpecs chose.
function playwrightArgs(result) {
  if (result.all) return [];
  // Playwright tests --grep against "<project> <file> <describe titles>
  // <test title>" (the project has no name): the chosen files whole, and
  // every test whose title starts "axe:".
  if (result.axe) {
    const files = result.specs.map((spec) => `(^| )${escape(spec)} `);
    return ["--grep", [...files, " axe:"].join("|")];
  }
  // e2e/ in front, so a filter for layout.spec.js does not also match card-layout.spec.js.
  return result.specs.map((spec) => `e2e/${spec}`);
}

// Repo-relative paths that differ from ref in the working tree: committed
// since ref, staged, unstaged and new (untracked, not ignored) files. A move
// lists both names.
function changedFiles(checkout, ref) {
  const git = (...args) => execFileSync("git", args, { cwd: checkout, encoding: "utf8" });
  const lines = git("diff", "--name-only", "--no-renames", "-z", ref, "--")
    + git("ls-files", "--others", "--exclude-standard", "-z");
  return lines.split("\0").filter(Boolean);
}

// The .js files in the e2e folder and its subfolders (Playwright looks in
// them too): path relative to it, with "/" -> source.
function readE2e(dir) {
  const sources = {};
  for (const file of fs.readdirSync(dir, { recursive: true })) {
    if (file.endsWith(".js")) sources[file.split(path.sep).join("/")] = fs.readFileSync(path.join(dir, file), "utf8");
  }
  return sources;
}

// What affectedSpecs needs to know about the site, read from checkout:
// the Drills (from logic.js; none if it does not load, so a script change
// runs every Set Trainer spec), the touched text of each changed script,
// and the pages at the top of the site.
function siteContext(checkout, ref, changed) {
  const read = (file) => {
    try {
      return fs.readFileSync(path.join(checkout, file), "utf8");
    } catch {
      return "";
    }
  };
  let drills = [];
  let defaultDrill = null;
  try {
    const logic = require(path.join(checkout, "set_trainer", "logic.js"));
    drills = drillsOf(logic);
    defaultDrill = logic.DEFAULT_SETTINGS.drill;
  } catch {
    // Mid-edit, logic.js may not load: every script change then counts as
    // naming no Drill.
  }
  const hunks = {};
  for (const file of SCRIPTS.filter((f) => changed.includes(f))) {
    const diff = execFileSync("git", ["diff", "-U0", "--no-color", "--no-ext-diff", ref, "--", file], { cwd: checkout, encoding: "utf8" });
    hunks[file] = touchedText(diff, read(file));
  }
  const pages = {};
  for (const name of fs.readdirSync(checkout)) if (isPage(name)) pages[name] = read(name);
  return { drills, defaultDrill, hunks, pages };
}

// npm run test:quick [-- ref]: compares the working tree with ref (HEAD by
// default), runs the unit tests, then the affected spec files, and prints
// which rule chose each and how long each run took.
function main() {
  const checkout = path.resolve(__dirname, "..");
  const ref = process.argv[2] || "HEAD";
  let changed;
  try {
    changed = changedFiles(checkout, ref);
  } catch {
    console.error(`Cannot compare with ${JSON.stringify(ref)}: git could not read it (see above).`);
    process.exitCode = 1;
    return;
  }
  const result = affectedSpecs(changed, readE2e(path.join(__dirname, "e2e")), siteContext(checkout, ref, changed));
  console.log(`Changed since ${ref}: ${changed.length ? changed.join(", ") : "nothing"}`);
  if (result.all) console.log(`E2E: every spec (${result.why}).`);
  else if (result.specs.length === 0 && !result.axe) console.log("E2E: none affected.");
  else {
    console.log("E2E, each for the rule that chose it:");
    for (const spec of result.specs) console.log(`  ${spec}: ${result.why[spec]}`);
    if (result.axe) console.log(`  the axe tests of every spec: ${result.axe}`);
    console.log("The full gate (npm test) runs every spec, so it covers the rest.");
  }

  const run = (label, command, args) => {
    const start = Date.now();
    const { status } = spawnSync(command, args, { cwd: __dirname, stdio: "inherit" });
    console.log(`${label}: ${status === 0 ? "passed" : "FAILED"} in ${((Date.now() - start) / 1000).toFixed(1)} s`);
    return status === 0;
  };
  const start = Date.now();
  let ok = run("Unit", process.execPath, ["--test", "unit/*.test.js"]);
  if (result.all || result.specs.length || result.axe) {
    const playwright = path.join(__dirname, "node_modules", "@playwright", "test", "cli.js");
    ok = run("E2E", process.execPath, [playwright, "test", "--trace", "off", ...playwrightArgs(result)]) && ok;
  }
  console.log(`Quick check ${ok ? "passed" : "FAILED"} in ${((Date.now() - start) / 1000).toFixed(1)} s. Run the full gate (npm test) before committing.`);
  process.exitCode = ok ? 0 : 1;
}

if (require.main === module) main();

module.exports = { affectedSpecs, touchedText, drillsOf, playwrightArgs, changedFiles, readE2e };
