// 比较优势: the card's illustrator and house cleaner. You clean in 3 hours and an hour of yours is worth 200 yuan; he
// takes 4 hours and an hour of his is worth 50 elsewhere. You are faster, yet one cleaning costs you 600 yuan and him
// 200. Drag the price you pay him: anywhere between the two costs both gain, and the 400 between them is what they
// share. Raise what he earns elsewhere and the room shrinks to nothing.
import { h, s, stage, slider, live, dragX, clamp, knob, put, key } from './kit.mjs';

export const YOU = { hours: 3, rate: 200 };      // hours for one cleaning; what an hour is worth doing the other work
export const CLEANER = { hours: 4, rate: 50 };
export const PRICE = 320;                        // what the card pays him
export const MAX = 800;                          // the right end of the price line

// What one cleaning costs someone: the hours it takes, at what those hours earn elsewhere.
export const cost = (who) => who.hours * who.rate;
// Who should clean: the one who gives up less, not the one who is faster.
export const cleans = (a, b) => (cost(a) < cost(b) ? 'a' : cost(b) < cost(a) ? 'b' : null);
// You pay `price` for the cleaning; his hour elsewhere is worth `wage`. What each gains over doing without the other,
// the room there is to share, and whether there is a deal (neither loses) and who walks away if not.
export function deal(price, wage = CLEANER.rate) {
  const yours = cost(YOU);
  const his = CLEANER.hours * wage;
  const you = yours - price;
  const he = price - his;
  return { yours, his, you, he, room: Math.max(0, yours - his), ok: you >= 0 && he >= 0, quits: he < 0 ? 'he' : you < 0 ? 'you' : null };
}

const W = {
  zh: { label: '一条价钱线：钟点工放弃的钱和你放弃的钱之间，是两边都赚的价钱', price: '你付他', wage: '他在别处的时薪', yuan: (n) => `${n} 元`,
    you: (hrs, r, c) => `你自己打扫：${hrs} 小时 × ${r} 元，放弃 ${c} 元`, he: (hrs, r, c) => `钟点工打扫：${hrs} 小时 × ${r} 元，放弃 ${c} 元`,
    heAt: (c) => `他 ${c}`, youAt: (c) => `你 ${c}`, pay: (p) => `付他 ${p} 元`,
    heGain: '他比干别的多赚', youGain: '你比自己打扫省', room: '两人能分的',
    quits: { he: '比他干别的挣得还少，他不接', you: '比你自己动手的代价还高，你自己打扫' }, none: '他放弃的不比你少，没有两边都赚的价钱',
    say: (p, a, b) => `付他 ${p} 元：你省 ${a} 元，他多赚 ${b} 元`, sayNo: (p, why) => `付他 ${p} 元：${why}` },
  en: { label: 'A price line: between what the cleaner gives up and what you give up, both sides gain', price: 'You pay him', wage: 'His hourly pay elsewhere', yuan: (n) => `${n} yuan`,
    you: (hrs, r, c) => `You clean: ${hrs} hours × ${r} yuan, giving up ${c}`, he: (hrs, r, c) => `He cleans: ${hrs} hours × ${r} yuan, giving up ${c}`,
    heAt: (c) => `Him ${c}`, youAt: (c) => `You ${c}`, pay: (p) => `Pay him ${p}`,
    heGain: 'He earns more by', youGain: 'You save', room: 'Room to share',
    quits: { he: 'Less than he earns elsewhere: he won\'t take it', you: 'More than doing it yourself costs: you clean' }, none: 'He gives up no less than you: no price suits both',
    say: (p, a, b) => `Pay him ${p} yuan: you save ${a}, he earns ${b} more`, sayNo: (p, why) => `Pay him ${p} yuan. ${why}` },
};

