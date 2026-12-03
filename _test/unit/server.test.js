const test = require("node:test");
const assert = require("node:assert/strict");
const { portFor } = require("../server.js");

test("portFor: the same checkout gets the same port on every run", () => {
  assert.equal(portFor("/home/user/site"), portFor("/home/user/site"));
});

test("portFor: ports stay in 8200-8999", () => {
  for (const dir of ["/a", "/home/user/site", "/tmp/run/wt/fix4", "C:\\x\\y"]) {
    const port = portFor(dir);
    assert.ok(port >= 8200 && port <= 8999, `${dir} -> ${port}`);
  }
});

test("portFor: two checkouts get different ports", () => {
  assert.notEqual(portFor("/home/user/site"), portFor("/tmp/run/wt/fix4"));
});

test("portFor: PORT overrides the computed port", () => {
  assert.equal(portFor("/home/user/site", { PORT: "8123" }), 8123);
});

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const { checkServer } = require("../server.js");

// A checkout with a _test folder, and a plain static server for a folder.
function makeCheckout() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "checkout-"));
  fs.mkdirSync(path.join(dir, "_test"));
  return dir;
}
async function serve(dir) {
  const server = http.createServer((req, res) => {
    const file = path.join(dir, decodeURIComponent(new URL(req.url, "http://x").pathname));
    fs.readFile(file, (err, body) => {
      if (err) { res.writeHead(404); res.end("not found"); return; }
      res.end(body);
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { server, baseURL: `http://127.0.0.1:${server.address().port}` };
}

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
  const other = makeCheckout();
  const { server, baseURL } = await serve(other);
  try {
    await assert.rejects(checkServer(baseURL, mine), (err) => {
      const port = new URL(baseURL).port;
      assert.match(err.message, new RegExp(`port ${port}`));
      assert.match(err.message, /another checkout/);
      assert.match(err.message, /PORT=/);
      return true;
    });
    assert.deepEqual(fs.readdirSync(path.join(mine, "_test")), []);
  } finally { server.close(); }
});
