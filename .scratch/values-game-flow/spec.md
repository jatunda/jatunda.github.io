# Values game: Sort to a Top 10

Tickets: `issues/01` to `06` (this spec is their parent).

Builds on `.scratch/values-game/spec.md` (the live Values game) and its glossary `values-game/CONTEXT.md`. This spec replaces that page's flow: the Shortlist, Strong pass, Matchups and Top 3 go, and the Sort, Pare-down or Top-up, Confirm, Order and Top 10 come in. The look stays: look C, Quicksand, saturated Blush & plum, light only.

## Problem Statement

The live Values game finds only a Top 3, and its A-or-B Matchups are the hardest kind of choice: two values you care about, side by side, again and again. Ticking from a wall of 72 tiles is also a lot to take in at once. The owner wants a calmer, more contemplative way to find which values matter most, ending in an ordered Top 10, with every mistake easy to undo.

## Solution

The visitor meets one Value at a time and sorts it into one of three Piles: *A little*, *Some* or *A lot*. The card is tossed into the Pile's button. Then they get to exactly 10. If more than 10 matter *A lot*, they let some go one at a time (Pare-down). If fewer, they add from *Some*, and from *A little* if needed (Top-up). They see their 10 once (Confirm), then tap them into order, most important first (Order). The result is their Top 10, ranked, all on one screen, and it is kept for their next visit. An Undo/Back button sits at the foot of every screen. Undo takes back the last tap, Back returns to the screen before, all the way back to the first card. Screens change with slow fades, and tiles glide rather than jump.

## User Stories

