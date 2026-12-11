const { test, expect } = require("@playwright/test");
const { parse, isSet, findTrio, hasSet, findPairs, spreadCards, givenCards, names, cardNames, chooseDrill, levelButton, CAP_18, completer, stackTheDeck, pageScrolls, afterLayout, dealDone, autoAdvance } = require("./helpers");
const { SIZES, BOUNDARIES } = require("./sizes");

// The page fits the window: no scroll either way.
async function expectNoScroll(page, where) {
  const m = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    scrollWidth: document.documentElement.scrollWidth,
    innerHeight,
    innerWidth,
  }));
  expect(m.scrollHeight, `${where}: page height`).toBeLessThanOrEqual(m.innerHeight);
  expect(m.scrollWidth, `${where}: page width`).toBeLessThanOrEqual(m.innerWidth);
}

// The cards (tray and Spread together) sit centred in the room left for
// them (between the controls above and below, and the play area's sides),
// give or take the rounding to whole pixels.
async function expectCentred(page, where) {
  const { room, cards } = await page.evaluate(() => ({
    room: document.getElementById("board").getBoundingClientRect().toJSON(),
    cards: document.querySelector("#board .cards").getBoundingClientRect().toJSON(),
  }));
  expect(Math.abs(cards.left - room.left - (room.right - cards.right)), `${where}: across`).toBeLessThanOrEqual(3);
  expect(Math.abs(cards.top - room.top - (room.bottom - cards.bottom)), `${where}: up and down`).toBeLessThanOrEqual(3);
}

// Each Spread card's place: its grid cell (column and row, counted from the
// distinct left and top edges on screen), its key hint and its box, once
// a deal has landed.
const places = async (page) => {
  await dealDone(page);
  return spreadCards(page).evaluateAll((buttons) => {
    const boxes = buttons.map((b) => b.getBoundingClientRect());
    const rank = (values) => {
      const distinct = [...new Set(values.map(Math.round))].sort((a, b) => a - b);
      return (v) => distinct.indexOf(Math.round(v));
    };
    const col = rank(boxes.map((r) => r.left));
    const row = rank(boxes.map((r) => r.top));
    return buttons.map((b, i) => ({
      cell: [col(boxes[i].left), row(boxes[i].top)],
      key: b.parentElement.querySelector(".key").textContent,
      box: [boxes[i].left, boxes[i].top, boxes[i].width, boxes[i].height],
    }));
  });
};

// One Full Game move, as a user who reads the card names: take the first
// Set, or make a No Set call when there is none. Waits for the table to change.
async function move(page) {
  const names = await cardNames(page);
  const values = names.map(parse);
  if (hasSet(values)) for (const i of findTrio(values, true)) await spreadCards(page).nth(i).click();
  else await page.getByRole("button", { name: /^No Set/ }).click();
  await expect.poll(() => cardNames(page)).not.toEqual(names);
}

// Plays (taking the first Set each time) until the table has no Set.
async function playToNoSet(page) {
  for (let n = 0; hasSet((await cardNames(page)).map(parse)); n++) {
    expect(n, "the seed should soon reach a table with no Set").toBeLessThan(10);
    await move(page);
  }
}

const LEVELLED = ["Pick the Completer", "Pair Up", "Find a Set", "Set or No Set"];

for (const viewport of [SIZES.phone, SIZES.laptop]) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test("every Drill and Level fits the window without scrolling", async ({ page }) => {
      await page.goto("/set_trainer.html?seed=c1");
      await chooseDrill(page, "Complete the Card");
      await expect(page.getByRole("group", { name: "Completing card" })).toBeVisible();
      await expectNoScroll(page, "Complete the Card");
      for (const drill of LEVELLED) {
        await chooseDrill(page, drill);
        for (const level of ["Easy", "Medium", "Hard"]) {
          await levelButton(page, level).click();
          await expect(levelButton(page, level)).toHaveAttribute("aria-pressed", "true");
          await expectNoScroll(page, `${drill}, ${level}`);
          await expectCentred(page, `${drill}, ${level}`);
        }
      }
    });
  });
}

