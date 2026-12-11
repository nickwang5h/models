// 逆向归纳: the card's game, Race to 30. Two players take turns counting on from 1, one or two numbers a turn, and
// whoever says 30 wins. The reader plays the page. The page plays by backward induction: it stops on a number from
// which it is sure to win whenever it can reach one, and otherwise counts a single number (a choice of this demo; the
// card does not say what a losing player does).
import { h, s, stage, chips, toggle, button, live, key, put } from './kit.mjs';

export const TARGET = 30;
export const MAX = 2;

// win[n]: the player who has just counted to n is sure to win. Worked back from the target: stopping on n wins when
// every number the other player can stop on next is a losing stop. win[0] is the start: true means the second to count wins.
export function winning(target = TARGET, max = MAX) {
  const win = new Array(target + 1).fill(false);
  win[target] = true;
  for (let n = target - 1; n >= 0; n--) {
    let safe = true;
    for (let k = 1; k <= max && n + k <= target; k++) if (win[n + k]) safe = false;
    win[n] = safe;
  }
  return win;
}
// The numbers worth stopping on, lowest first: 3, 6 … 30 on the card.
export const stops = (target = TARGET, max = MAX) => winning(target, max).flatMap((w, n) => (w && n > 0 ? [n] : []));

// How many numbers to count from n: the count that lands on a sure-win stop, or 1 when there is none.
export function best(n, target = TARGET, max = MAX) {
  const win = winning(target, max);
  for (let k = 1; k <= max && n + k <= target; k++) if (win[n + k]) return k;
  return 1;
}

// A whole game. `first` is 'you' or 'page'; `you(n)` says how many numbers the reader counts from n. The page plays best().
export function play(first, you, target = TARGET, max = MAX) {
  const moves = [];
  let n = 0;
  let who = first;
  while (n < target) {
    const want = who === 'page' ? best(n, target, max) : you(n);
    const k = Math.max(1, Math.min(max, target - n, Math.round(want) || 1));
    moves.push({ who, from: n, to: n + k });
    n += k;
    if (n < target) who = who === 'page' ? 'you' : 'page';
  }
  return { moves, winner: who };
}

// The number of different ways to count from 0 to the target, trying forward (the card: more than 1.3 million).
export function ways(target = TARGET, max = MAX) {
  const w = [1];
  for (let n = 1; n <= target; n++) { w[n] = 0; for (let k = 1; k <= max && k <= n; k++) w[n] += w[n - k]; }
  return w[target];
}

const W = {
  zh: { label: '从 1 到 30 的一排数，你数的和页面数的各一种颜色', rule: '轮流接着数 1 个或 2 个数，谁数到 30 谁赢',
    first: '谁先数', you: '你先数', page: '让页面先数', one: '数 1 个', two: '数 2 个', mark: '标出必争的数', again: '再来一局',
    mine: '你数的', its: '页面数的', at: '数到', none: '还没开始，轮到你', turn: '轮到你',
    last: (a, b) => `刚才你数 ${a} 个，页面接着数 ${b} 个`,
    lost: '页面数到 30，页面赢。', won: '你数到 30，你赢了。', score: (a, b) => `你赢 ${a} 局 · 页面赢 ${b} 局`,
    marks: (n, all) => `圈出的 ${n} 个数是从 30 倒着推出来的：数到其中一个，对手数几个，你都能补到下一个。往前一条条试，数法有 ${all} 种。`,
    weak: '演示的设定：页面够不着圈出的数时，只数 1 个。',
    say: (a, b) => `你数到 ${a}，页面数到 ${b}`, start: (b) => `页面先数到 ${b}`, num: (n) => String(n) },   // the Chinese cards write numbers without separators
  en: { label: 'The numbers 1 to 30 in a block, yours and the page\'s in two colors', rule: 'Take turns counting on by 1 or 2 numbers; whoever says 30 wins',
    first: 'Who counts first', you: 'You first', page: 'Page first', one: 'Count 1', two: 'Count 2', mark: 'Mark the stops to reach', again: 'New game',
    mine: 'Yours', its: 'The page\'s', at: 'Count is at', none: 'Not started: your turn', turn: 'Your turn',
    last: (a, b) => `You counted ${a}, the page then counted ${b}`,
    lost: 'The page says 30 and wins.', won: 'You say 30: you win.', score: (a, b) => `You ${a} · Page ${b}`,
    marks: (n, all) => `The ${n} ringed numbers come from working back from 30: reach one, and whatever the other side counts, you can make it to the next. Tried forward, there are ${all} ways to count.`,
    weak: 'Set for this demo: when the page cannot reach a ringed number, it counts just 1.',
    say: (a, b) => `You counted to ${a}, the page to ${b}`, start: (b) => `The page starts and counts to ${b}`, num: (n) => n.toLocaleString('en-US') },
};

