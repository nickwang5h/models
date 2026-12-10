// 复现危机与发表偏倚: the card's twenty labs. An effect that isn't there; each lab runs one small study, and what it
// measures is the truth plus luck. The studies that clear the 5% bar are published, the rest go in the drawer. Read
// only the journal and the effect looks solid; open the drawer and the average is about nothing.
import { h, s, stage, chips, button, toggle, live, rng, gauss, put } from './kit.mjs';

export const LABS = 20;
export const ALPHA = 0.05;
// A study's luck has spread 1 (one standard error). Only 5% of studies of nothing land above this by chance.
export const BAR = 1.6449;
export const SMALL = 0.5;   // the "small real effect" setting: half a standard error
export const SEED = 4;

// n labs each measure an effect whose true size is `effect`: the measured size, and whether it clears the bar.
export function labs(n, rand, effect = 0) {
  return Array.from({ length: n }, () => {
    const d = effect + gauss(rand);
    return { d, pub: d > BAR };
  });
}
const mean = (list) => (list.length ? list.reduce((t, v) => t + v, 0) / list.length : null);
// What the journal shows and what all the studies show.
export function summary(list) {
  const pub = list.filter((l) => l.pub);
  return { published: pub.length, drawer: list.length - pub.length, pubMean: mean(pub.map((l) => l.d)), allMean: mean(list.map((l) => l.d)) };
}
// The card's reckoning: of 1,000 ideas 100 are true and half of those are detected; the 900 false ones pass 5% of the time.
export function positives(ideas = 1000, trueShare = 0.1, power = 0.5, alpha = ALPHA) {
  const real = ideas * trueShare * power;
  const fake = ideas * (1 - trueShare) * alpha;
  return { real, fake, all: real + fake, fakeShare: fake / (real + fake) };
}

const W = {
  zh: { many: '几家实验室', n: (v) => `${v} 家`, truth: '真实效应', none: '没有效应', small: '效应很小', again: '再做一批', open: '打开抽屉',
    zero: '真实效应', bar: '过线', axis: '每个点是一家测出的效应，一次实验的误差算 1', journal: '期刊上', papers: (v) => `${v} 篇`, pubMean: '发表的平均效应', allMean: '全部实验平均',
    note: '演示假设（卡上没有这两个数）：过线按单侧 5% 算，要高出 1.64 个误差；「效应很小」取 0.5 个误差',
    drawer: '抽屉里', shut: (v) => `${v} 份没人看到`, shown: (v) => `${v} 份`, real: '真实效应', nothing: '这批没有一家过线',
    label: '一条数轴：每个点是一家实验室测出的效应，过线的发表，其余进抽屉',
    say: (n, p, pm, am, open) => `${n} 家实验室，${p} 家过线发表${pm == null ? '' : `，发表的平均效应 ${pm}`}${open ? `，全部实验平均 ${am}` : ''}` },
  en: { many: 'Labs', n: (v) => `${v}`, truth: 'True effect', none: 'No real effect', small: 'A small real effect', again: 'Run a new batch', open: 'Open the drawer',
    zero: 'true effect', bar: 'the bar', axis: 'Each dot: the effect one lab measured, in standard errors', journal: 'In the journal', papers: (v) => `${v} paper${v === 1 ? '' : 's'}`, pubMean: 'Published effect, average', allMean: 'All studies, average',
    note: 'Assumptions of this demo, not numbers from the card: the bar is a one-sided 5% test, 1.64 standard errors up; the “small” effect is 0.5 standard errors',
    drawer: 'In the drawer', shut: (v) => `${v} unseen`, shown: (v) => `${v}`, real: 'True effect', nothing: 'No lab cleared the bar this time',
    label: 'A number line: each dot is the effect one lab measured; those past the bar are published, the rest go in the drawer',
    say: (n, p, pm, am, open) => `${n} labs, ${p} published${pm == null ? '' : `; published effects average ${pm}`}${open ? `; all studies average ${am}` : ''}` },
};
const two = (v) => (Math.abs(v) < 0.005 ? '0.00' : v.toFixed(2).replace('-', '−'));

