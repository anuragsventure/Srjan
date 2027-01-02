// Shared helpers for the tests: a small local server and the browser.
import http from 'node:http';
import http2 from 'node:http2';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

/* uses a Chrome that is already on the computer; nothing is downloaded */
const CHROME = [process.env.CHROME_PATH, '/opt/pw-browsers/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => p && fs.existsSync(p));
export const launch = () => { if (!CHROME) throw new Error('Chrome was not found. Set CHROME_PATH to its location.'); return chromium.launch({ executablePath: CHROME }); };
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };

/* gzip for text, like GitHub Pages */
export function serve(root = ROOT, secure = null) {
  const answer = (req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(root, path.normalize(p));
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end('not found'); }
    const ext = path.extname(f), text = /html|js|css|json|webmanifest/.test(ext); let body = fs.readFileSync(f);
    const head = { 'content-type': TYPES[ext] || 'application/octet-stream', 'cache-control': 'max-age=600' };
    if (text && /gzip/.test(req.headers['accept-encoding'] || '')) { body = zlib.gzipSync(body); head['content-encoding'] = 'gzip'; }
    res.writeHead(200, { ...head, 'content-length': body.length }); res.end(body);
  };
  const server = secure ? http2.createSecureServer(secure, answer) : http.createServer(answer);
  return new Promise(ok => server.listen(0, '127.0.0.1', () => ok({ server, url: (secure ? 'https' : 'http') + '://127.0.0.1:' + server.address().port })));
}
/* tests never reach another host */
export const blockWrites = ctx => ctx.route(u => u.hostname !== '127.0.0.1', r => r.abort());

/* one server and one browser for a test file. open() gives a page that reports errors and requests to other hosts */
export async function site() {
  const { server, url } = await serve(), browser = await launch(), problems = [];
  return {
    url, problems,
    async open(page = 'index.html', { enter = page.startsWith('index'), viewport = { width: 1280, height: 900 }, waitUntil = 'load', setup } = {}) {
      const ctx = await browser.newContext({ viewport, serviceWorkers: 'block', reducedMotion: 'reduce' }); const p = await ctx.newPage(); p.setDefaultTimeout(8000);
      p.on('pageerror', e => problems.push('error: ' + e.message));
      await ctx.route(u => u.hostname !== '127.0.0.1', r => { problems.push('request to ' + r.request().url()); return r.abort(); });
      if (setup) await setup(ctx);
      await p.goto(url + '/' + page, { waitUntil }); if (enter) { await p.waitForFunction(() => window.__srjanReady); await p.click('#enter'); await p.locator('#intro.gone').waitFor({ state: 'attached' }); }
      return p;
    },
    async close() { await browser.close(); server.close(); }
  };
}
