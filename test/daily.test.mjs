import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EPOCH, addDays, cycleOrder, dailyPick, dayNumber, dayText, isDate, recentDates, secondsLeft, texToText, today, todayJson, utcDate } from '../src/daily.mjs';
import { assetLoader, createFeedHandler, createTodayHandler, createTodayJsonHandler } from '../src/handlers.mjs';
import { DAY_WORDS, atomFeed, caseTitle, entryHtml, subscribePage, todayPage } from '../src/today.mjs';

const question = (n) => ({
  stem: `情境 ${n} <i>`, question: `问题 ${n}？`, explain: '解析',
  options: [0, 1, 2, 3].map((k) => ({ text: `选项 ${k}`, correct: k === n % 4, feedback: `反馈 ${k}` })),
});
const ids = ['anchoring', 'base-rate', 'compounding', 'inversion', 'entropy', 'moat', 'sunk-cost'];
const data = Object.fromEntries(ids.map((id, n) => [id, {
  name: `卡${n} & 名`, en: `Card ${n}`, discipline: 'math', one_line: `一句话 ${n}`, questions: [question(0), question(1), question(2)],
}]));
const at = (iso) => () => new Date(iso);
const load = async () => data;

test('dates: validation, arithmetic and the day count from the epoch', () => {
  assert.ok(isDate('2026-10-22'));
  for (const bad of ['2026-02-30', '2026-1-01', '20261022', '', null, '2026-10-22T00:00']) assert.equal(isDate(bad), false);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(dayNumber(EPOCH), 0);
  assert.equal(dayNumber(addDays(EPOCH, 400)), 400);
  assert.equal(dayNumber(addDays(EPOCH, -3)), -3);
  assert.equal(utcDate(new Date('2026-10-22T23:59:59-07:00')), '2026-10-23');
});

test('the pick is a pure function of the date and the set of ids', () => {
  for (let n = -20; n < 40; n++) {
    const date = addDays(EPOCH, n);
    assert.deepEqual(dailyPick(ids, date), dailyPick([...ids].reverse(), date));
    assert.deepEqual(dailyPick(ids, date), dailyPick([...ids, ids[0]], date));
  }
  assert.throws(() => dailyPick(ids, 'tomorrow'));
  assert.throws(() => dailyPick([], EPOCH));
});

test('each cycle shows every card exactly once, in a different order from the next cycle', () => {
  for (const cycle of [-1, 0, 1, 2, 5]) {
    const days = ids.map((_, n) => dailyPick(ids, addDays(EPOCH, cycle * ids.length + n)));
    assert.deepEqual(days.map((d) => d.id).sort(), [...ids].sort());
    assert.ok(days.every((d) => d.cycle === cycle));
  }
  assert.notDeepEqual(cycleOrder(ids, 0), cycleOrder(ids, 1));
});

test('the n-th pass through the deck asks each card its n-th question', () => {
  const first = today(data, EPOCH);
  const again = today(data, addDays(EPOCH, ids.length));
  assert.equal(first.questionIndex, 0);
  const cycles = [0, 1, 2, 3].map((c) => ids.map((_, n) => today(data, addDays(EPOCH, c * ids.length + n))));
  for (const [c, days] of cycles.entries()) for (const day of days) {
    assert.equal(day.questionIndex, c % 3);
    assert.deepEqual(day.question, data[day.id].questions[c % 3]);
  }
  assert.equal(again.questionIndex, 1);
  assert.equal(today(data, addDays(EPOCH, -1)).questionIndex, 2);   // cycle -1 wraps to the last question
});

test('recent dates are newest first and never reach before the epoch', () => {
  assert.deepEqual(recentDates('2026-11-10', 3), ['2026-11-10', '2026-11-09', '2026-11-08']);
  assert.equal(recentDates('2026-11-10', 14).length, 14);
  assert.deepEqual(recentDates(addDays(EPOCH, 2), 14), [addDays(EPOCH, 2), addDays(EPOCH, 1), EPOCH]);
});

test('a cached answer for today expires by UTC midnight', () => {
  assert.equal(secondsLeft(new Date('2026-10-22T23:59:00Z')), 60);
  assert.equal(secondsLeft(new Date('2026-10-22T00:00:00Z')), 86400);
});

test('/today shows the card summary, a link to the card and the day\'s question', async () => {
  const handler = createTodayHandler({ load, now: at('2026-11-05T08:00:00Z') });
  const response = await handler(new Request('https://models.wuhua.app/today'));
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/html/);
  assert.match(response.headers.get('cache-control'), /max-age=3600/);
  const html = await response.text();
  const day = today(data, '2026-11-05');
  assert.ok(html.includes(`卡${ids.indexOf(day.id)} &amp; 名`));
  assert.ok(html.includes(`href="/m/${day.id}"`));
  assert.ok(html.includes(`data-q="${day.id}-${day.questionIndex}"`));
  assert.equal((html.match(/data-ok="1"/g) || []).length, 1);
  assert.match(html, /情境 \d &lt;i&gt;/);
  assert.match(html, /rel="prev"/);
  assert.doesNotMatch(html, /rel="next"/);
});

