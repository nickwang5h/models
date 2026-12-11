// 价格歧视: the card's online talk. Two friends will pay up to 100, a student up to 30, and one more listener costs
// nothing. One price takes 200 at best; 100 for the friends and 30 for the student takes 230; each friend who gets in
// through the student door pays 30 instead of 100, so the takings fall by 70 a head: 160, then 90.
import { h, s, stage, chips, slider, live, put, key } from './kit.mjs';

export const BUYERS = [{ kind: 'friend', most: 100 }, { kind: 'friend', most: 100 }, { kind: 'student', most: 30 }];
export const FULL = 100;    // the card's two prices
export const LOW = 30;
// The slider's scale is the demo's own: prices from 10 to 120 in steps of 10.
export const MIN = 10; export const MAX = 120; export const STEP = 10;

const sum = (list) => list.reduce((t, v) => t + v, 0);
export const worth = () => sum(BUYERS.map((b) => b.most));   // 230: what the three would pay at the very most
const result = (paid) => ({ paid, total: sum(paid), out: paid.filter((v) => v === 0).length, left: worth() - sum(paid) });

// One price for everybody: whoever would pay that much comes.
export const single = (price) => result(BUYERS.map((b) => (price <= b.most ? price : 0)));
// The best single price; only the buyers' own limits can be best.
export function bestSingle() {
  return [...new Set(BUYERS.map((b) => b.most))].map((price) => ({ price, total: single(price).total }))
    .reduce((a, b) => (b.total > a.total ? b : a));
}
// Two doors: the student door is open to the student and to `leaks` friends posing as students; everyone else faces
// the full price. Whoever has both doors takes the cheaper one, and comes only if the price is within their limit.
export function tiers(full = FULL, low = LOW, leaks = 0) {
  let posing = leaks;
  const door = BUYERS.map((b) => {
    if (b.kind === 'student') return 'low';
    if (posing > 0) { posing -= 1; return 'posing'; }
    return 'full';
  });
  const price = door.map((d) => (d === 'full' ? full : Math.min(full, low)));
  return { ...result(BUYERS.map((b, k) => (price[k] <= b.most ? price[k] : 0))), door, price };
}

const W = {
  zh: { mode: '怎么收', one: '一个价', two: '两档价', price: '价钱', full: '全价', low: '学生价', yuan: (v) => `${v} 元`, leak: '冒充学生的朋友',
    people: (v) => `${v} 位`, friend: '朋友', student: '学生', most: (v) => `最多付 ${v}`, pays: (v) => `付 ${v}`, away: '不来', posing: '冒充学生',
    take: '讲座收入', out: '没来的', left: (v) => `三人最多愿付共 ${v} 元，还差`, best: (v) => `一个价最多收 ${v} 元，这样收`, same: '一样多', more: (v) => `多 ${v} 元`, less: (v) => `少 ${v} 元`,
    isBest: '一个价收不过这个数', note: '演示假设：价钱一格 10 元，从 10 元到 120 元；全价要是定得比学生价还低，学生也按全价付。',
    label: '三根柱子是三个人最多愿付的钱，涂色的一段是各自实际付的，横线是他面对的价钱',
    say: (t, o) => `讲座收入 ${t} 元，${o} 位没来` },
  en: { mode: 'How to charge', one: 'One price', two: 'Two tiers', price: 'Price', full: 'Full price', low: 'Student price', yuan: (v) => `${v} yuan`, leak: 'Friends posing as students',
    people: (v) => `${v}`, friend: 'Friend', student: 'Student', most: (v) => `up to ${v}`, pays: (v) => `pays ${v}`, away: 'stays away', posing: 'posing as student',
    take: 'Talk income', out: 'Stayed away', left: (v) => `They would pay ${v} yuan at most; still short`, best: (v) => `One price takes ${v} yuan at best; this takes`, same: 'the same', more: (v) => `${v} yuan more`, less: (v) => `${v} yuan less`,
    isBest: 'No single price takes more', note: 'Assumptions of this demo: prices move in steps of 10 yuan, from 10 to 120; if the full price is set below the student price, the student pays the full price too.',
    label: 'Three bars for the most each person will pay; the filled part is what each actually pays, the line is the price each faces',
    say: (t, o) => `Talk income ${t} yuan, ${o} stayed away` },
};

