// 公地悲剧: the card's pasture. One more cow earns its owner 100 yuan a year; the grass it eats costs 200, split evenly
// among the families that share. Add a cow for yourself and you come out ahead; let the others do the same sum and
// every family ends up behind, though each cow, taken alone, still paid.
import { h, s, stage, chips, button, live, put } from './kit.mjs';

export const GAIN = 100;   // what one more cow earns its owner in a year
export const COST = 200;   // the grass it eats, lost by all the families together
export const MOST = 3;     // extra cows a family can add here

// What one more cow nets its owner when n families share: all of the gain, one nth of the cost.
export const marginal = (n) => GAIN - COST / n;
// Each family's net change for the year, given how many extra cows each keeps.
export function nets(cows) {
  const all = cows.reduce((a, b) => a + b, 0);
  return cows.map((c) => GAIN * c - (COST * all) / cows.length);
}
// All the families together: every cow, whoever owns it, loses the pasture COST - GAIN.
export const total = (cows) => (GAIN - COST) * cows.reduce((a, b) => a + b, 0);

const signed = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v))}`;
const W = {
  zh: { share: '共用的户数', n: (v) => `${v} 户`, me: '你添一头牛', rest: '别家各添一头', again: '重来', you: '你', others: '其余每户',
    axis: '一年净得（元）', cows: '多养的牛', next: '再添一头，你净得', mine: '你合计', each: '其余每户', all: '全体合计', unit: ' 元',
    label: '一根柱子一户，柱高是这户一年净得多少元；柱子下面的点是多养的牛',
    say: (m, a, o, t) => `你合计 ${m} 元，其余每户 ${o} 元，全体合计 ${t} 元；再添一头你净得 ${a} 元` },
  en: { share: 'Families sharing', n: (v) => `${v} families`, me: 'You add a cow', rest: 'The others add one each', again: 'Start over', you: 'You', others: 'Each other family',
    axis: 'Net for the year (yuan)', cows: 'Extra cows', next: 'One more cow nets you', mine: 'You so far', each: 'Each other family', all: 'All together', unit: ' yuan',
    label: 'One bar per family: its net yuan for the year. The dots under a bar are its extra cows',
    say: (m, a, o, t) => `You so far ${m} yuan, each other family ${o}, all together ${t}; one more cow nets you ${a}` },
};

export function mount(root, lang) {
  const w = W[lang];
  let n = 10;
  let cows = [];
  const X0 = 34; const X1 = 356; const Y0 = 118; const PX = 0.3;   // the zero line, and pixels per yuan
  const svg = stage(360, 262, w.label);
  const read = h('div', { class: 'rd' });
  const say = live();
  const me = button(w.me, () => { cows[0] += 1; draw(); }, 'go');
  const rest = button(w.rest, () => { for (let i = 1; i < n; i++) cows[i] += 1; draw(); });
  const again = button(w.again, () => { cows = new Array(n).fill(0); draw(); });
  const share = chips(w.share, [2, 10, 20].map((v) => [v, w.n(v)]), n, (v) => { n = v; start(); });
  root.append(svg, h('div', { class: 'sc' }, me, rest, again), h('div', { class: 'sc' }, share), read, say);

  // the first picture: you have added one cow and nobody else has
  function start() { cows = new Array(n).fill(0); cows[0] = 1; draw(); }
  function draw() {
    const net = nets(cows);
    const step = (X1 - X0) / n;
    const bw = Math.min(26, step * 0.7);
    const cx = (i) => X0 + step * (i + 0.5);
    const y = (v) => Y0 - v * PX;
    const bar = (i) => {
      const v = net[i];
      const cls = v < 0 ? 'f-warn' : i === 0 ? 'f-acc' : 'f-ink2';
      return s('rect', { x: cx(i) - bw / 2, y: Math.min(y(v), Y0), width: bw, height: Math.max(Math.abs(v) * PX, v === 0 ? 0 : 1), rx: 1.5, class: cls });
    };
    const dots = (i) => Array.from({ length: cows[i] }, (_, k) => s('circle', { cx: cx(i), cy: 240 + k * 7, r: 2.6, class: i === 0 ? 'f-acc' : 'f-mut' }));
    // one label for you and one for the others, who all stand the same
    const tag = (x, v, text, cls, anchor) => s('text', { x, y: v >= 0 ? y(v) - 5 : y(v) + 13, class: `${anchor} ${cls}`, text });
    const mid = (cx(1) + cx(n - 1)) / 2;
    svg.replaceChildren(
      s('text', { x: 0, y: 10, class: 't-mut', text: w.axis }),
      ...[-300, 0, 300].map((v) => s('text', { x: X0 - 6, y: y(v) + 4, class: 'end t-mut', text: signed(v) })),
      ...[-300, 300].map((v) => s('line', { x1: X0, x2: X1, y1: y(v), y2: y(v), class: 'k-rule thin dash' })),
      ...cows.map((_, i) => bar(i)),
      s('line', { x1: X0, x2: X1, y1: Y0, y2: Y0, class: 'k-mut' }),
      tag(cx(0), net[0], `${w.you} ${signed(net[0])}`, net[0] < 0 ? 't-warn' : 't-acc', cx(0) < 60 ? '' : 'mid'),
      tag(mid, net[1], `${w.others} ${signed(net[1])}`, net[1] < 0 ? 't-warn' : '', 'mid'),
      s('text', { x: 0, y: 230, class: 't-mut', text: w.cows }),
      ...cows.flatMap((_, i) => dots(i)),
    );
    me.disabled = cows[0] >= MOST;
    rest.disabled = cows[1] >= MOST;
    const all = total(cows);
    const val = (v) => `${signed(v)}${w.unit}`;
    put(read,
      h('span', { class: marginal(n) > 0 ? 'acc' : null }, w.next, h('b', { text: val(marginal(n)) })),
      h('span', { class: net[0] < 0 ? 'warn' : null }, w.mine, h('b', { text: val(net[0]) })),
      h('span', { class: net[1] < 0 ? 'warn' : null }, w.each, h('b', { text: val(net[1]) })),
      h('span', { class: all < 0 ? 'warn' : null }, w.all, h('b', { text: val(all) })),
    );
    say.say(w.say(signed(net[0]), signed(marginal(n)), signed(net[1]), signed(all)));
  }
  start();
}
