# 09: Icons: Set Trainer and site

Status: closed

**What to build:** The icons picked on the prototype page (section 5 of `.scratch/set-trainer-polish-2/prototypes/index.html`).
- **Set Trainer** (option F2): three fanned card outlines in the site icon's cyan, a filled diamond on the front card, the front card hiding the back cards' lines, no fill, transparent background. A tab icon and a 180 px transparent home-screen icon, linked from the Set Trainer page only.
- **Site** (option S): today's spiral redrawn as clean lines. Replaces the site-wide `favicon.ico` (16 and 32 px) and becomes a 180 px transparent `apple-touch-icon.png` at the site root, which iOS picks up for every page without a link tag.
- iOS shows transparent parts as black; both are designed to read on black.
- The SVG sources are committed beside the generated files.
See the spec's "Icons".

**Seams:** the page in a browser (Playwright).

- [ ] E2E: the Set Trainer page links its own tab and home-screen icons and both load
- [ ] E2E: the site-root home-screen icon and the new `favicon.ico` (holding 16 and 32 px) load
- [ ] The generated files match the prototype drawings (checked by eye in ticket 10)

## Comments

**2026-12-11:** closed. Shipped to master and deployed to GitHub Pages in c069852.
