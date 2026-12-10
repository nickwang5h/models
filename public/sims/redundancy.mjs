// 冗余: the card's water pumps. A thousand periods, one square each; a pump is down in a period with chance 10% (or 30%).
// The water stops only when every pump is down at once, so each independent pump thins the red squares by the same
// factor again. Put the pumps on one power line and the squares where the line is down stay, however many pumps.
import { h, s, stage, chips, toggle, button, live, rng, put, pct } from './kit.mjs';

export const PERIODS = 1000;
export const LINE = 0.05;   // an assumption of the simulation, not a number from the card: how often the shared line is down

// n independent pumps, each down with chance p: the chance all are down at once.
export const together = (p, n) => p ** n;
// The same pumps on one power line that is down with chance `line`: the water stops when the line is down, or all pumps are.
export const shared = (p, n, line = LINE) => line + (1 - line) * together(p, n);
// The draws behind every period: one number per pump and one for the line. The same seed gives the same periods, so
// adding a pump or raising p only changes which of the same squares are red.
export function draws(seed, periods = PERIODS, pumps = 3) {
  const each = Array.from({ length: pumps + 1 }, (_, k) => rng(seed * 16 + k));
  return Array.from({ length: periods }, () => ({ pumps: each.slice(0, pumps).map((r) => r()), line: each[pumps]() }));
}
// What a period is with n pumps: 'line' when the shared line is down, 'pumps' when all n pumps are down, else 'ok'.
export function state(d, p, n, line = 0) {
  if (d.line < line) return 'line';
  return d.pumps.slice(0, n).every((u) => u < p) ? 'pumps' : 'ok';
}
export function count(list, p, n, line = 0) {
  const out = { pumps: 0, line: 0, ok: 0 };
  for (const d of list) out[state(d, p, n, line)] += 1;
  return out;
}

const W = {
  zh: { pumps: '几台泵', pump: (n) => `${n} 台泵`, each: '每台坏的概率', same: '接在同一条电线上', again: '再来一千个时段',
    title: (n, dry) => `${n} 台泵 · 一千个时段里停水 ${dry} 个`, dry: '泵都坏了', fail: (v) => `每台坏 ${v}`, line: '线断了', sum: '按算式', floor: '线自己就占', note: '（演示假设：这条线 5% 的时段断电，卡上没有这个数）',
    label: '一千个时段，一格一个；红格是几台泵一起坏而停水，黑格是电线断了而停水',
    say: (n, dry, f) => `${n} 台泵，一千个时段里停水 ${dry} 个，按算式是 ${f}` },
  en: { pumps: 'Pumps', pump: (n) => (n === 1 ? '1 pump' : `${n} pumps`), each: 'Chance each breaks', same: 'On one power line', again: 'Another 1,000 periods',
    title: (n, dry) => `${n === 1 ? '1 pump' : `${n} pumps`} · no water in ${dry} of 1,000 periods`, dry: 'All pumps down', fail: (v) => `Each fails ${v}`, line: 'Line down', sum: 'The sum says', floor: 'The line alone', note: '(an assumption of this demo, not a number from the card: the line is down 5% of the time)',
    label: 'A thousand periods, one square each; red: every pump is down, so no water; black: the power line is down, so no water',
    say: (n, dry, f) => `${n === 1 ? '1 pump' : `${n} pumps`}: no water in ${dry} of 1,000 periods; the sum says ${f}` },
};
const share = (v) => pct(v, v < 0.01 ? (v < 0.001 ? 2 : 1) : v < 0.1 && Math.round(v * 1000) % 10 ? 1 : 0);

export function mount(root, lang) {
  const w = W[lang];
  let n = 1;
  let p = 0.1;
  let line = false;
  let seed = 1;
  let list = draws(seed);
  const COLS = 40; const CELL = 9; const TOP = 24;
  const svg = stage(COLS * CELL, TOP + (PERIODS / COLS) * CELL, w.label);
  const title = s('text', { x: 0, y: 14, class: 'big' });
  const cells = list.map((_, k) => s('rect', { x: (k % COLS) * CELL, y: TOP + Math.floor(k / COLS) * CELL, width: CELL - 1.6, height: CELL - 1.6, rx: 1.5 }));
  svg.append(title, ...cells);

  const read = h('div', { class: 'rd' });
  const say = live();
  const many = chips(w.pumps, [1, 2, 3].map((v) => [v, w.pump(v)]), n, (v) => { n = v; draw(); });
  const odds = chips(w.each, [[0.1, w.fail('10%')], [0.3, w.fail('30%')]], p, (v) => { p = v; draw(); });
  const tie = toggle(w.same, line, (v) => { line = v; draw(); });
  const again = button(w.again, () => { seed += 1; list = draws(seed); draw(); });
  root.append(svg, h('div', { class: 'sc' }, many, odds), h('div', { class: 'sc' }, tie, again), read, say);

  function draw() {
    const cut = line ? LINE : 0;
    const c = count(list, p, n, cut);
    cells.forEach((r, k) => r.setAttribute('class', { pumps: 'f-warn', line: 'f-ink', ok: 'f-rule' }[state(list[k], p, n, cut)]));
    const dry = c.pumps + c.line;
    const sum = share(line ? shared(p, n) : together(p, n));
    title.textContent = w.title(n, dry);
    put(read,
      h('span', { class: 'warn' }, h('i', { class: 'sw f-warn', 'aria-hidden': 'true' }), w.dry, h('b', { text: String(c.pumps) })),
      line ? h('span', {}, h('i', { class: 'sw f-ink', 'aria-hidden': 'true' }), w.line, h('b', { text: String(c.line) })) : null,
      h('span', {}, w.sum, h('b', { text: sum })),
      line ? h('span', {}, w.floor, h('b', { text: share(LINE) }), ` ${w.note}`) : null,
    );
    say.say(w.say(n, dry, sum));
  }
  draw();
}
