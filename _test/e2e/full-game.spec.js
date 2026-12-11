const { test, expect } = require("@playwright/test");
const { checkAxe, parse, isSet, wrongTrioText, findTrio, hasSet, pressCard, spreadCards, cardNames, readStats, hintButton, revealButton, reveal, chooseDrill, CAP_18, NO_SET_15, completer, stackTheDeck, pageScrolls, afterLayout, dealDone, WRONG_FLASH_MS } = require("./helpers");
const { SIZES, BOUNDARIES, label } = require("./sizes");

const status = (page) => page.getByRole("status");
const deckCount = async (page) => Number((await page.getByText(/^Cards left in the deck:/).innerText()).match(/\d+/)[0]);
const endScreen = (page) => page.getByRole("region", { name: "Game over" });

async function open(page, seed) {
  await page.goto(`/set_trainer.html?seed=${seed}`);
  await page.getByRole("tab", { name: "Full Game" }).click();
  await expect(spreadCards(page)).toHaveCount(12);
}

// The figures on the end screen as { label: value }.
async function readEnd(page) {
  const terms = await endScreen(page).getByRole("term").allInnerTexts();
  const values = await endScreen(page).getByRole("definition").allInnerTexts();
  return Object.fromEntries(terms.map((t, i) => [t.trim(), values[i].trim()]));
}

// One move, as a user who reads the card names: take the first Set, or make
// a No Set call when there is none. Waits for the table to change.
async function move(page) {
  const names = await cardNames(page);
  const values = names.map(parse);
  if (hasSet(values)) for (const i of findTrio(values, true)) await pressCard(page, i);
  else await page.keyboard.press("Space");
  await expect.poll(() => cardNames(page)).not.toEqual(names);
  return hasSet(values) ? "set" : "no set";
}

test("a new game deals 12 cards and shows 69 left in the deck; no Levels or Next", async ({ page }) => {
  await open(page, "f1");
  expect(await deckCount(page)).toBe(69);
  await expect(page.getByRole("group", { name: "Level" })).toBeHidden();
  await expect(page.getByRole("button", { name: /^No Set/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Next/ })).toBeHidden();
  await expect(endScreen(page)).toBeHidden();
  await checkAxe(page);
  // Leaving Full Game hides the deck count again.
  await page.getByRole("tab", { name: "Find a Set" }).click();
  await expect(page.getByText(/^Cards left in the deck:/)).toBeHidden();
});

test("a found Set is replaced in place from the deck", async ({ page }) => {
  await open(page, "f2");
  const names = await cardNames(page);
  const values = names.map(parse);
  const trio = findTrio(values, true);
  for (const i of trio) await pressCard(page, i);
  await expect(status(page)).toHaveText("Set! 1 found.");
  expect(await deckCount(page)).toBe(66);
  const after = await cardNames(page);
  expect(after).toHaveLength(12);
  after.forEach((name, i) => (trio.includes(i) ? expect(names).not.toContain(name) : expect(name).toBe(names[i])));
});

test("a wrong pick and a wrong No Set call buzz and change nothing", async ({ page }) => {
  await page.clock.install();
  await open(page, "f2");
  const names = await cardNames(page);
  const trio = findTrio(names.map(parse), false);
  for (const i of trio) await spreadCards(page).nth(i).click();
  await expect(status(page)).toHaveText(wrongTrioText(trio.map((i) => parse(names[i]))));
  await page.clock.runFor(WRONG_FLASH_MS);
  await expect(spreadCards(page).and(page.locator(".wrong"))).toHaveCount(0); // the flash is over
  await page.keyboard.press("Space");
  await expect(status(page)).toHaveText("Wrong: there is a Set");
  await expect(page.locator("#no-set")).toHaveClass(/shake/);
  expect(await cardNames(page)).toEqual(names);
  expect(await deckCount(page)).toBe(69);
});

