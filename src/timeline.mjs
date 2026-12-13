// 「模型年谱」/timeline and /en/timeline: every card that has a `later` field (docs/later.md) as one bar on a shared year
// axis. The first paint is the whole chart ordered by year, each row a link to its card with its status and line for
// today, so the page reads without scripts; /timeline.js turns it into the sortable, filterable chart.
import { escape } from '../public/quiz.mjs';
import { T } from '../public/i18n.mjs';
import { axisHtml, arrange, counts, domain, earlyEnd, legendHtml, rowHtml } from '../public/timeline.mjs';
import { markdown } from './render.mjs';
import { shell } from './shell.mjs';

const THIS_YEAR = new Date().getUTCFullYear();

// What the page and the browser need of each card with `later`, in rank order.
export function timelineItems(index, cards) {
  return [...index.cards].sort((a, b) => a.rank - b.rank).filter((e) => cards[e.id]?.later).map((e) => {
    const card = cards[e.id];
    const { born, status, now } = card.later;
    const steps = card.later.steps ?? [];
    return { id: e.id, name: card.name, discipline: card.discipline, rank: e.rank, status, born, now: markdown(now, { inline: true }), steps: steps.map((s) => ({ year: s.year, who: s.who })) };
  });
}

export function timelinePage(index, cards, { lang = 'zh', now = THIS_YEAR } = {}) {
  const t = T[lang];
  const items = timelineItems(index, cards);
  const total = index.cards.length;
  const { lo, hi } = domain(items, now);
  const early = earlyEnd(lo, hi);
  const disciplines = Object.fromEntries(index.disciplines.map((d) => [d.id, d.title]));
  const short = Object.fromEntries(index.disciplines.map((d) => [d.id, d.short]));
  const rows = (arrange(items)[0]?.items ?? []).map((item) => rowHtml(item, { lo, hi, lang, disciplines })).join('\n');
  const chart = items.length ? `${legendHtml(counts(items, 'status'), { lang })}
<div class="tlc" data-tl-controls hidden></div>
<p class="tls" data-tl-shown role="status" aria-live="polite"></p>
<div class="tlb" style="--c:${(Math.round(early * 10000) / 100)}%">
${axisHtml(lo, hi, lang)}
<div data-tl-rows><ol class="tlr">
${rows}
</ol></div>
</div>
<script type="application/json" id="timeline-data">${JSON.stringify({ items, lo, hi, disciplines, short, order: index.disciplines.map((d) => d.id) }).replace(/</g, '\\u003c')}</script>`
    : '';
  const body = `<section class="tlp wrap" data-timeline>
<h1>${t.timeline}</h1>
<p class="one">${t.timelineIntro}</p>
<p class="tln">${escape(t.timelineDone(items.length, total))}${items.length && early ? `${lang === 'en' ? ' ' : ''}${t.timelineEarly}` : ''}</p>
${chart}
</section>`;
  return shell({ title: t.timelineTitle, description: t.timelineDescription, body, total, tab: 'timeline', lang, path: '/timeline', image: 'timeline', imageAlt: t.timelineTitle,
    math: items.some((item) => /\$/.test(cards[item.id].later.now)),
    script: items.length ? '<script type="module" src="/timeline.js"></script>' : '' });
}
