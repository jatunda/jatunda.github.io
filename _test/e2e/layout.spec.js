const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const { spreadCards, levelButton } = require("./helpers");

const box = (locator) => locator.evaluate((e) => e.getBoundingClientRect().toJSON());

async function expectNoSeriousAxe(page) {
  const results = await new AxeBuilder({ page }).analyze();
  const bad = results.violations.filter((v) => ["serious", "critical"].includes(v.impact));
  expect(bad, JSON.stringify(bad.map((v) => [v.id, v.nodes.map((n) => n.target)]), null, 1)).toEqual([]);
}

test.describe("desktop: a left sidebar", () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test("tabs, Level and mute sit in a sidebar left of a full-height play area", async ({ page }) => {
    await page.goto("/set_trainer.html?seed=l1");
    await expect(page.getByRole("heading", { level: 1, name: "Set Trainer" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Find a Set" })).toHaveCount(0); // no Drill title
    await expect(page.getByRole("combobox", { name: "Drill" })).toBeHidden();

    const tabs = await box(page.getByRole("tablist", { name: "Drill" }));
    const level = await box(page.getByRole("group", { name: "Level" }));
    const mute = await box(page.getByRole("button", { name: "Mute" }));
    const panel = await box(page.getByRole("tabpanel"));
    // Top to bottom: tabs, Level, then the icon buttons at the bottom.
    expect(level.top).toBeGreaterThanOrEqual(tabs.bottom);
    expect(mute.top).toBeGreaterThanOrEqual(level.bottom);
    expect(mute.bottom).toBeGreaterThan(720 - 80);
    // The play area is to the right and starts at the top of the window.
    for (const b of [tabs, level, mute]) expect(b.right).toBeLessThanOrEqual(panel.left);
    expect(panel.top).toBeLessThan(40);
    await expectNoSeriousAxe(page);
  });
});

test.describe("phone: one compact row", () => {
  test.use({ viewport: { width: 375, height: 740 } });

  test("a Drill select, the Level control and mute share one row at the top", async ({ page }) => {
    await page.goto("/set_trainer.html?seed=l2");
    await expect(page.getByRole("tablist", { name: "Drill" })).toBeHidden();
    await expect(page.getByRole("heading", { level: 1 })).toBeHidden();
    const select = await box(page.getByRole("combobox", { name: "Drill" }));
    const level = await box(page.getByRole("group", { name: "Level" }));
    const mute = await box(page.getByRole("button", { name: "Mute" }));
    for (const b of [level, mute]) {
      expect(b.top).toBeLessThan(select.bottom);
      expect(b.bottom).toBeGreaterThan(select.top);
    }
    expect(select.right).toBeLessThanOrEqual(level.left);
    expect(level.right).toBeLessThanOrEqual(mute.left);
    expect(mute.right).toBeLessThanOrEqual(375);
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(375);
  });

  test("Level buttons show E, M, H but keep their full names", async ({ page }) => {
    await page.goto("/set_trainer.html?seed=l3");
    for (const [name, letter] of [["Easy", "E"], ["Medium", "M"], ["Hard", "H"]]) {
      await expect(levelButton(page, name)).toHaveText(letter, { useInnerText: true });
    }
    await levelButton(page, "Hard").click();
    await expect(spreadCards(page)).toHaveCount(12);
  });

  test("the select switches Drill, and the choice persists after a reload", async ({ page }) => {
    await page.goto("/set_trainer.html?seed=l4");
    const select = page.getByRole("combobox", { name: "Drill" });
    await expect(select).toHaveValue("find-a-set");
    await select.selectOption({ label: "Pick the Completer" });
    await expect(page.getByRole("group", { name: "Given cards" }).getByRole("img")).toHaveCount(2);
    await expect(spreadCards(page)).toHaveCount(6);
    await page.reload();
    await expect(page.getByRole("combobox", { name: "Drill" })).toHaveValue("pick-the-completer");
    await expect(spreadCards(page)).toHaveCount(6);
    await select.selectOption({ label: "Complete the Card" });
    await expect(page.getByRole("group", { name: "Level" })).toBeHidden();
  });

  test("typing in the Drill select does not pick cards", async ({ page }) => {
    await page.goto("/set_trainer.html?seed=l5");
    await page.getByRole("combobox", { name: "Drill" }).focus();
    await page.keyboard.press("1");
    await expect(spreadCards(page).nth(0)).toHaveAttribute("aria-pressed", "false");
  });

  test("axe: no serious or critical violations on each Drill", async ({ page }) => {
    await page.goto("/set_trainer.html?seed=l6");
    const select = page.getByRole("combobox", { name: "Drill" });
    for (const label of ["Complete the Card", "Pick the Completer", "Pair Up", "Find a Set", "Set or No Set", "Full Game"]) {
      await select.selectOption({ label });
      await expectNoSeriousAxe(page);
    }
  });
});
