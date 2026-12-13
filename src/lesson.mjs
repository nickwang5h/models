// 一步步学 (docs/lessons.md): one card taught as a handful of short steps, each with one idea and one thing to do.
// lessons/<id>.json holds the steps; this renders /learn/<id> as an article that reads without scripts (every answer
// is on the page, folded where the reader should guess first), and public/lesson.js turns it into one step at a time.
import { escape } from '../public/quiz.mjs';
import { T, href } from '../public/i18n.mjs';
import { DOT_TONES, KINDS, curveSpec, dotGroups, goalsOf, show, tuneAt, turned, turnedReadouts, value, verdict } from '../public/lesson.mjs';
import { figureProblems, figureSvg, runDemo } from '../public/figure.mjs';
import { markdown } from './render.mjs';
import { reportUrl, shell } from './shell.mjs';

export const WORDS = {
  zh: {
    name: '一步步学', step: (n) => `第 ${n} 步`, of: (n) => `共 ${n} 步`, steps: (n) => `${n} 步`, doIt: '动手', answer: '看答案', answerIs: '答案',
    done: '学完了', ask: '遇事时，拿这几句问自己', back: (name) => `读「${name}」整张卡`, backNote: '出处、边界、别处的例子，还有几道题', again: '再学一遍',
    title: (name) => `${name} · 一步步学 · 思维模型`, description: (name, n) => `${n} 步学会${name}：每一步一个意思，动一下手。`, outline: '这一课的步骤',
    cardLink: '一步步学', cardNote: (n) => `${n} 步，每步动一下手`, about: '约 ', stop: '。',
    listTitle: '一步步学 · 思维模型', listDescription: (n) => `${n} 张卡拆成了一步步的小课：每一步一个意思，动一下手。`, listLead: (n) => `${n} 张卡有课。一课八步上下，每步一个意思，动一下手；学到哪一步记在这台设备上。`, listSteps: (n) => `${n} 步`,
  },
  en: {
    name: 'Step by step', step: (n) => `Step ${n}`, of: (n) => `of ${n}`, steps: (n) => `${n} steps`, doIt: 'Try it', answer: 'Show the answer', answerIs: 'Answer',
    done: 'Done', ask: 'Questions to ask yourself', back: (name) => `Read the whole card: ${name}`, backNote: 'origin, limits, examples and more questions', again: 'Start over',
    title: (name) => `${name} · Step by step · Mental Models`, description: (name, n) => `${name} in ${n} short steps, each with one idea and one thing to do.`, outline: 'Steps of this lesson',
    cardLink: 'Step by step', cardNote: (n) => `${n} steps, one thing to do in each`, about: 'about ', stop: '. ',
    listTitle: 'Step by step · Mental Models', listDescription: (n) => `${n} cards taught as short lessons: one idea and one thing to do in each step.`, listLead: (n) => `${n} cards have a lesson of about eight steps, each with one idea and one thing to do. Your place is kept on this device.`, listSteps: (n) => `${n} steps`,
  },
};

const filled = (v) => typeof v === 'string' && v.trim() !== '';
const finite = (f) => { try { return Number.isFinite(f()); } catch { return false; } };

// A choose step's items: its own, or one of the card's questions (`question` is its index) with every option's feedback.
export function itemsOf(step, card) {
  if (Number.isInteger(step.question)) {
    const q = card.use.questions[step.question];
    return q ? [{ prompt: `${q.stem}\n\n**${q.question}**`, options: q.options, long: true }] : [];
  }
  return step.items ?? [];
}
const revealOf = (step, card) => (Number.isInteger(step.question) ? card.use.questions[step.question]?.explain : step.reveal);

