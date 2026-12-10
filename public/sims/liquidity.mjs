// 流动性: the card's buy orders, lined up from the highest bid down: 50 shares at 99 yuan, 50 at 95, 100 at 90. Selling
// eats them from the top, so 200 shares at once fetch 18,700 yuan, 93.5 a share, 5.5 less than the 99 on the screen.
// The card's two other cases: 50 shares' worth of 99-yuan orders come back every day, so 50 a day all go at 99; and
// when other holders sell first, the 99 and 95 orders are gone and only the 100 shares at 90 are left.
import { h, s, stage, chips, slider, live, put } from './kit.mjs';

export const BOOK = [[99, 50], [95, 50], [90, 100]];   // [bid, shares], best first
export const TOP = BOOK[0][0];                           // the price on the screen
export const REFILL = 50;                                // shares of 99-yuan orders that come back each day
export const MAX = 200;
export const STEP = 10;

// Sells n shares into a list of orders, best first. Each fill says how much of that order was taken.
export function sell(n, book = BOOK) {
  let left = n;
  const fills = book.map(([price, shares]) => {
    const taken = Math.min(left, shares);
    left -= taken;
    return { price, shares, taken };
  });
  const sold = n - left;
  const cash = fills.reduce((sum, f) => sum + f.price * f.taken, 0);
  const hit = fills.filter((f) => f.taken > 0);
  return { fills, sold, unsold: left, cash, avg: sold ? cash / sold : 0, last: hit.length ? hit[hit.length - 1].price : null,
    short: sold * TOP - cash, shortEach: sold ? TOP - cash / sold : 0 };
}
// Selling no more each day than the 99-yuan orders that come back: one day's order per row.
export function overDays(n) {
  const days = Math.ceil(n / REFILL);
  return { days, ...sell(n, Array.from({ length: Math.max(days, MAX / REFILL) }, () => [TOP, REFILL])) };
}
// What is left of the book once other sellers have used up the 99 and 95 orders.
export const CROWD = BOOK.slice(2);
export const crowd = (n) => sell(n, CROWD);

const two = (v) => String(+v.toFixed(2));
const W = {
  zh: { shares: '要卖的股数', n: (v) => `${v} 股`, mode: '怎么卖', modes: { once: '一天卖完', days: '每天卖 50 股', crowd: '别人先卖了' },
    head: { once: '买单从高到低排着，你从最高的吃起', days: '假设每天都补回 50 股 99 元的买单', crowd: '别人同一天先卖，吃光了 99 元和 95 元两档' },
    order: (p, q) => `${q} 股出 ${p} 元`, day: (d, p, q) => `第 ${d} 天 · ${q} 股出 ${p} 元`, took: (q) => `卖给它 ${q} 股`, gone: '别人先卖掉了',
    last: '最后一股', avg: '每股均价', cash: '共拿到', short: '比按 99 元算少拿', yuan: (v) => `${v} 元`, each: (v) => `每股少 ${v} 元`,
    need: '要卖', nDays: (d) => `${d} 天`, unsold: (q) => `还有 ${q} 股没有买单接：再降一截价，或者继续等`,
    sum: (r, n) => `卖 ${n} 股：共拿到 ${r.cash} 元，均价 ${two(r.avg)} 元，比按 99 元算少拿 ${r.short} 元，每股少 ${two(r.shortEach)} 元。`,
    sumDays: (r, n) => `每天卖 50 股，${n} 股要卖 ${r.days} 天，全按 99 元成交，共拿到 ${r.cash} 元。`,
    label: '买单按出价从高到低排成几行，卖出的股数从最高一档往下吃' },
  en: { shares: 'Shares to sell', n: (v) => `${v}`, mode: 'How you sell', modes: { once: 'All in one day', days: '50 a day', crowd: 'Others sold first' },
    head: { once: 'Buy orders from the highest bid down; you start at the top', days: 'Suppose 50 shares of 99-yuan orders come back every day', crowd: 'Others sold first today and used up the 99 and 95 orders' },
    order: (p, q) => `${q} shares bid at ${p}`, day: (d, p, q) => `Day ${d} · ${q} shares bid at ${p}`, took: (q) => `${q} sold here`, gone: 'taken by other sellers',
    last: 'Last share', avg: 'Average', cash: 'You get', short: 'Less than at 99', yuan: (v) => `${v.toLocaleString('en-US')} yuan`, each: (v) => `${v} less per share`,
    need: 'It takes', nDays: (d) => `${d} ${d === 1 ? 'day' : 'days'}`, unsold: (q) => `No buy order for the other ${q} shares: cut the price another notch, or keep waiting`,
    sum: (r, n) => `Selling ${n} shares: ${r.cash.toLocaleString('en-US')} yuan in total, an average of ${two(r.avg)}, ${r.short.toLocaleString('en-US')} less than at 99, ${two(r.shortEach)} less per share.`,
    sumDays: (r, n) => `At 50 a day, ${n} shares take ${r.days} ${r.days === 1 ? 'day' : 'days'}, all go at 99, ${r.cash.toLocaleString('en-US')} yuan in total.`,
    label: 'Buy orders in rows from the highest bid down; the shares you sell use them up from the top' },
};

