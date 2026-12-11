// 空间竞争（霍特林）: the card's one-kilometre beach and two ice cream sellers, A and B, each a quarter of the way in.
// The reader is A and drags the stall; B answers one step at a time with whatever spot within reach wins it the most
// customers. The line between their patches is the point halfway between them, so both creep to the middle: half each
// as at the start, and the average walk doubled from 125 m to 250 m.
import { h, s, stage, button, live, dragX, knob, put, key, clamp, pts } from './kit.mjs';

export const LENGTH = 1000;         // metres of beach
export const START = [250, 750];    // each a quarter of the way in
export const GRID = 50;             // spots are 50 m apart, as on the card's chart
export const REACH = 100;           // the most B moves in one step: an assumption of the demo (the card's "100 metres")

// The share of the beach that buys from the seller at `me` when the rival stands at `rival`: tourists are spread
// evenly and go to whoever is nearer; on the same spot they split evenly.
export function share(me, rival) {
  if (me === rival) return 0.5;
  const mid = (me + rival) / 2;
  return (me < rival ? mid : LENGTH - mid) / LENGTH;
}
// How far a tourist walks to the nearer seller, on average.
export function walk(a, b) {
  const lo = Math.min(a, b); const hi = Math.max(a, b);
  return (lo ** 2 / 2 + ((hi - lo) / 2) ** 2 + (LENGTH - hi) ** 2 / 2) / LENGTH;
}
// One step for the seller at `me`: the spot within reach that wins the most customers; it stays put unless a move
// wins strictly more, and of equally good spots takes the nearest.
export function reply(me, rival, reach = REACH, grid = GRID) {
  let best = me;
  for (let d = grid; d <= reach; d += grid) {
    for (const to of [me - d, me + d]) {
      if (to < 0 || to > LENGTH) continue;
      if (share(to, rival) > share(best, rival) + 1e-9) best = to;
    }
  }
  return best;
}
// Both sellers taking steps in turn (B first) until neither moves.
export function settle(a = START[0], b = START[1], limit = 100) {
  const seen = [[a, b]];
  for (let k = 0; k < limit; k++) {
    const nb = reply(b, a); const na = reply(a, nb);
    if (nb === b && na === a) break;
    a = na; b = nb; seen.push([a, b]);
  }
  return seen;
}

const W = {
  zh: { a: '甲', b: '乙', title: (x, y) => `甲的客人 ${x} · 乙的客人 ${y}`, at: (n, v) => `${n} ${v} 米`, m: (v) => `${v} 米`, ends: ['0', '500 米', '1 公里'],
    move: '乙也挪一步', reset: '回到开头', mine: '甲的客人', theirs: '乙的客人', walk: '游客平均要走', first: '开头各站四分之一处时是 125 米',
    stay: '乙不动：挪到哪儿都不多一个客人，轮到你',
    jump: '乙贴着你停下了。把甲拖到乙的另一侧、人多的那一头，再让乙挪：两家会一跳一跳挤到正中', middle: '两家都在正中，各分一半：谁再挪都只会少', trail: '每挪一次记一行，往下是后来', hint: '拖甲的摊子，再让乙挪',
    note: '演示假设：位置按 50 米一格，乙一步最多挪 100 米，挑够得着的地方里客人最多的；站在同一处算各分一半。',
    label: '一公里的沙滩：甲、乙两个摊子，颜色分出各自的客人', knob: '甲的位置',
    say: (a, b, x, y, w) => `甲在 ${a} 米，乙在 ${b} 米：甲的客人 ${x}，乙的客人 ${y}，游客平均要走 ${w} 米` },
  en: { a: 'A', b: 'B', title: (x, y) => `A’s customers ${x} · B’s ${y}`, at: (n, v) => `${n} ${v} m`, m: (v) => `${v} m`, ends: ['0', '500 m', '1 km'],
    move: 'B moves too', reset: 'Back to the start', mine: 'A’s customers', theirs: 'B’s customers', walk: 'Average walk', first: 'It was 125 m at the start, each a quarter of the way in',
    stay: 'B stays put: no spot in reach wins more customers. Your turn',
    jump: 'B has stopped right beside you. Drag A to B’s other side, the longer stretch, then let B move: jump by jump the two end up in the middle', middle: 'Both are in the middle with half each: a move by either only loses customers', trail: 'One row per move, later ones lower', hint: 'Drag A’s stall, then let B move',
    note: 'Assumptions of this demo: spots are 50 m apart, B moves at most 100 m a step, to the spot in reach with the most customers; on the same spot they split evenly.',
    label: 'A one-kilometre beach: stalls A and B, shaded by whose customers are whose', knob: 'A’s position',
    say: (a, b, x, y, w) => `A at ${a} m, B at ${b} m: A’s customers ${x}, B’s ${y}, average walk ${w} m` },
};
const pc = (v) => `${Math.round(v * 1000) / 10}%`;
const ROWS = 10;   // moves kept in the trail

