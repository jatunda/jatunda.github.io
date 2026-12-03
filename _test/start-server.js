// Starts the e2e web server: http-server on the repo root, as GitHub Pages
// would serve it. Playwright runs this only when nothing on the port answered
// /index.html, so a port that is still taken belongs to another program;
// say so plainly instead of http-server's EADDRINUSE stack trace.
"use strict";

const net = require("node:net");
const path = require("node:path");
const { spawn } = require("node:child_process");

const port = Number(process.argv[2]);
const probe = net.createServer();

probe.once("error", (err) => {
  if (err.code !== "EADDRINUSE") throw err;
  console.error(
    `Another program holds port ${port} and is not this checkout's test ` +
    `server. Stop it, or run with PORT=<free port> to use a different one.`
  );
  process.exit(1);
});

probe.listen(port, () => {
  probe.close(() => {
    const bin = require.resolve("http-server/bin/http-server");
    const root = path.resolve(__dirname, "..");
    const server = spawn(process.execPath, [bin, root, "-p", String(port), "-s", "-c-1"], {
      stdio: "inherit",
    });
    for (const signal of ["SIGINT", "SIGTERM"]) {
      process.on(signal, () => server.kill(signal));
    }
    server.on("exit", (code) => process.exit(code ?? 0));
  });
});
