// 稳定匹配: the card's two examples, stepped round by round. One side applies down its list; the other side only holds the
// best it has seen so far and sends the rest back. When no one is sent back, the holds are final, and no two would
// rather have each other. In the two-by-two example, switching who applies switches who gets a first choice.
import { h, s, stage, chips, button, live, put } from './kit.mjs';

// The card's examples. Students a, b, c (甲、乙、丙); hospitals e, w, so (东院、西院、南院). Each list is best first.
export const EXAMPLES = {
  three: {
    students: { a: ['e', 'w', 'so'], b: ['e', 'so', 'w'], c: ['w', 'e', 'so'] },
    hospitals: { e: ['c', 'b', 'a'], w: ['a', 'c', 'b'], so: ['a', 'b', 'c'] },
  },
  two: {
    students: { a: ['e', 'w'], b: ['w', 'e'] },
    hospitals: { e: ['b', 'a'], w: ['a', 'b'] },
  },
};

// Deferred acceptance (Gale and Shapley 1962). `from` are the lists of the side that applies, `to` of the side that
// holds. Each round, everyone not held applies to the next name on their list; each receiver keeps the best of its hold
// and the newcomers. Returns the rounds: who applied where, who was sent back, and the holds after the round
// (receiver → applicant).
export function rounds(from, to) {
  const next = Object.fromEntries(Object.keys(from).map((p) => [p, 0]));
  let held = {};
  const out = [];
  for (;;) {
    const taken = new Set(Object.values(held));
    const applied = Object.keys(from).filter((p) => !taken.has(p) && next[p] < from[p].length).map((p) => [p, from[p][next[p]++]]);
    if (!applied.length) return out;
    const back = [];
    held = { ...held };
    for (const [p, r] of applied) {
      const now = held[r];
      if (now == null) held[r] = p;
      else if (to[r].indexOf(p) < to[r].indexOf(now)) { back.push([now, r]); held[r] = p; } else back.push([p, r]);
    }
    out.push({ applied, back, held });
  }
}
// The final list as student → hospital, whichever side applied.
export function match(example, by = 'students') {
  const { students, hospitals } = EXAMPLES[example];
  const all = by === 'students' ? rounds(students, hospitals) : rounds(hospitals, students);
  const held = all[all.length - 1].held;
  return Object.fromEntries(Object.entries(held).map(([r, p]) => (by === 'students' ? [p, r] : [r, p])));
}
// The pairs that would leave a list (student → hospital) for each other: the student ranks the hospital above their
// own, and the hospital ranks the student above the one it has.
export function blocking(pairs, students, hospitals) {
  const has = Object.fromEntries(Object.entries(pairs).map(([st, ho]) => [ho, st]));
  const out = [];
  for (const [st, list] of Object.entries(students)) {
    for (const ho of list.slice(0, list.indexOf(pairs[st]))) {
      if (hospitals[ho].indexOf(st) < hospitals[ho].indexOf(has[ho])) out.push([st, ho]);
    }
  }
  return out;
}
// Which choice each one got, 1 for the first: {students: {a: 2, …}, hospitals: {e: 1, …}}.
export function ranks(pairs, students, hospitals) {
  return {
    students: Object.fromEntries(Object.entries(pairs).map(([st, ho]) => [st, students[st].indexOf(ho) + 1])),
    hospitals: Object.fromEntries(Object.entries(pairs).map(([st, ho]) => [ho, hospitals[ho].indexOf(st) + 1])),
  };
}

