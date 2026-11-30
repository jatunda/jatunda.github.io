# Spec: Set Trainer

Status: ready-for-agent

## Problem Statement

I want to get faster and more accurate at the card game Set. Playing real games is slow practice: most of the time goes into shuffling and dealing, and you get no feedback on *why* you missed a Set. Some sub-skills can't be practised in isolation at the table at all: working out the completing card for two cards, spotting a Set that includes one given card, or confidently making a No Set call. A No Set call in particular comes up rarely, so there is little chance to practise it.

## Solution

A single page on my site, the Set Trainer, with six Drills. Each one isolates a Set-spotting skill and serves an endless stream of Puzzles with instant feedback:

1. **Complete the Card**: name each attribute value of the completing card for two given cards.
2. **Pick the Completer**: choose the completing card for two given cards from a Spread.
3. **Pair Up**: pick two cards from a Spread that form a Set with one given card.
4. **Find a Set**: find a Set in a Spread that is guaranteed to contain one.
5. **Set or No Set**: the Spread has a Set half the time. Find it, or make a No Set call.
6. **Full Game**: a whole game from a shuffled 81-card deck, with natural odds.

Drills 2–5 each have Easy, Medium and Hard Levels, which change the Spread size. Wrong answers buzz and flash red, and you retry the Puzzle. The simpler Drills also explain the mistake. The page shows stats for the current sitting.

## User Stories

### Choosing what to practise

1. As a player, I want to see all six Drills as tabs, so that I can switch skills with one tap.
2. As a player, I want Easy/Medium/Hard buttons for Drills 2–5, so that I can scale the challenge as I improve.
3. As a player, I want the Level buttons hidden for Complete the Card and Full Game, so that I'm not offered options that do nothing.
4. As a player, I want the page to remember my last Drill and Level when I come back, so that I can pick up where I left off.
5. As a player, I want switching Drill or Level to start a fresh Puzzle immediately, so that there's no extra click before practising.
6. As a player, I want a link to the Set Trainer in the main site nav, so that I can find it.

### Cards

7. As a player, I want every card to show its number, shape, color and shading clearly, so that I can read it at a glance like a real card.
8. As a player, I want the cards to use the standard values (1–3 symbols; diamond, oval, squiggle; red, green, purple; solid, striped, empty), so that what I practise transfers to the real deck.
9. As a player, I want striped shading to be clearly different from solid and empty even on a small phone screen, so that I never misread a card because of how it's drawn.
10. As a player, I want the cards drawn in the site's own style rather than copied from the official art, so that the page doesn't reproduce the game's artwork.

### Complete the Card

11. As a player, I want to see two cards and four rows (one per attribute) of three values each, so that I can build the completing card one attribute at a time.
12. As a player, I want each row graded the moment I pick a value, so that I get immediate feedback on that attribute.
13. As a player, when I pick a wrong value, I want an explanation of the rule for that attribute (e.g. "red + green → purple: when two differ, take the third"; "both striped → striped: when two match, keep it"), so that I learn the rule instead of guessing.
14. As a player, I want to keep picking in a row until I get it right, so that every Puzzle ends with me building the correct card.
15. As a player, I want the Puzzle marked solved once all four rows are correct, and to see the completing card drawn, so that I see the full answer.

### Pick the Completer

16. As a player, I want to see two given cards and a Spread (3/6/10 cards on Easy/Medium/Hard), so that I practise recognising the completing card among others.
17. As a player, I want exactly one card in the Spread to be the completing card, so that the Puzzle has a single right answer.
18. As a player, on Hard I want up to two near-miss decoys in the Spread, so that I learn to check every attribute instead of eyeballing.
19. As a player, when I pick the wrong card, I want to be told which attribute broke the Set, so that I know what I misjudged.

### Pair Up

20. As a player, I want to see one given card and a Spread (5/8/12 cards), and pick two cards that form a Set with it, so that I practise searching around a fixed card.
21. As a player, I want any valid pair accepted, so that I'm not penalised for finding a different correct answer.
22. As a player, I want the Spread to always contain at least one valid pair, so that every Puzzle can be solved.
23. As a player, on Hard I want up to two near-miss decoys, so that the search is genuinely hard.
24. As a player, when my pair is wrong, I want to be told which attribute broke the Set, so that I learn from it.

### Find a Set

25. As a player, I want to find any Set in a Spread of 6/9/12 cards that is guaranteed to contain one, so that I practise the core game skill.
26. As a player, I want any valid Set accepted, so that it plays like the real game.
27. As a player, when my pick is wrong, I want only a buzz and no explanation, so that it feels like real play.

### Set or No Set

28. As a player, I want a Spread of 9/12/15 cards that contains a Set about half the time, so that guessing either way gets me nowhere.
29. As a player, I want a "No Set" button, so that I can make a No Set call.
30. As a player, I want a correct No Set call to count as solving the Puzzle, so that confidently spotting no Set is rewarded.
31. As a player, I want a wrong No Set call to buzz, so that I learn I missed a Set and keep looking.

