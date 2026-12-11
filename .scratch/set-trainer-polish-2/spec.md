# Spec: Set Trainer polish 2

Tickets: `issues/01`–`issues/10`.


Follows `.scratch/set-trainer-polish/spec.md` (polish round 1, tickets 01–14). Vocabulary follows the root `CONTEXT.md`. This round already added two terms there: **Auto-advance** and **Previous answer**. The design picks (icons, the Previous answer icon, the no-Set look) were made on the throwaway prototype page in `.scratch/set-trainer-polish-2/prototypes/index.html` (section numbers below refer to it).

## Problem Statement

The Set Trainer works, but daily use shows rough edges:
- Auto-advance always moves on after 1.5 s. You can't slow it down or turn it off, so a Puzzle you wanted to study is gone.
- Once a Puzzle has moved on, you can't look back at its answer.
- Next is small. With a mouse it takes more precision than it should, and on a phone the empty space under the buttons goes unused.
- A wrong pick shows a long message in the status line. When it doesn't fit, the status line grows and **the cards resize**. The shake moves the whole Spread, so it's hard to see which cards were wrong.
- Messages are text-heavy where a picture would do: Hints, Reveals and solves all write a sentence.
- Dimmed cards (Hint) and dimmed Values (out of play) give no reason when you tap them.
- Keyboard keys always start at the number row, even when the Spread has only 3 rows, where `q/a/z` sit better under the fingers.
- The phone bar has no Stats icon, only the word "Stats" inside Settings.
- The Set Trainer has no icon of its own, and no page of the site has a home-screen icon.

## Solution

### Auto-advance
- A new setting in the Settings popover, **Auto-advance**: Off / Instant / 1.5 s / 2.5 s. The default is 1.5 s, which is today's behaviour.
  - **Off:** Next always waits for you.
  - **Instant:** no fill. The solve still shows briefly (its colour, the chime and confetti), then the next Puzzle appears.
  - **1.5 s and 2.5 s:** the Next button fills over that time, as today.
- Instant is a short beat of about 300 ms with no fill, not 0 ms, so the solve's colour still shows.
- After a **Reveal** (a failed Puzzle), Next always waits, whatever the setting.

