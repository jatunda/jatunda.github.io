# 06: Success chime and confetti

Status: ready-for-agent
Blocked by: 04

**What to build:**
- **Chime:** a short, pleasant chime generated with Web Audio (no file), on every solve:
  - a solved Puzzle (after a Hint too);
  - a correct No Set call;
  - each Set found in Full Game;
  - Full Game's game over.

  Silent when Sound is off. Never plays on a Revealed Puzzle.
- **Confetti:** a small, quick burst from the solved cards (or from the status line for a correct No Set call) on the same events, and a bigger burst at Full Game's game over. Hand-written, with no library. It must not block taps (`pointer-events: none`), must not cause layout shift, and must clean up after itself. It obeys the Confetti setting.

- Confetti is one fixed `position: fixed` canvas (or element) layer with `aria-hidden="true"`, removed or emptied when the burst ends (about 1s for a small burst).
- Reuse the existing lazily created `AudioContext` from the wrong-answer buzz; do not create a second one.

- [ ] e2e: with Confetti set to On, a solve adds the confetti layer and it is gone again within 3s; with Off, it never appears. A wrong pick never adds it.
- [ ] e2e: with Sound off, a solve creates no `AudioContext` (spy on the constructor with `page.addInitScript`). Check the chime itself by ear.
