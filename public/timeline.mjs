// 「模型年谱」(/timeline): every card with a `later` field (docs/later.md) as one bar on a shared year axis. The layout
// is pure and shared by the build (the first paint, which works without scripts) and the browser (timeline.js: sorting,
// filters and the detail under a bar).
import { escape } from './quiz.mjs';
import { T, href } from './i18n.mjs';

export const STATUSES = ['holds', 'refined', 'disputed', 'superseded'];
export const SORTS = ['year', 'status', 'discipline'];

// The year axis. Most models were proposed between 1900 and today, a few in the 1800s, and a handful are ancient
// (Aristotle, Ockham). A linear axis from 350 BC would crush the last century, where nearly every bar and step lies,
// into its right-hand eighth; a log axis has no zero to count from and makes the gaps between dates unreadable. So the
// axis is piecewise linear: everything before 1800 shares a short stretch on the left (only the order of those years
// matters there, and the page shades it and says so), the 1800s get a little more, and 1900 to today takes the rest.
// Each stretch is linear, so within a stretch equal lengths are equal years; a stretch with no years in it is dropped
// and the others share its width.
export const EARLY = 1800;
export const MODERN = 1900;
const WEIGHT = { early: 0.14, middle: 0.16, modern: 0.7 };

// The years the axis spans: from the earliest birth (to the decade, once it is after 1800) to the later of the last
// step and `now`, rounded up to five years.
export function domain(items, now) {
  const born = items.map((i) => i.born);
  const ends = items.map((i) => end(i));
  let lo = born.length ? Math.min(...born) : now;
  if (lo >= EARLY) lo = Math.floor(lo / 10) * 10;
  let hi = Math.ceil(Math.max(now, ...ends) / 5) * 5;
  if (hi <= lo) hi = lo + 5;
  return { lo, hi };
}

// The stretches of the axis between lo and hi: [from, to, share of the width].
export function stretches(lo, hi) {
  const cuts = [[lo, Math.min(EARLY, hi), WEIGHT.early], [Math.max(lo, EARLY), Math.min(MODERN, hi), WEIGHT.middle], [Math.max(lo, MODERN), hi, WEIGHT.modern]]
    .filter(([a, b]) => b > a);
  const total = cuts.reduce((sum, [, , w]) => sum + w, 0);
  return cuts.map(([a, b, w]) => [a, b, w / total]);
}

// A year's place on the axis, 0 at lo and 1 at hi; years outside are clamped.
export function scale(lo, hi) {
  const parts = stretches(lo, hi);
  return (year) => {
    let at = 0;
    for (const [a, b, w] of parts) {
      if (year <= b) return Math.max(0, at + (Math.max(year, a) - a) / (b - a) * w);
      at += w;
    }
    return 1;
  };
}

// Where 1800 falls: the end of the shaded, squeezed stretch (0 when the axis starts after it).
export const earlyEnd = (lo, hi) => (lo < EARLY ? scale(lo, hi)(Math.min(EARLY, hi)) : 0);

// The labelled years. `major` ones are shown on phones too; `edge` is the first year of a squeezed axis.
export function ticks(lo, hi) {
  const x = scale(lo, hi);
  const out = [];
  if (lo < EARLY) out.push({ year: lo, at: 0, major: false, edge: true });
  if (lo < EARLY && hi > EARLY) out.push({ year: EARLY, at: x(EARLY), major: true });
  if (lo < 1850 && hi > 1850) out.push({ year: 1850, at: x(1850), major: false });
  const from = Math.max(lo, MODERN);
  const span = hi - from;
  const step = span > 80 ? 25 : span > 30 ? 10 : 5;
  for (let year = Math.ceil(from / step) * step; year <= hi; year += step) {
    out.push({ year, at: x(year), major: year % (step * 2) === 0 });
  }
  return out;
}

// A card's bar runs from its birth to its last step; with no steps it is a dot.
export const end = (item) => (item.steps.length ? item.steps[item.steps.length - 1].year : item.born);

const byYear = (a, b) => a.born - b.born || end(a) - end(b) || a.rank - b.rank;

// The rows to show: filtered by status and discipline (an empty set means all), sorted, and grouped when the sort is
// by status or discipline. `disciplines` is the site's order of disciplines. Returns [{key, items}]; a sort by year
// is one group with key null.
export function arrange(items, { sort = 'year', status = [], discipline = [], disciplines = [] } = {}) {
  const shown = items.filter((i) => (!status.length || status.includes(i.status)) && (!discipline.length || discipline.includes(i.discipline)))
    .sort(byYear);
  if (sort === 'year') return shown.length ? [{ key: null, items: shown }] : [];
  const keys = sort === 'status' ? STATUSES : [...disciplines, ...new Set(shown.map((i) => i.discipline).filter((d) => !disciplines.includes(d)))];
  const field = sort === 'status' ? 'status' : 'discipline';
  return keys.map((key) => ({ key, items: shown.filter((i) => i[field] === key) })).filter((g) => g.items.length);
}