const W = {
  zh: {
    name: { a: '甲', b: '乙', c: '丙', e: '东院', w: '西院', so: '南院' }, short: { a: '甲', b: '乙', c: '丙', e: '东', w: '西', so: '南' },
    which: '例子', three: '三对三', two: '两对两', who: '谁先开口', students: '学生先申请', hospitals: '医院先邀请', step: '下一轮', again: '重来',
    stu: '学生（志愿）', hos: '医院（想要）', first: '先开口', round: (k) => `第 ${k} 轮`, sep: '、',
    apply: (ps, r, kept, back, by) => `${ps}${by === 'students' ? '申请' : '邀请'}${r}，${r}留下${kept}${back ? `，退回${back}` : ''}`, end: '。', join: '；', gap: '', list: '、', colon: '，',
    final: '没人再被退回，暂留的就是定局。', one: '这个例子只有一份稳定名单，谁先开口都一样。', tryTwo: '换两对两，看谁占便宜', tryHos: '换医院先邀请', tryStu: '换学生先申请', sGot: '学生拿到第', hGot: '医院拿到第', ord: (n) => String(n), choice: '志愿', pick: '人选', label: '左边学生，右边医院，名字下面是各自排的先后；连线是暂留，虚线是这一轮被退回的',
  },
  en: {
    name: { a: 'A', b: 'B', c: 'C', e: 'East', w: 'West', so: 'South' }, short: { a: 'A', b: 'B', c: 'C', e: 'East', w: 'West', so: 'South' },
    which: 'Example', three: 'Three each', two: 'Two each', who: 'Who moves first', students: 'Students apply', hospitals: 'Hospitals offer', step: 'Next round', again: 'Start over',
    stu: 'Students (choices)', hos: 'Hospitals (wants)', first: 'move first', round: (k) => `Round ${k}`, sep: ' and ',
    apply: (ps, r, kept, back, by) => `${ps} ${by === 'students' ? (ps.length > 1 ? 'apply to' : 'applies to') : (ps.includes(' and ') ? 'make offers to' : 'makes an offer to')} ${r}; ${r} holds ${kept}${back ? `, sends ${back} back` : ''}`, end: '.', join: '. ', gap: ' ', list: ', ', colon: ': ',
    final: 'No one is sent back any more, so the holds are final.', one: ' This example has only one stable list, so it ends the same whoever moves first.', tryTwo: 'Try two each: who gains?', tryHos: 'Now let hospitals offer', tryStu: 'Now let students apply', sGot: 'Students got their', hGot: 'Hospitals got their', choice: 'choice', pick: 'pick', ord: (n) => ['1st', '2nd', '3rd'][n - 1] ?? `${n}th`, label: 'Students on the left, hospitals on the right, each with its ranking underneath; solid lines are holds, dashed lines were sent back this round',
  },
};