test("a card just dealt shakes on a wrong pick, and stops shaking after", async ({ page }) => {
  await open(page, "f2");
  const trio = findTrio((await cardNames(page)).map(parse), true);
  for (const i of trio) await pressCard(page, i);
  await expect(status(page)).toHaveText("Set! 1 found.");
  await dealDone(page);
  // A wrong trio with a card just dealt in it.
  const values = (await cardNames(page)).map(parse);
  const fresh = trio[0];
  const others = [...values.keys()].filter((i) => i !== fresh);
  let wrong;
  for (let a = 0; !wrong && a < others.length; a++)
    for (let b = a + 1; !wrong && b < others.length; b++)
      if (!isSet(values[fresh], values[others[a]], values[others[b]])) wrong = [fresh, others[a], others[b]];
  // Tapped from script, so the check comes before the short shake ends.
  const animation = await page.evaluate((wrong) => {
    const cards = [...document.querySelectorAll("#spread .card")];
    for (const i of wrong) cards[i].click();
    return getComputedStyle(cards[wrong[0]]).animationName;
  }, wrong);
  expect(animation).toBe("shake");
  await expect(spreadCards(page).nth(fresh)).not.toHaveClass(/shake/);
});

// Takes the first Set on the table and, while the 3 cards dealt for it
// still glow (the page's animations held still, so a slow machine can't
// end the glow first), picks a wrong trio that holds one of them. Returns
// that card's animation and classes read at once, then restarts the clock.
async function pickWrongWhileGlowing(page) {
  const trio = findTrio((await cardNames(page)).map(parse), true);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0 });
  for (const i of trio) await pressCard(page, i);
  await expect(status(page)).toHaveText("Set! 1 found.");
  const fresh = trio[0];
  await expect(spreadCards(page).nth(fresh)).toHaveClass(/dealt/);
  const values = (await cardNames(page)).map(parse);
  const others = [...values.keys()].filter((i) => i !== fresh);
  let wrong;
  for (let a = 0; !wrong && a < others.length; a++)
    for (let b = a + 1; !wrong && b < others.length; b++)
      if (!isSet(values[fresh], values[others[a]], values[others[b]])) wrong = [fresh, others[a], others[b]];
  const read = await page.evaluate((wrong) => {
    const cards = [...document.querySelectorAll("#spread .card")];
    for (const i of wrong) cards[i].click();
    return { animation: getComputedStyle(cards[wrong[0]]).animationName, classes: cards[wrong[0]].className };
  }, wrong);
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
  return read;
}

test("a card still glowing from the deal shakes at once on a wrong pick", async ({ page }) => {
  await open(page, "f2");
  const read = await pickWrongWhileGlowing(page);
  expect(read.animation).toBe("shake");
  expect(read.classes).not.toMatch(/dealt/);
});

test("with Shake Off, a wrong pick leaves the deal's glow on the card", async ({ page }) => {
  await open(page, "f2");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("dialog", { name: "Settings" }).getByRole("group", { name: "Shake" }).getByRole("radio", { name: "Off" }).check();
  await page.keyboard.press("Escape");
  const read = await pickWrongWhileGlowing(page);
  expect(read.animation).toBe("dealt");
  expect(read.classes).not.toMatch(/shake/);
});

test("a correct No Set call deals 3 more cards", async ({ page }) => {
  await open(page, "f3");
  // Take Sets until a table has none.
  for (let n = 0; hasSet((await cardNames(page)).map(parse)); n++) {
    expect(n, "seed f3 should reach a table with no Set").toBeLessThan(30);
    await move(page);
  }
  const size = (await cardNames(page)).length;
  const deck = await deckCount(page);
  await page.getByRole("button", { name: /^No Set/ }).click();
  await expect(status(page)).toHaveText("Right: no Set. 3 more cards dealt.");
  await expect(spreadCards(page)).toHaveCount(size + 3);
  expect(await deckCount(page)).toBe(deck - 3);
});

test("two Hints, then Reveal answer shows a Set and the game goes on; a new table starts with Hints again", async ({ page }) => {
  await open(page, "f2");
  const hinted = page.getByRole("group", { name: "Spread" }).locator(".hinted");
  await hintButton(page).click();
  await expect(status(page)).toHaveText(/^One card of a Set: .+\.$/);
  await hintButton(page).click();
  await expect(hinted).toHaveCount(2);
  await expect(hintButton(page)).toHaveCount(0);
  await revealButton(page).click();
  await expect(status(page)).toHaveText(/^Here is a Set: .+\. Take it to go on\.$/);
  await expect(revealButton(page)).toBeEnabled();
  await move(page);
  expect(await deckCount(page)).toBe(66);
  await expect(hinted).toHaveCount(0);
  await expect(hintButton(page)).toBeEnabled();
});

