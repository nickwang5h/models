// 机制设计: the sealed-bid auction on the card. The thing is worth 100 yuan to you and the highest other bid is 80 (or
// 110). Drag your own bid: under "pay the second-highest bid" your bid only decides whether you win, so nothing beats
// bidding 100; switch to "pay your own bid" and bidding 85 beats the truth, which is why everyone shades.
import { h, s, stage, chips, live, dragX, clamp, knob, put } from './kit.mjs';

export const VALUE = 100;            // the most you would pay
export const RIVALS = [80, 110];     // the two cases on the card
export const LO = 50; export const HI = 140; export const STEP = 5;   // the bids the handle can reach
export const BIDS = Array.from({ length: (HI - LO) / STEP + 1 }, (_, n) => LO + n * STEP);

// One auction. rule 'second': the winner pays the highest other bid; 'first': the winner pays their own bid.
// An equal bid counts as not winning (the card has no tie; the screen says so when it happens).
export function outcome(bid, rival, rule = 'second') {
  const win = bid > rival;
  const pay = win ? (rule === 'second' ? rival : bid) : 0;
  return { win, pay, gain: win ? VALUE - pay : 0, tie: bid === rival };
}
export const gain = (bid, rival, rule) => outcome(bid, rival, rule).gain;
// How much better (or worse) this bid does than bidding the truth.
export const versusTruth = (bid, rival, rule) => gain(bid, rival, rule) - gain(VALUE, rival, rule);
// The best the handle can do against this rival bid, and the bids that reach it.
export function best(rival, rule) {
  const top = Math.max(...BIDS.map((b) => gain(b, rival, rule)));
  return { gain: top, bids: BIDS.filter((b) => gain(b, rival, rule) === top) };
}

const W = {
  zh: { label: '一条价格线：你的估值、别人的最高报价和你的报价', rule: '怎么付钱', second: '付第二高价', first: '付自己的报价', rival: '别人最高报', bid: '你的报价',
    value: `你最多愿付 ${VALUE} 元`, other: (v) => `别人最高报 ${v}`, you: (v) => `你报 ${v}`, yuan: (v) => `${v} 元`,
    won: (p) => `赢，付 ${p}`, lost: '没买到', tie: '报得一样高，这里算没买到（演示假设）', scale: '演示设定：价格线从 50 到 140，每步 5 元，卡上没有这个刻度',
    earn: (g) => (g > 0 ? `赚 ${g}` : g < 0 ? `亏 ${-g}` : '不赚不亏'), missed: (g) => `白丢 ${g}`, bar: (p, t) => `付 ${p}，${t}`,
    now: (v) => `你报 ${v}`, truth: `照实报 ${VALUE}`, cmp: (d) => (d > 0 ? `比照实报多 ${d}` : d < 0 ? `比照实报少 ${-d}` : '和照实报一样'), versus: '这个报价' },
  en: { label: 'A price line: your valuation, the highest other bid and your bid', rule: 'How the winner pays', second: 'Pay second-highest bid', first: 'Pay your own bid', rival: 'Highest other bid', bid: 'Your bid',
    value: `The most you'd pay: ${VALUE} yuan`, other: (v) => `Top other bid ${v}`, you: (v) => `You bid ${v}`, yuan: (v) => `${v} yuan`,
    won: (p) => `Win, pay ${p}`, lost: 'Lose', tie: 'An equal bid counts as losing here (an assumption of this demo)', scale: 'Settings of this demo, not from the card: the price line runs from 50 to 140 in steps of 5',
    earn: (g) => (g > 0 ? `Gain ${g}` : g < 0 ? `Lose ${-g}` : 'Break even'), missed: (g) => `Miss out on ${g}`, bar: (p, t) => `Pay ${p}: ${t.toLowerCase()}`,
    now: (v) => `You bid ${v}`, truth: `Bid the truth, ${VALUE}`, cmp: (d) => (d > 0 ? `${d} better than the truth` : d < 0 ? `${-d} worse than the truth` : 'Same as the truth'), versus: 'This bid' },
};

