# 01: Key rows start at the q row for 3 or fewer card rows

Status: closed

**What to build:** Card keys sit where your fingers rest. A Spread with 3 or fewer rows of cards uses the keyboard rows starting at `q` (`q w e` / `a s d` / `z x c` in 3 columns; `q w e r…` / `a s d f…` / `z x c v…` in 3 rows). A Spread with exactly 4 rows keeps today's `1 2 3` / `q w e` / `a s d` / `z x c`. Five or more rows wrap as today. Complete the Card's Value grid is unchanged. Keys follow the rows actually shown, so a Full Game table that shrinks from 4 rows to 3 moves its keys up to the `q` row. Key labels and the Instructions follow automatically. See the spec's "Key rows".

**Seams:** the logic module's public interface (unit tests); the page in a browser (Playwright).

- [ ] Unit: the keys for 1, 2 and 3 rows in both grid directions start at the `q` row
- [ ] Unit: exactly 4 rows gives `1/q/a/z`; 5–7 rows wrap as today; the Value grid is unchanged
- [ ] E2E: a 3-row Spread (e.g. Pair Up Medium in 3 columns) shows and answers to `q`-row keys; a 4-row Spread shows and answers to `1`-row keys
- [ ] E2E: a Full Game table that shrinks from 4 rows to 3 moves its keys to the `q` row
- [ ] Existing key tests updated to the new rule

## Comments

**2026-12-11:** closed. Shipped to master and deployed to GitHub Pages in c069852.