test("a played-out game ends with the deck empty; the end screen and New game work", async ({ page }) => {
  test.setTimeout(90_000);
  // Two Full Games finished before: this third one (Revealed) collapses
  // the Instructions from the next visit on.
  await page.addInitScript(() => {
    if (localStorage.getItem("setTrainer.instructions") === null) localStorage.setItem("setTrainer.instructions", JSON.stringify({ "full-game": { completed: 2 } }));
  });
  await open(page, "f4");
  await expect(page.locator("#instructions")).toBeVisible();
  // One wrong pick and one wrong No Set call, then play it out.
  const values = (await cardNames(page)).map(parse);
  const trio = findTrio(values, false);
  for (const i of trio) await pressCard(page, i);
  await expect(status(page)).toHaveText(wrongTrioText(trio.map((i) => values[i])));
  await expect(spreadCards(page).and(page.locator(".wrong"))).toHaveCount(0);
  await page.keyboard.press("Space");
  await expect(status(page)).toHaveText("Wrong: there is a Set");
  // Reveal answer shows a Set; the game, once played out, still counts as finished.
  await reveal(page);

  let sets = 0;
  while (await endScreen(page).isHidden()) {
    if ((await move(page)) === "set") sets++;
    expect(sets).toBeLessThanOrEqual(27);
  }
  await expect(status(page)).toHaveText(`Game over: ${sets} Sets found.`);
  expect(await deckCount(page)).toBe(0);
  expect(hasSet((await cardNames(page)).map(parse))).toBe(false);
  const end = await readEnd(page);
  expect(end).toMatchObject({ "Sets found": String(sets), "Wrong picks": "1", "Wrong No Set calls": "1" });
  expect(end.Time).toMatch(/^\d+:\d\d$/);
  await expect(page.getByRole("button", { name: /^New game/ })).toBeFocused();
  expect((await readStats(page)).Attempted).toBe("1");
  await checkAxe(page);

  // The game is over: cards and calls do nothing until New game.
  const names = await cardNames(page);
  await page.keyboard.press("1");
  await expect(spreadCards(page).first()).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: /^New game/ }).click();
  await expect(endScreen(page)).toBeHidden();
  await expect(spreadCards(page)).toHaveCount(12);
  expect(await deckCount(page)).toBe(69);
  expect(await cardNames(page)).not.toEqual(names);

  await page.reload();
  await expect(spreadCards(page)).toHaveCount(12);
  await expect(page.locator("#instructions")).toBeHidden();
  await expect(page.getByRole("button", { name: "How to play" })).toHaveAttribute("aria-expanded", "false");
});

test("a Hint on a table with no Set strikes every card; a tap or key on one says so and is no pick; the correct No Set call deals with no strike", async ({ page }) => {
  await page.addInitScript(stackTheDeck, NO_SET_15);
  await open(page, "g3");
  const struck = page.getByRole("group", { name: "Spread" }).locator(".struck");
  await expect(struck).toHaveCount(0);
  await hintButton(page).click();
  await expect(struck).toHaveCount(12);
  const toast = page.locator("#toast");
  await spreadCards(page).nth(0).click();
  await expect(toast).toHaveText("There is no Set here.");
  await expect(status(page)).toHaveText("There is no Set here.");
  await pressCard(page, 5);
  await expect(toast).toHaveText("There is no Set here.");
  for (const i of [0, 5]) {
    await expect(spreadCards(page).nth(i)).toHaveAttribute("aria-pressed", "false");
    await expect(spreadCards(page).nth(i)).not.toHaveClass(/wrong|shake/);
  }
  await page.getByRole("button", { name: /^No Set/ }).click();
  await expect(spreadCards(page)).toHaveCount(15);
  await expect(struck).toHaveCount(0);
  // The game is over: the taps on struck cards were no wrong picks.
  expect(await readEnd(page)).toMatchObject({ "Wrong picks": "0", "Wrong No Set calls": "0" });
});

