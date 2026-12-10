const { test, expect } = require("@playwright/test");
const { parse, findTrio, hasSet, cardKey, spreadCards, cardNames, levelButton, chooseDrill, reveal, CAP_18, completer, stackTheDeck, afterLayout, dealDone } = require("./helpers");
const { SIZES } = require("./sizes");

// The keyboard rows, top to bottom, as the spec lays card keys on them: a
// grid of 4 or more rows starts at the number row, one of 3 or fewer at q.
const KEY_ROWS = ["1234567890", "qwertyuiop", "asdfghjkl", "zxcvbnm"];
const Q_ROWS = KEY_ROWS.slice(1);
const status = (page) => page.getByRole("status");
const noSetButton = (page) => page.getByRole("button", { name: /^No Set/ });

// Each Spread card's grid cell on screen: [column, row], counted from the
// distinct left and top edges, once a deal has landed.
const cells = async (page) => {
  await dealDone(page);
  return spreadCards(page).evaluateAll((buttons) => {
    const boxes = buttons.map((b) => b.getBoundingClientRect());
    const rank = (values) => {
      const distinct = [...new Set(values.map(Math.round))].sort((a, b) => a - b);
      return (v) => distinct.indexOf(Math.round(v));
    };
    const col = rank(boxes.map((r) => r.left));
    const row = rank(boxes.map((r) => r.top));
    return boxes.map((r) => [col(r.left), row(r.top)]);
  });
};

// Opens a Drill and Level with the first seed (from `prefix`0 on) whose
// Spread has (or hasn't) a Set, as the user can check from the card names.
async function open(page, prefix, drill, level, size, wantSet) {
  for (let n = 0; n < 30; n++) {
    await page.goto(`/set_trainer.html?seed=${prefix}${n}`);
    await chooseDrill(page, drill);
    await levelButton(page, level).click();
    await expect(spreadCards(page)).toHaveCount(size);
    const names = await cardNames(page);
    if (hasSet(names.map(parse)) === wantSet) return names;
  }
  throw new Error("no such seed");
}

// Deals a 15-card Spread: a Full Game whose first 12 cards hold no Set, then
// a No Set call. No Drill deals more than 12 cards, so this is how a grid
// gets a fifth line.
async function deal15(page) {
  await page.addInitScript(stackTheDeck, { top: CAP_18 });
  await page.goto("/set_trainer.html?seed=k1");
  await chooseDrill(page, "Full Game");
  await expect(spreadCards(page)).toHaveCount(12);
  await noSetButton(page).click();
  await expect(spreadCards(page)).toHaveCount(15);
}

// Each card's key is the one the spec gives its cell, and pressing it picks
// that card (and pressing it again puts it back).
async function expectKeysFollowCells(page, keyForCell) {
  const where = await cells(page);
  for (let i = 0; i < where.length; i++) {
    const [c, r] = where[i];
    const key = keyForCell(c, r);
    expect(await cardKey(page, i), `card ${i} at column ${c}, row ${r}`).toBe(key);
    await page.keyboard.press(key);
    await expect(spreadCards(page).nth(i)).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press(key);
    await expect(spreadCards(page).nth(i)).toHaveAttribute("aria-pressed", "false");
  }
}

// A Full Game of 12 cards, nothing left in the deck, with two Sets (places
// 0, 1, 10 and 2, 3, 11): taking one leaves 9 cards, so the table shrinks.
const TWO_SETS_12 = { top: [...CAP_18.slice(0, 10), completer(CAP_18[0], CAP_18[1]), completer(CAP_18[2], CAP_18[3])], only: true };

