# 04: Strike-through for ruled-out options

Status: closed
Blocked by: 03

**What to build:** One "ruled out" look everywhere: a faint diagonal strike-through with the content a little faded (prototype option b), replacing every dimmed look.
- Cards a Pick the Completer Hint rules out are struck.
- Complete the Card's out-of-play Values (the other two in a row you solved) are struck.
- "No Set here": every card is struck for a Full Game Hint on a table with no Set, a Reveal in Set or No Set when there was no Set, and a correct No Set call in Set or No Set. (In Full Game a correct No Set call deals its 3 new cards right away, with no strike first.)
- Tapping a struck option, or pressing its key, shows a toast and does nothing else (no pick, no wrong-pick count, no shake, no Stats change): "Not this one: it's green, but the third card is red." (naming the attribute of the Hint that first ruled the card out), "Not this one: red and green are different, so the third is purple." (out-of-play Value, same reasoning as the Hint line), or "There is no Set here."
See the spec's "Feedback without text".

**Seams:** the logic module's public interface (unit tests); the page in a browser (Playwright).

- [ ] Unit: each Drill's Hint gives the struck positions with their reasons (Pick the Completer across several Hints; Full Game on a table with no Set strikes every card)
- [ ] Unit: the ruled-out explanation for each kind of reason
- [ ] E2E: a tap or key on a struck card or Value shows its explanation and changes no pick, wrong-pick count or Stats
- [ ] E2E: a no-Set Full Game Hint, a no-Set Reveal and a correct No Set call in Set or No Set strike every card
- [ ] No dimmed look remains on the page

## Comments

**2026-12-11:** closed. Shipped to master and deployed to GitHub Pages in c069852.
