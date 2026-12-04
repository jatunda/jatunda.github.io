// Runs after Playwright has started or reused the web server: fail the whole
// run if that server serves a different checkout.
const path = require("node:path");
const { checkServer } = require("./server.js");

module.exports = async (config) => {
  const { baseURL } = config.projects[0].use;
  await checkServer(baseURL, path.resolve(__dirname, ".."), {
    fromEnv: Boolean(process.env.PORT),
  });
  // stderr: stdout carries machine-readable reports (--reporter=json).
  console.error(`e2e server: ${baseURL}`);
};
