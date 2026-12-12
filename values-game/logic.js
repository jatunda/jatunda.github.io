// Values game logic module: finds a Top 3 by Matchups, no DOM or storage.
// Runs as a browser script (window.ValuesGame) and under Node (module.exports).
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ValuesGame = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // The method (spec, "The method for finding the Top 3"), as a generator:
  // it yields each Matchup [a, b], is sent back the winner, and returns
  // the Top 3 in order.
  // 1. A knockout of the whole order (an odd one out gets a bye): #1.
  // 2. A knockout of the Values that lost directly to #1: #2.
  // 3. A knockout of the Values, other than #1 and #2, that lost only to
  //    #1 or #2: #3. Anything that lost to another Value has that Value
  //    above it as well as #1 and #2.
  function* findTop3(order) {
    const beat = new Map(order.map((v) => [v, []]));
    const lostTo = new Map(order.map((v) => [v, []]));
    function* knockout(players) {
      let round = players;
      while (round.length > 1) {
        const next = [];
        for (let i = 0; i + 1 < round.length; i += 2) {
          const [a, b] = [round[i], round[i + 1]];
          const winner = yield [a, b];
          const loser = winner === a ? b : a;
          beat.get(winner).push(loser);
          lostTo.get(loser).push(winner);
          next.push(winner);
        }
        if (round.length % 2) next.push(round[round.length - 1]);
        round = next;
      }
      return round[0];
    }
    const first = yield* knockout(order);
    const second = yield* knockout(beat.get(first).slice());
    const third = yield* knockout(order.filter((v) => v !== first && v !== second && lostTo.get(v).every((w) => w === first || w === second)));
    return [first, second, third];
  }

  // The most Matchups a Run on a Shortlist of n can need (spec, proven):
  // n + 2m + ceil(log2 m) - 4, with m = ceil(log2 n).
  function matchupBound(n) {
    const m = Math.ceil(Math.log2(n));
    return n + 2 * m + Math.ceil(Math.log2(m)) - 4;
  }

  // A Run's state: the order the Values were drawn in and the winners
  // chosen so far, plus what they lead to: the most Matchups the Run can
  // need (atMost), and either the next Matchup with its number (choice,
  // from 1) or the Top 3. The method is replayed from the start on each
  // choice, so a Run is plain data that no choice changes.
  function replay(order, winners) {
    const steps = findTop3(order);
    let step = steps.next();
    for (const w of winners) step = steps.next(w);
    const atMost = matchupBound(order.length);
    if (step.done) return { order, winners, atMost, matchup: null, top3: { values: step.value, ranked: true } };
    return { order, winners, atMost, matchup: step.value, choice: winners.length + 1, top3: null };
  }

  // A shuffled copy of items (Fisher-Yates), drawing from random.
  function shuffled(items, random) {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  // The fewest Values a Shortlist needs to start a Run.
  const MIN_SHORTLIST = 3;

  // The Shortlist size from which a Strong pass comes before the
  // Matchups: a second tick step, keeping only the Values that strongly
  // resonate, so the Matchups are fewer.
  const STRONG_PASS_FROM = 12;

  function needsStrongPass(shortlist) {
    return shortlist.length >= STRONG_PASS_FROM;
  }

  // Starts a Run from a Shortlist (3 or more Values) and a random source
  // (a function giving numbers in [0, 1), like Math.random). Fewer than 3
  // cannot start. Exactly 3 needs no Matchups: the Run is done at once,
  // with those 3, in the order given, as an unranked Top 3.
  function startRun(shortlist, random) {
    if (shortlist.length < MIN_SHORTLIST) throw new RangeError(`A Run needs at least ${MIN_SHORTLIST} Values, not ${shortlist.length}`);
    if (shortlist.length === 3) return { order: shortlist.slice(), winners: [], atMost: 0, matchup: null, top3: { values: shortlist.slice(), ranked: false } };
    return replay(shuffled(shortlist, random), []);
  }

  // The Run after the visitor picks winner, one of the current Matchup's
  // two Values.
  function choose(run, winner) {
    if (!run.matchup || !run.matchup.includes(winner)) throw new Error(`${winner} is not in this Matchup`);
    return replay(run.order, [...run.winners, winner]);
  }

  // The saved Top 3 as stored text, and back: { values, ranked } as JSON.
  function top3ToText(top3) {
    return JSON.stringify(top3);
  }

  // Stored text that is missing, malformed or the wrong shape (not three
  // different, non-empty Values and a ranked flag) reads as nothing: null.
  function top3FromText(text) {
    let saved;
    try {
      saved = JSON.parse(text);
    } catch {
      return null;
    }
    if (typeof saved?.ranked !== "boolean") return null;
    const values = saved.values;
    if (!Array.isArray(values) || values.length !== 3) return null;
    if (!values.every((v) => typeof v === "string" && v !== "") || new Set(values).size !== 3) return null;
    return { values, ranked: saved.ranked };
  }

  return { MIN_SHORTLIST, STRONG_PASS_FROM, needsStrongPass, startRun, choose, top3ToText, top3FromText };
});
