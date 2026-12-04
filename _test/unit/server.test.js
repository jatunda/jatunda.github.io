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
const { spawn, spawnSync } = require("node:child_process");
const { portFor, workersFor, checkServer } = require("../server.js");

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
  const names = [];
  for (let n = 0; n < 20; n++) {
    for (const name of ["wt", "fix", "issue-", "task"]) names.push(`/work/${name}${n}`);
  }
  // These two shared a port under the old string hash.
  names.push("/x/Aa", "/x/BB");
  assert.equal(new Set(names.map((name) => portFor(name))).size, names.length);
});

test("portFor: PORT overrides the computed port", () => {
  assert.equal(portFor("/home/user/site", { PORT: "8123" }), 8123);
});

test("portFor: a PORT that is not a whole number from 1024 to 65535 stops with a message naming PORT", () => {
  for (const value of ["abc", "0", "70000", "8123.5", "-1", "0x1F90", "1e4", " 8123 ", "80"]) {
    assert.throws(() => portFor("/home/user/site", { PORT: value }), new RegExp(`PORT=${JSON.stringify(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`), value);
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
      assert.match(err.message, new RegExp(`port ${port}`, "i"));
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
  const silent = net.createServer((socket) => socket.unref());
  silent.unref();
  const port = await listen(silent);
  await assert.rejects(
    checkServer(`http://127.0.0.1:${port}`, makeCheckout(), { timeoutMs: 300 }),
    /Stop it, or run with PORT=/
  );
});

test("checkServer: when PORT chose the port, the message says so", async () => {
  const { server, baseURL } = await serve(makeCheckout());
  try {
    await assert.rejects(checkServer(baseURL, makeCheckout(), { fromEnv: true }), /PORT is set/);
  } finally { server.close(); }
});

const START = path.join(__dirname, "..", "start-server.js");

// A program that answers 404 on 127.0.0.1, the address the tests use.
async function holdPort() {
  const holder = http.createServer((req, res) => { res.writeHead(404); res.end(); });
  return { holder, port: await listen(holder) };
}

test("start-server: a port another program holds fails at once, naming the port and the fix", async () => {
  const { holder, port } = await holdPort();
  try {
    const run = spawnSync(process.execPath, [START, String(port)], {
      encoding: "utf8", timeout: 10000, env: { ...process.env, PORT: "" },
    });
    assert.equal(run.status, 1);
    assert.match(run.stderr, new RegExp(`port ${port}`, "i"));
    assert.match(run.stderr, /PORT=/);
    assert.doesNotMatch(run.stderr, /PORT is set/);
  } finally { holder.close(); }
});

test("start-server: when PORT chose the taken port, the message says so", async () => {
  const { holder, port } = await holdPort();
  try {
    const run = spawnSync(process.execPath, [START, String(port)], {
      encoding: "utf8", timeout: 10000, env: { ...process.env, PORT: String(port) },
    });
    assert.equal(run.status, 1);
    assert.match(run.stderr, /PORT is set/);
  } finally { holder.close(); }
});

test("start-server: two starts at once on one port: one serves, the other explains", async () => {
  const probe = net.createServer();
  const port = await listen(probe);
  await new Promise((resolve) => probe.close(resolve));
  const runs = [0, 1].map(() => spawn(process.execPath, [START, String(port)], { env: { ...process.env, PORT: "" } }));
  // A start counts as running once the other has exited and the port
  // answers, or after 3 s at most.
  let exited = 0;
  const results = runs.map((child) => {
    let stderr = "";
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    return new Promise((resolve) => {
      const finish = (result) => { clearTimeout(limit); clearInterval(poll); resolve(result); };
      const limit = setTimeout(() => finish({ child, running: true, stderr }), 3000);
      const poll = setInterval(async () => {
        if (exited === 0) return;
        try {
          await fetch(`http://127.0.0.1:${port}/index.html`);
          finish({ child, running: true, stderr });
        } catch { /* not up yet */ }
      }, 50);
      child.on("exit", (code) => { exited += 1; finish({ child, code, stderr }); });
    });
  });
  try {
    const done = await Promise.all(results);
    const running = done.filter((r) => r.running);
    const failed = done.filter((r) => !r.running);
    assert.equal(running.length, 1, JSON.stringify(done.map((r) => r.stderr)));
    assert.equal(failed[0].code, 1);
    assert.match(failed[0].stderr, new RegExp(`port ${port}`, "i"));
    assert.doesNotMatch(failed[0].stderr, /EADDRINUSE|\n\s+at /);
    const res = await fetch(`http://127.0.0.1:${port}/index.html`);
    assert.equal(res.status, 200);
  } finally {
    runs.forEach((child) => child.kill("SIGKILL"));
  }
});

test("without E2E_WORKERS, Playwright runs one worker per core", () => {
  assert.equal(workersFor({}, 6), 6);
  assert.equal(workersFor({ E2E_WORKERS: "" }, 6), 6);
});

test("E2E_WORKERS sets the worker count", () => {
  assert.equal(workersFor({ E2E_WORKERS: "3" }, 6), 3);
});

test("E2E_WORKERS can be a share of the cores, which Playwright works out", () => {
  assert.equal(workersFor({ E2E_WORKERS: "50%" }, 6), "50%");
});

// A count Playwright would ignore or refuse fails at once, saying what works.
for (const value of ["abc", "0", "-2", "2.5", "0%", "150%", "1.5%", "50 %", " 4"]) {
  test(`E2E_WORKERS=${JSON.stringify(value)} is refused with a clear message`, () => {
    assert.throws(() => workersFor({ E2E_WORKERS: value }, 6), {
      message: `E2E_WORKERS=${JSON.stringify(value)} is not a worker count: use a whole number from 1, or a share of the cores from 1% to 100%, such as "50%".`,
    });
  });
}