test('/today?date= reaches back 30 days and sends everything else to today', async () => {
  const handler = createTodayHandler({ load, now: at('2026-12-20T08:00:00Z') });
  const past = await handler(new Request('https://models.wuhua.app/today?date=2026-12-01'));
  assert.equal(past.status, 200);
  const html = await past.text();
  assert.ok(html.includes(`data-q="${today(data, '2026-12-01').id}-`));
  assert.match(html, /href="\/today\?date=2026-12-02" rel="next"/);
  assert.match(past.headers.get('cache-control'), /max-age=86400/);
  for (const date of ['2026-12-21', '2026-11-01', 'nope', '2026-12-20']) {
    const response = await handler(new Request(`https://models.wuhua.app/today?date=${date}`));
    assert.equal(response.status, 302, date);
    assert.equal(response.headers.get('location'), 'https://models.wuhua.app/today');
  }
  assert.equal((await handler(new Request('https://models.wuhua.app/today', { method: 'POST' }))).status, 405);
  const head = await handler(new Request('https://models.wuhua.app/today', { method: 'HEAD' }));
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
});

test('/today.json carries what the Telegram push and the email need, for any date', async () => {
  const handler = createTodayJsonHandler({ load, now: at('2026-11-05T08:00:00Z') });
  const body = await (await handler(new Request('https://models.wuhua.app/today.json'))).json();
  const day = today(data, '2026-11-05');
  assert.deepEqual(body, todayJson(day, 'https://models.wuhua.app'));
  assert.equal(body.id, day.id);
  assert.equal(body.url, `https://models.wuhua.app/m/${day.id}?day=${day.date}`);
  assert.equal(body.question.options.filter((o) => o.correct).length, 1);
  const later = await (await handler(new Request('https://models.wuhua.app/today.json?date=2027-03-01'))).json();
  assert.equal(later.id, dailyPick(ids, '2027-03-01').id);
  assert.equal((await handler(new Request('https://models.wuhua.app/today.json?date=x'))).status, 400);
});

test('the feed is Atom with one entry per day for the last 14 days, newest first, matching /today', async () => {
  const handler = createFeedHandler({ load, now: at('2026-12-20T08:00:00Z') });
  const response = await handler(new Request('https://models.wuhua.app/feed.xml'));
  assert.match(response.headers.get('content-type'), /application\/atom\+xml/);
  const xml = await response.text();
  assert.match(xml, /^<\?xml version="1.0" encoding="utf-8"\?>\n<feed xmlns="http:\/\/www.w3.org\/2005\/Atom"/);
  const entries = [...xml.matchAll(/<entry>[\s\S]*?<\/entry>/g)].map((m) => m[0]);
  assert.equal(entries.length, 14);
  entries.forEach((entry, n) => {
    const date = addDays('2026-12-20', -n);
    assert.ok(entry.includes(`<id>tag:models.wuhua.app,2026:today/${date}</id>`));
    assert.ok(entry.includes(`href="https://models.wuhua.app/today?date=${date}"`));
    assert.ok(entry.includes(`/m/${today(data, date).id}`));
  });
  assert.match(xml, /<updated>2026-12-20T00:00:00Z<\/updated>/);
  // Text is escaped once for HTML and once more for XML; no raw markup leaks into the feed.
  assert.ok(xml.includes('&amp;amp;'));
  assert.ok(xml.includes('&amp;lt;i&amp;gt;'));
  assert.doesNotMatch(xml.replace(/<\/?(feed|entry|id|title|link|updated|published|summary|content|subtitle|author|name|uri|rights)\b[^>]*>/g, ''), /<(?!\?xml)/);
});

test('the feed starts at the epoch, and entry html never gives the answer away', () => {
  const xml = atomFeed([today(data, EPOCH)]);
  assert.equal((xml.match(/<entry>/g) || []).length, 1);
  const html = entryHtml(today(data, EPOCH));
  assert.doesNotMatch(html, /反馈 \d|>解析<|correct/);
  assert.match(html, /A\. 选项 0/);
});

test('the subscribe forms submit with the outlined envelope pill, still labelled 订阅', () => {
  const page = subscribePage(204);
  assert.equal(page.match(/<button class="letter" type="submit"><svg class="env"[\s\S]*?<span>订阅<\/span><\/button>/g).length, 1);
  assert.match(page, /data-subscribe-status/);
});

test('/today sends a phone to the card for that day, replacing itself in the history; wider screens stay', () => {
  const day = today(data, '2026-11-05');
  const html = todayPage(day, '2026-11-05', ids.length);
  const head = html.split('</head>')[0];
  assert.ok(head.includes(`<script>if (matchMedia('(max-width:720px)').matches) location.replace('/m/${day.id}?day=2026-11-05');</script>`));
  assert.match(html.split('</head>')[1], /<div class="qs" data-today-quiz>/);
});

