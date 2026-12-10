// 一步步学 in the browser (docs/lessons.md). The page arrives as a whole article (src/lesson.mjs); this shows one step
// at a time, puts the one thing to do in each step's stage, and keeps the reader's place in this browser. What a step
// computes comes from lesson.mjs, so the numbers are the ones the build wrote into the article.
import { complete, dotGroups, finish, goTo, goalsOf, load, markDone, save, show as fmt, stepAt, tuneAt, turned, turnedReadouts, value, verdict } from './lesson.mjs';
import { figureSvg, runDemo } from './figure.mjs';
import * as progress from './progress.mjs';

const WORDS = {
  zh: {
    prev: '上一步', next: (title) => `下一步：${title}`, last: '学完了', count: (n, total) => `${n} / ${total}`,
    reveal: '看答案', guess: '你猜', close: '你猜得很近。', high: (d, unit) => (unit.trim() === '%' ? `你猜高了 ${d} 个点。` : `你猜高了 ${d}${unit}。`), low: (d, unit) => (unit.trim() === '%' ? `你猜低了 ${d} 个点。` : `你猜低了 ${d}${unit}。`), about: '约 ',
    more: '继续', restart: '从头数', frame: (n, total) => `${n} / ${total}`, goalWord: '拖到：', and: ' 和 ',
    start: '起点',
  },
  en: {
    prev: 'Back', next: (title) => `Next: ${title}`, last: 'Finish', count: (n, total) => `${n} / ${total}`,
    reveal: 'Show the answer', guess: 'Your guess', close: 'Close.', high: (d, unit) => (unit.trim() === '%' ? `${d} points too high. ` : `Too high by ${d}${unit}. `), low: (d, unit) => (unit.trim() === '%' ? `${d} points too low. ` : `Too low by ${d}${unit}. `), about: 'about ',
    more: 'Next', restart: 'Start over', frame: (n, total) => `${n} / ${total}`, goalWord: 'Drag to: ', and: ' and ',
    start: 'start',
  },
};

const h = (tag, attrs = {}, ...kids) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'text') node.textContent = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...kids.flat().filter((kid) => kid != null && kid !== false));
  return node;
};

const root = document.querySelector('[data-lesson]');
if (root) start();

