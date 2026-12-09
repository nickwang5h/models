// 网络效应: the card's group of people. Everyone can reach everyone else, so n people make n(n−1)/2 pairs (Metcalfe):
// 10 people 45 pairs, 20 people 190, 30 people 435. Beside the pairs, two gentler ways a network's value might grow:
// n·log n (Odlyzko and Tilly's later, more conservative estimate) and n itself. All three are shown as "times what ten
// people give", so the base of the logarithm drops out. Then the card's second point: if only one pair in ten actually
// deals with each other, twenty people have 19 useful pairs, fewer than the 45 of a ten-person group where all do.
import { h, s, stage, chips, toggle, slider, live, rng, clamp, put } from './kit.mjs';

export const BASE = 10;      // the card's first group, the one everything is compared with
export const SHARE = 0.1;    // "只有一成的对子真有来往"
export const MIN = 2;
export const MAX = 100;

export const pairs = (n) => (n * (n - 1)) / 2;
export const nlogn = (n) => n * Math.log(n);
// How many times what `base` people give, by each count.
export function growth(n, base = BASE) {
  return { pairs: pairs(n) / pairs(base), nlogn: nlogn(n) / nlogn(base), people: n / base };
}
// Pairs that actually deal with each other when only a share of them do.
export const active = (n, share = SHARE) => Math.round(pairs(n) * share);
// The fewest people whose active pairs reach those of a `small` group where every pair is active: 31 for the card.
export function catchUp(share = SHARE, small = BASE) {
  let n = small;
  while (active(n, share) < pairs(small)) n += 1;
  return n;
}
// Which pairs of n people are the active ones. People join one at a time; each newcomer's pairs get a fixed random draw,
// and the lowest draws fill only the places that newcomer adds (round(share × pairs) grows), so a pair that was active
// stays active when the count goes up.
export function activePairs(n, share = SHARE) {
  const kept = [];
  for (let k = 1; k < n; k++) {
    const fresh = [];
    for (let i = 0; i < k; i++) fresh.push([i, k, rng(k * 1009 + i + 1)()]);
    fresh.sort((a, b) => a[2] - b[2]);
    kept.push(...fresh.slice(0, active(k + 1, share) - kept.length).map(([i, j]) => [i, j]));
  }
  return kept;
}

const one = (v) => (v >= 10 ? Math.round(v) : v >= 1 ? +v.toFixed(1) : +v.toFixed(2));
const W = {
  zh: { people: '人数', who: (n) => `${n} 人`, few: '只有一成的对子真有来往', jump: '卡上的人数',
    vs: '比十个人时多几倍', rows: ['两两的对子 n(n−1)/2', '按 n log n 估', '人数 n'],
    pairsOf: (v) => `${v} 对`, times: (v) => `×${one(v)}`,
    big: (n) => `这 ${n} 人，一成有来往`, small: '十人小群，人人有来往', need: (c) => `要 ${c} 人，一成有来往的才追上`, group: (n) => `${n} 人`, smallName: '十人小群',
    sum: (n, g) => `从 10 人到 ${n} 人：对子从 45 变成 ${pairs(n)}，是 ${one(g.pairs)} 倍；按 n log n 算，只是 ${one(g.nlogn)} 倍；人数是 ${one(g.people)} 倍。`,
    sumFew: (n, a, c) => `${n} 人里只有一成的对子有来往：${a} 对${a < 45 ? '，比不上人人有来往的十人小群（45 对）' : '，追上了人人有来往的十人小群（45 对）'}。要 ${c} 人才追得上。`,
    label: '一群人围成一圈，每两人之间一条线；下面是对子、n log n 和人数各是十个人时的几倍' },
  en: { people: 'People', who: (n) => `${n}`, few: 'Only one pair in ten actually talks', jump: 'Head counts from the card',
    vs: 'Times what ten people give', rows: ['Pairs, n(n−1)/2', 'If value grows like n log n', 'People, n'],
    pairsOf: (v) => `${v} pairs`, times: (v) => `×${one(v)}`,
    big: (n) => `These ${n}, one pair in ten active`, small: 'Ten people, every pair active', need: (c) => `It takes ${c}, one pair in ten active, to catch up`, group: (n) => `${n} people`, smallName: 'Ten, all active',
    sum: (n, g) => `From 10 people to ${n}: pairs go from 45 to ${pairs(n)}, ${one(g.pairs)} times as many; by n log n only ${one(g.nlogn)} times; people ${one(g.people)} times.`,
    sumFew: (n, a, c) => `With one pair in ten active, ${n} people have ${a} useful pairs${a < 45 ? ', fewer than the 45 of ten people who all talk' : ', as many as the 45 of ten people who all talk'}. It takes ${c} people to catch up.`,
    label: 'A group of people in a ring, a line between every two; below, pairs, n log n and people as multiples of ten people' },
};

