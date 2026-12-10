const { test, expect } = require("@playwright/test");
const { checkAxe, parse, findTrio, spreadCards, cardNames, readStats, hintButton, reveal } = require("./helpers");
const { SIZES } = require("./sizes");

const statsButton = (page) => page.getByRole("button", { name: "Stats" });
const popover = (page) => page.getByRole("dialog", { name: "Stats" });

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
  expect(await readStats(page)).toEqual({ Attempted: "0", "First try": "–", Streak: "0", "Avg time": "–", "Median time": "–" });
});

test("a first-try solve, then a wrong-then-correct solve", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");

  await page.clock.fastForward(2000);
  await pick(page, true);
  await expect(page.getByRole("status")).toHaveText("Set!");
  expect(await readStats(page)).toEqual({ Attempted: "1", "First try": "100%", Streak: "1", "Avg time": "2.0 s", "Median time": "2.0 s" });

  // Esc gave focus back to the Stats button, where Enter is the button's own.
  await page.getByRole("button", { name: /^Next/ }).click();
  await page.clock.fastForward(4000);
  await pick(page, false);
  await page.clock.fastForward(1000); // red flash clears
  await expect(page.getByRole("group", { name: "Spread" }).locator('[aria-pressed="true"]')).toHaveCount(0);
  await pick(page, true);
  await expect(page.getByRole("status")).toHaveText("Set!");
  // 2 s and 5 s average to 3.5 s, and their median is the same; the wrong
  // pick broke the streak.
  expect(await readStats(page)).toEqual({ Attempted: "2", "First try": "50%", Streak: "0", "Avg time": "3.5 s", "Median time": "3.5 s" });
});

test("a Reveal counts as attempted, resets the streak and isn't timed", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await page.clock.fastForward(3000);
  await pick(page, true);
  await page.keyboard.press("Enter");
  await page.clock.fastForward(10000);
  await reveal(page);
  expect(await readStats(page)).toEqual({ Attempted: "2", "First try": "50%", Streak: "0", "Avg time": "3.0 s", "Median time": "3.0 s" });
});

test("a Hinted solve is timed but not first-try, and ends the streak", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await page.clock.fastForward(2000);
  await pick(page, true);
  await page.keyboard.press("Enter");
  await page.clock.fastForward(4000);
  await hintButton(page).click();
  await pick(page, true);
  await expect(page.getByRole("status")).toHaveText("Set!");
  expect(await readStats(page)).toEqual({ Attempted: "2", "First try": "50%", Streak: "0", "Avg time": "3.0 s", "Median time": "3.0 s" });
});

test("stats are kept separately for each Level", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await reveal(page);
  expect((await readStats(page)).Attempted).toBe("1");

  await page.getByRole("button", { name: "Hard" }).click();
  expect((await readStats(page)).Attempted).toBe("0");

  await page.getByRole("button", { name: "Medium" }).click();
  expect((await readStats(page)).Attempted).toBe("1");
});

test("Median time differs from Avg time: the middle of three solves", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  for (const seconds of [1, 2, 9]) {
    await page.clock.fastForward(seconds * 1000);
    await pick(page, true);
    await expect(page.getByRole("status")).toHaveText("Set!");
    await page.keyboard.press("Enter");
  }
  expect(await readStats(page)).toMatchObject({ Attempted: "3", "Avg time": "4.0 s", "Median time": "2.0 s" });
});

test("the stats are not on the page until the Stats button opens them", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await expect(statsButton(page)).toHaveAttribute("aria-expanded", "false");
  await expect(popover(page)).toBeHidden();
  await expect(page.getByText("Attempted")).toBeHidden();

  await statsButton(page).click();
  await expect(popover(page)).toBeVisible();
  await expect(statsButton(page)).toHaveAttribute("aria-expanded", "true");
  await expect(popover(page).getByText("Attempted")).toBeVisible();
  // Focus moves into the popover.
  expect(await popover(page).evaluate((el) => el.contains(document.activeElement))).toBe(true);
});

