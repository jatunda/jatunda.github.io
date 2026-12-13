const { expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;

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

// The toast for a trio of card values that is not a Set: for each broken
// attribute, the Value two cards share, e.g. "Wrong: 2 are green, 2 are
// solid" or "Wrong: 2 have 3 symbols, 2 are ovals".
function wrongTrioText(trio) {
  const parts = [];
  for (let i = 0; i < 4; i++) {
    const vs = trio.map((c) => c[i]);
    if (new Set(vs).size !== 2) continue;
    const t = WORDS[i][vs.find((v) => vs.filter((w) => w === v).length === 2)];
    parts.push([`2 have ${t} ${t === "1" ? "symbol" : "symbols"}`, `2 are ${t}s`, `2 are ${t}`, `2 are ${t}`][i]);
  }
  return `Wrong: ${parts.join(", ")}`;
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

// Full Game decks, each card as its four values (e.g. "2112"). CAP_18 is a
// cap: 18 cards with no Set. Full Game reaches 21 cards only after a table
// of 18 cards with no Set, which no practical seed deals (none in 250,000
// seeds played out), so tests stack the deck with it.
const CAP_18 = "2000 2112 1200 2210 1122 2012 1121 0222 2001 1100 2202 1210 2110 2200 1022 1221 0022 0110".split(" ");
// A short game: the deck is stacked so the first 12 cards and the 3 after
// them hold no Set, and nothing else is left. One No Set call deals the 3,
// and with the deck empty and no Set on the table, the game is over.
const NO_SET_15 = { top: CAP_18.slice(0, 15), only: true };
// The card that makes a Set with cards a and b.
const completer = (a, b) => [...a].map((v, i) => String((6 - Number(v) - Number(b[i])) % 3)).join("");

// An init script (page.addInitScript(stackTheDeck, { top, only })): a new
// Full Game deals the cards in top first, then the rest of the seeded deck
// in its order, or, with only, nothing else (a short game).
function stackTheDeck({ top, only = false }) {
  let logic;
  Object.defineProperty(window, "SetTrainer", {
    configurable: true,
    get: () => logic,
    set(T) {
      const newGame = T.newGame;
      T.newGame = (rng) => {
        const game = newGame(rng);
        const key = (c) => c.join("");
        const stacked = top.map((k) => T.ALL_CARDS.find((c) => key(c) === k));
        const rest = only ? [] : [...game.table, ...game.deck].filter((c) => !top.includes(key(c)));
        const deck = [...stacked, ...rest];
        return { ...game, table: deck.slice(0, 12), deck: deck.slice(12) };
      };
      logic = T;
    },
  });
}

// The page's timers, as page.js sets them (auto-advance.spec.js checks the
// auto-advance timing itself). A test that waits for one installs
// page.clock before the page loads and runs the clock on instead of
// waiting in real time.
const AUTO_ADVANCE_MS = 1500;
const WRONG_FLASH_MS = 900;
const TOAST_MS = 2500;
const autoAdvance = (page) => page.clock.runFor(AUTO_ADVANCE_MS);

// Resolves once the page has laid out again: a new ResizeObserver first
// reports in the next frame, after the page's own (made before it) have
// run, so any re-layout the last change caused has happened, before that
// frame is painted. Not requestAnimationFrame: page.clock fakes that, so
// under page.clock it waits on the clock, not on a frame.
const afterLayout = (page) =>
  page.evaluate(
    () =>
      new Promise((r) => {
        const observer = new ResizeObserver(() => {
          observer.disconnect();
          r();
        });
        observer.observe(document.documentElement);
      }),
  );

// Resolves once nothing on the Spread is animating: a Full Game deal has
// landed (and its new cards' glow ended), so card boxes read now are
// where the layout put them, not on their way from the deck.
const dealDone = (page) => page.waitForFunction(() => document.getElementById("spread").getAnimations({ subtree: true }).every((a) => a.playState === "finished"));

// Whether the page scrolls (it is taller than the window).
const pageScrolls = (page) => page.evaluate(() => document.documentElement.scrollHeight > innerHeight);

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

// Runs axe on the page (or only the include selector) and expects no
// serious or critical violations; returns the results for further checks.
// Legacy mode runs axe.run in the page itself: the default runs
// axe.runPartial and then axe.finishRun in a new blank page, which takes
// about as long again. The page has no frames, so the results are the same.
async function checkAxe(page, { include } = {}) {
  // The toast is left out: it says again what the live region says, and
  // while it fades its contrast drops by design (white on --wrong, 6.5:1,
  // or on a ruled-out option's --muted, 8.8:1, when it shows in full;
  // wrong-answer.spec.js checks both).
  const builder = new AxeBuilder({ page }).setLegacyMode().exclude("#toast");
  if (include) builder.include(include);
  const results = await builder.analyze();
  const bad = results.violations.filter((v) => ["serious", "critical"].includes(v.impact));
  expect(bad, JSON.stringify(bad.map((v) => [v.id, v.nodes.map((n) => n.target)]), null, 1)).toEqual([]);
  return results;
}

// The Values game (values-game/).

// The Values game specs' harness: registers a beforeEach that aborts and
// counts every request outside the page's own origin and collects console
// errors, and an afterEach that expects none of either. Returns the
// current test's { errors, outside }.
function guardValuesGame(test) {
  const seen = { errors: [], outside: [] };
  test.beforeEach(async ({ page }) => {
    seen.errors = [];
    seen.outside = [];
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => {
      seen.outside.push(route.request().url());
      return route.abort();
    });
    page.on("pageerror", (e) => seen.errors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") seen.errors.push(msg.text());
    });
  });
  test.afterEach(() => {
    expect(seen.errors).toEqual([]);
    expect(seen.outside).toEqual([]);
  });
  return seen;
}