1. As a visitor, I want to see one Value at a time, so that I can think about each on its own.
2. As a visitor, I want the question "How much does this matter to you?" above the card, so that I know what I'm judging.
3. As a visitor, I want three answers side by side, from left to right *A little*, *Some*, *A lot*, so that I can answer with one tap on a phone.
4. As a visitor, I want the 72 Values in a new random order every Run, so that the same Values don't always come first, when I'm freshest.
5. As a visitor, I want the card I answered to be tossed into the button I tapped, so that it feels like putting it on that pile.
6. As a visitor, I want the next card already waiting underneath, so that I never look at an empty space.
7. As a visitor who answers quickly, I want every tap to count even while a card is still flying, so that I never lose an answer.
8. As a visitor, I want a progress bar and "N of 72" at the foot of the Sort, so that I know how far I have to go.
9. As a visitor who has more than 10 Values in *A lot*, I want to narrow them to exactly 10 by letting them go one at a time, so that I end with a Top 10.
10. As a visitor narrowing to 10, I want a Value I let go to fade out where it was, and only then the rest of its column to slide up, so that the change is calm and easy to follow.
11. As a visitor narrowing to 10, I want a Value I let go to appear, greyed, under "Let go", so that I can still see it.
12. As a visitor narrowing to 10, I want to tap a greyed Value to bring it back, so that I can change my mind.
13. As a visitor narrowing to 10, I want the columns to stay balanced as Values go, so that the screen stays tidy.
14. As a visitor who has reached 10, I want those 10 to look picked (a plum edge, a soft glow and a tick), not greyed, so that reaching 10 feels like a choice made.
15. As a visitor who has reached 10, I want no more Values to be let go, so that I can't drop below 10 by mistake.
16. As a visitor narrowing to 10, I want a count ("14 left · let go of 4 more") and a Continue button that works only at 10, so that I know what's left to do.
17. As a visitor who has fewer than 10 Values in *A lot*, I want to add from *Some* until I have 10, so that I still end with a Top 10.
18. As a visitor topping up, I want my *A lot* Values already picked at the top, so that I only add what's missing.
19. As a visitor whose *A lot* and *Some* make 10 or fewer, I want both already picked, so that I have less to tap.
20. As a visitor topping up, I want to be able to unpick any picked Value, including the preselected ones, so that nothing is locked.
21. As a visitor whose *A lot* and *Some* together make fewer than 10, I want the *A little* Values offered as well, below the others, so that I can still reach 10.
22. As a visitor topping up, I want a count ("7 of 10 · add 3 more"), the other tiles closed once I have 10, and Continue working only at 10, so that I land on exactly 10.
23. As a visitor with exactly 10 in *A lot*, I want to go straight to my 10, so that I'm not asked to narrow or add.
24. As a visitor, I want to see my 10 once on their own ("Your 10") before ordering them, so that I can take them in.
25. As a visitor, I want to put my 10 in order by tapping the one that matters most, then the next, so that each step is a single, simple choice.
26. As a visitor ordering, I want each tapped Value to glide into a numbered list above the ones left, so that I see my order build up.
27. As a visitor ordering, I want the last Value placed for me after the ninth tap, so that I don't make a choice with only one option.
28. As a visitor on a phone held upright, a tablet or a computer, I want my Top 10 shown ranked 1 to 10, all on one screen without scrolling, so that I can see it whole.
29. As a visitor, I want a Try again button on my Top 10, so that I can do another Run.
30. As a visitor, I want an Undo/Back button always on screen, at the foot of every screen, so that I can fix a mistake at any moment.
31. As a visitor, I want the button to say "Undo" when it takes back my last tap on this screen, and "Back" when it returns to the screen before, so that I know what it will do.
32. As a visitor, I want Undo/Back to reach all the way back to the first card, so that no mistake is permanent.
33. As a visitor, I want Undo to snap back without animation, so that undoing is instant.
34. As a visitor, I want the move between screens to fade slowly out and in, so that the game feels calm and contemplative.
35. As a visitor whose device asks for reduced motion, I want fades only, with nothing flying, sliding or spinning, so that the page doesn't make me feel unwell.
36. As a returning visitor, I want to see my last Top 10 ("Your last top 10") with Try again, so that I can look at it again.
37. As a returning visitor who saved a Top 3 with the old version, I want the page to open on the first card, so that I'm not shown a broken result.
38. As a visitor who reloads or leaves mid-Run, I want the Run discarded, so that there's no half-finished state to deal with.
39. As a visitor, I want my results kept only in my own browser, so that nobody else sees them.
40. As a keyboard user, I want to do a whole Run (answer, let go, bring back, add, order, Undo/Back, Try again) with the keyboard, so that I don't need a mouse or touch.
41. As a screen-reader user, I want the card, the answers, the tiles (picked or let go), the order so far and the Top 10 announced clearly, so that I know where I am.
42. As a visitor on a phone, I want every screen to fit the width, with tap targets of at least 44px, so that I can use it comfortably.
43. As a visitor on a computer, I want the same centred column, with more tile columns where it is wide enough, so that it doesn't stretch.
44. As the owner, I want the same list of 72 Values in its one editable file, so that I can change the list without touching the logic.
45. As the owner, I want the page to pass this repo's test gate, so that a later change doesn't quietly break it.

## Implementation Decisions

- **Where:** the same `values-game/` folder and URL. The page module, the logic module and the stylesheet are reworked; the Values list, fonts and palette stay. The words that describe the game change to the new flow: the page's meta description, and the home page link's text in both of its page lists (now "find the three personal values that matter most to you, two at a time"), for example "sort your personal values and find your top 10". The old flow's code (the Shortlist, the Strong pass, the Matchups, the Top-3 method and its bound) is removed, along with its tests.
- **Glossary:** `values-game/CONTEXT.md` is updated. New: **Sort**, **Pile**, **Pare-down**, **Top-up**, **Confirm**, **Order**, **Top 10**. Retired: Shortlist, Strong pass, Matchup, Top 3.
- **Logic module** (UMD, pure, no DOM, like today): it owns the Run as plain data and every rule. Each action takes a Run and returns a new Run, and never changes the one it was given. That makes Undo a stack of earlier Runs, kept by the page.
  - `startRun(values, random)`: a Run on the Sort, with the Values shuffled.
  - `answer(run, pile, columns)`: Sort answers; `pile` is `little`, `some` or `lot`. The last answer moves the Run on to Pare-down, Top-up or Confirm. `columns` (2 or more) is how many tile columns the page has room for; it's used only when Pare-down opens.
  - `letGo(run, value)` and `bringBack(run, value)`: Pare-down.
  - `toggle(run, value)`: Top-up.
  - `toContinue(run)`: Pare-down or Top-up to Confirm, allowed only at 10.
  - `startOrder(run)` and `place(run, value)`: Order. The ninth `place` also places the tenth and finishes the Run.
  - `top10ToText(top10)` and `top10FromText(text)`: save and read back the Top 10. Text that is missing, broken or not exactly 10 different Values reads as nothing.
  - Actions that the rules don't allow are refused with an error, for example letting go at 10, a Value the Run doesn't hold, or an answer when the Run is past the Sort.
