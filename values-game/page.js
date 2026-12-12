// The Values game page: draws the three screens (Shortlist, Matchup,
// Top 3) and wires them to the logic module (window.ValuesGame) and the
// list of Values (window.VALUES_LIST). A Run lives only in memory.
(function () {
  "use strict";

  const VG = window.ValuesGame;
  const VALUES = window.VALUES_LIST;
  const app = document.getElementById("app");

  // The one storage key the page writes: the latest Top 3.
  const SAVED_KEY = "values-game:top3";

  let ticked = new Set();
  let run = null;

  // An element: tag, attributes ({ class, text, and any attribute }) and
  // children.
  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === "class") node.className = v;
      else if (k === "text") node.textContent = v;
      else node.setAttribute(k, v);
    }
    node.append(...children);
    return node;
  }

  // How a Value is drawn, wherever it shows: the one place to change for
  // a card look with pictures.
  function renderValue(value) {
    return el("span", { class: "value", text: value });
  }

  function show(...nodes) {
    app.replaceChildren(...nodes);
  }

  // After a screen change the focused control is gone: focus moves to the
  // new screen's heading, so a screen reader says where it is and Tab
  // goes on from there.
  function focusHeading() {
    const heading = app.querySelector("h1");
    heading.tabIndex = -1;
    heading.focus();
  }

  // The count under the tiles: "6 ticked", or, below the minimum,
  // "2 ticked · tick at least 3 to start".
  function countLine() {
    const n = `${ticked.size} ticked`;
    return ticked.size < VG.MIN_SHORTLIST ? `${n} · tick at least ${VG.MIN_SHORTLIST} to start` : n;
  }

  function showShortlist() {
    const count = el("p", { class: "count", "aria-live": "polite", text: countLine() });
    const start = el("button", { class: "primary", type: "button", text: "Start" });
    start.disabled = ticked.size < VG.MIN_SHORTLIST;
    start.addEventListener("click", startRun);
    const grid = el("div", { class: "tiles" });
    for (const value of VALUES) {
      const tile = el("button", { class: "tile", type: "button", "data-value": value, "aria-pressed": String(ticked.has(value)) }, renderValue(value));
      tile.addEventListener("click", () => {
        if (ticked.has(value)) ticked.delete(value);
        else ticked.add(value);
        tile.setAttribute("aria-pressed", String(ticked.has(value)));
        count.textContent = countLine();
        start.disabled = ticked.size < VG.MIN_SHORTLIST;
      });
      grid.append(tile);
    }
    const bar = el("div", { class: "start-bar" }, el("div", { class: "start-bar-inner" }, count, start));
    show(el("h1", { text: "Values game" }), el("p", { class: "muted", text: "Pick any values that resonate with you." }), grid, bar);
    keepClearOf(bar);
  }

  // Scrolling to a focused control (Tab) keeps it above the fixed bar:
  // the stylesheet pads the page's scrolling at the foot by the bar's
  // height, kept here.
  // One observer, moved to each new bar, so none is left on a removed one.
  const barObserver = new ResizeObserver(([entry]) => document.documentElement.style.setProperty("--start-bar-height", `${entry.target.getBoundingClientRect().height}px`));
  function keepClearOf(bar) {
    barObserver.disconnect();
    barObserver.observe(bar);
  }

  function startRun() {
    // The Shortlist in the list's own order; the logic shuffles it.
    run = VG.startRun(VALUES.filter((v) => ticked.has(v)), Math.random);
    showRun();
    window.scrollTo(0, 0);
  }

  function showRun() {
    if (run.top3) {
      saveTop3(run.top3);
      showTop3(run.top3, "Your top 3");
      focusHeading();
    } else showMatchup();
  }

  // The saved Top 3, or null if there is none or storage can't be read.
  function loadTop3() {
    try {
      return VG.top3FromText(localStorage.getItem(SAVED_KEY));
    } catch {
      return null;
    }
  }

  // Replaces the saved Top 3; a browser that blocks storage keeps none.
  function saveTop3(top3) {
    try {
      localStorage.setItem(SAVED_KEY, VG.top3ToText(top3));
    } catch {
      // Nothing saved: the Run still shows its Top 3.
    }
  }

  function showMatchup() {
    const cards = run.matchup.map((value) => {
      const card = el("button", { class: "card", type: "button", "data-choice": "" }, renderValue(value));
      // One choice per press: the second click of a double-click, and the
      // repeats of a held Enter or Space, would land on the next pair.
      card.addEventListener("click", (e) => {
        if (e.detail > 1) return;
        run = VG.choose(run, value);
        showRun();
      });
      card.addEventListener("keydown", (e) => {
        if (e.repeat && (e.key === "Enter" || e.key === " ")) e.preventDefault();
      });
      return card;
    });
    const done = (run.choice - 1) / run.atMost;
    show(
      el("h1", { class: "screen-title", id: "matchup-question", text: "Which matters more?" }),
      // The question names the pair, so a screen reader says it with each card.
      el("div", { class: "versus", role: "group", "aria-labelledby": "matchup-question" }, ...cards, el("span", { class: "vs", "aria-hidden": "true", text: "vs" })),
      el("div", { class: "progress", "aria-hidden": "true" }, el("div", { class: "progress-fill", style: `width: ${Math.min(100, done * 100)}%` })),
      el("p", { class: "muted", text: `Choice ${run.choice} · at most ${run.atMost}` }),
    );
    // The chosen card is gone: a keyboard user carries on from the first
    // of the new pair.
    cards[0].focus();
  }

  // A ranked Top 3 shows its ranks 1 to 3; an unranked one (a Shortlist
  // of exactly 3) shows none, and says why.
  function showTop3(top3, heading) {
    const items = top3.values.map((value, i) =>
      top3.ranked
        ? el("li", { class: "top3-item", "aria-label": `${i + 1}. ${value}` }, el("span", { class: "rank", "aria-hidden": "true", text: String(i + 1) }), renderValue(value))
        : el("li", { class: "top3-item", "aria-label": value }, renderValue(value)),
    );
    const again = el("button", { class: "ghost", type: "button", text: "Try again" });
    again.addEventListener("click", () => {
      ticked = new Set();
      run = null;
      showShortlist();
      focusHeading();
      window.scrollTo(0, 0);
    });
    // The list is named by the heading above it.
    const list = el(top3.ranked ? "ol" : "ul", { class: "ranks", "aria-labelledby": "top3-heading" }, ...items);
    const note = top3.ranked ? [] : [el("p", { class: "muted", text: "You picked exactly 3, so they aren't ranked." })];
    show(el("h1", { class: "screen-title", id: "top3-heading", text: heading }), list, ...note, again);
  }

  // A returning visitor opens on their latest Top 3; anyone else on the
  // Shortlist.
  const saved = loadTop3();
  if (saved) showTop3(saved, "Your last top 3");
  else showShortlist();
})();
