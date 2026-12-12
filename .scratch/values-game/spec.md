# Values game

Tickets: `issues/01` to `issues/05`. Ticket 01 is a UI prototype pass that settles the **Look** decision with the owner's feedback before the page is built.

Glossary: `values-game/CONTEXT.md` (Value, Shortlist, Matchup, Run, Top 3). Context map: `CONTEXT-MAP.md`.

## Problem Statement

The owner (a teacher) wants people, mainly students, to find out which of their personal values matter most to them. Ranking 50+ values in your head is hard. Choosing between two at a time is easy. There is no page on the site that does this, and the owner wants one up quickly, with as little work as possible.

## Solution

A page at `jatunda.github.io/values-game/`, titled "Values game" and linked from the home page. A Run has two steps:

1. **Shortlist:** you tick every Value from the list that matters to you at all. You must tick at least 3.
2. **Strong pass** (only for a Shortlist of 12 or more): from your Shortlist, you pick the Values that strongly resonate with you, at least 3. A quick tick here saves many hard Matchups.
3. **Matchups:** you are shown two Values from your Shortlist (or your Strong pass picks) and click the one that matters more, again and again, until your Top 3 is known.

It is designed for phones first and also works on a desktop. The Top 3 is shown ranked 1, 2, 3. A Shortlist of exactly 3 skips the Matchups and shows those 3 unranked. The browser keeps only the latest Top 3. Coming back shows it, with a "Try again" button that starts a new Run. Nothing is sent to a server.

## User Stories

1. As a visitor, I want to open the Values game from the site's home page, so that I can find it without being sent a link.
2. As a visitor, I want a short line explaining what to do on the Shortlist screen, so that I know to tick every Value that matters to me.
3. As a visitor, I want to see every Value in the list on one screen with a tick box for each, so that I can build my Shortlist in one pass.
4. As a visitor, I want to tick and untick Values freely before starting, so that I can change my mind.
5. As a visitor, I want to see how many Values I have ticked, so that I know whether I can start.
6. As a visitor, I want the Start button disabled until I have ticked at least 3 Values, so that I can't start a Run that can't give a Top 3.
7. As a visitor, I want to be told I need at least 3 when I have ticked fewer, so that I understand why I can't start.
8. As a visitor who ticked exactly 3 Values, I want to go straight to my Top 3, so that I don't answer Matchups that can't change the result.
9. As a visitor who ticked exactly 3 Values, I want my Top 3 shown without ranks, so that the page doesn't claim an order I never gave.
10. As a visitor who ticked 4 or more Values, I want to be shown two Values at a time and pick one, so that each choice is easy.
11. As a visitor, I want each Matchup to show two Values as two large cards side by side, so that I can choose with one tap on a phone.
12. As a visitor, I want the next Matchup to appear as soon as I choose, so that the Run moves quickly.
13. As a visitor, I want only Values from my Shortlist in the Matchups, so that I never choose between Values I already ruled out.
14. As a visitor, I want never to be shown the same two Values twice in one Run, so that I'm not asked a question I've already answered.
15. As a visitor, I want the order of Matchups shuffled each Run, so that trying again isn't the same sequence of choices.
16. As a visitor, I want my Top 3 found in as few Matchups as the method allows (at most 29 for a Shortlist of 20, 61 for 50), so that a Run doesn't drag.
17. As a visitor who chooses consistently, I want the Top 3 to be exactly my three most important Values, in order, so that I can trust the result.
18. As a visitor, I want my Top 3 shown ranked 1, 2, 3 after the Matchups, so that I can see which matters most.
19. As a visitor, I want a "Try again" button on the Top 3 screen, so that I can do another Run.
20. As a visitor, I want "Try again" to start from an empty Shortlist, so that a new Run doesn't carry over the old ticks.
21. As a returning visitor, I want to see my latest Top 3 when I open the page, so that I can look at it again without redoing the Run.
22. As a returning visitor, I want my latest Top 3 replaced only when I finish a new Run, so that abandoning a Run doesn't lose it.
23. As a visitor who has never finished a Run, I want the page to open on the Shortlist screen, so that I can start right away.
24. As a visitor who reloads or closes the tab during a Run, I want the Run to be discarded (the page opens as if I had just arrived), so that there's no half-finished state to deal with.
25. As a visitor, I want my results to stay in my own browser, so that nobody else sees them.
26. As a visitor on a phone, I want every screen to fit the width without sideways scrolling and with tap targets of at least 44px, so that I can use it comfortably.
27. As a visitor on a computer, I want the page readable at a desktop width, so that it doesn't stretch into long lines.
28. As a keyboard user, I want to tick Values, start, choose in Matchups and press Try again with the keyboard, so that I don't need a mouse.
29. As a screen-reader user, I want the tick boxes, Matchup buttons and Top 3 labelled, so that I know what each control does.
30. As the owner, I want the list of Values kept in one plain, editable list, so that I can change my list without touching the logic.
31. As the owner, I want my own list of 72 Values (words or short phrases, such as "Civic engagement") on the page, so that people choose from the values I picked.
32. As the owner, I want the Values game in this repo and published by GitHub Pages like my other pages, so that there's nothing new to host or deploy.
33. As the owner, I want the page to pass this repo's test gate, so that a later change doesn't quietly break it.
34. As the owner, I want how a Value is shown kept in one place, so that I can later turn plain words into cards with pictures without rewriting the Run.
35. As a visitor, I want a progress bar and "Choice N · at most M" during the Matchups, so that I know roughly how far I have to go.
36. As a visitor who ticked 12 or more Values, I want a second step where I pick the ones that strongly resonate, so that I face far fewer hard Matchups (at most 18 for 12 Values instead of 34 for 25).
37. As a visitor in the Strong pass, I want Continue disabled until I have picked at least 3, with a line saying so, so that I can't go on with too few.
38. As a visitor, I want only my Strong pass picks in the Matchups, and only my Top 3 on the results, so that the result stays simple.

