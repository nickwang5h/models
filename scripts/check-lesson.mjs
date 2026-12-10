// node scripts/check-lesson.mjs <id> [--en] — checks lessons/<id>.json (or lessons/en/<id>.json) against its card, as the
// build does (src/lesson.mjs, docs/lessons.md), and lists the numbers in the lesson that the card does not state.
// Writes nothing. Exits 1 on any format problem.
import { readFile } from 'node:fs/promises';
import { lessonProblems } from '../src/lesson.mjs';

const args = process.argv.slice(2);
const en = args.includes('--en');
const id = args.find((a) => !a.startsWith('--'));
const read = async (path) => JSON.parse(await readFile(new URL(`../${path}`, import.meta.url), 'utf8'));
const lesson = await read(`lessons/${en ? 'en/' : ''}${id}.json`);
const card = await read(`content/${en ? 'en/' : ''}${id}.json`);
const problems = lessonProblems(lesson, card, en ? 'en' : 'zh');
for (const p of problems) console.log(p);
const numbers = (text) => String(text).match(/\d+/g) ?? [];
const onCard = new Set(numbers(JSON.stringify(card)));
const texts = [];
for (const step of lesson.steps ?? []) {
  texts.push(step.title, step.text, step.ask, step.reveal, step.high, step.low);
  for (const item of step.items ?? []) { texts.push(item.prompt); for (const o of item.options ?? []) if (o.correct) texts.push(o.text, o.feedback); }
  for (const g of step.dots?.groups ?? []) texts.push(g.label);
  for (const row of step.table?.rows ?? []) texts.push(row.label, ...row.cells);
  for (const f of step.frames ?? []) texts.push(f.caption, ...(f.legend ?? []).map((l) => l.text));
  for (const row of step.cells ?? []) texts.push(...row.flat());
}
const missing = [...new Set(texts.filter(Boolean).flatMap(numbers))].filter((n) => !onCard.has(n));
console.log(missing.length ? `课文里有、卡上没有的数（错误选项的不算；测试按连续的数字串比对，卡上没有的要改写或删掉）：${missing.join('、')}` : '课文里的数都在卡上');
console.log(problems.length ? `${problems.length} 个格式问题` : '格式通过');
process.exit(problems.length ? 1 : 0);
