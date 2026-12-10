// 赢家诅咒: the card's lot worth 100 (万). Each bidder's estimate is off by up to 20 either way, at random, and fair on
// average; each bids what they estimate, and the highest takes it. The estimates average out to 100; the winning ones
// don't, and the more bidders, the further off the winner.
import { h, s, stage, chips, button, live, rng, tween, put } from './kit.mjs';

export const VALUE = 100;
export const SPREAD = 20;

// One auction with n bidders: every estimate, and the winner's.
export function auction(n, rand, spread = SPREAD) {
  const bids = Array.from({ length: n }, () => VALUE + (2 * rand() - 1) * spread);
  return { bids, win: Math.max(...bids) };
}
// On average the highest of n estimates spread evenly over ±w is w(n−1)/(n+1) above the value (the card's 12 and 16).
export const expectedOverpay = (n, spread = SPREAD) => (spread * (n - 1)) / (n + 1);

const W = {
  zh: { many: '几家竞标', one: '拍一次', fifty: '拍 50 次', truth: '真值 100', times: (n) => `拍了 ${n} 次`, est: '所有估价平均', win: '赢家平均出价',
    over: (v) => `多付 ${v}`, label: '一条数轴：每个点是一家的估价，竖线是真值', say: (n, e, w) => `拍了 ${n} 次，所有估价平均 ${e}，赢家平均出价 ${w}` },
  en: { many: 'Bidders', one: 'Auction once', fifty: '50 auctions', truth: 'true value 100', times: (n) => `${n} auction${n === 1 ? '' : 's'}`, est: 'All estimates, average', win: 'Winning bids, average',
    over: (v) => `overpays ${v}`, label: 'A number line: each dot one bidder’s estimate; the line is the true value', say: (n, e, w) => `${n} auctions: estimates average ${e}, winning bids average ${w}` },
};
const one = (v) => v.toFixed(1);

export function mount(root, lang) {
  const w = W[lang];
  let n = 4;
  const rand = rng(5);
  let past = [];          // winning bids
  let sum = 0; let count = 0; // all estimates
  let stop = () => {};
  const LO = 76; const HI = 124; const X0 = 12; const X1 = 348;
  const x = (v) => X0 + ((X1 - X0) * (v - LO)) / (HI - LO);
  const LINE = 70; const HY = 196;
  const svg = stage(360, 214, w.label);
  const now = s('g');
  const cloud = s('g');
  const meanMark = s('g');
  svg.append(
    s('line', { x1: X0, x2: X1, y1: LINE, y2: LINE, class: 'k-rule', 'stroke-width': 2 }),
    ...[80, 90, 100, 110, 120].map((v) => s('text', { x: x(v), y: LINE + 16, class: 'mid t-mut', text: String(v) })),
    s('line', { x1: x(VALUE), x2: x(VALUE), y1: 26, y2: LINE + 4, class: 'k-ink thin dash' }),
    s('line', { x1: x(VALUE), x2: x(VALUE), y1: LINE + 22, y2: HY + 4, class: 'k-ink thin dash' }),
    s('text', { x: x(VALUE), y: 18, class: 'mid', text: w.truth }),
    s('line', { x1: X0, x2: X1, y1: HY, y2: HY, class: 'k-rule' }),
    cloud, meanMark, now,
  );

  const read = h('div', { class: 'rd' });
  const say = live();
  const many = chips(w.many, [[2, '2'], [4, '4'], [9, '9'], [20, '20']], n, (v) => { n = v; past = []; sum = 0; count = 0; run(1, true); });
  const once = button(w.one, () => run(1), 'go');
  const fifty = button(w.fifty, () => run(50));
  root.append(svg, h('div', { class: 'sc' }, once, fifty, many), read, say);

  // still: put the dots straight on the line, for the opening state
  function run(times, still = false) {
    stop();
    let a;
    for (let k = 0; k < times; k++) {
      a = auction(n, rand);
      past.push(a.win);
      for (const b of a.bids) sum += b;
      count += a.bids.length;
    }
    // this auction's estimates drop onto the line
    const dots = a.bids.map((b) => s('circle', { cx: x(b), r: b === a.win ? 6 : 4.5, class: b === a.win ? 'f-warn' : 'f-mut' }));
    now.replaceChildren(...dots,
      s('text', { x: x(a.win), y: LINE - 24, class: `mid t-warn`, text: w.over(one(a.win - VALUE)) }));
    if (still) dots.forEach((d) => d.setAttribute('cy', LINE));
    else stop = tween(300, (t) => dots.forEach((d, i) => d.setAttribute('cy', (LINE - 60 * (1 - t)).toFixed(1))));
    draw();
  }
  function draw() {
    // the winners pile up under the line, one dot each, in columns of one unit
    const piles = {};
    for (const v of past) piles[Math.round(v)] = (piles[Math.round(v)] ?? 0) + 1;
    const gap = Math.min(5.5, 92 / Math.max(1, ...Object.values(piles)));
    const seen = {};
    cloud.replaceChildren(...past.map((v) => {
      const col = Math.round(v);
      seen[col] = (seen[col] ?? 0) + 1;
      return s('circle', { cx: x(col), cy: HY - 4 - (seen[col] - 1) * gap, r: Math.min(2.4, gap / 2), class: 'f-warn', opacity: 0.75 });
    }));
    meanMark.replaceChildren();
    const est = count ? sum / count : null;
    const win = past.length ? past.reduce((t, v) => t + v, 0) / past.length : null;
    if (win != null) {
      meanMark.append(s('line', { x1: x(win), x2: x(win), y1: 96, y2: HY + 4, class: 'k-warn', 'stroke-width': 2 }));
    }
    put(read,
      h('span', {}, w.times(past.length)),
      h('span', { class: 'acc' }, w.est, h('b', { text: est == null ? '–' : one(est) })),
      h('span', { class: 'warn' }, w.win, h('b', { text: win == null ? '–' : one(win) })),
    );
    if (past.length) say.say(w.say(past.length, one(est), one(win)));
  }
  run(1, true);   // open on one auction already held, not on an empty line
}
