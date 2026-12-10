// 纳什均衡: the card's own 2×2 tables. Put the two players in a cell, let one of them switch alone and see whether
// that one gains. A cell nobody gains by leaving alone is where play stays. Three tables, all from the card:
// the badminton doubles (two such cells), the two phone-repair shops (one), and the same shops with one number changed
// (the cell moves). Nothing random.
import { h, s, stage, chips, button, live, put } from './kit.mjs';

// pay[row][col] = [row player's payoff, column player's payoff]
export const GAMES = {
  shuttle: [[[0, 0], [1, 1]], [[1, 1], [0, 0]]],   // rows: you go / back off; columns: partner goes / backs off
  shops: [[[5, 5], [8, 4]], [[3, 6], [4, 4]]],     // rows: A house calls / in-store; columns: B the same
  shops2: [[[2, 5], [8, 4]], [[3, 6], [4, 4]]],    // the card's change: A earns only 2 when both make house calls
};
export const ORDER = ['shuttle', 'shops', 'shops2'];

// Where one player lands by switching alone: who 0 is the row player, 1 the column player.
export const other = (r, c, who) => (who === 0 ? [1 - r, c] : [r, 1 - c]);
// What that player gains by it (negative: loses).
export function gain(pay, r, c, who) {
  const [r2, c2] = other(r, c, who);
  return pay[r2][c2][who] - pay[r][c][who];
}
// Stable: neither gains by switching alone.
export const stable = (pay, r, c) => gain(pay, r, c, 0) <= 0 && gain(pay, r, c, 1) <= 0;
export function equilibria(pay) {
  const out = [];
  for (const r of [0, 1]) for (const c of [0, 1]) if (stable(pay, r, c)) out.push([r, c]);
  return out;
}
// Who switches next: the row player if that pays, else the column player if that pays, else nobody (null).
// When both would gain, the row player goes first: a convention of this demo, not something on the card.
export function mover(pay, r, c) {
  if (gain(pay, r, c, 0) > 0) return 0;
  if (gain(pay, r, c, 1) > 0) return 1;
  return null;
}
// The cells play passes through from a start, one lone switch at a time, until nobody wants to switch
// (or it comes back to a cell it has been in, which in a 2×2 table means it would go round for ever).
export function path(pay, r, c) {
  const cells = [[r, c]];
  for (let n = 0; n < 4; n++) {
    const who = mover(pay, r, c);
    if (who === null) break;
    [r, c] = other(r, c, who);
    if (cells.some(([a, b]) => a === r && b === c)) { cells.push([r, c]); break; }
    cells.push([r, c]);
  }
  return cells;
}

const W = {
  zh: {
    label: '收益表：四个格子，箭头指向单独换一下能多赚的方向',
    game: '哪张表', games: { shuttle: '羽毛球', shops: '两家维修店', shops2: '甲那格改成 2' },
    who: { shuttle: ['你', '搭档'], shops: ['甲', '乙'], shops2: ['甲', '乙'] },
    moves: { shuttle: ['冲上去', '退开'], shops: ['上门', '到店'], shops2: ['上门', '到店'] },
    unit: { shuttle: '得分', shops: '月利润（万元）', shops2: '月利润（万元）' },
    out: { shuttle: [['撞在一起', '球接住'], ['球接住', '球落地']] },
    head: (a, b, unit) => `每格：${a}、${b}的${unit}`,
    pair: (x, y) => `${x}，${y}`,
    stays: '停得住', legend: (a, b) => `↕ ${a}单独换 · ↔ ${b}单独换 · 箭头指向多赚的一边`, col: (b, m) => `${b}${m}`,
    sw: (a) => `${a}单独换`, auto: '让想换的人换一步',
    cell: (a, ma, b, mb) => `${a}${ma}、${b}${mb}`,
    to: (a, m) => `${a}单独换成${m}`, arrow: (x, y) => `${x} → ${y}`,
    more: '多赚，会换', less: '变少，不换', same: '一样，不必换',
    rest: ['停得住', '谁单独换都不多赚'], move: ['待不住', '有人单独换能多赚'],
    first: '两人都想换时，这里让表左边那位先换：这是演示的约定，卡上没有',
    say: (cell, pay, verdict) => `${cell}：${pay}。${verdict}`,
  },
  en: {
    label: 'Payoff table: four cells, arrows point the way a lone switch pays',
    game: 'Which table', games: { shuttle: 'Badminton', shops: 'Two repair shops', shops2: 'A’s 5 becomes 2' },
    who: { shuttle: ['You', 'Partner'], shops: ['A', 'B'], shops2: ['A', 'B'] },
    moves: { shuttle: ['Go for it', 'Back off'], shops: ['House calls', 'In-store'], shops2: ['House calls', 'In-store'] },
    unit: { shuttle: 'points', shops: 'monthly profit (10,000 yuan)', shops2: 'monthly profit (10,000 yuan)' },
    out: { shuttle: [['you crash', 'got it'], ['got it', 'hits floor']] },
    head: (a, b, unit) => `Each cell: ${a}, ${b}, in ${unit}`,
    pair: (x, y) => `${x}, ${y}`,
    stays: 'stays', legend: (a, b) => `↕ ${a} alone · ↔ ${b} alone · arrows point to the better payoff`, col: (b, m) => `${b}: ${m.toLowerCase()}`,
    sw: (a) => (a === 'You' ? 'You switch alone' : `${a} switches alone`), auto: 'Let whoever gains switch',
    cell: (a, ma, b, mb) => `${a}: ${ma.toLowerCase()} · ${b}: ${mb.toLowerCase()}`,
    to: (a, m) => `${a} ${a === 'You' ? 'switch' : 'switches'} to ${m.toLowerCase()}`, arrow: (x, y) => `${x} → ${y}`,
    more: 'more, will switch', less: 'less, won’t switch', same: 'same, no reason to switch',
    rest: ['Stays', 'nobody gains by switching alone'], move: ['Can’t last', 'someone gains by switching alone'],
    first: 'When both would switch, the one on the left of the table goes first here: a convention of this demo, not on the card',
    say: (cell, pay, verdict) => `${cell}: ${pay}. ${verdict}`,
  },
};

