// 信息级联: the card's new shop. It is good or bad; each passer-by privately hears a tip that is right two times in
// three, sees whether the people ahead went in, and not what they heard. Within a lead of one they go by their own tip,
// so their choice gives the tip away; once the tips given away lean two one way, everyone follows and no later tip
// shows. The queue is long, and it holds the news of its first few people.
import { h, s, stage, button, toggle, live, rng, put, key } from './kit.mjs';

export const RIGHT = 2 / 3;   // a private tip is right this often
export const PEOPLE = 20;

// What one person does. `lead` is how many more of the tips given away so far said "good" than "bad"; `tip` is this
// person's own (true: good). At a lead of two or more the crowd outweighs any one tip; inside that, the own tip decides
// (a tie goes to the own tip, as on the card), and the choice then gives the tip away.
export function choose(lead, tip) {
  if (lead >= 2) return { enter: true, own: false };
  if (lead <= -2) return { enter: false, own: false };
  return { enter: tip, own: true };
}
// A whole queue from tips (true: says good). Each person: tip, enter, own (the choice shows the tip), against (went
// against the own tip). `start` is the first person (from 0) who follows whatever they heard, -1 if nobody.
export function walk(tips) {
  let lead = 0;
  let start = -1;
  const people = tips.map((tip, i) => {
    const c = choose(lead, tip);
    if (c.own) lead += tip ? 1 : -1; else if (start < 0) start = i;
    return { tip, enter: c.enter, own: c.own, against: c.enter !== tip };
  });
  return { people, start, lead, side: start < 0 ? null : lead > 0 };
}
// The tips of n people when the shop is `good`: each right with chance RIGHT.
export const tips = (rand, good, n = PEOPLE) => Array.from({ length: n }, () => (rand() < RIGHT) === good);
export const queue = (seed, good, n = PEOPLE) => walk(tips(rng(seed), good, n));
// What a show of hands over all the tips would say: 1 good, -1 bad, 0 a tie.
export const vote = (people) => Math.sign(people.reduce((sum, p) => sum + (p.tip ? 1 : -1), 0));
// The chance the whole queue ends up following the wrong way: two wrong tips in a row (1/9) against two right ones
// (4/9); one of each (4/9) starts over. (1/9) / (1/9 + 4/9) = 1/5.
export const wrongChance = (q = RIGHT) => (1 - q) ** 2 / ((1 - q) ** 2 + q ** 2);
// Out of `runs` queues, how many end up following the wrong way.
export function tally(runs, good, seed = 1, n = PEOPLE) {
  const rand = rng(seed);
  let wrong = 0;
  for (let i = 0; i < runs; i++) { const q = walk(tips(rand, good, n)); if (q.side != null && q.side !== good) wrong += 1; }
  return wrong;
}

// The first queue every reader sees: a bad shop, two wrong tips at the front, and all twenty walk in though fourteen
// of them heard it was bad.
export const SEED = 82;

const W = {
  zh: { next: '下一个人', all: '走完', again: '换一队', good: '店其实是好的', many: '跑 1000 队',
    isGood: '店是好的', isBad: '店不好', in: (n, k) => `${k} 人里 ${n} 人进店`,
    tip: '各人私下听到的', act: '各人做的', saysGood: '说好', saysBad: '说不好', enter: '进店', pass: '不进', against: '没照自己消息走',
    from: (k) => `从第 ${k} 人起，听到什么都跟着走`, none: '还没有人跟着走',
    vote: '把消息摊开投票', vGood: '多数说好', vBad: '多数说不好', vTie: '打平', wrong: '1000 队里整队走错的',
    label: '一队二十个人：上面一排是各人私下听到的消息，下面一排是各人进没进店',
    say: (k, n, g, b) => `${k} 人里 ${n} 人进店；消息说好 ${g} 条，说不好 ${b} 条` },
  en: { next: 'Next person', all: 'Finish', again: 'New line', good: 'The restaurant is good', many: 'Run 1,000 lines',
    isGood: 'A good restaurant', isBad: 'A bad restaurant', in: (n, k) => `${n} of ${k} go in`,
    tip: 'What each privately heard', act: 'What each did', saysGood: 'Says good', saysBad: 'Says bad', enter: 'Went in', pass: 'Walked past', against: 'Went against own news',
    from: (k) => `From person ${k} on, everyone follows, whatever their news`, none: 'Nobody is following yet',
    vote: 'A show of hands on the news', vGood: 'most say good', vBad: 'most say bad', vTie: 'a tie', wrong: 'Lines out of 1,000 that all go wrong',
    label: 'A line of twenty: the top row is what each privately heard, the bottom row whether each went in',
    say: (k, n, g, b) => `${n} of ${k} go in; ${g} heard good news, ${b} bad` },
};

