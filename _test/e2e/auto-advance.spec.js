const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const { parse, findTrio, hasSet, givenCards, names, spreadCards, cardNames, levelButton, chooseDrill, reveal } = require("./helpers");

// After a solve the Next button fills over the auto-advance delay, then the
// next Puzzle appears. The fill is the .advance-fill child of the button.
const nextButton = (page) => page.getByRole("button", { name: /^Next/ });
const fill = (page) => page.locator("#next .advance-fill");
// Whether the fill is still on its way (not jumped to full).
const fillRunning = (page) => fill(page).evaluate((el) => el.getAnimations().some((a) => a.playState === "running"));

async function solveSpread(page) {
  const trio = findTrio((await cardNames(page)).map(parse), true);
  for (const i of trio) await spreadCards(page).nth(i).click();
  await expect(page.getByRole("status")).toContainText("Set!");
}

test("after a solve the Next button fills; Next skips the wait and the new Puzzle has no fill", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("setTrainer.settings", JSON.stringify({ keyLabels: "off" })));
  await page.goto("/set_trainer.html?seed=aa1");
  await expect(spreadCards(page)).toHaveCount(9);
  const before = await cardNames(page);
  await expect(fill(page)).toHaveCount(0);
  await solveSpread(page);

  await expect(fill(page)).toHaveCount(1);
  await expect(fill(page)).toHaveAttribute("aria-hidden", "true");
  expect(await fillRunning(page)).toBe(true);
  await expect(nextButton(page)).toHaveAccessibleName("Next");

  await nextButton(page).click();
  expect(await cardNames(page)).not.toEqual(before);
  await expect(fill(page)).toHaveCount(0);
});

test("the fill runs to the end and the next Puzzle appears on its own", async ({ page }) => {
  await page.clock.install();
  await page.goto("/set_trainer.html?seed=aa1");
  await expect(spreadCards(page)).toHaveCount(9);
  // The page's clock stands still from here (a slow solve takes no time),
  // so only runFor moves the wait on.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  const before = await cardNames(page);
  await solveSpread(page);
  await page.clock.runFor(1400);
  expect(await cardNames(page)).toEqual(before);
  await expect(fill(page)).toHaveCount(1);
  await page.clock.runFor(200);
  expect(await cardNames(page)).not.toEqual(before);
  await expect(fill(page)).toHaveCount(0);
});

test("the Next key skips the wait too", async ({ page }) => {
  await page.clock.install();
  await page.goto("/set_trainer.html?seed=aa1");
  await expect(spreadCards(page)).toHaveCount(9);
  const before = await cardNames(page);
  await solveSpread(page);
  await expect(fill(page)).toHaveCount(1);
  await page.keyboard.press("Enter");
  expect(await cardNames(page)).not.toEqual(before);
  await expect(fill(page)).toHaveCount(0);
});

test("after a Reveal there is no fill and no auto-advance", async ({ page }) => {
  await page.clock.install();
  await page.goto("/set_trainer.html?seed=aa1");
  await expect(spreadCards(page)).toHaveCount(9);
  const before = await cardNames(page);
  await reveal(page);
  await expect(nextButton(page)).toBeEnabled();
  await expect(fill(page)).toHaveCount(0);
  await page.clock.runFor(3000);
  expect(await cardNames(page)).toEqual(before);
});

test("a correct No Set call fills the Next button", async ({ page }) => {
  for (let n = 0; ; n++) {
    expect(n, "a seed with no Set").toBeLessThan(30);
    await page.goto(`/set_trainer.html?seed=aa-ns${n}`);
    await chooseDrill(page, "Set or No Set");
    await expect(spreadCards(page)).toHaveCount(12);
    if (!hasSet((await cardNames(page)).map(parse))) break;
  }
  await page.getByRole("button", { name: /^No Set/ }).click();
  await expect(page.getByRole("status")).toHaveText("Right: no Set.");
  await expect(fill(page)).toHaveCount(1);
  expect(await fillRunning(page)).toBe(true);
});

test("a solved Complete the Card fills the Next button", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=aa-c");
  await chooseDrill(page, "Complete the Card");
  await expect(givenCards(page)).toHaveCount(2);
  const [a, b] = (await names(givenCards(page))).map(parse);
  const keys = ["123", "qwe", "asd", "zxc"];
  for (let r = 0; r < 4; r++) await page.keyboard.press(keys[r][(6 - a[r] - b[r]) % 3]);
  await expect(page.getByRole("status")).toHaveText("Set!");
  await expect(fill(page)).toHaveCount(1);
  expect(await fillRunning(page)).toBe(true);
});

test("changing Level cancels the fill and its timer", async ({ page }) => {
  await page.clock.install();
  await page.goto("/set_trainer.html?seed=aa1");
  await expect(spreadCards(page)).toHaveCount(9);
  await solveSpread(page);
  await expect(fill(page)).toHaveCount(1);
  await levelButton(page, "Hard").click();
  await expect(fill(page)).toHaveCount(0);
  const after = await cardNames(page);
  await page.clock.runFor(3000);
  expect(await cardNames(page)).toEqual(after);
});

test("changing Drill cancels the fill and its timer", async ({ page }) => {
  await page.clock.install();
  await page.goto("/set_trainer.html?seed=aa1");
  await expect(spreadCards(page)).toHaveCount(9);
  await solveSpread(page);
  await expect(fill(page)).toHaveCount(1);
  await chooseDrill(page, "Pair Up");
  await expect(fill(page)).toHaveCount(0);
  const after = await cardNames(page);
  await page.clock.runFor(3000);
  expect(await cardNames(page)).toEqual(after);
});

test("the fill shows under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/set_trainer.html?seed=aa1");
  await expect(spreadCards(page)).toHaveCount(9);
  await solveSpread(page);
  await expect(fill(page)).toHaveCount(1);
  expect(await fillRunning(page)).toBe(true);
});

test("with Key labels on, the fill keeps the name Next (Enter)", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("setTrainer.settings", JSON.stringify({ keyLabels: "on" })));
  await page.goto("/set_trainer.html?seed=aa1");
  await expect(spreadCards(page)).toHaveCount(9);
  await solveSpread(page);
  await expect(fill(page)).toHaveCount(1);
  await expect(nextButton(page)).toHaveAccessibleName("Next (Enter)");
  await expect(nextButton(page)).toHaveText("Next (Enter)");
});

for (const at of [0.5, 1]) {
  test(`axe: Next stays readable with the fill ${at * 100}% done`, async ({ page }) => {
    await page.clock.install();
    await page.goto("/set_trainer.html?seed=aa1");
    await expect(spreadCards(page)).toHaveCount(9);
    await solveSpread(page);
    await expect(fill(page)).toHaveCount(1);
    // Hold the fill at the given point (the faked clock holds the timer).
    await fill(page).evaluate((el, at) => {
      for (const a of el.getAnimations()) {
        a.pause();
        a.currentTime = a.effect.getComputedTiming().duration * at - (at === 1 ? 1 : 0);
      }
    }, at);
    const results = await new AxeBuilder({ page }).include("#next").analyze();
    expect(results.violations.filter((v) => ["serious", "critical"].includes(v.impact))).toEqual([]);
    expect(results.passes.map((r) => r.id)).toContain("color-contrast");
  });
}