function start() {
  const data = JSON.parse(document.getElementById('lesson').textContent);
  const lang = document.documentElement.lang === 'en' ? 'en' : 'zh';
  const t = WORDS[lang];
  const sections = [...root.querySelectorAll('.lstep')];
  const total = sections.length;
  const end = root.querySelector('.lend');
  const nav = root.querySelector('[data-nav]');
  const links = [...root.querySelectorAll('.lrail a')];
  const titles = sections.map((s) => s.querySelector('h2').textContent);
  let state = load(localStorage, data.id, total);
  const commit = (next) => { state = next; save(localStorage, data.id, state); };

  const openReveal = (section) => {
    const box = section.querySelector('[data-reveal]');
    if (!box) return;
    if (box.tagName === 'DETAILS') box.open = true; else box.hidden = false;
    box.classList.add('shown');
  };
  // A step's one thing is done: remember it, show what it was for, and let the reader go on.
  const done = (n, val) => {
    const first = !state.done.includes(n);
    commit(markDone(state, n, val));
    openReveal(sections[n]);
    if (first) sections[n].querySelector('[data-reveal]')?.classList.add('fresh');
    paint();
  };

  const mounted = new Set();
  const mount = (n) => {
    if (mounted.has(n)) return;
    mounted.add(n);
    const section = sections[n];
    const step = data.steps[n];
    const was = state.done.includes(n);
    const box = section.querySelector('[data-reveal]');
    if (box && box.tagName !== 'DETAILS') box.hidden = true;
    section.querySelector('[data-ask]').hidden = false;
    // The last step is one of the card's questions: its first pick counts as an answer for review, as on the card page.
    const answered = (ok) => {
      if (!Number.isInteger(step.question)) return;
      const day = new Date().toISOString().slice(0, 10);
      progress.save(localStorage, progress.record(progress.markRead(progress.load(localStorage), data.id, day), `${data.id}-${step.question}`, ok, Date.now()));
    };
    const ctx = { step, vars: data.vars, t, was, val: state.vals[n], done: (val) => done(n, val), stage: section.querySelector('[data-stage]'), answered };
    ({ choose, fill: choose, matrix: choose, predict, frames, loop, tune, curve })[step.kind](ctx);
    if (was) openReveal(section);
  };

  const paint = () => {
    const n = state.at;
    sections.forEach((s, k) => s.classList.toggle('on', k === n));
    end.classList.toggle('on', n === total);
    links.forEach((a, k) => {
      a.classList.toggle('cur', k === n);
      a.classList.toggle('ok', state.done.includes(k));
      if (k === n) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
    });
    const ready = n < total && state.done.includes(n);
    const prev = nav.querySelector('[data-prev]');
    const next = nav.querySelector('[data-next]');
    prev.disabled = n === 0;
    prev.querySelector('span').textContent = t.prev;
    next.hidden = n === total;
    next.classList.toggle('go', ready);
    next.querySelector('span').textContent = n >= total - 1 ? t.last : t.next(titles[n + 1]);
    // The closing page opens only when every step is done; until then the last step's button waits.
    next.disabled = n === total - 1 && !complete(state, total);
    nav.querySelector('[data-count]').textContent = n === total ? '' : t.count(n + 1, total);
    nav.querySelector('.prog i').style.width = `${(state.done.length / total) * 100}%`;
  };

  const go = (n, { push = true, focus = true } = {}) => {
    const before = state.at;
    commit(goTo(state, n, total));
    if (state.at === total) commit(finish(state, new Date().toISOString().slice(0, 10)));
    if (state.at < total) mount(state.at);
    paint();
    const hash = state.at === total ? '#done' : `#s${state.at + 1}`;
    if (push && location.hash !== hash) history.pushState(null, '', hash);
    if (!focus || before === state.at) return;
    const shown = state.at === total ? end : sections[state.at];
    shown.classList.remove('in');
    void shown.offsetWidth;
    shown.classList.add('in');
    shown.querySelector('h2').focus({ preventScroll: true });
    // On a phone the step starts under the head of the page; bring its top back into view.
    const top = root.querySelector('.lrail').getBoundingClientRect().top;
    if (top < 0 || top > innerHeight * 0.5) scrollTo({ top: scrollY + top - 64, behavior: 'instant' });
  };

  nav.hidden = false;
  nav.querySelector('[data-prev]').addEventListener('click', () => go(state.at - 1));
  nav.querySelector('[data-next]').addEventListener('click', () => go(state.at + 1));
  for (const a of links) a.addEventListener('click', (event) => { event.preventDefault(); go(Number(a.dataset.to)); });
  const again = root.querySelector('[data-again]');
  again.hidden = false;
  again.addEventListener('click', () => { commit({ at: 0, done: [], vals: {}, finished: state.finished }); history.replaceState(null, '', '#s1'); location.reload(); });
  addEventListener('popstate', () => { const n = stepAt(location.hash, total); if (n != null) go(n, { push: false }); });
  // ← and → turn the page, except where they already mean something: a slider, a text box.
  addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.target.closest?.('input, textarea, select, [role="slider"]')) return;
    if (event.key === 'ArrowRight' && !nav.querySelector('[data-next]').disabled) go(state.at + 1);
    else if (event.key === 'ArrowLeft') go(state.at - 1);
  });

  window.lessonOn = true;
  document.documentElement.classList.add('lsjs');
  root.classList.add('live');
  go(stepAt(location.hash, total) ?? state.at, { push: false, focus: false });
}

