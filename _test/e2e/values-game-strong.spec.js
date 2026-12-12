// The Values game's Strong pass: a Shortlist of 12 or more goes to a
// second tick step, "which strongly resonate?", before the Matchups, which
// then play only the Values picked there. At least 3 must be picked to
// continue. The results show only the Top 3, never the Strong pass's
// picks. Each test ends with no console errors and no request outside the
// page's own origin.
const { test, expect } = require("@playwright/test");
const { SIZES } = require("./sizes");
const { guardValuesGame, pickByPreference } = require("./helpers");

test.use({ viewport: SIZES.phone });

guardValuesGame(test);
test.beforeEach(async ({ page }) => {
  await page.goto("/values-game/");
});

const VALUES = require("../../values-game/values.js");
// Twelve Values, in no particular order: the fewest that bring the Strong pass.
const TWELVE = ["Wisdom", "Courage", "Family", "Honesty", "Adventure", "Harmony", "Growth", "Loyalty", "Fun", "Education", "Humor", "Kindness"];

const button = (page, name) => page.getByRole("button", { name, exact: true });
const strongHeading = (page) => page.getByRole("heading", { name: "Which strongly resonate?", exact: true });
const matchupHeading = (page) => page.getByRole("heading", { name: "Which matters more?", exact: true });
const top3Heading = (page) => page.getByRole("heading", { name: "Your top 3", exact: true });
const count = (page) => page.locator(".count");

async function tickAndStart(page, values) {
  for (const value of values) await button(page, value).click();
  await button(page, "Start").click();
}

test("11 ticked goes straight to the Matchups, with no Strong pass", async ({ page }) => {
  await tickAndStart(page, TWELVE.slice(0, 11));
  await expect(matchupHeading(page)).toBeVisible();
  await expect(strongHeading(page)).toHaveCount(0);
});

test("12 ticked opens the Strong pass: only the ticked Values, in the list's order, none picked, focus on its heading", async ({ page }) => {
  await tickAndStart(page, TWELVE);
  await expect(strongHeading(page)).toBeVisible();
  await expect(strongHeading(page)).toBeFocused();
  await expect(page.getByText("Pick at least 3 that strongly resonate with you.", { exact: true })).toBeVisible();
  const shown = (await page.locator("[data-value]").evaluateAll((tiles) => tiles.map((t) => t.dataset.value)));
  expect(shown).toEqual(VALUES.filter((v) => TWELVE.includes(v)));
  await expect(page.locator('[data-value][aria-pressed="true"]')).toHaveCount(0);
  await expect(button(page, "Start")).toHaveCount(0);
});

test("below 3 picked Continue is disabled and says at least 3 are needed; from 3 it is enabled", async ({ page }) => {
  await tickAndStart(page, TWELVE);
  const go = button(page, "Continue");
  await expect(count(page)).toHaveText("0 picked · pick at least 3 to continue");
  await expect(go).toBeDisabled();
  await button(page, "Honesty").click();
  await button(page, "Family").click();
  await expect(count(page)).toHaveText("2 picked · pick at least 3 to continue");
  await expect(go).toBeDisabled();
  await button(page, "Fun").click();
  await expect(count(page)).toHaveText("3 picked");
  await expect(go).toBeEnabled();
  await button(page, "Fun").click();
  await expect(go).toBeDisabled();
});

test("the Matchups play only the Values picked in the Strong pass, and the results show only the Top 3", async ({ page }) => {
  const strong = ["Honesty", "Family", "Fun", "Growth"];
  await tickAndStart(page, TWELVE);
  for (const value of strong) await button(page, value).click();
  await button(page, "Continue").click();
  await expect(matchupHeading(page)).toBeVisible();
  // Four Values take at most 5 Matchups.
  await expect(page.getByText("Choice 1 · at most 5", { exact: true })).toBeVisible();
  const carded = new Set();
  while (await matchupHeading(page).isVisible()) {
    const pair = (await page.locator("[data-choice]").allTextContents()).map((t) => t.trim());
    pair.forEach((v) => carded.add(v));
    const choice = await page.getByText(/^Choice \d+/).textContent();
    await button(page, await pickByPreference(page, strong)).click();
    await expect(page.getByText(choice, { exact: true })).toBeHidden();
  }
  expect([...carded].sort()).toEqual([...strong].sort());
  await expect(top3Heading(page)).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveText(["1Honesty", "2Family", "3Fun"]);
  // Nothing else from the Strong pass shows on the results.
  await expect(page.getByText("Growth")).toHaveCount(0);
  await expect(page.getByText(/strong/i)).toHaveCount(0);
});

test("exactly 3 picked in the Strong pass gives an unranked Top 3, with no Matchup", async ({ page }) => {
  await tickAndStart(page, TWELVE);
  for (const value of ["Loyalty", "Wisdom", "Humor"]) await button(page, value).click();
  await button(page, "Continue").click();
  await expect(top3Heading(page)).toBeVisible();
  // Unranked, in the list's own order.
  await expect(page.getByRole("listitem")).toHaveText(VALUES.filter((v) => ["Loyalty", "Wisdom", "Humor"].includes(v)));
  await expect(page.locator("ol")).toHaveCount(0);
});