## Implementation Decisions

- **Where:** a new `values-game/` folder served by GitHub Pages at `/values-game/`. It has its own page, styles and scripts and shares nothing with Set Trainer. The home page (`index.html`) gets a link in both of its page lists, next to Set Trainer.
- **Modules** (following Set Trainer's split between a pure logic module and a page module):
  - **Values list:** the owner's 72 Values (a word or short phrase each), in the order the owner gave them. No logic. Every Value must wrap only between words on its tile and its Matchup card at `phoneSmall` (tested).
  - **Values game logic:** pure, with no DOM or storage. Loadable in the browser and in Node (the same UMD-style wrapper as Set Trainer's logic module). Interface, in outline:
    - start a Run from a Shortlist and a random source (injectable, so tests can fix it). It returns a state that is either "next Matchup is (A, B)" or "done with Top 3".
    - choose the winner of the current Matchup, which returns the next state.
    - read and write the saved Top 3: turn stored text into a Top 3, or nothing if it's missing or malformed, and turn a Top 3 into stored text.
  - **Page:** wires the three screens (Shortlist, Matchup, Top 3) to the logic and local storage. Every Value is drawn by one render function, so the future card look (story 34) is a change in one place.
- **The method for finding the Top 3** (Shortlists of 4 or more):
  1. Shuffle the Shortlist, then run a single-elimination knockout. An odd one out gets a bye into the next round. The winner is #1.
  2. A knockout among the Values that lost directly to #1 decides #2.
  3. A knockout among the Values, other than #1 and #2, that have lost only to #1 or #2 decides #3. (A Value that lost to anything else has something above it besides #1 and #2, so it can't be #3.)
  - This is correct for any consistent chooser, and no pair of Values is ever shown twice: in step 3, two candidates that had met would mean one lost to something other than #1 or #2.
  - **Bound** (proven): with m = ⌈log₂ n⌉ for a Shortlist of n, a Run has at most n + 2m + ⌈log₂ m⌉ − 4 Matchups. The main knockout has n − 1 Matchups. #1 played at most m of them, so step 2 has at most m − 1. Step 3's candidates are the at most ⌈log₂ m⌉ Values #2 beat in step 2, plus the at most m − 1 that #2 beat in the main knockout.
  - Measured (5,000 shuffles at every size from 4 to 100; always correct, never over the bound):

    | Shortlist | 4 | 5 | 8 | 10 | 20 | 30 | 40 | 50 | 60 |
    |---|---|---|---|---|---|---|---|---|---|
    | bound | 5 | 9 | 12 | 16 | 29 | 39 | 51 | 61 | 71 |
    | worst seen | 5 | 8 | 11 | 15 | 28 | 38 | 49 | 60 | 70 |
    | average | 4.7 | 6.8 | 10.9 | 14.0 | 26.4 | 37.0 | 48.3 | 59.0 | 69.2 |

  - A chooser who isn't consistent (A over B, B over C, C over A) still gets a Top 3. The method doesn't try to detect it.
  - A Run's state lives only in memory. Leaving the page discards it.
- **Strong pass** (added after ticket 05, owner's decision): a Shortlist of 12 or more (`STRONG_PASS_FROM` in the logic module) goes to a second tick screen, "Which strongly resonate?", listing the Shortlist in the list's order, none picked. The line reads "Pick at least 3 that strongly resonate with you." The count reads "N picked · pick at least 3 to continue", and Continue is disabled below 3. The Matchups then play only the picks; exactly 3 picks give an unranked Top 3. The picks are not saved or shown with the Top 3. A Shortlist of 11 or fewer goes straight to the Matchups. The first screen's wording is unchanged. Chosen over a one-at-a-time yes/no step: ticking only the strong ones from a side-by-side list costs fewer decisions.
- **A Shortlist of exactly 3** produces an unranked Top 3 with no Matchups. Fewer than 3 cannot start.
- **Saved Top 3:** one local storage key, namespaced to this page, holding the three Values and whether they are ranked. It is written only when a Run finishes, replacing any earlier one. If the stored value is unreadable, the page acts as if nothing was saved.
- **Look** (approved by the owner in ticket 01: look C, "Cards", from the prototype on the `prototype/values-game-ui` branch, commit `dff8b01`; screenshots in `.scratch/values-game/look/` at the `phone` and `laptop` sizes). Designed mobile-first: the phone layout is the default, and a desktop gets the same column, centred, at most about 40rem wide, with nothing that only works with a mouse. Plain HTML and CSS, no framework, no animation beyond a slight press-in on tap (off under reduced motion). Light only.
  - **Type and colour** (chosen in ticket 01, round 3): **Quicksand** (400, 600, 700), served from the page's own folder, falling back to system-ui. **Light only**: no dark theme, and a phone set to dark mode still gets the light page. Palette **Blush & plum, a little more saturated**: background #fdf4f7, ink #46263a, secondary text #725767, lines #e3d7dd, plum #9c3d6b (ticked, Start, first card's edge) with white text and a pale plum fill #edd7e1, blush #f7aabd (second card's edge, progress, rank badges) with ink text, cards #fefbfc. Every text colour has 4.5:1 contrast or more. Titles 26–34px, weight 700; 17px body; the Matchup card's Value 16–24px so the longest Value fits whole at `phoneSmall`.
  - **Shortlist:** a "Values game" title, then the instruction "Pick any values that resonate with you.", then every Value as a tile in a grid of 2 columns on a phone (tiles at least 9rem wide, so more columns on a wider window). A tile is at least 64px tall, with rounded corners. Ticked tiles turn teal-tinted with a teal border and a ✓ in the corner. A bar fixed at the foot of the screen holds the count ("6 ticked", or "2 ticked · tick at least 3 to start") and a full-width teal Start button, greyed out while it's disabled.
  - **Matchup:** the heading "Which matters more?", then two Value cards side by side, about 3:4, each with a thick coloured top edge (teal on the left, orange on the right). A dark round "vs" badge sits between them, and the Value is in large bold type in the middle of each card. Tapping a card chooses it. Below are a thin orange progress bar and "Choice 4 · at most 29" (the limit is the bound for this Shortlist).
  - **Top 3:** the heading "Your top 3" ("Your last top 3" for a returning visitor), then three stacked cards, each with an orange round rank badge (1, 2, 3) and the Value in large bold type. An unranked Top 3 has no badges and the line "You picked exactly 3, so they aren't ranked." Below is a "Try again" button outlined in grey.

## Testing Decisions

- Good tests check what a visitor or the logic's caller can observe: which Matchups appear, what Top 3 comes out, what is shown after a reload. Never internal bracket structure.
- **Seam 1: the Values game logic module, in Node** (`node --test`, like `_test/unit/logic.test.js` for Set Trainer):
  - For Shortlists of 4 to 60 and many seeds, a chooser that follows a fixed hidden preference order always gets the true top three, ranked in that order.
  - The number of Matchups never exceeds the bound n + 2m + ⌈log₂ m⌉ − 4 (computed in the test, not read from the table). No pair is ever shown twice, and every Matchup holds two Values from the Shortlist.
  - Different seeds give different Matchup orders (the shuffle is used).
  - Exactly 3 gives an unranked Top 3 with no Matchups. Fewer than 3 is rejected.
  - A saved Top 3 survives a round trip through stored text. Missing, malformed or wrong-shaped stored text reads as nothing saved.
- **Seam 2: the page in a browser** (Playwright under `_test/e2e/`, window sizes taken only from `_test/e2e/sizes.js`, with no console errors, as in `_test/e2e/legacy-pages.spec.js`):
  - A full Run: tick a Shortlist, answer every Matchup by a fixed preference, and see the expected ranked Top 3.
  - The instruction line shows on the Shortlist screen. The tick count follows ticking and unticking. Start stays disabled, and the "at least 3" message shows, below 3 ticks. Exactly 3 goes straight to an unranked Top 3.
  - Reloading after a finished Run shows the saved Top 3. Reloading mid-Run shows the saved Top 3 (or the Shortlist screen) and no Matchup. Try again opens an empty Shortlist.
  - At a phone size and a desktop size from `sizes.js`: no sideways scroll, tap targets of 44px or more, and at the desktop size the content column no wider than its maximum.
  - No request leaves the page's own origin during a Run (every outside request is aborted and counted, as in `legacy-pages.spec.js`), and nothing beyond the saved Top 3 key is written to storage.
  - Keyboard alone completes a Run. An axe scan (`@axe-core/playwright`, already a dependency) finds no violations on each screen.
  - The home page links to `/values-game/`.

- **QA:** a one-off pass that drives the page in a browser at the sizes the tests use. `_test/qa/` only plays Set Trainer and is not extended.
- **Quick check:** `_test/quick.js` maps only Set Trainer and the top-level pages, so a change under `values-game/` makes `npm run test:quick` run every spec. That's slower but safe, and it's left as is.

## Out of Scope

- Collecting results on a server, user accounts, names, or a teacher view.
- Keeping a Run across reloads (resume), and undoing a choice.
- A history of past Top 3s. Only the latest is kept.
- Cards, pictures or animation for Values, and more than one list.
- Detecting or resolving inconsistent choices.

## Further Notes

- **Value** means something else in Set Trainer, which is why this page has its own glossary (`CONTEXT-MAP.md`).
- The earlier estimate of at most n − 3 + 2·⌈log₂(n − 1)⌉ Matchups (27 for 20) is below what this method can need (28 seen for 20). Use the bound above.
