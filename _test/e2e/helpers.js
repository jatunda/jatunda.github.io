const { expect } = require("@playwright/test");

// Shared helpers for the page tests. The tests' own Set oracle: it only uses
// what a user can read (each card's accessible name, e.g. "2 red striped ovals").
const WORDS = [
  ["1", "2", "3"],
  ["diamond", "oval", "squiggle"],
  ["red", "green", "purple"],
  ["solid", "striped", "empty"],
];

function parse(name) {
  const [n, color, shading, shape] = name.trim().split(/\s+/);
  return [
    WORDS[0].indexOf(n),
    WORDS[1].indexOf(shape.replace(/s$/, "")),
    WORDS[2].indexOf(color),
    WORDS[3].indexOf(shading),
  ];
}

const isSet = (a, b, c) => [0, 1, 2, 3].every((i) => (a[i] + b[i] + c[i]) % 3 === 0);

// The message for a trio of card values that is not a Set, e.g. "Not a Set:
// two are green but one is red, and two are solid but one is empty. Try again."
function wrongTrioText(trio) {
  const parts = [];
  for (let i = 0; i < 4; i++) {
    const vs = trio.map((c) => c[i]);
    if (new Set(vs).size !== 2) continue;
    const two = vs.find((v) => vs.filter((w) => w === v).length === 2);
    const [t, o] = [WORDS[i][two], WORDS[i][vs.find((v) => v !== two)]];
    parts.push([
      `two have ${t} ${t === "1" ? "symbol" : "symbols"} but one has ${o}`,
      `two are ${t}s but one is ${o === "oval" ? "an" : "a"} ${o}`,
      `two are ${t} but one is ${o}`,
      `two are ${t} but one is ${o}`,
    ][i]);
  }
  const last = parts.pop();
  return `Not a Set: ${parts.length ? parts.join(", ") + ", and " + last : last}. Try again.`;
}

// Indices of the first trio that is (or isn't) a Set.
function findTrio(values, wantSet) {
  for (let i = 0; i < values.length; i++)
    for (let j = i + 1; j < values.length; j++)
      for (let k = j + 1; k < values.length; k++)
        if (isSet(values[i], values[j], values[k]) === wantSet) return [i, j, k];
  throw new Error("no such trio");
}

// Whether any three of the cards form a Set.
function hasSet(values) {
  try {
    findTrio(values, true);
    return true;
  } catch (e) {
    return false;
  }
}

// Index pairs i < j that make a Set with the given card.
function findPairs(given, values) {
  const pairs = [];
  for (let i = 0; i < values.length; i++)
    for (let j = i + 1; j < values.length; j++) if (isSet(given, values[i], values[j])) pairs.push([i, j]);
  return pairs;
}

// The key shown beside the card at Spread position i (the hint is in the
// page even while Key labels hide it).
const cardKey = (page, i) => spreadCards(page).nth(i).locator("xpath=..").locator(".key").textContent();

// Presses the key shown beside Spread card i.
async function pressCard(page, i) {
  await page.keyboard.press(await cardKey(page, i));
}

const givenCards = (page) => page.getByRole("group", { name: "Given cards" }).getByRole("img");
const spreadCards = (page) => page.getByRole("group", { name: "Spread" }).getByRole("button");
const names = (locator) => locator.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
const cardNames = (page) => names(spreadCards(page));
const levelButton = (page, name) => page.getByRole("group", { name: "Level" }).getByRole("button", { name });

// Chooses a Drill as a user would: its tab on a wide window, the Drill
// select on a phone.
async function chooseDrill(page, name) {
  const tab = page.getByRole("tab", { name });
  if (await tab.isVisible()) await tab.click();
  else await page.getByRole("combobox", { name: "Drill" }).selectOption({ label: name });
}

// The Hint button in its two states.
const hintButton = (page) => page.getByRole("button", { name: "Hint", exact: true });
const revealButton = (page) => page.getByRole("button", { name: "Reveal answer" });

// Takes Hints until the button reads Reveal answer, then Reveals.
async function reveal(page) {
  const button = page.locator("#hint");
  for (let n = 0; (await button.textContent()) !== "Reveal answer"; n++) {
    expect(n, "the Hints should run out").toBeLessThan(5);
    await button.click();
  }
  await button.click();
}

// The stats as { label: value }, read from the Stats popover's visible text.
// Opens the popover if it is closed, and then closes it again with Esc
// (focus goes back to the Stats button).
async function readStats(page) {
  const panel = page.getByRole("dialog", { name: "Stats" });
  const wasOpen = await panel.isVisible();
  if (!wasOpen) {
    await page.getByRole("button", { name: "Stats" }).click();
    await expect(panel).toBeVisible();
  }
  const terms = await panel.getByRole("term").allInnerTexts();
  const values = await panel.getByRole("definition").allInnerTexts();
  if (!wasOpen) {
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
  }
  return Object.fromEntries(terms.map((t, i) => [t.trim(), values[i].trim()]));
}

module.exports = { WORDS, parse, isSet, wrongTrioText, findTrio, hasSet, findPairs, cardKey, pressCard, givenCards, spreadCards, names, cardNames, levelButton, chooseDrill, readStats, hintButton, revealButton, reveal };
