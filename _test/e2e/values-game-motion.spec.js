// The Values game's motion (values-game/): with motion allowed, a Sort
// answer tosses the card and a let-go fades the tile out before the rest
// glide, while Undo snaps back; taps keep counting through the toss and
// are ignored on kept tiles during the let-go fade; under reduced motion
// every animation changes opacity only. No frame-by-frame checks: the
// timings are tuned by eye (spec "Motion"). Each test ends with no
// console errors and no request outside the page's own origin.
const { test, expect } = require("@playwright/test");
const { SIZES } = require("./sizes");
const { guardValuesGame, currentCard, sortCards, motionSettled, tapInTurn } = require("./helpers");

test.use({ viewport: SIZES.phone, reducedMotion: "no-preference" });

guardValuesGame(test);

const VALUES = require("../../values-game/values.js");
const LOT = VALUES.slice(20, 36);
const sorter = (v) => (LOT.includes(v) ? "lot" : "some");

const button = (page, name) => page.getByRole("button", { name, exact: true });
const heading = (page, name) => page.getByRole("heading", { level: 1, name, exact: true });
const count = (page) => page.locator(".foot .count");

// Taps the button named name inside the page and returns, at once, the
// animations that are then running: each as the CSS properties it
// changes. In the page, so nothing can start or end between the tap and
// the look.
const tapAndLook = (page, name) =>
  page.evaluate((name) => {
    const b = [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === name && !x.closest("[aria-hidden]"));
    b.click();
    return document.getAnimations().map((a) => [...new Set(a.effect.getKeyframes().flatMap((k) => Object.keys(k)))].filter((p) => !["offset", "computedOffset", "easing", "composite"].includes(p)).sort());
  }, name);

test("a Sort answer starts the toss: the card moves", async ({ page }) => {
  await page.goto("/values-game/");
  const running = await tapAndLook(page, "A lot");
  expect(running.flat()).toContain("transform");
  await expect(page.getByText("2 of 72", { exact: true })).toBeVisible();
});

test("several taps within one toss all count: the card number advances by the number of taps", async ({ page }) => {
  await page.goto("/values-game/");
  const first = await currentCard(page);
  // Four answers inside one 560ms toss, each on the button now on screen.
  const after = await page.evaluate(() => {
    for (const name of ["A lot", "Some", "A little", "A lot"]) [...document.querySelectorAll(".pile")].find((b) => b.textContent === name).click();
    return { tossing: document.querySelectorAll(".toss").length, step: document.querySelector(".foot .step").textContent };
  });
  expect(after.tossing).toBeGreaterThan(1);
  expect(after.step).toBe("5 of 72");
  await expect(page.getByText("5 of 72", { exact: true })).toBeVisible();
  // Undo four times: back to the first card, so each tap counted once.
  for (let n = 0; n < 4; n++) await button(page, "Undo").click();
  expect(await currentCard(page)).toBe(first);
});

// Sorts every card, LOT in A lot, and opens Narrow it to 10, at rest.
async function openPare(page) {
  await page.goto("/values-game/");
  await sortCards(page, sorter);
  await expect(heading(page, "Narrow it to 10")).toBeVisible();
  await motionSettled(page);
}

test("a let-go starts motion: the tile fades out, and the column closing up moves", async ({ page }) => {
  await openPare(page);
  const running = (await tapAndLook(page, LOT[2])).flat();
  expect(running).toContain("opacity");
  expect(running).toContain("transform");
  await expect(count(page)).toHaveText("15 left · let go of 5 more");
});

