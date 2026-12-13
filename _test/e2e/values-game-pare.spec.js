// The Values game's Narrow it to 10 (values-game/), the Pare-down: more
// than 10 Values in A lot are dealt into columns; tapping one lets it go
// to the greyed "Let go" group, tapping a greyed one brings it back, and
// at 10 the 10 look picked, refuse taps, and Continue leads to Your 10.
// Each test ends with no console errors and no request outside the
// page's own origin.
const { test, expect } = require("@playwright/test");
const { SIZES, label } = require("./sizes");
const { guardValuesGame, currentCard, sortCards, motionSettled, tapInTurn } = require("./helpers");

test.use({ viewport: SIZES.phone });

guardValuesGame(test);

const VALUES = require("../../values-game/values.js");
// This test's visitor cares about these 16 a lot, in the list's own order.
const LOT = VALUES.slice(20, 36);
const sorter = (v) => (LOT.includes(v) ? "lot" : "some");

const button = (page, name) => page.getByRole("button", { name, exact: true });
const heading = (page, name) => page.getByRole("heading", { level: 1, name, exact: true });
const count = (page) => page.locator(".foot .count");
// The kept tiles, in the columns, and the greyed ones under "Let go".
const kept = (page) => page.locator(".cols").getByRole("button");
const letGoGroup = (page) => page.getByRole("group", { name: "Let go" });

// Sorts every card, LOT in A lot, and opens Narrow it to 10.
async function openPare(page) {
  await page.goto("/values-game/");
  await sortCards(page, sorter);
  await expect(heading(page, "Narrow it to 10")).toBeVisible();
}

test("a Run with 16 in A lot narrows to 10, continues to Your 10, and ends on a Top 10 of only those 10", async ({ page }) => {
  await openPare(page);
  await expect(page.getByText("Step 2 of 4", { exact: true })).toBeVisible();
  await expect(page.getByText("These all matter a lot to you. Tap one to let it go, until 10 are left. Tap a greyed one to bring it back.", { exact: true })).toBeVisible();
  expect((await kept(page).allTextContents()).sort()).toEqual([...LOT].sort());
  await expect(count(page)).toHaveText("16 left · let go of 6 more");
  await expect(button(page, "Continue")).toBeDisabled();

  const gone = [LOT[3], LOT[0], LOT[15], LOT[7], LOT[8], LOT[11]];
  for (const [k, v] of gone.entries()) {
    await button(page, v).click();
    await expect(letGoGroup(page).getByRole("button")).toHaveText(gone.slice(0, k + 1));
    if (k < gone.length - 1) {
      await expect(count(page)).toHaveText(`${15 - k} left · let go of ${5 - k} more`);
      await expect(button(page, "Continue")).toBeDisabled();
    }
  }
  await expect(count(page)).toHaveText("Your 10");
  const ten = LOT.filter((v) => !gone.includes(v));
  expect((await kept(page).allTextContents()).sort()).toEqual([...ten].sort());

  await button(page, "Continue").click();
  await expect(heading(page, "Your 10")).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveText(ten);
  await button(page, "Put them in order").click();
  await tapInTurn(page, ten.slice(0, 9));
  await expect(heading(page, "Your top 10")).toBeVisible();
  await expect(page.getByRole("list", { name: "Your top 10" }).getByRole("listitem")).toHaveText(ten.map((v, i) => `${i + 1}${v}`));
});

test("a greyed Value brought back returns to the end of the shortest column, and the count follows every tap", async ({ page }) => {
  await openPare(page);
  // Two columns on a phone: LOT's even ones in the first, odd in the second.
  const column = (c) => page.locator(".col").nth(c).getByRole("button");
  await expect(column(0)).toHaveText(LOT.filter((_, k) => k % 2 === 0));
  await button(page, LOT[2]).click();
  await button(page, LOT[4]).click();
  await expect(count(page)).toHaveText("14 left · let go of 4 more");
  // [0 6 8 10 12 14] [1 3 5 7 9 11 13 15]: the second's last moved across.
  await expect(column(0)).toHaveText([0, 6, 8, 10, 12, 14, 15].map((k) => LOT[k]));
  await expect(letGoGroup(page).getByRole("button")).toHaveText([LOT[2], LOT[4]]);

  await letGoGroup(page).getByRole("button", { name: LOT[2] }).click();
  await expect(count(page)).toHaveText("15 left · let go of 5 more");
  // Both 7 long: the first column.
  await expect(column(0)).toHaveText([0, 6, 8, 10, 12, 14, 15, 2].map((k) => LOT[k]));
  await expect(letGoGroup(page).getByRole("button")).toHaveText([LOT[4]]);
  await letGoGroup(page).getByRole("button", { name: LOT[4] }).click();
  await expect(count(page)).toHaveText("16 left · let go of 6 more");
  // Nothing let go: no "Let go" group.
  await expect(letGoGroup(page)).toHaveCount(0);
  await expect(column(1)).toHaveText([1, 3, 5, 7, 9, 11, 13, 4].map((k) => LOT[k]));
});

