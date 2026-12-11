# 06: Previous answer

Status: closed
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

## Comments

**Implementation choices (e4335e9), for Eric to confirm in the eye check:**
- When Backspace opens the popover, closing it returns focus to where it was before. Returning focus to the button, as Stats does, would make the next Space press the button instead of making a No Set call. Esc and the button behave as in Stats.
- To give the button its 52 px without shrinking cards:
  - At phone width the Next slot's flex basis is 0, so its label no longer wraps the row.
  - Under 360 px wide, No Set drops "(Space)". This only matters with Key labels on, just as New game drops "(Enter)".
  - The Hint line's basis went from 14em to 10em.
- The popover's cards are 36–64 px on their short side; below 36 px the popover scrolls.

**2026-12-11:** closed. Shipped to master and deployed to GitHub Pages in c069852.
