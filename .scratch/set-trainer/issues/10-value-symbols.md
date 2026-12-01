# 10: Complete the Card: draw each Value as a symbol

**Status:** done

**What to build:** In the Complete the Card Drill, each Value button shows a picture of its Value instead of the word, so you can match it against the cards at a glance. The pictures:

| Row | Each button shows |
|-----|-------------------|
| number | 1, 2 or 3 black filled circles |
| shape | one black filled diamond, oval or squiggle (the same outlines the cards use) |
| color | a big rectangle of red, green or purple that fills nearly the whole button |
| shading | the fill pattern in black, filling nearly the whole button: solid black, black stripes, or empty (outline only) |

Every symbol shows only its own attribute: number and shape in plain black, color as a plain colour block with no shape, shading as a pattern with no shape or colour.

## Decisions

- **The picture replaces the visible word.** The accessible name stays the Value word ("1", "oval", "red", "striped"), so screen readers, the "Wrong color (red + green → purple: …)" message and the existing tests that find buttons by name are unchanged. The symbol SVG is `aria-hidden`.
- **The row labels stay** ("number", "shape", "color", "shading"), and so do the key hints beside each button.
- **Reuse the card drawing:** shape paths come from `SHAPES` and colours from `INK` in `set_trainer/page.js`, so the buttons match the cards exactly. The stripes need a black pattern of their own (the card patterns are per colour, `stripes-0..2`).
- **"Black"** means the page's text colour (`--text`, `#1d1d1f`). The page has no dark mode, so this is black on the white button.
- **"Nearly the whole button"** (color and shading): an inset of a few pixels, so the button's border still shows. The border is what marks a row's state (green when right, red when wrong, dashed blue when revealed), and a fill that covered it would hide that.

## Things to check while building

- **States stay readable.** Today `.value:disabled` greys the text and `.value.correct` / `.wrong` change the background, which a full colour or pattern fill would hide. Make the disabled buttons visibly dimmed (e.g. reduced opacity on the symbol) and keep right / wrong / revealed readable from the border. Screenshot each state.
- **Size.** Buttons are about 100 px wide and at least 44 px tall (`.value`, `max-width: 420px` on `.values`). The three circles and the squiggle must stay recognisable at that size, and at a 360 px-wide phone.
- **Contrast.** The symbols are the only visible content now, so they need at least 3:1 against the button (WCAG 1.4.11 non-text contrast). Computed at ticket time against white (`--card`): text black 16.8:1, red `#c8102e` 5.9:1, green `#1b7f3a` 5.1:1, purple `#6b2c91` 8.8:1, so all pass. Recheck if the button background changes (e.g. the correct/wrong tints).
- The left padding in `.value` (`padding: 0 6px 0 16px`) was for text; recentre the symbol.

## Acceptance

- [x] Each of the 12 Value buttons shows its symbol as described above, and no visible word.
- [x] Each button's accessible name is still its Value word; the wrong-answer message still names Values in words.
- [x] Right, wrong, disabled and revealed (Give up) buttons are each visibly distinct. Before/after screenshots of each state, at desktop and phone width.
- [x] Playwright: update `_test/e2e/complete-the-card.spec.js` line 28, which checks the buttons' visible text (`toHaveText(WORDS[r])`); check the names instead, and that each button holds one hidden SVG. The axe scan still passes.

## Out of scope

- The other Drills (their buttons are cards, already drawn).
- Changing the cards' own drawing.

## Comments

- Done (2026-12-01). Each Value button holds one `aria-hidden` SVG (`drawValue` in `page.js`) and takes its name from `aria-label`. The "Right: color purple." message used `btn.textContent`, which is now empty, so it reads the Value from `T.VALUES` instead (the e2e test now checks it).
- Key hints used to sit inside the button's top-left corner, where they collided with the symbols and were unreadable on the colour and solid fills. In the Value rows they are now a small white chip on the button's top-left corner; the rows' gap grew from 8 to 12 px to make room.
- States: right = green border plus a 2 px green ring and green tint; wrong = the same in red; revealed = 2 px dashed blue border (as before); disabled = the symbol at 30% opacity (right and revealed buttons are never dimmed).
- Contrast of the symbols against the tints (worst case): black 13.8:1, red 4.8:1, green 4.1:1, purple 7.2:1, all above 3:1. Dimmed disabled buttons are inactive controls, which WCAG 1.4.11 exempts.
- Before/after screenshots of default, right + disabled + wrong, and revealed, at 1000 px and 360 px, were shared in the session (not committed). At 360 px the buttons are 77 x 44 px; three circles and the squiggle stay recognisable, and the page doesn't scroll sideways.
- Review follow-ups: the black stripes take `--text` directly (a pattern's `currentColor` comes from where it is defined, not from the button); one `stripePattern` helper and one `shadingFill` lookup now serve both the cards and the Value buttons; the circle count reads from `VALUES.number`; the revealed border stayed 2 px so the picture doesn't shift. Known and accepted: the key chip covers a few pixels of the state border at each button's corner.