// How a kept tile looks: its edge colour, its shadow, and its tick.
const look = (locator) =>
  locator.evaluate((t) => {
    const cs = getComputedStyle(t);
    return { edge: cs.borderTopColor, shadow: cs.boxShadow, tick: getComputedStyle(t, "::after").content };
  });
// The plum of a picked tile's edge (--primary).
const PLUM = "rgb(156, 61, 107)";

test("at 10 the 10 look picked and a tap on one changes nothing; Continue is enabled only at 10", async ({ page }) => {
  await openPare(page);
  const notPicked = await look(kept(page).first());
  expect(notPicked.edge).not.toBe(PLUM);
  expect(notPicked.shadow).toBe("none");
  expect(notPicked.tick).toBe("none");
  await tapInTurn(page, LOT.slice(0, 5));
  await expect(button(page, "Continue")).toBeDisabled();
  await expect(kept(page).first()).not.toHaveAttribute("aria-disabled", "true");
  await button(page, LOT[5]).click();
  await expect(count(page)).toHaveText("Your 10");
  await expect(button(page, "Continue")).toBeEnabled();
  // Once the 10 have glided into their picked look.
  await motionSettled(page);

  // The 10: a plum edge, a ring and a shadow, a tick; announced unavailable.
  for (const v of LOT.slice(6)) {
    const t = button(page, v);
    const picked = await look(t);
    expect(picked.edge, v).toBe(PLUM);
    expect(picked.shadow, v).toContain("rgb(247, 170, 189) 0px 0px 0px 3px");
    expect(picked.tick, v).toContain("✓");
    await expect(t).toHaveAttribute("aria-disabled", "true");
  }
  // A tap on one changes nothing (force: Playwright waits for an
  // aria-disabled control to be enabled, but a tap still lands on it).
  await button(page, LOT[9]).click({ force: true });
  await expect(count(page)).toHaveText("Your 10");
  expect((await kept(page).allTextContents()).sort()).toEqual(LOT.slice(6).sort());
  await expect(letGoGroup(page).getByRole("button")).toHaveText(LOT.slice(0, 6));
  await expect(button(page, "Undo")).toBeEnabled();

  // Bringing one back: 11, nothing picked, Continue off again.
  await button(page, LOT[0]).click();
  await expect(count(page)).toHaveText("11 left · let go of 1 more");
  await expect(button(page, "Continue")).toBeDisabled();
  await motionSettled(page);
  expect((await look(button(page, LOT[9]))).edge).not.toBe(PLUM);
  await expect(button(page, LOT[9])).not.toHaveAttribute("aria-disabled", "true");
});

test("the kept tiles are a group named Matter a lot, and Your 10 at 10, so a screen reader hears the 10 are picked", async ({ page }) => {
  await openPare(page);
  await expect(page.getByRole("group", { name: "Matter a lot", exact: true }).getByRole("button")).toHaveCount(16);
  await tapInTurn(page, LOT.slice(0, 6));
  await expect(count(page)).toHaveText("Your 10");
  await expect(page.getByRole("group", { name: "Your 10", exact: true }).getByRole("button")).toHaveText(await kept(page).allTextContents());
  await expect(page.getByRole("group", { name: "Your 10", exact: true }).getByRole("button")).toHaveCount(10);
});

test("a disabled Continue looks greyed, not like the enabled one", async ({ page }) => {
  await openPare(page);
  const colours = () => button(page, "Continue").evaluate((b) => [getComputedStyle(b).backgroundColor, getComputedStyle(b).color]);
  await expect(button(page, "Continue")).toBeDisabled();
  const off = await colours();
  await tapInTurn(page, LOT.slice(0, 6));
  await expect(button(page, "Continue")).toBeEnabled();
  const on = await colours();
  expect(off[0], "background").not.toBe(on[0]);
  expect(off[1], "text").not.toBe(on[1]);
});

