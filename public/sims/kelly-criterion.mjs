// 凯利公式: the card's coin, heads 60% of the time, a win paying the bet. The card's chart counts exactly sixty wins in
// a hundred rounds; here every gambler really flips a hundred times, each with their own luck, and all of them stake
// the same share of what they hold. The same flips are replayed when the share changes, so only the stake differs.
import { h, s, stage, chips, button, live, rng, pts, put, key } from './kit.mjs';

export const P = 0.6;                              // the coin
export const ROUNDS = 100;
export const STAKES = [0.1, 0.2, 0.4, 0.5, 1];     // the shares the card talks about: a tenth, a fifth, 40%, half, everything
export const OPEN = 12;                            // gamblers already at the table when the page opens
export const MANY = 20;
export const MOST = 200;
export const SEED = 60;

export const maker = rng;
// The share that grows fastest: win rate minus loss rate over what a win pays (the card's f = p − q/b).
export const kelly = (p = P, b = 1) => p - (1 - p) / b;
// What one unit of money becomes after so many wins and losses at a stake.
export const after = (f, wins, rounds = ROUNDS) => (1 + f) ** wins * (1 - f) ** (rounds - wins);
// The growth per round in the long run: the typical round's multiplier.
export const growth = (f, p = P) => (1 + f) ** p * (1 - f) ** (1 - p);
// One gambler's luck: a hundred flips, true for heads.
export const flips = (rand, rounds = ROUNDS, p = P) => Array.from({ length: rounds }, () => rand() < p);
// Their money round by round, starting from 1, staking the share f of what they hold each time.
export function run(f, luck) {
  const out = [1];
  for (const won of luck) out.push(out[out.length - 1] * (won ? 1 + f : 1 - f));
  return out;
}
export const wins = (luck) => luck.filter(Boolean).length;
export function median(list) {
  const a = [...list].sort((x, y) => x - y);
  const m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}
// Gambler number k always has the same luck, whatever the stake.
export const luckOf = (k, seed = SEED) => flips(rng(seed + 977 * k));

const times = (v, w) => {
  if (v === 0) return w.bust;
  if (v < 0.01) return w.tiny;
  return w.x(v >= 100 ? String(Math.round(v)) : v >= 10 ? v.toFixed(1) : v.toFixed(2));
};
const W = {
  zh: { bet: (f) => (f === 1 ? '每轮全押' : `每轮押 ${pc(f)}`), stake: '每轮押手里钱的', all: '全押', one: '再来一个人', many: `再来 ${MANY} 个人`, clear: '清空', x: (v) => `${v} 倍`, bust: '输光', tiny: '不到 0.01 倍',
    title: (f, n) => `${f} · ${n} 个人各抛一百轮`, start: '本金', top: '1000 倍', low: '千分之一', round: (n) => `第 ${n} 轮`,
    up: '比本金多的', of: (k, n) => `${k} / ${n} 人`, mid: '中间那位剩', exact: '照卡上正好 60 胜算', last: (k) => `最新这位赢了 ${k} 轮`, lastEnd: '，剩',
    note: '每条线一个人，硬币都是六成朝上，各抛各的；换押法时每人的输赢不变。纵轴每格十倍，只画千分之一到 1000 倍之间（演示假设）。',
    label: '每条线是一个人一百轮里的钱，纵轴每格十倍',
    say: (f, n, k, m) => `${f}，${n} 个人里 ${k} 人比本金多，中间那位剩 ${m}` },
  en: { bet: (f) => (f === 1 ? 'Betting everything' : `Betting ${pc(f)}`), stake: 'Share of your money bet each round', all: 'All in', one: 'One more gambler', many: `${MANY} more`, clear: 'Clear', x: (v) => `${v}×`, bust: 'wiped out', tiny: 'under 0.01×',
    title: (f, n) => `${f} · ${n} gambler${n === 1 ? '' : 's'}, 100 rounds each`, start: 'start', top: '1,000×', low: '1/1,000', round: (n) => `round ${n}`,
    up: 'Ended above the start', of: (k, n) => `${k} of ${n}`, mid: 'The middle one has', exact: 'With exactly 60 wins, as on the card', last: (k) => `The latest won ${k} rounds`, lastEnd: ' and has',
    note: 'One line per gambler; the coin lands heads 60% of the time for all, each with their own flips, and the flips stay the same when you change the share. Each step up the scale is ten times; only 1/1,000 to 1,000× is drawn (an assumption of this demo).',
    label: 'Each line is one gambler’s money over a hundred rounds; each step up the scale is ten times',
    say: (f, n, k, m) => `${f}: ${k} of ${n} ended above the start; the middle one has ${m}` },
};
const pc = (f) => `${Math.round(f * 100)}%`;

