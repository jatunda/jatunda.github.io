# 03: Left sidebar on desktop, compact bar on phones

Status: ready-for-agent

**What to build:**
- **Window at least about 700px wide:** a left sidebar. From top to bottom:
  - the drill tabs as a vertical tablist (`aria-orientation="vertical"`, Up/Down/Home/End arrows);
  - the Level control (Easy / Medium / Hard as a segmented control);
  - the icon buttons at the bottom: mute (speaker / speaker-slash SVG), stats, settings.

  The play area gets the full window height.
- **Narrower:** one compact row at the top: a labelled drill `<select>`, the Level segmented control and the icon buttons. The Level buttons may show E / M / H, but their accessible names stay Easy / Medium / Hard.
- Remove the h2 drill title. The h1 stays on desktop and is hidden or shrunk on a phone.
- Drill names are unchanged. The Level control stays hidden for Complete the Card and Full Game.
- Leave the stats and settings icons out (or `hidden`) until tickets 04 and 05 add them, so no button does nothing. Keep the inline stats section working until ticket 05 moves it.

- [ ] The mute icon keeps its accessible name and `aria-pressed`.
- [ ] Tune the breakpoint with screenshots at phone, tablet and desktop widths.
- [ ] e2e: the drill tabs (desktop) and the select (phone viewport) both switch Drill. The chosen Drill still persists after a reload. axe passes at both widths. Note: `playwright.config.js` sets no viewport, so existing tests run at Playwright's default 1280×720 (desktop layout); phone tests must set one, e.g. `test.use({ viewport: { width: 375, height: 740 } })`.
- [ ] Existing tests that use `ArrowRight`/`ArrowLeft` on the tabs move to `ArrowDown`/`ArrowUp`.
