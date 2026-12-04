// What the QA tools share: serving a checkout, playing the layout sweep's
// states (_test/e2e/sweep-states.js) at each window size, and taking their
// screenshots. The pure parts are in lib.js.
"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { chromium } = require("@playwright/test");
const { portFor, checkServer } = require("../server.js");
const { STATES, openSweepPage, playState } = require("../e2e/sweep-states.js");
const { VERY_SHORT, label } = require("../e2e/sizes.js");
const { parseArgs } = require("./lib.js");

const CHECKOUT = path.resolve(__dirname, "..", "..");

// Serves checkout (this one by default) on its own port (server.js
// portFor; PORT overrides it for this checkout only). Reuses a server
// already there if it serves this checkout (an e2e run's, say), else starts
// one with start-server.js. Returns { baseURL, stop }; stop() stops only a
// server this started.
async function serve(checkout = CHECKOUT) {
  const env = checkout === CHECKOUT ? process.env : {};
  const fromEnv = checkout === CHECKOUT && Boolean(process.env.PORT);
  const port = portFor(checkout, env);
  const baseURL = `http://127.0.0.1:${port}`;
  const answers = async () => {
    try {
      return (await fetch(`${baseURL}/index.html`, { signal: AbortSignal.timeout(1000) })).ok;
    } catch {
      return false;
    }
  };
  if (await answers()) {
    await checkServer(baseURL, checkout, { fromEnv });
    return { baseURL, stop: async () => {} };
  }
  const child = spawn(process.execPath, ["--no-deprecation", path.join(__dirname, "..", "start-server.js"), String(port), checkout], { stdio: ["ignore", "ignore", "inherit"] });
  const exited = new Promise((resolve) => child.once("exit", resolve));
  const stop = async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await exited;
  };
  try {
    for (const start = Date.now(); !(await answers()); await new Promise((r) => setTimeout(r, 50))) {
      if (child.exitCode !== null) throw new Error(`The server for ${checkout} did not start (see above).`);
      if (Date.now() - start > 10000) throw new Error(`The server for ${checkout} did not answer on port ${port} in 10 s.`);
    }
    await checkServer(baseURL, checkout, { fromEnv });
  } catch (e) {
    await stop();
    throw e;
  }
  return { baseURL, stop };
}

// The last state whose name starts with only (an error when none does):
// tools call it before they start, so a mistyped --only fails at once.
function statesUpTo(only) {
  const last = STATES.map((state, index) => ({ ...state, index })).filter((s) => s.name.startsWith(only)).pop();
  if (!last) throw new Error(`No state's name starts with ${JSON.stringify(only)}. States: ${STATES.map((s) => s.name).join("; ")}.`);
  return last;
}

