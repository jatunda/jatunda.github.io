const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const { checkAxe, parse, isSet, findTrio, hasSet, wrongTrioText, spreadCards, cardNames, givenCards, names, levelButton, chooseDrill, reveal, afterLayout, dealDone, WRONG_FLASH_MS, TOAST_MS } = require("./helpers");
const { SIZES, label } = require("./sizes");

const spread = (page) => page.getByRole("group", { name: "Spread" });

// Replace Web Audio with a stub that counts how many sounds start.
async function countBuzzes(page) {
  await page.addInitScript(() => {
    window.__buzzes = 0;
    const node = () => ({
      connect() { return this; },
      start() { window.__buzzes++; },
      stop() {},
      frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
      gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
      type: "",
    });
    window.AudioContext = function () {
      return { currentTime: 0, state: "running", resume() {}, destination: {}, createOscillator: node, createGain: node };
    };
  });
}

async function pickWrong(page) {
  await expect(spreadCards(page)).toHaveCount(9);
  const trio = findTrio((await cardNames(page)).map(parse), false);
  for (const i of trio) await spreadCards(page).nth(i).click();
  return trio;
}

test("a wrong pick buzzes, flashes the picked cards red, then clears for a retry", async ({ page }) => {
  await countBuzzes(page);
  await page.clock.install();
  await page.goto("/set_trainer.html?seed=w1");
  const names = await cardNames(page);
  const trio = await pickWrong(page);

  for (const i of trio) await expect(spreadCards(page).nth(i)).toHaveClass(/wrong/);
  await expect(page.getByRole("status")).toContainText("Wrong: ");
  expect(await page.evaluate(() => window.__buzzes)).toBeGreaterThan(0);

  // Red clears, nothing stays selected, same Puzzle.
  await page.clock.runFor(WRONG_FLASH_MS);
  for (const i of trio) {
    await expect(spreadCards(page).nth(i)).not.toHaveClass(/wrong/);
    await expect(spreadCards(page).nth(i)).toHaveAttribute("aria-pressed", "false");
  }
  expect(await cardNames(page)).toEqual(names);
});

test("muted: a wrong pick makes no sound", async ({ page }) => {
  await countBuzzes(page);
  await page.goto("/set_trainer.html?seed=w1");
  await page.getByRole("button", { name: "Mute" }).click();
  await pickWrong(page);
  await expect(page.getByRole("status")).toContainText("Wrong: ");
  expect(await page.evaluate(() => window.__buzzes)).toBe(0);
});

test("Reveal answer shows a valid Set, then Next moves on", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=w2");
  await expect(spreadCards(page)).toHaveCount(9);
  const names = await cardNames(page);
  const nextBtn = page.getByRole("button", { name: /Next/ });
  await expect(page.locator("#next"), "Next unseen until the Puzzle ends").toBeHidden();

  await spreadCards(page).nth(0).click(); // a part-made pick is cleared by Reveal answer
  await reveal(page);

  const revealed = spread(page).locator(".revealed");
  await expect(revealed).toHaveCount(3);
  const values = (await revealed.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")))).map(parse);
  expect(isSet(...values)).toBe(true);
  // The status names the revealed cards, so the answer isn't only an outline.
  for (const name of await revealed.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label"))))
    await expect(page.getByRole("status")).toContainText(name);
  await expect(page.getByRole("button", { name: "Reveal answer" })).toBeDisabled();
  await expect(spread(page).locator('[aria-pressed="true"]')).toHaveCount(0);

  // The revealed Puzzle waits for Next; taps do nothing.
  await spreadCards(page).nth(0).click();
  await expect(spread(page).locator('[aria-pressed="true"]')).toHaveCount(0);
  await expect(nextBtn).toBeEnabled();
  await nextBtn.click();
  await expect(spread(page).locator(".revealed")).toHaveCount(0);
  expect(await cardNames(page)).not.toEqual(names);
  await expect(page.getByRole("button", { name: "Hint", exact: true })).toBeEnabled();
});

test("Reveal answer during the red flash still shows a Set", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=w3");
  await page.locator("#hint").click();
  await page.locator("#hint").click();
  await pickWrong(page);
  await page.getByRole("button", { name: "Reveal answer" }).click();
  await expect(spread(page).locator(".revealed")).toHaveCount(3);
  await expect(spread(page).locator(".wrong")).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText("Here is a Set");
});