### Next and New game
- **Next is invisible while it can't be used, but keeps its space.** When it becomes usable it appears in place, and nothing on the page moves. While invisible it is also hidden from screen readers, and Enter does nothing (as today).
- **Sizes:**
  - **Mouse or trackpad** (fine pointer): about 52 px tall and at least 160 px wide. Exception: in a window under 700 px wide, Next takes just the width of the action row that the other buttons leave free, which can be under 160 px, so the cards keep their size (Eric's decision, 2026-12-10).
  - **Touch, phone-width window:** Next takes all the width of the action row that Hint and No Set leave free, and is about 56 px tall. Where the board has spare height (the chosen card layout leaves room above or below the cards, whether they're limited by width or by their size cap), Next grows taller into it, up to about 72 px. The cards never get smaller to make room for Next. The status line goes (it reserved about 2.8rem), and that frees more height than Next's extra 12 px of minimum height takes, so Next makes no window's cards smaller. With the status line gone, some small windows that used to scroll now fit without scrolling, with smaller cards (still at least 44 px on their short side), as the card layout rule says (Eric's decision, 2026-12-10).
  - Hint and No Set stay about as they are. Exception: in a window under 700 px wide, when the row wraps, Hint and No Set share each line's free width so every line fills the row; on Next's line, Next takes that width and the buttons beside it keep their own size (Eric's eye check, 2026-12-11).
- **Full Game:**
  - The slot holds **New game** instead of Next. It is the same size, green with white text (a green dark enough for readable white text). It is invisible while the game is on, and appears when the deck runs out. Enter starts it.
  - The game-over summary (Time, Sets found, Wrong picks, Wrong No Set calls) still shows, and its own separate New game button goes away.

### Previous answer
- A **Previous answer** button (clock-with-arrow icon, prototype option P2) sits at the left of the action row. It appears once there is a previous answer, and **Backspace** toggles it too.
- It opens a popover like Stats. Esc, Backspace or a click outside closes it. Backspace has to be let through the rule that ignores keys while a popover is open. The popover shows:
  - **Puzzle Drills:** the last finished Puzzle's given cards (if any) plus its answer cards, whether it was solved or Revealed. Complete the Card shows the two given cards and the completing card.
  - **Full Game:** the whole table as it was before your last Set or correct No Set call. If you took a Set, that Set is marked (the Reveal outline). If it was a No Set call, every card has the no-Set strike-through.
  - **A Puzzle whose answer was "no Set"** (Set or No Set): that Puzzle's Spread with the no-Set strike-through on every card.
- It shows no wrong picks. Apart from Full Game and a no-Set answer, it shows no full Spread.
- It clears when you change Drill or Level, and when a new Full Game starts.
- It can be opened mid-Puzzle. The current Puzzle's time keeps counting.

### Full Game deal animation
- New cards in a Full Game slide in from the deck count (where the deck sits) to their places, a few at a time with a short stagger, taking about 0.4 s in all.
- This applies to every deal: the opening 12, the 3 that refill a gap after a Set, and the 3 extra after a correct No Set call.
- With reduced motion they fade in without moving.
- Keys and taps work as soon as the deal starts, and the cards' final places and sizes are the same as without the animation.

### Key rows
- **3 or fewer rows of cards:** keys start at the `q` row. For a 3-column grid that is `q w e` / `a s d` / `z x c`. For a 3-row grid it is `q w e r…` / `a s d f…` / `z x c v…`.
- **4 rows:** `1 2 3` / `q w e` / `a s d` / `z x c`, as today. Complete the Card's Value grid (4 attribute rows) is unchanged.
- **5 or more rows** (Full Game with 15+ cards in 3 columns): as today, wrapping to the next block of 3 keys to the right.
- Keys follow the rows actually shown, so a Full Game that shrinks from 4 rows to 3 near the end moves its keys to the `q` row.

### Feedback without text (fixes the resize bug)
- **No status line.** Nothing that happens during play changes the size or position of a card. The one exception is Complete the Card's Hint line (below), and its space is always reserved.
- **Toast, for wrong answers and ruled-out explanations.** A wrong answer's toast is red; a tap on a ruled-out option explains why in a calmer grey toast (Eric's eye check, 2026-12-11).
  - It appears just above the action row, over the bottom edge of the board. It drifts up and fades over about 2.5 s. With reduced motion it fades without drifting.
  - It ignores taps (they pass through to whatever is underneath), so it never blocks a button or card.
  - A new toast replaces the one showing.
- **Toast wording:**
  - **Wrong cards, in every Drill with cards** (Pick the Completer, Pair Up, Find a Set, Set or No Set, Full Game): "Wrong: 2 are red, 2 are diamonds". There is one part per attribute where two cards match and one differs, and number reads "2 have 3 symbols". **Find a Set, Set or No Set and Full Game now explain too**: today only the first three Drills do.
  - **Wrong Value** (Complete the Card): "Wrong: red and green are different, so it's the third color" / "Wrong: both are oval, so it's oval too".
  - **Wrong No Set call:** "Wrong: there is a Set".
- **No text on success or Reveal.**
  - A solve or a correct No Set call shows its colour, chime and confetti only. For a correct No Set call, the confetti starts from the No Set button.
  - A Reveal marks its answer on the cards, with no "Here is a Set" or "Here is a pair".
- **Shake only what was wrong.**
  - The wrong picks themselves: all the cards of a wrong trio, both cards of a wrong pair, or the one card in Pick the Completer.
  - The wrong Value button, or the No Set button after a wrong No Set call.
  - The shake is smaller and quicker than today's: about 3 px side to side, about 4 wiggles in 0.3 s. The Shake setting still controls it.
- **Hints only highlight**, with no sentence. They keep today's marks: the outline on cards of a Set or pair, and the filled-in Value in Complete the Card.
- **Strike-through replaces dimming everywhere** (prototype option b): a faint diagonal line across the card or Value, with the content a little faded. It is used for:
  - Cards a Pick the Completer Hint rules out.
  - Complete the Card's Values that are out of play (the two others in a row you solved).
  - **"No Set here":** every card in the Spread, for a Full Game Hint on a table with no Set, a Reveal in Set or No Set when there was no Set, and a correct No Set call in Set or No Set. In Full Game, a correct No Set call deals its 3 new cards right away, with no strike-through first.
- **Ruled-out options explain themselves.** Tapping a struck-through option, or pressing its key, shows a toast and does nothing else: no pick, no wrong-pick count, no shake. The wording is:
  - **Card ruled out by a Hint:** "Not this one: it's green, but the third card is red." This names the attribute of the Hint that first ruled it out.
  - **Value out of play:** "Not this one: red and green are different, so the third is purple." This is the same reasoning as the Hint line.
  - **"No Set here" strike-through:** "There is no Set here."
- **Complete the Card's Hint line.**
  - This Drill only, beside the buttons where both fit on one row, and under them where they don't (as on phones), so the tray cards keep their size (Eric's decision, 2026-12-10). It shows the reasoning of the latest Hint: "Both cards are red, so the third is red too." / "Red and green are different, so the third is purple." / "1 and 2 are different, so the third has 3 symbols."
  - It is empty until a Hint, shows nothing on correct Values, and clears with the next Puzzle.
  - Its height is always reserved for its longest message at the current width, so nothing jumps.
