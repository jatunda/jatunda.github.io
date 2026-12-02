const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const { WORDS, parse, givenCards, names, readStats, hintButton, revealButton } = require("./helpers");

const ATTRIBUTES = ["number", "shape", "color", "shading"];
// The key for attribute row r, Value v: one keyboard row per attribute.
const valueKey = (r, v) => ["123", "qwe", "asd", "zxc"][r][v];

const valuesGroup = (page) => page.getByRole("group", { name: "Completing card" });
const row = (page, attribute) => valuesGroup(page).getByRole("group", { name: attribute });
const valueButton = (page, r, v) => row(page, ATTRIBUTES[r]).getByRole("button", { name: WORDS[r][v], exact: true });

// Opens Complete the Card and works out the answer from the given cards' names.
async function open(page, seed) {
  await page.goto(`/set_trainer.html?seed=${seed}`);
  await page.getByRole("tab", { name: "Complete the Card" }).click();
  await expect(givenCards(page)).toHaveCount(2);
  const [a, b] = (await names(givenCards(page))).map(parse);
  const answer = a.map((v, i) => (6 - v - b[i]) % 3);
  return { a, b, answer };
}

test("two given cards and four rows of three Values, each a named button showing a symbol; no Levels, no Spread", async ({ page }) => {
  await open(page, "c1");
  await expect(page.getByRole("group", { name: "Level" })).toBeHidden();
  await expect(page.getByRole("group", { name: "Spread" }).getByRole("button")).toHaveCount(0);
  for (const [r, attribute] of ATTRIBUTES.entries()) {
    const buttons = row(page, attribute).getByRole("button");
    await expect(buttons).toHaveCount(3);
    for (const [v, word] of WORDS[r].entries()) {
      const btn = buttons.nth(v);
      await expect(btn).toHaveAccessibleName(word);
      // The picture replaces the visible word: one hidden SVG, no text.
      await expect(btn.locator("svg")).toHaveCount(1);
      await expect(btn.locator("svg")).toHaveAttribute("aria-hidden", "true");
      await expect(btn).toHaveText("");
    }
  }
});

test("a wrong Value explains the rule in plain English; keep picking until the row is right, then the card is drawn", async ({ page }) => {
  const { a, b, answer } = await open(page, "c2");
  const r = 2; // color
  const wrong = (answer[r] + 1) % 3;
  await valueButton(page, r, wrong).click();

  const [x, y, z] = [a[r], b[r], answer[r]].map((v) => WORDS[r][v]);
  // Plain English, and the right Value is never named.
  const message = x === y
    ? "Not that one: both cards have the same color, so the third card does too."
    : `Not that one: ${x} and ${y} are different, so the third card is the other color.`;
  await expect(page.getByRole("status")).toHaveText(message);
  if (x !== y) await expect(page.getByRole("status")).not.toContainText(z);
  await expect(page.getByRole("button", { name: /Next/ })).toBeDisabled();

  // Still in play: the right Value now counts for that row.
  await valueButton(page, r, answer[r]).click();
  await expect(valueButton(page, r, answer[r])).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("status")).toHaveText(`Right: color ${z}.`);
  for (const i of [0, 1, 3]) await valueButton(page, i, answer[i]).click();
  await expect(page.getByRole("status")).toHaveText("Set!");

  const card = WORDS.map((w, i) => w[answer[i]]);
  const name = `${card[0]} ${card[2]} ${card[3]} ${card[1]}${card[0] === "1" ? "" : "s"}`;
  await expect(page.getByRole("group", { name: "Given cards" }).getByRole("img", { name })).toBeVisible();
  // A wrong pick means it wasn't a first try.
  expect(await readStats(page)).toMatchObject({ Attempted: "1", "First try": "0%", Streak: "0" });
});

