// 局部最优: the card's walk in the fog. The ground is the one in the card's own figure: a 30-metre mound, then a valley
// 20 metres below its top, then the 80-metre mountain. The reader walks it a step at a time and sees only the ground
// they have stood next to; climbing only upward strands them on the mound.
import { h, s, stage, button, toggle, live, knob, put, pts } from './kit.mjs';

export const LAST = 22;      // the walk runs over positions 0…22, one step apart
export const MOUND = 3;      // where the mound tops out
export const MOUNTAIN = 18;  // where the mountain tops out

// The height of the ground at a position, in metres: the curve drawn in the card's figure.
export const height = (k) => 10 + 20 * Math.exp(-(((k - 3) / 2) ** 2)) + 70 * Math.exp(-(((k - 18) / 3) ** 2));
// The card's rule, every step higher than the last: the higher neighbour if it is higher than here, else nowhere.
export function uphill(k) {
  const sides = [k - 1, k + 1].filter((n) => n >= 0 && n <= LAST && height(n) > height(k));
  return sides.length ? sides.reduce((a, b) => (height(b) > height(a) ? b : a)) : null;
}
// Every position a walker who only goes uphill passes through, from the start to where the rule stops them.
export function greedy(start = 0) {
  const path = [start];
  for (let next = uphill(start); next != null; next = uphill(next)) path.push(next);
  return path;
}
export const stops = (start = 0) => greedy(start).at(-1);
// How far down the walk from one position to another has to go below where it sets out.
export function dip(from = MOUND, to = MOUNTAIN) {
  let low = height(from);
  for (let k = Math.min(from, to); k <= Math.max(from, to); k++) low = Math.min(low, height(k));
  return height(from) - low;
}

const m = (v) => String(Math.round(v));
const W = {
  zh: { label: '雾里的一段山路：只画出你走到过的地方旁边的地面', left: '往左一步', right: '往右一步', up: '只往高处走', lift: '掀开雾', again: '重来',
    you: '你的位置', at: (k, v) => `第 ${k} 步，高 ${v} 米`, now: '现在高度', best: '到过最高', down: '最多往下走过', unit: (v) => `${v} 米`, fog: '雾里看不见',
    mound: '小土包顶 30 米', mountain: '大山顶 80 米',
    start: '每一步都往高处走，看能走到哪', scale: (v) => `${v} 米`, lead: ['你在起点，只看得见脚边。', '往右一步试试，或按「只往高处走」'],
    stuck: '前后都是下坡：困在 30 米的小土包上', valley: '正在往下走：照「只往高处走」的规矩，到不了这里',
    top: (d) => `到了 80 米的大山顶，中间先往下走了 ${d} 米`, climbing: '还能往高处走', edge: '这头没有路了',
    note: '演示假设：坡的形状照卡上那张图画，一步多远是这里定的；卡上只说了 30 米、80 米和中间要往下走二十米。',
    say: (v, b, t) => `现在高度 ${v} 米，到过最高 ${b} 米。${t}` },
  en: { label: 'A stretch of hillside in fog: only the ground next to where you have stood is drawn', left: 'Step left', right: 'Step right', up: 'Only go uphill', lift: 'Lift the fog', again: 'Start over',
    you: 'Where you are', at: (k, v) => `step ${k}, ${v} m up`, now: 'Height now', best: 'Highest reached', down: 'Furthest down from your highest', unit: (v) => `${v} m`, fog: 'hidden in fog',
    mound: 'Mound top, 30 m', mountain: 'Mountain top, 80 m',
    start: 'Step uphill every time and see where you get', scale: (v) => `${v} m`, lead: ['At the start you see only the ground at your feet.', 'Step right, or press “Only go uphill”.'],
    stuck: 'Downhill in front and behind: stuck on the 30 m mound', valley: 'Going down: the uphill-only rule never gets here',
    top: (d) => `On the 80 m mountain top, after going down ${d} m first`, climbing: 'You can still go higher', edge: 'No path this way',
    note: 'An assumption of this demo: the slopes follow the card’s figure and the length of a step is set here; the card gives only 30 m, 80 m and the twenty meters down in between.',
    say: (v, b, t) => `Height now ${v} m, highest reached ${b} m. ${t}` },
};

