// 中心极限定理: the card's dice. Add up one, two, five or ten dice and throw again and again; every total is a square
// on its own column. One die stays flat; two make a peak at 7; ten pile up around 35, and 10 or 60 almost never show.
import { h, s, stage, chips, button, live, rng, put, pts } from './kit.mjs';

export const FACES = 6;
export const SEED = 346;   // the first hundred throws of each pile look like what they are: flat, peaked at 7, a bell
export const PER_DIE = (FACES + 1) / 2;                    // 3.5, what one die shows on average
export const SD_ONE = Math.sqrt((FACES * FACES - 1) / 12); // how widely one die scatters

// One throw of n dice: the faces.
export const roll = (n, rand) => Array.from({ length: n }, () => 1 + Math.floor(rand() * FACES));
export const total = (faces) => faces.reduce((t, v) => t + v, 0);
// How many ways n dice can add up to each total: ways(2)[7] is 6, ways(10)[10] is 1. Indexed by the total.
export function ways(n) {
  let out = [1];
  for (let d = 0; d < n; d++) {
    const next = Array(out.length + FACES).fill(0);
    out.forEach((v, t) => { for (let f = 1; f <= FACES; f++) next[t + f] += v; });
    out = next;
  }
  return out;
}
// The share of throws that give each total.
export const chances = (n) => ways(n).map((v) => v / FACES ** n);
// Where the totals centre, and how widely they scatter: the width grows with the square root of the number of dice.
export const centre = (n) => PER_DIE * n;
export const spread = (n) => SD_ONE * Math.sqrt(n);
// The average and the scatter (standard deviation) of the totals thrown so far.
export function measure(totals) {
  if (!totals.length) return { mean: null, sd: null };
  const mean = total(totals) / totals.length;
  return { mean, sd: Math.sqrt(totals.reduce((t, v) => t + (v - mean) ** 2, 0) / totals.length) };
}
// `times` throws of n dice from a seed: every total, in order.
export function throws(n, times, rand) {
  return Array.from({ length: times }, () => total(roll(n, rand)));
}

const W = {
  zh: { many: '加几颗骰子', dice: (n) => `${n} 颗`, one: '掷一次', hundred: '掷 100 次', clear: '清空', times: '掷了', timesVal: (n) => `${n} 次`,
    mean: '总和平均', wide: '宽度是一颗的', wideVal: (v, n) => `${v} 倍`, root: (n, v) => `照算是 ${v} 倍`, mid: (v) => `中间 ${v}`, should: '细线：掷得够多会堆成的形状',
    label: '横轴是骰子的总和，每掷一次在对应的那一列上加一格',
    say: (n, t, m, v) => `${n} 颗骰子掷了 ${t} 次，总和平均 ${m}，宽度是一颗的 ${v} 倍` },
  en: { many: 'Dice added up', dice: (n) => `${n}`, one: 'Throw once', hundred: 'Throw 100', clear: 'Clear', times: 'Throws', timesVal: (n) => `${n}`,
    mean: 'Average total', wide: 'Width vs one die', wideVal: (v) => `${v}×`, root: (n, v) => `expected ${v}×`, mid: (v) => `middle ${v}`, should: 'Line: the shape enough throws pile into',
    label: 'Across: the total of the dice; each throw adds one square to its column',
    say: (n, t, m, v) => `${n === 1 ? '1 die' : `${n} dice`}, ${t} throws: the totals average ${m} and are ${v} times as wide as one die` },
};
const one = (v) => String(Number(v.toFixed(1)));

