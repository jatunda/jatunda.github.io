# 02: First Run, end to end

Status: ready-for-agent
Blocked by: 01

Parent: `.scratch/values-game/spec.md`

**What to build:** A visitor follows the new "Values game" link on the home page to `/values-game/`. They see the placeholder list of about 50 Values with a tick box each, tick a Shortlist of 4 or more, and press Start. They're shown shuffled Matchups, two Values at a time, and click the one that matters more until the method in the spec settles their Top 3. The Top 3 shows ranked 1, 2, 3. The list of Values lives in its own plain, editable list. The logic is a pure module loadable in the browser and in Node, like Set Trainer's. Every Value is drawn by one render function. This ticket needs no storage and no exactly-3 path. The CSS follows the look the owner chose in ticket 01 (recorded in the spec's **Look** decision): mobile-first, with the phone layout as the default and a desktop getting the same column, centred.

**Seams:** Seam 1 (the Values game logic module, in Node) and Seam 2 (the page in a browser).

- [x] The logic module starts a Run from a Shortlist and an injectable random source, returns either the next Matchup or the Top 3, and takes the winner of each Matchup.
- [x] Unit test: for Shortlists of 4 to 60 and many seeds, a chooser with a fixed hidden preference gets exactly its top three, ranked in order.
- [x] Unit test: the number of Matchups never exceeds n + 2m + ⌈log₂ m⌉ − 4, where m = ⌈log₂ n⌉ (computed in the test).
- [x] Unit test: no pair of Values is shown twice in a Run, and every Matchup holds two Shortlist Values.
- [x] Unit test: different seeds give different Matchup orders.
- [x] The page follows the spec's **Look** decision (look C, "Cards"), with Figtree served from the page's own folder. During the Matchups it shows the progress bar and "Choice N · at most M", where M is the bound for this Shortlist.
- [x] The page at `/values-game/` is titled "Values game" and shows the placeholder list of about 50 one-word Values.
- [x] E2E, at a phone size from `sizes.js`: tick a Shortlist, answer every Matchup by a fixed preference, and see the expected ranked Top 3, with no console errors.
- [x] The home page links to `/values-game/` in both of its page lists, next to Set Trainer. An e2e test checks the link.
- [x] Window sizes come only from `_test/e2e/sizes.js`. The full gate (`cd _test && npm test`) passes.