test("a second wrong pick is announced again", async ({ page }) => {
  await page.clock.install();
  await page.goto("/set_trainer.html?seed=w1");
  const status = page.getByRole("status");
  const trio = await pickWrong(page);
  await expect(status).toContainText("Wrong: ");
  await page.clock.runFor(WRONG_FLASH_MS);
  await expect(spreadCards(page).nth(trio[0])).toHaveAttribute("aria-pressed", "false");

  // The message stays up until the next attempt starts, then clears, so the
  // same text is a fresh change for screen readers.
  await expect(status).toContainText("Wrong: ");
  await spreadCards(page).nth(trio[0]).click();
  await expect(status).toHaveText("");
  for (const i of trio.slice(1)) await spreadCards(page).nth(i).click();
  await expect(status).toContainText("Wrong: ");
});

test("feedback goes to a polite live region", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=w1");
  const status = page.getByRole("status");
  await expect(status).toHaveCount(1);
  // role=status is implicitly aria-live=polite; make sure nothing overrides it.
  expect(await status.getAttribute("aria-live")).not.toBe("off");
});

test("axe: no serious or critical violations during the red flash", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=w1");
  await pickWrong(page);
  await expect(spread(page).locator(".wrong")).toHaveCount(3);
  await checkAxe(page);
});

test("axe: no serious or critical violations after Hints and a Reveal", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=w2");
  await expect(spreadCards(page)).toHaveCount(9);
  await page.locator("#hint").click();
  await page.locator("#hint").click();
  await expect(spread(page).locator(".hinted")).toHaveCount(2);
  await checkAxe(page);
  await page.locator("#hint").click();
  await expect(spread(page).locator(".revealed")).toHaveCount(3);
  await checkAxe(page);
});

// --- Feedback without text (spec): the toast, the shake, no resize ---

const toast = (page) => page.locator("#toast");
const DRILLS = ["Complete the Card", "Pick the Completer", "Pair Up", "Find a Set", "Set or No Set", "Full Game"];
const PICK_SIZE = { "Pick the Completer": 1, "Pair Up": 2 };

// The Spread indices of a wrong answer with the most broken attributes,
// so its message is the longest one on offer.
function longestWrong(given, values, size) {
  const combos = (from, k) => (k === 0 ? [[]] : from.flatMap((x, n) => combos(from.slice(n + 1), k - 1).map((c) => [x, ...c])));
  let best = null;
  for (const picks of combos(values.map((v, i) => i), size)) {
    const trio = [...given, ...picks.map((i) => values[i])];
    const broken = [0, 1, 2, 3].filter((a) => new Set(trio.map((c) => c[a])).size === 2).length;
    if (broken && (!best || broken > best.broken)) best = { picks, broken };
  }
  return best.picks;
}

// Opens a Drill (Hard where it has Levels) and returns the selectors of
// the elements a wrong answer with the longest message taps, in order.
async function openForWrong(page, drill) {
  await page.goto("/set_trainer.html?seed=r1");
  await chooseDrill(page, drill);
  if (drill === "Complete the Card") {
    await expect(givenCards(page)).toHaveCount(2);
    const [a, b] = (await names(givenCards(page))).map(parse);
    const right = (6 - a[0] - b[0]) % 3;
    return [`#values .value-row:nth-child(1) .slot:nth-of-type(${((right + 1) % 3) + 1}) .value`];
  }
  if (drill === "Full Game") await expect(spreadCards(page)).toHaveCount(12);
  else {
    await levelButton(page, "Hard").click();
    await expect(levelButton(page, "Hard")).toHaveAttribute("aria-pressed", "true");
  }
  const given = (await names(givenCards(page))).map(parse);
  const values = (await cardNames(page)).map(parse);
  const picks = longestWrong(given, values, PICK_SIZE[drill] || 3);
  return picks.map((i) => `#spread .slot:nth-child(${i + 1}) .card`);
}

// Taps the elements in the page, then a frame later (the toast showing,
// the wrong elements shaking) returns the layout: the board's box and each
// card's and Value's place (its slot) and size, and what is showing.
const tapAndMeasure = (page, selectors) =>
  page.evaluate(async (selectors) => {
    for (const s of selectors) document.querySelector(s).click();
    await new Promise((r) => requestAnimationFrame(r));
    return measureLayout();
  }, selectors);