test("during the let-go fade a second tap on a kept Value changes nothing; after it, a tap lets go", async ({ page }) => {
  await openPare(page);
  // Both taps inside the 400ms fade, the second on the tile now on screen.
  const left = await page.evaluate(([a, b]) => {
    const tile = (v) => [...document.querySelectorAll(".cols .tile")].find((t) => t.textContent === v);
    tile(a).click();
    tile(b).click();
    return document.querySelector(".foot .count").textContent;
  }, [LOT[2], LOT[6]]);
  expect(left).toBe("15 left · let go of 5 more");
  await expect(count(page)).toHaveText("15 left · let go of 5 more");
  await expect(page.locator(".cols").getByRole("button", { name: LOT[6] })).toHaveCount(1);
  await expect(page.getByRole("group", { name: "Let go" }).getByRole("button")).toHaveText([LOT[2]]);
  // The fade over, the same tap lets it go.
  await button(page, LOT[6]).click();
  await expect(count(page)).toHaveText("14 left · let go of 4 more");
  await expect(page.getByRole("group", { name: "Let go" }).getByRole("button")).toHaveText([LOT[2], LOT[6]]);
});

test("Undo starts no motion: on the Sort, mid-toss, and on Narrow it to 10, mid-glide", async ({ page }) => {
  await page.goto("/values-game/");
  const first = await currentCard(page);
  // Right after an answer, its toss still flying: Undo stops it, starts none.
  expect(await tapAndLook(page, "A lot")).not.toEqual([]);
  expect(await tapAndLook(page, "Undo")).toEqual([]);
  expect(await currentCard(page)).toBe(first);

  await sortCards(page, sorter);
  await expect(heading(page, "Narrow it to 10")).toBeVisible();
  await motionSettled(page);
  expect(await tapAndLook(page, LOT[2])).not.toEqual([]);
  expect(await tapAndLook(page, "Undo")).toEqual([]);
  await expect(count(page)).toHaveText("16 left · let go of 6 more");
  await expect(page.getByRole("group", { name: "Let go" })).toHaveCount(0);
  // A bring-back glides; its Undo snaps back.
  await button(page, LOT[2]).click();
  await motionSettled(page);
  expect(await tapAndLook(page, LOT[2])).not.toEqual([]);
  expect(await tapAndLook(page, "Undo")).toEqual([]);
  await expect(count(page)).toHaveText("15 left · let go of 5 more");
});

test("while a screen fades out, taps on it are ignored: a second answer to the last card, and Back", async ({ page }) => {
  const ten = LOT.slice(0, 10);
  await page.goto("/values-game/");
  await sortCards(page, (v) => (ten.includes(v) ? "lot" : "some"), 71);
  const last = await currentCard(page);
  // The last answer, then at once a second one and Undo/Back, on the
  // screen now fading out.
  await page.evaluate((answer) => {
    const pile = (name) => [...document.querySelectorAll(".pile")].find((b) => b.textContent === name);
    pile(answer).click();
    pile("A little").click();
    document.querySelector(".undo").click();
  }, ten.includes(last) ? "A lot" : "Some");
  await expect(heading(page, "Your 10")).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveText(VALUES.filter((v) => ten.includes(v)));
  // Put them in order, twice: the second tap, on the screen fading out,
  // is ignored, so one Back returns to Your 10.
  await page.evaluate(() => {
    const go = [...document.querySelectorAll("button")].find((b) => b.textContent === "Put them in order");
    go.click();
    go.click();
  });
  await expect(heading(page, "Which matters most?")).toBeVisible();
  await button(page, "Back").click();
  await expect(heading(page, "Your 10")).toBeVisible();
  // One Back reaches the last card, answered once.
  await button(page, "Back").click();
  await expect(page.getByText("72 of 72", { exact: true })).toBeVisible();
  expect(await currentCard(page)).toBe(last);
  await button(page, "Undo").click();
  await expect(page.getByText("71 of 72", { exact: true })).toBeVisible();
});

