import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  broadcastName, configured, createConfirmHandler, createDailyMailHandler, createSubscribeHandler, dailyMailHtml, dailyMailText,
  signToken, TOPIC, topicId, validEmail, verifyToken,
} from '../src/mail.mjs';
import { today } from '../src/daily.mjs';

const SECRET = 'test-secret-not-real';
const env = { RESEND_API_KEY: 're_test', RESEND_AUDIENCE_ID: 'seg_1', SUBSCRIBE_SECRET: SECRET, MAIL_FROM: '思维模型 <today@example.com>', CRON_SECRET: 'cron-test' };
const NOW = new Date('2026-11-05T15:30:00Z');
const now = () => NOW;
const SITE = 'https://models.wuhua.app';

// A fake fetch that records calls and answers from a script.
function fake(...answers) {
  const calls = [];
  const fetcher = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method ?? 'GET', headers: init.headers ?? {}, body: init.body });
    const next = answers.length > 1 ? answers.shift() : answers[0];
    if (next instanceof Error) throw next;
    return Response.json(next?.body ?? {}, { status: next?.status ?? 200 });
  };
  return { fetcher, calls };
}

const post = (body, { origin = SITE, type = 'application/json' } = {}) => new Request(`${SITE}/api/subscribe`, {
  method: 'POST', headers: { origin, 'content-type': type }, body: typeof body === 'string' ? body : JSON.stringify(body),
});

test('email addresses and configuration', () => {
  assert.ok(validEmail('a@b.co'));
  assert.ok(validEmail(' Reader@Example.com '));
  for (const bad of ['', 'a@b', 'a b@c.d', `${'x'.repeat(250)}@b.co`, 42, null]) assert.equal(validEmail(bad), false);
  assert.ok(configured(env));
  for (const key of ['RESEND_API_KEY', 'RESEND_AUDIENCE_ID', 'SUBSCRIBE_SECRET', 'MAIL_FROM']) assert.equal(configured({ ...env, [key]: '' }), false, key);
  assert.equal(configured(undefined), false);
});

test('a confirmation token carries the address for 72 hours and nothing else verifies', async () => {
  const token = await signToken(' Reader@Example.com ', SECRET, NOW);
  assert.equal(await verifyToken(token, SECRET, NOW), 'reader@example.com');
  assert.equal(await verifyToken(token, SECRET, new Date(NOW.getTime() + 71 * 3600e3)), 'reader@example.com');
  assert.equal(await verifyToken(token, SECRET, new Date(NOW.getTime() + 73 * 3600e3)), undefined);
  assert.equal(await verifyToken(token, 'another-secret', NOW), undefined);
  const [payload, mac] = token.split('.');
  const forged = Buffer.from(Buffer.from(payload, 'base64url').toString().replace('reader', 'victim')).toString('base64url');
  assert.equal(await verifyToken(`${forged}.${mac}`, SECRET, NOW), undefined);
  assert.equal(await verifyToken(`${payload}.${mac.slice(0, -2)}AA`, SECRET, NOW), undefined);
  assert.equal(await verifyToken(`${payload}=.${mac}`, SECRET, NOW), undefined);
  for (const junk of ['', '.', 'a.b.c', '***.***', null]) assert.equal(await verifyToken(junk, SECRET, NOW), undefined);
});

test('GET says whether subscription is open, so the page shows the form only when it works', async () => {
  const open = await (await createSubscribeHandler({ env })(new Request(`${SITE}/api/subscribe`))).json();
  const closed = await (await createSubscribeHandler({ env: {} })(new Request(`${SITE}/api/subscribe`))).json();
  assert.deepEqual([open.open, closed.open], [true, false]);
});

test('subscribe refuses wrong methods, other origins, non-JSON and malformed input', async () => {
  const { fetcher, calls } = fake({ status: 200 });
  const handler = createSubscribeHandler({ env, fetcher, now });
  assert.equal((await handler(new Request(`${SITE}/api/subscribe`, { method: 'PUT' }))).status, 405);
  assert.equal((await handler(post({ email: 'a@b.co', website: '' }, { origin: 'https://evil.example' }))).status, 403);
  assert.equal((await handler(post({ email: 'a@b.co', website: '' }, { type: 'text/plain' }))).status, 415);
  assert.equal((await handler(post('{nope'))).status, 400);
  assert.equal((await handler(post([1]))).status, 400);
  assert.equal((await handler(post({ email: 'a@b.co' }))).status, 400);
  assert.equal((await handler(post({ email: 'not-an-address', website: '' }))).status, 400);
  assert.equal((await handler(post({ email: 'a@b.co', website: '', pad: 'x'.repeat(30000) }))).status, 413);
  assert.equal(calls.length, 0);
});