- **The Run's shape and rules**, from the prototype (branch `prototype/values-game-flow`, local, commit `2485f21`), trimmed:

  ```js
  // stage: "sort" | "pare" | "topup" | "confirm" | "order" | "done"
  { stage, deck /* shuffled Values */, i /* next card */, pile: { [value]: "little" | "some" | "lot" },
    cols: [[...], ...] /* Pare-down columns */, letGo: [...], chosen: [...] /* Top-up */,
    ten: [...], ranked: [...] }

  // After the last card:
  if (lot.length > 10) { stage = "pare"; cols = lot dealt round-robin into `columns` columns; letGo = []; }
  else if (lot.length < 10) { stage = "topup"; chosen = lot.length + some.length <= 10 ? lot.concat(some) : lot; }
  else { stage = "confirm"; ten = lot; }

  // Pare-down balance, after every letGo: while one column is 2 or more longer than the shortest,
  // its last Value moves to the end of the shortest.
  function balance(cols) {
    for (;;) {
      const lens = cols.map((c) => c.length), L = lens.indexOf(Math.max(...lens)), S = lens.indexOf(Math.min(...lens));
      if (lens[L] - lens[S] < 2) return;
      cols[S].push(cols[L].pop());
    }
  }
  // letGo appends to the end of letGo; bringBack puts the Value at the end of the shortest column.
  ```

  The order of `ten` on Confirm and in Order follows the list's own order.
- **Undo/Back:** the page keeps the stack of earlier Runs. Try again empties it, so the new first card has nothing to undo. The button is "Undo" when the Run on top of the stack is on the same stage as now, "Back" when it is on an earlier one, and disabled when the stack is empty. On "Your last top 10" (no Run) it is disabled. A Back that changes stage uses the stage fade; an Undo within a stage redraws at once, with no glide.
- **Screens:**
  - **Sort:**
    - The heading reads "How much does this matter to you?". Below it is a stack of two cards: the current one, and the next one under it (none under the last).
    - Then three buttons in one row: *A little* (plain), *Some* (pale plum), *A lot* (plum).
    - A fixed foot holds the progress bar, then Undo/Back and "N of 72".
  - **Narrow it to 10** (Pare-down):
    - The line reads "These all matter a lot to you. Tap one to let it go, until 10 are left. Tap a greyed one to bring it back."
    - The tiles sit in hand-kept columns. The page passes 2 or more `columns`: as many 9rem tiles (with 8px gaps) as fit the column, so 2 on a phone and up to 4 on a desktop. The count is fixed when the Pare-down opens.
    - Under them sits a "Let go" group of greyed tiles (dashed outline, faded).
    - At exactly 10, the kept tiles get a plum edge, a blush ring, a soft shadow and a tick, and refuse taps (announced as unavailable).
    - The count line reads "14 left · let go of 4 more", or "Your 10" at 10. A Run never holds fewer than 10 here. Continue works only at 10.
  - **Make it 10** (Top-up):
    - The line reads "Your top values are already picked. Add more until you have 10."
    - The tiles are in groups: "Matter a lot", "Matter some", and "Matter a little" only when *A lot* plus *Some* make fewer than 10.
    - Each tile is a toggle with aria-pressed; no tile is locked. Once 10 are picked, the unpicked tiles are disabled and the picked ones glow as above, each with its tick.
    - The count line reads "7 of 10 · add 3 more", or "Your 10" at 10. Continue works only at 10.
  - **Your 10** (Confirm): the line reads "Take a moment with these. Next you'll put them in order." The 10 sit in a two-column grid. The foot holds Undo/Back and "Put them in order".
  - **Order:**
    - The heading reads "Which matters most?" first, then "Which comes next? (#N)". The line reads "Tap the one that matters most of those left."
    - The numbered list placed so far sits above the tiles left.
    - The foot holds Undo/Back and "N of 10 placed".
  - **Your top 10:** a compact ranked list (rank badge, Value), the first a little larger. The foot holds Undo/Back and Try again, which starts a new Run on the first card. A returning visitor gets "Your last top 10".
  - Every Run screen has a step label: the Sort shows "N of 72"; then "Step 2 of 4" (Pare-down or Top-up), "Step 3 of 4" (Confirm) and "Step 4 of 4" (Order).
