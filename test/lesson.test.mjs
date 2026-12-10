// 一步步学 (docs/lessons.md): the lessons in lessons/ meet the format, their numbers are the card's own, the page reads
// without scripts, and the reader's place survives a broken or missing record.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { KEY, complete, dotGroups, finish, fresh, goTo, load, markDone, save, show, stepAt, tuneAt, value, verdict } from '../public/lesson.mjs';
import { itemsOf, lessonLink, lessonPage, lessonProblems } from '../src/lesson.mjs';
import { cardPage } from '../src/render.mjs';

const read = async (path) => JSON.parse(await readFile(new URL(`../${path}`, import.meta.url), 'utf8'));
const lessons = async () => Promise.all((await readdir(new URL('../lessons/', import.meta.url))).filter((n) => n.endsWith('.json')).map((n) => read(`lessons/${n}`)));
const bayes = async () => ({ lesson: await read('lessons/bayesian-updating.json'), card: await read('content/bayesian-updating.json'), index: await read('content/index.json') });
const near = (a, b, tol = 0.05) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
const memory = (init = {}) => {
  const data = { ...init };
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, data };
};

test('every lesson in lessons/ meets the format and belongs to a card', async () => {
  const all = await lessons();
  assert.ok(all.length > 0);
  for (const lesson of all) assert.deepEqual(lessonProblems(lesson, await read(`content/${lesson.id}.json`)), [], lesson.id);
});

test('the format check names what is wrong', async () => {
  const { lesson, card } = await bayes();
  const broken = (change) => { const copy = structuredClone(lesson); change(copy); return lessonProblems(copy, card).join('\n'); };
  assert.match(broken((l) => { l.steps = l.steps.slice(3); }), /要 6–9 步/);
  assert.match(broken((l) => { l.steps[0].kind = 'video'; }), /第 1 步：kind/);
  assert.match(broken((l) => { l.steps[0].items[0].options[0].correct = true; }), /恰好一个正确/);
  assert.match(broken((l) => { l.steps[1].answer = 'p/0'; }), /第 2 步：answer/);
  assert.match(broken((l) => { l.steps[2].groups[3] = 900; }), /第 3 步：groups 的合计/);
  assert.match(broken((l) => { l.steps[2].frames[1].show = ['accent']; }), /第 2 帧的 show/);
  assert.match(broken((l) => { l.steps[4].goal = 5; }), /第 5 步：goal/);
  assert.match(broken((l) => { l.steps[7].question = 9; }), /最后一步要是卡上的一道题/);
  assert.match(lessonProblems({ ...lesson, id: 'nope' }, card).join('\n'), /没有这张卡/);
});

// The digits a lesson shows the reader must already be on its card: a lesson retells the card, it adds no facts.
// Wrong options are the one exception, since a wrong answer has to be a number the card does not arrive at.
test('every number in a lesson is on its card', async () => {
  for (const lesson of await lessons()) {
    const card = await read(`content/${lesson.id}.json`);
    const known = new Set(JSON.stringify(card).match(/\d+/g));
    const texts = [];
    for (const step of lesson.steps) {
      texts.push(step.title, step.text, step.ask, step.reveal ?? '', step.high ?? '', step.low ?? '');
      for (const item of step.items ?? []) { texts.push(item.prompt ?? ''); for (const o of item.options.filter((x) => x.correct)) texts.push(o.text, o.feedback); }
      for (const g of step.dots?.groups ?? []) texts.push(g.label);
      for (const f of step.frames ?? []) texts.push(f.caption, ...(f.legend ?? []).map((l) => l.text));
    }
    // 1000 is the card's 一千个晚上, written in figures on the picture's legend.
    const unknown = [...new Set(texts.join(' ').match(/\d+/g))].filter((n) => !known.has(n) && n !== '1000');
    assert.deepEqual(unknown, [], `${lesson.id}: numbers not on the card`);
  }
});

test('the door example computes the numbers the card states', async () => {
  const { lesson, card } = await bayes();
  const [, guess, nights, , prior, ratio] = lesson.steps;
  // 39 份里进贼占 20 份
  near(value(guess.answer, lesson.vars), (20 / 39) * 100);
  // 950 个晚上是家人没关好，38 个有划痕；50 个晚上是进贼，40 个有划痕
  assert.deepEqual([nights.groups[0] + nights.groups[1], nights.groups[2] + nights.groups[3], nights.groups[0], nights.groups[2]], [50, 950, 40, 38]);
  assert.equal(dotGroups(nights.groups).length, 1000);
  assert.deepEqual(tuneAt(prior, lesson.vars, 5).parts, [40, 38]);
  // 起点 1%：贼留下 8 道，家人约 40 道，进贼约 17%
  const low = tuneAt(prior, lesson.vars, 1);
  assert.equal(low.parts[0], 8);
  near(low.parts[1], 40, 0.5);
  assert.equal(Math.round(low.headline), 17);
  near(low.shares[0], low.headline / 100, 1e-9);
  // 似然比是一，进贼的可能停在 5%
  near(tuneAt(ratio, lesson.vars, 1).headline, 5, 1e-9);
  // the lesson's formula is the one on the card's figure
  assert.equal(prior.headline.expr, card.figure.readouts.at(-1).expr);
  // the last step is one of the card's questions, with its options and feedback
  assert.equal(itemsOf(lesson.steps.at(-1), card)[0].options, card.use.questions[0].options);
});