export function mount(root, lang) {
  const w = W[lang];
  let n = MAX;
  let mode = 'once';
  const WD = 360; const H = 210; const PX = WD / 100;   // the biggest order, 100 shares, spans the stage
  const svg = stage(WD, H, w.label);
  const head = s('text', { x: 0, y: 13, class: 't-mut' });
  const rows = s('g');
  svg.append(head, rows);
  const read = h('div', { class: 'rd' });
  const say = live();
  const many = slider(w.shares, { min: STEP, max: MAX, step: STEP, value: n, show: w.n }, (v) => { n = v; draw(); });
  const how = chips(w.mode, Object.entries(w.modes), mode, (v) => { mode = v; draw(); });
  root.append(svg, h('div', { class: 'sc' }, many), h('div', { class: 'sc' }, how), read, say);

  function row(y, bh, label, right, shares, taken, cls, off) {
    return s('g', null,
      s('text', { x: 0, y: y + 12, class: off ? 't-mut' : null, text: label }),
      s('text', { x: WD, y: y + 12, class: `end ${off ? 't-mut' : taken ? (cls === 'f-warn' ? 't-warn' : 't-acc') : 't-mut'}`, text: right }),
      s('rect', { x: 0, y: y + 18, width: shares * PX, height: bh, rx: 2, class: off ? 'f-blk' : 'f-rule' }),
      taken ? s('rect', { x: 0, y: y + 18, width: taken * PX, height: bh, rx: 2, class: cls }) : null);
  }
  function draw() {
    head.textContent = w.head[mode];
    const r = mode === 'days' ? overDays(n) : mode === 'crowd' ? crowd(n) : sell(n);
    const list = [];
    if (mode === 'days') {
      r.fills.slice(0, 4).forEach((f, k) => list.push(row(24 + k * 46, 14, w.day(k + 1, f.price, f.shares), f.taken ? w.took(f.taken) : '', f.shares, f.taken, 'f-acc')));
    } else {
      const gone = mode === 'crowd' ? BOOK.slice(0, 2) : [];
      gone.forEach(([p, q], k) => list.push(row(24 + k * 60, 22, w.order(p, q), w.gone, q, 0, '', true)));
      r.fills.forEach((f, k) => list.push(row(24 + (k + gone.length) * 60, 22, w.order(f.price, f.shares), f.taken ? w.took(f.taken) : '', f.shares, f.taken, f.price === TOP ? 'f-acc' : 'f-warn')));
    }
    put(rows, list);
    const item = (text, value, cls) => h('span', { class: cls || null }, text, h('b', { text: value }));
    put(read,
      mode === 'days' ? item(w.need, w.nDays(r.days)) : item(w.last, w.yuan(r.last)),
      item(w.avg, w.yuan(two(r.avg))),
      item(w.cash, w.yuan(r.cash)),
      item(w.short, `${w.yuan(r.short)} · ${w.each(two(r.shortEach))}`, r.short ? 'warn' : 'acc'),
      r.unsold ? h('span', { class: 'warn', text: w.unsold(r.unsold) }) : null);
    say.say((mode === 'days' ? w.sumDays(r, n) : w.sum(r, r.sold)) + (r.unsold ? ` ${w.unsold(r.unsold)}` : ''));
  }
  draw();
}
