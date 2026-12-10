// 时间延迟: the card's shop. You want 12 cases on the shelf, customers now buy 8 a week (it was 4), and an order
// placed this week arrives two weeks later. The reader does the ordering, week by week, for twelve weeks; then the
// card's two rules can be replayed: fill the gap you see (orders swing between 0 and 16), or count what is already on
// the way (one order of 16, then 8 a week).
import { h, s, stage, button, slider, live, pts, put, key } from './kit.mjs';

export const TARGET = 12;      // the stock you want
export const DEMAND = 8;       // cases sold each week, up from 4
export const BEFORE = 4;       // what was sold, and ordered, each week before
export const DELAY = 2;        // weeks from order to delivery
export const WEEKS = 12;       // the card's chart runs twelve weeks
export const MOST = 24;        // an assumption of the demo: the most one order can be

// The end of week 1: last week's 4 arrived, 8 were sold, and another old order of 4 arrives next week.
export const start = () => ({ week: 1, stock: TARGET + BEFORE - DEMAND, next: BEFORE });
// Place this week's order and live through the next week: what was on the way arrives, customers buy what there is.
export function step(state, order) {
  const have = state.stock + state.next;
  const sold = Math.min(DEMAND, have);
  return { week: state.week + 1, stock: have - sold, next: order, sold };
}
// The card's rule: this week's demand plus the gap to 12, never below zero.
export const byGap = (state) => Math.max(0, DEMAND + TARGET - state.stock);
// The card's cure: stock plus what is on the way should make 28 (12 and two weeks of demand).
export const byTransit = (state) => Math.max(0, TARGET + DELAY * DEMAND - state.stock - state.next);
// A whole run: the stock at the end of each week, and the order placed that week (none in the last).
export function play(rule, weeks = WEEKS) {
  let state = start();
  const out = [];
  while (state.week < weeks) {
    const order = rule(state);
    out.push({ week: state.week, stock: state.stock, order });
    state = step(state, order);
  }
  out.push({ week: state.week, stock: state.stock, order: null });
  return out;
}
export const span = (list) => (list.length ? [Math.min(...list), Math.max(...list)] : null);
export const swing = (run) => ({ stock: span(run.map((r) => r.stock)), order: span(run.filter((r) => r.order != null).map((r) => r.order)) });

const W = {
  zh: { label: '一家店十二周的库存和订量', unit: ' 箱', order: '这周订多少', go: '下单，过一周', gap: '照卡上的订法', transit: '把在路上的货也算上', again: '重来',
    you: '你这周订', youSub: '两周后到', road: '在路上', roadSub: '下周到', shelf: '货架上', shelfSub: (v) => `想留 ${v} 箱`,
    title: (w, st) => `第 ${w} 周 · 卖了 8 箱，货架剩 ${st} 箱`, done: (w) => `第 ${w} 周 · 到头了`, colon: '：', week: (v) => `第 ${v} 周`,
    stock: '库存', orders: '上一单', range: (a, b) => (a === b ? `${a}` : `${a}–${b}`), mine: '你', ruleGap: '只补眼前缺口', ruleTransit: '算上在路上的',
    stockOf: '库存', orderOf: '订量', short: (v) => `有 ${v} 周货不够卖`,
    note: '演示假设：玩 12 周，一次最多订 24 箱；货不够时有多少卖多少，欠的不补。',
    say: (w, st, road) => `第 ${w} 周，货架剩 ${st} 箱，在路上 ${road} 箱`, end: (a, b) => `十二周走完：库存在 ${a} 到 ${b} 箱之间` },
  en: { label: 'One shop’s stock and orders over twelve weeks', unit: '', order: 'Order this week', go: 'Order, next week', gap: 'Order the card’s way', transit: 'Count what’s on the way', again: 'Start over',
    you: 'You order', youSub: 'arrives in 2 weeks', road: 'On the way', roadSub: 'arrives next week', shelf: 'On the shelf', shelfSub: (v) => `you want ${v}`,
    title: (w, st) => `Week ${w} · sold 8, ${st} left on the shelf`, done: (w) => `Week ${w} · that’s the run`, colon: ': ', week: (v) => `Week ${v}`,
    stock: 'Stock', orders: 'Last order', range: (a, b) => (a === b ? `${a}` : `${a}–${b}`), mine: 'You', ruleGap: 'Fill the gap you see', ruleTransit: 'Count what’s on the way',
    stockOf: 'stock', orderOf: 'orders', short: (v) => `ran short in ${v} week${v === 1 ? '' : 's'}`,
    note: 'Assumptions of this demo: twelve weeks, at most 24 cases an order; when stock runs short you sell what you have and the rest is lost.',
    say: (w, st, road) => `Week ${w}: ${st} on the shelf, ${road} on the way`, end: (a, b) => `Twelve weeks done: stock ran between ${a} and ${b}` },
};

