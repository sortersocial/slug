#!/usr/bin/env node
// Screenshot every page in every theme, as JPGs, plus a contact sheet per theme.
//
//   node scripts/shots.mjs                          all pages, themes, widths
//   node scripts/shots.mjs --theme retro            one theme
//   node scripts/shots.mjs --page garden            pages whose name contains "garden"
//   node scripts/shots.mjs --scheme light           system light mode (only retro follows it)
//   node scripts/shots.mjs --out target/shots-new   somewhere else (default target/shots)
//   node scripts/shots.mjs --base https://slug.social   a running site, signed out
//
// Without --base it builds the server and runs it on a throwaway copy of dev-data +
// fixture-data (`bb fixture` creates the latter), so nothing you have is modified.
// It also writes audit.json: sideways overflow and low-contrast text on each page.
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
process.chdir(ROOT);
const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? dflt : process.argv[i + 1]; };
const OUT = path.resolve(arg('out', 'target/shots'));
const THEMES = ['default', 'retro', 'retro_craft'].filter(t => !arg('theme') || t === arg('theme'));
const WIDTHS = { desktop: 1280, mobile: 390 };
const MAX_HEIGHT = 4000; // long threads are cut here
const WORKERS = 6;

// Playwright lives under target/ so the repo needs no package.json.
const DEPS = path.join(ROOT, 'target/shots-deps');
if (!fs.existsSync(path.join(DEPS, 'node_modules/playwright'))) {
  fs.mkdirSync(DEPS, { recursive: true });
  execFileSync('npm', ['install', '--silent', '--prefix', DEPS, 'playwright@1.66.1'], { stdio: 'inherit', timeout: 60000 });
}
const { chromium } = createRequire(path.join(DEPS, 'x.js'))('playwright');

// Use the newest Playwright browser already on this machine; download one only if there is none.
const cache = path.join(os.homedir(), process.platform === 'darwin' ? 'Library/Caches/ms-playwright' : '.cache/ms-playwright');
const executablePath = fs.globSync('chromium_headless_shell-*/*/{chrome-headless-shell,headless_shell}', { cwd: cache })
  .sort((a, b) => parseInt(b.split('-')[1]) - parseInt(a.split('-')[1])).map(f => path.join(cache, f))[0];
if (!executablePath) execFileSync(path.join(DEPS, 'node_modules/.bin/playwright'), ['install', '--only-shell', 'chromium'], { stdio: 'inherit', timeout: 300000 });

const read = f => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');
let base = arg('base'), server, tmp, token, room;
const cleanup = () => { server?.kill(); if (tmp) fs.rmSync(tmp, { recursive: true, force: true }); };
process.on('exit', cleanup);
process.on('SIGINT', () => process.exit(130));

if (!base) {
  execFileSync('cargo', ['build', '-q', '-p', 'slugsocial-server'], { stdio: ['ignore', 'inherit', 'ignore'] });
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'slug-shots-'));
  // Bulk imports are most of the log and make a debug server take a minute to boot; keep a sample.
  let imports = 0;
  const events = ['dev-data', 'fixture-data'].flatMap(d => read(`${d}/events.jsonl`).split('\n'))
    .filter(l => l && (!l.includes('"thread_tag":"import:') || ++imports <= 40));
  fs.writeFileSync(path.join(tmp, 'events.jsonl'), events.join('\n') + '\n');
  const fixture = JSON.parse(read('fixture-data/summary.json') || '{}').summary;
  token = fixture?.users.alice.token;
  room = fixture && new URL(fixture.room.url).pathname;
  const port = await new Promise(ok => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => ok(p)); }); });
  base = `http://127.0.0.1:${port}`;
  server = spawn('target/debug/slugsocial-server', { env: { ...process.env, SLUG_DATA_DIR: tmp, PORT: String(port), SLUG_EVENT_LOG: '' }, stdio: 'ignore' });
  for (let i = 0; ; i++) {
    if (await fetch(`${base}/healthz`).then(r => r.ok, () => false)) break;
    if (i > 300 || server.exitCode !== null) throw new Error('server did not start');
    await new Promise(r => setTimeout(r, 100));
  }
}

