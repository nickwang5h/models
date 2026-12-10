// 帕累托效率: the card's apples and oranges. You hold 4 apples, the neighbor 4 oranges, and you swap one for one.
// For each successive orange the card says how many apples it is worth to you (3, 2.2, 1.6, 1.1) and to him
// (0.4, 0.6, 0.8, 1.4). A swap pays you what the orange is worth to you less the apple you hand over, and pays him
// that apple less what the orange was worth to him. Three swaps pay both; the fourth costs him 0.4.
import { h, s, stage, button, live, put, key } from './kit.mjs';

export const START = 4; // apples you start with, oranges he starts with
export const GIVE = [3, 2.2, 1.6, 1.1]; // apples you would give for the 1st … 4th orange
export const ASK = [0.4, 0.6, 0.8, 1.4]; // apples he wants for it
const r1 = (v) => Math.round(v * 10) / 10;

// What swap number i (0-based) pays each side, in apples, at one for one.
export const gain = (i) => ({ you: r1(GIVE[i] - 1), him: r1(1 - ASK[i]) });
export const paysBoth = (i) => i < GIVE.length && gain(i).you > 0 && gain(i).him > 0;
// How many swaps both agree to before one of them would lose.
export function willing() {
  let k = 0;
  while (paysBoth(k)) k += 1;
  return k;
}
// Who holds what after k swaps.
export const holdings = (k) => ({ you: { apples: START - k, oranges: k }, him: { apples: k, oranges: START - k } });
// Each side's total gain after k swaps.
export function totals(k) {
  let you = 0; let him = 0;
  for (let i = 0; i < k; i++) { you += gain(i).you; him += gain(i).him; }
  return { you: r1(you), him: r1(him) };
}

const W = {
  zh: {
    you: '你', him: '邻居', swap: '再换一个', wont: '他不肯换了', force: '硬换一个', again: '重来',
    hold: (a, o) => `${a} 个苹果、${o} 个橙子`, nth: (i) => `第 ${i} 个`,
    apple: '苹果', orange: '橙子', done: (k) => (k ? `换了 ${k} 个` : '还没换'),
    next: (y, m) => `下一个：你赚 ${y}，邻居赚 ${m}`, top: '到顶了：没法再让一个人更好而不让另一个更差',
    forced: (y, m) => `硬换第 4 个：你只多赚 ${y}，邻居亏 ${m}`,
    chart: '每换一个各赚多少（折成苹果）', ty: '你一共赚', tm: '邻居一共赚', unit: () => ' 个苹果',
    how: '赚的 = 这个橙子在自己心里值几个苹果，和换它的那 1 个苹果之间的差',
    label: '上面是两人手里的水果，方块是苹果，圆是橙子；下面是每换一个橙子两人各赚多少',
    say: (k, y, m) => `换了 ${k} 个，你一共赚 ${y}，邻居一共赚 ${m}`,
  },
  en: {
    you: 'You', him: 'Neighbor', swap: 'Swap one more', wont: "He won't swap", force: 'Force one more', again: 'Start over',
    hold: (a, o) => `${a} apple${a === 1 ? '' : 's'}, ${o} orange${o === 1 ? '' : 's'}`, nth: (i) => ['1st', '2nd', '3rd', '4th'][i - 1],
    apple: 'Apple', orange: 'Orange', done: (k) => (k ? `${k} swapped` : 'No swaps yet'),
    next: (y, m) => `Next swap: you gain ${y}, he gains ${m}`, top: 'As good as it gets: nobody can gain unless someone loses',
    forced: (y, m) => `Forced 4th swap: you gain only ${y}, he loses ${m}`,
    chart: 'Gain from each swap, in apples', ty: 'You gained', tm: 'Neighbor gained', unit: (v) => (Math.abs(v) === 1 ? ' apple' : ' apples'),
    how: 'Gain = what the orange is worth to each of you, against the 1 apple it is swapped for',
    label: 'Top: what each of you holds, squares for apples and circles for oranges. Below: what each swap pays each of you',
    say: (k, y, m) => `${k} swapped. You gained ${y} in all, the neighbor ${m}`,
  },
};
const num = (v) => String(Math.abs(v));
const signed = (v) => (v === 0 ? '0' : `${v < 0 ? '−' : '+'}${num(v)}`);

