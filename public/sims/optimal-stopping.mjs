// 最优停止: the card's hundred interviews. They come one at a time, each hired or turned away on the spot, and only the
// best of all counts. Let the first r go to set the bar, then hire the first who beats them all; nobody does, hire the
// last. Let too few go and a middling one gets hired early; too many and the best has already left. 37 is the peak.
import { h, s, stage, button, live, rng, shuffled, dragX, knob, clamp, pts, put, key } from './kit.mjs';

export const N = 100;
export const LET_GO = 37;
export const BATCHES = 1000;

// The card's sum: (r/n)(1/r + 1/(r+1) + … + 1/(n-1)); letting nobody go hires the first one, right one time in n.
export function exact(n, r) {
  if (r <= 0) return 1 / n;
  let sum = 0;
  for (let k = r; k < n; k++) sum += 1 / k;
  return (r / n) * sum;
}
// How many to let go for the best chance.
export function bestCut(n) {
  let at = 0;
  for (let r = 1; r < n; r++) if (exact(n, r) > exact(n, at)) at = r;
  return at;
}
// n people in the order they arrive; the number is how strong each is, n the strongest.
export const lineup = (n, rand) => shuffled(n, rand).map((v) => v + 1);
// The rule on one line-up: who gets hired (index), their place among all, and how it went:
// 'best' hired the strongest · 'gone' the strongest was let go · 'early' someone else beat the bar first.
export function hire(line, r) {
  const n = line.length;
  let bar = 0;
  for (let i = 0; i < r; i++) bar = Math.max(bar, line[i]);
  let at = n - 1;
  for (let i = r; i < n; i++) if (line[i] > bar) { at = i; break; }
  const top = line.indexOf(n);
  return { at, place: n - line[at] + 1, top, how: line[at] === n ? 'best' : top < r ? 'gone' : 'early' };
}
// Out of `count` fresh line-ups, how many times the rule hires the strongest.
export function wins(n, r, count, rand) {
  let won = 0;
  for (let k = 0; k < count; k++) if (hire(lineup(n, rand), r).how === 'best') won += 1;
  return won;
}

const one = (v) => `${(v * 100).toFixed(1)}%`;
const W = {
  zh: { label: '一百个人按到场顺序排开，柱子越高越强；拖动竖线改放过几个人。下面是放过每个人数时录到最强的机会',
    cut: '先放过几个人', let: (r) => `先放过 ${r} 个`, none: '一个不放，录第一个', again: '换一批人', many: `试 ${BATCHES} 批`,
    hired: (i) => `录了第 ${i} 个`, isBest: '正是全场最强', place: (p) => `全场第 ${p} 名`,
    why: { gone: '最强的在放走的那批里', early: '先碰上一个超过标准的，最强的还在后面' },
    chance: '这样做录到最强的机会', tried: `${BATCHES} 批里录到最强`, times: (v) => `${v} 批`,
    kBar: '放走的人里最强的（标准）', kTop: '全场最强', kHit: '录的人', axis: '放过几个人 → 录到最强的机会', peak: `放过 ${LET_GO} 个最高`,
    say: (r, i, p, c) => `先放过 ${r} 个，录了第 ${i} 个，全场第 ${p} 名；这样做录到最强的机会 ${c}` },
  en: { label: 'A hundred people in the order they arrive; taller is stronger. Drag the line to change how many you let go. Below: the chance of hiring the best for each number let go',
    cut: 'How many you let go first', let: (r) => (r === 1 ? 'Let the first one go' : `Let the first ${r} go`), none: 'Let nobody go: hire the first', again: 'New line-up', many: `Try ${BATCHES.toLocaleString('en-US')} line-ups`,
    hired: (i) => `Hired no. ${i}`, isBest: 'the very best', place: (p) => `ranked ${p} of ${N}`,
    why: { gone: 'The best was among those you let go', early: 'Someone beat the bar first; the best came later' },
    chance: 'Chance of hiring the best this way', tried: `Hired the best in`, times: (v) => `${v} of ${BATCHES.toLocaleString('en-US')}`,
    kBar: 'strongest let go (the bar)', kTop: 'the very best', kHit: 'hired', axis: 'Number let go → chance of the best', peak: `Highest at ${LET_GO}`,
    say: (r, i, p, c) => `${W.en.let(r)}: hired no. ${i}, ranked ${p} of ${N}. Chance of hiring the best this way: ${c}` },
};