test('subscribe answers 503 with a friendly message until the variables are set', async () => {
  const { fetcher, calls } = fake({ status: 200 });
  const response = await createSubscribeHandler({ env: { ...env, SUBSCRIBE_SECRET: undefined }, fetcher, now })(post({ email: 'a@b.co', website: '' }));
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /还没有开通/);
  assert.equal(calls.length, 0);
});

test('a filled honeypot looks accepted and sends nothing', async () => {
  const { fetcher, calls } = fake({ status: 200 });
  const response = await createSubscribeHandler({ env, fetcher, now })(post({ email: 'a@b.co', website: 'http://spam' }));
  assert.equal(response.status, 202);
  assert.equal(calls.length, 0);
});

test('subscribe sends one identical, idempotent confirmation per address per day', async () => {
  const { fetcher, calls } = fake({ status: 200, body: { id: 'em_1' } });
  const handler = createSubscribeHandler({ env, fetcher, now });
  assert.equal((await handler(post({ email: 'Reader@Example.com', website: '' }))).status, 202);
  const later = createSubscribeHandler({ env, fetcher, now: () => new Date('2026-11-05T23:00:00Z') });
  assert.equal((await later(post({ email: 'reader@example.com ', website: '' }))).status, 202);
  assert.equal(calls.length, 2);
  const [first, second] = calls;
  assert.equal(first.url, 'https://api.resend.com/emails');
  assert.equal(first.headers.Authorization, 'Bearer re_test');
  assert.match(first.headers['Idempotency-Key'], /^models-subscribe-[0-9a-f]{64}$/);
  assert.equal(first.headers['Idempotency-Key'], second.headers['Idempotency-Key']);
  assert.equal(first.body, second.body);
  const mail = JSON.parse(first.body);
  assert.deepEqual(mail.to, ['reader@example.com']);
  assert.equal(mail.from, env.MAIL_FROM);
  const link = /https:\/\/models\.wuhua\.app\/api\/confirm\?t=([A-Za-z0-9_.-]+)/.exec(mail.text);
  assert.ok(link);
  assert.ok(mail.html.includes(link[0]));
  assert.equal(await verifyToken(link[1], SECRET, NOW), 'reader@example.com');
  // Signed from the start of the UTC day and valid 72 hours from that midnight, so a mail sent at 15:30 still has the
  // 48 hours it promises.
  assert.equal(await verifyToken(link[1], SECRET, new Date(NOW.getTime() + 48 * 3600e3)), 'reader@example.com');
  assert.equal(await verifyToken(link[1], SECRET, new Date('2026-11-07T23:59:00Z')), 'reader@example.com');
  assert.equal(await verifyToken(link[1], SECRET, new Date('2026-11-08T00:00:01Z')), undefined);
});

test('subscribe passes on rate limits and reports provider failures without detail', async () => {
  const busy = await createSubscribeHandler({ env, fetcher: fake({ status: 429 }).fetcher, now })(post({ email: 'a@b.co', website: '' }));
  assert.equal(busy.status, 429);
  assert.equal(busy.headers.get('retry-after'), '60');
  assert.equal((await createSubscribeHandler({ env, fetcher: fake({ status: 500 }).fetcher, now })(post({ email: 'a@b.co', website: '' }))).status, 502);
  assert.equal((await createSubscribeHandler({ env, fetcher: fake(new Error('down')).fetcher, now })(post({ email: 'a@b.co', website: '' }))).status, 502);
});

// A fake Resend that answers by method and path, for flows with several calls.
function resend(routes) {
  const calls = [];
  const fetcher = async (url, init = {}) => {
    const key = `${init.method ?? 'GET'} ${new URL(url).pathname}`;
    calls.push({ key, body: init.body });
    const answer = routes[key] ?? { status: 404 };
    if (answer instanceof Error) throw answer;
    return Response.json(answer.body ?? {}, { status: answer.status ?? 200 });
  };
  return { fetcher, calls };
}
const TOPICS = { 'GET /topics': { body: { data: [{ id: 'tp_1', name: '思维模型 · 今日一卡' }] } } };

