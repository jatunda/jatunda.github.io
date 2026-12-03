# 02: Fake the clock instead of waiting in real time

Status: ready-for-agent

**Measured:** tests that wait for auto-advance (`AUTO_ADVANCE_MS`, 1.5 s) or the Game over burst run in real time: the 12 scroll-keeping tests in `card-layout.spec.js` take 2.2–2.3 s each; `success.spec.js` Full Game burst 4.0 s. Five `waitForTimeout` calls remain (`stats.spec.js:172`, `success.spec.js:74,84,125,190`).

**What to build:** use Playwright's `page.clock` (already used in `auto-advance.spec.js`) wherever a test waits for a page timer: install it before the timer starts and `runFor` the delay. Replace each fixed `waitForTimeout` with a wait on a condition or a clock step. Keep each test's assertions; a test that is about real timing (e.g. the fill animation running) keeps what it needs.

- [ ] No `waitForTimeout` left in `_test/e2e` (or each one left has a comment saying why), and a unit guard like `window-sizes.test.js` that fails on new ones.
- [ ] Before/after time for card-layout, success, complete-the-card, stats.