export function mount(root, lang) {
  const w = W[lang];
  const stop = willing();
  let k = 0;
  const svg = stage(360, 300, w.label);
  const piles = s('g'); const bars = s('g');
  const holdYou = s('text', { x: 8, y: 72 }); const holdHim = s('text', { x: 196, y: 72 });
  const head = s('text', { x: 8, y: 104, class: 'big' });
  const line = s('text', { x: 8, y: 122 });
  const Z = 246; const PX = 46; // zero line and pixels per apple
  svg.append(
    s('text', { x: 8, y: 14, class: 'big', text: w.you }), s('text', { x: 196, y: 14, class: 'big', text: w.him }),
    piles, holdYou, holdHim, head, line, bars,
    s('line', { x1: 8, x2: 352, y1: Z, y2: Z, class: 'k-ink2 thin' }),
    s('text', { x: 352, y: 144, class: 'end t-mut', text: w.chart }),
  );
  const read = h('div', { class: 'rd' });
  const say = live();
  const go = button(w.swap, () => { if (k < stop) { k += 1; draw(); } }, 'go');
  const force = button(w.force, () => { if (k >= stop && k < START) { k += 1; draw(); } });
  const again = button(w.again, () => { k = 0; draw(); });
  root.append(svg, h('div', { class: 'sc' }, go, force, again), read, say);

  const fruit = (x, orange) => (orange
    ? s('circle', { cx: x + 15, cy: 39, r: 14, class: 'f-acc' })
    : s('rect', { x: x + 1, y: 25, width: 28, height: 28, rx: 5, class: 'f-mut' }));
  function draw() {
    const hold = holdings(k);
    put(piles,
      Array.from({ length: START }, (_, i) => fruit(8 + i * 38, i >= hold.you.apples)),
      Array.from({ length: START }, (_, i) => fruit(196 + i * 38, i >= hold.him.apples)));
    holdYou.textContent = w.hold(hold.you.apples, hold.you.oranges);
    holdHim.textContent = w.hold(hold.him.apples, hold.him.oranges);
    const over = k > stop;
    head.textContent = w.done(k);
    const g = gain(Math.min(k, START - 1));
    line.textContent = over ? w.forced(num(gain(k - 1).you), num(gain(k - 1).him)) : k === stop ? w.top : w.next(num(g.you), num(g.him));
    line.setAttribute('class', over ? 't-warn' : k === stop ? 't-acc' : '');
    put(bars, GIVE.map((_, i) => {
      const cx = 51 + i * 86; const d = gain(i); const did = i < k;
      const bar = (x, v, mine) => {
        const top = Math.min(Z, Z - v * PX); const hgt = Math.abs(v) * PX;
        const tone = v < 0 ? 'warn' : mine ? 'acc' : 'ink2';
        return [
          s('rect', { x, y: top, width: 26, height: hgt, rx: 2, class: did ? `f-${tone}` : `f-paper k-${tone} thin dash` }),
          s('text', { x: x + 13, y: v < 0 ? Z + hgt + 13 : top - 5, class: `mid${v < 0 ? ' t-warn' : mine ? ' t-acc' : ''}`, text: signed(v) }),
        ];
      };
      return [bar(cx - 29, d.you, true), bar(cx + 3, d.him, false),
        s('text', { x: cx, y: 292, class: `mid${did ? '' : ' t-mut'}`, text: w.nth(i + 1) })].flat();
    }).flat());
    go.disabled = k >= stop;
    go.textContent = k >= stop ? w.wont : w.swap;
    force.disabled = k < stop || k >= START;
    const t = totals(k);
    put(read,
      key('f-acc', w.ty, `${signed(t.you)}${w.unit(t.you)}`, 'acc'),
      key('f-ink2', w.tm, `${signed(t.him)}${w.unit(t.him)}`, over ? 'warn' : ''),
      key('f-mut', w.apple), key('f-acc', w.orange),
      h('span', { text: w.how }));
    say.say(w.say(k, num(t.you), signed(t.him)));
  }
  draw();
}
