// The Values game's Make it 10 (the Top-up, values-game/): a Run with
// fewer than 10 in A lot adds from "Matter some", and from "Matter a
// little" when A lot and Some make fewer than 10, until exactly 10 are
// picked. Every tile is a toggle; at 10 the rest close and Continue leads
// to Your 10. Each test ends with no console errors and no request
// outside the page's own origin.
const { test, expect } = require("@playwright/test");
const { SIZES } = require("./sizes");
const { guardValuesGame, currentCard, sortCards, motionSettled, tapInTurn } = require("./helpers");

test.use({ viewport: SIZES.phone });

guardValuesGame(test);

const VALUES = require("../../values-game/values.js");

const button = (page, name) => page.getByRole("button", { name, exact: true });
const heading = (page, name) => page.getByRole("heading", { level: 1, name, exact: true });
// The tiles under a group's label, by the label's text.
const group = (page, name) => page.getByRole("group", { name, exact: true }).getByRole("button");
const count = (page) => page.locator(".foot .count");

// A sorter: lot in A lot, some in Some, the rest in A little.
const sorter = (lot, some) => (v) => (lot.includes(v) ? "lot" : some.includes(v) ? "some" : "little");
// Runs of the list, so each is in the list's own order.
const LOT6 = VALUES.slice(10, 16);
const SOME = VALUES.slice(40, 55);

test("a Run with 6 in A lot tops up to 10 from Matter some, and finishes with a Top 10 of those 10", async ({ page }) => {
  await page.goto("/values-game/");
  await sortCards(page, sorter(LOT6, SOME));
  await expect(heading(page, "Make it 10")).toBeVisible();
  await expect(page.getByText("Step 2 of 4", { exact: true })).toBeVisible();
  await expect(page.getByText("Your top values are already picked. Add more until you have 10.", { exact: true })).toBeVisible();
  // A lot picked, Some not; no Matter a little with 21 in A lot and Some.
  await expect(group(page, "Matter a lot")).toHaveText(LOT6);
  for (const v of LOT6) await expect(button(page, v)).toHaveAttribute("aria-pressed", "true");
  await expect(group(page, "Matter some")).toHaveText(SOME);
  for (const v of SOME) await expect(button(page, v)).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("group", { name: "Matter a little" })).toHaveCount(0);
  await expect(count(page)).toHaveText("6 of 10 · add 4 more");
  await expect(button(page, "Continue")).toBeDisabled();

  const added = [SOME[9], SOME[2], SOME[12], SOME[0]];
  for (const [k, v] of added.entries()) {
    await button(page, v).click();
    await expect(button(page, v)).toHaveAttribute("aria-pressed", "true");
    await expect(count(page)).toHaveText(k < 3 ? `${7 + k} of 10 · add ${3 - k} more` : "Your 10");
  }
  await expect(button(page, "Continue")).toBeEnabled();
  await button(page, "Continue").click();

  // Your 10, in the list's own order; then the Order and Your top 10.
  const ten = [...LOT6, SOME[0], SOME[2], SOME[9], SOME[12]];
  await expect(heading(page, "Your 10")).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveText(ten);
  await button(page, "Put them in order").click();
  const order = [...ten].reverse();
  await tapInTurn(page, order.slice(0, 9));
  await expect(heading(page, "Your top 10")).toBeVisible();
  await expect(page.getByRole("list", { name: "Your top 10" }).getByRole("listitem")).toHaveText(order.map((v, i) => `${i + 1}${v}`));
});

test("a Run with 4 in A lot and 3 in Some shows all 7 picked and the Matter a little group, and tops up from it", async ({ page }) => {
  const lot = LOT6.slice(0, 4), some = SOME.slice(0, 3);
  const little = VALUES.filter((v) => !lot.includes(v) && !some.includes(v));
  await page.goto("/values-game/");
  await sortCards(page, sorter(lot, some));
  await expect(heading(page, "Make it 10")).toBeVisible();
  await expect(group(page, "Matter a lot")).toHaveText(lot);
  await expect(group(page, "Matter some")).toHaveText(some);
  await expect(group(page, "Matter a little")).toHaveText(little);
  for (const v of [...lot, ...some]) await expect(button(page, v)).toHaveAttribute("aria-pressed", "true");
  await expect(count(page)).toHaveText("7 of 10 · add 3 more");
  // Matter a little comes below the others.
  const [someBox, littleBox] = await Promise.all([group(page, "Matter some").last().boundingBox(), group(page, "Matter a little").first().boundingBox()]);
  expect(littleBox.y).toBeGreaterThan(someBox.y + someBox.height);

  await tapInTurn(page, [little[30], little[5], little[61]]);
  await expect(count(page)).toHaveText("Your 10");
  await button(page, "Continue").click();
  await expect(heading(page, "Your 10")).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveText(VALUES.filter((v) => [...lot, ...some, little[30], little[5], little[61]].includes(v)));
});

