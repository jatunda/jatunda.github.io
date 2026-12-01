// Static checks on the published pages' third-party scripts (Dependabot
// jQuery ticket): no vendored jQuery or old Bootstrap JS in the repo, and no
// live (uncommented) tag loading jQuery < 3.4.0, jQuery UI, Bootstrap JS < 4.3.1, or any
// script over http://.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..", "..");
const SKIP = new Set([".git", "_test", ".scratch", "node_modules"]);

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(path.relative(ROOT, p).split(path.sep).join("/"));
  }
  return out;
}

const files = walk(ROOT);
const pages = files.filter((f) => f.endsWith(".html"));
const withoutComments = (f) => fs.readFileSync(path.join(ROOT, f), "utf8").replace(/<!--[\s\S]*?-->/g, "");
const scriptSrcs = (f) => [...withoutComments(f).matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]);

const isOlderThan = (v, min) => {
  const a = v.split(".").map(Number);
  const b = min.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] || 0) !== b[i]) return (a[i] || 0) < b[i];
  return false;
};

test("no jQuery, jQuery UI, Popper or Bootstrap JS is vendored in the repo", () => {
  const vendored = files.filter((f) => /(^|\/)(jquery[^/]*|popper[^/]*|bootstrap[^/]*)\.js(\.map)?$/i.test(f));
  assert.deepEqual(vendored, []);
  assert.ok(!files.some((f) => f.startsWith("jquery-ui")), "a jquery-ui folder is present");
});

test("the old Tristana page and the files only it used are gone", () => {
  for (const f of [
    "dnd_tristana.html",
    "javascripts/dnd_tristana.js",
    "javascripts/jquery.sliderTabs.js",
    "javascripts/sliderTabs_README.md",
    "stylesheets/jquery.sliderTabs.css",
  ])
    assert.ok(!files.includes(f), `${f} still exists`);
  for (const p of pages) assert.doesNotMatch(withoutComments(p), /dnd_tristana\.(html|js)|sliderTabs|jquery-ui/i, p);
});

test("no page loads a script over http://", () => {
  for (const p of pages) for (const src of scriptSrcs(p)) assert.doesNotMatch(src, /^http:/i, `${p}: ${src}`);
});

test("no page loads jQuery UI, jQuery < 3.4.0 or Bootstrap JS < 4.3.1", () => {
  for (const p of pages)
    for (const src of scriptSrcs(p)) {
      assert.doesNotMatch(src, /jquery-?ui/i, `${p}: ${src}`);
      const jq = src.match(/jquery[@/-](\d+\.\d+\.\d+)/i);
      if (/jquery/i.test(src)) assert.ok(jq && !isOlderThan(jq[1], "3.4.0"), `${p}: ${src}`);
      const bs = src.match(/bootstrap@(\d+\.\d+\.\d+)/i);
      if (/bootstrap[^/]*\.js/i.test(src)) assert.ok(bs && !isOlderThan(bs[1], "4.3.1"), `${p}: ${src}`);
    }
});

test("index.html loads no jQuery", () => {
  assert.ok(!scriptSrcs("index.html").some((s) => /jquery/i.test(s)));
});

// magic_incremental.html is out of scope (its jQuery 3.6.0 is already clean).
test("the upgraded pages' CDN scripts carry an integrity hash", () => {
  for (const p of ["dnd_tristana2.html", "scotlandyardsolver.html"])
    for (const m of withoutComments(p).matchAll(/<script\b[^>]*\bsrc\s*=\s*["'](https:[^"']+)["'][^>]*>/gi)) {
      if (!/jquery|bootstrap/i.test(m[1])) continue;
      assert.match(m[0], /\bintegrity\s*=\s*["']sha(256|384|512)-/, `${p}: ${m[1]}`);
      assert.match(m[0], /\bcrossorigin\s*=/, `${p}: ${m[1]}`);
    }
});
