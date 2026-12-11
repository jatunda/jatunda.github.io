// Set Trainer page module: draws cards, wires taps and keys to the logic
// module, and plays feedback. Holds no game rules.
(function () {
  "use strict";
  const T = window.SetTrainer;

  const SVG_NS = "http://www.w3.org/2000/svg";
  const INK = { red: "#c8102e", green: "#1b7f3a", purple: "#6b2c91" };
  const COLORS = T.VALUES.color.map((name) => INK[name]);
  const WRONG_FLASH_MS = 900;
  // How long a toast shows: its animation's length too (set on the toast
  // below, so style.css has no copy of it).
  const TOAST_MS = 2500;
  // Complete the Card's Value keys: one keyboard row per attribute row.
  const VALUE_KEYS = T.keysForLayout({ lines: "columns", cols: 3, rows: T.ATTRIBUTES.length });
  const STORAGE_KEY = "setTrainer.settings";
  const INSTRUCTIONS_KEY = "setTrainer.instructions";
  // Each Drill's words: the Instructions, given whether Key labels
  // are on, and how Reveal answer introduces the cards it shows (default
  // "Here is a Set"). With labels off the Instructions mention no keys.
  const TEXT = {
    "complete-the-card": { instructions: (keys) => `Pick each Value of the card that makes a Set with the two given cards${keys ? ", or press its key" : ""}.` },
    "pick-the-completer": {
      instructions: (keys) => `Tap the card that makes a Set with the two given cards${keys ? ", or press its key" : ""}.`,
      revealed: "Here is the completing card",
    },
    "pair-up": { instructions: (keys) => `Tap two cards that make a Set with the given card${keys ? ", or press their keys" : ""}.`, revealed: "Here is a pair" },
    "find-a-set": { instructions: (keys) => `Tap three cards that form a Set${keys ? ", or press the key shown on each card" : ""}.` },
    "set-or-no-set": {
      instructions: () => `There is a 50% chance that the Spread has a Set. Tap three cards that form a Set, or press ${keyed("No Set", "Space")} if there is none.`,
    },
    "full-game": { instructions: () => `Take Sets until the deck runs out. Tap three cards, or press ${keyed("No Set", "Space")} if there is none.` },
  };

  // Symbol shapes, centred on (0, 0), about 70 wide and 28 tall.
  const SHAPES = [
    "M -35 0 L 0 -14 L 35 0 L 0 14 Z", // diamond
    "M -21 -14 H 21 A 14 14 0 0 1 21 14 H -21 A 14 14 0 0 1 -21 -14 Z", // oval
    // squiggle: one wavy edge, then the same edge turned 180 degrees
    "M -34 8 C -38 -6 -26 -16 -12 -11 C -2 -7 6 -6 16 -12 C 24 -17 31 -18 34 -8" +
      " C 38 6 26 16 12 11 C 2 7 -6 6 -16 12 C -24 17 -31 18 -34 8 Z",
  ];
  // Symbol centres along a card's long side (y on a 100 x 140 portrait
  // card, x on a 140 x 100 landscape one), for 1, 2 or 3 symbols.
  const STACKS = [[70], [50, 90], [30, 70, 110]];

  const params = new URLSearchParams(location.search);
  const seed = params.get("seed");
  const rng = seed !== null ? T.createRng(seed) : Math.random;

  const appEl = document.querySelector(".app");
  const tabsEl = document.getElementById("drill-tabs");
  const panelEl = document.getElementById("drill-panel");
  const levelsEl = document.getElementById("levels");
  const muteBtn = document.getElementById("mute");
  const settingsBtn = document.getElementById("settings-button");
  const settingsEl = document.getElementById("settings");
  const statsBtn = document.getElementById("stats-button");
  const settingsStatsBtn = document.getElementById("settings-stats");
  const statsEl = document.getElementById("stats");
  const statsScopeEl = document.getElementById("stats-scope");
  const selectEl = document.getElementById("drill-select");
  const instructionsEl = document.getElementById("instructions");
  const instructionsBtn = document.getElementById("instructions-toggle");
  const gameplayEl = document.querySelector(".gameplay");
  const boardEl = document.getElementById("board");
  const givenEl = document.getElementById("given");
  const spreadEl = document.getElementById("spread");
  const valuesEl = document.getElementById("values");
  const statusEl = document.getElementById("status");
  const toastEl = document.getElementById("toast");
  toastEl.style.animationDuration = `${TOAST_MS}ms`;
  const hintLineEl = document.getElementById("hint-line");
  const hintTextEl = hintLineEl.querySelector(".hint-text");
  const nextBtn = document.getElementById("next");
  const nextLabel = nextBtn.querySelector(".label");
  const hintBtn = document.getElementById("hint");
  const noSetBtn = document.getElementById("no-set");
  const deckEl = document.getElementById("deck");
  const gameOverEl = document.getElementById("game-over");
  const newGameBtn = document.getElementById("new-game");
  const controlsEl = document.querySelector(".controls");
  const actionsEl = document.querySelector(".actions");
  const nextSlotEl = document.getElementById("next-slot");
  const previousBtn = document.getElementById("previous");
  const previousEl = document.getElementById("previous-answer");
  const previousCardsEl = previousEl.querySelector(".previous-cards");
  const endEls = {
    time: document.getElementById("end-time"),
    sets: document.getElementById("end-sets"),
    wrongPicks: document.getElementById("end-wrong-picks"),
    wrongCalls: document.getElementById("end-wrong-calls"),
  };
  const statEls = {
    attempted: document.getElementById("stat-attempted"),
    firstTry: document.getElementById("stat-first-try"),
    streak: document.getElementById("stat-streak"),
    avgTime: document.getElementById("stat-avg-time"),
    medianTime: document.getElementById("stat-median-time"),
  };

  // Browser storage can be blocked; the page then runs on defaults.
  function loadSettings() {
    try {
      return T.parseSettings(localStorage.getItem(STORAGE_KEY));
    } catch (e) {
      return T.parseSettings(null);
    }
  }
  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (e) {
      // not saved; nothing else to do
    }
  }

  const settings = loadSettings();

  // Each Drill's Instructions state: how many times you completed it and,
  // once you toggled its Instructions, how you left them. Saved like the
  // settings; with storage blocked every visit is a first one.
  function loadInstructions() {
    try {
      return T.parseInstructions(localStorage.getItem(INSTRUCTIONS_KEY));
    } catch (e) {
      return {};
    }
  }
  function saveInstructions() {
    try {
      localStorage.setItem(INSTRUCTIONS_KEY, JSON.stringify(instructionsState));
    } catch (e) {
      // not saved; nothing else to do
    }
  }
  const instructionsState = loadInstructions();
  const instructionsEntry = (drill) => (instructionsState[drill] ||= { completed: 0 });

  // Shows the Instructions open or collapsed.
  function showInstructions(open) {
    instructionsEl.hidden = !open;
    instructionsBtn.setAttribute("aria-expanded", String(open));
    if (open) instructionsBtn.textContent = "Hide";
    else instructionsBtn.innerHTML = '<span aria-hidden="true">ⓘ</span> How to play';
  }

  // The current Drill's Instructions as they start: on load and on
  // switching Drill.
  function startInstructions() {
    const { open, completed } = instructionsEntry(settings.drill);
    showInstructions(T.instructionsOpen({ saved: open, completed }));
  }

  instructionsBtn.addEventListener("click", () => {
    const open = instructionsEl.hidden;
    instructionsEntry(settings.drill).open = open;
    saveInstructions();
    showInstructions(open);
  });

  // A completed Drill: a solved Puzzle or a finished Full Game. It counts
  // towards collapsing the Instructions next time.
  function countCompletion() {
    instructionsEntry(settings.drill).completed++;
    saveInstructions();
  }

  // What the device asks for. A setting on Device default follows these,
  // also when they change while the page is open.
  const reducedMotionQuery = matchMedia("(prefers-reduced-motion: reduce)");
  const finePointerQuery = matchMedia("(hover: hover) and (pointer: fine)");
  // Confetti, Shake and Key labels as on/off (booleans), and the
  // Auto-advance delay, from the settings and the device.
  let resolved = {};
  function resolve() {
    resolved = T.resolveSettings(settings, { reducedMotion: reducedMotionQuery.matches, finePointer: finePointerQuery.matches });
    // CSS hides the key hints from the root element.
    document.documentElement.dataset.keyLabels = resolved.keyLabels ? "on" : "off";
    renderKeyWords();
  }

  // A button's name with its key, as "No Set (Space)", when Key labels are on.
  const keyed = (name, key) => (resolved.keyLabels ? `${name} (${key})` : name);

  // A button's label as keyed(), but with the key's name in a span of its
  // own: a narrow Next slot, or No Set on a very narrow window, leaves it
  // out (see .key-name in style.css).
  function keyedLabel(el, name, key) {
    el.textContent = name;
    if (!resolved.keyLabels) return;
    const span = document.createElement("span");
    span.className = "key-name";
    span.textContent = ` (${key})`;
    el.appendChild(span);
  }

  // The words that name keys: the buttons and the Instructions.
  function renderKeyWords() {
    keyedLabel(noSetBtn, "No Set", "Space");
    keyedLabel(nextLabel, "Next", "Enter");
    keyedLabel(newGameBtn, "New game", "Enter");
    const { instructions } = TEXT[settings.drill] || {};
    instructionsEl.textContent = instructions ? instructions(resolved.keyLabels) : "";
  }
  for (const q of [reducedMotionQuery, finePointerQuery]) q.addEventListener("change", resolve);

  // The current Puzzle and what the player has done with it. In Full Game
  // the whole game is one Puzzle: state.game holds it, and the Puzzle's
  // Spread is the game's table.
  const state = {
    puzzle: null,
    game: null,
    revealed: false, // Full Game: Reveal answer was used this game
    hints: 0, // Hints taken on this Puzzle (Full Game: on this table)
    hintsUsed: 0, // Hints taken on this Puzzle or game, for the stats
    selected: [],
    rowsRight: [], // Complete the Card: which attribute rows are right
    over: false, // solved or Revealed (failed): waiting for Next
    startedAt: 0, // when the Puzzle appeared (performance.now)
    wrongPicks: 0,
    flashing: false, // a wrong pick is showing: taps wait
    advanceTimer: null,
    wrongTimer: null,
    toastTimer: null,
    // The Spread's card layout (see T.chooseLayout), or null for Complete
    // the Card; area: the board size it was chosen for.
    layout: null,
    area: null,
  };

  // This sitting's attempt logs, one per Drill and Level (memory only).
  const logs = {};
  function currentLog() {
    const key = T.statsKey(settings.drill, settings.level);
    return (logs[key] = logs[key] || []);
  }

  // Fills in the Stats popover, open or not, so it is always current.
  function renderStats() {
    const drill = T.drillById(settings.drill);
    const level = settings.level[0].toUpperCase() + settings.level.slice(1);
    statsScopeEl.textContent = drill.levels.length ? `${drill.name}, ${level}` : drill.name;
    const s = T.computeStats(currentLog());
    const seconds = (ms) => (ms === null ? "–" : (ms / 1000).toFixed(1) + " s");
    statEls.attempted.textContent = String(s.attempted);
    statEls.firstTry.textContent = s.firstTryRate === null ? "–" : Math.round(s.firstTryRate * 100) + "%";
    statEls.streak.textContent = String(s.streak);
    statEls.avgTime.textContent = seconds(s.avgSolveMs);
    statEls.medianTime.textContent = seconds(s.medianSolveMs);
  }

  // The page's one AudioContext, made on first use (null when there is no
  // Web Audio). Sounds are made with Web Audio, with no audio files.
  let audio = null;
  function audioContext() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audio = audio || new Ctx();
    if (audio.state === "suspended") audio.resume();
    return audio;
  }

  // A short, low two-tone buzz.
  function buzz() {
    if (settings.muted) return;
    try {
      const ctx = audioContext();
      if (!ctx) return;
      const t = ctx.currentTime;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      gain.connect(ctx.destination);
      for (const freq of [110, 116]) {
        const osc = ctx.createOscillator();
        osc.type = "square";
        osc.frequency.setValueAtTime(freq, t);
        osc.connect(gain);
        osc.start(t);
        osc.stop(t + 0.3);
      }
    } catch (e) {
      // no sound available; the visual feedback still shows
    }
  }

  // A short, bright chime: three rising sine notes (C, E, G), each a soft
  // pluck that rings out.
  function chime() {
    if (settings.muted) return;
    try {
      const ctx = audioContext();
      if (!ctx) return;
      const t0 = ctx.currentTime;
      [1047, 1319, 1568].forEach((freq, k) => {
        const t = t0 + k * 0.07;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.12, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        gain.connect(ctx.destination);
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t);
        osc.connect(gain);
        osc.start(t);
        osc.stop(t + 0.5);
      });
    } catch (e) {
      // no sound available; the visual feedback still shows
    }
  }

  // --- Confetti ---

  // Confetti: one fixed canvas over the page (no taps, no layout), added for
  // a burst and removed when it ends. A small burst comes from the given
  // elements' boxes; a big one falls across the whole window.
  const CONFETTI_COLORS = [...COLORS, "#e8a317", "#1f6fd1"];
  let confettiLayer = null;
  function throwConfetti(fromEls, big = false) {
    if (!resolved.confetti) return;
    const rects = fromEls.filter(Boolean).map((el) => el.getBoundingClientRect());
    if (!big && !rects.length) return;
    if (confettiLayer) confettiLayer.remove();
    const canvas = document.createElement("canvas");
    canvas.className = "confetti";
    canvas.setAttribute("aria-hidden", "true");
    const dpr = window.devicePixelRatio || 1;
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    document.body.appendChild(canvas);
    confettiLayer = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) return canvas.remove();
    ctx.scale(dpr, dpr);

    const lifeMs = big ? 2200 : 1000;
    const pieces = [];
    const count = big ? 160 : 14 * rects.length;
    for (let k = 0; k < count; k++) {
      // Big: from along the top edge, falling. Small: from a box, upwards and out.
      const r = rects[k % (rects.length || 1)];
      const x = big ? Math.random() * innerWidth : r.left + Math.random() * r.width;
      const y = big ? -10 - Math.random() * innerHeight * 0.3 : r.top + Math.random() * r.height;
      const angle = big ? Math.PI / 2 + (Math.random() - 0.5) : -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const speed = big ? 100 + Math.random() * 200 : 250 + Math.random() * 350;
      pieces.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        spin: (Math.random() - 0.5) * 12,
        turn: Math.random() * Math.PI,
        w: 5 + Math.random() * 4,
        h: 3 + Math.random() * 3,
        color: CONFETTI_COLORS[k % CONFETTI_COLORS.length],
      });
    }

    const start = performance.now();
    let last = start;
    function frame(now) {
      if (confettiLayer !== canvas) return; // a newer burst took over
      const age = now - start;
      if (age >= lifeMs) {
        canvas.remove();
        confettiLayer = null;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      // Fade out over the last third of the burst.
      ctx.globalAlpha = Math.min(1, (3 * (lifeMs - age)) / lifeMs);
      for (const p of pieces) {
        p.vy += 900 * dt; // gravity
        p.vx *= 1 - 1.5 * dt; // air drag
        p.vy *= 1 - 1.5 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.turn += p.spin * dt;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.turn);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.cos(p.turn * 2));
        ctx.restore();
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  // A solve: the chime and a small burst from the given elements.
  function celebrate(fromEls) {
    chime();
    throwConfetti(fromEls);
  }

  // Restart the shake on what was wrong only (picked cards, a Value, No
  // Set), when Shake is on. A card still glowing from the deal (Full Game)
  // loses the glow, which would outrank the shake and hold it back.
  function shake(els) {
    if (!resolved.shake) return;
    for (const el of els) el.classList.remove("shake", "dealt");
    void spreadEl.offsetWidth; // reflow so the animation replays
    for (const el of els) el.classList.add("shake");
  }
  // A card's glow from the deal (Full Game) is dropped when it ends, or it
  // would outrank a later shake on that card.
  document.addEventListener("animationend", (e) => ["shake", "dealt"].includes(e.animationName) && e.target.classList.remove(e.animationName));

  // A toast (which replaces any toast still showing), its message also in
  // the live region. kind is "wrong" for a wrong answer (red) or
  // "ruled-out" for a tap on a ruled-out option, whose toast is calm: it
  // explains, it isn't an error (Eric's eye check).
  function showToast(text, kind) {
    say(text);
    clearTimeout(state.toastTimer);
    toastEl.textContent = text;
    toastEl.classList.toggle("ruled-out", kind === "ruled-out");
    toastEl.hidden = true;
    void toastEl.offsetWidth; // reflow so the animation replays
    toastEl.hidden = false;
    state.toastTimer = setTimeout(hideToast, TOAST_MS);
  }
  function hideToast() {
    clearTimeout(state.toastTimer);
    toastEl.hidden = true;
  }

  // Ruled-out options: a struck card or Value button and why it is ruled
  // out (a reason for T.ruledOutMessage). It stays tappable: a tap or its
  // key explains it (see ruledOut) and picks nothing. A new Puzzle or
  // table draws new buttons, so its strikes go with the old ones.
  const struckReason = new WeakMap();
  function strike(buttons, struck) {
    for (const { index, reason } of struck) {
      struckReason.set(buttons[index], reason);
      buttons[index].classList.add("struck");
    }
  }

  // Before any pick logic: a struck option says why it is ruled out, and
  // the tap or key does nothing else (true).
  function ruledOut(btn) {
    const reason = btn && struckReason.get(btn);
    if (reason) showToast(T.ruledOutMessage(reason), "ruled-out");
    return Boolean(reason);
  }

  // Sets the live-region text. A message that repeats is cleared first and
  // set a moment later, so screen readers announce it again.
  function say(text) {
    if (statusEl.textContent !== text || !text) {
      statusEl.textContent = text;
      return;
    }
    statusEl.textContent = "";
    setTimeout(() => (statusEl.textContent = text), 50);
  }

  function svgEl(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const k in attrs) node.setAttribute(k, attrs[k]);
    return node;
  }

  // A stripe pattern: thin vertical lines in the given stroke colour.
  function stripePattern(id, stroke) {
    const p = svgEl("pattern", { id, width: "5", height: "5", patternUnits: "userSpaceOnUse" });
    const line = svgEl("line", { x1: "1.5", y1: "0", x2: "1.5", y2: "5", "stroke-width": "1.8" });
    line.style.stroke = stroke;
    p.appendChild(line);
    return p;
  }

  function buildPatterns() {
    const defs = document.getElementById("card-defs");
    COLORS.forEach((color, i) => defs.appendChild(stripePattern("stripes-" + i, color)));
    // Black stripes for the shading Value buttons. Set from --text, not
    // currentColor: a pattern takes its colour from where it is defined.
    defs.appendChild(stripePattern("stripes-ink", "var(--text)"));
  }

  // The fill for a shading Value (solid, striped, empty), given the solid
  // colour and the id of the matching stripe pattern.
  function shadingFill(shading, solid, stripesId) {
    return [solid, `url(#${stripesId})`, "none"][shading];
  }

  // Which card each drawn card element shows, so a change of orientation
  // can redraw it.
  const cardOf = new WeakMap();

  // A card's picture, portrait or landscape as the layout says (or as
  // orientation says). A landscape card is the portrait one turned a
  // quarter: its symbols stand side by side, like a real Set card.
  function drawCard(card, orientation = state.layout && state.layout.orientation) {
    const [n, shape, color, shading] = card;
    const landscape = orientation === "landscape";
    const [width, height] = T.CARD_SHAPES[landscape ? "landscape" : "portrait"];
    const svg = svgEl("svg", { viewBox: `0 0 ${width} ${height}`, "aria-hidden": "true", focusable: "false" });
    const fill = shadingFill(shading, COLORS[color], "stripes-" + color);
    for (const at of STACKS[n]) {
      svg.appendChild(
        svgEl("path", {
          d: SHAPES[shape],
          transform: landscape ? `translate(${at} 50) rotate(90)` : `translate(50 ${at})`,
          fill,
          stroke: COLORS[color],
          "stroke-width": "3",
          "stroke-linejoin": "round",
        })
      );
    }
    return svg;
  }

  // A card shown (not picked): a labelled image.
  function shownCard(card) {
    const el = document.createElement("div");
    el.className = "card given-card";
    el.setAttribute("role", "img");
    el.setAttribute("aria-label", T.cardName(card));
    el.appendChild(drawCard(card));
    cardOf.set(el, card);
    return el;
  }

  // The given cards, then an empty slot for each card still needed to make
  // three (each card of the answer).
  function renderGiven() {
    const { given } = state.puzzle;
    givenEl.replaceChildren();
    givenEl.hidden = given.length === 0;
    for (const card of given) givenEl.appendChild(shownCard(card));
    const slots = given.length ? T.SET_SIZE - given.length : 0;
    for (let k = 0; k < slots; k++) {
      const blank = document.createElement("div");
      blank.className = "card blank";
      blank.setAttribute("aria-hidden", "true");
      blank.textContent = "?";
      givenEl.appendChild(blank);
    }
  }

  // Draws the completing card in the first "?" slot.
  function showCompleting(card) {
    const blank = givenEl.querySelector(".blank");
    if (blank) blank.replaceWith(shownCard(card));
  }

  function renderSpread() {
    const keys = T.keysForLayout(state.layout);
    state.puzzle.spread.forEach((card, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "card";
      btn.setAttribute("aria-label", T.cardName(card));
      btn.setAttribute("aria-pressed", "false");
      btn.appendChild(drawCard(card));
      cardOf.set(btn, card);
      btn.addEventListener("click", () => toggle(i));
      // Key hint sits beside the button so it doesn't change the card's name.
      const key = document.createElement("span");
      key.className = "key";
      key.setAttribute("aria-hidden", "true");
      key.textContent = keys[i];
      const slot = document.createElement("div");
      slot.className = "slot";
      slot.append(btn, key);
      spreadEl.appendChild(slot);
    });
  }

  function cardButtons() {
    return Array.from(spreadEl.querySelectorAll(".card"));
  }

  // The picture on a Value button, showing only that attribute: black
  // circles (number), one black shape (shape), a colour block (color) or a
  // black fill pattern (shading). Black is the text colour (--text):
  // currentColor here, and the stripes-ink pattern.
  function drawValue(attribute, v) {
    const svg = svgEl("svg", { "aria-hidden": "true", focusable: "false" });
    if (attribute === "number" || attribute === "shape") {
      // Shapes are about 70 x 28, so a 100 x 40 box fits one with a margin.
      svg.setAttribute("viewBox", "0 0 100 40");
      if (attribute === "number") {
        const count = T.VALUES.number[v];
        for (let k = 0; k < count; k++) {
          svg.appendChild(svgEl("circle", { cx: String(50 + (k - (count - 1) / 2) * 26), cy: "20", r: "9", fill: "currentColor" }));
        }
      } else {
        svg.appendChild(svgEl("path", { d: SHAPES[v], transform: "translate(50 20)", fill: "currentColor" }));
      }
      return svg;
    }
    // A block filling the whole symbol box (no viewBox, so the stripes keep
    // their pixel size). The doubled stroke is half clipped, so 3px show.
    const rect = svgEl("rect", { width: "100%", height: "100%" });
    if (attribute === "color") {
      rect.setAttribute("fill", COLORS[v]);
    } else {
      rect.setAttribute("fill", shadingFill(v, "currentColor", "stripes-ink"));
      rect.setAttribute("stroke", "currentColor");
      rect.setAttribute("stroke-width", "6");
    }
    svg.classList.add("block");
    svg.appendChild(rect);
    return svg;
  }

  // One row of three Value buttons per attribute, each with a key hint
  // beside it.
  function renderValues() {
    T.ATTRIBUTES.forEach((attribute, r) => {
      const rowEl = document.createElement("div");
      rowEl.className = "value-row";
      rowEl.setAttribute("role", "group");
      rowEl.setAttribute("aria-label", attribute);
      const label = document.createElement("span");
      label.className = "value-label";
      label.setAttribute("aria-hidden", "true");
      label.textContent = attribute;
      rowEl.appendChild(label);
      T.VALUES[attribute].forEach((value, v) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "value";
        btn.setAttribute("aria-label", String(value));
        btn.appendChild(drawValue(attribute, v));
        btn.setAttribute("aria-pressed", "false");
        btn.addEventListener("click", () => pickValue(r, v));
        const key = document.createElement("span");
        key.className = "key";
        key.setAttribute("aria-hidden", "true");
        key.textContent = VALUE_KEYS[r * 3 + v];
        const slot = document.createElement("div");
        slot.className = "slot";
        slot.append(btn, key);
        rowEl.appendChild(slot);
      });
      valuesEl.appendChild(rowEl);
    });
  }

  function valueButtons(r) {
    return Array.from(valuesEl.querySelectorAll(".value-row")[r].querySelectorAll(".value"));
  }

  // Grade Value v for attribute row r at once.
  function pickValue(r, v) {
    if (r >= T.ATTRIBUTES.length || ruledOut(valueButtons(r)[v])) return;
    if (state.over || state.rowsRight[r]) return;
    const attribute = T.ATTRIBUTES[r];
    const buttons = valueButtons(r);
    const btn = buttons[v];
    const result = T.checkAnswer(state.puzzle, { attribute, value: v });
    if (result.correct) {
      state.rowsRight[r] = true;
      btn.classList.remove("wrong");
      btn.classList.add("correct");
      btn.setAttribute("aria-pressed", "true");
      strikeOutOfPlay(r);
      if (state.rowsRight.every(Boolean)) {
        endPuzzle({ revealed: false });
        keepPrevious(T.revealAnswer(state.puzzle));
        showCompleting(T.revealAnswer(state.puzzle).card);
        say("Set!");
        celebrate([givenEl.lastElementChild]);
        autoAdvance();
      } else {
        say(`Right: ${attribute} ${T.VALUES[attribute][v]}.`);
        renderHintButton();
      }
    } else {
      state.wrongPicks++;
      btn.classList.add("wrong");
      setTimeout(() => btn.classList.remove("wrong"), WRONG_FLASH_MS);
      showToast(T.wrongValueMessage(result.reason), "wrong");
      buzz();
      shake([btn]);
    }
  }

  // Auto-advance after a solve, as set: Off leaves Next waiting; otherwise
  // the next Puzzle appears after the delay, with the Next button filling
  // over it (not for Instant, a short beat). The fill (hidden from assistive
  // tech, so the button keeps its name) and the timer go together:
  // cancelAutoAdvance stops both.
  function autoAdvance() {
    const advance = resolved.autoAdvance;
    if (!advance) return;
    if (advance.fill) {
      const fill = document.createElement("span");
      fill.className = "advance-fill";
      fill.setAttribute("aria-hidden", "true");
      fill.style.animationDuration = `${advance.ms}ms`;
      nextBtn.prepend(fill);
    }
    state.advanceTimer = setTimeout(newPuzzle, advance.ms);
  }

  function cancelAutoAdvance() {
    clearTimeout(state.advanceTimer);
    for (const fill of nextBtn.querySelectorAll(".advance-fill")) fill.remove();
  }

  function newPuzzle() {
    cancelAutoAdvance();
    clearSelection();
    // A new Full Game starts with no Previous answer.
    if (T.drillById(settings.drill).game) clearPrevious();
    state.game = null;
    state.puzzle = play().start();
    state.over = false;
    state.revealed = false;
    state.hints = 0;
    state.hintsUsed = 0;
    state.startedAt = performance.now();
    state.wrongPicks = 0;
    state.rowsRight = T.ATTRIBUTES.map(() => false);
    setSlotUsable(false);
    hintBtn.disabled = false;
    noSetBtn.disabled = false;
    statusEl.textContent = "";
    hideToast();
    hintTextEl.textContent = "";
    // Hiding the Game over panel undoes the gameplay's growth, and the
    // page is short until the new layout grows it again: keep the scroll
    // position from before both.
    keepingScroll(() => {
      hideGameOver();
      renderDeck();
      // Before the layout, the Hint line and the Hint button's label (a
      // longer one can wrap the buttons): they take room from the board.
      hintLineEl.hidden = answerUi() !== ANSWER_UI.values;
      renderHintButton();
      layOut("new");
      renderGiven();
      const current = answerUi();
      for (const ui of Object.values(ANSWER_UI)) {
        ui.el.replaceChildren();
        ui.el.hidden = ui !== current;
      }
      current.render();
      if (state.game) dealIn(cardButtons());
    });
  }

  // --- Card layout ---

  // The board is the part of the play area left for the cards, after the
  // Instructions, the buttons and Complete the Card's Hint line. Its size
  // comes from the page around it, never from the cards in it.
  function boardArea() {
    const r = boardEl.getBoundingClientRect();
    return { width: Math.floor(r.width), height: Math.floor(r.height) };
  }

  // The board's size as the page stands, and when the page scrolls
  // (.app.scroll: the gameplay fills the window). Leaves the page
  // scrolling: the caller sets the one it picks before anything is
  // painted. Undoes any growth of the gameplay (setBoard) first.
  function boardAreas() {
    gameplayEl.style.minHeight = "";
    appEl.classList.remove("scroll");
    const fit = boardArea();
    appEl.classList.add("scroll");
    return { fit, scroll: boardArea() };
  }

  // Runs change (a new layout), keeping the page's scroll position:
  // measuring the board without .scroll, or hiding the Game over panel,
  // makes the page short for a moment, and the browser pulls the scroll
  // position back to fit (a new Puzzle would leave the buttons off
  // screen). Where the position is still where it was, it does not
  // scroll: a scroll stops a phone's momentum scroll.
  function keepingScroll(change) {
    const y = scrollY;
    change();
    if (scrollY !== y) scrollTo(scrollX, y);
  }

  // The table size a Full Game plans its layout for (Eric's decision): the
  // direction and orientation that keep the cards big at 18 cards.
  const GAME_PLAN_COUNT = 18;

  // Chooses and applies the Spread's layout. change says why:
  // - "new": a new Puzzle or game, or the board's size changed: the best
  //   layout for the board. A Full Game plans for growth: its direction,
  //   orientation and whether the page scrolls are the best for
  //   GAME_PLAN_COUNT cards, its card size the best for the cards on the
  //   table.
  // - "grow" (Full Game, a new line dealt): keep the direction, orientation,
  //   scrolling and card size, shrinking the cards only as much as the new
  //   line needs.
  // - "shrink" (Full Game, cards taken without refill): keep the direction,
  //   orientation and scrolling; the cards grow back to the biggest that
  //   fits, and where that is their size already, they stay where they were.
  // Complete the Card has no Spread: its tray goes above or left of the
  // Value grid (T.chooseValuesLayout).
  // On a window too short for cards of a usable size, the page scrolls
  // (T.chooseLayoutOrScroll), and where even that is too short, the board
  // grows so the cards keep their minimum size.
  function layOut(change) {
    keepingScroll(() => {
      const areas = boardAreas();
      const below = T.drillById(settings.drill).answerBy === "cards" ? layOutSpread(change, areas) : layOutValues(areas);
      growNext(below);
      state.windowSize = windowSize();
    });
  }

  function layOutValues(areas) {
    const chosen = T.chooseValuesLayout({ ...areas.fit, scrollArea: areas.scroll, valuesMinWidth: parseFloat(getComputedStyle(valuesEl).minWidth) });
    setBoard(chosen.scroll, chosen.usedHeight, areas);
    state.layout = null;
    boardEl.dataset.lines = "values";
    boardEl.dataset.tray = chosen.tray;
    boardEl.style.setProperty("--card-w", chosen.cardWidth + "px");
    boardEl.style.setProperty("--card-h", chosen.cardHeight + "px");
    return state.area.height - chosen.usedHeight;
  }

  function layOutSpread(change, areas) {
    const before = state.layout;
    const fixed =
      before && change !== "new"
        ? { lines: before.lines, orientation: before.orientation, scroll: before.scroll }
        : { planCount: T.drillById(settings.drill).game ? GAME_PLAN_COUNT : undefined };
    if (change === "grow") fixed.maxCardWidth = before.cardWidth;
    // A Full Game's board, grown at the deal for GAME_PLAN_COUNT cards,
    // keeps its height as the table changes: the board as it stands.
    const scrollArea = before && change !== "new" ? { ...areas.scroll, height: Math.max(areas.scroll.height, state.area.height) } : areas.scroll;
    const count = state.puzzle.spread.length;
    const given = state.puzzle.given.length ? T.SET_SIZE : 0;
    const chosen = T.chooseLayoutOrScroll({ ...areas.fit, scrollArea, count, given, ...fixed });
    const area = setBoard(chosen.scroll, chosen.boardHeight, areas);
    const layout = T.placeCards(chosen, area, change === "new" ? null : before);
    state.layout = layout;

    boardEl.dataset.lines = layout.lines;
    delete boardEl.dataset.tray;
    boardEl.dataset.orientation = layout.orientation;
    const px = { "--card-w": layout.cardWidth, "--card-h": layout.cardHeight, "--lead-x": layout.leadX, "--lead-y": layout.leadY };
    for (const k in px) boardEl.style.setProperty(k, px[k] + "px");
    if (before && before.orientation !== layout.orientation) redrawCards();
    // A new direction, or a change between 3 and 4 rows, moves the keys
    // (no-op before the cards are drawn).
    const keys = answerUi().keys();
    spreadEl.querySelectorAll(".key").forEach((el, i) => (el.textContent = keys[i]));
    return area.height - layout.leadY - layout.usedHeight;
  }

  // The Next slot's button grows into the room the card layout leaves under
  // the cards (below, in px), up to NEXT_GROW_MAX: on a phone-width touch
  // screen (the stylesheet uses --next-grow only there) Next is 56px tall,
  // and up to 72px with it. It grows upward, over the board's empty bottom,
  // and takes no room in the row, so the board keeps its size and is not
  // laid out again for it (no loop). It is decided after the layout, from
  // the room the layout reports, so the cards' size never depends on it.
  // Where the buttons wrap and the slot is on a lower line, the room above
  // it is the line above's: no growth.
  const NEXT_GROW_MAX = 16;
  function growNext(below) {
    controlsEl.style.setProperty("--next-grow", "0px");
    const firstLine = nextSlotEl.getBoundingClientRect().top - actionsEl.getBoundingClientRect().top < 1;
    const grow = firstLine ? Math.max(0, Math.min(NEXT_GROW_MAX, Math.floor(below))) : 0;
    controlsEl.style.setProperty("--next-grow", grow + "px");
  }

  // The Next slot's button (Next, or New game in Full Game) shown and
  // usable, or invisible (still keeping its room, see .next-slot).
  function setSlotUsable(usable) {
    nextBtn.disabled = !usable;
    newGameBtn.disabled = !usable;
  }

  // Makes the page scroll or not, and gives the board its height: where
  // it must be taller than the room it gets (too short even scrolled), the
  // gameplay grows, so the buttons cover nothing. Returns
  // the board's area ({ width, height }), kept as state.area.
  function setBoard(scroll, height, areas) {
    appEl.classList.toggle("scroll", scroll);
    const area = scroll ? areas.scroll : areas.fit;
    const grow = Math.max(0, height - area.height);
    if (grow) gameplayEl.style.minHeight = gameplayEl.getBoundingClientRect().height + grow + "px";
    state.area = { width: area.width, height: area.height + grow };
    return state.area;
  }

  // Draws every card on the board again (after a change of orientation).
  function redrawCards() {
    for (const el of boardEl.querySelectorAll(".card")) {
      if (cardOf.has(el)) el.querySelector("svg").replaceWith(drawCard(cardOf.get(el)));
    }
  }

  // The window's size, to tell a resize or rotation from a change of the
  // page around the board.
  const windowSize = () => `${innerWidth}x${innerHeight}`;

  // The board's size changes with the window, a rotation, or the page
  // around it: choose the layout afresh. (Nothing during play changes it:
  // the toast takes no room, and the Hint line keeps its longest message's.)
  // While a Full Game is over, the table stays as it is (showGameOver),
  // unless the window itself changed size: then it is laid out for the
  // new window, with the Game over panel under it again.
  new ResizeObserver(() => {
    if (!state.puzzle) return;
    if (state.game && state.game.over) {
      if (state.windowSize === windowSize()) return;
      keepingScroll(() => {
        hideGameOver();
        layOut("new");
        showGameOver();
      });
      return;
    }
    const area = boardArea();
    if (state.area && area.width === state.area.width && area.height === state.area.height) return;
    layOut("new");
    keepNextOnScreen(); // see renderHintButton
  }).observe(boardEl);

  // The gaps, tray padding, tray scale and Value grid sizes come from the
  // logic module, so the page draws the sizes chooseLayout and
  // chooseValuesLayout worked with.
  function setLayoutConstants() {
    const { gap, trayPadding, trayGap, trayScale, valueSide, valueGap, valuesTop } = T.LAYOUT;
    boardEl.style.setProperty("--value-side", valueSide + "px");
    boardEl.style.setProperty("--value-gap", valueGap + "px");
    boardEl.style.setProperty("--values-top", valuesTop + "px");
    boardEl.style.setProperty("--gap", gap + "px");
    boardEl.style.setProperty("--tray-pad", trayPadding + "px");
    boardEl.style.setProperty("--tray-gap", trayGap + "px");
    boardEl.style.setProperty("--tray-scale", String(trayScale));
  }

  // Complete the Card's Hint line keeps the room of its longest message:
  // every Hint reasoning there can be sits unseen in the line's one grid
  // cell (see .hint-line), so the line's height is the tallest of them at
  // the current width, whichever Hint shows.
  function buildHintLine() {
    const texts = new Set();
    T.ATTRIBUTES.forEach((attribute, i) => {
      for (const x of [0, 1, 2])
        for (const y of [0, 1, 2]) {
          const [a, b] = [[0, 0, 0, 0], [0, 0, 0, 0]];
          [a[i], b[i]] = [x, y];
          texts.add(T.hintReasoning(T.ruleReason(a, b, i)));
        }
    });
    for (const text of texts) {
      const sizer = document.createElement("p");
      sizer.className = "sizer";
      sizer.setAttribute("aria-hidden", "true");
      sizer.textContent = text;
      hintLineEl.appendChild(sizer);
    }
  }
  buildHintLine();

  // Ends the Puzzle, solved or Revealed, and logs it for the stats: from now
  // on only Next (or auto-advance) moves on.
  function endPuzzle({ revealed }) {
    state.over = true;
    setSlotUsable(true);
    hintBtn.disabled = true;
    noSetBtn.disabled = true;
    currentLog().push({ ms: performance.now() - state.startedAt, wrongPicks: state.wrongPicks, hints: state.hintsUsed, revealed });
    renderStats();
    // A Full Game counts once finished, Revealed or not.
    if (!revealed || T.drillById(settings.drill).game) countCompletion();
  }

  // Drop the current selection and any red flash.
  function clearSelection() {
    clearTimeout(state.wrongTimer);
    state.selected = [];
    state.flashing = false;
    for (const b of cardButtons()) {
      b.classList.remove("wrong");
      b.setAttribute("aria-pressed", "false");
    }
  }

  function toggle(i) {
    if (!state.puzzle.spread[i] || ruledOut(cardButtons()[i])) return;
    if (state.over || state.flashing) return;
    // Starting a new attempt clears the last message, so the live region
    // announces a repeat "Not a Set" too.
    if (state.selected.length === 0) statusEl.textContent = "";
    const at = state.selected.indexOf(i);
    if (at >= 0) state.selected.splice(at, 1);
    else state.selected.push(i);
    cardButtons().forEach((b, j) => b.setAttribute("aria-pressed", String(state.selected.includes(j))));
    if (state.selected.length === T.drillById(settings.drill).pickSize) check();
  }

  function check() {
    play().pick();
  }

  function checkPuzzlePick() {
    const buttons = state.selected.map((i) => cardButtons()[i]);
    const result = T.checkAnswer(state.puzzle, { picks: state.selected });
    if (result.correct) {
      endPuzzle({ revealed: false });
      keepPrevious({ picks: state.selected.slice() });
      buttons.forEach((b) => b.classList.add("correct"));
      statusEl.textContent = "Set!";
      celebrate(buttons);
      autoAdvance();
    } else {
      state.wrongPicks++;
      wrongPick(result.reason);
    }
  }

  // A wrong pick: the picked cards flash red and shake, the toast says
  // why, then the selection clears so you can try again.
  function wrongPick(reason) {
    state.flashing = true;
    const picked = state.selected.map((i) => cardButtons()[i]);
    picked.forEach((b) => b.classList.add("wrong"));
    showToast(T.wrongTrioMessage(reason), "wrong");
    buzz();
    shake(picked);
    state.wrongTimer = setTimeout(clearSelection, WRONG_FLASH_MS);
  }

  // --- Full Game ---

  function startGame() {
    state.game = T.newGame(rng);
    return gamePuzzle();
  }

  const gamePuzzle = () => ({ drill: settings.drill, level: settings.level, given: [], spread: state.game.table, hasSet: null });

  function renderDeck() {
    deckEl.textContent = state.game ? `Cards left in the deck: ${state.game.deck.length}` : "";
  }

  // The deal: each new card slides in from the deck count to its place, one
  // after another, DEAL_MS in all (each card takes DEAL_CARD_MS, and their
  // starts spread over the rest). Under reduced motion they fade in where
  // they are. Call it once the cards are laid out and drawn: the animation
  // only offsets each slot from its place (no fill after the end), so the
  // cards end exactly where the layout put them, and keys and taps work
  // from the start.
  const DEAL_MS = 400;
  const DEAL_CARD_MS = 250;
  function dealIn(buttons) {
    const deck = deckEl.getBoundingClientRect();
    const step = buttons.length > 1 ? (DEAL_MS - DEAL_CARD_MS) / (buttons.length - 1) : 0;
    buttons.forEach((btn, k) => {
      const slot = btn.parentElement;
      let from = { opacity: 0 };
      if (!reducedMotionQuery.matches) {
        const box = slot.getBoundingClientRect();
        from = { ...from, transform: `translate(${deck.left - box.left}px, ${deck.top - box.top}px) scale(0.3)`, transformOrigin: "top left" };
      }
      // backwards: a card waiting for its turn waits at the deck, unseen.
      slot.animate([from, { transformOrigin: "top left" }], { duration: DEAL_CARD_MS, delay: k * step, easing: "ease-out", fill: "backwards" });
    });
  }

  // A found Set: the table changes (new cards get a brief highlight).
  function checkGamePick() {
    const { correct, game, reason } = T.findSet(state.game, state.selected);
    if (!correct) {
      state.game = game;
      return wrongPick(reason);
    }
    keepPrevious({ picks: state.selected.slice() });
    say(`Set! ${game.setsFound} found.`);
    // From the found cards, before new ones take their places.
    if (!game.over) celebrate(state.selected.map((i) => cardButtons()[i]));
    playOn(game);
  }

  // Shows the game's new table; ends the game if it is over.
  function playOn(game) {
    const before = new Set(state.game.table.map(String));
    const grew = game.table.length - state.game.table.length;
    state.game = game;
    state.puzzle = gamePuzzle();
    // A new table starts its Hints afresh.
    state.hints = 0;
    renderHintButton();
    clearSelection();
    spreadEl.replaceChildren();
    // A new line can grow the board on a very short window (21 cards):
    // where No Set was wholly on screen, the page follows it.
    const followNoSet = grew > 0 && wholeOnScreen(noSetBtn);
    if (grew) layOut(grew > 0 ? "grow" : "shrink");
    if (followNoSet) scrollOnScreen(noSetBtn);
    renderSpread();
    const dealt = cardButtons().filter((b, i) => !before.has(String(game.table[i])));
    for (const b of dealt) b.classList.add("dealt");
    dealIn(dealt);
    renderDeck();
    if (game.over) endGame();
  }

  function endGame() {
    const g = state.game;
    state.wrongPicks = g.wrongPicks + g.wrongNoSetCalls;
    endPuzzle({ revealed: state.revealed });
    const log = currentLog();
    endEls.time.textContent = formatTime(log[log.length - 1].ms);
    endEls.sets.textContent = String(g.setsFound);
    endEls.wrongPicks.textContent = String(g.wrongPicks);
    endEls.wrongCalls.textContent = String(g.wrongNoSetCalls);
    showGameOver();
    say(`Game over: ${g.setsFound} Sets found.`);
    chime();
    throwConfetti([], true);
    newGameBtn.focus();
  }

  // The Game over panel goes under the gameplay. The table stays as it is
  // (no new layout while the game is over, see the ResizeObserver): the
  // panel takes the board's room below the cards, and where that is not
  // enough, the page grows and scrolls. New game grows only into what is
  // left under the cards.
  function showGameOver() {
    const { leadY, usedHeight } = state.layout;
    const below = state.area.height - leadY - usedHeight;
    gameplayEl.style.minHeight = gameplayEl.getBoundingClientRect().height - below + "px";
    appEl.classList.add("over");
    gameOverEl.hidden = false;
    growNext(boardEl.getBoundingClientRect().height - leadY - usedHeight);
  }

  function hideGameOver() {
    gameOverEl.hidden = true;
    appEl.classList.remove("over");
    gameplayEl.style.minHeight = "";
  }

  // "m:ss"
  function formatTime(ms) {
    const s = Math.round(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }

  function callNoSet() {
    if (state.over || state.flashing || !T.drillById(settings.drill).noSetCall) return;
    play().noSet();
  }

  // A No Set call in a Puzzle: right solves it; wrong buzzes and you keep looking.
  function callNoSetInPuzzle() {
    if (T.checkAnswer(state.puzzle, { noSet: true }).correct) {
      clearSelection();
      endPuzzle({ revealed: false });
      keepPrevious({ noSet: true });
      strike(cardButtons(), T.noSetStrike(state.puzzle.spread));
      say("Right: no Set.");
      celebrate([noSetBtn]);
      autoAdvance();
    } else {
      state.wrongPicks++;
      wrongNoSetCall();
    }
  }

  function wrongNoSetCall() {
    showToast(T.wrongNoSetMessage(), "wrong");
    buzz();
    shake([noSetBtn]);
  }

  // Full Game: a right call deals 3 more cards; a wrong one buzzes.
  function callNoSetInGame() {
    const { correct, game } = T.callNoSet(state.game);
    if (correct) {
      keepPrevious({ noSet: true });
      say("Right: no Set. 3 more cards dealt.");
      if (!game.over) celebrate([noSetBtn]);
      playOn(game);
    } else {
      state.game = game;
      wrongNoSetCall();
    }
  }

  // --- Hint and Reveal answer ---

  // The next step of the Hint ladder (see T.nextHint): a Hint, or Reveal.
  const nextHint = () => T.nextHint(state.puzzle, state.hints, state.rowsRight);

  // The button reads Hint, or Reveal answer once the next step would give
  // the whole answer. On a very short window the longer label can wrap the
  // buttons row, and the new layout (a frame later, see the ResizeObserver)
  // grows the gameplay: where Next was wholly on screen, the page follows it.
  function renderHintButton() {
    const label = nextHint().kind === "reveal" ? "Reveal answer" : "Hint";
    if (hintBtn.textContent === label) return;
    if (wholeOnScreen(nextBtn)) followNext();
    hintBtn.textContent = label;
  }

  // A button shown and wholly inside the window (a hidden one, as Next in
  // Full Game, has an empty box at the top and is never on screen).
  function wholeOnScreen(button) {
    const r = button.getBoundingClientRect();
    return !button.hidden && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight;
  }

  // Scrolls the page down just far enough to bring el back on screen,
  // where it went below the window.
  function scrollOnScreen(el) {
    const below = el.getBoundingClientRect().bottom - innerHeight;
    if (below > 0) scrollBy(0, Math.ceil(below));
  }

  // Until the frame after next (after the ResizeObserver's new layout),
  // the page scrolls Next back on screen when it goes below the window.
  let followingNext = false;
  function followNext() {
    followingNext = true;
    requestAnimationFrame(() => requestAnimationFrame(() => (followingNext = false)));
  }
  function keepNextOnScreen() {
    if (followingNext) scrollOnScreen(nextBtn);
  }

  function hintOrReveal() {
    if (state.over) return;
    const hint = nextHint();
    if (hint.kind === "reveal") return reveal();
    state.hints++;
    state.hintsUsed++;
    showHint(hint);
    say(hint.message);
    renderHintButton();
  }

  // A Hint's cards are outlined (not selected: you still pick them) or
  // struck (ruled out); a Hinted Value is filled in, marked as revealed,
  // and its row counts as right, its other Values out of play, and the
  // Hint line shows the reasoning. (The live region says every Hint.)
  function showHint({ outline, strike: struck, fill, message }) {
    const buttons = cardButtons();
    outline.forEach((i) => buttons[i].classList.add("hinted"));
    strike(buttons, struck);
    if (fill) {
      hintTextEl.textContent = message;
      state.rowsRight[fill.row] = true;
      valueButtons(fill.row)[fill.value].classList.add("revealed");
      strikeOutOfPlay(fill.row);
    }
  }

  // Complete the Card: a done row's other two Values are out of play.
  function strikeOutOfPlay(r) {
    strike(valueButtons(r), T.valueStrike(state.puzzle, r));
  }

  function reveal() {
    clearSelection();
    play().reveal();
  }

  function revealPuzzle() {
    endPuzzle({ revealed: true });
    const answer = T.revealAnswer(state.puzzle);
    keepPrevious(answer);
    answerUi().reveal(answer);
  }

  // Full Game: show a Set (or that there is none); the game goes on.
  function revealInGame() {
    state.revealed = true;
    revealPicks(T.revealAnswer(state.puzzle));
  }

  // Reveal answer, "cards" Drills: outline the revealed cards and name them,
  // so the answer is not only shown by an outline.
  function revealPicks({ picks }) {
    const buttons = cardButtons();
    picks.forEach((i) => buttons[i].classList.add("revealed"));
    if (!picks.length) strike(buttons, T.noSetStrike(state.puzzle.spread));
    const names = picks.map((i) => T.cardName(state.puzzle.spread[i])).join(", ");
    const intro = (TEXT[settings.drill] || {}).revealed || "Here is a Set";
    const { afterSet, afterNoSet } = play();
    statusEl.textContent = picks.length ? `${intro}: ${names}. ${afterSet}` : `There is no Set here. ${afterNoSet}`;
  }

  // Reveal answer, "values" Drills: fill in every row's right Value and draw the card.
  function revealValues({ card }) {
    card.forEach((v, r) => {
      if (state.rowsRight[r]) return;
      valueButtons(r)[v].classList.add("revealed");
      strikeOutOfPlay(r);
    });
    showCompleting(card);
    say(`Here is the completing card: ${T.cardName(card)}. Press Next to go on.`);
  }

  // The page side of each kind of answer (a Drill's answerBy): where it is
  // shown, how it is drawn, its keys (one per position), what a key at
  // position pos does, and how Reveal answer shows the answer.
  const ANSWER_UI = {
    cards: { el: spreadEl, render: renderSpread, keys: () => T.keysForLayout(state.layout), key: toggle, reveal: revealPicks },
    values: {
      el: valuesEl,
      render: renderValues,
      keys: () => VALUE_KEYS,
      key: (pos) => pickValue(Math.floor(pos / 3), pos % 3),
      reveal: revealValues,
    },
  };
  const answerUi = () => ANSWER_UI[T.drillById(settings.drill).answerBy];

  // How a Drill is played (by its game flag): one Puzzle after another, or
  // one whole game (Full Game). start returns the first Puzzle; afterSet and
  // afterNoSet end Reveal answer's message. (A Full Game table with no Set
  // never reaches Reveal answer, its Hint says so instead, so a game has no
  // afterNoSet.)
  const PLAY = {
    puzzles: {
      start: () => T.generatePuzzle(settings.drill, settings.level, rng),
      pick: checkPuzzlePick,
      noSet: callNoSetInPuzzle,
      reveal: revealPuzzle,
      afterSet: "Press Next to go on.",
      afterNoSet: "Press Next to go on.",
    },
    game: {
      start: startGame,
      pick: checkGamePick,
      noSet: callNoSetInGame,
      reveal: revealInGame,
      afterSet: "Take it to go on.",
    },
  };
  const play = () => PLAY[T.drillById(settings.drill).game ? "game" : "puzzles"];

  function next() {
    if (state.over) newPuzzle();
  }

  // --- Previous answer ---

  // The Previous answer (T.previousAnswer) with the layout of the board it
  // was answered on (null for Complete the Card), or null: none yet, or
  // cleared by a change of Drill or Level or a new Full Game. Its button
  // shows while there is one.
  let previous = null;
  function keepPrevious(answer) {
    previous = { ...T.previousAnswer(state.puzzle, answer), layout: state.layout };
    previousBtn.disabled = false;
  }
  function clearPrevious() {
    previousPopover.close({ refocus: false });
    previous = null;
    previousBtn.disabled = true;
  }

  // The popover's cards. A Puzzle's answer: the given cards in a tray, then
  // the answer cards, at a fixed size. A whole Spread or Full Game table:
  // laid out in the lines and orientation it had on the board, the cards as
  // big as fit the popover's room in the window (previousFit), but no
  // bigger than PREVIOUS_MAX_SHORT_SIDE and no smaller than
  // PREVIOUS_MIN_SHORT_SIDE (the popover scrolls instead), with the Set
  // marked (Reveal's outline) or every card struck through.
  const PREVIOUS_MAX_SHORT_SIDE = 64;
  const PREVIOUS_MIN_SHORT_SIDE = 36;
  function renderPrevious() {
    if (!previous) return;
    const { given, cards, outline, strike: struck, whole, layout } = previous;
    const lines = layout ? layout.lines : "columns";
    const orientation = whole && layout ? layout.orientation : "portrait";
    const picture = (card, className, name) => {
      const el = document.createElement("div");
      el.className = className;
      el.setAttribute("role", "img");
      el.setAttribute("aria-label", name || T.cardName(card));
      el.appendChild(drawCard(card, orientation));
      return el;
    };
    const group = (className, label, els) => {
      const el = document.createElement("div");
      el.className = className;
      el.setAttribute("role", "group");
      el.setAttribute("aria-label", label);
      el.append(...els);
      return el;
    };
    let side = PREVIOUS_MAX_SHORT_SIDE;
    if (whole) {
      const room = previousRoom();
      const els = cards.map((card, i) => {
        const marked = outline.includes(i);
        return picture(card, "card" + (marked ? " revealed" : ""), marked ? `${T.cardName(card)}, in the Set` : null);
      });
      for (const { index } of struck) els[index].classList.add("struck");
      const label = struck.length ? "No Set" : "The Set, outlined";
      const table = group("previous-table", label, els);
      table.dataset.lines = lines;
      previousCardsEl.replaceChildren(table);
      const fit = previousFit(room, cards.length, lines, orientation, parseFloat(getComputedStyle(table).columnGap));
      side = Math.max(PREVIOUS_MIN_SHORT_SIDE, Math.min(side, fit));
    } else {
      const parts = [];
      if (given.length) parts.push(group("previous-given", "Given cards", given.map((card) => picture(card, "card given-card"))));
      parts.push(group("previous-answers", "Answer", cards.map((card) => picture(card, "card"))));
      previousCardsEl.replaceChildren(...parts);
    }
    // The card's shape at a short side of `side`.
    const shape = T.CARD_SHAPES[orientation];
    const [w, h] = shape.map((x) => Math.floor((side * x) / Math.min(...shape)));
    previousCardsEl.style.setProperty("--previous-w", w + "px");
    previousCardsEl.style.setProperty("--previous-h", h + "px");
  }

  // The cards' room in the Previous answer popover: its largest size
  // (style.css keeps it inside the window) less what its padding, border
  // and heading take, measured with no cards in it (it shows as it renders).
  function previousRoom() {
    previousCardsEl.replaceChildren();
    const panel = getComputedStyle(previousEl);
    return {
      width: parseFloat(panel.maxWidth) - (previousEl.offsetWidth - previousCardsEl.offsetWidth),
      height: parseFloat(panel.maxHeight) - (previousEl.offsetHeight - previousCardsEl.offsetHeight),
    };
  }

  // The biggest short side (whole pixels) at which `count` cards fit room,
  // in lines of 3 and orientation as on the board, gap apart.
  function previousFit(room, count, lines, orientation, gap) {
    const { scale } = T.fitScale({ width: room.width, height: room.height, count, given: false }, lines, orientation, gap);
    return Math.floor(scale * Math.min(...T.CARD_SHAPES[orientation]));
  }

  // --- Popovers ---

  // A popover: a panel that its button opens and closes. Esc or a click
  // outside also closes it, and focus goes back to the button. One is open
  // at a time; while one is open, game keys do nothing. Opened from
  // somewhere else (Stats from the Settings popover on a phone, where the
  // Stats icon is hidden), the popover sits by and returns focus to that
  // anchor instead.
  let openPopover = null;
  const popoverButtons = [];
  // Options: render, drawing the panel's content as it opens; above, placing it above its button (see placePopover).
  function makePopover(button, panel, { render = () => {}, above = false } = {}) {
    popoverButtons.push(button);
    const pop = {
      button,
      panel,
      anchor: button,
      above,
      // returnTo: where focus goes back to on closing, if not the anchor
      // (opened by a key: wherever focus was, or the page), and whether it
      // had come there by the keyboard, so Space and Enter go back to
      // whoever had them.
      open(anchor = button, returnTo = null) {
        if (openPopover) openPopover.close({ refocus: false });
        openPopover = pop;
        pop.anchor = anchor;
        pop.returnTo = returnTo && { el: returnTo, byKeyboard: focusByKeyboard };
        // Drawn once showing, so it can measure itself (Previous answer).
        panel.hidden = false;
        render();
        // The anchor too: Settings opened it, on a phone.
        for (const b of [button, anchor]) b.setAttribute("aria-expanded", "true");
        placePopover(pop);
        (panel.querySelector("input:checked") || panel).focus();
      },
      // refocus: put focus back on the anchor (not when focus has already
      // moved to something else the player clicked).
      close({ refocus = true } = {}) {
        if (openPopover !== pop) return;
        openPopover = null;
        panel.hidden = true;
        for (const b of [button, pop.anchor]) b.setAttribute("aria-expanded", "false");
        if (!refocus) return;
        if (!pop.returnTo) return pop.anchor.focus();
        // (Where it was the page, the panel's hiding already left focus there.)
        pop.returnTo.el.focus();
        focusByKeyboard = pop.returnTo.byKeyboard;
      },
    };
    // (While it is open, a click on the button is a click outside, below.)
    button.addEventListener("click", () => pop.open());
    return pop;
  }

  // Focus moving anywhere outside the open popover closes it, and stays
  // where it went: Tab, Shift+Tab, and Tab back into the page after it
  // left past the end (the popovers come last in the page). On its anchor
  // (its button) the popover stays open, for the button to close.
  document.addEventListener("focusin", (e) => {
    if (openPopover && !openPopover.panel.contains(e.target) && e.target !== openPopover.anchor) openPopover.close({ refocus: false });
  });

  // Beside its button where there is room (the sidebar), else below it,
  // kept inside the window. A popover whose button is in the action row
  // (above) goes above it, over the board, from its left edge.
  function placePopover({ anchor, panel, above }) {
    const b = anchor.getBoundingClientRect();
    const w = panel.offsetWidth;
    const h = panel.offsetHeight;
    const gap = 8;
    const beside = !above && b.right + gap + w <= innerWidth - gap;
    const left = above ? b.left : beside ? b.right + gap : b.right - w;
    const top = above ? b.top - gap - h : beside ? b.bottom - h : b.bottom + gap;
    panel.style.left = Math.max(gap, Math.min(left, innerWidth - w - gap)) + "px";
    panel.style.top = Math.max(gap, Math.min(top, innerHeight - h - gap)) + "px";
  }

  // A press outside the open popover closes it, and does nothing else: the
  // card, button, link or select under it does not act, and takes no
  // focus, so focus goes back to the anchor. It closes on pointerdown, which
  // a disabled control gets too (it gets no click); cancelling it keeps the
  // mousedown, and so the focus, from the control, and the click that
  // follows is swallowed. A click on the anchor itself closes the popover
  // on the click. The listeners run in the capture phase, before the
  // pressed control. Another popover's button is the exception: it takes
  // focus on mousedown, which closes this popover (focusin above), and
  // then opens its own.
  // The last press closed a popover, so its click does nothing (until the
  // next press or key).
  let spentPress = false;
  document.addEventListener("keydown", () => (spentPress = false), true);
  document.addEventListener(
    "pointerdown",
    (e) => {
      spentPress = false;
      if (!openPopover || openPopover.panel.contains(e.target) || popoverButtons.some((b) => b.contains(e.target))) return;
      e.preventDefault();
      spentPress = true;
      openPopover.close();
    },
    true
  );
  document.addEventListener(
    "click",
    (e) => {
      if (!spentPress && (!openPopover || openPopover.panel.contains(e.target))) return;
      e.preventDefault();
      e.stopPropagation();
      if (openPopover) openPopover.close();
    },
    true
  );
  window.addEventListener("resize", () => openPopover && placePopover(openPopover));
  // The sidebar and the phone bar (style.css's breakpoint) show different
  // buttons, so crossing between them closes an open popover, whose anchor
  // may now be hidden. Focus goes to the anchor if it shows, else Settings.
  matchMedia("(min-width: 700px) and (min-height: 520px)").addEventListener("change", () => {
    if (!openPopover) return;
    const { anchor } = openPopover;
    openPopover.close({ refocus: false });
    (anchor.getClientRects().length ? anchor : settingsBtn).focus();
  });

  // --- Drill tabs and select, Level buttons, mute, Stats, Settings ---

  // Two Drill pickers, one per layout: vertical tabs in the sidebar and a
  // select in the phone bar. CSS shows one of them.
  function buildDrillPickers() {
    T.DRILLS.forEach((drill) => {
      const option = document.createElement("option");
      option.value = drill.id;
      option.textContent = drill.name;
      option.disabled = !drill.ready;
      selectEl.appendChild(option);
      const tab = document.createElement("button");
      tab.type = "button";
      tab.id = "tab-" + drill.id;
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-controls", panelEl.id);
      tab.dataset.drill = drill.id;
      tab.textContent = drill.name;
      tab.disabled = !drill.ready;
      tab.addEventListener("click", () => applySettings({ drill: drill.id }));
      tabsEl.appendChild(tab);
    });
    // Arrow keys move between the enabled tabs (roving focus).
    tabsEl.addEventListener("keydown", (e) => {
      const tabs = Array.from(tabsEl.querySelectorAll('[role="tab"]:not(:disabled)'));
      const at = tabs.indexOf(document.activeElement);
      if (at < 0) return;
      const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      const tab = tabs[(to + tabs.length) % tabs.length];
      tab.focus();
      applySettings({ drill: tab.dataset.drill });
    });
    // A Drill picked by tap or click leaves the select, so card keys work
    // at once; the arrow keys step through the Drills and keep it focused.
    selectEl.addEventListener("change", () => {
      applySettings({ drill: selectEl.value });
      if (!lastInputByKeyboard) selectEl.blur();
    });
  }

  // Draws the settings: Drill tabs and select, Instructions, Level buttons and mute.
  function renderSettings() {
    const drill = T.drillById(settings.drill);
    for (const tab of tabsEl.querySelectorAll('[role="tab"]')) {
      const on = tab.dataset.drill === drill.id;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
    }
    panelEl.setAttribute("aria-labelledby", "tab-" + drill.id);
    selectEl.value = drill.id;
    levelsEl.hidden = drill.levels.length === 0;
    noSetBtn.hidden = !drill.noSetCall;
    // The Next slot holds New game in Full Game.
    nextBtn.hidden = drill.game;
    newGameBtn.hidden = !drill.game;
    deckEl.hidden = !drill.game;
    for (const btn of levelsEl.querySelectorAll("button")) {
      btn.setAttribute("aria-pressed", String(btn.dataset.level === settings.level));
    }
    muteBtn.setAttribute("aria-pressed", String(settings.muted));
    for (const input of settingsEl.querySelectorAll("input")) input.checked = input.value === String(settings[input.name]);
    resolve();
  }

  // Applies a settings change: save it, redraw, and start a fresh Puzzle if
  // the Drill or Level changed.
  function applySettings(change) {
    const changed = Object.keys(change).filter((k) => settings[k] !== change[k]);
    if (!changed.length) return;
    Object.assign(settings, change);
    saveSettings();
    renderSettings();
    if (changed.includes("drill")) startInstructions();
    if (changed.includes("drill") || changed.includes("level")) {
      clearPrevious();
      renderStats();
      newPuzzle();
    }
  }

  for (const btn of levelsEl.querySelectorAll("button")) {
    btn.addEventListener("click", () => applySettings({ level: btn.dataset.level }));
  }
  muteBtn.addEventListener("click", () => applySettings({ muted: !settings.muted }));
  makePopover(settingsBtn, settingsEl);
  const statsPopover = makePopover(statsBtn, statsEl);
  // On a phone the Stats icon is hidden; the Settings popover's Stats
  // button opens Stats in its place, by the Settings icon.
  settingsStatsBtn.addEventListener("click", () => statsPopover.open(settingsBtn));
  const previousPopover = makePopover(previousBtn, previousEl, { render: renderPrevious, above: true });
  // Each radio's name is its setting; Sound is the muted boolean.
  settingsEl.addEventListener("change", (e) => {
    const { name, value } = e.target;
    applySettings({ [name]: name === "muted" ? value === "true" : value });
  });

  nextBtn.addEventListener("click", next);
  newGameBtn.addEventListener("click", next);
  hintBtn.addEventListener("click", hintOrReveal);
  noSetBtn.addEventListener("click", callNoSet);
  // Whether focus last arrived by the keyboard (Tab, say) rather than by a
  // pointer click. (:focus-visible can't tell: Chromium makes the focused
  // element match it on the very keydown being handled.) Programmatic focus
  // counts as whichever input came last.
  let lastInputByKeyboard = true;
  let focusByKeyboard = false;
  document.addEventListener("pointerdown", () => (lastInputByKeyboard = false), true);
  document.addEventListener("keydown", () => (lastInputByKeyboard = true), true);
  document.addEventListener("focusin", () => (focusByKeyboard = lastInputByKeyboard));

  document.addEventListener("keydown", (e) => {
    if (openPopover) {
      // Backspace toggles the Previous answer, so it closes it too; a held
      // key's repeats leave it as the first press put it.
      if (e.key === "Escape" || (e.key === "Backspace" && !e.repeat && openPopover === previousPopover)) openPopover.close();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Keys typed into the Drill select pick an option, not a card.
    if (e.target === selectEl) return;
    // Backspace opens the Previous answer, and closing it with Backspace
    // (or Esc) gives focus back to where it was, so game keys go on working.
    if (e.key === "Backspace") {
      if (previous && !e.repeat) previousPopover.open(previousBtn, document.activeElement || document.body);
      return;
    }
    if (e.key === " " || e.key === "Enter") {
      // A control focused by the keyboard keeps its own Space and Enter.
      // Focus left by a mouse click (on a card, say) does not: the key is
      // the game's, and the browser must not press that control too.
      const focused = document.activeElement;
      if (focused && focused !== document.body && focusByKeyboard) return;
      e.preventDefault();
      if (e.key === " ") callNoSet();
      else next();
      return;
    }
    const pos = e.key.length === 1 ? answerUi().keys().indexOf(e.key.toLowerCase()) : -1;
    if (pos >= 0) answerUi().key(pos);
  });

  buildPatterns();
  setLayoutConstants();
  buildDrillPickers();
  renderSettings();
  startInstructions();
  renderStats();
  newPuzzle();
})();
