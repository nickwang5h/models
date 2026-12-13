// Build dist/ from content/: one page per card, the home page (and one per discipline), review, random and subscribe pages.
// /today, /today.json, /feed.xml and /api/* are Pages Functions (functions/) that read dist/questions.json.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { cardPage, homePage, listData, notFoundPage, reviewPage, robotsTxt, sitemapXml, validate } from './src/render.mjs';
import { subscribePage } from './src/today.mjs';
import { timelinePage } from './src/timeline.mjs';
import { dailyPick, dayText, utcDate } from './src/daily.mjs';
import { checkTranslation } from './src/translation.mjs';
import { existsSync } from 'node:fs';
import { lessonLink, lessonPage, lessonProblems, lessonsPage } from './src/lesson.mjs';
import { shareImages } from './src/shell.mjs';
import { cardJob, pageJob } from './src/og.mjs';
import { chromePath, render as renderShareImages } from './scripts/og-cards.mjs';

const CONTENT = process.env.MODELS_CONTENT ?? 'content';
const questionCounts = (set, ids) => Object.fromEntries(ids.map((id) => [id, set[id].use.questions.length]));
async function writeQuestions(dir, set, ids) {
  await mkdir(join(dir, 'q'), { recursive: true });
  for (const id of ids) await writeFile(join(dir, 'q', `${id}.json`), JSON.stringify({ name: set[id].name, en: set[id].en, discipline: set[id].discipline, one_line: set[id].one_line, questions: set[id].use.questions }));
}
const DIST = 'dist';
// Each page's share image (docs/share-images.md) is drawn at the end of the build, by Chrome. A machine without Chrome
// builds without them and says so; MODELS_OG=off does the same on purpose, and MODELS_OG=require (npm run deploy)
// refuses to build without them.
if (process.env.MODELS_OG === 'require' && !chromePath()) { console.error('MODELS_OG=require：没找到 Chrome，画不了分享图（CHROME=/path/to/chrome）'); process.exit(1); }
const OG = process.env.MODELS_OG !== 'off' && Boolean(chromePath());
shareImages(OG);
const pictures = [];
// Writes a page, and lists its share picture when it has one of its own.
async function page(file, html, key = null, lang = 'zh') {
  await writeFile(file, html);
  if (key) pictures.push(pageJob(key, html, lang));
}

const index = JSON.parse(await readFile(join(CONTENT, 'index.json'), 'utf8'));
const cards = {};
for (const name of await readdir(CONTENT)) {
  if (name.endsWith('.json') && name !== 'index.json') cards[name.slice(0, -5)] = JSON.parse(await readFile(join(CONTENT, name), 'utf8'));
}
const errors = validate(index, cards);
// 一步步学 (docs/lessons.md): lessons/<id>.json, one per card that has a lesson.
const LESSONS = process.env.MODELS_LESSONS ?? 'lessons';
const lessons = {};
if (existsSync(LESSONS)) for (const name of await readdir(LESSONS)) {
  if (!name.endsWith('.json')) continue;
  const lesson = JSON.parse(await readFile(join(LESSONS, name), 'utf8'));
  if (lesson.id !== name.slice(0, -5)) errors.push(`lesson ${name}：文件名和 id（${lesson.id}）不一致`);
  else if (!cards[lesson.id]) errors.push(`lesson ${name}：没有这张卡`);
  else { lessons[lesson.id] = lesson; errors.push(...lessonProblems(lesson, cards[lesson.id])); }
}
const lessonOf = (id) => (lessons[id] ? lessonLink(lessons[id]) : null);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}

await rm(DIST, { recursive: true, force: true });
await mkdir(join(DIST, 'm'), { recursive: true });
await mkdir(join(DIST, 'd'), { recursive: true });
await mkdir(join(DIST, 'fig'), { recursive: true });
await cp('public', DIST, { recursive: true });
await cp('src/daily.mjs', join(DIST, 'daily.mjs'));   // the browser picks today's card the same way the Functions do

