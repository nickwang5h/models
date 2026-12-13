// The two boards of the Schelling card's figure: node scripts/schelling-board.mjs [seed] prints {before, after, share}.
// The card's rule on a small board: two kinds in equal numbers, nine squares in ten lived in; a household looks at
// the eight squares around it and is unhappy when fewer than three in ten of its neighbours are its own kind; an
// unhappy household moves to a random empty square where it would be happy. Capitals in `before` are the unhappy.
import { seeded } from '../public/figure.mjs';

const N = 16; const FULL = 0.9; const WANT = 0.3;
const rand = seeded(Number(process.argv[2] ?? 1));
const pick = (n) => Math.floor(rand() * n);
const cells = Array.from({ length: N * N }, (_, k) => (k < Math.round(N * N * FULL / 2) ? 'a' : k < 2 * Math.round(N * N * FULL / 2) ? 'b' : '.'));
for (let k = cells.length - 1; k > 0; k--) { const j = pick(k + 1); [cells[k], cells[j]] = [cells[j], cells[k]]; }
const around = (k) => { const out = []; const r = Math.floor(k / N); const c = k % N; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr; const cc = c + dc; if ((dr || dc) && rr >= 0 && rr < N && cc >= 0 && cc < N) out.push(rr * N + cc); } return out; };
// the share of a household's neighbours that are its own kind; with no neighbours it has nothing to mind
const share = (k, kind = cells[k]) => { const near = around(k).filter((j) => j !== k && cells[j] !== '.'); return near.length ? near.filter((j) => cells[j] === kind).length / near.length : 1; };
const unhappy = () => cells.map((v, k) => k).filter((k) => cells[k] !== '.' && share(k) < WANT);
const mean = () => { const lived = cells.map((v, k) => k).filter((k) => cells[k] !== '.'); return lived.reduce((s, k) => s + share(k), 0) / lived.length; };
const rows = (mark) => Array.from({ length: N }, (_, r) => cells.slice(r * N, r * N + N).map((v, c) => (mark.has(r * N + c) ? v.toUpperCase() : v)).join(''));

const first = unhappy();
const before = rows(new Set(first)); const shareBefore = mean();
let moves = 0;
for (let round = 0; round < 200; round++) {
  const list = unhappy();
  if (!list.length) break;
  for (const k of list) {
    if (cells[k] === '.' || share(k) >= WANT) continue;
    const kind = cells[k];
    cells[k] = '.';
    const free = cells.map((v, j) => j).filter((j) => cells[j] === '.' && j !== k && share(j, kind) >= WANT);
    if (!free.length) { cells[k] = kind; continue; }
    cells[free[pick(free.length)]] = kind; moves++;
  }
}
console.log(JSON.stringify({ before, after: rows(new Set()), unhappyBefore: first.length, unhappyAfter: unhappy().length, moves, shareBefore: Math.round(shareBefore * 100), shareAfter: Math.round(mean() * 100) }, null, 1));