// choose: one or more small questions, shown one after another. The reader picks until the right option; every pick
// shows that option's feedback under the options.
function choose({ stage, done, was, answered }) {
  const items = [...stage.querySelectorAll('.lq')];
  // fill: each item asks for one blank cell of the table; the cell being asked is marked, a right pick writes it in.
  const cellOf = (item) => (item?.dataset.cell ? stage.querySelector(`td[data-cell="${item.dataset.cell}"]`) : null);
  // matrix: the cells an item is about stand out while it is asked.
  const grid = stage.querySelector('[data-matrix]');
  const mark = (item) => {
    if (!grid) return;
    const on = item?.dataset.mark?.split(' ') ?? [];
    grid.classList.toggle('marking', on.length > 0);
    for (const td of grid.querySelectorAll('td[data-cell]')) td.classList.toggle('lit', on.includes(td.dataset.cell));
  };
  const open = (k) => { mark(items[k]); if (items[k]) { items[k].hidden = false; cellOf(items[k])?.classList.add('asking'); } };
  let tried = was;
  items.forEach((item, k) => {
    const fb = item.querySelector('[data-fb]');
    const lis = [...item.querySelectorAll('.li')];
    const buttons = lis.map((li) => {
      const old = li.querySelector('.opt');
      const button = h('button', { type: 'button', class: 'opt', 'data-ok': old.dataset.ok, html: old.innerHTML });
      old.replaceWith(button);
      return button;
    });
    const settle = () => {
      item.classList.add('done');
      lis.forEach((li, n) => {
        const right = buttons[n].dataset.ok === '1';
        buttons[n].disabled = true;
        if (right) { li.classList.add('good'); buttons[n].querySelector('.st').textContent = '✓'; fb.innerHTML = li.querySelector('.fb').innerHTML; fb.className = 'lfb good'; fb.hidden = false; } else if (!li.classList.contains('bad')) li.classList.add('dim');
      });
      const cell = cellOf(item);
      if (cell) { cell.textContent = buttons.find((b) => b.dataset.ok === '1').children[1].textContent; cell.classList.remove('asking', 'blank'); cell.classList.add('filled'); }
      open(k + 1);
    };
    item.hidden = k > 0;
    buttons.forEach((button, n) => button.addEventListener('click', () => {
      const ok = button.dataset.ok === '1';
      if (!tried) { tried = true; answered(ok); }
      if (ok) { settle(); if (items.every((x) => x.classList.contains('done'))) done(); return; }
      lis[n].classList.add('bad');
      button.querySelector('.st').textContent = '✕';
      button.disabled = true;
      fb.innerHTML = lis[n].querySelector('.fb').innerHTML;
      fb.className = 'lfb bad';
      fb.hidden = false;
    }));
    if (was) settle();
  });
  if (was) mark(null); else open(0);
}

// predict: the reader commits to a number, then sees the answer beside their guess.
function predict({ stage, step, vars, t, done, was, val }) {
  const answer = value(step.answer, vars);
  const unit = step.unit ?? '';
  const pos = (v) => `${((v - step.min) / (step.max - step.min)) * 100}%`;
  const out = h('output', { text: `${step.start}${unit}` });
  const input = h('input', { type: 'range', min: step.min, max: step.max, step: step.step ?? 1, value: step.start, 'aria-label': step.label });
  const mine = h('span', { class: 'pm mine' }, h('b'), h('i'));
  const theirs = h('span', { class: 'pm ans', hidden: true }, h('i'), h('b'));
  const track = h('div', { class: 'ptrack', 'aria-hidden': 'true' }, h('span', { class: 'pline' }), mine, theirs);
  // A label near either end hangs inward, so it stays inside the stage.
  const side = (mark, v) => { const f = (v - step.min) / (step.max - step.min); mark.classList.toggle('l', f < 0.22); mark.classList.toggle('r', f > 0.78); };
  const say = h('p', { class: 'lfb', role: 'status', hidden: true });
  const button = h('button', { type: 'button', class: 'lgo', text: t.reveal });
  const place = () => {
    const v = Number(input.value);
    out.textContent = `${v}${unit}`;
    mine.style.left = pos(v);
    mine.querySelector('b').textContent = `${t.guess} ${v}${unit}`;
    side(mine, v);
  };
  const reveal = (first) => {
    const v = Number(input.value);
    input.disabled = true;
    button.hidden = true;
    theirs.hidden = false;
    theirs.style.left = pos(first ? v : answer);
    theirs.querySelector('b').textContent = `${step.answerLabel ?? ''} ${t.about}${fmt(answer)}${unit}`.trim();
    side(theirs, answer);
    if (first) requestAnimationFrame(() => requestAnimationFrame(() => { theirs.style.left = pos(answer); }));
    const how = verdict(v, answer, step.tolerance);
    const gap = fmt(Math.abs(v - answer));
    say.textContent = how === 'close' ? t.close : `${t[how](gap, unit)}${step[how]}`;
    say.className = `lfb ${how === 'close' ? 'good' : 'note'}`;
    say.hidden = false;
  };
  input.addEventListener('input', place);
  button.addEventListener('click', () => { reveal(true); done(Number(input.value)); });
  stage.append(h('label', { class: 'pl' }, h('span', { text: step.label }), out), input, track, button, say);
  if (was && Number.isFinite(val)) input.value = val;
  place();
  if (was) reveal(false);
}