test.describe("Full Game growth", () => {
  // Seed g14 deals a first table with no Set.
  test.describe("where the new line fits at the current size", () => {
    test.use({ viewport: SIZES.desktop });

    test("after a correct No Set call, the first 12 cards keep their cells, keys and screen positions", async ({ page }) => {
      await page.goto("/set_trainer.html?seed=g14");
      await chooseDrill(page, "Full Game");
      await playToNoSet(page);
      await expect(spreadCards(page)).toHaveCount(12);
      const before = await places(page);
      await page.getByRole("button", { name: /^No Set/ }).click();
      await expect(spreadCards(page)).toHaveCount(15);
      const after = await places(page);
      expect(after.slice(0, 12)).toEqual(before);
      await expectNoScroll(page, "15 cards");
    });
  });
});

// Each Spread card's drawing: its viewBox, and the centre of each symbol.
const drawings = (page) =>
  spreadCards(page).evaluateAll((buttons) =>
    buttons.map((b) => ({
      viewBox: b.querySelector("svg").getAttribute("viewBox"),
      symbols: Array.from(b.querySelectorAll("path")).map((p) => {
        const r = p.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
      }),
    }))
  );

test("landscape cards stand their symbols side by side, and a resize redraws them", async ({ page }) => {
  // A wide, short window: Find a Set's 12 cards go landscape.
  await page.setViewportSize(SIZES.laptopTall);
  await page.goto("/set_trainer.html?seed=c2");
  await levelButton(page, "Hard").click();
  await expect(spreadCards(page)).toHaveCount(12);
  const landscape = await drawings(page);
  for (const card of landscape) {
    expect(card.viewBox).toBe("0 0 140 100");
    for (const s of card.symbols) {
      expect(s.h).toBeGreaterThan(s.w); // each symbol stands upright
      expect(Math.abs(s.y - card.symbols[0].y)).toBeLessThan(1); // in a row
    }
    const xs = card.symbols.map((s) => s.x);
    expect(new Set(xs.map(Math.round)).size).toBe(xs.length);
  }
  await dealDone(page);
  const box = await spreadCards(page).first().boundingBox();
  expect(box.width).toBeGreaterThan(box.height);

  // A tall, narrow window: the same cards go portrait, symbols stacked.
  const names = await cardNames(page);
  await page.setViewportSize(SIZES.phone);
  await expect.poll(async () => (await drawings(page))[0].viewBox).toBe("0 0 100 140");
  expect(await cardNames(page)).toEqual(names);
  for (const card of await drawings(page)) {
    expect(card.viewBox).toBe("0 0 100 140");
    for (const s of card.symbols) {
      expect(s.w).toBeGreaterThan(s.h);
      expect(Math.abs(s.x - card.symbols[0].x)).toBeLessThan(1);
    }
  }
  await expectNoScroll(page, "after the resize");
});

test("a long wrong-answer message and a selection do not move the cards", async ({ page }) => {
  await page.setViewportSize(SIZES.phone);
  await page.goto("/set_trainer.html?seed=c3");
  await chooseDrill(page, "Pick the Completer");
  await levelButton(page, "Hard").click();
  await expect(spreadCards(page)).toHaveCount(9);
  const before = await places(page);
  const status = page.getByRole("status");
  // A wrong card: the message names every attribute that is off.
  const given = await page.getByRole("group", { name: "Given cards" }).getByRole("img").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
  const [a, b] = given.map(parse);
  const values = (await cardNames(page)).map(parse);
  const offBy = (c) => [0, 1, 2, 3].filter((i) => (a[i] + b[i] + c[i]) % 3 !== 0).length;
  const worst = values.reduce((best, c, i) => (offBy(c) > offBy(values[best]) ? i : best), 0);
  await spreadCards(page).nth(worst).click();
  await expect(status).toHaveText(/^Wrong: .*, /);
  await expect(page.locator("#toast")).toBeVisible();
  await expect(spreadCards(page).and(page.locator(".wrong"))).toHaveCount(0); // the flash ends
  // and the picked card has slid back down (its lift is a short transition).
  await expect.poll(() => spreadCards(page).evaluateAll((bs) => bs.some((b) => b.getAnimations().length))).toBe(false);
  expect(await places(page)).toEqual(before);
});

// The board's grid direction and card orientation.
const shape = (page) => page.locator("#board").evaluate((b) => [b.dataset.lines, b.dataset.orientation]);

