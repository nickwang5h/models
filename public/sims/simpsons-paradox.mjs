// 辛普森悖论: the card's hundred shots each. You make 90% at the free-throw line and 40% from three; your friend 85% and
// 30%. You are better at both spots, yet whoever takes more shots at the easy spot can win the total. Each grid is a
// player's hundred shots, a column at a time: left of the divider at the line, right of it from three.
import { h, s, stage, slider, live, dragX, clamp, knob, put } from './kit.mjs';

export const RATES = { you: { near: 0.9, far: 0.4 }, friend: { near: 0.85, far: 0.3 } };
export const SHOTS = 100;
// The dividers move a column at a time for you (10 shots, 9 or 4 made) and two for your friend (20 shots: 17 or 6 made),
// so every count on the grids is whole.
export const STEP = { you: 10, friend: 20 };

// The share made at each spot and in total, for `near` of the hundred shots taken at the line.
export function rates(who, near) {
  const r = RATES[who];
  const made = r.near * near + r.far * (SHOTS - near);
  return { near: r.near, far: r.far, total: made / SHOTS, made };
}
// The paradox shows when you are better at each spot (always, with these rates) and still behind in total.
export function flipped(a, b) {
  const y = rates('you', a); const f = rates('friend', b);
  return y.near > f.near && y.far > f.far && y.total < f.total;
}
// The most shots you can take at the line and still lose, for your friend's b: 40 + 0.5a = 30 + 0.55b.
export const tieAt = (b) => ((RATES.friend.far - RATES.you.far) * SHOTS + (RATES.friend.near - RATES.friend.far) * b) / (RATES.you.near - RATES.you.far);

const W = {
  zh: { you: '你', friend: '朋友', near: '罚球线', far: '三分线', total: '合计', youNear: '你在罚球线投', friendNear: '朋友在罚球线投', unit: (n) => `${n} 个`,
    label: '两人各一百投，一格一投，实心是进了', flip: '每一处你都更准，合计却输了', say: (y, f) => `合计：你 ${y}，朋友 ${f}` },
  en: { you: 'You', friend: 'Friend', near: 'Free throw', far: 'Three', total: 'Total', youNear: 'Your shots at the line', friendNear: 'Friend’s shots at the line', unit: (n) => `${n}`,
    label: 'A hundred shots each, one cell a shot; filled means made', flip: 'Better at each spot, behind in total', say: (y, f) => `Total: you ${y}, friend ${f}` },
};
const pc = (v) => `${Math.round(v * 100)}%`;

export function mount(root, lang) {
  const w = W[lang];
  const at = { you: 10, friend: 80 };
  const CELL = 15; const G = 10 * CELL; const TOP = 22;
  const OX = { you: 16, friend: 360 - 16 - G };
  const svg = stage(360, TOP + G + 10, w.label);
  const parts = {};
  for (const who of ['you', 'friend']) {
    const zone = s('rect', { y: TOP - 2, height: G + 4, x: OX[who] - 2, rx: 3, class: 'f-soft' });
    const dots = Array.from({ length: SHOTS }, (_, i) => s('circle', {
      cx: OX[who] + Math.floor(i / 10) * CELL + CELL / 2, cy: TOP + (i % 10) * CELL + CELL / 2, r: CELL * 0.32,
    }));
    const bar = s('line', { y1: TOP - 6, y2: TOP + G + 6, class: 'k-acc', 'stroke-width': 2.5 });
    const handle = s('circle', { cy: TOP + G / 2, r: 8, class: 'handle' });
    const name = s('text', { x: OX[who] + G / 2, y: 12, class: 'mid big', text: w[who] });
    svg.append(zone, ...dots, bar, handle, name);
    parts[who] = { zone, dots, bar, handle };
  }

  const table = h('div', { class: 'rd sp' });
  const say = live();
  const sliders = {
    you: slider(w.youNear, { min: 0, max: 100, step: STEP.you, value: at.you, show: w.unit }, (v) => { at.you = v; draw(); }),
    friend: slider(w.friendNear, { min: 0, max: 100, step: STEP.friend, value: at.friend, show: w.unit }, (v) => { at.friend = v; draw(); }),
  };
  root.append(svg, h('div', { class: 'sc' }, sliders.you, sliders.friend), table, say);

  const set = (who, v) => { at[who] = clamp(Math.round(v / STEP[who]) * STEP[who], 0, 100); sliders[who].set(at[who]); draw(); };
  dragX(svg, (x) => {
    if (x == null) return;
    const who = x < 180 ? 'you' : 'friend';
    set(who, ((x - OX[who]) / G) * SHOTS);
  });
  for (const who of ['you', 'friend']) knob(parts[who].handle, sliders[who].input.getAttribute('aria-label'), { min: 0, max: 100, step: STEP[who], get: () => at[who], set: (v) => set(who, v) });

  function draw() {
    for (const who of ['you', 'friend']) {
      const p = parts[who];
      const near = at[who];
      const r = RATES[who];
      const madeNear = Math.round(r.near * near);
      const madeFar = Math.round(r.far * (SHOTS - near));
      // the misses of each spot spread evenly through it
      const made = (i, n, m) => Math.floor(((i + 1) * m) / n) > Math.floor((i * m) / n);
      p.dots.forEach((d, i) => {
        const inNear = i < near;
        const hit = inNear ? made(i, near, madeNear) : made(i - near, SHOTS - near, madeFar);
        d.setAttribute('class', hit ? (inNear ? 'f-acc' : 'f-ink2') : 'f-paper k-mut');
      });
      const x = OX[who] + (near / 10) * CELL;
      p.zone.setAttribute('width', Math.max(0, x - OX[who] + 2));
      p.bar.setAttribute('x1', x); p.bar.setAttribute('x2', x);
      p.handle.setAttribute('cx', x);
      p.handle.sync?.();
    }
    const y = rates('you', at.you); const f = rates('friend', at.friend);
    const row = (label, a, b, cls = '') => h('div', { class: `tr ${cls}` }, h('span', { text: label }),
      h('b', { class: a > b ? 'win' : '', text: pc(a) }), h('b', { class: b > a ? 'win' : '', text: pc(b) }));
    const flip = flipped(at.you, at.friend);
    put(table,
      h('div', { class: 'tr th' }, h('span'), h('span', { text: w.you }), h('span', { text: w.friend })),
      row(w.near, y.near, f.near), row(w.far, y.far, f.far), row(w.total, y.total, f.total, flip ? 'flip' : 'sum'),
      flip ? h('p', { class: 'note', text: w.flip }) : null,
    );
    say.say(`${w.say(pc(y.total), pc(f.total))}${flip ? `${lang === 'en' ? '. ' : '。'}${w.flip}` : ''}`);
  }
  draw();
}