// Each Spread card's box, and the board's.
const boxes = (page) =>
  page.evaluate(() => ({
    board: document.getElementById("board").getBoundingClientRect().toJSON(),
    cards: [...document.querySelectorAll("#spread .card")].map((c) => {
      const r = c.getBoundingClientRect();
      return [r.width, r.height, r.top - document.getElementById("board").getBoundingClientRect().top];
    }),
  }));
const EVIDENCE = process.env.EVIDENCE_DIR;

// The cards' boxes on the page (scroll included) when the Game over panel
// first showed, before the page could lay anything out again; and
// window.cardBoxesOnPage() to read them again. The boxes are where the
// cards land: the last deal is still under way when the panel shows, so
// they are read with its animations stepped to their end and back.
function recordCardsAtGameOver() {
  window.cardBoxesOnPage = () => {
    const deal = document.getElementById("spread").getAnimations({ subtree: true });
    const times = deal.map((a) => a.currentTime);
    for (const a of deal) a.currentTime = a.effect.getComputedTiming().endTime;
    const boxes = [...document.querySelectorAll("#spread .card")].map((c) => {
      const r = c.getBoundingClientRect();
      return [r.left + scrollX, r.top + scrollY, r.width, r.height];
    });
    deal.forEach((a, i) => (a.currentTime = times[i]));
    return boxes;
  };
  addEventListener("DOMContentLoaded", () => {
    const panel = document.getElementById("game-over");
    new MutationObserver(() => {
      if (!panel.hidden && !window.cardsAtGameOver) window.cardsAtGameOver = window.cardBoxesOnPage();
    }).observe(panel, { attributes: true, attributeFilter: ["hidden"] });
  });
}

for (const viewport of [SIZES.landscapeAndroid, SIZES.landscape, SIZES.landscapeNotch, SIZES.laptopShort, BOUNDARIES.sidebarSmallest, SIZES.phoneShort, SIZES.phoneTall, SIZES.laptop, SIZES.laptopTall, SIZES.tablet, SIZES.desktop]) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test("the Game over panel keeps the cards as they were, inside the board", async ({ page }) => {
      await page.addInitScript(stackTheDeck, NO_SET_15);
      await page.addInitScript(recordCardsAtGameOver);
      await page.goto("/set_trainer.html?seed=g3");
      await chooseDrill(page, "Full Game");
      await expect(spreadCards(page)).toHaveCount(12);
      await page.getByRole("button", { name: /^No Set/ }).click();
      await expect(endScreen(page)).toBeVisible();
      await expect(spreadCards(page)).toHaveCount(15);
      await afterLayout(page);
      const at = await page.evaluate(() => window.cardsAtGameOver);
      await dealDone(page);
      const after = await boxes(page);
      if (EVIDENCE) await page.screenshot({ path: `${EVIDENCE}/game-over-${viewport.width}x${viewport.height}.png`, fullPage: true });
      expect(await page.evaluate(() => window.cardBoxesOnPage()), "the cards keep their size and places").toEqual(at);
      for (const [i, [, h, top]] of after.cards.entries()) {
        expect(top, `card ${i} top`).toBeGreaterThanOrEqual(-1);
        expect(top + h, `card ${i} bottom`).toBeLessThanOrEqual(after.board.height + 1);
      }
      // Focus scrolls New game into view (to the whole pixel).
      await expect(page.getByRole("button", { name: /^New game/ })).toBeInViewport({ ratio: 0.95 });
      // The page ends below the panel, with the play area's margin.
      const end = await page.evaluate(() => document.documentElement.scrollHeight - (document.getElementById("game-over").getBoundingClientRect().bottom + scrollY));
      expect(end, "room below the panel").toBeGreaterThanOrEqual(8);

      // New game: the table is laid out afresh as at the start.
      const startedScrolling = await page.evaluate(() => document.querySelector(".app").classList.contains("scroll"));
      await page.getByRole("button", { name: /^New game/ }).click();
      await expect(endScreen(page)).toBeHidden();
      await expect(spreadCards(page)).toHaveCount(12);
      await expect.poll(() => pageScrolls(page)).toBe(startedScrolling);
      // and a shorter window still fits the cards and buttons (scrolled to
      // the board, where the page scrolls).
      await page.setViewportSize({ width: viewport.width, height: Math.round(viewport.height * 0.8) });
      await expect(async () => {
        await page.locator("#board").evaluate((b) => b.scrollIntoView({ block: "start" }));
        for (const el of [...(await spreadCards(page).all()), page.getByRole("button", { name: /^No Set/ })]) await expect(el).toBeInViewport({ ratio: 0.95 });
      }).toPass({ timeout: 10000 });
    });
  });
}

