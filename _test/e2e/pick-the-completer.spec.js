const { test, expect } = require("@playwright/test");
const { checkAxe, WORDS, parse, isSet, wrongTrioText, givenCards, spreadCards, names, cardNames, levelButton, readStats, pressCard, hintButton, revealButton, WRONG_FLASH_MS } = require("./helpers");

// Opens Pick the Completer and reads the Puzzle as the user sees it.
async function open(page, seed, level = "Medium", size = 6) {
  await page.goto(`/set_trainer.html?seed=${seed}`);
  await page.getByRole("tab", { name: "Pick the Completer" }).click();
  await levelButton(page, level).click();
  await expect(spreadCards(page)).toHaveCount(size);
  await expect(givenCards(page)).toHaveCount(2);
  const given = (await names(givenCards(page))).map(parse);
  const spreadNames = await cardNames(page);
  const values = spreadNames.map(parse);
  const right = values.findIndex((v) => isSet(given[0], given[1], v));
  const wrong = values.findIndex((v) => !isSet(given[0], given[1], v));
  return { names: spreadNames, given, values, right, wrong };
}

test("two given cards and a Spread of 3 / 6 / 9 with one completing card", async ({ page }) => {
  for (const [level, size] of [["Easy", 3], ["Medium", 6], ["Hard", 9]]) {
    const { given, values } = await open(page, "p1-" + level, level, size);
    expect(values.filter((v) => isSet(given[0], given[1], v))).toHaveLength(1);
  }
});

test("one tap on the completing card solves the Puzzle", async ({ page }) => {
  const { names, right } = await open(page, "p2");
  await spreadCards(page).nth(right).click();
  await expect(page.getByRole("status")).toHaveText("Set!");
  await expect(page.getByRole("button", { name: /Next/ })).toBeEnabled();
  await page.keyboard.press("Enter");
  await expect.poll(() => cardNames(page)).not.toEqual(names);
});

test("a wrong tap buzzes and explains which attribute broke the Set", async ({ page }) => {
  await page.clock.install();
  const { names, given, values, wrong } = await open(page, "p3");
  await spreadCards(page).nth(wrong).click();

  // The explanation says in plain English how each broken attribute splits.
  const message = wrongTrioText([given[0], given[1], values[wrong]]);
  await expect(page.getByRole("status")).toHaveText(message);

  // Same Puzzle, selection cleared for a retry, explanation still shown.
  await page.clock.runFor(WRONG_FLASH_MS);
  await expect(spreadCards(page).nth(wrong)).toHaveAttribute("aria-pressed", "false");
  expect(await cardNames(page)).toEqual(names);
  await expect(page.getByRole("status")).toHaveText(message);
  await expect(page.locator("#next"), "Next unseen: the Puzzle goes on").toBeHidden();
});

test("keys select cards; Reveal answer names the completing card", async ({ page }) => {
  await page.clock.install();
  const { names: spreadNames, right, wrong } = await open(page, "p4");
  await pressCard(page, wrong);
  await expect(page.getByRole("status")).toContainText("Wrong: ");
  await page.clock.runFor(WRONG_FLASH_MS);
  await expect(spreadCards(page).nth(wrong)).toHaveAttribute("aria-pressed", "false");

  await page.locator("#hint").click();
  while (await hintButton(page).isVisible()) await hintButton(page).click();
  await revealButton(page).click();
  await expect(page.getByRole("status")).toHaveText(
    `Here is the completing card: ${spreadNames[right]}. Press Next to go on.`
  );
  expect((await readStats(page)).Attempted).toBe("1");
});

test("a key press on the completing card solves it and counts in this Drill's stats", async ({ page }) => {
  const { right } = await open(page, "p5");
  await pressCard(page, right);
  await expect(page.getByRole("status")).toHaveText("Set!");
  const stats = await readStats(page);
  expect([stats.Attempted, stats.Streak]).toEqual(["1", "1"]);

  // Find a Set keeps its own stats.
  await page.getByRole("tab", { name: "Find a Set" }).click();
  await expect(spreadCards(page)).toHaveCount(9);
  expect((await readStats(page)).Attempted).toBe("0");
});

test("Hard: the ninth card is on its shown key", async ({ page }) => {
  const { right } = await open(page, "p6", "Hard", 9);
  await pressCard(page, 8);
  // One-card picks are checked at once: the ninth card either solves or is
  // explained as not a Set.
  await expect(page.getByRole("status")).toContainText(right === 8 ? "Set!" : "Wrong: ");
});

