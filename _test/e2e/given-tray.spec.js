const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const { chooseDrill } = require("./helpers");

// The given cards and "?" slots sit in a shaded tray and are drawn flat (no
// border, no shadow, not buttons), so they read as "not clickable" next to
// the answer buttons.
const DRILLS = ["Complete the Card", "Pick the Completer", "Pair Up"];

const tray = (page) => page.getByRole("group", { name: "Given cards" });

// The tray's look as the browser draws it: its background and the page's,
// and for each card or "?" slot in it, its tag, whether it is focusable, its
// shadow and its border.
const trayLook = (page) =>
  tray(page).evaluate((el) => {
    const bg = (e) => getComputedStyle(e).backgroundColor;
    return {
      tray: bg(el),
      page: bg(document.body),
      items: Array.from(el.children).map((c) => {
        const s = getComputedStyle(c);
        return {
          blank: c.classList.contains("blank"),
          tag: c.tagName,
          tabIndex: c.tabIndex,
          shadow: s.boxShadow,
          border: s.borderTopStyle === "none" || s.borderTopWidth === "0px" ? "none" : s.borderTopColor,
        };
      }),
    };
  });

// The answer area's first button: the Spread's first card, or the first
// Value in Complete the Card.
const answerShadow = (page) =>
  page.locator("#spread .card, #values button").first().evaluate((e) => getComputedStyle(e).boxShadow);

for (const drill of DRILLS) {
  test(`${drill}: the given cards sit flat in a shaded tray`, async ({ page }) => {
    await page.goto("/set_trainer.html?seed=t1");
    await chooseDrill(page, drill);
    await expect(tray(page)).toBeVisible();

    const look = await trayLook(page);
    expect(look.tray).not.toBe(look.page);
    expect(look.tray).not.toBe("rgba(0, 0, 0, 0)");
    expect(look.items.length).toBe(3);
    for (const item of look.items) {
      expect(item.tag).not.toBe("BUTTON");
      expect(item.tabIndex).toBe(-1);
      expect(item.shadow).toBe("none");
      // A given card has no visible border; a "?" slot keeps its dashed outline.
      if (!item.blank) expect(["none", "rgba(0, 0, 0, 0)"]).toContain(item.border);
    }
    await expect(tray(page).getByRole("button")).toHaveCount(0);

    // The cards you can pick look raised, unlike the given ones.
    expect(await answerShadow(page)).not.toBe("none");

    const results = await new AxeBuilder({ page }).analyze();
    const bad = results.violations.filter((v) => ["serious", "critical"].includes(v.impact));
    expect(bad, JSON.stringify(bad.map((v) => [v.id, v.nodes.map((n) => n.target)]), null, 1)).toEqual([]);
  });
}
