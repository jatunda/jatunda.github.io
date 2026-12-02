# 10: Collapsible Instructions; 50% wording

Status: ready-for-agent
Blocked by: 02, 03

**What to build:**
- Rename the Instructions element (today `#hint` in `set_trainer.html` and `hintEl` / `TEXT[...].hint` in `page.js`) to `instructions`, since **Hint** now means the button in ticket 11.
- The Instructions can be collapsed. One toggle button, always present, with `aria-expanded` and `aria-controls`:
  - collapsed, it shows a small "ⓘ How to play";
  - open, it shows a small "Hide" next to the text.
- **Initial state per Drill, on load and on switching Drill:**
  1. If you have ever toggled this Drill's Instructions, use your saved state.
  2. Otherwise, collapsed if you have completed this Drill 3 or more times, else open.

  "Completed" means a solved Puzzle (Hints allowed once ticket 11 lands, Revealed / given up not) or a finished Full Game. The count is per Drill (all Levels together).
- **Storage:** one new browser-storage key (for example `setTrainer.instructions`) holding `{ [drillId]: { completed, open? } }`, read through a pure keep-valid-else-default parser and wrapped in try/catch like the settings. If storage is blocked, the page behaves as a first visit.
- **Set or No Set Instructions:** "There is a 50% chance that the Spread has a Set. Tap three cards that form a Set, or press No Set if there is none." Ticket 09 adds the key mention when Key labels are on; until then keep today's "(0)".
- No contractions in any Instructions.

- [ ] Pure `instructionsOpen({ saved, completed })` in `logic.js`, with Node tests at 0, 2, 3 and 4 completions and a saved override in both directions. Node tests for the storage parser (garbage, missing Drill, wrong types).
- [ ] e2e: a fresh visit shows the Instructions. After 3 solves and a reload they start collapsed. A manual toggle persists after a reload and wins over the count. Completions in one Drill do not collapse another. axe passes in both states.
