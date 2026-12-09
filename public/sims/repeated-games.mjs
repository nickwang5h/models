// 重复博弈: Axelrod's round robin. Every pair of the chosen strategies plays the game for a number of rounds, and each
// also plays one game against itself, as on the card. Scores as on the card: both cooperate 3 each, both defect 1 each,
// a lone defector 4 and the one betrayed 0.
// What came later: with an error rate each intended move comes out the other way with that chance, and two
// strategies built for such slips can join (Nowak and Sigmund): Generous Tit for Tat and Win-stay, lose-shift.
import { h, s, stage, chips, toggle, button, live, rng, tween } from './kit.mjs';

export const PAY = { CC: [3, 3], CD: [0, 4], DC: [4, 0], DD: [1, 1] };

// How often Generous Tit for Tat still cooperates after the other defected (Nowak & Sigmund 1992): the most it can
// forgive while Always defect still cannot get rich off it, min(1 − (T−R)/(R−S), (R−P)/(T−P)). T is the lone defector's
// score, R both cooperating, P both defecting, S the one betrayed. With the card's 4, 3, 1, 0 both terms are 2/3, so it
// forgives two times in three (with Axelrod's 5, 3, 1, 0 it would be 1/3).
export function generosity(pay = PAY) {
  const [R] = pay.CC; const [P] = pay.DD; const [S, T] = pay.CD;
  return Math.min(1 - (T - R) / (R - S), (R - P) / (T - P));
}
export const GENEROUS = generosity();

const last = (moves) => moves[moves.length - 1];
// A strategy answers 'C' or 'D' from its own moves, the other's moves and a random number.
export const STRATEGIES = {
  tft: (me, them) => (them.length ? last(them) : 'C'),
  allc: () => 'C',
  alld: () => 'D',
  // copies the other's last move, and defects anyway every fourth round
  sneak: (me, them) => ((me.length + 1) % 4 === 0 ? 'D' : them.length ? last(them) : 'C'),
  grim: (me, them) => (them.includes('D') ? 'D' : 'C'),
  // tit for two tats: hits back only after two defections in a row
  tf2t: (me, them) => (them.length >= 2 && last(them) === 'D' && them[them.length - 2] === 'D' ? 'D' : 'C'),
  rand: (me, them, r) => (r() < 0.5 ? 'C' : 'D'),
  // Generous Tit for Tat: as Tit for Tat, but after a defection still cooperates with chance GENEROUS
  gtft: (me, them, r) => (!them.length || last(them) === 'C' || r() < GENEROUS ? 'C' : 'D'),
  // Win-stay, lose-shift (Pavlov; Nowak & Sigmund 1993): after 3 or 4 it repeats its move, after 0 or 1 it switches;
  // that is, it cooperates when both did the same last round
  wsls: (me, them) => (!me.length || last(me) === last(them) ? 'C' : 'D'),
};
export const ORDER = ['tft', 'allc', 'alld', 'sneak', 'grim', 'tf2t', 'rand', 'gtft', 'wsls'];
export const ERRORS = [0, 0.01, 0.05, 0.1];
export const REPEATS = 200;   // with errors, games per pair, averaged: one game is too jumpy to read

const flip = (m) => (m === 'C' ? 'D' : 'C');
// One game of `rounds` rounds: the two scores after every round (cumulative), from 0. With an error rate, each move
// the strategy meant comes out the other way with that chance, and both sides see the move that was made.
export function match(a, b, rounds, rand = rng(1), err = 0) {
  const ma = []; const mb = [];
  const sa = [0]; const sb = [0];
  for (let k = 0; k < rounds; k++) {
    let x = STRATEGIES[a](ma, mb, rand);
    let y = STRATEGIES[b](mb, ma, rand);
    if (err > 0) {
      if (rand() < err) x = flip(x);
      if (rand() < err) y = flip(y);
    }
    ma.push(x); mb.push(y);
    const [pa, pb] = PAY[x + y];
    sa.push(sa[k] + pa); sb.push(sb[k] + pb);
  }
  return { a: sa, b: sb };
}

