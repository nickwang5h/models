// /learn (src/lesson.mjs lessonsPage): beside each lesson, how far this reader has got. The list itself is in the page.
import { load } from './lesson.mjs';

const WORDS = {
  zh: { done: '学完了', at: (n, total) => `做到第 ${n} 步，共 ${total} 步` },
  en: { done: 'Done', at: (n, total) => `Step ${n} of ${total}` },
};
const t = WORDS[document.documentElement.lang === 'en' ? 'en' : 'zh'];
for (const a of document.querySelectorAll('[data-lesson-id]')) {
  const total = Number(a.dataset.steps);
  let state;
  try { state = load(localStorage, a.dataset.lessonId, total); } catch { continue; }
  const out = a.querySelector('[data-progress]');
  const done = state.done.length;
  if (state.finished || done === total) { out.textContent = t.done; a.classList.add('fin'); } else if (done > 0) {
    out.textContent = t.at(Math.min(state.at + 1, total), total);
    a.classList.add('going');
    a.style.setProperty('--p', `${(done / total) * 100}%`);
  }
}
