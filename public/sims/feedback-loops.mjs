// 反馈回路: two loops from the card. The microphone: each trip from mic to speaker and back multiplies the sound by a
// gain that depends on the distance, and your voice adds 1 each trip; above ×1 it runs away until the speaker can give
// no more (a howl), below ×1 it settles. The cistern: the float shuts the valve as the water rises, so whatever is
// taken out, the level climbs back to the line.
import { h, s, stage, chips, button, live, ticker, whenSeen, reduced, dragX, clamp, pts, knob } from './kit.mjs';

export const CAP = 100;     // the loudest the speaker can play
export const VOICE = 1;     // what your voice adds each trip
export const LINE = 0.7;    // where the float shuts the valve, as a share of the tank
export const VALVE = 0.3;   // the share of the gap to the line the valve lets in each step

// The gain at a distance d from 0 (right by the speaker) to 1 (as far as it goes): ×2 close, ×0.5 far.
export const gainAt = (d) => 2 - 1.5 * d;
// One trip round the loop.
export const loop = (level, g) => Math.min(CAP, g * level + VOICE);
// Where a loop with gain below 1 settles: each trip adds the voice and keeps g of what was there.
export const settles = (g) => (g < 1 ? VOICE / (1 - g) : Infinity);
// One step of the cistern: the valve lets in a share of the gap below the line, nothing above it.
export const fill = (level) => level + VALVE * Math.max(0, LINE - level);
export const run = (start, step, n) => { const out = [start]; for (let k = 0; k < n; k++) out.push(step(out[k])); return out; };

const W = {
  zh: { modes: '哪个回路', mic: '话筒', tank: '水箱', flush: '冲水', scoop: '舀一勺', gain: (g) => `每绕一圈 ×${g.toFixed(2)}`, howl: '啸叫', up: '越来越响', calm: (v) => `稳在 ${v.toFixed(1)}`,
    level: (v) => `水位 ${Math.round(v * 100)}%`, line: '浮球关阀的线', label: '回路的大小随时间变化', dist: '话筒离音箱多远' },
  en: { modes: 'Which loop', mic: 'Microphone', tank: 'Toilet tank', flush: 'Flush', scoop: 'Scoop some out', gain: (g) => `Each trip ×${g.toFixed(2)}`, howl: 'Howl', up: 'Getting louder', calm: (v) => `Settles at ${v.toFixed(1)}`,
    level: (v) => `Water ${Math.round(v * 100)}%`, line: 'where the float shuts the valve', label: 'The loop over time', dist: 'How far the mic is from the speaker' },
};
const KEEP = 48;   // steps shown in the trace

