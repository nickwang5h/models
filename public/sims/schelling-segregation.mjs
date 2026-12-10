// 谢林隔离模型: the card's own simulation. A 30×30 board, two kinds of households in equal numbers, nine squares in ten
// occupied. A household looks at the eight squares around it; if the share of its own kind among those neighbours is
// below the threshold it is unhappy and moves to a random empty square where it would be satisfied (or stays put when
// there is none). Nobody asks for much, yet the board sorts itself into blocks.
import { h, s, stage, chips, button, live, rng, shuffled, ticker, reduced, key, put } from './kit.mjs';

export const SIDE = 30;
export const FULL = 0.9;
export const THRESHOLDS = [0, 20, 30, 60, 70];

// A mixed board: 0 is an empty square, 1 and 2 are the two kinds, in equal numbers, placed at random.
export function board(side, full, rand) {
  const cells = new Array(side * side).fill(0);
  const each = Math.round((side * side * full) / 2);
  const order = shuffled(side * side, rand);
  for (let k = 0; k < 2 * each; k++) cells[order[k]] = k < each ? 1 : 2;
  return cells;
}
// Around square i: how many neighbours are of `kind`, and how many neighbours there are at all (the square itself is
// not counted, nor is `skip`, the square a mover is about to leave).
export function around(cells, side, i, kind, skip = -1) {
  const r = Math.floor(i / side); const c = i % side;
  let like = 0; let all = 0;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr; const cc = c + dc;
      if ((!dr && !dc) || rr < 0 || cc < 0 || rr >= side || cc >= side) continue;
      const j = rr * side + cc;
      if (j === skip || !cells[j]) continue;
      all++;
      if (cells[j] === kind) like++;
    }
  }
  return { like, all };
}
// Satisfied when the share of one's own kind is not below the threshold (in percent); with no neighbours, nothing to mind.
export const content = ({ like, all }, percent) => all === 0 || like * 100 >= percent * all;
export function unhappy(cells, side, percent) {
  const out = [];
  cells.forEach((kind, i) => { if (kind && !content(around(cells, side, i, kind), percent)) out.push(i); });
  return out;
}
// The average, over households that have neighbours, of the share of neighbours of their own kind.
export function likeShare(cells, side) {
  let sum = 0; let n = 0;
  cells.forEach((kind, i) => {
    if (!kind) return;
    const a = around(cells, side, i, kind);
    if (a.all) { sum += a.like / a.all; n++; }
  });
  return n ? sum / n : 0;
}
// One round: every household unhappy at the start of the round, in random order, checks again and, if still unhappy,
// moves to a random empty square that would satisfy it. Returns how many moved.
export function round(cells, side, percent, rand) {
  const list = unhappy(cells, side, percent);
  const order = shuffled(list.length, rand);
  let moved = 0;
  for (const k of order) {
    const i = list[k];
    const kind = cells[i];
    if (content(around(cells, side, i, kind), percent)) continue;
    const free = [];
    cells.forEach((v, j) => { if (!v && content(around(cells, side, j, kind, i), percent)) free.push(j); });
    if (!free.length) continue;
    const to = free[Math.floor(rand() * free.length)];
    cells[to] = kind;
    cells[i] = 0;
    moved++;
  }
  return moved;
}
// Rounds until nobody moves (or `cap` rounds). Returns the number of rounds in which somebody moved.
export function settle(cells, side, percent, rand, cap = 400) {
  let rounds = 0;
  while (rounds < cap && round(cells, side, percent, rand) > 0) rounds++;
  return rounds;
}

const W = {
  zh: {
    label: '30×30 的格子，每格一户人家，两种颜色是两类住户，空白是空房', ask: '每户要求身边同类至少', one: '搬一轮', all: '搬到底', again: '重新混住',
    a: '甲类', b: '乙类', sad: '带圆点：不满意', want: '每户只要', got: '身边同类平均', un: '不满意', hh: ' 户', rounds: '已搬', rd: ' 轮',
    start: (t) => `刚混住好：两类各半，九成格子住满。每户看周围八格，同类不到 ${t}% 就搬去一个能让自己满意的空格。`,
    zero: '门槛是零，没人搬。这就是随机混住的样子。',
    moving: (n) => `这一轮搬了 ${n} 户。一户搬走，旧街和新街都可能有人跟着不满意。`,
    once: '这是一盘的结果；卡上的数是每个门槛 5 盘的平均，单看一盘会差几个点。',
    done: (t, g) => `没人再想搬了。每户只要 ${t}%，搬完身边同类平均 ${g}%。`,
    stuck: (n) => `还有 ${n} 户不满意，可找不到能让自己满意的空格，只好留在原地。`,
    say: (t, g, u) => `门槛 ${t}%，身边同类平均 ${g}%，不满意 ${u} 户`,
  },
  en: {
    label: 'A 30×30 grid, one household per square; the two colors are the two kinds, blanks are empty homes', ask: 'Share of own kind each asks for', one: 'One round', all: 'Run to the end', again: 'Mix again',
    a: 'Kind A', b: 'Kind B', sad: 'Dot: unhappy', want: 'Each asks for', got: 'Own kind nearby, average', un: 'Unhappy', hh: '', rounds: 'Rounds', rd: '',
    start: (t) => `Freshly mixed: half of each kind, 90% of the squares occupied. Each looks at the eight squares around it and, with under ${t}% of its own kind, moves to an empty square where it would be satisfied.`,
    zero: 'With a threshold of zero nobody moves. This is what random mixing looks like.',
    moving: (n) => `${n} ${n === 1 ? 'household' : 'households'} moved this round. Each move can leave people unhappy on both the old street and the new one.`,
    once: 'This is one board; the card’s figures average 5 boards per threshold, so a single board can be a few points off.',
    done: (t, g) => `No one wants to move any more. Each asked for only ${t}%; after the moves the average is ${g}% of its own kind nearby.`,
    stuck: (n) => (n === 1 ? `1 household is still unhappy but can't find an empty square that would satisfy it, so it stays where it is.`
      : `${n} households are still unhappy but can't find an empty square that would satisfy them, so they stay where they are.`),
    say: (t, g, u) => `Threshold ${t}%, own kind nearby ${g}% on average, ${u} unhappy`,
  },
};

