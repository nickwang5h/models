// 供需与价格信号: the card's noodle stall. The reader holds the price sign. At each price the card's two schedules say
// how many servings customers want and how many the stall will make; the difference is a queue that leaves
// empty-handed or servings left over. A queue pushes the price up, leftovers pull it down, and it rests where the two
// match: 10 yuan as usual, 12 with the new school's 40 extra customers, 12 when each serving costs 4 yuan more.
import { h, s, stage, chips, button, live, ticker, reduced, dragX, knob, put, clamp } from './kit.mjs';

export const LO = 6;      // the price axis of the card's own figure
export const HI = 14;
export const STEP = 1;    // an assumption of the demo: the sign moves one yuan at a time
export const START = 8;   // the price the card's story opens on
export const CASES = { plain: { extra: 0, cost: 0 }, school: { extra: 40, cost: 0 }, sheets: { extra: 0, cost: 4 } };

// The card's schedules: 140 / 120 / 100 wanted and 100 / 120 / 140 made at 8 / 10 / 12 yuan.
export const want = (price, extra = 0) => Math.max(0, 220 - 10 * price + extra);
export const make = (price, cost = 0) => Math.max(0, 10 * (price - cost) + 20);
// What one night at this price looks like.
export function night(price, { extra = 0, cost = 0 } = {}) {
  const w = want(price, extra);
  const m = make(price, cost);
  return { want: w, make: m, sold: Math.min(w, m), short: Math.max(0, w - m), left: Math.max(0, m - w) };
}
// The sign's next move: up when people go without, down when servings are left, still when both match.
export function next(price, c = CASES.plain, step = STEP) {
  const n = night(price, c);
  return n.short > 0 ? Math.min(HI, price + step) : n.left > 0 ? Math.max(LO, price - step) : price;
}
// Every price the sign passes on its way to rest, starting price included.
export function walk(price, c = CASES.plain, step = STEP) {
  const out = [price];
  for (let k = 0; k < 40; k++) { const to = next(out[out.length - 1], c, step); if (to === out[out.length - 1]) break; out.push(to); }
  return out;
}

const W = {
  zh: { label: '一块价牌：这个价钱下顾客想买几份、你愿做几份，差出来的是空手走的人或剩下的面',
    sign: '价牌', yuan: (v) => `${v} 元`, title: (p, t) => `${p} 元一份 · ${t}`, short: (v) => `缺 ${v} 份`, left: (v) => `剩 ${v} 份`, even: '刚好',
    want: (v) => `顾客想买 ${v} 份`, make: (v) => `你愿做 ${v} 份`, queue: (v) => `空手走的 ${v} 人`, over: (v) => `收摊剩下 ${v} 份`, none: '卖完了，也没人空手走',
    go: '让价牌自己走', cases: '这一晚', plain: '平常', school: '新开学校，多来 40 人', sheets: '面饼涨价，每份多 4 元',
    sold: '卖出', unit: ' 份', verdict: '价牌', up: '被推高', down: '只好降', stay: '站得住',
    whyUp: '有人买不到，就有人愿意多掏钱', whyDown: '面剩下了，只好降价', whyStay: '想买的和愿做的一样多',
    note: '演示假设：价牌一次挪 1 元。',
    say: (p, n, t) => `${p} 元一份：顾客想买 ${n.want} 份，你愿做 ${n.make} 份，${t}` },
  en: { label: 'A price sign: at this price, how many servings customers want and how many you will make; the difference is people who leave empty-handed or noodles left over',
    sign: 'Price sign', yuan: (v) => `${v} yuan`, title: (p, t) => `${p} yuan a serving · ${t}`, short: (v) => `${v} short`, left: (v) => `${v} left over`, even: 'just right',
    want: (v) => `Customers want ${v}`, make: (v) => `You'll make ${v}`, queue: (v) => `${v} leave empty-handed`, over: (v) => `${v} servings left at closing`, none: 'Sold out, and nobody leaves empty-handed',
    go: 'Let the price move itself', cases: 'Tonight', plain: 'As usual', school: 'New school: 40 more customers', sheets: 'Noodle sheets up: 4 yuan more a serving',
    sold: 'Sold', unit: '', verdict: 'The price', up: 'gets pushed up', down: 'has to come down', stay: 'holds steady',
    whyUp: 'Some can\'t get any, so some will pay more', whyDown: 'There\'s food left over, so you cut the price', whyStay: 'What people want equals what you\'ll make',
    note: 'An assumption of this demo: the sign moves 1 yuan at a time.',
    say: (p, n, t) => `${p} yuan a serving: customers want ${n.want}, you'll make ${n.make}, ${t}` },
};

