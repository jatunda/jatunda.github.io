const { test, expect } = require("@playwright/test");
const { parse, findTrio, hasSet, pressCard, givenCards, names, spreadCards, cardNames, chooseDrill, hintButton, reveal } = require("./helpers");

const popover = (page) => page.getByRole("dialog", { name: "Settings" });
const confetti = (page) => page.locator(".confetti");

// Sets one setting from the Settings popover, e.g. setChoice(page, "Confetti", "On").
async function setChoice(page, setting, label) {
  await page.getByRole("button", { name: "Settings" }).click();
  await popover(page).getByRole("group", { name: setting }).getByRole("radio", { name: label }).check();
  await page.keyboard.press("Escape");
  await expect(popover(page)).toBeHidden();
}

// Records, from page load on, whether a confetti layer was ever added.
async function watchConfetti(page) {
  await page.addInitScript(() => {
    window.__confetti = false;
    new MutationObserver((records) => {
      for (const r of records)
        for (const n of r.addedNodes) if (n.classList && n.classList.contains("confetti")) window.__confetti = true;
    }).observe(document, { childList: true, subtree: true });
  });
}

// Replace Web Audio with a stub that counts contexts made and sounds started.
async function stubAudio(page) {
  await page.addInitScript(() => {
    window.__contexts = 0;
    window.__sounds = 0;
    const node = () => ({
      connect() { return this; },
      start() { window.__sounds++; },
      stop() {},
      frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
      gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} },
      type: "",
    });
    window.AudioContext = function () {
      window.__contexts++;
      return { currentTime: 0, state: "running", resume() {}, destination: {}, createOscillator: node, createGain: node };
    };
  });
}

// Find a Set: pick three cards that are (or are not) a Set.
async function pick(page, wantSet) {
  await expect(spreadCards(page)).toHaveCount(9);
  for (const i of findTrio((await cardNames(page)).map(parse), wantSet)) await spreadCards(page).nth(i).click();
}

const sounds = (page) => page.evaluate(() => window.__sounds);

test("Confetti On: a solve adds the confetti layer, which is gone again within 3s", async ({ page }) => {
  await page.clock.install();
  await page.goto("/set_trainer.html?seed=c1");
  // The page's clock stands still from here, so the burst's age is what
  // runFor says.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await setChoice(page, "Confetti", "On");
  await pick(page, true);
  await expect(confetti(page)).toHaveCount(1);
  await expect(confetti(page)).toHaveAttribute("aria-hidden", "true");
  // It never takes taps or space on the page.
  expect(await confetti(page).evaluate((el) => [getComputedStyle(el).pointerEvents, getComputedStyle(el).position])).toEqual([
    "none",
    "fixed",
  ]);
  await page.clock.runFor(3000);
  await expect(confetti(page)).toHaveCount(0);
});

test("Confetti Off: a solve never adds the confetti layer", async ({ page }) => {
  await watchConfetti(page);
  await page.clock.install();
  await page.goto("/set_trainer.html?seed=c1");
  await setChoice(page, "Confetti", "Off");
  await pick(page, true);
  await expect(page.getByRole("status")).toHaveText("Set!");
  await page.clock.runFor(300);
  expect(await page.evaluate(() => window.__confetti)).toBe(false);
});

test("Confetti On: a wrong pick never adds the confetti layer", async ({ page }) => {
  await watchConfetti(page);
  await page.clock.install();
  await page.goto("/set_trainer.html?seed=c1");
  await setChoice(page, "Confetti", "On");
  await pick(page, false);
  await expect(page.getByRole("status")).toContainText("Wrong: ");
  await page.clock.runFor(300);
  expect(await page.evaluate(() => window.__confetti)).toBe(false);
});

test("Confetti On: a correct No Set call adds the confetti layer, starting at the No Set button", async ({ page }) => {
  // Records where the first pieces are drawn (each piece is drawn at its
  // place with translate).
  await page.addInitScript(() => {
    window.__pieces = [];
    const translate = CanvasRenderingContext2D.prototype.translate;
    CanvasRenderingContext2D.prototype.translate = function (x, y) {
      if (window.__pieces.length < 14) window.__pieces.push([x, y]);
      return translate.call(this, x, y);
    };
  });
  for (let n = 0; ; n++) {
    expect(n, "a seed with no Set").toBeLessThan(30);
    await page.goto(`/set_trainer.html?seed=c2-${n}`);
    await chooseDrill(page, "Set or No Set");
    await expect(spreadCards(page)).toHaveCount(9);
    if (!hasSet((await cardNames(page)).map(parse))) break;
  }
  await setChoice(page, "Confetti", "On");
  await page.getByRole("button", { name: /^No Set/ }).click();
  await expect(confetti(page)).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => window.__pieces.length)).toBe(14);
  // In its first frame a piece moves at most 30px from where it starts.
  const box = await page.getByRole("button", { name: /^No Set/ }).boundingBox();
  for (const [x, y] of await page.evaluate(() => window.__pieces)) {
    expect(x, "a piece starts across the No Set button").toBeGreaterThanOrEqual(box.x - 30);
    expect(x).toBeLessThanOrEqual(box.x + box.width + 30);
    expect(y, "a piece starts on the No Set button").toBeGreaterThanOrEqual(box.y - 30);
    expect(y).toBeLessThanOrEqual(box.y + box.height + 30);
  }
});