export function mount(root, lang) {
  const w = W[lang];
  let seed = 11;
  let rand = rng(seed);
  let percent = 30;
  let cells = [];
  let rounds = 0;
  let last = -1; // households moved in the latest round; -1 before any round
  const C = 12; const PAD = 0.75;
  const svg = stage(SIDE * C, SIDE * C, w.label);
  const homes = s('g');
  const marks = s('g');
  svg.append(s('rect', { x: 0, y: 0, width: SIDE * C, height: SIDE * C, rx: 3, class: 'f-blk' }), homes, marks);
  const rects = Array.from({ length: SIDE * SIDE }, (_, i) => s('rect', {
    x: (i % SIDE) * C + PAD, y: Math.floor(i / SIDE) * C + PAD, width: C - 2 * PAD, height: C - 2 * PAD, rx: 1.5,
  }));
  homes.append(...rects);

  const legend = h('div', { class: 'rd' });
  const read = h('div', { class: 'rd' });
  const note = h('div', { class: 'rd' });
  const say = live();
  const pick = chips(w.ask, THRESHOLDS.map((t) => [t, `${t}%`]), percent, (v) => { percent = v; mix(false); });
  const oneBtn = button(w.one, () => { run.stop(); step(); });
  const allBtn = button(w.all, () => {
    if (reduced()) { let n = 0; do { n = round(cells, SIDE, percent, rand); if (n) rounds++; last = n; } while (n > 0); draw(); } else run.start();
  }, 'go');
  const againBtn = button(w.again, () => mix(true));
  root.append(
    h('div', { class: 'sc' }, h('span', { text: w.ask }), pick), svg,
    h('div', { class: 'sc' }, allBtn, oneBtn, againBtn), legend, read, note, say,
  );
  put(legend, key('f-acc', w.a), key('f-ink2', w.b), h('span', { text: w.sad }));

  function mix(fresh) {
    run.stop();
    if (fresh) seed += 1;
    rand = rng(seed);
    cells = board(SIDE, FULL, rand);
    rounds = 0; last = -1;
    draw();
  }
  function step() {
    last = round(cells, SIDE, percent, rand);
    if (last) rounds++;
    draw();
    return last > 0;
  }
  const run = ticker(5, () => step());

  function draw() {
    const sad = unhappy(cells, SIDE, percent);
    cells.forEach((kind, i) => rects[i].setAttribute('class', kind === 1 ? 'f-acc' : kind === 2 ? 'f-ink2' : 'f-blk'));
    marks.replaceChildren(...sad.map((i) => s('circle', { cx: (i % SIDE) * C + C / 2, cy: Math.floor(i / SIDE) * C + C / 2, r: 2, class: 'f-paper' })));
    const g = Math.round(likeShare(cells, SIDE) * 100);
    const still = last === 0 || (last < 0 && !sad.length);
    oneBtn.disabled = still; allBtn.disabled = still;
    put(read,
      h('span', {}, w.want, h('b', { text: `${percent}%` })),
      h('span', { class: 'acc' }, w.got, h('b', { text: `${g}%` })),
      h('span', { class: sad.length ? 'warn' : null }, w.un, h('b', { text: `${sad.length}${w.hh}` })),
      h('span', {}, w.rounds, h('b', { text: `${rounds}${w.rd}` })));
    const text = percent === 0 ? w.zero : last < 0 ? w.start(percent) : last > 0 ? w.moving(last) : sad.length ? w.stuck(sad.length) : w.done(percent, g);
    put(note, h('span', { text }), h('span', { text: w.once }));
    say.say(w.say(percent, g, sad.length));
  }
  mix(false);
}
