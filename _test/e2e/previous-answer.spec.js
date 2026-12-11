const { test, expect } = require("@playwright/test");
const { checkAxe, readStats, parse, isSet, findTrio, hasSet, pressCard, spreadCards, givenCards, names, cardNames, levelButton, chooseDrill, reveal, CAP_18, completer, stackTheDeck } = require("./helpers");
const { SIZES, BOUNDARIES, label } = require("./sizes");

// The Previous answer (spec "Previous answer"): its button at the left of
// the action row, and its popover.
const previousButton = (page) => page.getByRole("button", { name: "Previous answer" });
const popover = (page) => page.getByRole("dialog", { name: "Previous answer" });

// Takes the first Set on the Spread, by tapping its cards.
async function takeSet(page) {
  const trio = findTrio((await cardNames(page)).map(parse), true);
  for (const i of trio) await spreadCards(page).nth(i).click();
  await expect(page.getByRole("status")).toHaveText("Set!");
  return trio;
}

test("the button appears after the first finished Puzzle; it and Backspace open the popover, Backspace and Esc close it", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await expect(spreadCards(page)).toHaveCount(9);
  await expect(previousButton(page)).toBeHidden();
  // With no Previous answer, Backspace opens nothing.
  await page.keyboard.press("Backspace");
  await expect(popover(page)).toBeHidden();

  const spread = await cardNames(page);
  await takeSet(page);
  await expect(previousButton(page)).toBeVisible();
  await expect(previousButton(page)).toHaveAttribute("aria-expanded", "false");

  await previousButton(page).click();
  await expect(popover(page)).toBeVisible();
  await expect(previousButton(page)).toHaveAttribute("aria-expanded", "true");
  expect(await popover(page).evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(popover(page)).toBeHidden();
  await expect(previousButton(page)).toBeFocused();

  // Opened by Backspace from the game (focus on no control), Backspace
  // gives focus back there, so game keys go on working.
  await page.locator("#previous").evaluate((b) => b.blur());
  await page.keyboard.press("Backspace");
  await expect(popover(page)).toBeVisible();
  await page.keyboard.press("Backspace");
  await expect(popover(page)).toBeHidden();
  await expect(previousButton(page)).toHaveAttribute("aria-expanded", "false");
  await expect(previousButton(page)).not.toBeFocused();
  await page.keyboard.press("Enter");
  await expect(previousButton(page)).toHaveAttribute("aria-expanded", "false");
  await expect.poll(() => cardNames(page)).not.toEqual(spread);
});

test("holding Backspace down opens or closes the popover once; the key's repeats change nothing", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await takeSet(page);
  // A second keydown before the keyup is the key's repeat.
  await page.keyboard.down("Backspace");
  await expect(popover(page)).toBeVisible();
  for (let n = 0; n < 2; n++) {
    await page.keyboard.down("Backspace");
    await expect(popover(page)).toBeVisible();
  }
  await page.keyboard.up("Backspace");
  await page.keyboard.down("Backspace");
  await expect(popover(page)).toBeHidden();
  for (let n = 0; n < 2; n++) {
    await page.keyboard.down("Backspace");
    await expect(popover(page)).toBeHidden();
  }
  await page.keyboard.up("Backspace");
});

// What the open popover shows: { given, answer } card names for a Puzzle,
// or for a whole Spread or table { table, outlined, struck } (names, and
// the names of the outlined and struck cards).
async function shown(page) {
  const group = (name) => popover(page).getByRole("group", { name, exact: true });
  const read = (locator) => locator.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label").replace(/, in the Set$/, "")));
  const table = popover(page).locator(".previous-table");
  if (await table.count())
    return {
      table: await read(table.getByRole("img")),
      outlined: await read(table.locator(".revealed")),
      struck: await read(table.locator(".struck")),
    };
  return { given: await read(group("Given cards").getByRole("img")), answer: await read(group("Answer").getByRole("img")) };
}

// Opens the popover with Backspace, reads it, and closes it again.
async function look(page) {
  await page.keyboard.press("Backspace");
  await expect(popover(page)).toBeVisible();
  const what = await shown(page);
  await page.keyboard.press("Backspace");
  await expect(popover(page)).toBeHidden();
  return what;
}