export function mount(root, lang) {
  const w = W[lang];
  let n = LABS;
  let effect = 0;
  let open = false;
  const rand = rng(SEED);
  let list = labs(n, rand, effect);
  const LO = -3.6; const HI = 4.4; const X0 = 8; const X1 = 352; const BASE = 122; const TOP = 30;
  const x = (v) => X0 + ((X1 - X0) * (Math.min(HI, Math.max(LO, v)) - LO)) / (HI - LO);
  const svg = stage(360, 152, w.label);
  const dots = s('g');
  const marks = s('g');
  svg.append(marks, s('line', { x1: X0, x2: X1, y1: BASE, y2: BASE, class: 'k-rule', 'stroke-width': 2 }), dots);

  const read = h('div', { class: 'rd' });
  const say = live();
  const again = button(w.again, () => { list = labs(n, rand, effect); draw(); });
  const drawer = toggle(w.open, open, (v) => { open = v; draw(); }, 'go');
  const many = chips(w.many, [[20, w.n(20)], [200, w.n(200)]], n, (v) => { n = v; list = labs(n, rand, effect); draw(); });
  const truth = chips(w.truth, [[0, w.none], [SMALL, w.small]], effect, (v) => { effect = v; list = labs(n, rand, effect); draw(); });
  root.append(svg, h('div', { class: 'sc' }, drawer, again), h('div', { class: 'sc' }, many, truth), read, say);

  function draw() {
    const sum = summary(list);
    // dots pile up in columns a quarter of a unit wide; the drawer's stay hidden until it is opened
    const BIN = 0.25;
    const col = (d) => Math.round(Math.min(HI, Math.max(LO, d)) / BIN);
    const piles = {};
    for (const l of list) piles[col(l.d)] = (piles[col(l.d)] ?? 0) + 1;
    const r = n > 50 ? 3 : 5;
    const gap = Math.min(2 * r + 1.5, (BASE - TOP - 8) / Math.max(1, ...Object.values(piles)));
    const seen = {};
    dots.replaceChildren(...list.map((l) => {
      const c = col(l.d);
      seen[c] = (seen[c] ?? 0) + 1;
      return s('circle', { cx: x(c * BIN), cy: BASE - r - 2 - (seen[c] - 1) * gap, r: Math.min(r, gap / 2 + 0.6), class: `ease ${l.pub ? 'f-acc' : 'f-mut'}`, opacity: l.pub ? null : open ? 0.7 : 0 });
    }));
    const line = (v, cls, text, tcls, y1 = TOP) => [
      s('line', { x1: x(v), x2: x(v), y1, y2: BASE + 4, class: cls }),
      text ? s('text', { x: x(v), y: y1 - 6, class: `mid ${tcls}`, text }) : null,
    ];
    marks.replaceChildren(...[
      ...line(effect, 'k-ink thin dash', `${w.zero} ${effect}`, ''),
      ...line(BAR, 'k-warn thin dash', w.bar, 't-warn'),
      s('rect', { x: x(BAR), y: TOP, width: X1 - x(BAR), height: BASE - TOP, class: 'f-soft', opacity: 0.5 }),
      sum.pubMean == null ? null : s('path', { d: `M${x(sum.pubMean)} ${BASE + 4}l-5 9h10z`, class: 'f-acc' }),
      open ? s('path', { d: `M${x(sum.allMean)} ${BASE + 4}l-5 9h10z`, class: 'f-ink' }) : null,
      s('text', { x: X0, y: 148, class: 't-mut', text: w.axis }),
    ].filter(Boolean));
    put(read,
      h('span', { class: 'acc' }, h('i', { class: 'sw f-acc', 'aria-hidden': 'true' }), w.journal, h('b', { text: w.papers(sum.published) })),
      h('span', { class: 'acc' }, w.pubMean, h('b', { text: sum.pubMean == null ? '–' : two(sum.pubMean) })),
      h('span', {}, h('i', { class: 'sw f-mut', 'aria-hidden': 'true' }), w.drawer, h('b', { text: open ? w.shown(sum.drawer) : w.shut(sum.drawer) })),
      open ? h('span', {}, h('i', { class: 'sw f-ink', 'aria-hidden': 'true' }), w.allMean, h('b', { text: two(sum.allMean) })) : null,
      open ? h('span', {}, w.real, h('b', { text: String(effect) })) : null,
      sum.published === 0 ? h('span', { class: 'warn' }, w.nothing) : null,
      h('span', {}, w.note),
    );
    say.say(w.say(n, sum.published, sum.pubMean == null ? null : two(sum.pubMean), two(sum.allMean), open));
  }
  draw();
}