test('confirm adds a valid address to the segment, opts it in to the topic and sends the reader back', async () => {
  const token = await signToken('reader@example.com', SECRET, NOW);
  const { fetcher, calls } = resend({ ...TOPICS, 'POST /contacts': { status: 201, body: { id: 'ct_1' } }, 'PATCH /contacts/reader%40example.com/topics': { body: {} } });
  const handler = createConfirmHandler({ env, fetcher, now });
  const response = await handler(new Request(`${SITE}/api/confirm?t=${token}`));
  assert.equal(response.status, 303);
  assert.equal(response.headers.get('location'), `${SITE}/subscribe?confirmed=1`);
  assert.deepEqual(calls.map((c) => c.key), ['GET /topics', 'POST /contacts', 'PATCH /contacts/reader%40example.com/topics']);
  assert.deepEqual(JSON.parse(calls[1].body), { email: 'reader@example.com', unsubscribed: false, segments: [{ id: 'seg_1' }], topics: [{ id: 'tp_1', subscription: 'opt_in' }] });
  assert.deepEqual(JSON.parse(calls[2].body), [{ id: 'tp_1', subscription: 'opt_in' }]);

  const bad = await handler(new Request(`${SITE}/api/confirm?t=${token.slice(0, -3)}xyz`));
  assert.equal(bad.headers.get('location'), `${SITE}/subscribe?expired=1`);
  assert.equal((await handler(new Request(`${SITE}/api/confirm`, { method: 'POST' }))).status, 405);
  assert.equal((await createConfirmHandler({ env, fetcher: fake({ status: 500 }).fetcher, now })(new Request(`${SITE}/api/confirm?t=${token}`))).status, 502);
  const optInFails = resend({ ...TOPICS, 'POST /contacts': { status: 201, body: { id: 'ct_1' } }, 'PATCH /contacts/reader%40example.com/topics': { status: 500 } });
  assert.equal((await createConfirmHandler({ env, fetcher: optInFails.fetcher, now })(new Request(`${SITE}/api/confirm?t=${token}`))).status, 502);
  const off = await createConfirmHandler({ env: {}, fetcher, now })(new Request(`${SITE}/api/confirm?t=${token}`));
  assert.equal(off.status, 503);
  assert.match(await off.text(), /还没有开通/);
  assert.equal(calls.length, 3);
});

test('the topic is created on first use, opted out by default so only confirmed readers get the mail', async () => {
  const { fetcher, calls } = resend({ 'GET /topics': { body: { data: [{ id: 'tp_learn', name: 'Learn' }] } }, 'POST /topics': { status: 201, body: { id: 'tp_new' } } });
  const id = await topicId(fetcher, {}, () => undefined);
  assert.equal(id, 'tp_new');
  assert.deepEqual(calls.map((c) => c.key), ['GET /topics', 'POST /topics']);
  const created = JSON.parse(calls[1].body);
  assert.equal(created.name, TOPIC);
  assert.equal(created.default_subscription, 'opt_out');
  await assert.rejects(topicId(resend({ 'GET /topics': { status: 500 } }).fetcher, {}, () => undefined));
});

// Daily mail ---------------------------------------------------------------------------------------------------

const question = { stem: '情境 <b>', question: '怎么办？', explain: '解析文字', options: [0, 1, 2, 3].map((k) => ({ text: `选项${k}`, correct: k === 2, feedback: `反馈${k}` })) };
const data = Object.fromEntries(['a', 'b', 'c'].map((id) => [id, { name: `卡${id}`, en: 'En', discipline: 'math', one_line: `一句 ${id}`, questions: [question, question] }]));
const load = async () => data;
const cron = (token = 'cron-test') => new Request(`${SITE}/api/daily-mail`, { method: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {} });