// frames: one picture of dots, recoloured frame by frame as the reader steps through the count.
function frames({ stage, step, t, done, was }) {
  const of = dotGroups(step.groups);
  const dots = [...stage.querySelectorAll('.ldots circle')];
  const legend = stage.querySelector('.lleg');
  stage.querySelector('.lcaps').hidden = true;
  const total = step.frames.length;
  let at = was ? total - 1 : 0;
  const caption = h('p', { class: 'lcap', 'aria-live': 'polite' });
  const count = h('span', { class: 'lfc' });
  const back = h('button', { type: 'button', class: 'lquiet', text: t.restart });
  const more = h('button', { type: 'button', class: 'lgo', text: step.more ?? t.more });
  const draw = () => {
    const frame = step.frames[at];
    dots.forEach((dot, n) => dot.setAttribute('class', `d-${frame.show[of[n]]}`));
    legend.replaceChildren(...(frame.legend ?? []).map((l) => h('span', {}, h('i', { class: `d-${l.tone}` }), l.text)));
    caption.textContent = frame.caption;
    count.textContent = t.frame(at + 1, total);
    more.disabled = at === total - 1;
    back.hidden = at === 0;
  };
  more.addEventListener('click', () => { at = Math.min(total - 1, at + 1); draw(); if (at === total - 1) { done(); back.focus({ preventScroll: true }); } });
  back.addEventListener('click', () => { at = 0; draw(); more.focus({ preventScroll: true }); });
  stage.append(caption, h('div', { class: 'lrow' }, more, back, count));
  draw();
}

// loop: a ring of quantities, each pushing the next. The reader walks it one node at a time; the node they are on and
// the arrow that led there stand out, and the caption says what happened.
function loop({ stage, step, t, done, was }) {
  const nodes = [...stage.querySelectorAll('.lloop .ln')];
  const edges = [...stage.querySelectorAll('.lloop .le')];
  stage.querySelector('.lcaps').hidden = true;
  const total = step.frames.length;
  let at = was ? total - 1 : 0;
  const caption = h('p', { class: 'lcap', 'aria-live': 'polite' });
  const count = h('span', { class: 'lfc' });
  const back = h('button', { type: 'button', class: 'lquiet', text: t.restart });
  const more = h('button', { type: 'button', class: 'lgo', text: step.more ?? t.more });
  const draw = () => {
    const here = step.frames[at].at;
    nodes.forEach((node, k) => node.classList.toggle('on', k === here));
    edges.forEach((edge, k) => edge.classList.toggle('on', at > 0 && (k + 1) % nodes.length === here && step.frames[at - 1].at === k));
    caption.textContent = step.frames[at].caption;
    count.textContent = t.frame(at + 1, total);
    more.disabled = at === total - 1;
    back.hidden = at === 0;
  };
  more.addEventListener('click', () => { at = Math.min(total - 1, at + 1); draw(); if (at === total - 1) { done(); back.focus({ preventScroll: true }); } });
  back.addEventListener('click', () => { at = 0; draw(); more.focus({ preventScroll: true }); });
  stage.append(caption, h('div', { class: 'lrow' }, more, back, count));
  draw();
}

