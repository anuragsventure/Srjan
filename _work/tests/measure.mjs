// Measures the first visit on a slow phone: 1.6 Mbit/s, 150 ms delay, processor slowed four times. Middle value of N runs.
//   node _work/tests/measure.mjs <site folder> [more folders]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { serve, launch } from './lib.mjs';
/* GitHub Pages sends files over HTTP/2, so the test does too. This needs a certificate; it is made here and thrown away. */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'srjan-')), key = path.join(tmp, 'k'), cert = path.join(tmp, 'c');
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '1', '-subj', '/CN=localhost'], { stdio: 'ignore' });
const secure = { key: fs.readFileSync(key), cert: fs.readFileSync(cert) }; fs.rmSync(tmp, { recursive: true });
const N = 5, mid = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
for (const dir of process.argv.slice(2)) {
  const { server, url } = await serve(path.resolve(dir), secure); const browser = await launch(); const runs = []; let weight;
  for (let i = 0; i < N; i++) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, serviceWorkers: 'block', ignoreHTTPSErrors: true });
    const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 94000 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const kind = {}, type = {}; let bytes = 0, count = 0;
    cdp.on('Network.responseReceived', e => { type[e.requestId] = e.type; });
    cdp.on('Network.loadingFinished', e => { bytes += e.encodedDataLength; count++; const t = type[e.requestId]; kind[t] = (kind[t] || 0) + e.encodedDataLength; });
    const t0 = Date.now(); await page.goto(url + '/index.html', { waitUntil: 'commit' });
    await page.waitForFunction(() => window.__srjanReady); const ready = Date.now() - t0;
    await page.waitForFunction(() => { const i = document.querySelector('#featuredImg img'); return i && i.complete && i.naturalWidth; }); const hero = Date.now() - t0;
    /* weight is the same every time, so only the first run waits for everything */
    if (i === 0) { let last = -1; while (last !== count) { last = count; await page.waitForTimeout(700); } }
    const fcp = await page.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime);
    const longest = await page.evaluate(() => new Promise(r => { let t = 0; new PerformanceObserver(l => { l.getEntries().forEach(e => t += e.duration - 50); }).observe({ type: 'longtask', buffered: true }); setTimeout(() => r(t), 100); }));
    if (i === 0) weight = { kB: bytes / 1024, files: count, ...Object.fromEntries(Object.entries(kind).map(([k, v]) => ['kB_' + k, v / 1024])) };
    runs.push({ firstPaint: fcp, ready, mainPainting: hero, blocked: longest }); await ctx.close();
  }
  console.log(path.basename(path.resolve(dir)), JSON.stringify(Object.fromEntries([...Object.keys(runs[0]).map(k => [k + '_ms', Math.round(mid(runs.map(r => r[k] || 0)))]), ...Object.entries(weight).map(([k, v]) => [k, Math.round(v)])])));
  await browser.close(); server.close();
}
