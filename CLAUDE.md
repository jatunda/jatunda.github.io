## Agent skills

### Issue tracker

Issues live as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Testing

UI tests: window sizes come from `_test/e2e/sizes.js`; add a size there with its reason, never inline.
Quick check while working: `cd _test && npm run test:quick` (unit tests plus the e2e specs the uncommitted changes can affect); the full gate before every commit.
QA pass: use the committed tools in `_test/qa/` (measure, screenshots, pixel compare against a base ref); see `_test/qa/README.md`.
Checking a change: every commit runs only the test gate (`cd _test && npm test`). One QA pass and one code review per ticket or before going live, scoped to what changed; a small follow-up fix (wording, comments, tests) gets no new QA, and a screen change gets a QA at only the window sizes it touches. After review fixes, re-review only the fix commits; a round whose findings are all P3 gets no re-review and no QA. This overrides a skill's "fix, then QA and review again" loop.
