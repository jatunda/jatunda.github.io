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

// The key shown on the card at Spread position i.
const cardKey = (i) => "123456789abcdefghijkl"[i];

const givenCards = (page) => page.getByRole("group", { name: "Given cards" }).getByRole("img");
const spreadCards = (page) => page.getByRole("group", { name: "Spread" }).getByRole("button");
const names = (locator) => locator.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
const cardNames = (page) => names(spreadCards(page));
const levelButton = (page, name) => page.getByRole("group", { name: "Level" }).getByRole("button", { name });

// The stats panel as { label: value }, read from its visible text.
async function readStats(page) {
  const panel = page.getByRole("region", { name: "Stats" });
  const terms = await panel.getByRole("term").allInnerTexts();
  const values = await panel.getByRole("definition").allInnerTexts();
  return Object.fromEntries(terms.map((t, i) => [t.trim(), values[i].trim()]));
}

module.exports = { WORDS, parse, isSet, findTrio, hasSet, findPairs, cardKey, givenCards, spreadCards, names, cardNames, levelButton, readStats };