test("a tap during a glide first finishes it: a tile the tap does not move is in its new place at once", async ({ page }) => {
  // A desktop window: 4 columns, and nothing here scrolls the page.
  await page.setViewportSize(SIZES.desktop);
  await openPare(page);
  // Let LOT[2] (third column) and LOT[3] (fourth) go: 4, 4, 3 and 3 kept.
  await button(page, LOT[2]).click();
  await button(page, LOT[3]).click();
  await expect(count(page)).toHaveText("14 left · let go of 4 more");
  await motionSettled(page);
  // Bring LOT[2] back (to the end of the third column) and, as it glides
  // there, LOT[3] (to the end of the fourth): LOT[2] stays where it is.
  const [during, settled] = await page.evaluate(async ([a, b]) => {
    const tile = (v) => [...document.querySelectorAll(".tile")].find((t) => t.textContent === v);
    tile(a).click();
    tile(b).click();
    const box = () => JSON.stringify(tile(a).getBoundingClientRect());
    const during = box();
    document.getAnimations().forEach((x) => x.finish());
    return [during, box()];
  }, [LOT[2], LOT[3]]);
  expect(during).toBe(settled);
  await expect(count(page)).toHaveText("16 left · let go of 6 more");
});

test.describe("under reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  // Notes, every frame, the CSS properties each running animation
  // changes, into window.motionSeen.
  const noteMotion = () => {
    window.motionSeen = new Set();
    const look = () => {
      for (const a of document.getAnimations()) for (const k of a.effect.getKeyframes()) for (const p of Object.keys(k)) if (!["offset", "computedOffset", "easing", "composite"].includes(p)) window.motionSeen.add(p);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  };

  test("every animation on every screen changes opacity only, and the screens still fade", async ({ page }) => {
    // Two whole Runs, each with its screen fades.
    test.slow();
    await page.addInitScript(noteMotion);
    await page.goto("/values-game/");
    await sortCards(page, sorter);
    await expect(heading(page, "Narrow it to 10")).toBeVisible();
    await motionSettled(page);
    // A let-go: the tiles that close up the column fade in at their new
    // places (LOT[2] takes LOT[0]'s).
    const fading = await page.evaluate((v) => {
      [...document.querySelectorAll(".cols .tile")].find((t) => t.textContent === v).click();
      return document.getAnimations().map((a) => a.effect.target.textContent);
    }, LOT[0]);
    expect(fading).toContain(LOT[2]);
    // Let go, bring back, and on to 10.
    await tapInTurn(page, LOT.slice(1, 3));
    await page.getByRole("group", { name: "Let go" }).getByRole("button", { name: LOT[1] }).click();
    await tapInTurn(page, [LOT[1], ...LOT.slice(3, 6)]);
    await expect(count(page)).toHaveText("Your 10");
    await motionSettled(page);
    // A screen change fades, even here: a frame on, the old screen is
    // still there, fading.
    const leaving = await page.evaluate(async () => {
      [...document.querySelectorAll("button")].find((b) => b.textContent === "Continue").click();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return { heading: document.querySelector("h1").textContent, opacity: Number(getComputedStyle(document.getElementById("app")).opacity) };
    });
    expect(leaving.heading).toBe("Narrow it to 10");
    expect(leaving.opacity).toBeLessThan(1);
    await expect(heading(page, "Your 10")).toBeVisible();
    await button(page, "Put them in order").click();
    await tapInTurn(page, LOT.slice(6, 9));
    await button(page, "Undo").click();
    await tapInTurn(page, LOT.slice(8, 15));
    await expect(heading(page, "Your top 10")).toBeVisible();
    // Try again, and on to Make it 10: picks and unpicks.
    await button(page, "Try again").click();
    await expect(heading(page, "How much does this matter to you?")).toBeVisible();
    await sortCards(page, (v) => (LOT.slice(0, 4).includes(v) ? "lot" : VALUES.slice(40, 60).includes(v) ? "some" : "little"));
    await expect(heading(page, "Make it 10")).toBeVisible();
    await tapInTurn(page, [...VALUES.slice(40, 46), LOT[0], VALUES[46]]);
    await expect(count(page)).toHaveText("Your 10");
    await motionSettled(page);
    expect([...(await page.evaluate(() => [...window.motionSeen]))]).toEqual(["opacity"]);
  });
});
