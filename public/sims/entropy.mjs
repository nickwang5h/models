// 熵: a box of gas with a small door in the wall (the Ehrenfest model). Each moment one molecule, picked at random,
// slips to the other side. Start them all on the left and they spread to about half and half; they don't come back,
// because there are far more ways to be spread than to be bunched.
import { h, s, stage, chips, button, toggle, live, rng, ticker, whenSeen, reduced, pts, put } from './kit.mjs';

// One moment: a molecule picked at random changes side (0 left, 1 right). Returns which one.
export function hop(sides, rand) {
  const i = Math.floor(rand() * sides.length);
  sides[i] ^= 1;
  return i;
}
export const left = (sides) => sides.reduce((n, v) => n + (v === 0 ? 1 : 0), 0);
// On average, the gap from half and half shrinks by a factor (1 − 2/N) each moment.
export const expectedLeft = (start, n, t) => n / 2 + (start - n / 2) * (1 - 2 / n) ** t;
// The ways to put k of n molecules on the left, and the chance of finding all n there at a glance.
export function ways(n, k) { let c = 1; for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i; return c; }
export const allLeft = (n) => 2 ** -n;

const W = {
  zh: { many: '分子个数', herd: '全赶到左边', go: '放手', pause: '停', step: '走一阵', left: '左边', chance: '全回左边的机会', label: '一个盒子，中间有扇小门，点是分子',
    one: (n) => (n <= 20 ? `1/${Math.round(2 ** n).toLocaleString('zh-CN')}` : tiny(n)), say: (l, n) => `左边 ${l} 个，共 ${n} 个` },
  en: { many: 'Molecules', herd: 'All to the left', go: 'Let go', pause: 'Pause', step: 'Run a while', left: 'Left', chance: 'Chance all are back left', label: 'A box with a small door in its wall; the dots are molecules',
    one: (n) => (n <= 20 ? `1 in ${Math.round(2 ** n).toLocaleString('en-US')}` : tiny(n)), say: (l, n) => `${l} of ${n} on the left` },
};
const KEEP = 160;
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const tiny = (n) => `10⁻${String(Math.round(n * Math.log10(2))).replace(/\d/g, (d) => SUP[d])}`;

export function mount(root, lang) {
  const w = W[lang];
  const rand = rng(11);
  let n = 20;
  let sides = [];
  let pos = [];
  let trace = [];
  const BX = 4; const BY = 22; const BW = 352; const BH = 120; const MID = BX + BW / 2; const DOOR = 22;
  const TY0 = 158; const TY1 = 226;
  const svg = stage(360, 232, w.label);
  const dots = s('g');
  const count = s('text', { x: BX, y: 14, class: 'big' });
  const path = s('polyline', { class: 'ln k-acc' });
  svg.append(
    s('rect', { x: BX, y: BY, width: BW, height: BH, rx: 4, class: 'f-blk k-mut' }),
    s('line', { x1: MID, x2: MID, y1: BY, y2: BY + BH / 2 - DOOR / 2, class: 'k-ink2', 'stroke-width': 3 }),
    s('line', { x1: MID, x2: MID, y1: BY + BH / 2 + DOOR / 2, y2: BY + BH, class: 'k-ink2', 'stroke-width': 3 }),
    dots, count,
    s('line', { x1: BX, x2: BX + BW, y1: (TY0 + TY1) / 2, y2: (TY0 + TY1) / 2, class: 'k-mut thin dash' }),
    s('line', { x1: BX, x2: BX + BW, y1: TY1, y2: TY1, class: 'k-rule' }),
    s('text', { x: BX + BW, y: (TY0 + TY1) / 2 - 4, class: 'end t-mut', text: '½' }),
    path,
  );

  const read = h('div', { class: 'rd' });
  const say = live();
  const many = chips(w.many, [[4, '4'], [20, '20'], [100, '100']], n, (v) => { n = v; herd(); });
  const herdBtn = button(w.herd, () => herd());
  const play = reduced() ? button(w.step, () => { for (let k = 0; k < 3 * n; k++) move(); draw(); }, 'go')
    : toggle(w.go, true, (on) => { if (on) tick.start(); else tick.stop(); }, 'go');
  root.append(svg, h('div', { class: 'sc' }, many, herdBtn, play), read, say);

  const spot = (side) => [side ? MID + 8 + rand() * (BW / 2 - 16) : BX + 8 + rand() * (BW / 2 - 16), BY + 8 + rand() * (BH - 16)];
  function herd() {
    sides = new Array(n).fill(0);
    pos = sides.map(() => spot(0));
    trace = [n];
    dots.replaceChildren(...sides.map(() => s('circle', { r: n > 50 ? 3 : 4.5, class: 'f-acc' })));
    draw();
  }
  function move() {
    const i = hop(sides, rand);
    pos[i] = spot(sides[i]);
    trace.push(left(sides));
    if (trace.length > KEEP) trace.shift();
  }
  // bigger boxes take longer to mix: more molecules hop per tick, so each mixes in a few seconds
  const tick = ticker(12, () => { for (let k = 0; k < Math.max(1, Math.round(n / 12)); k++) move(); draw(); });
  whenSeen(svg, () => { if (!reduced() && play.getAttribute('aria-pressed') === 'true') tick.start(); }, () => tick.stop());

  function draw() {
    [...dots.children].forEach((c, i) => { c.setAttribute('cx', pos[i][0].toFixed(1)); c.setAttribute('cy', pos[i][1].toFixed(1)); });
    const l = left(sides);
    count.textContent = `${w.left} ${l} / ${n}`;
    path.setAttribute('points', pts(trace.map((v, k) => [BX + (BW * k) / (KEEP - 1), TY1 - ((TY1 - TY0) * v) / n])));
    put(read, h('span', {}, w.chance, h('b', { text: w.one(n) })));
    say.say(w.say(l, n));
  }
  herd();
}
