# 01: Run Playwright on every core

Status: ready-for-agent

**Measured:** default workers = 2 on a 4-core container; `--workers=4` cut the full suite from 109 s to 66 s with all 277 passing.

**What to build:** set `workers` in `_test/playwright.config.js` to the number of cores (e.g. `os.availableParallelism()`), overridable by an env var, and turn on `fullyParallel: true` if the suite stays green (tests inside one file then spread across workers; card-layout and layout-sweep are the long files).

- [ ] Full suite green 3 runs in a row with the new settings; report wall time before/after.
- [ ] If `fullyParallel` exposes order-dependent tests, fix them (or leave it off and say why).