### Full Game

32. As a player, I want a game dealt from a shuffled 81-card deck starting with 12 cards, so that it plays like a real game.
33. As a player, when I find a Set, I want it removed and replaced with 3 new cards only while the table is under 12, so that the table behaves like a real game.
34. As a player, I want a correct No Set call to deal 3 extra cards, so that the game continues like the real rules.
35. As a player, I want a wrong No Set call to buzz without dealing anything, so that I keep looking.
36. As a player, I want the game to end when the deck is empty and no Set remains on the table, so that it ends the way a real game does.
37. As a player, I want a count of cards left in the deck, so that I know how far into the game I am.
38. As a player, at the end of a game I want to see total time, Sets found, wrong picks and wrong No Set calls, plus a "New game" button, so that I can judge the run and go again.
39. As a player, I want no-Set tables to come up at the natural rate of real play, so that the game feels authentic.

### Selecting and answering

40. As a player, I want tapping a card to select it and tapping it again to deselect it, so that I can fix a slip before committing.
41. As a player, I want my pick checked as soon as the third card is selected (two picks plus the given card in Pair Up), so that it feels like calling "Set" at the table.
42. As a player, I want correct answers to flash green and move to the next Puzzle after a short pause, or let me press Next, so that practice keeps flowing.
43. As a player, I want a "Give up" button that reveals an answer (or confirms there is no Set), so that I'm never stuck.

### Wrong answers

44. As a player, I want a wrong answer to play a short buzzer, so that I feel the mistake.
45. As a player, I want the cards (not the whole screen) to shake and my selection to flash red, so that the feedback is clear but not jarring.
46. As a player, I want my wrong selection cleared afterwards so that I can retry the same Puzzle, so that I keep working on it until I find the answer.
47. As a player, I want a mute toggle for the buzzer, so that I can practise quietly.

### Stats

48. As a player, I want to see Puzzles attempted, the first-try success rate, the current streak and the average time per solved Puzzle for the current Drill and Level, so that I can track how I'm doing.
49. As a player, I want a Puzzle to count as a first-try success only if I solved it without any wrong pick and without giving up, so that the rate reflects real accuracy.
50. As a player, I want a wrong pick or giving up to reset my streak, so that the streak means something.
51. As a player, I want each Puzzle timed from the moment it appears to the moment it's solved, so that I can see my speed.
52. As a player, I want stats kept separately for each Drill and Level, so that easy wins don't inflate my hard numbers.
53. As a player, I want stats to last for the current sitting only, so that each session starts clean.

### Phones and keyboard

54. As a phone user, I want the page to fit my screen with large tap targets and no sideways scrolling, so that I can practise on the go.
55. As a keyboard user, I want each card in the Spread labelled with a key (1–9, then letters) that toggles it, so that I can play without a mouse.
56. As a keyboard user, I want Enter for the main action (No Set / Next), N for Next, and the values in Complete the Card on keys too, so that every Drill is fully playable from the keyboard.

## Implementation Decisions

- **Page:** a new standalone page at the site root, following the existing pattern of one HTML page with its own script folder. It uses plain JavaScript and no libraries or build step, and is linked from the main page nav.
- **Two modules:**
  - **Trainer logic module (deep, pure, no DOM):** the whole domain lives here. Cards, Sets, the completing card, why a pick failed, Puzzle generation for each Drill and Level, answer checking, Full Game state, and stats. It runs both as a browser script and under Node, so the same file serves the page and the tests.
  - **Page module (shallow):** draws the cards as SVG, wires taps and keys to the logic module, and plays feedback (buzzer, shake, flashes). It holds no game rules.
- **Logic module interface (shape, not exact names):**
  - A card is four attribute values, each 0–2. There's a list of all 81 cards; a check of whether three cards form a Set; the completing card for any two; and, for a failed trio, the attributes that broke it with their values.
  - Puzzle generation takes a Drill, a Level and a random-number function, and returns a Puzzle: the given card(s), the Spread, and whether a Set exists. Passing in the random function makes generation repeatable.
  - Answer checking takes a Puzzle and an answer (an attribute value, a list of card picks, or a No Set call), and returns correct or wrong, plus a reason for Drills 1–3.
  - Full Game is a state value: deck, table and counters. It moves forward through "find Set" and "call No Set" and reports when the game is over.
  - Stats take a log of attempts (time, wrong picks, gave up) and return attempted, first-try rate, streak and average solve time.