const html = async p => (await fetch(base + p)).text();
const links = (body, re) => [...new Set([...body.matchAll(/href="([^"]+)"/g)].map(m => m[1].replaceAll('&amp;', '&')).filter(h => re.test(h)))];
const garden = '/~/programming-languages';
const gardenHtml = await html(garden);
const pair = links(await html('/vote') + gardenHtml, /^\/vote\?.*left=/)[0];
const child = links(gardenHtml, /^\/~\/[a-z0-9_-]+$/).find(h => h !== garden);
const host = links(await html('/-'), /^\/-\/./)[0];

const PAGES = Object.entries({
  'home': '/', 'home-signed-in': ['/'], 'home-pair-2': '/?pair=2', 'home-close-call': '/?pair=9', 'threads': '/t', 'thread': '/t/programming-languages', 'thread-signed-in': ['/t/programming-languages'],
  'thread-syntax': '/t/syntax', 'post': '/t/programming-languages/0', 'thread-missing': '/t/no-such-thread',
  'garden-index': '/~', 'garden-scope': garden, 'garden-history': `${garden}?v=history`, 'garden-item': child,
  'garden-aspects': '/~/psalms', 'garden-missing': '/~/no-such-item',
  'external-index': '/-', 'external-item': host,
  'vote': '/vote', 'vote-pair': pair, 'vote-pair-signed-in': pair && [pair], 'vote-skipped': ['/vote/skipped'],
  'search': '/search', 'search-results': '/search?q=rust', 'profile': '/u/tommy', 'try': '/try', 'about': '/about', 'muse': '/muse',
  'room': room && [room], 'room-thread': room && [`${room}/t/walkthrough-thread`], 'room-garden': room && [`${room}/~`],
  'room-item': room && [`${room}/~/secret/item`], 'room-vote': room && [`${room}/vote`], 'room-denied': room,
})
  .map(([name, p]) => ({ name, url: [p].flat()[0], auth: Array.isArray(p) }))
  .filter(p => p.url && (!p.auth || token) && (!arg('page') || p.name.includes(arg('page'))));

// Runs in the page: anything wider than the screen, and text under WCAG AA contrast (4.5, or 3 when large).
const audit = () => {
  const cv = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  const rgba = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const lum = c => { const [r, g, b] = c.slice(0, 3).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const id = e => e.tagName.toLowerCase() + (e.id ? `#${e.id}` : '') + [...e.classList].map(c => `.${c}`).join('');
  const dark = getComputedStyle(document.documentElement).colorScheme.startsWith('dark') && matchMedia('(prefers-color-scheme: dark)').matches;
  const ground = e => { const s = []; for (; e; e = e.parentElement) s.unshift(rgba(getComputedStyle(e).backgroundColor)); return s.reduce((b, c) => over(c, b), dark ? [18, 18, 18, 1] : [255, 255, 255, 1]); };
  const low = {};
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const e = walk.currentNode.parentElement, s = getComputedStyle(e);
    if (!walk.currentNode.data.trim() || !e.checkVisibility({ visibilityProperty: true }) || e.closest('script,style')) continue;
    const dim = parseFloat(s.filter.match(/^brightness\((.+)\)$/)?.[1] ?? 1), ink = rgba(s.color).map((v, i) => i < 3 ? Math.min(255, v * dim) : v);
    const bg = ground(e), a = lum(over(ink, bg)), b = lum(bg), ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    const px = parseFloat(s.fontSize), need = px >= 24 || (px >= 18.66 && s.fontWeight >= 700) ? 3 : 4.5;
    if (ratio < need) low[id(e)] = { ratio: +ratio.toFixed(2), px, text: walk.currentNode.data.trim().slice(0, 40) };
  }
  const W = document.documentElement.clientWidth;
  const scrolls = e => { for (e = e.parentElement; e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).overflowX !== 'visible') return true; return false; };
  const wide = [...document.body.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > W + 1 && !scrolls(e); }).map(id);
  return { wide: [...new Set(wide)].slice(0, 8), low };
};

fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath, timeout: 20000 });
const jobs = THEMES.flatMap(theme => Object.keys(WIDTHS).flatMap(size => PAGES.map(p => ({ theme, size, ...p }))));
const report = {}, failed = [];
const started = Date.now();

