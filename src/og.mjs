// What goes on a page's share image (docs/share-images.md): the words the page itself opens with. scripts/og-card.html
// draws them and scripts/og-cards.mjs runs Chrome. Only the build reads this file.
import { figureSvg } from '../public/figure.mjs';
import { storyYear } from './render.mjs';
import { imagePath } from './shell.mjs';

// 'plain' is the card's head alone; 'figure' sets the card's own figure beside it.
export const LAYOUT = process.env.MODELS_OG_LAYOUT ?? 'figure';
const SITE = { zh: '思维模型', en: 'Mental Models' };
const HOST = { zh: 'models.wuhua.app', en: 'models.wuhua.app/en' };
const BOX = [470, 300];   // the room a figure has on the picture

// The figure as the picture shows it: the phone drawing, whose words are larger for its size. A flow has two
// drawings, across and down; the one that can be shown larger in the box is used.
function pictureFigure(spec) {
  const scale = (svg) => { const [, , w, h] = svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number); return Math.min(BOX[0] / w, BOX[1] / h); };
  const narrow = figureSvg(spec, { size: 'narrow' });
  if (spec.kind !== 'flow') return narrow;
  const wide = figureSvg(spec, { size: 'wide' });
  return scale(wide) > scale(narrow) ? wide : narrow;
}

// A card's picture. `zhEntry` is the Chinese index entry of an English card: the story's year is read from it.
export function cardJob(card, { index, lang = 'zh', zhEntry = null, layout = LAYOUT }) {
  const discipline = index.disciplines.find((d) => d.id === card.discipline);
  const entry = index.cards.find((e) => e.id === card.id);
  const figure = layout === 'figure' && card.figure ? { kind: card.figure.kind, title: card.figure.title ?? '', svg: pictureFigure(card.figure) } : null;
  return { out: imagePath(lang, `m/${card.id}`), data: { lang, layout, crumbs: [SITE[lang], discipline.title], year: storyYear(zhEntry ?? entry, lang) ?? '', name: card.name, sub: card.en ?? '', line: card.one_line, site: HOST[lang], figure } };
}

// A page that is not a card, from the page as built: its <title> ("锚定 · 一步步学 · 思维模型") gives the name and
// the section it sits in, its description the line. So the picture says what the link preview's text says.
const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
export function pageJob(key, html, lang = 'zh') {
  const parts = unescape(html.match(/<title>([^<]*)<\/title>/)[1]).split(' · ');
  const line = unescape(html.match(/<meta name="description" content="([^"]*)">/)[1]);
  const name = parts[0];
  const crumbs = parts.length > 1 ? [SITE[lang], ...parts.slice(1, -1)] : [SITE[lang]];
  return { out: imagePath(lang, key), data: { lang, layout: 'plain', crumbs, year: '', name, sub: '', line, site: HOST[lang], figure: null } };
}
