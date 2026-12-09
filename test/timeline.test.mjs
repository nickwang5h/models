// 「模型年谱」/timeline: the year axis, sorting and filtering (public/timeline.mjs), and the page (src/timeline.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EARLY, MODERN, STATUSES, arrange, counts, domain, earlyEnd, end, legendHtml, rowHtml, scale, stretches, ticks } from '../public/timeline.mjs';
import { timelineItems, timelinePage } from '../src/timeline.mjs';

// Six cards with `later`, one of each kind of bar: ancient, the 1800s, a dot, several steps, every status.
const step = (year, who = '某人') => ({ year, who, text: '改变了什么。', src: `Someone ${year}` });
const LATER = {
  'first-principles': { born: -350, status: 'holds', now: '从最基本的事实推起，今天照样这样用。', steps: [] },
  'occams-razor': { born: 1323, status: 'refined', now: '能用简单的解释就别用复杂的，但简单要能量化。', steps: [step(1978, '里萨宁')] },
  'natural-selection': { born: 1859, status: 'holds', now: '演化的主要机制，今天照样成立。', steps: [step(1937, '杜布赞斯基')] },
  'repeated-games': { born: 1984, status: 'refined', now: '先合作，对方怎样你就怎样，但给失手留余地。', steps: [step(1992, '诺瓦克、西格蒙德'), step(1993, '诺瓦克、西格蒙德')] },
  hormesis: { born: 1888, status: 'disputed', now: '小剂量有益在一些场合成立，推到辐射和毒物上仍有争议。', steps: [step(2003, '卡拉布雷塞')] },
  'limits-to-growth': { born: 1972, status: 'superseded', now: '今天的资源模型考虑了价格和技术，原版主要拿来讲历史。', steps: [step(2008, '特纳'), step(2014, '特纳')] },
};
const DISCIPLINES = [
  { id: 'thinking', title: '思维方法', short: '思维' }, { id: 'biology', title: '生物与演化', short: '生物' },
  { id: 'systems', title: '系统', short: '系统' }, { id: 'games', title: '博弈论', short: '博弈' },
];
const FIELD = { 'first-principles': 'thinking', 'occams-razor': 'thinking', 'natural-selection': 'biology', 'repeated-games': 'games', hormesis: 'biology', 'limits-to-growth': 'systems', compounding: 'systems' };
const ids = [...Object.keys(LATER), 'compounding'];
const index = { disciplines: DISCIPLINES, cards: ids.map((id, n) => ({ id, rank: n + 1, discipline: FIELD[id] })) };
const cards = Object.fromEntries(ids.map((id) => [id, { id, name: `卡${id}`, discipline: FIELD[id], ...(LATER[id] ? { later: LATER[id] } : {}) }]));
const items = timelineItems(index, cards);

test('only cards with later are on the timeline, in rank order, with what the bars need', () => {
  assert.deepEqual(items.map((i) => i.id), Object.keys(LATER));
  const tft = items.find((i) => i.id === 'repeated-games');
  assert.equal(tft.status, 'refined');
  assert.deepEqual(tft.steps, [{ year: 1992, who: '诺瓦克、西格蒙德' }, { year: 1993, who: '诺瓦克、西格蒙德' }]);
  assert.equal(end(tft), 1993);
  assert.equal(end(items[0]), -350);   // no steps: a dot at its birth
});

test('the axis spans the earliest birth to now, and squeezes the years before 1800', () => {
  const { lo, hi } = domain(items, 2026);
  assert.equal(lo, -350);
  assert.equal(hi, 2030);
  assert.equal(domain(items.filter((i) => i.born >= 1900), 2026).lo, 1970);   // after 1800: to the decade
  assert.equal(domain([{ born: 2026, steps: [] }], 2026).hi > 2026, true);    // never an empty axis
  const x = scale(lo, hi);
  assert.equal(x(lo), 0);
  assert.equal(x(hi), 1);
  assert.equal(x(-1000), 0);   // outside: clamped
  assert.equal(x(3000), 1);
  // 2150 years before 1800 get 14% of the width; the 130 years since 1900 get 70%
  assert.ok(Math.abs(x(EARLY) - 0.14) < 1e-9);
  assert.ok(Math.abs(x(MODERN) - 0.3) < 1e-9);
  assert.ok(Math.abs(earlyEnd(lo, hi) - 0.14) < 1e-9);
  // linear inside each stretch, and never going back
  assert.ok(Math.abs((x(1965) - x(1900)) - (x(2030) - x(1965))) < 1e-9);
  let last = -1;
  for (let year = lo; year <= hi; year += 7) { assert.ok(x(year) >= last, `${year}`); last = x(year); }
});

test('an axis that starts after 1800 or 1900 drops the empty stretches and shares out their width', () => {
  assert.deepEqual(stretches(1950, 2030), [[1950, 2030, 1]]);
  const parts = stretches(1850, 2030);
  assert.equal(parts.length, 2);
  assert.ok(Math.abs(parts.reduce((s, [, , w]) => s + w, 0) - 1) < 1e-9);
  const x = scale(1950, 2030);
  assert.equal(x(1990), 0.5);
  assert.equal(earlyEnd(1950, 2030), 0);
});

