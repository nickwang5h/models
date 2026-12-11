// 选择偏差与伯克森悖论: the card's hundred people. Half are good-looking, half easy to get along with, the two
// unrelated, so 25 of each of four kinds. You choose which kinds you get to meet; among those, compare how many of
// the good-looking are easygoing with how many of the others are. Cut the "neither" box and a link appears.
import { h, s, stage, chips, toggle, live, put, key } from './kit.mjs';

export const KINDS = ['both', 'looks', 'nice', 'neither'];   // both · only good-looking · only easygoing · neither
export const EACH = 25;                                        // the card: four kinds, 25 people each
export const ALL = KINDS;
export const BAR = ['both', 'looks', 'nice'];                  // the card's filter: one of the two is enough

// What you see when you meet only these kinds: among the good-looking and among the rest, how many are easygoing.
export function shares(seen, each = EACH) {
  const n = (k) => (seen.includes(k) ? each : 0);
  const group = (nice, not) => { const all = n(nice) + n(not); return { all, nice: n(nice), share: all ? n(nice) / all : null }; };
  const looks = group('both', 'looks');
  const plain = group('nice', 'neither');
  return { met: looks.all + plain.all, looks, plain };
}
// What the comparison seems to say: 'harder' (the good-looking seem harder to get along with), 'easier', 'same',
// or null when one side has nobody to compare.
export function verdict(seen, each = EACH) {
  const { looks, plain } = shares(seen, each);
  if (looks.share == null || plain.share == null) return null;
  return looks.share < plain.share ? 'harder' : looks.share > plain.share ? 'easier' : 'same';
}
const same = (a, b) => a.length === b.length && a.every((k) => b.includes(k));
export const preset = (seen) => (same(seen, ALL) ? 'all' : same(seen, BAR) ? 'bar' : null);

const W = {
  zh: { who: '你见到谁', all: '所有人', bar: '占一样就行', kinds: { both: '两样都占', looks: '只占好看', nice: '只占好相处', neither: '两样都没有' }, pick: '或者自己挑，哪几格见得到',
    rows: ['好看', '不好看'], cols: ['好相处', '不好相处'], met: '你见到', people: (n) => `${n} 人`,
    looks: '好看的人里，好相处的', plain: '不好看的人里，好相处的', of: (a, b) => `${b} 人里 ${a} 人`, none: '一个也没见到',
    verdict: { harder: '好看的显得更难相处', easier: '好看的显得更好相处', same: '两边一样，看不出关系', none: '有一边没人，比不了' },
    truth: '一百人里两样本来互不相干：四格各 25 人',
    label: '一百个人分四格，每格 25 人：好看不好看、好相处不好相处；见不到的格子是淡的',
    say: (m, a, b, v) => `你见到 ${m} 人。好看的人里好相处的占 ${a}，不好看的人里占 ${b}。${v}` },
  en: { who: 'Who you meet', all: 'Everyone', bar: 'One of the two is enough', kinds: { both: 'Both', looks: 'Only good-looking', nice: 'Only easygoing', neither: 'Neither' }, pick: 'Or pick the boxes you get to meet',
    rows: ['Good-looking', ['Not', 'good-looking']], cols: ['Easygoing', 'Not easygoing'], met: 'You meet', people: (n) => `${n}`,
    looks: 'Easygoing, among the good-looking', plain: 'Easygoing, among the others', of: (a, b) => `${a} of ${b}`, none: 'you meet none',
    verdict: { harder: 'Good-looking now seems less easygoing', easier: 'Good-looking now seems more easygoing', same: 'Same on both sides: no link', none: 'One side is empty: nothing to compare' },
    truth: 'Among the hundred the two are unrelated: 25 in each box',
    label: 'A hundred people in four boxes of 25: good-looking or not, easygoing or not; the boxes you do not meet are faint',
    say: (m, a, b, v) => `You meet ${m}. Easygoing among the good-looking: ${a}; among the others: ${b}. ${v}` },
};
const pc = (v) => `${Math.round(v * 100)}%`;