export function mount(root, lang) {
  const w = W[lang];
  let price = PRICE;
  let wage = CLEANER.rate;
  const L = 20; const R = 340; const TOP = 60; const BH = 26; const BOT = TOP + BH;
  const x = (v) => L + (v / MAX) * (R - L);
  const svg = stage(360, 130, w.label);
  const lineYou = s('text', { x: 0, y: 12 });
  const lineHe = s('text', { x: 0, y: 28 });
  const room = s('rect', { y: TOP, height: BH, rx: 3, class: 'f-soft' });
  const heBar = s('rect', { y: TOP, height: BH, class: 'f-acc' });
  const youBar = s('rect', { y: TOP, height: BH, class: 'f-ink2' });
  const axis = s('line', { x1: L, x2: R, y1: BOT, y2: BOT, class: 'k-mut', 'stroke-width': 1 });
  const ticks = [0, 200, 400, 600, 800].flatMap((v) => [
    s('line', { x1: x(v), x2: x(v), y1: BOT, y2: BOT + 4, class: 'k-mut', 'stroke-width': 1 }),
    s('text', { x: x(v), y: BOT + 15, class: 'mid t-mut', text: String(v) }),
  ]);
  const heMark = s('line', { y1: TOP - 6, y2: BOT, class: 'k-acc', 'stroke-width': 2 });
  const youMark = s('line', { y1: TOP - 6, y2: BOT, class: 'k-ink', 'stroke-width': 2 });
  const heText = s('text', { y: TOP - 10, class: 'end t-acc' });
  const youText = s('text', { y: TOP - 10 });
  const bar = s('line', { y1: TOP - 4, y2: BOT + 4, class: 'k-ink', 'stroke-width': 2.5 });
  const handle = s('circle', { cy: TOP + BH / 2, r: 8, class: 'handle' });
  const payText = s('text', { y: BOT + 37, class: 'mid big' });
  svg.append(lineYou, lineHe, room, heBar, youBar, axis, ...ticks, heMark, youMark, heText, youText, bar, handle, payText);

  const read = h('div', { class: 'rd' });
  const say = live();
  const pay = slider(w.price, { min: 0, max: MAX, step: 20, value: price, show: w.yuan }, (v) => { price = v; draw(); });
  const earn = slider(w.wage, { min: 50, max: 200, step: 25, value: wage, show: w.yuan }, (v) => { wage = v; draw(); });
  root.append(svg, h('div', { class: 'sc' }, pay, earn), read, say);

  const setPrice = (v) => { price = clamp(Math.round(v / 20) * 20, 0, MAX); pay.set(price); draw(); };
  dragX(svg, (px) => { if (px != null) setPrice(((px - L) / (R - L)) * MAX); });
  knob(handle, w.price, { min: 0, max: MAX, step: 20, get: () => price, set: setPrice, text: w.yuan });

  function draw() {
    const d = deal(price, wage);
    lineYou.textContent = w.you(YOU.hours, YOU.rate, d.yours);
    lineHe.textContent = w.he(CLEANER.hours, wage, d.his);
    const xh = x(d.his); const xy = x(d.yours); const xp = x(price);
    const span = (el, a, b) => { el.setAttribute('x', Math.min(a, b)); el.setAttribute('width', Math.max(0, b - a)); };
    span(room, xh, xy);
    span(heBar, xh, d.ok ? xp : xh);
    span(youBar, d.ok ? xp : xy, xy);
    heMark.setAttribute('x1', xh); heMark.setAttribute('x2', xh);
    youMark.setAttribute('x1', xy); youMark.setAttribute('x2', xy);
    heText.setAttribute('x', xh - 4); heText.textContent = w.heAt(d.his);
    youText.setAttribute('x', xy + 4); youText.textContent = w.youAt(d.yours);
    bar.setAttribute('x1', xp); bar.setAttribute('x2', xp);
    bar.setAttribute('class', d.ok ? 'k-ink' : 'k-warn');
    handle.setAttribute('cx', xp);
    handle.sync?.();
    payText.setAttribute('x', clamp(xp, 46, 314)); payText.textContent = w.pay(price);
    payText.setAttribute('class', `mid big${d.ok ? '' : ' t-warn'}`);
    const why = d.ok ? null : d.room === 0 ? w.none : w.quits[d.quits];
    put(read,
      d.ok ? key('f-acc', w.heGain, w.yuan(d.he), 'acc') : null,
      d.ok ? key('f-ink2', w.youGain, w.yuan(d.you)) : null,
      d.ok ? null : h('span', { class: 'warn' }, h('b', { text: why })),
      h('span', {}, w.room, h('b', { text: w.yuan(d.room) })),
    );
    say.say(d.ok ? w.say(price, d.you, d.he) : w.sayNo(price, why));
  }
  draw();
}