const X = [70, 226]; const Y = [40, 144]; const CW = 128; const CH = 70;

// Where an arrow key takes the keyboard's place in the table: one cell over, stopping at the edges; null for other keys.
export function step(r, c, key) {
  const by = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[key];
  return by ? [Math.min(1, Math.max(0, r + by[0])), Math.min(1, Math.max(0, c + by[1]))] : null;
}

export function mount(root, lang) {
  const w = W[lang];
  let id = 'shuttle';
  let r = 0; let c = 0;
  const svg = stage(360, 240, w.label);
  const head = s('text', { x: 0, y: 12, class: 't-mut' });
  const legend = s('text', { x: 180, y: 234, class: 'mid t-mut' });
  const colHead = [0, 1].map((j) => s('text', { x: X[j] + CW / 2, y: 32, class: 'mid' }));
  const rowHead = [0, 1].map((i) => s('text', { x: X[0] - 8, y: Y[i] + CH / 2 + 4, class: 'end' }));
  const cells = [0, 1].map((i) => [0, 1].map((j) => {
    const g = s('g');
    const box = s('rect', { x: X[j], y: Y[i], width: CW, height: CH, rx: 6 });
    const num = s('text', { x: X[j] + CW / 2, y: Y[i] + 28, class: 'mid big' });
    const out = s('text', { x: X[j] + CW / 2, y: Y[i] + 45, class: 'mid' });
    const mark = s('text', { x: X[j] + CW / 2, y: Y[i] + 61, class: 'mid t-acc', text: w.stays });
    const ring = s('rect', { x: X[j] + 1, y: Y[i] + 1, width: CW - 2, height: CH - 2, rx: 5, class: 'ln k-ink' });
    const focus = s('rect', { x: X[j] + 4, y: Y[i] + 4, width: CW - 8, height: CH - 8, rx: 3, class: 'ln k-acc thin dash' });
    focus.style.display = 'none';
    g.append(box, num, out, mark, ring, focus);
    // a cell is a button: Tab reaches the table, the arrow keys walk it, Enter or Space stands the players there
    g.setAttribute('role', 'button');
    g.setAttribute('tabindex', i === 0 && j === 0 ? '0' : '-1');
    g.addEventListener('click', () => { r = i; c = j; draw(); });
    g.addEventListener('focus', () => { focus.style.display = ''; });
    g.addEventListener('blur', () => { focus.style.display = 'none'; });
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); r = i; c = j; draw(); return; }
      const to = step(i, j, e.key);
      if (!to) return;
      e.preventDefault();
      e.stopPropagation();   // the page turns cards on the arrow keys; the table keeps them for itself
      for (const row of cells) for (const k of row) k.g.setAttribute('tabindex', '-1');
      const next = cells[to[0]][to[1]].g;
      next.setAttribute('tabindex', '0');
      next.focus();
    });
    return { g, box, num, out, mark, ring };
  }));
  // one arrow in each of the four gaps: across (the column player switching) for each row, down (the row player) for each column
  const arrow = () => { const g = s('g'); const line = s('line', { class: 'ln k-acc' }); const tip = s('polygon', { class: 'f-acc' }); g.append(line, tip); return { g, line, tip }; };
  const across = [0, 1].map(arrow); const down = [0, 1].map(arrow);
  svg.setAttribute('role', 'group');   // a picture's parts are hidden from assistive technology; a group's are not
  svg.append(head, ...colHead, ...rowHead, ...cells.flat().map((k) => k.g), ...across.map((a) => a.g), ...down.map((a) => a.g), legend);

  const say = live();
  const pick = chips(w.game, ORDER.map((k) => [k, w.games[k]]), id, (v) => { id = v; r = 0; c = 0; draw(); });
  const swA = button('', () => { [r, c] = other(r, c, 0); draw(); });
  const swB = button('', () => { [r, c] = other(r, c, 1); draw(); });
  const auto = button(w.auto, () => { const who = mover(GAMES[id], r, c); if (who !== null) { [r, c] = other(r, c, who); draw(); } }, 'go');
  const rd = h('div', { class: 'rd' });
  const note = h('div', { class: 'rd' });
  root.append(svg, h('div', { class: 'sc' }, pick), h('div', { class: 'sc' }, swA, swB, auto), rd, note, say);

  function point(a, x1, y1, x2, y2, dir) {
    // dir +1: towards (x2, y2); −1: towards (x1, y1); 0: no arrow
    a.g.style.display = dir === 0 ? 'none' : '';
    if (dir === 0) return;
    const [fx, fy, tx, ty] = dir > 0 ? [x1, y1, x2, y2] : [x2, y2, x1, y1];
    const ux = Math.sign(tx - fx); const uy = Math.sign(ty - fy);
    a.line.setAttribute('x1', fx); a.line.setAttribute('y1', fy);
    a.line.setAttribute('x2', tx - ux * 6); a.line.setAttribute('y2', ty - uy * 6);
    a.tip.setAttribute('points', `${tx},${ty} ${tx - ux * 8 - uy * 5},${ty - uy * 8 - ux * 5} ${tx - ux * 8 + uy * 5},${ty - uy * 8 + ux * 5}`);
  }

  function draw() {
    const pay = GAMES[id]; const [a, b] = w.who[id]; const mv = w.moves[id];
    head.textContent = w.head(a, b, w.unit[id]);
    legend.textContent = w.legend(a, b);
    for (const k of [0, 1]) { colHead[k].textContent = w.col(b, mv[k]); rowHead[k].textContent = ''; put(rowHead[k], s('tspan', { x: X[0] - 8, dy: -7, text: a }), s('tspan', { x: X[0] - 8, dy: 14, text: mv[k] })); }
    for (const i of [0, 1]) for (const j of [0, 1]) {
      const k = cells[i][j]; const rest = stable(pay, i, j);
      k.box.setAttribute('class', rest ? 'f-soft' : 'f-blk');
      k.num.textContent = w.pair(pay[i][j][0], pay[i][j][1]);
      k.out.textContent = w.out[id]?.[i][j] ?? '';
      k.mark.style.display = rest ? '' : 'none';
      k.ring.style.display = i === r && j === c ? '' : 'none';
      k.g.setAttribute('aria-pressed', String(i === r && j === c));
      k.g.setAttribute('aria-label', `${w.cell(a, mv[i], b, mv[j])} ${w.pair(pay[i][j][0], pay[i][j][1])}`);
    }
    for (const i of [0, 1]) point(across[i], X[0] + CW + 5, Y[i] + CH / 2, X[1] - 5, Y[i] + CH / 2, Math.sign(gain(pay, i, 0, 1)));
    for (const j of [0, 1]) point(down[j], X[j] + CW / 2, Y[0] + CH + 5, X[j] + CW / 2, Y[1] - 5, Math.sign(gain(pay, 0, j, 0)));
    swA.textContent = w.sw(a); swB.textContent = w.sw(b);
    const who = mover(pay, r, c);
    auto.disabled = who === null;
    const line = (p) => {
      const [r2, c2] = other(r, c, p); const g = gain(pay, r, c, p);
      return h('span', { class: g > 0 ? 'acc' : null }, w.to(p === 0 ? a : b, mv[p === 0 ? r2 : c2]), h('b', { text: w.arrow(pay[r][c][p], pay[r2][c2][p]) }), ` ${g > 0 ? w.more : g < 0 ? w.less : w.same}`);
    };
    const here = w.cell(a, mv[r], b, mv[c]); const verdict = who === null ? w.rest : w.move;
    put(rd, h('span', {}, here, h('b', { text: w.pair(pay[r][c][0], pay[r][c][1]) })), line(0), line(1));
    put(note, h('span', { class: who === null ? 'acc' : 'warn' }, h('b', { class: 'rn', text: verdict[0] }), verdict[1]), gain(pay, r, c, 0) > 0 && gain(pay, r, c, 1) > 0 && h('span', { text: w.first }));
    say.say(w.say(here, w.pair(pay[r][c][0], pay[r][c][1]), verdict.join(lang === 'en' ? ': ' : '：')));
  }
  draw();
}