test.describe("Full Game plans for 18 cards", () => {
  test.use({ viewport: SIZES.phone });

  test("on a phone it deals 3 columns of landscape cards, which keep their places as the table grows", async ({ page }) => {
    await page.addInitScript(stackTheDeck, { top: CAP_18 });
    await page.goto("/set_trainer.html?seed=c4");
    await chooseDrill(page, "Full Game");
    await expect(spreadCards(page)).toHaveCount(12);
    // Plain best fit for 12 cards would be 3 rows of portrait cards; those
    // would be tiny at 18. Planned for 18, it is 3 columns of landscape cards.
    expect(await shape(page)).toEqual(["columns", "landscape"]);
    const at12 = await places(page);
    expect(at12[0].box[2]).toBeGreaterThan(at12[0].box[3]);

    // 15 cards: the new row fits at the same size. The cards keep their
    // cells, keys and size (the grid moves up only as far as the new row needs).
    await page.getByRole("button", { name: /^No Set/ }).click();
    await expect(spreadCards(page)).toHaveCount(15);
    const at15 = await places(page);
    const cellKeyAndSize = (p) => ({ cell: p.cell, key: p.key, size: p.box.slice(2) });
    expect(at15.slice(0, 12).map(cellKeyAndSize)).toEqual(at12.map(cellKeyAndSize));
    for (const p of at15.slice(12)) expect(p.cell[1]).toBe(4);
    await expectNoScroll(page, "15 cards");

    // 18 cards: the cards shrink to fit the new row, in the same cells
    // with the same keys, and the direction and orientation stay.
    await page.getByRole("button", { name: /^No Set/ }).click();
    await expect(spreadCards(page)).toHaveCount(18);
    const at18 = await places(page);
    const cellAndKey = (p) => ({ cell: p.cell, key: p.key });
    expect(at18.slice(0, 15).map(cellAndKey)).toEqual(at15.map(cellAndKey));
    for (const p of at18.slice(15)) expect(p.cell[1]).toBe(5);
    expect(at18[0].box[2]).toBeLessThan(at15[0].box[2]);
    expect(await shape(page)).toEqual(["columns", "landscape"]);
    await expectNoScroll(page, "18 cards");
  });
});

for (const viewport of [SIZES.phone, SIZES.laptop]) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test("Full Game fits the window at 15, 18 and 21 cards (after No Set calls)", async ({ page }) => {
      await page.addInitScript(stackTheDeck, { top: CAP_18 });
      await page.goto("/set_trainer.html?seed=c4");
      await chooseDrill(page, "Full Game");
      await expect(spreadCards(page)).toHaveCount(12);
      for (const count of [15, 18, 21]) {
        expect(hasSet((await cardNames(page)).map(parse))).toBe(false);
        await page.getByRole("button", { name: /^No Set/ }).click();
        await expect(spreadCards(page)).toHaveCount(count);
        await expectNoScroll(page, `${count} cards`);
      }
    });
  });
}

// A found Set at 15 cards is not refilled: the last line fills the gaps.
// The deck is stacked so that after a No Set call the table holds the Set
// at places 1, 5 and 12 (one card in the last line, two outside it).
const CAP_12_THEN_SET = [...CAP_18.slice(0, 12), completer(CAP_18[1], CAP_18[5])];
const EVIDENCE = process.env.EVIDENCE_DIR;

for (const viewport of [SIZES.phone, SIZES.laptop]) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test("Full Game: a Set found at 15 cards is filled from the last line; the other cards keep their places and keys", async ({ page }) => {
      await page.addInitScript(stackTheDeck, { top: CAP_12_THEN_SET });
      await page.goto("/set_trainer.html?seed=c4");
      await chooseDrill(page, "Full Game");
      await page.getByRole("button", { name: /^No Set/ }).click();
      await expect(spreadCards(page)).toHaveCount(15);
      const shape15 = await shape(page);
      const names = await cardNames(page);
      const before = await places(page);
      const trio = [1, 5, 12];
      if (EVIDENCE) await page.screenshot({ path: `${EVIDENCE}/${viewport.width}-15-before.png` });
      for (const i of trio) await spreadCards(page).nth(i).click();
      await expect(spreadCards(page)).toHaveCount(12);
      await expect(spreadCards(page).and(page.locator(".dealt"))).toHaveCount(0); // no new cards
      if (EVIDENCE) await page.screenshot({ path: `${EVIDENCE}/${viewport.width}-15-after.png` });
      const after = await places(page);
      const now = await cardNames(page);
      const cellAndKey = (p) => ({ cell: p.cell, key: p.key });
      // Cards 13 and 14 (the rest of the last line) move into the gaps.
      expect([now[1], now[5]]).toEqual([names[13], names[14]]);
      for (let i = 0; i < 12; i++) {
        expect(cellAndKey(after[i]), `place ${i}`).toEqual(cellAndKey(before[i]));
        if (!trio.includes(i)) expect(now[i]).toBe(names[i]);
      }
      expect(await shape(page)).toEqual(shape15);
      await expectNoScroll(page, "12 cards after 15");
    });
  });
}

