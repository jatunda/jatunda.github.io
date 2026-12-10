// The icons: the Set Trainer links its own tab and home-screen icons, and
// the site root serves the site-wide favicon.ico and the home-screen icon
// iOS asks for on every other page (apple-touch-icon.png, no link needed).
const { test, expect } = require("@playwright/test");

// The home-screen icon's size in pixels (an image size, not a window size):
// what iOS asks for on a 3x iPhone.
const HOME_PX = 180;

// Decodes the image at url in the page: its size, and whether any pixel is
// fully transparent (every icon has a transparent background; an opaque
// one would leave none).
async function decode(page, url) {
  return page.evaluate(async (src) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const transparent = data.some((value, i) => i % 4 === 3 && value === 0);
    return { width: img.naturalWidth, height: img.naturalHeight, transparent };
  }, url);
}

// The images an .ico file holds, each as { width, height, dataUrl }. Its
// entries are PNGs (the ICO format allows that since Windows Vista, and every
// current browser reads them).
function icoImages(bytes) {
  expect(bytes.readUInt16LE(0), "ICO reserved field").toBe(0);
  expect(bytes.readUInt16LE(2), "ICO type (1 = icon)").toBe(1);
  const images = [];
  for (let i = 0; i < bytes.readUInt16LE(4); i++) {
    const entry = 6 + i * 16;
    const size = bytes.readUInt32LE(entry + 8), offset = bytes.readUInt32LE(entry + 12);
    images.push({
      width: bytes[entry] || 256,
      height: bytes[entry + 1] || 256,
      dataUrl: `data:image/png;base64,${bytes.subarray(offset, offset + size).toString("base64")}`,
    });
  }
  return images;
}

// Checks the .ico at url holds a transparent 16 and 32 px image, each
// decoding at its stated size.
async function expectIco16And32(page, url) {
  const res = await page.request.get(url);
  expect(res.status(), url).toBe(200);
  const images = icoImages(await res.body());
  expect(images.map((im) => im.width).sort((a, b) => a - b)).toEqual([16, 32]);
  for (const im of images) {
    expect(await decode(page, im.dataUrl)).toEqual({ width: im.width, height: im.height, transparent: true });
  }
  return images;
}

test("the Set Trainer links its own tab and home-screen icons, and both load", async ({ page }) => {
  await page.goto("/set_trainer.html");
  const tab = await page.locator('link[rel~="icon"]').evaluateAll((links) => links.map((l) => l.href));
  expect(tab).toHaveLength(1);
  expect(new URL(tab[0]).pathname, "its own icon, not the site's").not.toBe("/favicon.ico");
  const tabImages = await expectIco16And32(page, tab[0]);
  const siteImages = icoImages(await (await page.request.get("/favicon.ico")).body());
  expect(tabImages[0].dataUrl, "a different drawing from the site icon").not.toBe(siteImages[0].dataUrl);

  const home = await page.locator('link[rel="apple-touch-icon"]').evaluateAll((links) => links.map((l) => l.href));
  expect(home).toHaveLength(1);
  expect(new URL(home[0]).pathname, "its own icon, not the site's").not.toBe("/apple-touch-icon.png");
  expect(await decode(page, home[0])).toEqual({ width: HOME_PX, height: HOME_PX, transparent: true });
});

test("the site root serves favicon.ico (16 and 32 px) and a 180 px home-screen icon", async ({ page }) => {
  await page.goto("/index.html");
  await expectIco16And32(page, "/favicon.ico");
  const res = await page.request.get("/apple-touch-icon.png");
  expect(res.status()).toBe(200);
  expect(await decode(page, "/apple-touch-icon.png")).toEqual({ width: HOME_PX, height: HOME_PX, transparent: true });
});