test("a solved Puzzle: only its answer cards, no wrong pick, also after the page moved on", async ({ page }) => {
  await page.clock.install();
  await page.goto("/set_trainer.html?seed=s1");
  await expect(spreadCards(page)).toHaveCount(9);
  const before = await cardNames(page);
  const values = before.map(parse);
  // A wrong pick first.
  for (const i of findTrio(values, false)) await spreadCards(page).nth(i).click();
  await page.clock.runFor(1000);
  const trio = await takeSet(page);
  const answer = trio.map((i) => before[i]);
  expect(await look(page)).toEqual({ given: [], answer });
  // Auto-advance moves on; the Previous answer stays.
  await page.clock.runFor(1500);
  await expect.poll(() => cardNames(page)).not.toEqual(before);
  expect(await look(page)).toEqual({ given: [], answer });
});

test("a Revealed Puzzle: the given card and the revealed pair", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await chooseDrill(page, "Pair Up");
  await expect(spreadCards(page)).toHaveCount(9);
  const given = await names(givenCards(page));
  const spread = await cardNames(page);
  await reveal(page);
  const revealed = await page.getByRole("group", { name: "Spread" }).locator(".revealed").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
  const what = await look(page);
  expect(what).toEqual({ given, answer: revealed });
  expect(what.answer).toHaveLength(2);
  expect(isSet(...[...given, ...what.answer].map(parse))).toBe(true);
  expect(spread).toEqual(expect.arrayContaining(what.answer));
});

test("Complete the Card, solved and Revealed: the two given cards and the completing card", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await chooseDrill(page, "Complete the Card");
  await expect(givenCards(page)).toHaveCount(2);
  // Solved, by each Value's key (one keyboard row per attribute row).
  let given = await names(givenCards(page));
  const [a, b] = given.map(parse);
  for (let r = 0; r < 4; r++) await page.keyboard.press(["123", "qwe", "asd", "zxc"][r][(6 - a[r] - b[r]) % 3]);
  await expect(givenCards(page)).toHaveCount(3);
  let completing = (await names(givenCards(page)))[2];
  expect(await look(page)).toEqual({ given, answer: [completing] });

  await page.keyboard.press("Enter");
  await expect.poll(() => names(givenCards(page))).not.toEqual([...given, completing]);
  given = await names(givenCards(page));
  await reveal(page);
  await expect(givenCards(page)).toHaveCount(3);
  completing = (await names(givenCards(page)))[2];
  expect(await look(page)).toEqual({ given, answer: [completing] });
});

test("a no-Set answer in Set or No Set: that Spread, every card struck through", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=n0");
  await chooseDrill(page, "Set or No Set");
  await expect(spreadCards(page)).toHaveCount(9);
  // Plays on (taking each Set) until a Spread has no Set.
  for (let n = 0; hasSet((await cardNames(page)).map(parse)); n++) {
    expect(n, "a Spread with no Set should come").toBeLessThan(20);
    const before = await cardNames(page);
    await takeSet(page);
    await page.keyboard.press("Enter");
    await expect.poll(() => cardNames(page)).not.toEqual(before);
  }
  const spread = await cardNames(page);
  await page.keyboard.press("Space");
  await expect(page.getByRole("status")).toHaveText("Right: no Set.");
  await page.keyboard.press("Enter");
  await expect.poll(() => cardNames(page)).not.toEqual(spread);
  expect(await look(page)).toEqual({ table: spread, outlined: [], struck: spread });
});

// Full Game: the first 12 cards dealt are CAP_18's, which hold no Set.
async function openGame(page, deck) {
  await page.addInitScript(stackTheDeck, deck);
  await page.goto("/set_trainer.html?seed=g1");
  await chooseDrill(page, "Full Game");
  await expect(spreadCards(page)).toHaveCount(12);
}

test("Full Game: the table before a Set, with that Set outlined; then the table before a right No Set call, struck through", async ({ page }) => {
  // A Set on top (CAP_18's first two cards and their completer), then CAP_18's rest.
  const set = [CAP_18[0], CAP_18[1], completer(CAP_18[0], CAP_18[1])];
  await openGame(page, { top: [...set, ...CAP_18.slice(2)] });
  const table = await cardNames(page);
  const trio = findTrio(table.map(parse), true);
  for (const i of trio) await pressCard(page, i);
  await expect.poll(() => cardNames(page)).not.toEqual(table);
  expect(await look(page)).toEqual({ table, outlined: trio.map((i) => table[i]), struck: [] });

  // The new table: a No Set call (it has no Set: CAP_18's cards).
  const noSet = await cardNames(page);
  expect(hasSet(noSet.map(parse))).toBe(false);
  await page.keyboard.press("Space");
  await expect(spreadCards(page)).toHaveCount(15);
  expect(await look(page)).toEqual({ table: noSet, outlined: [], struck: noSet });
});

