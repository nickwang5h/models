// 路径依赖: the card's lawn. Two equally short routes from the building door to the subway; each walker takes the one
// that looks easier, and a route looks easier the more people have trodden it. Nothing differs between two lawns but
// who happened to go where at the start, yet one ends with the bare path on the left and the other on the right.
// The card gives no formula, so the rule below is an assumption of the demo and the screen says so.
import { h, s, stage, button, live, rng, pts, put } from './kit.mjs';

export const GRASS = 3;   // an untrodden route counts as if this many had walked it, so the first step is not everything
export const POWER = 2;   // how easy a route looks grows with the square of its count
export const STEP = 100;  // walkers per press
export const MAX = 300;   // walkers per lawn

export const ease = (n) => (n + GRASS) ** POWER;
// The chance that the next walker goes left, given how many went left and right before.
export const chanceLeft = (left, right) => ease(left) / (ease(left) + ease(right));
// One lawn: who went left (true) or right (false), in order of arrival.
export function walk(seed, n = MAX) {
  const rand = rng(seed);
  const went = [];
  let left = 0;
  for (let i = 0; i < n; i++) {
    const goes = rand() < chanceLeft(left, i - left);
    if (goes) left += 1;
    went.push(goes);
  }
  return went;
}
// The share that had gone left after each walker.
export function shares(went) {
  let left = 0;
  return went.map((g, i) => { if (g) left += 1; return left / (i + 1); });
}
export const leftOf = (went, from = 0, to = went.length) => went.slice(from, to).filter(Boolean).length;

const OLD = [5, 3, 9];            // lawns already walked when the page opens
const FIRST = 2;                  // the lawn the reader starts on
const NEXT = [10, 7, 6, 4, 11, 8, 12, 13, 14, 15, 16];

const W = {
  zh: { more: '再走一百人', again: '换一片草地', door: '楼门', metro: '地铁口', l: (n) => `左边 ${n} 人`, r: (n) => `右边 ${n} 人`,
    axis: '走左边的人占多少', half: '一半', x: (n) => `第 ${n} 人`, old: '别的草地',
    ten: '头 10 个人走左边的', now: (n) => `走到第 ${n} 人，左边占`, last: '最近 100 人走右边的', ppl: (n) => `${n} 人`,
    note: `演示假设：越多人走过越好走，好走的程度按「走过的人数加 ${GRASS}」的平方算，下一个人按两边好走程度之比挑路。一次走 100 人、每片草地走到 300 人，也是演示的设定。`,
    label: '两条路各走了多少人，以及走左边的人所占比例怎样随人数变化',
    say: (n, t, p, k) => `这片草地走了 ${n} 人：头 10 人里 ${t} 人走左边，现在左边占 ${p}，最近 100 人里 ${k} 人走右边` },
  en: { more: '100 more walkers', again: 'A fresh lawn', door: 'Door', metro: 'Subway', l: (n) => `Left: ${n}`, r: (n) => `Right: ${n}`,
    axis: 'Share who went left', half: 'half', x: (n) => `walker ${n}`, old: 'other lawns',
    ten: 'Of the first 10, went left', now: (n) => `After ${n} walkers, left has`, last: 'Of the last 100, went right', ppl: (n) => `${n}`,
    note: `An assumption of this demo: a route gets easier the more people have walked it, by the square of "walkers so far plus ${GRASS}"; the next walker picks in proportion to how easy each route is. A hundred walkers at a time and 300 per lawn are also settings of this demo.`,
    label: 'How many walked each route, and how the share going left changes as walkers arrive',
    say: (n, t, p, k) => `${n} walkers on this lawn: ${t} of the first 10 went left, left now has ${p}, and ${k} of the last 100 went right` },
};
const pc = (v) => `${Math.round(v * 100)}%`;

