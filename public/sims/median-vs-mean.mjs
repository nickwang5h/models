// 中位数与平均数: the card's team of five on 5000, 6000, 7000, 8000 and 24000 yuan a month, one bar each. Drag the top
// earner's pay: the mean follows it (every yuan goes into the sum), the median stays on the person in the middle.
import { h, s, stage, button, live, dragX, clamp, knob, put } from './kit.mjs';

export const PAY = [5000, 6000, 7000, 8000, 24000];
export const RAISE = 50000;   // the card's raise for the top earner: the mean goes up 10,000, the median not at all
export const TOP_MIN = 8000;  // the top earner stays the top earner
export const TOP_MAX = PAY[4] + RAISE;

export const mean = (list) => list.reduce((t, v) => t + v, 0) / list.length;
export function median(list) {
  const a = [...list].sort((p, q) => p - q);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}
// How many earn less than the mean.
export const below = (list) => { const m = mean(list); return list.filter((v) => v < m).length; };
// The team with the top earner on `top`.
export const team = (top) => [...PAY.slice(0, 4), top];

const W = {
  zh: { num: (v) => String(Math.round(v)), mean: '平均数', median: '中位数', under: '不到平均数的', of: (n) => `${n} 人`, raise: '给他涨 5 万', reset: '回到 24000',
    top: '最高那人的月薪', topText: (v) => `${v} 元`, label: '五个人的月薪，一人一条；拖最高那一条的右端',
    say: (top, m, md, n) => `最高那人 ${top} 元：平均数 ${m} 元，中位数 ${md} 元，五人里 ${n} 人不到平均数` },
  en: { num: (v) => Math.round(v).toLocaleString('en-US'), mean: 'Mean', median: 'Median', under: 'Earn less than the mean', of: (n) => `${n} of 5`, raise: 'Give a 50,000 raise', reset: 'Back to 24,000',
    top: 'The top earner’s monthly pay', topText: (v) => `${v} yuan`, label: 'Monthly pay of five people, one bar each; drag the right end of the longest bar',
    say: (top, m, md, n) => `Top earner on ${top} yuan: mean ${m}, median ${md}, ${n} of the five earn less than the mean` },
};

export function mount(root, lang) {
  const w = W[lang];
  let top = PAY[4];
  const X0 = 48; const X1 = 346; const HI = 80000; const STEP = 1000;
  const TOP = 26; const ROW = 22; const BAR = 12; const END = TOP + 5 * ROW;
  const x = (v) => X0 + ((X1 - X0) * v) / HI;
  const svg = stage(360, END + 34, w.label);
  const ticks = [0, 20000, 40000, 60000, 80000].flatMap((v) => [
    s('line', { x1: x(v), x2: x(v), y1: TOP - 4, y2: END, class: 'k-rule thin' }),
    s('text', { x: x(v), y: END + 30, class: v === HI ? 'end t-mut' : v ? 'mid t-mut' : 't-mut', text: w.num(v) }),
  ]);
  const rows = PAY.map((v, k) => ({
    bar: s('rect', { x: X0, y: TOP + k * ROW, width: x(v) - X0, height: BAR, rx: 2, class: k === 2 ? 'f-acc' : k === 4 ? 'f-ink' : 'f-mut' }),
    text: s('text', { x: X0 - 6, y: TOP + k * ROW + 10, class: k === 2 ? 'end t-acc' : 'end', text: w.num(v) }),
  }));
  const medLine = s('line', { y1: TOP - 6, y2: END, class: 'ln k-acc' });
  const medText = s('text', { y: 12, class: 'mid t-acc' });
  const meanLine = s('line', { y1: TOP - 6, y2: END + 4, class: 'ln k-warn dash' });
  const meanText = s('text', { y: END + 15, class: 'mid t-warn' });
  const grip = s('circle', { cy: TOP + 4 * ROW + BAR / 2, r: 7, class: 'handle' });
  svg.append(...ticks, ...rows.flatMap((r) => [r.bar, r.text]), medLine, medText, meanLine, meanText, grip);
  const set = (v) => { top = clamp(Math.round(v / STEP) * STEP, TOP_MIN, TOP_MAX); draw(); };
  dragX(svg, (px) => { if (px != null) set(((px - X0) * HI) / (X1 - X0)); });
  knob(grip, w.top, { min: TOP_MIN, max: TOP_MAX, step: STEP, get: () => top, set, text: (v) => w.topText(w.num(v)) });

  const read = h('div', { class: 'rd' });
  const say = live();
  const raise = button(w.raise, () => set(PAY[4] + RAISE), 'go');
  const reset = button(w.reset, () => set(PAY[4]));
  root.append(svg, h('div', { class: 'sc' }, raise, reset), read, say);

  function draw() {
    const list = team(top);
    const m = mean(list); const md = median(list); const n = below(list);
    rows[4].bar.setAttribute('width', x(top) - X0);
    rows[4].text.textContent = w.num(top);
    grip.setAttribute('cx', x(top)); grip.sync?.();
    for (const [line, text, v, word] of [[medLine, medText, md, w.median], [meanLine, meanText, m, w.mean]]) {
      line.setAttribute('x1', x(v)); line.setAttribute('x2', x(v));
      text.setAttribute('x', Math.max(x(v), X0 + 30)); text.textContent = `${word} ${w.num(v)}`;
    }
    raise.disabled = top === PAY[4] + RAISE;
    reset.disabled = top === PAY[4];
    put(read,
      h('span', { class: 'warn' }, w.mean, h('b', { text: w.num(m) })),
      h('span', { class: 'acc' }, w.median, h('b', { text: w.num(md) })),
      h('span', {}, w.under, h('b', { text: w.of(n) })));
    say.say(w.say(w.num(top), w.num(m), w.num(md), n));
  }
  draw();
}
