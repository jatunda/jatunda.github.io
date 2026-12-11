# 03: Wrong answers as a toast, no status line, Complete the Card Hint line

Status: closed

**What to build:** Fixes the bug where a long wrong-answer message resizes the cards. Nothing that happens during play changes a card's size or position.
- The status line goes. A visually hidden live region keeps announcing every message (wrong answers, Hints with card names, solves, Reveals, No Set results) to screen readers.
- A wrong answer shows a **toast**: just above the action row over the bottom edge of the board, drifting up and fading over about 2.5 s (fading only under reduced motion), ignoring taps so it never blocks a card or button, and replaced by any newer toast.
- Short wording: "Wrong: 2 are red, 2 are diamonds" (number reads "2 have 3 symbols") for a wrong trio in every Drill with cards; Find a Set, Set or No Set and Full Game now explain too. A wrong Value: "Wrong: red and green are different, so it's the third color" / "Wrong: both are oval, so it's oval too". A wrong No Set call: "Wrong: there is a Set".
- No text on success or Reveal: colour, chime and confetti for a solve (a correct No Set call's confetti starts at the No Set button); the Reveal's marks on the cards.
- Hints only highlight (outline, filled-in Value); no sentence on screen.
- Only what was wrong shakes (the picked cards, the wrong Value, or the No Set button), smaller and quicker: about 3 px, about 4 wiggles in 0.3 s. The Shake setting still controls it.
- Complete the Card only: a Hint line under all the buttons shows the latest Hint's reasoning ("Both cards are red, so the third is red too." / "Red and green are different, so the third is purple." / "1 and 2 are different, so the third has 3 symbols."). It is empty until a Hint, shows nothing on correct Values, clears with the next Puzzle, and always reserves the height of its longest message at the current width.
See the spec's "Feedback without text".

**Seams:** the logic module's public interface (unit tests); the page in a browser (Playwright).

- [ ] Unit: wrong-trio wording for each attribute's phrasing and for several broken attributes
- [ ] Unit: wrong-Value wording for same and different Values; the wrong No Set call message
- [ ] Unit: every Drill that answers with cards explains a wrong trio
- [ ] Unit: Complete the Card's Hint reasoning for same and different Values of each attribute
- [ ] E2E: card and Value boxes are identical before, during and after a wrong pick (toast and shake), in every Drill, at phone and desktop sizes, with a long message
- [ ] E2E: at every size in `sizes.js`, each Drill's card size is at least today's
- [ ] E2E: the toast appears and is gone after its time; a click at its position reaches the card underneath; a second wrong pick replaces it; its text reaches the live region
- [ ] E2E: only the wrong elements shake
- [ ] E2E: no visible text on a solve or Reveal; Hints show no sentence (but the live region gets it)
- [ ] E2E: the Complete the Card Hint line fills on a Hint and keeps the same height from empty to filled
- [ ] Existing tests that read the status line updated to the live region or the visible marks

## Comments

**2026-12-10, Eric's decision (implementation):** the criterion "each Drill's card size is at least today's" has one exception. With the status line gone, 17 states (QA counted 17; the follow-up reported 16) at 6 small windows (320x480, 568x320, 640x360, 280x400, 500x400, 400x480) used to scroll and now fit, with smaller cards (Spread cards at least 44 px, tray cards at least 33 px). The spec carries this. `_test/e2e/card-size.spec.js` allows exactly those states, and only when the page no longer scrolls (commit 4b8fe6e). The Hint line sits beside the buttons where both fit, and under them where they don't.

**2026-12-11:** closed. Shipped to master and deployed to GitHub Pages in c069852.
