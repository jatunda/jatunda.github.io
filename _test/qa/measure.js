// QA tool: plays every Drill and Level (and Full Game at 12 to 21 cards) at
// each window size and measures what the layout rules are about. See
// README.md.
//   node measure.js --sizes <group or names> [--only <state>] [--out <file>]
"use strict";

const fs = require("node:fs");
const { sizesFor, summarize } = require("./lib.js");
const { serve, playStates, runTool } = require("./run.js");
const { label } = require("../e2e/sizes.js");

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
