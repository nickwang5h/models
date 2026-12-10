// What every hands-on simulation shares: seeded random numbers, DOM and SVG builders, a few controls, motion that
// respects prefers-reduced-motion, and dragging along a stage's x axis. The maths of each simulation lives in its own
// module as plain functions (tested in test/sims.test.mjs); nothing here runs until a page mounts a simulation.

// A seeded uniform generator (mulberry32): the same seed draws the same numbers, so the first picture is the same for
// every reader and for the tests.
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// A standard normal number from a uniform generator (Box–Muller).
export function gauss(rand) {
  let u = 0;
  while (u === 0) u = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}
// The order of 0…n-1 shuffled (Fisher–Yates).
export function shuffled(n, rand) {
  const out = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const reduced = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

const SVG = 'http://www.w3.org/2000/svg';
function build(node, attrs, kids) {
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v == null || v === false) continue;
    if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) node.append(kid);
  return node;
}
export const h = (tag, attrs, ...kids) => build(document.createElement(tag), attrs, kids);
export const s = (tag, attrs, ...kids) => build(document.createElementNS(SVG, tag), attrs, kids);
export const clear = (node) => { while (node.firstChild) node.firstChild.remove(); return node; };

// The stage: an SVG drawn in a fixed coordinate box, scaled to the width of the block.
export function stage(w, hgt, label) {
  return s('svg', { viewBox: `0 0 ${w} ${hgt}`, class: 'sv', role: 'img', 'aria-label': label });
}

// A row of buttons of which one is chosen (aria-pressed), e.g. 5% · 10%.
export function chips(label, options, value, onChange) {
  const group = h('div', { class: 'chips', role: 'group', 'aria-label': label });
  const buttons = options.map(([v, text]) => h('button', {
    type: 'button', 'aria-pressed': String(v === value), text,
    onclick: () => { group.set(v); onChange(v); },
  }));
  group.append(...buttons);
  group.set = (v) => buttons.forEach((b, n) => b.setAttribute('aria-pressed', String(options[n][0] === v)));
  return group;
}
// A button that is on or off.
export function toggle(text, on, onChange, cls = '') {
  const b = h('button', { type: 'button', class: `tg${cls ? ` ${cls}` : ''}`, 'aria-pressed': String(on), text });
  b.addEventListener('click', () => { const next = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(next)); onChange(next); });
  b.set = (v) => b.setAttribute('aria-pressed', String(v));
  return b;
}
export const button = (text, onClick, cls = '') => h('button', { type: 'button', class: cls || null, text, onclick: onClick });
// A labelled slider, its value shown beside the label.
export function slider(label, { min, max, step = 1, value, show = String }, onInput) {
  const out = h('output', { text: show(value) });
  const input = h('input', { type: 'range', min, max, step, value, 'aria-label': label });
  input.addEventListener('input', () => { out.textContent = show(Number(input.value)); onInput(Number(input.value)); });
  const wrap = h('label', { class: 'sl' }, h('span', { class: 'lv' }, h('span', { text: label }), out), input);
  wrap.set = (v) => { input.value = v; out.textContent = show(Number(input.value)); };
  wrap.input = input;
  return wrap;
}
// Where screen readers hear what changed; the stage itself is a picture.
export function live() {
  const node = h('p', { class: 'vh', 'aria-live': 'polite' });
  let timer = 0;
  node.say = (text) => { clearTimeout(timer); timer = setTimeout(() => { node.textContent = text; }, 250); };
  return node;
}

// Calls step(t) with t from 0 to 1 over `ms`, then done(); at once when the reader asked for less motion.
export function tween(ms, step, done = () => {}) {
  if (reduced() || !globalThis.requestAnimationFrame) { step(1); done(); return () => {}; }
  let start = 0;
  let id = 0;
  const frame = (now) => {
    start ||= now;
    const t = Math.min(1, (now - start) / ms);
    step(t);
    if (t < 1) id = requestAnimationFrame(frame); else done();
  };
  id = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(id);
}
export const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

