// The mechanical half of docs/quiz-checklist.md (src/quizcheck.mjs): what each check catches, what it lets through,
// and that no card in content/ has a question the script calls a problem.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bigrams, overlap, sharedPhrase, quizProblems } from '../src/quizcheck.mjs';

const option = (text, correct = false, feedback = '这样想漏了关键的一步。') => ({ text, correct, feedback });
const card = (q) => ({ id: 'demo', name: '可信承诺', en: 'Credible Commitment', use: { questions: [q] } });
const fine = {
  stem: '你代表一家装修公司投标。公司规定报价低于 80 万元不得上报，这条规定总经理也改不了。甲方采购开会时反复要求降到 70 万元。',
  question: '你想让甲方别再压价，下面哪一步最有效？',
  options: [
    option('反复强调价格真的降不下去了。'),
    option('把那条改不了的内部规定原文拿给他看。', true),
    option('先降到 75 万元表示诚意，再说不能降。'),
    option('请总经理出面保证施工质量。'),
  ],
  explain: '甲方看不到你们的底线，只听你说降不了，就会估计你们还会让。因为再压一次可能又省几万元，所以他会接着压。把改不了的规定摆出来，他才知道再压也拿不到，于是不再压。',
};

test('bigrams skip punctuation and pairs of common characters', () => {
  assert.deepEqual([...bigrams('他不知道。')], ['不知', '知道']);
  assert.equal(overlap('甲方不知道', '甲方不知道这条规定'), 1);
  assert.equal(overlap('', '甲方'), 0);
});

test('sharedPhrase finds the longest run the option copies from the stem', () => {
  assert.equal(sharedPhrase('甲方不知道这条规定，仍按让步估计。', '甲方采购负责人不知道这条规定，开会时反复压价。'), '不知道这条规定');
  assert.equal(sharedPhrase('完全无关', '甲方采购'), '');
});

test('a clean question has no problems and no notes about the answer or the distractors', () => {
  const { problems, notes } = quizProblems(card(fine));
  assert.deepEqual(problems, []);
  assert.deepEqual(notes, []);
});

test('the model name in a stem or an option is a problem', () => {
  const q = { ...fine, question: '用可信承诺的眼光看，哪一步最有效？' };
  assert.match(quizProblems(card(q)).problems.join('\n'), /模型名「可信承诺」/);
});

test('a right option copied from the stem is a problem', () => {
  const q = {
    ...fine,
    stem: '甲方采购不知道这条规定，开会时反复要求降价。',
    question: '他为什么继续压价？',
    options: [option('甲方采购不知道这条规定。', true), option('他更看重质量。'), option('他想拖时间。'), option('预算被砍了。')],
  };
  assert.match(quizProblems(card(q)).problems.join('\n'), /照抄题面/);
});

test('a short phrase lifted from the stem into the right option is a note', () => {
  const q = {
    ...fine,
    options: [option('他觉得公司会垫钱。'), option('他根本不知道总经理也改不了这件事，只当你在吓唬。', true), option('他嫌你们报价太高。'), option('他在等别家报价。')],
  };
  assert.match(quizProblems(card(q)).notes.join('\n'), /原样搬了题面的「总经理也改不了」/);
});

test('a question that asks why something did not happen is a note', () => {
  assert.match(quizProblems(card({ ...fine, question: '这条规定为什么没挡住他的压价？' })).notes.join('\n'), /预设/);
});

test('a distractor ruled out because the stem says otherwise is a problem; one ruled out as unsupported is a note', () => {
  const against = { ...fine, options: fine.options.map((o, n) => (n === 0 ? option(o.text, false, '题里写明规定改不了。') : o)) };
  assert.match(quizProblems(card(against)).problems.join('\n'), /干扰项 A 和题面矛盾/);
  const unsupported = { ...fine, options: fine.options.map((o, n) => (n === 3 ? option(o.text, false, '题里没有提到质量。') : o)) };
  assert.match(quizProblems(card(unsupported)).notes.join('\n'), /干扰项 D 靠「题里没说」排除/);
});

test('a right option much longer than the rest, and a one-sentence explanation, are notes', () => {
  const q = { ...fine, options: fine.options.map((o) => (o.correct ? option('把那条改不了的内部规定原文拿给他看，并说明连总经理也无权改动、低报的人要自己补差价。', true) : o)), explain: '规定要让对方看见。' };
  const notes = quizProblems(card(q)).notes.join('\n');
  assert.match(notes, /看长短会不会泄露答案/);
  assert.match(notes, /解释只有一句/);
});

test('no card in content/ has a question the script calls a problem', async () => {
  const dir = fileURLToPath(new URL('../content/', import.meta.url));
  const problems = [];
  for (const name of await readdir(dir)) {
    if (!name.endsWith('.json') || name === 'index.json') continue;
    problems.push(...quizProblems(JSON.parse(await readFile(join(dir, name), 'utf8'))).problems);
  }
  assert.deepEqual(problems, []);
});