- **Screen readers still hear everything:** every toast, Hint (including card names), solve, Reveal and No Set result goes to a visually hidden live region.

### Stats on a phone
- The phone's top bar gets the Stats chart icon next to ⚙, as long as the Drill select still shows full Drill names at 360 px wide. If it doesn't, Stats stays inside Settings, shown as the chart icon instead of the word.

### Icons
- **Set Trainer** gets its own icon (prototype section 5, option F2). It shows three fanned card outlines in the cyan of today's site icon, with a filled diamond on the front card. The front card hides the back cards' lines, and there is no fill and no background. It comes as the tab icon and as a 180 px home-screen icon, both transparent. iOS shows the transparent parts as black, and this is accepted.
- **The rest of the site:** today's spiral, redrawn as clean lines (prototype section 5, option S), replaces the site-wide tab icon at 16 and 32 px. It also becomes a transparent 180 px home-screen icon at the site root, which iOS picks up for every page without a link tag. Only the Set Trainer page links its own icons.

## User Stories

1. As a player, I want to turn Auto-advance off, so that I can study a solved Puzzle as long as I like before pressing Next.
2. As a player, I want an Instant Auto-advance, so that drills go as fast as I can solve them.
3. As a player, I want a slightly longer Auto-advance delay (2.5 s), so that I can glance at the answer without pressing anything.
4. As a returning player, I want today's 1.5 s delay to stay the default, so that nothing changes unless I choose to.
5. As a player, I want my Auto-advance choice remembered between visits, like my other settings.
6. As a player who Revealed a Puzzle, I want Next to wait for me, so that I can study the answer I missed.
7. As a mouse user, I want a larger Next button, so that I don't have to aim carefully.
8. As a phone user, I want Next to fill the free width of the action row, so that I can hit it without looking.
9. As a phone user, I want Next to grow into spare space under the cards, but never shrink the cards for it.
10. As a player, I want Next hidden while I can't use it, so that I'm not tempted to press it mid-Puzzle.
11. As a player, I want nothing to move when Next appears, so that my eyes and fingers stay where they were.
12. As a Full Game player, I want New game where Next would be and in a distinct green, so that starting over feels like moving on but reads as different.
13. As a keyboard player, I want Enter to start a new Full Game, as it moves on in other Drills.
14. As a player, I want to look back at the previous answer after the page has moved on, so that Auto-advance never hides something I wanted to see.
15. As a player, I want the previous answer to show only the given and answer cards, so that I can read it at a glance.
16. As a Full Game player, I want to see the whole previous table with the Set I took marked (or struck through if I called No Set), since the table changes right away.
17. As a Full Game player, I want new cards to be dealt with a short animation, so that I can see which cards are new.
18. As a Set or No Set player, I want a previous "no Set" answer shown as that Spread struck through, so that I can check it myself.
19. As a keyboard player, I want Backspace to open and close the previous answer.
20. As a player, I want the previous answer cleared when I change Drill or Level, so that it never shows a Puzzle from another Drill.
21. As a player, I want a recognisable icon for the previous answer (clock with arrow).
22. As a keyboard player with a Spread of 3 rows, I want the keys on the `q`, `a` and `z` rows, so that my fingers rest on the home rows.
23. As a keyboard player with 4 rows, I want the number row as the top row, as today.
24. As a keyboard player, I want keys to follow the rows shown when a Full Game table shrinks, so that a key always matches the card in that place.
25. As a player, I want a wrong pick never to resize or move the cards, so that I don't lose my place.
26. As a player, I want a wrong-answer explanation as a short toast, so that it never pushes the layout around.
27. As a player, I want the toast to say plainly what broke the Set ("Wrong: 2 are red, 2 are diamonds"), so that I learn from it in a second.
28. As a Find a Set, Set or No Set or Full Game player, I want wrong trios explained too, so that every Drill teaches.
29. As a Complete the Card player, I want a wrong Value explained in one short toast.
30. As a player making a wrong No Set call, I want a toast saying there is a Set.
31. As a player, I want the toast never to block a button or card, so that I can keep playing while it fades.
32. As a player who makes several wrong picks quickly, I want each new toast to replace the last, so that toasts don't pile up.
33. As a player who prefers reduced motion, I want the toast to fade without drifting.
34. As a player, I want only the cards or button I got wrong to shake, so that I can see which ones they were.
35. As a player, I want the shake small and quick, so that it signals without being jarring.
36. As a player, I want solves shown by colour, chime and confetti without a "Set!" text, so that the screen stays calm.
37. As a player, I want a Reveal shown only by its marks on the cards.
38. As a player, I want Hints shown only as highlights, so that I read the cards rather than sentences.
39. As a player, I want one consistent "ruled out" look (a faint strike-through) wherever something is ruled out.
40. As a player, I want a table with no Set shown by striking through every card, so that I understand it without text.
41. As a player, I want tapping a struck-through card or Value to explain why it's wrong, without counting as a wrong pick.
42. As a Complete the Card player, I want a Hint to explain its reasoning ("Red and green are different, so the third is purple") in a fixed line under the buttons, so that I learn the rule and nothing jumps.
43. As a screen reader user, I want every toast, Hint, solve and Reveal announced, since much of it is now visual only.
44. As a phone user, I want Stats as a chart icon, in the top bar if it fits at 360 px wide, otherwise inside Settings, so that it looks like the Stats icon everywhere else.
45. As a player who saves the Set Trainer to my iPhone home screen, I want its own icon (three fanned cards).
46. As a visitor to any page of the site, I want a clean version of the site's icon in the tab and on the home screen.
47. As a player on a desktop browser, I want the Set Trainer tab to show its own icon, so that I can find it among tabs.