// Installed in the page: the layout a wrong answer must not change.
function installMeasure() {
  window.measureLayout = () => {
    const box = (el) => {
      const r = el.getBoundingClientRect();
      return [r.x, r.y, r.width, r.height].join(" ");
    };
    const buttons = [...document.querySelectorAll("#board .card, #board .value")];
    return {
      board: box(document.getElementById("board")),
      slots: [...document.querySelectorAll("#board .slot, #given .card")].map(box),
      sizes: buttons.map((b) => `${b.offsetWidth} ${b.offsetHeight}`),
      shaking: document.querySelectorAll(".shake").length,
      toast: document.getElementById("toast").hidden ? null : document.getElementById("toast").textContent,
    };
  };
}

for (const size of [SIZES.phone, SIZES.laptop]) {
  test.describe(`at ${label(size)}`, () => {
    test.use({ viewport: size });
    for (const drill of DRILLS) {
      test(`${drill}: a wrong answer with a long message moves and resizes no card or Value`, async ({ page }) => {
        await page.clock.install();
        await page.addInitScript(installMeasure);
        const selectors = await openForWrong(page, drill);
        await afterLayout(page);
        // A Full Game's opening deal has landed (its cards slide in).
        await dealDone(page);
        const before = await page.evaluate(() => measureLayout());
        const during = await tapAndMeasure(page, selectors);
        expect(during.toast, "the toast shows").toMatch(/^Wrong: .*, /);
        expect(during.shaking, "the wrong ones shake").toBe(selectors.length);
        await afterLayout(page);
        await page.clock.runFor(TOAST_MS);
        await expect(toast(page)).toBeHidden();
        // and the picked cards have slid back down (a short transition).
        await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
        const after = await page.evaluate(() => measureLayout());
        for (const [when, m] of [["during", during], ["after", after]]) {
          expect(m.board, `the board ${when}`).toEqual(before.board);
          expect(m.slots, `the card and Value places ${when}`).toEqual(before.slots);
          expect(m.sizes, `the card and Value sizes ${when}`).toEqual(before.sizes);
        }
      });
    }
  });
}

test("the toast shows a wrong answer, lets taps through to the card under it, is replaced by the next one and goes after its time", async ({ page }) => {
  await page.clock.install();
  await page.setViewportSize(SIZES.phone);
  await page.goto("/set_trainer.html?seed=w1");
  // Hard: on this phone its 12 cards reach the bottom of the board.
  await levelButton(page, "Hard").click();
  await expect(spreadCards(page)).toHaveCount(12);
  const values = (await cardNames(page)).map(parse);
  const first = findTrio(values, false);
  for (const i of first) await spreadCards(page).nth(i).click();
  const firstText = wrongTrioText(first.map((i) => values[i]));
  await expect(toast(page)).toBeVisible();
  await expect(toast(page)).toHaveText(firstText);
  // Its text reaches the live region (the toast itself is hidden from it).
  await expect(page.getByRole("status")).toHaveText(firstText);
  await expect(toast(page)).toHaveAttribute("aria-hidden", "true");

  // It sits over the board's bottom edge, above the buttons; a tap there
  // reaches the card underneath (once the red flash is over).
  await page.clock.runFor(WRONG_FLASH_MS);
  const under = await page.evaluate(() => {
    const t = document.getElementById("toast").getBoundingClientRect();
    // boxes-mid-deal: Find a Set deals no cards, and a shake moves a card 3 px at most.
    const cards = [...document.querySelectorAll("#spread .card")];
    for (const [i, c] of cards.map((el) => el.getBoundingClientRect()).entries()) {
      const left = Math.max(t.left, c.left), right = Math.min(t.right, c.right);
      const top = Math.max(t.top, c.top), bottom = Math.min(t.bottom, c.bottom);
      if (right - left > 4 && bottom - top > 4) return { i, x: (left + right) / 2, y: (top + bottom) / 2 };
    }
    return null;
  });
  expect(under, "the toast covers part of a card").not.toBeNull();
  await page.mouse.click(under.x, under.y);
  await expect(spreadCards(page).nth(under.i)).toHaveAttribute("aria-pressed", "true");
  await spreadCards(page).nth(under.i).click(); // and off again

  // A second wrong pick replaces the toast, and starts its time afresh.
  await page.clock.runFor(1000);
  // Another wrong trio, with another message.
  const trios = values.flatMap((x, i) => values.flatMap((y, j) => values.map((z, k) => [i, j, k]))).filter(([i, j, k]) => i < j && j < k);
  const second = trios.find((t) => !isSet(...t.map((i) => values[i])) && wrongTrioText(t.map((i) => values[i])) !== firstText);
  for (const i of second) await spreadCards(page).nth(i).click();
  const secondText = wrongTrioText(second.map((i) => values[i]));
  await expect(toast(page)).toHaveCount(1);
  await expect(toast(page)).toHaveText(secondText);
  // Its drift and fade last its whole time on screen.
  expect(await toast(page).evaluate((el) => el.getAnimations()[0].effect.getComputedTiming().duration)).toBe(TOAST_MS);
  // Read at once: a retrying expect would let the page's clock run on.
  await page.clock.runFor(TOAST_MS - 1000);
  expect(await toast(page).isVisible(), "the second toast still shows").toBe(true);
  await page.clock.runFor(1000);
  expect(await toast(page).isHidden(), "the second toast has gone after its time").toBe(true);
});