const list = listData(index, cards, 'zh', lessons);
const order = list.map((c) => c.id);
const total = order.length;
// The first paint of the home page shows the build day's card; app.js redraws it for the reader's day.
const date = utcDate();
const today = { id: dailyPick(order, date).id, date };
for (const id of order) await writeFile(join(DIST, 'm', `${id}.html`), cardPage(cards[id], { cards, index, lesson: lessonOf(id) }));
for (const id of order) pictures.push(cardJob(cards[id], { index }));
await mkdir(join(DIST, 'learn'), { recursive: true });
// English lessons (lessons/en/<id>.json) are read here so a Chinese page knows whether it has an English half.
const enLessons = {};
if (existsSync(join(LESSONS, 'en'))) for (const name of await readdir(join(LESSONS, 'en'))) {
  if (name.endsWith('.json')) enLessons[name.slice(0, -5)] = JSON.parse(await readFile(join(LESSONS, 'en', name), 'utf8'));
}
for (const id of Object.keys(lessons)) await page(join(DIST, 'learn', `${id}.html`), lessonPage(lessons[id], cards[id], { index, both: Boolean(enLessons[id]) }), `learn/${id}`);
await page(join(DIST, 'learn.html'), lessonsPage(lessons, cards, { index }), 'learn');
// Each figure on its own, for the home page when the reader's day has a different card than the build's.
for (const id of order) if (cards[id].figure) await writeFile(join(DIST, 'fig', `${id}.json`), JSON.stringify(cards[id].figure));
const figure = cards[today.id].figure ?? null;
for (const d of index.disciplines) await page(join(DIST, 'd', `${d.id}.html`), homePage(index, list, { discipline: d.id, today, figure }), `d/${d.id}`);
await writeFile(join(DIST, 'index.html'), homePage(index, list, { today, figure }));
await writeFile(join(DIST, 'random.html'), homePage(index, list, { today, figure, random: true }));
await page(join(DIST, 'review.html'), reviewPage(total, index.disciplines, 'zh', questionCounts(cards, order)), 'review');
await page(join(DIST, 'subscribe.html'), subscribePage(total), 'subscribe');
await page(join(DIST, 'timeline.html'), timelinePage(index, cards), 'timeline');
await writeFile(join(DIST, '404.html'), notFoundPage(total));
await writeFile(join(DIST, 'robots.txt'), robotsTxt());
await writeFile(join(DIST, 'ids.json'), JSON.stringify(order));
await writeFile(join(DIST, 'questions.json'), JSON.stringify(Object.fromEntries(order.map((id) => [id, { name: cards[id].name, en: cards[id].en, discipline: cards[id].discipline, one_line: cards[id].one_line, questions: cards[id].use.questions }]))));
// The rest of the day (src/daily.mjs): each card's plain explanation and examples. Only the Functions read it, merged
// into questions.json (assetLoader), so the copy of questions.json the browser keeps offline does not grow.
const daysJson = (deck) => JSON.stringify(Object.fromEntries(order.map((id) => [id, dayText(deck[id])])));
await writeFile(join(DIST, 'days.json'), daysJson(cards));
// The browser needs far less than questions.json (the Functions' copy): how many questions each card has (the review
// count, the review queue) and, for the questions it shows, one card's questions at a time.
await writeFile(join(DIST, 'qn.json'), JSON.stringify(questionCounts(cards, order)));
await writeQuestions(DIST, cards, order);
console.log(`构建 ${total} 张卡、${index.disciplines.length} 个学科到 ${DIST}/`);