## Implementation Decisions

- **The logic module stays pure and owns every rule and wording.** It grows by:
  - **Settings:** an `autoAdvance` field with values `off`, `instant`, `1500`, `2500` (stored as given, default `1500`). Parsing keeps the current rule: an invalid or missing value falls back to the default, and other saved settings are untouched. Resolved settings give the page a delay in ms, or none for off.
  - **Card keys:** the layout-to-keys function takes the new rule. With 3 or fewer card rows the keyboard rows start at `q` (`q`, `a`, `z`). With exactly 4 they start at the number row. Above 4, today's wrapping is kept. The Value grid's keys are unchanged.
  - **Wrong-answer wording:**
    - A new short message for a wrong trio, built from the existing failure reason. This replaces the long "Not a Set: two are green but one is red" form.
    - A new short message for a wrong Value, replacing today's sentence.
    - A message for a wrong No Set call.
  - **Every Drill with cards now explains a wrong trio.** The Drill table's `explains` flag becomes true for every Drill that answers with cards.
  - **Hints:**
    - The Hint result keeps `outline` and `fill`, and replaces `dim` with `strike`: the Spread positions ruled out so far, or every position for a table with no Set. The message stays in the result for screen readers.
    - Each struck position carries its reason, so the page can explain a tap: the attribute and Values that ruled it out, or "no Set".
    - The Full Game no-Set Hint returns `strike` for every card instead of a text-only Hint.
  - **Complete the Card's Hint reasoning:** a function from the two given cards and an attribute to the reasoning sentence ("Both cards are red, so the third is red too." etc.). The same function words the explanation for an out-of-play Value.
  - **Ruled-out explanation:** a function from a reason to the toast text, for a card ruled out by a Hint, an out-of-play Value, or "no Set".
  - **Previous answer:** a function from a finished Puzzle, or from a Full Game table before a Set or correct No Set call, to what the popover shows. For a Puzzle that is the given cards plus the answer cards. For a no-Set answer it is the Spread marked all struck. For a Full Game it is the whole table with the Set's positions marked, or all struck after a No Set call.
