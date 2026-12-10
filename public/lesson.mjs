// 一步步学 (docs/lessons.md): what a lesson page computes, as plain functions the build, the browser (lesson.js) and
// the tests share. Progress stays in this browser only, under its own key, apart from reading and answering progress.
import { compile } from './figure.mjs';

export const KEY = 'models-lesson-v1';
export const KINDS = ['choose', 'fill', 'matrix', 'predict', 'frames', 'loop', 'tune', 'curve'];
// How a dot of a frames step can look: the site's colours, faded, barely there (ghost), or gone.
export const DOT_TONES = ['accent', 'ink', 'mute', 'accent-faint', 'faint', 'ghost', 'none'];

export const fresh = () => ({ at: 0, done: [], vals: {}, finished: null });

// One lesson's record. A missing, broken or hand-edited record means no progress yet; steps beyond the lesson's
// length (the lesson got shorter) are dropped.
export function load(storage, id, total) {
  try {
    const saved = JSON.parse(storage.getItem(KEY))?.[id];
    if (saved && typeof saved === 'object') {
      const inside = (n) => Number.isInteger(n) && n >= 0 && n < total;
      const done = Array.isArray(saved.done) ? [...new Set(saved.done.filter(inside))].sort((a, b) => a - b) : [];
      const vals = saved.vals && typeof saved.vals === 'object' && !Array.isArray(saved.vals) ? saved.vals : {};
      return { at: inside(saved.at) || saved.at === total ? saved.at : 0, done, vals, finished: typeof saved.finished === 'string' ? saved.finished : null };
    }
  } catch { /* no progress */ }
  return fresh();
}

export function save(storage, id, state) {
  try {
    let all = {};
    try { all = JSON.parse(storage.getItem(KEY)) ?? {}; } catch { /* start over */ }
    if (typeof all !== 'object' || Array.isArray(all)) all = {};
    storage.setItem(KEY, JSON.stringify({ ...all, [id]: state }));
  } catch { /* progress stays in this page only */ }
}

// The reader did step n's one thing; `val` is what they entered, kept so the step opens as they left it.
export function markDone(state, n, val) {
  const done = state.done.includes(n) ? state.done : [...state.done, n].sort((a, b) => a - b);
  return { ...state, done, vals: val === undefined ? state.vals : { ...state.vals, [n]: val } };
}
// Step `total` is the closing page; it opens only once every step is done.
export function goTo(state, n, total) {
  const last = state.done.length >= total ? total : total - 1;
  return { ...state, at: Math.max(0, Math.min(last, n)) };
}
export const complete = (state, total) => state.done.length >= total;
export const finish = (state, day) => (state.finished ? state : { ...state, finished: day });

// #s3 is the third step, #done the closing page; anything else is no step.
export function stepAt(hash, total) {
  if (hash === '#done') return total;
  const m = /^#s(\d+)$/.exec(hash ?? '');
  const n = m ? Number(m[1]) - 1 : -1;
  return n >= 0 && n < total ? n : null;
}

// Formulas are the figures' (docs/figures.md), read with the lesson's `vars` and one of them replaced by a slider.
const compiled = new Map();
export function value(expr, env) {
  if (!compiled.has(expr)) compiled.set(expr, compile(expr));
  return compiled.get(expr)(env);
}

// A tune step at slider value v: each part of the bar, their shares of it, and the headline number.
export function tuneAt(step, vars, v) {
  const env = { ...vars, [step.param.id]: v };
  const parts = step.parts.map((p) => value(p.expr, env));
  const sum = parts.reduce((a, b) => a + b, 0);
  return { parts, shares: parts.map((x) => (sum > 0 ? x / sum : 0)), headline: value(step.headline.expr, env) };
}

// A guess against the answer: within `tolerance` is close, otherwise too high or too low.
export function verdict(guess, answer, tolerance = 5) {
  return Math.abs(guess - answer) <= tolerance ? 'close' : guess > answer ? 'high' : 'low';
}

// Numbers as the lesson shows them: whole when they are whole or large, one decimal otherwise.
export function show(v) {
  const r = Math.round(v);
  return Math.abs(v - r) < 0.05 || Math.abs(v) >= 20 ? String(r) : v.toFixed(1);
}

// Which group each dot of a frames step belongs to, row by row: [40, 10] → 40 zeros then 10 ones.
export function dotGroups(groups) {
  return groups.flatMap((n, g) => Array.from({ length: n }, () => g));
}

// A tune or curve step asks for one slider value or for several (drag to both ends): always a list here.
export const goalsOf = (step) => [].concat(step.goal ?? []);

// A curve step's figure, ready to draw: the card's own demo (`"figure": "card"`) or the step's, with one slider left
// free (`param`), the others held at `fixed` or their own value, and the free one starting at `start`.
export function curveSpec(step, card) {
  const base = step.figure === 'card' ? card?.figure : step.figure;
  if (!base || base.kind !== 'demo') return null;
  return { ...base, params: (base.params ?? []).map((p) => ({ ...p, value: p.id === step.param ? step.start ?? p.value : step.fixed?.[p.id] ?? p.value })) };
}

// A number that has gone negative reads better turned round: 「少赚 200 元」, not 「多赚 -200 元」. A tune step's headline
// may carry `negLabel`; a curve step may carry `negative`, from a readout's label to the label to use below zero.
export const turned = (label, negLabel, v) => (v < 0 && negLabel ? { label: negLabel, value: -v, neg: true } : { label, value: v, neg: false });
export const turnedReadouts = (step, readouts) => readouts.map((r) => {
  const neg = step.negative?.[r.label];
  return neg && /^[-−]/.test(r.value) ? { label: neg, value: r.value.replace(/^[-−]\s*/, ''), neg: true } : { ...r, neg: false };
});
