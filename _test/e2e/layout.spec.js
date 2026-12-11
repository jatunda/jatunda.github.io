const { test, expect } = require("@playwright/test");
const { checkAxe, spreadCards, levelButton, chooseDrill, afterLayout } = require("./helpers");
const { SIZES, BOUNDARIES, label } = require("./sizes");

const box = (locator) => locator.evaluate((e) => e.getBoundingClientRect().toJSON());

test.describe("desktop: a left sidebar", () => {
  test.use({ viewport: SIZES.laptop });

  test("tabs, Level and mute sit in a sidebar left of a full-height play area", async ({ page }) => {
    await page.goto("/set_trainer.html?seed=l1");
    await expect(page.getByRole("heading", { level: 1, name: "Set Trainer" })).toBeVisible();
    // Shown in full, above the tabs, and not clipped away.
    const h1 = page.getByRole("heading", { level: 1 });
    expect((await box(h1)).width).toBeGreaterThan(100);
    expect((await box(h1)).bottom).toBeLessThanOrEqual((await box(page.getByRole("tablist", { name: "Drill" }))).top);
    expect(await h1.evaluate((el) => { const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.left + 10, r.top + r.height / 2)); })).toBe(true);
    await expect(page.getByRole("heading", { name: "Find a Set" })).toHaveCount(0); // no Drill title
    await expect(page.getByRole("combobox", { name: "Drill" })).toBeHidden();

    const tabs = await box(page.getByRole("tablist", { name: "Drill" }));
    const level = await box(page.getByRole("group", { name: "Level" }));
    const mute = await box(page.getByRole("button", { name: "Mute" }));
    const panel = await box(page.getByRole("tabpanel"));
    // Top to bottom: tabs, Level, then the icon buttons at the bottom.
    expect(level.top).toBeGreaterThanOrEqual(tabs.bottom);
    expect(mute.top).toBeGreaterThanOrEqual(level.bottom);
    expect(mute.bottom).toBeGreaterThan(720 - 80);
    // The play area is to the right and starts at the top of the window.
    for (const b of [tabs, level, mute]) expect(b.right).toBeLessThanOrEqual(panel.left);
    expect(panel.top).toBeLessThan(40);
    for (const name of ["Stats", "Mute", "Settings"]) await expect(page.getByRole("button", { name })).toBeVisible();
    // Stats has its own icon here, so the Settings popover has no Stats button.
    await page.getByRole("button", { name: "Settings" }).click();
    await expect(page.getByRole("dialog", { name: "Settings" }).getByRole("button", { name: "Stats" })).toBeHidden();
    await checkAxe(page);
  });
});