// The longer day: the card's plain explanation (道理), the quiz, and one of its examples (举一反三), rotating by cycle.
const example = (n) => ({ field: `领域 ${n}`, title: `标题 ${n} <b>`, text: `例子 ${n} & 正文` });
const rich = Object.fromEntries(ids.map((id) => [id, { ...data[id], plain: `道理 ${id} <i>`, examples: [example(0), example(1)] }]));

test('the day carries the plain explanation and one example, the n-th cycle showing each card its n-th example', () => {
  const first = today(rich, EPOCH);
  assert.deepEqual(first.example, example(0));
  assert.deepEqual(today(rich, addDays(EPOCH, ids.length)).example, example(1));
  assert.deepEqual(today(rich, addDays(EPOCH, 2 * ids.length)).example, example(0));
  assert.deepEqual(today(rich, addDays(EPOCH, -1)).example, example(1));   // cycle -1 wraps to the last example
  const body = todayJson(first, 'https://models.wuhua.app');
  assert.equal(body.plain, `道理 ${first.id} <i>`);
  assert.deepEqual(body.example, example(0));
  // An older questions.json, without these fields, still gives every field it gave before, and empty new ones.
  const old = todayJson(today(data, EPOCH), 'https://models.wuhua.app');
  assert.equal(old.plain, '');
  assert.equal(old.example, null);
  for (const key of ['date', 'id', 'name', 'en', 'one_line', 'discipline', 'url', 'page', 'question_index', 'question']) assert.ok(key in old, key);
});

test('the build gives the day plain text: inline TeX becomes Unicode, prices stay', () => {
  assert.equal(texToText('连乘：$0.99^{20}\\approx0.82$。'), '连乘：0.99²⁰≈0.82。');
  assert.equal(texToText('$0.7^5\\approx17\\%$'), '0.7⁵≈17%');
  assert.equal(texToText('about $8\\times10^{67}$ ways'), 'about 8×10⁶⁷ ways');
  assert.equal(texToText('it costs $5 and $10'), 'it costs $5 and $10');
  const card = { shallow: { plain: '有 $10^{17}$ 种' }, use: { examples: [{ field: '医疗', title: '题', text: '正文', extra: 1 }] } };
  assert.deepEqual(dayText(card), { plain: '有 10¹⁷ 种', examples: [{ field: '医疗', title: '题', text: '正文' }] });
});

test('/today, the feed and the mail show the reason, the quiz and the example, escaped, in that order', () => {
  const day = today(rich, '2026-11-05');
  const page = todayPage(day, '2026-11-05', ids.length).split('</head>')[1];
  const html = entryHtml(day);
  for (const out of [page, html]) {
    const at = [`道理 ${day.id} &lt;i&gt;`, '考考你', '问题', `举一反三 · ${day.example.field}：${day.example.title.replace('<', '&lt;').replace('>', '&gt;')}`, '例子'].map((part) => out.indexOf(part));
    assert.ok(at.every((n, k) => n > 0 && (k === 0 || n > at[k - 1])), `${at} in ${out}`);
    assert.ok(out.includes('&amp; 正文'));
  }
  assert.equal(caseTitle({ field: 'Medicine', title: 'The surgeon' }, 'en'), 'Another case · Medicine: The surgeon');
  assert.deepEqual([DAY_WORDS.en.why, DAY_WORDS.en.quiz], ['Why', 'Quiz']);
  // A day without them reads as before.
  const plain = entryHtml(today(data, '2026-11-05'));
  assert.doesNotMatch(plain, /道理|举一反三/);
  assert.doesNotMatch(todayPage(today(data, '2026-11-05'), '2026-11-05', ids.length), /<h2>(道理|举一反三)/);
});

test('the Functions read days.json beside questions.json, and do without it', async () => {
  const files = { '/questions.json': data, '/days.json': Object.fromEntries(ids.map((id) => [id, { plain: `道理 ${id}`, examples: [example(0)] }])) };
  const env = (served) => ({ ASSETS: { fetch: async (url) => (url.pathname in served ? Response.json(served[url.pathname]) : new Response('', { status: 404 })) } });
  const request = new Request('https://models.wuhua.app/today.json');
  const merged = await assetLoader(env(files), request)();
  assert.deepEqual(merged[ids[0]], { ...data[ids[0]], plain: `道理 ${ids[0]}`, examples: [example(0)] });
  const body = todayJson(today(merged, EPOCH), 'https://models.wuhua.app');
  assert.deepEqual([body.plain, body.example], [`道理 ${body.id}`, example(0)]);
  assert.deepEqual(await assetLoader(env({ '/questions.json': data }), request)(), data);
  await assert.rejects(assetLoader(env({}), request)(), /questions.json: 404/);
});

test('the service worker keeps questions.json offline but not days.json', async () => {
  const { readFile } = await import('node:fs/promises');
  const sw = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
  assert.match(sw, /'\/questions\.json'/);
  assert.doesNotMatch(sw, /days\.json/);
});
