# 06: Committed QA tools, so QA passes stop rewriting scripts

Status: ready-for-agent

**Why:** each QA agent pass in the Set Trainer polish run (QA1–QA6, qa14) wrote its own Playwright drivers from scratch: measuring cards/Values/Next at a list of sizes, scrolling and hit-testing (`elementFromPoint`), screenshots per Drill and Level, and pixel comparison against a base commit served from a second worktree. That is most of the 9–20 minutes per pass. The scripts live in scratch folders (`run/qa*/scripts/`) and are lost.

**What to build:** `_test/qa/` with documented, reusable tools, run with `node`:
- `measure.js --sizes <group>`: for every Drill and Level (and Full Game 12–21 by a stacked deck), the smallest card/tray/Value, page and board height, whether Next is reachable and uncovered; JSON out.
- `screens.js --sizes <group> --out <dir>`: screenshots per Drill/Level, top and bottom.
- `compare.js --base <ref>`: serves the base ref from a temporary worktree on its own port (`server.js` `portFor`), takes the same screenshots on both, reports pixel differences.
Start from the best of the existing scripts in the scratchpad (`run/qa14/scripts/`, `run/qa6/scripts/`, `run/qa5/scripts/`) if they still exist, else from the sweep's measuring code. Sizes from `sizes.js`.

- [ ] A README section (or `_test/qa/README.md`) that a QA agent is pointed to from `CLAUDE.md`'s Testing section in one line.
- [ ] Each tool run once and its output shown; the compare tool finds a planted 1px CSS change and reports none on identical code.
