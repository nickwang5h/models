// Mechanical checks on a card's scenario questions (use.questions), the part of docs/quiz-checklist.md a script can
// see. `problems` are near-certain faults: fix them. `notes` point at places a person has to read with the checklist;
// most of them turn out fine. The checks only look at the Chinese card.

// Characters too common to say anything about overlap between two texts.
const STOP = new Set('的了是在和就也都会把被让这那你他她它们个一不有对到与及或而但所以因为如果为着过还又再很更最能要该得地吗呢吧啊'.split(''));
const HAN_OR_DIGIT = /[一-鿿0-9]/;

// The two-character pieces of a text, skipping punctuation and pairs made only of common characters.
export function bigrams(text) {
  const chars = [...String(text)].filter((c) => HAN_OR_DIGIT.test(c));
  const out = new Set();
  for (let n = 0; n + 1 < chars.length; n++) {
    const pair = chars[n] + chars[n + 1];
    if (STOP.has(chars[n]) && STOP.has(chars[n + 1])) continue;
    out.add(pair);
  }
  return out;
}

// How much of `text` is already in `source`: the share of its bigrams found there (0 when it has none).
export function overlap(text, source) {
  const mine = bigrams(text);
  if (!mine.size) return 0;
  const theirs = bigrams(source);
  let hit = 0;
  for (const b of mine) if (theirs.has(b)) hit++;
  return hit / mine.size;
}

// The longest run of characters (punctuation dropped) that `text` takes over unchanged from `source`.
export function sharedPhrase(text, source) {
  const a = [...String(text)].filter((c) => HAN_OR_DIGIT.test(c));
  const b = [...String(source)].filter((c) => HAN_OR_DIGIT.test(c)).join('');
  let best = '';
  for (let i = 0; i < a.length; i++) {
    for (let j = i + best.length + 1; j <= a.length; j++) {
      const piece = a.slice(i, j).join('');
      if (!b.includes(piece)) break;
      best = piece;
    }
  }
  return best;
}

const sentences = (text) => String(text).split(/[。！？]/).map((s) => s.trim()).filter(Boolean);
const length = (text) => [...String(text)].filter((c) => !/\s/.test(c)).length;

// A question asking why something did not happen presumes the reader expected it to.
const WHY_NOT = /为什么(没|不|没有|还|仍|依然|照样|反而)|怎么(没|不|还)/;
// A wrong option's feedback that rules it out by pointing at the stem: the option is excluded by reading.
const NOT_IN_STEM = /题(里|面|中|目)(并)?(没|未|只字未|也没)|题里没有|没有任何.{0,6}(信息|线索|迹象)/;
// A wrong option that contradicts the stem outright can be struck without understanding anything.
const AGAINST_STEM = /题(里|面|中)(明明|已经|写明|说了|明确)|而题(里|面)/;
// Words that make an explanation read like a report (knowledge-compiler/style.md §3).
const REPORT_WORDS = /情况|方面|层面|过程|进行|实现|对应|相应|具有.{1,4}性/g;
// Joints that carry a chain of causes; an explanation of several sentences with none of them usually skips steps.
const JOINTS = /因为|所以|于是|因此|就|才|这样|一旦|如果|只要|结果|可是|但|而|反而|等于|也就是说/;

export function quizProblems(card) {
  const problems = [];
  const notes = [];
  const id = card.id;
  const names = [card.name, card.en].filter(Boolean);
  (card.use?.questions ?? []).forEach((q, n) => {
    const at = `${id}#${n}`;
    const options = q.options ?? [];
    const right = options.find((o) => o.correct);
    const wrong = options.filter((o) => !o.correct);
    const asked = [q.stem, q.question, ...options.map((o) => o.text)].join('\n');
    for (const name of names) if (name && asked.toLowerCase().includes(name.toLowerCase())) problems.push(`${at}: 题面或选项里出现了模型名「${name}」`);
    if (!right) return;

    // 1. The answer's key fact is already in the stem.
    const own = overlap(right.text, q.stem);
    const others = Math.max(0, ...wrong.map((o) => overlap(o.text, q.stem)));
    const phrase = sharedPhrase(right.text, q.stem);
    const rivals = Math.max(0, ...wrong.map((o) => [...sharedPhrase(o.text, q.stem)].length));
    if (own >= 0.6 && own - others >= 0.25) problems.push(`${at}: 正确选项的 ${Math.round(own * 100)}% 照抄题面（干扰项最多 ${Math.round(others * 100)}%），读题就能答`);
    else if ([...phrase].length >= 6 && [...phrase].length >= rivals + 3) notes.push(`${at}: 正确选项原样搬了题面的「${phrase}」，干扰项没有这样的句子；看答案是不是已经写在题面里`);
    else if (own >= 0.45 && own - others >= 0.2) notes.push(`${at}: 正确选项和题面重合 ${Math.round(own * 100)}%，比干扰项高 ${Math.round((own - others) * 100)} 个百分点`);

    // 2. The question presumes something the scene never set up.
    if (WHY_NOT.test(q.question)) notes.push(`${at}: 问法「${q.question}」预设了读者本来期待它发生，看情境里有没有这个期待`);

    // 3. Distractors that reading alone rules out.
    wrong.forEach((o) => {
      const k = 'ABCD'[options.indexOf(o)];
      if (AGAINST_STEM.test(o.feedback)) problems.push(`${at}: 干扰项 ${k} 和题面矛盾（反馈：「${o.feedback.slice(0, 30)}…」），读一眼就能排除`);
      else if (NOT_IN_STEM.test(o.feedback)) notes.push(`${at}: 干扰项 ${k} 靠「题里没说」排除，看它对应的是不是一个真实的误解`);
    });

    // 4. The right option gives itself away by its length.
    const lengths = wrong.map((o) => length(o.text));
    const mine = length(right.text);
    if (mine > 1.4 * Math.max(...lengths) || mine < 0.6 * Math.min(...lengths)) notes.push(`${at}: 正确选项 ${mine} 字，干扰项 ${Math.min(...lengths)}–${Math.max(...lengths)} 字，看长短会不会泄露答案`);

    // 5. The explanation: a chain of causes in plain words.
    const steps = sentences(q.explain);
    if (steps.length < 2) notes.push(`${at}: 解释只有一句，看因果链有没有跳步`);
    else if (!JOINTS.test(q.explain)) notes.push(`${at}: 解释没有一个表示因果的连接词，看每一步是不是接得上`);
    const report = [...new Set(String(q.explain).match(REPORT_WORDS) ?? [])];
    if (report.length) notes.push(`${at}: 解释里有公文腔的词：${report.join('、')}`);
  });
  return { problems, notes };
}
