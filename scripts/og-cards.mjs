// The share images of the inner pages (dist/og/…png, 1200×630): one for each card and each other page, in both
// languages, drawn by scripts/og-card.html in headless Chrome. The build calls render() (build.mjs); nothing here is
// a new dependency: Chrome is driven over its DevTools socket with Node's own WebSocket, one browser for all pictures.
// A picture is drawn once and kept in .og-cache/ under a hash of its words and of the template, so a build that
// changes no card draws nothing.
//   MODELS_OG=off       build without them (CI); every page then names the site's one image, as before
//   MODELS_OG=require   fail when Chrome is missing (npm run deploy); otherwise a build without Chrome only says so
//   CHROME=/path    when Chrome isn't in the usual place
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';

const CANDIDATES = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
export const chromePath = () => CANDIDATES.find((p) => p && existsSync(p)) ?? null;
const CACHE = '.og-cache';
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.woff2': 'font/woff2', '.mjs': 'text/javascript', '.js': 'text/javascript', '.svg': 'image/svg+xml' };

// public/ and the template, on a port of their own: the site's stylesheet names its fonts by absolute path.
async function serve() {
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path === '/og-card.html' ? resolve('scripts/og-card.html') : resolve('public', `.${path}`);
    if (!file.startsWith(resolve('public')) && path !== '/og-card.html') { res.writeHead(403).end(); return; }
    try { const body = await readFile(file); res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body); } catch { res.writeHead(404).end(); }
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return server;
}

// A Chrome with no window, and a function that sends one DevTools command and resolves with its result.
async function browser(chrome) {
  const profile = await mkdtemp(join(tmpdir(), 'og-'));
  const child = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--hide-scrollbars', '--force-device-scale-factor=1', '--no-first-run', '--disable-gpu', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const url = await new Promise((done, fail) => {
    let seen = '';
    child.stderr.on('data', (chunk) => { seen += chunk; const m = seen.match(/DevTools listening on (ws:\/\/\S+)/); if (m) done(m[1]); });
    child.on('exit', () => fail(new Error(`Chrome did not start: ${seen.slice(-300)}`)));
    setTimeout(() => fail(new Error('Chrome did not open its DevTools socket in 20 s')), 20000);
  });
  const socket = new WebSocket(url);
  await new Promise((done, fail) => { socket.onopen = done; socket.onerror = () => fail(new Error('no DevTools socket')); });
  const waiting = new Map(); const events = [];
  let next = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id && waiting.has(message.id)) { const { done, fail } = waiting.get(message.id); waiting.delete(message.id); message.error ? fail(new Error(message.error.message)) : done(message.result); } else events.forEach((f) => f(message));
  };
  const send = (method, params = {}, sessionId) => new Promise((done, fail) => { const id = ++next; waiting.set(id, { done, fail }); socket.send(JSON.stringify({ id, method, params, sessionId })); });
  const once = (method, sessionId) => new Promise((done) => { const f = (m) => { if (m.method === method && m.sessionId === sessionId) { events.splice(events.indexOf(f), 1); done(m.params); } }; events.push(f); });
  const close = async () => { socket.close(); child.kill(); await new Promise((done) => child.on('exit', done)); await rm(profile, { recursive: true, force: true }).catch(() => {}); };
  return { send, once, close };
}

// jobs: [{ out: 'og/m/anchoring.png', data: {...} }]. Writes each into `dist`; returns how many were drawn and reused.
export async function render(jobs, { dist = 'dist', tabs = 4 } = {}) {
  const template = createHash('sha256');
  for (const file of ['scripts/og-card.html', 'public/style.css', 'public/figure.mjs']) template.update(await readFile(file));
  const stamp = template.digest('hex');
  const todo = [];
  for (const job of jobs) {
    job.cache = join(CACHE, `${createHash('sha256').update(stamp).update(JSON.stringify(job.data)).digest('hex').slice(0, 32)}.png`);
    await mkdir(dirname(join(dist, job.out)), { recursive: true });
    if (existsSync(job.cache)) await copyFile(job.cache, join(dist, job.out)); else todo.push(job);
  }
  if (!todo.length) return { drawn: 0, kept: jobs.length, misfits: [] };
  const chrome = chromePath();
  if (!chrome) throw new Error('The share images need Chrome (set CHROME=/path/to/chrome)');
  await mkdir(CACHE, { recursive: true });
  const server = await serve();
  const { send, once, close } = await browser(chrome);
  const misfits = [];
  try {
    const page = `http://127.0.0.1:${server.address().port}/og-card.html`;
    let at = 0;
    await Promise.all(Array.from({ length: Math.min(tabs, todo.length) }, async () => {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false }, sessionId);
      await send('Page.enable', {}, sessionId);
      const loaded = once('Page.loadEventFired', sessionId);
      await send('Page.navigate', { url: page }, sessionId);
      await loaded;
      while (at < todo.length) {
        const job = todo[at++];
        const { result, exceptionDetails } = await send('Runtime.evaluate', { expression: `draw(${JSON.stringify(job.data)})`, awaitPromise: true, returnByValue: true }, sessionId);
        if (exceptionDetails) throw new Error(`${job.out}: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`);
        if (!result.value.fits) misfits.push(job.out);
        const { data } = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1200, height: 630, scale: 1 } }, sessionId);
        await writeFile(job.cache, Buffer.from(data, 'base64'));
        await copyFile(job.cache, join(dist, job.out));
      }
    }));
  } finally { await close(); server.close(); }
  return { drawn: todo.length, kept: jobs.length - todo.length, misfits };
}
