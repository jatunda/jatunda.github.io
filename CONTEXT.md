# Set Trainer

A practice page for the card game Set. You train spotting Sets through short, repeated drills.

## Language

### Cards

**Card**:
One of 81 distinct cards. Each card has one value for each of the four attributes.

**Attribute**:
One of the four ways cards vary: number, shape, color, shading.
_Avoid_: element, feature, property

**Value**:
One of the three options an attribute can take (e.g. "striped" for shading).

**Set**:
Three cards where, for every attribute, the three values are either all the same or all different.

**Completing card**:
The unique card that forms a Set with two given cards.
_Avoid_: third card, missing card

**Near miss**:
A card that matches a card of a correct answer on exactly three of the four attributes. Used as a decoy. In Pick the Completer that card is the completing card; in Pair Up it is either card of a valid pair.

**Valid pair**:
In Pair Up, two Spread cards that form a Set with the given card. Any valid pair is a correct answer.

### Training

**Drill**:
One of the training modes, each practising a different Set-spotting skill.
_Avoid_: mode, game

**Level**:
The difficulty of a Drill (easy, medium, hard). It sets how big the Spread is.
_Avoid_: difficulty setting

**Puzzle**:
One question within a Drill. It is either solved or failed.
_Avoid_: round, question

**Spread**:
The cards shown for you to choose from in a Puzzle.
_Avoid_: board, table, x cards

**No Set call**:
Your claim that the current Spread contains no Set.

**Hint**:
One step that reveals part of the current Puzzle's answer. Each Hint reveals more than the last, stopping one step short of the full answer. A Puzzle solved after a Hint still counts as solved, but not as solved on the first try.

**Reveal**:
Showing the full answer to the current Puzzle, which fails it. Offered once no further Hint is left.
_Avoid_: give up

**Instructions**:
The short text that explains how to play the current Drill. It can be collapsed.
_Avoid_: hint, description

**Auto-advance**:
Moving on to the next Puzzle by itself after a solve, after a chosen delay (or never, if turned off).
_Avoid_: autonext

**Previous answer**:
The answer to the last finished Puzzle, or in a Full Game the table before your last Set or No Set call, with its answer marked. You can look back at it after moving on.
_Avoid_: previous set, last puzzle

### Drills

**Complete the Card**:
The Drill where you name each attribute value of the completing card for two given cards.

**Pick the Completer**:
The Drill where you choose the completing card for two given cards from a Spread.

**Pair Up**:
The Drill where you pick two cards from a Spread that form a Set with one given card.

**Find a Set**:
The Drill where you find a Set in a Spread that is guaranteed to contain one.

**Set or No Set**:
The Drill where the Spread may or may not contain a Set, and you either find one or make a No Set call.

**Full Game**:
The Drill that plays out a whole game from a shuffled 81-card deck: find Sets, call No Set, until the deck runs out.