// The round robin: for each strategy its total after every round (summed over its games, its game against itself
// counted once) and how many games it won outright. The seed fixes what the random moves do. Without errors each pair
// plays once, as on the card; with errors each pair plays `repeats` games and the scores are their average.
export function tournament(ids, rounds, seed = 1, err = 0, repeats = err > 0 ? REPEATS : 1) {
  const rows = Object.fromEntries(ids.map((id) => [id, { id, curve: new Array(rounds + 1).fill(0), wins: 0 }]));
  ids.forEach((a, i) => ids.forEach((b, j) => {
    if (j < i) return;
    const ca = new Array(rounds + 1).fill(0); const cb = new Array(rounds + 1).fill(0);
    for (let n = 0; n < repeats; n++) {
      const m = match(a, b, rounds, rng(seed * 1000 + i * 31 + j + n * 7919), err);
      for (let k = 0; k <= rounds; k++) { ca[k] += m.a[k] / repeats; cb[k] += m.b[k] / repeats; }
    }
    for (let k = 0; k <= rounds; k++) {
      rows[a].curve[k] += ca[k];
      if (i !== j) rows[b].curve[k] += cb[k];
    }
    if (i !== j && ca[rounds] > cb[rounds]) rows[a].wins += 1;
    if (i !== j && cb[rounds] > ca[rounds]) rows[b].wins += 1;
  }));
  return ids.map((id) => ({ ...rows[id], total: rows[id].curve[rounds] }));
}

const W = {
  zh: { names: { tft: '以牙还牙', allc: '老实合作', alld: '一贯背叛', sneak: '偷袭', grim: '记仇', tf2t: '两次才还手', rand: '随机', gtft: '宽容以牙还牙', wsls: '赢留输变' },
    who: '参赛的打法', rounds: '每场几轮', round: (n) => `${n} 轮`, again: '再赛一次', won: (n) => `赢 ${n} 场`,
    err: '失误率', errs: (e) => `${Math.round(e * 100)}%`,
    later: '后来的比法：5% 失误、100 轮',
    noise: (e) => `每一步有 ${Math.round(e * 100)}% 的机会出反；每对打 ${REPEATS} 场，分数取平均`,
    gtft: '宽容以牙还牙：对方背叛后，仍有三分之二的时候合作',
    wsls: '赢留输变：这轮得 3 或 4 就照旧，得 0 或 1 就换一招',
    pay: '都合作各 3 · 单独背叛 4 比 0 · 都背叛各 1', label: '循环赛总分，每种打法一根横条',
    say: (list) => `总分：${list}` },
  en: { names: { tft: 'Tit for tat', allc: 'Always cooperate', alld: 'Always defect', sneak: 'Sneak', grim: 'Grudger', tf2t: 'Tit for two tats', rand: 'Random', gtft: 'Generous TFT', wsls: 'Win-stay lose-shift' },
    who: 'Strategies in the tournament', rounds: 'Rounds per game', round: (n) => `${n} round${n === 1 ? '' : 's'}`, again: 'Play again', won: (n) => `won ${n}`,
    err: 'Error rate', errs: (e) => `${Math.round(e * 100)}%`,
    later: 'Later: 5% errors, 100 rounds',
    noise: (e) => `Each move comes out the other way ${Math.round(e * 100)}% of the time; every pair plays ${REPEATS} games, scores averaged`,
    gtft: 'Generous TFT: after a defection, still cooperates two times in three',
    wsls: 'Win-stay lose-shift: after 3 or 4 it repeats its move, after 0 or 1 it switches',
    pay: 'Both cooperate 3 each · lone defector 4 to 0 · both defect 1 each', label: 'Tournament totals, one bar per strategy',
    say: (list) => `Totals: ${list}` },
};