test('a guess is close, too high or too low', () => {
  assert.equal(verdict(50, 51.3), 'close');
  assert.equal(verdict(80, 51.3), 'high');
  assert.equal(verdict(10, 51.3), 'low');
  assert.equal(verdict(60, 51.3, 10), 'close');
  assert.deepEqual([40, 39.6, 16.8, 51.28].map(show), ['40', '40', '16.8', '51']);
});

test('empty, broken or outdated storage gives a fresh lesson', () => {
  assert.deepEqual(load(memory(), 'a', 8), fresh());
  assert.deepEqual(load(memory({ [KEY]: '{not json' }), 'a', 8), fresh());
  assert.deepEqual(load({ getItem() { throw new Error('blocked'); } }, 'a', 8), fresh());
  // a record from when the lesson was longer, or edited by hand
  const odd = memory({ [KEY]: JSON.stringify({ a: { at: 12, done: [0, 0, 3, 11, 'x'], vals: [], finished: 5 } }) });
  assert.deepEqual(load(odd, 'a', 8), { at: 0, done: [0, 3], vals: {}, finished: null });
  assert.doesNotThrow(() => save({ getItem() { return null; }, setItem() { throw new Error('full'); } }, 'a', fresh()));
});

test('progress round-trips and keeps other lessons', () => {
  const store = memory();
  const a = goTo(markDone(markDone(load(store, 'a', 8), 1, 80), 0), 2, 8);
  save(store, 'a', a);
  save(store, 'b', fresh());
  assert.deepEqual(load(store, 'a', 8), { at: 2, done: [0, 1], vals: { 1: 80 }, finished: null });
  assert.deepEqual(load(store, 'b', 6), fresh());
  assert.equal(markDone(a, 1).done.length, 2);
});

test('the closing page opens only when every step is done', () => {
  let state = fresh();
  assert.equal(goTo(state, 99, 3).at, 2);
  assert.equal(goTo(state, -1, 3).at, 0);
  for (const n of [0, 1, 2]) state = markDone(state, n);
  assert.ok(complete(state, 3));
  assert.equal(goTo(state, 3, 3).at, 3);
  assert.equal(finish(finish(state, '2026-12-10'), '2026-12-11').finished, '2026-12-10');
});

test('the address names the step', () => {
  assert.equal(stepAt('#s1', 8), 0);
  assert.equal(stepAt('#s8', 8), 7);
  assert.equal(stepAt('#done', 8), 8);
  for (const hash of ['', '#s0', '#s9', '#s-quiz', undefined]) assert.equal(stepAt(hash, 8), null);
});

test('the lesson page reads without scripts', async () => {
  const { lesson, card, index } = await bayes();
  const html = lessonPage(lesson, card, { index });
  const article = html.slice(0, html.indexOf('<script type="application/json" id="lesson">'));
  // every step is in the article, in order, with its heading, and what the reader should find out
  let at = 0;
  lesson.steps.forEach((step, n) => {
    const here = article.indexOf(`id="s${n + 1}"`, at);
    assert.ok(here > at, `step ${n + 1}`);
    at = here;
    assert.ok(article.includes(step.title), step.title);
  });
  assert.equal((article.match(/<section class="lstep"/g) ?? []).length, lesson.steps.length);
  assert.ok(article.includes('只有分得开两种解释的数据，才算新证据'));
  // a guess-first step keeps its answer folded, and the fold works without scripts
  assert.ok(/<details class="lreveal" data-reveal><summary>看答案<\/summary><p class="lans"><b>答案<\/b>约 51%<\/p>/.test(article));
  // a slider step becomes a table of the same numbers
  assert.ok(/<th scope="row">1%<\/th><td>8道<\/td><td>40道<\/td><td class="hl">17%<\/td>/.test(article));
  // the counting step keeps its picture (one dot a night) and every caption
  assert.equal((article.match(/<circle [^>]*class="d-/g) ?? []).length, 1000 + 100);
  for (const frame of lesson.steps[2].frames) assert.ok(article.includes(frame.caption));
  // the last step is the card's question; the end sends the reader back to the card with its questions to ask
  assert.ok(article.includes(card.use.questions[0].stem) && article.includes(card.use.questions[0].explain));
  for (const ask of card.use.ask) assert.ok(article.includes(ask));
  assert.ok(article.includes('href="/m/bayesian-updating"'));
  // nothing a script must reveal stands in the way: the things to do stay hidden, the navigation too
  assert.ok(/<p class="lask" data-ask hidden>/.test(article));
  assert.ok(/<div class="lnav" data-nav hidden>/.test(article));
  assert.equal(JSON.parse(html.match(/id="lesson">(.*?)<\/script>/s)[1]).steps.length, lesson.steps.length);
  assert.match(html, /<link rel="canonical" href="https:\/\/models\.wuhua\.app\/learn\/bayesian-updating">/);
});

test('a card with a lesson links to it; the rest of its page is untouched', async () => {
  const { lesson, card, index } = await bayes();
  const cards = { [card.id]: card };
  for (const w of card.use.with) cards[w.id] = await read(`content/${w.id}.json`);
  const plain = cardPage(card, { cards, index });
  const linked = cardPage(card, { cards, index, lesson: lessonLink(lesson) });
  assert.ok(!plain.includes('/learn/'));
  const link = linked.match(/<p class="tolearn">.*<\/p>\n/)[0];
  assert.match(link, /href="\/learn\/bayesian-updating"><b>一步步学<\/b><span>8 步/);
  assert.equal(linked.replace(link, ''), plain);
});
