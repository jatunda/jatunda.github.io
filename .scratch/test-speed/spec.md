# Spec: faster tests and QA

**Problem:** every check is slow. The full Playwright suite takes about 1.8 minutes (277 tests, measured at 5a8ec77-era HEAD 7304297 on a 4-core container), and each QA pass by an agent took 9–20 minutes, mostly writing new driver scripts and screenshot comparisons from scratch.

**Measured baseline (json reporter, 4 cores, Chromium):**
- Wall 109 s with the default 2 workers; the sum of test times is 210 s. With `--workers=4`: 66 s, all 277 passed.
- Slowest files: card-layout 50 s, layout-sweep 41 s, complete-the-card 20 s, full-game 16 s.
- 13 axe tests take 18 s together (about 1.4 s each); `layout.spec.js` "axe ... on each Drill" alone is 3.1 s.
- Many tests wait the real 1.5 s auto-advance (`AUTO_ADVANCE_MS`); 12 card-layout scroll-keeping tests take 2.2–2.3 s each. Only some specs use `page.clock`.
- 5 fixed `waitForTimeout` calls remain (stats 300 ms, success 300 ms ×3 and 1300 ms).

**Goal:** the test gate (`cd _test && npm test`) under about 1 minute on this container, a quick check for one change in seconds, and a QA pass that reuses committed tools instead of rewriting them. No test loses what it checks; axe keeps covering every Drill and state it covers today.

**Constraints:** plain JS, no build step, no new dependencies unless vetted (`supermatt:dependency-vetting`), Playwright 1.63, `@axe-core/playwright` 4.14.1, window sizes from `_test/e2e/sizes.js`.
