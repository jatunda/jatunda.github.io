# 07: Given cards in a tray

Status: ready-for-agent

**What to build:** In Complete the Card, Pick the Completer and Pair Up, the given cards and the "?" slots sit in a flat, shaded tray (a background panel, no visible label) and are drawn without the button look (no raised border or shadow). The Spread's cards stay clearly tappable. The goal is that you can tell at a glance which cards are given and which you can pick. Keep the existing `aria-label="Given cards"` group. Tray placement and size come in ticket 08; this ticket is the look.

- The given cards and "?" slots are not focusable and not buttons (check today's markup).

- [ ] Check by eye at phone and desktop widths, for all three Drills, that given and pickable cards are told apart at a glance. axe passes (contrast included).
