// The Values game by keyboard alone (values-game/): a whole Run through
// Narrow it to 10 and one through Make it 10, each answer, tile and button
// reached by Tab and pressed with Enter or Space. After every press, once
// the motion it starts has come to rest, focus is where the spec puts it
// and never on the page body. Each test ends with no console errors and
// no request outside the page's own origin.
const { test, expect } = require("@playwright/test");
const { SIZES } = require("./sizes");
const { guardValuesGame, currentCard, motionSettled } = require("./helpers");

test.use({ viewport: SIZES.phone });

guardValuesGame(test);

const PILE_BUTTONS = { little: "A little", some: "Some", lot: "A lot" };
const TEN = ["Humor", "Curiosity", "Growth", "Compassion", "Kindness", "Honesty", "Integrity", "Health", "Family", "Love"];
const heading = (page, name) => page.getByRole("heading", { level: 1, name, exact: true });
const button = (page, name) => page.getByRole("button", { name, exact: true });

// The focused element's text, or "BODY" when focus is on the page body.
const focused = (page) => page.evaluate(() => (document.activeElement === document.body ? "BODY" : document.activeElement.textContent.trim()));

// Tabs forward to the enabled control named name and presses key on it.
async function pressOn(page, name, key = "Enter") {
  for (let n = 0; (await focused(page)) !== name; n++) {
    expect(n, `Tab should reach ${name}`).toBeLessThan(100);
    await page.keyboard.press("Tab");
  }
  await page.keyboard.press(key);
}

// pressOn, then, once the page is still, expects focus on want (a
// control's or heading's text), never on the page body.
async function pressAndLand(page, name, want, key) {
  await pressOn(page, name, key);
  await motionSettled(page);
  expect(await focused(page), `focus after ${name}`).toBe(want);
}

// Sorts all 72 cards by keyboard, each answer pileOf(value) gives; the
// second answer's focus and announcement, and an Undo, are checked.
async function sortByKeyboard(page, pileOf) {
  for (let k = 0; k < 72; k++) {
    const value = await currentCard(page);
    await pressOn(page, PILE_BUTTONS[pileOf(value)], k % 2 ? "Space" : "Enter");
    if (k === 1) {
      // Focus stays on the answer pressed; the new card is announced.
      await expect(page.locator('[aria-live="polite"]')).toHaveText(await currentCard(page));
      await motionSettled(page);
      expect(await focused(page)).toBe(PILE_BUTTONS[pileOf(value)]);
      // Undo (one answer is left to undo, so focus stays on it), and the
      // same answer again.
      await pressAndLand(page, "Undo", "Undo");
      expect(await currentCard(page)).toBe(value);
      await pressOn(page, PILE_BUTTONS[pileOf(value)]);
    }
  }
  await motionSettled(page);
}

// From Your 10, orders its 10 by keyboard (ranked, most important
// first) and ends on Your top 10; Back returns to the Order and the ninth
// is placed again; Try again opens a new first card.
async function orderByKeyboard(page, ranked) {
  // The 10 in the order Your 10 shows them, as the Order's tiles are.
  const shown = await page.getByRole("listitem").allTextContents();
  await pressAndLand(page, "Put them in order", "Which matters most?");
  for (let k = 0; k < 8; k++) {
    // Focus moves to the first tile left.
    const left = shown.filter((v) => !ranked.slice(0, k + 1).includes(v));
    await pressAndLand(page, ranked[k], left[0], k % 2 ? "Space" : "Enter");
  }
  await pressAndLand(page, ranked[8], "Your top 10");
  await pressAndLand(page, "Back", "Which comes next? (#9)");
  await pressAndLand(page, ranked[8], "Your top 10");
  await expect(page.getByRole("list", { name: "Your top 10" }).getByRole("listitem")).toHaveText(ranked.map((v, i) => `${i + 1}${v}`));
  await pressAndLand(page, "Try again", "How much does this matter to you?");
  await expect(page.getByText("1 of 72", { exact: true })).toBeVisible();
}

const RANKED = ["Family", "Honesty", "Love", "Health", "Kindness", "Integrity", "Growth", "Compassion", "Humor", "Curiosity"];

test("a whole Run by keyboard through Narrow it to 10: answer, Undo, let go, bring back, Continue, order, Back, Try again", async ({ page }) => {
  // 72 answers by keyboard, then every screen after.
  test.slow();
  await page.goto("/values-game/");
  const twelve = TEN.concat("Fun", "Wisdom");
  await sortByKeyboard(page, (v) => (twelve.includes(v) ? "lot" : "some"));
  await expect(heading(page, "Narrow it to 10")).toBeVisible();
  expect(await focused(page)).toBe("Narrow it to 10");
  // The columns as dealt (2 at this size): letting one go moves focus to
  // the tile that now fills its place, or its column's last.
  const columns = () => page.locator(".col").evaluateAll((cs) => cs.map((c) => [...c.querySelectorAll(".tile")].map((t) => t.textContent)));
  const dealt = await columns();
  const c = dealt.findIndex((col) => col.includes("Fun"));
  const row = dealt[c].indexOf("Fun");
  await pressOn(page, "Fun");
  await motionSettled(page);
  const now = (await columns())[c];
  expect(await focused(page)).toBe(now[row] ?? now[now.length - 1]);
  // Bringing it back: focus on it, in its new place.
  await pressAndLand(page, "Fun", "Fun");
  await expect(button(page, "Fun")).not.toHaveClass(/let-go/);
  // Undo the bring-back: Fun is let go again; focus stays on Undo.
  await pressAndLand(page, "Undo", "Undo");
  await expect(button(page, "Fun")).toHaveClass(/let-go/);
  await pressOn(page, "Wisdom", "Space");
  await motionSettled(page);
  expect(await focused(page)).not.toBe("BODY");
  await expect(page.locator(".foot .count")).toHaveText("Your 10");
  await pressAndLand(page, "Continue", "Your 10");
  await orderByKeyboard(page, RANKED);
});

test("a whole Run by keyboard through Make it 10: pick, unpick, Continue, order, Try again", async ({ page }) => {
  // 72 answers by keyboard, then every screen after.
  test.slow();
  await page.goto("/values-game/");
  // 6 in A lot (picked already), 6 in Some: 4 to add.
  const some = ["Fun", "Wisdom", "Courage", "Beauty", "Loyalty", "Patience"];
  await sortByKeyboard(page, (v) => (TEN.slice(0, 6).includes(v) ? "lot" : some.includes(v) ? "some" : "little"));
  await expect(heading(page, "Make it 10")).toBeVisible();
  expect(await focused(page)).toBe("Make it 10");
  // A pick, and an unpick of a preselected Value: focus stays on each.
  await pressAndLand(page, "Fun", "Fun");
  await expect(button(page, "Fun")).toHaveAttribute("aria-pressed", "true");
  await pressAndLand(page, TEN[0], TEN[0], "Space");
  await expect(button(page, TEN[0])).toHaveAttribute("aria-pressed", "false");
  for (const v of [TEN[0], "Wisdom", "Courage", "Beauty"]) await pressAndLand(page, v, v);
  await expect(page.locator(".foot .count")).toHaveText("Your 10");
  await pressAndLand(page, "Continue", "Your 10");
  await orderByKeyboard(page, ["Courage", ...TEN.slice(0, 6), "Wisdom", "Fun", "Beauty"]);
});
