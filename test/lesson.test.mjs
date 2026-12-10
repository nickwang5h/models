// 一步步学 (docs/lessons.md): the lessons in lessons/ meet the format, their numbers are the card's own, the page reads
// without scripts, and the reader's place survives a broken or missing record.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { KEY, complete, curveSpec, dotGroups, finish, fresh, goTo, goalsOf, load, markDone, save, show, stepAt, tuneAt, turned, turnedReadouts, value, verdict } from '../public/lesson.mjs';
import { runDemo } from '../public/figure.mjs';
import { itemsOf, lessonLink, lessonPage, lessonProblems, loopSvg } from '../src/lesson.mjs';
import { cardPage, homePage, listData } from '../src/render.mjs';

const read = async (path) => JSON.parse(await readFile(new URL(`../${path}`, import.meta.url), 'utf8'));
const lessons = async () => Promise.all((await readdir(new URL('../lessons/', import.meta.url))).filter((n) => n.endsWith('.json')).map((n) => read(`lessons/${n}`)));
// The English lessons (lessons/en/) go with the English cards (content/en/).
const lessonsIn = async (lang) => { const dir = lang === 'en' ? 'lessons/en' : 'lessons'; return Promise.all((await readdir(new URL(`../${dir}/`, import.meta.url))).filter((n) => n.endsWith('.json')).map((n) => read(`${dir}/${n}`))); };
const cardIn = (lang, id) => read(`content/${lang === 'en' ? 'en/' : ''}${id}.json`);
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
  const zh = all.map((l) => l.id);
  for (const lesson of await lessonsIn('en')) {
    assert.deepEqual(lessonProblems(lesson, await cardIn('en', lesson.id), 'en'), [], `en/${lesson.id}`);
    assert.ok(zh.includes(lesson.id), `en/${lesson.id} has a Chinese lesson`);
  }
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
  for (const lang of ['zh', 'en']) for (const lesson of await lessonsIn(lang)) {
    const card = await cardIn(lang, lesson.id);
    const known = new Set(JSON.stringify(card).match(/\d+/g));
    const texts = [];
    for (const step of lesson.steps) {
      texts.push(step.title, step.text, step.ask, step.reveal ?? '', step.high ?? '', step.low ?? '');
      for (const item of step.items ?? []) { texts.push(item.prompt ?? ''); for (const o of item.options.filter((x) => x.correct)) texts.push(o.text, o.feedback); }
      for (const g of step.dots?.groups ?? []) texts.push(g.label);
      for (const row of step.table?.rows ?? []) texts.push(row.label, ...row.cells);
      for (const f of step.frames ?? []) texts.push(f.caption, ...(f.legend ?? []).map((l) => l.text));
      for (const row of step.cells ?? []) texts.push(...row.flat());
      for (const x of [...(step.nodes ?? []), ...(step.edges ?? [])]) texts.push(x.label);
      texts.push(step.center ?? '', step.label ?? '', step.param?.label ?? '', step.headline?.label ?? '', step.headline?.negLabel ?? '', ...Object.values(step.negative ?? {}), ...(step.parts ?? []).map((x) => x.label));
    }
    // 1000 is the card's 一千个晚上, written in figures on the picture's legend.
    const unknown = [...new Set(texts.join(' ').match(/\d+/g))].filter((n) => !known.has(n) && n !== '1000');
    assert.deepEqual(unknown, [], `${lang} ${lesson.id}: numbers not on the card`);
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

test('the other lessons compute the numbers their cards state', async () => {
  const at = async (id) => ({ lesson: await read(`lessons/${id}.json`), card: await read(`content/${id}.json`) });
  // 复利：一万元 10% 三十年 17.4 万；5% 二十年约 2.65 万，10% 约 6.73 万
  const c = await at('compounding');
  near(value(c.lesson.steps[1].answer, c.lesson.vars), 17.45, 0.01);
  const years = curveSpec(c.lesson.steps[2], c.card);
  assert.deepEqual(years.params.map((p) => p.value), [10, 5]);
  assert.deepEqual(runDemo(years, { yrs: 30 }).readouts.map((r) => r.value), ['17.4 万', '4 万', '13.4 万']);
  const rate = curveSpec(c.lesson.steps[3], c.card);
  assert.equal(runDemo(rate, { r: 5 }).readouts[0].value, '2.65 万');
  assert.equal(runDemo(rate, { r: 10 }).readouts[0].value, '6.73 万');
  // 基础比率：20 台漏液时报警 18 加 8，约七成真漏；2 台时约六分之一
  const b = await at('base-rate');
  const alarm = b.lesson.steps[3];
  assert.deepEqual(tuneAt(alarm, b.lesson.vars, 20).parts.map(Math.round), [18, 8]);
  near(value(b.lesson.steps[1].answer, b.lesson.vars), (18 / 26) * 100, 1e-9);
  near(tuneAt(alarm, b.lesson.vars, 2).headline, 100 / 6, 1.5);
  assert.deepEqual(b.lesson.steps[2].items.map((item) => item.options.find((o) => o.correct).text), ['18 台', '8 台', '26 台']);
  // 幸存者偏差：留下 80 加 20 得八成；没学会的留下 120 人落回四成；走掉的全算坏 8%，全算好 98%
  const s = await at('survivorship-bias');
  const [, , crowd, stay, gone] = s.lesson.steps;
  assert.deepEqual([crowd.groups[0] + crowd.groups[1], crowd.groups[2] + crowd.groups[3], crowd.groups[0] + crowd.groups[2]], [400, 600, 100]);
  assert.equal(tuneAt(stay, s.lesson.vars, 20).headline, 80);
  assert.equal(tuneAt(stay, s.lesson.vars, 120).headline, 40);
  assert.deepEqual(goalsOf(gone).map((m) => tuneAt(gone, s.lesson.vars, m).headline), [8, 98]);
  assert.equal(tuneAt(gone, s.lesson.vars, s.lesson.vars.m).headline, 40);
});

test('a curve step holds the other sliders still and a fill step needs its table', async () => {
  const lesson = await read('lessons/compounding.json');
  const card = await read('content/compounding.json');
  const broken = (change) => { const copy = structuredClone(lesson); change(copy); return lessonProblems(copy, card).join('\n'); };
  assert.match(broken((l) => { l.steps[2].param = 'zz'; }), /第 3 步：param/);
  assert.match(broken((l) => { l.steps[2].goal = 5; }), /第 3 步：goal/);
  assert.match(broken((l) => { l.steps[2].figure = { kind: 'flow' }; }), /第 3 步：figure/);
  assert.equal(curveSpec({ figure: 'card', param: 'r' }, { figure: null }), null);
  const base = await read('lessons/base-rate.json');
  const baseCard = await read('content/base-rate.json');
  const fill = structuredClone(base);
  fill.steps[2].items[0].cell = [0, 0];
  assert.match(lessonProblems(fill, baseCard).join('\n'), /第 3 步：每个 item 的 cell/);
  delete fill.steps[2].table;
  assert.match(lessonProblems(fill, baseCard).join('\n'), /第 3 步：table/);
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

test('every lesson page reads without scripts: steps, answers, pictures and tables are in the article', async () => {
  const index = await read('content/index.json');
  for (const lesson of await lessons()) {
    const card = await read(`content/${lesson.id}.json`);
    const html = lessonPage(lesson, card, { index });
    const article = html.slice(0, html.indexOf('<script type="application/json" id="lesson">'));
    assert.equal((article.match(/<section class="lstep"/g) ?? []).length, lesson.steps.length, lesson.id);
    lesson.steps.forEach((step, n) => {
      const from = article.indexOf(`id="s${n + 1}"`);
      const part = article.slice(from, n + 1 < lesson.steps.length ? article.indexOf(`id="s${n + 2}"`) : undefined);
      assert.ok(from > 0 && part.includes('data-reveal') === (step.kind !== 'frames' && !(step.kind === 'loop' && !step.reveal)), `${lesson.id} step ${n + 1}`);
      if (step.kind === 'curve') assert.ok(/<svg class="fc"/.test(part) && (/<table class="ltab">/.test(part) || !(curveSpec(step, card).readouts ?? []).length), `${lesson.id} step ${n + 1}: chart and table`);
      if (step.kind === 'fill') assert.equal((part.match(/<td data-cell="\d-\d" class="blank">\?<\/td>/g) ?? []).length, step.items.length, `${lesson.id} step ${n + 1}: the blanks stay blank`);
      if (step.kind === 'matrix') assert.ok(/<table class="lmx" data-matrix>/.test(part), `${lesson.id} step ${n + 1}: the payoff table`);
      if (step.kind === 'loop') assert.ok(/<svg class="lloop"/.test(part) && (part.match(/<li><b>/g) ?? []).length === step.frames.length, `${lesson.id} step ${n + 1}: the loop and every caption`);
      if (step.kind === 'tune') assert.ok(/<table class="ltab">/.test(part), `${lesson.id} step ${n + 1}: table`);
    });
  }
});

test('the home page marks the cards that have a lesson', async () => {
  const index = await read('content/index.json');
  const cards = {};
  for (const e of index.cards) cards[e.id] = await read(`content/${e.id}.json`);
  const plain = listData(index, cards);
  const marked = listData(index, cards, 'zh', { 'bayesian-updating': {} });
  assert.deepEqual(marked.filter((c) => c.lesson).map((c) => c.id), ['bayesian-updating']);
  assert.deepEqual(marked.map(({ lesson, ...rest }) => rest), plain);
  const today = { id: plain[0].id, date: '2026-12-10' };
  const home = homePage(index, marked, { today });
  assert.equal((home.match(/<i class="lm"/g) ?? []).length, 1);
  assert.ok(/贝叶斯更新<i class="lm" title="一步步学" aria-label="一步步学">课<\/i>/.test(home));
  assert.ok(!homePage(index, plain, { today }).includes('class="lm"'));
});

test('an English lesson is a page of its own under /en, linked from the English card, and the sitemap lists both', async () => {
  const { sitemapXml } = await import('../src/render.mjs');
  const map = sitemapXml(['a'], ['math'], { zh: ['a', 'b'], en: ['a'] });
  assert.ok(map.includes('<url><loc>https://models.wuhua.app/learn/a</loc><xhtml:link rel="alternate" hreflang="zh" href="https://models.wuhua.app/learn/a"/><xhtml:link rel="alternate" hreflang="en" href="https://models.wuhua.app/en/learn/a"/>'));
  assert.ok(map.includes('<url><loc>https://models.wuhua.app/en/learn/a</loc><xhtml:link'));
  assert.ok(map.includes('<url><loc>https://models.wuhua.app/learn/b</loc></url>'));
  assert.ok(!map.includes('/en/learn/b'));
  assert.equal(sitemapXml(['a'], ['math']), sitemapXml(['a'], ['math'], { zh: [], en: [] }));
  const enIndex = await read('content/en/index.json');
  const zhIndex = await read('content/index.json');
  for (const lesson of await lessonsIn('en')) {
    const card = await cardIn('en', lesson.id);
    const html = lessonPage(lesson, card, { index: { ...zhIndex, ...enIndex }, lang: 'en', both: true });
    assert.ok(html.includes('<html lang="en"'), lesson.id);
    assert.ok(html.includes(`<link rel="canonical" href="https://models.wuhua.app/en/learn/${lesson.id}">`), lesson.id);
    assert.ok(html.includes(`hreflang="zh" href="https://models.wuhua.app/learn/${lesson.id}"`), lesson.id);
    assert.ok(!/[\u4e00-\u9fff]/.test(html.slice(html.indexOf('<div class="learn'), html.indexOf('<script type="application/json" id="lesson">'))), `${lesson.id}: no Chinese in the English article`);
    const cards = { [card.id]: card };
    for (const w of card.use.with) cards[w.id] = await cardIn('en', w.id);
    const page = cardPage(card, { cards, index: { ...zhIndex, ...enIndex }, lang: 'en', lesson: lessonLink(lesson) });
    assert.ok(page.includes(`<a href="/en/learn/${lesson.id}"><b>Step by step</b>`), lesson.id);
  }
});

test('a matrix step needs a full payoff table and a loop step a ring to walk', async () => {
  const pd = await read('lessons/prisoners-dilemma.json');
  const pdCard = await read('content/prisoners-dilemma.json');
  const at = pd.steps.findIndex((s) => s.kind === 'matrix');
  const broken = (lesson, card, change) => { const copy = structuredClone(lesson); change(copy); return lessonProblems(copy, card).join('\n'); };
  assert.match(broken(pd, pdCard, (l) => { l.steps[at].cells[0].pop(); }), /cells 要每行每列一格/);
  assert.match(broken(pd, pdCard, (l) => { l.steps[at].players = ['你']; }), /要 players/);
  assert.match(broken(pd, pdCard, (l) => { l.steps[at].items[0].mark = [[5, 5]]; }), /mark 要是格子/);
  // the table's numbers are the card's: every cell is one of the payoffs the card states
  const known = new Set(JSON.stringify(pdCard).match(/\d+/g));
  for (const v of pd.steps[at].cells.flat(2)) assert.ok(known.has(String(v)), `payoff ${v}`);
  const fb = await read('lessons/feedback-loops.json');
  const fbCard = await read('content/feedback-loops.json');
  const k = fb.steps.findIndex((s) => s.kind === 'loop');
  assert.match(broken(fb, fbCard, (l) => { l.steps[k].edges.pop(); }), /edges 要和 nodes 一样多/);
  assert.match(broken(fb, fbCard, (l) => { l.steps[k].frames[0].at = 9; }), /帧要 caption 和 at/);
  // the balancing loop in the lesson is the card's own figure
  const tank = fb.steps.find((s) => s.kind === 'loop' && s.nodes.some((n) => n.label === '水位'));
  assert.deepEqual(tank.nodes.map((n) => n.label), fbCard.figure.nodes.map((n) => n.label));
  assert.deepEqual(tank.edges.map((e) => [e.label, e.tone ?? null]), fbCard.figure.edges.map((e) => [e.label, e.tone ?? null]));
  const svg = loopSvg(tank);
  assert.equal((svg.match(/<g class="ln"/g) ?? []).length, 3);
  assert.equal((svg.match(/<g class="le warn"/g) ?? []).length, 1);
});

test('/learn lists every lesson as plain links, in the cards\' order, and the top bar leads there', async () => {
  const { lessonsPage } = await import('../src/lesson.mjs');
  const index = await read('content/index.json');
  const all = Object.fromEntries((await lessons()).map((l) => [l.id, l]));
  const cards = {};
  for (const id of Object.keys(all)) cards[id] = await read(`content/${id}.json`);
  const html = lessonsPage(all, cards, { index });
  const ids = [...html.matchAll(/<li><a href="\/learn\/([a-z-]+)" data-lesson-id="\1" data-steps="(\d+)">/g)].map((m) => m[1]);
  assert.deepEqual(ids, index.cards.map((e) => e.id).filter((id) => all[id]));
  assert.ok(html.includes('<link rel="canonical" href="https://models.wuhua.app/learn">'));
  assert.ok(/<nav><a href="\/timeline">模型年谱<\/a><a href="\/learn" aria-current="page">一步步学<\/a>/.test(html));
  const en = lessonsPage({ compounding: all.compounding }, { compounding: await cardIn('en', 'compounding') }, { index: { ...index, ...(await read('content/en/index.json')) }, lang: 'en' });
  assert.ok(en.includes('<li><a href="/en/learn/compounding" data-lesson-id="compounding"'));
  const { sitemapXml } = await import('../src/render.mjs');
  assert.ok(sitemapXml(['a'], ['math'], { zh: ['a'], en: ['a'] }).includes('<url><loc>https://models.wuhua.app/en/learn</loc>'));
});

test('a number below zero is said the other way round, and a guess cannot start on the answer', async () => {
  assert.deepEqual(turned('多赚', '少赚', -200), { label: '少赚', value: 200, neg: true });
  assert.deepEqual(turned('多赚', '少赚', 200), { label: '多赚', value: 200, neg: false });
  assert.deepEqual(turned('多赚', undefined, -200), { label: '多赚', value: -200, neg: false });
  const step = { negative: { 修比换多花: '修比换少花' } };
  assert.deepEqual(turnedReadouts(step, [{ label: '修比换多花', value: '-300 元' }, { label: '别的', value: '-1' }]),
    [{ label: '修比换少花', value: '300 元', neg: true }, { label: '别的', value: '-1', neg: false }]);
  const lesson = await read('lessons/comparative-advantage.json');
  const card = await read('content/comparative-advantage.json');
  const at = lesson.steps.findIndex((s) => s.kind === 'predict');
  const copy = structuredClone(lesson);
  copy.steps[at].tolerance = Math.abs(copy.steps[at].start - value(copy.steps[at].answer, copy.vars ?? {})) + 1;
  assert.match(lessonProblems(copy, card).join('\n'), /start 不能落在答案的 tolerance 以内/);
  // the pages say it too, without scripts
  const oc = await read('lessons/opportunity-cost.json');
  assert.ok(oc.steps.some((s) => s.headline?.negLabel));
});

test('the service worker keeps the lessons for offline use', async () => {
  const { readFile } = await import('node:fs/promises');
  const sw = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
  for (const file of ['/learn', '/lessons.js', '/lesson.js', '/lesson.mjs']) assert.ok(sw.includes(`'${file}'`), file);
  assert.match(sw, /keepLessons\(\)/);
});