test("only what was wrong shakes: the picked cards, the wrong Value, No Set", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=w1");
  await expect(spreadCards(page)).toHaveCount(9);
  const trio = findTrio((await cardNames(page)).map(parse), false);
  // Tapped from script, so the check comes before the 0.3s shake ends.
  const shaking = (selectors) =>
    page.evaluate((selectors) => {
      for (const s of selectors) document.querySelector(s).click();
      return [...document.querySelectorAll(".shake")].map((el) => el.getAttribute("aria-label") || el.id);
    }, selectors);
  const spreadNames = await cardNames(page);
  expect(await shaking(trio.map((i) => `#spread .slot:nth-child(${i + 1}) .card`))).toEqual(trio.map((i) => spreadNames[i]));

  // A wrong Value: only that button.
  await chooseDrill(page, "Complete the Card");
  await expect(givenCards(page)).toHaveCount(2);
  const [a, b] = (await names(givenCards(page))).map(parse);
  const wrong = ((6 - a[2] - b[2]) % 3 + 1) % 3;
  expect(await shaking([`#values .value-row:nth-child(3) .slot:nth-of-type(${wrong + 1}) .value`])).toEqual([["red", "green", "purple"][wrong]]);

  // A wrong No Set call: only No Set.
  await chooseDrill(page, "Full Game");
  await expect(spreadCards(page)).toHaveCount(12);
  expect(hasSet((await cardNames(page)).map(parse)), "seed w1 deals a Set").toBe(true);
  expect(await shaking(["#no-set"])).toEqual(["no-set"]);
  await expect(toast(page)).toHaveText("Wrong: there is a Set");
});

// The text a user can see in the play area: every text shown on screen,
// outside the live region (visually hidden) and the key hints.
const visibleText = (page) =>
  page.evaluate(() => {
    const out = [];
    const walk = document.createTreeWalker(document.querySelector("main"), NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode()); ) {
      const el = n.parentElement;
      if (!n.textContent.trim() || el.closest("#status, .key")) continue;
      const r = el.getBoundingClientRect();
      if (r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== "hidden") out.push(n.textContent.trim());
    }
    return out;
  });

