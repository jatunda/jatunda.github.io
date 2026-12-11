const { test, expect } = require("@playwright/test");
const { parse, findTrio, hasSet, pressCard, spreadCards, cardNames, cardKey, chooseDrill, dealDone } = require("./helpers");
const { SIZES, label } = require("./sizes");

// Full Game deal animation (spec "Full Game deal animation"): new cards
// slide in from the deck count to their places, or fade in under reduced
// motion. The layout is computed first, so a card ends in the box it would
// have without the animation, and keys work while it runs.

// Each card's box on the page, as it is now.
// boxes-mid-deal: these tests watch the cards move.
const cardBoxes = (page) => spreadCards(page).evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));

// How see-through a card looks: its opacity times its ancestors'.
const shownOpacity = (page, i) =>
  spreadCards(page)
    .nth(i)
    .evaluate((el) => {
      let o = 1;
      for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity);
      return o;
    });

// Stops the page's animations where they are (Chromium's animation clock),
// so a test can look at the cards mid-deal on a slow machine too.
async function freezeAnimations(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0 });
  return () => cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
}

async function open(page, seed) {
  await page.goto(`/set_trainer.html?seed=${seed}`);
  await chooseDrill(page, "Full Game");
  await expect(spreadCards(page)).toHaveCount(12);
}

// Takes the first Set on the table with its keys; waits for the refill.
async function takeSet(page) {
  const names = await cardNames(page);
  for (const i of findTrio(names.map(parse), true)) await pressCard(page, i);
  await expect.poll(() => cardNames(page)).not.toEqual(names);
}

// Takes Sets until a table has none, then makes the No Set call (3 more
// cards). Seed f3 reaches such a table.
async function noSetDeal(page) {
  for (let n = 0; hasSet((await cardNames(page)).map(parse)); n++) {
    expect(n, "seed f3 should reach a table with no Set").toBeLessThan(30);
    await takeSet(page);
    await dealDone(page);
  }
  const count = (await cardNames(page)).length;
  await page.keyboard.press("Space");
  await expect(spreadCards(page)).toHaveCount(count + 3);
}

// The three kinds of deal, each played from a new game.
const DEALS = {
  "the opening 12": { seed: "f2", deal: async () => {} },
  "the 3 that refill after a Set": { seed: "f2", deal: takeSet },
  "the 3 extra after a correct No Set call": { seed: "f3", deal: noSetDeal },
};

for (const size of [SIZES.phone, SIZES.laptop]) {
  for (const [name, { seed, deal }] of Object.entries(DEALS)) {
    test(`${label(size)}: after ${name}, every card ends in the same box as without the animation`, async ({ browser }) => {
      test.setTimeout(60_000);
      // Without the animation: reduced motion fades the cards in place.
      const boxes = {};
      for (const reducedMotion of ["no-preference", "reduce"]) {
        const context = await browser.newContext({ viewport: size, reducedMotion });
        const page = await context.newPage();
        await open(page, seed);
        await deal(page);
        await dealDone(page);
        boxes[reducedMotion] = await cardBoxes(page);
        await context.close();
      }
      expect(boxes["no-preference"]).toEqual(boxes.reduce);
    });
  }
}

test.describe("with motion", () => {
  test.use({ viewport: SIZES.phone, reducedMotion: "no-preference" });

  test("the opening deal slides the cards in, and a card's key works during it", async ({ page }) => {
    const resume = await freezeAnimations(page);
    await open(page, "f2");
    const during = await cardBoxes(page);
    // Pressed and pressed again, so it ends unraised for the comparison.
    await pressCard(page, 0);
    await expect(spreadCards(page).nth(0)).toHaveAttribute("aria-pressed", "true");
    await pressCard(page, 0);
    await expect(spreadCards(page).nth(0)).toHaveAttribute("aria-pressed", "false");
    await resume();
    await dealDone(page);
    const after = await cardBoxes(page);
    // Every card was on its way, not yet in its place.
    during.forEach((box, i) => expect(box, `card ${i}`).not.toEqual(after[i]));
  });

  test("the cards that refill after a Set slide in, and a new card's key works during it", async ({ page }) => {
    await open(page, "f2");
    await dealDone(page);
    const names = await cardNames(page);
    const trio = findTrio(names.map(parse), true);
    const resume = await freezeAnimations(page);
    for (const i of trio) await pressCard(page, i);
    await expect.poll(() => cardNames(page)).not.toEqual(names);
    const during = await cardBoxes(page);
    const key = await cardKey(page, trio[0]);
    await page.keyboard.press(key);
    await expect(spreadCards(page).nth(trio[0])).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press(key);
    await expect(spreadCards(page).nth(trio[0])).toHaveAttribute("aria-pressed", "false");
    await resume();
    await dealDone(page);
    const after = await cardBoxes(page);
    during.forEach((box, i) => (trio.includes(i) ? expect(box, `new card ${i}`).not.toEqual(after[i]) : expect(box, `card ${i}`).toEqual(after[i])));
  });
});

test.describe("with reduced motion", () => {
  test.use({ viewport: SIZES.phone, reducedMotion: "reduce" });

  test("the dealt cards fade in without moving", async ({ page }) => {
    const resume = await freezeAnimations(page);
    await open(page, "f2");
    const during = await cardBoxes(page);
    expect(await shownOpacity(page, 0)).toBeLessThan(1);
    await resume();
    await dealDone(page);
    expect(await cardBoxes(page)).toEqual(during);
    expect(await shownOpacity(page, 0)).toBe(1);
  });

  test("the cards that refill after a Set fade in without moving", async ({ page }) => {
    await open(page, "f2");
    await dealDone(page);
    const names = await cardNames(page);
    const trio = findTrio(names.map(parse), true);
    const resume = await freezeAnimations(page);
    for (const i of trio) await pressCard(page, i);
    await expect.poll(() => cardNames(page)).not.toEqual(names);
    const during = await cardBoxes(page);
    expect(await shownOpacity(page, trio[0])).toBeLessThan(1);
    await resume();
    await dealDone(page);
    expect(await cardBoxes(page)).toEqual(during);
  });
});