export function mount(root, lang) {
  const w = W[lang];
  let seen = [...BAR];
  const X0 = 86; const CW = 132; const GAP = 8; const Y0 = 24; const CH = 92;
  const svg = stage(X0 + 2 * CW + GAP, Y0 + 2 * CH + GAP + 2, w.label);
  // the boxes in the card's own layout: rows good-looking / not, columns easygoing / not
  const at = { both: [0, 0], looks: [0, 1], nice: [1, 0], neither: [1, 1] };
  const flip = (k) => { seen = seen.includes(k) ? seen.filter((v) => v !== k) : KINDS.filter((v) => v === k || seen.includes(v)); draw(); };
  const boxes = {};
  for (const k of KINDS) {
    const [r, c] = at[k];
    const x = X0 + c * (CW + GAP); const y = Y0 + r * (CH + GAP);
    const dots = Array.from({ length: EACH }, (_, n) => s('circle', { cx: x + 18 + (n % 5) * 24, cy: y + 14 + Math.floor(n / 5) * 16, r: 5.5 }));
    const g = s('g', { onclick: () => flip(k) }, s('rect', { x, y, width: CW, height: CH, rx: 6, class: 'f-blk' }), ...dots);
    boxes[k] = dots;
    svg.append(g);
  }
  svg.append(
    ...w.cols.map((t, c) => s('text', { x: X0 + c * (CW + GAP) + CW / 2, y: 15, class: 'mid t-mut', text: t })),
    // a label too long for the margin comes as two lines
    ...w.rows.map((t, r) => (Array.isArray(t)
      ? s('text', { class: 'end t-mut' }, ...t.map((line, k) => s('tspan', { x: X0 - 8, y: Y0 + r * (CH + GAP) + CH / 2 + 4 + (k - (t.length - 1) / 2) * 14, text: line })))
      : s('text', { x: X0 - 8, y: Y0 + r * (CH + GAP) + CH / 2 + 4, class: 'end t-mut', text: t }))),
  );

  const read = h('div', { class: 'rd' });
  const say = live();
  const who = chips(w.who, [['all', w.all], ['bar', w.bar]], preset(seen), (v) => { seen = [...(v === 'all' ? ALL : BAR)]; draw(); });
  const picks = KINDS.map((k) => toggle(w.kinds[k], seen.includes(k), () => flip(k)));
  root.append(svg,
    h('div', { class: 'sc' }, h('span', { class: 'sl', text: w.who }), who),
    h('div', { class: 'sc' }, h('span', { class: 'sl', text: w.pick }), h('span', { class: 'chips' }, ...picks)),
    read, say);

  function draw() {
    const v = shares(seen);
    for (const k of KINDS) {
      const cls = !seen.includes(k) ? 'f-rule' : k === 'both' || k === 'nice' ? 'f-acc' : 'f-mut';
      boxes[k].forEach((d) => d.setAttribute('class', cls));
    }
    who.set(preset(seen));
    picks.forEach((b, n) => b.set(seen.includes(KINDS[n])));
    const side = (g) => (g.share == null ? w.none : `${pc(g.share)} · ${w.of(g.nice, g.all)}`);
    const out = verdict(seen);
    const line = w.verdict[out ?? 'none'];
    put(read,
      h('span', {}, w.met, h('b', { text: w.people(v.met) })),
      key('f-acc', w.cols[0]), key('f-mut', w.cols[1]),
      h('span', {}, w.looks, h('b', { text: side(v.looks) })),
      h('span', {}, w.plain, h('b', { text: side(v.plain) })),
      h('span', { class: out === 'same' || out == null ? null : 'warn' }, h('b', { class: 'rn', text: line })),
      h('span', {}, w.truth),
    );
    say.say(w.say(v.met, v.looks.share == null ? w.none : pc(v.looks.share), v.plain.share == null ? w.none : pc(v.plain.share), line));
  }
  draw();
}
