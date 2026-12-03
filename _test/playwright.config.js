const path = require("node:path");
const { defineConfig } = require("@playwright/test");
const { portFor } = require("./server.js");

// Each checkout gets its own port (see server.js), so a server left running
// by another worktree is never reused. PORT overrides it.
const port = portFor(path.resolve(__dirname, ".."), process.env);
const baseURL = `http://127.0.0.1:${port}`;

module.exports = defineConfig({
  testDir: "./e2e",
  globalSetup: "./global-setup.js",
  use: { baseURL },
  webServer: {
    // Serve the repo root, as GitHub Pages would.
    command: `npx http-server .. -p ${port} -s -c-1`,
    url: `${baseURL}/index.html`,
    reuseExistingServer: true,
  },
});
