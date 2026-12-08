// node scripts/check-quiz.mjs [--notes] [id …] — the mechanical half of docs/quiz-checklist.md on the Chinese cards'
// scenario questions. Prints every PROBLEM (exit 1 when there is one); --notes also prints the places to read by hand.
import { readFileSync, readdirSync } from 'node:fs';
import { quizProblems } from '../src/quizcheck.mjs';

const args = process.argv.slice(2);
const withNotes = args.includes('--notes');
const named = args.filter((a) => !a.startsWith('--'));
const ids = named.length ? named : readdirSync('content').filter((f) => f.endsWith('.json') && f !== 'index.json').map((f) => f.slice(0, -5));
let problems = 0;
let notes = 0;
for (const id of ids) {
  const found = quizProblems(JSON.parse(readFileSync(`content/${id}.json`, 'utf8')));
  for (const p of found.problems) console.log(`PROBLEM ${p}`);
  if (withNotes) for (const n of found.notes) console.log(`note    ${n}`);
  problems += found.problems.length;
  notes += found.notes.length;
}
console.log(`${ids.length} cards: ${problems} problems, ${notes} notes${withNotes ? '' : ' (--notes to list them)'}`);
process.exit(problems ? 1 : 0);
