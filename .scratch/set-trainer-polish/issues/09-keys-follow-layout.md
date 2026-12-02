# 09: Keys follow the card layout; Space = No Set, Enter = Next

Status: ready-for-agent
Blocked by: 04, 08

**What to build:**
- **3-column grid:** the card in grid row `i` (from 0), column `c`, gets the key from keyboard row `i % 4` (the rows `1234567890` / `qwertyuiop` / `asdfghjkl` / `zxcvbnm`), at keyboard column `3 * floor(i / 4) + c`. So rows 1–4 are `1 2 3` / `q w e` / `a s d` / `z x c`, and rows 5–8 are `4 5 6` / `r t y` / `f g h` / `v b n`. (Full Game tops out at 21 cards, 7 rows, so row 8 is never used today.)
- **3-row grid:** the card in grid row `r`, column `j`, gets keyboard row `r` (number row, q row, a row), at column `j`. So `1 2 3 4 5 6 7` / `q w e r t y u` / `a s d f g h j`.
- **Complete the Card Values:** attribute row `r`, Value `v` gets keyboard row `r`, column `v` (`1 2 3` / `q w e` / `a s d` / `z x c`).
- **Space** makes a No Set call (in Drills that take one). **Enter** is Next and New game. `0` and `n` stop doing anything special. Replaces `CARD_KEYS` and `NO_SET_KEY` in `page.js`.
- **Focus rules:**
  - A button focused by the keyboard (`:focus-visible`) keeps its own Space and Enter behaviour.
  - After a mouse click leaves focus on a card, Space must still make the No Set call and Enter must still be Next; neither re-toggles that card. `preventDefault` in that case.
  - Card keys, Space and Enter do nothing special while focus is in the drill `<select>` (ticket 03) or an open popover (tickets 04 and 05), so typing there never picks a card.
- **Key labels:** hints show only when Key labels (ticket 04) resolve to on. That covers:
  - the hints on cards and Values;
  - the button labels: today "No Set (0)", "Next (N)" and "New game (N)" become "No Set (Space)", "Next (Enter)" and "New game (Enter)" with labels on, and "No Set", "Next" and "New game" with labels off;
  - every mention of a key in the Instructions and status messages (today's "Make a No Set call (0)." in Full Game, and the "or press its key" phrasing). With labels off, say "press No Set"; with labels on, "press No Set (Space)".
- Full Game: after growth, existing cards keep their keys (this follows from ticket 08's stable positions).

- [ ] Pure `keysForLayout({ lines, cols, rows })` in `logic.js` → one key per Spread position, in table order. Node tests for both grid directions, every Spread size in `DRILLS`, and Full Game sizes 12, 15, 18 and 21: keys are unique, and growth from n to n+3 leaves the first n keys unchanged.
- [ ] e2e: update every test that presses `n`, `0` or position-based digit keys. New tests: Space No Set call; Enter Next; a key picks the card it labels in both grid directions (force each with the viewport); Space and Enter after a mouse click on a card; typing a card key in the drill `<select>` (phone viewport) does not pick a card.
- [ ] e2e: with Key labels Off, no button name or status text contains "(Space)" or "(Enter)".