- **The page module:**
  - **Remove** the status line. Keep a visually hidden live region for screen readers.
  - **Add** one toast element (a single instance, replaced on each new message, never taking layout space), the Previous answer button and popover, the Auto-advance fieldset in Settings, Complete the Card's reserved Hint line, and the Stats icon in the phone bar.
  - **Next / New game slot:** Next and New game share one slot in the action row. The slot keeps its size while its button is hidden (hidden from sight and from assistive tech, still taking space). In Full Game the slot holds New game; Next is not used there.
  - **Sizes:**
    - Next's size depends on pointer type and window width: a fine pointer gives a large fixed size, and a phone-width touch layout lets Next take the free row width. The extra height for Next on a phone is taken only from slack the card layout leaves over. The layout engine's choice of card size must not change because of Next.
    - The layout engine only sees the board's measured size. The fixed heights live in the stylesheet: the status line's reserved height and the buttons' minimum height. The status line's height goes. On phone widths Next's minimum height (56 px) replaces the action row's 44 px, and Complete the Card adds its reserved Hint line. Neither may make cards smaller at any size in `sizes.js`. The one change in card size is the status line's going: a window that scrolled with it and fits without it no longer scrolls, and its cards get smaller, at least 44 px on their short side (Eric's decision, 2026-12-10).
    - Next's growth into slack is decided after the card layout and must not change the board's size. Otherwise the board's resize watcher would lay the cards out again and could loop. Next's extra height comes out of the leftover space the layout reports, not out of the board's box.
  - **Auto-advance** reads the resolved delay. Off never starts the timer. Instant moves on after a short beat so the solve's colour shows (about 300 ms, with no fill).
  - **Shake** targets the elements that were wrong, not the Spread or Value grid container.
  - **Deal animation:** it animates each new card from the deck count's position to its final box. The layout is computed first, as today, so the animation never changes where a card ends up.
  - **Strike-through** is one look shared by cards and Value buttons, replacing every use of the dimmed look. A tap or key on a struck option goes to the explanation toast before any pick logic runs.
