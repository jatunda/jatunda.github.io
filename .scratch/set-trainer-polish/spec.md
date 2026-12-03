# Spec: Set Trainer polish

Status: ready-for-agent

Follows `.scratch/set-trainer/spec.md` (the original build, tickets 01–10, all resolved). Vocabulary follows the root `CONTEXT.md`. This round adds three terms there: **Hint**, **Reveal** and **Instructions**.

## Problem Statement

The Set Trainer works, but it is clumsy to use day to day:
- The controls take too much room: the tab row and the Level row on desktop, and the whole top area on a phone. The cards then end up smaller than they need to be.
- Keyboard keys run 1–9 then letters, which has nothing to do with where the cards sit.
- Give up is all or nothing.
- Wrong-answer messages read like debug output ("color: red, green, green").
- Solving gives no positive feedback.
- The Instructions take space even after you know a Drill well.
- The stats always take space.

## Solution

### Layout and navigation
- **Drill picker.** On desktop (window at least about 700px wide), a left sidebar holds the drill tabs as a vertical list, then the Level control, then the icon buttons at the bottom. Below about 700px wide (or under about 520px tall, such as a phone held sideways), one compact top row holds a drill `<select>`, an Easy/Medium/Hard segmented control and only the ⚙ button, so the select has room for full Drill names; on a phone the ⚙ popover also opens Stats (decided by Eric after the first build). The h2 drill title goes; the h1 stays on desktop and is hidden or shrunk on a phone. Drill names do not change.
- **Card layout.** Every Spread is laid out in exactly **3 rows or 3 columns**, with portrait or landscape cards (landscape cards stack their symbols side by side). The page computes all four combinations and picks the one with the biggest cards that all fit without scrolling. On a window too short for that (cards would be under about 44px on their short side, such as a phone held sideways), the page scrolls instead: the header, Instructions and deck count scroll off, and once scrolled past them the cards, tray, status line and buttons all fit on screen (decided by Eric after review). In Full Game this is decided for 18 cards at the deal; a rare 21-card table may then have cards a little under 44px (about 37 to 42px, for example on 360 to 390px wide phones, a 500x400 window, or 39px at 480x260), because with the direction and orientation kept, scrolling cannot make them bigger, and existing cards do not move (decided by Eric). In Complete the Card on a window under about 300px tall, the Value grid, status line and buttons cannot all show at once with 44px Values: the board grows so that every Value and Next can be scrolled to, whole and uncovered. The same goes for every Drill with a Spread on such windows (for example 400x240, 480x260, 568x240, 280x400): where three lines of 44px cards plus the status line and buttons cannot fit, the board grows so the cards keep at least 44px on their short side and every card and Next can be scrolled to, whole and uncovered (decided by Eric). The Full Game 21-card exception above still applies. If Reveal answer is wider than Hint and wraps the buttons onto their own row on such a window, the page follows so that Next stays on screen when it was wholly on screen before; otherwise the page does not move (decided by Eric). A card's long side is capped at about 200px. The given cards sit in a tray above the Spread in a 3-column layout, or to its left in a 3-row layout, and the tray counts toward the fit.
- **Given cards** sit in a flat, shaded tray with no visible label, so they read as "not clickable" next to the Spread's card buttons.

### Keys
- **Card keys follow the grid.** In a 3-column grid, rows 1–4 use `1 2 3` / `q w e` / `a s d` / `z x c`; rows 5–8 move one block right: `4 5 6` / `r t y` / `f g h` / `v b n`. In a 3-row grid, columns extend to the right: `1 2 3 4 5 6 7…` / `q w e r t y u…` / `a s d f g h j…`. Complete the Card's Value grid is always `1 2 3` / `q w e` / `a s d` / `z x c` (one row per attribute).
- **Space = No Set call. Enter = Next** (and New game). `0` and `n` lose their old meanings.
- **Key labels** are a setting (On / Off / Device default). Keys work whether or not labels are shown. With labels hidden, the Instructions do not mention keys.

