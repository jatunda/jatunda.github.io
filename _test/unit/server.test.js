// The e2e server setup in server.js and start-server.js: which port a checkout
// uses, the check that the server on it serves this checkout, and the
// message when the port is taken.
const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const net = require("node:net");
const { spawnSync } = require("node:child_process");
const { portFor, checkServer } = require("../server.js");

const temps = [];
after(() => temps.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));

// A checkout with a _test folder.
function makeCheckout() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "checkout-"));
  temps.push(dir);
  fs.mkdirSync(path.join(dir, "_test"));
  return dir;
}
async function listen(server) {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return server.address().port;
}
// A plain static server for a folder.
async function serve(dir) {
  const server = http.createServer((req, res) => {
    const file = path.join(dir, decodeURIComponent(new URL(req.url, "http://x").pathname));
    fs.readFile(file, (err, body) => {
      if (err) { res.writeHead(404); res.end("not found"); return; }
      res.end(body);
    });
  });
  const port = await listen(server);
  return { server, port, baseURL: `http://127.0.0.1:${port}` };
}

test("portFor: the same checkout gets the same port on every run", () => {
  assert.equal(portFor("/home/user/site"), portFor("/home/user/site"));
});

test("portFor: ports stay in 10000-32767, below the ephemeral range", () => {
  for (const dir of ["/a", "/home/user/site", "/tmp/run/wt/fix4", "C:\\x\\y"]) {
    const port = portFor(dir);
    assert.ok(port >= 10000 && port <= 32767, `${dir} -> ${port}`);
  }
});

test("portFor: sibling checkouts get different ports", () => {
  const ports = new Set();
  for (let n = 0; n < 20; n++) {
    for (const name of ["wt", "fix", "issue-", "task"]) ports.add(portFor(`/work/${name}${n}`));
  }
  ports.add(portFor("/x/Aa"));
  ports.add(portFor("/x/BB"));
  assert.equal(ports.size, 82);
});

test("portFor: PORT overrides the computed port", () => {
  assert.equal(portFor("/home/user/site", { PORT: "8123" }), 8123);
});

test("portFor: a PORT that is not a usable port stops with a message naming PORT", () => {
  for (const value of ["abc", "0", "70000", "8123.5", "-1"]) {
    assert.throws(() => portFor("/home/user/site", { PORT: value }), /PORT=/, value);
  }
});

test("checkServer: a server for this checkout passes and leaves no token file", async () => {
  const mine = makeCheckout();
  const { server, baseURL } = await serve(mine);
  try {
    await checkServer(baseURL, mine);
    assert.deepEqual(fs.readdirSync(path.join(mine, "_test")), []);
  } finally { server.close(); }
});

test("checkServer: a server for another checkout fails, naming the port and the fix", async () => {
  const mine = makeCheckout();
  const { server, port, baseURL } = await serve(makeCheckout());
  try {
    await assert.rejects(checkServer(baseURL, mine), (err) => {
      assert.match(err.message, new RegExp(`port ${port}`));
      assert.match(err.message, /another checkout/);
      assert.match(err.message, /PORT=/);
      return true;
    });
    assert.deepEqual(fs.readdirSync(path.join(mine, "_test")), []);
  } finally { server.close(); }
});

test("checkServer: nothing listening on the port fails with the same message", async () => {
  const probe = net.createServer();
  const port = await listen(probe);
  await new Promise((resolve) => probe.close(resolve));
  await assert.rejects(checkServer(`http://127.0.0.1:${port}`, makeCheckout()), /Stop it, or run with PORT=/);
});

test("checkServer: a listener that never answers fails within the time limit", { timeout: 5000 }, async () => {
  const sockets = [];
  const silent = net.createServer((socket) => sockets.push(socket));
  const port = await listen(silent);
  try {
    await assert.rejects(
      checkServer(`http://127.0.0.1:${port}`, makeCheckout(), { timeoutMs: 300 }),
      /Stop it, or run with PORT=/
    );
  } finally {
    sockets.forEach((socket) => socket.destroy());
    silent.close();
  }
});

test("checkServer: when PORT chose the port, the message says so", async () => {
  const { server, baseURL } = await serve(makeCheckout());
  try {
    await assert.rejects(checkServer(baseURL, makeCheckout(), { fromEnv: true }), /PORT is set/);
  } finally { server.close(); }
});

test("start-server: a port another program holds fails at once, naming the port and the fix", async () => {
  const holder = http.createServer((req, res) => { res.writeHead(404); res.end(); });
  const port = await new Promise((resolve) => holder.listen(0, () => resolve(holder.address().port)));
  try {
    const run = spawnSync(process.execPath, [path.join(__dirname, "..", "start-server.js"), String(port)], {
      encoding: "utf8", timeout: 10000,
    });
    assert.equal(run.status, 1);
    assert.match(run.stderr, new RegExp(`port ${port}`));
    assert.match(run.stderr, /PORT=/);
  } finally { holder.close(); }
});