export function mount(root, lang) {
  const w = W[lang];
  let [a, b] = START;
  let trail = [[a, b]];
  let lastWasA = false;
  const X0 = 14; const X1 = 346; const TOP = 44; const BOT = 72; const T0 = 136; const GAP = 7;
  const x = (v) => X0 + ((X1 - X0) * v) / LENGTH;
  const svg = stage(360, T0 + (ROWS - 1) * GAP + 10, w.label);
  const title = s('text', { x: X0, y: 16, class: 'big' });
  const left = s('rect', { y: TOP, height: BOT - TOP, opacity: 0.4 });
  const right = s('rect', { y: TOP, height: BOT - TOP, opacity: 0.4 });
  const edge = s('line', { y1: TOP - 5, y2: BOT + 5, class: 'k-ink thin dash' });
  const stallB = s('circle', { cy: (TOP + BOT) / 2, r: 8, class: 'f-ink2' });
  const stallA = s('circle', { cy: (TOP + BOT) / 2, r: 9, class: 'handle' });
  const nameA = s('text', { y: TOP - 8, class: 'mid t-acc' });
  const nameB = s('text', { y: BOT + 15, class: 'mid' });
  const lineA = s('polyline', { class: 'ln k-acc' });
  const lineB = s('polyline', { class: 'ln k-ink2' });
  const dots = s('g');
  const centre = s('line', { x1: x(500), x2: x(500), y1: T0 - 6, y2: T0 + (ROWS - 1) * GAP + 6, class: 'k-rule thin' });
  const hint = s('text', { x: (X0 + X1) / 2, y: T0 + 30, class: 'mid t-mut', text: w.hint });
  svg.append(title, left, right, edge,
    ...[0, 500, 1000].map((v, k) => s('text', { x: x(v), y: BOT + 30, class: `${['', 'mid', 'end'][k]} t-mut`, text: w.ends[k] })),
    s('text', { x: X0, y: T0 - 12, class: 't-mut', text: w.trail }),
    centre, lineA, lineB, dots, hint, nameA, nameB, stallB, stallA);

  const read = h('div', { class: 'rd' });
  const say = live();
  const note = (kind) => {
    const now = [a, b];
    if (kind === 'a' && lastWasA) trail[trail.length - 1] = now; else trail.push(now);
    if (trail.length > ROWS) trail.shift();
    lastWasA = kind === 'a';
  };
  const setA = (v) => { const to = clamp(Math.round(v / GRID) * GRID, 0, LENGTH); if (to === a) return; a = to; note('a'); draw(); };
  const move = button(w.move, () => { const to = reply(b, a); if (to === b) return; b = to; note('b'); draw(); }, 'go');
  const reset = button(w.reset, () => { [a, b] = START; trail = [[a, b]]; lastWasA = false; draw(); });
  root.append(svg, h('div', { class: 'sc' }, move, reset), read, say);

  dragX(svg, (px) => { if (px != null) setA(((px - X0) / (X1 - X0)) * LENGTH); });
  knob(stallA, w.knob, { min: 0, max: LENGTH, step: GRID, get: () => a, set: setA, text: w.m });

  function draw() {
    const mine = share(a, b); const theirs = share(b, a);
    const mid = x((a + b) / 2);
    const aLeft = a < b || (a === b);
    title.textContent = w.title(pc(mine), pc(theirs));
    left.setAttribute('x', X0); left.setAttribute('width', (a === b ? x(a) : mid) - X0);
    right.setAttribute('x', a === b ? x(a) : mid); right.setAttribute('width', X1 - (a === b ? x(a) : mid));
    left.setAttribute('class', a === b ? 'f-rule' : aLeft ? 'f-acc' : 'f-mut');
    right.setAttribute('class', a === b ? 'f-rule' : aLeft ? 'f-mut' : 'f-acc');
    edge.setAttribute('x1', mid); edge.setAttribute('x2', mid);
    stallA.setAttribute('cx', x(a)); stallB.setAttribute('cx', x(b));
    stallA.sync?.();
    nameA.setAttribute('x', clamp(x(a), X0 + 26, X1 - 26)); nameA.textContent = w.at(w.a, a);
    nameB.setAttribute('x', clamp(x(b), X0 + 26, X1 - 26)); nameB.textContent = w.at(w.b, b);
    const row = (k) => T0 + k * GAP;
    lineA.setAttribute('points', pts(trail.map(([p], k) => [x(p), row(k)])));
    lineB.setAttribute('points', pts(trail.map(([, q], k) => [x(q), row(k)])));
    put(dots, trail.flatMap(([p, q], k) => [
      s('circle', { cx: x(q), cy: row(k), r: 2.5, class: 'f-ink2' }),
      s('circle', { cx: x(p), cy: row(k), r: 2.5, class: 'f-acc' }),
    ]));
    hint.style.display = trail.length > 1 ? 'none' : '';
    centre.style.display = trail.length > 1 ? '' : 'none';
    const stuck = reply(b, a) === b;
    move.disabled = stuck;
    const far = Math.round(walk(a, b));
    put(read,
      key('f-acc', w.mine, pc(mine), 'acc'),
      key('f-ink2', w.theirs, pc(theirs)),
      h('span', {}, w.walk, h('b', { text: w.m(far) })),
      h('span', {}, w.first),
      stuck && a === LENGTH / 2 && b === LENGTH / 2 ? h('span', { class: 'acc' }, w.middle) : stuck ? h('span', { class: 'warn' }, w.stay) : null,
      stuck && mine < 0.5 && Math.abs(a - b) <= GRID ? h('span', {}, w.jump) : null,
      h('span', {}, w.note));
    say.say(w.say(a, b, pc(mine), pc(theirs), far));
  }
  draw();
}