// Full Game growth moves the existing cards as little as possible: while
// the cards keep their size, the grid stays where it was unless the new
// line would not fit there, and then it moves only until its far edge
// meets the board's edge (spec "Full Game growth").
for (const viewport of [SIZES.laptopTall, SIZES.tablet, SIZES.phone]) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test("Full Game growth at the same card size moves the existing cards only as far as the new line needs", async ({ page }) => {
      await page.addInitScript(stackTheDeck, { top: CAP_18 });
      await page.goto("/set_trainer.html?seed=c4");
      await chooseDrill(page, "Full Game");
      await expect(spreadCards(page)).toHaveCount(12);
      const grid = () =>
        page.evaluate(() => ({
          room: document.getElementById("board").getBoundingClientRect().toJSON(),
          cards: document.querySelector("#board .cards").getBoundingClientRect().toJSON(),
        }));
      let sameSizeGrowths = 0;
      for (const count of [15, 18]) {
        const before = await places(page);
        await page.getByRole("button", { name: /^No Set/ }).click();
        await expect(spreadCards(page)).toHaveCount(count);
        const after = (await places(page)).slice(0, before.length);
        if (after[0].box[2] !== before[0].box[2]) continue; // the cards shrank: a new layout
        sameSizeGrowths++;
        const { room, cards } = await grid();
        const dx = after[0].box[0] - before[0].box[0];
        const dy = after[0].box[1] - before[0].box[1];
        if (EVIDENCE) await page.screenshot({ path: `${EVIDENCE}/growth-${viewport.width}x${viewport.height}-${count}.png` });
        // Every existing card moves by the same step, if at all.
        for (const [i, p] of after.entries()) {
          expect(p.box[0] - before[i].box[0], `${count} cards, card ${i} across`).toBeCloseTo(dx, 0);
          expect(p.box[1] - before[i].box[1], `${count} cards, card ${i} up and down`).toBeCloseTo(dy, 0);
        }
        // A move goes back toward the start, and only until the grid's far
        // edge meets the board's edge: no further.
        expect(dx, `${count} cards: across`).toBeLessThanOrEqual(0);
        expect(dy, `${count} cards: up and down`).toBeLessThanOrEqual(0);
        if (dx < 0) expect(Math.abs(room.right - cards.right), `${count} cards: right edge`).toBeLessThanOrEqual(1);
        if (dy < 0) expect(Math.abs(room.bottom - cards.bottom), `${count} cards: bottom edge`).toBeLessThanOrEqual(1);
        expect(cards.right, `${count} cards: inside the board across`).toBeLessThanOrEqual(room.right + 1);
        expect(cards.bottom, `${count} cards: inside the board up and down`).toBeLessThanOrEqual(room.bottom + 1);
        await expectNoScroll(page, `${count} cards`);
      }
      expect(sameSizeGrowths, "at least one growth keeps the card size").toBeGreaterThan(0);
    });
  });
}

// A window too short for cards of a usable size (Eric's decision): the
// page scrolls, so the header, Instructions and deck count can go off the
// top, and the board is sized so that, scrolled to it, the cards and
// buttons all fit the window. The cards never leave the board.
const MIN_CARD_SIDE = 44;
async function expectPlayableAfterScroll(page, where, minSide = MIN_CARD_SIDE) {
  await dealDone(page);
  await page.locator("#board").evaluate((b) => b.scrollIntoView({ block: "start" }));
  const m = await page.evaluate(() => {
    const box = (el) => el.getBoundingClientRect().toJSON();
    const shown = (el) => el.getClientRects().length > 0;
    return {
      board: box(document.getElementById("board")),
      cards: [...document.querySelectorAll("#board .card")].filter(shown).map(box),
      controls: [...document.querySelectorAll(".actions button")].filter(shown).map(box),
      innerWidth,
      innerHeight,
    };
  });
  const { board } = m;
  for (const [i, c] of m.cards.entries()) {
    expect(Math.min(c.width, c.height), `${where}: card ${i} size`).toBeGreaterThanOrEqual(minSide * 0.75 - 1); // tray cards are 3/4 size
    expect(c.left >= board.left - 1 && c.right <= board.right + 1 && c.top >= board.top - 1 && c.bottom <= board.bottom + 1, `${where}: card ${i} inside the board`).toBe(true);
  }
  for (const [i, c] of [...m.cards, ...m.controls].entries())
    expect(c.left >= -1 && c.top >= -1 && c.right <= m.innerWidth + 1 && c.bottom <= m.innerHeight + 1, `${where}: item ${i} in the window after scrolling`).toBe(true);
  const sizes = await spreadCards(page).evaluateAll((bs) => bs.map((b) => Math.min(b.offsetWidth, b.offsetHeight)));
  for (const s of sizes) expect(s, `${where}: Spread card size`).toBeGreaterThanOrEqual(minSide);
}