export function mount(root, lang) {
  const w = W[lang];
  let n = 2;
  let rand = rng(SEED + n);
  let totals = [];
  let last = null;   // the faces of the latest throw
  const X0 = 14; const X1 = 346; const BASE = 172; const TOP = 44;
  const svg = stage(360, 196, w.label);
  const read = h('div', { class: 'rd' });
  const say = live();
  const many = chips(w.many, [1, 2, 5, 10].map((v) => [v, w.dice(v)]), n, (v) => { n = v; reset(100); });
  const once = button(w.one, () => run(1), 'go');
  const hundred = button(w.hundred, () => run(100));
  const clear = button(w.clear, () => reset(0));
  root.append(svg, h('div', { class: 'sc' }, once, hundred, clear, many), read, say);

  // a new pile for this many dice, from the same seed every time, so the first picture is the same for everyone
  function reset(times) {
    rand = rng(SEED + n);
    totals = [];
    last = null;
    if (times) run(times); else draw();
  }
  function run(times) {
    for (let k = 0; k < times; k++) { last = roll(n, rand); totals.push(total(last)); }
    draw();
  }
  function draw() {
    const lo = n; const hi = FACES * n;
    const cw = (X1 - X0) / (hi - lo + 1);
    const x = (t) => X0 + (t - lo) * cw;
    const count = {};
    for (const t of totals) count[t] = (count[t] ?? 0) + 1;
    const share = chances(n);
    const expect = (t) => share[t] * Math.max(totals.length, 1);
    const tall = Math.max(4, ...Object.values(count), ...share.map((v) => v * Math.max(totals.length, 1) * 1.1));
    const unit = Math.min(cw, (BASE - TOP) / tall);
    const gap = unit > 3 ? 1 : 0;
    const latest = last ? total(last) : null;
    const squares = [];
    for (let t = lo; t <= hi; t++) {
      for (let k = 0; k < (count[t] ?? 0); k++) {
        const top = t === latest && k === count[t] - 1;
        squares.push(s('rect', { x: (x(t) + gap / 2).toFixed(1), y: (BASE - (k + 1) * unit + gap / 2).toFixed(1), width: (cw - gap).toFixed(1), height: Math.max(0.6, unit - gap).toFixed(1), rx: unit > 5 ? 1.5 : 0, class: top ? 'f-warn' : 'f-acc' }));
      }
    }
    // the shape the pile heads for: each total's share of the throws so far
    const outline = [];
    for (let t = lo; t <= hi; t++) { const y = BASE - expect(t) * unit; outline.push([x(t), y], [x(t) + cw, y]); }
    const mid = centre(n);
    const xm = x(mid) + cw / 2;
    // every total when they fit (one or two dice), else the ends and the middle
    const ticks = hi - lo <= 11 ? Array.from({ length: hi - lo + 1 }, (_, k) => lo + k) : [lo, Math.round(mid), hi];
    svg.replaceChildren(
      s('line', { x1: X0, x2: X1, y1: BASE, y2: BASE, class: 'k-rule' }),
      s('line', { x1: xm, x2: xm, y1: TOP - 6, y2: BASE, class: 'k-rule thin dash' }),
      ...squares,
      totals.length ? s('polyline', { points: pts(outline), class: 'ln k-ink thin' }) : null,
      ...ticks.map((t) => s('text', { x: x(t) + cw / 2, y: BASE + 15, class: `mid${t === mid ? '' : ' t-mut'}`, text: String(t) })),
      last ? s('text', { x: X1, y: 12, class: 'end t-warn', text: `${last.join(' + ')}${n > 1 ? ` = ${latest}` : ''}` }) : null,
      s('text', { x: xm, y: TOP - 12, class: 'mid t-mut', text: w.mid(one(mid)) }),
    );
    const m = measure(totals);
    const ratio = m.sd == null ? null : m.sd / SD_ONE;
    put(read,
      h('span', {}, w.times, h('b', { text: w.timesVal(totals.length) })),
      h('span', { class: 'acc' }, w.mean, h('b', { text: m.mean == null ? '–' : one(m.mean) })),
      h('span', {}, w.wide, h('b', { text: ratio == null ? '–' : w.wideVal(one(ratio)) }), ` ${w.root(n, one(Math.sqrt(n)))}`),
      h('span', {}, w.should),
    );
    if (totals.length) say.say(w.say(n, totals.length, one(m.mean), one(ratio)));
  }
  reset(100);
}
