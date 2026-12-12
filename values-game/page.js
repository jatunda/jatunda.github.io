// The Values game page: draws each stage of a Run (the Sort, Narrow it
// to 10, Your 10, the Order, Your top 10, and for now a stand-in for the
// Top-up) and wires it to the logic module (window.ValuesGame) and the
// list of Values (window.VALUES_LIST). A Run lives only in memory.
(function () {
  "use strict";

  const VG = window.ValuesGame;
  const VALUES = window.VALUES_LIST;
  const app = document.getElementById("app");
  // Says the Sort's new card to a screen reader (the card itself is
  // redrawn with each answer).
  const announce = document.getElementById("announce");

  // The Run, and the stack of earlier Runs that Undo/Back returns to:
  // every action pushes the Run it was given.
  let run;
  let history;

  function newRun() {
    run = VG.startRun(VALUES, Math.random);
    history = [];
  }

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

  function button(cls, text, onClick) {
    const b = el("button", { class: cls, type: "button", text });
    b.addEventListener("click", onClick);
    return b;
  }

  // How a Value is drawn, wherever it shows: the one place to change for
  // a card look with pictures.
  function renderValue(value) {
    return el("span", { class: "value", text: value });
  }

  // Takes the action: next is the Run it gives. focus picks the control
  // to focus when the stage stays the same.
  function act(next, focus) {
    history.push(run);
    const before = run.stage;
    run = next;
    render(before, focus);
  }

  // Undo (a tap on this screen) or Back (the screen before): the Run on
  // top of the stack comes back.
  function undo() {
    const before = run.stage;
    run = history.pop();
    render(before, () => {
      const b = app.querySelector(".undo");
      return b.disabled ? null : b;
    });
  }

  // Draws the Run's stage. A change of stage puts focus on the new
  // screen's heading (so a screen reader says where it is), which also
  // brings the screen's top into view;
  // within a stage, focus goes to the control focus() gives, if any.
  function render(stageBefore, focus) {
    const screens = { sort: drawSort, pare: drawPare, topup: drawStandIn, confirm: drawConfirm, order: drawOrder, done: drawDone };
    app.replaceChildren(...screens[run.stage]());
    keepClearOf(app.querySelector(".foot"));
    const target = run.stage === stageBefore && focus ? focus() : null;
    if (target) target.focus();
    else {
      const heading = app.querySelector("h1");
      heading.tabIndex = -1;
      heading.focus();
    }
  }

  // Scrolling to a focused control (Tab) keeps it above the fixed foot:
  // the stylesheet pads the page's scrolling at the foot by the foot's
  // height, kept here. One observer, moved to each new foot.
  const footObserver = new ResizeObserver(([entry]) => document.documentElement.style.setProperty("--foot-height", `${entry.target.getBoundingClientRect().height}px`));
  function keepClearOf(foot) {
    footObserver.disconnect();
    footObserver.observe(foot);
  }

  // The Undo/Back button: "Undo" when the Run before is on this same
  // stage, "Back" when it is on an earlier one, disabled with nothing to
  // go back to.
  function undoButton() {
    const top = history[history.length - 1];
    const b = button("undo", top && top.stage !== run.stage ? "Back" : "Undo", undo);
    b.disabled = !top;
    return b;
  }

  // Every screen's fixed foot: lines above (a count, the progress bar),
  // then a row with Undo/Back and the screen's own controls.
  function foot(above, beside) {
    return el("div", { class: "foot" }, el("div", { class: "foot-inner" }, ...above, el("div", { class: "foot-row" }, undoButton(), ...beside)));
  }

  const stepLabel = (text) => el("p", { class: "step", text });

  // The tile columns the page has room for, for the Pare-down: as many
  // 9rem tiles, with 8px gaps, as fit the column, and at least 2.
  function columns() {
    const cs = getComputedStyle(app);
    const width = app.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const tile = 9 * parseFloat(getComputedStyle(document.documentElement).fontSize);
    return Math.max(2, Math.floor((width + 8) / (tile + 8)));
  }

  const PILES = [
    ["little", "A little"],
    ["some", "Some"],
    ["lot", "A lot"],
  ];

  function drawSort() {
    const value = run.deck[run.i];
    const next = run.deck[run.i + 1];
    // The next card waits underneath the current one.
    const stack = el("div", { class: "cardstack" });
    if (next) stack.append(el("div", { class: "sortcard under", "data-card": "under", "aria-hidden": "true" }, renderValue(next)));
    stack.append(el("div", { class: "sortcard", "data-card": "top" }, renderValue(value)));
    const piles = PILES.map(([pile, name]) =>
      button(`pile ${pile}`, name, () => {
        act(VG.answer(run, pile, columns()), () => app.querySelector(`.pile.${pile}`));
        if (run.stage === "sort") announce.textContent = run.deck[run.i];
      }),
    );
    const done = run.i / run.deck.length;
    return [
      el("h1", { class: "screen-title", text: "How much does this matter to you?" }),
      stack,
      el("div", { class: "piles" }, ...piles),
      foot([el("div", { class: "progress", "aria-hidden": "true" }, el("div", { class: "progress-fill", style: `width: ${done * 100}%` }))], [el("span", { class: "step", text: `${run.i + 1} of ${run.deck.length}` })]),
    ];
  }

  // A Value as a tile to tap, with its class(es).
  function tile(value, cls, onClick) {
    const t = el("button", { class: `tile ${cls}`, type: "button" }, renderValue(value));
    t.addEventListener("click", onClick);
    return t;
  }

  // Narrow it to 10 (the Pare-down): the kept Values in their columns,
  // each let go by a tap; under them, the greyed "Let go" group, each
  // brought back by a tap (focus follows it to its new place).
  function drawPare() {
    const left = run.cols.flat().length;
    const atTen = left === 10;
    // At 10 the 10 look picked and refuse taps, announced as unavailable
    // (aria-disabled, so each keeps its focus).
    // After letting one go, focus moves to the tile that now fills its
    // place in its column, or to the column's last tile.
    const keptTile = (v, row, c) => {
      const t = tile(v, "kept", () => {
        if (atTen) return;
        act(VG.letGo(run, v), () => {
          const col = app.querySelectorAll(".col")[c].querySelectorAll(".tile");
          return col[row] || col[col.length - 1];
        });
      });
      if (atTen) t.setAttribute("aria-disabled", "true");
      return t;
    };
    const cols = el("div", { class: atTen ? "cols complete" : "cols", style: `grid-template-columns: repeat(${run.cols.length}, minmax(0, 1fr))` }, ...run.cols.map((col, c) => el("div", { class: "col" }, ...col.map((v, row) => keptTile(v, row, c)))));
    const out = [
      stepLabel("Step 2 of 4"),
      el("h1", { class: "screen-title", text: "Narrow it to 10" }),
      el("p", { class: "muted", text: "These all matter a lot to you. Tap one to let it go, until 10 are left. Tap a greyed one to bring it back." }),
      cols,
    ];
    if (run.letGo.length)
      out.push(
        el("p", { class: "group-label", id: "let-go-label", text: "Let go" }),
        el("div", { class: "tiles", role: "group", "aria-labelledby": "let-go-label" }, ...run.letGo.map((v) => tile(v, "let-go", () => act(VG.bringBack(run, v), () => [...app.querySelectorAll(".cols .tile")].find((t) => t.textContent === v))))),
      );
    const go = button("primary", "Continue", () => act(VG.toContinue(run)));
    go.disabled = !atTen;
    out.push(foot([el("p", { class: "count", text: atTen ? "Your 10" : `${left} left · let go of ${left - 10} more` })], [go]));
    return out;
  }

  // The Top-up is still to come: a plain screen that says so, with Back.
  function drawStandIn() {
    return [
      stepLabel("Step 2 of 4"),
      el("h1", { class: "screen-title", text: "Make it 10" }),
      el("p", { class: "muted", text: "This step is coming soon. Use Back to change your answers." }),
      foot([], []),
    ];
  }

  function drawConfirm() {
    return [
      stepLabel("Step 3 of 4"),
      el("h1", { class: "screen-title", id: "ten-heading", text: "Your 10" }),
      el("p", { class: "muted", text: "Take a moment with these. Next you’ll put them in order." }),
      el("ul", { class: "confirm-list", "aria-labelledby": "ten-heading" }, ...run.ten.map((v) => el("li", {}, renderValue(v)))),
      foot([], [button("primary", "Put them in order", () => act(VG.startOrder(run)))]),
    ];
  }

  // A numbered row: its rank badge and Value, named "1. Value".
  const rankedItem = (value, i) => el("li", { "aria-label": `${i + 1}. ${value}` }, el("span", { class: "num", "aria-hidden": "true", text: String(i + 1) }), renderValue(value));

  function drawOrder() {
    const left = run.ten.filter((v) => !run.ranked.includes(v));
    const n = run.ranked.length + 1;
    const out = [
      stepLabel("Step 4 of 4"),
      el("h1", { class: "screen-title", text: n === 1 ? "Which matters most?" : `Which comes next? (#${n})` }),
      el("p", { class: "muted", text: "Tap the one that matters most of those left." }),
    ];
    if (run.ranked.length) out.push(el("ol", { class: "placed", "aria-label": "Placed so far" }, ...run.ranked.map(rankedItem)));
    const tiles = left.map((v) => {
      const tile = el("button", { class: "tile", type: "button" }, renderValue(v));
      // Focus moves to the first tile left.
      tile.addEventListener("click", () => act(VG.place(run, v), () => app.querySelector(".tile")));
      return tile;
    });
    out.push(el("div", { class: "tiles" }, ...tiles), foot([el("p", { class: "count", text: `${run.ranked.length} of 10 placed` })], []));
    return out;
  }

  function drawDone() {
    return [
      el("h1", { class: "screen-title", id: "top10-heading", text: "Your top 10" }),
      el("ol", { class: "top10", "aria-labelledby": "top10-heading" }, ...run.ranked.map(rankedItem)),
      foot([], [
        button("ghost", "Try again", () => {
          newRun();
          render(null);
        }),
      ]),
    ];
  }

  // Every visit starts a new Run on the first card.
  newRun();
  app.replaceChildren(...drawSort());
  keepClearOf(app.querySelector(".foot"));
})();
