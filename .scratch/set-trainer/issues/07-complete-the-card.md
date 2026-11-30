# 07: Complete the Card

**What to build:** The Complete the Card Drill (no Levels). Two cards are shown with four rows (number, shape, color, shading) of three Value buttons each. Each row is graded the moment you pick. A wrong pick buzzes and explains the rule for that attribute (e.g. "red + green → purple: when two differ, take the third"; "both striped → striped: when two match, keep it"), and you keep picking until the row is right. Once all four rows are right, the completing card is drawn and the Puzzle is solved.

**Blocked by:** 04

**Status:** ready-for-agent

- [ ] Four rows of three named Value buttons; each pick is graded immediately.
- [ ] A wrong pick gives the wrong-answer feedback plus the rule explanation; you can keep picking in that row.
- [ ] Any wrong pick means the Puzzle isn't a first-try success.
- [ ] Once all rows are correct, the completing card is shown and the Puzzle counts as solved.
- [ ] Give up fills in the answer. Values have keyboard shortcuts. Stats work.
- [ ] Playwright: seeded wrong-then-right picks show the explanation and then solve; axe scan passes.