test("a solve, a Hint and a Reveal show no text; the live region says them", async ({ page }) => {
  await page.goto("/set_trainer.html?seed=w2");
  await expect(spreadCards(page)).toHaveCount(9);
  const shown = await visibleText(page);
  const values = (await cardNames(page)).map(parse);

  await page.locator("#hint").click();
  await expect(spread(page).locator(".hinted")).toHaveCount(1);
  await expect(page.getByRole("status")).toHaveText(/^One card of a Set: .+\.$/);
  expect(await visibleText(page), "after a Hint").toEqual(shown);

  await reveal(page);
  await expect(spread(page).locator(".revealed")).toHaveCount(3);
  await expect(page.getByRole("status")).toContainText("Here is a Set");
  // Hint reads Reveal answer now, and Next shows (in its slot, unseen
  // until now); nothing else changed.
  const nextText = await page.locator("#next").evaluate((el) => el.textContent.trim().split(/\s+(?=\()/));
  expect((await visibleText(page)).filter((t) => t !== "Reveal answer"), "after a Reveal").toEqual([...shown.filter((t) => t !== "Hint"), ...nextText]);

  await page.getByRole("button", { name: /^Next/ }).click();
  await expect.poll(() => cardNames(page)).not.toEqual(values);
  const fresh = await visibleText(page);
  for (const i of findTrio((await cardNames(page)).map(parse), true)) await spreadCards(page).nth(i).click();
  await expect(page.getByRole("status")).toHaveText("Set!");
  await expect(toast(page)).toBeHidden();
  expect(await visibleText(page), "after a solve: only Next shows").toEqual([...fresh, ...nextText]);
});

// --- A ruled-out option's toast is calm, not an error (Eric's eye check) ---

// Holds the showing toast at full opacity (its animation paused mid-way)
// and returns its background colour.
const holdToast = (page) =>
  toast(page).evaluate((el, ms) => {
    const [a] = el.getAnimations();
    a.pause();
    a.currentTime = ms * 0.4;
    return getComputedStyle(el).backgroundColor;
  }, TOAST_MS);

// The WCAG contrast ratio of two "rgb(r, g, b)" colours.
function contrast(a, b) {
  const lum = (c) => {
    const [r, g, bl] = c.match(/\d+/g).slice(0, 3).map((v) => {
      const x = v / 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// The held toast's text passes contrast: axe on the toast alone finds no
// violation (checkAxe leaves the toast out, as it fades by design), and,
// as axe can't tell its background where it overlaps cards (on a phone),
// its text and background colours are at least 4.5:1.
async function toastContrastPasses(page, bg) {
  const results = await new AxeBuilder({ page }).setLegacyMode().include("#toast").withRules(["color-contrast"]).analyze();
  expect(results.violations, "no contrast violation on the toast").toEqual([]);
  const fg = await toast(page).evaluate((el) => getComputedStyle(el).color);
  expect(contrast(fg, bg), `the toast's text contrast (${fg} on ${bg})`).toBeGreaterThanOrEqual(4.5);
}

for (const size of [SIZES.phone, SIZES.laptop]) {
  test(`at ${label(size)}: a ruled-out option's toast has a calm colour, not a wrong answer's, and its text contrast passes`, async ({ page }) => {
    await page.clock.install();
    await page.setViewportSize(size);
    // A Set or No Set Spread with no Set: any trio is a wrong answer, and a
    // correct No Set call strikes every card.
    let values;
    for (let n = 0; ; n++) {
      await page.goto(`/set_trainer.html?seed=calm${n}`);
      await chooseDrill(page, "Set or No Set");
      await expect(spreadCards(page)).toHaveCount(9);
      values = (await cardNames(page)).map(parse);
      if (!hasSet(values)) break;
    }
    for (const i of [0, 1, 2]) await spreadCards(page).nth(i).click();
    await expect(toast(page)).toHaveText(/^Wrong: /);
    const wrongBg = await holdToast(page);
    await toastContrastPasses(page, wrongBg);
    const wrongColour = await page.evaluate(() => {
      const probe = document.createElement("i");
      probe.style.color = "var(--wrong)";
      document.body.append(probe);
      const c = getComputedStyle(probe).color;
      probe.remove();
      return c;
    });
    expect(wrongBg, "a wrong answer's toast is the wrong colour").toBe(wrongColour);

    await page.clock.runFor(WRONG_FLASH_MS);
    await page.locator("#no-set").click();
    await expect(spread(page).locator(".struck")).toHaveCount(9);
    await spreadCards(page).nth(4).click();
    await expect(toast(page)).toHaveText("There is no Set here.");
    const calmBg = await holdToast(page);
    expect(calmBg, "the ruled-out toast is not the wrong colour").not.toBe(wrongColour);
    expect(calmBg, "and not transparent").not.toBe("rgba(0, 0, 0, 0)");
    await toastContrastPasses(page, calmBg);

    // The next wrong answer's toast is red again.
    await page.locator("#next").click();
    await expect.poll(async () => (await cardNames(page)).map(parse)).not.toEqual(values);
    for (const i of findTrio((await cardNames(page)).map(parse), false)) await spreadCards(page).nth(i).click();
    await expect(toast(page)).toHaveText(/^Wrong: /);
    expect(await holdToast(page), "a wrong answer after it").toBe(wrongColour);
  });
}