test("Esc closes the Stats popover and focus returns to the button", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await statsButton(page).click();
  await expect(popover(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(popover(page)).toBeHidden();
  await expect(statsButton(page)).toHaveAttribute("aria-expanded", "false");
  await expect(statsButton(page)).toBeFocused();
});

test("a click outside closes the Stats popover; the button toggles it", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await statsButton(page).click();
  await page.locator("h1").click();
  await expect(popover(page)).toBeHidden();
  await expect(statsButton(page)).toHaveAttribute("aria-expanded", "false");
  await expect(statsButton(page)).toBeFocused();

  await statsButton(page).click();
  await expect(popover(page)).toBeVisible();
  await statsButton(page).click();
  await expect(popover(page)).toBeHidden();
});

test("Tabbing out of the Settings popover closes it; focus stays where it went and game keys work again", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await expect(spreadCards(page)).toHaveCount(9);
  const settingsButton = page.getByRole("button", { name: "Settings" });
  const settings = page.getByRole("dialog", { name: "Settings" });
  await settingsButton.click();
  await expect(settings).toBeVisible();
  // Focus is on the first setting; Shift+Tab leaves the popover.
  await page.keyboard.press("Shift+Tab");
  await expect(settings).toBeHidden();
  await expect(settingsButton).toHaveAttribute("aria-expanded", "false");
  await expect(settingsButton).not.toBeFocused();
  expect(await page.evaluate(() => document.activeElement !== document.body && !document.getElementById("settings").contains(document.activeElement))).toBe(true);
  await page.keyboard.press("q");
  await expect(spreadCards(page).nth(0)).toHaveAttribute("aria-pressed", "true");
});

test("a click outside that closes a popover does nothing else", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await expect(spreadCards(page)).toHaveCount(9);
  await statsButton(page).click();
  await expect(popover(page)).toBeVisible();
  // A card: the click only closes Stats; the card is not picked.
  await spreadCards(page).nth(0).click();
  await expect(popover(page)).toBeHidden();
  await expect(spreadCards(page).nth(0)).toHaveAttribute("aria-pressed", "false");
  // With nothing open, the same click picks it.
  await spreadCards(page).nth(0).click();
  await expect(spreadCards(page).nth(0)).toHaveAttribute("aria-pressed", "true");

  // A Level button while Settings is open: the Level does not change.
  // (Easy, at the far left: the open popover can reach over Hard.)
  const easy = page.getByRole("group", { name: "Level" }).getByRole("button", { name: "Easy" });
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible();
  await easy.click();
  await expect(page.getByRole("dialog", { name: "Settings" })).toBeHidden();
  await expect(easy).toHaveAttribute("aria-pressed", "false");

  // A link: the page stays. The click on it is cancelled (a cancelled
  // link click never navigates), which the page can say at once. Should
  // the link be followed, its page answers 204 No Content, so this page
  // stays to be asked. Any navigation is recorded too, so a page that
  // cancels the click and then follows the link itself still fails.
  await page.route("**/index.html", (route) => route.fulfill({ status: 204 }));
  const navigations = [];
  page.on("request", (r) => r.isNavigationRequest() && navigations.push(r.url()));
  await page.evaluate(() => addEventListener("click", (e) => (window.__lastClick = e), true));
  await statsButton(page).click();
  await page.getByRole("link", { name: "Main Page" }).click();
  await expect(popover(page)).toBeHidden();
  expect(await page.evaluate(() => [__lastClick.target.textContent, __lastClick.defaultPrevented])).toEqual(["Main Page", true]);
  expect(navigations).toEqual([]);
  expect(page.url()).toMatch(/set_trainer\.html/);
});

test("one popover at a time: opening Stats closes Settings", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible();
  await statsButton(page).click();
  await expect(popover(page)).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Settings" })).toBeHidden();
});