test.describe("phone: one compact row", () => {
  test.use({ viewport: SIZES.phone });

  test("a Drill select, the Level control and the Settings icon share one row at the top", async ({ page }) => {
    await page.goto("/set_trainer.html?seed=l2");
    await expect(page.getByRole("tablist", { name: "Drill" })).toBeHidden();
    // Only the Settings icon: Stats and Sound are inside its popover.
    await expect(page.getByRole("button", { name: "Stats" })).toBeHidden();
    await expect(page.getByRole("button", { name: "Mute" })).toBeHidden();
    const select = await box(page.getByRole("combobox", { name: "Drill" }));
    const level = await box(page.getByRole("group", { name: "Level" }));
    const settings = await box(page.getByRole("button", { name: "Settings" }));
    for (const b of [level, settings]) {
      expect(b.top).toBeLessThan(select.bottom);
      expect(b.bottom).toBeGreaterThan(select.top);
    }
    expect(select.right).toBeLessThanOrEqual(level.left);
    expect(level.right).toBeLessThanOrEqual(settings.left);
    expect(settings.right).toBeLessThanOrEqual(375);
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(375);
  });

  test("the Drill select shows the full name of every Drill", async ({ page }) => {
    await page.goto("/set_trainer.html?seed=l2");
    const select = page.getByRole("combobox", { name: "Drill" });
    for (const label of ["Complete the Card", "Pick the Completer", "Pair Up", "Find a Set", "Set or No Set", "Full Game"]) {
      await select.selectOption({ label });
      // The selected name's width in the select's font, against the room
      // inside the select less its padding and the drop-down arrow (20px).
      const fit = await select.evaluate((el) => {
        const s = getComputedStyle(el);
        const ctx = document.createElement("canvas").getContext("2d");
        ctx.font = s.font;
        const text = ctx.measureText(el.selectedOptions[0].textContent).width;
        const room = el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - 20;
        return { text, room };
      });
      expect(fit.text, label).toBeLessThanOrEqual(fit.room);
    }
  });

  test("Stats opens from the Settings popover, by keyboard; Esc goes back to the Settings icon", async ({ page }) => {
    await page.goto("/set_trainer.html?seed=l2");
    const settingsButton = page.getByRole("button", { name: "Settings" });
    const settings = page.getByRole("dialog", { name: "Settings" });
    const stats = page.getByRole("dialog", { name: "Stats" });
    await settingsButton.focus();
    await page.keyboard.press("Enter");
    await expect(settings).toBeVisible();
    // The Stats button sits at the top of the popover.
    const statsButton = settings.getByRole("button", { name: "Stats" });
    await statsButton.focus();
    await page.keyboard.press("Enter");
    await expect(stats).toBeVisible();
    await expect(settings).toBeHidden();
    expect(await stats.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    await expect(stats.getByRole("term")).toHaveCount(5);
    // Inside the window, below the Settings icon.
    const pop = await box(stats);
    const icon = await box(settingsButton);
    expect(pop.top).toBeGreaterThanOrEqual(icon.bottom);
    expect(pop.left).toBeGreaterThanOrEqual(0);
    expect(pop.right).toBeLessThanOrEqual(375);
    await checkAxe(page);
    await page.keyboard.press("Escape");
    await expect(stats).toBeHidden();
    await expect(settingsButton).toBeFocused();
  });

  // Spec "Stats on a phone": with a Stats icon in the bar, the Drill select
  // at 360px wide had 74px for names up to 129px ("Pick the Completer"), so
  // Stats stays inside Settings, as the sidebar's chart icon.
  test("in the Settings popover, Stats is the sidebar's chart icon, not the word, and opens Stats", async ({ page }) => {
    await page.setViewportSize(SIZES.phoneNarrow);
    await page.goto("/set_trainer.html?seed=l2");
    await expect(page.locator("#stats-button")).toBeHidden(); // not in the bar
    await page.getByRole("button", { name: "Settings" }).click();
    const statsButton = page.getByRole("dialog", { name: "Settings" }).getByRole("button", { name: "Stats" });
    await expect(statsButton).toBeVisible();
    await expect(statsButton).toHaveText("", { useInnerText: true });
    const chart = await page.locator("#stats-button path").getAttribute("d");
    await expect(statsButton.locator("svg path")).toHaveAttribute("d", chart);
    // The same size as the bar's Settings icon, its chart the same size too.
    const b = await box(statsButton);
    const gear = await box(page.getByRole("button", { name: "Settings" }));
    expect([b.width, b.height]).toEqual([gear.width, gear.height]);
    const drawn = await box(statsButton.locator("svg"));
    const gearDrawn = await box(page.getByRole("button", { name: "Settings" }).locator("svg"));
    expect([drawn.width, drawn.height]).toEqual([gearDrawn.width, gearDrawn.height]);
    await statsButton.click();
    await expect(page.getByRole("dialog", { name: "Stats" })).toBeVisible();
    await checkAxe(page);
  });

  test("the page keeps its h1 for screen readers, but shows no heading", async ({ page }) => {
    await page.goto("/set_trainer.html?seed=l2");
    const h1 = page.getByRole("heading", { level: 1, name: "Set Trainer" });
    await expect(h1).toHaveCount(1);
    const b = await box(h1);
    expect(b.width * b.height).toBeLessThanOrEqual(1);
    const results = await checkAxe(page);
    expect(results.violations.map((v) => v.id)).not.toContain("page-has-heading-one");
  });

  test("Level buttons show E, M, H but keep their full names", async ({ page }) => {
    await page.goto("/set_trainer.html?seed=l3");
    for (const [name, letter] of [["Easy", "E"], ["Medium", "M"], ["Hard", "H"]]) {
      await expect(levelButton(page, name)).toHaveText(letter, { useInnerText: true });
    }
    await levelButton(page, "Hard").click();
    await expect(spreadCards(page)).toHaveCount(12);
  });

  test("the select switches Drill, and the choice persists after a reload", async ({ page }) => {
    await page.goto("/set_trainer.html?seed=l4");
    const select = page.getByRole("combobox", { name: "Drill" });
    await expect(select).toHaveValue("find-a-set");
    await select.selectOption({ label: "Pick the Completer" });
    await expect(page.getByRole("group", { name: "Given cards" }).getByRole("img")).toHaveCount(2);
    await expect(spreadCards(page)).toHaveCount(6);
    await page.reload();
    await expect(page.getByRole("combobox", { name: "Drill" })).toHaveValue("pick-the-completer");
    await expect(spreadCards(page)).toHaveCount(6);
    await select.selectOption({ label: "Complete the Card" });
    await expect(page.getByRole("group", { name: "Level" })).toBeHidden();
  });

  test("typing in the Drill select does not pick cards", async ({ page }) => {
    await page.goto("/set_trainer.html?seed=l5");
    await page.getByRole("combobox", { name: "Drill" }).focus();
    await page.keyboard.press("q");
    await expect(spreadCards(page).nth(0)).toHaveAttribute("aria-pressed", "false");
  });

  test("axe: no serious or critical violations on each Drill", async ({ page }) => {
    await page.goto("/set_trainer.html?seed=l6");
    const select = page.getByRole("combobox", { name: "Drill" });
    for (const label of ["Complete the Card", "Pick the Completer", "Pair Up", "Find a Set", "Set or No Set", "Full Game"]) {
      await select.selectOption({ label });
      await checkAxe(page);
    }
  });
});

// Whether any element on the page scrolls, or is cut off by an ancestor
// that would have to scroll to show it.
const scrollers = (page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll("body, body *"))
      .filter((el) => el.offsetParent !== null || el === document.body)
      .filter((el) => {
        const s = getComputedStyle(el);
        return /(auto|scroll)/.test(s.overflowY + s.overflowX) && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1);
      })
      .map((el) => el.id || el.className)
  );

