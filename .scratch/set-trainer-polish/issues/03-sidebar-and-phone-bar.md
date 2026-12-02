# 03: Left sidebar on desktop, compact bar on phones

Status: ready-for-agent

**What to build:**
- **Window at least about 700px wide:** a left sidebar. From top to bottom:
  - the drill tabs as a vertical tablist (`aria-orientation="vertical"`, Up/Down/Home/End arrows);
  - the Level control (Easy / Medium / Hard as a segmented control);
  - the icon buttons at the bottom: mute (speaker / speaker-slash SVG), stats, settings.

  The play area gets the full window height.
- **Narrower:** one compact row at the top: a labelled drill `<select>`, the E/M/H segmented control and the icon buttons.
- Remove the h2 drill title. The h1 stays on desktop and is hidden or shrunk on a phone.
- Drill names are unchanged. The Level control stays hidden for Complete the Card and Full Game.
- The stats and settings icons can be inert placeholders until tickets 04 and 05.

- [ ] The mute icon keeps its accessible name and `aria-pressed`.
- [ ] Tune the breakpoint with screenshots at phone, tablet and desktop widths.
- [ ] e2e: the drill tabs (desktop) and the select (phone viewport) both switch Drill. The chosen Drill still persists after a reload. axe passes at both widths.
