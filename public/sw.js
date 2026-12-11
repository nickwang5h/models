// Offline use and "add to home screen". Pages come fresh from the network when it answers in time, else from the copy kept here;
// after install every card is fetched in the background, so the whole lattice reads offline. Progress stays in localStorage.
const CACHE = 'models-v17';
const SHELL = ['/', '/style.css', '/app.js', '/progress.mjs', '/quiz.mjs', '/display.mjs', '/keys.mjs', '/list.mjs', '/daily.mjs', '/figure.mjs', '/figs.js', '/i18n.mjs', '/questions.json', '/qn.json', '/ids.json', '/review', '/icon.svg', '/timeline', '/timeline.js', '/timeline.mjs',
  // the cards' hands-on simulations (public/sims/list.mjs), so they play offline too
  '/sims.js', '/sims/kit.mjs', ...['compounding', 'survivorship-bias', 'repeated-games', 'network-effects', 'feedback-loops', 'regression-to-mean', 'base-rate', 'entropy', 'half-life',
    'simpsons-paradox', 'winners-curse', 'lindy-effect', 'braess-paradox', 'absolute-vs-relative-risk', 'information-cascades', 'stable-matching', 'critical-mass', 'explore-exploit', 'time-delays', 'hotelling-competition', 'kelly-criterion', 'local-optimum', 'law-of-large-numbers', 'supply-demand', 'price-discrimination', 'selection-bias-berkson', 'nash-equilibrium', 'mechanism-design', 'path-dependence', 'schelling-segregation', 'backward-induction', 'queueing-theory', 'pareto-efficiency', 'optimal-stopping', 'liquidity', 'central-limit-theorem', 'replication-publication-bias', 'bottlenecks', 'comparative-advantage', 'redundancy', 'median-vs-mean', 'luck-and-skill', 'tragedy-of-commons'].map((id) => `/sims/${id}.mjs`),
  // 一步步学: the list of lessons and the two scripts a lesson runs on; the lessons themselves are fetched like the cards
  '/learn', '/lessons.js', '/lesson.js', '/lesson.mjs',
  '/fonts/inter-latin.woff2',
  '/icons/icon-192.png', '/manifest.webmanifest'];
const WAIT = 3000;   // after this long without the network, the kept copy is shown
const KATEX = 'https://cdnjs.cloudflare.com/ajax/libs/KaTeX/';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL.map((file) => new Request(file, {cache: 'reload'})))).then(() => self.skipWaiting()));
});

// Every card, a few at a time; a failure leaves that card to be kept when it is first read.
async function keepCards() {
  const cache = await caches.open(CACHE);
  const ids = await (await fetch('/ids.json')).json();
  for (let start = 0; start < ids.length; start += 6) {
    await Promise.all(ids.slice(start, start + 6).map(async (id) => {
      const url = `/m/${id}`;
      if (await cache.match(url)) return;
      const response = await fetch(url).catch(() => null);
      if (response?.ok) await cache.put(url, response);
    }));
  }
}

// Every lesson, the same way. There is no list of them as data: the kept /learn page links to each one.
async function keepLessons() {
  const cache = await caches.open(CACHE);
  const page = await ((await cache.match('/learn')) ?? await fetch('/learn')).text();
  const urls = [...new Set(page.match(/\/learn\/[a-z0-9-]+(?=")/g) ?? [])];
  for (let start = 0; start < urls.length; start += 6) {
    await Promise.all(urls.slice(start, start + 6).map(async (url) => {
      if (await cache.match(url)) return;
      const response = await fetch(url).catch(() => null);
      if (response?.ok) await cache.put(url, response);
    }));
  }
}

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key.startsWith('models-') && key !== CACHE).map((key) => caches.delete(key))))
    .then(() => self.clients.claim())
    .then(() => { keepLessons().catch(() => {}).then(() => keepCards()).catch(() => {}); }));
});

async function fresh(request) {
  const cache = await caches.open(CACHE);
  const network = fetch(request).then((response) => {
    if (response.ok) cache.put(request, response.clone());
    return response;
  });
  const late = new Promise((resolve) => setTimeout(resolve, WAIT));
  const first = await Promise.race([network.catch(() => null), late]);
  if (first) return first;
  return (await cache.match(request, {ignoreSearch: true})) ?? network;
}

// Files that never change under the same name (KaTeX and its fonts, the icons, our font): the kept copy first.
async function kept(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok || response.type === 'opaque') cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const {request} = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (request.url.startsWith(KATEX) || (url.origin === self.location.origin && (url.pathname.startsWith('/icons/') || url.pathname.startsWith('/fonts/')))) return event.respondWith(kept(request));
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;   // confirmation links and the like stay out of the cache
  event.respondWith(fresh(request));
});