export function mount(root, lang) {
  const w = W[lang];
  let chosen = ['tft', 'allc', 'sneak', 'alld'];
  let rounds = 10;
  let err = 0;
  let seed = 1;
  let stop = () => {};
  const X0 = lang === 'en' ? 112 : 78; const X1 = 270; const ROW = 26; const TOP = 30;
  const svg = stage(360, TOP + ROW * ORDER.length + 4, w.label);
  const pay = s('text', { x: 0, y: 12, class: 't-mut', text: w.pay });
  svg.append(pay);
  const rows = Object.fromEntries(ORDER.map((id) => {
    const g = s('g', { class: 'ease' });
    const name = s('text', { x: X0 - 8, y: 15, class: 'end', text: w.names[id] });
    const bar = s('rect', { x: X0, y: 4, height: 15, rx: 2, class: 'f-mut' });
    const num = s('text', { y: 16, class: 'big' });
    const won = s('text', { y: 16, class: 't-mut' });
    g.append(name, bar, num, won);
    svg.append(g);
    return [id, { g, bar, num, won }];
  }));

  const say = live();
  const toggles = Object.fromEntries(ORDER.map((id) => [id, toggle(w.names[id], chosen.includes(id), (on) => {
    chosen = on ? ORDER.filter((x) => x === id || chosen.includes(x)) : chosen.filter((x) => x !== id);
    run();
  })]));
  const picks = h('div', { class: 'chips', role: 'group', 'aria-label': w.who }, Object.values(toggles));
  const howLong = chips(w.rounds, [1, 10, 100].map((n) => [n, w.round(n)]), rounds, (v) => { rounds = v; run(); });
  const slips = chips(w.err, ERRORS.map((e) => [e, w.errs(e)]), err, (v) => { err = v; run(); });
  const again = button(w.again, () => { seed += 1; run(); }, 'go');
  // the moment the later work is about: the two new strategies join, moves slip one time in twenty, games run long
  const later = button(w.later, () => {
    chosen = ORDER.filter((x) => x === 'gtft' || x === 'wsls' || chosen.includes(x));
    for (const [id, t] of Object.entries(toggles)) t.set(chosen.includes(id));
    err = 0.05; slips.set(err);
    rounds = 100; howLong.set(rounds);
    run();
  });
  const note = h('div', { class: 'rd' });
  root.append(svg, h('div', { class: 'sc' }, picks), h('div', { class: 'sc' }, howLong, again), h('div', { class: 'sc' }, h('span', { text: w.err, 'aria-hidden': 'true', style: 'font-size:var(--fs-13);color:var(--ink2)' }), slips), h('div', { class: 'sc' }, later), note, say);

  function run() {
    stop();
    const lines = [err > 0 && w.noise(err), chosen.includes('gtft') && w.gtft, chosen.includes('wsls') && w.wsls].filter(Boolean);
    note.replaceChildren(...lines.map((text) => h('span', { text })));
    note.hidden = !lines.length;
    for (const [id, r] of Object.entries(rows)) r.g.style.display = chosen.includes(id) ? '' : 'none';
    svg.setAttribute('viewBox', `0 0 360 ${TOP + ROW * Math.max(2, chosen.length) + 4}`);
    if (chosen.length < 2) { for (const r of Object.values(rows)) r.g.style.display = 'none'; return; }
    const table = tournament(chosen, rounds, seed, err);
    const best = Math.max(...table.map((t) => t.total), 1);
    const place = (k, final) => {
      const now = table.map((t) => ({ ...t, v: Math.round(t.curve[k]) })).sort((a, b) => b.v - a.v || ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
      now.forEach((t, n) => {
        const r = rows[t.id];
        r.g.style.transform = `translate(0px, ${TOP + n * ROW}px)`;
        const wdt = Math.max(1, ((X1 - X0) * t.v) / best);
        r.bar.setAttribute('width', wdt.toFixed(1));
        r.bar.setAttribute('class', n === 0 && final ? 'f-acc' : t.id === 'alld' ? 'f-warn' : 'f-mut');
        r.num.setAttribute('x', (X0 + wdt + 6).toFixed(1));
        r.num.textContent = String(t.v);
        r.won.setAttribute('x', (X0 + wdt + 12 + String(t.v).length * 9).toFixed(1));
        // with errors the scores are averages over many games, so "games won" means little: left out
        r.won.textContent = final && err === 0 ? w.won(t.wins) : '';
      });
      return now;
    };
    stop = tween(1200, (p) => {
      const k = Math.round(p * rounds);
      const now = place(k, p === 1);
      if (p === 1) say.say(w.say(now.map((t) => `${w.names[t.id]} ${t.v}`).join(lang === 'en' ? ', ' : '，')));
    });
  }
  run();
}
