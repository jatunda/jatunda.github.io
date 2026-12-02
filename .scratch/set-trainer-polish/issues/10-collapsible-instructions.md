# 10: Collapsible Instructions; 50% wording

Status: ready-for-agent
Blocked by: 02, 04

**What to build:**
- The Instructions (today `#hint` in the code; rename it to `instructions`) can be collapsed. When collapsed, a small "ⓘ How to play" toggle shows. The toggle has `aria-expanded`.
- **Initial state per Drill, on load and on switching Drill:**
  1. If you have ever toggled this Drill's Instructions, use your saved state.
  2. Otherwise, collapsed if you have completed this Drill 3 or more times, else open.

  "Completed" means a solved Puzzle (Hints allowed, Revealed not) or a finished Full Game. The count is per Drill (all Levels together) and saved in browser storage.
- **Set or No Set Instructions:** "There is a 50% chance that the Spread has a Set. Tap three cards that form a Set, or press No Set if there is none." Add the key mentions only when Key labels are on (ticket 09).
- No contractions in any Instructions.

- [ ] Pure `instructionsOpen({ saved, completed })` in `logic.js`, with Node tests at 0, 2, 3 and 4 completions and a saved override.
- [ ] e2e: a fresh visit shows the Instructions. After 3 solves and a reload they start collapsed. A manual toggle persists after a reload.