for (const viewport of [SIZES.landscapeSmall, SIZES.phoneSmall, SIZES.landscapeShort]) {
  test.describe(`a short window, ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test("Set or No Set, Hard: scrolled to the board, the cards and buttons fit the window", async ({ page }) => {
      await page.goto("/set_trainer.html?seed=c1");
      await chooseDrill(page, "Set or No Set");
      await levelButton(page, "Hard").click();
      await expect(spreadCards(page)).toHaveCount(12);
      if (EVIDENCE) await page.screenshot({ path: `${EVIDENCE}/short-${viewport.width}x${viewport.height}-set-or-no-set-top.png` });
      await expectPlayableAfterScroll(page, "Set or No Set, Hard");
      if (EVIDENCE) await page.screenshot({ path: `${EVIDENCE}/short-${viewport.width}x${viewport.height}-set-or-no-set-scrolled.png` });
    });

    test("Pick the Completer, Hard: the given tray stays with the cards", async ({ page }) => {
      await page.goto("/set_trainer.html?seed=c1");
      await chooseDrill(page, "Pick the Completer");
      await levelButton(page, "Hard").click();
      await expect(spreadCards(page)).toHaveCount(9);
      await expectPlayableAfterScroll(page, "Pick the Completer, Hard");
      if (EVIDENCE) await page.screenshot({ path: `${EVIDENCE}/short-${viewport.width}x${viewport.height}-pick-the-completer-scrolled.png` });
    });

    test("Full Game at 12 to 21 cards: scrolled to the board, the cards and buttons fit the window", async ({ page }) => {
      await page.addInitScript(stackTheDeck, { top: CAP_18 });
      await page.goto("/set_trainer.html?seed=c4");
      await chooseDrill(page, "Full Game");
      await expect(spreadCards(page)).toHaveCount(12);
      await expectPlayableAfterScroll(page, "12 cards");
      for (const count of [15, 18, 21]) {
        await page.getByRole("button", { name: /^No Set/ }).click();
        await expect(spreadCards(page)).toHaveCount(count);
        // 21 cards in 320px are 7 rows of landscape cards: where the
        // window's height leaves too little room for them at 44px, the
        // board grows.
        await expectPlayableAfterScroll(page, `${count} cards`);
      }
      if (EVIDENCE) await page.screenshot({ path: `${EVIDENCE}/short-${viewport.width}x${viewport.height}-full-game-21-scrolled.png` });
    });
  });
}

test.describe("a short window, then room again", () => {
  test.use({ viewport: SIZES.landscapeSmall });

  test("the page stops scrolling on a taller window", async ({ page }) => {
    await page.goto("/set_trainer.html?seed=c1");
    await chooseDrill(page, "Set or No Set");
    await levelButton(page, "Hard").click();
    await expect(spreadCards(page)).toHaveCount(12);
    expect(await pageScrolls(page)).toBe(true);
    await page.setViewportSize({ ...SIZES.landscapeSmall, height: SIZES.tablet.height });
    await expect.poll(() => pageScrolls(page)).toBe(false);
    await expectCentred(page, "taller window");
    await page.setViewportSize(SIZES.landscapeSmall);
    await expect.poll(() => pageScrolls(page)).toBe(true);
  });
});

// Scrolled down to the board on a short window, a new layout (a new
// Puzzle, a new Drill, a Full Game's new line) keeps the scroll position:
// the cards and buttons stay on screen.
test.describe("a short window keeps its scroll position", () => {
  test.use({ viewport: SIZES.landscapeShort });
  const toBottom = (page) => page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  const scrollY = (page) => page.evaluate(() => scrollY);
  // The button is on screen, top to bottom.
  async function expectOnScreen(page, selector, where) {
    const box = await page.locator(selector).evaluate((el) => el.getBoundingClientRect().toJSON());
    const height = await page.evaluate(() => innerHeight);
    expect(box.top >= 0 && box.bottom <= height, `${where}: ${selector} on screen (top ${box.top}, bottom ${box.bottom})`).toBe(true);
  }

  test("Next, auto-advance and a Drill change", async ({ page }) => {
    // Instructions collapsed for both Drills, so the page above the board
    // keeps its height across the Drill change.
    await page.addInitScript(() =>
      localStorage.setItem("setTrainer.instructions", JSON.stringify({ "find-a-set": { completed: 0, open: false }, "set-or-no-set": { completed: 0, open: false } }))
    );
    await page.clock.install();
    await page.goto("/set_trainer.html?seed=c1");
    await chooseDrill(page, "Find a Set");
    await toBottom(page);
    const y = await scrollY(page);
    expect(y, "the page scrolls").toBeGreaterThan(0);

    // Next.
    const names = await cardNames(page);
    while ((await page.locator("#hint").textContent()) !== "Reveal answer") await page.locator("#hint").click();
    await page.locator("#hint").click();
    await page.locator("#next").click();
    await expect.poll(() => cardNames(page)).not.toEqual(names);
    expect(await scrollY(page), "after Next").toBe(y);
    await expectOnScreen(page, "#next", "after Next");

    // Auto-advance after a solve.
    const now = await cardNames(page);
    for (const i of findTrio(now.map(parse), true)) await spreadCards(page).nth(i).click();
    await autoAdvance(page);
    await expect.poll(() => cardNames(page)).not.toEqual(now);
    expect(await scrollY(page), "after auto-advance").toBe(y);
    await expectOnScreen(page, "#next", "after auto-advance");

    // A Drill change from the select, picked by the keyboard while
    // scrolled down.
    await page.locator("#drill-select").evaluate((s) => s.focus({ preventScroll: true }));
    await page.keyboard.press("ArrowDown");
    await expect(page.locator("#drill-select")).toHaveValue("set-or-no-set");
    expect(await scrollY(page), "after a Drill change").toBe(y);
    await expectOnScreen(page, "#next", "after a Drill change");
    if (EVIDENCE) await page.screenshot({ path: `${EVIDENCE}/h1-740x340-after-drill-change.png` });
  });

  test("Full Game: a new line", async ({ page }) => {
    await page.addInitScript(stackTheDeck, { top: CAP_18 });
    await page.goto("/set_trainer.html?seed=c4");
    await chooseDrill(page, "Full Game");
    await expect(spreadCards(page)).toHaveCount(12);
    await toBottom(page);
    const y = await scrollY(page);
    expect(y, "the page scrolls").toBeGreaterThan(0);
    for (const count of [15, 18]) {
      await page.getByRole("button", { name: /^No Set/ }).click();
      await expect(spreadCards(page)).toHaveCount(count);
      expect(await scrollY(page), `${count} cards`).toBe(y);
      await expectOnScreen(page, "#no-set", `${count} cards`);
    }
    if (EVIDENCE) await page.screenshot({ path: `${EVIDENCE}/h1-740x340-full-game-18.png` });
  });

  // A scroll the page makes stops a phone's momentum scroll, so a new
  // layout that leaves the scroll position where it was makes none.
  test("a new layout at the top of the page does not scroll it", async ({ page }) => {
    await page.addInitScript(() => {
      window.scrollCalls = 0;
      const scrollTo = window.scrollTo.bind(window);
      window.scrollTo = (...args) => {
        window.scrollCalls++;
        scrollTo(...args);
      };
    });
    await page.goto("/set_trainer.html?seed=c1");
    await chooseDrill(page, "Find a Set");
    expect(await pageScrolls(page), "the page scrolls").toBe(true);
    expect(await scrollY(page)).toBe(0);
    await page.evaluate(() => (window.scrollCalls = 0));
    const names = await cardNames(page);
    // Clicked from script: Playwright's click would scroll to the button.
    await page.evaluate(() => {
      const hint = document.getElementById("hint");
      while (hint.textContent !== "Reveal answer") hint.click();
      hint.click();
      document.getElementById("next").click();
    });
    await expect.poll(() => cardNames(page)).not.toEqual(names);
    expect(await page.evaluate(() => window.scrollCalls), "scrolls the page made").toBe(0);
    expect(await scrollY(page)).toBe(0);
  });
});

// On a very short window the board grows so the cards keep 44px (Eric's
// decision; the layout sweep checks every Drill's sizes). The same
// scroll-keeping rules hold: scrolled to the bottom, Hint turning into
// Reveal answer keeps Next on screen, and Next and auto-advance keep the
// scroll position, with Next on screen. Played at the Level each Drill
// opens with, except at 280x400: there Find a Set and Pick the Completer
// fit the window without scrolling below Hard since the status line went
// (Eric's decision, 2026-12-10), so it plays Hard, where every Drill
// still scrolls.
const VERY_SHORT_LEVEL = new Map([[SIZES.tiny, "Hard"]]);
for (const viewport of [SIZES.veryShortSmall, SIZES.veryShort, SIZES.veryShortWide, SIZES.tiny]) {
  test.describe(`a very short window, ${viewport.width}x${viewport.height}, the board grown`, () => {
    test.use({ viewport });
    const scrollY = (page) => page.evaluate(() => scrollY);
    // Next's place, its slot, whole on screen and uncovered (Next is
    // invisible, and so never under the pointer, until it can be used).
    const nextOnScreen = (page) =>
      page.locator("#next-slot").evaluate((el) => {
        const r = el.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= innerHeight && el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
      });
    // Clicked from script: Playwright's click would scroll to the element.
    const clickInPlace = (page, selector) => page.locator(selector).evaluate((el) => el.click());

    // The Spread cards that answer the Puzzle, as a user reads them, or
    // null for a No Set call.
    async function answer(page) {
      const values = (await cardNames(page)).map(parse);
      const given = (await names(givenCards(page))).map(parse);
      if (given.length === 2) return [values.findIndex((v) => isSet(given[0], given[1], v))];
      if (given.length === 1) return findPairs(given[0], values)[0];
      return hasSet(values) ? findTrio(values, true) : null;
    }

    for (const drill of LEVELLED) {
      test(`${drill}: scrolled to the bottom, Next and auto-advance keep the scroll position and Next on screen`, async ({ page }) => {
        await page.clock.install();
        await page.goto("/set_trainer.html?seed=c1");
        await chooseDrill(page, drill);
        const level = VERY_SHORT_LEVEL.get(viewport);
        if (level) await levelButton(page, level).click();
        await afterLayout(page);
        expect(Math.min(...(await spreadCards(page).evaluateAll((bs) => bs.map((b) => Math.min(b.offsetWidth, b.offsetHeight))))), "cards' short side").toBeGreaterThanOrEqual(MIN_CARD_SIDE);
        await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
        expect(await scrollY(page), "the page is scrolled").toBeGreaterThan(0);
        expect(await nextOnScreen(page), "Next on screen at the bottom").toBe(true);

        // Hint turns into Reveal answer, which may wrap the buttons: Next
        // stays on screen.
        while ((await page.locator("#hint").textContent()) !== "Reveal answer") await clickInPlace(page, "#hint");
        await afterLayout(page);
        expect(await nextOnScreen(page), "Next on screen after Hint turns into Reveal answer").toBe(true);
        await clickInPlace(page, "#hint");
        await expect(page.locator("#next")).toBeEnabled();
        let y = await scrollY(page);
        let shown = await cardNames(page);
        await clickInPlace(page, "#next");
        await expect.poll(() => cardNames(page)).not.toEqual(shown);
        await afterLayout(page);
        // Where Reveal answer had wrapped the buttons, Hint unwraps them
        // and the page is a little shorter: scrolled to its new bottom.
        const bottom = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
        expect(await scrollY(page), "after Next").toBe(Math.min(y, bottom));
        expect(await nextOnScreen(page), "Next on screen after Next").toBe(true);
        if (EVIDENCE) await page.screenshot({ path: `${EVIDENCE}/n1-${viewport.width}x${viewport.height}-${drill.replace(/ /g, "-").toLowerCase()}-after-next.png` });

        // Auto-advance after a right answer.
        y = await scrollY(page);
        shown = await cardNames(page);
        const picks = await answer(page);
        if (picks) for (const i of picks) await spreadCards(page).nth(i).evaluate((el) => el.click());
        else await clickInPlace(page, "#no-set");
        await autoAdvance(page);
        await expect.poll(() => cardNames(page)).not.toEqual(shown);
        await afterLayout(page);
        expect(await scrollY(page), "after auto-advance").toBe(y);
        expect(await nextOnScreen(page), "Next on screen after auto-advance").toBe(true);
      });
    }
  });
}

// A Full Game on a window where 18 cards of 44px need a grown board: the
// board grows at the deal for 18 cards, so scrolled to the bottom, new
// lines keep the buttons on screen (QA: at 280x400 the
// board grew at 18 cards and pushed them below the window); where 21
// cards grow it further, the page follows No Set.
for (const viewport of [SIZES.phoneSmall, SIZES.tiny, SIZES.veryShort]) {
  test.describe(`${viewport.width}x${viewport.height}, Full Game on a grown board`, () => {
    test.use({ viewport });
    const onScreen = (page, selector) =>
      page.locator(selector).evaluate((el) => {
        const r = el.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= innerHeight;
      });

    test("scrolled to the bottom, No Set calls up to 21 cards keep the buttons on screen", async ({ page }) => {
      await page.addInitScript(stackTheDeck, { top: CAP_18 });
      await page.goto("/set_trainer.html?seed=c4");
      await chooseDrill(page, "Full Game");
      await expect(spreadCards(page)).toHaveCount(12);
      await afterLayout(page);
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      expect(await page.evaluate(() => scrollY), "the page is scrolled").toBeGreaterThan(0);
      const buttonsTop = () => page.locator("#no-set").evaluate((el) => el.getBoundingClientRect().top);
      const atDeal = await buttonsTop();
      for (const count of [15, 18, 21]) {
        // Clicked from script: Playwright's click would scroll to it.
        await page.locator("#no-set").evaluate((el) => el.click());
        await expect(spreadCards(page)).toHaveCount(count);
        await afterLayout(page);
        // Up to 18 cards the board neither grows nor shrinks.
        if (count <= 18) expect(await buttonsTop(), `${count} cards: the buttons where they were at the deal`).toBe(atDeal);
        expect(await onScreen(page, "#no-set"), `${count} cards: No Set on screen`).toBe(true);
        if (EVIDENCE) await page.screenshot({ path: `${EVIDENCE}/p1-${viewport.width}x${viewport.height}-full-game-${count}-bottom.png` });
      }
    });
  });
}

// Full Game decides at the deal whether the page scrolls, planning for 18
// cards, so the page does not start scrolling halfway through a game with
// cards already too small to play (QA: 400x480 scrolled only at 18 cards,
// with 53 x 37 cards). 400x440 scrolls from the deal though its 12 cards
// would fit at 52px: 18 would be 37px. 400x480 (since the status line
// went) and 360x560 have room for 18 cards of 44px under the header, so
// they do not scroll; 21 cards at 360x560 are smaller (the plan is for 18).
for (const [viewport, scrolling, min21] of [
  [BOUNDARIES.fullGameScrollsAtDeal, true, MIN_CARD_SIDE],
  [BOUNDARIES.fullGameJustFits, false, MIN_CARD_SIDE],
  [BOUNDARIES.fullGameFitsAtDeal, false, 37],
]) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test(`Full Game decides on scrolling at the deal (${scrolling ? "it scrolls" : "it does not"}) and keeps it as the table grows to 21 cards`, async ({ page }) => {
      await page.addInitScript(stackTheDeck, { top: CAP_18 });
      await page.goto("/set_trainer.html?seed=c4");
      await chooseDrill(page, "Full Game");
      await expect(spreadCards(page)).toHaveCount(12);
      const atDeal = await pageScrolls(page);
      expect(atDeal, "the page scrolls from the deal").toBe(scrolling);
      await expectPlayableAfterScroll(page, "12 cards");
      for (const count of [15, 18, 21]) {
        await page.getByRole("button", { name: /^No Set/ }).click();
        await expect(spreadCards(page)).toHaveCount(count);
        expect(await pageScrolls(page), `${count} cards: the page scrolls as at the deal`).toBe(atDeal);
        await expectPlayableAfterScroll(page, `${count} cards`, count === 21 ? min21 : MIN_CARD_SIDE);
      }
      if (EVIDENCE) await page.screenshot({ path: `${EVIDENCE}/h4-${viewport.width}x${viewport.height}-full-game-21-scrolled.png` });
    });
  });
}
