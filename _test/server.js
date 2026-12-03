// Which local server the e2e tests use, and a check that it serves this
// checkout. Plain CommonJS so playwright.config.js and Node tests share it.
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const FIRST_PORT = 8200;
const PORT_COUNT = 800;

// A stable port per checkout, so each worktree reuses only its own server
// and two worktrees can run the tests at the same time. PORT overrides it.
function portFor(checkout, env = {}) {
  if (env.PORT) return Number(env.PORT);
  let hash = 0;
  for (const ch of checkout) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return FIRST_PORT + (hash % PORT_COUNT);
}

// Proves the server at baseURL serves this checkout: writes a one-off token
// file into this checkout's _test folder and reads it back over HTTP. A
// server for the same checkout is never stale (http-server runs with
// -c-1), so this is the only thing reuse needs. Each run uses its own file,
// so two runs in one checkout do not trip each other.
async function checkServer(baseURL, checkout) {
  const token = crypto.randomBytes(16).toString("hex");
  const name = `.server-token-${token}`;
  const file = path.join(checkout, "_test", name);
  fs.writeFileSync(file, token);
  let body = null;
  try {
    const res = await fetch(`${baseURL}/_test/${name}`);
    body = await res.text();
  } catch {
    body = null;
  } finally {
    fs.rmSync(file, { force: true });
  }
  if (body !== token) {
    const port = new URL(baseURL).port;
    throw new Error(
      `The server on port ${port} is not serving ${checkout}: it belongs to ` +
      `another checkout or is not a test server. Stop it, or run with ` +
      `PORT=<free port> to use a different one.`
    );
  }
}

module.exports = { portFor, checkServer };
