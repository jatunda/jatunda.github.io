# 06: Previous answer

Status: ready-for-agent
Blocked by: 04, 05

**What to build:** Look back at the **Previous answer** after the page has moved on.
- A button with the clock-with-arrow icon (prototype option P2) at the left of the action row, shown once there is a Previous answer. Backspace toggles it; Esc, Backspace or a click outside closes it (Backspace is let through while this popover is open).
- A popover like Stats shows: in Puzzle Drills, the last finished Puzzle's given cards plus its answer cards, solved or Revealed (Complete the Card: the two given cards and the completing card); for a "no Set" answer in Set or No Set, that Spread with every card struck through; in Full Game, the whole table as it was before your last Set or correct No Set call, with the Set marked (Reveal outline) or every card struck through.
- No wrong picks shown. Clears on a Drill or Level change and when a new Full Game starts. It can be opened mid-Puzzle; the Puzzle's time keeps counting.
See the spec's "Previous answer" and the glossary's **Previous answer**.

**Seams:** the logic module's public interface (unit tests); the page in a browser (Playwright).

- [ ] Unit: the Previous answer's content for each Drill, including a "no Set" answer, a Full Game Set and a Full Game No Set call
- [ ] E2E: the button appears after the first finished Puzzle; it and Backspace open the popover; Backspace and Esc close it
- [ ] E2E: the popover shows the right cards and marks for a solved Puzzle, a Revealed Puzzle, a "no Set" answer and both Full Game cases
- [ ] E2E: it clears on a Drill change, a Level change and a new Full Game
- [ ] E2E: opening it mid-Puzzle doesn't stop the time Stats records
- [ ] Axe scan of the popover passes
