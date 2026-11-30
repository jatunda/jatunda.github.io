# 01: Clear the Dependabot jQuery alerts

**Status:** needs-triage

**What to do:** GitHub reports 3 open Dependabot alerts (all moderate) on `master`. All three concern old jQuery copies used by the older pages, not the Set Trainer. Update or remove those copies so the alerts close, and update the pages that use them so they still work.

## The alerts (as of 2026-11-30, from the Dependabot API)

| # | Advisory | Affected | Fixed in | File flagged |
|---|----------|----------|----------|--------------|
| 13 | GHSA-6c3j-c64m-qhgq (XSS, `jQuery.extend` / `htmlPrefilter`) | jquery >= 1.1.4, < 3.4.0 | 3.4.0 | `javascripts/jquery-3.3.1.js` |
| 12 | GHSA-6c3j-c64m-qhgq (same) | jquery >= 1.1.4, < 3.4.0 | 3.4.0 | `jquery-ui-1.12.1/external/jquery/jquery.js` |
| 6 | GHSA-rmxg-73gg-4p98 (XSS) | jquery >= 1.12.3, < 3.0.0 | 3.0.0 | `jquery-ui-1.12.1/external/jquery/jquery.js` |

Links: https://github.com/jatunda/jatunda.github.io/security/dependabot

## What's in the repo now

- `javascripts/jquery-3.3.1.js` (vendored). It is loaded only by `dnd_tristana2.html`. `index.html` and `dnd_tristana.html` keep it in a commented-out tag.
- **The `jquery-ui-1.12.1/` folder is not on `master`.** But `dnd_tristana.html` links `jquery-ui-1.12.1/jquery-ui.css`, which is broken. Alerts 12 and 6 may therefore be stale: Dependabot normally closes an alert when the file goes away, so check whether the folder exists on another branch or in a path Dependabot still scans. Then dismiss the alerts as "not used" or let them close.
- **Not flagged by Dependabot but with the same problem:** pages that load jQuery from a CDN.
  - `index.html` and `dnd_tristana.html` load jQuery **3.3.1** from `ajax.googleapis.com`, which is also affected by GHSA-6c3j-c64m-qhgq.
  - `dnd_tristana.html` also loads jQuery UI **1.10.3** over plain `http://`. jQuery UI before 1.13.0 has known XSS advisories; check the exact IDs before citing them. Over `http://`, the browser blocks the script as mixed content on the HTTPS site.
  - `magic_incremental.html` uses jQuery 3.6.0 from the CDN, which is already past the fix.

## Suggested approach (to confirm at triage)

1. Check whether each page actually needs jQuery. Pages that barely use it could drop it.
2. Where a page needs it, switch to one current jQuery 3.x from a pinned HTTPS CDN URL, and a current jQuery UI 1.13.x if `dnd_tristana.html` needs it. Delete `javascripts/jquery-3.3.1.js`, and remove or fix the commented-out tags and the broken `jquery-ui-1.12.1/jquery-ui.css` link.
3. Smoke-test `index.html`, `dnd_tristana.html` and `dnd_tristana2.html` in a browser, including the slider tabs, which use `javascripts/jquery.sliderTabs.js`. Check that there are no console errors.
4. Confirm the alerts are closed on GitHub after the change reaches `master`.

## Acceptance

- [ ] No vendored jQuery older than 3.4.0 is left in the repo, and the alert for `javascripts/jquery-3.3.1.js` is closed.
- [ ] Alerts 12 and 6 are closed, or dismissed with a reason, once it is confirmed whether `jquery-ui-1.12.1/` exists anywhere.
- [ ] No page loads jQuery older than 3.4.0 or jQuery UI from `http://`.
- [ ] The older pages still work: no console errors, and the slider tabs still work.

Out of scope: the Set Trainer, which uses no jQuery.
