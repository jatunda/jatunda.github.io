// The Values game page: draws each stage of a Run (the Sort, Narrow it
// to 10, Make it 10, Your 10, the Order, Your top 10) and wires it to the
// logic module (window.ValuesGame) and the list of Values
// (window.VALUES_LIST). A Run lives only in memory; a finished Run's Top
// 10 is saved in this browser for the next visit.
(function () {
  "use strict";

  const VG = window.ValuesGame;
  const VALUES = window.VALUES_LIST;
  // The size of a Top 10.
  const GOAL = VG.GOAL;
  const app = document.getElementById("app");
  // Says the Sort's new card to a screen reader (the card itself is
  // redrawn with each answer, and with each Undo or Back to it).
  const announce = document.getElementById("announce");
  function sayCard() {
    if (run.stage === "sort") announce.textContent = run.deck[run.i];
  }

  // The Run, and the stack of earlier Runs that Undo/Back returns to:
  // every action pushes the Run it was given.
  let run;
  let history;

  // The saved Top 10, under the one key the page uses. Storage can be
  // blocked or full: every access is wrapped, and then nothing is saved.
  const SAVED_KEY = "values-game:top10";
  function readSaved() {
    try {
      return VG.top10FromText(localStorage.getItem(SAVED_KEY));
    } catch {
      return null;
    }
  }
  function save(top10) {
    try {
      localStorage.setItem(SAVED_KEY, VG.top10ToText(top10));
    } catch {
      // Not saved; the Run still finishes.
    }
  }

  function newRun() {
    run = VG.startRun(VALUES, Math.random);
    history = [];
  }

  // Motion: every timing and easing (spec "Motion"), the one place to
  // tune them. Under reduced motion only opacity ever changes.
  const MOTION = {
    // A change of screen: fade out, swap and scroll to the top, fade in.
    stageFade: 600,
    // The Sort toss: its length, where in it the card tops its hop (up
    // 36px, a quarter of the way to the button plus 18px to a random
    // side, scale 0.62, half its 14 to 24 degree spin), the easings up
    // and down, and the button's squash and wobble after it.
    toss: 560,
    tossPeak: 0.33,
    tossUp: "cubic-bezier(.2,.8,.5,.92)",
    tossDown: "cubic-bezier(.4,.12,.8,.6)",
    catchDelay: 500,
    catch: 480,
    // Fades in or out within a screen.
    fade: 350,
    // Narrow it to 10: a let-go tile fades out in place (to scale 0.94);
    // only then does what moved glide to its new place.
    letGoFade: 400,
    // Within a screen, tiles glide to their new places and ease into
    // their new look.
    glide: 450,
    glideEase: "cubic-bezier(.2,.7,.2,1)",
  };
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  // True while the old screen fades out: taps on it are ignored.
  let leaving = false;
  // True while a let-go tile fades out: the kept tiles ignore taps, and
  // say so (aria-disabled).
  let holding = false;

  // A change of screen: the old one fades out, then swap() draws the new
  // one (scrolled to the top), which fades in. Motion within the old
  // screen first finishes. Reduced motion keeps these fades. The swap
  // keeps time by the clock, not by the fade: a browser can be slow to
  // start an animation (headless Chromium, after a reload, waits for
  // something else to ask for a frame), and the new screen must not wait
  // on it.
  function changeScreen(swap) {
    settle();
    leaving = true;
    const out = app.animate([{ opacity: 1 }, { opacity: 0 }], { duration: MOTION.stageFade, easing: "ease", fill: "forwards" });
    setTimeout(() => {
      leaving = false;
      swap();
      app.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MOTION.stageFade, easing: "ease" });
      out.cancel();
    }, MOTION.stageFade);
  }

  // Finishes the motion on the screen (all: and the Sort's tosses too),
  // so what comes next starts from where things come to rest: a tap
  // during a glide first finishes it.
  function settle(all) {
    for (const a of document.getAnimations()) if (all || app.contains(a.effect.target)) a.finish();
    holding = false;
  }

  function endHold() {
    holding = false;
    for (const t of app.querySelectorAll(".cols .tile:not(.picked)")) t.removeAttribute("aria-disabled");
  }

  // Where each tile (anything with a data-key) is on screen, and how it
  // looks.
  const LOOK = ["backgroundColor", "borderColor", "opacity", "boxShadow", "color"];
  function where() {
    const was = new Map();
    for (const n of app.querySelectorAll("[data-key]")) {
      const cs = getComputedStyle(n);
      was.set(n.dataset.key, { box: n.getBoundingClientRect(), look: Object.fromEntries(LOOK.map((p) => [p, cs[p]])) });
    }
    return was;
  }

  // After a redraw within a screen: every tile glides from where it was
  // (was, from where()) to its new place and eases into its new look;
  // new ones fade in. With letGo ({ value, tile }: the tapped tile) the
  // tapped tile first fades out in place while its greyed copy fades in
  // with its group, and everything else waits, then glides.
  // Under reduced motion a tile that moved fades in at its new place
  // (after the let-go fade), and looks change at once.
  function glide(was, letGo) {
    const still = reducedMotion.matches;
    const hold = letGo ? MOTION.letGoFade : 0;
    const span = still ? MOTION.fade : MOTION.glide;
    const h = hold / (hold + span);
    if (letGo) fadeOutInPlace(letGo.tile, was.get(letGo.value).box, still);
    // How far the "Let go" label moved: a new greyed tile waits with its
    // group until the glide.
    const label = app.querySelector('[data-key="group-let-go"]');
    const lw = label && was.get("group-let-go");
    const lb = label && label.getBoundingClientRect();
    const lt = lw ? `translate(${lw.box.left - lb.left}px, ${lw.box.top - lb.top}px)` : "none";
    for (const n of app.querySelectorAll("[data-key]")) {
      const before = letGo && n.dataset.key === letGo.value ? null : was.get(n.dataset.key);
      const cs = getComputedStyle(n);
      const box = n.getBoundingClientRect();
      const opacity = cs.opacity;
      const moved = before && (Math.abs(before.box.left - box.left) > 0.5 || Math.abs(before.box.top - box.top) > 0.5);
      if (!before || (still && moved)) {
        // Fades in at its new place (with a let-go: under full motion
        // during the fade, under reduced motion after it).
        const frames = !hold
          ? [{ opacity: 0 }, { opacity }]
          : still
            ? [{ opacity: 0 }, { opacity: 0, offset: h }, { opacity }]
            : [
                { opacity: 0, transform: lt, offset: 0 },
                { opacity, transform: lt, offset: h, easing: MOTION.glideEase },
                { opacity, transform: "none", offset: 1 },
              ];
        n.animate(frames, { duration: hold ? hold + span : MOTION.fade, easing: hold ? "linear" : "ease" });
        continue;
      }
      const now = Object.fromEntries(LOOK.map((p) => [p, cs[p]]));
      if (still || (!moved && LOOK.every((p) => now[p] === before.look[p]))) continue;
      const from = { ...before.look, transform: `translate(${before.box.left - box.left}px, ${before.box.top - box.top}px)` };
      const to = { ...now, transform: "none" };
      n.animate(hold ? [{ ...from, offset: 0 }, { ...from, offset: h, easing: MOTION.glideEase }, { ...to, offset: 1 }] : [from, to], { duration: hold + span, easing: hold ? "linear" : MOTION.glideEase });
    }
  }

  // A copy of node for motion to move or fade: drawn over the page at
  // box (node's box in the window), hidden from screen readers and taps,
  // and no longer a tile or card the page finds. Added to parent: in the
  // screen it scrolls with the page; on the body it stays where it is in
  // the window.
  function ghostOf(node, box, parent) {
    const copy = node.cloneNode(true);
    copy.removeAttribute("data-key");
    copy.removeAttribute("data-card");
    copy.setAttribute("aria-hidden", "true");
    copy.inert = true;
    const fixed = parent === document.body;
    const [x, y] = fixed ? [0, 0] : [scrollX, scrollY];
    Object.assign(copy.style, { position: fixed ? "fixed" : "absolute", left: `${box.left + x}px`, top: `${box.top + y}px`, width: `${box.width}px`, height: `${box.height}px`, margin: 0, pointerEvents: "none", zIndex: 1 });
    parent.append(copy);
    return copy;
  }

  // The let-go tile's fade: a copy of it (of tile, at box) fades out where
  // it was, over the new screen, while the kept tiles ignore taps.
  function fadeOutInPlace(tile, box, still) {
    const copy = ghostOf(tile, box, app);
    copy
      .animate(still ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(0.94)" }], { duration: MOTION.letGoFade, easing: "ease" })
      .finished.then(() => {
        copy.remove();
        endHold();
      });
  }

  // The Sort toss: a copy of the answered card (card, its box read before
  // the answer) flies off over the new top card and into, and behind, the
  // pressed button (pile), which squashes and wobbles as it lands. Under
  // reduced motion the copy fades out over the new card. The copy lives
  // outside the screen, so further answers redraw without stopping it.
  function toss(card, box, pile) {
    const ghost = ghostOf(card, box, document.body);
    ghost.classList.add("toss");
    const gone = () => ghost.remove();
    if (reducedMotion.matches) {
      ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: MOTION.fade, easing: "ease" }).finished.then(gone);
      return;
    }
    const b = pile.getBoundingClientRect();
    const dx = b.left + b.width / 2 - (box.left + box.width / 2);
    const dy = b.top + b.height / 2 - (box.top + box.height / 2);
    const side = Math.random() < 0.5 ? -1 : 1;
    const spin = side * (14 + Math.random() * 10);
    ghost
      .animate(
        [
          { transform: "none", offset: 0, easing: MOTION.tossUp },
          { transform: `translate(${dx * 0.25 + side * 18}px, -36px) rotate(${spin * 0.5}deg) scale(0.62)`, offset: MOTION.tossPeak, easing: MOTION.tossDown },
          { transform: `translate(${dx}px, ${dy}px) rotate(${spin}deg) scale(0.2)`, offset: 1 },
        ],
        { duration: MOTION.toss },
      )
      .finished.then(gone);
    pile.animate(
      [
        { transform: "none" },
        { transform: "scale(1.12, 0.86)", offset: 0.25 },
        { transform: "scale(0.95, 1.06) rotate(-2deg)", offset: 0.55 },
        { transform: "scale(1.02, 0.98) rotate(1deg)", offset: 0.8 },
        { transform: "none" },
      ],
      { duration: MOTION.catch, delay: MOTION.catchDelay, easing: "ease-out" },
    );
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

  // Takes the action step() gives (the Run after it), unless the screen
  // is fading out, when taps on it are ignored. focus picks the control
  // to focus when the stage stays the same; letGo is a let-go's tile (see
  // glide).
  function act(step, focus, letGo) {
    if (leaving) return;
    const next = step();
    history.push(run);
    const before = run.stage;
    run = next;
    // A Run that finishes saves its Top 10, replacing any earlier one.
    if (run.stage === "done") save(run.ranked);
    show(run.stage !== before, focus, { letGo });
  }

  // Undo (a tap on this screen) or Back (the screen before): the Run on
  // top of the stack comes back. Undo snaps back at once, with no motion;
  // Back fades like any change of screen.
  function undo() {
    if (leaving) return;
    const before = run.stage;
    run = history.pop();
    sayCard();
    settle(true);
    show(
      run.stage !== before,
      () => {
        const b = app.querySelector(".undo");
        return b.disabled ? null : b;
      },
      { still: true },
    );
  }

  // Shows the Run: a new screen (changed) fades in place of the old one;
  // within a screen it is redrawn and its tiles glide (how.letGo: after
  // a let-go's fade), or with how.still snap at once.
  function show(changed, focus, how = {}) {
    if (changed) return changeScreen(() => render(true));
    settle();
    const was = how.still ? null : where();
    if (how.letGo) holding = true;
    render(false, focus);
    if (was) glide(was, how.letGo);
  }

  // Draws the Run's stage. A new screen (changed) puts focus on its
  // heading (so a screen reader says where it is), scrolled to the top;
  // within a screen, focus goes to the control focus() gives, if any.
  function render(changed, focus) {
    const screens = { sort: drawSort, pare: drawPare, topup: drawTopup, confirm: drawConfirm, order: drawOrder, done: drawDone };
    app.replaceChildren(...screens[run.stage]());
    keepClearOf(app.querySelector(".foot"));
    const target = !changed && focus ? focus() : null;
    if (target) target.focus();
    else {
      const heading = app.querySelector("h1");
      heading.tabIndex = -1;
      heading.focus();
    }
    if (changed) window.scrollTo(0, 0);
  }

  // Scrolling to a focused control (Tab) keeps it above the fixed foot:
  // the stylesheet pads the page's scrolling at the foot by the foot's
  // height, kept here, rounded up to a whole pixel (scrolling is by whole
  // pixels, so a fraction left a focused tile a fraction under the foot).
  // One observer, moved to each new foot.
  const footObserver = new ResizeObserver(([entry]) => document.documentElement.style.setProperty("--foot-height", `${Math.ceil(entry.target.getBoundingClientRect().height)}px`));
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
        // The answer counts at the tap; then the old card is tossed into
        // the button now on screen.
        if (leaving) return;
        const card = app.querySelector('[data-card="top"]');
        const box = card.getBoundingClientRect();
        act(() => VG.answer(run, pile, columns()), () => app.querySelector(`.pile.${pile}`));
        sayCard();
        toss(card, box, app.querySelector(`.pile.${pile}`));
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

  // Narrow it to 10 (the Pare-down): the kept Values in their columns,
  // each let go by a tap; under them, the greyed "Let go" group, each
  // brought back by a tap (focus follows it to its new place).
  function drawPare() {
    const left = run.cols.flat().length;
    const atTen = left === GOAL;
    // At 10 the 10 look picked and refuse taps, announced as unavailable
    // (aria-disabled, so each keeps its focus).
    // After letting one go, focus moves to the tile that now fills its
    // place in its column, or to the column's last tile.
    const keptTile = (v, row, c) => {
      // During a let-go's fade the kept tiles ignore taps too.
      const t = tile(v, atTen ? "kept picked" : "kept", () => {
        if (atTen || holding) return;
        act(
          () => VG.letGo(run, v),
          () => {
            const col = app.querySelectorAll(".col")[c].querySelectorAll(".tile");
            return col[row] || col[col.length - 1];
          },
          { value: v, tile: t },
        );
      });
      if (atTen || holding) t.setAttribute("aria-disabled", "true");
      return t;
    };
    // The columns are one group, named "Your 10" at 10, so a screen
    // reader hears the 10 are picked and not only unavailable.
    const cols = el("div", { class: atTen ? "cols complete" : "cols", role: "group", "aria-label": atTen ? "Your 10" : "Matter a lot", style: `grid-template-columns: repeat(${run.cols.length}, minmax(0, 1fr))` }, ...run.cols.map((col, c) => el("div", { class: "col" }, ...col.map((v, row) => keptTile(v, row, c)))));
    const out = [
      stepLabel("Step 2 of 4"),
      el("h1", { class: "screen-title", text: "Narrow it to 10" }),
      el("p", { class: "muted", text: "These all matter a lot to you. Tap one to let it go, until 10 are left. Tap a greyed one to bring it back." }),
      cols,
    ];
    if (run.letGo.length) out.push(...tileGroup("group-let-go", "Let go", run.letGo.map((v) => tile(v, "let-go", () => act(() => VG.bringBack(run, v), () => tileFor(v))))));
    const go = button("primary", "Continue", () => act(() => VG.toContinue(run)));
    go.disabled = !atTen;
    out.push(foot([el("p", { class: "count", text: atTen ? "Your 10" : `${left} left · let go of ${left - GOAL} more` })], [go]));
    return out;
  }

  // A Value as a tile to tap: its classes besides "tile" (cls) and what a
  // tap does.
  function tile(value, cls, onClick) {
    const t = el("button", { class: cls ? `tile ${cls}` : "tile", type: "button", "data-key": value }, renderValue(value));
    t.addEventListener("click", onClick);
    return t;
  }

  // A labelled group of tiles: its label above, the tiles under it.
  function tileGroup(id, label, tiles, cls = "tiles") {
    return [el("p", { class: "group-label", id, "data-key": id, text: label }), el("div", { class: cls, role: "group", "aria-labelledby": id }, ...tiles)];
  }

  // The tile on screen for value, to keep focus on it after a redraw.
  const tileFor = (value) => [...app.querySelectorAll(".tile")].find((t) => t.textContent === value);

  // Make it 10 (the Top-up): the Values the logic module offers, in
  // groups, A lot, then Some, then A little; each tile a toggle.
  function drawTopup() {
    const have = run.chosen.length;
    const done = have === GOAL;
    // At 10, the tiles not picked close.
    const pickTile = (v) => {
      const on = run.chosen.includes(v);
      const t = tile(v, on ? "picked" : "", () => act(() => VG.toggle(run, v), () => tileFor(v)));
      t.setAttribute("aria-pressed", String(on));
      t.disabled = done && !on;
      return t;
    };
    const offered = VG.offered(run);
    const groups = [
      ["lot", "Matter a lot"],
      ["some", "Matter some"],
      ["little", "Matter a little"],
    ];
    const out = [
      stepLabel("Step 2 of 4"),
      el("h1", { class: "screen-title", text: "Make it 10" }),
      el("p", { class: "muted", text: "Your top values are already picked. Add more until you have 10." }),
    ];
    for (const [pile, label] of groups) {
      const values = offered.filter((v) => run.pile[v] === pile);
      // At 10, the picked ones glow (the stylesheet's .complete).
      if (values.length) out.push(...tileGroup(`group-${pile}`, label, values.map(pickTile), done ? "tiles complete" : "tiles"));
    }
    const go = button("primary", "Continue", () => act(() => VG.toContinue(run)));
    go.disabled = !done;
    out.push(foot([el("p", { class: "count", text: done ? "Your 10" : `${have} of ${GOAL} · add ${GOAL - have} more` })], [go]));
    return out;
  }

  function drawConfirm() {
    return [
      stepLabel("Step 3 of 4"),
      el("h1", { class: "screen-title", id: "ten-heading", text: "Your 10" }),
      el("p", { class: "muted", text: "Take a moment with these. Next you’ll put them in order." }),
      el("ul", { class: "confirm-list", "aria-labelledby": "ten-heading" }, ...run.ten.map((v) => el("li", {}, renderValue(v)))),
      foot([], [button("primary", "Put them in order", () => act(() => VG.startOrder(run)))]),
    ];
  }

  // A numbered row: its rank badge and Value, named "1. Value".
  const rankedItem = (value, i) => el("li", { "aria-label": `${i + 1}. ${value}`, "data-key": value }, el("span", { class: "num", "aria-hidden": "true", text: String(i + 1) }), renderValue(value));

  function drawOrder() {
    const left = run.ten.filter((v) => !run.ranked.includes(v));
    const n = run.ranked.length + 1;
    const out = [
      stepLabel("Step 4 of 4"),
      el("h1", { class: "screen-title", text: n === 1 ? "Which matters most?" : `Which comes next? (#${n})` }),
      el("p", { class: "muted", text: "Tap the one that matters most of those left." }),
    ];
    if (run.ranked.length) out.push(el("ol", { class: "placed", "aria-label": "Placed so far" }, ...run.ranked.map(rankedItem)));
    // Focus moves to the first tile left.
    const tiles = left.map((v) => tile(v, "", () => act(() => VG.place(run, v), () => app.querySelector(".tile"))));
    out.push(el("div", { class: "tiles" }, ...tiles), foot([el("p", { class: "count", text: `${run.ranked.length} of ${GOAL} placed` })], []));
    return out;
  }

  // A ranked Top 10 under title, with Try again: the end of a Run ("Your
  // top 10"), or a returning visitor's saved one ("Your last top 10").
  function drawTop10(title, ranked) {
    return [
      el("h1", { class: "screen-title", id: "top10-heading", text: title }),
      el("ol", { class: "top10", "aria-labelledby": "top10-heading" }, ...ranked.map(rankedItem)),
      foot([], [
        button("ghost", "Try again", () => {
          if (leaving) return;
          newRun();
          show(true);
        }),
      ]),
    ];
  }

  const drawDone = () => drawTop10("Your top 10", run.ranked);

  // A visit opens on the saved Top 10, with no Run and so nothing to
  // undo, or else on a new Run's first card.
  const saved = readSaved();
  newRun();
  app.replaceChildren(...(saved ? drawTop10("Your last top 10", saved) : drawSort()));
  keepClearOf(app.querySelector(".foot"));
})();
