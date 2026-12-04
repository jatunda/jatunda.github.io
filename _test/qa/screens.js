// QA tool: screenshots of every Drill and Level (and Full Game at 12 to 21
// cards) at each window size, the top of the page and, where it scrolls,
// the bottom. See README.md.
//   node screens.js --sizes <group or names> --out <dir> [--only <state>]
"use strict";

const { sizesFor } = require("./lib.js");
const { serve, playStates, screenshotState, runTool } = require("./run.js");

runTool({ sizes: null, out: null, only: "" }, async ({ sizes, out, only }) => {
  const list = sizesFor(sizes);
  const server = await serve();
  let count = 0;
  try {
    const { errors } = await playStates(list.map((size) => ({ baseURL: server.baseURL, size })), {
      only,
      still: true,
      onState: async (job, state) => {
        const files = await screenshotState(state.page, out, job.size, state);
        count += files.length;
      },
    });
    for (const pageErrors of Object.values(errors)) for (const e of pageErrors) console.error(`Page error: ${e}`);
  } finally {
    await server.stop();
  }
  console.error(`${count} screenshots at ${list.length} sizes in ${out}`);
});
