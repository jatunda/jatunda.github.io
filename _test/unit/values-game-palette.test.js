// The Values game's palette and font are swapped in one place: every
// colour and the font family are custom properties set on :root (light,
// and dark under prefers-color-scheme). Anywhere else in
// values-game/style.css, a colour literal (#hex, rgb(), hsl(), a named
// colour) or a font family named outside @font-face fails here.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const CSS = path.join(__dirname, "..", "..", "values-game", "style.css");
const COLOUR = /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(|\b(white|black|red|orange|teal|gr[ae]y|blue|green)\b/i;

// The declarations ("selector { prop: value }") outside :root and
// @font-face that set a colour literal, or a font family by name.
function looseStyles(css) {
  const loose = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const m of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = m[1].trim();
    if (selector === ":root" || selector === "@font-face") continue;
    for (const decl of m[2].split(";").map((d) => d.trim()).filter(Boolean)) {
      const [prop, ...rest] = decl.split(":");
      const value = rest.join(":");
      if (/^content$/i.test(prop.trim())) continue;
      if (COLOUR.test(value) || /^font-family$/i.test(prop.trim()) || (/^font$/i.test(prop.trim()) && !/var\(--font\)|^\s*inherit\s*$/.test(value)))
        loose.push(`${selector} { ${decl} }`);
    }
  }
  return loose;
}

test("values-game/style.css sets every colour and the font only on :root", () => {
  const loose = looseStyles(fs.readFileSync(CSS, "utf8"));
  assert.deepEqual(loose, [], "Put the colour or font in a custom property on :root (and its dark twin), and use var() here:\n" + loose.join("\n"));
});

test("the check finds a stray colour or font, and passes custom properties", () => {
  assert.deepEqual(looseStyles(".a { color: #fff; }"), [".a { color: #fff }"]);
  assert.deepEqual(looseStyles(".a { box-shadow: 0 1px rgb(0 0 0 / .1); }"), [".a { box-shadow: 0 1px rgb(0 0 0 / .1) }"]);
  assert.deepEqual(looseStyles(".a { background: white; }"), [".a { background: white }"]);
  assert.deepEqual(looseStyles(".a { font-family: Figtree; }"), [".a { font-family: Figtree }"]);
  assert.deepEqual(looseStyles("body { font: 17px/1.5 system-ui; }"), ["body { font: 17px/1.5 system-ui }"]);
  assert.deepEqual(looseStyles("button { font: inherit; }"), []);
  assert.deepEqual(looseStyles(":root { --ink: #16262b; } @media (x) { :root { --ink: #eee; } } .a { color: var(--ink); font: 17px var(--font); }"), []);
});