test("the numbers update when a Puzzle ends while the popover is open", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await statsButton(page).click();
  await expect(popover(page)).toBeVisible();
  expect((await readStats(page)).Attempted).toBe("0");
  await page.clock.fastForward(2000);
  // A real click outside only closes the popover (and keys do nothing while
  // it is open), so end the Puzzle with clicks that reach Hint, then Reveal
  // answer, but not the document: each is sent while the button is
  // briefly out of the page.
  for (let n = 0; n < 3; n++)
    await page.locator("#hint").evaluate((b) => {
      const [parent, next] = [b.parentNode, b.nextSibling];
      b.remove();
      b.dispatchEvent(new MouseEvent("click"));
      parent.insertBefore(b, next);
    });
  await expect(popover(page)).toBeVisible();
  expect(await readStats(page)).toMatchObject({ Attempted: "1", "First try": "0%", "Median time": "–" });
});

test("axe: no serious or critical violations with the Stats popover open", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await statsButton(page).click();
  await expect(popover(page)).toBeVisible();
  await page.clock.resume(); // axe waits on timers
  await checkAxe(page);
});

// The popovers come last in the page, so Tab from their last control
// leaves the page; the next Tab comes back in at the top.
for (const name of ["Stats", "Settings"]) {
  test.describe("1280x800", () => {
    test.use({ viewport: SIZES.laptopTall });

    test(`Tabbing forward out of the ${name} popover closes it, also past the end of the page`, async ({ page }) => {
      await page.goto("/set_trainer.html?seed=11");
      await expect(spreadCards(page)).toHaveCount(9);
      const dialog = page.getByRole("dialog", { name });
      await page.getByRole("button", { name, exact: true }).click();
      await expect(dialog).toBeVisible();
      const inPage = () => page.evaluate(() => {
        const a = document.activeElement;
        return a !== document.body && !a.closest(".popover");
      });
      for (let n = 0; !(await inPage()); n++) {
        expect(n, "Tab should come back into the page").toBeLessThan(8);
        await page.keyboard.press("Tab");
      }
      await expect(dialog).toBeHidden();
      await expect(page.getByRole("button", { name, exact: true })).toHaveAttribute("aria-expanded", "false");
    });
  });
}

test("a click on a disabled control outside closes the popover, and the next click acts", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await expect(spreadCards(page)).toHaveCount(9);
  // Next, unusable (and so unseen), still takes its place.
  const next = page.locator("#next");
  await expect(next).toBeDisabled();
  await statsButton(page).click();
  await expect(popover(page)).toBeVisible();
  await next.click({ force: true });
  await expect(popover(page)).toBeHidden();
  await expect(statsButton(page)).toBeFocused();
  // The press that closed it is spent: Enter on the next button (Mute)
  // presses it, and the next click picks a card.
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Mute" })).toHaveAttribute("aria-pressed", "true");
  await spreadCards(page).nth(0).click();
  await expect(spreadCards(page).nth(0)).toHaveAttribute("aria-pressed", "true");
});

test("crossing between the sidebar and the phone bar closes an open popover; focus goes to a button in view", async ({ page }) => {
  await page.setViewportSize(SIZES.laptopTall);
  await page.goto("/set_trainer.html?seed=s1");
  await statsButton(page).click();
  await expect(popover(page)).toBeVisible();
  // To the phone bar, where the Stats icon is hidden.
  await page.setViewportSize(SIZES.phone);
  await expect(popover(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "Settings" })).toBeFocused();
  await expect(page.locator("#stats-button")).toHaveAttribute("aria-expanded", "false"); // hidden here

  // Stats from the Settings popover, then back to the sidebar.
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("dialog", { name: "Settings" }).getByRole("button", { name: "Stats" }).click();
  await expect(popover(page)).toBeVisible();
  await page.setViewportSize(SIZES.laptopTall);
  await expect(popover(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "Settings" })).toBeFocused();
});

test("on a phone, the Settings icon reads expanded while Stats, opened from it, is open", async ({ page }) => {
  await page.setViewportSize(SIZES.phone);
  await page.goto("/set_trainer.html?seed=s1");
  const settingsButton = page.getByRole("button", { name: "Settings" });
  await settingsButton.click();
  await page.getByRole("dialog", { name: "Settings" }).getByRole("button", { name: "Stats" }).click();
  await expect(popover(page)).toBeVisible();
  await expect(settingsButton).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(popover(page)).toBeHidden();
  await expect(settingsButton).toHaveAttribute("aria-expanded", "false");
  await expect(settingsButton).toBeFocused();
});
