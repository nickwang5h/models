// 今日一卡: one card per UTC date, the same on /today, /today.json, /feed.xml, the daily email and the Telegram push.
//
// The pick is a pure function of the date and the set of card ids. Days are counted from EPOCH; every run of
// `ids.length` days is one cycle, and each cycle walks all cards in an order shuffled by a hash of (cycle, id), so no
// card repeats until every card has had its day. The n-th cycle asks each card's n-th question (wrapping around).
// Adding or removing cards changes the length of a cycle and so reshuffles the days that follow; the days already
// published were the same for every reader, which is all that has to agree.
//
// No dependencies and no async: the build, the Pages Functions and the tests all import this file.

export const EPOCH = '2026-10-22';
const DAY = 86400000;

export function isDate(text) {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const time = Date.parse(`${text}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === text;
}

export function utcDate(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

export function addDays(date, n) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
}

export function dayNumber(date) {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${EPOCH}T00:00:00Z`)) / DAY);
}

// FNV-1a, 32 bits, over UTF-16 code units: small, synchronous and the same in every runtime.
export function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

export function cycleOrder(ids, cycle) {
  return [...new Set(ids)].sort((a, b) => hash(`${cycle}:${a}`) - hash(`${cycle}:${b}`) || (a < b ? -1 : a > b ? 1 : 0));
}

// { date, id, cycle } for a date, from the card ids (their order does not matter).
export function dailyPick(ids, date) {
  if (!isDate(date)) throw new Error(`not a date: ${date}`);
  const unique = [...new Set(ids)];
  if (!unique.length) throw new Error('no cards');
  const n = dayNumber(date);
  const cycle = Math.floor(n / unique.length);
  const position = n - cycle * unique.length;
  return { date, id: cycleOrder(unique, cycle)[position], cycle };
}

// The whole day from questions.json with days.json merged in (src/handlers.mjs assetLoader; {id: {name, en, one_line,
// discipline, plain, examples, questions}}): the card, its
// question and one of its examples. The n-th cycle shows each card's n-th example, as it does its questions; a card
// without examples (an older questions.json) gives `example: null`.
export function today(data, date) {
  const { id, cycle } = dailyPick(Object.keys(data), date);
  const card = data[id];
  const nth = (count) => ((cycle % count) + count) % count;
  const questionIndex = nth(card.questions.length);
  const examples = Array.isArray(card.examples) ? card.examples : [];
  const example = examples.length ? examples[nth(examples.length)] : null;
  return { date, id, card, questionIndex, question: card.questions[questionIndex], example };
}

// The cards write a little inline TeX ($0.99^{20}\approx0.82$); the daily channels show text, not KaTeX, so the build
// turns it into plain Unicode (0.99²⁰≈0.82). Only a $…$ span holding \, ^, _ or { counts as math, so prices stay.
const SUPERSCRIPT = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '-': '⁻', '+': '⁺' };
const TEX = { approx: '≈', times: '×', cdot: '·', le: '≤', leq: '≤', ge: '≥', geq: '≥', neq: '≠', pm: '±', infty: '∞', to: '→' };
const raise = (text) => ([...text].every((c) => c in SUPERSCRIPT) ? [...text].map((c) => SUPERSCRIPT[c]).join('') : `^${text}`);
export function texToText(text) {
  return String(text).replace(/\$([^$]*[\\^_{][^$]*)\$/g, (_, tex) => tex
    .replace(/\\([a-zA-Z]+)\s*/g, (all, name) => TEX[name] ?? name)
    .replace(/\\([%$&#_{}])/g, '$1')
    .replace(/\^\{([^{}]*)\}|\^(\S)/g, (_, group, one) => raise(group ?? one))
    .replace(/[{}]/g, ''));
}

// What a day needs from a card beyond its name and questions: the plain explanation and the worked examples, as text.
export function dayText(card) {
  return {
    plain: texToText(card.shallow?.plain ?? ''),
    examples: (card.use?.examples ?? []).map(({ field, title, text }) => ({ field: texToText(field), title: texToText(title), text: texToText(text) })),
  };
}

// The last `days` dates up to and including `date`, newest first, never before EPOCH.
export function recentDates(date, days) {
  return Array.from({ length: days }, (_, n) => addDays(date, -n)).filter((d) => d >= EPOCH);
}

// The answer /today.json gives: everything the Telegram and Discord pushes need, including the correct option, the
// card's plain explanation (`plain`) and the day's example (`example`: {field, title, text} or null).
export function todayJson(day, site) {
  const { date, id, card, questionIndex, question, example = null } = day;
  return {
    date, id, name: card.name, en: card.en ?? '', one_line: card.one_line, discipline: card.discipline ?? '',
    url: `${site}/m/${id}?day=${date}`, page: `${site}/today?date=${date}`, question_index: questionIndex, question,
    // Added later; a consumer that predates them ignores them, and one that reads them falls back when they are empty.
    plain: card.plain ?? '', example,
  };
}

// Seconds until the next UTC midnight, so a cached answer never outlives its day.
export function secondsLeft(now = new Date()) {
  const next = Date.parse(`${addDays(utcDate(now), 1)}T00:00:00Z`);
  return Math.max(1, Math.floor((next - now.getTime()) / 1000));
}
