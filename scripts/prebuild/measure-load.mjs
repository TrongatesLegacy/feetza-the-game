#!/usr/bin/env node
// Load timings for the art packs, each the median of --runs (3) runs in a fresh Chrome profile (nothing in the HTTP
// cache or the art cache):
//
//   boot   a production build (--dist DIR, built with packs: npx vite build --outDir DIR) served as static files:
//          page load → the title's splash on screen, the bytes fetched by then (all, and the packs' share), and the
//          main thread's long tasks. --net 20 caps the line at 20 Mbit/s with 40 ms of latency (0: no cap). Then
//          the splash is tapped at once and it waits for the menu to be fully in: nothing fetched for 3 s (the
//          props, the menu music, the lazy code and the stage-1 art the warmer reads behind it): menuMs and menuMb
//          (all bytes until then, the splash's included), upMs (when the menu itself was up, the tap having waited
//          for whatever it waits for), menuLt and menuLtMax (the long tasks after the splash: their
//          sum and the longest), with --noMenu to skip it.
//   stage  the dev server (?dev): a run started at --wave (6: stage 2's first wave) → the live textures it warms
//          (src/game/liveKit.ts) all made (nothing queued for a second), and the long tasks meanwhile: the paint a
//          stage start costs, with liveKit's own count of feet painted or read from the packs and their main-thread
//          ms. --noPacks paints everything instead, --noLivePacks only the live textures. --list (boot) prints the
//          biggest files fetched.
//   cards  the same build, the Pizzeria's TOPPINGS tab (every topping seen): each card on screen timed from its element
//          made to its art drawn (`.ready`), cold (a fresh profile), warm (the page reloaded: the HTTP and art caches
//          full) and again (the tab left and opened again in the same page: art already seen this session), with
//          how many were shown at once (no fade: `.instant`) and the card atlases fetched cold (count, kB).
//
//   node scripts/prebuild/measure-load.mjs boot --dist .cache/dist [--net 20] [--runs 3]
//   node scripts/prebuild/measure-load.mjs cards --dist .cache/dist [--net 20] [--runs 3]
//   node scripts/prebuild/measure-load.mjs stage [--wave 6] [--runs 3] [--noPacks | --noLivePacks]

import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { loadavg } from 'node:os';
import { gzipSync } from 'node:zlib';
import { ROOT, envRange, freePort, sleep, startChrome, startVite } from './harness.mjs';

const argv = process.argv.slice(2);
const what = argv[0];
const arg = (n, d) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : d);
const runs = Number(arg('runs', 3));
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : Math.round((s[s.length / 2 - 1] + s[s.length / 2]) / 2);
};
const LT = `
  window.__lt = [];
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true });
  window.__ltSum = (a, b) => Math.round(window.__lt.filter(([t]) => t >= a && t <= b).reduce((n, [, d]) => n + d, 0));
`;

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

/** The production build (--dist) served as static files, text gzipped as GitHub Pages serves it. */
async function serve() {
  const dist = resolve(ROOT, String(arg('dist', '.cache/dist')));
  if (!existsSync(join(dist, 'index.html'))) throw new Error(`no build in ${dist} (npx vite build --outDir ${dist})`);
  const mbit = Number(arg('net', 0));
  const gz = new Map();
  const server = createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = join(dist, p);
    if (!f.startsWith(dist) || !existsSync(f) || !statSync(f).isFile()) {
      res.statusCode = 404;
      return res.end();
    }
    res.setHeader('content-type', TYPES[extname(f)] ?? 'application/octet-stream');
    // (cached ten minutes, as GitHub Pages serves everything: what a reload finds in the HTTP cache)
    res.setHeader('cache-control', 'max-age=600');
    // (text gzipped, as GitHub Pages serves it)
    if (/\.(js|css|json|html|svg)$/.test(f) && /gzip/.test(req.headers['accept-encoding'] ?? '')) {
      if (!gz.has(f)) gz.set(f, gzipSync(readFileSync(f)));
      res.setHeader('content-encoding', 'gzip');
      return res.end(gz.get(f));
    }
    res.end(readFileSync(f));
  });
  const port = await freePort(undefined, ...envRange('FEETZA_VITE_PORTS', 5600, 5700));
  await new Promise((r) => server.listen(port, '127.0.0.1', r));
  return { server, port, mbit };
}

