// 复利: ten thousand at a yearly rate, the interest left in. Each year's bar is split into the principal, the interest
// the principal earns (what taking the interest out every year would give), and the interest earned by interest.
import { h, s, stage, chips, slider, live, dragX, clamp, money, key, put } from './kit.mjs';

export const PRINCIPAL = 10000;
export const YEARS = 50;

// After n years at rate r (0.1 is 10%): the principal, the simple interest on it, and the interest on interest.
export function split(r, n, p = PRINCIPAL) {
  const total = p * (1 + r) ** n;
  const interest = p * r * n;
  return { principal: p, interest, onInterest: total - p - interest, total };
}

const W = {
  zh: { year: (n) => `第 ${n} 年`, years: '年数', rate: '年利率', p: '本金', i: '利息', ii: '利息生的利息',
    say: (n, t, ii) => `第 ${n} 年，账户 ${t}，其中利息生的利息 ${ii}`, label: '一万元每年的账户，分成本金、利息、利息生的利息三层' },
  en: { year: (n) => `Year ${n}`, years: 'Years', rate: 'Rate', p: 'Principal', i: 'Interest', ii: 'Interest on interest',
    say: (n, t, ii) => `Year ${n}: the account holds ${t}, of which ${ii} is interest on interest`, label: 'Ten thousand, year by year, in three layers: principal, interest, interest on interest' },
};

export function mount(root, lang) {
  const w = W[lang];
  let r = 0.1;
  let year = 30;
  const X0 = 6; const X1 = 354; const TOP = 34; const BOT = 206;
  const bw = (X1 - X0) / (YEARS + 1);
  const svg = stage(360, 222, w.label);
  const bars = Array.from({ length: YEARS + 1 }, (_, n) => {
    const g = s('g');
    const parts = ['f-ink2', 'f-mut', 'f-acc'].map((cls) => s('rect', { class: cls, x: (X0 + n * bw + 0.6).toFixed(1), width: (bw - 1.2).toFixed(1) }));
    g.append(...parts);
    svg.append(g);
    return { g, parts };
  });
  const base = s('line', { x1: X0, x2: X1, y1: BOT, y2: BOT, class: 'k-mut thin' });
  const mark = s('line', { y1: TOP - 4, y2: BOT, class: 'k-acc thin dash' });
  const title = s('text', { x: X0, y: 15, class: 'big' });
  const total = s('text', { x: X0, y: 29, class: 't-acc' });
  const ticks = [0, 10, 20, 30, 40, 50].map((n) => s('text', { x: X0 + (n + 0.5) * bw, y: BOT + 13, class: 'mid t-mut', text: String(n) }));
  svg.append(base, mark, title, total, ...ticks);

  const legend = h('div', { class: 'rd' });
  const say = live();
  const years = slider(w.years, { min: 0, max: YEARS, value: year }, (v) => { year = v; draw(); });
  const rates = chips(w.rate, [[0.05, '5%'], [0.1, '10%']], r, (v) => { r = v; draw(); });
  root.append(svg, h('div', { class: 'sc' }, h('div', { class: 'grow' }, years), rates), legend, say);

  dragX(svg, (x) => {
    if (x == null) return;
    year = clamp(Math.floor((x - X0) / bw), 0, YEARS);
    years.set(year);
    draw();
  });

  function draw() {
    // the scale follows the chosen year, so the three layers stay readable from year 1 to year 50
    const top = split(r, year).total;
    const y = (v) => ((BOT - TOP) * v) / top;
    bars.forEach(({ g, parts }, n) => {
      g.style.display = n > year ? 'none' : '';
      if (n > year) return;
      const v = split(r, n);
      let at = BOT;
      [v.principal, v.interest, v.onInterest].forEach((part, k) => {
        const hgt = Math.max(0, y(part));
        at -= hgt;
        parts[k].setAttribute('y', at.toFixed(2));
        parts[k].setAttribute('height', hgt.toFixed(2));
      });
    });
    const x = X0 + (year + 0.5) * bw;
    mark.setAttribute('x1', x); mark.setAttribute('x2', x);
    const v = split(r, year);
    title.textContent = `${w.year(year)} · ${money(v.total, lang)}`;
    total.textContent = `${w.ii} ${Math.round((100 * v.onInterest) / v.total)}%`;
    put(legend, key('f-ink2', w.p, money(v.principal, lang)), key('f-mut', w.i, money(v.interest, lang)), key('f-acc', w.ii, money(v.onInterest, lang), 'acc'));
    say.say(w.say(year, money(v.total, lang), money(v.onInterest, lang)));
  }
  draw();
}
