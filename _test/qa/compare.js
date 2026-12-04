// QA tool: takes screens.js's screenshots of a base ref and of this
// checkout (its working tree, uncommitted changes too) and reports the
// pixels that differ. The base is checked out in a temporary git worktree;
// the worktree and both servers are gone when it ends, even on an error or
// Ctrl-C. See README.md.
//   node compare.js --base <ref> [--sizes <group or names>] [--only <state>] [--out <dir>] [--tolerance <0-255>]
// Exit code 0: no differences; 1: differences; 2: the tool failed.
"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { sizesFor, comparePngs } = require("./lib.js");
const { CHECKOUT, serve, playStates, screenshotState, runTool } = require("./run.js");

const git = (...args) => execFileSync("git", args, { cwd: CHECKOUT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

// Every .png under dir, as paths relative to it.
function pngs(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(".png")).sort();
}

// A pixel differs when a colour channel moves by more than this: the same
// code can draw an anti-aliased edge up to about 4 levels apart from one
// run to the next, while a moved or resized edge changes it by far more.
const TOLERANCE = "8";

runTool({ base: null, sizes: "sweep", only: "", out: "", tolerance: TOLERANCE }, async ({ base, sizes, only, out, tolerance }) => {
  const list = sizesFor(sizes);
  if (!/^\d+$/.test(tolerance) || Number(tolerance) > 255) throw new Error(`--tolerance ${tolerance}: use a whole number from 0 to 255.`);
  let commit;
  try {
    commit = git("rev-parse", "--verify", "--end-of-options", `${base}^{commit}`);
  } catch {
    throw new Error(`git cannot find the commit ${JSON.stringify(base)} in ${CHECKOUT}.`);
  }
  // A folder made here is removed if the tool fails or is stopped (nothing
  // has named it yet); one named by --out is kept.
  const madeOut = !out;
  out = out || fs.mkdtempSync(path.join(os.tmpdir(), "qa-compare-"));
  // Screenshots of an earlier run in out would read as this run's.
  for (const side of ["base", "new"]) fs.rmSync(path.join(out, side), { recursive: true, force: true });
  const tree = fs.mkdtempSync(path.join(os.tmpdir(), "qa-base-"));
  // Each thing is listed for cleanUp as soon as it starts to exist, so a
  // failure or a Ctrl-C at any moment removes it.
  let worktree = false;
  let finished = false;
  let cleaned = false;
  // Synchronous, so a Ctrl-C finishes it before anything else can end the
  // process (Playwright's own Ctrl-C handler exits once its browser closes).
  const cleanUp = () => {
    if (cleaned) return;
    cleaned = true;
    if (worktree) {
      // The node_modules link first, so nothing can follow it.
      fs.rmSync(path.join(tree, "_test", "node_modules"), { force: true });
      // Twice --force: git stopped while adding the worktree leaves it
      // locked. It fails when git was stopped before registering it.
      try {
        git("worktree", "remove", "--force", "--force", tree);
      } catch {}
    }
    fs.rmSync(tree, { recursive: true, force: true });
    if (madeOut && !finished) fs.rmSync(out, { recursive: true, force: true });
  };
  // Ctrl-C still removes the worktree and the folders. The servers are in
  // this process, so they end with it.
  const onSignal = () => {
    cleanUp();
    process.exit(130);
  };
  process.once("SIGINT", onSignal);
  process.once("SIGTERM", onSignal);
  const servers = [];
  let report;
  try {
    worktree = true;
    git("worktree", "add", "--detach", tree, commit);
    // The base runs this checkout's tools; its page needs only the shared
    // test install (vendored Bootstrap and jQuery for the legacy pages).
    fs.symlinkSync(path.join(CHECKOUT, "_test", "node_modules"), path.join(tree, "_test", "node_modules"));
    for (const checkout of [tree, CHECKOUT]) servers.push(await serve(checkout));
    const sides = [
      { side: "base", baseURL: servers[0].baseURL },
      { side: "new", baseURL: servers[1].baseURL },
    ];
    const jobs = list.flatMap((size) => sides.map((s) => ({ ...s, size })));
    const { errors } = await playStates(jobs, {
      only,
      still: true,
      onState: async (job, state) => {
        await screenshotState(state.page, path.join(out, job.side), job.size, state);
      },
    });
    jobs.forEach((job, i) => errors[i].forEach((e) => console.error(`Page error (${job.side}): ${e}`)));
    report = { same: 0, differ: [] };
    const files = [...new Set([...pngs(path.join(out, "base")), ...pngs(path.join(out, "new"))])].sort();
    for (const file of files) {
      const [a, b] = ["base", "new"].map((side) => path.join(out, side, file));
      if (!fs.existsSync(a) || !fs.existsSync(b)) {
        report.differ.push(`${file}: only in ${fs.existsSync(a) ? "base" : "new"} (the page scrolls in one, not the other)`);
        continue;
      }
      const diff = comparePngs(fs.readFileSync(a), fs.readFileSync(b), { tolerance: Number(tolerance) });
      if (diff.sizes) report.differ.push(`${file}: ${diff.sizes[0]} in base, ${diff.sizes[1]} in new`);
      else if (diff.pixels) {
        const { left, top, right, bottom } = diff.box;
        report.differ.push(`${file}: ${diff.pixels} pixels differ, within x ${left}-${right - 1}, y ${top}-${bottom - 1}`);
      } else report.same++;
    }
    finished = true;
  } finally {
    for (const server of servers) await server.stop();
    cleanUp();
    process.off("SIGINT", onSignal);
    process.off("SIGTERM", onSignal);
  }
  console.log(`Base ${base} (${commit.slice(0, 7)}) against this checkout's working tree, ${list.length} sizes, tolerance ${tolerance}: ${report.same} screenshots the same, ${report.differ.length} differ.`);
  for (const line of report.differ) console.log(`  ${line}`);
  console.log(`Screenshots in ${out}/base and ${out}/new.`);
  process.exitCode = report.differ.length ? 1 : 0;
});