### Full Game growth
- When cards are dealt (a correct No Set call), they are added as one new row or column at the end of the grid's long side, so existing cards and their keys stay put. Existing cards move as little as possible: the grid's direction and card orientation are chosen at deal time to give the biggest cards at 18 cards (so a phone does not end up with tiny cards) and recomputed only on resize, and cards shrink only as much as the new line needs. The grid stays centred at the deal, so when a new line does not fit beside it, the grid slides only as far as the line needs (decided by Eric: a centred table over a fixed start edge).

### Hint and Reveal answer
- The Give up button becomes **Hint**. (Set or No Set, and Pick the Completer on Easy, have no Hints: the button is Reveal answer from the start.) Each Hint reveals more of the answer. When the next step would give the full answer, the button becomes **Reveal answer**. The button is neutral, not red, in both states.
- A solve after a Hint counts as solved, but not first-try, and it ends the streak.

### Feedback
- **Wrong-answer messages are plain English** (see ticket 02). No page text uses contractions.
- **Success:** a short generated chime and a small confetti burst on every solve, and a bigger burst at Full Game's game over.
- **Shake:** unchanged, but now a setting.
- **Auto-advance:** the Next button fills left to right over the 1.5s before it moves on. Pressing Next skips the wait.

### Settings
- The mute button becomes a speaker icon.
- A ⚙ popover holds:
  - **Sound** (On/Off, the same setting as the mute icon)
  - **Confetti** (On / Off / Device default)
  - **Shake** (On / Off / Device default)
  - **Key labels** (On / Off / Device default)

  Device default means: confetti and shake are off when the device asks for reduced motion; key labels show when the device has a fine pointer with hover (a mouse or trackpad). All of these are saved in browser storage like the existing settings.

### Instructions
- The Instructions can be collapsed. A collapsed Drill shows a small "ⓘ How to play" toggle.
- **Initial state, per Drill:**
  - If you have ever toggled the Instructions for this Drill, they start the way you left them.
  - Otherwise they start collapsed once you have completed the Drill 3 or more times. Completing means a solved Puzzle, or a finished Full Game.

  The completed count and the toggle are saved in browser storage. This is a deliberate small exception to "stats last for the sitting only".
- Set or No Set's Instructions state the **50% chance** of a Set.

### Stats
- Stats move into a popover opened by a small stats icon. It closes on Esc or a click outside.
- Adds **Median time** beside the average, both over solved Puzzles.
- Full Game's game-over summary stays on the page.

### Generation
- Pick the Completer: Hard has **9** cards (sizes 3 / 6 / 9).
- Pick the Completer and Pair Up, Hard: **0 decoys 50%, 1 decoy 1/3, 2 decoys 1/6** of the time.

## Implementation Decisions

- The existing split stays: domain rules in `set_trainer/logic.js` (pure, Node-tested), drawing and wiring in `set_trainer/page.js`. Plain JavaScript, no libraries, no build step. Confetti and the chime are hand-written (canvas or DOM, and Web Audio).
- **Pure helpers belong in `logic.js` and get Node tests:**
  - layout choice: available size, card count and tray size → layout;
  - key assignment: layout → key per position;
  - the Hint ladder per Drill;
  - message wording;
  - Instructions initial state;
  - median.
- Settings parsing (`parseSettings`) grows the new fields, with the same keep-valid-else-default rule.

## Testing Decisions

- Same seams as before:
  - Node tests on `logic.js`, with seeded loops for generation odds.
  - Playwright on the page, with seeded `?seed=`, plus axe scans of each Drill, the settings popover and the stats popover.
- Existing e2e tests that press `n`, `0` or digit keys, click "Give up", or read stats inline must be updated to the new keys, labels and popover.
- Layout: unit-test the layout choice. Then, as in the first build, check by eye at phone and desktop widths, including Full Game at 15, 18 and 21 cards.

## Out of Scope

- Renaming Drills.
- Saving stats (other than the per-Drill completed count) between sittings.
- A layout free of the 3-rows-or-3-columns rule.
- A red Give up button (original task 15). It is dropped, since the button is now Hint or Reveal answer.

## Resolved item

- **Full Game, a Set found when the table is not refilled** (more than 12 cards on the table, or the deck empty). As in a real game of Set, the cards from the last row or column move into the gaps, so the grid shrinks by one line and every other card stays put. Confirmed by Eric (ticket 13).
