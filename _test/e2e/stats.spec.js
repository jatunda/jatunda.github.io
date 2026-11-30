const { test, expect } = require("@playwright/test");
const { parse, findTrio, spreadCards, cardNames, readStats } = require("./helpers");

async function pick(page, wantSet) {
  await expect(spreadCards(page)).toHaveCount(9);
  const trio = findTrio((await cardNames(page)).map(parse), wantSet);
  for (const i of trio) await spreadCards(page).nth(i).click();
}

// A paused fake clock, so solve times are exact.
test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
});

test("stats start empty", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  expect(await readStats(page)).toEqual({ Attempted: "0", "First try": "–", Streak: "0", "Avg time": "–" });
});

test("a first-try solve, then a wrong-then-correct solve", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");

  await page.clock.fastForward(2000);
  await pick(page, true);
  await expect(page.getByRole("status")).toHaveText("Set!");
  expect(await readStats(page)).toEqual({ Attempted: "1", "First try": "100%", Streak: "1", "Avg time": "2.0 s" });

  await page.keyboard.press("n");
  await page.clock.fastForward(4000);
  await pick(page, false);
  await page.clock.fastForward(1000); // red flash clears
  await expect(page.getByRole("group", { name: "Spread" }).locator('[aria-pressed="true"]')).toHaveCount(0);
  await pick(page, true);
  await expect(page.getByRole("status")).toHaveText("Set!");
  // 2 s and 5 s average to 3.5 s; the wrong pick broke the streak.
  expect(await readStats(page)).toEqual({ Attempted: "2", "First try": "50%", Streak: "0", "Avg time": "3.5 s" });
});

test("Give up counts as attempted, resets the streak and isn't timed", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await page.clock.fastForward(3000);
  await pick(page, true);
  await page.keyboard.press("n");
  await page.clock.fastForward(10000);
  await page.getByRole("button", { name: "Give up" }).click();
  expect(await readStats(page)).toEqual({ Attempted: "2", "First try": "50%", Streak: "0", "Avg time": "3.0 s" });
});

test("stats are kept separately for each Level", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await page.getByRole("button", { name: "Give up" }).click();
  expect((await readStats(page)).Attempted).toBe("1");

  await page.getByRole("button", { name: "Hard" }).click();
  expect((await readStats(page)).Attempted).toBe("0");

  await page.getByRole("button", { name: "Medium" }).click();
  expect((await readStats(page)).Attempted).toBe("1");
});
