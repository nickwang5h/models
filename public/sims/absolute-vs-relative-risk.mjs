// 绝对风险与相对风险: a thousand people, one square each. Set how many of them fall ill to begin with, then apply the
// same relative change: "50% lower" is one square when two fall ill, and a hundred squares when two hundred do.
import { h, s, stage, slider, chips, live, put, key } from './kit.mjs';

export const PEOPLE = 1000;
export const CHANGES = [-0.5, -0.25, 0.18, 1];   // halved (the card's supplement), a quarter off, the bacon 18%, doubled (the pill scare)

// The relative change from a to b: the part that went, as a share of where it started.
export const relative = (a, b) => (b - a) / a;
// `base` in n people fall ill; the risk changes by `rel` (-0.5 is "50% lower"). How many fall ill afterwards, the
// difference in people and in percentage points, and how many people it takes for one of them to be spared.
export function change(base, rel, n = PEOPLE) {
  const after = base * (1 + rel);
  const diff = after - base;
  return { before: base, after, diff, points: (diff / n) * 100, nnt: diff < 0 ? n / -diff : null };
}
// The squares: ill either way, moved by the change (spared or added), and everyone else. Whole squares, n in all.
export function squares(base, rel, n = PEOPLE) {
  const a = Math.round(base);
  const b = Math.round(base * (1 + rel));
  const both = Math.min(a, b);
  return { both, moved: Math.max(a, b) - both, rest: n - Math.max(a, b) };
}
// What the readout says, in whole people like the squares: 56 up 18% is "about 66", ten more. `approx` when the
// exact number isn't whole; a difference that rounds to nothing (2 down a quarter) is "less than 1".
export function shown(base, rel) {
  const exact = base * (1 + rel);
  const after = Math.round(exact);
  return { after, diff: after - Math.round(base), approx: Math.abs(exact - after) > 1e-9 };
}
// At most two decimals, and none when it is a whole number: 1, 0.75.
export const num = (v) => String(Number(v.toFixed(2)));

const sign = (r) => `${r < 0 ? '−' : '+'}${Math.round(Math.abs(r) * 100)}%`;
const W = {
  zh: { base: '一千人里原来几个得病', unit: (n) => `${n} 个`, rel: '风险变化', label: '一千个人，一格一人',
    both: '照样得病', was: '原来就得病的', spared: '因此躲过', added: '多出来的', line: '一千人里', to: (a, b, ap) => `${a} 个 → ${ap ? '约 ' : ''}${b} 个`, about: '约 ',
    relWord: '相对', abs: '绝对', absVal: (d, down, ap) => (d === 0 ? `${down ? '少' : '多'}不到 1 个` : `${down ? '少' : '多'}${ap ? '约' : ''} ${Math.abs(d)} 个`), pts: (p) => `${p} 个百分点`,
    nnt: '多少人里才少 1 个', nntVal: (v) => `${v} 人`,
    say: (a, b, r, d, p) => `一千人里从 ${a} 个变成 ${b} 个，相对${r}，绝对${d}，${p} 个百分点` },
  en: { base: 'Ill to begin with, per 1,000', unit: (n) => `${n}`, rel: 'Change in risk', label: 'A thousand people, one square each',
    both: 'Ill either way', was: 'Ill before', spared: 'Spared', added: 'Added', line: 'Per 1,000', to: (a, b, ap) => `${a} → ${ap ? 'about ' : ''}${b}`, about: 'about ',
    relWord: 'Relative', abs: 'Absolute', absVal: (d, down, ap) => (d === 0 ? `less than 1 ${down ? 'fewer' : 'more'}` : `${ap ? 'about ' : ''}${Math.abs(d)} ${down ? 'fewer' : 'more'}`), pts: (p) => `${p} ${/(^| )1$/.test(p) ? 'point' : 'points'}`,
    nnt: 'People treated to spare one', nntVal: (v) => `${v}`,
    say: (a, b, r, d, p) => `From ${a} to ${b} in 1,000: ${r} in relative terms, ${d}, ${p} percentage ${/(^| )1$/.test(p) ? 'point' : 'points'}` },
};

export function mount(root, lang) {
  const w = W[lang];
  let base = 2;
  let rel = -0.5;
  const COLS = 40; const CELL = 9;
  const svg = stage(COLS * CELL, (PEOPLE / COLS) * CELL, w.label);
  const cells = Array.from({ length: PEOPLE }, (_, k) => {
    const r = s('rect', { x: (k % COLS) * CELL, y: Math.floor(k / COLS) * CELL, width: CELL - 1.6, height: CELL - 1.6, rx: 1.5 });
    svg.append(r);
    return r;
  });

  const read = h('div', { class: 'rd' });
  const say = live();
  const many = slider(w.base, { min: 1, max: 200, step: 1, value: base, show: w.unit }, (v) => { base = v; draw(); });
  const pick = chips(w.rel, CHANGES.map((r) => [r, sign(r)]), rel, (v) => { rel = v; draw(); });
  root.append(svg, h('div', { class: 'sc' }, h('div', { class: 'grow' }, many), pick), read, say);

  function draw() {
    const c = change(base, rel);
    const q = squares(base, rel);
    const down = rel < 0;
    // from the top left: those ill either way, then those the change moved, then everyone else
    cells.forEach((r, k) => r.setAttribute('class', k < q.both ? 'f-ink' : k < q.both + q.moved ? (down ? 'f-acc' : 'f-warn') : 'f-rule'));
    const v = shown(base, rel);
    // whole people when the difference is at least one; the exact fraction of a point when it rounds to nothing
    const points = (v.approx && v.diff !== 0 ? w.about : '') + num(Math.abs(v.diff !== 0 ? v.diff / 10 : c.points));
    const abs = w.absVal(v.diff, down, v.approx);
    const nnt = c.nnt == null ? null : (Number.isInteger(c.nnt) ? '' : w.about) + (lang === 'zh' ? String(Math.round(c.nnt)) : Math.round(c.nnt).toLocaleString('en-US'));
    put(read,
      h('span', {}, w.line, h('b', { text: w.to(base, v.after, v.approx) })),
      h('span', {}, w.relWord, h('b', { text: sign(rel) })),
      key(down ? 'f-acc' : 'f-warn', w.abs, `${abs} · ${w.pts(points)}`, down ? 'acc' : 'warn'),
      nnt == null ? null : h('span', {}, w.nnt, h('b', { text: w.nntVal(nnt) })),
      key('f-ink', down ? w.both : w.was, String(q.both)),
    );
    say.say(w.say(base, (v.approx ? w.about : '') + v.after, sign(rel), abs, points));
  }
  draw();
}
