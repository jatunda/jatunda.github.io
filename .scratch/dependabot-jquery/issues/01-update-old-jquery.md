# 01: Clear the Dependabot jQuery alerts, and upgrade Bootstrap 4.0.0

**Status:** done

**What to do:** GitHub reports 3 open Dependabot alerts (all moderate) on `master`. All three concern old jQuery copies used by the older pages, not the Set Trainer. Update or remove those copies so the alerts close, and update the pages that use them so they still work. Also upgrade the vendored Bootstrap 4.0.0 JavaScript, which has known XSS advisories that Dependabot hasn't flagged (see below).

## The alerts (as of 2026-11-30, from the Dependabot API)

| # | Advisory | Affected | Fixed in | File flagged |
|---|----------|----------|----------|--------------|
| 13 | GHSA-6c3j-c64m-qhgq (XSS, `jQuery.extend` / `htmlPrefilter`) | jquery >= 1.1.4, < 3.4.0 | 3.4.0 | `javascripts/jquery-3.3.1.js` |
| 12 | GHSA-6c3j-c64m-qhgq (same) | jquery >= 1.1.4, < 3.4.0 | 3.4.0 | `jquery-ui-1.12.1/external/jquery/jquery.js` |
| 6 | GHSA-rmxg-73gg-4p98 (XSS) | jquery >= 1.12.3, < 3.0.0 | 3.0.0 | `jquery-ui-1.12.1/external/jquery/jquery.js` |

Links: https://github.com/jatunda/jatunda.github.io/security/dependabot

## Bootstrap 4.0.0 advisories (not flagged by Dependabot)

Found at triage (2026-12-01) by running `npm audit` against `bootstrap@4.0.0`, which reads the GitHub Advisory Database. All four are moderate XSS:

| Advisory | Affected | Fixed in |
|----------|----------|----------|
| GHSA-3wqf-4x89-9g79 | >= 4.0.0, < 4.1.2 | 4.1.2 |
| GHSA-pj7m-g53m-7638 | >= 4.0.0, < 4.1.2 | 4.1.2 |
| GHSA-7mvr-5x2g-wfc8 | >= 4.0.0, < 4.1.2 | 4.1.2 |
| GHSA-9v3m-8fp8-mj99 | >= 4.0.0, < 4.3.1 | 4.3.1 |

The same check finds no advisories for `bootstrap@4.6.2` + `jquery@3.8.0` + `popper.js@1.16.1`, or for `bootstrap@5.0.2`. It doesn't give CVE numbers, so cite the GHSA IDs.

## What's in the repo now (checked at triage, 2026-12-01)

- **The `jquery-ui-1.12.1/` folder is gone.** It was deleted in commit `56caf14` ("remove jquery-ui") and isn't on any branch (`master`, `claude/quirky-babbage-qk387u`, `claude/intelligent-ritchie-fh5751`). Alerts 12 and 6 are still open anyway, so they won't close on their own: dismiss them as "not used".
- **`javascripts/jquery-3.3.1.js`** (alert 13) is loaded by `dnd_tristana2.html` **and `scotlandyardsolver.html`**. The original ticket missed the second page. Both also load `js/bootstrap.js` (Bootstrap **4.0.0**), which needs jQuery 3.x.
- **`index.html`** loads jQuery 3.3.1 from `ajax.googleapis.com` and jQuery UI 1.10.3 over `http://`, but **uses neither**: there is no `$(` or `jQuery` in the page, and it loads no other scripts.
- **`dnd_tristana.html`** is the old Tristana page. `dnd_tristana2.html` replaced it, and nothing links to it. It is the only page that uses jQuery UI (`.dialog()` in `javascripts/dnd_tristana.js`) and the slider tabs (`javascripts/jquery.sliderTabs.js`, `stylesheets/jquery.sliderTabs.css`). It also links the missing `jquery-ui-1.12.1/jquery-ui.css`. Other pages mention these files only in commented-out tags.
- **Bootstrap:** `dnd_tristana2.html` and `scotlandyardsolver.html` load the vendored `js/popper.js` (Popper **1.12.9**) and `js/bootstrap.js` (Bootstrap **4.0.0** JS). Their CSS, though, is Bootstrap **5.0.2** from jsDelivr, so each page mixes Bootstrap 5 CSS with Bootstrap 4 JS. `dnd_tristana2.html` uses Bootstrap 4's JS API: 20 `data-toggle` attributes (tabs, popovers), plus `.popover()` and `.tooltip()` in `javascripts/dnd_tristana2.js`. `scotlandyardsolver.html` has no `data-toggle` and calls no Bootstrap plugins that triage could find, so it may not need Bootstrap JS at all.
- `index.html` loads `css/bootstrap.css` (Bootstrap 4.0.0 **CSS only**, no JS). The advisories above are in Bootstrap's JS plugins, so they don't affect this page.
- `magic_incremental.html` uses jQuery 3.6.0 from a CDN, which is already past both fixes. Leave it alone.

## Decisions (triage)