test('the labelled years: the first year of a squeezed axis, 1800, then every 25 years, the round fifties major', () => {
  const marks = ticks(-350, 2030);
  assert.deepEqual(marks.map((t) => t.year), [-350, 1800, 1850, 1900, 1925, 1950, 1975, 2000, 2025]);
  assert.ok(marks[0].edge && !marks[0].major);
  assert.deepEqual(marks.filter((t) => t.major).map((t) => t.year), [1800, 1900, 1950, 2000]);
  assert.ok(marks.every((t, n) => !n || t.at > marks[n - 1].at));
  assert.deepEqual(ticks(1990, 2030).map((t) => t.year), [1990, 2000, 2010, 2020, 2030]);
});

test('sorting by year, by status and by discipline, and filtering by either', () => {
  const [all] = arrange(items);
  assert.equal(all.key, null);
  assert.deepEqual(all.items.map((i) => i.born), [-350, 1323, 1859, 1888, 1972, 1984]);
  const byStatus = arrange(items, { sort: 'status' });
  assert.deepEqual(byStatus.map((g) => g.key), STATUSES);
  assert.deepEqual(byStatus[1].items.map((i) => i.id), ['occams-razor', 'repeated-games']);
  const order = DISCIPLINES.map((d) => d.id);
  assert.deepEqual(arrange(items, { sort: 'discipline', disciplines: order }).map((g) => [g.key, g.items.length]), [['thinking', 2], ['biology', 2], ['systems', 1], ['games', 1]]);
  assert.deepEqual(arrange(items, { status: ['disputed', 'superseded'] })[0].items.map((i) => i.id), ['hormesis', 'limits-to-growth']);
  assert.deepEqual(arrange(items, { sort: 'status', discipline: ['biology'] }).map((g) => g.key), ['holds', 'disputed']);
  assert.deepEqual(arrange(items, { status: ['refined'], discipline: ['systems'] }), []);
  assert.deepEqual(counts(items, 'status'), { holds: 2, refined: 2, disputed: 1, superseded: 1 });
});

test('a row: a link without scripts, a button with its detail with them', () => {
  const tft = items.find((i) => i.id === 'repeated-games');
  const plain = rowHtml(tft, { lo: -350, hi: 2030 });
  assert.match(plain, /<a class="rb" href="\/m\/repeated-games">/);
  assert.match(plain, /1984–1993/);
  assert.match(plain, /修正和推广/);
  assert.match(plain, /给失手留余地/);
  assert.equal(plain.match(/<i style/g).length, 2);   // one tick per step
  const live = rowHtml(tft, { lo: -350, hi: 2030, lang: 'en', live: true, disciplines: { games: 'Game theory' } });
  assert.match(live, /<button class="rb" type="button" aria-expanded="false" aria-controls="tl-repeated-games">/);
  assert.match(live, /id="tl-repeated-games" hidden/);
  assert.match(live, /href="\/en\/m\/repeated-games"/);
  assert.match(live, /Refined/);
  assert.match(rowHtml(items[0], { lo: -350, hi: 2030, lang: 'en' }), /350 BC[\s\S]*class="bar dot"/);
  assert.match(legendHtml({ holds: 2 }, { live: true, pressed: ['holds'] }), /data-s="holds" aria-pressed="true"><i[^>]*><\/i>仍然站得住<b>2<\/b>[\s\S]*data-s="refined" aria-pressed="false" disabled/);
});

test('the page reads without scripts: every card ordered by year with its link, and how many are done', () => {
  const html = timelinePage(index, cards, { now: 2026 });
  assert.match(html, /<h1>模型年谱<\/h1>/);
  assert.match(html, /7 张卡里已经整理了 6 张/);
  assert.match(html, /1800 年以前/);
  const order = [...html.matchAll(/<a class="rb" href="\/m\/([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(order, ['first-principles', 'occams-razor', 'natural-selection', 'hormesis', 'limits-to-growth', 'repeated-games']);
  assert.ok(!html.includes('/m/compounding"><span class="nm"'));
  assert.match(html, /<script type="module" src="\/timeline.js"><\/script>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/models.wuhua.app\/timeline">/);
  assert.match(html, /<nav><a href="\/timeline" aria-current="page">模型年谱<\/a>/);
  const en = timelinePage(index, cards, { lang: 'en', now: 2026 });
  assert.match(en, /6 of 7 cards are here/);
  assert.match(en, /href="\/en\/m\/occams-razor"/);
  // nothing done yet: the page says so and loads no script
  const none = timelinePage(index, Object.fromEntries(ids.map((id) => [id, { ...cards[id], later: undefined }])), { now: 2026 });
  assert.match(none, /7 张卡还在整理/);
  assert.ok(!none.includes('class="tlb"'));
  assert.ok(!none.includes('/timeline.js'));
});

test('a card whose `later.steps` is null (valid on the card page) is a dot on the timeline, not a crash', () => {
  const nulled = { ...cards, 'first-principles': { ...cards['first-principles'], later: { ...LATER['first-principles'], steps: null } } };
  const first = timelineItems(index, nulled).find((i) => i.id === 'first-principles');
  assert.deepEqual(first.steps, []);
});