export function mount(root, lang) {
  const w = W[lang];
  const COLS = 6; const CW = 56; const CH = 30; const GAP = 4; const TOP = 22;
  const ROWS = Math.ceil(TARGET / COLS);
  const svg = stage(COLS * CW + (COLS - 1) * GAP, TOP + ROWS * (CH + GAP), w.label);
  svg.append(s('text', { x: 0, y: 12, class: 't-mut', text: w.rule }));
  const good = new Set(stops());
  const cells = [];
  for (let n = 1; n <= TARGET; n++) {
    const x = ((n - 1) % COLS) * (CW + GAP); const y = TOP + Math.floor((n - 1) / COLS) * (CH + GAP);
    const box = s('rect', { x, y, width: CW, height: CH, rx: 4, class: 'f-blk' });
    const ring = s('rect', { x: x + 2, y: y + 2, width: CW - 4, height: CH - 4, rx: 3, class: 'ln k-ink' });
    const num = s('text', { x: 0, y: 0, class: 'big mid', text: String(n) });
    svg.append(box, ring, num);
    cells.push({ box, ring, num, at: `translate(${x + CW / 2} ${y + CH / 2 + 5})` });
  }

  let first = 'you';
  let owner = [];          // owner[n - 1]: who counted n
  let lastPair = null;     // [how many the reader counted, how many the page answered]
  let marked = false;
  const wins = { you: 0, page: 0 };
  const say = live();
  const rd = h('div', { class: 'rd' });
  const note = h('div', { class: 'rd' });

  const count = (who, k) => { for (let i = 0; i < k && owner.length < TARGET; i++) owner.push(who); };
  const done = () => owner.length >= TARGET;
  function pageTurn() {
    const k = Math.min(best(owner.length), TARGET - owner.length);
    count('page', k);
    return k;
  }
  function reset() {
    owner = []; lastPair = null;
    if (first === 'page') { pageTurn(); say.say(w.start(owner.length)); }
    draw();
  }
  function move(k) {
    if (done()) return;
    const mine = Math.min(k, TARGET - owner.length);
    count('you', mine);
    const at = owner.length;
    if (done()) { wins.you += 1; lastPair = null; say.say(w.won); draw(); return; }
    const its = pageTurn();
    lastPair = [mine, its];
    if (done()) { wins.page += 1; say.say(w.lost); } else say.say(w.say(at, owner.length));
    draw();
  }

  const starter = chips(w.first, [['you', w.you], ['page', w.page]], first, (v) => { first = v; reset(); });
  const one = button(w.one, () => move(1), 'go');
  const two = button(w.two, () => move(2), 'go');
  const mark = toggle(w.mark, marked, (on) => { marked = on; draw(); });
  const again = button(w.again, reset);
  root.append(svg, h('div', { class: 'sc' }, one, two, again), h('div', { class: 'sc' }, starter, mark), rd, note, say);

  function draw() {
    cells.forEach((c, i) => {
      const who = owner[i];
      c.box.setAttribute('class', who === 'you' ? 'f-acc' : who === 'page' ? 'f-mut' : 'f-blk');
      // a number on a filled cell is drawn in the paper colour; `big` would win over it in the stylesheet, so the
      // plain size is scaled up to the same 15px instead
      c.num.setAttribute('class', who ? 'mid f-paper' : 'big mid');
      c.num.setAttribute('transform', who ? `${c.at} scale(1.36)` : c.at);
      c.ring.style.display = marked && good.has(i + 1) ? '' : 'none';
    });
    const over = done();
    one.disabled = over; two.disabled = over || owner.length > TARGET - 2;
    again.className = over ? 'go' : '';
    const end = over ? (owner[TARGET - 1] === 'you' ? w.won : w.lost) : null;
    put(rd,
      key('f-acc', w.mine), key('f-mut', w.its),
      h('span', { class: over && owner[TARGET - 1] === 'page' ? 'warn' : 'acc' }, owner.length ? w.at : w.none, owner.length ? h('b', { text: String(owner.length) }) : null),
      end ? h('span', { text: end }) : owner.length ? h('span', { text: w.turn }) : null,
      lastPair && h('span', { text: w.last(lastPair[0], lastPair[1]) }),
      wins.you + wins.page > 0 && h('span', { text: w.score(wins.you, wins.page) }));
    const lines = [marked && w.marks(good.size, w.num(ways())), first === 'page' && w.weak].filter(Boolean);
    put(note, lines.map((text) => h('span', { text })));
    note.hidden = !lines.length;
  }
  reset();
}
