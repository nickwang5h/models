// 排队论: the card's single window. One minute per person on average; people arrive at random, some take longer than
// others, first come first served, nobody leaves. The card's formula says the average wait in line is u/(1−u) minutes
// when the window is busy a share u of the time: 1 minute at 50%, 4 at 80%, 9 at 90%, 19 at 95% (and half of that when
// everybody takes exactly one minute). Here the reader watches eight hours of such a window, minute by minute.
import { h, s, stage, chips, toggle, button, live, rng, put } from './kit.mjs';

export const SERVICE = 1;                 // minutes per person, the card's window
export const BUSY = [0.5, 0.8, 0.9, 0.95]; // the card's 50%, 80%, 90% and the last point of its curve
export const SPAN = 480;                  // minutes shown at a time: eight hours, an assumption of this demo

// The card's formula: busy share over idle share, times the service time; half of that when service never varies.
export const averageWait = (u, exact = false, service = SERVICE) => ((u / (1 - u)) * service) / (exact ? 2 : 1);

const expo = (rand, mean) => -mean * Math.log(1 - rand());
export const emptyWindow = () => ({ free: 0, inside: [], next: null });

// `minutes` more minutes at one window that is busy a share u of the time. `from` is how the last stretch left it
// (when the window comes free, when the people still there will leave, when the next person arrives), all counted
// from the start of this stretch. Returns each arriving person's wait in line, the number of people at the window
// (the one being served included) at every whole minute, and the state to carry on from.
export function stretch(u, minutes, rand, { exact = false, from = emptyWindow(), service = SERVICE } = {}) {
  let { free } = from;
  let t = from.next ?? expo(rand, service / u);
  const waits = [];
  const arrive = [];
  const leave = [...from.inside];
  while (t < minutes) {
    const start = Math.max(t, free);
    free = start + (exact ? service : expo(rand, service));
    waits.push(start - t);
    arrive.push(t);
    leave.push(free);
    t += expo(rand, service / u);
  }
  const line = [];
  const gone = [...leave].sort((a, b) => a - b);
  let a = 0; let g = 0;
  for (let m = 0; m <= minutes; m++) {
    while (a < arrive.length && arrive[a] <= m) a++;
    while (g < gone.length && gone[g] <= m) g++;
    line.push(from.inside.length + a - g);
  }
  return {
    waits, line,
    state: { free: Math.max(0, free - minutes), inside: leave.filter((v) => v > minutes).map((v) => v - minutes), next: t - minutes },
  };
}
export const mean = (list) => (list.length ? list.reduce((t, v) => t + v, 0) / list.length : 0);

const W = {
  zh: {
    busy: '窗口忙的时间', exact: '每人正好办一分钟', more: '再看 8 小时', long: '再看 200 小时',
    label: '一个窗口前的人数，一分钟一格，共 8 小时；下面一排是现在窗口前的人',
    y: '窗口前的人数', hour: (n) => `${n} 小时`, nowAt: (n) => (n ? `此刻窗口前 ${n} 人` : '此刻窗口前没人'),
    peak: (n) => `最多 ${n} 人`, idle: (v) => `这 8 小时窗口闲着 ${v}`,
    here: '这 8 小时平均排队', all: (hrs) => `累计 ${hrs} 小时平均`, rule: '按算式', min: (v) => `${v} 分钟`,
    note: '演示假设：一次看 8 小时，开头窗口前没人。',
    say: (u, a, r) => `窗口忙 ${u}，这 8 小时平均排队 ${a} 分钟，按算式 ${r} 分钟`,
  },
  en: {
    busy: 'Window busy', exact: 'Everyone takes exactly 1 minute', more: '8 more hours', long: '200 more hours',
    label: 'People at one window, minute by minute over 8 hours; the row below is who is there now',
    y: 'People at the window', hour: (n) => `${n} h`, nowAt: (n) => (n ? `${n} at the window now` : 'Nobody at the window now'),
    peak: (n) => `peak ${n}`, idle: (v) => `Window idle ${v} of these 8 hours`,
    here: 'Average wait, these 8 hours', all: (hrs) => `Average over all ${hrs} hours`, rule: 'The formula says', min: (v) => `${v} min`,
    note: 'An assumption of this demo: 8 hours at a time, starting with nobody at the window.',
    say: (u, a, r) => `Window busy ${u}: average wait ${a} minutes over these 8 hours; the formula says ${r}`,
  },
};
const one = (v) => v.toFixed(1);
const share = (v) => `${Math.round(v * 100)}%`;

