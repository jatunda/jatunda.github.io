// global-setup.js: the run's address must not land on stdout, where a
// machine-readable reporter (--reporter=json) writes its report.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const globalSetup = require("../global-setup.js");

test("global setup reports the server address on stderr, not stdout", async () => {
  const root = path.resolve(__dirname, "..", "..");
  const server = http.createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(new URL(req.url, "http://x").pathname));
    fs.readFile(file, (err, body) => {
      if (err) { res.writeHead(404); res.end(); return; }
      res.end(body);
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const baseURL = `http://127.0.0.1:${server.address().port}`;
  const out = [];
  const err = [];
  // console.log and console.info write to stdout; console.error and warn to stderr.
  const saved = { ...console };
  console.log = console.info = (...args) => out.push(args.join(" "));
  console.error = console.warn = (...args) => err.push(args.join(" "));
  try {
    await globalSetup({ projects: [{ use: { baseURL } }] });
  } finally {
    Object.assign(console, saved);
    server.close();
  }
  assert.equal(out.join(""), "");
  assert.match(err.join(""), new RegExp(`e2e server: ${baseURL}`));
});