test("Sound On: a solve chimes", async ({ page }) => {
  await stubAudio(page);
  await page.goto("/set_trainer.html?seed=c1");
  await pick(page, true);
  await expect(page.getByRole("status")).toHaveText("Set!");
  expect(await sounds(page)).toBeGreaterThan(0);
});

test("Sound Off: a solve creates no AudioContext", async ({ page }) => {
  await stubAudio(page);
  await page.goto("/set_trainer.html?seed=c1");
  await setChoice(page, "Sound", "Off");
  await pick(page, true);
  await expect(page.getByRole("status")).toHaveText("Set!");
  expect(await page.evaluate(() => window.__contexts)).toBe(0);
});

test("a Revealed Puzzle neither chimes nor throws confetti", async ({ page }) => {
  await stubAudio(page);
  await watchConfetti(page);
  await page.clock.install();
  await page.goto("/set_trainer.html?seed=c1");
  await setChoice(page, "Confetti", "On");
  await reveal(page);
  await expect(page.getByRole("status")).toContainText("Here is a Set");
  await page.clock.runFor(300);
  expect(await sounds(page)).toBe(0);
  expect(await page.evaluate(() => window.__confetti)).toBe(false);
});

test("a solve after a Hint still chimes and throws confetti", async ({ page }) => {
  await stubAudio(page);
  await watchConfetti(page);
  await page.goto("/set_trainer.html?seed=c1");
  await setChoice(page, "Confetti", "On");
  await hintButton(page).click();
  expect(await sounds(page)).toBe(0);
  await pick(page, true);
  await expect(page.getByRole("status")).toHaveText("Set!");
  expect(await sounds(page)).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.__confetti)).toBe(true);
});

test("Full Game: a found Set chimes and throws confetti", async ({ page }) => {
  await stubAudio(page);
  await page.goto("/set_trainer.html?seed=c3");
  await setChoice(page, "Confetti", "On");
  await page.getByRole("tab", { name: "Full Game" }).click();
  await expect(spreadCards(page)).toHaveCount(12);
  for (const i of findTrio((await cardNames(page)).map(parse), true)) await spreadCards(page).nth(i).click();
  await expect(page.getByRole("status")).toContainText("1 found");
  await expect(confetti(page)).toHaveCount(1);
  expect(await sounds(page)).toBeGreaterThan(0);
});

test("Complete the Card: a solve chimes and throws confetti", async ({ page }) => {
  await stubAudio(page);
  await page.goto("/set_trainer.html?seed=c4");
  await setChoice(page, "Confetti", "On");
  await page.getByRole("tab", { name: "Complete the Card" }).click();
  await expect(givenCards(page)).toHaveCount(2);
  const [a, b] = (await names(givenCards(page))).map(parse);
  // Values are on keys 1 2 3 / q w e / a s d / z x c: a row per attribute.
  for (let r = 0; r < 4; r++) await page.keyboard.press(["123", "qwe", "asd", "zxc"][r][(6 - a[r] - b[r]) % 3]);
  await expect(page.getByRole("status")).toHaveText("Set!");
  await expect(confetti(page)).toHaveCount(1);
  expect(await sounds(page)).toBeGreaterThan(0);
});

test("Full Game: game over chimes and throws a bigger, longer burst that then clears", async ({ page }) => {
  test.setTimeout(90_000);
  await stubAudio(page);
  await page.clock.install();
  await page.goto("/set_trainer.html?seed=c5");
  // The page's clock stands still from here (the moves take no time), so
  // the burst's age is what runFor says.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await setChoice(page, "Confetti", "On");
  await page.getByRole("tab", { name: "Full Game" }).click();
  await expect(spreadCards(page)).toHaveCount(12);
  const endScreen = page.getByRole("region", { name: "Game over" });
  let soundsBefore = 0;
  while (await endScreen.isHidden()) {
    soundsBefore = await sounds(page);
    const before = await cardNames(page);
    const values = before.map(parse);
    if (hasSet(values)) for (const i of findTrio(values, true)) await pressCard(page, i);
    else await page.keyboard.press("Space");
    await expect.poll(() => cardNames(page)).not.toEqual(before);
  }
  // The last move ended the game: it chimed.
  expect(await sounds(page)).toBeGreaterThan(soundsBefore);
  await expect(confetti(page)).toHaveCount(1);
  // Still falling after a small burst would have ended, gone by 3s.
  await page.clock.runFor(1300);
  await expect(confetti(page)).toHaveCount(1);
  await page.clock.runFor(1700);
  await expect(confetti(page)).toHaveCount(0);
});
