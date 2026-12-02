const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const { parse, findTrio, hasSet, pressCard, spreadCards, cardNames, readStats, hintButton, revealButton, reveal } = require("./helpers");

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

async function axeScan(page) {
  const results = await new AxeBuilder({ page }).analyze();
  const bad = results.violations.filter((v) => ["serious", "critical"].includes(v.impact));
  expect(bad, JSON.stringify(bad.map((v) => [v.id, v.nodes.map((n) => n.target)]), null, 1)).toEqual([]);
}

test("a new game deals 12 cards and shows 69 left in the deck; no Levels or Next", async ({ page }) => {
  await open(page, "f1");
  expect(await deckCount(page)).toBe(69);
  await expect(page.getByRole("group", { name: "Level" })).toBeHidden();
  await expect(page.getByRole("button", { name: /^No Set/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Next/ })).toBeHidden();
  await expect(endScreen(page)).toBeHidden();
  await axeScan(page);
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
  await open(page, "f2");
  const names = await cardNames(page);
  for (const i of findTrio(names.map(parse), false)) await spreadCards(page).nth(i).click();
  await expect(status(page)).toHaveText("Not a Set. Try again.");
  await expect(spreadCards(page).and(page.locator(".wrong"))).toHaveCount(0); // 0 waits for the flash
  await page.keyboard.press("Space");
  await expect(status(page)).toHaveText("There is a Set here. Keep looking.");
  await expect(page.getByRole("group", { name: "Spread" })).toHaveClass(/shake/);
  expect(await cardNames(page)).toEqual(names);
  expect(await deckCount(page)).toBe(69);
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
  for (const i of findTrio(values, false)) await pressCard(page, i);
  await expect(status(page)).toHaveText("Not a Set. Try again.");
  await expect(spreadCards(page).and(page.locator(".wrong"))).toHaveCount(0);
  await page.keyboard.press("Space");
  await expect(status(page)).toHaveText("There is a Set here. Keep looking.");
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
  await axeScan(page);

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