export function mount(root, lang) {
  const w = W[lang];
  let example = 'three';
  let by = 'students';
  let k = 1;
  let all = [];
  const BW = 124; const BH = 50; const ROW = 68; const TOP = 26; const WD = 360;
  const svg = stage(WD, TOP + 3 * ROW - 14, w.label);
  const read = h('div', { class: 'rd' });
  const say = live();
  const go = button(w.step, () => { if (k < all.length) { k += 1; draw(); } }, 'go');
  const again = button(w.again, () => { k = 1; draw(); });
  const which = chips(w.which, [['three', w.three], ['two', w.two]], example, (v) => { example = v; start(); });
  const who = chips(w.who, [['students', w.students], ['hospitals', w.hospitals]], by, (v) => { by = v; start(); });
  // once a run is over, the next thing worth trying: the two-by-two, then the other side moving first
  const more = button('', () => {
    if (example === 'three') { example = 'two'; which.set('two'); } else { by = by === 'students' ? 'hospitals' : 'students'; who.set(by); }
    start();
  }, 'go');
  root.append(svg, h('div', { class: 'sc' }, which, who), h('div', { class: 'sc' }, go, again, more), read, say);

  function start() {
    const ex = EXAMPLES[example];
    all = by === 'students' ? rounds(ex.students, ex.hospitals) : rounds(ex.hospitals, ex.students);
    k = 1;
    svg.setAttribute('viewBox', `0 0 ${WD} ${TOP + Object.keys(ex.students).length * ROW - 14}`);
    draw();
  }
  function draw() {
    const ex = EXAMPLES[example];
    const stu = Object.keys(ex.students); const hos = Object.keys(ex.hospitals);
    const round = all[k - 1];
    const done = k === all.length;
    const fromStu = by === 'students';
    // applicant → the receivers that have sent them back so far; and who holds whom now
    const gone = {};
    for (const r of all.slice(0, k)) for (const [p, to] of r.back) (gone[p] ||= new Set()).add(to);
    const holder = Object.fromEntries(Object.entries(round.held).map(([r, p]) => [p, r]));
    const y = (list, id) => TOP + list.indexOf(id) * ROW;
    const mid = (id) => (stu.includes(id) ? [BW, y(stu, id) + BH / 2] : [WD - BW, y(hos, id) + BH / 2]);
    const box = (id, list, prefs, left) => {
      const x = left ? 0 : WD - BW;
      const applies = left === fromStu;
      const mine = applies ? holder[id] : round.held[id];
      const items = prefs.flatMap((o, n) => [
        n ? s('tspan', { class: 'f-mut', text: ' › ' }) : null,
        s('tspan', {
          text: w.short[o], class: o === mine ? 'f-acc' : (applies && gone[id]?.has(o)) ? 'f-warn struck' : null,
          'font-weight': o === mine ? 600 : null, 
        }),
      ]);
      return s('g', {},
        s('rect', { x, y: y(list, id), width: BW, height: BH, rx: 6, class: mine ? 'f-soft' : 'f-blk' }),
        s('text', { x: x + 12, y: y(list, id) + 21, class: 'big', text: w.name[id] }),
        s('text', { x: x + 12, y: y(list, id) + 40 }, items));
    };
    const line = (p, r, cls) => {
      const [x1, y1] = mid(p); const [x2, y2] = mid(r);
      return s('line', { x1, y1, x2, y2, class: `ln ${cls}` });
    };
    const cross = ([p, r]) => {
      // the mark sits a third of the way from the one who sent them back, so crossing lines keep their own mark
      const [x1, y1] = mid(p); const [x2, y2] = mid(r);
      const cx = x2 + (x1 - x2) * 0.3; const cy = y2 + (y1 - y2) * 0.3;
      return s('g', {}, s('circle', { cx, cy, r: 7, class: 'f-paper' }),
        s('path', { d: `M${cx - 4} ${cy - 4}l8 8M${cx + 4} ${cy - 4}l-8 8`, class: 'ln k-warn' }));
    };
    const head = (text, x, anchor, first) => s('text', { x, y: 12, class: `${anchor}${first ? ' t-acc' : ' t-mut'}`, text: first ? `${text} · ${w.first}` : text });
    svg.replaceChildren(
      head(w.stu, 0, '', fromStu),
      head(w.hos, WD, 'end', !fromStu),
      ...round.back.map(([p, r]) => line(p, r, 'k-warn dash thin')),
      ...Object.entries(round.held).map(([r, p]) => line(p, r, 'k-acc')),
      ...round.back.map(cross),
      ...stu.map((id) => box(id, stu, ex.students[id], true)),
      ...hos.map((id) => box(id, hos, ex.hospitals[id], false)),
    );

    // what happened this round, receiver by receiver
    const names = (ids) => ids.map((id) => w.name[id]).join(w.sep);
    const order = fromStu ? hos : stu;
    const told = order.filter((r) => round.applied.some(([, to]) => to === r)).map((r) => {
      const ps = round.applied.filter(([, to]) => to === r).map(([p]) => p);
      const back = round.back.filter(([, to]) => to === r).map(([p]) => p);
      return w.apply(names(ps), w.name[r], w.name[round.held[r]], names(back), by);
    }).join(w.join) + w.end;
    const pairs = Object.fromEntries(Object.entries(round.held).map(([r, p]) => (fromStu ? [p, r] : [r, p])));
    const got = done ? ranks(pairs, ex.students, ex.hospitals) : null;
    const list = (o, ids) => ids.map((id) => w.ord(o[id])).join(w.list);
    go.disabled = done;
    go.className = done ? '' : 'go';
    more.hidden = !done;
    more.textContent = example === 'three' ? w.tryTwo : by === 'students' ? w.tryHos : w.tryStu;
    put(read,
      h('span', {}, h('b', { class: 'rn', text: w.round(k) }), told + (done ? w.gap + w.final + (example === 'three' ? w.one : '') : '')),
      done ? h('span', { class: fromStu ? 'acc' : null }, w.sGot, h('b', { text: list(got.students, stu) }), w.choice ? ` ${w.choice}` : null) : null,
      done ? h('span', { class: fromStu ? null : 'acc' }, w.hGot, h('b', { text: list(got.hospitals, hos) }), w.pick ? ` ${w.pick}` : null) : null,
    );
    say.say(`${w.round(k)}${w.colon}${told}${done ? w.gap + w.final : ''}`);
  }
  start();
}
