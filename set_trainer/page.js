// Set Trainer page module: draws cards, wires taps and keys to the logic
// module, and plays feedback. Holds no game rules.
(function () {
  "use strict";
  const T = window.SetTrainer;

  const SVG_NS = "http://www.w3.org/2000/svg";
  const COLORS = ["#c8102e", "#1b7f3a", "#6b2c91"]; // red, green, purple
  const AUTO_ADVANCE_MS = 1500;
  const WRONG_FLASH_MS = 900;

  // Symbol shapes, centred on (0, 0), about 70 wide and 28 tall.
  const SHAPES = [
    "M -35 0 L 0 -14 L 35 0 L 0 14 Z", // diamond
    "M -21 -14 H 21 A 14 14 0 0 1 21 14 H -21 A 14 14 0 0 1 -21 -14 Z", // oval
    // squiggle: one wavy edge, then the same edge turned 180 degrees
    "M -34 8 C -38 -6 -26 -16 -12 -11 C -2 -7 6 -6 16 -12 C 24 -17 31 -18 34 -8" +
      " C 38 6 26 16 12 11 C 2 7 -6 6 -16 12 C -24 17 -31 18 -34 8 Z",
  ];
  // Symbol centres (y) on a 100 x 140 card, for 1, 2 or 3 symbols.
  const STACKS = [[70], [50, 90], [30, 70, 110]];

  const params = new URLSearchParams(location.search);
  const seed = params.get("seed");
  const rng = seed !== null ? T.createRng(seed) : Math.random;

  const spreadEl = document.getElementById("spread");
  const statusEl = document.getElementById("status");
  const nextBtn = document.getElementById("next");

  let puzzle = null;
  let selected = [];
  let solved = false;
  let busy = false; // during wrong-answer flash
  let advanceTimer = null;

  function el(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const k in attrs) node.setAttribute(k, attrs[k]);
    return node;
  }

  function buildPatterns() {
    const defs = document.getElementById("card-defs");
    COLORS.forEach((color, i) => {
      const p = el("pattern", {
        id: "stripes-" + i,
        width: "5",
        height: "5",
        patternUnits: "userSpaceOnUse",
      });
      p.appendChild(el("line", { x1: "1.5", y1: "0", x2: "1.5", y2: "5", stroke: color, "stroke-width": "1.8" }));
      defs.appendChild(p);
    });
  }

  function drawCard(card) {
    const [n, shape, color, shading] = card;
    const svg = el("svg", { viewBox: "0 0 100 140", "aria-hidden": "true", focusable: "false" });
    const fill = [COLORS[color], `url(#stripes-${color})`, "none"][shading];
    for (const y of STACKS[n]) {
      svg.appendChild(
        el("path", {
          d: SHAPES[shape],
          transform: `translate(50 ${y})`,
          fill,
          stroke: COLORS[color],
          "stroke-width": "3",
          "stroke-linejoin": "round",
        })
      );
    }
    return svg;
  }

  function render() {
    spreadEl.replaceChildren();
    puzzle.spread.forEach((card, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "card";
      btn.setAttribute("aria-label", T.cardName(card));
      btn.setAttribute("aria-pressed", "false");
      btn.appendChild(drawCard(card));
      btn.addEventListener("click", () => toggle(i));
      // Key hint sits beside the button so it doesn't change the card's name.
      const key = document.createElement("span");
      key.className = "key";
      key.setAttribute("aria-hidden", "true");
      key.textContent = String(i + 1);
      const slot = document.createElement("div");
      slot.className = "slot";
      slot.append(btn, key);
      spreadEl.appendChild(slot);
    });
  }

  function cardButtons() {
    return Array.from(spreadEl.querySelectorAll(".card"));
  }

  function newPuzzle() {
    clearTimeout(advanceTimer);
    puzzle = T.generatePuzzle("find-a-set", "medium", rng);
    selected = [];
    solved = false;
    busy = false;
    nextBtn.disabled = true;
    statusEl.textContent = "";
    render();
  }

  function toggle(i) {
    if (solved || busy || !puzzle.spread[i]) return;
    const at = selected.indexOf(i);
    if (at >= 0) selected.splice(at, 1);
    else selected.push(i);
    cardButtons().forEach((b, j) => b.setAttribute("aria-pressed", String(selected.includes(j))));
    if (selected.length === 3) check();
  }

  function check() {
    const buttons = selected.map((i) => cardButtons()[i]);
    if (T.checkAnswer(puzzle, { picks: selected }).correct) {
      solved = true;
      buttons.forEach((b) => b.classList.add("correct"));
      statusEl.textContent = "Set!";
      nextBtn.disabled = false;
      advanceTimer = setTimeout(newPuzzle, AUTO_ADVANCE_MS);
    } else {
      busy = true;
      buttons.forEach((b) => b.classList.add("wrong"));
      statusEl.textContent = "Not a Set. Try again.";
      setTimeout(() => {
        buttons.forEach((b) => {
          b.classList.remove("wrong");
          b.setAttribute("aria-pressed", "false");
        });
        selected = [];
        busy = false;
      }, WRONG_FLASH_MS);
    }
  }

  function next() {
    if (solved) newPuzzle();
  }

  nextBtn.addEventListener("click", next);
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[1-9]$/.test(e.key)) toggle(Number(e.key) - 1);
    else if (e.key === "n" || e.key === "N" || e.key === "Enter") {
      if (e.key === "Enter" && document.activeElement && document.activeElement.tagName === "BUTTON") return;
      next();
    }
  });

  buildPatterns();
  newPuzzle();
})();