export function mount(root, lang) {
  const w = W[lang];
  let at = 0;
  let lo = 0; let hi = 0;      // the stretch walked so far
  let best = height(0);
  let sunk = 0;                // the furthest below the best so far the walk has gone
  let lifted = false;
  const X0 = 16; const X1 = 344; const BASE = 176; const TOP = 26;
  const x = (k) => X0 + ((X1 - X0) * k) / LAST;
  const y = (v) => BASE - ((BASE - TOP) * v) / 90;
  const svg = stage(360, 196, w.label);
  const outline = (a, b) => { const out = []; for (let k = a; k <= b + 1e-9; k += 0.25) out.push([x(k), y(height(k))]); return out; };
  const area = (a, b) => pts([[x(a), BASE], ...outline(a, b), [x(b), BASE]]);

  const whole = s('polygon', { points: area(0, LAST), class: 'f-blk' });
  const wholeLine = s('polyline', { points: pts(outline(0, LAST)), class: 'ln k-mut thin dash' });
  const seen = s('polygon', { class: 'f-rule' });
  const seenLine = s('polyline', { class: 'ln k-ink2' });
  const bestLine = s('line', { x1: X0, x2: X1, class: 'k-acc thin dash' });
  const fogText = s('text', { x: x(14), y: y(45), class: 'mid t-mut', text: w.fog });
  const moundText = s('text', { x: x(MOUND), y: y(30) - 22, class: 'mid t-mut', text: w.mound });
  const mountainText = s('text', { x: x(MOUNTAIN), y: y(80) - 8, class: 'mid t-mut', text: w.mountain });
  const walker = s('circle', { r: 8, class: 'handle' });
  // a height scale across the fog, and a line of guidance until the first step
  const scale = [30, 60].flatMap((v) => [
    s('line', { x1: X0, x2: X1, y1: y(v), y2: y(v), class: 'k-rule thin' }),
    s('text', { x: X1, y: y(v) - 4, class: 'end t-mut', text: w.scale(v) }),
  ]);
  const lead = s('text', {}, ...w.lead.map((line, k) => s('tspan', { x: X0, y: 12 + 15 * k, text: line })));
  svg.append(...scale, lead, whole, wholeLine, seen, seenLine, s('line', { x1: X0, x2: X1, y1: BASE, y2: BASE, class: 'k-mut thin' }),
    bestLine, fogText, moundText, mountainText, walker);

  const read = h('div', { class: 'rd' });
  const say = live();
  const go = (to) => {
    if (to < 0 || to > LAST) return;
    at = to; lo = Math.min(lo, at); hi = Math.max(hi, at);
    best = Math.max(best, height(at));
    sunk = Math.max(sunk, best - height(at));
    draw();
  };
  const left = button(w.left, () => go(at - 1));
  const right = button(w.right, () => go(at + 1));
  const up = button(w.up, () => { for (const k of greedy(at).slice(1)) go(k); }, 'go');
  const lift = toggle(w.lift, lifted, (v) => { lifted = v; draw(); });
  const again = button(w.again, () => { at = 0; lo = 0; hi = 0; best = height(0); sunk = 0; draw(); });
  root.append(svg, h('div', { class: 'sc' }, left, right, up), h('div', { class: 'sc' }, lift, again), read, say);
  knob(walker, w.you, { min: 0, max: LAST, get: () => at, set: go, text: (k) => w.at(k, m(height(k))) });

  function draw() {
    const a = Math.max(0, lo - 2); const b = Math.min(LAST, hi + 2);   // two steps of ground show either side
    lead.style.display = at === 0 && hi === 0 && !lifted ? '' : 'none';
    const v = height(at);
    whole.style.display = lifted ? '' : 'none';
    wholeLine.style.display = lifted ? '' : 'none';
    moundText.style.display = lifted ? '' : 'none';
    mountainText.style.display = lifted ? '' : 'none';
    fogText.style.display = lifted || b > 9 ? 'none' : '';
    seen.setAttribute('points', area(a, b));
    seenLine.setAttribute('points', pts(outline(a, b)));
    walker.setAttribute('cx', x(at).toFixed(1));
    walker.setAttribute('cy', (y(v) - 9).toFixed(1));
    walker.sync?.();
    bestLine.setAttribute('y1', y(best)); bestLine.setAttribute('y2', y(best));
    left.disabled = at === 0;
    right.disabled = at === LAST;
    up.disabled = uphill(at) == null;
    const onTop = uphill(at) == null && at > 0 && at < LAST;
    const text = at === MOUNTAIN ? w.top(m(sunk)) : onTop ? w.stuck : v < best - 0.5 && at < MOUNTAIN ? w.valley : at === 0 && hi === 0 ? w.start : w.climbing;
    put(read,
      h('span', {}, w.now, h('b', { text: w.unit(m(v)) })),
      h('span', { class: 'acc' }, w.best, h('b', { text: w.unit(m(best)) })),
      h('span', { class: sunk >= 0.5 ? 'warn' : null }, w.down, h('b', { text: w.unit(m(sunk)) })),
      h('span', { class: onTop && at !== MOUNTAIN ? 'warn' : null }, text),
      h('span', {}, w.note),
    );
    say.say(w.say(m(v), m(best), text));
  }
  draw();
}