- **Fit:** on "Your top 10", the heading and all 10 rows fit above the fixed foot without scrolling in every window at least 480px tall in `_test/e2e/sizes.js`: `phoneSmall` (320×480), `phoneNarrow`, `phoneShort`, `phone`, `phoneTall`, `tablet`, `laptopShort`, `laptop`, `laptopTall` and `desktop`. Shorter windows (landscape phones, the very short sizes, `tiny`, `smallWindow`) can't hold 10 rows and scroll, with the foot still fixed. The prototype measured the last row's bottom at 394px against the foot's top at 411px.
- **Motion** (timings from the prototype; the page's motion code is the one place to tune them):
  - **Stage change:** fade out 0.6s; swap and scroll to the top; fade in 0.6s.
  - **Sort toss:**
    - The answer is applied at the tap. A copy of the old card then flies off over the new top card, behind the answer buttons.
    - It takes 560ms with no fade. The card hops to its peak at 33% of the toss (up 36px; sideways a quarter of the way to the button plus 18px to a random side, so it can hop away from the button first; scale 0.62), pausing about 100ms near the top, then drops into the button's centre at scale 0.2, hidden behind it.
    - It spins 14–24° to a random side, half of that by the peak.
    - Keyframe easings: `cubic-bezier(.2,.8,.5,.92)` up and `cubic-bezier(.4,.12,.8,.6)` down.
    - The button then squashes and wobbles over 480ms, starting at 500ms.
    - Taps during the toss are answered at once.
  - **Pare-down letting go:**
    - The tapped tile fades out in place over 400ms (to scale 0.94). Meanwhile its greyed copy fades in at the end of "Let go", and nothing else moves.
    - Then every tile that moved glides over 450ms (`cubic-bezier(.2,.7,.2,1)`) to its new place: the column closing up, and any balancing move between columns.
    - Taps on kept tiles are ignored during the 400ms fade. A tap during a glide first finishes that glide.
  - **Other changes within a stage:** bringing back, Top-up picks and Order placing glide (450ms) and ease into their new look; new tiles fade in over 350ms.
  - **Reduced motion** (`prefers-reduced-motion: reduce`):
    - Fades only: no translate, rotate or scale anywhere. A Sort answer fades the old card out over the new one.
    - A let-go tile fades out, then tiles fade into their new places. Stage fades stay.
- **Saved Top 10:** one new storage key, `values-game:top10`, holding the 10 Values in order. It is written only when a Run finishes, replacing any earlier one. Backing out of a finished Top 10 into Order does not unsave it; finishing again replaces it. Leaving or reloading discards only the unfinished Run. and every access is wrapped in try/catch. The old `values-game:top3` key is never read or written again: a visitor whose only saved result is an old Top 3 sees the first card.
- **Focus and announcements:**
  - **Screen changes:** focus goes to the new screen's heading.
  - **Sort:** focus stays on the answer button pressed, and the new card's Value is announced through a polite live region.
  - **Pare-down:** after letting go, focus moves to the tile that now fills that place in the column, or to the column's last tile. After bringing one back, focus moves to that tile in its new place.
  - **Order:** focus moves to the first tile left.
  - **Never lost:** focus never falls to the page body.
- **Quick check:** `_test/quick.js` still maps only Set Trainer and the top-level pages, so a change under `values-game/` makes the quick check run every spec. That's slow but safe, and stays as is.

## Testing Decisions

- **A good test checks what a visitor or the module's caller sees,** not how it's done: Runs in and Runs out for the logic, and the screen in the browser. No test reads private state.
- **Seam 1, the logic module in Node** (`node --test`). Prior art: `_test/unit/values-game-logic.test.js` and `_test/unit/values-game-saved.test.js`. It covers:
  - the shuffle: every Value appears once in the deck, and a different random source gives a different order;
  - stage routing after the last card: more than 10 *A lot* goes to Pare-down, fewer to Top-up, exactly 10 to Confirm;
  - Pare-down: the round-robin deal; `letGo` appends to "Let go"; `bringBack` adds to the shortest column; balancing is checked by the column lengths after a sequence of moves, including a case where the last Value moves across; at 10, `letGo` is refused;
  - Top-up: preselection with *A lot* plus *Some* at 10 or fewer, and with more; toggling; a pick past 10 is refused; continuing is refused below 10;
  - Order: a tapped Value is placed; the ninth place finishes the Run with the tenth;
  - immutability: no action changes the Run it was given;
  - errors: actions outside their stage, or on a Value the Run doesn't hold, are refused with errors;
  - saving: the text round-trips, and garbage reads as nothing (wrong length, duplicates, an old Top 3).
- **Seam 2, the page in a browser** (Playwright, sizes only from `_test/e2e/sizes.js`, the shared harness in `_test/e2e/helpers.js` for no console errors and no outside requests). Prior art: `_test/e2e/values-game*.spec.js`. Tests reach the Pare-down and Top-up by sorting all 72 cards with the right answers. It covers:
  - full Runs through each route: more than 10, fewer than 10 with and without the "Matter a little" group, and exactly 10;
  - the Sort: the next card waits underneath (none under the last), and the progress bar and "N of 72" advance;
  - the Pare-down column count: 2 at `phone`, 4 at `desktop`;
  - reloading mid-Run discards it: the page opens on the saved Top 10, or on the first card;
  - focus and announcements: where focus lands after each kind of tap and screen change, never on the page body; the card's live region holds the new Value;
  - the Top 10 order matches the taps;
  - Undo and Back: the labels; Undo on each stage; Back across stages to the first card; disabled with nothing to undo;
  - the 10 refusing taps, and the 10 picked looking picked;
  - quick taps on the Sort (several within one toss) all count;
  - the foot staying in view on every screen, scrolled to the top and to the bottom;
  - the Top 10 fitting without scrolling in every window at least 480px tall;
  - saving: the saved Top 10, a returning visitor, an old Top 3 or garbage in storage, storage blocked, only `values-game:top10` written, and Back from the Top 10 into Order keeping the saved result;
  - the meta description and the home page link's new wording;
  - accessibility: no sideways scroll and 44px targets on every screen; axe on every screen, emulating both light and dark mode;
  - a whole Run by keyboard;
  - reduced motion: every animation that runs changes opacity only;
  - the font and light-only checks stay.
- **No frame-by-frame animation tests.** Motion is tuned by eye. The prototype's timings above are the record, and the QA pass looks at it.
- **QA:** a one-off pass driving the page at the tested sizes, as for the first version.

## Out of Scope

- Saving or sharing more than the latest Top 10, or sending results anywhere.
- Dragging to reorder, and changing the order after the Top 10 is shown (Undo covers it).
- Dark mode.
- Re-dealing the Pare-down columns when the window is resized while it is open.
- Changing the list of Values or the look (palette, font, look C).

## Further Notes

- The flow and every motion were settled with the owner in a clickable prototype over ten rounds: branch `prototype/values-game-flow` (local, not pushed; latest `2485f21`), published privately at https://claude.ai/artifact/TTveo4NQ76AHroAopFepAx. Its dark toolbar (scenario jumps, a motion switch) is prototype-only.
- In the prototype, motion plays even when the device asks for less, so the owner could see it. The real page follows the device, with fades only (decision above).
- Hang time at the top of the Sort toss: the owner tried about 200ms (too long), about 100ms (chosen) and 20–50ms (worse).