- **Delete `dnd_tristana.html`** (the owner chose this at triage). Also delete the files only it uses: `javascripts/dnd_tristana.js`, `javascripts/jquery.sliderTabs.js`, `javascripts/sliderTabs_README.md` and `stylesheets/jquery.sliderTabs.css`. Keep `javascripts/tristana_magic_index.js`, which `dnd_tristana2.html` and `scotlandyardsolver.html` still load. This takes jQuery UI off the site completely.
- **`index.html`: remove jQuery and jQuery UI** (both unused), along with the commented-out jQuery tags.
- **`dnd_tristana2.html` and `scotlandyardsolver.html`:** replace `javascripts/jquery-3.3.1.js` with the latest jQuery **3.x**: 3.8.0, according to npm's `v3-latest` tag at triage. Not 4.x (the latest is 4.1.0), because Bootstrap 4.6.2 supports jQuery `1.9.1 - 3`. Load it from a pinned HTTPS CDN URL with an `integrity` hash, as `magic_incremental.html` does. Then delete `javascripts/jquery-3.3.1.js`. Remove the commented-out jQuery and jQuery UI tags in both pages. Leave the rest of their markup alone.
- **Bootstrap JS:** in `dnd_tristana2.html`, replace `js/popper.js` + `js/bootstrap.js` with **Bootstrap 4.6.2's `bootstrap.bundle.min.js`** (it includes Popper 1.16.1). Load it from a pinned HTTPS CDN URL with an `integrity` hash. Stay on 4.x: moving the JS to 5.x would mean rewriting every `data-toggle` and the jQuery plugin calls, which is a separate job. In `scotlandyardsolver.html`, first check whether anything uses Bootstrap JS. If nothing does, drop both script tags; otherwise use the same 4.6.2 bundle. Then delete the vendored Bootstrap 4.0.0 JS and Popper (`js/bootstrap.js`, `js/bootstrap.min.js`, `js/bootstrap.bundle.js`, `js/bootstrap.bundle.min.js`, their `.map` files, and `js/popper.js`), once a grep confirms that no live tag references them.
- **Leave `css/bootstrap*.css` alone** (4.0.0 CSS, used by `index.html`). The advisories don't apply to CSS.
- **Alerts 12 and 6:** dismiss them with reason `not_used` and a comment pointing to `56caf14`. This is a write to GitHub, so **ask the owner before running it**:
  `gh api -X PATCH repos/jatunda/jatunda.github.io/dependabot/alerts/<N> -f state=dismissed -f dismissed_reason=not_used -f dismissed_comment="..."`
- **Alert 13** closes once the change reaches `master`. Merging is the owner's step, so check its state afterwards; don't assume it closed.

## Acceptance

- [x] `dnd_tristana.html` and the four files only it uses are deleted. No live (uncommented) reference to them is left anywhere.
- [x] No vendored jQuery is left in the repo, and no page loads jQuery older than 3.4.0, jQuery UI, or any script over `http://`.
- [x] `index.html` loads no jQuery.
- [x] No page loads Bootstrap JS older than 4.3.1 (the target is 4.6.2), and the vendored Bootstrap 4.0.0 JS and Popper 1.12.9 are deleted.
- [x] `dnd_tristana2.html` and `scotlandyardsolver.html` still work in a browser (Playwright smoke check), with no console errors. On `dnd_tristana2.html`, the Bootstrap tabs switch and the popovers/tooltips open. Take before/after screenshots, so that any visual change from the new JS against the 5.0.2 CSS is noticed and reported. `index.html` loads with no console errors.
- [x] Alerts 12 and 6 closed as `fixed` on their own after the merge, so no dismissal was needed. Alert 13 is `fixed`.

## Out of scope / follow-ups

- The Set Trainer (it uses no jQuery).
- Fixing the Bootstrap 5 CSS / Bootstrap 4 JS mix on `dnd_tristana2.html` and `scotlandyardsolver.html`. It is pre-existing, and this ticket only upgrades within 4.x.

## Comments

- Triage (2026-12-01): checked the open alerts through the Dependabot API (still 13, 12 and 6), confirmed the `jquery-ui-1.12.1/` folder is on no branch, found `scotlandyardsolver.html` as a second user of the vendored jQuery, and found that `index.html` doesn't use jQuery. The owner chose to delete `dnd_tristana.html` rather than upgrade it. Status set to ready-for-agent.
- Scope added (2026-12-01, at the owner's request): upgrade the vendored Bootstrap 4.0.0 JS to 4.6.2. Advisory IDs and the clean versions were checked with `npm audit`, which replaces the CVE numbers I'd given from memory.
- Implemented (2026-12-01): jQuery 3.8.0 and Bootstrap 4.6.2's bundle from jsDelivr, with `integrity` + `crossorigin` (sha384 hashes computed from the npm tarballs; the pages' existing Bootstrap 5.0.2 CSS hash matched its npm file, which confirms jsDelivr serves npm bytes unchanged). `scotlandyardsolver.html` uses no Bootstrap JS (no `data-toggle`, no plugin calls), so its Popper/Bootstrap tags were dropped. Also removed the commented-out sliderTabs / `dnd_tristana.js` tags, since those files are gone. New tests: `_test/unit/legacy-deps.test.js` (static script-tag checks) and `_test/e2e/legacy-pages.spec.js` (Playwright: versions, tabs, popover with HTML content, collapse, Scotland Yard shortcut, no console errors). The sandbox can't reach the CDNs, so the e2e tests serve jsDelivr URLs from `_test/node_modules` (new devDependencies) and the browser checks the integrity hashes for real. Font Awesome couldn't be loaded, before or after.
- Screenshots (before/after, 1200px wide, full page): `index.html`, `scotlandyardsolver.html`, the Tristana character sheet, a Strength popover open, and the Magic tab. All five are pixel-identical, so the new JS makes no visible change against the 5.0.2 CSS. The page has no `data-toggle="tooltip"` elements, so the `.tooltip()` call has nothing to open.
- Still open: dismiss alerts 12 and 6 (needs the owner's OK), and check alert 13 after merge to `master`.
- Merged (2026-12-01): fast-forwarded `master` to 5f7183f; the Pages deploy succeeded. The Dependabot API now shows alerts 13, 12 and 6 (and the older 1-3) as `fixed`.
