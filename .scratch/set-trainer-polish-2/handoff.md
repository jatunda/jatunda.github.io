# Handoff: implementing Set Trainer polish 2

To resume: run `/supermatt:implement-spec` on `.scratch/set-trainer-polish-2/spec.md` with the existing
integration branch `claude/focused-lovelace-g3o66m`, and read this file first.

- BASE (fixed point for QA, pixel compare and code review): 6dc91caa597deed91dcfc736a6be29f5268b6aad
- Integration branch: `claude/focused-lovelace-g3o66m`. It is the only pushed branch. Worker branches (`claude/polish2-NN`, worktrees `/home/user/wt/NN`) are local to the old container: if they are gone, restart those tickets from the integration tip.
- Full gate: `cd _test && npm ci && npm test` (about 1 min on 4 cores; 247 unit and 346 e2e tests pass at the integration tip).

## Ticket state

| Ticket | State | Commit on integration branch |
|---|---|---|
| 01 key rows | integrated | 2650d84 |
| 02 Auto-advance | integrated | 3ee9f44 (resolved settings give `autoAdvance` as null for Off, or `{ ms, fill }`) |
| 03 toast, no status line | integrated | 3d23c8b (merge 02d0b3b); decision 1 follow-up 4b8fe6e |
| 04 strike-through | integrated | 7706c07 (merge 27ed1b0) |
| 05 Next / New game slot | done, **held**: 32f3ca8 on local `claude/polish2-05` (`/home/user/wt/05`), waiting for the flaky-test fix; Eric approved its two deviations (ticket comments) | |
| 06 Previous answer | pending (needs 04, 05) | |
| 07 deal animation | integrated | 13b180d (Full Game tests that read card boxes wait with `helpers.js` `dealDone`) |
| 08 Stats icon phone bar | integrated | 5aa8f24 (Stats stays in Settings as the chart icon; measurement in the ticket's comments) |
| 09 icons | integrated | 2b6f12d |
| 10 eye check + code review | pending (needs all) | |

## Decisions Eric made (2026-12-10): both applied (4b8fe6e, spec updated)

1. **Scrolling: fit more, smaller cards.** Ticket 03 kept today's scroll decision by still counting the old
   status line's height (an invisible `.status-room` in `.controls`, and a `decideHeight` argument to
   `T.chooseLayoutOrScroll`). Eric chose the round-1 rule instead: windows that now fit without the status line
   stop scrolling, with smaller cards (still at least 44 px). Follow-up for 03: remove `.status-room` and
   `decideHeight`, then settle the tests that pin the old behaviour. These include
   `_test/e2e/card-size.spec.js` with its fixture `card-sizes-base.json` (the "never smaller than today" check
   must allow these windows), the `fullGameScrollsAtDeal` window test and the 280x400 grown-board test. Known
   drops: 320x480 Set or No Set Easy 86 to 53 px; 400x480 Full Game 12 cards 79 to 46 px; also 500x400, 568x320,
   640x360, 280x400. Update the spec's "no window gets smaller cards than today" wording to match.
   Ticket 05 reuses the card-size check, so do this first.
2. **Complete the Card's Hint line stays beside the buttons on wide windows** (under them where they don't fit,
   as on phones). This differs from the spec's "under all the buttons", which shrank the tray cards at 700x520
   from 86 to 74 px. Already as built in 03: update the spec wording only.

## Flaky test being fixed

`complete-the-card.spec.js` "keeps the scroll position and Next on screen" (very short windows) fails about 1 in 100 runs on the integration tip, with scrollY off by 2–12 px on the Next step. It never fails at BASE (150 of 150 runs pass), so something in this round introduced it. A worker is diagnosing it in `/home/user/wt/flake` (branch `claude/polish2-flake`). Ticket 05 merges after the fix.

## Notes for the next run

- For ticket 10's eye check and review, from #04: the ruled-out explanation uses the same red toast as wrong answers (the spec only says "a toast"; maybe a calmer colour); struck options have no `aria-disabled`, so a screen reader hears why only on pressing one; the strike line is nearly flat on wide Value buttons and a little heavy on cards.

- Follow-up, outside this round: at 360 px wide, "Pick the Completer" is already cut short in the phone bar's Drill select (it needs 129.3 px and has 124 px). The full-names test runs only at 375 px.
- The toast's reduced-motion look (fade only) and the deal animation's timing have no tests: cover them in ticket 10's eye check.
