# 08: Stats icon in the phone bar

Status: ready-for-agent

**What to build:** On a phone, Stats becomes the chart icon. It goes in the top bar next to ⚙ if the Drill select still shows full Drill names at 360 px wide; otherwise it stays inside Settings, shown as the chart icon instead of the word. See the spec's "Stats on a phone".

**Seams:** the page in a browser (Playwright).

- [ ] Measure at 360 px wide whether full Drill names fit with the extra icon, and pick the placement accordingly (record the measurement in the ticket's comments)
- [ ] E2E: at phone width the chart icon opens Stats from its chosen place, and Drill names are not cut short
- [ ] E2E: the desktop sidebar is unchanged
