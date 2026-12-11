// The hands-on simulations (public/sims/): the core arithmetic of each, checked against the numbers on its card.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { rng, gauss } from '../public/sims/kit.mjs';
import { SIMS } from '../public/sims/list.mjs';
import * as compounding from '../public/sims/compounding.mjs';
import * as survivors from '../public/sims/survivorship-bias.mjs';
import * as games from '../public/sims/repeated-games.mjs';
import * as loops from '../public/sims/feedback-loops.mjs';
import * as regression from '../public/sims/regression-to-mean.mjs';
import * as baseRate from '../public/sims/base-rate.mjs';
import * as entropy from '../public/sims/entropy.mjs';
import * as halfLife from '../public/sims/half-life.mjs';
import * as simpson from '../public/sims/simpsons-paradox.mjs';
import * as winners from '../public/sims/winners-curse.mjs';
import * as lindy from '../public/sims/lindy-effect.mjs';
import * as braess from '../public/sims/braess-paradox.mjs';
import * as network from '../public/sims/network-effects.mjs';
import * as risk from '../public/sims/absolute-vs-relative-risk.mjs';
import * as cascades from '../public/sims/information-cascades.mjs';
import * as matching from '../public/sims/stable-matching.mjs';
import * as commons from '../public/sims/tragedy-of-commons.mjs';
import * as luck from '../public/sims/luck-and-skill.mjs';
import * as middle from '../public/sims/median-vs-mean.mjs';
import * as redundancy from '../public/sims/redundancy.mjs';
import * as advantage from '../public/sims/comparative-advantage.mjs';
import * as bottlenecks from '../public/sims/bottlenecks.mjs';
import * as replication from '../public/sims/replication-publication-bias.mjs';
import * as clt from '../public/sims/central-limit-theorem.mjs';
import * as liquidity from '../public/sims/liquidity.mjs';
import * as stopping from '../public/sims/optimal-stopping.mjs';
import * as pareto from '../public/sims/pareto-efficiency.mjs';
import { averageWait, stretch, mean, emptyWindow, BUSY, SPAN } from '../public/sims/queueing-theory.mjs';
import * as induction from '../public/sims/backward-induction.mjs';
import * as schelling from '../public/sims/schelling-segregation.mjs';
import * as path from '../public/sims/path-dependence.mjs';
import * as auction from '../public/sims/mechanism-design.mjs';
import * as nash from '../public/sims/nash-equilibrium.mjs';
import * as berkson from '../public/sims/selection-bias-berkson.mjs';
import * as pricing from '../public/sims/price-discrimination.mjs';
import * as supply from '../public/sims/supply-demand.mjs';
import * as large from '../public/sims/law-of-large-numbers.mjs';
import * as hill from '../public/sims/local-optimum.mjs';
import * as kelly from '../public/sims/kelly-criterion.mjs';
import * as hotelling from '../public/sims/hotelling-competition.mjs';
import * as delay from '../public/sims/time-delays.mjs';
import * as explore from '../public/sims/explore-exploit.mjs';
import * as critical from '../public/sims/critical-mass.mjs';
import { cardPage } from '../src/render.mjs';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} is not within ${tol} of ${b}`);

test('forty-three cards carry a simulation; each card and module exists, with both languages', async () => {
  assert.equal(Object.keys(SIMS).length, 43);
  for (const [id, line] of Object.entries(SIMS)) {
    assert.ok(existsSync(`content/${id}.json`), id);
    assert.ok(existsSync(`public/sims/${id}.mjs`), id);
    assert.ok(line.zh && line.en, id);
  }
});

test('the service worker keeps every simulation for offline use', async () => {
  const sw = await readFile('public/sw.js', 'utf8');
  for (const id of Object.keys(SIMS)) assert.ok(sw.includes(`'${id}'`), id);
});

test('the generator is seeded and its normals have mean 0 and spread 1', () => {
  assert.deepEqual([1, 2, 3].map(rng(9)), [1, 2, 3].map(rng(9)));
  const r = rng(1);
  const xs = Array.from({ length: 40000 }, () => gauss(r));
  const m = xs.reduce((a, b) => a + b) / xs.length;
  near(m, 0, 0.02);
  near(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length, 1, 0.03);
});

test('a card page gains the block and the script, and nothing else changes', async () => {
  const card = JSON.parse(await readFile('content/compounding.json', 'utf8'));
  const index = JSON.parse(await readFile('content/index.json', 'utf8'));
  const cards = { compounding: card };
  for (const w of card.use.with) cards[w.id] = JSON.parse(await readFile(`content/${w.id}.json`, 'utf8'));
  const without = cardPage(card, { cards, index, sim: null });
  const withSim = cardPage(card, { cards, index });
  assert.match(withSim, /<section class="sim" id="s-sim" data-sim="compounding"[^>]*hidden>/);
  assert.match(withSim, /<script type="module" src="\/sims.js"><\/script>/);
  const stripped = withSim.replace(/<section class="sim"[\s\S]*?<\/section>\n/, '').replace('<script type="module" src="/sims.js"></script>', '');
  assert.equal(stripped, without);
});

test('compounding: 10,000 at 10% for 30 years is 174,494, of which 40,000 is principal and simple interest', () => {
  const v = compounding.split(0.1, 30);
  near(v.total, 174494.02, 0.01);
  assert.equal(v.principal + v.interest, 40000);
  near(v.onInterest, 134494.02, 0.01);
  near(compounding.split(0.05, 20).total, 26532.98, 0.01);   // the card: about 2.65 万
  assert.equal(compounding.split(0.1, 0).onInterest, 0);
  near(compounding.split(0.05, 100, 1000).total, 131501.26, 0.01);   // Franklin's 13.1 万
});

test('survivorship: closed funds fall below the cut, the open ones average far more than all of them', () => {
  const r = rng(4);
  const funds = survivors.newFunds(20000);
  for (let k = 0; k < survivors.YEARS; k++) survivors.year(funds, r);
  for (const f of funds) {
    const last = f.v[f.v.length - 1];
    if (f.open) assert.ok(last >= survivors.CUT && f.v.every((v) => v >= survivors.CUT));
    else assert.ok(last < survivors.CUT);
  }
  const a = survivors.averages(funds);
  near(a.all, 0, 0.03, 'luck alone makes nothing on average:');
  assert.ok(a.open > 0.3, `open funds look good: ${a.open}`);
});

test('the round robin reproduces the card: Tit for Tat 90, Always nice 84, Sneaky 82, Always mean 76', () => {
  const table = Object.fromEntries(games.tournament(['tft', 'allc', 'sneak', 'alld'], 10).map((t) => [t.id, t]));
  assert.deepEqual(Object.fromEntries(Object.entries(table).map(([id, t]) => [id, t.total])), { tft: 90, allc: 84, sneak: 82, alld: 76 });
  assert.deepEqual(Object.fromEntries(Object.entries(table).map(([id, t]) => [id, t.wins])), { tft: 0, allc: 0, sneak: 2, alld: 3 });
  // a single round: defecting wins
  const once = games.tournament(['tft', 'allc', 'alld'], 1);
  assert.equal(once.sort((a, b) => b.total - a.total)[0].id, 'alld');
  // scoring of one game
  const m = games.match('tft', 'alld', 10);
  assert.equal(m.a[10], 9);
  assert.equal(m.b[10], 13);
  // the totals add up to the sum of every game's points
  const all = games.tournament(games.ORDER, 50, 3);
  assert.equal(all.length, games.ORDER.length);
  assert.ok(all.every((t) => t.curve.length === 51 && t.curve[0] === 0));
});

test('repeated games, later: Generous Tit for Tat forgives 2/3 of the time with the card\'s payoffs (1/3 with Axelrod\'s)', () => {
  near(games.generosity(), 2 / 3, 1e-12);
  near(games.GENEROUS, 2 / 3, 1e-12);
  near(games.generosity({ CC: [3, 3], CD: [0, 5], DC: [5, 0], DD: [1, 1] }), 1 / 3, 1e-12);
  // after a defection it cooperates about two times in three; after cooperation always
  const r = rng(5);
  let kind = 0;
  for (let k = 0; k < 30000; k++) if (games.STRATEGIES.gtft(['C'], ['D'], r) === 'C') kind += 1;
  near(kind / 30000, 2 / 3, 0.01);
  assert.equal(games.STRATEGIES.gtft([], [], r), 'C');
  assert.equal(games.STRATEGIES.gtft(['D'], ['C'], r), 'C');
  // win-stay, lose-shift: after 3 or 4 it repeats, after 0 or 1 it switches
  assert.equal(games.STRATEGIES.wsls([], []), 'C');
  assert.equal(games.STRATEGIES.wsls(['C'], ['C']), 'C');   // got 3: stay with C
  assert.equal(games.STRATEGIES.wsls(['D'], ['C']), 'D');   // got 4: stay with D
  assert.equal(games.STRATEGIES.wsls(['C'], ['D']), 'D');   // got 0: switch
  assert.equal(games.STRATEGIES.wsls(['D'], ['D']), 'C');   // got 1: switch
});

test('repeated games, later: errors flip moves at their rate, and leave the card\'s game untouched at 0%', () => {
  // without errors the new arguments change nothing
  assert.deepEqual(games.match('tft', 'sneak', 10, rng(1), 0), games.match('tft', 'sneak', 10, rng(1)));
  assert.deepEqual(Object.fromEntries(games.tournament(['tft', 'allc', 'sneak', 'alld'], 10, 1, 0).map((t) => [t.id, t.total])), { tft: 90, allc: 84, sneak: 82, alld: 76 });
  // two Always cooperate players, 10% errors: each move is a defection one time in ten
  const m = games.match('allc', 'allc', 20000, rng(2), 0.1);
  // per round a scores 3 (both C), 0 (a C, b D), 4 (a D, b C), 1 (both D): expected 0.81·3 + 0.09·0 + 0.09·4 + 0.01·1 = 2.8
  near(m.a[20000] / 20000, 2.8, 0.03);
  // averaged totals: the noisy tournament plays REPEATS games per pair and its totals are not whole numbers
  const t = games.tournament(['tft', 'wsls'], 10, 1, 0.05);
  assert.ok(t.every((r) => r.curve.length === 11 && r.curve[0] === 0 && !Number.isInteger(r.total)));
  assert.equal(games.REPEATS, 200);
});

test('repeated games, later: at 5% errors over 100 rounds Tit for Tat falls behind the generous version and Pavlov', () => {
  const six = ['tft', 'allc', 'sneak', 'alld', 'gtft', 'wsls'];
  // without errors Tit for Tat still wins the six-strategy field
  const clean = Object.fromEntries(games.tournament(six, 100, 1, 0).map((t) => [t.id, t.total]));
  assert.equal(clean.tft, 1500);
  assert.ok(Object.values(clean).every((v) => v <= clean.tft));
  for (const seed of [1, 2, 3]) {
    const noisy = Object.fromEntries(games.tournament(six, 100, seed, 0.05).map((t) => [t.id, t.total]));
    assert.ok(noisy.gtft > noisy.tft + 30, `seed ${seed}: generous ${noisy.gtft} vs tft ${noisy.tft}`);
    assert.ok(noisy.wsls > noisy.tft + 30, `seed ${seed}: pavlov ${noisy.wsls} vs tft ${noisy.tft}`);
    // just the three: Tit for Tat is last, far behind
    const three = Object.fromEntries(games.tournament(['tft', 'gtft', 'wsls'], 100, seed, 0.05).map((t) => [t.id, t.total]));
    assert.ok(three.tft + 50 < Math.min(three.gtft, three.wsls), JSON.stringify(three));
  }
  // in games of 10 rounds a slip has little time to echo: Tit for Tat is not behind the generous version yet
  const short = Object.fromEntries(games.tournament(six, 10, 1, 0.05).map((t) => [t.id, t.total]));
  assert.ok(short.tft > short.gtft);
});

test('network effects: the card\'s pairs, n log n, and one pair in ten', () => {
  assert.deepEqual([10, 20, 30].map(network.pairs), [45, 190, 435]);
  const g = network.growth(20);
  near(g.pairs, 190 / 45, 1e-12);              // doubling the people: pairs more than quadruple
  assert.ok(g.pairs > 4);
  near(g.nlogn, (2 * Math.log(20)) / Math.log(10), 1e-12);   // only a bit more than doubles: about 2.6
  near(g.nlogn, 2.6, 0.01);
  assert.equal(g.people, 2);
  assert.deepEqual(network.growth(10), { pairs: 1, nlogn: 1, people: 1 });
  // doubling again from larger groups, n log n creeps toward ×2 while pairs stay above ×4
  near(network.nlogn(100) / network.nlogn(50), 2.35, 0.01);
  assert.ok(network.pairs(100) / network.pairs(50) > 4);
  // one pair in ten: twenty people have 19 useful pairs, fewer than 45 in a ten-person group where all talk
  assert.equal(network.active(20), 19);
  assert.ok(network.active(20) < network.pairs(10));
  assert.equal(network.catchUp(), 31);
  assert.ok(network.active(30) < 45 && network.active(31) >= 45);
  // the drawn active pairs: the right count, distinct, inside the group, and the ones already active stay active
  const twenty = network.activePairs(20);
  assert.equal(twenty.length, 19);
  assert.equal(new Set(twenty.map((p) => p.join('-'))).size, 19);
  assert.ok(twenty.every(([i, j]) => i >= 0 && i < j && j < 20));
  const more = new Set(network.activePairs(21).map((p) => p.join('-')));
  assert.ok(twenty.every((p) => more.has(p.join('-'))));
  assert.equal(network.activePairs(network.MAX).length, network.active(network.MAX));
  // every step up keeps every pair that was active (6 → 7 used to drop [1, 5])
  for (let n = 3; n <= network.MAX; n++) {
    const after = new Set(network.activePairs(n).map((p) => p.join('-')));
    for (const p of network.activePairs(n - 1)) assert.ok(after.has(p.join('-')), `${n - 1} → ${n} keeps ${p}`);
  }
});

test('feedback loops: below ×1 the sound settles at 1/(1−g); above it, it howls; the cistern returns to its line', () => {
  assert.equal(loops.gainAt(0), 2);
  assert.equal(loops.gainAt(1), 0.5);
  near(loops.gainAt(2 / 3), 1, 1e-12);
  const quiet = loops.run(1, (v) => loops.loop(v, 0.8), 200);
  near(quiet[200], loops.settles(0.8), 1e-9);
  near(loops.settles(0.8), 5, 1e-12);
  const howl = loops.run(1, (v) => loops.loop(v, 2), 10);
  assert.equal(howl[10], loops.CAP);
  assert.deepEqual(howl.slice(0, 4), [1, 3, 7, 15]);   // the card: each trip twice as loud
  const tank = loops.run(0, loops.fill, 10);
  near(loops.LINE - tank[10], loops.LINE * (1 - loops.VALVE) ** 10, 1e-12);
  assert.equal(loops.fill(0.9), 0.9);   // above the line the valve stays shut
});

test('regression to the mean: half luck, a 90 tonight expects 75 next time, as on the card', () => {
  assert.equal(regression.expectedNext(90, 0.5), 75);
  assert.equal(regression.expectedNext(90, 0), 90);
  assert.equal(regression.expectedNext(90, 1), 60);
  const list = regression.players(60000, 0.5, rng(2));
  const p = regression.picked(list, 85);
  near(p.next, regression.expectedNext(p.now, 0.5), 0.8, 'those picked land where expected:');
  const m = list.reduce((a, x) => a + x.now, 0) / list.length;
  near(Math.sqrt(list.reduce((a, x) => a + (x.now - m) ** 2, 0) / list.length), regression.SD, 0.2);
});

test('base rate: counting fridges agrees with Bayes; at 20% leaking, 69% of alarms are leaks; at 1%, 8%', () => {
  assert.deepEqual(baseRate.counts(200), { tp: 180, fn: 20, fp: 80, tn: 720 });
  near(baseRate.share(baseRate.counts(200)), 180 / 260, 1e-12);
  near(baseRate.bayes(0.2), 0.6923, 1e-4);
  near(baseRate.share(baseRate.counts(10)), 9 / 108, 1e-12);
  for (let leaks = 10; leaks <= 500; leaks += 10) {
    const c = baseRate.counts(leaks);
    assert.equal(c.tp + c.fn + c.fp + c.tn, 1000);
    near(baseRate.share(c), baseRate.bayes(leaks / 1000), 0.01, `${leaks}:`);
  }
  // the card's crossing: at 10 leaking in 100, true and false alarms are equal
  near(baseRate.bayes(0.1), 0.5, 1e-12);
});

test('entropy: molecules hop one at a time, the left side relaxes to half as (1 − 2/N)^t, all-left is 2^−N', () => {
  const r = rng(5);
  const n = 20; const runs = 4000; const t = 15;
  let sum = 0;
  for (let k = 0; k < runs; k++) {
    const sides = new Array(n).fill(0);
    for (let i = 0; i < t; i++) entropy.hop(sides, r);
    assert.equal(sides.length, n);
    sum += entropy.left(sides);
  }
  near(sum / runs, entropy.expectedLeft(n, n, t), 0.1);
  assert.equal(entropy.allLeft(20), 1 / 1048576);
  assert.equal(entropy.ways(4, 2), 6);
  assert.equal(entropy.ways(20, 10), 184756);
});

test('half-life: each round takes about half; 1000 coins leave about 3.9 after 8 rounds; the carbon clock', () => {
  assert.equal(halfLife.expected(1000, 8), 3.90625);
  const r = rng(8);
  const left = [0, 0, 0];
  const runs = 3000;
  for (let k = 0; k < runs; k++) {
    const coins = new Array(100).fill(true);
    for (let i = 0; i < 3; i++) left[i] += halfLife.toss(coins, r);
  }
  left.forEach((v, i) => near(v / runs, halfLife.expected(100, i + 1), 0.4, `round ${i + 1}:`));
  assert.equal(halfLife.halfLives(0.5), 1);
  assert.equal(halfLife.halfLives(0.25), 2);
});

test('Simpson: better at both spots, 45% against 74% in total; the flip ends where 40 + a/2 = 30 + 0.55b', () => {
  const y = simpson.rates('you', 10); const f = simpson.rates('friend', 80);
  assert.equal(y.made, 45);
  near(f.made, 74, 1e-9);
  assert.ok(simpson.flipped(10, 80));
  assert.ok(!simpson.flipped(80, 80));
  assert.ok(!simpson.flipped(10, 0));   // your friend all from three: you win the total too
  near(simpson.tieAt(80), 68, 1e-9);
  for (let a = 0; a <= 100; a += simpson.STEP.you) {
    for (let b = 0; b <= 100; b += simpson.STEP.friend) {
      assert.equal(simpson.flipped(a, b), a < simpson.tieAt(b) - 1e-9, `${a} ${b}`);
      // every count on the grids is whole
      for (const [who, n] of [['you', a], ['friend', b]]) {
        const rt = simpson.RATES[who];
        near(rt.near * n, Math.round(rt.near * n), 1e-9);
        near(rt.far * (100 - n), Math.round(rt.far * (100 - n)), 1e-9);
      }
    }
  }
});

test('winner’s curse: estimates are fair, the winner is off by w(n−1)/(n+1): 12 with four bidders, 16 with nine', () => {
  assert.equal(winners.expectedOverpay(4), 12);
  assert.equal(winners.expectedOverpay(9), 16);
  assert.equal(winners.expectedOverpay(1), 0);
  const r = rng(6);
  for (const n of [4, 9]) {
    let over = 0; let est = 0;
    const runs = 20000;
    for (let k = 0; k < runs; k++) {
      const a = winners.auction(n, r);
      over += a.win - winners.VALUE;
      est += a.bids.reduce((x, y) => x + y, 0) / n;
    }
    near(over / runs, winners.expectedOverpay(n), 0.2, `${n} bidders:`);
    near(est / runs, winners.VALUE, 0.1, 'estimates:');
  }
});

test('Lindy: what is left lasts longer the older the shelf, matching the card’s formula', () => {
  near(lindy.expectedLeft(0), 27.5, 1e-12);
  const card = (t) => (50 * 0.98 ** t + 5 * 0.8 ** t) / (0.98 ** t + 0.8 ** t);
  for (const t of [0, 5, 10, 20, 50]) near(lindy.expectedLeft(t), card(t), 1e-12);
  assert.ok(lindy.expectedLeft(10) > lindy.expectedLeft(5));
  const r = rng(3);
  let sum = 0; let runs = 0;
  for (let k = 0; k < 400; k++) {
    const books = lindy.shelf(r);
    assert.equal(books.filter((b) => b.type === 'long').length, 50);
    for (let y = 0; y < 10; y++) lindy.year(books, r);
    const on = books.filter((b) => b.on);
    sum += on.filter((b) => b.type === 'long').length / on.length;
    runs += 1;
  }
  const longShare = (0.98 ** 10) / (0.98 ** 10 + 0.8 ** 10);
  near(sum / runs, longShare, 0.01);
});

test('Braess: 4000 cars settle at 65 minutes without the shortcut and 80 with it; with 2000 the shortcut helps', () => {
  const off = braess.settle(4000, false);
  assert.deepEqual(off, { up: 2000, down: 2000, zig: 0 });
  assert.equal(braess.average(off), 65);
  const on = braess.settle(4000, true);
  assert.deepEqual(on, { up: 0, down: 0, zig: 4000 });
  assert.equal(braess.average(on), 80);
  // at that point a driver alone going back to an old route takes 85: nobody does
  assert.equal(braess.times(on).up, 85);
  assert.equal(braess.average(braess.settle(2000, false)), 55);
  assert.equal(braess.average(braess.settle(2000, true)), 40);
  // closing it again sends everyone back
  assert.deepEqual(braess.settle(4000, false, on), { up: 2000, down: 2000, zig: 0 });
  // the card's figure: x/50 with the shortcut and 45 + x/200 without, equal at 3000
  for (const x of [1000, 2000, 3000, 4000, 4500]) {
    near(braess.average(braess.settle(x, true)), x / 50, 0.05);   // at 4500 the old routes tie with the shortcut
    assert.equal(braess.average(braess.settle(x, false)), 45 + x / 200);
  }
});

test('absolute vs relative risk: the same relative change is one person in a thousand or a hundred, by where it starts', () => {
  // the card's supplement: 2 in 1,000 become 1; 50% lower is 0.1 of a percentage point, a thousand people for one spared
  const c = risk.change(2, -0.5);
  assert.equal(c.after, 1);
  assert.equal(c.diff, -1);
  near(c.points, -0.1, 1e-12);
  near(c.nnt, 1000, 1e-9);
  assert.deepEqual(risk.squares(2, -0.5), { both: 1, moved: 1, rest: 998 });
  // 20% → 10% and 2 in 10,000 → 1 in 10,000 are both 50% lower; the absolute cuts are a thousand times apart
  near(risk.relative(0.2, 0.1), -0.5, 1e-12);
  near(risk.relative(0.0002, 0.0001), -0.5, 1e-12);
  const big = risk.change(200, -0.5);
  near(big.points, -10, 1e-12);
  near(big.points / risk.change(0.2, -0.5).points, 1000, 1e-6);
  assert.deepEqual(risk.squares(200, -0.5), { both: 100, moved: 100, rest: 800 });
  // an absolute cut of 0.5 of a point: 200 people for one spared (2 in 100 down a quarter, the card's question)
  const statin = risk.change(20, -0.25);
  near(statin.points, -0.5, 1e-12);
  near(statin.nnt, 200, 1e-9);
  // bacon: 56 in 1,000 against 66 is about 18% higher, ten more people; a rise spares no one
  near(risk.relative(56, 66), 0.18, 0.002);
  const bacon = risk.change(56, 0.18);
  near(bacon.diff, 10, 0.1);
  assert.equal(bacon.nnt, null);
  assert.deepEqual(risk.squares(56, 0.18), { both: 56, moved: 10, rest: 934 });
  // the pill scare's "doubled": whatever the start, as many again
  assert.equal(risk.change(1, 1, 7000).after, 2);
  // the squares always add up to a thousand, and the moved ones are the rounded difference
  for (let base = 1; base <= 200; base++) {
    for (const rel of risk.CHANGES) {
      const q = risk.squares(base, rel);
      assert.equal(q.both + q.moved + q.rest, 1000, `${base} ${rel}`);
      assert.ok(q.moved >= 0 && Math.abs(q.moved - Math.abs(risk.change(base, rel).diff)) <= 1, `${base} ${rel}`);
    }
  }
  // the readout counts whole people, like the squares: about 66, ten more; and says so when a change rounds to nothing
  assert.deepEqual(risk.shown(56, 0.18), { after: 66, diff: 10, approx: true });
  assert.deepEqual(risk.shown(2, -0.5), { after: 1, diff: -1, approx: false });
  assert.deepEqual(risk.shown(2, -0.25), { after: 2, diff: 0, approx: true });
  for (let base = 1; base <= 200; base++) for (const rel of risk.CHANGES) {
    const v = risk.shown(base, rel); const q = risk.squares(base, rel);
    assert.equal(Math.abs(v.diff), q.moved, `${base} ${rel}`);
    assert.equal(Math.min(base, v.after), q.both, `${base} ${rel}`);
  }
  assert.equal(risk.num(1), '1');
  assert.equal(risk.num(0.75), '0.75');
});

test('information cascades: own tip inside a lead of one, the crowd from a lead of two', () => {
  // the first person, and anyone at a tie or one behind, goes by the own tip and so gives it away
  for (const lead of [-1, 0, 1]) for (const tip of [true, false]) assert.deepEqual(cascades.choose(lead, tip), { enter: tip, own: true });
  // two tips ahead one way: follow, whatever the own tip says, and give nothing away
  for (const tip of [true, false]) {
    assert.deepEqual(cascades.choose(2, tip), { enter: true, own: false });
    assert.deepEqual(cascades.choose(-2, tip), { enter: false, own: false });
  }
});

test('information cascades: the card\'s queues', () => {
  // two go in, the third goes in against a tip that says bad, and so does everyone after
  const q = cascades.walk([true, true, false, false, false, false]);
  assert.equal(q.start, 2);
  assert.equal(q.side, true);
  assert.ok(q.people.every((p) => p.enter));
  assert.deepEqual(q.people.map((p) => p.against), [false, false, true, true, true, true]);
  assert.equal(cascades.vote(q.people), -1);   // a show of hands would have said bad
  // one each way is a tie: it starts over, and the third person's own tip counts again
  const again = cascades.walk([true, false, false, false, true]);
  assert.equal(again.start, 4);
  assert.equal(again.side, false);
  assert.deepEqual(again.people.map((p) => p.enter), [true, false, false, false, false]);
  // nobody follows before two more tips have shown one way than the other
  for (let seed = 1; seed <= 200; seed++) {
    const run = cascades.queue(seed, seed % 2 === 0);
    let lead = 0;
    run.people.forEach((p, i) => {
      assert.equal(p.own, Math.abs(lead) < 2, `seed ${seed}, person ${i + 1}`);
      if (p.own) { assert.equal(p.enter, p.tip); lead += p.tip ? 1 : -1; } else assert.equal(p.enter, lead > 0);
    });
    if (run.start >= 0) assert.ok(run.start >= 2);
  }
});

test('information cascades: one queue in five goes wrong; the first queue is one of them', () => {
  assert.ok(Math.abs(cascades.wrongChance() - 1 / 5) < 1e-12);   // (1/9) / (1/9 + 4/9)
  assert.ok(Math.abs((1 / 3) ** 2 - 1 / 9) < 1e-12 && Math.abs((2 / 3) ** 2 - 4 / 9) < 1e-12);
  for (const good of [true, false]) {
    const wrong = cascades.tally(20000, good, 5) / 20000;
    assert.ok(Math.abs(wrong - 0.2) < 0.012, `${wrong}`);
  }
  // tips are right two times in three
  const heard = cascades.tips(rng(9), true, 30000);
  assert.ok(Math.abs(heard.filter(Boolean).length / 30000 - 2 / 3) < 0.01);
  // the queue every reader sees first: a bad shop, all twenty go in, most tips said bad
  const first = cascades.queue(cascades.SEED, false);
  assert.equal(first.people.length, 20);
  assert.equal(first.start, 2);
  assert.ok(first.people.every((p) => p.enter));
  assert.equal(first.people.filter((p) => !p.tip).length, 14);
  assert.equal(cascades.vote(first.people), -1);
});

test('stable matching: three students applying takes the card\'s four rounds', () => {
  const { students, hospitals } = matching.EXAMPLES.three;
  const all = matching.rounds(students, hospitals);
  assert.equal(all.length, 4);
  // round 1: 甲、乙 apply to 东院, which keeps 乙; 丙 applies to 西院 and is held
  assert.deepEqual(all[0].applied, [['a', 'e'], ['b', 'e'], ['c', 'w']]);
  assert.deepEqual(all[0].back, [['a', 'e']]);
  assert.deepEqual(all[0].held, { e: 'b', w: 'c' });
  // round 2: 甲 moves on to 西院, which sends 丙 back
  assert.deepEqual(all[1].applied, [['a', 'w']]);
  assert.deepEqual(all[1].back, [['c', 'w']]);
  // round 3: 丙 moves on to 东院, which sends 乙 back
  assert.deepEqual(all[2].applied, [['c', 'e']]);
  assert.deepEqual(all[2].back, [['b', 'e']]);
  // round 4: 乙 applies to 南院 and is held; no one is sent back
  assert.deepEqual(all[3].applied, [['b', 'so']]);
  assert.deepEqual(all[3].back, []);
  assert.deepEqual(matching.match('three'), { a: 'w', b: 'so', c: 'e' });
});

test('stable matching: the card\'s first list falls apart, the algorithm\'s lists do not', () => {
  const { students, hospitals } = matching.EXAMPLES.three;
  // 甲去东院、乙去西院、丙去南院: 丙 and 西院 would rather have each other
  const blocks = matching.blocking({ a: 'e', b: 'w', c: 'so' }, students, hospitals);
  assert.ok(blocks.some(([st, ho]) => st === 'c' && ho === 'w'));
  for (const example of ['three', 'two']) {
    for (const by of ['students', 'hospitals']) {
      const ex = matching.EXAMPLES[example];
      assert.deepEqual(matching.blocking(matching.match(example, by), ex.students, ex.hospitals), [], `${example} ${by}`);
    }
  }
});

test('stable matching: with two each, whoever applies gets a first choice', () => {
  const { students, hospitals } = matching.EXAMPLES.two;
  const byStudents = matching.match('two', 'students');
  assert.deepEqual(byStudents, { a: 'e', b: 'w' });
  assert.deepEqual(matching.ranks(byStudents, students, hospitals), { students: { a: 1, b: 1 }, hospitals: { e: 2, w: 2 } });
  const byHospitals = matching.match('two', 'hospitals');
  assert.deepEqual(byHospitals, { a: 'w', b: 'e' });
  assert.deepEqual(matching.ranks(byHospitals, students, hospitals), { students: { a: 2, b: 2 }, hospitals: { e: 1, w: 1 } });
  // with three each there is only one stable list, so both orders end in the same place
  assert.deepEqual(matching.match('three', 'hospitals'), matching.match('three', 'students'));
});

test('tragedy of the commons: each cow pays its owner while all the families lose', async () => {
  // the card: ten families, one more cow nets you 80; two families, nothing; twenty, 90
  assert.equal(commons.marginal(10), 80);
  assert.equal(commons.marginal(2), 0);
  assert.equal(commons.marginal(20), 90);
  // the line on the card's figure is the same sum
  const card = JSON.parse(await readFile('content/tragedy-of-commons.json', 'utf8'));
  for (const [n, v] of card.figure.series[0].points) assert.ok(Math.abs(commons.marginal(n) - v) < 0.06, `${n}`);
  // you add one cow: you are up 80, each of the other nine bears 20, the ten together are down 100
  const one = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  assert.deepEqual(commons.nets(one), [80, -20, -20, -20, -20, -20, -20, -20, -20, -20]);
  assert.equal(commons.total(one), -100);
  // everyone does the same sum: each cow still netted its owner 80, and every family is down 100
  const all = new Array(10).fill(1);
  assert.deepEqual(commons.nets(all), new Array(10).fill(-100));
  assert.equal(commons.total(all), -1000);
  // whatever the herd, the families' nets add up to the total, and one more cow of yours moves you by the marginal sum
  for (const n of [2, 10, 20]) {
    const cows = Array.from({ length: n }, (_, i) => i % (commons.MOST + 1));
    assert.ok(Math.abs(commons.nets(cows).reduce((a, b) => a + b, 0) - commons.total(cows)) < 1e-9);
    const more = cows.slice(); more[0] += 1;
    assert.ok(Math.abs(commons.nets(more)[0] - commons.nets(cows)[0] - commons.marginal(n)) < 1e-9);
  }
});

test('luck and skill: the card\'s chances of taking a match', () => {
  // 每局 60%: 一局 60%，三局两胜 65%，五局三胜 68%，七局四胜 71%
  assert.deepEqual([1, 3, 5, 7].map((n) => Math.round(luck.winChance(0.6, n) * 100)), [60, 65, 68, 71]);
  // 每局 55% (the card's chart): 55、57、59、61; the weaker side keeps nearly four chances in ten over seven games
  assert.deepEqual([1, 3, 5, 7].map((n) => Math.round(luck.winChance(0.55, n) * 100)), [55, 57, 59, 61]);
  assert.ok(Math.abs(1 - luck.winChance(0.55, 7) - 0.39) < 0.005);
  // best of three by hand: win both of the first two, or split them and win the third
  assert.ok(Math.abs(luck.winChance(0.6, 3) - (0.36 + 2 * 0.6 * 0.4 * 0.6)) < 1e-12);
  // an even game stays even however long the match; more games always help the stronger side
  for (const n of luck.FORMATS) assert.ok(Math.abs(luck.winChance(0.5, n) - 0.5) < 1e-12, `${n}`);
  for (const p of luck.EDGES) luck.FORMATS.slice(1).forEach((n, i) => assert.ok(luck.winChance(p, n) > luck.winChance(p, luck.FORMATS[i]), `${p} ${n}`));
});

test('luck and skill: matches stop when one side has more than half, and their share follows the chance', () => {
  for (const p of luck.EDGES) for (const n of luck.FORMATS) {
    const list = luck.matches(rng(11), p, n, 20000);
    const need = (n + 1) / 2;
    assert.ok(list.every((m) => Math.max(m.a, m.b) === need && Math.min(m.a, m.b) < need), `${p} ${n}`);
    const share = luck.strongWins(list) / list.length;
    assert.ok(Math.abs(share - luck.winChance(p, n)) < 0.012, `${p} ${n}: ${share}`);
  }
  // the same seed plays the same matches
  assert.deepEqual(luck.matches(rng(luck.SEED), 0.55, 7), luck.matches(rng(luck.SEED), 0.55, 7));
});

test('median vs mean: the top earner moves the mean and never the median', () => {
  // 5000, 6000, 7000, 8000, 24000: the sum is 50,000, the mean 10,000, the median 7,000; four of five are under the mean
  assert.equal(middle.PAY.reduce((t, v) => t + v, 0), 50000);
  assert.equal(middle.mean(middle.PAY), 10000);
  assert.equal(middle.median(middle.PAY), 7000);
  assert.equal(middle.below(middle.PAY), 4);
  assert.equal(middle.PAY.filter((v) => v > 10000).length, 1);
  // a 50,000 raise for the one on 24,000: the mean goes up 10,000, the median stays
  const raised = middle.team(middle.PAY[4] + middle.RAISE);
  assert.equal(middle.mean(raised), 20000);
  assert.equal(middle.median(raised), 7000);
  assert.equal(middle.TOP_MAX, 74000);
  // wherever the handle goes, the third person is still in the middle
  for (let top = middle.TOP_MIN; top <= middle.TOP_MAX; top += 1000) {
    assert.equal(middle.median(middle.team(top)), 7000, `${top}`);
    assert.equal(middle.mean(middle.team(top)), (26000 + top) / 5, `${top}`);
  }
  assert.equal(middle.below(middle.team(8000)), 2);   // mean 6,800: only 5,000 and 6,000 are under it
  // the third person going from 7,000 to 9,000 moves to fourth: the median is 8,000, the mean up only 400
  const third = [5000, 6000, 9000, 8000, 24000];
  assert.equal(middle.median(third), 8000);
  assert.equal(middle.mean(third) - middle.mean(middle.PAY), 400);
  // the median times five does not give the total back
  assert.equal(middle.median(middle.PAY) * 5, 35000);
  assert.equal(middle.median([1, 2, 3, 4]), 2.5);
});

test('redundancy: each independent pump multiplies the chance again; a shared line puts a floor under it', () => {
  // the card: 10% a pump gives 10%, 1%, 0.1%; 30% a pump gives 9% and 2.7%, more than two 10% pumps
  near(redundancy.together(0.1, 1), 0.1, 1e-12);
  near(redundancy.together(0.1, 2), 0.01, 1e-12);
  near(redundancy.together(0.1, 3), 0.001, 1e-12);
  near(redundancy.together(0.3, 2), 0.09, 1e-12);
  near(redundancy.together(0.3, 3), 0.027, 1e-12);
  assert.ok(redundancy.together(0.3, 3) > redundancy.together(0.1, 2));
  // the alarm clocks: 1% of 1% is one morning in ten thousand
  near(1 / redundancy.together(0.01, 2), 10000, 1e-6);
  // on one power line the chance is at least the line's own, however many pumps
  for (const n of [1, 2, 3, 10]) assert.ok(redundancy.shared(0.1, n) >= redundancy.LINE);
  near(redundancy.shared(0.1, 3) - redundancy.LINE, 0.95 * 0.001, 1e-12);
  near(redundancy.shared(0.1, 2, 0), redundancy.together(0.1, 2), 1e-12);
});

test('redundancy: the thousand periods follow the sums, and a pump only ever takes red squares away', () => {
  // the same seed draws the same periods
  assert.deepEqual(redundancy.draws(3, 50), redundancy.draws(3, 50));
  const many = redundancy.draws(7, 200000);
  for (const [p, n] of [[0.1, 1], [0.1, 2], [0.1, 3], [0.3, 2], [0.3, 3]]) {
    near(redundancy.count(many, p, n).pumps / many.length, redundancy.together(p, n), 0.003, `${p} ${n}`);
    const tied = redundancy.count(many, p, n, redundancy.LINE);
    near((tied.pumps + tied.line) / many.length, redundancy.shared(p, n), 0.003, `${p} ${n} shared`);
  }
  const list = redundancy.draws(1);
  assert.equal(list.length, 1000);
  for (const p of [0.1, 0.3]) {
    // a period dry with n + 1 pumps was dry with n; and one dry at 10% is dry at 30%
    for (const d of list) for (const n of [1, 2]) if (redundancy.state(d, p, n + 1) === 'pumps') assert.equal(redundancy.state(d, p, n), 'pumps');
    const c = [1, 2, 3].map((n) => redundancy.count(list, p, n));
    assert.ok(c[0].pumps > c[1].pumps && c[1].pumps > c[2].pumps);
    for (const x of c) assert.equal(x.pumps + x.line + x.ok, 1000);
  }
  // with the line, three pumps still leave about fifty dry periods in a thousand; without it, a handful at most
  const tied = redundancy.count(list, 0.1, 3, redundancy.LINE);
  assert.ok(tied.line >= 35 && tied.line <= 65, `${tied.line}`);
  assert.ok(redundancy.count(list, 0.1, 3).pumps <= 5);
  // the first picture: one pump, about a hundred red squares
  near(redundancy.count(list, 0.1, 1).pumps, 100, 20);
});

test('comparative advantage: the faster one gives up three times as much, so the slower one cleans', () => {
  // you: 3 hours at 200 yuan is 600; the cleaner: 4 hours at 50 is 200
  assert.equal(advantage.cost(advantage.YOU), 600);
  assert.equal(advantage.cost(advantage.CLEANER), 200);
  assert.ok(advantage.YOU.hours < advantage.CLEANER.hours);
  assert.equal(advantage.cleans(advantage.YOU, advantage.CLEANER), 'b');
  // illustration is the other way round: an hour is worth 4 times as much in your hands
  assert.equal(advantage.YOU.rate / advantage.CLEANER.rate, 4);
});

test('comparative advantage: a price between the two costs leaves both better off', () => {
  // pay 320: you save 280, he earns 120 more, and the two add up to the 400 between the costs
  const d = advantage.deal(advantage.PRICE);
  assert.deepEqual([d.you, d.he, d.room, d.ok], [280, 120, 400, true]);
  // wherever the price sits in between, the two gains share the same 400
  for (let p = 200; p <= 600; p += 20) {
    const at = advantage.deal(p);
    assert.ok(at.ok, `${p}`);
    assert.equal(at.you + at.he, 400, `${p}`);
  }
  // 700 is more than doing it yourself costs: you pick up the rag; under 200 he does other work
  assert.deepEqual([advantage.deal(700).ok, advantage.deal(700).quits], [false, 'you']);
  assert.deepEqual([advantage.deal(180).ok, advantage.deal(180).quits], [false, 'he']);
});

test('comparative advantage: when he earns 150 elsewhere the room to share is gone', () => {
  const d = advantage.deal(600, 150);
  assert.equal(d.his, 600);
  assert.equal(d.room, 0);
  assert.deepEqual([d.you, d.he], [0, 0]);
  assert.equal(advantage.cleans(advantage.YOU, { hours: 4, rate: 150 }), null);
  // past that he gives up more than you do, and no price suits both
  for (let p = 0; p <= advantage.MAX; p += 20) assert.equal(advantage.deal(p, 200).ok, false, `${p}`);
});

test('bottlenecks: the slowest step sets the line, and speeding it up moves the bottleneck on', () => {
  // folding 90, stapling 40, labeling 60: the line turns out 40 an hour, held up at the stapler
  assert.deepEqual(bottlenecks.RATES, [90, 40, 60]);
  assert.deepEqual(bottlenecks.line([90, 40, 60]), { out: 40, slow: [1] });
  // a faster folding jig changes nothing
  assert.equal(bottlenecks.line([120, 40, 60]).out, 40);
  // a stapler that does 50 gives 50, one that does 60 gives 60, one that does 100 still 60: now labeling is slowest
  assert.equal(bottlenecks.line([90, 50, 60]).out, 50);
  assert.deepEqual(bottlenecks.line([90, 60, 60]), { out: 60, slow: [1, 2] });
  assert.deepEqual(bottlenecks.line([90, 100, 60]), { out: 60, slow: [2] });
});

test('bottlenecks: the extra work piles up in front of the slow step', () => {
  // an eight-hour day: 400 folded copies wait next to the stapler, and 320 come out
  const day = bottlenecks.run([90, 40, 60], 8);
  assert.deepEqual(day.passed, [720, 320, 320]);
  assert.deepEqual(day.piles, [400, 0]);
  assert.equal(day.out, 320);
  // fold only 40 an hour (320 in the day) and the same 320 come out with nothing left lying about
  assert.deepEqual(bottlenecks.run([40, 40, 60], 8), { passed: [320, 320, 320], piles: [0, 0], out: 320 });
  // with the 100-an-hour stapler the pile moves: nothing waits for the stapler, 30 an hour wait for the labels
  assert.deepEqual(bottlenecks.run([90, 100, 60], 1), { passed: [90, 90, 60], piles: [0, 30], out: 60 });
  // every copy folded has come out or is waiting somewhere, and the line turns out its slowest step's rate
  for (let a = 20; a <= 120; a += 10) for (let b = 20; b <= 120; b += 10) for (let c = 20; c <= 120; c += 10) {
    const r = bottlenecks.run([a, b, c], 8);
    assert.equal(r.out + r.piles[0] + r.piles[1], a * 8);
    assert.equal(r.out, bottlenecks.line([a, b, c]).out * 8);
    assert.ok(r.piles[0] >= 0 && r.piles[1] >= 0 && r.piles[0] / bottlenecks.SQUARE <= 80);
  }
});

test('publication bias: one study of nothing in twenty clears the bar, and the published ones look like an effect', () => {
  // no effect at all: about 5% of studies clear the bar, one lab in the card's twenty
  const many = replication.labs(40000, rng(3), 0);
  const all = replication.summary(many);
  assert.ok(Math.abs(all.published / 40000 - replication.ALPHA) < 0.004, `${all.published / 40000}`);
  assert.ok(Math.abs(replication.LABS * replication.ALPHA - 1) < 1e-12);
  assert.equal(all.published + all.drawer, 40000);
  // the journal alone shows an effect about two standard errors big; every study together shows nothing
  assert.ok(all.pubMean > replication.BAR && Math.abs(all.pubMean - 2.06) < 0.05, `${all.pubMean}`);
  assert.ok(Math.abs(all.allMean) < 0.02, `${all.allMean}`);
  assert.ok(many.every((l) => l.pub === (l.d > replication.BAR)));
  // a small real effect: more studies pass, and the published ones still overstate it about fourfold
  const small = replication.summary(replication.labs(40000, rng(3), replication.SMALL));
  assert.ok(Math.abs(small.published / 40000 - 0.126) < 0.006, `${small.published / 40000}`);
  assert.ok(Math.abs(small.allMean - replication.SMALL) < 0.02);
  assert.ok(small.pubMean > 4 * replication.SMALL, `${small.pubMean}`);
  // the batch every reader sees first: twenty labs, one published, and the twenty together near zero
  const first = replication.summary(replication.labs(replication.LABS, rng(replication.SEED), 0));
  assert.equal(first.published, 1);
  assert.equal(first.drawer, 19);
  assert.ok(first.pubMean > 2 && Math.abs(first.allMean) < 0.2);
  // nothing published: no average to show
  assert.equal(replication.summary([{ d: 0.3, pub: false }]).pubMean, null);
});

test('publication bias: the card\'s 1,000 ideas give 50 true positives and 45 false ones', () => {
  const p = replication.positives();
  assert.ok(Math.abs(p.real - 50) < 1e-9 && Math.abs(p.fake - 45) < 1e-9 && Math.abs(p.all - 95) < 1e-9);
  assert.ok(Math.abs(p.fakeShare - 45 / 95) < 1e-12 && p.fakeShare > 0.47 && p.fakeShare < 0.5);   // nearly half
});

test('central limit theorem: one die is flat, two peak at 7, ten pile up at 35', async () => {
  // one die: every face one way, one time in six
  assert.deepEqual(clt.ways(1).slice(1), [1, 1, 1, 1, 1, 1]);
  near(clt.chances(1)[4], 1 / 6, 1e-12);
  // two dice: one way to make 2, six ways to make 7, and 7 is the most common
  const two = clt.ways(2);
  assert.equal(two[2], 1);
  assert.equal(two[7], 6);
  assert.equal(two.indexOf(Math.max(...two)), 7);
  // ten dice: one way each to make 10 or 60; 35 is the most common
  const ten = clt.ways(10);
  assert.equal(ten[10], 1);
  assert.equal(ten[60], 1);
  assert.equal(ten.indexOf(Math.max(...ten)), 35);
  for (const n of [1, 2, 5, 10]) {
    assert.equal(clt.ways(n).reduce((t, v) => t + v, 0), 6 ** n, `${n} dice`);
    near(clt.chances(n).reduce((t, v) => t + v, 0), 1, 1e-9);
    assert.equal(clt.centre(n), 3.5 * n);
  }
  // the card's own chart draws the same shapes (each total's chance, the commonest as 100)
  const { figure } = JSON.parse(await readFile('content/central-limit-theorem.json', 'utf8'));
  for (const [k, n] of [[0, 1], [1, 2], [2, 10]]) {
    const w = clt.ways(n); const top = Math.max(...w);
    for (const [avg, v] of figure.series[k].points) near((100 * w[Math.round(avg * n)]) / top, v, 0.06, `${n} dice at ${avg}`);
  }
});

test('central limit theorem: the total gets wider with the square root of the count', () => {
  // the card: the total of 100 independent things is 10 times as wide as one, not 100; four times as many doubles it
  near(clt.spread(100) / clt.spread(1), 10, 1e-9);
  near(clt.spread(4) / clt.spread(1), 2, 1e-9);
  // the exact spread of the totals agrees with the ways of making them
  for (const n of [1, 2, 5, 10]) {
    const p = clt.chances(n);
    const variance = p.reduce((t, v, total) => t + v * (total - clt.centre(n)) ** 2, 0);
    near(Math.sqrt(variance), clt.spread(n), 1e-9, `${n} dice`);
  }
  // thrown dice come out the same way: every face from 1 to 6, the totals centred on 3.5 a die and √n as wide
  const rand = rng(3);
  const faces = clt.roll(6000, rand);
  assert.ok(faces.every((f) => Number.isInteger(f) && f >= 1 && f <= 6));
  for (let f = 1; f <= 6; f++) near(faces.filter((v) => v === f).length / 6000, 1 / 6, 0.02, `face ${f}`);
  for (const n of [1, 2, 10]) {
    const m = clt.measure(clt.throws(n, 20000, rng(n)));
    near(m.mean, 3.5 * n, 0.08, `${n} dice`);
    near(m.sd / clt.SD_ONE, Math.sqrt(n), 0.05, `${n} dice`);
  }
  assert.deepEqual(clt.measure([]), { mean: null, sd: null });
  assert.deepEqual(clt.measure([7, 7]), { mean: 7, sd: 0 });
  // the piles every reader sees first: a hundred throws each, two dice already commonest at 7, each about √n wide
  for (const n of [1, 2, 5, 10]) {
    const first = clt.throws(n, 100, rng(clt.SEED + n));
    near(clt.measure(first).sd / clt.SD_ONE, Math.sqrt(n), 0.06 * Math.sqrt(n), `${n} dice`);
    if (n === 2) assert.equal(first.filter((v) => v === 7).length, Math.max(...[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((s) => first.filter((v) => v === s).length)));
  }
  // the same seed throws the same dice
  assert.deepEqual(clt.throws(2, 100, rng(13)), clt.throws(2, 100, rng(13)));
});

test('liquidity: selling eats the card\'s buy orders from the highest bid down', () => {
  assert.deepEqual(liquidity.BOOK, [[99, 50], [95, 50], [90, 100]]);
  const fifty = liquidity.sell(50);
  assert.equal(fifty.avg, 99);                       // 只卖 50 股，每股拿 99 元
  assert.equal(fifty.short, 0);
  const hundred = liquidity.sell(100);
  assert.equal(hundred.avg, 97);                     // 卖 100 股，均价 97 元
  assert.equal(hundred.last, 95);
  const all = liquidity.sell(200);
  assert.equal(all.cash, 18700);                     // 共拿到 18700 元
  assert.equal(all.avg, 93.5);                       // 均价 93.5 元
  assert.equal(all.short, 1100);                     // 少拿 1100 元
  assert.equal(all.shortEach, 5.5);                  // 每股少 5.5 元
  assert.equal(all.last, 90);
  assert.deepEqual(all.fills.map((f) => f.taken), [50, 50, 100]);
  assert.equal(all.unsold, 0);
  assert.ok(Math.abs(liquidity.sell(150).avg - 94.67) < 0.005);   // the card's chart point
  let last = Infinity;
  for (let n = liquidity.STEP; n <= liquidity.MAX; n += liquidity.STEP) {
    const r = liquidity.sell(n);
    assert.ok(r.avg <= last, 'the average never rises as more is sold');
    assert.equal(r.fills.reduce((sum, f) => sum + f.taken, 0), n);
    last = r.avg;
  }
});

test('liquidity: fifty a day all go at 99; after other sellers only the 90 orders are left', () => {
  const slow = liquidity.overDays(200);
  assert.equal(slow.days, 4);                        // 分四天卖
  assert.equal(slow.cash, 19800);                    // 全按 99 元成交
  assert.equal(slow.short, 0);
  assert.equal(liquidity.overDays(120).days, 3);
  assert.deepEqual(liquidity.overDays(120).fills.map((f) => f.taken), [50, 50, 20, 0]);
  assert.deepEqual(liquidity.CROWD, [[90, 100]]);    // 轮到你时只剩 90 元
  const late = liquidity.crowd(200);
  assert.equal(late.sold, 100);
  assert.equal(late.unsold, 100);
  assert.equal(late.avg, 90);
  assert.equal(late.shortEach, 9);
  assert.equal(liquidity.crowd(60).unsold, 0);
});

test('optimal stopping: the exact chance matches the card (10 → 23%, 37 → 37%, 70 → 25%) and peaks at 37', () => {
  assert.equal(Math.round(stopping.exact(100, 10) * 100), 23);
  assert.equal(Math.round(stopping.exact(100, 37) * 100), 37);
  assert.equal(Math.round(stopping.exact(100, 70) * 100), 25);
  assert.equal(stopping.bestCut(100), 37);
  assert.equal(stopping.exact(100, 0), 0.01);                       // hire the first: one in a hundred
  assert.equal(Math.round(stopping.exact(10, 3) * 10), 4);          // ten flats, pass three: about four in ten
  assert.equal(Math.round(stopping.exact(1000, 368) * 100), 37);    // a thousand people, let 368 go
});

test('optimal stopping: the rule hires the first to beat the batch, else the last', () => {
  assert.deepEqual(stopping.hire([2, 1, 3, 5, 4], 2), { at: 2, place: 3, top: 3, how: 'early' });
  assert.deepEqual(stopping.hire([2, 1, 5, 3, 4], 2), { at: 2, place: 1, top: 2, how: 'best' });
  assert.deepEqual(stopping.hire([5, 1, 2, 3, 4], 2), { at: 4, place: 2, top: 0, how: 'gone' });
  assert.equal(stopping.hire([3, 5, 1, 2, 4], 0).at, 0);
  const line = stopping.lineup(100, rng(4));
  assert.deepEqual([...line].sort((a, b) => a - b), Array.from({ length: 100 }, (_, i) => i + 1));
});

test('optimal stopping: a thousand line-ups land near the exact chance, and 37 beats 10 and 70', () => {
  const at = (r) => stopping.wins(100, r, 1000, rng(4000 + r));
  assert.ok(Math.abs(at(37) / 1000 - stopping.exact(100, 37)) < 0.05);
  assert.ok(at(37) > at(10) && at(37) > at(70));
});

test('pareto efficiency: three one-for-one swaps pay both, the fourth costs the neighbor', async () => {
  // the prices are the ones drawn on the card's own chart
  const card = JSON.parse(await readFile(new URL('../content/pareto-efficiency.json', import.meta.url), 'utf8'));
  const ys = (i) => card.figure.series[i].points.map((p) => p[1]);
  assert.deepEqual(pareto.GIVE, ys(0));
  assert.deepEqual(pareto.ASK, ys(1));
  assert.deepEqual(pareto.gain(0), { you: 2, him: 0.6 }); // worth 3 to you, 0.4 to him, swapped for 1 apple
  assert.ok(pareto.paysBoth(0) && pareto.paysBoth(1) && pareto.paysBoth(2));
  assert.equal(pareto.paysBoth(3), false);
  assert.deepEqual(pareto.gain(3), { you: 0.1, him: -0.4 }); // you'd give 1.1, he wants 1.4
  assert.equal(pareto.willing(), 3);
  // the card: you end with 1 apple and 3 oranges, he with 3 apples and 1 orange
  assert.deepEqual(pareto.holdings(3), { you: { apples: 1, oranges: 3 }, him: { apples: 3, oranges: 1 } });
  assert.deepEqual(pareto.holdings(0), { you: { apples: 4, oranges: 0 }, him: { apples: 0, oranges: 4 } });
  assert.deepEqual(pareto.totals(3), { you: 3.8, him: 1.2 });
  assert.deepEqual(pareto.totals(4), { you: 3.9, him: 0.8 }); // forcing the fourth takes 0.4 from him
  assert.deepEqual(pareto.totals(0), { you: 0, him: 0 });
});

test('queueing: the formula gives the card’s waits', () => {
  near(averageWait(0.5), 1, 1e-9);
  near(averageWait(0.8), 4, 1e-9);
  near(averageWait(0.9), 9, 1e-9);
  near(averageWait(0.95), 19, 1e-9);
  near(averageWait(0.99), 99, 1e-9);
  near(averageWait(0.9, true), 4.5, 1e-9); // everyone takes exactly a minute: half
  assert.deepEqual(BUSY, [0.5, 0.8, 0.9, 0.95]);
  assert.equal(SPAN, 480);
});

test('queueing: a long run of the window comes out at the formula', () => {
  for (const [u, exact, tol] of [[0.5, false, 0.1], [0.8, false, 0.4], [0.9, false, 1], [0.9, true, 0.5], [0.5, true, 0.05]]) {
    const { waits } = stretch(u, 400000, rng(3), { exact });
    near(mean(waits), averageWait(u, exact), tol);
    near(waits.length / 400000, u, 0.01); // u people a minute arrive
  }
});

test('queueing: the count at the window is consistent and carries over', () => {
  const rand = rng(11);
  let state = emptyWindow();
  let prev = 0;
  for (let k = 0; k < 20; k++) {
    const r = stretch(0.9, SPAN, rand, { from: state });
    assert.equal(r.line.length, SPAN + 1);
    assert.ok(r.line.every((n) => Number.isInteger(n) && n >= 0));
    assert.equal(r.line[0], prev);                 // starts where the last stretch ended
    assert.equal(r.line[SPAN], r.state.inside.length);
    assert.ok(r.waits.every((v) => v >= 0));
    prev = r.line[SPAN];
    state = r.state;
  }
  // the same seed draws the same day
  assert.deepEqual(stretch(0.9, SPAN, rng(11)).line, stretch(0.9, SPAN, rng(11)).line);
});

test('queueing: half busy is mostly an empty window, 90% is not', () => {
  const idle = (u) => { const { line } = stretch(u, 100000, rng(7)); return line.filter((n) => n === 0).length / line.length; };
  near(idle(0.5), 0.5, 0.02);
  near(idle(0.9), 0.1, 0.02);
});

test('backward induction: Race to 30 worked back from the end, as on the card', () => {
  // the card's stops: 27, 24, 21, 18 … back to 3; ten of them, each a multiple of 3
  assert.deepEqual(induction.stops(), [3, 6, 9, 12, 15, 18, 21, 24, 27, 30]);
  const win = induction.winning();
  assert.equal(win[27], true);
  assert.equal(win[28], false);
  assert.equal(win[29], false);
  // at the start the first to count can only reach 1 or 2: the second to count wins
  assert.equal(win[0], true);
  // "if they count some numbers, you count 3 minus that many"
  assert.equal(induction.best(1), 2);
  assert.equal(induction.best(2), 1);
  assert.equal(induction.best(28), 2);
  assert.equal(induction.best(29), 1);
  // no stop within reach: the demo's page counts one
  assert.equal(induction.best(0), 1);
  assert.equal(induction.best(27), 1);
  // trying forward: "more than 1.3 million" ways to count from 0 to 30
  assert.equal(induction.ways(), 1346269);
  assert.equal(induction.ways(3), 3);
});

test('backward induction: whoever counts first against the page loses; letting it start wins', () => {
  // every fixed habit and a mixed one, reader first: the page always says 30, and is on a multiple of 3 after each turn
  for (const you of [() => 1, () => 2, (n) => (n % 2) + 1, (n) => ((n * 7) % 5 < 2 ? 1 : 2)]) {
    const g = induction.play('you', you);
    assert.equal(g.winner, 'page');
    assert.equal(g.moves.at(-1).to, 30);
    for (const m of g.moves) if (m.who === 'page') assert.equal(m.to % 3, 0);
  }
  // page first, reader plays the card's rule: reader wins, stopping on 3, 6 … 30
  const g = induction.play('page', (n) => induction.best(n));
  assert.equal(g.winner, 'you');
  assert.deepEqual(g.moves.filter((m) => m.who === 'you').map((m) => m.to), [3, 6, 9, 12, 15, 18, 21, 24, 27, 30]);
  // one slip is enough: the reader counts 1 from 1 (to 2) and the page takes the stops from there
  const slip = induction.play('page', (n) => (n === 1 ? 1 : induction.best(n)));
  assert.equal(slip.winner, 'page');
  // moves never count more than two numbers nor pass 30
  for (const m of slip.moves) assert.ok(m.to - m.from >= 1 && m.to - m.from <= 2 && m.to <= 30);
});

test('schelling-segregation: the card\'s board (30×30, half and half, nine in ten occupied) and its eight-neighbour rule', () => {
  assert.equal(schelling.SIDE, 30);
  assert.deepEqual(schelling.THRESHOLDS, [0, 20, 30, 60, 70]);
  const cells = schelling.board(schelling.SIDE, schelling.FULL, rng(11));
  assert.equal(cells.length, 900);
  assert.equal(cells.filter((v) => v === 1).length, 405);
  assert.equal(cells.filter((v) => v === 2).length, 405);
  // a 3×3 block: the middle household has 2 of its own kind among 6 neighbours (two squares are empty)
  const small = [1, 2, 2, 0, 1, 2, 1, 0, 2];
  assert.deepEqual(schelling.around(small, 3, 4, 1), { like: 2, all: 6 });
  assert.deepEqual(schelling.around(small, 3, 0, 1), { like: 1, all: 2 });
  assert.equal(schelling.content({ like: 2, all: 6 }, 30), true); // a third is enough for 30%
  assert.equal(schelling.content({ like: 2, all: 7 }, 30), false);
  assert.equal(schelling.content({ like: 3, all: 10 }, 30), true); // exactly on the threshold counts as satisfied
  assert.equal(schelling.content({ like: 0, all: 0 }, 70), true);
});

test('schelling-segregation: moves keep every household, and the end states match the card\'s figures', () => {
  const end = (percent, seed) => {
    const rand = rng(seed);
    const cells = schelling.board(schelling.SIDE, schelling.FULL, rand);
    const before = schelling.likeShare(cells, schelling.SIDE);
    schelling.settle(cells, schelling.SIDE, percent, rand);
    assert.equal(cells.filter((v) => v === 1).length, 405);
    assert.equal(cells.filter((v) => v === 2).length, 405);
    return { before, after: schelling.likeShare(cells, schelling.SIDE), sad: schelling.unhappy(cells, schelling.SIDE, percent).length };
  };
  const mean = (percent, pick) => [7, 8, 9, 10, 11].reduce((sum, seed) => sum + end(percent, seed)[pick], 0) / 5;
  const near = (got, want, tol) => assert.ok(Math.abs(got - want) <= tol, `${got} is not within ${tol} of ${want}`);
  near(mean(0, 'after'), 0.5, 0.02); // threshold zero: nobody moves, about half, which is random mixing
  assert.equal(end(0, 11).before, end(0, 11).after);
  near(mean(20, 'after'), 0.57, 0.03); // 两成 → 约五成七
  near(mean(30, 'after'), 0.75, 0.03); // 三成 → 约七成五
  near(mean(60, 'after'), 0.96, 0.03); // 六成 → 约九成六
  near(mean(70, 'after'), 0.54, 0.03); // 七成 → 约五成四, stuck near random mixing
  const stuck = mean(70, 'sad');
  assert.ok(stuck >= 500 && stuck <= 650, `${stuck} households left unhappy at 70%`); // 五六百户
  // the default view: seed 11 at 30% starts at about half and ends with nobody unhappy at about three quarters
  const first = end(30, 11);
  near(first.before, 0.5, 0.02);
  near(first.after, 0.75, 0.02);
  assert.equal(first.sad, 0);
});

test('path dependence: two untrodden routes are a coin flip, and each walker makes their route likelier', () => {
  assert.equal(path.chanceLeft(0, 0), 0.5);
  assert.equal(path.chanceLeft(7, 7), 0.5);
  assert.ok(path.chanceLeft(1, 0) > 0.5 && path.chanceLeft(0, 1) < 0.5);
  assert.ok(Math.abs(path.chanceLeft(4, 9) + path.chanceLeft(9, 4) - 1) < 1e-12, 'neither side is favoured');
  for (let k = 0; k < 50; k++) assert.ok(path.chanceLeft(k + 1, 5) > path.chanceLeft(k, 5));
  assert.ok(path.chanceLeft(100, 5) > 0.99, 'once one route is bare, hardly anyone takes the other');
});

test('path dependence: the same lawn replays the same; shares stay between 0 and 1', () => {
  assert.deepEqual(path.walk(2), path.walk(2));
  assert.equal(path.walk(2).length, path.MAX);
  for (let seed = 1; seed <= 40; seed++) {
    const sh = path.shares(path.walk(seed));
    assert.ok(sh.every((v) => v >= 0 && v <= 1));
  }
  assert.deepEqual(path.shares([true, false, true, true]), [1, 0.5, 2 / 3, 0.75]);
  assert.equal(path.leftOf([true, false, true, true], 1, 4), 2);
});

test('path dependence: identical lawns end on different sides, and the start decides more than the rest', () => {
  let leftWins = 0; let rightWins = 0; let early = 0; let late = 0;
  const N = 200;
  for (let seed = 1; seed <= N; seed++) {
    const went = path.walk(seed);
    const sh = path.shares(went);
    const last = sh[sh.length - 1];
    if (last > 0.8) leftWins += 1;
    if (last < 0.2) rightWins += 1;
    early += Math.abs(sh[29] - 0.5);
    late += Math.abs(sh[299] - sh[199]);
  }
  assert.ok(leftWins > N / 4 && rightWins > N / 4, `left ${leftWins}, right ${rightWins}`);
  assert.ok(leftWins + rightWins > 0.8 * N, 'most lawns end with one bare path');
  assert.ok(late < early / 4, 'the share moves far less between walkers 200 and 300 than in the first 30');
});

test('path dependence: the lawns the page opens with show both outcomes', () => {
  const end = (seed) => path.shares(path.walk(seed)).at(-1);
  assert.ok(end(2) > 0.8, 'the first lawn goes left, as on the card');
  assert.ok(end(5) < 0.2 && end(9) < 0.2 && end(3) > 0.8);
  assert.equal(path.leftOf(path.walk(2), 0, 10), 6, 'six of its first ten went left');
});

test('机制设计: the second-price auction gives the six cells on the card', () => {
  const o = (bid, rival) => auction.outcome(bid, rival, 'second');
  assert.equal(auction.VALUE, 100);
  assert.deepEqual(auction.RIVALS, [80, 110]);
  assert.deepEqual(o(100, 80), { win: true, pay: 80, gain: 20, tie: false });    // 照实报 100，赢下，付 80，赚 20
  assert.deepEqual(o(70, 80), { win: false, pay: 0, gain: 0, tie: false });      // 压到 70，就输给 80
  assert.equal(auction.versusTruth(70, 80, 'second'), -20);                      // 白丢这 20
  assert.deepEqual(o(120, 80), { win: true, pay: 80, gain: 20, tie: false });    // 虚报到 120，结果不变
  assert.deepEqual(o(120, 110), { win: true, pay: 110, gain: -10, tie: false }); // 别人若报 110，赢下来付 110，亏 10
  assert.equal(o(100, 110).win, false);                                          // 照实报却只是没买到
  assert.equal(o(100, 110).gain, 0);
  assert.equal(o(70, 110).gain, 0);
});
test('机制设计: paying the second-highest bid, no bid ever beats the truth', () => {
  assert.ok(auction.BIDS.includes(auction.VALUE) && auction.BIDS.includes(70) && auction.BIDS.includes(85) && auction.BIDS.includes(120));
  for (const rival of auction.BIDS) {   // every rival bid on the grid, not only the card's two
    for (const bid of auction.BIDS) {
      assert.ok(auction.gain(auction.VALUE, rival, 'second') >= auction.gain(bid, rival, 'second'), `bid ${bid} against ${rival}`);
      assert.ok(auction.versusTruth(bid, rival, 'second') <= 0);
    }
    assert.ok(auction.best(rival, 'second').bids.includes(auction.VALUE));
  }
  // the winner's payment never depends on their own bid
  assert.deepEqual(new Set(auction.BIDS.filter((b) => b > 80).map((b) => auction.outcome(b, 80, 'second').pay)), new Set([80]));
});
test('机制设计: paying your own bid, the truth earns 0 and 85 earns 15', () => {
  assert.equal(auction.gain(100, 80, 'first'), 0);
  assert.equal(auction.gain(85, 80, 'first'), 15);
  assert.equal(auction.versusTruth(85, 80, 'first'), 15);
  assert.deepEqual(auction.best(80, 'first'), { gain: 15, bids: [85] });
  assert.equal(auction.gain(70, 80, 'first'), 0);
  assert.equal(auction.outcome(80, 80, 'first').tie, true);
  assert.equal(auction.outcome(80, 80, 'first').win, false);
  // against 110 nothing wins at a profit under either rule
  for (const bid of auction.BIDS) assert.ok(auction.gain(bid, 110, 'first') <= 0);
});

test('nash equilibrium: the card’s three tables and where play stays', () => {
  const { GAMES, gain, stable, equilibria, mover, path, other } = nash;
  // badminton: both going or both backing off scores 0, either one switching alone gets the point
  assert.deepEqual(equilibria(GAMES.shuttle), [[0, 1], [1, 0]]);
  assert.equal(gain(GAMES.shuttle, 0, 0, 0), 1);
  assert.equal(gain(GAMES.shuttle, 0, 0, 1), 1);
  assert.equal(gain(GAMES.shuttle, 0, 1, 0), -1);   // you switch to backing off: the shuttle hits the floor
  assert.equal(gain(GAMES.shuttle, 0, 1, 1), -1);   // partner switches to going: you crash
  // where it lands depends on where it starts (the row player switches first when both would)
  assert.deepEqual(path(GAMES.shuttle, 0, 0), [[0, 0], [1, 0]]);
  assert.deepEqual(path(GAMES.shuttle, 1, 1), [[1, 1], [0, 1]]);
  assert.deepEqual(path(GAMES.shuttle, 0, 1), [[0, 1]]);
  // the two repair shops, checked cell by cell as on the card
  assert.deepEqual(equilibria(GAMES.shops), [[0, 0]]);
  assert.equal(gain(GAMES.shops, 0, 0, 0), 3 - 5);
  assert.equal(gain(GAMES.shops, 0, 0, 1), 4 - 5);
  assert.equal(gain(GAMES.shops, 0, 1, 1), 5 - 4);  // B goes from 4 to 5
  assert.equal(gain(GAMES.shops, 1, 0, 0), 5 - 3);  // A goes from 3 to 5
  assert.equal(gain(GAMES.shops, 1, 1, 0), 8 - 4);  // A goes from 4 to 8
  assert.equal(mover(GAMES.shops, 0, 1), 1);
  assert.equal(mover(GAMES.shops, 0, 0), null);
  for (const r of [0, 1]) for (const c of [0, 1]) assert.deepEqual(path(GAMES.shops, r, c).at(-1), [0, 0]);
  assert.deepEqual(path(GAMES.shops, 1, 1), [[1, 1], [0, 1], [0, 0]]);
  // one number changed (A earns 2, not 5, when both make house calls): the stable cell moves to (3, 6)
  assert.deepEqual(GAMES.shops2[0][0], [2, 5]);
  assert.deepEqual(equilibria(GAMES.shops2), [[1, 0]]);
  assert.deepEqual(GAMES.shops2[1][0], [3, 6]);
  assert.equal(gain(GAMES.shops2, 0, 0, 0), 3 - 2);
  assert.equal(gain(GAMES.shops2, 1, 0, 0), 2 - 3);
  assert.equal(gain(GAMES.shops2, 1, 0, 1), 4 - 6);
  for (const r of [0, 1]) for (const c of [0, 1]) assert.deepEqual(path(GAMES.shops2, r, c).at(-1), [1, 0]);
  // a path ends exactly in a stable cell, and a lone switch changes one player's move only
  for (const pay of Object.values(GAMES)) for (const r of [0, 1]) for (const c of [0, 1]) assert.ok(stable(pay, ...path(pay, r, c).at(-1)));
  assert.deepEqual(other(0, 1, 0), [1, 1]);
  assert.deepEqual(other(0, 1, 1), [0, 0]);
});

test('nash: the arrow keys walk the four cells and stop at the edges', () => {
  assert.deepEqual(nash.step(0, 0, 'ArrowRight'), [0, 1]);
  assert.deepEqual(nash.step(0, 1, 'ArrowDown'), [1, 1]);
  assert.deepEqual(nash.step(1, 1, 'ArrowLeft'), [1, 0]);
  assert.deepEqual(nash.step(1, 0, 'ArrowUp'), [0, 0]);
  assert.deepEqual(nash.step(0, 0, 'ArrowLeft'), [0, 0]);
  assert.deepEqual(nash.step(1, 1, 'ArrowDown'), [1, 1]);
  assert.equal(nash.step(0, 0, 'Enter'), null);
});

test('a handle keeps the arrow keys to itself, so the page does not also turn the card', async () => {
  const { knob } = await import('../public/sims/kit.mjs');
  const fake = () => { const on = {}; return { on, setAttribute() {}, addEventListener: (type, fn) => { on[type] = fn; } }; };
  const press = (el, key) => { const seen = { stopped: 0, prevented: 0 }; el.on.keydown({ key, preventDefault: () => { seen.prevented += 1; }, stopPropagation: () => { seen.stopped += 1; } }); return seen; };
  let value = 50;
  const el = knob(fake(), 'x', { min: 0, max: 100, step: 5, get: () => value, set: (v) => { value = v; } });
  for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown']) {
    assert.deepEqual(press(el, key), { stopped: 1, prevented: 1 }, key);
  }
  value = 50;
  press(el, 'ArrowRight');
  assert.equal(value, 55);
  // keys the handle has no use for go on to the page untouched
  for (const key of ['r', 'Tab', 'Enter', 'Escape']) assert.deepEqual(press(el, key), { stopped: 0, prevented: 0 }, key);
});

test('berkson: among all hundred the two are unrelated, and the card’s filter makes a link', () => {
  assert.equal(berkson.EACH * berkson.KINDS.length, 100);
  const all = berkson.shares(berkson.ALL);
  assert.equal(all.met, 100);
  assert.deepEqual([all.looks.nice, all.looks.all, all.looks.share], [25, 50, 0.5]);
  assert.deepEqual([all.plain.nice, all.plain.all, all.plain.share], [25, 50, 0.5]);
  assert.equal(berkson.verdict(berkson.ALL), 'same');
  // the card: of the 75 you meet, half of the 50 good-looking are easygoing, all 25 of the others are
  const bar = berkson.shares(berkson.BAR);
  assert.equal(bar.met, 75);
  assert.deepEqual([bar.looks.nice, bar.looks.all, bar.looks.share], [25, 50, 0.5]);
  assert.deepEqual([bar.plain.nice, bar.plain.all, bar.plain.share], [25, 25, 1]);
  assert.equal(berkson.verdict(berkson.BAR), 'harder');
  assert.equal(berkson.preset(berkson.BAR), 'bar');
  assert.equal(berkson.preset(['neither', 'nice', 'looks', 'both']), 'all');
  assert.equal(berkson.preset(['both']), null);
});

test('berkson: which missing box makes which link', () => {
  const without = (k) => berkson.KINDS.filter((v) => v !== k);
  assert.equal(berkson.verdict(without('neither')), 'harder');
  assert.equal(berkson.verdict(without('both')), 'harder');     // 0% against 50%
  assert.equal(berkson.verdict(without('looks')), 'easier');    // 100% against 50%
  assert.equal(berkson.verdict(without('nice')), 'easier');     // 50% against 0%
  // a whole row or a whole column missing: nothing to compare, or no link
  assert.equal(berkson.verdict(['both', 'looks']), null);
  assert.equal(berkson.verdict(['both', 'nice']), 'same');
  assert.equal(berkson.verdict([]), null);
  assert.equal(berkson.shares([]).met, 0);
  for (let m = 0; m < 16; m++) {
    const seen = berkson.KINDS.filter((_, n) => m & (1 << n));
    const v = berkson.shares(seen);
    assert.equal(v.met, seen.length * 25);
    for (const g of [v.looks, v.plain]) assert.ok(g.share == null || (g.share >= 0 && g.share <= 1));
  }
});

test('price discrimination: one price takes 200 at best, the card’s two single prices', () => {
  assert.deepEqual(pricing.BUYERS.map((b) => b.most), [100, 100, 30]);
  assert.equal(pricing.worth(), 230);
  const dear = pricing.single(100);
  assert.deepEqual([dear.total, dear.out, dear.left], [200, 1, 30]);
  const cheap = pricing.single(30);
  assert.deepEqual([cheap.total, cheap.out], [90, 0]);
  assert.deepEqual(pricing.bestSingle(), { price: 100, total: 200 });
  for (let p = pricing.MIN; p <= pricing.MAX; p += pricing.STEP) assert.ok(pricing.single(p).total <= 200, `${p}`);
  assert.equal(pricing.single(110).total, 0);
});

test('price discrimination: two tiers take 230, and each friend through the student door costs 70', () => {
  const kept = pricing.tiers();
  assert.deepEqual(kept.paid, [100, 100, 30]);
  assert.deepEqual([kept.total, kept.out, kept.left], [230, 0, 0]);
  assert.equal(pricing.tiers(100, 30, 1).total, 160);
  assert.deepEqual(pricing.tiers(100, 30, 1).door, ['posing', 'full', 'low']);
  assert.equal(pricing.tiers(100, 30, 2).total, 90);
  assert.equal(pricing.tiers(100, 30, 0).total - pricing.tiers(100, 30, 1).total, 70);
  assert.ok(pricing.tiers(100, 30, 1).total < pricing.bestSingle().total);          // worse than one price of 100
  assert.equal(pricing.tiers(100, 30, 2).total, pricing.single(30).total);          // down to one price of 30
});

test('price discrimination: no pair of prices on the scale beats the card’s 100 and 30', () => {
  for (let f = pricing.MIN; f <= pricing.MAX; f += pricing.STEP) {
    for (let l = pricing.MIN; l <= pricing.MAX; l += pricing.STEP) {
      for (const k of [0, 1, 2]) {
        const r = pricing.tiers(f, l, k);
        assert.ok(r.total <= 230, `${f} ${l} ${k}`);
        if (r.total === 230) assert.deepEqual([f, l, k], [100, 30, 0]);
        assert.equal(r.total + r.left, 230);
      }
    }
  }
  assert.equal(pricing.tiers(100, 40, 0).total, 200);   // a student price above 30 loses the student
  assert.equal(pricing.tiers(110, 30, 0).total, 30);    // a full price above 100 loses both friends
  assert.equal(pricing.tiers(20, 30, 0).total, 60);     // whoever may use both doors takes the cheaper
});

test('supply and demand: the stall’s schedules are the card’s table', () => {
  // 8 yuan: 140 wanted, 100 made, 40 short; 10: 120 and 120; 12: 100 wanted, 140 made, 40 left
  assert.deepEqual(supply.night(8), { want: 140, make: 100, sold: 100, short: 40, left: 0 });
  assert.deepEqual(supply.night(10), { want: 120, make: 120, sold: 120, short: 0, left: 0 });
  assert.deepEqual(supply.night(12), { want: 100, make: 140, sold: 100, short: 0, left: 40 });
  assert.equal(supply.START, 8);
  // the same lines as the card's own figure: 220 − 10x + a and 10x − 10c + 20
  for (let p = supply.LO; p <= supply.HI; p++) {
    assert.equal(supply.want(p, 40), 220 - 10 * p + 40);
    assert.equal(supply.make(p, 4), 10 * p - 40 + 20);
  }
});

test('supply and demand: a queue pushes the sign up, leftovers pull it down, and it rests where the card says', () => {
  assert.equal(supply.next(8), 9);
  assert.equal(supply.next(12), 11);
  assert.equal(supply.next(10), 10);
  assert.deepEqual(supply.walk(8), [8, 9, 10]);
  assert.deepEqual(supply.walk(14), [14, 13, 12, 11, 10]);
  for (let p = supply.LO; p <= supply.HI; p++) {
    assert.equal(supply.walk(p).pop(), 10, `as usual from ${p}`);
    assert.equal(supply.walk(p, supply.CASES.school).pop(), 12, `school from ${p}`);
    assert.equal(supply.walk(p, supply.CASES.sheets).pop(), 12, `sheets from ${p}`);
  }
});

test('supply and demand: both shocks end at 12 yuan, one selling 140 and the other 100', () => {
  // 40 more customers: at 12 yuan 140 wanted, exactly what the stall will make
  assert.deepEqual(supply.night(12, supply.CASES.school), { want: 140, make: 140, sold: 140, short: 0, left: 0 });
  // each serving costs 4 yuan more: it takes 12 yuan to make the original 100, and customers buy exactly 100
  assert.deepEqual(supply.night(12, supply.CASES.sheets), { want: 100, make: 100, sold: 100, short: 0, left: 0 });
  // at the old 10 yuan both leave people without
  assert.equal(supply.night(10, supply.CASES.school).short, 40);
  assert.equal(supply.night(10, supply.CASES.sheets).short, 40);
  // nothing is ever both short and left over, and what sells is the smaller side
  for (const c of Object.values(supply.CASES)) for (let p = supply.LO; p <= supply.HI; p++) {
    const n = supply.night(p, c);
    assert.ok(n.short === 0 || n.left === 0);
    assert.equal(n.sold + n.short, n.want);
    assert.equal(n.sold + n.left, n.make);
  }
});

test('large numbers: the card’s shooter, game and season', () => {
  assert.equal(large.RATE, 0.7);
  assert.equal(large.GAME, 4);
  assert.equal(large.SEASON, 600);
  // the card's formula: a fair coin is off by about five points after 100 tosses and half a point after 10,000
  assert.ok(Math.abs(large.typical(100, 0.5) - 0.05) < 1e-12);
  assert.ok(Math.abs(large.typical(10000, 0.5) - 0.005) < 1e-12);
  // four times the tries halve the error
  assert.ok(Math.abs(large.typical(400) * 2 - large.typical(100)) < 1e-12);
  // a 1% event over 100 tries swings by about a point, over 10,000 by a tenth of one
  assert.ok(Math.abs(large.typical(100, 0.01) - 0.01) < 0.0006);
  assert.ok(Math.abs(large.typical(10000, 0.01) - 0.001) < 0.00006);
});

test('large numbers: the first shooter opens one of four and ends the season within a few points of 70%', () => {
  const list = large.throws(large.SEED);
  assert.equal(list.length, 600);
  assert.ok(list.every((v) => v === 0 || v === 1));
  assert.deepEqual(large.throws(large.SEED), list);
  const makes = large.made(list);
  const run = large.shares(list);
  assert.equal(makes[3], 1);                 // the card's game: one of four, 25%
  assert.equal(run[3], 0.25);
  assert.equal(makes[599], 410);
  assert.ok(Math.abs(run[599] - 0.7) < 0.03);
  // the share closes in while the count drifts further from 70% of the throws: nothing is paid back
  assert.ok(Math.abs(run[599] - 0.7) < Math.abs(run[99] - 0.7) && Math.abs(run[99] - 0.7) < Math.abs(run[3] - 0.7));
  assert.ok(Math.abs(large.gap(makes[599], 600)) > Math.abs(large.gap(makes[3], 4)));
  assert.ok(Math.abs(large.gap(makes[599], 600) + 10) < 1e-9);
  assert.equal(large.gap(7, 10), 0);
});

test('large numbers: over many shooters the early shares scatter and the season’s do not', () => {
  const seeds = Array.from({ length: 200 }, (_, k) => 1000 + k);
  const at = (n) => seeds.map((seed) => large.shares(large.throws(seed))[n - 1]);
  const spread = (list) => { const m = list.reduce((a, b) => a + b, 0) / list.length; return Math.sqrt(list.reduce((a, b) => a + (b - m) ** 2, 0) / list.length); };
  for (const n of [10, 100, 600]) assert.ok(Math.abs(spread(at(n)) - large.typical(n)) < 0.3 * large.typical(n), `${n}`);
  assert.ok(at(4).some((v) => v <= 0.25) && at(4).some((v) => v === 1));
  assert.ok(at(600).every((v) => Math.abs(v - 0.7) < 0.07));
  for (const seed of large.OTHERS) assert.ok(Math.abs(large.shares(large.throws(seed))[599] - 0.7) < 0.06);
});

test('local optimum: the ground is the card’s 30-metre mound, 20-metre dip and 80-metre mountain', () => {
  assert.equal(Math.round(hill.height(hill.MOUND)), 30);
  assert.equal(Math.round(hill.height(hill.MOUNTAIN)), 80);
  assert.equal(Math.round(hill.dip()), 20);
  // nowhere is higher than the mountain top, and the mound is a top of its own
  for (let k = 0; k <= hill.LAST; k++) assert.ok(hill.height(k) <= hill.height(hill.MOUNTAIN), `${k}`);
  assert.ok(hill.height(hill.MOUND - 1) < hill.height(hill.MOUND) && hill.height(hill.MOUND + 1) < hill.height(hill.MOUND));
});

test('local optimum: stepping only uphill stops on the mound; past the valley it reaches the mountain', () => {
  assert.deepEqual(hill.greedy(0), [0, 1, 2, 3]);
  assert.equal(hill.stops(0), hill.MOUND);
  assert.equal(hill.uphill(hill.MOUND), null);
  assert.equal(hill.uphill(hill.MOUNTAIN), null);
  // every step of an uphill walk is higher than the last
  for (let start = 0; start <= hill.LAST; start++) {
    const path = hill.greedy(start);
    for (let i = 1; i < path.length; i++) assert.ok(hill.height(path[i]) > hill.height(path[i - 1]), `${start}`);
    assert.ok([hill.MOUND, hill.MOUNTAIN].includes(path.at(-1)), `${start} ends on a top`);
  }
  // which top you reach depends on where you set out: the mound from this side of the valley, the mountain from the other
  assert.equal(hill.stops(8), hill.MOUND);
  assert.equal(hill.stops(11), hill.MOUNTAIN);
  assert.equal(hill.stops(hill.LAST), hill.MOUNTAIN);
  // the way from the mound to the mountain goes down before it goes up
  assert.ok(hill.height(hill.MOUND + 1) < hill.height(hill.MOUND));
  assert.equal(Math.round(hill.dip(hill.MOUNTAIN, hill.MOUND)), 70);
});

test('kelly: the fastest share and the card’s sums', () => {
  const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
  // win rate minus loss rate; the card's other games
  near(kelly.kelly(0.6), 0.2, 1e-9);
  near(kelly.kelly(0.55), 0.1, 1e-9);
  near(kelly.kelly(0.4, 4), 0.25, 1e-9);
  near(kelly.kelly(0.5, 3), 1 / 3, 1e-9);
  near(kelly.kelly(0.95, 0.1), 0.45, 1e-9);
  // ten rounds, six wins: 1000 becomes about 1162 at a tenth and about 712 at half
  assert.equal(Math.round(1000 * kelly.after(0.1, 6, 10)), 1162);
  assert.equal(Math.round(1000 * kelly.after(0.5, 6, 10)), 712);
  // a hundred rounds, sixty wins at 40%: about 0.78; fifty-five wins: 0.99 at 20%, 1.65 at 10%
  near(kelly.after(0.4, 60), 0.78, 0.005);
  near(kelly.after(0.2, 55), 0.99, 0.005);
  near(kelly.after(0.1, 55), 1.65, 0.005);
  // 20% grows fastest of the shares on offer, 40% shrinks, and nothing between beats 20%
  for (const f of kelly.STAKES) assert.ok(kelly.growth(f) <= kelly.growth(0.2), `${f}`);
  for (let f = 0.01; f < 1; f += 0.01) assert.ok(kelly.growth(f) <= kelly.growth(0.2) + 1e-12, `${f}`);
  assert.ok(kelly.growth(0.4) < 1 && kelly.growth(0.2) > 1);
  near(kelly.growth(0.2) ** 100, kelly.after(0.2, 60), 1e-9);
});

test('kelly: a hundred real flips each, the same luck at every stake', () => {
  const luck = kelly.luckOf(3);
  assert.equal(luck.length, kelly.ROUNDS);
  assert.deepEqual(luck, kelly.luckOf(3));
  assert.notDeepEqual(luck, kelly.luckOf(4));
  // the path ends where the count of wins says, whatever the order
  for (const f of [0.1, 0.2, 0.4, 0.5]) {
    const path = kelly.run(f, luck);
    assert.equal(path.length, kelly.ROUNDS + 1);
    assert.equal(path[0], 1);
    assert.ok(Math.abs(path[kelly.ROUNDS] / kelly.after(f, kelly.wins(luck)) - 1) < 1e-9);
  }
  // all in: gone at the first tails and never back
  const all = kelly.run(1, luck);
  const first = luck.indexOf(false);
  assert.ok(first >= 0);
  assert.equal(all[first], 2 ** first);
  assert.ok(all.slice(first + 1).every((v) => v === 0));
  // the coin is the card's: about 60 heads in a hundred over many gamblers
  const many = Array.from({ length: 400 }, (_, k) => kelly.luckOf(k));
  const heads = many.reduce((t, l) => t + kelly.wins(l), 0) / 400;
  assert.ok(Math.abs(heads - 60) < 1, `${heads}`);
  // at 20% most end above where they started and the middle one is well up; at 40% most end below
  const ends = (f) => many.map((l) => kelly.run(f, l)[kelly.ROUNDS]);
  const above = (f) => ends(f).filter((v) => v > 1).length / 400;
  assert.ok(above(0.2) > 0.75, `${above(0.2)}`);
  assert.ok(kelly.median(ends(0.2)) > 3);
  assert.ok(above(0.4) < 0.5, `${above(0.4)}`);
  assert.ok(kelly.median(ends(0.4)) < 1);
  assert.ok(above(0.5) < 0.3 && above(1) === 0);
  // the gamblers on the opening screen at 20%: most are up
  const open = Array.from({ length: kelly.OPEN }, (_, k) => kelly.run(0.2, kelly.luckOf(k))[kelly.ROUNDS]);
  assert.ok(open.filter((v) => v > 1).length > kelly.OPEN / 2);
  assert.equal(kelly.median([3, 1, 2]), 2);
  assert.equal(kelly.median([4, 1, 2, 3]), 2.5);
});

test('hotelling: the card’s beach — half each at the quarters, 100 m toward the rival gains 50 m, the walk doubles', () => {
  const { share, walk, START, LENGTH } = hotelling;
  assert.deepEqual(START, [250, 750]);
  assert.equal(LENGTH, 1000);
  assert.equal(share(250, 750), 0.5);
  assert.equal(share(750, 250), 0.5);
  assert.equal(walk(250, 750), 125);
  // A moves 100 m toward the middle: the halfway point moves 50 m, and those 50 m of beach change hands
  assert.equal(share(350, 750) * LENGTH, 550);
  assert.equal(share(750, 350) * LENGTH, 450);
  // back to back in the middle: half each again, twice the walk
  assert.equal(share(500, 500), 0.5);
  assert.equal(walk(500, 500), 250);
  // the two shares always make the whole beach, whichever side A is on
  for (let a = 0; a <= 1000; a += 50) for (let b = 0; b <= 1000; b += 50) assert.ok(Math.abs(share(a, b) + share(b, a) - 1) < 1e-12, `${a} ${b}`);
  // with the rival in the middle, retreating to one side only keeps a short stretch
  assert.ok(share(100, 500) < share(450, 500));
});

test('hotelling: a step toward the rival always pays until they touch, and both end in the middle', () => {
  const { reply, share, settle, REACH, GRID } = hotelling;
  assert.equal(reply(750, 250), 650);                 // B’s first answer: as far toward A as it reaches
  assert.equal(share(650, 250), 0.55);
  assert.equal(reply(500, 500), 500);                 // together in the middle, a step aside hands beach to the other
  assert.equal(reply(350, 300), 350);                 // already beside A on the long side: stays
  assert.equal(reply(250, 300), 350);                 // on the short side: hops over to the long one
  for (let a = 0; a <= 1000; a += GRID) for (let b = 0; b <= 1000; b += GRID) {
    const to = reply(b, a);
    assert.ok(Math.abs(to - b) <= REACH && to >= 0 && to <= 1000, `${a} ${b}`);
    assert.ok(share(to, a) >= share(b, a), `${a} ${b}`);
    assert.equal(to === b || share(to, a) > share(b, a), true, `${a} ${b}`);
  }
  const path = settle();
  assert.deepEqual(path[0], [250, 750]);
  assert.deepEqual(path.at(-1), [500, 500]);
  // wherever they start, taking turns ends with both in the middle
  for (const [a, b] of [[0, 1000], [100, 300], [900, 50], [500, 0]]) assert.deepEqual(settle(a, b).at(-1), [500, 500], `${a} ${b}`);
});

test('time delays: filling the gap you see gives the card’s weeks, with orders swinging between 0 and 16', () => {
  assert.deepEqual(delay.start(), { week: 1, stock: 8, next: 4 });
  const run = delay.play(delay.byGap);
  // the card: week 1 stock 8 order 12; week 2 stock 4 order 16; week 3 stock 8 order 12; week 4 stock 16 order 4; week 5 stock 20 order 0
  assert.deepEqual(run.slice(0, 5).map((r) => [r.stock, r.order]), [[8, 12], [4, 16], [8, 12], [16, 4], [20, 0]]);
  assert.equal(run.length, delay.WEEKS);
  assert.equal(run[11].order, null);
  const s = delay.swing(run);
  assert.deepEqual(s.order, [0, 16]);
  assert.deepEqual(s.stock, [4, 20]);       // the card's chart reads a peak of 20
  // six weeks a round
  for (let k = 0; k + 6 < 11; k++) assert.equal(run[k].order, run[k + 6].order);
});

test('time delays: counting what is on the way orders 16 once, then 8, and the stock stops at 12', () => {
  const run = delay.play(delay.byTransit);
  assert.deepEqual(run.filter((r) => r.order != null).map((r) => r.order), [16, ...Array(10).fill(8)]);
  assert.deepEqual(run.map((r) => r.stock), [8, 4, ...Array(10).fill(12)]);
});

test('time delays: an order arrives two weeks on, and an empty shelf sells only what it has', () => {
  let st = delay.step(delay.start(), 10);            // week 2: the old 4 arrive, 8 sold
  assert.deepEqual(st, { week: 2, stock: 4, next: 10, sold: 8 });
  st = delay.step(st, 0);                            // week 3: the 10 ordered in week 1 arrive
  assert.deepEqual(st, { week: 3, stock: 6, next: 0, sold: 8 });
  st = delay.step(st, 0);                            // week 4: nothing arrives, only 6 to sell
  assert.deepEqual(st, { week: 4, stock: 0, next: 0, sold: 6 });
  assert.equal(delay.byGap({ stock: 40, next: 0 }), 0);
  assert.deepEqual(delay.span([]), null);
});

test('explore-exploit: the card’s numbers for one try', () => {
  assert.equal(explore.COST, 10);
  assert.equal(explore.CHANCE, 0.2);
  assert.equal(explore.GAIN, 1);
  assert.equal(explore.expectedGain(100), 20);   // 剩 100 顿，期望多得 20 元
  assert.equal(explore.expectedGain(30), 6);     // 剩 30 顿只多得 6 元
  assert.equal(explore.breakEven(), 50);         // 打平：10 / 0.2 = 50 顿
  assert.ok(explore.net(100) > 0 && explore.net(30) < 0);
  assert.equal(explore.net(50), 0);
  assert.deepEqual(explore.MEALS, [100, 30]);
});

test('explore-exploit: the rule tries early and stops at break-even', () => {
  const long = explore.rule(100);
  assert.equal(long.length, 100);
  assert.equal(long.filter(Boolean).length, 49);          // meals 1 to 49 leave more than 50 after them
  assert.ok(long.slice(0, 49).every(Boolean) && long.slice(49).every((t) => !t));
  assert.ok(explore.rule(30).every((t) => !t));           // 30 meals: never worth a try
});

test('explore-exploit: a round is counted against always going to the favorite', () => {
  const never = explore.play(new Array(100).fill(false), explore.luck(1, 100));
  assert.equal(never.total, 0);
  // one find at the first meal: −10, then +1 at each of the 99 meals after
  const first = explore.play([true, ...new Array(99).fill(false)], [true, ...new Array(99).fill(false)]);
  assert.equal(first.total, 89);
  assert.deepEqual(first.kinds.slice(0, 2), ['find', 'old']);
  // the same find at the last meal is wasted: only the cost is left
  const last = explore.play([...new Array(99).fill(false), true], new Array(100).fill(true));
  assert.equal(last.total, -10);
  // a dud costs 10 and changes nothing after
  const dud = explore.play([true, false, false], [false, true, true]);
  assert.deepEqual(dud.totals, [-10, -10, -10]);
  // finds stack
  assert.deepEqual(explore.play([true, true, false, false], [true, true, false, false]).totals, [-10, -19, -17, -15]);
});

test('explore-exploit: same seed, same luck; the rule pays on average over 100 meals and trying late does not', () => {
  assert.deepEqual(explore.luck(7, 100), explore.luck(7, 100));
  let ruleSum = 0; let lateSum = 0; let finds = 0;
  const late = [...new Array(80).fill(false), ...new Array(20).fill(true)];
  for (let seed = 1; seed <= 400; seed++) {
    const lucky = explore.luck(seed, 100);
    finds += lucky.filter(Boolean).length;
    ruleSum += explore.play(explore.rule(100), lucky).total;
    lateSum += explore.play(late, lucky).total;
  }
  assert.ok(Math.abs(finds / 40000 - 0.2) < 0.01);
  // expected: the sum over meals 1..49 of 0.2 × (meals after) − 10 = 245
  assert.ok(Math.abs(ruleSum / 400 - 245) < 30, `${ruleSum / 400}`);
  assert.ok(lateSum / 400 < -100);
  // the opening round shown on the page
  const open = explore.play(explore.rule(100), explore.luck(explore.SEED, 100));
  assert.ok(open.total > 0);
});

test('critical mass: the averaged chain gives the card’s 80, 64 and 120, 144, and 500 in all at 0.8', () => {
  assert.deepEqual(critical.RATES, [0.8, 1, 1.2]);
  assert.equal(Math.round(critical.expected(critical.START, 0.8, 1)), 80);
  assert.equal(Math.round(critical.expected(critical.START, 0.8, 2)), 64);
  assert.equal(Math.round(critical.expected(critical.START, 1.2, 1)), 120);
  assert.equal(Math.round(critical.expected(critical.START, 1.2, 2)), 144);
  assert.equal(critical.expected(critical.START, 1, 10), 100);
  assert.equal(Math.round(critical.total(100, 0.8)), 500);
  assert.equal(Math.round(critical.total(50, 0.9)), 500);
});

test('critical mass: one person tells nobody, one or two, and the average is the chosen number', () => {
  for (const r of critical.RATES) {
    const rand = critical.rng(3);
    let sum = 0;
    const N = 20000;
    for (let k = 0; k < N; k++) {
      const n = critical.forwards(rand, r);
      assert.ok(n >= 0 && n <= critical.FRIENDS && Number.isInteger(n));
      sum += n;
    }
    assert.ok(Math.abs(sum / N - r) < 0.03, `${r}: ${sum / N}`);
  }
});

test('critical mass: below 1 every message dies; above 1 a real share takes off, as the sum says', () => {
  const run = (r, n, seed) => { const rand = critical.rng(seed); return Array.from({ length: n }, () => critical.message(rand, r)); };
  const low = critical.tally(run(0.8, 3000, 5));
  assert.equal(low.off, 0);
  assert.equal(low.died, 3000);
  assert.equal(critical.dieOut(0.8), 1);
  assert.equal(critical.dieOut(1), 1);
  assert.ok(Math.abs(critical.dieOut(1.2) - 4 / 9) < 1e-12);
  const high = critical.tally(run(1.2, 3000, 5));
  assert.equal(high.died + high.off, 3000);
  assert.ok(Math.abs(high.died / 3000 - critical.dieOut(1.2)) < 0.04, `${high.died}`);
  assert.ok(high.off / 3000 > 0.5);
  // a message is a list of rounds from one person; it ends on its last non-empty round or on the round that reached the cap
  for (const m of run(1.2, 300, 9)) {
    assert.equal(m.rounds[0], 1);
    assert.ok(m.rounds.every((n) => n > 0));
    assert.equal(m.off, m.rounds[m.rounds.length - 1] >= critical.CAP);
    assert.ok(m.rounds.slice(0, -1).every((n) => n < critical.CAP));
  }
  // the same seed gives the same messages
  assert.deepEqual(run(1.2, 20, 11), run(1.2, 20, 11));
});

test('critical mass: across many messages, rounds 1 and 2 come out at the card’s averages per hundred', () => {
  for (const [r, a, b] of [[0.8, 80, 64], [1.2, 120, 144]]) {
    const rand = critical.rng(21);
    const N = 20000;
    const t = critical.tally(Array.from({ length: N }, () => critical.message(rand, r)));
    assert.ok(Math.abs((t.round1 / N) * 100 - a) < 3, `${r}: ${(t.round1 / N) * 100}`);
    assert.ok(Math.abs((t.round2 / N) * 100 - b) < 5, `${r}: ${(t.round2 / N) * 100}`);
  }
});

test('critical mass: a long message is drawn as its first and last rounds with the middle counted', () => {
  const short = [1, 2, 1, 1];
  assert.deepEqual(critical.fold(short), short.map((n) => ({ n })));
  const long = [1, 2, 3, 2, 1, 1, ...Array.from({ length: 300 }, (_, i) => 1 + (i % 4)), 2, 1, 1, 1, 1, 1];
  const rows = critical.fold(long);
  assert.equal(rows.length, critical.ROWS);
  assert.deepEqual(rows.slice(0, critical.EDGE).map((x) => x.n), long.slice(0, critical.EDGE));
  assert.deepEqual(rows[critical.EDGE], { skip: 300, lo: 1, hi: 4 });
  assert.deepEqual(rows.slice(-critical.EDGE).map((x) => x.n), long.slice(-critical.EDGE));
  // every round is either drawn or counted in the middle
  assert.equal(rows.reduce((a, x) => a + (x.skip ?? 1), 0), long.length);
});
