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

- [ ] e2e: with Confetti resolved on, a solve adds the confetti layer; with it off, it does not. Sound is hard to assert: check at least that no audio is created while muted, if that can be observed, else check by ear.
