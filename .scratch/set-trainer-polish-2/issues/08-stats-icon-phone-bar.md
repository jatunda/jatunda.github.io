# 08: Stats icon in the phone bar

Status: closed

**What to build:** On a phone, Stats becomes the chart icon. It goes in the top bar next to ⚙ if the Drill select still shows full Drill names at 360 px wide; otherwise it stays inside Settings, shown as the chart icon instead of the word. See the spec's "Stats on a phone".

**Seams:** the page in a browser (Playwright).

- [ ] Measure at 360 px wide whether full Drill names fit with the extra icon, and pick the placement accordingly (record the measurement in the ticket's comments)
- [ ] E2E: at phone width the chart icon opens Stats from its chosen place, and Drill names are not cut short
- [ ] E2E: the desktop sidebar is unchanged

## Comments

**360 px measurement (implementation).** At 360×740 (`phoneNarrow`), measured like the full-names test in `_test/e2e/layout.spec.js` (the name's width in the select's 14.4 px system-ui font, against the select's inner width less padding and 20 px for the arrow):
- Today: the select is 160 px with 124 px for the name. "Pick the Completer" needs 129.3 px, so it is **already cut short today** (the existing full-names test runs only at 375 px).
- With a Stats icon next to ⚙: 110 px wide, 74 px for the name. "Pick the Completer" (129.3) and "Set or No Set" (90.3) are cut short; "Find a Set" (67.8) and "Pair Up" (49.7) fit.
- Decision: full names don't fit, so Stats stays inside Settings, shown as the chart icon (commit 5aa8f24).
- Follow-up, not in this round: "Pick the Completer" is cut short at 360 px before this change; fixing it needs a phone bar change (smaller select font, tighter Level buttons, or a shorter name).

**2026-12-11:** closed. Shipped to master and deployed to GitHub Pages in c069852.
