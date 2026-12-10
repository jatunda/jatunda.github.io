const { test, expect } = require("@playwright/test");
const { checkAxe, parse, findTrio, hasSet, givenCards, names, spreadCards, cardNames, levelButton, chooseDrill, reveal } = require("./helpers");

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
  return trio;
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
    await expect(spreadCards(page)).toHaveCount(9);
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
    const results = await checkAxe(page, { include: "#next" });
    expect(results.passes.map((r) => r.id)).toContain("color-contrast");
  });
}

// --- The Auto-advance setting: Off / Instant / 1.5 s / 2.5 s ---

const saveAutoAdvance = (page, value) =>
  page.addInitScript((value) => localStorage.setItem("setTrainer.settings", JSON.stringify({ autoAdvance: value })), value);

// Loads Find a Set with the page clock held still, so only runFor moves a
// wait on.
async function startHeld(page) {
  await page.clock.install();
  await page.goto("/set_trainer.html?seed=aa1");
  await expect(spreadCards(page)).toHaveCount(9);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
}

test("Auto-advance Off: no fill, and Next waits however long you look", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await saveAutoAdvance(page, "off");
  await startHeld(page);
  const before = await cardNames(page);
  await solveSpread(page);
  await expect(nextButton(page)).toBeEnabled();
  await expect(fill(page)).toHaveCount(0);
  await page.clock.runFor(10000);
  expect(await cardNames(page)).toEqual(before);
  await nextButton(page).click();
  expect(await cardNames(page)).not.toEqual(before);
  expect(errors).toEqual([]);
});

test("Auto-advance Instant: no fill, and the next Puzzle appears after a short beat", async ({ page }) => {
  await saveAutoAdvance(page, "instant");
  await startHeld(page);
  const before = await cardNames(page);
  const trio = await solveSpread(page);
  await expect(fill(page)).toHaveCount(0);
  // The solve's colour still shows for a moment.
  await page.clock.runFor(150);
  expect(await cardNames(page)).toEqual(before);
  for (const i of trio) await expect(spreadCards(page).nth(i)).toHaveClass(/correct/);
  await page.clock.runFor(350);
  expect(await cardNames(page)).not.toEqual(before);
});

test("Auto-advance 2.5 s: Next fills over 2.5 s, then the next Puzzle appears", async ({ page }) => {
  await saveAutoAdvance(page, "2500");
  await startHeld(page);
  const before = await cardNames(page);
  await solveSpread(page);
  await expect(fill(page)).toHaveCount(1);
  expect(await fill(page).evaluate((el) => el.getAnimations()[0].effect.getComputedTiming().duration)).toBe(2500);
  await page.clock.runFor(2400);
  expect(await cardNames(page)).toEqual(before);
  await page.clock.runFor(200);
  expect(await cardNames(page)).not.toEqual(before);
});

for (const value of ["off", "instant", "1500", "2500"]) {
  test(`after a Reveal Next waits, with Auto-advance ${value}`, async ({ page }) => {
    await saveAutoAdvance(page, value);
    await startHeld(page);
    const before = await cardNames(page);
    await reveal(page);
    await expect(nextButton(page)).toBeEnabled();
    await expect(fill(page)).toHaveCount(0);
    await page.clock.runFor(5000);
    expect(await cardNames(page)).toEqual(before);
  });
}

test("the Auto-advance choice made in Settings survives a reload", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=aa1");
  await page.getByRole("button", { name: "Settings" }).click();
  const group = page.getByRole("dialog", { name: "Settings" }).getByRole("group", { name: "Auto-advance" });
  // 1.5 s is the default.
  await expect(group.getByRole("radio", { name: "1.5 s" })).toBeChecked();
  await group.getByRole("radio", { name: "Off" }).check();
  await page.reload();
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(group.getByRole("radio", { name: "Off" })).toBeChecked();
  await expect(group.getByRole("radio", { name: "1.5 s" })).not.toBeChecked();
  await page.keyboard.press("Escape");
  // And it acts as Off.
  await page.clock.install();
  await expect(spreadCards(page)).toHaveCount(9);
  const before = await cardNames(page);
  await solveSpread(page);
  await expect(fill(page)).toHaveCount(0);
  await page.clock.runFor(5000);
  expect(await cardNames(page)).toEqual(before);
});

test("axe: the Settings popover with its Auto-advance group has no serious or critical violations", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=aa1");
  await page.getByRole("button", { name: "Settings" }).click();
  const group = page.getByRole("dialog", { name: "Settings" }).getByRole("group", { name: "Auto-advance" });
  await expect(group.getByRole("radio")).toHaveCount(4);
  await expect(group).toBeVisible();
  await checkAxe(page, { include: "#settings" });
});
