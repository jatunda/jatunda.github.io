# 12: Auto-advance shows on the Next button

Status: ready-for-agent

**What to build:** After a solve, the Next button fills left to right over the auto-advance delay (`AUTO_ADVANCE_MS`, 1.5s), then the next Puzzle appears. Pressing Next (click or Enter) skips the rest of the wait. Applies to every Drill with a Next button (not Full Game). The fill must not change the button's accessible name.

- [ ] e2e: after a solve, the fill is running (assert a visible, non-class signal if possible, e.g. a CSS custom property or a progress element with `aria-hidden`). Pressing Next advances at once.
