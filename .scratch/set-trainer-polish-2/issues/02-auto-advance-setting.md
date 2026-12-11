# 02: Auto-advance setting

Status: closed

**What to build:** The Settings popover gains an **Auto-advance** group: Off / Instant / 1.5 s / 2.5 s, saved with the other settings, default 1.5 s (today's behaviour). Off: Next always waits. Instant: no fill; the next Puzzle appears after a short beat (about 300 ms) so the solve's colour still shows. 1.5 s and 2.5 s: the Next button fills over that time, as today. After a Reveal, Next always waits, whatever the setting. See the spec's "Auto-advance".

**Seams:** the logic module's public interface (unit tests); the page in a browser (Playwright).

- [ ] Unit: the saved setting parses each value; missing or invalid falls back to 1.5 s; other saved settings are untouched
- [ ] Unit: resolved settings give the delay for each choice (none for Off, the short beat for Instant)
- [ ] E2E: each option behaves as set after a solve (Off waits for Next; Instant moves on with no fill; 1.5 s and 2.5 s move on after their time)
- [ ] E2E: after a Reveal, Next waits under every option
- [ ] E2E: the choice survives a reload
- [ ] Axe scan of the Settings popover with the new group passes

## Comments

**2026-12-11:** closed. Shipped to master and deployed to GitHub Pages in c069852.