test("Values are on keys; Reveal answer fills in the answer and counts in the stats", async ({ page }) => {
  const { answer } = await open(page, "c3");
  for (let r = 0; r < 4; r++) await page.keyboard.press(valueKey(r, answer[r]));
  await expect(page.getByRole("status")).toHaveText("Set!");
  expect(await readStats(page)).toMatchObject({ Attempted: "1", "First try": "100%", Streak: "1" });

  // Esc gave focus back to the Stats button, where Enter is the button's own.
  await page.getByRole("button", { name: /^Next/ }).click();
  await expect(valueButton(page, 0, 0)).toHaveAttribute("aria-pressed", "false");
  const next = await open(page, "c3"); // reload, fresh sitting
  await valueButton(page, 0, next.answer[0]).click();
  await hintButton(page).click();
  await hintButton(page).click();
  await revealButton(page).click();
  await expect(page.getByRole("status")).toContainText("Here is the completing card: ");
  for (let r = 0; r < 4; r++) {
    await expect(valueButton(page, r, next.answer[r])).toHaveClass(/correct|revealed/);
  }
  await expect(page.getByRole("group", { name: "Given cards" }).getByRole("img")).toHaveCount(3);
  expect(await readStats(page)).toMatchObject({ Attempted: "1", "First try": "0%" });
  // Values can't be picked once the Puzzle is over.
  await page.keyboard.press(valueKey(1, (next.answer[1] + 1) % 3));
  await expect(page.getByRole("status")).toContainText("Here is the completing card: ");
});

// "It has 3 symbols.", "It is an oval.", "It is purple." for attribute row r.
function hintText(r, v) {
  const w = WORDS[r][v];
  if (r === 0) return `It has ${w} symbol${w === "1" ? "" : "s"}.`;
  if (r === 1) return `It is ${w === "oval" ? "an" : "a"} ${w}.`;
  return `It is ${w}.`;
}

test("each Hint fills in the next row and says it; with one row left the button is Reveal answer", async ({ page }) => {
  const { answer } = await open(page, "c5");
  for (let r = 0; r < 3; r++) {
    await hintButton(page).click();
    await expect(valueButton(page, r, answer[r])).toHaveClass(/revealed/);
    await expect(page.getByRole("status")).toHaveText(hintText(r, answer[r]));
    // A Hinted row is done: its other Values are out of play.
    await expect(valueButton(page, r, (answer[r] + 1) % 3)).toBeDisabled();
  }
  await expect(hintButton(page)).toHaveCount(0);
  await revealButton(page).click();
  await expect(page.getByRole("status")).toContainText("Here is the completing card: ");
  await expect(valueButton(page, 3, answer[3])).toHaveClass(/revealed/);
  expect(await readStats(page)).toMatchObject({ Attempted: "1", "First try": "0%", Streak: "0" });
});

test("a Hinted solve is solved, but not first-try", async ({ page }) => {
  const { answer } = await open(page, "c6");
  await hintButton(page).click();
  // Rows picked right count too: with one row left, the button is Reveal answer.
  for (const r of [1, 2]) await valueButton(page, r, answer[r]).click();
  await expect(revealButton(page)).toBeVisible();
  await valueButton(page, 3, answer[3]).click();
  await expect(page.getByRole("status")).toHaveText("Set!");
  expect(await readStats(page)).toMatchObject({ Attempted: "1", "First try": "0%", Streak: "0", "Avg time": expect.stringMatching(/ s$/) });
});

test("axe: no serious or critical violations, including after a wrong Value", async ({ page }) => {
  const { answer } = await open(page, "c4");
  const scan = async () => {
    const results = await new AxeBuilder({ page }).analyze();
    const bad = results.violations.filter((v) => ["serious", "critical"].includes(v.impact));
    expect(bad, JSON.stringify(bad.map((v) => [v.id, v.nodes.map((n) => n.target)]), null, 1)).toEqual([]);
  };
  await scan();
  await valueButton(page, 3, (answer[3] + 2) % 3).click();
  await expect(page.getByRole("status")).toContainText("Not that one");
  await valueButton(page, 0, answer[0]).click();
  await scan();
});
