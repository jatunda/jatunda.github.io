# 04: Faster layout sweep

Status: ready-for-agent

**Measured:** `layout-sweep.spec.js` 41 s for 26 sizes (about 1.6 s each); `card-layout.spec.js` 50 s.

**What to build:** profile one sweep size (trace or timestamps) and cut the cost per Drill state: collect all the measurements in one `page.evaluate` per state instead of many locator round trips; run with reduced motion so no animation settles; deal Full Game's 12→21 by a stacked deck without waiting on animations. Keep every check the sweep makes today (it was shown to go red on planted CSS bugs: sideways overflow, a hidden Next, cards capped at 30px, a pushed-down board — re-plant those and confirm red).

- [ ] Sweep time before/after; the four planted bugs still go red.