export function mount(root, lang) {
  const w = W[lang];
  let f = 0.2;
  let n = OPEN;
  const X0 = 44; const X1 = 352; const Y0 = 30; const Y1 = 208; const LO = -3; const HI = 3;
  const x = (k) => X0 + ((X1 - X0) * k) / ROUNDS;
  const y = (v) => { const l = v > 0 ? Math.log10(v) : LO; return Y1 - ((Y1 - Y0) * (Math.min(HI, Math.max(LO, l)) - LO)) / (HI - LO); };
  const svg = stage(360, 226, w.label);
  const title = s('text', { x: 0, y: 15, class: 'big' });
  const lines = s('g');
  svg.append(
    ...[-3, -2, -1, 0, 1, 2, 3].map((d) => s('line', { x1: X0, x2: X1, y1: y(10 ** d), y2: y(10 ** d), class: d === 0 ? 'k-ink thin dash' : 'k-rule thin' })),
    s('text', { x: X0 - 6, y: y(1000) + 4, class: 'end t-mut', text: w.top }),
    s('text', { x: X0 - 6, y: y(1) + 4, class: 'end', text: w.start }),
    s('text', { x: X0 - 6, y: y(0.001) + 4, class: 'end t-mut', text: w.low }),
    s('text', { x: X0, y: Y1 + 15, class: 't-mut', text: w.round(0) }),
    s('text', { x: X1, y: Y1 + 15, class: 'end t-mut', text: w.round(ROUNDS) }),
    lines, title);

  const read = h('div', { class: 'rd' });
  const say = live();
  const name = (v) => (v === 1 ? w.all : pc(v));
  const stake = chips(w.stake, STAKES.map((v) => [v, name(v)]), f, (v) => { f = v; draw(); });
  const one = button(w.one, () => { n = Math.min(MOST, n + 1); draw(); }, 'go');
  const many = button(w.many, () => { n = Math.min(MOST, n + MANY); draw(); });
  const clear = button(w.clear, () => { n = 0; draw(); });
  root.append(svg, h('div', { class: 'sc' }, h('span', { class: 'sl', text: w.stake }), stake), h('div', { class: 'sc' }, one, many, clear), read, say);

  function draw() {
    const luck = Array.from({ length: n }, (_, k) => luckOf(k));
    const paths = luck.map((l) => run(f, l));
    const ends = paths.map((p) => p[ROUNDS]);
    lines.replaceChildren(...paths.map((p, k) => {
      const lastOne = k === n - 1;
      const up = ends[k] > 1;
      return s('polyline', { points: pts(p.map((v, r) => [x(r), y(v)])), class: lastOne ? `ln ${up ? 'k-acc' : 'k-warn'}` : `ln thin ${up ? 'k-acc' : 'k-warn'}`, opacity: lastOne ? null : 0.3 });
    }));
    title.textContent = w.title(w.bet(f), n);
    one.disabled = many.disabled = n >= MOST;
    const above = ends.filter((v) => v > 1).length;
    put(read,
      n ? key('f-acc', w.up, w.of(above, n), above * 2 > n ? 'acc' : 'warn') : null,
      n ? h('span', {}, w.mid, h('b', { text: times(median(ends), w) })) : null,
      h('span', {}, w.exact, h('b', { text: times(after(f, P * ROUNDS), w) })),
      n ? h('span', {}, w.last(wins(luck[n - 1])), w.lastEnd, h('b', { text: times(ends[n - 1], w) })) : null,
      h('span', {}, w.note),
    );
    if (n) say.say(w.say(w.bet(f), n, above, times(median(ends), w)));
  }
  draw();
}
