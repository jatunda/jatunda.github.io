const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const { parse, findTrio, spreadCards, cardNames, chooseDrill, pressCard } = require("./helpers");

const settingsButton = (page) => page.getByRole("button", { name: "Settings" });
const popover = (page) => page.getByRole("dialog", { name: "Settings" });
const spread = (page) => page.getByRole("group", { name: "Spread" });
// The radio for one choice of one setting, e.g. choice(page, "Shake", "On").
const choice = (page, setting, label) => popover(page).getByRole("group", { name: setting }).getByRole("radio", { name: label });

async function openSettings(page) {
  await settingsButton(page).click();
  await expect(popover(page)).toBeVisible();
}

// Picks three cards that are not a Set (Find a Set, 9 cards).
async function pickWrong(page) {
  await expect(spreadCards(page)).toHaveCount(9);
  const trio = findTrio((await cardNames(page)).map(parse), false);
  for (const i of trio) await spreadCards(page).nth(i).click();
}

// The Spread's running animation, read while a wrong pick shows.
const spreadAnimation = (page) =>
  spread(page).evaluate((el) => {
    const s = getComputedStyle(el);
    return { name: s.animationName, duration: s.animationDuration };
  });

test("the Settings button opens a popover; Esc closes it and focus returns to the button", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await expect(settingsButton(page)).toHaveAttribute("aria-expanded", "false");
  await expect(popover(page)).toBeHidden();

  await openSettings(page);
  await expect(settingsButton(page)).toHaveAttribute("aria-expanded", "true");
  // Focus moves into the popover.
  expect(await popover(page).evaluate((el) => el.contains(document.activeElement))).toBe(true);

  await page.keyboard.press("Escape");
  await expect(popover(page)).toBeHidden();
  await expect(settingsButton(page)).toHaveAttribute("aria-expanded", "false");
  await expect(settingsButton(page)).toBeFocused();
});

test("a click outside closes the Settings popover; the button toggles it", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await openSettings(page);
  await page.locator("#instructions").click();
  await expect(popover(page)).toBeHidden();
  await expect(settingsButton(page)).toHaveAttribute("aria-expanded", "false");
  await expect(settingsButton(page)).toBeFocused();

  await openSettings(page);
  await settingsButton(page).click();
  await expect(popover(page)).toBeHidden();
});

test("card keys do nothing while the Settings popover is open", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await expect(spreadCards(page)).toHaveCount(9);
  await openSettings(page);
  await page.keyboard.press("1");
  await expect(spreadCards(page).nth(0)).toHaveAttribute("aria-pressed", "false");

  await page.keyboard.press("Escape");
  await page.keyboard.press("1");
  await expect(spreadCards(page).nth(0)).toHaveAttribute("aria-pressed", "true");
});

test("defaults: Sound On and the other settings on Device default", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await openSettings(page);
  await expect(choice(page, "Sound", "On")).toBeChecked();
  for (const setting of ["Confetti", "Shake", "Key labels"]) {
    await expect(choice(page, setting, "Device default")).toBeChecked();
  }
});

test("each setting persists after a reload", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s2");
  await openSettings(page);
  await choice(page, "Sound", "Off").check();
  await expect(choice(page, "Sound", "Off")).toBeFocused(); // a click in the popover moves focus as usual
  await choice(page, "Confetti", "On").check();
  await choice(page, "Shake", "Off").check();
  await choice(page, "Key labels", "Off").check();

  await page.reload();
  await expect(page.getByRole("button", { name: "Mute" })).toHaveAttribute("aria-pressed", "true");
  await openSettings(page);
  await expect(choice(page, "Sound", "Off")).toBeChecked();
  await expect(choice(page, "Confetti", "On")).toBeChecked();
  await expect(choice(page, "Shake", "Off")).toBeChecked();
  await expect(choice(page, "Key labels", "Off")).toBeChecked();

  // And the other way round.
  await choice(page, "Sound", "On").check();
  await choice(page, "Confetti", "Off").check();
  await choice(page, "Shake", "On").check();
  await choice(page, "Key labels", "On").check();
  await page.reload();
  await openSettings(page);
  await expect(choice(page, "Sound", "On")).toBeChecked();
  await expect(choice(page, "Confetti", "Off")).toBeChecked();
  await expect(choice(page, "Shake", "On")).toBeChecked();
  await expect(choice(page, "Key labels", "On")).toBeChecked();
});

