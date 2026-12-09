// 「后来」(docs/later.md): the optional `later` field, its checks and its block on the card page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { laterBlock, laterProblems, yearText } from '../src/render.mjs';
import { checkTranslation } from '../src/translation.mjs';

const good = {
  born: 1984,
  status: 'refined',
  now: '先合作，对方怎样你就怎样，但给失手留余地。',
  steps: [
    { year: 1992, who: '诺瓦克、西格蒙德', text: '加入失误以后，偶尔原谅一次的打法胜出。', src: 'Nowak & Sigmund 1992, Nature 355' },
    { year: 1993, who: '诺瓦克、西格蒙德', text: '赢了不变、输了就换。', src: 'Nowak & Sigmund 1993, Nature 364' },
  ],
};

test('a card without later, and a well-formed later, pass', () => {
  assert.deepEqual(laterProblems(undefined), []);
  assert.deepEqual(laterProblems(good), []);
  assert.deepEqual(laterProblems({ ...good, steps: [] }), []);
  assert.deepEqual(laterProblems({ ...good, born: -350 }), []);
});

test('bad later fields are named', () => {
  assert.match(laterProblems({ ...good, status: 'old' }).join(), /status/);
  assert.match(laterProblems({ ...good, now: ' ' }).join(), /now/);
  assert.match(laterProblems({ ...good, born: '1984' }).join(), /born/);
  assert.match(laterProblems({ ...good, steps: [good.steps[1], good.steps[0]] }).join(), /比上一步早/);
  assert.match(laterProblems({ ...good, steps: [{ ...good.steps[0], year: 1900 }] }).join(), /早于 born/);
  assert.match(laterProblems({ ...good, steps: [{ ...good.steps[0], src: '' }] }).join(), /src/);
  assert.match(laterProblems({ ...good, steps: Array(5).fill(good.steps[0]) }).join(), /0–4/);
});

test('the block shows the status, the line for today and every step in order', () => {
  const html = laterBlock(good, 'zh');
  assert.match(html, /data-status="refined"/);
  assert.match(html, /修正和推广/);
  assert.match(html, /给失手留余地/);
  assert.ok(html.indexOf('1992') < html.indexOf('1993'));
  assert.match(laterBlock(good, 'en'), /Refined/);
  assert.equal(yearText(-350, 'zh'), '前 350');
  assert.equal(yearText(-350, 'en'), '350 BC');
});

test('a translation keeps born, status, step years and sources', () => {
  const zh = { id: 'x', later: good };
  const en = { id: 'x', later: { ...good, now: 'Cooperate first; forgive a slip.', steps: good.steps.map((s) => ({ ...s, who: 'Nowak and Sigmund', text: 'x' })) } };
  const shape = (problems) => problems.filter((p) => p.includes('later'));
  const check = (a, b) => { try { return shape(checkTranslation({ ...minimal, ...a }, { ...minimal, ...b }).problems); } catch { return ['threw']; } };
  assert.deepEqual(check(zh, en), []);
  assert.match(check(zh, { ...en, later: { ...en.later, status: 'holds' } }).join(), /later/);
  assert.match(check(zh, { id: 'x' }).join(), /later added or dropped/);
});

const minimal = {
  discipline: 'games', name: '名', en: '名',
  shallow: { scene: 'a', plain: 'a' }, deep: { mechanism: 'a', origin: 'a', limits: 'a' },
  use: { uses: [], examples: [], ask: [], with: [], questions: [] },
};