export function mount(root, lang) {
  const w = W[lang];
  let state = start();
  let log = [];            // finished weeks: { week, stock, order }
  let short = 0;           // weeks the shelf could not cover demand
  let who = 'mine';        // whose run is on the stage: mine, gap, transit
  let pick = DEMAND;

  const X0 = 30; const X1 = 350; const Y0 = 112; const Y1 = 226;
  const svg = stage(360, 246, w.label);
  const title = s('text', { x: 0, y: 14, class: 'big' });
  // the pipeline: what you order now, what is on the way, what is on the shelf
  const TW = 104; const TY = 26; const TH = 54;
  const tile = (i, name, sub, cls) => {
    const x = i * (TW + 24);
    const num = s('text', { x: x + TW / 2, y: TY + 34, class: `big mid ${cls}` });
    const subText = s('text', { x: x + TW / 2, y: TY + 48, class: 'mid t-mut', text: sub });
    svg.append(s('rect', { x, y: TY, width: TW, height: TH, rx: 6, class: i === 2 ? 'f-soft' : 'f-blk' }),
      s('text', { x: x + TW / 2, y: TY + 15, class: 'mid', text: name }), num, subText);
    if (i < 2) svg.append(s('path', { d: `M${x + TW + 4} ${TY + TH / 2}h14m-5 -4l5 4l-5 4`, class: 'ln thin k-mut' }));
    return num;
  };
  const nOrder = tile(0, w.you, w.youSub, '');
  const nRoad = tile(1, w.road, w.roadSub, '');
  const nShelf = tile(2, w.shelf, w.shelfSub(TARGET), 't-acc');
  const grid = s('g');
  const lines = s('g');
  svg.append(title, grid, lines);

  const read = h('div', { class: 'rd' });
  const say = live();
  const num = (v) => `${v}${w.unit}`;
  const dial = slider(w.order, { min: 0, max: MOST, step: 1, value: pick, show: num }, (v) => { pick = v; draw(); });
  const go = button(w.go, () => {
    if (who !== 'mine' || state.week >= WEEKS) return;
    log.push({ week: state.week, stock: state.stock, order: pick });
    state = step(state, pick);
    if (state.sold < DEMAND) short += 1;
    draw();
  }, 'go');
  const restart = () => { state = start(); log = []; short = 0; who = 'mine'; };
  const replay = (name) => () => { who = who === name ? 'mine' : name; draw(); };   // press again to get your own run back
  const gap = button(w.gap, replay('gap'));
  const transit = button(w.transit, replay('transit'));
  const again = button(w.again, () => { restart(); pick = DEMAND; dial.set(pick); draw(); });
  root.append(svg, h('div', { class: 'sc' }, dial, go), h('div', { class: 'sc' }, gap, transit, again), read, say);

  function draw() {
    const mine = [...log, { week: state.week, stock: state.stock, order: null }];
    const run = who === 'mine' ? mine : play(who === 'gap' ? byGap : byTransit);
    const last = run[run.length - 1];
    const over = last.week >= WEEKS;
    const before = run[run.length - 2];
    // the tiles show the moment of ordering: for a replayed rule, the last order it placed
    const shownOrder = who === 'mine' ? (over ? null : pick) : null;
    nOrder.textContent = shownOrder == null ? '–' : num(shownOrder);
    nRoad.textContent = num(who === 'mine' ? state.next : before.order);
    nShelf.textContent = num(last.stock);
    title.textContent = over ? w.done(last.week) : w.title(last.week, last.stock);
    go.disabled = who !== 'mine' || over;
    dial.input.disabled = who !== 'mine' || over;
    gap.setAttribute('aria-pressed', String(who === 'gap'));
    transit.setAttribute('aria-pressed', String(who === 'transit'));

    const top = Math.max(24, ...run.map((r) => Math.max(r.stock, r.order ?? 0)), shownOrder ?? 0);
    const max = Math.ceil(top / 8) * 8;
    const x = (wk) => X0 + ((X1 - X0) * wk) / WEEKS;
    const y = (v) => Y1 - ((Y1 - Y0) * v) / max;
    const ticks = max > 48 ? [0, max / 2, max] : Array.from({ length: max / 8 + 1 }, (_, k) => k * 8);
    put(grid,
      ticks.flatMap((v) => [s('line', { x1: X0, x2: X1, y1: y(v), y2: y(v), class: 'k-rule thin' }), s('text', { x: X0 - 6, y: y(v) + 4, class: 'end t-mut', text: String(v) })]),
      [1, 4, 8, 12].map((v) => s('text', { x: x(v), y: Y1 + 15, class: 'mid t-mut', text: w.week(v) })),
      s('line', { x1: X0, x2: X1, y1: y(TARGET), y2: y(TARGET), class: 'k-acc thin dash' }));   // the 12 you want; the shelf tile names it
    // week 0 is the old steady state: 12 on the shelf, 4 ordered
    const stockPts = [[x(0), y(TARGET)], ...run.map((r) => [x(r.week), y(r.stock)])];
    const orders = [{ week: 0, order: BEFORE }, ...run.filter((r) => r.order != null)];
    if (shownOrder != null) orders.push({ week: last.week, order: shownOrder });
    put(lines,
      s('polyline', { points: pts(orders.map((r) => [x(r.week), y(r.order)])), class: 'ln k-ink dash' }),
      orders.map((r, k) => s('circle', { cx: x(r.week), cy: y(r.order), r: shownOrder != null && k === orders.length - 1 ? 4.5 : 2.5, class: shownOrder != null && k === orders.length - 1 ? 'handle' : 'f-ink' })),
      s('polyline', { points: pts(stockPts), class: 'ln k-acc' }),
      stockPts.map(([px, py]) => s('circle', { cx: px, cy: py, r: 3, class: 'f-acc' })));

    const row = (name, sw, cls) => {
      const r = name === 'mine' ? swing(mine) : swing(play(name === 'gap' ? byGap : byTransit));
      const label = { mine: w.mine, gap: w.ruleGap, transit: w.ruleTransit }[name];
      return h('span', { class: cls || null }, `${label}${w.colon}${w.stockOf}`, h('b', { text: w.range(...r.stock) }), ` ${w.orderOf}`, h('b', { text: r.order ? w.range(...r.order) : '–' }));
    };
    const mineOver = state.week >= WEEKS;
    put(read,
      key('f-acc', w.stock, num(last.stock), 'acc'),
      h('span', {}, h('i', { class: 'sw f-ink', 'aria-hidden': 'true' }), w.orders, h('b', { text: num(before?.order ?? BEFORE) })),
      log.length ? row('mine') : null,
      short ? h('span', { class: 'warn' }, w.short(short)) : null,
      who === 'gap' || mineOver ? row('gap') : null,
      who === 'transit' || mineOver ? row('transit') : null,
      h('span', {}, w.note));
    say.say(over ? w.end(...swing(run).stock) : w.say(last.week, last.stock, who === 'mine' ? state.next : before.order));
  }
  draw();
}
