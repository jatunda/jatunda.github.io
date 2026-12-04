// The quick check while working: unit tests plus only the e2e spec files the
// working-tree changes can affect. The full gate (npm test) still runs
// before every commit.
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync, spawnSync } = require("node:child_process");

const E2E_DIR = "_test/e2e/";
const isSpec = (name) => name.endsWith(".spec.js");

// Files no spec can see: notes and the tracker (Markdown is not served as a
// page in the tests), unit tests, and tools the browser never loads (the
// simulation, the QA tools, this file).
function seenByNoSpec(file) {
  return file.endsWith(".md")
    || file.startsWith(".scratch/")
    || file.startsWith("_test/unit/")
    || file.startsWith("_test/sim/")
    || file.startsWith("_test/qa/")
    || file === "_test/quick.js";
}

// The e2e files (names in _test/e2e) that a file there requires by a
// relative path ("./helpers", "../e2e/sizes.js", ...).
function localRequires(source) {
  const names = [];
  for (const m of source.matchAll(/require\(\s*["'](\.[^"']*)["']\s*\)/g)) {
    const file = path.posix.join(E2E_DIR, m[1]);
    if (!file.startsWith(E2E_DIR)) continue;
    const name = file.slice(E2E_DIR.length);
    names.push(name.endsWith(".js") ? name : `${name}.js`);
  }
  return names;
}

// changed: repo-relative paths. e2eSources: file name in _test/e2e -> its
// source. Returns { all: true } or { all: false, specs: [spec file names] }.
function affectedSpecs(changed, e2eSources) {
  const specs = new Set();
  for (const file of changed) {
    if (seenByNoSpec(file)) continue;
    // Anything else (the page, its scripts and styles, the test setup, a
    // file we do not know) may change what any spec sees.
    if (!file.startsWith(E2E_DIR)) return { all: true };
    const name = file.slice(E2E_DIR.length);
    if (isSpec(name)) {
      if (name in e2eSources) specs.add(name);
      continue;
    }
    // Walk up the imports: every file that requires a reached file is
    // reached too, so a spec reaches the change through any helper chain.
    const reached = new Set([name]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const [other, source] of Object.entries(e2eSources)) {
        if (!reached.has(other) && localRequires(source).some((dep) => reached.has(dep))) {
          reached.add(other);
          grew = true;
        }
      }
    }
    const reachedSpecs = [...reached].filter(isSpec);
    // No spec requires it: a spec may still read it some other way.
    if (reachedSpecs.length === 0) return { all: true };
    reachedSpecs.forEach((spec) => specs.add(spec));
  }
  return { all: false, specs: [...specs].sort() };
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

// npm run test:quick [-- ref]: compares the working tree with ref (HEAD by
// default), runs the unit tests, then the affected spec files, and prints
// how long each took.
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
  const e2eDir = path.join(__dirname, "e2e");
  const e2eSources = {};
  for (const name of fs.readdirSync(e2eDir)) {
    if (name.endsWith(".js")) e2eSources[name] = fs.readFileSync(path.join(e2eDir, name), "utf8");
  }
  const { all, specs } = affectedSpecs(changed, e2eSources);
  console.log(`Changed since ${ref}: ${changed.length ? changed.join(", ") : "nothing"}`);
  console.log(`E2E: ${all ? "every spec" : specs.length ? specs.join(", ") : "none affected"}`);

  const run = (label, command, args) => {
    const start = Date.now();
    const { status } = spawnSync(command, args, { cwd: __dirname, stdio: "inherit" });
    console.log(`${label}: ${status === 0 ? "passed" : "FAILED"} in ${((Date.now() - start) / 1000).toFixed(1)} s`);
    return status === 0;
  };
  const start = Date.now();
  let ok = run("Unit", process.execPath, ["--test", "unit/*.test.js"]);
  if (all || specs.length) {
    const playwright = path.join(__dirname, "node_modules", "@playwright", "test", "cli.js");
    // e2e/ in front, so a filter for layout.spec.js does not also match card-layout.spec.js.
    ok = run("E2E", process.execPath, [playwright, "test", "--trace", "off", ...(all ? [] : specs.map((s) => `e2e/${s}`))]) && ok;
  }
  console.log(`Quick check ${ok ? "passed" : "FAILED"} in ${((Date.now() - start) / 1000).toFixed(1)} s. Run the full gate (npm test) before committing.`);
  process.exitCode = ok ? 0 : 1;
}

if (require.main === module) main();

module.exports = { affectedSpecs, changedFiles };