export function mount(root, lang) {
  const w = W[lang];
  let seed = 9;
  let line = lineup(N, rng(seed));
  let r = LET_GO;
  let tried = null;
  const X0 = 10; const BW = 3.4; const BASE = 132; const TOP = 30;
  const CY0 = 172; const CY1 = 236; const PMAX = 0.45;
  const bx = (i) => X0 + i * BW;
  const cy = (p) => CY1 - ((CY1 - CY0) * p) / PMAX;
  const svg = stage(360, 256, w.label);
  const zone = s('rect', { x: X0, y: TOP - 8, height: BASE - TOP + 8, class: 'f-blk' });
  const bars = line.map((_, i) => s('rect', { x: bx(i) + 0.4, width: BW - 0.8 }));
  const flag = s('path', { class: 'f-ink' });
  const title = s('text', { x: X0, y: 14, class: 'big' });
  const cutLine = s('line', { y1: TOP - 10, y2: CY1, class: 'k-acc thin dash' });
  const handle = s('circle', { cy: BASE + 12, r: 7, class: 'handle' });
  const curve = s('polyline', { class: 'ln k-ink2 thin', points: pts(Array.from({ length: N }, (_, k) => [bx(k), cy(exact(N, k))])) });
  const dot = s('circle', { r: 4, class: 'f-acc' });
  const ring = s('circle', { r: 5, class: 'ln k-ink' });
  const dotText = s('text', { class: 't-acc' });
  const ticks = [0, 25, 50, 75, 100].map((k) => s('text', { x: bx(k), y: CY1 + 13, class: 'mid t-mut', text: String(k) }));
  svg.append(zone, s('line', { x1: X0, x2: bx(N), y1: BASE, y2: BASE, class: 'k-rule' }), ...bars, flag,
    s('line', { x1: X0, x2: bx(N), y1: CY1, y2: CY1, class: 'k-rule' }), curve, cutLine, ring, dot, dotText, ...ticks,
    s('text', { x: bx(N), y: CY0 - 14, class: 'end t-mut', text: w.axis }), title, handle);

  const read = h('div', { class: 'rd' });
  const say = live();
  const setCut = (v) => { const to = clamp(Math.round(v), 0, N - 1); if (to !== r) { r = to; tried = null; draw(); } };
  dragX(svg, (px) => { if (px != null) { setCut((px - X0) / BW); handle.sync(); } });
  knob(handle, w.cut, { min: 0, max: N - 1, get: () => r, set: setCut, text: (v) => w.let(v) });
  const again = button(w.again, () => { seed += 1; line = lineup(N, rng(seed)); draw(); }, 'go');
  const many = button(w.many, () => { tried = wins(N, r, BATCHES, rng(seed * 1000 + r)); draw(); });
  root.append(svg, h('div', { class: 'sc' }, again, many), read, say);

  function draw() {
    const res = hire(line, r);
    let bar = -1;
    for (let i = 0; i < r; i++) if (bar < 0 || line[i] > line[bar]) bar = i;
    bars.forEach((b, i) => {
      const hgt = 4 + (line[i] * (BASE - TOP - 4)) / N;
      b.setAttribute('y', BASE - hgt);
      b.setAttribute('height', hgt);
      b.setAttribute('class', i === res.at ? (res.how === 'best' ? 'f-acc' : 'f-warn') : i === bar ? 'f-ink' : i > res.at ? 'f-rule' : 'f-mut');
    });
    const x = bx(r);
    zone.setAttribute('width', r * BW);
    cutLine.setAttribute('x1', x); cutLine.setAttribute('x2', x);
    handle.setAttribute('cx', x);
    const tx = bx(res.top) + BW / 2;
    flag.setAttribute('d', `M${tx - 4} ${TOP - 9}h8l-4 6z`);
    title.textContent = r === 0 ? w.none : w.let(r);
    const p = exact(N, r);
    dot.setAttribute('cx', x); dot.setAttribute('cy', cy(p));
    dotText.textContent = one(p);
    dotText.setAttribute('x', r > 80 ? x - 8 : x + 8);
    dotText.setAttribute('y', cy(p) - 7);
    dotText.setAttribute('class', r > 80 ? 't-acc end' : 't-acc');
    ring.setAttribute('visibility', tried == null ? 'hidden' : 'visible');
    if (tried != null) { ring.setAttribute('cx', x); ring.setAttribute('cy', cy(tried / BATCHES)); }
    put(read,
      h('span', { class: res.how === 'best' ? 'acc' : 'warn' }, w.hired(res.at + 1), h('b', { text: res.how === 'best' ? w.isBest : w.place(res.place) })),
      res.how === 'best' ? null : h('span', { text: w.why[res.how] }),
      h('span', { class: 'acc' }, w.chance, h('b', { text: one(p) })),
      tried == null ? null : h('span', {}, w.tried, h('b', { text: w.times(tried) })),
      key('f-ink', w.kBar), key(res.how === 'best' ? 'f-acc' : 'f-warn', w.kHit), h('span', { text: `▼ ${w.kTop}` }),
    );
    say.say(w.say(r, res.at + 1, res.place, one(p)));
  }
  draw();
}