export function mount(root, lang) {
  const w = W[lang];
  let mode = 'mic';
  let d = 0.25;
  let level = VOICE;
  let water = LINE;
  let trace = [];
  const svg = stage(360, 236, w.label);
  const TX0 = 8; const TX1 = 352; const TY0 = 128; const TY1 = 228;
  const yv = (v) => TY1 - (TY1 - TY0 - 10) * v;

  // the microphone loop: a speaker, its sound, and the mic on a rail
  const MX0 = 92; const MX1 = 330;
  const rings = [0, 1, 2, 3].map((k) => s('path', { d: `M ${44 + 12 * k} ${32 - 8 * k} a ${16 + 8 * k} ${16 + 8 * k} 0 0 1 0 ${28 + 16 * k}`, class: 'ln k-acc' }));
  const mic = s('g', { class: 'mic' },
    s('rect', { x: -9, y: -22, width: 18, height: 26, rx: 9, class: 'handle' }),
    s('line', { x1: 0, x2: 0, y1: 4, y2: 30, class: 'k-ink2', 'stroke-width': 3 }));
  const micKnob = s('circle', { cy: 98, r: 9, class: 'handle' });
  const micPart = s('g', {},
    s('rect', { x: 14, y: 22, width: 26, height: 48, rx: 4, class: 'f-ink2' }),
    s('circle', { cx: 27, cy: 36, r: 6, class: 'f-paper' }), s('circle', { cx: 27, cy: 57, r: 8, class: 'f-paper' }),
    ...rings,
    s('line', { x1: MX0, x2: MX1, y1: 98, y2: 98, class: 'k-rule', 'stroke-width': 3, 'stroke-linecap': 'round' }),
    s('line', { x1: MX0 + (MX1 - MX0) * (2 / 3), x2: MX0 + (MX1 - MX0) * (2 / 3), y1: 90, y2: 106, class: 'k-mut' }),
    mic, micKnob);

  // the cistern: a tank, the line, the valve and its stream, the float on its arm
  const TX = 150; const TW = 110; const TT = 14; const TB = 104;
  const ly = TB - (TB - TT) * LINE;
  const pool = s('rect', { x: TX + 1, width: TW - 2, class: 'f-soft' });
  const stream = s('rect', { y: TT + 2, class: 'f-acc', opacity: 0.7 });
  const arm = s('line', { x1: TX + 18, y1: TT + 2, x2: TX + 80, class: 'k-ink2', 'stroke-width': 2 });
  const ball = s('circle', { cx: TX + 80, r: 8, class: 'handle' });
  const tankPart = s('g', {},
    s('rect', { x: TX, y: TT, width: TW, height: TB - TT, rx: 3, class: 'f-blk k-mut' }),
    pool,
    s('line', { x1: TX - 6, x2: TX + TW + 6, y1: ly, y2: ly, class: 'k-warn thin dash' }),
    s('text', { x: TX - 10, y: ly + 4, class: 'end t-warn', text: w.line }),
    s('rect', { x: TX + 10, y: TT - 6, width: 16, height: 8, rx: 2, class: 'f-ink2' }),
    stream, arm, ball);

  const frame = s('line', { x1: TX0, x2: TX1, y1: TY1, y2: TY1, class: 'k-mut thin' });
  const ref = s('line', { x1: TX0, x2: TX1, class: 'k-warn thin dash' });
  const path = s('polyline', { class: 'ln k-acc' });
  const status = s('text', { x: TX0, y: TY0 - 6, class: 'big' });
  svg.append(micPart, tankPart, frame, ref, path, status);

  const say = live();
  const mode$ = chips(w.modes, [['mic', w.mic], ['tank', w.tank]], mode, (v) => { mode = v; trace = []; level = VOICE; water = LINE; kick(); });
  const flush = button(w.flush, () => { water = 0.05; kick(); }, 'go');
  const scoop = button(w.scoop, () => { water = Math.max(0, water - 0.2); kick(); });
  const tankBtns = h('span', { class: 'chips' }, flush, scoop);
  root.append(svg, h('div', { class: 'sc' }, mode$, tankBtns), say);

  dragX(svg, (x) => {
    if (x == null || mode !== 'mic') return;
    d = clamp((x - MX0) / (MX1 - MX0), 0, 1);
    kick();
  });
  knob(micKnob, w.dist, { min: 0, max: 100, step: 5, get: () => Math.round(d * 100), set: (v) => { d = v / 100; kick(); }, text: () => w.gain(gainAt(d)) });

  const step = () => {
    if (mode === 'mic') { level = loop(level, gainAt(d)); trace.push(level); } else { water = fill(water); trace.push(water); }
    if (trace.length > KEEP) trace.shift();
    draw();
  };
  const tick = ticker(10, step);
  let seen = false;
  let played = false;
  // the stage opens on a finished run, so it is never blank; the first time it scrolls into view the run plays from the start
  whenSeen(svg, () => { seen = true; if (reduced()) return; if (!played) { played = true; trace = []; level = VOICE; } tick.start(); }, () => { seen = false; tick.stop(); });
  // without motion, a change shows its whole run at once
  function kick() {
    if (reduced()) { for (let k = 0; k < KEEP; k++) step(); return; }
    if (seen) tick.start();
    draw();
  }

  function draw() {
    tankBtns.hidden = mode !== 'tank';
    micPart.style.display = mode === 'mic' ? '' : 'none';
    tankPart.style.display = mode === 'tank' ? '' : 'none';
    svg.classList.toggle('drag', mode === 'mic');
    if (mode === 'mic') {
      const g = gainAt(d);
      const howling = level >= CAP;
      const mx = MX0 + d * (MX1 - MX0);
      const loud = Math.min(1, level / 20);
      rings.forEach((r, k) => {
        r.setAttribute('stroke-opacity', Math.max(0.1, Math.min(1, loud * 1.3 - k * 0.25)).toFixed(2));
        r.setAttribute('class', `ln ${howling ? 'k-warn' : 'k-acc'}`);
      });
      mic.setAttribute('transform', `translate(${mx.toFixed(1)} 46)`);
      micKnob.setAttribute('cx', mx.toFixed(1));
      micKnob.sync?.();
      ref.setAttribute('y1', yv(1)); ref.setAttribute('y2', yv(1));
      path.setAttribute('points', pts(trace.map((v, k) => [TX0 + ((TX1 - TX0) * k) / (KEEP - 1), yv(v / CAP)])));
      path.setAttribute('class', `ln ${howling ? 'k-warn' : 'k-acc'}`);
      const state = g >= 1 ? (howling ? w.howl : w.up) : w.calm(settles(g));
      status.textContent = `${w.gain(g)} · ${state}`;
      status.setAttribute('class', `big${howling ? ' t-warn' : ''}`);
      say.say(`${w.gain(g)} · ${g >= 1 ? w.howl : state}`);
    } else {
      const wy = TB - (TB - TT) * water;
      const open = Math.max(0, LINE - water);
      pool.setAttribute('y', wy.toFixed(1));
      pool.setAttribute('height', Math.max(0, TB - wy - 1).toFixed(1));
      stream.setAttribute('x', (TX + 18 - open * 10).toFixed(1));
      stream.setAttribute('width', Math.max(0.01, open * 20).toFixed(2));
      stream.setAttribute('height', Math.max(0, wy - TT - 2).toFixed(1));
      arm.setAttribute('y2', (wy - 7).toFixed(1));
      ball.setAttribute('cy', (wy - 7).toFixed(1));
      ref.setAttribute('y1', yv(LINE)); ref.setAttribute('y2', yv(LINE));
      path.setAttribute('points', pts(trace.map((v, k) => [TX0 + ((TX1 - TX0) * k) / (KEEP - 1), yv(v)])));
      path.setAttribute('class', 'ln k-acc');
      status.textContent = w.level(water);
      status.setAttribute('class', 'big');
      say.say(w.level(water));
    }
  }
  for (let k = 0; k < KEEP; k++) step();
  kick();
}
