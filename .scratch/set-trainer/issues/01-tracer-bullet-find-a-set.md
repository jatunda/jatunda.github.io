# 01: Tracer bullet: Find a Set on one Level

**What to build:** A new Set Trainer page, linked from the main site nav, that serves endless Find a Set Puzzles on a 9-card Spread. Cards are drawn as SVG in the page's own style, using the standard values. You select cards by tapping (or keys 1–9). Your pick is checked as soon as the third card is selected: a correct Set flashes green and the next Puzzle follows; a wrong pick flashes red. This ticket also sets up the trainer logic module (pure, no DOM, usable from both the browser and Node) and both test seams. See the spec in `.scratch/set-trainer/spec.md`.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The page is reachable from the main page nav and works with no build step.
- [ ] Logic module: all 81 distinct cards; the Set check; the completing card for any two cards; Find a Set generation with a passed-in random function, always containing at least one Set and no duplicate cards; checking a 3-card answer.
- [ ] Every card shows number, shape (diamond, oval, squiggle), color (red, green, purple) and shading (solid, striped, empty), drawn by the page itself, not copied from the official art. Striped is clearly readable at phone size.
- [ ] Tapping toggles selection, and so do keys 1–9. The third selected card triggers the check. A correct pick flashes green and moves on (after a short pause, or with N / Next). A wrong pick flashes red.
- [ ] An optional `seed` URL parameter makes Puzzles repeatable.
- [ ] Each card is a button with an accessible name such as "2 red striped ovals".
- [ ] At phone width: no sideways scrolling, and tap targets are large.
- [ ] Node built-in test runner: tests for card set, Set check, completing card, and Find a Set generation across many seeds.
- [ ] Dev-only npm setup with Playwright and axe-core, ignored by GitHub Pages. One scripted test (seeded correct pick advances; wrong pick flashes red) and one axe scan with no serious or critical violations.