export function mount(root, lang) {
  const w = W[lang];
  let u = 0.9;
  let exact = false;
  let rand; let state; let sum; let count; let hours; let last;
  const X0 = 30; const X1 = 350; const TOP = 22; const BASE = 150; const ROW = 196;
  const svg = stage(360, 214, w.label);
  const plot = s('g');
  const queue = s('g');
  svg.append(
    s('text', { x: X0, y: 12, class: 't-mut', text: w.y }),
    ...[0, 2, 4, 6, 8].map((n) => s('text', { x: X0 + ((X1 - X0) * n) / 8, y: BASE + 14, class: 'mid t-mut', text: w.hour(n) })),
    plot,
    s('line', { x1: X0, x2: X1, y1: BASE, y2: BASE, class: 'k-ink2 thin' }),
    queue,
  );
  const read = h('div', { class: 'rd' });
  const say = live();

  function fresh() { rand = rng(5); state = emptyWindow(); sum = 0; count = 0; hours = 0; run(1); }
  function run(times) {
    for (let k = 0; k < times; k++) {
      last = stretch(u, SPAN, rand, { exact, from: state });
      state = last.state;
      for (const v of last.waits) sum += v;
      count += last.waits.length;
      hours += SPAN / 60;
    }
    draw();
  }
  function draw() {
    const { line, waits } = last;
    const peak = Math.max(...line);
    const top = Math.max(30, Math.ceil(peak / 10) * 10);
    const x = (m) => X0 + ((X1 - X0) * m) / SPAN;
    const y = (n) => BASE - ((BASE - TOP) * n) / top;
    let d = `M${X0},${BASE}`;
    line.forEach((n, m) => { if (m < SPAN) d += `V${y(n).toFixed(1)}H${x(m + 1).toFixed(1)}`; });
    d += `V${BASE}Z`;
    const at = line.indexOf(peak);
    put(plot,
      ...[10, 20, 30, 40, 50, 60, 80, 100].filter((n) => n <= top && (top <= 40 || n % 20 === 0)).flatMap((n) => [
        s('line', { x1: X0, x2: X1, y1: y(n), y2: y(n), class: 'k-rule thin' }),
        s('text', { x: X0 - 5, y: y(n) + 4, class: 'end t-mut', text: String(n) }),
      ]),
      s('path', { d, class: u >= 0.9 ? 'f-warn' : 'f-acc', opacity: 0.8 }),
      peak > 0 && s('text', { x: Math.min(X1 - 26, Math.max(X0 + 26, x(at))), y: Math.max(TOP - 2, y(peak) - 5), class: 'mid', text: w.peak(peak) }),
    );
    // who is at the window at the end of these eight hours
    const n = line[SPAN];
    const shown = Math.min(n, 24);
    put(queue,
      s('rect', { x: X0, y: ROW - 12, width: 10, height: 20, rx: 2, class: n ? 'f-ink2' : 'f-rule' }),
      ...Array.from({ length: shown }, (_, i) => s('circle', { cx: X0 + 22 + i * 9, cy: ROW - 2, r: 3.5, class: i === 0 ? 'f-ink2' : u >= 0.9 ? 'f-warn' : 'f-acc' })),
      s('text', { x: X0 + 22 + shown * 9 + (shown ? 4 : -6), y: ROW + 2, text: `${n > shown ? '… ' : ''}${w.nowAt(n)}` }),
    );
    const idle = line.slice(0, SPAN).filter((v) => v === 0).length / SPAN;
    const here = mean(waits);
    put(read,
      h('span', { class: u >= 0.9 ? 'warn' : 'acc' }, w.here, h('b', { text: w.min(one(here)) })),
      h('span', {}, w.all(hours), h('b', { text: w.min(one(count ? sum / count : 0)) })),
      h('span', {}, w.rule, h('b', { text: w.min(one(averageWait(u, exact))) })),
      h('span', {}, w.idle(share(idle))),
      h('span', {}, w.note),
    );
    say.say(w.say(share(u), one(here), one(averageWait(u, exact))));
  }

  const busy = chips(w.busy, BUSY.map((v) => [v, share(v)]), u, (v) => { u = v; fresh(); });
  const same = toggle(w.exact, exact, (v) => { exact = v; fresh(); });
  root.append(svg,
    h('div', { class: 'sc' }, h('span', { class: 'sl', text: w.busy }), busy),
    h('div', { class: 'sc' }, same),
    h('div', { class: 'sc' }, button(w.more, () => run(1), 'go'), button(w.long, () => run(25))),
    read, say);
  fresh();
}