const shoot = async j => {
  const ctx = await browser.newContext({ viewport: { width: WIDTHS[j.size], height: 844 }, colorScheme: arg('scheme', 'dark'), isMobile: j.size === 'mobile', deviceScaleFactor: j.size === 'mobile' ? 2 : 1 });
  ctx.setDefaultTimeout(20000);
  try {
    await ctx.addCookies([{ name: 'slug-theme', value: j.theme, url: base }, ...(j.auth ? [{ name: 'slug_session', value: token, url: base }] : [])]);
    const page = await ctx.newPage();
    // Embedded players and the live stream would keep the page busy.
    await page.route('**/*', r => (r.request().frame() !== page.mainFrame() || /\/(sse|stream)(\?|$)/.test(r.request().url())) ? r.abort() : r.continue());
    // Theme CSS comes from the working tree, so edits show without a rebuild (and against --base).
    await page.route('**/static/theme_*.css', r => r.fulfill({ path: path.join(ROOT, 'server/static', path.basename(new URL(r.request().url()).pathname)), contentType: 'text/css' }));
    await page.goto(base + j.url, { waitUntil: 'load', timeout: 20000 });
    report[`${j.theme}/${j.size}/${j.name}`] = await page.evaluate(audit);
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    // Fit the window to the page so the fixed bottom bar lands at the bottom.
    await page.setViewportSize({ width: WIDTHS[j.size], height: Math.max(600, Math.min(height, MAX_HEIGHT)) });
    fs.mkdirSync(path.join(OUT, j.theme, j.size), { recursive: true });
    await page.screenshot({ path: path.join(OUT, j.theme, j.size, `${j.name}.jpg`), type: 'jpeg', quality: 88 });
  } catch (e) {
    failed.push(`${j.theme}/${j.size}/${j.name}: ${String(e.message).split('\n')[0]}`);
  } finally { await ctx.close(); }
};
const queue = [...jobs];
await Promise.all(Array.from({ length: WORKERS }, async () => { while (queue.length) await shoot(queue.shift()); }));

for (const theme of THEMES) for (const size of Object.keys(WIDTHS)) {
  const cells = PAGES.filter(p => fs.existsSync(path.join(OUT, theme, size, `${p.name}.jpg`)))
    .map(p => `<figure><img src="data:image/jpeg;base64,${fs.readFileSync(path.join(OUT, theme, size, `${p.name}.jpg`)).toString('base64')}"><figcaption>${p.name}</figcaption></figure>`).join('');
  const [cols, w, h] = size === 'mobile' ? [8, 240, 480] : [4, 480, 420];
  const page = await browser.newPage({ viewport: { width: cols * (w + 12) + 12, height: 800 } });
  await page.setContent(`<style>body{margin:12px;background:#777;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:12px;font:14px system-ui}figure{margin:0;height:${h}px;overflow:hidden;position:relative}img{width:100%;display:block}figcaption{position:absolute;bottom:0;right:0;background:#ff0;color:#000;padding:1px 6px}</style>${cells}`);
  await page.screenshot({ path: path.join(OUT, `${theme}-${size}.jpg`), type: 'jpeg', quality: 85, fullPage: true });
  await page.close();
}
await browser.close();

fs.writeFileSync(path.join(OUT, 'audit.json'), JSON.stringify(report, null, 1));
for (const theme of THEMES) {
  const wide = [], low = {};
  for (const [k, r] of Object.entries(report)) if (k.startsWith(`${theme}/`)) {
    if (r.wide.length) wide.push(`${k.slice(theme.length + 1)} (${r.wide.slice(0, 3).join(', ')})`);
    for (const [sel, v] of Object.entries(r.low)) (low[sel] ??= { ...v, pages: 0 }).pages++;
  }
  const worst = Object.entries(low).sort((a, b) => a[1].ratio - b[1].ratio);
  console.log(`\n${theme}: ${wide.length} pages overflow sideways, ${worst.length} kinds of low-contrast text`);
  wide.forEach(w => console.log(`  wide  ${w}`));
  worst.slice(0, 25).forEach(([s, v]) => console.log(`  ${String(v.ratio).padEnd(5)} ${v.px}px ${s} on ${v.pages} pages: ${v.text}`));
}
console.log(`\n${jobs.length - failed.length}/${jobs.length} screenshots in ${OUT} (${((Date.now() - started) / 1000).toFixed(0)}s)`);
if (failed.length) { console.log(failed.join('\n')); process.exitCode = 1; }
process.exit();
