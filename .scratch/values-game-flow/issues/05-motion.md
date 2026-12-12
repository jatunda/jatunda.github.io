# 05: Motion

Status: ready-for-agent
Blocked by: 02, 03

Parent: `.scratch/values-game-flow/spec.md`

**What to build:** The calm, playful motion settled in the prototype, and fades only for visitors whose device asks for reduced motion. The spec's **Motion** decision holds every timing and easing; the prototype (branch `prototype/values-game-flow`, commit `2485f21`) is the reference to match by eye.
- **Stage changes:** fade out 0.6s; swap and scroll to the top; fade in 0.6s.
- **Sort toss:** the answer counts at the tap. A copy of the old card hops up (about a 100ms hang at the top), spins 14–24° to a random side and drops behind the tapped button, which squashes and wobbles. The next card is already showing.
- **Narrow it to 10:** the tapped Value fades out in place while its greyed copy fades in under "Let go". Only then does everything that moved glide into place: the column closing up, and any balancing move.
- **Other changes within a screen** (bringing back, Top-up picks, Order placing) glide and ease into their new look.
- **Undo** snaps back with no animation.
- **Reduced motion:** fades only, with no translate, rotate or scale anywhere.

**Seams:** Seam 2 (page in a browser).

- [ ] E2E: several taps within one Sort toss all count (the card number advances by the number of taps).
- [ ] E2E: under reduced motion, every animation that runs on any screen changes opacity only.
- [ ] E2E: with motion allowed, a Sort answer and a let-go each start animations (they run), and Undo starts none.
- [ ] E2E: during the 400ms let-go fade, a second tap on a kept Value changes nothing.
- [ ] QA by eye against the prototype at `phone`: the toss, the fade-then-slide, the stage fades.