test.describe("a tall window: 3 columns", () => {
  test.use({ viewport: SIZES.phone });

  test("a key picks the card it labels, rows 1-4 then one block right", async ({ page }) => {
    await deal15(page);
    await expect(page.locator("#board")).toHaveAttribute("data-lines", "columns");
    await expectKeysFollowCells(page, (c, r) => KEY_ROWS[r % 4][3 * Math.floor(r / 4) + c]);
  });

  test("a Spread of 3 rows has its keys on the q, a and z rows", async ({ page }) => {
    await page.goto("/set_trainer.html?seed=kq");
    await chooseDrill(page, "Pair Up");
    await levelButton(page, "Medium").click();
    await expect(spreadCards(page)).toHaveCount(9);
    await expect(page.locator("#board")).toHaveAttribute("data-lines", "columns");
    await expectKeysFollowCells(page, (c, r) => Q_ROWS[r][c]);
  });

  test("a Full Game of 4 rows starts its keys at the number row, and moves them to the q row when it shrinks to 3", async ({ page }) => {
    await page.addInitScript(stackTheDeck, TWO_SETS_12);
    await page.goto("/set_trainer.html?seed=kg");
    await chooseDrill(page, "Full Game");
    await expect(spreadCards(page)).toHaveCount(12);
    await expect(page.locator("#board")).toHaveAttribute("data-lines", "columns");
    await expectKeysFollowCells(page, (c, r) => KEY_ROWS[r][c]);
    for (const i of [0, 1, 10]) await spreadCards(page).nth(i).click();
    await expect(spreadCards(page)).toHaveCount(9);
    await afterLayout(page);
    await expectKeysFollowCells(page, (c, r) => Q_ROWS[r][c]);
  });
});

test.describe("a wide window: 3 rows", () => {
  test.use({ viewport: SIZES.laptop });

  test("a key picks the card it labels, each grid row on its keyboard row from q down", async ({ page }) => {
    await deal15(page);
    await expect(page.locator("#board")).toHaveAttribute("data-lines", "rows");
    await expectKeysFollowCells(page, (c, r) => Q_ROWS[r][c]);
  });
});

test("when a resize turns the grid, the keys follow the new cells", async ({ page }) => {
  await page.setViewportSize(SIZES.phone);
  await deal15(page);
  await expect(page.locator("#board")).toHaveAttribute("data-lines", "columns");
  await page.setViewportSize(SIZES.laptop);
  await expect(page.locator("#board")).toHaveAttribute("data-lines", "rows");
  await expectKeysFollowCells(page, (c, r) => Q_ROWS[r][c]);
});

test("Space makes the No Set call", async ({ page }) => {
  await open(page, "ks-", "Set or No Set", "Medium", 9, false);
  await page.keyboard.press("Space");
  await expect(status(page)).toHaveText("Right: no Set.");
});

test("0 and n no longer call No Set or move on", async ({ page }) => {
  const names = await open(page, "kz-", "Set or No Set", "Medium", 9, false);
  await page.keyboard.press("0");
  await expect(status(page)).toHaveText("");
  await page.getByRole("button", { name: "Reveal answer" }).click();
  await page.keyboard.press("n");
  expect(await cardNames(page)).toEqual(names);
});

test("Enter is Next", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=ke");
  await expect(spreadCards(page)).toHaveCount(9);
  const names = await cardNames(page);
  await reveal(page);
  // Reveal answer keeps focus; move it off the button, as after a click elsewhere.
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press("Enter");
  await expect.poll(() => cardNames(page)).not.toEqual(names);
});

test("after a mouse click on a card, Space is the No Set call and does not toggle the card", async ({ page }) => {
  await open(page, "km-", "Set or No Set", "Medium", 9, true);
  const card = spreadCards(page).nth(0);
  await card.click();
  await expect(card).toBeFocused();
  await expect(card).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Space");
  await expect(status(page)).toHaveText("There is a Set here. Keep looking.");
  await expect(card).toHaveAttribute("aria-pressed", "true");
});

test("after a mouse click on a card, Enter is Next and does not toggle the card", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=kn");
  await expect(spreadCards(page)).toHaveCount(9);
  const names = await cardNames(page);
  const card = spreadCards(page).nth(0);
  await card.click();
  await page.keyboard.press("Enter"); // not over yet: nothing happens
  await expect(card).toHaveAttribute("aria-pressed", "true");
  // Hint twice and Reveal without taking focus from the card, then Enter moves on.
  for (let n = 0; n < 3; n++) await page.locator("#hint").dispatchEvent("click");
  await expect(card).toBeFocused();
  await page.keyboard.press("Enter");
  await expect.poll(() => cardNames(page)).not.toEqual(names);
});