// Runs fn over items, at most limit at a time.
async function pool(items, limit, fn) {
  const queue = [...items.entries()];
  const worker = async () => {
    for (let next; (next = queue.shift()); ) await fn(next[1], next[0]);
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

// Plays the sweep's states at each size, sizes side by side in one browser.
// jobs: [{ baseURL, size, ... }]; onState(job, { name, index, page,
// result }) runs at each state whose name starts with only (every state
// when only is empty: "Full Game" is its four states, "Pair Up, Hard" one), result being playState's (with reach). Returns { errors:
// { [job index]: [page errors and console errors] } }.
async function playStates(jobs, { only = "", onState, still = false }) {
  const states = STATES.map((state, index) => ({ ...state, index }));
  const last = statesUpTo(only);
  const browser = await chromium.launch();
  const errors = {};
  try {
    await pool(jobs, os.availableParallelism(), async (job, i) => {
      // As the sweep's pages: no touch, reduced motion; one pixel per CSS
      // pixel, so screenshots match the window.
      const context = await browser.newContext({ baseURL: job.baseURL, viewport: job.size, deviceScaleFactor: 1, reducedMotion: "reduce" });
      const page = await context.newPage();
      errors[i] = [];
      page.on("pageerror", (e) => errors[i].push(String(e)));
      page.on("console", (m) => m.type() === "error" && errors[i].push(m.text()));
      try {
        await page.addInitScript(countShortTimers);
        if (still) await page.addInitScript(stillPage);
        await openSweepPage(page);
        // Earlier states are played (each starts from the one before) but
        // only matching ones reported; none after the last match.
        for (const state of states.slice(0, last.index + 1)) {
          const result = await playState(page, state.steps, VERY_SHORT.includes(job.size), { reach: true });
          if (state.name.startsWith(only)) await onState(job, { name: state.name, index: state.index, page, result });
        }
      } catch (e) {
        throw new Error(`At ${label(job.size)} on ${job.baseURL}: ${e.message}`);
      } finally {
        await context.close();
      }
    });
  } finally {
    await browser.close();
  }
  return { errors };
}

// "Find a Set, Easy" (index 0) -> "00-find-a-set-easy", for file names.
const slug = (index, name) => `${String(index).padStart(2, "0")}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

// Counts the page's pending short timers (100 ms or less: say() puts a
// repeated status message back after 50 ms), so a screenshot can wait for
// them (see settle). Only counts: the timers run as they would.
function countShortTimers() {
  const pending = new Set();
  const { setTimeout: set, clearTimeout: clear } = window;
  window.setTimeout = function (fn, ms, ...args) {
    if (Number(ms) > 100 || typeof fn !== "function") return set.call(this, fn, ms, ...args);
    const id = set.call(this, (...a) => {
      pending.delete(id);
      fn(...a);
    }, ms, ...args);
    pending.add(id);
    return id;
  };
  window.clearTimeout = function (id) {
    pending.delete(id);
    return clear.call(this, id);
  };
  window.qaShortTimers = () => pending.size;
}

// For screenshots: every animation and transition ends as it starts (the
// page's own code still sees them start and end). Ended later instead, a
// card that had glowed (Full Game's dealt cards) could be drawn with its
// symbols' edges a little differently from one run to the next.
function stillPage() {
  const style = document.createElement("style");
  style.textContent = "*, *::before, *::after { animation-duration: 0s !important; animation-delay: 0s !important; transition-duration: 0s !important; transition-delay: 0s !important; }";
  document.addEventListener("DOMContentLoaded", () => document.head.append(style));
}

// Waits for the page's short timers, then ends every animation and
// transition (Full Game's dealt cards glow for 0.8 s, and its end starts
// the cards' colour transitions) as often as ending one starts another,
// then waits for the page to draw: a screenshot then does not depend on
// how long the state took to play.
const settle = (page) =>
  page.evaluate(async () => {
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    for (const start = Date.now(); window.qaShortTimers() && Date.now() - start < 1000; ) await frame();
    // An endless animation cannot finish (finish() throws): it is left.
    const finite = () => document.getAnimations().filter((a) => a.effect.getComputedTiming().endTime !== Infinity && a.playState !== "finished");
    for (let i = 0; i < 10 && finite().length; i++) {
      finite().forEach((a) => a.finish());
      await frame();
    }
    await frame();
  });

// Screenshots the state the page is in: the top of the page and, when the
// page scrolls, its bottom, into dir/<size>/<state>-top.png and
// -bottom.png. Returns the files written.
async function screenshotState(page, dir, size, { name, index, result }) {
  const base = path.join(dir, label(size), slug(index, name));
  fs.mkdirSync(path.dirname(base), { recursive: true });
  const shot = { animations: "disabled", caret: "hide" };
  await settle(page);
  const files = [`${base}-top.png`];
  await page.screenshot({ ...shot, path: files[0] });
  if (result.top.scrolls) {
    files.push(`${base}-bottom.png`);
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await page.screenshot({ ...shot, path: files[1] });
    await page.evaluate(() => scrollTo(0, 0));
  }
  return files;
}

// Runs a tool's main(options): reads its flags (defaults as parseArgs) and
// checks --only, reports how long it took on stderr, and turns an error
// into its message and exit code 2. main may set process.exitCode itself.
function runTool(defaults, main) {
  const start = Date.now();
  let options;
  try {
    options = parseArgs(process.argv.slice(2), defaults);
    statesUpTo(options.only);
  } catch (e) {
    console.error(e.message);
    process.exitCode = 2;
    return;
  }
  main(options)
    .catch((e) => {
      console.error(e.message);
      process.exitCode = 2;
    })
    .finally(() => console.error(`${path.basename(process.argv[1])}: ${((Date.now() - start) / 1000).toFixed(1)} s`));
}

module.exports = { CHECKOUT, serve, playStates, screenshotState, runTool, slug };