test('daily mail needs its variables and the bearer token', async () => {
  const { fetcher, calls } = fake({ status: 200, body: { data: [] } });
  assert.equal((await createDailyMailHandler({ env: { ...env, CRON_SECRET: '' }, load, fetcher, now })(cron())).status, 503);
  const handler = createDailyMailHandler({ env, load, fetcher, now });
  assert.equal((await handler(cron(null))).status, 401);
  assert.equal((await handler(cron('cron-tes'))).status, 401);
  assert.equal((await handler(cron('cron-test2'))).status, 401);
  assert.equal((await handler(new Request(`${SITE}/api/daily-mail`, { method: 'PUT', headers: { authorization: 'Bearer cron-test' } }))).status, 405);
  assert.equal(calls.length, 0);
});

test('daily mail creates and sends one broadcast with today\'s card', async () => {
  const { fetcher, calls } = fake({ status: 200, body: { data: [{ id: 'old', name: 'today-2026-11-05', status: 'sent' }] } }, { status: 200, body: { data: [{ id: 'tp_1', name: TOPIC }] } }, { status: 201, body: { id: 'bc_1' } }, { status: 200, body: { id: 'bc_1' } });
  const response = await createDailyMailHandler({ env, load, fetcher, now })(cron());
  const day = today(data, '2026-11-05');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, broadcast: 'bc_1', name: 'models-today-2026-11-05', card: day.id });
  assert.deepEqual(calls.map((c) => `${c.method} ${c.url}`), ['GET https://api.resend.com/broadcasts', 'GET https://api.resend.com/topics', 'POST https://api.resend.com/broadcasts', 'POST https://api.resend.com/broadcasts/bc_1/send']);
  const created = JSON.parse(calls[2].body);
  assert.equal(created.segment_id, 'seg_1');
  assert.equal(created.topic_id, 'tp_1');
  assert.equal(created.from, env.MAIL_FROM);
  assert.equal(created.name, broadcastName('2026-11-05'));
  assert.ok(created.subject.includes(day.card.name));
  for (const part of [created.html, created.text]) {
    assert.ok(part.includes('{{{RESEND_UNSUBSCRIBE_URL}}}'));
    assert.ok(part.includes(`${SITE}/c/mail?d=2026-11-05`));
    assert.ok(!part.includes('反馈') && !part.includes('解析文字'));
  }
  assert.ok(created.html.includes('情境 &lt;b&gt;'));
});

test('daily mail is idempotent: a sent broadcast is skipped, a stuck draft is sent', async () => {
  const sent = fake({ status: 200, body: { data: [{ id: 'bc_1', name: 'models-today-2026-11-05', status: 'sent' }] } });
  const skipped = await (await createDailyMailHandler({ env, load, fetcher: sent.fetcher, now })(cron())).json();
  assert.equal(skipped.skipped, true);
  assert.equal(sent.calls.length, 1);

  const draft = fake({ status: 200, body: { data: [{ id: 'bc_9', name: 'models-today-2026-11-05', status: 'draft' }] } }, { status: 200, body: {} });
  const resumed = await createDailyMailHandler({ env, load, fetcher: draft.fetcher, now })(cron());
  assert.equal(resumed.status, 200);
  assert.deepEqual(draft.calls.map((c) => `${c.method} ${c.url}`), ['GET https://api.resend.com/broadcasts', 'POST https://api.resend.com/broadcasts/bc_9/send']);

});

test('a daily mail that fails says which Resend call was refused and why', async () => {
  const run = async (...answers) => {
    const response = await createDailyMailHandler({ env, load, fetcher: fake(...answers).fetcher, now })(cron());
    assert.equal(response.status, 200);   // not 502: Cloudflare would replace the body
    return response.json();
  };
  const none = { status: 200, body: { data: [] } };
  const topics = { status: 200, body: { data: [{ id: 'tp_1', name: TOPIC }] } };
  const refused = { status: 403, body: { statusCode: 403, name: 'validation_error', message: 'Contact limit reached.' } };
  const upstream = { status: 403, name: 'validation_error', message: 'Contact limit reached.' };
  assert.deepEqual(await run({ status: 500 }), { ok: false, error: 'Could not list broadcasts.', step: 'list', upstream: { status: 500 } });
  assert.deepEqual(await run(none, refused), { ok: false, error: 'The mail provider did not answer.', step: 'topic', reason: 'topics: 403' });
  assert.deepEqual(await run(none, topics, refused), { ok: false, error: 'Could not create the broadcast.', step: 'create', upstream });
  assert.deepEqual(await run(none, topics, { status: 201, body: {} }), { ok: false, error: 'Could not create the broadcast.', step: 'create' });
  assert.deepEqual(await run(none, topics, { status: 201, body: { id: 'bc_1' } }, refused), { ok: false, error: 'Could not send the broadcast.', step: 'send', broadcast: 'bc_1', upstream });
  assert.deepEqual(await run(new Error('down')), { ok: false, error: 'The mail provider did not answer.', step: 'list', reason: 'down' });
});

