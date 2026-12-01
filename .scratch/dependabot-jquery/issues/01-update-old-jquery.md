# 01: Clear the Dependabot jQuery alerts

**Status:** ready-for-agent

**What to do:** GitHub reports 3 open Dependabot alerts (all moderate) on `master`. All three concern old jQuery copies used by the older pages, not the Set Trainer. Update or remove those copies so the alerts close, and update the pages that use them so they still work.

## The alerts (as of 2026-11-30, from the Dependabot API)

| # | Advisory | Affected | Fixed in | File flagged |
|---|----------|----------|----------|--------------|
| 13 | GHSA-6c3j-c64m-qhgq (XSS, `jQuery.extend` / `htmlPrefilter`) | jquery >= 1.1.4, < 3.4.0 | 3.4.0 | `javascripts/jquery-3.3.1.js` |
| 12 | GHSA-6c3j-c64m-qhgq (same) | jquery >= 1.1.4, < 3.4.0 | 3.4.0 | `jquery-ui-1.12.1/external/jquery/jquery.js` |
| 6 | GHSA-rmxg-73gg-4p98 (XSS) | jquery >= 1.12.3, < 3.0.0 | 3.0.0 | `jquery-ui-1.12.1/external/jquery/jquery.js` |

Links: https://github.com/jatunda/jatunda.github.io/security/dependabot

## What's in the repo now (checked at triage, 2026-12-01)

- **The `jquery-ui-1.12.1/` folder is gone.** It was deleted in commit `56caf14` ("remove jquery-ui") and isn't on any branch (`master`, `claude/quirky-babbage-qk387u`, `claude/intelligent-ritchie-fh5751`). Alerts 12 and 6 are still open anyway, so they won't close on their own: dismiss them as "not used".
- **`javascripts/jquery-3.3.1.js`** (alert 13) is loaded by `dnd_tristana2.html` **and `scotlandyardsolver.html`**. The original ticket missed the second page. Both also load `js/bootstrap.js` (Bootstrap **4.0.0**), which needs jQuery 3.x.
- **`index.html`** loads jQuery 3.3.1 from `ajax.googleapis.com` and jQuery UI 1.10.3 over `http://`, but **uses neither**: there is no `$(` or `jQuery` in the page, and it loads no other scripts.
- **`dnd_tristana.html`** is the old Tristana page. `dnd_tristana2.html` replaced it, and nothing links to it. It is the only page that uses jQuery UI (`.dialog()` in `javascripts/dnd_tristana.js`) and the slider tabs (`javascripts/jquery.sliderTabs.js`, `stylesheets/jquery.sliderTabs.css`). It also links the missing `jquery-ui-1.12.1/jquery-ui.css`. Other pages mention these files only in commented-out tags.
- `magic_incremental.html` uses jQuery 3.6.0 from a CDN, which is already past both fixes. Leave it alone.

## Decisions (triage)

- **Delete `dnd_tristana.html`** (the owner chose this at triage). Also delete the files only it uses: `javascripts/dnd_tristana.js`, `javascripts/jquery.sliderTabs.js`, `javascripts/sliderTabs_README.md` and `stylesheets/jquery.sliderTabs.css`. Keep `javascripts/tristana_magic_index.js`, which `dnd_tristana2.html` and `scotlandyardsolver.html` still load. This takes jQuery UI off the site completely.
- **`index.html`: remove jQuery and jQuery UI** (both unused), along with the commented-out jQuery tags.
- **`dnd_tristana2.html` and `scotlandyardsolver.html`:** replace `javascripts/jquery-3.3.1.js` with the latest jQuery **3.x** (not 4.x, because Bootstrap 4 needs 3.x). Load it from a pinned HTTPS CDN URL with an `integrity` hash, as `magic_incremental.html` does. Then delete `javascripts/jquery-3.3.1.js`. Remove the commented-out jQuery and jQuery UI tags in both pages. Leave the rest of their markup alone.
- **Alerts 12 and 6:** dismiss them with reason `not_used` and a comment pointing to `56caf14`. This is a write to GitHub, so **ask the owner before running it**:
  `gh api -X PATCH repos/jatunda/jatunda.github.io/dependabot/alerts/<N> -f state=dismissed -f dismissed_reason=not_used -f dismissed_comment="..."`
- **Alert 13** closes once the change reaches `master`. Merging is the owner's step, so check its state afterwards; don't assume it closed.

## Acceptance

- [ ] `dnd_tristana.html` and the four files only it uses are deleted. No live (uncommented) reference to them is left anywhere.
- [ ] No vendored jQuery is left in the repo, and no page loads jQuery older than 3.4.0, jQuery UI, or any script over `http://`.
- [ ] `index.html` loads no jQuery.
- [ ] `dnd_tristana2.html` and `scotlandyardsolver.html` still work in a browser (Playwright smoke check), with no console errors. On `dnd_tristana2.html`, the Bootstrap tabs switch and the popovers/tooltips open. `index.html` loads with no console errors.
- [ ] Alerts 12 and 6 are dismissed as `not_used` (after the owner's OK). Alert 13's state is reported after merge.

## Out of scope / follow-ups

- The Set Trainer (it uses no jQuery).
- `js/bootstrap.js` is Bootstrap 4.0.0. Bootstrap 4 versions before 4.3.1 have known XSS advisories in tooltip/popover/collapse (as far as I recall CVE-2018-14040/14041/14042 and CVE-2019-8331; check the IDs before citing them). Dependabot hasn't flagged it. If worth it, raise a separate ticket to upgrade it to 4.6.x.

## Comments

- Triage (2026-12-01): checked the open alerts through the Dependabot API (still 13, 12 and 6), confirmed the `jquery-ui-1.12.1/` folder is on no branch, found `scotlandyardsolver.html` as a second user of the vendored jQuery, and found that `index.html` doesn't use jQuery. The owner chose to delete `dnd_tristana.html` rather than upgrade it. Status set to ready-for-agent.