export function mount(root, lang) {
  const w = W[lang];
  let mode = 'one';
  let price = FULL;
  let full = FULL; let low = LOW; let leaks = 0;
  const BASE = 150; const TOP = 22; const COL = 112; const BW = 72; const X0 = 12;
  const y = (v) => BASE - ((BASE - TOP) * v) / MAX;
  const svg = stage(360, 196, w.label);
  const bars = s('g');
  svg.append(s('line', { x1: X0, x2: 348, y1: BASE, y2: BASE, class: 'k-rule', 'stroke-width': 2 }), bars);

  const read = h('div', { class: 'rd' });
  const say = live();
  const mode$ = chips(w.mode, [['one', w.one], ['two', w.two]], mode, (v) => { mode = v; draw(); });
  const one$ = slider(w.price, { min: MIN, max: MAX, step: STEP, value: price, show: w.yuan }, (v) => { price = v; draw(); });
  const full$ = slider(w.full, { min: MIN, max: MAX, step: STEP, value: full, show: w.yuan }, (v) => { full = v; draw(); });
  const low$ = slider(w.low, { min: MIN, max: MAX, step: STEP, value: low, show: w.yuan }, (v) => { low = v; draw(); });
  const leak$ = chips(w.leak, [0, 1, 2].map((v) => [v, w.people(v)]), leaks, (v) => { leaks = v; draw(); });
  const oneRow = h('div', { class: 'sc' }, one$);
  const twoRow = h('div', { class: 'sc' }, full$, low$);
  const leakRow = h('div', { class: 'sc' }, h('span', { class: 'sl', text: w.leak }), leak$);
  root.append(svg, h('div', { class: 'sc' }, mode$), oneRow, twoRow, leakRow, read, say);

  function draw() {
    const two = mode === 'two';
    oneRow.hidden = two; twoRow.hidden = !two; leakRow.hidden = !two;
    const r = two ? tiers(full, low, leaks) : { ...single(price), door: BUYERS.map(() => 'full'), price: BUYERS.map(() => price) };
    bars.replaceChildren(...BUYERS.flatMap((b, k) => {
      const x = X0 + 20 + k * COL;
      const paid = r.paid[k];
      const posing = r.door[k] === 'posing';
      const tone = posing ? 'warn' : 'acc';
      const py = y(r.price[k]);
      return [
        s('rect', { x, y: y(b.most), width: BW, height: BASE - y(b.most), rx: 3, class: 'f-rule' }),
        paid ? s('rect', { x, y: y(paid), width: BW, height: BASE - y(paid), rx: 3, class: `f-${tone}` }) : null,
        s('line', { x1: x - 20, x2: x + BW + 20, y1: py, y2: py, class: `k-${paid ? 'ink' : 'warn'} thin dash` }),
        s('text', { x: x + BW / 2, y: Math.min(py, y(b.most)) - 6, class: `mid big${paid ? '' : ' t-warn'}`, text: paid ? w.pays(paid) : w.away }),
        s('text', { x: x + BW / 2, y: BASE + 16, class: 'mid', text: `${b.kind === 'friend' ? w.friend : w.student} · ${w.most(b.most)}` }),
        posing ? s('text', { x: x + BW / 2, y: BASE + 32, class: 'mid t-warn', text: w.posing }) : null,
      ];
    }).filter(Boolean));
    const best = bestSingle().total;
    const gap = r.total - best;
    put(read,
      key('f-acc', w.take, w.yuan(r.total), 'acc'),
      h('span', {}, w.out, h('b', { text: w.people(r.out) })),
      h('span', {}, w.left(worth()), h('b', { text: w.yuan(r.left) })),
      two
        ? h('span', { class: gap < 0 ? 'warn' : gap > 0 ? 'acc' : null }, w.best(best), h('b', { text: gap === 0 ? w.same : gap > 0 ? w.more(gap) : w.less(-gap) }))
        : (r.total === best ? h('span', {}, w.isBest) : h('span', { class: 'warn' }, w.best(best), h('b', { text: w.less(-gap) }))),
      h('span', {}, w.note),
    );
    say.say(w.say(r.total, r.out));
  }
  draw();
}
