// 布雷斯悖论: the card's road network. From A to D there are two routes, A–B–D and A–C–D. On each, one road slows with
// traffic (A–B and C–D: minutes = cars ÷ 100) and one takes a fixed 45 minutes. A one-way shortcut B–C takes no time.
// Each driver keeps switching to whichever route is quicker for them until nobody can gain; with 4000 cars that takes
// everyone 65 minutes without the shortcut and 80 with it.
import { h, s, stage, chips, toggle, live, ticker, whenSeen, reduced, put } from './kit.mjs';

export const FIXED = 45;
export const PER = 100;   // a slow road takes (cars on it) ÷ 100 minutes
export const ROUTES = ['up', 'down', 'zig'];   // A–B–D, A–C–D, A–B–C–D

// Minutes on each route, and on the two roads that slow down (A–B, C–D).
export function times(f) {
  const ab = (f.up + f.zig) / PER;
  const cd = (f.down + f.zig) / PER;
  return { up: ab + FIXED, down: FIXED + cd, zig: ab + cd, ab, cd };
}
export function average(f) {
  const t = times(f);
  const n = f.up + f.down + f.zig;
  return (f.up * t.up + f.down * t.down + f.zig * t.zig) / n;
}
// k drivers leave the slowest route in use for the quickest open one, if that is quicker for them once they are on it.
// With the shortcut closed, anyone on it has to leave. Returns the new flows, or null when nobody gains.
export function improve(f, shortcut, k) {
  const t = times(f);
  const open = shortcut ? ROUTES : ['up', 'down'];
  const forced = !shortcut && f.zig > 0;
  const from = forced ? 'zig' : ROUTES.filter((r) => f[r] > 0).sort((a, b) => t[b] - t[a])[0];
  const to = open.filter((r) => r !== from).sort((a, b) => t[a] - t[b])[0];
  const m = Math.min(k, f[from]);
  const g = { ...f, [from]: f[from] - m, [to]: f[to] + m };
  if (!forced && times(g)[to] >= t[from]) return null;
  return g;
}
// Where it ends: nobody can get there sooner by switching alone.
export function settle(n, shortcut, start = { up: n / 2, down: n / 2, zig: 0 }) {
  let f = start;
  for (const k of [500, 100, 10, 1]) for (let g = improve(f, shortcut, k); g; g = improve(f, shortcut, k)) f = g;
  return f;
}

const W = {
  zh: { cut: '捷径', cars: '每小时车数', min: (v) => `${Math.round(v)} 分`, each: (v) => `每人 ${Math.round(v)} 分钟`, routes: (f) => `上 ${f.up} · 下 ${f.down} · 走捷径 ${f.zig}`,
    label: '从 A 到 D 的路网：A–B 和 C–D 越挤越慢，B–D 和 A–C 固定 45 分钟，B–C 是捷径', say: (v, f) => `每人 ${Math.round(v)} 分钟；上路 ${f.up}，下路 ${f.down}，捷径 ${f.zig}` },
  en: { cut: 'Shortcut', cars: 'Cars an hour', min: (v) => `${Math.round(v)} min`, each: (v) => `${Math.round(v)} min each`, routes: (f) => `top ${f.up} · bottom ${f.down} · shortcut ${f.zig}`,
    label: 'Roads from A to D: A–B and C–D slow down with traffic, B–D and A–C take 45 minutes, B–C is the shortcut', say: (v, f) => `${Math.round(v)} minutes each; top ${f.up}, bottom ${f.down}, shortcut ${f.zig}` },
};