test("it clears on a Drill change and on a Level change", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await expect(spreadCards(page)).toHaveCount(9);
  await takeSet(page);
  await expect(previousButton(page)).toBeVisible();
  await levelButton(page, "Hard").click();
  await expect(spreadCards(page)).toHaveCount(12);
  await expect(previousButton(page)).toBeHidden();
  await page.keyboard.press("Backspace");
  await expect(popover(page)).toBeHidden();

  await takeSet(page);
  await expect(previousButton(page)).toBeVisible();
  await chooseDrill(page, "Pair Up");
  await expect(givenCards(page)).toHaveCount(1);
  await expect(previousButton(page)).toBeHidden();
});

test("it clears when a new Full Game starts", async ({ page }) => {
  // A short game: one right No Set call deals the last 3 cards, and the game is over.
  await openGame(page, { top: CAP_18.slice(0, 15), only: true });
  await page.keyboard.press("Space");
  await expect(page.getByRole("region", { name: "Game over" })).toBeVisible();
  await expect(previousButton(page)).toBeVisible();
  await page.getByRole("button", { name: /^New game/ }).click();
  await expect(page.getByRole("region", { name: "Game over" })).toBeHidden();
  await expect(previousButton(page)).toBeHidden();
});

test("opened mid-Puzzle, it doesn't stop the Puzzle's time: Stats records the time it was open", async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto("/set_trainer.html?seed=s1");
  await expect(spreadCards(page)).toHaveCount(9);
  await page.clock.fastForward(2000);
  await takeSet(page);
  await page.getByRole("button", { name: /^Next/ }).click();
  // 1 s, then 5 s with the popover open, then 1 s more.
  await page.clock.fastForward(1000);
  await previousButton(page).click();
  await expect(popover(page)).toBeVisible();
  await page.clock.fastForward(5000);
  await page.keyboard.press("Escape");
  await expect(popover(page)).toBeHidden();
  await page.clock.fastForward(1000);
  await takeSet(page);
  // 2 s and 7 s.
  expect(await readStats(page)).toMatchObject({ Attempted: "2", "Avg time": "4.5 s" });
});

test("a click outside closes it and does nothing else", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await expect(spreadCards(page)).toHaveCount(9);
  await takeSet(page);
  await page.keyboard.press("Enter");
  await previousButton(page).click();
  await expect(popover(page)).toBeVisible();
  // A card of the new Spread, wherever the popover leaves one uncovered.
  const card = spreadCards(page).nth(2);
  await card.click();
  await expect(popover(page)).toBeHidden();
  await expect(card).toHaveAttribute("aria-pressed", "false");
  await expect(previousButton(page)).toBeFocused();
});

for (const [name, size] of [["phone", SIZES.phone], ["laptop", SIZES.laptop]]) {
  test(`axe: no serious or critical violations with the popover open, at ${name} size (a Full Game table)`, async ({ page }) => {
    await page.setViewportSize(size);
    const set = [CAP_18[0], CAP_18[1], completer(CAP_18[0], CAP_18[1])];
    await openGame(page, { top: [...set, ...CAP_18.slice(2)] });
    const trio = findTrio((await cardNames(page)).map(parse), true);
    for (const i of trio) await pressCard(page, i);
    await expect(spreadCards(page).and(page.locator(".dealt"))).toHaveCount(0); // the deal's glow is over
    await page.keyboard.press("Backspace");
    await expect(popover(page)).toBeVisible();
    // Wholly inside the window.
    const box = await popover(page).boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);
    // Above its button, and the whole table shows without scrolling.
    expect(box.y + box.height).toBeLessThanOrEqual((await previousButton(page).boundingBox()).y);
    expect(await popover(page).evaluate((el) => el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth)).toBe(true);
    await checkAxe(page);
  });
}

