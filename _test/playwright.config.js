const os = require("node:os");
const path = require("node:path");
const { defineConfig } = require("@playwright/test");
const { portFor, workersFor } = require("./server.js");

// Each checkout gets its own port (see server.js), so a server left running
// by another worktree is never reused. PORT overrides it.
const port = portFor(path.resolve(__dirname, ".."), process.env);
const baseURL = `http://127.0.0.1:${port}`;

module.exports = defineConfig({
  testDir: "./e2e",
  // Every core (Playwright's default is half), and tests within one file
  // spread across workers too. E2E_WORKERS overrides the count (see
  // workersFor).
  workers: workersFor(process.env, os.availableParallelism()),
  fullyParallel: true,
  globalSetup: "./global-setup.js",
  use: { baseURL },
  webServer: {
    // Serves the repo root, as GitHub Pages would (see start-server.js).
    command: `node start-server.js ${port}`,
    url: `${baseURL}/index.html`,
    reuseExistingServer: true,
  },
});
