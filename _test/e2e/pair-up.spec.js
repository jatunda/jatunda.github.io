const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const {
  parse, isSet, wrongTrioText, findPairs, pressCard, givenCards, spreadCards, names, cardNames, levelButton, readStats, hintButton, revealButton, WRONG_FLASH_MS,
} = require("./helpers");

// Opens Pair Up and reads the Puzzle as the user sees it: the given card,
// the Spread, every valid pair and one wrong pair.
async function open(page, seed, level = "Medium", size = 8) {
  await page.goto(`/set_trainer.html?seed=${seed}`);
  await page.getByRole("tab", { name: "Pair Up" }).click();
  await levelButton(page, level).click();
  await expect(spreadCards(page)).toHaveCount(size);
  await expect(givenCards(page)).toHaveCount(1);
  const [given] = (await names(givenCards(page))).map(parse);
  const spreadNames = await cardNames(page);
  const values = spreadNames.map(parse);
  const pairs = findPairs(given, values);
  let wrong = null;
  for (let i = 0; i < values.length && !wrong; i++)
    for (let j = i + 1; j < values.length && !wrong; j++) if (!isSet(given, values[i], values[j])) wrong = [i, j];
  return { names: spreadNames, given, values, pairs, wrong };
}

test("one given card and a Spread of 5 / 8 / 12 with at least one valid pair", async ({ page }) => {
  for (const [level, size] of [["Easy", 5], ["Medium", 8], ["Hard", 12]]) {
    const { pairs } = await open(page, "u1-" + level, level, size);
    expect(pairs.length).toBeGreaterThan(0);
  }
});

test("a valid pair is checked on the second card and solves the Puzzle", async ({ page }) => {
  const { names, pairs } = await open(page, "u2");
  const [i, j] = pairs[pairs.length - 1];
  await spreadCards(page).nth(j).click();
  await expect(page.getByRole("status")).toHaveText("");
  await expect(spreadCards(page).nth(j)).toHaveAttribute("aria-pressed", "true");
  await spreadCards(page).nth(i).click();
  await expect(page.getByRole("status")).toHaveText("Set!");
  await page.keyboard.press("Enter");
  await expect.poll(() => cardNames(page)).not.toEqual(names);
});

test("a wrong pair explains which attribute broke the Set and keeps the Puzzle", async ({ page }) => {
  await page.clock.install();
  const { names, given, values, wrong } = await open(page, "u3");
  const [i, j] = wrong;
  await spreadCards(page).nth(i).click();
  await spreadCards(page).nth(j).click();

  await expect(page.getByRole("status")).toHaveText(wrongTrioText([given, values[i], values[j]]));

  // Same Puzzle, selection cleared for a retry.
  await page.clock.runFor(WRONG_FLASH_MS);
  await expect(spreadCards(page).nth(i)).toHaveAttribute("aria-pressed", "false");
  await expect(spreadCards(page).nth(j)).toHaveAttribute("aria-pressed", "false");
  expect(await cardNames(page)).toEqual(names);
  await expect(page.getByRole("button", { name: /Next/ })).toBeDisabled();
});

test("keys select a pair; a Hint names one card of a pair, then Reveal answer names a valid pair; stats count it", async ({ page }) => {
  const { names: spreadNames, given, pairs } = await open(page, "u4", "Hard", 12);
  const [i] = pairs[0];
  // Select then deselect one card by key: nothing is checked.
  await pressCard(page, i);
  await pressCard(page, i);
  await expect(spreadCards(page).nth(i)).toHaveAttribute("aria-pressed", "false");

  await hintButton(page).click();
  const hinted = page.getByRole("group", { name: "Spread" }).locator(".hinted");
  await expect(hinted).toHaveCount(1);
  const hintedName = await hinted.getAttribute("aria-label");
  await expect(page.getByRole("status")).toHaveText(`One card of a pair: ${hintedName}.`);
  // Outlined, not selected: you still pick it.
  await expect(hinted).toHaveAttribute("aria-pressed", "false");
  const h = spreadNames.indexOf(hintedName);
  expect(pairs.some((p) => p.includes(h))).toBe(true);
  await expect(hintButton(page)).toHaveCount(0);
  await revealButton(page).click();
  const status = await page.getByRole("status").innerText();
  const m = status.match(/^Here is a pair: (.+), (.+)\. Press Next to go on\.$/);
  expect(m, status).not.toBeNull();
  const [x, y] = [m[1], m[2]];
  expect(spreadNames).toContain(x);
  expect(spreadNames).toContain(y);
  expect(isSet(given, parse(x), parse(y))).toBe(true);
  expect((await readStats(page)).Attempted).toBe("1");

  // The next Puzzle solved by keys counts as a first try. (Esc gave focus
  // back to the Stats button, where Enter is the button's own.)
  await page.getByRole("button", { name: /^Next/ }).click();
  await expect.poll(() => cardNames(page)).not.toEqual(spreadNames);
  const [g2] = (await names(givenCards(page))).map(parse);
  const v2 = (await cardNames(page)).map(parse);
  const [pair] = findPairs(g2, v2);
  await pressCard(page, pair[0]);
  await pressCard(page, pair[1]);
  await expect(page.getByRole("status")).toHaveText("Set!");
  const stats = await readStats(page);
  expect([stats.Attempted, stats.Streak]).toEqual(["2", "1"]);
});

test("axe: no serious or critical violations, including after a wrong pair", async ({ page }) => {
  const { wrong } = await open(page, "u5", "Hard", 12);
  const scan = async () => {
    const results = await new AxeBuilder({ page }).analyze();
    const bad = results.violations.filter((v) => ["serious", "critical"].includes(v.impact));
    expect(bad, JSON.stringify(bad.map((v) => [v.id, v.nodes.map((n) => n.target)]), null, 1)).toEqual([]);
  };
  await scan();
  await spreadCards(page).nth(wrong[0]).click();
  await spreadCards(page).nth(wrong[1]).click();
  await expect(page.getByRole("status")).toContainText("Not a Set");
  await scan();
});
