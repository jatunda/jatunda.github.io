# 03: Cheaper axe checks with the same coverage

Status: ready-for-agent

**Measured:** 13 axe tests, 18 s in total (about 1.4 s per `analyze()`), spread over 14 spec files (`new AxeBuilder({ page }).analyze()` in each; only `auto-advance.spec.js:162` scopes with `.include`).

**What to build:**
- One `checkAxe(page, { include })` helper in `helpers.js` with the shared setup (the same "no serious or critical violations" rule every file uses today), so the config lives in one place.
- Measure where the time goes (page setup vs `analyze()`), then cut it without losing coverage, e.g.: run the axe checks for many states in one page instead of one fresh page each; scope to the changed region where a test only adds a state (as `auto-advance` does); limit `withTags` to the WCAG A/AA rules the tests already filter on, so axe skips rules whose results are thrown away.
- Keep every Drill and state covered today (list them in the PR) — the test titles name them.

- [ ] Total axe time before/after, and the list of states covered before and after (identical).
- [ ] A deliberately planted violation (e.g. a button with no name, low contrast) still fails each changed check.