// The Values game's Piles, by the names of their answer buttons.
const PILE_BUTTONS = { little: "A little", some: "Some", lot: "A lot" };

// The Values game's 10 for a straight path: a Run with exactly these in
// A lot goes from the Sort to Your 10.
const TEN = ["Humor", "Curiosity", "Growth", "Compassion", "Kindness", "Honesty", "Integrity", "Health", "Family", "Love"];

// The Values game's 16 for a Pare-down: a Run with these in A lot (in the
// list's own order) and the rest in Some opens Narrow it to 10 with 16.
const LOT = require("../../values-game/values.js").slice(20, 36);
const pareSorter = (v) => (LOT.includes(v) ? "lot" : "some");

// The Values game's button named name, its screen's heading (its one h1),
// its foot's count line, and its Undo/Back button, whatever it reads.
const button = (page, name) => page.getByRole("button", { name, exact: true });
const heading = (page, name) => page.getByRole("heading", { level: 1, name, exact: true });
const count = (page) => page.locator(".foot .count");
const undoBack = (page) => page.locator(".foot").getByRole("button", { name: /^(Undo|Back)$/ });

// The Value on the Sort's current card.
async function currentCard(page) {
  return (await page.locator('[data-card="top"]').textContent()).trim();
}

// Answers n cards of the Sort (by default all 72), each by reading the
// current card's Value and tapping the answer pileOf(value) gives:
// "little", "some" or "lot". A test makes its Run's route certain by
// putting exactly the Values it wants in "lot".
async function sortCards(page, pileOf, n = 72) {
  for (let k = 0; k < n; k++) {
    const value = await currentCard(page);
    await page.getByRole("button", { name: PILE_BUTTONS[pileOf(value)], exact: true }).click();
  }
}

// Resolves once the Values game is still: no stage fade, toss, fade or
// glide is running, so what a test reads (contrast, places) is where the
// page comes to rest.
const motionSettled = (page) => page.waitForFunction(() => document.getAnimations().length === 0);

// Sorts every card, the Values in lot in A lot and the rest in Some, and
// opens Narrow it to 10, at rest.
async function openPare(page, lot) {
  await page.goto("/values-game/");
  await sortCards(page, (v) => (lot.includes(v) ? "lot" : "some"));
  await expect(heading(page, "Narrow it to 10")).toBeVisible();
  await motionSettled(page);
}

// Taps the buttons named in names in turn, as a visitor who lets each
// glide end: the page still first, so Playwright does not wait out a
// moving tile on its slower retries (about 0.9s a tap, not 0.5s).
async function tapInTurn(page, names) {
  for (const name of names) {
    await motionSettled(page);
    await page.getByRole("button", { name, exact: true }).click();
  }
}

module.exports = { guardValuesGame, currentCard, sortCards, motionSettled, tapInTurn, checkAxe, PILE_BUTTONS, TEN, LOT, pareSorter, button, heading, count, undoBack, openPare, CAP_18, NO_SET_15, completer, stackTheDeck, WORDS, parse, isSet, wrongTrioText, findTrio, hasSet, findPairs, cardKey, pressCard, givenCards, spreadCards, names, cardNames, levelButton, chooseDrill, readStats, hintButton, revealButton, reveal, pageScrolls, afterLayout, dealDone, WRONG_FLASH_MS, TOAST_MS, autoAdvance };
