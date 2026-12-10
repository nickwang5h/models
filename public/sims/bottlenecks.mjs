// 瓶颈: the card's club magazine. A folds 90 copies an hour, B staples 40, C labels 60, and every copy passes all three
// in order. Speed up any one step: the line only turns out more when that step is the slowest, the extra work piles up
// in front of whichever step is slowest now, and once the stapler passes the labeler the bottleneck jumps to C.
import { h, s, stage, slider, chips, live, put } from './kit.mjs';

export const RATES = [90, 40, 60];   // folding, stapling, labeling: copies an hour, as on the card
export const SQUARE = 10;            // one square of a pile stands for ten copies

// What the whole line turns out an hour, and which steps hold it there (more than one when they tie).
export function line(rates) {
  const out = Math.min(...rates);
  return { out, slow: rates.map((r, i) => (r === out ? i : -1)).filter((i) => i >= 0) };
}
// The line after `hours`: how many copies have passed each step, and what lies waiting in front of the second and the
// third. A step can't work faster than the copies reach it.
export function run(rates, hours) {
  const passed = [];
  let reach = Infinity;
  for (const r of rates) { reach = Math.min(reach, r); passed.push(reach * hours); }
  return { passed, piles: [passed[0] - passed[1], passed[1] - passed[2]], out: passed[2] };
}

const W = {
  zh: { steps: ['甲折页', '乙装订', '丙贴标签'], rate: (v) => `每小时 ${v} 本`, hours: '干多久', hour: (n) => `${n} 小时`,
    title: (out, who) => `每小时出 ${out} 本 · 卡在${who}`, sep: '和', pile: (n) => `堆着 ${n} 本`, none: '不堆', square: '一格 10 本',
    done: (n) => `${n} 小时出了`, folded: '甲折了', before: ['堆在乙手边', '堆在丙手边'], unit: (n) => `${n} 本`,
    label: '三道工序从左到右：折页、装订、贴标签；每道前面的小格是堆着没做的，一格十本',
    say: (out, who, n, made, p1, p2) => `每小时出 ${out} 本，卡在${who}。${n} 小时出了 ${made} 本，乙手边堆着 ${p1} 本，丙手边堆着 ${p2} 本` },
  en: { steps: ['A folds', 'B staples', 'C labels'], rate: (v) => `${v} an hour`, hours: 'How long', hour: (n) => (n === 1 ? '1 hour' : `${n} hours`),
    title: (out, who) => `${out} an hour · held up at ${who}`, sep: ' and ', pile: (n) => `${n} waiting`, none: 'none waiting', square: 'One square is 10 copies',
    done: (n) => (n === 1 ? 'Out in 1 hour' : `Out in ${n} hours`), folded: 'A folded', before: ['Piled next to B', 'Piled next to C'], unit: (n) => `${n}`,
    label: 'Three steps from left to right: folding, stapling, labeling; the small squares before a step are copies waiting, ten to a square',
    say: (out, who, n, made, p1, p2) => `${out} copies an hour, held up at ${who}. In ${n} hours ${made} came out; ${p1} wait next to B and ${p2} next to C` },
};
const SHORT = { zh: ['折页', '装订', '贴标签'], en: ['folding', 'stapling', 'labeling'] };

export function mount(root, lang) {
  const w = W[lang];
  const rates = RATES.slice();
  let hours = 8;
  const WD = 360; const BW = 92; const BH = 46; const BY = 30; const GAP = (WD - 3 * BW) / 2;
  const COLS = 10; const CELL = 7; const PY = BY + BH + 22;
  const svg = stage(WD, PY + 8 * CELL + 20, w.label);
  const read = h('div', { class: 'rd' });
  const say = live();
  const knobs = rates.map((r, i) => slider(w.steps[i], { min: 20, max: 120, step: 10, value: r, show: w.rate }, (v) => { rates[i] = v; draw(); }));
  const long = chips(w.hours, [[1, w.hour(1)], [8, w.hour(8)]], hours, (v) => { hours = v; draw(); });
  root.append(svg, h('div', { class: 'sc' }, ...knobs), h('div', { class: 'sc' }, long), read, say);

  function draw() {
    const { out, slow } = line(rates);
    const res = run(rates, hours);
    const who = slow.map((i) => SHORT[lang][i]).join(w.sep);
    const x = (i) => i * (BW + GAP);
    const box = (i) => {
      const hot = slow.includes(i);
      return s('g', {},
        s('rect', { x: x(i), y: BY, width: BW, height: BH, rx: 6, class: hot ? 'f-wsoft' : 'f-blk' }),
        s('text', { x: x(i) + BW / 2, y: BY + 20, class: `big mid${hot ? ' t-warn' : ''}`, text: w.steps[i] }),
        s('text', { x: x(i) + BW / 2, y: BY + 37, class: `mid${hot ? ' t-warn' : ''}`, text: w.rate(rates[i]) }));
    };
    const arrow = (i) => {
      const x1 = x(i) + BW + 5; const x2 = x(i + 1) - 5; const y = BY + BH / 2;
      return s('path', { d: `M${x1} ${y}H${x2}M${x2 - 5} ${y - 4}l5 4l-5 4`, class: 'ln k-mut thin' });
    };
    // what waits in front of step i + 1, ten copies to a square, filling upwards row by row under the arrow
    const pile = (i) => {
      const n = res.piles[i];
      const squares = Math.round(n / SQUARE);
      const cx = x(i) + BW + GAP / 2 + BW / 4;
      const ox = cx - (COLS * CELL) / 2;
      return s('g', {},
        s('text', { x: cx, y: PY - 7, class: `mid${n ? ' t-warn' : ' t-mut'}`, text: n ? w.pile(n) : w.none }),
        ...Array.from({ length: squares }, (_, k) => s('rect', {
          x: ox + (k % COLS) * CELL, y: PY + Math.floor(k / COLS) * CELL, width: CELL - 1.4, height: CELL - 1.4, rx: 1.2, class: 'f-warn',
        })));
    };
    svg.replaceChildren(
      s('text', { x: 0, y: 15, class: 'big', text: w.title(out, who) }),
      arrow(0), arrow(1), box(0), box(1), box(2), pile(0), pile(1),
      s('text', { x: 0, y: PY + 8 * CELL + 14, class: 't-mut', text: w.square }),
    );
    put(read,
      h('span', { class: 'acc' }, w.done(hours), h('b', { text: w.unit(res.out) })),
      h('span', {}, w.folded, h('b', { text: w.unit(res.passed[0]) })),
      h('span', { class: res.piles[0] ? 'warn' : null }, w.before[0], h('b', { text: w.unit(res.piles[0]) })),
      h('span', { class: res.piles[1] ? 'warn' : null }, w.before[1], h('b', { text: w.unit(res.piles[1]) })),
    );
    say.say(w.say(out, who, hours, res.out, res.piles[0], res.piles[1]));
  }
  draw();
}
