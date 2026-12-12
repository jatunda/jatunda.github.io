# 06: Layout and accessibility

Status: ready-for-agent
Blocked by: 04, 05

Parent: `.scratch/values-game-flow/spec.md`

**What to build:** Every screen of the new flow works on every window size and for keyboard and screen-reader users.
- **Fit:** the Top 10's heading and all 10 rows fit above the fixed foot without scrolling in every window at least 480px tall in the sizes file (`phoneSmall` to `desktop`). Shorter windows scroll, with the foot still fixed.
- **Every screen:** no sideways scroll and 44px targets.
- **Focus:** each screen change moves focus to the heading. In the Sort, focus stays on the answer pressed and the new card is announced. After a let-go, focus moves to the tile that fills that place. After a bring-back, it moves to that tile. In Order, it moves to the first tile left. Focus never falls to the page body.
- **Keyboard:** a whole Run works with the keyboard alone.

**Seams:** Seam 2 (page in a browser).

- [ ] E2E: the Top 10 fits without scrolling at `phoneSmall`, `phoneNarrow`, `phoneShort`, `phone`, `phoneTall`, `tablet`, `laptopShort`, `laptop`, `laptopTall` and `desktop`.
- [ ] E2E: every screen (Sort, Narrow it to 10, Make it 10, Your 10, Order, Your top 10, Your last top 10) has no sideways scroll and 44px targets at a phone and a desktop size; the foot stays in view scrolled to the top and the bottom.
- [ ] E2E: axe finds nothing on every screen, emulating both light and dark mode.
- [ ] E2E: a whole Run by keyboard, through Narrow it to 10 and through Make it 10.
- [ ] E2E: focus lands as described after each kind of tap and screen change, and the card's live region holds the new Value.
