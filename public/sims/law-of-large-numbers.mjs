// 大数定律与小样本: the card's free-throw shooter who makes 70%. The reader shoots: a game of four, then ten or a
// hundred at a time, up to the card's season of 600. The share swings wildly at first and closes in on 70%; the count
// of makes does not come back to "70% of the throws" — the early gap is never repaid, only diluted.
import { h, s, stage, button, live, rng, put, key, pts } from './kit.mjs';

export const RATE = 0.7;      // the card's shooter
export const GAME = 4;        // the card's game: four free throws
export const SEASON = 600;    // the card's season
export const SEED = 38;       // the first shooter: one of four in the first game, as on the card
export const OTHERS = [101, 102, 103];   // three more shooters of the same skill, drawn faintly from the start

// A shooter's throws, 1 for a make: the same seed always shoots the same season.
export const throws = (seed, n = SEASON, p = RATE) => { const rand = rng(seed); return Array.from({ length: n }, () => (rand() < p ? 1 : 0)); };
// Makes after each throw: made(list)[k] is the count after k + 1 throws.
export const made = (list) => { let sum = 0; return list.map((v) => (sum += v)); };
// The running share after each throw.
export const shares = (list) => made(list).map((m, k) => m / (k + 1));
// The card's formula: how far the share is typically off after n tries.
export const typical = (n, p = RATE) => Math.sqrt((p * (1 - p)) / n);
// How many makes more (or fewer) than p of the throws.
export const gap = (makes, n, p = RATE) => makes - p * n;

const W = {
  zh: { one: '罚一个', ten: '罚十个', hundred: '罚一百个', next: '换一个球员', done: '这个赛季罚完了',
    recent: '最近的罚球：实心进了，空心没进', axis: '罚球次数', legend: '虚线：真实命中率 70% · 浅色带：一般偏离的范围', others: '灰线：别的球员',
    shot: '罚了', of: (m, n) => `${n} 个进 ${m} 个`, share: '命中率', off: '离七成', points: (v) => `${v} 个百分点`,
    count: '比七成该进的', more: (v) => `多 ${v} 个`, fewer: (v) => `少 ${v} 个`, even: '正好', typical: '这么多次一般偏离', pm: (v) => `±${v} 个百分点`,
    note: '演示假设：每一罚都按 70% 独立来算；横轴按平方根排，前面的罚球占得宽。带子按卡上的算式画。',
    label: '一条累计命中率的线：罚得少时大起大落，罚得多了贴近七成',
    say: (n, m, r, c) => `罚了 ${n} 个进 ${m} 个，命中率 ${r}，比七成该进的${c}` },
  en: { one: 'Shoot 1', ten: 'Shoot 10', hundred: 'Shoot 100', next: 'New player', done: 'The season is over',
    recent: 'Latest throws: filled went in, hollow missed', axis: 'Free throws', legend: 'Dashed: true rate 70% · band: the typical range', others: 'Grey: other players',
    shot: 'Throws', of: (m, n) => `${m} of ${n}`, share: 'Hit rate', off: 'Off 70% by', points: (v) => `${v} ${v === '1.0' ? 'point' : 'points'}`,
    count: 'Against 70% of throws', more: (v) => `${v} more`, fewer: (v) => `${v} fewer`, even: 'exactly', typical: 'Typically off, at this many', pm: (v) => `±${v} points`,
    note: 'Assumptions of this demo: every throw is an independent 70% chance; the bottom axis runs by square root, so early throws get more room. The band follows the card’s formula.',
    label: 'A line of the running hit rate: it swings widely over few throws and closes in on 70% over many',
    say: (n, m, r, c) => `${m} of ${n} made, a hit rate of ${r}; against 70% of throws, ${c}` },
};
const one = (v) => v.toFixed(1);
const SHOWN = 30;   // throws in the strip

