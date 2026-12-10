const { test, expect } = require("@playwright/test");
const { checkAxe, parse, isSet, findTrio, hasSet, pressCard, spreadCards, cardNames, levelButton, chooseDrill, readStats, hintButton, revealButton, autoAdvance } = require("./helpers");
const { SIZES } = require("./sizes");

const noSetButton = (page) => page.getByRole("button", { name: /^No Set/ });
const status = (page) => page.getByRole("status");

// Opens Set or No Set with the first seed (from `prefix`0 on) whose Spread
// has (or hasn't) a Set, as the user can check from the card names.
async function open(page, prefix, wantSet, level = "Medium", size = 9) {
  for (let n = 0; n < 30; n++) {
    await page.goto(`/set_trainer.html?seed=${prefix}${n}`);
    await chooseDrill(page, "Set or No Set");
    await levelButton(page, level).click();
    await expect(spreadCards(page)).toHaveCount(size);
    const names = await cardNames(page);
    const values = names.map(parse);
    if (hasSet(values) === wantSet) return { names, values };
  }
  throw new Error("no such seed");
}

test("Spreads of 6 / 9 / 12 cards, and the No Set button only in this Drill", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await expect(noSetButton(page)).toBeHidden();
  await page.getByRole("tab", { name: "Set or No Set" }).click();
  await expect(noSetButton(page)).toBeVisible();
  for (const [level, size] of [["Easy", 6], ["Medium", 9], ["Hard", 12]]) {
    await levelButton(page, level).click();
    await expect(spreadCards(page)).toHaveCount(size);
  }
  // On Hard, card 12 is on its shown key.
  await pressCard(page, 11);
  await expect(spreadCards(page).nth(11)).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("tab", { name: "Pair Up" }).click();
  await expect(noSetButton(page)).toBeHidden();
});

test("no sideways scrolling at phone width on Hard", async ({ page }) => {
  await page.setViewportSize(SIZES.phoneNarrow);
  await open(page, "s8-", true, "Hard", 12);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("a correct No Set call solves the Puzzle", async ({ page }) => {
  await page.clock.install();
  const { names } = await open(page, "s2-", false);
  await noSetButton(page).click();
  await expect(status(page)).toHaveText("Right: no Set.");
  await expect(noSetButton(page)).toBeDisabled();
  expect((await readStats(page)).Streak).toBe("1");
  await autoAdvance(page);
  await expect.poll(() => cardNames(page)).not.toEqual(names);
});

test("Space makes the call; a wrong call buzzes and you keep looking", async ({ page }) => {
  const { names, values } = await open(page, "s3-", true);
  // The Level button just clicked still has focus; Space works all the same.
  await page.keyboard.press("Space");
  await expect(status(page)).toHaveText("Wrong: there is a Set");
  await expect(noSetButton(page)).toHaveClass(/shake/);
  await expect(page.locator("#next"), "Next unseen: the Puzzle goes on").toBeHidden();
  expect(await cardNames(page)).toEqual(names);

  // Then find the Set: solved, but not on the first try.
  for (const i of findTrio(values, true)) await pressCard(page, i);
  await expect(status(page)).toHaveText("Set!");
  const stats = await readStats(page);
  expect([stats.Attempted, stats["First try"], stats.Streak]).toEqual(["1", "0%", "0"]);
});

test("no Hints: Reveal answer shows a Set, or says there is none", async ({ page }) => {
  await open(page, "s4-", true, "Easy", 6);
  // Any Hint would give away whether there is a Set.
  await expect(hintButton(page)).toHaveCount(0);
  await revealButton(page).click();
  const text = await status(page).innerText();
  const m = text.match(/^Here is a Set: (.+), (.+), (.+)\. Press Next to go on\.$/);
  expect(m, text).not.toBeNull();
  expect(isSet(parse(m[1]), parse(m[2]), parse(m[3]))).toBe(true);

  await open(page, "s5-", false, "Easy", 6);
  await expect(hintButton(page)).toHaveCount(0);
  await revealButton(page).click();
  await expect(status(page)).toHaveText("There is no Set here. Press Next to go on.");
});

// The Spread's struck cards (ruled out).
const struck = (page) => page.getByRole("group", { name: "Spread" }).locator(".struck");

test("no Set here: a no-Set Reveal and a correct No Set call strike every card, and a tap on one says so; a Reveal of a Set strikes none", async ({ page }) => {
  await page.clock.install();
  await open(page, "s4-", true, "Easy", 6);
  await revealButton(page).click();
  await expect(page.locator("#spread .revealed")).toHaveCount(3);
  await expect(struck(page)).toHaveCount(0);

  await open(page, "s5-", false, "Easy", 6);
  await revealButton(page).click();
  await expect(struck(page)).toHaveCount(6);
  await spreadCards(page).nth(0).click();
  await expect(page.locator("#toast")).toHaveText("There is no Set here.");
  await expect(status(page)).toHaveText("There is no Set here.");

  const { values } = await open(page, "s2-", false);
  await expect(struck(page)).toHaveCount(0);
  await noSetButton(page).click();
  await expect(struck(page)).toHaveCount(values.length);
  await pressCard(page, 3);
  await expect(page.locator("#toast")).toHaveText("There is no Set here.");
  await expect(spreadCards(page).nth(3)).toHaveAttribute("aria-pressed", "false");
  expect(await readStats(page)).toMatchObject({ Attempted: "1", Streak: "1" });
});

test("Space works after a card is tapped; Enter then moves on", async ({ page }) => {
  const { names } = await open(page, "s6-", false);
  await spreadCards(page).nth(0).click();
  await page.keyboard.press("Space");
  await expect(status(page)).toHaveText("Right: no Set.");
  await page.keyboard.press("Space"); // the Puzzle is over: nothing happens
  expect(await cardNames(page)).toEqual(names);
  await page.keyboard.press("Enter");
  expect(await cardNames(page)).not.toEqual(names);
  await expect(noSetButton(page)).toBeEnabled();
});

test("Space does nothing in a Drill without a No Set call", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s9");
  await expect(spreadCards(page)).toHaveCount(9);
  await page.keyboard.press("Space");
  await expect(status(page)).toHaveText("");
  await expect(page.locator("#next"), "Next unseen: the Puzzle goes on").toBeHidden();
});

test("axe: no serious or critical violations, including after a wrong call", async ({ page }) => {
  await open(page, "s7-", true, "Hard", 12);
  await checkAxe(page);
  await noSetButton(page).click();
  await expect(status(page)).toHaveText("Wrong: there is a Set");
  await checkAxe(page);
});