// tune: one slider. A bar in two parts shows what the number it moves is made of; the step is done when the reader
// has dragged it to the value the step asks for.
function tune({ stage, step, vars, t, done, was }) {
  const p = step.param;
  const unit = p.unit ?? '';
  const out = h('output');
  const goals = goalsOf(step);
  const hit = new Set(was ? goals : []);
  const input = h('input', { type: 'range', min: p.min, max: p.max, step: p.step, value: was ? goals.at(-1) : vars[p.id], 'aria-label': p.label });
  const segs = step.parts.map((part) => h('span', { class: `seg d-${part.tone}` }));
  const keys = step.parts.map((part) => h('span', {}, h('i', { class: `d-${part.tone}` }), `${part.label} `, h('b')));
  const big = h('b');
  const bigLabel = h('span');
  const goal = goalLine(t, p.label, goals, unit);
  const live = h('p', { class: 'vh', 'aria-live': 'polite' });
  let said = 0;
  const draw = () => {
    const v = Number(input.value);
    const now = tuneAt(step, vars, v);
    out.textContent = `${v}${unit}`;
    segs.forEach((seg, k) => { seg.style.flexGrow = String(Math.max(now.shares[k], 0.0001)); });
    keys.forEach((key, k) => { key.querySelector('b').textContent = `${Number.isInteger(now.parts[k]) ? '' : t.about}${fmt(now.parts[k])} ${step.parts[k].unit ?? ''}`; });
    // whole numbers, except right around zero: 「多 0.3 局」 or 「少 0.2 局」, not a 「多 0」 that hides which side it is on
    const whole = Math.round(now.headline);
    const head = turned(step.headline.label, step.headline.negLabel, whole === 0 && Math.abs(now.headline) >= 0.05 ? Number(now.headline.toFixed(1)) : whole);
    bigLabel.textContent = head.label;
    big.textContent = `${head.value}${step.headline.unit ?? ''}`;
    if (goals.includes(v)) hit.add(v);
    goal.mark(hit);
    clearTimeout(said);
    said = setTimeout(() => { live.textContent = `${bigLabel.textContent} ${big.textContent}`; }, 300);
    if (goals.includes(v) && hit.size === goals.length) done();
  };
  input.addEventListener('input', draw);
  stage.replaceChildren(
    h('label', { class: 'pl' }, h('span', { text: p.label }), out), input, goal,
    h('div', { class: 'lbar', 'aria-hidden': 'true' }, segs), h('p', { class: 'lleg' }, keys),
    h('p', { class: 'lhead2' }, bigLabel, big), live,
  );
  draw();
}

// The line under a slider that says where to drag it; each value is ticked once the reader has been there.
function goalLine(t, label, goals, unit) {
  const marks = goals.map((g) => h('span', { text: `${g}${unit}`.trim() }));
  const line = h('p', { class: 'lgoal' }, `${t.goalWord}${label} `, marks.flatMap((m, k) => (k ? [t.and, m] : [m])));
  line.mark = (hit) => { marks.forEach((m, k) => m.classList.toggle('hit', hit.has(goals[k]))); line.classList.toggle('hit', hit.size === goals.length); };
  return line;
}

// curve: one of the site's charts (figure.mjs) with one slider left free. The reader drags it to the value the step
// asks for and watches the lines and the readouts under them.
function curve({ stage, step, t, done, was }) {
  const spec = step.spec;
  const p = spec.params.find((x) => x.id === step.param);
  const unit = p.unit ?? '';
  const goals = goalsOf(step);
  const hit = new Set(was ? goals : []);
  const out = h('output');
  const input = h('input', { type: 'range', min: p.min, max: p.max, step: p.step ?? 1, value: was ? goals.at(-1) : p.value, 'aria-label': p.label });
  const chart = stage.querySelector('[data-chart]');
  const goal = goalLine(t, p.label, goals, unit);
  const reads = (spec.readouts ?? []).map((r, k, all) => h('span', { class: k === all.length - 1 ? 'hl' : null }, h('i'), ' ', h('b')));
  const live = h('p', { class: 'vh', 'aria-live': 'polite' });
  let said = 0;
  const draw = () => {
    const v = Number(input.value);
    const values = { [p.id]: v };
    out.textContent = `${v}${unit}`;
    chart.innerHTML = figureSvg(spec, { size: 'narrow', values });
    turnedReadouts(step, runDemo(spec, values).readouts).forEach((r, k) => { reads[k].querySelector('i').textContent = r.label; reads[k].querySelector('b').textContent = r.value; });
    if (goals.includes(v)) hit.add(v);
    goal.mark(hit);
    clearTimeout(said);
    said = setTimeout(() => { live.textContent = reads.map((r) => r.textContent).join('，'); }, 300);
    if (goals.includes(v) && hit.size === goals.length) done();
  };
  input.addEventListener('input', draw);
  stage.replaceChildren(h('label', { class: 'pl' }, h('span', { text: p.label }), out), input, goal, chart, h('p', { class: 'lreads' }, reads), live);
  draw();
}
