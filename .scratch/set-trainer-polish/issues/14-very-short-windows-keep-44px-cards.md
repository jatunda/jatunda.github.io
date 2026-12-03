# 14: Very short windows: cards keep 44px, the page scrolls

Status: ready-for-agent
Blocked by: 08

**Found by:** the layout sweep (`_test/e2e/layout-sweep.spec.js`, its 4 `test.fixme` cases; measurements in the sweep's comments).

**What to build (decided by Eric: "scroll so cards stay 44px"):** on windows where three lines of 44px cards plus the status line and buttons cannot fit (400x240, 480x260, 568x240, 280x400 in `_test/e2e/sizes.js`), every Drill with a Spread works like Complete the Card already does: scroll mode, the board grows (gameplay min-height) so Spread cards keep at least 44px on their short side and tray cards at least ~33px, and every card, the status line and Next can be scrolled to, whole and uncovered. Same scroll-keeping rules as today (scroll position kept on Next, auto-advance, Hint/Reveal).

- Fix Set or No Set at 400x240 (16px cards, its three buttons wrap onto two rows): cards at 44px, buttons usable.
- Full Game keeps its 21-card exception (spec): about 37–42px at 21 cards where the 18-card plan applies; at the sizes above, plan for growth the same way (direction/orientation/scroll mode decided at the deal for 18 cards, cards keep >= 44px up to 18).
- Normal windows unchanged (pixel-identical screenshots at 375x740 and 1280x800).

- [ ] Pure layout change in `logic.js` (likely `chooseLayoutOrScroll` / scroll-mode sizing: in scroll mode the board height is not a hard limit; size the cards to at least 44px and report the height used) with Node tests at those sizes.
- [ ] Remove the 4 `test.fixme` cases in the sweep; they pass.
- [ ] e2e: at each of those sizes, for each Drill, scrolled to the board, cards >= 44px, Next reachable and not covered; scroll position kept on Next.
