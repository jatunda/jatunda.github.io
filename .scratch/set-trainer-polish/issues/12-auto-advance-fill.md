# 12: Auto-advance shows on the Next button

Status: ready-for-agent

**What to build:** After a solve (including a correct No Set call in Set or No Set), the Next button fills left to right over the auto-advance delay (`AUTO_ADVANCE_MS`, 1.5s), then the next Puzzle appears. Pressing Next (click, or the Next key) skips the rest of the wait. Applies to every Drill with a Next button (not Full Game). There is no fill and no auto-advance after a Reveal / Give up, as today.

- The fill is a child element of the button with `aria-hidden="true"`, so the button's accessible name does not change. The button text stays readable over the fill (axe contrast passes mid-fill and when full).
- The fill shows even under reduced motion: it tells you when the page will move on, and it is a slow linear fill, not a jump or a shake.
- The fill and its timer are one thing: changing Drill or Level, or pressing Next, cancels both.

- [ ] e2e: after a solve, the fill element is present and its animation is running (`getAnimations()` on it is non-empty). Pressing Next advances at once and the new Puzzle has no fill. After a Give up / Reveal, there is no fill.