export function mount(root, lang) {
  const w = W[lang];
  let seed = SEED;
  let good = false;
  let shown = PEOPLE;
  let q = queue(seed, good);
  let wrong = null;
  const CW = 17; const OX = 10; const TY = 54; const AY = 84;
  const cx = (i) => OX + i * CW + CW / 2;
  const svg = stage(360, 146, w.label);
  const title = s('text', { x: 0, y: 14, class: 'big' });
  const row = s('g');
  const mark = s('g');
  svg.append(title, s('text', { x: 0, y: 38, text: w.tip }), s('text', { x: 0, y: 74, text: w.act }), mark, row);

  const read = h('div', { class: 'rd' });
  const say = live();
  const next = button(w.next, () => { shown += 1; draw(); }, 'go');
  const all = button(w.all, () => { shown = PEOPLE; draw(); });
  const again = button(w.again, () => { seed += 1; q = queue(seed, good); shown = 2; draw(); });
  const truth = toggle(w.good, good, (v) => { good = v; q = queue(seed, good); shown = PEOPLE; wrong = null; draw(); });
  const many = button(w.many, () => { wrong = tally(1000, good, seed); draw(); });
  root.append(svg, h('div', { class: 'sc' }, next, all, again, truth, many), read, say);

  function draw() {
    const seen = q.people.slice(0, shown);
    const entered = seen.filter((p) => p.enter).length;
    const saysGood = seen.filter((p) => p.tip).length;
    const against = seen.filter((p) => p.against).length;
    title.textContent = `${good ? w.isGood : w.isBad} · ${w.in(entered, shown)}`;
    row.replaceChildren(...q.people.flatMap((p, i) => {
      const on = i < shown;
      return [
        s('circle', { cx: cx(i), cy: TY, r: 5.5, class: on ? (p.tip ? 'f-acc' : 'f-mut') : 'f-rule' }),
        on && p.against ? s('circle', { cx: cx(i), cy: TY, r: 7.6, fill: 'none', class: 'k-warn', 'stroke-width': 1.6 }) : null,
        s('rect', { x: cx(i) - 6.5, y: AY, width: 13, height: 20, rx: 2.5, class: on ? (p.enter ? 'f-acc' : 'f-mut') : 'f-rule' }),
        (i === 0 || (i + 1) % 5 === 0) ? s('text', { x: cx(i), y: AY + 34, class: 'mid t-mut', text: String(i + 1) }) : null,
      ].filter(Boolean);
    }));
    const from = q.start >= 0 && q.start < shown ? q.start : -1;
    if (from >= 0) {
      const x = OX + from * CW;
      const left = from > PEOPLE / 2;
      const wide = (shown - from) * CW;
      // the people who follow, shaded; the line leaves the row label between the two rows alone
      mark.replaceChildren(
        s('rect', { x, y: TY - 11, width: wide, height: 22, rx: 4, class: 'f-blk' }),
        s('rect', { x, y: AY - 4, width: wide, height: 28, rx: 4, class: 'f-blk' }),
        s('line', { x1: x, x2: x, y1: TY - 11, y2: TY + 11, class: 'k-ink2 thin dash' }),
        s('line', { x1: x, x2: x, y1: AY - 2, y2: 127, class: 'k-ink2 thin dash' }),
        s('text', { x: left ? x - 5 : x + 5, y: 138, class: left ? 'end' : null, text: w.from(from + 1) }),
      );
    } else mark.replaceChildren(s('text', { x: 0, y: 138, class: 't-mut', text: w.none }));
    const done = shown >= PEOPLE;
    next.disabled = done;
    all.disabled = done;
    next.className = done ? '' : 'go';
    again.className = done ? 'go' : '';
    const v = vote(seen);
    put(read,
      key('f-acc', `${w.saysGood} / ${w.enter}`, `${saysGood} / ${entered}`, 'acc'),
      key('f-mut', `${w.saysBad} / ${w.pass}`, `${shown - saysGood} / ${shown - entered}`),
      h('span', { class: 'warn' }, w.against, h('b', { text: String(against) })),
      h('span', {}, w.vote, h('b', { text: v > 0 ? w.vGood : v < 0 ? w.vBad : w.vTie })),
      wrong == null ? null : h('span', { class: 'warn' }, w.wrong, h('b', { text: String(wrong) })),
    );
    say.say(w.say(shown, entered, saysGood, shown - saysGood));
  }
  draw();
}