// The lesson format (docs/lessons.md), checked by the build and by test/lesson.test.mjs.
// English titles and labels run longer than Chinese ones, so `lang` sets the limits.
export function lessonProblems(lesson, card, lang = 'zh') {
  const out = [];
  const [titleMax, nodeMax, edgeMax] = lang === 'en' ? [44, 18, 12] : [16, 8, 6];
  if (lesson.id !== card?.id) return [`lesson ${lesson.id}：没有这张卡`];
  const steps = lesson.steps ?? [];
  const vars = lesson.vars ?? {};
  if (steps.length < 6 || steps.length > 9) out.push('要 6–9 步');
  steps.forEach((step, n) => {
    const at = `第 ${n + 1} 步`;
    const bad = (text) => out.push(`${at}：${text}`);
    if (!KINDS.includes(step.kind)) { bad(`kind 要是 ${KINDS.join('、')} 之一`); return; }
    if (!filled(step.title) || step.title.length > titleMax) bad(`title 要有，最多 ${titleMax} 个字`);
    for (const key of ['text', 'ask']) if (!filled(step[key])) bad(`缺 ${key}`);
    if (!filled(revealOf(step, card)) && step.kind !== 'frames' && step.kind !== 'loop') bad('缺 reveal');
    if (step.kind === 'choose' || step.kind === 'fill' || step.kind === 'matrix') {
      const items = itemsOf(step, card);
      if (!items.length || items.length > (step.kind === 'fill' ? 4 : 3)) bad('要 1–3 个 items（fill 最多 4 个），或用 question 指向卡上的一道题');
      items.forEach((item, k) => {
        const options = item.options ?? [];
        if (options.length < 2 || options.length > 4 || options.filter((o) => o.correct === true).length !== 1) bad(`第 ${k + 1} 个 item 要 2–4 个选项、恰好一个正确`);
        if (options.some((o) => !filled(o.text) || !filled(o.feedback))) bad(`第 ${k + 1} 个 item 有选项缺 text 或 feedback`);
      });
      if (step.kind === 'fill') {
        const { cols = [], rows = [] } = step.table ?? {};
        if (cols.length < 2 || cols.length > 4 || !rows.length || rows.length > 5 || rows.some((r) => !filled(r.label) || r.cells?.length !== cols.length)) bad('table 要 2–4 列、1–5 行，每行一个 label 和每列一格');
        else if (items.some((item) => !Array.isArray(item.cell) || rows[item.cell[0]]?.cells[item.cell[1]] !== '?')) bad('每个 item 的 cell 要指向表里一个写着 ? 的格子（[行, 列]）');
        else if (rows.flatMap((r) => r.cells).filter((c) => c === '?').length !== items.length) bad('表里的 ? 要和 items 一样多');
      }
      if (step.kind === 'matrix') {
        const { rows = [], cols = [], cells = [], players = [] } = step;
        const sized = (list) => list.length >= 2 && list.length <= 3 && list.every(filled);
        if (!sized(rows) || !sized(cols) || players.length !== 2 || !players.every(filled)) bad('要 players（两个人）、rows 和 cols（各 2–3 个选择）');
        else if (cells.length !== rows.length || cells.some((row) => row?.length !== cols.length || row.some((c) => c?.length !== 2 || c.some((v) => !Number.isFinite(v) && !filled(v))))) bad('cells 要每行每列一格，每格两个数：[横排那个人得的, 竖排那个人得的]');
        else if (items.some((item) => (item.mark ?? []).some((m) => cells[m?.[0]]?.[m?.[1]] === undefined))) bad('item 的 mark 要是格子的 [行, 列]');
      }
      if (step.dots) {
        const groups = step.dots.groups ?? [];
        if (!groups.length || groups.some((g) => !Number.isInteger(g.n) || g.n < 1 || !DOT_TONES.includes(g.tone) || !filled(g.label))) bad('dots.groups 每组要 n、tone 和 label');
        else if (groups.reduce((a, g) => a + g.n, 0) % step.dots.cols) bad('dots 的总数要是 cols 的整数倍');
      }
    }
    if (step.kind === 'predict') {
      const { min, max } = step;
      if (![min, max, step.start].every(Number.isFinite) || min >= max || step.start < min || step.start > max) bad('min、max、start 要是数，start 在两者之间');
      else if (!finite(() => value(step.answer, vars)) || value(step.answer, vars) < min || value(step.answer, vars) > max) bad('answer 要算得出，并落在 min 和 max 之间');
      else if (verdict(step.start, value(step.answer, vars), step.tolerance) === 'close') bad('start 不能落在答案的 tolerance 以内，不然不拖也算猜得近');
      for (const key of ['label', 'high', 'low']) if (!filled(step[key])) bad(`缺 ${key}`);
    }
    if (step.kind === 'frames') {
      const groups = step.groups ?? [];
      const frames = step.frames ?? [];
      const total = groups.reduce((a, b) => a + b, 0);
      if (!groups.length || groups.some((g) => !Number.isInteger(g) || g < 1) || total > 1000) bad('groups 要是正整数，合计不超过 1000');
      else if (!Number.isInteger(step.cols) || total % step.cols) bad('groups 的合计要是 cols 的整数倍');
      if (frames.length < 2 || frames.length > 6) bad('frames 要 2–6 帧');
      frames.forEach((f, k) => {
        if (!filled(f.caption)) bad(`第 ${k + 1} 帧缺 caption`);
        if (f.show?.length !== groups.length || f.show.some((t) => !DOT_TONES.includes(t))) bad(`第 ${k + 1} 帧的 show 要给每组一个色：${DOT_TONES.join('、')}`);
        if ((f.legend ?? []).some((l) => !DOT_TONES.includes(l.tone) || !filled(l.text))) bad(`第 ${k + 1} 帧的 legend 每条要 tone 和 text`);
      });
    }
    if (step.kind === 'loop') {
      const nodes = step.nodes ?? [];
      const frames = step.frames ?? [];
      if (nodes.length < 3 || nodes.length > 5 || nodes.some((x) => !filled(x.label) || x.label.length > nodeMax)) bad(`nodes 要 3–5 个，各有 label（最多 ${nodeMax} 个字）`);
      else if ((step.edges ?? []).length !== nodes.length || step.edges.some((e) => !filled(e.label) || e.label.length > edgeMax)) bad('edges 要和 nodes 一样多（第 k 条从第 k 个 node 指向下一个，最后一条绕回第一个），各有 label（最多 6 个字）');
      if (frames.length < 3 || frames.length > 8) bad('frames 要 3–8 帧');
      frames.forEach((f, k) => { if (!filled(f.caption) || !Number.isInteger(f.at) || !nodes[f.at]) bad(`第 ${k + 1} 帧要 caption 和 at（走到第几个 node，从 0 数）`); });
    }
    if (step.kind === 'tune') {
      const p = step.param ?? {};
      if (!/^[a-z]$/i.test(p.id ?? '') || !(p.id in vars)) bad('param.id 要是 vars 里的一个字母');
      else if (![p.min, p.max, p.step].every(Number.isFinite) || p.min >= p.max || vars[p.id] < p.min || vars[p.id] > p.max) bad('param 要有 min、max、step，vars 里的初值在范围内');
      else {
        if (!filled(p.label)) bad('param 缺 label');
        if ((step.parts ?? []).length !== 2 || step.parts.some((x) => !filled(x.label) || !DOT_TONES.includes(x.tone))) bad('parts 要恰好两段，各有 label 和 tone');
        else if (!filled(step.headline?.label) || ('negLabel' in step.headline && !filled(step.headline.negLabel))) bad('缺 headline.label（negLabel 写了就不能空）');
        else for (const v of [p.min, p.max, vars[p.id], ...goalsOf(step), ...(step.table ?? [])]) {
          if (!finite(() => tuneAt(step, vars, v).headline) || tuneAt(step, vars, v).parts.some((x) => !Number.isFinite(x) || x < 0)) bad(`滑块在 ${v} 时算不出数`);
        }
        if (!goalsOf(step).length || goalsOf(step).some((g) => !Number.isFinite(g) || g < p.min || g > p.max || g === vars[p.id] || (g - p.min) % p.step)) bad('goal 要是滑块拖得到的值（一个，或一组都要拖到的），且不是初值');
      }
    }
    if (step.kind === 'curve') {
      const spec = curveSpec(step, card);
      const p = spec?.params.find((x) => x.id === step.param);
      if (!spec) bad('figure 要是一张 demo 图（docs/figures.md），或写 "card" 用卡片自己的图');
      else if (figureProblems(spec).length) bad(`图不合格：${figureProblems(spec)[0]}`);
      else if (!p) bad('param 要是图里一个滑块的 id');
      else if (Object.entries(step.negative ?? {}).some(([k, v]) => !(spec.readouts ?? []).some((r) => r.label === k) || !filled(v))) bad('negative 的键要是图里 readout 的 label，值是它为负时的说法');
      else if (!goalsOf(step).length || goalsOf(step).some((g) => !Number.isFinite(g) || g < p.min || g > p.max || g === p.value || (g - p.min) % (p.step ?? 1))) bad('goal 要是滑块拖得到的值，且不是初值');
    }
  });
  const last = steps.at(-1);
  if (last && !(last.kind === 'choose' && Number.isInteger(last.question) && card.use.questions[last.question])) out.push('最后一步要是卡上的一道题（kind: choose，question: 题号）');
  return out.map((p) => `lesson ${lesson.id}：${p}`);
}

