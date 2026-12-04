# QA tools

Committed drivers for a QA pass, so a pass reuses them instead of writing new Playwright scripts. Run them from `_test/` with `node`, in the foreground. Each tool prints its run time on stderr when it ends.

They play the layout sweep's states (`_test/e2e/sweep-states.js`): every Drill and Level, Complete the Card, then Full Game at 12, 15, 18 and 21 cards (a stacked deck, No Set calls). Each state is played as a user would, from the state before it, on a fresh page per window with reduced motion and one pixel per CSS pixel. A state the QA pass needs that is not there belongs in `sweep-states.js`, where the sweep checks it too.

Each tool serves the checkout itself, in its own process, on a free port the system picks: never the checkout's e2e port (`server.js` `portFor`), so an e2e run or another tool started meanwhile never uses a tool's server, and a tool ending stops no one else's. The server ends with the tool, Ctrl-C included.

## Choosing what to run

- `--sizes`: a comma list of size groups and size names from `_test/e2e/sizes.js`, never numbers (a size the pass needs goes into `sizes.js` with its reason). Groups: `sweep` (every size the layout sweep uses), `phones`, `landscape`, `veryShort`. Names: any key of `SIZES` or `BOUNDARIES`, for example `phone,laptopShort,sidebarSmallest`. Scope it to the sizes the change touches (CLAUDE.md, Testing).
- `--only`: only the states whose name starts with this, for example `"Full Game"` (its four states), `"Complete the Card"` or `"Pair Up, Hard"`. The states before them are still played, not reported.

## measure.js

```
node qa/measure.js --sizes <sizes> [--only <state>] [--out <file.json>]
```

For each size and state, in CSS pixels: whether the page scrolls, the page's height and the window's, the board's height, sideways scroll, the short side of the smallest Spread card, tray card and Value (`null` where there are none), whether Next is uncovered where the page shows it (the top, or scrolled past the header to the board) and whether scrolling to it shows it whole and uncovered (`null` where Next is not shown), and `unreachable`: the cards, Values, status line and buttons (by id, label or text) that scrolling to does not show whole and uncovered. Also each size's page and console errors. JSON on stdout, or into `--out`. Stderr counts the states with sideways scroll or an unreachable item (Next covered at first is allowed where a very short window grows its board, so it is not counted).

```json
"480x260": { "states": { "Complete the Card": {
  "scrolls": true, "pageHeight": 440, "windowHeight": 260, "boardHeight": 218.2,
  "sideways": false, "smallestCard": null, "smallestTrayCard": 55, "smallestValue": 44,
  "nextUncovered": false, "nextReachable": true, "unreachable": [] } }, "errors": [] }
```

All 26 sweep sizes (442 states): about 4 s.

## screens.js

```
node qa/screens.js --sizes <sizes> --out <dir> [--only <state>]
```

Screenshots into `<dir>/<WxH>/<NN>-<state>-top.png` and, where the page scrolls, `-bottom.png` (scrolled to the end). Animations and transitions end as they start, and before each screenshot the page's short timers (100 ms or less, such as a repeated status message coming back) run, so a screenshot does not depend on how long the state took. Chromium draws whole tiles (`--disable-partial-raster`): redrawing only the changed part of a tile, it could draw a rounded corner at a fractional position a pixel differently from one run to the next, depending on which frames it had drawn before. Look at them with the Read tool. All 26 sweep sizes (602 screenshots): about 13 s; one state at the 5 phones: about 1 s.

## compare.js

```
node qa/compare.js --base <ref> [--sizes <sizes>] [--only <state>] [--out <dir>] [--tolerance <0-255>]
```

Takes screens.js's screenshots of the base ref and of this checkout's working tree (uncommitted changes included) and reports, per screenshot, how many pixels differ and the box round them. The base is checked out in a temporary git worktree (its `_test/node_modules` linked to this checkout's) and served by its own server; the worktree and both servers are gone when the tool ends, on an error or Ctrl-C too (a screenshot folder the tool made itself is then removed as well). `--sizes` defaults to `sweep`; screenshots go to `<out>/base` and `<out>/new` (a new temporary folder by default, named in the output). A pixel differs when a colour channel moves by more than `--tolerance` (default 8: the same code can draw an anti-aliased edge up to about 4 levels apart from one run to the next; a moved edge changes far more). Exit code 0: no differences; 1: differences; 2: the tool failed.

```
Base HEAD (e5a54e0) against this checkout's working tree, 26 sizes, tolerance 8: 292 screenshots the same, 310 differ.
  1024x519/00-find-a-set-easy-top.png: 454 pixels differ, within x 806-868, y 463-506
  ...
```

All 26 sweep sizes: about 26 s (34 s when many differ). Scope it with `--sizes` and `--only` to the screens the change touches.

## The pure parts

`lib.js` (argument parsing, size lookup, PNG decoding and comparison with no image library, and measure.js's sum-up of a state) is unit-tested in `_test/unit/qa.test.js`, as is how the tools serve a checkout (`run.js` `serve`).
