const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const { parse, findTrio, spreadCards, cardNames, chooseDrill, hintButton, reveal } = require("./helpers");

const instructions = (page) => page.locator("#instructions");
// The one toggle: "How to play" while collapsed, "Hide" while open.
const toggle = (page) => page.locator("#instructions-toggle");

// Seeds the stored Instructions state, once: a reload keeps what the page
// saved since.
async function seed(page, state) {
  await page.addInitScript((s) => {
    if (localStorage.getItem("setTrainer.instructions") === null) localStorage.setItem("setTrainer.instructions", JSON.stringify(s));
  }, state);
}

async function expectOpen(page) {
  await expect(instructions(page)).toBeVisible();
  await expect(toggle(page)).toHaveAttribute("aria-expanded", "true");
  await expect(toggle(page)).toHaveText("Hide");
}

async function expectCollapsed(page) {
  await expect(instructions(page)).toBeHidden();
  await expect(toggle(page)).toHaveAttribute("aria-expanded", "false");
  await expect(toggle(page)).toHaveText("ⓘ How to play");
}

// Solves the Find a Set Puzzle on show, then moves on with Enter.
async function solve(page) {
  await expect(spreadCards(page)).toHaveCount(9);
  const names = await cardNames(page);
  for (const i of findTrio(names.map(parse), true)) await spreadCards(page).nth(i).click();
  await expect(page.getByRole("status")).toHaveText("Set!");
  await page.keyboard.press("Enter");
  await expect.poll(() => cardNames(page)).not.toEqual(names);
}

async function axeScan(page) {
  const results = await new AxeBuilder({ page }).analyze();
  const bad = results.violations.filter((v) => ["serious", "critical"].includes(v.impact));
  expect(bad, JSON.stringify(bad.map((v) => [v.id, v.nodes.map((n) => n.target)]), null, 1)).toEqual([]);
}

test("a fresh visit shows the Instructions; the toggle hides and shows them", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=i1");
  await expectOpen(page);
  await expect(instructions(page)).toHaveText(/^Tap three cards that form a Set/);
  await expect(toggle(page)).toHaveAttribute("aria-controls", "instructions");
  await axeScan(page);

  await toggle(page).click();
  await expectCollapsed(page);
  await axeScan(page);

  await toggle(page).click();
  await expectOpen(page);
});

test("after 3 solves and a reload the Instructions start collapsed", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=i2");
  for (let n = 0; n < 3; n++) await solve(page);
  // Not mid-Drill: only on load or on switching Drill.
  await expectOpen(page);
  await page.reload();
  await expectCollapsed(page);
});

test("2 solves keep them open; a Revealed Puzzle does not count", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=i3");
  for (let n = 0; n < 2; n++) await solve(page);
  await reveal(page);
  await page.keyboard.press("Enter");
  await page.reload();
  await expectOpen(page);
});

test("a Hinted solve counts", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=i5");
  for (let n = 0; n < 2; n++) await solve(page);
  await hintButton(page).click();
  await solve(page);
  await page.reload();
  await expectCollapsed(page);
});

test("a manual toggle persists after a reload and wins over the count", async ({ page }) => {
  await seed(page, { "find-a-set": { completed: 5 } });
  await page.goto("/set_trainer.html?seed=i4");
  await expectCollapsed(page);
  await toggle(page).click();
  await expectOpen(page);
  await page.reload();
  await expectOpen(page);

  // And the other way: closed by hand on a Drill never completed.
  await chooseDrill(page, "Pair Up");
  await expectOpen(page);
  await toggle(page).click();
  await page.reload();
  await chooseDrill(page, "Pair Up");
  await expectCollapsed(page);
});

test("completions in one Drill do not collapse another; switching Drill picks each one's state", async ({ page }) => {
  await seed(page, { "find-a-set": { completed: 3 } });
  await page.goto("/set_trainer.html?seed=i5");
  await expectCollapsed(page);
  await chooseDrill(page, "Set or No Set");
  await expectOpen(page);
  await chooseDrill(page, "Find a Set");
  await expectCollapsed(page);
});

test("with storage blocked the page behaves as a first visit", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get: () => { throw new Error("blocked"); } });
  });
  await page.goto("/set_trainer.html?seed=i6");
  await expectOpen(page);
  await toggle(page).click();
  await expectCollapsed(page);
});

test("Set or No Set states the 50% chance of a Set", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=i7");
  await chooseDrill(page, "Set or No Set");
  await expect(instructions(page)).toHaveText(/^There is a 50% chance that the Spread has a Set\. Tap three cards that form a Set, or press No Set( \(Space\))? if there is none\.$/);
});