export function mount(root, lang) {
  const w = W[lang];
  const old = OLD.map((seed) => shares(walk(seed)));
  let queue = 0;
  let went = walk(FIRST);
  let n = STEP;

  // the lawn: door on top, subway below, a route bulging to each side
  const CX = 180; const DOOR = 22; const SUB = 92;
  // the chart of the share that went left
  const X0 = 34; const X1 = 350; const TOP = 132; const BOT = 240;
  const x = (k) => X0 + ((X1 - X0) * k) / MAX;
  const y = (v) => BOT - (BOT - TOP) * v;
  const svg = stage(360, 258, w.label);
  // a route is a lens between two curves; the more trodden, the wider (drawn as a shape, so no inline style is needed)
  const lens = (dx, wide) => `M${CX} ${DOOR} Q${CX + dx - Math.sign(dx) * wide} ${(DOOR + SUB) / 2} ${CX} ${SUB} Q${CX + dx + Math.sign(dx) * wide} ${(DOOR + SUB) / 2} ${CX} ${DOOR}Z`;
  const route = (dx, cls) => s('path', { d: lens(dx, 0), class: cls });
  const grassL = route(-150, 'ln thin dash k-mut'); const grassR = route(150, 'ln thin dash k-mut');
  const pathL = route(-150, 'f-acc'); const pathR = route(150, 'f-ink2');
  const textL = s('text', { x: CX - 84, y: (DOOR + SUB) / 2 + 4, class: 'end t-acc' });
  const textR = s('text', { x: CX + 84, y: (DOOR + SUB) / 2 + 4 });
  svg.append(grassL, grassR, pathL, pathR, textL, textR,
    s('circle', { cx: CX, cy: DOOR, r: 4, class: 'f-ink' }), s('circle', { cx: CX, cy: SUB, r: 4, class: 'f-ink' }),
    s('text', { x: CX, y: DOOR - 9, class: 'mid', text: w.door }), s('text', { x: CX, y: SUB + 16, class: 'mid', text: w.metro }),
    s('text', { x: X0, y: TOP - 7, class: 't-mut', text: w.axis }),
    s('line', { x1: X0, x2: X1, y1: y(1), y2: y(1), class: 'k-rule thin' }),
    s('line', { x1: X0, x2: X1, y1: y(0), y2: y(0), class: 'k-rule thin' }),
    s('line', { x1: X0, x2: X1, y1: y(0.5), y2: y(0.5), class: 'k-mut thin dash' }),
    s('text', { x: X0 - 5, y: y(1) + 4, class: 'end t-mut', text: '100%' }),
    s('text', { x: X0 - 5, y: y(0.5) + 4, class: 'end t-mut', text: w.half }),
    s('text', { x: X0 - 5, y: y(0) + 4, class: 'end t-mut', text: '0' }),
    ...[100, 200, 300].map((k) => s('text', { x: x(k), y: BOT + 14, class: 'end t-mut', text: w.x(k) })));
  const faint = s('g');
  const line = s('polyline', { class: 'ln k-acc' });
  const dot = s('circle', { r: 3.5, class: 'f-acc' });
  const oldText = s('text', { x: X1, y: TOP - 7, class: 'end t-mut', text: w.old });
  svg.append(faint, oldText, line, dot);

  const curve = (sh, upTo) => pts(sh.slice(0, upTo).map((v, k) => [x(k + 1), y(v)]));
  const read = h('div', { class: 'rd' });
  const note = h('div', { class: 'rd' }, h('span', { text: w.note }));
  const say = live();
  const more = button(w.more, () => { if (n < MAX) { n += STEP; draw(); } }, 'go');
  const again = button(w.again, () => {
    old.push(shares(went).slice(0, n));
    went = walk(NEXT[queue % NEXT.length] + 100 * Math.floor(queue / NEXT.length));
    queue += 1; n = STEP; draw();
  });
  root.append(svg, h('div', { class: 'sc' }, more, again), read, note, say);

  function draw() {
    const sh = shares(went);
    const left = leftOf(went, 0, n);
    const share = left / n;
    faint.replaceChildren(...old.map((o) => s('polyline', { points: curve(o, o.length), class: 'ln thin k-mut', 'stroke-opacity': 0.55 })));
    line.setAttribute('points', curve(sh, n));
    dot.setAttribute('cx', x(n)); dot.setAttribute('cy', y(share));
    pathL.setAttribute('d', lens(-150, 1 + 13 * share));
    pathR.setAttribute('d', lens(150, 1 + 13 * (1 - share)));
    textL.textContent = w.l(left); textR.textContent = w.r(n - left);
    more.disabled = n >= MAX;
    const ten = leftOf(went, 0, 10);
    const lastRight = STEP - leftOf(went, n - STEP, n);
    put(read,
      h('span', null, w.ten, h('b', { text: w.ppl(ten) })),
      h('span', { class: 'acc' }, w.now(n), h('b', { text: pc(share) })),
      h('span', null, w.last, h('b', { text: w.ppl(lastRight) })),
    );
    say.say(w.say(n, ten, pc(share), lastRight));
  }
  draw();
}