- **Generation rules:**
  - Pick the Completer: plant the completing card and fill the Spread with other cards. None of the fillers may also complete the given pair (only one card can, so this holds), and no filler is a duplicate.
  - Hard decoys in Pick the Completer and Pair Up: at most 2 near misses (cards matching a correct answer on exactly 3 of 4 attributes).
  - Pair Up and Find a Set: plant at least one valid answer, then fill the rest at random.
  - Set or No Set: flip a fair coin. If the coin says "Set", plant one. If it says "no Set", build a Set-free Spread by adding random cards one at a time and skipping any card that would complete a Set with two already chosen. A Set-free collection of 20 cards exists, so 15 is always possible; retry if a build gets stuck.
  - Full Game: real shuffle-and-deal rules, no tuning.
- **Full Game table rule:** after a found Set is removed, deal back up to 12 only if the table is under 12 and the deck has cards. A correct No Set call deals 3 more if the deck has cards. The game ends when the deck is empty and the table has no Set.
- **Seeded play:** the page reads an optional `seed` URL parameter. When it's present, the random function is seeded so Puzzles are repeatable. This exists for UI tests and shared bug reports.
- **Persistence:** the last Drill and Level and the mute setting go in browser storage, wrapped so that a blocked storage call doesn't break the page. Stats live in memory only.
- **Feedback:** the buzzer is generated in the browser (no audio file). The shake animation applies to the card area only, and the red/green flashes apply to the selected cards.
- **Card art:** the page draws its own SVG shapes (diamond, oval, squiggle), color and shading. Striped shading is drawn as a line pattern clipped to the shape. Card proportions and symbol stacking follow a standard playing card. The page does not copy the official artwork.

## Testing Decisions

- **What makes a good test:** it checks behavior through a public interface (what the logic module returns, or what a user sees and can do on the page), never internal helpers or DOM structure that isn't visible. Tests must be repeatable: always pass a seeded random function or use the `seed` URL parameter.
- **Seam 1: logic module, with Node's built-in test runner (no dependencies).**
  - All 81 cards are distinct. The Set check matches the all-same-or-all-different rule. Every pair of cards has exactly one completing card, and it forms a Set with them.
  - The failure reason names exactly the attributes that broke a trio.
  - Property-style loops over many seeds, for each Drill and Level:
    - Spread sizes are right.
    - Pick the Completer has exactly one correct card.
    - Pair Up and Find a Set always contain an answer.
    - Hard has at most 2 near misses.
    - No Spread has duplicate cards.
    - Set or No Set gives "no Set" Spreads that really contain no Set, with a Set rate near 50% over many seeds.
  - Answer checking accepts every valid answer and rejects invalid ones.
  - Full Game:
    - Refill, extra-deal and end-of-game rules hold.
    - A simulated full game always ends with the deck empty.
    - Simulation report: measure how often a 12-card table has no Set during simulated games versus random 12-card deals, and report the numbers. This is a measurement, not a pass/fail test.
  - Stats: first-try rate, streak reset on a wrong pick or giving up, and average time.
- **Seam 2: page, with scripted Playwright tests (user-level only).** A small dev-only npm setup that GitHub Pages ignores. Tests load the page with a `seed` and drive it through taps and keys.
  - A correct pick turns green and advances. A wrong pick flashes red, the cards shake, and the Puzzle stays up.
  - Stats text updates.
  - The No Set button appears only in Set or No Set and Full Game.
  - The Level buttons are hidden for Drills 1 and 6.
  - Keyboard shortcuts select cards and advance.
  - Mute and the last Drill/Level persist after a reload.
  - The mistake explanation appears in Drills 1–3 and not in Drills 4–6.
- **Accessibility scan (axe), on the same Playwright seam:** run an axe-core scan on each Drill, plus the Full Game end screen, and fail on any serious or critical violation. This catches missing labels, poor contrast and controls that keyboard users can't reach. It needs these from the page:
  - every card is a labelled button, e.g. "2 red striped ovals";
  - every Value button in Complete the Card has a name;
  - feedback text (correct, wrong, mistake explanations) is announced to screen readers through a live region.
- **Not automated:** how the cards look. Check that by eye once during the build, on a phone-width and a desktop-width viewport.
- **Prior art:** none. The repo has no tests yet, so these are the first.

## Out of Scope

- Copying the official card art or using official card images.
- Saving stats between sittings, best-time leaderboards or accounts.
- Multiplayer, or a computer opponent in Full Game.
- Levels for Complete the Card and Full Game.
- Pixel-comparison screenshot tests.
- Variants of the game (four-attribute subsets, "Ultra Set", etc.).

## Further Notes

- Vocabulary follows the root `CONTEXT.md` (Card, Attribute, Value, Set, Completing card, Near miss, Drill, Level, Puzzle, Spread, No Set call, and the six Drill names).
- The claim that no-Set tables happen more often in real play than in random deals is expected but unverified. The Full Game simulation should measure it and report the numbers, not assume them.
- The figure of about 3% for a random 12-card Spread having no Set is commonly cited but hasn't been checked here; the simulation will give our own number.