test('the mail body reads well without HTML too', () => {
  const day = today(data, '2026-11-05');
  const text = dailyMailText(day);
  assert.match(text, /^思维模型 · 今日一卡 · 2026-11-05/);
  assert.match(text, /A\. 选项0\nB\. 选项1/);
  assert.match(dailyMailHtml(day), /<h1[^>]*>卡/);
});

test('the mail gives the reason, the quiz, then one more case before the card link', () => {
  const rich = Object.fromEntries(Object.entries(data).map(([id, card]) => [id, { ...card, plain: '道理正文', examples: [{ field: '医疗', title: '外科医生', text: '例子正文' }] }]));
  const day = today(rich, '2026-11-05');
  const text = dailyMailText(day);
  assert.ok(text.includes('\n道理\n道理正文\n\n考考你\n'), text);
  assert.ok(text.includes('\n举一反三 · 医疗：外科医生\n例子正文\n\n读整张卡：'), text);
  const html = dailyMailHtml(day);
  assert.ok(html.indexOf('道理正文') < html.indexOf('去网页作答') && html.indexOf('去网页作答') < html.indexOf('例子正文'));
  assert.doesNotMatch(dailyMailText(today(data, '2026-11-05')), /道理|举一反三/);
});

test('the mail links pass through /c/mail, which leads to the card for its day and to /today for answering', () => {
  const day = today(data, '2026-11-05');
  const link = 'https://models.wuhua.app/c/mail?d=2026-11-05';
  assert.ok(dailyMailText(day).includes(`读整张卡：${link}&to=card`));
  assert.ok(dailyMailHtml(day).includes(`<a href="${link}&amp;to=card">读整张卡：`));
  assert.ok(dailyMailText(day).includes(`去网页作答，看解析：${link}\n`));
});

test('a day with no subscribers is a quiet day: the draft is removed and the caller hears ok', async () => {
  const none = { status: 200, body: { data: [] } };
  const topics = { status: 200, body: { data: [{ id: 'tp_1', name: TOPIC }] } };
  const empty = { status: 422, body: { statusCode: 422, name: 'validation_error', message: 'The audience you are sending has no contacts. Before sending the Broadcast, add contacts to the audience' } };
  const quiet = fake(none, topics, { status: 201, body: { id: 'bc_1' } }, empty, { status: 200, body: { object: 'broadcast', id: 'bc_1', deleted: true } });
  const response = await createDailyMailHandler({ env, load, fetcher: quiet.fetcher, now })(cron());
  assert.equal(response.status, 200);
  const day = today(data, '2026-11-05');
  assert.deepEqual(await response.json(), { ok: true, skipped: true, reason: 'no-subscribers', name: 'models-today-2026-11-05', card: day.id, draft: 'deleted' });
  assert.deepEqual(quiet.calls.map((c) => `${c.method} ${c.url}`).slice(-2), ['POST https://api.resend.com/broadcasts/bc_1/send', 'DELETE https://api.resend.com/broadcasts/bc_1']);
  // the draft could not be removed: still a quiet day, and it says the draft stayed
  const kept = fake(none, topics, { status: 201, body: { id: 'bc_1' } }, empty, { status: 500 });
  assert.equal((await (await createDailyMailHandler({ env, load, fetcher: kept.fetcher, now })(cron())).json()).draft, 'kept');
  // any other 422 is still a refusal the caller must see
  const other = fake(none, topics, { status: 201, body: { id: 'bc_1' } }, { status: 422, body: { name: 'validation_error', message: 'The from address is not verified.' } });
  const refused = await (await createDailyMailHandler({ env, load, fetcher: other.fetcher, now })(cron())).json();
  assert.equal(refused.ok, false);
  assert.equal(refused.step, 'send');
});