- **Icons:**
  - **Set Trainer:** an SVG source (the prototype's F2 drawing), a tab icon and a 180 px transparent PNG. They are linked from the Set Trainer page only.
  - **Site:** a redrawn SVG source of the spiral, a new `favicon.ico` holding 16 and 32 px, and a 180 px transparent `apple-touch-icon.png` at the site root.
  - The SVG sources are committed beside the generated files, so the icons can be regenerated.
- **Glossary:** Auto-advance and Previous answer are already in `CONTEXT.md`. No other domain term changes: a toast and a strike-through are presentation, not domain.

## Testing Decisions

- **Good tests check behaviour you can observe at a seam:** a function's return value, or what the page shows and does. They don't check private helpers, class names or timer internals, except where a class is the only observable marker an existing spec already relies on.
- **Seam 1: the logic module's public interface, tested with unit tests** (prior art: `_test/unit/logic.test.js`):
  - **Keys:** for 1–3 rows in both directions, exactly 4 rows, 5–7 rows, and the Value grid.
  - **Settings:** `autoAdvance` parse, its default, invalid values, and existing settings left intact.
  - **Wording:**
    - Wrong-trio wording for each attribute (number, shape, colour and shading phrasing) and for several broken attributes.
    - Wrong-Value wording for same and different Values.
    - The wrong No Set call message.
  - **Hints:** each Drill's Hint `strike` sets and their reasons (Pick the Completer across several Hints, and the Full Game no-Set table). Also every Drill with cards now explaining.
  - **Reasoning:** Complete the Card's Hint reasoning, and each ruled-out explanation.
  - **Previous answer:** its content for each Drill, including the no-Set answer and Full Game.
- **Seam 2: the page in a browser, tested with Playwright** (prior art: `_test/e2e/wrong-answer.spec.js`, `auto-advance.spec.js`, `keys.spec.js`, `full-game.spec.js`, `layout.spec.js`, `settings.spec.js`, `stats.spec.js`). Window sizes come from `_test/e2e/sizes.js`, and any new size is added there with its reason. The page tests cover:
  - **No card shrinks:** at every size in `sizes.js`, each Drill's card size is at least what it is today.
  - **No resize:** card and Value boxes are identical before a wrong pick, during its toast and shake, and after. This runs in every Drill, at phone and desktop sizes, with a long wrong-trio message.
  - **Next slot:** the Next slot has the same box before and after Next appears; Next is hidden from the accessibility tree while unusable; and Next's size meets the minimums for a fine pointer and for touch at phone width. New game takes the slot in Full Game and Enter starts it.
  - **Auto-advance:** each option (Off waits, Instant moves on with no fill, 1.5 s and 2.5 s move on after their time), and a Reveal always waits.
  - **Toast:**
    - It appears on a wrong answer and is gone after its time.
    - A click at its position reaches the card underneath.
    - A second wrong pick replaces the first toast.
    - Its text is announced in the live region.
  - **Shake:** only the wrong elements get it.
  - **Strike-through:** a tap or key on a struck option shows the explanation and changes no pick, wrong-pick count or Stats. A no-Set Full Game Hint strikes every card.
  - **Previous answer:** it opens by button and by Backspace, Backspace and Esc close it, it shows the right cards, and it clears when Drill or Level changes and when a new Full Game starts. Opening it mid-Puzzle doesn't stop the Puzzle's time: the time Stats records includes the time it was open.
  - **Deal animation:** after a Full Game deal, each card ends in the same box as without the animation, and its key works during the animation. Under reduced motion the cards don't move.
  - **Complete the Card's Hint line:** a Hint fills it, and its box keeps the same height from empty to filled.
  - **Keys:** shown on 3-row and 4-row Spreads, and as a Full Game shrinks.
  - **Stats icon:** shown in the phone bar at 360 px wide, with Drill names not cut short (or, if they don't fit, Stats in Settings as an icon).
  - **Icons:** the Set Trainer page links its own icon and home-screen icon, and the files load. The site-root home-screen icon and the new `favicon.ico` (holding 16 and 32 px) load.
  - **Accessibility:** axe scans of the new popover and the Settings popover with the new fieldset.
- **Existing tests that read the status line text are updated** to read the live region or the visible marks. This covers wrong-answer messages, "Set!", Hint messages and Reveal text.
- **Eye check (QA pass).** Tests can't judge looks, so the change gets a QA pass by eye with the committed tools in `_test/qa/` (screenshots, and a pixel compare against the base ref), at the window sizes each screen change touches. It covers:
  - The Next / New game sizes and colour on phone and desktop.
  - The toast's position, drift and fade.
  - The strike-through on cards and Values.
  - The smaller shake.
  - The Previous answer popover.
  - The Full Game deal animation.
  - The phone bar with the Stats icon at 360 px.
  - Both icons: in a light and a dark browser tab, at 16 and 32 px, and as a 180 px home-screen icon on black.

  Eric reviews the screenshots before the change goes live.

## Out of Scope

- A history of more than one previous answer.
- Changing Hint and No Set button sizes beyond what Next's growth needs and the wrapped row's balance (above) need.
- Shrinking cards to make Next bigger.
- Any icon for pages other than the Set Trainer besides the site-wide redrawn spiral (no per-page icons).
- Apple Shortcuts app icons (a web page cannot set them).
- A web app manifest or Android home-screen icons.
- New Drills, Levels, or changes to Puzzle generation.
- A Next delay choice beyond Off / Instant / 1.5 s / 2.5 s.

## Further Notes

- **Prototype picks** (the page is in `.scratch/set-trainer-polish-2/prototypes/`):
  - Set Trainer icon: F2.
  - Site icon: S, the clean redraw.
  - Previous answer icon: P2.
  - No-Set look: b, the strike-through, extended to every dimmed look.
- **iOS:** home-screen icons can't be transparent. iOS fills transparent areas with black, so both home-screen icons are designed to read on black. This is accepted.
- **Find a Set:** it used not to explain wrong trios on purpose. Eric changed that this round: every Drill explains.
