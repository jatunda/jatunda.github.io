// Starts the e2e web server: http-server on the repo root, as GitHub Pages
// would serve it, on 127.0.0.1 (the address the tests use) and the port
// given: node start-server.js <port> [root]. root (another checkout of the
// repo, for the QA tools' compare.js) defaults to this checkout. Playwright
// runs this only when nothing on the port answered /index.html, so a port
// that is taken belongs to another program or to another run in this
// checkout starting at the same moment; say so plainly instead of a listen
// EADDRINUSE stack trace. One bind, so no probe race.
"use strict";

const path = require("node:path");
const { createServer } = require("http-server");
const { FROM_ENV_NOTE } = require("./server.js");

const port = Number(process.argv[2]);
const root = path.resolve(process.argv[3] || path.join(__dirname, ".."));
const server = createServer({ root, cache: -1 });

// .server is the underlying http.Server (http-server 14.1.1, pinned).
server.server.once("error", (err) => {
  if (err.code !== "EADDRINUSE") throw err;
  console.error(
    `Port ${port} is taken: another program holds it, or another test run ` +
    `in this checkout is using it (wait for that run to finish, then run again). ` +
    `Stop the program, or run with PORT=<free port> to use a different one.` +
    (process.env.PORT ? FROM_ENV_NOTE : "")
  );
  process.exit(1);
});

server.listen(port, "127.0.0.1");
