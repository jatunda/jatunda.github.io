// The Values game's Undo/Back button (values-game/), in the fixed foot of
// every screen: "Undo" takes back a tap on this screen, "Back" returns to
// the screen before, all the way to the first card; disabled with nothing
// to undo. Each test ends with no console errors and no request outside
// the page's own origin.
const { test, expect } = require("@playwright/test");
const { SIZES } = require("./sizes");
const { guardValuesGame, currentCard, sortCards, tapInTurn } = require("./helpers");

test.use({ viewport: SIZES.phone });

guardValuesGame(test);

const TEN = ["Humor", "Curiosity", "Growth", "Compassion", "Kindness", "Honesty", "Integrity", "Health", "Family", "Love"];
const straight = (v) => (TEN.includes(v) ? "lot" : "little");

const button = (page, name) => page.getByRole("button", { name, exact: true });
const heading = (page, name) => page.getByRole("heading", { level: 1, name, exact: true });
// The Undo/Back button, whatever it reads.
const undoBack = (page) => page.locator(".foot").getByRole("button", { name: /^(Undo|Back)$/ });

test("Undo on the Sort takes back the last answer, and is disabled on the first card", async ({ page }) => {
  await page.goto("/values-game/");
  await expect(undoBack(page)).toBeDisabled();
  const first = await currentCard(page);
  await sortCards(page, () => "lot", 1);
  const second = await currentCard(page);
  await sortCards(page, () => "some", 1);
  await expect(page.getByText("3 of 72", { exact: true })).toBeVisible();
  await expect(undoBack(page)).toHaveText("Undo");
  await undoBack(page).click();
  expect(await currentCard(page)).toBe(second);
  await expect(page.getByText("2 of 72", { exact: true })).toBeVisible();
  await undoBack(page).click();
  expect(await currentCard(page)).toBe(first);
  await expect(page.getByText("1 of 72", { exact: true })).toBeVisible();
  await expect(undoBack(page)).toBeDisabled();
});

test("Undo in the Order, Back from the Order to Your 10 and on to the last card, and Back from Your top 10", async ({ page }) => {
  await page.goto("/values-game/");
  await sortCards(page, straight, 71);
  const last = await currentCard(page);
  await sortCards(page, straight, 1);
  await expect(heading(page, "Your 10")).toBeVisible();
  await expect(undoBack(page)).toHaveText("Back");
  await button(page, "Put them in order").click();
  await expect(heading(page, "Which matters most?")).toBeVisible();
  await expect(undoBack(page)).toHaveText("Back");

  // Undo a tap in the Order.
  await button(page, "Love").click();
  await button(page, "Health").click();
  await expect(page.getByText("2 of 10 placed", { exact: true })).toBeVisible();
  await expect(undoBack(page)).toHaveText("Undo");
  await undoBack(page).click();
  await expect(page.getByText("1 of 10 placed", { exact: true })).toBeVisible();
  await expect(heading(page, "Which comes next? (#2)")).toBeVisible();
  await expect(button(page, "Health")).toBeVisible();
  await expect(page.getByRole("list", { name: "Placed so far" }).getByRole("listitem")).toHaveText(["1Love"]);

  // Finish, then Back from Your top 10 to the Order before the ninth tap.
  await tapInTurn(page, ["Family", "Honesty", "Health", "Kindness", "Integrity", "Growth", "Compassion", "Humor"]);
  await expect(heading(page, "Your top 10")).toBeVisible();
  await expect(undoBack(page)).toHaveText("Back");
  await undoBack(page).click();
  await expect(heading(page, "Which comes next? (#9)")).toBeVisible();
  await expect(page.getByText("8 of 10 placed", { exact: true })).toBeVisible();

  // Undo every tap, then Back to Your 10, and Back to the last card.
  for (let n = 8; n > 0; n--) {
    await expect(undoBack(page)).toHaveText("Undo");
    await undoBack(page).click();
  }
  await expect(heading(page, "Which matters most?")).toBeVisible();
  await expect(undoBack(page)).toHaveText("Back");
  await undoBack(page).click();
  await expect(heading(page, "Your 10")).toBeVisible();
  await undoBack(page).click();
  await expect(heading(page, "How much does this matter to you?")).toBeVisible();
  expect(await currentCard(page)).toBe(last);
  await expect(page.getByText("72 of 72", { exact: true })).toBeVisible();
  await expect(undoBack(page)).toHaveText("Undo");

  // On back to the first card.
  for (let n = 71; n > 0; n--) await undoBack(page).click();
  await expect(page.getByText("1 of 72", { exact: true })).toBeVisible();
  await expect(undoBack(page)).toBeDisabled();
});

test("after Undo on the Sort, and Back to it, the polite live region says the card on screen", async ({ page }) => {
  await page.goto("/values-game/");
  const live = page.locator('[aria-live="polite"]');
  await sortCards(page, straight, 3);
  await undoBack(page).click();
  await expect(page.getByText("3 of 72", { exact: true })).toBeVisible();
  await expect(live).toHaveText(await currentCard(page));
  await undoBack(page).click();
  await expect(page.getByText("2 of 72", { exact: true })).toBeVisible();
  await expect(live).toHaveText(await currentCard(page));
  // Back from Your 10 to the last card, then Undo to the one before it.
  await sortCards(page, straight, 71);
  await expect(heading(page, "Your 10")).toBeVisible();
  await undoBack(page).click();
  await expect(page.getByText("72 of 72", { exact: true })).toBeVisible();
  await expect(live).toHaveText(await currentCard(page));
  await undoBack(page).click();
  await expect(page.getByText("71 of 72", { exact: true })).toBeVisible();
  await expect(live).toHaveText(await currentCard(page));
});

test("focus is never lost: it stays on the answer pressed, goes to the new screen's heading, the first tile left, or Undo", async ({ page }) => {
  await page.goto("/values-game/");
  await sortCards(page, straight, 1);
  await expect(button(page, "Some")).not.toBeFocused();
  await button(page, "Some").click();
  await expect(button(page, "Some")).toBeFocused();
  // The new card is said by the polite live region.
  await expect(page.locator('[aria-live="polite"]')).toHaveText(await currentCard(page));
  await undoBack(page).click();
  await expect(undoBack(page)).toBeFocused();
  // Undo back to the first card: nothing left to undo, so the heading.
  await undoBack(page).click();
  await expect(undoBack(page)).toBeDisabled();
  await expect(heading(page, "How much does this matter to you?")).toBeFocused();
  await sortCards(page, straight, 72);
  await expect(heading(page, "Your 10")).toBeFocused();
  await button(page, "Put them in order").click();
  await expect(heading(page, "Which matters most?")).toBeFocused();
  await button(page, "Growth").click();
  await expect(page.locator(".tiles button").first()).toBeFocused();
});
