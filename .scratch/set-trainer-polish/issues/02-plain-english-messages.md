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

Use "1 symbol" when the number is 1 ("two have 1 symbol but one has 3"). Shapes are plural after "two are" ("two are squiggles"). List broken attributes in the order number, shape, color, shading. Join two attributes with ", and"; join three or more with commas and a final "and".

**Wrong Value** (Complete the Card). Do not name the right Value.
- When the two given Values differ: "Not that one: red and green are different, so the third card is the other color." The four forms:
  - number: "1 and 2 are different, so the third card has the other number."
  - shape: "diamond and oval are different, so the third card has the other shape."
  - color: "red and green are different, so the third card is the other color."
  - shading: "solid and striped are different, so the third card has the other shading."
- When they match: "Not that one: both cards have the same color, so the third card does too."

Find a Set, Set or No Set and Full Game keep a plain "Not a Set. Try again." with no explanation.

- [ ] Wording built in `logic.js` from the existing `failureReason` / `ruleReason` data (pure, Node-tested for each attribute, for one, two and three broken attributes, for "1 symbol", and for both Value cases). The message for a wrong Value never contains the right Value's name.
- [ ] Every user-visible string in `set_trainer.html` and `page.js` audited for contractions (code comments do not count).
- [ ] e2e tests that assert the old text are updated.