test("Sound in the popover is the same setting as the mute icon", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  const mute = page.getByRole("button", { name: "Mute" });
  await mute.click();
  await openSettings(page);
  await expect(choice(page, "Sound", "Off")).toBeChecked();
  await choice(page, "Sound", "On").check();
  await expect(mute).toHaveAttribute("aria-pressed", "false");
});

test("Key labels Off hides the key hints on cards and Values; the keys still work", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s3");
  await expect(spreadCards(page)).toHaveCount(9);
  const hints = page.locator(".spread .key");
  await expect(hints.first()).toBeVisible();

  await openSettings(page);
  await choice(page, "Key labels", "Off").check();
  await page.keyboard.press("Escape");
  for (const hint of await hints.all()) await expect(hint).toBeHidden();
  await pressCard(page, 1);
  await expect(spreadCards(page).nth(1)).toHaveAttribute("aria-pressed", "true");

  await chooseDrill(page, "Complete the Card");
  const valueHints = page.locator(".values .key");
  await expect(valueHints).toHaveCount(12);
  for (const hint of await valueHints.all()) await expect(hint).toBeHidden();
  await page.keyboard.press("1");
  // A Value key still grades: either right (the row locks) or wrong (a message).
  await expect(page.getByRole("status")).not.toHaveText("");
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 700 } });

  test("Key labels on Device default are hidden, and On shows them", async ({ page }) => {
    await page.goto("/set_trainer.html?seed=s3");
    await expect(spreadCards(page)).toHaveCount(9);
    const hint = page.locator(".spread .key").first();
    await expect(hint).toBeHidden();
    await openSettings(page);
    await choice(page, "Key labels", "On").check();
    await expect(hint).toBeVisible();
  });
});

test("Shake On still shakes with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/set_trainer.html?seed=w1");
  await openSettings(page);
  await choice(page, "Shake", "On").check();
  await page.keyboard.press("Escape");
  await pickWrong(page);
  await expect(spread(page)).toHaveClass(/shake/);
  expect(await spreadAnimation(page)).toEqual({ name: "shake", duration: "0.4s" });
});

test("Shake on Device default does not shake with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/set_trainer.html?seed=w1");
  await pickWrong(page);
  await expect(page.getByRole("status")).toContainText("Not a Set");
  expect((await spreadAnimation(page)).name).toBe("none");
});

test("Shake Off does not shake", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=w1");
  await openSettings(page);
  await choice(page, "Shake", "Off").check();
  await page.keyboard.press("Escape");
  await pickWrong(page);
  await expect(page.getByRole("status")).toContainText("Not a Set");
  expect((await spreadAnimation(page)).name).toBe("none");
});

test("a setting on Device default follows the device when it changes", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=w1");
  // The device asks for reduced motion after the page has loaded.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await pickWrong(page);
  await expect(page.getByRole("status")).toContainText("Not a Set");
  expect((await spreadAnimation(page)).name).toBe("none");
});

// The popover lies inside the window and does not cover its button.
async function expectPlaced(page) {
  const pop = await popover(page).boundingBox();
  const btn = await settingsButton(page).boundingBox();
  const { width, height } = page.viewportSize();
  expect(pop.x).toBeGreaterThanOrEqual(0);
  expect(pop.y).toBeGreaterThanOrEqual(0);
  expect(pop.x + pop.width).toBeLessThanOrEqual(width);
  expect(pop.y + pop.height).toBeLessThanOrEqual(height);
  const overlaps = pop.x < btn.x + btn.width && btn.x < pop.x + pop.width && pop.y < btn.y + btn.height && btn.y < pop.y + pop.height;
  expect(overlaps).toBe(false);
}

test("the popover opens beside its button on a wide window, below it on a phone, and follows a resize", async ({ page }) => {
  // (A resize across the two layouts closes it: see stats.spec.js.)
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/set_trainer.html?seed=s1");
  await openSettings(page);
  await expectPlaced(page);
  await page.setViewportSize({ width: 900, height: 600 });
  // The popover moves on the resize event, a moment after the resize.
  await expect(() => expectPlaced(page)).toPass({ timeout: 2000 });
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 375, height: 700 });
  await openSettings(page);
  await expectPlaced(page);
  await page.setViewportSize({ width: 420, height: 640 });
  await expect(() => expectPlaced(page)).toPass({ timeout: 2000 });
});

test("axe: no serious or critical violations with the Settings popover open", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=s1");
  await openSettings(page);
  const results = await new AxeBuilder({ page }).analyze();
  const bad = results.violations.filter((v) => ["serious", "critical"].includes(v.impact));
  expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
});