for (const viewport of [SIZES.landscape, SIZES.landscapeNotch]) {
  test.describe(`phone landscape ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test("the compact top bar, with every control in view and nothing scrolling", async ({ page }) => {
      await page.goto("/set_trainer.html?seed=l2");
      await expect(page.getByRole("tablist", { name: "Drill" })).toBeHidden();
      const controls = [
        page.getByRole("combobox", { name: "Drill" }),
        page.getByRole("group", { name: "Level" }),
        page.getByRole("button", { name: "Settings" }),
        page.getByRole("button", { name: "Hint" }),
        page.locator("#next-slot"), // Next's place: Next is unseen until the Puzzle ends
      ];
      for (const c of controls) {
        await expect(c).toBeInViewport({ ratio: 1 });
      }
      for (const b of await spreadCards(page).all()) await expect(b).toBeInViewport({ ratio: 1 });
      const m = await page.evaluate(() => [document.documentElement.scrollHeight, document.documentElement.scrollWidth]);
      expect(m[0]).toBeLessThanOrEqual(viewport.height);
      expect(m[1]).toBeLessThanOrEqual(viewport.width);
      expect(await scrollers(page)).toEqual([]);
    });
  });
}

test.describe(`the smallest window with a sidebar (${label(BOUNDARIES.sidebarSmallest)})`, () => {
  test.use({ viewport: BOUNDARIES.sidebarSmallest });

  test("the sidebar fits without scrolling, its icons in view", async ({ page }) => {
    await page.goto("/set_trainer.html?seed=l2");
    await expect(page.getByRole("tablist", { name: "Drill" })).toBeVisible();
    for (const name of ["Stats", "Mute", "Settings"]) await expect(page.getByRole("button", { name })).toBeInViewport({ ratio: 1 });
    expect(await scrollers(page)).toEqual([]);
  });
});

test.describe(`a window just too narrow for the sidebar (${label(BOUNDARIES.belowSidebarWidth)})`, () => {
  test.use({ viewport: BOUNDARIES.belowSidebarWidth });

  test("after picking a Drill in the select by tap or click, card keys work at once", async ({ page }) => {
    await page.goto("/set_trainer.html?seed=l7");
    const select = page.getByRole("combobox", { name: "Drill" });
    await select.click();
    await select.selectOption({ label: "Pair Up" });
    await expect(spreadCards(page)).toHaveCount(9);
    await expect(select).not.toBeFocused();
    await page.keyboard.press("q");
    await expect(spreadCards(page).nth(0)).toHaveAttribute("aria-pressed", "true");
  });

  test("the arrow keys step through the Drill select, which keeps focus", async ({ page }) => {
    await page.goto("/set_trainer.html?seed=l7");
    const select = page.getByRole("combobox", { name: "Drill" });
    await select.focus();
    await page.keyboard.press("ArrowUp");
    await expect(select).toHaveValue("pair-up");
    await expect(select).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(select).toHaveValue("pick-the-completer");
  });
});

// The action row on a phone-width window (under the sidebar's 700px), when
// its buttons wrap to two lines (Reveal answer and No Set, say): each line
// is balanced (Eric's eye check, 2026-12-11). "Balanced" here: the
// buttons on a line, from the Previous answer button or Next's slot (each
// keeping its room while unseen), fill it from the row's left edge to its
// right edge, the row's 8px gap between neighbours, so no button sits
// alone at one edge with empty room beside it; on a line without Next,
// Hint and No Set take an equal share of the line's free room; on Next's
// line, Next takes it all and the buttons beside it keep their own size
// (spec "Next and New game"). One line is the same rule. Next's slot keeps
// its box when Next appears.
const ROW_GAP = 8;
const SIDEBAR_WIDTH = BOUNDARIES.sidebarSmallest.width;
const ROW_DRILLS = ["Find a Set", "Pair Up", "Pick the Completer", "Set or No Set", "Complete the Card", "Full Game"];

// The row's lines, top to bottom: the boxes (page coordinates) of the
// buttons and Next's slot that take room, grouped by the lines they share
// (a taller Next shares a line with buttons it overlaps vertically), each
// line left to right.
const actionRow = (page) =>
  page.evaluate(() => {
    const r = (el) => {
      const b = el.getBoundingClientRect();
      return { id: el.id, left: b.left + scrollX, right: b.right + scrollX, top: b.top + scrollY, bottom: b.bottom + scrollY, own: own(el) };
    };
    // A button's own width: a copy of it (its id too, which some rules
    // go by), out of the row's flow for a moment.
    const own = (el) => {
      if (el.tagName !== "BUTTON") return null;
      const copy = el.cloneNode(true);
      Object.assign(copy.style, { position: "absolute", visibility: "hidden" });
      el.parentElement.append(copy);
      const w = copy.getBoundingClientRect().width;
      copy.remove();
      return w;
    };
    const row = document.querySelector(".actions");
    const items = [...row.children].filter((el) => el.getClientRects().length).map(r).sort((a, b) => a.top - b.top);
    const lines = [];
    for (const it of items) {
      const line = lines.find((l) => l.some((o) => it.top < o.bottom && o.top < it.bottom));
      if (line) line.push(it);
      else lines.push([it]);
    }
    for (const l of lines) l.sort((a, b) => a.left - b.left);
    return { row: r(row), lines, slot: r(document.getElementById("next-slot")) };
  });

function expectBalanced(m, what) {
  for (const [n, line] of m.lines.entries()) {
    const at = `${what}, line ${n + 1} (${line.map((b) => b.id).join(", ")})`;
    expect(line[0].left, `${at}: starts at the row's left edge`).toBeCloseTo(m.row.left, 0);
    expect(line[line.length - 1].right, `${at}: ends at the row's right edge`).toBeCloseTo(m.row.right, 0);
    for (let i = 1; i < line.length; i++) expect(line[i].left - line[i - 1].right, `${at}: the gap before ${line[i].id}`).toBeCloseTo(ROW_GAP, 0);
    const grown = line.filter((b) => ["hint", "no-set"].includes(b.id)).map((b) => b.right - b.left - b.own);
    if (line.some((b) => b.id === "next-slot")) for (const g of grown) expect(g, `${at}: beside Next, a button keeps its own size`).toBeCloseTo(0, 0);
    else if (grown.length > 1) expect(grown[1], `${at}: Hint and No Set share the free room equally`).toBeCloseTo(grown[0], 0);
  }
  expect(m.lines[0][0].id, `${what}: the Previous answer button at the left`).toBe("previous");
}

