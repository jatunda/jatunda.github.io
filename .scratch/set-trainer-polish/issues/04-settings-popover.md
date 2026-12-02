# 04: Settings popover

Status: ready-for-agent
Blocked by: 03

**What to build:** The ⚙ button opens a popover (it closes on Esc or a click outside, and focus returns to the button) with:

| Setting | Choices | Default |
|---|---|---|
| Sound | On / Off | On; the same setting as the mute icon |
| Confetti | On / Off / Device default | Device default: off when `prefers-reduced-motion: reduce` |
| Shake | On / Off / Device default | Device default: off when `prefers-reduced-motion: reduce` |
| Key labels | On / Off / Device default | Device default: shown when `(hover: hover) and (pointer: fine)` |

- Shake is the existing wrong-answer shake. "On" must shake even under reduced motion, so stop relying on the CSS media query alone: drive it from a resolved setting, for example a class or data attribute on the root.
- With key labels resolved to off, hide the key hints on cards and Values. The keys still work.
- Settings are saved through `parseSettings` (new fields, keep-valid-else-default) and browser storage, wrapped as today.

- [ ] Node tests: `parseSettings` with the new fields, invalid values and missing values. A pure "resolve device default" helper, with the media results passed in.
- [ ] e2e: each setting persists after a reload. Key labels Off hides the hints, and the keys still select cards. Shake On still shakes with reduced motion emulated. axe scan of the open popover.