export function mount(root, lang) {
  const w = W[lang];
  let bid = 70;   // the card's shaded bid: it loses to the 80 and throws away the 20
  let rival = RIVALS[0];
  let rule = 'second';
  const X0 = 20; const X1 = 340; const AX = 110;
  const x = (v) => X0 + ((X1 - X0) * (v - LO)) / (HI - LO);
  const svg = stage(360, 150, w.label);
  const axis = s('line', { x1: X0, x2: X1, y1: AX, y2: AX, class: 'k-mut thin' });
  const ends = [LO, HI].map((v) => s('text', { x: x(v), y: AX + 18, class: 'mid t-mut', text: String(v) }));
  const valueLine = s('line', { x1: x(VALUE), x2: x(VALUE), y1: 28, y2: AX + 8, class: 'k-ink2 thin dash' });
  const valueText = s('text', { x: x(VALUE), y: 20, class: 'mid', text: w.value });
  const rivalLine = s('line', { y1: AX - 9, y2: AX + 9, class: 'k-warn', 'stroke-width': 3 });
  const rivalText = s('text', { y: AX + 30, class: 'mid t-warn' });
  const bar = s('g');
  const bidText = s('text', { y: AX - 15, class: 'mid t-acc' });
  const handle = s('circle', { cy: AX, r: 7, class: 'handle' });
  svg.append(axis, ...ends, valueLine, valueText, bar, rivalLine, rivalText, bidText, handle);
  const snap = (v) => clamp(Math.round(v / STEP) * STEP, LO, HI);
  dragX(svg, (v) => { if (v == null) return; bid = snap(LO + ((v - X0) * (HI - LO)) / (X1 - X0)); draw(); });
  knob(handle, w.bid, { min: LO, max: HI, step: STEP, get: () => bid, set: (v) => { bid = v; draw(); }, text: (v) => w.yuan(v) });

  const read = h('div', { class: 'rd' });
  const say = live();
  const rules = chips(w.rule, [['second', w.second], ['first', w.first]], rule, (v) => { rule = v; draw(); });
  const rivals = chips(w.rival, RIVALS.map((v) => [v, w.other(v)]), rival, (v) => { rival = v; draw(); });
  root.append(svg, h('div', { class: 'sc' }, rivals, rules), read, say);

  function draw() {
    const o = outcome(bid, rival, rule);
    const t = outcome(VALUE, rival, rule);
    const d = o.gain - t.gain;
    handle.setAttribute('cx', x(bid)); handle.sync?.();
    bidText.setAttribute('x', clamp(x(bid), 40, 320)); bidText.textContent = w.you(bid);
    rivalLine.setAttribute('x1', x(rival)); rivalLine.setAttribute('x2', x(rival));
    rivalText.setAttribute('x', x(rival)); rivalText.textContent = w.other(rival);
    bar.replaceChildren();
    const band = (a, b, cls) => s('rect', { x: Math.min(x(a), x(b)), y: 64, width: Math.max(2, Math.abs(x(b) - x(a))), height: 10, rx: 2, class: cls });
    const note = (at, text, cls) => s('text', { x: clamp(at, 60, 300), y: 56, class: `mid ${cls}`, text });
    // beside the dashed line, not across it: the words end at the line when the band lies below it, start there when above
    const side = (pay, text, cls) => (pay === VALUE ? note(x(VALUE), text, cls)
      : s('text', { x: x(VALUE) + (pay < VALUE ? -5 : 5), y: 56, class: `${pay < VALUE ? 'end ' : ''}${cls}`, text }));
    if (o.win) {
      bar.append(band(o.pay, VALUE, o.gain < 0 ? 'f-warn' : 'f-acc'),
        side(o.pay, w.bar(o.pay, w.earn(o.gain)), o.gain < 0 ? 't-warn' : 't-acc'));
    } else if (t.gain > 0) {
      bar.append(s('g', { class: 'fade' }, band(t.pay, VALUE, 'f-warn')), side(t.pay, w.missed(t.gain), 't-warn'));
    } else {
      bar.append(note(x(bid), `${w.lost}${lang === 'zh' ? '，' : ': '}${lang === 'zh' ? w.earn(0) : w.earn(0).toLowerCase()}`, 't-mut'));
    }
    put(read,
      h('span', { class: o.gain < 0 ? 'warn' : o.gain > 0 ? 'acc' : null }, w.now(bid), h('b', { text: o.win ? `${w.won(o.pay)} · ${w.earn(o.gain)}` : `${w.lost} · ${w.earn(0)}` })),
      h('span', {}, w.truth, h('b', { text: t.win ? `${w.won(t.pay)} · ${w.earn(t.gain)}` : `${w.lost} · ${w.earn(0)}` })),
      h('span', { class: d < 0 ? 'warn' : d > 0 ? 'acc' : null }, w.versus, h('b', { text: w.cmp(d) })),
      o.tie ? h('span', { text: w.tie }) : null,
      h('span', { text: w.scale }));
    say.say(`${w.now(bid)}: ${o.win ? w.won(o.pay) : w.lost}, ${w.earn(o.gain)}. ${w.cmp(d)}`);
  }
  draw();
}
