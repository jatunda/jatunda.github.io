# 03: Wrong-answer feedback and Give up

**What to build:** Full wrong-answer feedback. A short buzzer is generated in the browser, with a mute toggle. Only the card area shakes, not the whole page, and the wrong selection flashes red, then clears so you retry the same Puzzle. A Give up button reveals a Set. Feedback text is announced to screen readers.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] A wrong pick plays a short buzzer (no audio file) unless muted.
- [ ] A mute toggle is available.
- [ ] Only the card area shakes; the selection flashes red and then clears; the same Puzzle stays up.
- [ ] Give up highlights a valid Set and then lets you move on with Next.
- [ ] Correct, wrong and give-up messages go to a screen-reader live region.
- [ ] Playwright: a wrong pick keeps the same Puzzle and clears the selection; Give up reveals a valid Set; axe scan passes.