export function mount(root, lang) {
  const w = W[lang];
  let price = START;
  let which = 'plain';
  const X0 = 14; const X1 = 346; const AX = 58; const FULL = 220;
  const x = (v) => X0 + ((X1 - X0) * (v - LO)) / (HI - LO);
  const len = (v) => ((X1 - X0) * v) / FULL;
  const svg = stage(360, 238, w.label);
  const title = s('text', { x: X0, y: 16, class: 'big' });
  const ticks = [];
  for (let v = LO; v <= HI; v++) {
    ticks.push(s('line', { x1: x(v), x2: x(v), y1: AX - 4, y2: AX + 4, class: 'k-mut thin' }),
      s('text', { x: x(v), y: AX + 20, class: 'mid t-mut', text: String(v) }));
  }
  const signText = s('text', { y: AX - 14, class: 'mid t-acc' });
  const handle = s('circle', { cy: AX, r: 8, class: 'handle' });
  const wantText = s('text', { x: X0, y: 104, class: 't-acc' });
  const wantBar = s('rect', { x: X0, y: 109, height: 11, rx: 2, class: 'f-acc' });
  const makeText = s('text', { x: X0, y: 140 });
  const makeBar = s('rect', { x: X0, y: 145, height: 11, rx: 2, class: 'f-ink2' });
  const gapMark = s('rect', { y: 107, height: 51, class: 'f-warn', opacity: 0.12 });
  const gapText = s('text', { x: X0, y: 180 });
  const gap = s('g');
  svg.append(title, s('line', { x1: X0, x2: X1, y1: AX, y2: AX, class: 'k-rule', 'stroke-width': 3, 'stroke-linecap': 'round' }), ...ticks,
    gapMark, wantText, wantBar, makeText, makeBar, gapText, gap, signText, handle);

  const read = h('div', { class: 'rd' });
  const say = live();
  const tick = ticker(2, () => { const to = next(price, CASES[which]); if (to === price) return false; price = to; draw(); return next(price, CASES[which]) !== price; });
  const go = button(w.go, () => {
    if (reduced()) { price = walk(price, CASES[which]).pop(); draw(); return; }
    price = next(price, CASES[which]); draw(); tick.start();
  }, 'go');
  const cases = chips(w.cases, [['plain', w.plain], ['school', w.school], ['sheets', w.sheets]], which, (v) => { tick.stop(); which = v; draw(); });
  root.append(svg, h('div', { class: 'sc' }, go), h('div', { class: 'sc' }, cases), read, say);

  const set = (v) => { tick.stop(); price = clamp(Math.round(v / STEP) * STEP, LO, HI); draw(); };
  dragX(svg, (v) => { if (v != null) set(LO + ((v - X0) * (HI - LO)) / (X1 - X0)); });
  knob(handle, w.sign, { min: LO, max: HI, step: STEP, get: () => price, set, text: (v) => w.yuan(v) });

  function draw() {
    const n = night(price, CASES[which]);
    const state = n.short ? 'up' : n.left ? 'down' : 'stay';
    const t = n.short ? w.short(n.short) : n.left ? w.left(n.left) : w.even;
    title.textContent = w.title(price, t);
    title.setAttribute('class', `big${state === 'stay' ? ' t-acc' : ' t-warn'}`);
    handle.setAttribute('cx', x(price)); handle.sync?.();
    signText.setAttribute('x', clamp(x(price), 44, 316)); signText.textContent = `${w.sign} ${w.yuan(price)}`;
    wantText.textContent = w.want(n.want); wantBar.setAttribute('width', Math.max(1, len(n.want)));
    makeText.textContent = w.make(n.make); makeBar.setAttribute('width', Math.max(1, len(n.make)));
    gapMark.setAttribute('x', X0 + len(n.sold)); gapMark.setAttribute('width', len(n.short + n.left));
    gapText.textContent = n.short ? w.queue(n.short) : n.left ? w.over(n.left) : w.none;
    gapText.setAttribute('class', state === 'stay' ? 't-acc' : 't-warn');
    // one mark a serving: a dot for each person who goes without, a square for each serving left
    const PER = 30; const PITCH = 11;
    gap.replaceChildren(...Array.from({ length: n.short + n.left }, (_, k) => {
      const cx = X0 + 5 + (k % PER) * PITCH; const cy = 192 + Math.floor(k / PER) * PITCH;
      return n.short ? s('circle', { cx, cy, r: 4, class: 'f-warn' }) : s('rect', { x: cx - 4, y: cy - 4, width: 8, height: 8, rx: 1.5, class: 'f-mut' });
    }));
    go.disabled = state === 'stay';
    put(read,
      h('span', {}, w.sold, h('b', { text: `${n.sold}${w.unit}` })),
      h('span', { class: state === 'stay' ? 'acc' : 'warn' }, w.verdict, h('b', { text: w[state] })),
      h('span', {}, { up: w.whyUp, down: w.whyDown, stay: w.whyStay }[state]),
      h('span', {}, w.note));
    say.say(w.say(price, n, t));
  }
  draw();
}
