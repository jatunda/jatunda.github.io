const { test, expect } = require("@playwright/test");
const { checkAxe, parse, findTrio, spreadCards, cardNames, chooseDrill, CAP_18, stackTheDeck, afterLayout, dealDone } = require("./helpers");
const { SIZES, PHONES, label } = require("./sizes");

// Next and New game share one slot in the action row (spec "Next and New
// game"): invisible while unusable but keeping its space, a large button
// for a mouse, and on a phone-width touch screen the row's free width,
// growing into room the cards leave under them.

// A button, not a window: "about 52 px tall, at least 160 px wide".
const FINE_MIN_WIDTH = 160;
const FINE_MIN_HEIGHT = 50;
const TOUCH_MIN_HEIGHT = 56;
const TOUCH_MAX_HEIGHT = 72;
const TOLERANCE = 0.5;

const slot = (page) => page.locator("#next-slot");
const nextButton = (page) => page.getByRole("button", { name: /^Next/ });
const newGameButton = (page) => page.getByRole("button", { name: /^New game/ });
const endScreen = (page) => page.getByRole("region", { name: "Game over" });
// A box on the page (scroll included).
const box = (locator) =>
  locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left + scrollX, top: r.top + scrollY, width: r.width, height: r.height };
  });

// Opens Find a Set (or drill) with Auto-advance Off, so Next waits.
async function open(page, { drill, seed = "n1" } = {}) {
  await page.addInitScript(() => localStorage.setItem("setTrainer.settings", JSON.stringify({ autoAdvance: "off", level: "easy" })));
  await page.goto(`/set_trainer.html?seed=${seed}`);
  if (drill) await chooseDrill(page, drill);
  await expect(spreadCards(page).first()).toBeVisible();
}

async function solve(page) {
  for (const i of findTrio((await cardNames(page)).map(parse), true)) await spreadCards(page).nth(i).click();
  await expect(nextButton(page)).toBeVisible();
}

test.describe("with a mouse", () => {
  test.use({ viewport: SIZES.laptop });

  test("Next keeps its space while hidden, out of the accessibility tree, and appears in place", async ({ page }) => {
    await open(page);
    // Unusable: not seen, not in the accessibility tree, Enter does nothing.
    await expect(nextButton(page)).toHaveCount(0);
    expect(await page.locator("#next").evaluate((el) => getComputedStyle(el).visibility)).toBe("hidden");
    const before = { slot: await box(slot(page)), next: await box(page.locator("#next")), board: await box(page.locator("#board")) };
    expect(before.next.width, "Next keeps its space").toBeGreaterThan(0);
    const names = await cardNames(page);
    await page.keyboard.press("Enter");
    expect(await cardNames(page)).toEqual(names);

    await solve(page);
    await afterLayout(page);
    expect(await box(slot(page)), "the slot's box").toEqual(before.slot);
    expect(await box(nextButton(page)), "Next's box").toEqual(before.next);
    expect(await box(page.locator("#board")), "the board's box").toEqual(before.board);
  });

  test("Next is big enough for a mouse", async ({ page }) => {
    await open(page);
    expect(await page.evaluate(() => matchMedia("(hover: hover) and (pointer: fine)").matches), "a fine pointer").toBe(true);
    await solve(page);
    const r = await box(nextButton(page));
    expect(r.width).toBeGreaterThanOrEqual(FINE_MIN_WIDTH);
    expect(r.height).toBeGreaterThanOrEqual(FINE_MIN_HEIGHT);
  });
});