// A loop that calls tick() about `hz` times a second while it runs, and pauses when the page is hidden.
export function ticker(hz, tick) {
  let id = 0;
  let last = 0;
  let on = false;
  const frame = (now) => {
    if (!on) return;
    if (now - last >= 1000 / hz) { last = now; if (tick() === false) { stop(); return; } }
    id = requestAnimationFrame(frame);
  };
  const stop = () => { on = false; cancelAnimationFrame(id); };
  return { start() { if (on) return; on = true; last = 0; id = requestAnimationFrame(frame); }, stop, get on() { return on; } };
}

// Dragging across the stage: onX gets the pointer's x in the stage's own coordinates. Only sideways: the stage keeps
// touch-action pan-y (style.css), so a vertical swipe still scrolls the page.
export function dragX(svg, onX) {
  const x = (e) => {
    const m = svg.getScreenCTM();
    if (!m) return null;
    const p = svg.createSVGPoint();
    p.x = e.clientX; p.y = e.clientY;
    return p.matrixTransform(m.inverse()).x;
  };
  let down = false;
  svg.addEventListener('pointerdown', (e) => { down = true; svg.setPointerCapture?.(e.pointerId); const v = x(e); if (v != null) onX(v, 'down'); });
  svg.addEventListener('pointermove', (e) => { if (down) { const v = x(e); if (v != null) onX(v, 'move'); } });
  const up = () => { if (down) { down = false; onX(null, 'up'); } };
  svg.addEventListener('pointerup', up);
  svg.addEventListener('pointercancel', up);
  svg.classList.add('drag');
}

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
// Numbers as the site writes them: 17.4 万 in Chinese, 174k in English.
export function money(v, lang) {
  const a = Math.abs(v);
  if (lang === 'en') return a >= 1e6 ? `${trim(v / 1e6, a >= 1e7 ? 0 : 1)}M` : a >= 1e4 ? `${trim(v / 1e3, a >= 1e5 ? 0 : 1)}k` : Math.round(v).toLocaleString('en-US');
  return a >= 1e8 ? `${trim(v / 1e8, 1)} 亿` : a >= 1e4 ? `${trim(v / 1e4, a >= 1e6 ? 0 : 1)} 万` : String(Math.round(v));
}
const trim = (v, d) => v.toFixed(d).replace(/\.0+$/, '');
export const pct = (v, d = 0) => `${(v * 100).toFixed(d)}%`;
// A polyline's points.
export const pts = (list) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

// Runs on() while the node is on screen and off() when it leaves, so nothing ticks out of sight.
export function whenSeen(node, on, off) {
  if (!('IntersectionObserver' in globalThis)) { on(); return; }
  new IntersectionObserver(([e]) => (e.isIntersecting ? on() : off()), { threshold: 0.15 }).observe(node);
}
// A key for the readout: a small swatch in a stage colour, then the words.
export const key = (cls, text, value, extra = '') => h('span', { class: extra || null }, h('i', { class: `sw ${cls}`, 'aria-hidden': 'true' }), text, value == null ? null : h('b', { text: value }));

// A handle on the stage that the keyboard can move too: a slider for assistive technology, arrows step it.
export function knob(el, label, { min, max, step = 1, get, set, text = String }) {
  el.ownerSVGElement?.setAttribute('role', 'group');   // a picture's parts are hidden from assistive technology; a group's are not
  el.setAttribute('tabindex', '0');
  el.setAttribute('role', 'slider');
  el.setAttribute('aria-label', label);
  el.setAttribute('aria-valuemin', min);
  el.setAttribute('aria-valuemax', max);
  const sync = () => { el.setAttribute('aria-valuenow', get()); el.setAttribute('aria-valuetext', text(get())); };
  el.addEventListener('keydown', (e) => {
    const by = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step, PageUp: 10 * step, PageDown: -10 * step }[e.key];
    const to = e.key === 'Home' ? min : e.key === 'End' ? max : by == null ? null : clamp(get() + by, min, max);
    if (to == null) return;
    e.preventDefault();
    e.stopPropagation();   // the page turns cards on the arrow keys; a handle keeps them for itself
    set(Math.round(to / step) * step);
    sync();
  });
  el.sync = sync;
  sync();
  return el;
}
// Replaces a node's children, leaving out the ones not there (null, false).
export const put = (node, ...kids) => node.replaceChildren(...kids.flat().filter((k) => k != null && k !== false));
