const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const { parse, isSet, findTrio } = require("./helpers");

async function readSpread(page) {
  const cards = page.getByRole("group", { name: "Spread" }).getByRole("button");
  await expect(cards).toHaveCount(9);
  const names = await cards.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
  return { cards, names, values: names.map(parse) };
}


test("a correct pick turns green and advances to a new Puzzle", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=e2e-1");
  const { cards, names, values } = await readSpread(page);
  const trio = findTrio(values, true);
  for (const i of trio) await cards.nth(i).click();

  for (const i of trio) await expect(cards.nth(i)).toHaveClass(/correct/);
  await expect(page.getByRole("status")).toContainText("Set!");

  // Next Puzzle follows on its own after a short pause.
  await expect
    .poll(async () => (await readSpread(page)).names.join("|"))
    .not.toBe(names.join("|"));
});

test("a wrong pick flashes red and the Puzzle stays up", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=e2e-1");
  const { cards, names, values } = await readSpread(page);
  const trio = findTrio(values, false);
  for (const i of trio) await cards.nth(i).click();

  for (const i of trio) await expect(cards.nth(i)).toHaveClass(/wrong/);
  // Find a Set gives no explanation, only "Not a Set".
  await expect(page.getByRole("status")).toHaveText("Not a Set. Try again.");
  // Selection clears for a retry; the same Spread is still shown.
  for (const i of trio) await expect(cards.nth(i)).toHaveAttribute("aria-pressed", "false");
  expect((await readSpread(page)).names).toEqual(names);
});

test("keys 1-9 toggle cards and N moves on", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=e2e-1");
  const { cards, names, values } = await readSpread(page);
  await page.keyboard.press("1");
  await expect(cards.nth(0)).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("1");
  await expect(cards.nth(0)).toHaveAttribute("aria-pressed", "false");

  const trio = findTrio(values, true);
  for (const i of trio) await page.keyboard.press(String(i + 1));
  await expect(page.getByRole("status")).toContainText("Set!");
  await page.keyboard.press("n");
  expect((await readSpread(page)).names).not.toEqual(names);
});

test("the same seed gives the same Spread", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=repeat");
  const first = (await readSpread(page)).names;
  await page.reload();
  expect((await readSpread(page)).names).toEqual(first);
});

test("the main page links to the Set Trainer", async ({ page }) => {
  await page.goto("/index.html");
  await page.getByRole("navigation").getByRole("link", { name: "Set Trainer" }).click();
  await expect(page).toHaveURL(/set_trainer\.html/);
});

test("no sideways scrolling at phone width, tap targets are large", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/set_trainer.html?seed=e2e-1");
  const { cards } = await readSpread(page);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);
  for (const box of await cards.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()))) {
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
});

test("axe: no serious or critical violations", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=e2e-1");
  await readSpread(page);
  const results = await new AxeBuilder({ page }).analyze();
  const bad = results.violations.filter((v) => ["serious", "critical"].includes(v.impact));
  expect(bad, JSON.stringify(bad.map((v) => [v.id, v.nodes.map((n) => n.target)]), null, 1)).toEqual([]);
});
