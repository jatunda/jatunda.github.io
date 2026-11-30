const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./e2e",
  use: { baseURL: "http://127.0.0.1:8123" },
  webServer: {
    // Serve the repo root, as GitHub Pages would.
    command: "npx http-server .. -p 8123 -s -c-1",
    url: "http://127.0.0.1:8123/index.html",
    reuseExistingServer: true,
  },
});
