# 02: Plain-English wrong-answer messages; no contractions

Status: ready-for-agent

**What to build:** Wrong-answer explanations read as natural sentences, and no page text uses contractions ("there's" → "there is").

**Wrong cards** (Pick the Completer, Pair Up; the trio is the given cards plus the picks):
> Not a Set: two are green but one is red, and two are solid but one is empty. Try again.

Wording per attribute:
- number: "two have 2 symbols but one has 3"
- shape: "two are ovals but one is a diamond"
- color: "two are green but one is red"
- shading: "two are solid but one is empty"

Join two attributes with ", and"; join three or more with commas and a final "and".

**Wrong Value** (Complete the Card). Do not name the right Value.
- When the two given Values differ: "Not that one: red and green are different, so the third card is the other color." Use the same pattern for number ("1 and 2 … the other number"), shape ("diamond and oval … the other shape") and shading.
- When they match: "Not that one: both cards have the same color, so the third card does too."

Find a Set, Set or No Set and Full Game keep a plain "Not a Set. Try again." with no explanation.

- [ ] Wording built in `logic.js` (pure, Node-tested for each attribute, for one, two and three broken attributes, and for both Value cases).
- [ ] Every string in `set_trainer.html` and `page.js` audited for contractions.
- [ ] e2e tests that assert the old text are updated.
