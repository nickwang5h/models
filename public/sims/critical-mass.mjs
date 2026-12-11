// 临界质量与相变: the card's forwarded message, one message at a time and with real chance. Everyone who gets it passes
// it on to 0.8, 1 or 1.2 people on average (the card's three cases). On the card's averages a hundred people become 80
// then 64, or 120 then 144; a single message does not follow the average: below 1 every one dies, and above 1 many
// still die in the first rounds while the rest take off. How the chance is drawn (two friends, each told with half the
// average as the chance) and where a message counts as having taken off are assumptions of the demo, said on screen.
import { h, s, stage, chips, button, live, rng, key, put } from './kit.mjs';

export { rng };
export const RATES = [0.8, 1, 1.2];   // the card's averages
export const START = 100;             // the card's hundred people
export const FRIENDS = 2;             // assumption: each person has two friends to tell
export const CAP = 100;               // assumption: a round of this many people counts as taken off

// The card's averaged chain: start people, each passing it to r, n rounds on.
export const expected = (start, r, n) => start * r ** n;
// Below 1, everyone it ever reaches: a / (1 − r).
export const total = (start, r) => (r < 1 ? start / (1 - r) : Infinity);
// How many people one person tells: each friend with chance r / FRIENDS, so r on average.
export function forwards(rand, r) {
  let n = 0;
  for (let k = 0; k < FRIENDS; k++) if (rand() < r / FRIENDS) n += 1;
  return n;
}
// One message from one person: the people in each round until nobody passes it on, or a round reaches the cap.
export function message(rand, r, cap = CAP) {
  const rounds = [1];
  for (;;) {
    const now = rounds[rounds.length - 1];
    if (now >= cap) return { rounds, off: true };
    let next = 0;
    for (let k = 0; k < now; k++) next += forwards(rand, r);
    if (next === 0) return { rounds, off: false };
    rounds.push(next);
  }
}
// The chance a single message dies out sooner or later under this rule (no cap): the smaller root of q = (1 − p + pq)².
export function dieOut(r) {
  const p = r / FRIENDS;
  return r <= 1 ? 1 : ((1 - p) / p) ** 2;
}
// Many messages together: how many died, how many took off, and the people in rounds 1 and 2 across all of them.
export function tally(list) {
  const out = { n: list.length, died: 0, off: 0, round1: 0, round2: 0 };
  for (const m of list) {
    if (m.off) out.off += 1; else out.died += 1;
    out.round1 += m.rounds[1] ?? 0;
    out.round2 += m.rounds[2] ?? 0;
  }
  return out;
}