// English under /en: content/en/<id>.json (the same cards, translated, each with its story line in `story`) and
// content/en/index.json (the disciplines' names). Every card must be there and match its original (src/translation.mjs);
// MODELS_EN_PARTIAL=1 builds a preview with the Chinese card standing in for any not yet translated.
const EN = join(CONTENT, 'en');
if (existsSync(join(EN, 'index.json'))) {
  const overlay = JSON.parse(await readFile(join(EN, 'index.json'), 'utf8'));
  const partial = process.env.MODELS_EN_PARTIAL === '1';
  const en = {};
  const problems = [];
  let stand = 0;
  for (const id of order) {
    const file = join(EN, `${id}.json`);
    if (!existsSync(file)) {
      if (partial) { en[id] = { ...cards[id], en: cards[id].name }; stand++; continue; }
      problems.push(`${id}: no English card`);
      continue;
    }
    let card = null;
    let found = [];
    try { card = JSON.parse(await readFile(file, 'utf8')); found = checkTranslation(cards[id], card).problems; } catch (error) { found = [`${id}: ${error.message}`]; }
    if (found.length && partial) { console.warn(`(preview) ${id} stays Chinese: ${found[0]}`); en[id] = { ...cards[id], en: cards[id].name }; stand++; continue; }
    en[id] = card;
    problems.push(...found);
  }
  const enIndex = {
    disciplines: index.disciplines.map((d) => ({ ...d, ...overlay.disciplines.find((o) => o.id === d.id) })),
    cards: index.cards.map((e) => ({ ...e, name: en[e.id]?.name, en: en[e.id]?.en, one_line: en[e.id]?.one_line, story: en[e.id]?.story ?? overlay.cards?.[e.id]?.story ?? (partial ? e.story : '') })),
  };
  if (!partial) for (const e of enIndex.cards) if (!e.story && index.cards.find((c) => c.id === e.id).story) problems.push(`${e.id}: no English story line in content/en/index.json`);
  problems.push(...validate(enIndex, en));
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  const OUT = join(DIST, 'en');
  for (const dir of ['m', 'd', 'fig']) await mkdir(join(OUT, dir), { recursive: true });
  for (const [id, lesson] of Object.entries(enLessons)) {
    if (lesson.id !== id || !en[id] || !lessons[id]) problems.push(`lesson en/${id}.json：要和文件名一致，并且有对应的卡和中文课`);
    else problems.push(...lessonProblems(lesson, en[id], 'en'));
  }
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  await mkdir(join(OUT, 'learn'), { recursive: true });
  for (const [id, lesson] of Object.entries(enLessons)) await page(join(OUT, 'learn', `${id}.html`), lessonPage(lesson, en[id], { index: enIndex, lang: 'en', both: true }), `learn/${id}`, 'en');
  await page(join(OUT, 'learn.html'), lessonsPage(enLessons, en, { index: enIndex, lang: 'en' }), 'learn', 'en');
  const enList = listData(enIndex, en, 'en', enLessons);
  const zhEntry = Object.fromEntries(index.cards.map((e) => [e.id, e]));
  for (const id of order) await writeFile(join(OUT, 'm', `${id}.html`), cardPage(en[id], { cards: en, index: enIndex, lang: 'en', zh: { card: cards[id], entry: zhEntry[id] }, lesson: enLessons[id] ? lessonLink(enLessons[id]) : null }));
  for (const id of order) pictures.push(cardJob(en[id], { index: enIndex, lang: 'en', zhEntry: zhEntry[id] }));
  for (const id of order) if (en[id].figure) await writeFile(join(OUT, 'fig', `${id}.json`), JSON.stringify(en[id].figure));
  const enFigure = en[today.id].figure ?? null;
  for (const d of enIndex.disciplines) await page(join(OUT, 'd', `${d.id}.html`), homePage(enIndex, enList, { discipline: d.id, today, figure: enFigure, lang: 'en' }), `d/${d.id}`, 'en');
  await writeFile(join(OUT, 'index.html'), homePage(enIndex, enList, { today, figure: enFigure, lang: 'en' }));
  await writeFile(join(OUT, 'random.html'), homePage(enIndex, enList, { today, figure: enFigure, random: true, lang: 'en' }));
  await page(join(OUT, 'review.html'), reviewPage(total, enIndex.disciplines, 'en', questionCounts(en, order)), 'review', 'en');
  await page(join(OUT, 'timeline.html'), timelinePage(enIndex, en, { lang: 'en' }), 'timeline', 'en');
  await writeFile(join(OUT, 'qn.json'), JSON.stringify(questionCounts(en, order)));
  await writeQuestions(OUT, en, order);
  await writeFile(join(OUT, 'questions.json'), JSON.stringify(Object.fromEntries(order.map((id) => [id, { name: en[id].name, en: en[id].en, discipline: en[id].discipline, one_line: en[id].one_line, questions: en[id].use.questions }]))));
  await writeFile(join(OUT, 'days.json'), daysJson(en));
  // Listed only once the English half exists, since every entry names both.
  if (!partial) await writeFile(join(DIST, 'sitemap.xml'), sitemapXml(order, index.disciplines.map((d) => d.id), { zh: Object.keys(lessons), en: Object.keys(enLessons) }));
  console.log(`English: ${total - stand} cards${stand ? ` (${stand} still in Chinese)` : ''} to ${OUT}/`);
}

// The share images, last: one for each card and each page that named one, in both languages.
if (OG) {
  const { drawn, kept, misfits } = await renderShareImages(pictures, { dist: DIST });
  if (misfits.length) { console.error(`share images whose words do not fit: ${misfits.join(', ')}`); process.exit(1); }
  console.log(`分享图 ${pictures.length} 张：新画 ${drawn}，沿用 ${kept}`);
} else console.log(`分享图：没画（${process.env.MODELS_OG === 'off' ? 'MODELS_OG=off' : '没找到 Chrome'}），各页用站图 og.png`);