async function boot() {
  const { server, port, mbit } = await serve();
  const out = [];
  for (let i = 0; i < runs; i++) {
    const browser = await startChrome({ size: '1600,900' });
    try {
      const tab = await browser.open();
      const bytes = { all: 0, packs: 0, audio: 0, js: 0, n: 0, list: [] };
      // (every byte until the menu is fully in, and when the last came)
      const menu = { mb: 0, last: 0, open: new Set(), t0: Date.now() };
      const urls = new Map();
      const prev = tab.ws.onmessage;
      tab.ws.onmessage = (m) => {
        const d = JSON.parse(m.data);
        if (d.method === 'Network.requestWillBeSent') menu.open.add(d.params.requestId);
        if (d.method === 'Network.loadingFinished' || d.method === 'Network.loadingFailed') {
          menu.open.delete(d.params.requestId);
          menu.last = Date.now();
          if (d.method === 'Network.loadingFinished') menu.mb += d.params.encodedDataLength;
        }
        if (d.method === 'Network.responseReceived') urls.set(d.params.requestId, d.params.response.url);
        if (d.method === 'Network.loadingFinished' && !tab.splashAt) {
          bytes.all += d.params.encodedDataLength;
          bytes.n++;
          const u = urls.get(d.params.requestId) ?? '';
          if (/\/packs\//.test(u)) bytes.packs += d.params.encodedDataLength;
          // (the sounds: single files and the boot packs, audio/pack-*.bin)
          if (/\/audio\/[^/]+\.(mp3|bin)$/.test(u)) bytes.audio += d.params.encodedDataLength;
          if (/\.js$/.test(u)) bytes.js += d.params.encodedDataLength;
          if (argv.includes('--list')) bytes.list.push([d.params.encodedDataLength, u.replace(/^.*\/\/[^/]+\//, '')]);
        }
        prev(m);
      };
      await tab.send('Network.enable');
      await tab.send('Network.setCacheDisabled', { cacheDisabled: false });
      if (mbit) await tab.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: (mbit * 1e6) / 8, uploadThroughput: (10 * 1e6) / 8 });
      await tab.send('Page.addScriptToEvaluateOnNewDocument', {
        // (Math.random seeded: the same menu foot and pizzas every run, and in every build)
        source: `${LT}
          { let s = 12345; Math.random = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296); }
          new MutationObserver((_, o) => { if (document.querySelector('.splash-hint')) { window.__splash = performance.now(); o.disconnect(); } }).observe(document, { childList: true, subtree: true });
          new MutationObserver((_, o) => { if (document.querySelector('.menu-stats')) { window.__menuUp = performance.now(); o.disconnect(); } }).observe(document, { childList: true, subtree: true });`,
      });
      await tab.go(`http://127.0.0.1:${port}/`);
      const r = await tab.until(`window.__splash && { splash: Math.round(window.__splash), art: Math.round(performance.getEntriesByName('feetza:art')[0]?.detail ?? -1), lt: __ltSum(0, window.__splash) }`, 180_000, 50);
      tab.splashAt = true;
      for (const [n, u] of bytes.list.sort((a, b) => b[0] - a[0]).slice(0, 30)) console.log(`    ${(n / 1048576).toFixed(2)} MB  ${u}`);
      const mb = (n) => +(n / 1048576).toFixed(2);
      const full = {};
      if (!argv.includes('--noMenu')) {
        // (the splash tapped at once, as a player in a hurry would: the menu's art and what loads behind it)
        const at = await tab.eval(`document.querySelector('.splash-hint')?.closest('.screen')?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); return Date.now()`);
        menu.last = Math.max(menu.last, at);
        for (let k = 0; k < 600 && (menu.open.size || Date.now() - menu.last < 3000); k++) await sleep(100);
        full.menuMs = Math.round(r.splash + (menu.last - at));
        // (and when the menu itself was up: the splash's tap waits for the title's room)
        full.upMs = await tab.eval('return Math.round(window.__menuUp ?? -1)');
        full.menuMb = mb(menu.mb);
        // (the main thread's long tasks from the splash until then: their sum and the longest, the hitches on the menu)
        Object.assign(full, await tab.eval(`const lt = window.__lt.filter(([t]) => t > window.__splash); return { menuLt: Math.round(lt.reduce((n, [, d]) => n + d, 0)), menuLtMax: Math.round(Math.max(0, ...lt.map(([, d]) => d))) }`));
      }
      out.push({ ...r, mb: mb(bytes.all), packsMb: mb(bytes.packs), jsMb: mb(bytes.js), audioMb: mb(bytes.audio), requests: bytes.n, ...full });
      console.log(`  run ${i + 1}: ${JSON.stringify(out.at(-1))}`);
    } finally {
      await browser.close();
    }
    await sleep(500);
  }
  server.close();
  return out;
}

async function stage() {
  const wave = Number(arg('wave', 6));
  const flags = ['noPacks', 'noLivePacks'].filter((f) => argv.includes(`--${f}`)).map((f) => `&${f}`).join('');
  const { vite, url } = await startVite({ cacheDir: resolve(ROOT, '.cache/measure-load/vite') });
  const out = [];
  try {
    for (let i = 0; i < runs; i++) {
      const browser = await startChrome({ size: '1600,900' });
      try {
        const tab = await browser.open();
        await tab.send('Page.addScriptToEvaluateOnNewDocument', { source: LT });
        await tab.go(`${url}?dev${flags}`);
        await tab.until('window.F && F.boot', 120_000);
        await tab.eval('await F.boot()');
        // (the title's own warming done first: the menu's demo foot, the first stage's art)
        await tab.eval('for (let i = 0; i < 600 && (await F.artCache.pending()) > 0; i++) await new Promise((r) => setTimeout(r, 50))', 60_000);
        await sleep(1500);
        const r = await tab.eval(`
          const lk = await import('/src/game/liveKit.ts');
          const t0 = performance.now();
          F.startGame({ wave: ${wave}, intros: false, seed: 1 });
          const g = () => F.game.scene.getScene('Game');
          // until the live textures the stage start asked for are all made (none queued for 1 s)
          let quiet = 0;
          let last = t0;
          for (let i = 0; i < 3000 && quiet < 50; i++) {
            await new Promise((r) => setTimeout(r, 20));
            if (lk.liveWarmPending() > 0 || (lk.liveLoading ? lk.liveLoading() : 0) > 0) { quiet = 0; last = performance.now(); } else quiet++;
          }
          const made = F.game.textures.getTextureKeys().filter((k) => /^lk_.*_body$/.test(k)).length;
          return { ms: Math.round(last - t0), lt: __ltSum(t0, last + 50), made, ...(lk.liveStats ? lk.liveStats() : {}) };`, 180_000);
        out.push(r);
        console.log(`  run ${i + 1}: ${JSON.stringify(r)}`);
      } finally {
        await browser.close();
      }
      await sleep(500);
    }
  } finally {
    await vite.close();
  }
  return out;
}

async function cards() {
  const { server, port, mbit } = await serve();
  const dist = resolve(ROOT, String(arg('dist', '.cache/dist')));
  // (every topping seen, so the tab shows each card's art: the ids from the build's own packs)
  const ids = Object.keys(JSON.parse(readFileSync(join(dist, 'packs/manifest.json'), 'utf8')).packs?.cards?.entries ?? {}).map((k) => k.replace(/^card:/, ''));
  if (!ids.length) throw new Error(`no card art packed in ${dist}`);
  // (each card element's made and drawn times: the first element with its id, the first time it was ready)
  const INIT = `
    performance.setResourceTimingBufferSize(5000);
    if (!localStorage.getItem('feetza.save.v1')) localStorage.setItem('feetza.save.v1', JSON.stringify({ tutorialDone: true, seenToppings: ${JSON.stringify(ids)} }));
    { let s = 12345; Math.random = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296); }
    document.addEventListener('DOMContentLoaded', () => new MutationObserver((ms) => {
      const now = performance.now();
      for (const m of ms) {
        if (m.type === 'childList') for (const n of m.addedNodes) if (n instanceof HTMLElement) for (const e of n.matches('[data-card-art]') ? [n] : n.querySelectorAll('[data-card-art]')) e.__m ??= now;
        if (m.type === 'attributes' && m.target.classList?.contains('ready')) m.target.__r ??= now;
      }
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] }));`;
  const out = [];
  for (let i = 0; i < runs; i++) {
    const browser = await startChrome({ size: '1600,900' });
    try {
      const tab = await browser.open();
      await tab.send('Network.enable');
      if (mbit) await tab.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: (mbit * 1e6) / 8, uploadThroughput: (10 * 1e6) / 8 });
      await tab.send('Page.addScriptToEvaluateOnNewDocument', { source: INIT });
      const click = async (text) => {
        const at = await tab.eval(`const e = [...document.querySelectorAll('button')].find((e) => e.offsetParent && e.textContent.startsWith(${JSON.stringify(text)})); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]`);
        if (!at) throw new Error(`no ${text} button`);
        for (const type of ['mousePressed', 'mouseReleased']) await tab.send('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', clickCount: 1 });
      };
      // the cards on screen: made → drawn (ms) for each, how many with no fade, and the card atlases fetched since t0
      const timed = async (t0) => {
        await sleep(mbit ? 8000 : 4000);
        return tab.eval(`
          const vis = [...document.querySelectorAll('[data-card-art]')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && b.bottom > 0 && b.top < innerHeight; });
          const ms = vis.map((e) => (e.__r && e.__m ? e.__r - Math.max(e.__m, ${t0}) : 1e9)).sort((a, b) => a - b);
          const res = performance.getEntriesByType('resource').filter((e) => /\\/packs\\/a\\/cards-/.test(e.name) && e.startTime >= ${t0});
          return { n: vis.length, ms: Math.round(ms[ms.length >> 1]), max: Math.round(ms.at(-1)), instant: vis.filter((e) => e.classList.contains('instant')).length, atlases: res.length, kb: Math.round(res.reduce((n, e) => n + e.transferSize, 0) / 1024) };`);
      };
      const open = async () => {
        await tab.until(`document.querySelector('.splash-hint')`, 180_000);
        await sleep(1000);
        await tab.eval(`document.querySelector('.splash-hint').closest('.screen').dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); return 1`);
        await tab.until(`[...document.querySelectorAll('button')].some((b) => b.textContent.startsWith('PIZZERIA'))`, 120_000);
        await sleep(3000);
        await click('PIZZERIA');
        await tab.until(`[...document.querySelectorAll('button')].some((b) => b.textContent.startsWith('TOPPINGS'))`, 30_000);
        await sleep(400);
        const t0 = await tab.eval('return performance.now()');
        await click('TOPPINGS');
        return timed(t0);
      };
      await tab.go(`http://127.0.0.1:${port}/`);
      const cold = await open();
      await tab.go(`http://127.0.0.1:${port}/`);
      const warm = await open();
      await click('UPGRADES');
      await sleep(500);
      const t0 = await tab.eval('return performance.now()');
      await click('TOPPINGS');
      const again = await timed(t0);
      const r = { onScreen: cold.n, coldMs: cold.ms, coldMax: cold.max, coldAtlases: cold.atlases, coldKb: cold.kb, warmMs: warm.ms, warmMax: warm.max, warmInstant: warm.instant, againMs: again.ms, againMax: again.max, againInstant: again.instant };
      out.push(r);
      console.log(`  run ${i + 1}: ${JSON.stringify(r)}`);
    } finally {
      await browser.close();
    }
    await sleep(500);
  }
  server.close();
  return out;
}

console.log(`[measure] ${what}, ${runs} runs; load average ${loadavg().map((x) => x.toFixed(1)).join(' ')}`);
const res = what === 'boot' ? await boot() : what === 'cards' ? await cards() : what === 'stage' ? await stage() : (console.error('boot, cards or stage'), process.exit(2));
const keys = Object.keys(res[0]).filter((k) => typeof res[0][k] === 'number');
console.log(`[measure] median: ${JSON.stringify(Object.fromEntries(keys.map((k) => [k, median(res.map((r) => r[k]))])))}`);
process.exit(0);