const NARROW = Object.values(SIZES).filter((s) => s.width < SIDEBAR_WIDTH);
for (const touch of [false, true]) {
  test.describe(`the action row, ${touch ? "touch" : "mouse"}`, () => {
    if (touch) test.use({ hasTouch: true, isMobile: true });
    for (const size of NARROW) {
      test(`at ${label(size)} each line of buttons fills the row, and Next's slot keeps its box`, async ({ page }) => {
        await page.setViewportSize(size);
        await page.addInitScript(() => localStorage.setItem("setTrainer.settings", JSON.stringify({ autoAdvance: "off" })));
        await page.goto("/set_trainer.html?seed=a1");
        for (const drill of ROW_DRILLS) {
          await chooseDrill(page, drill);
          await afterLayout(page);
          expectBalanced(await actionRow(page), `${drill}, at first`);
          // Hint until the button reads Reveal answer, its longest label.
          const hint = page.locator("#hint");
          for (let n = 0; n < 8 && (await hint.innerText()) !== "Reveal answer"; n++) await hint.click();
          await expect(hint).toHaveText("Reveal answer");
          await afterLayout(page);
          const before = await actionRow(page);
          expectBalanced(before, `${drill}, Reveal answer`);
          if (drill === "Full Game") continue; // its slot's New game: next-slot.spec.js
          await hint.click();
          await expect(page.locator("#next")).toBeVisible();
          await afterLayout(page);
          const after = await actionRow(page);
          expectBalanced(after, `${drill}, Next shown`);
          expect(after.slot, `${drill}: Next's slot keeps its box`).toEqual(before.slot);
          await page.locator("#next").click();
        }
      });
    }
  });
}
