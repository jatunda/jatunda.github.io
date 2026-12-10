// Draws the site's icons from their SVG sources: `npm run icons`, from
// _test. Each source gets a tab icon (an .ico holding 16 and 32 px) and a
// 180 px home-screen PNG beside it, all on a transparent background. The
// home-screen icon keeps a margin (the drawing at 80%, centred), as on the
// prototype page, so iOS's rounded corners do not clip it.
//
// Chromium (through Playwright, already a test dependency) renders each
// size, so no image library is needed. The .ico holds PNG entries, which
// every current browser reads.
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");

// Source SVG -> the tab icon and home-screen icon drawn from it.
const ICONS = [
  { svg: "favicon.svg", ico: "favicon.ico", home: "apple-touch-icon.png" },
  { svg: "set_trainer/icon.svg", ico: "set_trainer/icon.ico", home: "set_trainer/apple-touch-icon.png" },
];
const TAB_SIZES = [16, 32];
const HOME_SIZE = 180;
const HOME_SCALE = 0.8;

// The svg drawn at px, with the drawing scaled to scale and centred, as a
// transparent PNG.
async function render(page, svg, px, scale = 1) {
  const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  const inner = px * scale, pad = (px - inner) / 2;
  await page.setContent(`<style>html,body{margin:0;background:transparent}</style>
    <div id="icon" style="width:${px}px;height:${px}px;position:relative">
      <img src="${src}" style="position:absolute;left:${pad}px;top:${pad}px;width:${inner}px;height:${inner}px">
    </div>`);
  await page.locator("img").evaluate((img) => img.decode());
  return page.locator("#icon").screenshot({ omitBackground: true });
}

// An .ico file holding the given PNGs ({ size, png }).
function ico(images) {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, i) => {
    const entry = 6 + i * 16;
    header[entry] = size % 256; // 0 means 256
    header[entry + 1] = size % 256;
    header[entry + 2] = 0; // no palette
    header[entry + 3] = 0; // reserved
    header.writeUInt16LE(1, entry + 4); // colour planes
    header.writeUInt16LE(32, entry + 6); // bits per pixel
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map((im) => im.png)]);
}

async function main() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 });
    for (const icon of ICONS) {
      const svg = fs.readFileSync(path.join(ROOT, icon.svg), "utf8");
      const tab = [];
      for (const size of TAB_SIZES) tab.push({ size, png: await render(page, svg, size) });
      fs.writeFileSync(path.join(ROOT, icon.ico), ico(tab));
      fs.writeFileSync(path.join(ROOT, icon.home), await render(page, svg, HOME_SIZE, HOME_SCALE));
      console.log(`${icon.svg} -> ${icon.ico}, ${icon.home}`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
