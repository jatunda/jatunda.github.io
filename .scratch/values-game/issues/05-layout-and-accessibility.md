# 05: Phone, desktop and accessibility pass

Status: ready-for-agent
Blocked by: 03, 04

Parent: `.scratch/values-game/spec.md`

**What to build:** Every screen (Shortlist, Matchup, Top 3, including the unranked and returning-visitor versions) is designed for a phone first and also works on a desktop. One centred column, at most about 40rem wide. The two Matchup cards share the column's width side by side, each far larger than 44px. Long Values (such as "Responsibility") fit their card at the `phoneSmall` width without breaking mid-word. No sideways scroll. A whole Run, Try again included, works with the keyboard alone. Tick boxes, Matchup buttons and the Top 3 are labelled for screen readers. The page makes no request outside its own site, and writes nothing to storage beyond the saved Top 3 key. QA is one-off: drive the page in a browser at the sizes used here and check every user story in the spec. No new QA tooling.

**Seams:** Seam 2 (page in a browser).

- [ ] E2E at a phone size and a desktop size from `sizes.js` (add a size there with its reason only if none fits): no sideways scroll, and every control's tap target is 44px or more, on every screen.
- [ ] E2E at the desktop size: the content column is no wider than its maximum.
- [ ] E2E: a full Run, then Try again, using the keyboard only.
- [ ] E2E: an axe scan (`@axe-core/playwright`) finds no violations on each screen.
- [ ] E2E: during a Run, every request leaving the page's own origin is aborted and counted, and the count is 0. Storage holds nothing but the saved Top 3 key.
- [ ] One-off QA pass done and noted under `## Comments` in this ticket.
- [ ] The full gate passes.

## Comments

**One-off QA pass** (whole spec, at e7ca16b against 0cd9c29). The page was driven in Chromium by a throwaway Playwright script at `phoneSmall`, `phone`, `laptop` and `desktop`, light and dark. 176 of 178 checks passed. Every story passed except **28**: Tabbing through the Shortlist put focus on tiles hidden under the fixed Start bar (12 Tab steps at `phone`). That is being fixed, with a test, together with the code review's findings. Not covered: real phone browsers, Firefox and Safari.

The extra unit test `_test/unit/values-game-palette.test.js` (colours and the font only on `:root`) was added on purpose. It keeps ticket 01's round 2 colour and font swap a one-place edit.
