// The QA tools' pure helpers (_test/qa/lib.js): reading the command line,
// finding the window sizes a QA pass asks for, and comparing screenshots.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const zlib = require("node:zlib");
const { parseArgs, sizesFor, comparePngs } = require("../qa/lib.js");
const { SIZES, BOUNDARIES, PHONES, LAYOUT_SWEEP, VERY_SHORT } = require("../e2e/sizes.js");

test("flags are read as --name value or --name=value, with defaults for the rest", () => {
  assert.deepEqual(parseArgs(["--sizes", "phones", "--out=shots"], { sizes: "sweep", out: null, only: "" }), { sizes: "phones", out: "shots", only: "" });
});

test("a flag the tool does not know is an error that names it", () => {
  assert.throws(() => parseArgs(["--size", "phones"], { sizes: "sweep" }), /--size/);
});

test("a flag with no value is an error", () => {
  assert.throws(() => parseArgs(["--sizes"], { sizes: "sweep" }), /--sizes needs a value/);
  assert.throws(() => parseArgs(["--sizes", "--out", "x"], { sizes: "sweep", out: "" }), /--sizes needs a value/);
});

test("a required flag (default null) that is missing is an error", () => {
  assert.throws(() => parseArgs([], { base: null }), /--base is needed/);
});

test("a word that is not a flag is an error", () => {
  assert.throws(() => parseArgs(["phones"], { sizes: "sweep" }), /phones/);
});

test("a size group gives every size in it, in order", () => {
  assert.deepEqual(sizesFor("phones"), PHONES);
  assert.deepEqual(sizesFor("veryShort"), VERY_SHORT);
  assert.deepEqual(sizesFor("sweep"), LAYOUT_SWEEP);
});

test("a size name from sizes.js gives that size, a boundary too", () => {
  assert.deepEqual(sizesFor("phone"), [SIZES.phone]);
  assert.deepEqual(sizesFor("sidebarSmallest"), [BOUNDARIES.sidebarSmallest]);
});

test("a comma list joins groups and names, each size once", () => {
  assert.deepEqual(sizesFor("phone,veryShort,phones"), [SIZES.phone, ...VERY_SHORT, ...PHONES.filter((s) => s !== SIZES.phone)]);
});

test("an unknown size is an error that lists what there is (sizes come from sizes.js, never as numbers)", () => {
  assert.throws(() => sizesFor("375x740"), (e) => /375x740/.test(e.message) && /phones/.test(e.message) && /laptop/.test(e.message));
});

// A PNG as Playwright writes them: 8-bit RGB (colour type 2) or RGBA (6),
// one filter type per row (filters chosen here to cover each kind).
function png(width, height, pixel, { alpha = false, filters = [0] } = {}) {
  const channels = alpha ? 4 : 3;
  const rows = [];
  for (let y = 0; y < height; y++) {
    const raw = Buffer.alloc(width * channels);
    for (let x = 0; x < width; x++) pixel(x, y).slice(0, channels).forEach((v, c) => (raw[x * channels + c] = v));
    const prev = rows.length ? rows[rows.length - 1].raw : Buffer.alloc(raw.length);
    const type = filters[y % filters.length];
    const out = Buffer.alloc(raw.length);
    for (let i = 0; i < raw.length; i++) {
      const a = i >= channels ? raw[i - channels] : 0, b = prev[i], c = i >= channels ? prev[i - channels] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const predict = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][type];
      out[i] = (raw[i] - predict) & 255;
    }
    rows.push({ raw, line: Buffer.concat([Buffer.from([type]), out]) });
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = alpha ? 6 : 2;
  const idat = zlib.deflateSync(Buffer.concat(rows.map((r) => r.line)));
  // Split the image data over two chunks, as large PNGs are.
  const half = idat.length >> 1;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", idat.subarray(0, half)), chunk("IDAT", idat.subarray(half)), chunk("IEND", Buffer.alloc(0))]);
}

const grey = () => [200, 200, 200, 255];
const ALL_FILTERS = { filters: [0, 1, 2, 3, 4] };

test("the same image is no difference", () => {
  assert.deepEqual(comparePngs(png(6, 5, grey), png(6, 5, grey)), { pixels: 0, box: null });
});

test("one changed pixel is found, with its place, whatever the row filters", () => {
  const dot = (x, y) => (x === 4 && y === 3 ? [200, 201, 200, 255] : [x * 40, y * 50, (x * y) % 256, 255]);
  const plain = (x, y) => [x * 40, y * 50, (x * y) % 256, 255];
  assert.deepEqual(comparePngs(png(6, 5, plain, ALL_FILTERS), png(6, 5, dot, { filters: [4, 3, 2, 1, 0] })), { pixels: 1, box: { left: 4, top: 3, right: 5, bottom: 4 } });
});

test("a changed line of pixels is boxed from its first to its last pixel", () => {
  const line = (x, y) => (y === 2 && x >= 1 && x <= 3 ? [0, 0, 0, 255] : grey());
  assert.deepEqual(comparePngs(png(6, 5, grey, { alpha: true }), png(6, 5, line, { alpha: true, ...ALL_FILTERS })), { pixels: 3, box: { left: 1, top: 2, right: 4, bottom: 3 } });
});

test("pixels changed far apart are boxed together, from the leftmost to the rightmost", () => {
  const two = (x, y) => ((x === 4 && y === 1) || (x === 1 && y === 3) ? [0, 0, 0, 255] : grey());
  assert.deepEqual(comparePngs(png(6, 5, grey), png(6, 5, two)), { pixels: 2, box: { left: 1, top: 1, right: 5, bottom: 4 } });
});

test("a busy image reads the same whatever the row filters", () => {
  const busy = (x, y) => [(x * 37 + y * 91) % 256, (x * x * 13 + y * 7) % 256, (x * y * 29 + 50) % 256, 255];
  for (const filters of [[1], [2], [3], [4]]) assert.deepEqual(comparePngs(png(9, 7, busy), png(9, 7, busy, { filters })), { pixels: 0, box: null }, `filter ${filters}`);
});

test("the same pixels in differently compressed files are no difference", () => {
  const a = png(6, 5, grey);
  const b = png(6, 5, grey, ALL_FILTERS);
  assert.notDeepEqual(a, b);
  assert.deepEqual(comparePngs(a, b), { pixels: 0, box: null });
});

test("images of different sizes say so, with both sizes", () => {
  assert.deepEqual(comparePngs(png(6, 5, grey), png(6, 7, grey)), { sizes: ["6x5", "6x7"] });
});

test("a file that is not a PNG this can read is an error", () => {
  assert.throws(() => comparePngs(Buffer.from("not a png"), png(1, 1, grey)), /Not a PNG/);
});

test("with a tolerance, a pixel differs only when a colour channel moves by more than it", () => {
  const faint = (x, y) => (x === 1 && y === 1 ? [208, 200, 200, 255] : x === 2 && y === 2 ? [209, 200, 200, 255] : grey());
  assert.deepEqual(comparePngs(png(6, 5, grey), png(6, 5, faint), { tolerance: 8 }), { pixels: 1, box: { left: 2, top: 2, right: 3, bottom: 3 } });
  assert.deepEqual(comparePngs(png(6, 5, grey), png(6, 5, faint)), { pixels: 2, box: { left: 1, top: 1, right: 3, bottom: 3 } });
});