export function mount(root, lang) {
  const w = W[lang];
  let seed = SEED;
  let all = throws(seed);
  let n = GAME;
  const past = OTHERS.map((v) => shares(throws(v)));
  const X0 = 36; const X1 = 350; const Y0 = 58; const Y1 = 196;
  const x = (k) => X0 + (X1 - X0) * Math.sqrt(k / SEASON);
  const y = (v) => Y1 - (Y1 - Y0) * v;
  const svg = stage(360, 228, w.label);
  const strip = s('g');
  const faint = s('g');
  const line = s('polyline', { class: 'ln k-acc' });
  const dot = s('circle', { r: 4, class: 'f-acc' });
  const top = Array.from({ length: SEASON }, (_, k) => [x(k + 1), y(Math.min(1, RATE + typical(k + 1)))]);
  const bottom = Array.from({ length: SEASON }, (_, k) => [x(k + 1), y(Math.max(0, RATE - typical(k + 1)))]);
  svg.append(
    s('text', { x: 0, y: 10, class: 't-mut', text: w.recent }),
    strip,
    s('polygon', { points: pts([...top, ...bottom.reverse()]), class: 'f-soft' }),
    ...[0, 0.5, 1].map((v) => s('line', { x1: X0, x2: X1, y1: y(v), y2: y(v), class: 'k-rule thin' })),
    ...[0, 0.5, 1].map((v) => s('text', { x: X0 - 5, y: y(v) + 4, class: 'end t-mut', text: `${v * 100}%` })),
    s('line', { x1: X0, x2: X1, y1: y(RATE), y2: y(RATE), class: 'k-ink thin dash' }),
    s('text', { x: X0, y: Y0 - 8, class: 't-mut', text: w.legend }),
    s('text', { x: X1, y: y(0) - 8, class: 'end t-mut', text: w.others }),
    ...[10, 100, 300, 600].map((k) => s('line', { x1: x(k), x2: x(k), y1: Y1, y2: Y1 + 4, class: 'k-mut thin' })),
    ...[10, 100, 300, 600].map((k) => s('text', { x: x(k), y: Y1 + 16, class: k === 600 ? 'end t-mut' : 'mid t-mut', text: String(k) })),
    s('text', { x: X0, y: Y1 + 30, class: 't-mut', text: w.axis }),
    faint, line, dot,
  );

  const read = h('div', { class: 'rd' });
  const say = live();
  const shoot = (k) => { n = Math.min(SEASON, n + k); draw(); };
  const b1 = button(w.one, () => shoot(1));
  const b10 = button(w.ten, () => shoot(10), 'go');
  const b100 = button(w.hundred, () => shoot(100));
  const next = button(w.next, () => {
    past.push(shares(all).slice(0, n));
    if (past.length > 6) past.shift();
    seed += 1; all = throws(seed); n = GAME; draw();
  });
  root.append(svg, h('div', { class: 'sc' }, b1, b10, b100, next), read, say);

  function draw() {
    const list = all.slice(0, n);
    const run = shares(list);
    const makes = made(list)[n - 1];
    const recent = list.slice(-SHOWN);
    put(strip, recent.map((v, k) => s('circle', { cx: 6 + k * 11.8, cy: 26, r: 4, class: v ? 'f-acc' : 'f-paper k-warn' })));
    put(faint, past.map((p) => s('polyline', { points: pts(p.map((v, k) => [x(k + 1), y(v)])), class: 'ln thin k-mut', opacity: 0.45 })));
    line.setAttribute('points', pts(run.map((v, k) => [x(k + 1), y(v)])));
    dot.setAttribute('cx', x(n).toFixed(1));
    dot.setAttribute('cy', y(run[n - 1]).toFixed(1));
    for (const b of [b1, b10, b100]) b.disabled = n >= SEASON;
    const share = makes / n;
    const g = gap(makes, n);
    const count = Math.abs(g) < 0.05 ? w.even : g > 0 ? w.more(one(g)) : w.fewer(one(-g));
    put(read,
      key('f-acc', w.shot, w.of(makes, n)),
      h('span', { class: 'acc' }, w.share, h('b', { text: `${one(share * 100)}%` })),
      h('span', {}, w.off, h('b', { text: w.points(one(Math.abs(share - RATE) * 100)) })),
      h('span', { class: 'warn' }, w.count, h('b', { text: count })),
      h('span', {}, w.typical, h('b', { text: w.pm(one(typical(n) * 100)) })),
      n >= SEASON ? h('span', {}, w.done) : null,
      h('span', {}, w.note),
    );
    say.say(w.say(n, makes, `${one(share * 100)}%`, count));
  }
  draw();
}