// With a mouse in a phone-width window (under 700px), Next takes just the
// row's free width, even under 160px, so the row stays on one line and the
// cards keep their size (Eric's decision, 2026-12-10).
for (const [drill, viewport] of [
  ["Find a Set", SIZES.tiny],
  ["Set or No Set", SIZES.smallWindow],
]) {
  test.describe(`with a mouse at ${label(viewport)}`, () => {
    test.use({ viewport });

    test(`${drill}: Next fills the row's free width, under 160px, with no second line`, async ({ page }) => {
      await open(page, { drill });
      expect(await page.evaluate(() => matchMedia("(hover: hover) and (pointer: fine)").matches), "a fine pointer").toBe(true);
      await solve(page);
      await afterLayout(page);
      const m = await page.evaluate(() => {
        const r = (el) => el.getBoundingClientRect().toJSON();
        const shown = [...document.querySelectorAll(".actions button")].filter((b) => b.getClientRects().length && getComputedStyle(b).visibility !== "hidden");
        const next = document.getElementById("next");
        return { next: r(next), before: shown.slice(0, shown.indexOf(next)).map(r), controls: r(document.querySelector(".controls")) };
      });
      expect(m.before.length, "buttons before Next").toBeGreaterThan(0);
      for (const b of m.before) {
        const middle = b.top + b.height / 2;
        expect(middle > m.next.top && middle < m.next.bottom, "on Next's line").toBe(true);
      }
      expect(m.before[0].left, "the row starts at its left edge").toBeCloseTo(m.controls.left, 0);
      expect(m.next.left - m.before[m.before.length - 1].right, "Next starts after the button before it").toBeLessThanOrEqual(8 + TOLERANCE);
      expect(m.next.right, "Next reaches the row's right edge").toBeCloseTo(m.controls.right, 0);
      expect(m.next.width).toBeLessThan(FINE_MIN_WIDTH);
      expect(m.next.height).toBeGreaterThanOrEqual(FINE_MIN_HEIGHT);
    });
  });
}

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true, isMobile: true });

  for (const viewport of PHONES) {
    test.describe(label(viewport), () => {
      test.use({ viewport });

      for (const drill of ["Find a Set", "Set or No Set"]) {
        test(`${drill}: Next takes the row's free width, 56px tall or more, and grows only into room the cards leave`, async ({ page }) => {
          await open(page, { drill });
          expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches), "a touch screen").toBe(true);
          const boardBefore = await box(page.locator("#board"));
          await solve(page);
          await afterLayout(page);
          const m = await page.evaluate(() => {
            const r = (el) => el.getBoundingClientRect().toJSON();
            const shown = [...document.querySelectorAll(".actions button")].filter((b) => b.getClientRects().length && getComputedStyle(b).visibility !== "hidden");
            const next = document.getElementById("next");
            const cards = [...document.querySelectorAll("#spread .card")].map(r);
            return {
              next: r(next),
              before: shown.slice(0, shown.indexOf(next)).map(r),
              controls: r(document.querySelector(".controls")),
              actions: r(document.querySelector(".actions")),
              board: r(document.getElementById("board")),
              cardsBottom: Math.max(...cards.map((c) => c.bottom)),
              scroll: [scrollX, scrollY],
            };
          });
          // The buttons on Next's line (the row wraps on a narrow window).
          const rowMate = m.before.filter((b) => b.top + b.height / 2 > m.next.top && b.top + b.height / 2 < m.next.bottom);
          // The free width of the row: from the button before it (on its
          // line) to the row's right edge.
          expect(m.next.right, "Next reaches the row's right edge").toBeCloseTo(m.controls.right, 0);
          if (rowMate.length) {
            // The buttons beside it keep their size: the row starts at its
            // left edge, and Next fills the rest.
            expect(rowMate[0].left, "the row starts at its left edge").toBeCloseTo(m.controls.left, 0);
            expect(m.next.left - rowMate[rowMate.length - 1].right, "Next starts after the button before it").toBeLessThanOrEqual(8 + TOLERANCE);
          }
          // 56px, and taller by the room under the cards, up to 72px; on a
          // lower line of wrapped buttons, the room above is the line's above.
          const room = Math.floor(m.board.bottom - m.cardsBottom);
          const firstLine = m.before.every((b) => b.bottom > m.next.bottom - TOUCH_MIN_HEIGHT);
          expect(m.next.height, `room under the cards: ${room}px`).toBeCloseTo(firstLine ? Math.min(TOUCH_MAX_HEIGHT, TOUCH_MIN_HEIGHT + room) : TOUCH_MIN_HEIGHT, 0);
          // Its growth comes from the room under the cards, never from the
          // board: the board's box is the same, and Next covers no card.
          expect({ left: m.board.left + m.scroll[0], top: m.board.top + m.scroll[1], width: m.board.width, height: m.board.height }, "the board's box").toEqual(boardBefore);
          expect(m.next.top, "Next is below the cards").toBeGreaterThanOrEqual(m.cardsBottom);
        });
      }
    });
  }

  test.describe(`${label(SIZES.phoneShort)}, with room under the cards`, () => {
    test.use({ viewport: SIZES.phoneShort });

    test("Next grows into the room the cards leave, up to 72px, and the row keeps its height", async ({ page }) => {
      await open(page);
      // A wrong pick's toast sits above Next's place, grown as it is.
      for (const i of findTrio((await cardNames(page)).map(parse), false)) await spreadCards(page).nth(i).click();
      await expect(page.locator("#toast")).toBeVisible();
      const toast = await page.locator("#toast").evaluate((el) => el.getBoundingClientRect().bottom + scrollY);
      expect(toast, "the toast above Next").toBeLessThanOrEqual((await box(page.locator("#next"))).top);
      // Once the wrong pick has flashed and cleared:
      await expect(spreadCards(page).and(page.locator('[aria-pressed="true"]'))).toHaveCount(0);
      await solve(page);
      const board = await box(page.locator("#board"));
      const next = await box(nextButton(page));
      expect(next.height, "grown to the most").toBeCloseTo(TOUCH_MAX_HEIGHT, 0);
      expect((await box(page.locator(".actions"))).height, "the row's height").toBeCloseTo(TOUCH_MIN_HEIGHT, 0);
      // No new layout follows (no loop): the board stays as it is.
      await afterLayout(page);
      await afterLayout(page);
      expect(await box(page.locator("#board"))).toEqual(board);
    });
  });
});

