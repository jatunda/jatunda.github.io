// The Values game's Sort (values-game/): one card at a time, the next one
// waiting underneath, three answers, and the fixed foot's progress bar
// and "N of 72". Then where the last card leads with more than 10 in A
// lot: for now a stand-in for the step to come, with Back. Each test
// ends with no console errors and no request outside the page's own origin.
const { test, expect } = require("@playwright/test");
const { SIZES } = require("./sizes");
const { guardValuesGame, currentCard, sortCards } = require("./helpers");

test.use({ viewport: SIZES.phone });

guardValuesGame(test);

const button = (page, name) => page.getByRole("button", { name, exact: true });
const heading = (page, name) => page.getByRole("heading", { level: 1, name, exact: true });
const under = (page) => page.locator('[data-card="under"]');
const fillWidth = (page) => page.locator(".progress-fill").evaluate((el) => el.getBoundingClientRect().width);

test("the Sort shows the question, the three answers left to right, the next card underneath, and the progress advancing", async ({ page }) => {
  await page.goto("/values-game/");
  await expect(heading(page, "How much does this matter to you?")).toBeVisible();
  const answers = [button(page, "A little"), button(page, "Some"), button(page, "A lot")];
  const boxes = await Promise.all(answers.map((a) => a.boundingBox()));
  // One row, left to right.
  expect(boxes[0].x + boxes[0].width).toBeLessThanOrEqual(boxes[1].x);
  expect(boxes[1].x + boxes[1].width).toBeLessThanOrEqual(boxes[2].x);
  expect(boxes[1].y).toBe(boxes[0].y);
  expect(boxes[2].y).toBe(boxes[0].y);

  // The next card sits underneath the current one: the same place, behind it.
  const [top, below] = await Promise.all([page.locator('[data-card="top"]').boundingBox(), under(page).boundingBox()]);
  expect(below).toEqual(top);
  await expect(page.locator('[data-card="top"]')).toBeVisible();
  expect(await page.evaluate(() => {
    const t = document.querySelector('[data-card="top"]').getBoundingClientRect();
    return document.elementFromPoint(t.left + t.width / 2, t.top + t.height / 2).closest("[data-card]").dataset.card;
  })).toBe("top");

  await expect(page.getByText("1 of 72", { exact: true })).toBeVisible();
  let width = await fillWidth(page);
  expect(width).toBe(0);
  for (let n = 2; n <= 72; n++) {
    const next = (await under(page).textContent()).trim();
    await sortCards(page, () => "little", 1);
    // The card that waited underneath is now the current one.
    expect(await currentCard(page)).toBe(next);
    await expect(page.getByText(`${n} of 72`, { exact: true })).toBeVisible();
    const now = await fillWidth(page);
    expect(now).toBeGreaterThan(width);
    width = now;
  }
  // None under the last card.
  await expect(under(page)).toHaveCount(0);
  await expect(page.locator('[data-card="top"]')).toBeVisible();
});

// The Run's route by the number in A lot: the stand-in's heading (Make
// it 10 has its own spec, values-game-topup.spec.js).
for (const [lot, name] of [[12, "Narrow it to 10"]])
  test(`${lot} in A lot leads to a stand-in, "${name}", saying the step is coming; Back returns to the last card`, async ({ page }) => {
    await page.goto("/values-game/");
    const VALUES = require("../../values-game/values.js");
    const chosen = VALUES.slice(20, 20 + lot);
    await sortCards(page, (v) => (chosen.includes(v) ? "lot" : "some"), 71);
    const last = await currentCard(page);
    await sortCards(page, (v) => (chosen.includes(v) ? "lot" : "some"), 1);
    await expect(heading(page, name)).toBeVisible();
    await expect(page.getByText("Step 2 of 4", { exact: true })).toBeVisible();
    await expect(page.getByText("This step is coming soon.", { exact: false })).toBeVisible();
    await button(page, "Back").click();
    await expect(heading(page, "How much does this matter to you?")).toBeVisible();
    expect(await currentCard(page)).toBe(last);
    await expect(page.getByText("72 of 72", { exact: true })).toBeVisible();
    await expect(button(page, "Undo")).toBeEnabled();
  });
