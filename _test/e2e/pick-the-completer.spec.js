const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const { parse, isSet, spreadCards, cardNames } = require("./helpers");

const givenCards = (page) => page.getByRole("group", { name: "Given cards" }).getByRole("img");
const levelButton = (page, name) => page.getByRole("group", { name: "Level" }).getByRole("button", { name });

// Opens Pick the Completer and reads the Puzzle as the user sees it.
async function open(page, seed, level = "Medium", size = 6) {
  await page.goto(`/set_trainer.html?seed=${seed}`);
  await page.getByRole("tab", { name: "Pick the Completer" }).click();
  await levelButton(page, level).click();
  await expect(spreadCards(page)).toHaveCount(size);
  await expect(givenCards(page)).toHaveCount(2);
  const given = (await givenCards(page).evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")))).map(parse);
  const names = await cardNames(page);
  const values = names.map(parse);
  const right = values.findIndex((v) => isSet(given[0], given[1], v));
  const wrong = values.findIndex((v) => !isSet(given[0], given[1], v));
  return { names, given, values, right, wrong };
}

test("two given cards and a Spread of 3 / 6 / 10 with one completing card", async ({ page }) => {
  for (const [level, size] of [["Easy", 3], ["Medium", 6], ["Hard", 10]]) {
    const { given, values } = await open(page, "p1-" + level, level, size);
    expect(values.filter((v) => isSet(given[0], given[1], v))).toHaveLength(1);
  }
});

test("one tap on the completing card solves the Puzzle", async ({ page }) => {
  const { names, right } = await open(page, "p2");
  await spreadCards(page).nth(right).click();
  await expect(page.getByRole("status")).toHaveText("Set!");
  await expect(page.getByRole("button", { name: /Next/ })).toBeEnabled();
  await page.keyboard.press("n");
  await expect.poll(() => cardNames(page)).not.toEqual(names);
});

test("a wrong tap buzzes and explains which attribute broke the Set", async ({ page }) => {
  const { names, given, values, wrong } = await open(page, "p3");
  await spreadCards(page).nth(wrong).click();

  // The explanation names each broken attribute with its three values.
  const picked = values[wrong];
  const words = [["1", "2", "3"], ["diamond", "oval", "squiggle"], ["red", "green", "purple"], ["solid", "striped", "empty"]];
  const attrs = ["number", "shape", "color", "shading"];
  const broken = attrs
    .map((a, i) => [a, [given[0][i], given[1][i], picked[i]]])
    .filter(([, vs]) => new Set(vs).size === 2)
    .map(([a, vs]) => `${a}: ${vs.map((v, k) => words[attrs.indexOf(a)][v]).join(", ")}`);
  expect(broken.length).toBeGreaterThan(0);
  await expect(page.getByRole("status")).toHaveText(`Not a Set (${broken.join("; ")}). Try again.`);

  // Same Puzzle, selection cleared for a retry, explanation still shown.
  await expect(spreadCards(page).nth(wrong)).toHaveAttribute("aria-pressed", "false");
  expect(await cardNames(page)).toEqual(names);
  await expect(page.getByRole("status")).toContainText(broken[0]);
  await expect(page.getByRole("button", { name: /Next/ })).toBeDisabled();
});

test("keys select cards; Give up reveals the completing card", async ({ page }) => {
  const { right, wrong } = await open(page, "p4");
  await page.keyboard.press(String(wrong + 1));
  await expect(page.getByRole("status")).toContainText("Not a Set");
  await expect(spreadCards(page).nth(wrong)).toHaveAttribute("aria-pressed", "false");

  await page.getByRole("button", { name: "Give up" }).click();
  await expect(page.getByRole("status")).toHaveText("Here is the completing card. Press Next to go on.");
  await expect(spreadCards(page).nth(right)).toHaveClass(/revealed/);

  const stats = page.getByRole("region", { name: "Stats" });
  await expect(stats.getByRole("definition").first()).toHaveText("1");
});

test("a key press on the completing card solves it and counts in this Drill's stats", async ({ page }) => {
  const { right } = await open(page, "p5");
  await page.keyboard.press(String(right + 1));
  await expect(page.getByRole("status")).toHaveText("Set!");
  const stats = page.getByRole("region", { name: "Stats" });
  await expect(stats.getByRole("definition").nth(0)).toHaveText("1");
  await expect(stats.getByRole("definition").nth(2)).toHaveText("1");

  // Find a Set keeps its own stats.
  await page.getByRole("tab", { name: "Find a Set" }).click();
  await expect(stats.getByRole("definition").nth(0)).toHaveText("0");
});

test("Hard: the tenth card is on key a", async ({ page }) => {
  await open(page, "p6", "Hard", 10);
  await page.keyboard.press("a");
  // One-card picks are checked at once: the card either solves or flashes.
  await expect(page.getByRole("status")).not.toHaveText("");
});

test("axe: no serious or critical violations, including after a wrong pick", async ({ page }) => {
  const { wrong } = await open(page, "p7", "Hard", 10);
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
