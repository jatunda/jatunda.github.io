const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;

const { spreadCards, cardNames, levelButton, pressCard } = require("./helpers");
const { SIZES } = require("./sizes");

test("six Drill tabs in order, all playable", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=d1");
  const tabs = page.getByRole("tablist", { name: "Drill" }).getByRole("tab");
  await expect(tabs).toHaveText([
    "Complete the Card", "Pick the Completer", "Pair Up", "Find a Set", "Set or No Set", "Full Game",
  ]);
  await expect(tabs.nth(3)).toHaveAttribute("aria-selected", "true");
  for (let i = 0; i < 6; i++) await expect(tabs.nth(i)).toBeEnabled();
  await expect(page.getByRole("tabpanel", { name: "Find a Set" })).toBeVisible();
});

test("Level buttons change the Spread size and start a new Puzzle at once", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=d2");
  await expect(levelButton(page, "Medium")).toHaveAttribute("aria-pressed", "true");
  await expect(spreadCards(page)).toHaveCount(9);

  await levelButton(page, "Easy").click();
  await expect(levelButton(page, "Easy")).toHaveAttribute("aria-pressed", "true");
  await expect(levelButton(page, "Medium")).toHaveAttribute("aria-pressed", "false");
  await expect(spreadCards(page)).toHaveCount(6);

  await levelButton(page, "Hard").click();
  await expect(spreadCards(page)).toHaveCount(12);
});

test("Level switch clears a part-made selection", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=d3");
  await spreadCards(page).nth(0).click();
  await levelButton(page, "Hard").click();
  await expect(spreadCards(page)).toHaveCount(12);
  await expect(spreadCards(page).and(page.locator('[aria-pressed="true"]'))).toHaveCount(0);
});

test("on Hard, cards 10-12 are on their shown keys", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=d4");
  await levelButton(page, "Hard").click();
  await expect(spreadCards(page)).toHaveCount(12);
  await pressCard(page, 11);
  await expect(spreadCards(page).nth(11)).toHaveAttribute("aria-pressed", "true");
  await pressCard(page, 9);
  await expect(spreadCards(page).nth(9)).toHaveAttribute("aria-pressed", "true");
});

test("Level and mute persist after a reload", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=d5");
  const mute = page.getByRole("button", { name: "Mute" });
  await expect(mute).toHaveAttribute("aria-pressed", "false");
  await mute.click();
  await expect(mute).toHaveAttribute("aria-pressed", "true");
  await levelButton(page, "Hard").click();
  await expect(spreadCards(page)).toHaveCount(12);

  await page.reload();
  await expect(spreadCards(page)).toHaveCount(12);
  await expect(levelButton(page, "Hard")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Mute" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("tab", { name: "Find a Set" })).toHaveAttribute("aria-selected", "true");
});

test("the chosen Drill persists after a reload", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=d10");
  await page.getByRole("tab", { name: "Pick the Completer" }).click();
  await expect(page.getByRole("tabpanel", { name: "Pick the Completer" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("tab", { name: "Pick the Completer" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("group", { name: "Given cards" }).getByRole("img")).toHaveCount(2);
});

test("Up and Down arrows, Home and End move between the Drill tabs", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=d11");
  await expect(page.getByRole("tablist", { name: "Drill" })).toHaveAttribute("aria-orientation", "vertical");
  await page.getByRole("tab", { name: "Find a Set" }).focus();
  await page.keyboard.press("ArrowUp");
  await expect(page.getByRole("tab", { name: "Pair Up" })).toBeFocused();
  await expect(page.getByRole("tab", { name: "Pair Up" })).toHaveAttribute("aria-selected", "true");
  await expect(spreadCards(page)).toHaveCount(9);
  await page.keyboard.press("ArrowUp");
  await expect(page.getByRole("tab", { name: "Pick the Completer" })).toBeFocused();
  await expect(spreadCards(page)).toHaveCount(6);
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("tab", { name: "Pair Up" })).toBeFocused();
  await page.keyboard.press("End");
  await expect(page.getByRole("tab", { name: "Full Game" })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("tab", { name: "Complete the Card" })).toBeFocused();
  await page.keyboard.press("End");
  await page.keyboard.press("Home");
  await expect(page.getByRole("tab", { name: "Complete the Card" })).toHaveAttribute("aria-selected", "true");
});

test("with browser storage blocked, the page still works with defaults", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    });
  });
  await page.goto("/set_trainer.html?seed=d6");
  await expect(spreadCards(page)).toHaveCount(9);
  await levelButton(page, "Easy").click();
  await expect(spreadCards(page)).toHaveCount(6);
  await page.getByRole("button", { name: "Mute" }).click();
  expect(errors).toEqual([]);
});

test("cards keep playing-card proportions on a short screen", async ({ page }) => {
  await page.setViewportSize(SIZES.laptopShort);
  await page.goto("/set_trainer.html?seed=d7");
  for (const level of ["Easy", "Medium", "Hard"]) {
    await levelButton(page, level).click();
    const boxes = await spreadCards(page).evaluateAll((els) =>
      els.map((e) => e.getBoundingClientRect().toJSON())
    );
    // Portrait (1.4 times as tall as wide) or landscape, all the same way.
    for (const b of boxes) expect(Math.max(b.height, b.width) / Math.min(b.height, b.width)).toBeCloseTo(1.4, 1);
    expect(new Set(boxes.map((b) => b.height > b.width)).size).toBe(1);
  }
});

test("the same seed gives the same Hard Spread after a reload", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=d8");
  await levelButton(page, "Hard").click();
  await expect(spreadCards(page)).toHaveCount(12);
  await page.reload();
  await expect(spreadCards(page)).toHaveCount(12);
  const first = await cardNames(page);
  await page.reload();
  await expect(spreadCards(page)).toHaveCount(12);
  expect(await cardNames(page)).toEqual(first);
});

test("axe: no serious or critical violations on each Level", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=d9");
  for (const level of ["Easy", "Medium", "Hard"]) {
    await levelButton(page, level).click();
    await expect(levelButton(page, level)).toHaveAttribute("aria-pressed", "true");
    const results = await new AxeBuilder({ page }).analyze();
    const bad = results.violations.filter((v) => ["serious", "critical"].includes(v.impact));
    expect(bad, JSON.stringify(bad.map((v) => [v.id, v.nodes.map((n) => n.target)]), null, 1)).toEqual([]);
  }
});

test("no page text uses contractions, on any Drill", async ({ page }) => {
  // Text and labels, hidden ones included (Instructions, other panels).
  const pageWords = () => page.evaluate(() => {
    const words = [];
    for (const el of document.body.querySelectorAll("*")) {
      if (["SCRIPT", "STYLE"].includes(el.tagName)) continue;
      for (const n of el.childNodes) if (n.nodeType === Node.TEXT_NODE) words.push(n.textContent);
      for (const a of ["aria-label", "title", "alt", "placeholder"]) if (el.hasAttribute(a)) words.push(el.getAttribute(a));
    }
    return words.join(" ");
  });
  const contraction = /\b\w+(n['’]t|['’](re|ll|ve|m|d))\b|\b(it|there|that|what|here|let|who|where|how)['’]s\b/i;
  await page.goto("/set_trainer.html?seed=d9");
  const tabs = page.getByRole("tablist", { name: "Drill" }).getByRole("tab");
  for (let i = 0; i < 6; i++) {
    await tabs.nth(i).click();
    expect(await pageWords()).not.toMatch(contraction);
  }
});