export function mount(root, lang) {
  const w = W[lang];
  let n = 4000;
  let cut = false;
  let f = settle(n, cut);
  const P = { A: [26, 126], B: [180, 46], C: [180, 210], D: [334, 126] };
  const svg = stage(360, 228, w.label);
  const road = (a, b) => s('line', { x1: P[a][0], y1: P[a][1], x2: P[b][0], y2: P[b][1], 'stroke-linecap': 'round' });
  const E = { ab: road('A', 'B'), bd: road('B', 'D'), ac: road('A', 'C'), cd: road('C', 'D'), bc: road('B', 'C') };
  const label = (x, y, cls = '') => s('text', { x, y, class: `mid ${cls}` });
  const L = { ab: label(84, 76), bd: label(276, 76), ac: label(84, 190), cd: label(276, 190), bc: label(206, 131) };
  const cars = s('g');
  const big = s('text', { x: 180, y: 15, class: 'mid big' });
  svg.append(...Object.values(E), cars,
    ...Object.entries(P).map(([name, [x, y]]) => s('g', {}, s('circle', { cx: x, cy: y, r: 12, class: 'f-paper k-ink2', 'stroke-width': 2 }), s('text', { x, y: y + 4, class: 'mid', text: name }))),
    ...Object.values(L), big);

  const read = h('div', { class: 'rd' });
  const say = live();
  const cutBtn = toggle(w.cut, cut, (v) => { cut = v; go(); }, 'go');
  const many = chips(w.cars, [[2000, '2000'], [4000, '4000']], n, (v) => { n = v; f = settle(n, cut); dots = deal(); draw(); });
  root.append(svg, h('div', { class: 'sc' }, cutBtn, many), read, say);

  // drivers switch two hundred at a time, a few times a second, so the shift is seen
  const tick = ticker(8, () => {
    const g = improve(f, cut, 200) ?? improve(f, cut, 1);
    if (!g) { draw(); return false; }
    f = g;
    draw();
    return true;
  });
  function go() {
    if (reduced()) { f = settle(n, cut, f); draw(); return; }
    tick.start();
  }

  // cars: dots that travel their route, faster on a quicker one
  const ROUTE = { up: ['A', 'B', 'D'], down: ['A', 'C', 'D'], zig: ['A', 'B', 'C', 'D'] };
  const along = (r, u) => {
    const pts = ROUTE[r].map((k) => P[k]);
    const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
    let d = u * seg.reduce((a, b) => a + b, 0);
    for (let i = 0; i < seg.length; i++) {
      if (d <= seg[i]) { const t = d / seg[i]; return [pts[i][0] + t * (pts[i + 1][0] - pts[i][0]), pts[i][1] + t * (pts[i + 1][1] - pts[i][1])]; }
      d -= seg[i];
    }
    return pts[pts.length - 1];
  };
  const DOTS = 30;
  // which route the next car takes: the one furthest below its share of the traffic
  const pick = (list) => {
    const total = f.up + f.down + f.zig;
    const have = { up: 0, down: 0, zig: 0 };
    for (const d of list) have[d.r] += 1;
    return ROUTES.map((r) => [r, f[r] / total - have[r] / DOTS]).sort((a, b) => b[1] - a[1])[0][0];
  };
  function deal() {
    const list = [];
    for (let i = 0; i < DOTS; i++) list.push({ r: pick(list), u: i / DOTS, el: s('circle', { r: 3.2, class: 'f-acc' }) });
    cars.replaceChildren(...list.map((d) => d.el));
    return list;
  }
  let dots = deal();
  const place = () => dots.forEach((d) => { const [x, y] = along(d.r, d.u); d.el.setAttribute('cx', x.toFixed(1)); d.el.setAttribute('cy', y.toFixed(1)); });
  let last = 0;
  const drive = (now) => {
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    const t = times(f);
    for (const d of dots) {
      d.u += (dt * 260) / (t[d.r] * 6);
      if (d.u >= 1) { d.u -= 1; d.r = pick(dots.filter((x) => x !== d)); }
    }
    place();
    if (driving) raf = requestAnimationFrame(drive);
  };
  let driving = false; let raf = 0;
  whenSeen(svg, () => { if (reduced() || driving) return; driving = true; last = 0; raf = requestAnimationFrame(drive); }, () => { driving = false; cancelAnimationFrame(raf); });

  function draw() {
    const t = times(f);
    const flow = { ab: f.up + f.zig, bd: f.up, ac: f.down, cd: f.down + f.zig, bc: f.zig };
    for (const [k, e] of Object.entries(E)) {
      const slow = k === 'ab' || k === 'cd';
      e.setAttribute('stroke-width', (2 + (10 * flow[k]) / n).toFixed(1));
      e.setAttribute('class', k === 'bc' ? (cut ? 'k-acc' : 'k-rule dash') : slow ? 'k-warn' : 'k-mut');
      e.setAttribute('stroke-opacity', k === 'bc' && !cut ? 1 : 0.55);
    }
    L.ab.textContent = w.min(t.ab); L.cd.textContent = w.min(t.cd);
    L.bd.textContent = w.min(FIXED); L.ac.textContent = w.min(FIXED);
    L.bc.textContent = cut ? w.min(0) : '';
    const avg = average(f);
    big.textContent = w.each(avg);
    big.setAttribute('class', `mid big ${avg > settleTime(n, false) + 0.5 ? 't-warn' : ''}`);
    put(read, h('span', {}, w.routes(f)));
    if (reduced()) place();
    say.say(w.say(avg, f));
  }
  const settleTime = (cars, sc) => average(settle(cars, sc));
  draw();
  place();
}