// A resize mid-game, before the last No Set call, is laid out then; at
// Game over the window has not changed since, so the panel keeps the cards
// where they were.
for (const [from, to] of [
  [SIZES.laptopTall, SIZES.laptop],
  [SIZES.landscapeNotch, SIZES.landscape],
]) {
  test.describe(`${from.width}x${from.height}, then ${to.width}x${to.height} mid-game`, () => {
    test.use({ viewport: from });

    test("the Game over panel keeps the cards as they were", async ({ page }) => {
      await page.addInitScript(stackTheDeck, NO_SET_15);
      await page.addInitScript(recordCardsAtGameOver);
      await page.goto("/set_trainer.html?seed=g3");
      await chooseDrill(page, "Full Game");
      await expect(spreadCards(page)).toHaveCount(12);
      await page.setViewportSize(to);
      await afterLayout(page);
      await page.getByRole("button", { name: /^No Set/ }).click();
      await expect(endScreen(page)).toBeVisible();
      await afterLayout(page);
      expect(await page.evaluate(() => window.cardBoxesOnPage()), "the cards keep their size and places").toEqual(await page.evaluate(() => window.cardsAtGameOver));
    });
  });
}

// A resize during Game over lays the table out again (hiding the panel to
// measure) and keeps the scroll position: the page does not jump back up.
// (1024x519 does not scroll for the cards, only for the panel.)
test.describe(`${label(SIZES.laptopShort)} to ${label(BOUNDARIES.gameOverResize)} during Game over, scrolled down`, () => {
  test.use({ viewport: SIZES.laptopShort });

  test("the page keeps its scroll position", async ({ page }) => {
    await page.addInitScript(stackTheDeck, NO_SET_15);
    await page.goto("/set_trainer.html?seed=g3");
    await chooseDrill(page, "Full Game");
    await expect(spreadCards(page)).toHaveCount(12);
    await page.getByRole("button", { name: /^No Set/ }).click();
    await expect(endScreen(page)).toBeVisible();
    await page.evaluate(() => scrollTo(0, 100));
    expect(await page.evaluate(() => scrollY)).toBe(100);
    await page.setViewportSize(BOUNDARIES.gameOverResize);
    await afterLayout(page);
    await expect(endScreen(page)).toBeVisible();
    expect(await page.evaluate(() => scrollY), "scroll position").toBe(100);
  });
});

