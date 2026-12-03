# 07: The e2e server line breaks the JSON reporter

Status: ready-for-agent

**Found while measuring this spec:** `_test/global-setup.js` prints `e2e server: <url>` with `console.log`, which lands on stdout before the report, so `npx playwright test --reporter=json > out.json` writes invalid JSON. Timing tools (tickets 01–04) read that report.

**What to build:** print the line to stderr (`console.error`) or only when the reporter is not machine-readable. Keep it visible in a normal run.

- [ ] `npx playwright test --reporter=json e2e/legacy-pages.spec.js > out.json` parses with `JSON.parse`, and a normal run still shows the address.
