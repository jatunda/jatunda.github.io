const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const { parse, isSet, wrongTrioText, givenCards, spreadCards, names, cardNames, levelButton, readStats, pressCard, hintButton, revealButton, WRONG_FLASH_MS } = require("./helpers");

// Opens Pick the Completer and reads the Puzzle as the user sees it.
async function open(page, seed, level = "Medium", size = 6) {
  await page.goto(`/set_trainer.html?seed=${seed}`);
  await page.getByRole("tab", { name: "Pick the Completer" }).click();
  await levelButton(page, level).click();
  await expect(spreadCards(page)).toHaveCount(size);
  await expect(givenCards(page)).toHaveCount(2);
  const given = (await names(givenCards(page))).map(parse);
  const spreadNames = await cardNames(page);
  const values = spreadNames.map(parse);
  const right = values.findIndex((v) => isSet(given[0], given[1], v));
  const wrong = values.findIndex((v) => !isSet(given[0], given[1], v));
  return { names: spreadNames, given, values, right, wrong };
}

test("two given cards and a Spread of 3 / 6 / 9 with one completing card", async ({ page }) => {
  for (const [level, size] of [["Easy", 3], ["Medium", 6], ["Hard", 9]]) {
    const { given, values } = await open(page, "p1-" + level, level, size);
    expect(values.filter((v) => isSet(given[0], given[1], v))).toHaveLength(1);
  }
});

test("one tap on the completing card solves the Puzzle", async ({ page }) => {
  const { names, right } = await open(page, "p2");
  await spreadCards(page).nth(right).click();
  await expect(page.getByRole("status")).toHaveText("Set!");
  await expect(page.getByRole("button", { name: /Next/ })).toBeEnabled();
  await page.keyboard.press("Enter");
  await expect.poll(() => cardNames(page)).not.toEqual(names);
});

test("a wrong tap buzzes and explains which attribute broke the Set", async ({ page }) => {
  await page.clock.install();
  const { names, given, values, wrong } = await open(page, "p3");
  await spreadCards(page).nth(wrong).click();

  // The explanation says in plain English how each broken attribute splits.
  const message = wrongTrioText([given[0], given[1], values[wrong]]);
  await expect(page.getByRole("status")).toHaveText(message);

  // Same Puzzle, selection cleared for a retry, explanation still shown.
  await page.clock.runFor(WRONG_FLASH_MS);
  await expect(spreadCards(page).nth(wrong)).toHaveAttribute("aria-pressed", "false");
  expect(await cardNames(page)).toEqual(names);
  await expect(page.getByRole("status")).toHaveText(message);
  await expect(page.getByRole("button", { name: /Next/ })).toBeDisabled();
});

test("keys select cards; Reveal answer names the completing card", async ({ page }) => {
  await page.clock.install();
  const { names: spreadNames, right, wrong } = await open(page, "p4");
  await pressCard(page, wrong);
  await expect(page.getByRole("status")).toContainText("Not a Set");
  await page.clock.runFor(WRONG_FLASH_MS);
  await expect(spreadCards(page).nth(wrong)).toHaveAttribute("aria-pressed", "false");

  await page.locator("#hint").click();
  while (await hintButton(page).isVisible()) await hintButton(page).click();
  await revealButton(page).click();
  await expect(page.getByRole("status")).toHaveText(
    `Here is the completing card: ${spreadNames[right]}. Press Next to go on.`
  );
  expect((await readStats(page)).Attempted).toBe("1");
});

test("a key press on the completing card solves it and counts in this Drill's stats", async ({ page }) => {
  const { right } = await open(page, "p5");
  await pressCard(page, right);
  await expect(page.getByRole("status")).toHaveText("Set!");
  const stats = await readStats(page);
  expect([stats.Attempted, stats.Streak]).toEqual(["1", "1"]);

  // Find a Set keeps its own stats.
  await page.getByRole("tab", { name: "Find a Set" }).click();
  await expect(spreadCards(page)).toHaveCount(9);
  expect((await readStats(page)).Attempted).toBe("0");
});

test("Hard: the ninth card is on its shown key", async ({ page }) => {
  const { right } = await open(page, "p6", "Hard", 9);
  await pressCard(page, 8);
  // One-card picks are checked at once: the ninth card either solves or is
  // explained as not a Set.
  await expect(page.getByRole("status")).toContainText(right === 8 ? "Set!" : "Not a Set");
});

test("axe: no serious or critical violations, including after a wrong pick", async ({ page }) => {
  const { wrong } = await open(page, "p7", "Hard", 9);
  const scan = async () => {
    const results = await new AxeBuilder({ page }).analyze();
    const bad = results.violations.filter((v) => ["serious", "critical"].includes(v.impact));
    expect(bad, JSON.stringify(bad.map((v) => [v.id, v.nodes.map((n) => n.target)]), null, 1)).toEqual([]);
  };
  await scan();
  await spreadCards(page).nth(wrong).click();
  await expect(page.getByRole("status")).toContainText("Not a Set");
  await scan();
});

test("Easy has no Hints: the button is Reveal answer from the start", async ({ page }) => {
  const { names: spreadNames, right } = await open(page, "p6", "Easy", 3);
  await expect(hintButton(page)).toHaveCount(0);
  await revealButton(page).click();
  await expect(page.getByRole("status")).toHaveText(`Here is the completing card: ${spreadNames[right]}. Press Next to go on.`);
});

test("each Hint names an attribute and dims the cards it rules out, never the answer; a dimmed card can still be tapped", async ({ page }) => {
  const { given, values, right } = await open(page, "p7", "Hard", 9);
  const dimmed = page.getByRole("group", { name: "Spread" }).locator(".dimmed");
  let hints = 0;
  while (await hintButton(page).isVisible()) {
    const before = await dimmed.count();
    await hintButton(page).click();
    hints++;
    await expect(page.getByRole("status")).toHaveText(/^It (is|has) .+\.$/);
    expect(await dimmed.count()).toBeGreaterThan(before);
    await expect(spreadCards(page).nth(right)).not.toHaveClass(/dimmed/);
    // Never down to the answer alone.
    expect(await dimmed.count()).toBeLessThan(values.length - 1);
  }
  expect(hints).toBeGreaterThan(0);
  expect(hints).toBeLessThanOrEqual(3);
  // A dimmed card is a wrong pick as usual.
  const i = await spreadCards(page).evaluateAll((els) => els.findIndex((e) => e.classList.contains("dimmed")));
  await spreadCards(page).nth(i).click();
  await expect(page.getByRole("status")).toHaveText(wrongTrioText([given[0], given[1], values[i]]));
  await revealButton(page).click();
  await expect(page.getByRole("status")).toContainText("Here is the completing card");
});