export function mount(root, lang) {
  const w = W[lang];
  let n = 20;
  let few = false;
  const H = 334; const TOP = 200;
  const svg = stage(360, H, w.label);
  // the big group, and the ten-person group that appears beside it when only a share of pairs is active
  const A = s('g', { class: 'ease' });
  const dim = s('path', { class: 'k-rule thin', fill: 'none' });
  const lit = s('path', { class: 'k-acc', fill: 'none' });
  const dotsA = s('g', { class: 'f-ink' });
  const nameA = s('text', { y: 192, class: 'mid t-mut' });
  A.append(dim, lit, dotsA, nameA);
  const B = s('g', { class: 'ease' });
  const ring = (cx, cy, r, k) => Array.from({ length: k }, (_, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / k;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
  const P10 = ring(0, 92, 52, 10);
  let d10 = '';
  for (let i = 0; i < 10; i++) for (let j = i + 1; j < 10; j++) d10 += `M${P10[i][0].toFixed(1)} ${P10[i][1].toFixed(1)}L${P10[j][0].toFixed(1)} ${P10[j][1].toFixed(1)}`;
  B.append(s('path', { d: d10, class: 'k-acc', fill: 'none', 'stroke-width': 1.2 }),
    s('g', { class: 'f-ink' }, P10.map(([x, y]) => s('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: 3.6 }))),
    s('text', { x: 0, y: 192, class: 'mid t-mut', text: w.smallName }));
  // the bars: three rows of multiples, or two rows of useful pairs
  const head = s('text', { x: 0, y: TOP + 14, class: 't-mut' });
  const X0 = 0; const X1 = 230; const ROW = 40;
  const bars = [0, 1, 2].map((k) => {
    const y = TOP + 26 + k * ROW;
    const g = s('g');
    const label = s('text', { x: X0, y: y + 10 });
    const bar = s('rect', { x: X0, y: y + 15, height: 13, rx: 2 });
    const num = s('text', { y: y + 26, class: 'big' });
    g.append(label, bar, num);
    return { g, label, bar, num };
  });
  svg.append(A, B, head, ...bars.map((b) => b.g));

  const read = h('div', { class: 'rd' });
  const say = live();
  const many = slider(w.people, { min: MIN, max: MAX, value: n, show: w.who }, (v) => { n = v; jump.set(v); draw(); });
  const jump = chips(w.jump, [10, 20, 30].map((v) => [v, w.who(v)]), n, (v) => { n = v; many.set(v); draw(); });
  const fewBtn = toggle(w.few, few, (v) => { few = v; draw(); });
  root.append(svg, h('div', { class: 'sc' }, many), h('div', { class: 'sc' }, jump, fewBtn), read, say);

  function draw() {
    const cx = few ? 96 : 180;
    const r = few ? 76 : 80;
    A.style.transform = `translate(${cx}px, 0px)`;
    B.style.transform = 'translate(282px, 0px)';
    B.style.opacity = few ? '1' : '0';
    const P = ring(0, 92, r, n);
    const seg = ([i, j]) => `M${P[i][0].toFixed(1)} ${P[i][1].toFixed(1)}L${P[j][0].toFixed(1)} ${P[j][1].toFixed(1)}`;
    let all = '';
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) all += seg([i, j]);
    const total = pairs(n);
    if (few) {
      dim.setAttribute('d', all);
      dim.style.opacity = String(clamp(6 / Math.sqrt(total), 0.12, 0.9));
      lit.setAttribute('d', activePairs(n).map(seg).join(''));
      lit.setAttribute('stroke-width', '1.4');
      lit.style.opacity = '1';
    } else {
      dim.setAttribute('d', '');
      lit.setAttribute('d', all);
      lit.setAttribute('stroke-width', '1');
      lit.style.opacity = String(clamp(9 / Math.sqrt(total), 0.14, 0.9));
    }
    const dr = clamp(4 - (n - 20) * 0.03, 1.8, 4);
    put(dotsA, P.map(([x, y]) => s('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: dr.toFixed(1) })));
    nameA.textContent = w.group(n);

    const g = growth(n);
    const a = active(n);
    const c = catchUp();
    const rows = few
      ? [{ label: w.big(n), v: a, text: w.pairsOf(a), cls: a < 45 ? 'f-warn' : 'f-acc' }, { label: w.small, v: 45, text: w.pairsOf(45), cls: 'f-acc' },
        { label: w.need(c), v: active(c), text: w.pairsOf(active(c)), cls: 'f-mut' }]
      : [{ label: w.rows[0], v: g.pairs, text: `${w.pairsOf(total)} · ${w.times(g.pairs)}`, cls: 'f-acc' },
        { label: w.rows[1], v: g.nlogn, text: w.times(g.nlogn), cls: 'f-ink2' },
        { label: w.rows[2], v: g.people, text: `${w.group(n)} · ${w.times(g.people)}`, cls: 'f-mut' }];
    head.textContent = few ? '' : w.vs;
    const top = Math.max(...rows.map((x) => x.v));
    bars.forEach((b, k) => {
      const row = rows[k];
      b.g.style.display = row ? '' : 'none';
      if (!row) return;
      const wd = Math.max(1, ((X1 - X0) * row.v) / top);
      b.label.textContent = row.label;
      b.bar.setAttribute('width', wd.toFixed(1));
      b.bar.setAttribute('class', row.cls);
      b.num.setAttribute('x', (X0 + wd + 6).toFixed(1));
      b.num.textContent = row.text;
    });
    const line = few ? w.sumFew(n, a, c) : w.sum(n, g);
    put(read, h('span', { text: line }));
    say.say(line);
  }
  draw();
}