test("a button focused by the keyboard keeps its own Space and Enter", async ({ page }) => {
  await open(page, "kb-", "Set or No Set", "Medium", 9, true);
  await page.getByRole("button", { name: "Reveal answer" }).focus();
  // Tab to the next control, then back: focus by the keyboard.
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Reveal answer" })).toBeFocused();
  await page.keyboard.press("Space");
  // Space pressed Reveal answer (not a No Set call).
  await expect(status(page)).toContainText("Here is a Set");
});

test.describe("on a phone", () => {
  test.use({ viewport: SIZES.phone });

  test("keys typed into the Drill select do not pick a card or move on", async ({ page }) => {
    await page.goto("/set_trainer.html?seed=kd");
    await expect(spreadCards(page)).toHaveCount(9);
    const names = await cardNames(page);
    const select = page.getByRole("combobox", { name: "Drill" });
    const first = await cardKey(page, 0);
    await select.focus();
    await page.keyboard.press(first);
    await expect(spreadCards(page).nth(0)).toHaveAttribute("aria-pressed", "false");
    for (let n = 0; n < 3; n++) await page.locator("#hint").dispatchEvent("click");
    await select.focus();
    await page.keyboard.press("Enter");
    expect(await cardNames(page)).toEqual(names);
  });
});

// Button names, the Instructions and the status line, as one list of texts.
const texts = (page) =>
  page.evaluate(() => [
    ...Array.from(document.querySelectorAll("button"), (b) => b.getAttribute("aria-label") || b.textContent),
    document.getElementById("instructions").textContent,
    document.getElementById("status").textContent,
  ]);

for (const [labels, want] of [["on", true], ["off", false]]) {
  test(`Key labels ${labels}: the buttons, Instructions and status ${want ? "name" : "do not name"} Space and Enter`, async ({ page }) => {
    await page.addInitScript((keyLabels) => localStorage.setItem("setTrainer.settings", JSON.stringify({ keyLabels })), labels);
    await page.goto("/set_trainer.html?seed=g14");
    const seen = [];
    // Full Game, seed g14: play to a table with no Set; a Hint says to call it.
    await chooseDrill(page, "Full Game");
    for (let n = 0; ; n++) {
      const names = await cardNames(page);
      const values = names.map(parse);
      if (!hasSet(values)) break;
      expect(n, "the seed should soon reach a table with no Set").toBeLessThan(10);
      for (const i of findTrio(values, true)) await spreadCards(page).nth(i).click();
      await expect.poll(() => cardNames(page)).not.toEqual(names);
    }
    // The label leaks nothing: it stays Hint, Hint after Hint.
    for (let n = 0; n < 3; n++) {
      await page.getByRole("button", { name: "Hint", exact: true }).click();
      await expect(status(page)).toHaveText("There is no Set here. Make a No Set call.");
    }
    seen.push(...(await texts(page)));
    await chooseDrill(page, "Set or No Set");
    seen.push(...(await texts(page)));
    await expect(noSetButton(page)).toHaveText(want ? "No Set (Space)" : "No Set");
    await expect(page.getByRole("button", { name: /^Next/ })).toHaveText(want ? "Next (Enter)" : "Next");
    await expect(page.locator("#new-game")).toHaveText(want ? "New game (Enter)" : "New game");
    await expect(page.locator("#instructions")).toHaveText(
      `There is a 50% chance that the Spread has a Set. Tap three cards that form a Set, or press No Set${want ? " (Space)" : ""} if there is none.`
    );
    for (const drill of ["Complete the Card", "Pick the Completer", "Pair Up", "Find a Set"]) {
      await chooseDrill(page, drill);
      const text = await page.locator("#instructions").textContent();
      expect(/press (its|their|the) key/.test(text), text).toBe(want);
      seen.push(...(await texts(page)));
    }
    if (!want) for (const t of seen) expect(t).not.toMatch(/\((Space|Enter)\)/);
  });
}
