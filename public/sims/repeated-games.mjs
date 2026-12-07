// 重复博弈: Axelrod's round robin. Every pair of the chosen strategies plays the game for a number of rounds, and each
// also plays one game against itself, as on the card. Scores as on the card: both cooperate 3 each, both defect 1 each,
// a lone defector 4 and the one betrayed 0.
import { h, s, stage, chips, toggle, button, live, rng, tween } from './kit.mjs';

export const PAY = { CC: [3, 3], CD: [0, 4], DC: [4, 0], DD: [1, 1] };

// A strategy answers 'C' or 'D' from its own moves, the other's moves and a random number.
export const STRATEGIES = {
  tft: (me, them) => (them.length ? them[them.length - 1] : 'C'),
  allc: () => 'C',
  alld: () => 'D',
  // copies the other's last move, and defects anyway every fourth round
  sneak: (me, them) => ((me.length + 1) % 4 === 0 ? 'D' : them.length ? them[them.length - 1] : 'C'),
  grim: (me, them) => (them.includes('D') ? 'D' : 'C'),
  tf2t: (me, them) => (them.length >= 2 && them[them.length - 1] === 'D' && them[them.length - 2] === 'D' ? 'D' : 'C'),
  rand: (me, them, r) => (r() < 0.5 ? 'C' : 'D'),
};
export const ORDER = ['tft', 'allc', 'alld', 'sneak', 'grim', 'tf2t', 'rand'];

// One game of `rounds` rounds: the two scores after every round (cumulative), from 0.
export function match(a, b, rounds, rand = rng(1)) {
  const ma = []; const mb = [];
  const sa = [0]; const sb = [0];
  for (let k = 0; k < rounds; k++) {
    const x = STRATEGIES[a](ma, mb, rand);
    const y = STRATEGIES[b](mb, ma, rand);
    ma.push(x); mb.push(y);
    const [pa, pb] = PAY[x + y];
    sa.push(sa[k] + pa); sb.push(sb[k] + pb);
  }
  return { a: sa, b: sb };
}

// The round robin: for each strategy its total after every round (summed over its games, its game against itself
// counted once) and how many games it won outright. The seed fixes what the random strategy does.
export function tournament(ids, rounds, seed = 1) {
  const rows = Object.fromEntries(ids.map((id) => [id, { id, curve: new Array(rounds + 1).fill(0), wins: 0 }]));
  ids.forEach((a, i) => ids.forEach((b, j) => {
    if (j < i) return;
    const m = match(a, b, rounds, rng(seed * 1000 + i * 31 + j));
    for (let k = 0; k <= rounds; k++) {
      rows[a].curve[k] += m.a[k];
      if (i !== j) rows[b].curve[k] += m.b[k];
    }
    if (i !== j && m.a[rounds] > m.b[rounds]) rows[a].wins += 1;
    if (i !== j && m.b[rounds] > m.a[rounds]) rows[b].wins += 1;
  }));
  return ids.map((id) => ({ ...rows[id], total: rows[id].curve[rounds] }));
}

const W = {
  zh: { names: { tft: '以牙还牙', allc: '老实合作', alld: '一贯背叛', sneak: '偷袭', grim: '记仇', tf2t: '宽容', rand: '随机' },
    who: '参赛的打法', rounds: '每场几轮', round: (n) => `${n} 轮`, again: '再赛一次', won: (n) => `赢 ${n} 场`,
    pay: '都合作各 3 · 单独背叛 4 比 0 · 都背叛各 1', label: '循环赛总分，每种打法一根横条',
    say: (list) => `总分：${list}` },
  en: { names: { tft: 'Tit for tat', allc: 'Always cooperate', alld: 'Always defect', sneak: 'Sneak', grim: 'Grudger', tf2t: 'Forgiving', rand: 'Random' },
    who: 'Strategies in the tournament', rounds: 'Rounds per game', round: (n) => `${n} round${n === 1 ? '' : 's'}`, again: 'Play again', won: (n) => `won ${n}`,
    pay: 'Both cooperate 3 each · lone defector 4 to 0 · both defect 1 each', label: 'Tournament totals, one bar per strategy',
    say: (list) => `Totals: ${list}` },
};

export function mount(root, lang) {
  const w = W[lang];
  let chosen = ['tft', 'allc', 'sneak', 'alld'];
  let rounds = 10;
  let seed = 1;
  let stop = () => {};
  const X0 = 74; const X1 = 300; const ROW = 26; const TOP = 30;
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
  const picks = h('div', { class: 'chips', role: 'group', 'aria-label': w.who }, ORDER.map((id) => toggle(w.names[id], chosen.includes(id), (on) => {
    chosen = on ? ORDER.filter((x) => x === id || chosen.includes(x)) : chosen.filter((x) => x !== id);
    run();
  })));
  const howLong = chips(w.rounds, [1, 10, 100].map((n) => [n, w.round(n)]), rounds, (v) => { rounds = v; run(); });
  const again = button(w.again, () => { seed += 1; run(); }, 'go');
  root.append(svg, h('div', { class: 'sc' }, picks), h('div', { class: 'sc' }, howLong, again), say);

  function run() {
    stop();
    for (const [id, r] of Object.entries(rows)) r.g.style.display = chosen.includes(id) ? '' : 'none';
    svg.setAttribute('viewBox', `0 0 360 ${TOP + ROW * Math.max(2, chosen.length) + 4}`);
    if (chosen.length < 2) { for (const r of Object.values(rows)) r.g.style.display = 'none'; return; }
    const table = tournament(chosen, rounds, seed);
    const best = Math.max(...table.map((t) => t.total), 1);
    const place = (k, final) => {
      const now = table.map((t) => ({ ...t, v: t.curve[k] })).sort((a, b) => b.v - a.v || ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
      now.forEach((t, n) => {
        const r = rows[t.id];
        r.g.style.transform = `translate(0px, ${TOP + n * ROW}px)`;
        const wdt = Math.max(1, ((X1 - X0) * t.v) / best);
        r.bar.setAttribute('width', wdt.toFixed(1));
        r.bar.setAttribute('class', n === 0 && final ? 'f-acc' : t.id === 'alld' ? 'f-warn' : 'f-mut');
        r.num.setAttribute('x', (X0 + wdt + 6).toFixed(1));
        r.num.textContent = String(t.v);
        r.won.setAttribute('x', (X0 + wdt + 12 + String(t.v).length * 9).toFixed(1));
        r.won.textContent = final ? w.won(t.wins) : '';
      });
      return now;
    };
    stop = tween(1200, (p) => {
      const k = Math.round(p * rounds);
      const now = place(k, p === 1);
      if (p === 1) say.say(w.say(now.map((t) => `${w.names[t.id]} ${t.v}`).join('，')));
    });
  }
  run();
}
