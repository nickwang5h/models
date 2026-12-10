// 幸存者偏差: a hundred funds whose yearly returns are pure luck (average zero, give or take 20%). A fund that falls
// below 80% of its start closes and drops off the list. The funds still open look like winners; all of them together
// earned about nothing.
import { h, s, stage, button, toggle, live, rng, gauss, pts, put } from './kit.mjs';

export const FUNDS = 100;
export const YEARS = 10;
export const CUT = 0.8;     // a fund worth less than this (its start is 1) closes
export const SPREAD = 0.2;  // the yearly return: 0 on average, give or take this much

export const newFunds = (n = FUNDS) => Array.from({ length: n }, () => ({ v: [1], open: true }));
// One year: every open fund earns a lucky return; those that fall below the cut close and keep their last value.
export function year(funds, rand, spread = SPREAD) {
  for (const f of funds) {
    if (!f.open) continue;
    const r = Math.max(-0.95, gauss(rand) * spread);
    const v = f.v[f.v.length - 1] * (1 + r);
    f.v.push(v);
    if (v < CUT) f.open = false;
  }
  return funds;
}
// What a fund made from start to now (its last value), averaged over the open funds and over all of them.
export function averages(funds) {
  const last = (f) => f.v[f.v.length - 1];
  const open = funds.filter((f) => f.open);
  const mean = (list) => (list.length ? list.reduce((a, f) => a + last(f), 0) / list.length - 1 : 0);
  return { open: mean(open), all: mean(funds), nOpen: open.length };
}

const W = {
  zh: { next: '过一年', dead: '看看倒闭的', again: '重来', year: (n) => `第 ${n} 年`, open: (n) => `还开着的 ${n} 只`, all: (n) => `全部 ${n} 只`, avg: '平均赚',
    cut: '跌破这里就关门', label: '一百只基金每年的净值，跌破八成的关门', say: (n, k, o, a) => `第 ${n} 年，还开着 ${k} 只，平均赚 ${o}${a ? `；全部一百只平均 ${a}` : ''}` },
  en: { next: 'Next year', dead: 'Show the closed ones', again: 'Start over', year: (n) => `Year ${n}`, open: (n) => `${n} still open`, all: (n) => `All ${n}`, avg: 'made',
    cut: 'below this, it closes', label: 'A hundred funds, their value each year; those below 80% close', say: (n, k, o, a) => `Year ${n}: ${k} funds still open made ${o} on average${a ? `; all hundred made ${a}` : ''}` },
};
const signed = (v) => `${v >= 0 ? '+' : '−'}${Math.abs(Math.round(v * 100))}%`;

export function mount(root, lang) {
  const w = W[lang];
  let seed = 1;
  let rand = rng(seed);
  let funds = newFunds();
  let shown = false;
  let t = 0;
  const X0 = 10; const X1 = 350; const TOP = 26; const BOT = 196;
  const LO = Math.log(0.5); const HI = Math.log(4);
  const x = (k) => X0 + ((X1 - X0) * k) / YEARS;
  const y = (v) => BOT - ((BOT - TOP) * (Math.log(Math.min(4, Math.max(0.5, v))) - LO)) / (HI - LO);
  const svg = stage(360, 212, w.label);
  const lines = s('g');
  const cut = s('line', { x1: X0, x2: X1, y1: y(CUT), y2: y(CUT), class: 'k-warn thin dash' });
  const start = s('line', { x1: X0, x2: X1, y1: y(1), y2: y(1), class: 'k-mut thin' });
  const cutText = s('text', { x: X1, y: y(CUT) + 13, class: 'end t-warn', text: w.cut });
  const title = s('text', { x: X0, y: 14, class: 'big' });
  // where all hundred start, so year 0 is not an empty stage
  const origin = s('circle', { cx: X0, cy: y(1), r: 3.5, class: 'f-acc' });
  svg.append(start, cut, cutText, lines, origin, title);

  const read = h('div', { class: 'rd' });
  const say = live();
  const next = button(w.next, () => { if (t < YEARS) { year(funds, rand); t += 1; draw(); } }, 'go');
  const dead = toggle(w.dead, false, (v) => { shown = v; draw(); });
  const again = button(w.again, () => { seed += 1; rand = rng(seed); funds = newFunds(); t = 0; draw(); });
  root.append(svg, h('div', { class: 'sc' }, next, dead, again), read, say);

  function draw() {
    const n = t;
    lines.replaceChildren(...funds.filter((f) => f.open || shown).map((f) => s('polyline', {
      points: pts(f.v.map((v, k) => [x(k), y(v)])),
      class: `ln thin ${f.open ? 'k-acc' : 'k-mut dash'}`, 'stroke-opacity': f.open ? 0.55 : 0.5,
    })));
    title.textContent = w.year(n);
    next.disabled = n >= YEARS;
    const a = averages(funds);
    put(read,
      h('span', { class: 'acc' }, `${w.open(a.nOpen)} · ${w.avg}`, h('b', { text: signed(a.open) })),
      shown ? h('span', { class: 'warn' }, `${w.all(FUNDS)} · ${w.avg}`, h('b', { text: signed(a.all) })) : null,
    );
    say.say(w.say(n, a.nOpen, signed(a.open), shown ? signed(a.all) : null));
  }
  draw();
}