const W = {
  zh: { rate: '每人平均转给', each: (v) => `${v} 个`, one: '发一条', many: '发一百条', rows: '一行一轮，一个点一个人', skip: (k, lo, hi) => `⋯ 中间 ${k} 轮，每轮 ${lo === hi ? lo : `${lo}–${hi}`} 人 ⋯`, strip: '最近 20 条各传了几轮',
    died: '断了', off: '传开了', unit: ' 条', people: (n) => `${n} 人`,
    thisDied: (k, n) => (k === 0 ? '这条没人转，当场断了' : `这条传了 ${k} 轮就断了，一共 ${n} 人收到`), thisOff: (k) => `这条到第 ${k} 轮过了 ${CAP} 人，传开了`,
    sent: (n) => `一共发了 ${n} 条`, picked: '画的是其中一条：', per: '每 100 条合起来，第 1、2 轮', perVal: (a, b) => `${a}、${b} 人`, avg: (a, b) => `照平均算是 ${a}、${b}`, wait: '发满一百条，再和卡上的平均数比',
    note: (c) => `演示假设：每个收到的人有 ${FRIENDS} 个朋友，各有 ${c} 的机会被转到；哪一轮到了 ${CAP} 人就算传开，不再往下画。`,
    label: '一条消息一轮轮传下去：一行是一轮，一个点是一个收到的人；下面一排是最近二十条消息各传了几轮',
    say: (t, d, o) => `${t}。一共 ${d + o} 条，断了 ${d} 条，传开 ${o} 条` },
  en: { rate: 'Each passes it to, on average', each: (v) => `${v}`, one: 'Send one', many: 'Send 100', rows: 'One row a round, one dot a person', skip: (k, lo, hi) => `⋯ ${k} rounds between, ${lo === hi ? lo : `${lo}–${hi}`} people each ⋯`, strip: 'Last 20 messages: rounds each lasted',
    died: 'Died out', off: 'Took off', unit: '', people: (n) => `${n}`,
    thisDied: (k, n) => (k === 0 ? 'nobody passed this one on' : `this one died after ${k} round${k === 1 ? '' : 's'}, reaching ${n} people in all`), thisOff: (k) => `this one passed ${CAP} people in round ${k} and took off`,
    sent: (n) => `${n} message${n === 1 ? '' : 's'} sent`, picked: 'Drawn here, one of them: ', per: 'Per 100, rounds 1 & 2', perVal: (a, b) => `${a}, ${b}`, avg: (a, b) => `averages say ${a}, ${b}`, wait: 'Send a hundred to compare with the card’s averages',
    note: (c) => `An assumption of this demo: everyone who gets it has ${FRIENDS} friends, each told with a ${c} chance; a round of ${CAP} people counts as taking off and the drawing stops there.`,
    label: 'One message passed on round by round: a row is a round, a dot is a person reached; the strip below shows how many rounds each of the last twenty messages lasted',
    say: (t, d, o) => `${t}. ${d + o} sent: ${d} died out, ${o} took off` },
};
// The rows to draw for one message: every round while they fit, else the first and last EDGE rounds with one entry
// between them for the rounds left out and the fewest and most people any of those had.
export const ROWS = 13;
export const EDGE = 6;
export function fold(rounds) {
  if (rounds.length <= ROWS) return rounds.map((n) => ({ n }));
  const mid = rounds.slice(EDGE, -EDGE);
  return [
    ...rounds.slice(0, EDGE).map((n) => ({ n })),
    { skip: mid.length, lo: Math.min(...mid), hi: Math.max(...mid) },
    ...rounds.slice(-EDGE).map((n) => ({ n })),
  ];
}
const SEED = 117;
const KEEP = 20;

