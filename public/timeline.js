// 「模型年谱」: turns the built list of bars (src/timeline.mjs) into the chart a reader can sort and filter, each bar a
// button that opens what became of the model under it. Layout and sorting are the pure functions of timeline.mjs.
import { T, pageLang } from './i18n.mjs';
import { SORTS, arrange, counts, legendHtml, rowHtml } from './timeline.mjs';
import { escape } from './quiz.mjs';

const root = document.querySelector('[data-timeline]');
const data = root && JSON.parse(document.getElementById('timeline-data')?.textContent ?? 'null');
if (root && data) {
  const lang = pageLang(document);
  const t = T[lang];
  const { items, lo, hi, disciplines, short, order } = data;
  const state = { sort: 'year', status: [], discipline: [], open: null };
  const rowsBox = root.querySelector('[data-tl-rows]');
  const controls = root.querySelector('[data-tl-controls]');
  const shown = root.querySelector('[data-tl-shown]');
  const byStatus = counts(items, 'status');
  const byDiscipline = counts(items, 'discipline');
  const present = order.filter((d) => byDiscipline[d]);

  const pressed = (on) => `aria-pressed="${on}"`;
  const toggle = (list, value) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  function drawControls() {
    root.querySelector('.tll').outerHTML = legendHtml(byStatus, { lang, live: true, pressed: state.status });
    controls.innerHTML = `<div class="tlo" role="group" aria-label="${t.timelineSort}">${SORTS.map((s) => `<button type="button" data-sort="${s}" ${pressed(state.sort === s)}>${t.timelineBy[s]}</button>`).join('')}</div>`
      + (present.length > 1 ? `<div class="tld" role="group" aria-label="${t.timelineDiscipline}">${present.map((d) => `<button type="button" data-d="${escape(d)}" ${pressed(state.discipline.includes(d))} title="${escape(disciplines[d])}">${escape(short[d] ?? d)}<b>${byDiscipline[d]}</b></button>`).join('')}</div>` : '');
    controls.hidden = false;
  }

  function drawRows() {
    const groups = arrange(items, { sort: state.sort, status: state.status, discipline: state.discipline, disciplines: order });
    const label = (key) => (state.sort === 'status' ? t.laterStatus[key] : disciplines[key] ?? key);
    const n = groups.reduce((sum, g) => sum + g.items.length, 0);
    rowsBox.innerHTML = n ? groups.map((g) => `${g.key ? `<h2 class="tgh"${state.sort === 'status' ? ` data-s="${escape(g.key)}"` : ''}>${escape(label(g.key))}<span>${g.items.length}</span></h2>` : ''}`
      + `<ol class="tlr">${g.items.map((item) => rowHtml(item, { lo, hi, lang, live: true, disciplines })).join('')}</ol>`).join('')
      : `<p class="empty">${t.timelineEmpty} <button type="button" class="clr" data-clear>${t.timelineClear}</button></p>`;
    shown.textContent = t.timelineShown(n, items.length);
    if (state.open && !open(state.open, false)) state.open = null;
  }

  // Opens one card's detail and closes the rest; returns false when that card is not shown.
  function open(id, focus = false) {
    let found = false;
    for (const button of rowsBox.querySelectorAll('.rb')) {
      const on = button.getAttribute('aria-controls') === `tl-${id}`;
      found ||= on;
      button.setAttribute('aria-expanded', String(on));
      button.closest('.tr').classList.toggle('on', on);
      document.getElementById(button.getAttribute('aria-controls')).hidden = !on;
      if (on && focus) button.focus();
    }
    return found;
  }

  root.addEventListener('click', (event) => {
    const target = event.target.closest('button');
    if (!target || !root.contains(target)) return;
    if (target.classList.contains('rb')) {
      const id = target.getAttribute('aria-controls').slice(3);
      state.open = state.open === id ? null : id;
      open(state.open ?? '');
      return;
    }
    if (target.dataset.sort) state.sort = target.dataset.sort;
    else if (target.dataset.s) state.status = toggle(state.status, target.dataset.s);
    else if (target.dataset.d) state.discipline = toggle(state.discipline, target.dataset.d);
    else if ('clear' in target.dataset) { state.status = []; state.discipline = []; }
    else return;
    const again = target.dataset.sort ? `[data-sort="${target.dataset.sort}"]` : target.dataset.s ? `[data-s="${target.dataset.s}"]` : target.dataset.d ? `[data-d="${target.dataset.d}"]` : null;
    drawControls();
    drawRows();
    // the pressed button was redrawn: keep the focus on its new copy
    if (again) root.querySelector(`button${again}`)?.focus();
    else root.querySelector('button[data-s]')?.focus();   // 「清除筛选」 is gone after clearing
  });

  // Up and down move between the bars, Home and End to the first and last; Escape closes the open detail.
  rowsBox.addEventListener('keydown', (event) => {
    const buttons = [...rowsBox.querySelectorAll('.rb')];
    const here = buttons.indexOf(document.activeElement);
    if (event.key === 'Escape' && state.open) {
      const id = state.open;
      state.open = null;
      open('');
      rowsBox.querySelector(`[aria-controls="tl-${CSS.escape(id)}"]`)?.focus();
      return;
    }
    if (here < 0) return;
    const to = { ArrowDown: here + 1, ArrowUp: here - 1, Home: 0, End: buttons.length - 1 }[event.key];
    if (to == null || !buttons[to]) return;
    event.preventDefault();
    buttons[to].focus();
  });

  root.classList.add('live');
  drawControls();
  drawRows();
}