// A tile's ring and tick: its box-shadow, and its ::after content.
const look = (tile) => tile.evaluate((el) => [getComputedStyle(el).boxShadow, getComputedStyle(el, "::after").content]);

test("at 10 the unpicked tiles are disabled, the picked ones glow with a tick, and Continue is enabled; unpicking one, preselected or not, reopens them", async ({ page }) => {
  await page.goto("/values-game/");
  await sortCards(page, sorter(LOT6, SOME));
  await expect(heading(page, "Make it 10")).toBeVisible();
  // A preselected Value can be unpicked: 5 of 10.
  await button(page, LOT6[0]).click();
  await expect(button(page, LOT6[0])).toHaveAttribute("aria-pressed", "false");
  await expect(count(page)).toHaveText("5 of 10 · add 5 more");
  const [shadowBelow] = await look(button(page, LOT6[1]));
  await tapInTurn(page, SOME.slice(0, 5));
  await expect(count(page)).toHaveText("Your 10");
  await expect(button(page, "Continue")).toBeEnabled();
  // Once the 10 have eased into their glow.
  await motionSettled(page);
  for (const v of [LOT6[0], ...SOME.slice(5)]) await expect(button(page, v)).toBeDisabled();
  for (const v of [...LOT6.slice(1), ...SOME.slice(0, 5)]) {
    await expect(button(page, v)).toBeEnabled();
    const [shadow, tick] = await look(button(page, v));
    expect(shadow).not.toBe(shadowBelow);
    expect(tick).toMatch(/✓/);
  }
  // Unpicking one reopens the rest, and Continue closes.
  await button(page, SOME[3]).click();
  await expect(count(page)).toHaveText("9 of 10 · add 1 more");
  await expect(button(page, "Continue")).toBeDisabled();
  for (const v of [LOT6[0], SOME[3], ...SOME.slice(5)]) await expect(button(page, v)).toBeEnabled();
  await expect(button(page, SOME[3])).toBeFocused();
});

test("Undo takes back each tap on Make it 10, and Back from its first screen returns to the last card", async ({ page }) => {
  const undoBack = (page) => page.locator(".foot").getByRole("button", { name: /^(Undo|Back)$/ });
  await page.goto("/values-game/");
  await sortCards(page, sorter(LOT6, SOME), 71);
  const last = await currentCard(page);
  await sortCards(page, sorter(LOT6, SOME), 1);
  await expect(heading(page, "Make it 10")).toBeVisible();
  await expect(undoBack(page)).toHaveText("Back");

  await button(page, SOME[4]).click();
  await button(page, LOT6[2]).click();
  await expect(count(page)).toHaveText("6 of 10 · add 4 more");
  await expect(undoBack(page)).toHaveText("Undo");
  // Undo the unpick of a preselected Value, then the pick.
  await undoBack(page).click();
  await expect(button(page, LOT6[2])).toHaveAttribute("aria-pressed", "true");
  await expect(count(page)).toHaveText("7 of 10 · add 3 more");
  await expect(undoBack(page)).toBeFocused();
  await undoBack(page).click();
  await expect(button(page, SOME[4])).toHaveAttribute("aria-pressed", "false");
  await expect(count(page)).toHaveText("6 of 10 · add 4 more");
  await expect(undoBack(page)).toHaveText("Back");

  await undoBack(page).click();
  await expect(heading(page, "How much does this matter to you?")).toBeVisible();
  await expect(heading(page, "How much does this matter to you?")).toBeFocused();
  expect(await currentCard(page)).toBe(last);
  await expect(page.getByText("72 of 72", { exact: true })).toBeVisible();
});

test("a Run with 6 in A lot and 4 in Some opens with all 10 picked and no Matter a little group, ready to continue", async ({ page }) => {
  const some = SOME.slice(0, 4);
  await page.goto("/values-game/");
  await sortCards(page, sorter(LOT6, some));
  await expect(heading(page, "Make it 10")).toBeVisible();
  for (const v of [...LOT6, ...some]) await expect(button(page, v)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("group", { name: "Matter a little" })).toHaveCount(0);
  await expect(count(page)).toHaveText("Your 10");
  await button(page, "Continue").click();
  await expect(heading(page, "Your 10")).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveText([...LOT6, ...some]);
});
