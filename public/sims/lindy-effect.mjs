// 林迪效应: the card's hundred new books. Half are short-lived (each year one in five goes out of print, five more years
// to expect), half long-lived (one in fifty a year, fifty more years). Nobody can see which is which; the years sort
// them, so the older the shelf, the longer what is left can be expected to last.
import { h, s, stage, button, toggle, live, rng, shuffled, pts, put } from './kit.mjs';

export const TYPES = { short: { out: 0.2, left: 5 }, long: { out: 0.02, left: 50 } };
export const BOOKS = 100;
export const STEP = 5;
export const MAX = 50;

// A hundred books, half of each kind, in a shuffled order on the shelf.
export function shelf(rand) {
  return shuffled(BOOKS, rand).map((k) => ({ type: k < BOOKS / 2 ? 'short' : 'long', on: true }));
}
// One year: each book still on the shelf goes out of print with its kind's chance.
export function year(books, rand) {
  for (const b of books) if (b.on && rand() < TYPES[b.type].out) b.on = false;
  return books;
}
// The years the books still on the shelf can be expected to last, on average.
export function meanLeft(books) {
  const on = books.filter((b) => b.on);
  return on.length ? on.reduce((t, b) => t + TYPES[b.type].left, 0) / on.length : NaN;
}
// The same for the expected shelf after t years: the card's (50·0.98^t + 5·0.8^t) / (0.98^t + 0.8^t).
export function expectedLeft(t) {
  const l = (1 - TYPES.long.out) ** t; const sh = (1 - TYPES.short.out) ** t;
  return (TYPES.long.left * l + TYPES.short.left * sh) / (l + sh);
}

const W = {
  zh: { pass: `过 ${STEP} 年`, show: '看底色', again: '重来', years: (t) => `过了 ${t} 年`, on: (n) => `架上 ${n} 本`, left: '平均还能卖', unit: (v) => `${v} 年`,
    long: '长命书', short: '短命书', label: '一百本书的书架，下架的留下空位；下面是平均还能卖几年', say: (t, n, v) => `过了 ${t} 年，架上 ${n} 本，平均还能卖 ${v} 年` },
  en: { pass: `${STEP} years pass`, show: 'Show the kinds', again: 'Start over', years: (t) => `${t} years on`, on: (n) => `${n} on the shelf`, left: 'Years left, on average', unit: (v) => `${v}`,
    long: 'long-lived', short: 'short-lived', label: 'A shelf of a hundred books; gaps where they went out of print. Below: years left on average', say: (t, n, v) => `${t} years on: ${n} books left, ${v} more years on average` },
};

export function mount(root, lang) {
  const w = W[lang];
  let seed = 2;
  let rand = rng(seed);
  let books = [];
  let t = 0;
  let history = [];
  let colors = false;
  const PER = 20; const BW = 17; const SH = 30; const ROWS = 5; const TOP = 22;
  const CX0 = 8; const CX1 = 352; const CY0 = 212; const CY1 = 268;
  const svg = stage(360, 276, w.label);
  const spines = Array.from({ length: BOOKS }, (_, i) => {
    const hgt = SH - 4 - ((i * 7) % 9);
    return s('rect', { x: 10 + (i % PER) * BW, y: TOP + Math.floor(i / PER) * (SH + 6) + (SH - hgt), width: BW - 3, height: hgt, rx: 1.5, class: 'ease' });
  });
  const boards = Array.from({ length: ROWS }, (_, r) => s('line', { x1: 6, x2: 354, y1: TOP + r * (SH + 6) + SH + 1, y2: TOP + r * (SH + 6) + SH + 1, class: 'k-mut' }));
  const title = s('text', { x: 6, y: 14, class: 'big' });
  const curve = s('polyline', { class: 'ln k-ink thin dash' });
  const path = s('polyline', { class: 'ln k-acc' });
  const marks = s('g');
  const cx = (yr) => CX0 + ((CX1 - CX0) * yr) / MAX;
  const cy = (v) => CY1 - ((CY1 - CY0) * v) / 50;
  svg.append(...boards, ...spines, title, s('line', { x1: CX0, x2: CX1, y1: CY1, y2: CY1, class: 'k-rule' }), curve, path, marks);
  curve.setAttribute('points', pts(Array.from({ length: MAX + 1 }, (_, yr) => [cx(yr), cy(expectedLeft(yr))])));

  const read = h('div', { class: 'rd' });
  const say = live();
  const pass = button(w.pass, () => { for (let k = 0; k < STEP; k++) year(books, rand); t += STEP; history.push([t, meanLeft(books)]); draw(); }, 'go');
  const show = toggle(w.show, false, (v) => { colors = v; draw(); });
  const again = button(w.again, () => { seed += 1; start(); });
  root.append(svg, h('div', { class: 'sc' }, pass, show, again), read, say);

  function start() { rand = rng(seed); books = shelf(rand); t = 0; history = [[0, meanLeft(books)]]; draw(); }
  function draw() {
    spines.forEach((r, i) => {
      const b = books[i];
      r.setAttribute('class', `ease ${colors ? (b.type === 'long' ? 'f-acc' : 'f-warn') : 'f-ink2'}`);
      r.style.opacity = b.on ? '' : '0.08';
    });
    const n = books.filter((b) => b.on).length;
    const v = meanLeft(books);
    title.textContent = `${w.years(t)} · ${w.on(n)}`;
    path.setAttribute('points', pts(history.map(([yr, m]) => [cx(yr), cy(Number.isNaN(m) ? 0 : m)])));
    marks.replaceChildren(...history.map(([yr, m]) => s('circle', { cx: cx(yr), cy: cy(Number.isNaN(m) ? 0 : m), r: 3, class: 'f-acc' })));
    pass.disabled = t >= MAX || n === 0;
    const shown = Number.isNaN(v) ? '–' : String(Math.round(v));
    put(read,
      h('span', { class: 'acc' }, w.left, h('b', { text: w.unit(shown) })),
      colors ? h('span', {}, h('i', { class: 'sw f-acc', 'aria-hidden': 'true' }), w.long, h('b', { text: String(books.filter((b) => b.on && b.type === 'long').length) })) : null,
      colors ? h('span', {}, h('i', { class: 'sw f-warn', 'aria-hidden': 'true' }), w.short, h('b', { text: String(books.filter((b) => b.on && b.type === 'short').length) })) : null,
    );
    say.say(w.say(t, n, shown));
  }
  start();
}
