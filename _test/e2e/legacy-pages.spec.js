// Smoke tests for the older pages (Tristana, Scotland Yard, the main page):
// they load cleanly, and their jQuery / Bootstrap JS are current enough to
// clear the known XSS advisories.
//
// The sandbox that runs these tests can't reach the CDNs, so jsDelivr's
// /npm/ URLs are served from this folder's node_modules. jsDelivr serves the
// npm tarball's bytes unchanged, so the pages' `integrity` hashes are checked
// for real. Any other outside host is aborted, and only the "failed to load"
// error for that request is ignored.
const path = require("node:path");
const fs = require("node:fs");
const { test, expect } = require("@playwright/test");

// jsDelivr package@version -> local install folder.
const NPM = {
  "jquery@3.8.0": "jquery",
  "bootstrap@4.6.2": "bootstrap",
  "bootstrap@5.0.2": "bootstrap5",
};

async function openPage(page, url) {
  const aborted = [];
  const errors = [];
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => {
    const m = route.request().url().match(/^https:\/\/cdn\.jsdelivr\.net\/npm\/([^/]+)\/(.+)$/);
    const file = m && NPM[m[1]] && path.join(__dirname, "..", "node_modules", NPM[m[1]], m[2]);
    if (file && fs.existsSync(file)) return route.fulfill({ path: file });
    aborted.push(route.request().url());
    return route.abort();
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    if (/^Failed to load resource/.test(msg.text()) && aborted.includes(msg.location().url)) return;
    errors.push(msg.text());
  });
  await page.goto(url, { waitUntil: "load" });
  return { errors, aborted };
}

test.describe("dnd_tristana2.html", () => {
  test("loads jQuery 3.8.0 and Bootstrap 4.6.2 with no console errors", async ({ page }) => {
    const { errors } = await openPage(page, "/dnd_tristana2.html");
    expect(await page.evaluate(() => window.jQuery && jQuery.fn.jquery)).toBe("3.8.0");
    expect(await page.evaluate(() => jQuery.fn.tooltip && jQuery.fn.tooltip.Constructor.VERSION)).toBe("4.6.2");
    expect(errors).toEqual([]);
  });

  test("the tabs switch", async ({ page }) => {
    const { errors } = await openPage(page, "/dnd_tristana2.html");
    await expect(page.locator("#CharacterSheetTab")).toBeVisible();
    await page.locator('a[href="#MagicTab"]').click();
    await expect(page.locator("#MagicTab")).toBeVisible();
    await expect(page.locator("#CharacterSheetTab")).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("popovers open, with their HTML content", async ({ page }) => {
    const { errors } = await openPage(page, "/dnd_tristana2.html");
    await page.locator('a[href="#Char_Numbers"]').click();
    await page.getByRole("link", { name: "06 (-2)" }).focus();
    const pop = page.locator(".popover");
    await expect(pop).toBeVisible();
    await expect(pop).toContainText("Strength");
    await expect(pop.locator("em")).toContainText("Tristana is weakened");
    expect(errors).toEqual([]);
  });

  test("collapsed sections expand", async ({ page }) => {
    const { errors } = await openPage(page, "/dnd_tristana2.html");
    await expect(page.locator("#Char_Personality")).toBeHidden();
    await page.locator('a[href="#Char_Personality"]').click();
    await expect(page.locator("#Char_Personality")).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe("scotlandyardsolver.html", () => {
  test("loads jQuery 3.8.0, no Bootstrap JS, and no console errors", async ({ page }) => {
    const { errors } = await openPage(page, "/scotlandyardsolver.html");
    expect(await page.evaluate(() => window.jQuery && jQuery.fn.jquery)).toBe("3.8.0");
    expect(await page.evaluate(() => typeof jQuery.fn.tooltip)).toBe("undefined");
    expect(errors).toEqual([]);
  });

  test("the keyboard shortcut fills the next ticket", async ({ page }) => {
    const { errors } = await openPage(page, "/scotlandyardsolver.html");
    await page.locator("body").press("t");
    await expect(page.locator("#ticket1")).toHaveValue("Taxi");
    expect(errors).toEqual([]);
  });
});

test.describe("index.html", () => {
  test("loads no jQuery and has no console errors", async ({ page }) => {
    const { errors, aborted } = await openPage(page, "/index.html");
    expect(await page.evaluate(() => typeof window.jQuery)).toBe("undefined");
    expect(aborted).toEqual([]);
    expect(errors).toEqual([]);
  });
});
