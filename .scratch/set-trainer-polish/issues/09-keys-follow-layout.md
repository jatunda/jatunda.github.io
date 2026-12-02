# 09: Keys follow the card layout; Space = No Set, Enter = Next

Status: ready-for-agent
Blocked by: 04, 08

**What to build:**
- **3-column grid:** the card in grid row `i` (from 0), column `c`, gets the key from keyboard row `i % 4` (the rows `1234567890` / `qwertyuiop` / `asdfghjkl` / `zxcvbnm`), at keyboard column `3 * floor(i / 4) + c`. So rows 1–4 are `1 2 3` / `q w e` / `a s d` / `z x c`, and rows 5–7 are `4 5 6` / `r t y` / `f g h`.
- **3-row grid:** the card in grid row `r`, column `j`, gets keyboard row `r` (number row, q row, a row), at column `j`. So `1 2 3 4…` / `q w e r…` / `a s d f…`.
- **Complete the Card Values:** attribute row `r`, Value `v` gets keyboard row `r`, column `v` (`1 2 3` / `q w e` / `a s d` / `z x c`).
- **Space** makes a No Set call (in Drills that take one). **Enter** is Next and New game. `0` and `n` stop doing anything special. A button focused by the keyboard (`:focus-visible`) keeps its own Space and Enter behaviour. After a mouse click leaves focus on a card, Space must still make the No Set call, not re-toggle that card.
- Key hints show only when Key labels (ticket 04) resolve to on. The Instructions mention keys only then: "press No Set (Space)" vs "press No Set".
- Full Game: after growth, existing cards keep their keys (this follows from ticket 08's stable positions).

- [ ] Pure key-assignment helper in `logic.js`, with Node tests for both grid directions and Full Game sizes up to 21.
- [ ] e2e: update every test that presses `n`, `0` or position-based digit keys. New tests: Space No Set call, Enter Next, a key picks the card it labels in both directions, and Space after a mouse click.