// A real change of the window's size during Game over (a rotation, say)
// lays the table out again for the new window: the cards stay inside the
// board, and the page does not scroll sideways.
for (const [from, to] of [
  [SIZES.landscapeWide, SIZES.phoneTall],
  [SIZES.laptopTall, BOUNDARIES.sidebarSmallest],
]) {
  test.describe(`${from.width}x${from.height} to ${to.width}x${to.height}`, () => {
    test.use({ viewport: from });

    // Plays the short game to Game over.
    async function gameOver(page) {
      await page.addInitScript(stackTheDeck, NO_SET_15);
      await page.goto("/set_trainer.html?seed=g3");
      await chooseDrill(page, "Full Game");
      await expect(spreadCards(page)).toHaveCount(12);
      await page.getByRole("button", { name: /^No Set/ }).click();
      await expect(endScreen(page)).toBeVisible();
      // The No Set call's 3 cards have landed: one still sliding in from
      // the deck (above the board) is not where the layout put it.
      await dealDone(page);
    }

    test("a resize during Game over lays the table out for the new window", async ({ page, browser }) => {
      await gameOver(page);
      await page.setViewportSize(to);
      await afterLayout(page);
      // The cards are the size they would be had the game been played on
      // this window.
      const there = await browser.newPage({ viewport: to });
      await gameOver(there);
      const size = (p) => p.evaluate(() => document.querySelector("#spread .card").getBoundingClientRect().toJSON()).then((r) => [r.width, r.height]);
      expect(await size(page), "card size").toEqual(await size(there));
      await there.close();
      const after = await boxes(page);
      const m = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth }));
      if (EVIDENCE) await page.screenshot({ path: `${EVIDENCE}/h2-game-over-${from.width}x${from.height}-to-${to.width}x${to.height}.png`, fullPage: true });
      expect(m.scrollWidth, "no sideways scroll").toBeLessThanOrEqual(m.innerWidth);
      const lefts = await page.evaluate(() => [...document.querySelectorAll("#spread .card")].map((c) => c.getBoundingClientRect().right - document.getElementById("board").getBoundingClientRect().left));
      for (const [i, right] of lefts.entries()) expect(right, `card ${i} right edge inside the board`).toBeLessThanOrEqual(after.board.width + 1);
      for (const [i, [, h, top]] of after.cards.entries()) {
        expect(top, `card ${i} top`).toBeGreaterThanOrEqual(-1);
        expect(top + h, `card ${i} bottom`).toBeLessThanOrEqual(after.board.height + 1);
      }
      await expect(endScreen(page)).toBeVisible();
    });
  });
}

// Full Game decides at the deal whether the page scrolls (planning for 18
// cards, as for its direction and orientation), and keeps that for the
// whole game: a short window that scrolls at the deal still scrolls when
// the table shrinks. The deck is stacked: 12 cards, nothing left, with two
// Sets (places 0, 1, 10 and 2, 3, 11), so taking one leaves 9 cards and
// the game goes on.
const TWO_SETS_12 = { top: [...CAP_18.slice(0, 10), completer(CAP_18[0], CAP_18[1]), completer(CAP_18[2], CAP_18[3])], only: true };
test.describe(label(SIZES.phoneSmall), () => {
  test.use({ viewport: SIZES.phoneSmall });

  test("a Full Game that scrolls at the deal keeps scrolling when the table shrinks; the cards keep their places", async ({ page }) => {
    await page.addInitScript(stackTheDeck, TWO_SETS_12);
    await page.addInitScript(recordCardsAtGameOver);
    await page.goto("/set_trainer.html?seed=g3");
    await chooseDrill(page, "Full Game");
    await expect(spreadCards(page)).toHaveCount(12);
    expect(await pageScrolls(page), "the page scrolls at the deal").toBe(true);
    await dealDone(page);
    await page.locator("#board").evaluate((b) => b.scrollIntoView({ block: "start" }));
    const y = await page.evaluate(() => scrollY);
    const names = await cardNames(page);
    const before = await page.evaluate(() => window.cardBoxesOnPage());
    if (EVIDENCE) await page.screenshot({ path: `${EVIDENCE}/h3-320x480-12-before.png` });
    for (const i of [0, 1, 10]) await spreadCards(page).nth(i).click();
    await expect(spreadCards(page)).toHaveCount(9);
    await afterLayout(page);
    if (EVIDENCE) await page.screenshot({ path: `${EVIDENCE}/h3-320x480-9-after.png` });
    expect(await pageScrolls(page), "the page still scrolls").toBe(true);
    expect(await page.evaluate(() => scrollY), "the scroll position").toBe(y);
    const after = await page.evaluate(() => window.cardBoxesOnPage());
    const now = await cardNames(page);
    // Cards 9 and 11 (the rest of the last line) move into the gaps at 0
    // and 1; every other card keeps its box.
    expect([now[0], now[1]]).toEqual([names[9], names[11]]);
    for (const i of [2, 3, 4, 5, 6, 7, 8]) {
      expect(now[i]).toBe(names[i]);
      expect(after[i], `card ${i}`).toEqual(before[i]);
    }
  });
});
