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

const spreadCards = (page) => page.getByRole("group", { name: "Spread" }).getByRole("button");
const cardNames = (page) => spreadCards(page).evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));

module.exports = { parse, isSet, findTrio, spreadCards, cardNames };
