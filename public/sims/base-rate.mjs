// 基础比率: the card's fridge tester. Of the fridges that leak, nine in ten set it off; of those that don't, one in ten.
// A thousand fridges, one square each. Change how many leak, then look only at the ones that set the alarm off.
import { h, s, stage, slider, toggle, live, rng, shuffled, put } from './kit.mjs';

export const FRIDGES = 1000;
export const HIT = 0.9;     // a leaking fridge sets the alarm off
export const FALSE = 0.1;   // a sound fridge sets it off anyway

// Out of n fridges with `leaks` leaking: caught leaks, missed leaks, false alarms, quiet sound fridges.
export function counts(leaks, n = FRIDGES) {
  const tp = Math.round(HIT * leaks);
  const fp = Math.round(FALSE * (n - leaks));
  return { tp, fn: leaks - tp, fp, tn: n - leaks - fp };
}
export const share = (c) => c.tp / (c.tp + c.fp);
// Bayes' rule with the base rate p: the chance an alarm means a leak.
export const bayes = (p) => (HIT * p) / (HIT * p + FALSE * (1 - p));

const W = {
  zh: { leaks: '1000 台里漏液的', unit: (n) => `${n} 台`, only: '只看报警的', tp: '真漏', fp: '虚惊', fn: '漏了没报', alarms: '报警',
    real: '报警里真漏的', label: '一千台冰箱，一格一台', say: (a, t, f, p) => `报警 ${a} 台：真漏 ${t} 台，虚惊 ${f} 台，真漏的占 ${p}` },
  en: { leaks: 'Leaking, out of 1,000', unit: (n) => `${n}`, only: 'Only the alarms', tp: 'Leaks', fp: 'False alarms', fn: 'Missed', alarms: 'Alarms',
    real: 'Alarms that are leaks', label: 'A thousand fridges, one square each', say: (a, t, f, p) => `${a} alarms: ${t} real leaks, ${f} false alarms; ${p} are leaks` },
};

export function mount(root, lang) {
  const w = W[lang];
  let leaks = 200;
  let only = false;
  const COLS = 40; const CELL = 9; const OX = 0; const OY = 0;
  // where each fridge sits: a fixed shuffle, so changing the number turns fridges over one by one in place
  const spot = shuffled(FRIDGES, rng(7));
  const svg = stage(COLS * CELL, (FRIDGES / COLS) * CELL, w.label);
  const cells = Array.from({ length: FRIDGES }, () => {
    const r = s('rect', { width: CELL - 1.6, height: CELL - 1.6, rx: 1.5, class: 'ease' });
    svg.append(r);
    return r;
  });
  const place = (r, k) => { r.style.transform = `translate(${OX + (k % COLS) * CELL}px, ${OY + Math.floor(k / COLS) * CELL}px)`; };

  const read = h('div', { class: 'rd' });
  const say = live();
  const many = slider(w.leaks, { min: 10, max: 500, step: 10, value: leaks, show: w.unit }, (v) => { leaks = v; draw(); });
  const just = toggle(w.only, only, (v) => { only = v; draw(); });
  root.append(svg, h('div', { class: 'sc' }, h('div', { class: 'grow' }, many), just), read, say);

  function draw() {
    const c = counts(leaks);
    // fridge k (in shuffled order): the first `leaks` leak; of those the first tp ring; of the rest the first fp ring
    let alarmAt = 0;
    cells.forEach((r, k) => {
      const leak = k < leaks;
      const ring = leak ? k < c.tp : k - leaks < c.fp;
      const cls = leak ? (ring ? 'f-acc' : 'f-ink') : (ring ? 'f-warn' : 'f-rule');
      r.setAttribute('class', `ease ${cls}${only && !ring ? ' fade' : ''}`);
      if (only && ring) place(r, alarmAt++); else place(r, spot[k]);
      r.style.opacity = only && !ring ? '0' : '';
    });
    const p = Math.round(100 * share(c));
    put(read,
      h('span', {}, `${w.alarms}`, h('b', { text: String(c.tp + c.fp) })),
      h('span', { class: 'acc' }, h('i', { class: 'sw f-acc', 'aria-hidden': 'true' }), w.tp, h('b', { text: String(c.tp) })),
      h('span', { class: 'warn' }, h('i', { class: 'sw f-warn', 'aria-hidden': 'true' }), w.fp, h('b', { text: String(c.fp) })),
      only ? null : h('span', {}, h('i', { class: 'sw f-ink', 'aria-hidden': 'true' }), w.fn, h('b', { text: String(c.fn) })),
      h('span', { class: 'acc' }, w.real, h('b', { text: `${p}%` })),
    );
    say.say(w.say(c.tp + c.fp, c.tp, c.fp, `${p}%`));
  }
  draw();
}
