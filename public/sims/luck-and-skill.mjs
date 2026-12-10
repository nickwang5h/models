// 运气与技能: the card's table-tennis matches. The stronger side wins each game with a chance of 60%, or 55% once
// everyone has trained up; a match is one game, best of three, five or seven (the card's four), or best of 31 to see
// what many games do. A hundred matches, one square each: with a small edge and few games the weaker side takes a lot.
import { h, s, stage, button, chips, live, rng, put, key } from './kit.mjs';

export const EDGES = [0.6, 0.55];          // the stronger side's chance in each game
export const FORMATS = [1, 3, 5, 7, 31];   // games at most in a match; the first to win more than half takes it
export const MATCHES = 100;
export const SEED = 21;

const choose = (n, k) => { let c = 1; for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i; return c; };
// The chance the stronger side takes a best-of-n match, winning each game with chance p: the binomial tail from
// "more than half" up. (Stopping once someone has enough games changes nothing: the rest couldn't turn it round.)
export function winChance(p, n) {
  let sum = 0;
  for (let k = (n + 1) / 2; k <= n; k++) sum += choose(n, k) * p ** k * (1 - p) ** (n - k);
  return sum;
}
// One match: games until one side has more than half of n. {a, b}: games to the stronger and to the weaker side.
export function match(rand, p, n) {
  const need = (n + 1) / 2;
  let a = 0; let b = 0;
  while (a < need && b < need) { if (rand() < p) a += 1; else b += 1; }
  return { a, b };
}
export const matches = (rand, p, n, count = MATCHES) => Array.from({ length: count }, () => match(rand, p, n));
export const strongWins = (list) => list.filter((m) => m.a > m.b).length;

const W = {
  zh: { edge: '强的一方每局赢', format: '一场打几局', formats: { 1: '一局', 3: '三局两胜', 5: '五局三胜', 7: '七局四胜', 31: '31 局 16 胜' },
    one: '打一场', many: '再打 100 场', title: (f, n, k) => `${f} · ${n} 场里弱的一方赢了 ${k} 场`, strong: '强的一方赢', weak: '弱的一方赢', unit: ' 场',
    exact: '照算，强的一方该赢', note: '演示假设：「31 局 16 胜」是这里另加的一档，卡上只讲到七局四胜', last: '刚打的这场', label: '一百场比赛，一格一场：绿的是强的一方赢，红的是弱的一方赢',
    say: (f, n, a, b, e) => `${f}，打了 ${n} 场：强的一方赢 ${a} 场，弱的一方赢 ${b} 场；照算强的一方该赢 ${e}` },
  en: { edge: 'Stronger side wins each game', format: 'Games in a match', formats: { 1: '1 game', 3: 'Best of 3', 5: 'Best of 5', 7: 'Best of 7', 31: 'Best of 31' },
    one: 'Play one match', many: 'Play 100 more', title: (f, n, k) => `${f} · the weaker side won ${k} of ${n}`, strong: 'Stronger side won', weak: 'Weaker side won', unit: '',
    exact: 'By the maths, the stronger wins', note: 'An assumption of this demo: “Best of 31” is an extra setting added here; the card stops at best of 7', last: 'The match just played', label: 'A hundred matches, one square each: green when the stronger side won, red when the weaker side did',
    say: (f, n, a, b, e) => `${f}, ${n} matches: the stronger side won ${a}, the weaker side ${b}; by the maths the stronger side wins ${e}` },
};
const pc = (v) => `${Math.round(v * 100)}%`;

export function mount(root, lang) {
  const w = W[lang];
  let p = 0.55;
  let n = 7;
  let draws = 0;          // how many batches this setting has drawn, so each one differs and the first is always the same
  let list = [];
  let rand = rng(SEED);
  const COLS = 20; const CELL = 17; const TOP = 26;
  const svg = stage(COLS * CELL, TOP + (MATCHES / COLS) * CELL, w.label);
  const title = s('text', { x: 0, y: 15, class: 'big' });
  const cells = Array.from({ length: MATCHES }, (_, k) => {
    const r = s('rect', { x: (k % COLS) * CELL, y: TOP + Math.floor(k / COLS) * CELL, width: CELL - 3, height: CELL - 3, rx: 3 });
    svg.append(r);
    return r;
  });
  svg.append(title);

  const read = h('div', { class: 'rd' });
  const say = live();
  const fresh = () => { rand = rng(SEED + draws * 101 + n * 7 + Math.round(p * 100)); draws += 1; };
  const fill = () => { fresh(); list = matches(rand, p, n); draw(); };
  const reset = () => { draws = 0; fill(); };
  const edge = chips(w.edge, EDGES.map((v) => [v, pc(v)]), p, (v) => { p = v; reset(); });
  const form = chips(w.format, FORMATS.map((v) => [v, w.formats[v]]), n, (v) => { n = v; reset(); });
  const one = button(w.one, () => { if (list.length >= MATCHES) { fresh(); list = []; } list.push(match(rand, p, n)); draw(); });
  const many = button(w.many, fill, 'go');
  root.append(svg,
    h('div', { class: 'sc' }, h('span', { class: 'sl', text: w.edge }), edge),
    h('div', { class: 'sc' }, form),
    h('div', { class: 'sc' }, one, many), read, say);

  function draw() {
    const a = strongWins(list);
    const b = list.length - a;
    cells.forEach((r, k) => r.setAttribute('class', k >= list.length ? 'f-rule' : list[k].a > list[k].b ? 'f-acc' : 'f-warn'));
    title.textContent = w.title(w.formats[n], list.length, b);
    const last = list[list.length - 1];
    const e = pc(winChance(p, n));
    put(read,
      key('f-acc', w.strong, `${a}${w.unit}`, 'acc'),
      key('f-warn', w.weak, `${b}${w.unit}`, 'warn'),
      h('span', {}, w.exact, h('b', { text: e })),
      list.length < MATCHES && last ? h('span', {}, w.last, h('b', { text: `${last.a} : ${last.b}` })) : null,
      n === 31 ? h('span', {}, w.note) : null,
    );
    say.say(w.say(w.formats[n], list.length, a, b, e));
  }
  fill();
}