// How many items have each value of `field`.
export function counts(items, field) {
  const out = {};
  for (const i of items) out[i[field]] = (out[i[field]] ?? 0) + 1;
  return out;
}

export const yearLabel = (year, lang = 'zh') => (year < 0 ? T[lang].yearBC(-year) : String(year));
const pct = (v) => `${(Math.round(v * 10000) / 100)}%`;

// The axis over the rows: decorative (aria-hidden); each row says its own years.
export function axisHtml(lo, hi, lang = 'zh') {
  const marks = ticks(lo, hi).map((t) => `<span class="tk${t.major ? ' mj' : ''}${t.edge ? ' ed' : ''}${t.at > 0.96 ? ' en' : ''}" style="left:${pct(t.at)}">${escape(yearLabel(t.year, lang))}</span>`).join('');
  return `<div class="tla" aria-hidden="true"><span class="nm"></span><span class="trk">${marks}</span></div>`;
}

// One card. Without scripts (`live` false) the row is a link to the card and shows its status and line for today;
// with them it is a button that opens the detail under it (timeline.js).
export function rowHtml(item, { lo, hi, lang = 'zh', live = false, disciplines = {} } = {}) {
  const t = T[lang];
  const x = scale(lo, hi);
  const last = end(item);
  const a = x(item.born);
  const b = x(last);
  const years = last === item.born ? yearLabel(item.born, lang) : `${yearLabel(item.born, lang)}–${yearLabel(last, lang)}`;
  const status = t.laterStatus[item.status];
  const link = href(lang, `/m/${escape(item.id)}`);
  // a dot is centred on its year but kept inside the track, so the first one does not hang over the edge
  const bar = b - a < 0.004 ? `<span class="bar dot" style="left:clamp(0px,calc(${pct(a)} - 5px),calc(100% - 10px))"></span>`
    : `<span class="bar" style="left:${pct(a)};width:${pct(b - a)}"></span>`;
  const track = `<span class="trk" aria-hidden="true">${bar}`
    + `${item.steps.map((s) => `<i style="left:${pct(x(s.year))}"></i>`).join('')}</span>`;
  const head = `<span class="nm">${escape(item.name)}</span><span class="yr">${escape(years)}</span>`;
  const id = `tl-${escape(item.id)}`;
  if (!live) {
    return `<li class="tr" data-s="${escape(item.status)}"><a class="rb" href="${link}">${head}${track}</a>`
      + `<p class="dt"><span class="tag">${escape(status)}</span> ${item.now}</p></li>`;
  }
  const steps = [`<li><b>${escape(yearLabel(item.born, lang))}</b>${t.laterBorn}</li>`, ...item.steps.map((s) => `<li><b>${escape(yearLabel(s.year, lang))}</b>${escape(s.who)}</li>`)];
  return `<li class="tr" data-s="${escape(item.status)}"><button class="rb" type="button" aria-expanded="false" aria-controls="${id}">${head}<span class="vh">${escape(status)}</span>${track}</button>`
    + `<div class="dt" id="${id}" hidden><p class="dh"><span class="tag">${escape(status)}</span><span class="dd">${escape(disciplines[item.discipline] ?? '')}</span></p>`
    + `<p class="nw">${item.now}</p><ol class="ys">${steps.join('')}</ol><a class="go" href="${link}">${t.timelineRead} →</a></div></li>`;
}

// The colours, with how many cards each has. Without scripts a legend; with them the status filter.
export function legendHtml(tally, { lang = 'zh', live = false, pressed = [] } = {}) {
  const t = T[lang];
  const one = (s) => `<i class="sw" aria-hidden="true"></i>${escape(t.laterStatus[s])}<b>${tally[s] ?? 0}</b>`;
  if (!live) return `<ul class="tll">${STATUSES.map((s) => `<li data-s="${s}">${one(s)}</li>`).join('')}</ul>`;
  return `<div class="tll" role="group" aria-label="${t.timelineStatus}">${STATUSES.map((s) => `<button type="button" data-s="${s}" aria-pressed="${pressed.includes(s)}"${tally[s] ? '' : ' disabled'}>${one(s)}</button>`).join('')}</div>`;
}