// A short game: one No Set call deals the last 3 cards, and the table has no Set.
const NO_SET_15 = { top: CAP_18.slice(0, 15), only: true };

for (const [viewport, touch] of [
  [SIZES.laptop, false],
  [SIZES.phone, true],
]) {
  test.describe(`Full Game at ${label(viewport)}${touch ? ", touch" : ""}`, () => {
    test.use({ viewport, hasTouch: touch, isMobile: touch });

    test("New game takes the slot at game over, green, and Enter starts a new game", async ({ page }) => {
      await page.addInitScript(stackTheDeck, NO_SET_15);
      await page.goto("/set_trainer.html?seed=g3");
      await chooseDrill(page, "Full Game");
      await expect(spreadCards(page)).toHaveCount(12);
      await dealDone(page);
      // During the game the slot holds New game, hidden; Next is not used.
      await expect(newGameButton(page)).toHaveCount(0);
      await expect(page.locator("#next")).toBeHidden();
      const during = await box(page.locator("#new-game"));
      expect(during.width, "New game keeps its space").toBeGreaterThan(0);

      await page.getByRole("button", { name: /^No Set/ }).click();
      await expect(endScreen(page)).toBeVisible();
      await expect(newGameButton(page)).toBeVisible();
      await dealDone(page);
      // In the slot, as wide as it was. (Its height and the row's place can
      // change with the last deal's table and with the panel's room, while
      // it was still unseen.)
      const over = await box(newGameButton(page));
      expect(await newGameButton(page).evaluate((el) => el.parentElement.id)).toBe("next-slot");
      expect([over.left, over.width], "the same slot").toEqual([during.left, during.width]);
      expect(over.height).toBeGreaterThanOrEqual((touch ? TOUCH_MIN_HEIGHT : FINE_MIN_HEIGHT) - TOLERANCE);
      const cardsBottom = await page.evaluate(() => Math.max(...[...document.querySelectorAll("#spread .card")].map((c) => c.getBoundingClientRect().bottom + scrollY)));
      expect(over.top, "below the cards").toBeGreaterThanOrEqual(cardsBottom);
      // Green, with white text, readable (axe checks the contrast).
      const [bg, fg] = await newGameButton(page).evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color].map((c) => c.match(/\d+/g).map(Number)));
      expect(bg[1], "green").toBeGreaterThan(Math.max(bg[0], bg[2]) + 40);
      expect(fg, "white text").toEqual([255, 255, 255]);
      await checkAxe(page, { include: "#next-slot" });
      // The summary stays, without a New game of its own.
      await expect(endScreen(page).getByRole("term")).toHaveCount(4);
      await expect(endScreen(page).getByRole("button")).toHaveCount(0);

      const names = await cardNames(page);
      await page.keyboard.press("Enter");
      await expect(endScreen(page)).toBeHidden();
      await expect.poll(() => cardNames(page)).not.toEqual(names);
      await expect(spreadCards(page)).toHaveCount(12);
      await expect(newGameButton(page)).toHaveCount(0);
    });
  });
}