// A Full Game table in the popover is laid out as it was on the board: in
// its lines (3 columns, or 3 rows) and its orientation, the cards no bigger
// than 64px on their short side however much room the window has.
for (const [name, size, shape] of [["phone", SIZES.phone, ["columns", "landscape"]], ["laptop", SIZES.laptop, ["rows", "portrait"]]]) {
  test(`the popover's Full Game table keeps the board's lines and orientation, cards at most 64px (${name}, ${shape.join(", ")})`, async ({ page }) => {
    await page.setViewportSize(size);
    const set = [CAP_18[0], CAP_18[1], completer(CAP_18[0], CAP_18[1])];
    await openGame(page, { top: [...set, ...CAP_18.slice(2)] });
    expect(await page.locator("#board").evaluate((b) => [b.dataset.lines, b.dataset.orientation])).toEqual(shape);
    const trio = findTrio((await cardNames(page)).map(parse), true);
    for (const i of trio) await pressCard(page, i);
    await page.keyboard.press("Backspace");
    await expect(popover(page)).toBeVisible();
    const cards = await popover(page).getByRole("img").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
    expect(cards).toHaveLength(12);
    // 3 columns, or 4 columns of 3 rows.
    const columns = new Set(cards.map((r) => Math.round(r.left))).size;
    expect(columns).toBe(shape[0] === "columns" ? 3 : 4);
    for (const r of cards) {
      expect(r.width > r.height ? "landscape" : "portrait").toBe(shape[1]);
      expect(Math.round(Math.min(r.width, r.height))).toBe(64);
    }
  });
}

// The popover's table cards are 36 to 64px on their short side (ticket 06):
// as big as fit the window, but no smaller than 36px, where the popover
// scrolls instead.
test(`on a very short window (${label(SIZES.veryShortSmall)}) the popover's cards keep a readable size`, async ({ page }) => {
  await page.setViewportSize(SIZES.veryShortSmall);
  const set = [CAP_18[0], CAP_18[1], completer(CAP_18[0], CAP_18[1])];
  await openGame(page, { top: [...set, ...CAP_18.slice(2)] });
  const trio = findTrio((await cardNames(page)).map(parse), true);
  for (const i of trio) await pressCard(page, i);
  await page.keyboard.press("Backspace");
  await expect(popover(page)).toBeVisible();
  const sides = await popover(page).getByRole("img").evaluateAll((els) => els.map((e) => Math.min(e.offsetWidth, e.offsetHeight)));
  expect(sides).toHaveLength(12);
  expect(Math.min(...sides)).toBeGreaterThanOrEqual(36);
});

// Where the window limits them, the table's cards are as big as fit the
// popover's room: the window less 16px.
for (const [size, edge] of [
  [SIZES.veryShortWide, "height"],
  [SIZES.tiny, "width"],
]) {
  test(`at ${label(size)} the popover's cards are as big as the window's ${edge} allows`, async ({ page }) => {
    await page.setViewportSize(size);
    const set = [CAP_18[0], CAP_18[1], completer(CAP_18[0], CAP_18[1])];
    await openGame(page, { top: [...set, ...CAP_18.slice(2)] });
    const trio = findTrio((await cardNames(page)).map(parse), true);
    for (const i of trio) await pressCard(page, i);
    await page.keyboard.press("Backspace");
    await expect(popover(page)).toBeVisible();
    const m = await popover(page).evaluate((el) => {
      const card = el.querySelector(".card");
      return {
        width: el.offsetWidth,
        height: el.offsetHeight,
        scrolls: el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth,
        side: Math.min(card.offsetWidth, card.offsetHeight),
      };
    });
    expect(m.side, "between the smallest and largest").toBeGreaterThan(36);
    expect(m.side).toBeLessThan(64);
    expect(m.scrolls, "it shows the whole table").toBe(false);
    // 3 cards along that edge: a pixel more on their short side, up to
    // 2px more each, would not fit.
    expect(size[edge] - 16 - m[edge]).toBeLessThan(6);
  });
}

test(`where even 36px cards don't fit (${label(BOUNDARIES.previousScrolls)}), the popover scrolls`, async ({ page }) => {
  await page.setViewportSize(BOUNDARIES.previousScrolls);
  const set = [CAP_18[0], CAP_18[1], completer(CAP_18[0], CAP_18[1])];
  await openGame(page, { top: [...set, ...CAP_18.slice(2)] });
  const trio = findTrio((await cardNames(page)).map(parse), true);
  for (const i of trio) await pressCard(page, i);
  await page.keyboard.press("Backspace");
  await expect(popover(page)).toBeVisible();
  const sides = await popover(page).getByRole("img").evaluateAll((els) => els.map((e) => Math.min(e.offsetWidth, e.offsetHeight)));
  expect(Math.min(...sides)).toBe(36);
  // Inside the window, and the wheel scrolls it to the cards it can't show.
  const box = await popover(page).boundingBox();
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(BOUNDARIES.previousScrolls.height);
  expect(await popover(page).evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 200);
  await expect.poll(() => popover(page).evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
});