export function mount(root, lang) {
  const w = W[lang];
  let r = 1.2;
  let rand = rng(SEED + Math.round(r * 100));
  let list = [];
  let picked = false;   // the drawn message was picked out of a hundred, not simply the latest
  const svg = stage(360, 262, w.label);
  const TOP = 24; const BOTTOM = 168; const MID = 164; const WIDE = 296;   // the rows of dots
  const SY = 250; const SH = 44;                                             // the strip
  const rows = s('g');
  const strip = s('g');
  svg.append(
    s('text', { x: 0, y: 11, class: 't-mut', text: w.rows }),
    rows,
    s('text', { x: 0, y: SY - SH - 12, class: 't-mut', text: w.strip }),
    s('line', { x1: 0, x2: 360, y1: SY, y2: SY, class: 'k-rule' }),
    strip,
  );

  const read = h('div', { class: 'rd' });
  const say = live();
  let shown = 0;   // which message the rows draw
  const send = (n) => {
    const from = list.length;
    for (let k = 0; k < n; k++) list.push(message(rand, r));
    shown = list.length - 1;
    // after a hundred at once, draw the last one that took off, or failing that the one that lasted longest
    if (n > 1) {
      let best = from;
      for (let k = from; k < list.length; k++) {
        const a = list[k]; const b = list[best];
        if (a.off ? true : !b.off && a.rounds.length > b.rounds.length) best = k;
      }
      shown = best;
    }
    picked = n > 1;
    draw();
  };
  const rate = chips(w.rate, RATES.map((v) => [v, w.each(v)]), r, (v) => { r = v; rand = rng(SEED + Math.round(v * 100)); list = []; send(1); });
  root.append(svg,
    h('div', { class: 'sc' }, h('span', { class: 'sl', text: w.rate }), rate),
    h('div', { class: 'sc' }, button(w.one, () => send(1), 'go'), button(w.many, () => send(100))),
    read, say);

  function draw() {
    const m = list[shown];
    const tone = m.off ? 'f-acc' : 'f-mut';
    // A message can hang on for hundreds of rounds (at 1 above all). Past what the height can hold as separate rows,
    // the first and last few are drawn and the middle is one line saying how many rounds it stands for.
    const slots = fold(m.rounds);
    const gap = Math.min(13, (BOTTOM - TOP) / Math.max(1, slots.length - 1));
    const every = Math.ceil(11 / gap);   // how often a row can carry its number without crowding
    rows.replaceChildren(...slots.flatMap((slot, k) => {
      const y = TOP + k * gap;
      if (slot.skip) return [s('text', { x: MID, y: (y + 4).toFixed(1), class: 'mid t-mut', text: w.skip(slot.skip, slot.lo, slot.hi) })];
      const n = slot.n;
      const shown = Math.min(n, CAP);
      const pitch = Math.min(7, WIDE / shown);
      const rad = Math.min(2.6, pitch / 2 - 0.15, gap / 2 - 0.2);
      const x0 = MID - ((shown - 1) * pitch) / 2;
      const dots = Array.from({ length: shown }, (_, i) => s('circle', { cx: (x0 + i * pitch).toFixed(1), cy: y.toFixed(1), r: Math.max(0.7, rad).toFixed(2), class: tone }));
      const last = k === slots.length - 1;
      const num = last || k % every === 0 && slots.length - 1 - k >= every ? s('text', { x: 360, y: (y + 4).toFixed(1), class: `end ${last ? (m.off ? 't-acc' : 't-warn') : 't-mut'}`, text: last ? w.people(n) : String(n) }) : null;
      return [...dots, num].filter(Boolean);
    }));

    // the strip: one column a message, as tall as the rounds it lasted; the ones that took off fill the height
    const recent = list.slice(-KEEP);
    const CW = 360 / KEEP;
    strip.replaceChildren(...recent.flatMap((x, i) => {
      const lasted = x.rounds.length - 1;
      const tall = x.off ? SH : Math.max(2, Math.min(SH - 8, lasted * 3));
      const now = list.length - recent.length + i === shown;
      return [
        s('rect', { x: (i * CW + 2).toFixed(1), y: SY - tall, width: CW - 4, height: tall, rx: 2, class: x.off ? 'f-acc' : 'f-warn', opacity: now ? null : 0.55 }),
        x.off ? null : s('text', { x: (i * CW + CW / 2).toFixed(1), y: SY - tall - 3, class: 'mid t-mut', text: String(lasted) }),
      ].filter(Boolean);
    }));

    const t = tally(list);
    const lasted = m.rounds.length - 1;
    const text = m.off ? w.thisOff(lasted) : w.thisDied(lasted, m.rounds.reduce((a, b) => a + b, 0));
    const line = picked ? w.picked + text : text[0].toUpperCase() + text.slice(1);
    const per = (v) => Math.round((v / t.n) * 100);
    put(read,
      h('span', {}, line),
      h('span', {}, w.sent(t.n)),
      key('f-warn', w.died, `${t.died}${w.unit}`, 'warn'),
      key('f-acc', w.off, `${t.off}${w.unit}`, 'acc'),
      t.n >= 100
        ? h('span', {}, w.per, h('b', { text: w.perVal(per(t.round1), per(t.round2)) }), ` · ${w.avg(Math.round(expected(START, r, 1)), Math.round(expected(START, r, 2)))}`)
        : h('span', {}, w.wait),
      h('span', {}, w.note(`${Math.round((r / FRIENDS) * 100)}%`)),
    );
    say.say(w.say(line, t.died, t.off));
  }
  send(1);
}
