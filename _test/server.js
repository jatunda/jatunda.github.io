// Which local server the e2e tests use, a check that it serves this
// checkout, and how many workers run them. Plain CommonJS so
// playwright.config.js and Node tests share it.
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

// Ports below the usual ephemeral range (Linux starts at 32768), so a test
// server does not fight outgoing connections. A wide range keeps two
// checkouts from landing on one port (about 0.2% for 10 checkouts).
const FIRST_PORT = 10000;
const PORT_COUNT = 22768;

// A stable port per checkout, so each worktree reuses only its own server
// and two worktrees can run the tests at the same time. PORT overrides it.
function portFor(checkout, env = {}) {
  if (env.PORT !== undefined && env.PORT !== "") {
    const port = /^\d+$/.test(env.PORT) ? Number(env.PORT) : NaN;
    if (!(port >= 1024 && port <= 65535)) {
      throw new Error(`PORT=${JSON.stringify(env.PORT)} is not a usable port: use a whole number from 1024 to 65535.`);
    }
    return port;
  }
  const hash = crypto.createHash("sha256").update(checkout).digest();
  return FIRST_PORT + (hash.readUInt32BE(0) % PORT_COUNT);
}

// How many workers Playwright runs: one per core (cores), or E2E_WORKERS,
// a whole number or a share of the cores ("50%", which Playwright works
// out). Anything else is refused, not quietly replaced by the default.
function workersFor(env, cores) {
  const value = env.E2E_WORKERS;
  if (value === undefined || value === "") return cores;
  if (/^\d+$/.test(value) && Number(value) >= 1) return Number(value);
  const share = value.match(/^(\d+)%$/);
  if (share && Number(share[1]) >= 1 && Number(share[1]) <= 100) return value;
  throw new Error(`E2E_WORKERS=${JSON.stringify(value)} is not a worker count: use a whole number from 1, or a share of the cores from 1% to 100%, such as "50%".`);
}

const FROM_ENV_NOTE = " (PORT is set in your environment, which chose this port.)";

// Proves the server at baseURL serves this checkout: writes a one-off token
// file into this checkout's _test folder and reads it back over HTTP. A
// server for the same checkout is never stale (start-server.js turns
// caching off), so this is the only thing reuse needs. Each run uses its own
// token file, so two checks in one checkout never read each other's token.
// fromEnv: the port came from PORT, which the message then mentions.
async function checkServer(baseURL, checkout, { timeoutMs = 5000, fromEnv = false } = {}) {
  const token = crypto.randomBytes(16).toString("hex");
  const name = `.server-token-${token}`;
  const file = path.join(checkout, "_test", name);
  fs.writeFileSync(file, token);
  let body = null;
  try {
    const res = await fetch(`${baseURL}/_test/${name}`, {
      signal: AbortSignal.timeout(timeoutMs),
    });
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
      `PORT=<free port> to use a different one.` +
      (fromEnv ? FROM_ENV_NOTE : "")
    );
  }
}

module.exports = { portFor, workersFor, checkServer, FROM_ENV_NOTE };
