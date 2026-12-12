// The Values game's Shortlist rules (ticket 03): the instruction line,
// the live tick count, Start held back below 3 ticks with a message
// saying so, and a Shortlist of exactly 3 going straight to an unranked
// Top 3. Each test ends with no console errors and no request outside
// the page's own origin.
const { test, expect } = require("@playwright/test");
const { SIZES } = require("./sizes");

test.use({ viewport: SIZES.phone });

let errors;
let outside;
test.beforeEach(async ({ page }) => {
  errors = [];
  outside = [];
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => {
    outside.push(route.request().url());
    return route.abort();
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.goto("/values-game/");
});
test.afterEach(() => {
  expect(errors).toEqual([]);
  expect(outside).toEqual([]);
});

const tile = (page, value) => page.getByRole("button", { name: value, exact: true });
const start = (page) => page.getByRole("button", { name: "Start" });
const count = (page) => page.locator(".count");

test("the Shortlist screen shows the instruction line", async ({ page }) => {
  await expect(page.getByText("Pick any values that resonate with you.", { exact: true })).toBeVisible();
});

test("the count follows ticking and unticking", async ({ page }) => {
  await expect(count(page)).toHaveText("0 ticked · tick at least 3 to start");
  for (const value of ["Honesty", "Courage", "Family"]) await tile(page, value).click();
  await expect(count(page)).toHaveText("3 ticked");
  for (const value of ["Peace", "Growth", "Trust"]) await tile(page, value).click();
  await expect(count(page)).toHaveText("6 ticked");
  await tile(page, "Courage").click();
  await expect(count(page)).toHaveText("5 ticked");
  await tile(page, "Peace").click();
  await tile(page, "Growth").click();
  await tile(page, "Trust").click();
  await expect(count(page)).toHaveText("2 ticked · tick at least 3 to start");
});

test("below 3 ticks Start is disabled and says at least 3 are needed; from 3 it is enabled", async ({ page }) => {
  const needs = page.getByText("tick at least 3 to start");
  for (const [n, value] of [[0], [1, "Honesty"], [2, "Courage"]]) {
    if (value) await tile(page, value).click();
    await expect(count(page)).toContainText(`${n} ticked`);
    await expect(start(page)).toBeDisabled();
    await expect(needs).toBeVisible();
  }
  for (const [n, value] of [[3, "Family"], [4, "Peace"]]) {
    await tile(page, value).click();
    await expect(count(page)).toHaveText(`${n} ticked`);
    await expect(start(page)).toBeEnabled();
    await expect(needs).toHaveCount(0);
  }
  // Back under 3: disabled again, with the message.
  await tile(page, "Peace").click();
  await tile(page, "Family").click();
  await expect(start(page)).toBeDisabled();
  await expect(needs).toBeVisible();
});

test("exactly 3 ticked goes straight to an unranked Top 3, with no Matchup", async ({ page }) => {
  let matchupShown = false;
  await page.exposeFunction("sawMatchup", () => (matchupShown = true));
  await page.evaluate(() => {
    new MutationObserver(() => {
      if (document.querySelector("[data-choice]")) window.sawMatchup();
    }).observe(document.getElementById("app"), { childList: true, subtree: true });
  });
  for (const value of ["Trust", "Honesty", "Family"]) await tile(page, value).click();
  await start(page).click();

  await expect(page.getByRole("heading", { name: "Your top 3", exact: true })).toBeVisible();
  await expect(page.getByText("You picked exactly 3, so they aren't ranked.", { exact: true })).toBeVisible();
  const items = page.getByRole("listitem");
  await expect(items).toHaveCount(3);
  expect((await items.allTextContents()).map((t) => t.trim()).sort()).toEqual(["Family", "Honesty", "Trust"]);
  for (const name of ["Family", "Honesty", "Trust"]) await expect(page.getByRole("listitem", { name, exact: true })).toHaveCount(1);
  await expect(page.locator(".rank")).toHaveCount(0);
  await expect(page.getByRole("list")).not.toHaveJSProperty("tagName", "OL");
  expect(matchupShown).toBe(false);
  await expect(page.getByRole("heading", { name: "Which matters more?" })).toHaveCount(0);
});
