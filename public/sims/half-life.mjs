// 半衰期: the card's coins. Toss every coin left; the ones that land heads leave. No coin remembers how often it has been
// tossed, so each round takes about half of whatever is left, and the dashed marks (half, then half again) are where
// the count should land.
import { h, s, stage, chips, button, live, rng, tween, put } from './kit.mjs';

// One round: each coin still in lands heads with chance one half and leaves. Returns how many are left.
export function toss(coins, rand) {
  let n = 0;
  for (let i = 0; i < coins.length; i++) {
    if (!coins[i]) continue;
    if (rand() < 0.5) coins[i] = false; else n += 1;
  }
  return n;
}
export const expected = (start, rounds) => start / 2 ** rounds;
// How many half-lives have passed when a share f is left (the carbon clock on the card: about half left, about one).
export const halfLives = (f) => Math.log2(1 / f);

const W = {
  zh: { many: '硬币数', toss: '抛一轮', again: '重来', round: (k) => `第 ${k} 轮`, left: '还剩', half: '一半再一半',
    label: '一格一枚硬币，拿走的变成空圈；下面是每轮剩下的枚数', say: (k, n, e) => `第 ${k} 轮，还剩 ${n} 枚，按一半再一半该剩 ${e}` },
  en: { many: 'Coins', toss: 'Toss', again: 'Start over', round: (k) => `Round ${k}`, left: 'Left', half: 'Half, then half again',
    label: 'One cell per coin; gone coins become empty rings. Below: coins left after each round', say: (k, n, e) => `Round ${k}: ${n} coins left; halving says ${e}` },
};
const ROUNDS = 10;
const fmt = (v) => (v >= 10 ? String(Math.round(v)) : v.toFixed(1).replace(/\.0$/, ''));

export function mount(root, lang) {
  const w = W[lang];
  let n = 100;
  let seed = 1;
  let rand = rng(seed);
  let coins = [];
  let history = [];
  let busy = () => {};
  const GW = 236; const GY = 22;
  const BX0 = 8; const BX1 = 352; const BY0 = 262; const BY1 = 330;
  const svg = stage(360, 340, w.label);
  const grid = s('g');
  const title = s('text', { x: 0, y: 14, class: 'big' });
  const bars = s('g');
  svg.append(grid, title, bars, s('line', { x1: BX0, x2: BX1, y1: BY1, y2: BY1, class: 'k-rule' }));

  const read = h('div', { class: 'rd' });
  const say = live();
  const many = chips(w.many, [[16, '16'], [100, '100'], [400, '400']], n, (v) => { n = v; start(); });
  const go = button(w.toss, () => flip(), 'go');
  const again = button(w.again, () => { seed += 1; start(); });
  root.append(svg, h('div', { class: 'sc' }, go, many, again), read, say);

  let cells = [];
  function start() {
    busy();
    rand = rng(seed);
    coins = new Array(n).fill(true);
    history = [n];
    const cols = Math.round(Math.sqrt(n));
    const cell = GW / cols;
    const ox = (360 - GW) / 2;
    cells = coins.map((_, i) => s('circle', {
      cx: (ox + (i % cols) * cell + cell / 2).toFixed(1), cy: (GY + Math.floor(i / cols) * cell + cell / 2).toFixed(1),
      r: (cell * 0.38).toFixed(1), class: 'f-acc',
    }));
    grid.replaceChildren(...cells);
    draw();
  }
  function flip() {
    if (history.length > ROUNDS || !history[history.length - 1]) return;
    busy();
    const before = coins.slice();
    history.push(toss(coins, rand));
    // the coins spin, then the heads leave
    busy = tween(380, (t) => {
      const sq = Math.abs(Math.cos(t * Math.PI * 2));
      cells.forEach((c, i) => {
        if (!before[i]) return;
        const cx = c.getAttribute('cx'); const cy = c.getAttribute('cy');
        c.setAttribute('transform', t < 1 ? `translate(${cx} ${cy}) scale(1 ${Math.max(0.05, sq).toFixed(2)}) translate(${-cx} ${-cy})` : '');
      });
    }, draw);
    draw(true);
  }
  function draw(spinning = false) {
    if (!spinning) cells.forEach((c, i) => c.setAttribute('class', coins[i] ? 'f-acc' : 'f-paper k-rule'));
    const k = history.length - 1;
    const now = history[k];
    title.textContent = `${w.round(k)} · ${w.left} ${now}`;
    const bw = (BX1 - BX0) / (ROUNDS + 1);
    const y = (v) => BY1 - ((BY1 - BY0) * v) / n;
    bars.replaceChildren(...Array.from({ length: ROUNDS + 1 }, (_, r) => [
      r < history.length ? s('rect', { x: BX0 + r * bw + 3, width: bw - 6, y: y(history[r]), height: BY1 - y(history[r]), class: 'f-acc', opacity: 0.8 }) : null,
      s('line', { x1: BX0 + r * bw + 1, x2: BX0 + (r + 1) * bw - 1, y1: y(expected(n, r)), y2: y(expected(n, r)), class: 'k-ink thin dash' }),
    ]).flat().filter(Boolean));
    go.disabled = k >= ROUNDS || now === 0;
    put(read, h('span', { class: 'acc' }, w.left, h('b', { text: String(now) })), h('span', {}, w.half, h('b', { text: fmt(expected(n, k)) })));
    say.say(w.say(k, now, fmt(expected(n, k))));
  }
  start();
}
