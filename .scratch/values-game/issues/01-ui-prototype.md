# 01: UI prototype and owner feedback

Status: resolved

Parent: `.scratch/values-game/spec.md`

**What to build:** A throwaway, clickable prototype of the three screens (Shortlist, Matchup, Top 3, plus the unranked Top 3 and the returning-visitor Top 3) for the owner to look at on a phone and on a desktop and give feedback on. It is built mobile-first with the placeholder Values, and a fake Run is fine: a few Matchups, then a canned Top 3. It is not the real page, and nothing from it is merged. Offer two or three contrasting looks for the Matchup screen (the one people spend the most time on) and one look for the others. Iterate on the owner's feedback until they approve a look. This ticket stops for that feedback: it is not done until the owner says the look is right.

The chosen look is then written down where the build tickets will read it. It goes in the spec's **Look** decision (colours, type size, spacing, button shape and placement, how a Value is drawn, what each screen shows), and in any user story or later ticket the feedback changes.

**Seams:** none (throwaway; no tests).

- [ ] The prototype lives on a `prototype/values-game-ui` branch, never on the working branch. It shows every screen listed above.
- [ ] The owner can open it on their phone (a published, private page or another link they can reach) and on a desktop.
- [ ] Two or three Matchup looks are offered side by side or switchable.
- [ ] Each round of the owner's feedback is noted under `## Comments` here, with what changed.
- [ ] The owner approves a look.
- [ ] The spec's **Look** decision, and any affected user story or ticket (02 to 05), is updated to match. Screenshots of the approved screens at a phone size and a desktop size from `sizes.js` are kept with the spec.

## Comments

**Round 1** (prototype `dff8b01` on `prototype/values-game-ui`): three looks, built phone-first. Published privately at https://claude.ai/artifact/WU2obx3wJChhhdtu6uKWns. It runs the real method from the spec over the placeholder Values.
- A · List: checklist rows; two big stacked buttons with "or" between; a numbered list.
- B · Split: wrapping chips; the screen split into two tappable halves; a podium.
- C · Cards: a 2-column tile grid; two cards side by side with "vs"; rank cards.
Waiting for the owner's feedback.

**Round 1 verdict:** the owner picked **look C ("Cards") for every screen**, with no changes. It is written into the spec's **Look** decision. Screenshots at the `phone` and `laptop` sizes from `sizes.js` are in `.scratch/values-game/look/`. One addition made while recording it: Figtree is served from the page's own folder, to keep ticket 05's "no outside requests".

**Round 2** (prototype `bd62bbd`): the owner asked for softer colours and fonts that suit a values game, and for the Shortlist instruction to say only "Pick any values that resonate with you." Look C kept; three soft palettes (Sage & clay, Lavender & peach, Sky & sand), each with a dark version, and a font menu (Nunito, Quicksand, DM Sans, Fraunces titles with Nunito, Figtree). Same link. Waiting for the owner's pick. The **Look** decision's colours and font are open until then.

**Round 3** (prototype `3428f2a`): the owner chose **Quicksand** and asked for a **light-mode** palette, with ten to compare. Ten light palettes (each text colour 4.5:1 or more), with an overview of all ten (the screen menu's "All 10 palettes") and ‹ › to try each across the whole page. Same link. Waiting for the owner's pick. Note: light mode only drops the dark theme the spec had planned; confirm with the owner.

**Round 3 verdict:** Quicksand, **Blush & plum** a little more saturated, **light mode only**. Applied to the page and recorded in the spec's **Look** decision.

## Answer

Look C ("Cards") for every screen, in Quicksand, with a saturated Blush & plum palette, light only. See the spec's **Look** decision. Prototype: branch `prototype/values-game-ui`, commit `dff8b01`.
