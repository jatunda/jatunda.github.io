# 05: A quick check for one change

Status: ready-for-agent
Blocked by: 01

**Why:** `CLAUDE.md` runs the full gate on every commit. Most commits touch one area; agents and Eric want a result in seconds while working, and the full gate before the commit.

**What to build:** `npm run test:quick` in `_test/package.json`: unit tests plus only the e2e files affected by the working-tree changes. Playwright 1.63 has `--only-changed[=ref]` (runs test files changed since a ref, and test files that import changed files); check whether it catches changes to `set_trainer/*.js` and `style.css`, which tests load through the page, not by import. If not, add a small mapping (e.g. any change under `set_trainer/` → the layout sweep plus the spec files that match the Drill touched) or tags (`@layout`, `@axe`) with `--grep`.

- [ ] Document in `CLAUDE.md`'s Testing section in one line: quick check while working, full gate before commit.
- [ ] Shows the time for a one-file change.
