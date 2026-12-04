// QA tool: plays every Drill and Level (and Full Game at 12 to 21 cards) at
// each window size and measures what the layout rules are about. See
// README.md.
//   node measure.js --sizes <group or names> [--only <state>] [--out <file>]
"use strict";

const fs = require("node:fs");
const { sizesFor } = require("./lib.js");
const { serve, playStates, runTool } = require("./run.js");
const { label } = require("../e2e/sizes.js");

const round = (n) => Math.round(n * 10) / 10;
const smallest = (boxes) => (boxes.length ? round(Math.min(...boxes.map((r) => Math.min(r.width, r.height)))) : null);

// One state's measures (CSS pixels), from playState's result.
function summarize({ top, m, unreachable }) {
  return {
    // The page scrolls; its height and the window's.
    scrolls: top.scrolls,
    pageHeight: top.scrollHeight,
    windowHeight: top.innerHeight,
    boardHeight: round(m.board.height),
    sideways: top.scrollWidth > top.innerWidth,
    // The short side of the smallest Spread card, tray card and Value.
    smallestCard: smallest(m.spread),
    smallestTrayCard: smallest(m.tray),
    smallestValue: smallest(m.values),
    // Next (null when it is not shown): uncovered where the page shows it
    // (the top, or scrolled past the header to the board when the page
    // scrolls), and whether scrolling to it shows it whole and uncovered.
    nextUncovered: m.nextHit,
    nextReachable: m.nextHit === null ? null : !unreachable.includes("next"),
    // Cards, Values, the status line or buttons that scrolling to does not
    // show whole and uncovered (their id, label or text).
    unreachable,
  };
}

runTool({ sizes: null, only: "", out: "" }, async ({ sizes, only, out }) => {
  const list = sizesFor(sizes);
  const server = await serve();
  const report = {};
  try {
    const jobs = list.map((size) => ({ baseURL: server.baseURL, size }));
    for (const { size } of jobs) report[label(size)] = { states: {}, errors: [] };
    const { errors } = await playStates(jobs, {
      only,
      onState: async (job, { name, result }) => {
        report[label(job.size)].states[name] = summarize(result);
      },
    });
    jobs.forEach((job, i) => (report[label(job.size)].errors = errors[i]));
  } finally {
    await server.stop();
  }
  const json = JSON.stringify(report, null, 1);
  if (out) fs.writeFileSync(out, json + "\n");
  else console.log(json);
  const states = Object.values(report).flatMap((r) => Object.values(r.states));
  // Next covered where the page first shows it is allowed where the board
  // grows (very short windows), as long as it can be scrolled to.
  const flagged = states.filter((s) => s.sideways || s.unreachable.length).length;
  console.error(`Measured ${states.length} states at ${list.length} sizes${out ? ` into ${out}` : ""}; ${flagged} with sideways scroll or an item that cannot be scrolled to whole and uncovered.`);
});
