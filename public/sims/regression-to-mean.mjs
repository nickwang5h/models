// 回归均值: the darts night on the card. Everyone's score is 60 plus skill plus luck (15 points give or take); the luck
// share sets how much of the spread is luck. Pick those who scored high tonight and see where they land next time:
// skill comes along, luck is drawn again.
import { h, s, stage, chips, button, live, rng, gauss, dragX, clamp, knob, put } from './kit.mjs';

export const MEAN = 60;
export const SD = 15;
export const PLAYERS = 150;

// Each player: tonight's score and next time's, sharing the skill, each with its own luck.
export function players(n, luck, rand) {
  const a = Math.sqrt(1 - luck); const b = Math.sqrt(luck);
  return Array.from({ length: n }, () => {
    const skill = gauss(rand);
    return { now: MEAN + SD * (a * skill + b * gauss(rand)), next: MEAN + SD * (a * skill + b * gauss(rand)) };
  });
}
// What to expect next time from someone who scored x tonight: the luck part of the gap from the mean goes away.
export const expectedNext = (x, luck) => MEAN + (1 - luck) * (x - MEAN);
export function picked(list, cut) {
  const top = list.filter((p) => p.now >= cut);
  const avg = (k) => (top.length ? top.reduce((t, p) => t + p[k], 0) / top.length : NaN);
  return { n: top.length, now: avg('now'), next: avg('next') };
}

const W = {
  zh: { luck: '运气占多少', again: '换一批人', tonight: '这一晚', next: '下一晚', mean: '平均 60', none: '没挑中人', cut: '挑出这一晚多少环以上的人', cutText: (v) => `${v} 环以上`,
    picked: (n) => `挑中 ${n} 人`, from: (a, b) => `${a} → ${b}`, label: '每人这一晚和下一晚的环数，连成一条线',
    say: (n, a, b) => `挑中 ${n} 人，这一晚平均 ${a} 环，下一晚平均 ${b} 环` },
  en: { luck: 'How much is luck', again: 'New players', tonight: 'Tonight', next: 'Next time', mean: 'mean 60', none: 'nobody picked', cut: 'Pick those who scored at least', cutText: (v) => `${v} or more`,
    picked: (n) => `${n} picked`, from: (a, b) => `${a} → ${b}`, label: 'Each player’s score tonight and next time, joined by a line',
    say: (n, a, b) => `${n} picked: ${a} on average tonight, ${b} next time` },
};

export function mount(root, lang) {
  const w = W[lang];
  let luck = 0.5;
  let seed = 6;   // a first draw that lands close to what is expected; 换一批人 draws others
  let cut = 78;
  let list = [];
  const X0 = 14; const X1 = 346; const LO = 15; const HI = 105;
  const x = (v) => X0 + ((X1 - X0) * (clamp(v, LO, HI) - LO)) / (HI - LO);
  const Y1 = 46; const Y2 = 166;
  const svg = stage(360, 196, w.label);
  const mean = s('line', { x1: x(MEAN), x2: x(MEAN), y1: Y1 - 14, y2: Y2 + 10, class: 'k-mut thin dash' });
  const meanText = s('text', { x: x(MEAN), y: Y2 + 24, class: 'mid t-mut', text: w.mean });
  const row1 = s('text', { x: X0, y: Y1 - 18, class: 't-mut', text: w.tonight });
  const row2 = s('text', { x: X0, y: Y2 + 24, class: 't-mut', text: w.next });
  const links = s('g');
  const avg = s('g');
  const cutLine = s('line', { y1: Y1 - 14, y2: Y1 + 14, class: 'k-acc', 'stroke-width': 2 });
  const knob_ = s('circle', { cy: Y1 - 18, r: 7, class: 'handle' });
  svg.append(mean, meanText, row1, row2, links, avg, cutLine, knob_);
  dragX(svg, (v) => { if (v == null) return; cut = Math.round(clamp(LO + ((v - X0) * (HI - LO)) / (X1 - X0), 61, 100)); draw(); });
  knob(knob_, w.cut, { min: 61, max: 100, get: () => cut, set: (v) => { cut = v; draw(); }, text: (v) => w.cutText(v) });

  const read = h('div', { class: 'rd' });
  const say = live();
  const share = chips(w.luck, [[0, '0'], [0.5, '50%'], [1, '100%']], luck, (v) => { luck = v; make(); });
  const again = button(w.again, () => { seed += 1; make(); });
  root.append(svg, h('div', { class: 'sc' }, share, again), read, say);

  function make() { list = players(PLAYERS, luck, rng(seed)); draw(); }
  function draw() {
    links.replaceChildren(...list.map((p) => {
      const on = p.now >= cut;
      return s('g', { class: on ? '' : 'fade' },
        s('line', { x1: x(p.now), y1: Y1, x2: x(p.next), y2: Y2, class: `${on ? 'k-acc' : 'k-mut'} thin` }),
        s('circle', { cx: x(p.now), cy: Y1, r: 3, class: on ? 'f-acc' : 'f-mut' }),
        s('circle', { cx: x(p.next), cy: Y2, r: 3, class: on ? 'f-acc' : 'f-mut' }));
    }));
    cutLine.setAttribute('x1', x(cut)); cutLine.setAttribute('x2', x(cut)); knob_.setAttribute('cx', x(cut)); knob_.sync?.();
    const p = picked(list, cut);
    avg.replaceChildren();
    if (p.n) {
      const tri = (vx, vy, up) => s('path', { d: `M ${vx} ${vy + (up ? 8 : -8)} l -6 ${up ? 9 : -9} h 12 z`, class: 'f-warn' });
      avg.append(tri(x(p.now), Y1, true), tri(x(p.next), Y2, false),
        s('text', { x: x(p.next), y: Y2 - 20, class: 'mid t-warn', text: String(Math.round(p.next)) }),
        s('text', { x: x(p.now), y: Y1 + 31, class: 'mid t-warn', text: String(Math.round(p.now)) }));
    }
    put(read, p.n
      ? h('span', { class: 'warn' }, w.picked(p.n), h('b', { text: w.from(Math.round(p.now), Math.round(p.next)) }))
      : h('span', { text: w.none }));
    say.say(p.n ? w.say(p.n, Math.round(p.now), Math.round(p.next)) : w.none);
  }
  make();
}