test("axe: no serious or critical violations, including after a wrong pick", async ({ page }) => {
  const { wrong } = await open(page, "p7", "Hard", 9);
  await checkAxe(page);
  await spreadCards(page).nth(wrong).click();
  await expect(page.getByRole("status")).toContainText("Wrong: ");
  await checkAxe(page);
});

test("Easy has no Hints: the button is Reveal answer from the start", async ({ page }) => {
  const { names: spreadNames, right } = await open(page, "p6", "Easy", 3);
  await expect(hintButton(page)).toHaveCount(0);
  await revealButton(page).click();
  await expect(page.getByRole("status")).toHaveText(`Here is the completing card: ${spreadNames[right]}. Press Next to go on.`);
});

// The attribute an "It is ..." / "It has ..." Hint names, as a row of WORDS.
function hintAttribute(message) {
  if (/^It has /.test(message)) return 0;
  const word = message.match(/^It is (?:an? )?(\w+)\.$/)[1];
  return WORDS.findIndex((words) => words.includes(word));
}

// The toast for a tap on a card a Hint struck: its Value of the attribute
// that struck it, and the completing card's.
function ruledOutText(r, value, answer) {
  const phrase = (v) => [`${WORDS[0][v]} symbol${v === 0 ? "" : "s"}`, `${WORDS[1][v] === "oval" ? "an" : "a"} ${WORDS[1][v]}`, WORDS[2][v], WORDS[3][v]][r];
  return `Not this one: ${r === 0 ? "it has" : "it's"} ${phrase(value)}, but the third card ${r === 0 ? "has" : "is"} ${phrase(answer)}.`;
}

test("each Hint names an attribute and strikes the cards it rules out, never the answer", async ({ page }) => {
  const { values, right } = await open(page, "p7", "Hard", 9);
  const struck = page.getByRole("group", { name: "Spread" }).locator(".struck");
  let hints = 0;
  while (await hintButton(page).isVisible()) {
    const before = await struck.count();
    await hintButton(page).click();
    hints++;
    await expect(page.getByRole("status")).toHaveText(/^It (is|has) .+\.$/);
    expect(await struck.count()).toBeGreaterThan(before);
    await expect(spreadCards(page).nth(right)).not.toHaveClass(/struck/);
    // Never down to the answer alone.
    expect(await struck.count()).toBeLessThan(values.length - 1);
  }
  expect(hints).toBeGreaterThan(0);
  expect(hints).toBeLessThanOrEqual(3);
  await revealButton(page).click();
  await expect(page.getByRole("status")).toContainText("Here is the completing card");
});

test("a tap or key on a struck card says which Hint ruled it out, and is no pick", async ({ page }) => {
  await page.clock.install();
  const { values, right } = await open(page, "p7", "Hard", 9);
  const answer = values[right];
  // The attribute of the Hint that first struck each card.
  const struckBy = new Map();
  while (await hintButton(page).isVisible()) {
    await hintButton(page).click();
    const r = hintAttribute(await page.getByRole("status").innerText());
    const now = await spreadCards(page).evaluateAll((els) => els.flatMap((e, i) => (e.classList.contains("struck") ? [i] : [])));
    for (const i of now) if (!struckBy.has(i)) struckBy.set(i, r);
  }
  expect(struckBy.size).toBeGreaterThan(1);
  const [first, second] = struckBy.keys();
  const toast = page.locator("#toast");

  await spreadCards(page).nth(first).click();
  const text = ruledOutText(struckBy.get(first), values[first][struckBy.get(first)], answer[struckBy.get(first)]);
  await expect(toast).toBeVisible();
  await expect(toast).toHaveText(text);
  await expect(page.getByRole("status")).toHaveText(text);
  await expect(spreadCards(page).nth(first)).toHaveAttribute("aria-pressed", "false");
  await expect(spreadCards(page).nth(first)).not.toHaveClass(/wrong|shake/);

  await pressCard(page, second);
  await expect(toast).toHaveText(ruledOutText(struckBy.get(second), values[second][struckBy.get(second)], answer[struckBy.get(second)]));
  await expect(spreadCards(page).nth(second)).toHaveAttribute("aria-pressed", "false");
  await expect(spreadCards(page).nth(second)).not.toHaveClass(/wrong|shake/);
  // Next stays unusable (hidden, so out of the accessibility tree).
  await expect(page.locator("#next")).toBeDisabled();
  // No pick: neither tap was graded (no "Wrong:" text, no flash, no
  // shake, above), and the Puzzle goes on. Stats can't show a wrong-pick
  // count here: the Hints that struck the cards already make it no first
  // try (Complete the Card and Full Game check the count).

  // The answer is still one tap away.
  await spreadCards(page).nth(right).click();
  await expect(page.getByRole("status")).toHaveText("Set!");
});
