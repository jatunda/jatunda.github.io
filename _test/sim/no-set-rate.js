// Measures how often a 12-card table has no Set during Full Games, versus a
// random 12-card deal. A measurement, not a test: it prints numbers.
//
//   node sim/no-set-rate.js [games] [deals] [seed]
//
// The simulated player takes a Set chosen at random from those on the table,
// and makes a No Set call when there is none. Every table the player faces
// with exactly 12 cards counts once.
const T = require("../../set_trainer/logic.js");

const games = Number(process.argv[2] || 20000);
const deals = Number(process.argv[3] || 200000);
const rng = T.createRng(process.argv[4] || "no-set-rate");

function allSets(cards) {
  const sets = [];
  for (let i = 0; i < cards.length; i++)
    for (let j = i + 1; j < cards.length; j++)
      for (let k = j + 1; k < cards.length; k++) if (T.isSet(cards[i], cards[j], cards[k])) sets.push([i, j, k]);
  return sets;
}

// 95% Wilson score interval for k successes in n trials.
function wilson(k, n) {
  const z = 1.96, p = k / n, d = 1 + (z * z) / n;
  const mid = (p + (z * z) / (2 * n)) / d;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [mid - half, mid + half];
}
const pct = (x) => (100 * x).toFixed(2) + "%";
const report = (label, k, n, [lo, hi] = wilson(k, n)) => {
  console.log(`${label}: ${k} / ${n} = ${pct(k / n)} (95% CI ${pct(lo)}–${pct(hi)})`);
};

// Tables within one game are not independent, so the in-game rate's
// interval treats each game as one sample: a ratio estimator's standard
// error over per-game (no-Set tables, tables) counts.
function clusteredCi(perGame) {
  const G = perGame.length;
  const K = perGame.reduce((s, [k]) => s + k, 0), N = perGame.reduce((s, [, n]) => s + n, 0);
  const r = K / N;
  const ss = perGame.reduce((s, [k, n]) => s + (k - r * n) ** 2, 0);
  const se = Math.sqrt(ss / (G * (G - 1))) / (N / G);
  return [r - 1.96 * se, r + 1.96 * se];
}

let tables12 = 0, noSet12 = 0, gamesWithCall = 0, calls = 0;
const perGame = [];
for (let g = 0; g < games; g++) {
  let game = T.newGame(rng);
  let called = false, t = 0, k = 0;
  while (!game.over) {
    const sets = allSets(game.table);
    if (game.table.length === 12) {
      t++;
      if (!sets.length) k++;
    }
    if (sets.length) {
      game = T.findSet(game, sets[Math.floor(rng() * sets.length)]).game;
    } else {
      game = T.callNoSet(game).game;
      called = true;
      calls++;
    }
  }
  if (called) gamesWithCall++;
  tables12 += t;
  noSet12 += k;
  perGame.push([k, t]);
}

let noSetDeals = 0;
for (let d = 0; d < deals; d++) {
  // Partial Fisher-Yates: 12 random cards.
  const a = T.ALL_CARDS.slice();
  for (let i = 0; i < 12; i++) {
    const j = i + Math.floor(rng() * (a.length - i));
    [a[i], a[j]] = [a[j], a[i]];
  }
  if (!T.containsSet(a.slice(0, 12))) noSetDeals++;
}

console.log(`Full Game, ${games} games (random-Set player):`);
report("  12-card tables with no Set", noSet12, tables12, clusteredCi(perGame));
report("  games with at least one No Set call", gamesWithCall, games);
console.log(`  No Set calls per game: ${(calls / games).toFixed(3)}`);
console.log(`Random deals, ${deals} deals:`);
report("  12-card deals with no Set", noSetDeals, deals);
