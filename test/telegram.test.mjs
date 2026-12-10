// ops/models-daily.py sends the card that /today.json names: run its dry run against a local server answering with
// the real handler, and check it announces the same card and question.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { execFile, execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createTodayJsonHandler } from '../src/handlers.mjs';
import { today } from '../src/daily.mjs';

const python = (() => { try { execFileSync('python3', ['--version']); return true; } catch { return false; } })();

const question = { stem: '情境', question: '怎么办？', explain: '解析', options: [0, 1, 2, 3].map((k) => ({ text: `选项${k}`, correct: k === 1, feedback: `反馈${k}` })) };
const data = Object.fromEntries(['a', 'b', 'c', 'd'].map((id) => [id, { name: `卡${id}`, en: 'En', discipline: 'math', one_line: `一句 ${id}`, questions: [question] }]));

// The script's --dry-run against a local server that answers /today.json from `cards` with the real handler.
async function dryRuns(cards, dates) {
  const handler = createTodayJsonHandler({ load: async () => cards, site: 'https://models.wuhua.app' });
  const server = createServer(async (req, res) => {
    const response = await handler(new Request(`http://localhost${req.url}`));
    res.writeHead(response.status, { 'content-type': response.headers.get('content-type') });
    res.end(await response.text());
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    const script = fileURLToPath(new URL('../ops/models-daily.py', import.meta.url));
    const outs = [];
    for (const date of dates) {
      outs.push(await new Promise((resolve, reject) => execFile('python3', ['-I', script, '--dry-run', '--date', date],
        { env: { ...process.env, MODELS_SITE: `http://127.0.0.1:${port}` } }, (error, stdout) => (error ? reject(error) : resolve(stdout)))));
    }
    return outs;
  } finally {
    server.close();
  }
}

test('the Telegram push announces the card of /today.json', { skip: !python && 'python3 not found' }, async () => {
  const dates = ['2026-10-22', '2027-01-09'];
  const outs = await dryRuns(data, dates);
  dates.forEach((date, n) => {
    const out = outs[n];
    const day = today(data, date);
    assert.ok(out.startsWith(`${date} ${day.id}`), out);
    assert.ok(out.includes(`今日模型：${day.card.name}`));
    assert.ok(out.includes(`https://models.wuhua.app/m/${day.id}`));
    assert.match(out, /"correct_option_id": 1/);
    assert.doesNotMatch(out, /道理|举一反三/);   // a /today.json without plain or example: the short intro as before
  });
});

test('the Telegram intro gives the reason and the day\'s example, escaped, and stays within 4096 characters', { skip: !python && 'python3 not found' }, async () => {
  const examples = [{ field: '医疗', title: '外科 <医生>', text: '例子 & 正文' }, { field: '渔业', title: '渔获', text: '长'.repeat(5000) }];
  const rich = Object.fromEntries(Object.entries(data).map(([id, card]) => [id, { ...card, plain: `道理 ${id} <i>`, examples }]));
  // 2026-10-22 is cycle 0 (the first example); 2026-10-26, four cards later, is cycle 1, whose example is too long.
  const [first, second] = await dryRuns(rich, ['2026-10-22', '2026-10-26']);
  const day = today(rich, '2026-10-22');
  const intro = first.slice(first.indexOf('\n') + 1, first.indexOf('\n {'));
  assert.ok(intro.includes(`<b>道理</b>\n道理 ${day.id} &lt;i&gt;\n\n<b>举一反三 · 医疗：外科 &lt;医生&gt;</b>\n例子 &amp; 正文\n\n<a href=`), intro);
  const long = second.slice(second.indexOf('\n') + 1, second.indexOf('\n {'));
  assert.ok(long.includes('<b>举一反三 · 渔业：渔获</b>\n长长') && long.includes('长…\n\n<a href='), long.slice(-300));
  assert.ok(long.length <= 4096, String(long.length));
});

test('the script reads its secrets from a file outside the repository and never embeds one', async () => {
  const source = await readFile(new URL('../ops/models-daily.py', import.meta.url), 'utf8');
  assert.match(source, /expanduser\('~\/vps-msg\.env'\)/);
  assert.doesNotMatch(source, /\d{8,}:[A-Za-z0-9_-]{30,}|re_[A-Za-z0-9]{16,}/);
});
