const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const { parse, isSet, findTrio, spreadCards, cardNames, reveal, WRONG_FLASH_MS } = require("./helpers");

const spread = (page) => page.getByRole("group", { name: "Spread" });

// Replace Web Audio with a stub that counts how many sounds start.
async function countBuzzes(page) {
  await page.addInitScript(() => {
    window.__buzzes = 0;
    const node = () => ({
      connect() { return this; },
      start() { window.__buzzes++; },
      stop() {},
      frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
      gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
      type: "",
    });
    window.AudioContext = function () {
      return { currentTime: 0, state: "running", resume() {}, destination: {}, createOscillator: node, createGain: node };
    };
  });
}

async function pickWrong(page) {
  await expect(spreadCards(page)).toHaveCount(9);
  const trio = findTrio((await cardNames(page)).map(parse), false);
  for (const i of trio) await spreadCards(page).nth(i).click();
  return trio;
}

test("a wrong pick buzzes, shakes only the card area, then clears for a retry", async ({ page }) => {
  await countBuzzes(page);
  await page.clock.install();
  await page.goto("/set_trainer.html?seed=w1");
  const names = await cardNames(page);
  const trio = await pickWrong(page);

  await expect(spread(page)).toHaveClass(/shake/);
  await expect(page.locator("main")).not.toHaveClass(/shake/);
  await expect(page.locator("body")).not.toHaveClass(/shake/);
  for (const i of trio) await expect(spreadCards(page).nth(i)).toHaveClass(/wrong/);
  await expect(page.getByRole("status")).toContainText("Not a Set");
  expect(await page.evaluate(() => window.__buzzes)).toBeGreaterThan(0);

  // Red clears, nothing stays selected, same Puzzle.
  await page.clock.runFor(WRONG_FLASH_MS);
  for (const i of trio) {
    await expect(spreadCards(page).nth(i)).not.toHaveClass(/wrong/);
    await expect(spreadCards(page).nth(i)).toHaveAttribute("aria-pressed", "false");
  }
  await expect(spread(page)).not.toHaveClass(/shake/);
  expect(await cardNames(page)).toEqual(names);
});

test("muted: a wrong pick makes no sound", async ({ page }) => {
  await countBuzzes(page);
  await page.goto("/set_trainer.html?seed=w1");
  await page.getByRole("button", { name: "Mute" }).click();
  await pickWrong(page);
  await expect(page.getByRole("status")).toContainText("Not a Set");
  expect(await page.evaluate(() => window.__buzzes)).toBe(0);
});

test("Reveal answer shows a valid Set, then Next moves on", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=w2");
  await expect(spreadCards(page)).toHaveCount(9);
  const names = await cardNames(page);
  const nextBtn = page.getByRole("button", { name: /Next/ });
  await expect(nextBtn).toBeDisabled();

  await spreadCards(page).nth(0).click(); // a part-made pick is cleared by Reveal answer
  await reveal(page);

  const revealed = spread(page).locator(".revealed");
  await expect(revealed).toHaveCount(3);
  const values = (await revealed.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")))).map(parse);
  expect(isSet(...values)).toBe(true);
  // The status names the revealed cards, so the answer isn't only an outline.
  for (const name of await revealed.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label"))))
    await expect(page.getByRole("status")).toContainText(name);
  await expect(page.getByRole("button", { name: "Reveal answer" })).toBeDisabled();
  await expect(spread(page).locator('[aria-pressed="true"]')).toHaveCount(0);

  // The revealed Puzzle waits for Next; taps do nothing.
  await spreadCards(page).nth(0).click();
  await expect(spread(page).locator('[aria-pressed="true"]')).toHaveCount(0);
  await expect(nextBtn).toBeEnabled();
  await nextBtn.click();
  await expect(spread(page).locator(".revealed")).toHaveCount(0);
  expect(await cardNames(page)).not.toEqual(names);
  await expect(page.getByRole("button", { name: "Hint", exact: true })).toBeEnabled();
});

test("Reveal answer during the red flash still shows a Set", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=w3");
  await page.locator("#hint").click();
  await page.locator("#hint").click();
  await pickWrong(page);
  await page.getByRole("button", { name: "Reveal answer" }).click();
  await expect(spread(page).locator(".revealed")).toHaveCount(3);
  await expect(spread(page).locator(".wrong")).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText("Here is a Set");
});

test("a second wrong pick is announced again", async ({ page }) => {
  await page.clock.install();
  await page.goto("/set_trainer.html?seed=w1");
  const status = page.getByRole("status");
  const trio = await pickWrong(page);
  await expect(status).toContainText("Not a Set");
  await page.clock.runFor(WRONG_FLASH_MS);
  await expect(spreadCards(page).nth(trio[0])).toHaveAttribute("aria-pressed", "false");

  // The message stays up until the next attempt starts, then clears, so the
  // same text is a fresh change for screen readers.
  await expect(status).toContainText("Not a Set");
  await spreadCards(page).nth(trio[0]).click();
  await expect(status).toHaveText("");
  for (const i of trio.slice(1)) await spreadCards(page).nth(i).click();
  await expect(status).toContainText("Not a Set");
});

test("feedback goes to a polite live region", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=w1");
  const status = page.getByRole("status");
  await expect(status).toHaveCount(1);
  // role=status is implicitly aria-live=polite; make sure nothing overrides it.
  expect(await status.getAttribute("aria-live")).not.toBe("off");
});

async function expectNoSeriousAxe(page) {
  const results = await new AxeBuilder({ page }).analyze();
  const bad = results.violations.filter((v) => ["serious", "critical"].includes(v.impact));
  expect(bad, JSON.stringify(bad.map((v) => [v.id, v.nodes.map((n) => n.target)]), null, 1)).toEqual([]);
}

test("axe: no serious or critical violations during the red flash", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=w1");
  await pickWrong(page);
  await expect(spread(page).locator(".wrong")).toHaveCount(3);
  await expectNoSeriousAxe(page);
});

test("axe: no serious or critical violations after Hints and a Reveal", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=w2");
  await expect(spreadCards(page)).toHaveCount(9);
  await page.locator("#hint").click();
  await page.locator("#hint").click();
  await expect(spread(page).locator(".hinted")).toHaveCount(2);
  await expectNoSeriousAxe(page);
  await page.locator("#hint").click();
  await expect(spread(page).locator(".revealed")).toHaveCount(3);
  await expectNoSeriousAxe(page);
});
