# 07: Full Game deal animation

Status: closed

**What to build:** New cards in a Full Game are visibly dealt: they slide in from the deck count to their places, staggered, about 0.4 s in all. Every deal: the opening 12, the 3 that refill after a Set, and the 3 extra after a correct No Set call. Under reduced motion they fade in without moving. Keys and taps work as soon as the deal starts. The layout is computed as today, so each card ends exactly where it would without the animation. See the spec's "Full Game deal animation".

**Seams:** the page in a browser (Playwright).

- [ ] E2E: after each kind of deal, every card ends in the same box as without the animation
- [ ] E2E: a card's key works during the animation
- [ ] E2E: under reduced motion the cards don't move

## Comments

**2026-12-11:** closed. Shipped to master and deployed to GitHub Pages in c069852.
