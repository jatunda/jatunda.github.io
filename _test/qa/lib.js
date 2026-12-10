// The QA tools' pure helpers: the command line, the window sizes a QA pass
// asks for, and comparing two screenshots (no image library: Playwright
// writes plain 8-bit PNGs, which zlib can read), and summing up a measured
// state. Node-tested in _test/unit/qa.test.js.
"use strict";

const zlib = require("node:zlib");
const { SIZES, BOUNDARIES, LAYOUT_SWEEP, PHONES, LANDSCAPE, VERY_SHORT } = require("../e2e/sizes.js");

// argv: the words after the script name. defaults: each flag the tool
// takes with its default; null means the flag is needed. Takes --name value
// and --name=value; anything else is an error that says what is wrong.
function parseArgs(argv, defaults) {
  const options = { ...defaults };
  for (let i = 0; i < argv.length; i++) {
    const match = /^--([^=]+)(?:=(.*))?$/.exec(argv[i]);
    if (!match) throw new Error(`${JSON.stringify(argv[i])} is not a flag: use --name value.`);
    const [, name, inline] = match;
    if (!(name in defaults)) throw new Error(`--${name} is not a flag of this tool: it takes ${Object.keys(defaults).map((n) => `--${n}`).join(", ")}.`);
    const value = inline !== undefined ? inline : argv[++i];
    if (value === undefined || value === "" || value.startsWith("--")) throw new Error(`--${name} needs a value.`);
    options[name] = value;
  }
  for (const [name, value] of Object.entries(options)) if (value === null) throw new Error(`--${name} is needed.`);
  return options;
}

// The size groups a QA pass can name, from sizes.js.
const GROUPS = { sweep: LAYOUT_SWEEP, phones: PHONES, landscape: LANDSCAPE, veryShort: VERY_SHORT };

// spec: a comma list of group names (sweep, phones, landscape, veryShort)
// and size names from sizes.js (SIZES or BOUNDARIES). Returns the sizes,
// each once, in the order named. Never numbers: a size a QA pass needs goes
// into sizes.js with its reason.
function sizesFor(spec) {
  const named = { ...SIZES, ...BOUNDARIES };
  const sizes = [];
  for (const name of spec.split(",").map((n) => n.trim()).filter(Boolean)) {
    const found = GROUPS[name] || (named[name] && [named[name]]);
    if (!found) {
      throw new Error(`No size or size group ${JSON.stringify(name)} in _test/e2e/sizes.js. Groups: ${Object.keys(GROUPS).join(", ")}. Sizes: ${Object.keys(named).join(", ")}. A new size goes into sizes.js with its reason.`);
    }
    for (const size of found) if (!sizes.includes(size)) sizes.push(size);
  }
  return sizes;
}

// Reads an 8-bit, non-interlaced RGB or RGBA PNG (as Playwright writes
// them) into { width, height, channels, data } with the filters undone.
function decodePng(buf) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (buf.length < 8 || !buf.subarray(0, 8).equals(signature)) throw new Error("Not a PNG file.");
  let width, height, channels;
  const idat = [];
  for (let at = 8; at + 8 <= buf.length; ) {
    const length = buf.readUInt32BE(at);
    const type = buf.toString("latin1", at + 4, at + 8);
    const body = buf.subarray(at + 8, at + 8 + length);
    if (type === "IHDR") {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      const [depth, colour, , , interlace] = body.subarray(8, 13);
      channels = { 2: 3, 6: 4 }[colour];
      if (depth !== 8 || !channels || interlace !== 0) throw new Error(`A PNG this cannot read (bit depth ${depth}, colour type ${colour}, interlace ${interlace}): only 8-bit RGB or RGBA, not interlaced.`);
    } else if (type === "IDAT") idat.push(body);
    else if (type === "IEND") break;
    at += 12 + length;
  }
  if (!channels) throw new Error("A PNG with no IHDR chunk.");
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const data = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const type = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const row = y * stride;
    for (let i = 0; i < stride; i++) {
      const a = i >= channels ? data[row + i - channels] : 0;
      const b = y > 0 ? data[row - stride + i] : 0;
      const c = i >= channels && y > 0 ? data[row - stride + i - channels] : 0;
      let predict;
      if (type === 0) predict = 0;
      else if (type === 1) predict = a;
      else if (type === 2) predict = b;
      else if (type === 3) predict = (a + b) >> 1;
      else if (type === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        predict = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      } else throw new Error(`A PNG row with an unknown filter type ${type}.`);
      data[row + i] = (line[i] + predict) & 255;
    }
  }
  return { width, height, channels, data };
}

// Compares two PNG files pixel by pixel. Returns { pixels, box }: how many
// pixels differ and the box round them ({ left, top, right, bottom }, right
// and bottom exclusive; null when none differ), or { sizes: ["WxH", "WxH"] }
// when the images are not the same size. Identical files skip decoding.
// tolerance: a pixel differs only when a colour channel (or alpha) moves by
// more than this (0 to 255), so faint anti-aliasing noise can be left out.
function comparePngs(pngA, pngB, { tolerance = 0 } = {}) {
  if (pngA.equals(pngB)) return { pixels: 0, box: null };
  const a = decodePng(pngA);
  const b = decodePng(pngB);
  if (a.width !== b.width || a.height !== b.height) return { sizes: [`${a.width}x${a.height}`, `${b.width}x${b.height}`] };
  let pixels = 0;
  let box = null;
  for (let y = 0; y < a.height; y++) {
    for (let x = 0; x < a.width; x++) {
      const pa = (y * a.width + x) * a.channels;
      const pb = (y * b.width + x) * b.channels;
      // Compare RGBA, an RGB image's alpha being 255.
      let same = true;
      for (let c = 0; c < 4 && same; c++) same = Math.abs((c < a.channels ? a.data[pa + c] : 255) - (c < b.channels ? b.data[pb + c] : 255)) <= tolerance;
      if (same) continue;
      pixels++;
      if (!box) box = { left: x, top: y, right: x + 1, bottom: y + 1 };
      else {
        box.left = Math.min(box.left, x);
        box.right = Math.max(box.right, x + 1);
        box.bottom = y + 1;
      }
    }
  }
  return { pixels, box };
}

const round = (n) => Math.round(n * 10) / 10;
const smallest = (boxes) => (boxes.length ? round(Math.min(...boxes.map((r) => Math.min(r.width, r.height)))) : null);

// One state's measures for measure.js (CSS pixels), from playState's
// result (e2e/sweep-states.js).
function summarize({ top, m, unreachable }) {
  return {
    // The page scrolls; its height and the window's.
    scrolls: top.scrolls,
    pageHeight: top.scrollHeight,
    windowHeight: top.innerHeight,
    boardHeight: round(m.board.height),
    sideways: top.scrollWidth > top.innerWidth,
    // The short side of the smallest Spread card, tray card and Value.
    smallestCard: smallest(m.spread),
    smallestTrayCard: smallest(m.tray),
    smallestValue: smallest(m.values),
    // Next's slot (null when it is not shown; Next itself is invisible
    // until it can be used): uncovered where the page shows it
    // (the top, or scrolled past the header to the board when the page
    // scrolls), and whether scrolling to it shows it whole and uncovered.
    nextUncovered: m.nextHit,
    nextReachable: m.nextHit === null ? null : !unreachable.includes("next-slot"),
    // Cards, Values, the Hint line or buttons that scrolling to does not
    // show whole and uncovered (their id, label or text).
    unreachable,
  };
}

module.exports = { parseArgs, sizesFor, comparePngs, summarize };