const md0 = (text) => markdown(text, { inline: true });

// Dots in rows of `cols`, one per unit, coloured by group: groups are counts, tones one per group.
export function dotsSvg(groups, tones, cols, label = '') {
  const of = dotGroups(groups);
  const rows = Math.ceil(of.length / cols);
  const r = cols > 30 ? 3.9 : 3.6;
  return `<svg class="ldots" viewBox="0 0 ${cols * 10} ${rows * 10}" role="img" aria-label="${escape(label)}">`
    + of.map((g, n) => `<circle cx="${(n % cols) * 10 + 5}" cy="${Math.floor(n / cols) * 10 + 5}" r="${r}" class="d-${tones[g]}"/>`).join('') + '</svg>';
}
const legend = (items) => `<p class="lleg">${items.map((l) => `<span><i class="d-${l.tone}"></i>${escape(l.text)}</span>`).join('')}</p>`;

function chooseHtml(step, card, t) {
  const items = itemsOf(step, card);
  const dots = step.dots ? `<div class="lpic">${dotsSvg(step.dots.groups.map((g) => g.n), step.dots.groups.map((g) => g.tone), step.dots.cols, step.dots.groups.map((g) => g.label).join('，'))}${legend(step.dots.groups.map((g) => ({ tone: g.tone, text: g.label })))}</div>` : '';
  const table = step.table ? `<table class="ltab lfill" data-table><thead><tr><td></td>${step.table.cols.map((c) => `<th scope="col">${escape(c)}</th>`).join('')}</tr></thead><tbody>${step.table.rows.map((row, r) => `<tr><th scope="row">${escape(row.label)}</th>${row.cells.map((cell, c) => `<td data-cell="${r}-${c}"${cell === '?' ? ' class="blank"' : ''}>${escape(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '';
  const matrix = step.kind === 'matrix' ? `<table class="lmx" data-matrix><thead><tr><td>${escape(step.players[0])} ↓　${escape(step.players[1])} →</td>${step.cols.map((c) => `<th scope="col">${escape(c)}</th>`).join('')}</tr></thead><tbody>${step.rows.map((row, r) => `<tr><th scope="row">${escape(row)}</th>${step.cells[r].map((cell, c) => `<td data-cell="${r}-${c}">${cell.map((v, k) => `<span class="p${k}">${escape(step.players[k])} <b>${escape(String(v))}</b>${/^[A-Za-z]/.test(step.unit ?? '') ? ' ' : ''}${escape(step.unit ?? '')}</span>`).join('')}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '';
  const short = (item) => !item.long && item.options.every((o) => o.text.length <= 6);
  const stage = dots + table + matrix + items.map((item, k) => `<div class="lq" data-item="${k}"${item.cell ? ` data-cell="${item.cell.join('-')}"` : ''}${item.mark?.length ? ` data-mark="${item.mark.map((m) => m.join('-')).join(' ')}"` : ''}>${item.prompt ? `<div class="lqp">${markdown(item.prompt)}</div>` : ''}
<ol class="opts${short(item) ? ' short' : ''}">${item.options.map((o, n) => `<li class="li"><div class="opt" data-ok="${o.correct ? 1 : 0}"><span class="k">${'ABCD'[n]}</span><span>${md0(o.text)}</span><span class="st"></span></div><p class="fb" hidden>${md0(o.feedback)}</p></li>`).join('')}</ol>
<p class="lfb" data-fb role="status" hidden></p></div>`).join('\n');
  const answers = items.map((item) => { const o = item.options.find((x) => x.correct); return `<p class="lans"><b>${t.answerIs}</b>${md0(o.text)}${/[。.！？!?]$/.test(o.text) ? (t.stop === '。' ? '' : ' ') : t.stop}${md0(o.feedback)}</p>`; }).join('');
  return { stage, reveal: `<details class="lreveal" data-reveal><summary>${t.answer}</summary>${answers}${markdown(revealOf(step, card))}</details>` };
}

function predictHtml(step, vars, t) {
  const answer = value(step.answer, vars);
  return { stage: '', reveal: `<details class="lreveal" data-reveal><summary>${t.answer}</summary><p class="lans"><b>${t.answerIs}</b>${t.about}${show(answer)}${escape(step.unit ?? '')}</p>${markdown(step.reveal)}</details>` };
}

function framesHtml(step) {
  const poster = step.frames[Math.max(0, step.frames.length - 2)];
  return {
    stage: `${dotsSvg(step.groups, poster.show, step.cols, poster.caption)}${legend(poster.legend ?? [])}<ol class="lcaps">${step.frames.map((f) => `<li>${md0(f.caption)}</li>`).join('')}</ol>`,
    reveal: '',
  };
}

// A loop of nodes with an arrow from each to the next; the reader walks it node by node (public/lesson.js).
export function loopSvg(step) {
  const n = step.nodes.length;
  const [cx, cy, R, hw, hh] = [170, 128, 88, 52, 17];
  const at = (k) => { const a = -Math.PI / 2 + (k * 2 * Math.PI) / n; return [cx + R * 1.25 * Math.cos(a), cy + R * Math.sin(a)]; };
  const f = (v) => Math.round(v * 10) / 10;
  const edges = step.edges.map((edge, k) => {
    const [x1, y1] = at(k);
    const [x2, y2] = at((k + 1) % n);
    const len = Math.hypot(x2 - x1, y2 - y1);
    const [ux, uy] = [(x2 - x1) / len, (y2 - y1) / len];
    const cut = Math.min(hw / Math.abs(ux || 1e-9), hh / Math.abs(uy || 1e-9)) + 5;
    const [ax, ay, bx, by] = [x1 + ux * cut, y1 + uy * cut, x2 - ux * cut, y2 - uy * cut];
    const [mx, my] = [(ax + bx) / 2, (ay + by) / 2];
    const out = Math.hypot(mx - cx, my - cy) || 1;
    const [lx, ly] = [mx + ((mx - cx) / out) * 15, my + ((my - cy) / out) * 15];
    const head = `${f(bx)},${f(by)} ${f(bx - ux * 9 - uy * 4.5)},${f(by - uy * 9 + ux * 4.5)} ${f(bx - ux * 9 + uy * 4.5)},${f(by - uy * 9 - ux * 4.5)}`;
    return `<g class="le${edge.tone === 'warn' ? ' warn' : ''}" data-e="${k}"><line x1="${f(ax)}" y1="${f(ay)}" x2="${f(bx - ux * 6)}" y2="${f(by - uy * 6)}"/><polygon points="${head}"/><text x="${f(lx)}" y="${f(ly + 4)}" text-anchor="${lx > cx + 12 ? 'start' : lx < cx - 12 ? 'end' : 'middle'}">${escape(edge.label)}</text></g>`;
  }).join('');
  const nodes = step.nodes.map((node, k) => { const [x, y] = at(k); return `<g class="ln" data-n="${k}"><rect x="${f(x - hw)}" y="${f(y - hh)}" width="${hw * 2}" height="${hh * 2}" rx="8"/><text x="${f(x)}" y="${f(y + 4.5)}" text-anchor="middle">${escape(node.label)}</text></g>`; }).join('');
  const centre = filled(step.center) ? `<text class="lc" x="${cx}" y="${cy + 5}" text-anchor="middle">${escape(step.center)}</text>` : '';
  return `<svg class="lloop" viewBox="0 0 340 256" role="img" aria-label="${escape(step.nodes.map((x, k) => `${x.label}（${step.edges[k].label}）`).join(' → '))}">${edges}${nodes}${centre}</svg>`;
}
function loopHtml(step) {
  return { stage: `${loopSvg(step)}<ol class="lcaps">${step.frames.map((fr) => `<li><b>${escape(step.nodes[fr.at].label)}</b>　${md0(fr.caption)}</li>`).join('')}</ol>`, reveal: step.reveal ? `<div class="lreveal" data-reveal>${markdown(step.reveal)}</div>` : '' };
}

function tuneHtml(step, vars) {
  const p = step.param;
  const unit = (x) => escape(x.unit ?? '');
  const head = (v) => { const now = turned('', step.headline.negLabel, Math.round(v)); return `${now.neg ? `${escape(now.label)} ` : ''}${now.value}${unit(step.headline)}`; };
  const rows = (step.table ?? [p.min, vars[p.id], p.max]).map((v) => {
    const at = tuneAt(step, vars, v);
    return `<tr><th scope="row">${show(v)}${unit(p)}</th>${at.parts.map((x, k) => `<td>${Math.round(x)}${unit(step.parts[k])}</td>`).join('')}<td class="hl">${head(at.headline)}</td></tr>`;
  }).join('');
  return {
    stage: `<table class="ltab"><thead><tr><th scope="col">${escape(p.label)}</th>${step.parts.map((x) => `<th scope="col">${escape(x.label)}</th>`).join('')}<th scope="col">${escape(step.headline.label)}</th></tr></thead><tbody>${rows}</tbody></table>`,
    reveal: `<div class="lreveal" data-reveal>${markdown(step.reveal)}</div>`,
  };
}

// The lesson draws the phone-sized chart at every width: its stage is a column, never the full page.
const curveFigure = (spec, values) => figureSvg(spec, { size: 'narrow', values });
function curveHtml(step, card) {
  const spec = curveSpec(step, card);
  const p = spec.params.find((x) => x.id === step.param);
  const unit = escape(p.unit ?? '');
  const rows = (step.table ?? [p.value, ...goalsOf(step)]).map((v) => `<tr><th scope="row">${show(v)}${unit}</th>${turnedReadouts(step, runDemo(spec, { [p.id]: v }).readouts).map((r, k, all) => `<td${k === all.length - 1 ? ' class="hl"' : ''}>${r.neg ? `${escape(r.label)} ` : ''}${escape(r.value)}</td>`).join('')}</tr>`).join('');
  return {
    stage: `<div class="lchart" data-chart>${curveFigure(spec, { [p.id]: goalsOf(step).at(-1) })}</div>`
      + (!(spec.readouts ?? []).length ? '' : `<table class="ltab"><thead><tr><th scope="col">${escape(p.label)}</th>${spec.readouts.map((r) => `<th scope="col">${escape(r.label)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`),
    reveal: `<div class="lreveal" data-reveal>${markdown(step.reveal)}</div>`,
  };
}

// /learn: every lesson, in the cards' own order. Without scripts it is a plain list; public/lessons.js adds how far the
// reader has got in each (lesson.mjs keeps that in this browser).
export function lessonsPage(lessons, cards, { index, lang = 'zh' }) {
  const w = WORDS[lang];
  const at = (path) => href(lang, path);
  const ids = index.cards.map((e) => e.id).filter((id) => lessons[id]);
  const subject = Object.fromEntries(index.disciplines.map((d) => [d.id, d.title]));
  const body = `<div class="learn lindex wrap">
<header class="lhead"><h1>${w.name}</h1><p class="one">${w.listLead(ids.length)}</p></header>
<ol class="llist">${ids.map((id) => { const card = cards[id]; const n = lessons[id].steps.length; return `<li><a href="${at(`/learn/${escape(id)}`)}" data-lesson-id="${escape(id)}" data-steps="${n}"><span class="ld0">${escape(subject[card.discipline] ?? '')}</span><b>${escape(card.name)}</b><span class="lo">${escape(card.one_line)}</span><span class="lp" data-progress>${w.listSteps(n)}</span></a></li>`; }).join('\n')}</ol>
</div>`;
  return shell({ title: w.listTitle, description: w.listDescription(ids.length), body, total: index.cards.length, script: '<script type="module" src="/lessons.js"></script>', tab: null, lang, path: '/learn', image: 'learn', imageAlt: w.listTitle });
}

// What a card page needs to link to its lesson.
export const lessonLink = (lesson) => ({ steps: lesson.steps.length });

// `both` says the lesson exists in the other language too, so the page names its other half; otherwise it stands alone.
export function lessonPage(lesson, card, { index, lang = 'zh', both = false }) {
  const t = T[lang];
  const w = WORDS[lang];
  const at = (path) => href(lang, path);
  const discipline = index.disciplines.find((d) => d.id === card.discipline);
  const vars = lesson.vars ?? {};
  const total = lesson.steps.length;
  const steps = lesson.steps.map((step, n) => {
    const { stage, reveal } = step.kind === 'choose' || step.kind === 'fill' || step.kind === 'matrix' ? chooseHtml(step, card, w) : step.kind === 'loop' ? loopHtml(step) : step.kind === 'predict' ? predictHtml(step, vars, w) : step.kind === 'frames' ? framesHtml(step) : step.kind === 'curve' ? curveHtml(step, card) : tuneHtml(step, vars);
    return `<section class="lstep" id="s${n + 1}" data-kind="${step.kind}" aria-labelledby="s${n + 1}-h">
<div class="lt"><p class="lno">${w.step(n + 1)}<span>${w.of(total)}</span></p>
<h2 id="s${n + 1}-h" tabindex="-1">${md0(step.title)}</h2>
<div class="ltx">${markdown(step.text)}</div>
<p class="lask" data-ask hidden><span>${w.doIt}</span>${md0(step.ask)}</p></div>
<div class="ld"><div class="lstage" data-stage>${stage}</div>
${reveal}</div>
</section>`;
  });
  const body = `<div class="learn wrap" data-lesson="${escape(lesson.id)}">
<p class="crumbs"><a href="${at('/')}">${t.site}</a><span class="sep">/</span><a href="${at(`/d/${escape(discipline.id)}`)}">${escape(discipline.title)}</a><span class="sep">/</span><a href="${at(`/m/${escape(card.id)}`)}">${escape(card.name)}</a></p>
<header class="lhead"><p class="lkick"><a href="${at('/learn')}">${w.name}</a><span>${w.steps(total)}</span></p><h1>${escape(card.name)}</h1><p class="one">${escape(card.one_line)}</p></header>
<nav class="lrail" aria-label="${w.outline}"><ol>${lesson.steps.map((s, n) => `<li><a href="#s${n + 1}" data-to="${n}"><i>${n + 1}</i><span>${md0(s.title)}</span></a></li>`).join('')}</ol></nav>
<div class="lbody">
${steps.join('\n')}
<section class="lend" id="done" aria-labelledby="done-h"><p class="lno">${w.done}</p><h2 id="done-h" tabindex="-1">${w.ask}</h2>
<ol class="ask">${card.use.ask.map((a) => `<li><span>${md0(a)}</span></li>`).join('')}</ol>
<p class="lout"><a class="lcard" href="${at(`/m/${escape(card.id)}`)}"><b>${escape(w.back(card.name))}</b><span>${w.backNote}</span></a><button class="lagain" type="button" data-again hidden>${w.again}</button></p></section>
</div>
<div class="lnav" data-nav hidden><span class="prog" aria-hidden="true"><i></i></span>
<button class="pv" type="button" data-prev><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span></span></button>
<span class="lcount" data-count></span>
<button class="nx" type="button" data-next><span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div>
</div>
<script type="application/json" id="lesson">${JSON.stringify({ id: lesson.id, vars, steps: lesson.steps.map((s) => ({ ...s, text: undefined, reveal: undefined, items: undefined, dots: undefined, table: undefined, cells: undefined, rows: undefined, cols: undefined, players: undefined, edges: undefined, figure: undefined, spec: s.kind === 'curve' ? curveSpec(s, card) : undefined })) }).replace(/</g, '\\u003c')}</script>`;
  const math = /\$/.test(JSON.stringify(lesson));
  // Until lesson.js has taken over (or 4s pass), the first step stands alone; without scripts the class is never set
  // and the page is the whole article.
  const head = `<script>document.documentElement.classList.add('lsjs'); setTimeout(function () { if (!window.lessonOn) document.documentElement.classList.remove('lsjs'); }, 4000);</script>
<link rel="modulepreload" href="/lesson.js"><link rel="modulepreload" href="/lesson.mjs"><link rel="modulepreload" href="/figure.mjs">
`;
  return shell({ title: w.title(card.name), description: w.description(card.name, total), body, total: index.cards.length, math, script: '<script type="module" src="/lesson.js"></script>', report: reportUrl(card.id), tab: null, head, lang, image: `learn/${card.id}`, imageAlt: w.title(card.name), ...(both ? { path: `/learn/${card.id}` } : { path: `/m/${card.id}`, own: href(lang, `/learn/${card.id}`) }) });
}