// The window sizes, and how many columns of tiles each has room for.
for (const [size, columns] of [
  [SIZES.phone, 2],
  [SIZES.desktop, 4],
])
  test(`the Values are dealt into ${columns} columns at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await openPare(page);
    const lefts = await kept(page).evaluateAll((ts) => ts.map((t) => Math.round(t.getBoundingClientRect().left)));
    expect(new Set(lefts).size).toBe(columns);
    // Each at least 9rem (144px) wide.
    for (const w of await kept(page).evaluateAll((ts) => ts.map((t) => t.getBoundingClientRect().width))) expect(w).toBeGreaterThanOrEqual(144);
  });

test(`turned from ${label(SIZES.landscapeWide)} to ${label(SIZES.phoneTall)} mid Narrow it to 10, its 4 columns stay, their tiles shrink, and the page does not scroll sideways`, async ({ page }) => {
  await page.setViewportSize(SIZES.landscapeWide);
  await openPare(page);
  const columns = () => kept(page).evaluateAll((ts) => new Set(ts.map((t) => Math.round(t.getBoundingClientRect().left))).size);
  expect(await columns()).toBe(4);
  await page.setViewportSize(SIZES.phoneTall);
  expect(await columns()).toBe(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(SIZES.phoneTall.width);
  // Each tile inside the window, and still a 44px target.
  for (const box of await kept(page).evaluateAll((ts) => ts.map((t) => t.getBoundingClientRect().toJSON()))) {
    expect(box.right).toBeLessThanOrEqual(SIZES.phoneTall.width);
    expect(box.width).toBeGreaterThanOrEqual(44);
  }
});

const undoBack = (page) => page.locator(".foot").getByRole("button", { name: /^(Undo|Back)$/ });

test("Undo takes back a let-go and a bring-back; Back from Narrow it to 10 returns to the last card", async ({ page }) => {
  await page.goto("/values-game/");
  await sortCards(page, sorter, 71);
  const last = await currentCard(page);
  await sortCards(page, sorter, 1);
  await expect(heading(page, "Narrow it to 10")).toBeVisible();
  const column = (c) => page.locator(".col").nth(c).getByRole("button");
  const before = [await column(0).allTextContents(), await column(1).allTextContents()];
  await expect(undoBack(page)).toHaveText("Back");

  await button(page, LOT[2]).click();
  await button(page, LOT[4]).click();
  const twoGone = [await column(0).allTextContents(), await column(1).allTextContents()];
  await letGoGroup(page).getByRole("button", { name: LOT[2] }).click();
  await expect(count(page)).toHaveText("15 left · let go of 5 more");

  // Undo the bring-back: LOT[2] greyed again, the columns as they were.
  await expect(undoBack(page)).toHaveText("Undo");
  await undoBack(page).click();
  await expect(count(page)).toHaveText("14 left · let go of 4 more");
  await expect(letGoGroup(page).getByRole("button")).toHaveText([LOT[2], LOT[4]]);
  await expect(column(0)).toHaveText(twoGone[0]);
  await expect(column(1)).toHaveText(twoGone[1]);
  // Undo both let-gos: as dealt.
  await undoBack(page).click();
  await expect(letGoGroup(page).getByRole("button")).toHaveText([LOT[2]]);
  await undoBack(page).click();
  await expect(count(page)).toHaveText("16 left · let go of 6 more");
  await expect(letGoGroup(page)).toHaveCount(0);
  await expect(column(0)).toHaveText(before[0]);
  await expect(column(1)).toHaveText(before[1]);

  await expect(undoBack(page)).toHaveText("Back");
  await undoBack(page).click();
  await expect(heading(page, "How much does this matter to you?")).toBeVisible();
  expect(await currentCard(page)).toBe(last);
  await expect(page.getByText("72 of 72", { exact: true })).toBeVisible();
});

test("focus after letting go moves to the tile now in that place, or the column's last; after bringing back, to that tile", async ({ page }) => {
  await openPare(page);
  const column = (c) => page.locator(".col").nth(c).getByRole("button");
  // [0 2 4 ... 14] [1 3 ... 15]: letting 4 go, 6 takes its place.
  await button(page, LOT[4]).focus();
  await page.keyboard.press("Enter");
  await expect(button(page, LOT[6])).toBeFocused();
  // The second column's last: none fills its place, so the column's new
  // last.
  await button(page, LOT[15]).click();
  await expect(column(1).last()).toHaveText(LOT[13]);
  await expect(button(page, LOT[13])).toBeFocused();
  // Bringing 4 back: focus on it, at the end of the shortest column.
  await letGoGroup(page).getByRole("button", { name: LOT[4] }).click();
  await expect(column(0).last()).toHaveText(LOT[4]);
  await expect(button(page, LOT[4])).toBeFocused();
});
