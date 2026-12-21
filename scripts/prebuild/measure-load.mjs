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
//   return the same build: a return visit, cold (a fresh profile), the page reloaded, then a fresh tab (the old one
//          closed): the splash, the menu up and fully in, and what reached the server (requests, MB, 304s) for each;
//          then the Pizzeria's toppings tab in that tab. It waits after the cold load for the build's service worker
//          to be installed. --maxAge 0: every reload revalidates (a return after the ten minutes Pages caches for).
//   act    the same build, an act's start: a saved run (--save FILE, its run in the shop before an act's first wave)
//          continued from the menu: what's fetched from the act's pack (--pack act2) from the tap (requests, MB, when
//          the last ended), everything fetched meanwhile, the feet's live textures among it (any pack's), and the long
//          tasks.
//   play   the same build, a cold first play straight through (splash, PLAY and START as soon as each shows): when
//          each came and the run's HUD, then the first wave's loading (until quiet; liveMb: the feet's live textures
//          fetched after the HUD), and the Peel Locker's thumbnails fetched before the run.
//   wave   the dev server (?dev, with the packs): the frame time in busy waves, played by the bot. Each wave of --waves
//          (9,34,59,89) is started (seed 1), and once its live textures are in (nothing queued for a second) and the
//          bot has played --settle (8) s, timed for --secs (12): the frames' median, p95, p99 and longest ms, how
//          many took over 20 ms, the long tasks; liveKit's count of feet read from the packs and the main thread's
//          ms installing them (from the wave's start), and the live textures in GPU memory (lk_*: MB, as
//          w × h × 4) at the end (one page plays every wave: what earlier waves warmed and kept counts too).
//   Serving options: --base /feetza-the-game/ (the Pages path), --shape (the line shaped at the server, a service
//   worker's fetches too, instead of by Chrome), --latency 40, --maxAge 600.
//
//   node scripts/prebuild/measure-load.mjs boot --dist .cache/dist [--net 20] [--runs 3]
//   node scripts/prebuild/measure-load.mjs cards --dist .cache/dist [--net 20] [--runs 3]
//   node scripts/prebuild/measure-load.mjs stage [--wave 6] [--runs 3] [--noPacks | --noLivePacks]
//   node scripts/prebuild/measure-load.mjs return --dist .cache/dist --net 20 --shape --base /feetza-the-game/ [--maxAge 0]
//   node scripts/prebuild/measure-load.mjs act --dist .cache/dist --net 20 --shape --save run.json --pack act2
//   node scripts/prebuild/measure-load.mjs play --dist .cache/dist --net 20 --shape
//   node scripts/prebuild/measure-load.mjs wave [--waves 9,34,59,89] [--secs 12] [--settle 8] [--runs 3]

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

/** The production build (--dist) served as static files, text gzipped as GitHub Pages serves it, with its validators
 * (an ETag: a request that sends it back gets a 304, as from Pages). --base /feetza-the-game/ serves it under the
 * Pages path (anything outside it 404s). --maxAge N: the cache lifetime sent (600, as Pages; 0: every reload
 * revalidates, a return visit after the ten minutes). --shape: the line (--net) is shaped here, at the server, shared
 * by every response, instead of by Chrome's throttling (which a service worker's own fetches don't go through); each
 * response waits --latency (40) ms first. `log` has every request: [path, status, bytes, start ms, end ms, its
 * Sec-Fetch-Dest]. */
async function serve() {
  const dist = resolve(ROOT, String(arg('dist', '.cache/dist')));
  if (!existsSync(join(dist, 'index.html'))) throw new Error(`no build in ${dist} (npx vite build --outDir ${dist})`);
  const mbit = Number(arg('net', 0));
  const shape = argv.includes('--shape') && mbit > 0;
  const latency = Number(arg('latency', 40));
  const prefix = String(arg('base', '/')).replace(/\/?$/, '/');
  const maxAge = Number(arg('maxAge', 600));
  const gz = new Map();
  const log = [];
  const open = new Set();
  // (when a request last started or ended, Date.now())
  const act = { at: 0 };
  const t0 = performance.now();
  const now = () => Math.round(performance.now() - t0);
  // (the shaped line: every open response gets its share, a slice at a time, round the table)
  const rate = (mbit * 1e6) / 8;
  const flowing = [];
  let credit = 0;
  let tickAt = performance.now();
  const pump = setInterval(() => {
    const t = performance.now();
    credit = Math.min(credit + (rate * (t - tickAt)) / 1000, rate * 0.05);
    tickAt = t;
    while (credit >= 1 && flowing.length) {
      for (const s of [...flowing]) {
        const n = Math.min(16384, s.buf.length - s.off, Math.floor(credit));
        if (n <= 0) break;
        s.res.write(s.buf.subarray(s.off, s.off + n));
        s.off += n;
        credit -= n;
        if (s.off >= s.buf.length) {
          flowing.splice(flowing.indexOf(s), 1);
          s.res.end();
        }
      }
    }
  }, 4);
  const server = createServer((req, res) => {
    const rec = [decodeURIComponent(new URL(req.url, 'http://x').pathname), 0, 0, now(), -1, req.headers['sec-fetch-dest'] ?? ''];
    log.push(rec);
    // (the browser's own update checks of a service worker, sw.js, a 304 now and then, aren't the page loading)
    const counted = !rec[0].endsWith('/sw.js');
    if (counted) open.add(rec);
    if (counted) act.at = Date.now();
    res.on('close', () => {
      rec[4] = now();
      open.delete(rec);
      if (counted) act.at = Date.now();
    });
    const send = (status, body) => {
      rec[1] = status;
      rec[2] = body?.length ?? 0;
      res.statusCode = status;
      const go = () => {
        if (!body) return res.end();
        res.setHeader('content-length', body.length);
        if (!shape) return res.end(body);
        res.flushHeaders();
        flowing.push({ res, buf: body, off: 0 });
      };
      if (shape && latency) setTimeout(go, latency);
      else go();
    };
    let p = rec[0];
    if (!p.startsWith(prefix)) return send(404);
    p = '/' + p.slice(prefix.length);
    if (p.endsWith('/')) p += 'index.html';
    const f = join(dist, p);
    if (!f.startsWith(dist) || !existsSync(f) || !statSync(f).isFile()) return send(404);
    const st = statSync(f);
    const etag = `"${st.size.toString(16)}-${Math.round(st.mtimeMs).toString(16)}"`;
    res.setHeader('content-type', TYPES[extname(f)] ?? 'application/octet-stream');
    // (cached ten minutes, as GitHub Pages serves everything: what a reload finds in the HTTP cache)
    res.setHeader('cache-control', `max-age=${maxAge}`);
    res.setHeader('etag', etag);
    res.setHeader('last-modified', new Date(st.mtimeMs).toUTCString());
    if (req.headers['if-none-match'] === etag) return send(304);
    // (text gzipped, as GitHub Pages serves it)
    if (/\.(js|css|json|html|svg)$/.test(f) && /gzip/.test(req.headers['accept-encoding'] ?? '')) {
      if (!gz.has(f)) gz.set(f, gzipSync(readFileSync(f)));
      res.setHeader('content-encoding', 'gzip');
      return send(200, gz.get(f));
    }
    send(200, readFileSync(f));
  });
  const port = await freePort(undefined, ...envRange('FEETZA_VITE_PORTS', 5600, 5700));
  await new Promise((r) => server.listen(port, '127.0.0.1', r));
  server.on('close', () => clearInterval(pump));
  const url = `http://127.0.0.1:${port}${prefix}`;
  /** The requests since `from` (server ms): count, MB sent, 304s, and when the last ended. */
  const since = (from, re = null) => {
    const l = log.filter((r) => r[3] >= from && (!re || re.test(r[0])));
    return { n: l.length, mb: +(l.reduce((s, r) => s + r[2], 0) / 1048576).toFixed(2), n304: l.filter((r) => r[1] === 304).length, end: Math.max(from, ...l.map((r) => r[4])) };
  };
  return { server, port, mbit, shape, url, log, open, now, since, act };
}

/** Chrome's own throttling, unless the server shapes the line (--shape). */
async function throttle(tab, srv) {
  if (srv.mbit && !srv.shape) await tab.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: (srv.mbit * 1e6) / 8, uploadThroughput: (10 * 1e6) / 8 });
}

async function boot() {
  const srv = await serve();
  const { server } = srv;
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
      await throttle(tab, srv);
      await tab.send('Page.addScriptToEvaluateOnNewDocument', {
        // (Math.random seeded: the same menu foot and pizzas every run, and in every build)
        source: `${LT}
          { let s = 12345; Math.random = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296); }
          new MutationObserver((_, o) => { if (document.querySelector('.splash-hint')) { window.__splash = performance.now(); o.disconnect(); } }).observe(document, { childList: true, subtree: true });
          new MutationObserver((_, o) => { if (document.querySelector('.menu-stats')) { window.__menuUp = performance.now(); o.disconnect(); } }).observe(document, { childList: true, subtree: true });`,
      });
      const from = srv.now();
      await tab.go(srv.url);
      const r = await tab.until(`window.__splash && { splash: Math.round(window.__splash), art: Math.round(performance.getEntriesByName('feetza:art')[0]?.detail ?? -1), lt: __ltSum(0, window.__splash) }`, 180_000, 50);
      tab.splashAt = true;
      // (what reached the server by then: requests and MB, a service worker's own fetches included)
      const atSplash = srv.since(from);
      for (const [n, u] of bytes.list.sort((a, b) => b[0] - a[0]).slice(0, 30)) console.log(`    ${(n / 1048576).toFixed(2)} MB  ${u}`);
      const mb = (n) => +(n / 1048576).toFixed(2);
      const full = {};
      if (!argv.includes('--noMenu')) {
        // (the splash tapped at once, as a player in a hurry would: the menu's art and what loads behind it)
        const at = await tab.eval(`document.querySelector('.splash-hint')?.closest('.screen')?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); return Date.now()`);
        menu.last = Math.max(menu.last, at);
        // (and the server: a service worker's own fetches reach only it)
        for (let k = 0; k < 600 && (menu.open.size || srv.open.size || Date.now() - Math.max(menu.last, srv.act.at) < 3000); k++) await sleep(100);
        menu.last = Math.max(menu.last, srv.act.at);
        full.menuMs = Math.round(r.splash + (menu.last - at));
        // (and when the menu itself was up: the splash's tap waits for the title's room)
        full.upMs = await tab.eval('return Math.round(window.__menuUp ?? -1)');
        full.menuMb = mb(menu.mb);
        // (the main thread's long tasks from the splash until then: their sum and the longest, the hitches on the menu)
        Object.assign(full, await tab.eval(`const lt = window.__lt.filter(([t]) => t > window.__splash); return { menuLt: Math.round(lt.reduce((n, [, d]) => n + d, 0)), menuLtMax: Math.round(Math.max(0, ...lt.map(([, d]) => d))) }`));
      }
      const atMenu = srv.since(from);
      if (process.env.MEASURE_DEBUG) for (const x of srv.log.filter((x) => x[3] >= from).slice(-40)) console.log(`    ${x[3]}–${x[4]} ${x[1]} ${x[2]} ${x[0]}`);
      Object.assign(full, { srvReq: atSplash.n, srvMb: atSplash.mb, srvMenuReq: atMenu.n, srvMenuMb: atMenu.mb });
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
  const srv = await serve();
  const { server, mbit } = srv;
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
      await throttle(tab, srv);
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
      await tab.go(srv.url);
      const cold = await open();
      await tab.go(srv.url);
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

/** A page's network as Chrome sees it (requests served by a service worker too): open requests and when the last one
 * ended. */
function watchNet(tab) {
  const net = { open: new Map(), last: Date.now() };
  const prev = tab.ws.onmessage;
  tab.ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.method === 'Network.requestWillBeSent') net.open.set(d.params.requestId, [d.params.request.url, Date.now()]);
    if (d.method === 'Network.loadingFinished' || d.method === 'Network.loadingFailed') {
      net.open.delete(d.params.requestId);
      net.last = Date.now();
    }
    prev(m);
  };
  return net;
}

/** Until nothing has been fetched for 3 s, as the page and the server see it (a service worker's own fetches reach
 * only the server). Returns when the last request ended (Date.now()). */
async function quiet(net, srv, from) {
  let last = from;
  for (let k = 0; k < 900; k++) {
    last = Math.max(last, net.last, srv.act.at);
    // (a worker's script is reported as the page's request, and its end as the worker's: a request the page holds
    // open for 5 s with nothing at the server is one of those)
    const pageOpen = [...net.open.values()].filter(([, t]) => Date.now() - t < 5000).length;
    if (!pageOpen && !srv.open.size && Date.now() - last >= 3000) break;
    if (process.env.MEASURE_DEBUG && k % 50 === 49) console.log(`    quiet? page ${[...net.open.values()].map(([u]) => u.slice(0, 80))} open, server ${[...srv.open].map((r) => r[0]).slice(0, 3)}, ${Date.now() - last} ms`);
    await sleep(100);
  }
  return last;
}

const SEEDED = `{ let s = 12345; Math.random = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296); }`;
const MARKS = `
  new MutationObserver((_, o) => { if (document.querySelector('.splash-hint')) { window.__splash = performance.now(); o.disconnect(); } }).observe(document, { childList: true, subtree: true });
  new MutationObserver((_, o) => { if (document.querySelector('.menu-stats')) { window.__menuUp = performance.now(); o.disconnect(); } }).observe(document, { childList: true, subtree: true });`;

/** One load of the page in this tab, the splash tapped at once: the splash, the menu up and the menu fully in (ms
 * from the navigation), and what reached the server meanwhile (requests, MB, 304s). */
async function loadOnce(tab, net, srv, nav) {
  const from = srv.now();
  // (the old document marked: what's waited for below is the new one's)
  await tab.eval('window.__gone = true; return 1').catch(() => {});
  const t = Date.now();
  await nav();
  const r = await tab.until(`!window.__gone && window.__splash && { splash: Math.round(window.__splash) }`, 180_000, 50);
  await tab.eval(`document.querySelector('.splash-hint')?.closest('.screen')?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); return 1`);
  await tab.until('!window.__gone && window.__menuUp', 60_000, 50);
  const last = await quiet(net, srv, Date.now());
  const up = await tab.eval('return Math.round(window.__menuUp ?? -1)');
  const s = srv.since(from);
  if (process.env.MEASURE_DEBUG) console.log('    load', JSON.stringify(r), up, s);
  return { splash: r.splash, up, menu: Math.round(last - t), req: s.n, mb: s.mb, n304: s.n304 };
}

/** A return visit: cold (a fresh profile), the page reloaded, then a fresh tab (the old one closed), each the splash,
 * the menu up and fully in, and what reached the server; then the Pizzeria's toppings tab in that tab. Waits after the
 * cold load for a service worker, if the build registers one, to be installed. --shape --net 20 shapes the line at
 * the server (a service worker's fetches are throttled too); --maxAge 0 makes every reload revalidate (a return after
 * the ten minutes Pages caches for). */
async function returnVisit() {
  const srv = await serve();
  const dist = resolve(ROOT, String(arg('dist', '.cache/dist')));
  const ids = Object.keys(JSON.parse(readFileSync(join(dist, 'packs/manifest.json'), 'utf8')).packs?.cards?.entries ?? {}).map((k) => k.replace(/^card:/, ''));
  const INIT = `${LT}
    performance.setResourceTimingBufferSize(5000);
    if (!localStorage.getItem('feetza.save.v1')) localStorage.setItem('feetza.save.v1', JSON.stringify({ tutorialDone: true, seenToppings: ${JSON.stringify(ids)} }));
    ${SEEDED}
    ${MARKS}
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
      const prep = async (tab) => {
        await tab.send('Network.enable');
        await throttle(tab, srv);
        await tab.send('Page.addScriptToEvaluateOnNewDocument', { source: INIT });
        return watchNet(tab);
      };
      let tab = await browser.open();
      let net = await prep(tab);
      const cold = await loadOnce(tab, net, srv, () => tab.go(srv.url));
      // (a service worker the build registers: installed and active before the next load)
      const sw = await tab.eval(`if (!navigator.serviceWorker) return 'none'; for (let k = 0; k < 600; k++) { const r = await navigator.serviceWorker.getRegistration(); if (r?.active && !r.installing && !r.waiting) return 'active'; if (!r && k > 100) return 'none'; await new Promise((x) => setTimeout(x, 100)); } return 'timeout'`, 90_000);
      await quiet(net, srv, Date.now());
      const reload = await loadOnce(tab, net, srv, () => tab.send('Page.reload', {}));
      await quiet(net, srv, Date.now());
      await fetch(`http://127.0.0.1:${browser.cdpPort}/json/close/${tab.targetId}`).catch(() => {});
      tab = await browser.open();
      net = await prep(tab);
      const fresh = await loadOnce(tab, net, srv, () => tab.go(srv.url));
      // the toppings tab in that tab (made → drawn, each card on screen)
      const click = async (text) => {
        const at = await tab.eval(`const e = [...document.querySelectorAll('button')].find((e) => e.offsetParent && e.textContent.startsWith(${JSON.stringify(text)})); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]`);
        if (!at) throw new Error(`no ${text} button`);
        for (const type of ['mousePressed', 'mouseReleased']) await tab.send('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', clickCount: 1 });
      };
      await click('PIZZERIA');
      await tab.until(`[...document.querySelectorAll('button')].some((b) => b.textContent.startsWith('TOPPINGS'))`, 30_000);
      await sleep(400);
      const from = srv.now();
      const t0 = await tab.eval('return performance.now()');
      await click('TOPPINGS');
      await sleep(4000);
      const c = await tab.eval(`
        const vis = [...document.querySelectorAll('[data-card-art]')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && b.bottom > 0 && b.top < innerHeight; });
        const ms = vis.map((e) => (e.__r && e.__m ? e.__r - Math.max(e.__m, ${t0}) : 1e9)).sort((a, b) => a - b);
        return { n: vis.length, ms: Math.round(ms[ms.length >> 1]), max: Math.round(ms.at(-1)), instant: vis.filter((e) => e.classList.contains('instant')).length };`);
      const cs = srv.since(from);
      const flat = (k, o) => Object.fromEntries(Object.entries(o).map(([n, v]) => [k + n[0].toUpperCase() + n.slice(1), v]));
      const r = { sw: sw === 'active' ? 1 : 0, ...flat('cold', cold), ...flat('reload', reload), ...flat('fresh', fresh), cardsMs: c.ms, cardsMax: c.max, cardsInstant: c.instant, cardsReq: cs.n, cardsMb: cs.mb };
      out.push(r);
      console.log(`  run ${i + 1} (service worker: ${sw}): ${JSON.stringify(r)}`);
      const errs = tab.logs.filter((l) => l.type === 'error' || l.type === 'exception');
      if (errs.length) console.log(`    console errors: ${errs.slice(0, 5).map((e) => e.text.slice(0, 200)).join(' | ')}`);
    } finally {
      await browser.close();
    }
    await sleep(500);
  }
  srv.server.close();
  return out;
}

/** A pack atlas of the feet's live textures (src/devPrebuild.ts names them <pack>-live-<unit>-<n>). */
const LIVE_ATLAS = /\/packs\/a\/[a-z0-9]+-live-/;

/** An act's start: a saved run (--save FILE: the save's JSON, its run in the shop before an act's first wave) is
 * continued from the menu, once the menu is fully in, and what's fetched from the act's pack (--pack act2) is timed
 * from the tap: its atlases (count, MB, when the last ended) and everything fetched meanwhile, and the long tasks. */
async function act() {
  const srv = await serve();
  const saveJson = readFileSync(resolve(ROOT, String(arg('save'))), 'utf8');
  const pack = String(arg('pack', 'act2'));
  const out = [];
  for (let i = 0; i < runs; i++) {
    const browser = await startChrome({ size: '1600,900' });
    try {
      const tab = await browser.open();
      await tab.send('Network.enable');
      await throttle(tab, srv);
      await tab.send('Page.addScriptToEvaluateOnNewDocument', { source: `${LT}${SEEDED}${MARKS}
        if (!localStorage.getItem('feetza.save.v1')) localStorage.setItem('feetza.save.v1', ${JSON.stringify(saveJson)});` });
      const net = watchNet(tab);
      await loadOnce(tab, net, srv, () => tab.go(srv.url));
      const at = await tab.eval(`const e = [...document.querySelectorAll('button')].find((e) => e.offsetParent && e.textContent.startsWith('CONTINUE')); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]`);
      if (!at) throw new Error('no CONTINUE button (is --save a saved run?)');
      const from = srv.now();
      const t0 = await tab.eval('return performance.now()');
      for (const type of ['mousePressed', 'mouseReleased']) await tab.send('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', clickCount: 1 });
      await sleep(500);
      await quiet(net, srv, Date.now());
      const a = srv.since(from, new RegExp(`/packs/a/${pack}-`));
      const all = srv.since(from);
      // (the feet's live textures, from any pack: src/game/liveKit.ts)
      const live = srv.since(from, LIVE_ATLAS);
      const lt = await tab.eval(`return __ltSum(${t0}, performance.now())`);
      const r = { packReq: a.n, packMb: a.mb, packMs: a.n ? a.end - from : 0, allReq: all.n, allMb: all.mb, liveReq: live.n, liveMb: live.mb, lt };
      out.push(r);
      console.log(`  run ${i + 1}: ${JSON.stringify(r)}`);
      const errs = tab.logs.filter((l) => l.type === 'error' || l.type === 'exception');
      if (errs.length) console.log(`    console errors: ${errs.slice(0, 5).map((e) => e.text.slice(0, 200)).join(' | ')}`);
    } finally {
      await browser.close();
    }
    await sleep(500);
  }
  srv.server.close();
  return out;
}

/** A cold first play straight through (seeded): the splash tapped as soon as it shows, PLAY and START as soon as
 * they show. When each came and when the run's HUD was up (ms from the navigation); then the first wave's loading:
 * until nothing has been fetched for 3 s (waveIn), with the MB and requests from the HUD until then; and the Peel
 * Locker's thumbnails (the peels pack): MB of them fetched before the HUD, and when their first request started. */
async function play() {
  const srv = await serve();
  const out = [];
  for (let i = 0; i < runs; i++) {
    const browser = await startChrome({ size: '1600,900' });
    try {
      const tab = await browser.open();
      await tab.send('Network.enable');
      await throttle(tab, srv);
      await tab.send('Page.addScriptToEvaluateOnNewDocument', {
        source: `${LT}${SEEDED}
          window.__t = {};
          const mark = (k, sel, act) => new MutationObserver((_, o) => { const el = typeof sel === 'function' ? sel() : document.querySelector(sel); if (el) { window.__t[k] = Math.round(performance.now()); o.disconnect(); act?.(el); } }).observe(document, { childList: true, subtree: true });
          mark('splash', '.splash-hint', (el) => el.closest('.screen').dispatchEvent(new PointerEvent('pointerup', { bubbles: true })));
          mark('menu', () => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'PLAY'), (b) => b.click());
          mark('lineup', () => document.querySelector('.lineup button.green.big') ?? [...document.querySelectorAll('button.green.big')].find((b) => /START/.test(b.textContent)), (b) => b.click());
          mark('run', () => { const h = document.querySelector('.hud'); return h && h.isConnected ? h : null; });`,
      });
      const net = watchNet(tab);
      const from = srv.now();
      const t0 = Date.now();
      await tab.go(srv.url);
      const r = await tab.until('window.__t.run && window.__t', 120_000, 50);
      const runAt = from + r.run;
      const last = await quiet(net, srv, Date.now());
      const peels = srv.log.filter((x) => x[3] >= from && /\/packs\/a\/peels-/.test(x[0]));
      const after = srv.since(runAt);
      const lt = await tab.eval(`return __ltSum(${r.run}, performance.now())`);
      // (the first wave's own loading: what was fetched after the HUD but the Locker's thumbnails and a service
      // worker's (sw.js, and its install's page and code: fetched as data), when the last of it ended)
      const own = srv.log.filter((x) => x[3] >= runAt && !/\/packs\/a\/peels-|\/sw\.js$/.test(x[0]) && !((/\/assets\//.test(x[0]) || x[0].endsWith('/')) && x[5] === 'empty'));
      if (process.env.MEASURE_DEBUG) {
        const g = {};
        for (const x of srv.log.filter((y) => y[3] >= runAt)) {
          const k = `${x[5]} ${x[0].split('/').slice(2, 3)[0]}${/peels-/.test(x[0]) ? ' peels' : ''}`;
          g[k] = [(g[k]?.[0] ?? 0) + 1, (g[k]?.[1] ?? 0) + x[2]];
        }
        console.log('    after the HUD:', JSON.stringify(g));
      }
      if (process.env.MEASURE_DEBUG) for (const x of own.slice(-25)) console.log(`    ${x[3] - from}–${x[4] - from} ${x[1]} ${x[2]} ${x[5]} ${x[0]}`);
      const live = srv.since(runAt, LIVE_ATLAS);
      const res = { ...r, liveMb: live.mb, waveOwn: own.length ? Math.max(...own.map((x) => x[4])) - from : -1, waveIn: Math.round(last - t0), waveMb: after.mb, waveReq: after.n, waveLt: lt, peelsBeforeMb: +(peels.filter((x) => x[3] < runAt).reduce((n, x) => n + x[2], 0) / 1048576).toFixed(2), peelsAt: peels.length ? Math.min(...peels.map((x) => x[3])) - from : -1 };
      out.push(res);
      console.log(`  run ${i + 1}: ${JSON.stringify(res)}`);
      const errs = tab.logs.filter((l) => l.type === 'error' || l.type === 'exception');
      if (errs.length) console.log(`    console errors: ${errs.slice(0, 5).map((e) => e.text.slice(0, 200)).join(' | ')}`);
    } finally {
      await browser.close();
    }
    await sleep(500);
  }
  srv.server.close();
  return out;
}

/** The frame time in busy waves (see the header): one row per run and wave. */
async function wave() {
  const waves = String(arg('waves', '9,34,59,89')).split(',').map(Number);
  const secs = Number(arg('secs', 12));
  const settle = Number(arg('settle', 8));
  const { vite, url } = await startVite({ cacheDir: resolve(ROOT, '.cache/measure-load/vite') });
  const out = [];
  try {
    for (let i = 0; i < runs; i++) {
      const browser = await startChrome({ size: '1600,900' });
      try {
        const tab = await browser.open();
        await tab.send('Page.addScriptToEvaluateOnNewDocument', { source: LT });
        await tab.go(`${url}?dev`);
        await tab.until('window.F && F.boot', 120_000);
        await tab.eval('await F.boot()');
        await tab.eval('for (let i = 0; i < 600 && (await F.artCache.pending()) > 0; i++) await new Promise((r) => setTimeout(r, 50))', 60_000);
        for (const w of waves) {
          const r = await tab.eval(`
            const lk = await import('/src/game/liveKit.ts');
            const s0 = lk.liveStats();
            F.startGame({ wave: ${w}, intros: false, seed: 1 });
            F.bot(true);
            const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
            // (its live textures in: none queued for a second)
            for (let i = 0, quiet = 0; i < 1500 && quiet < 50; i++) { await sleep(20); quiet = lk.liveWarmPending() > 0 ? 0 : quiet + 1; }
            // (into the wave, feet on screen)
            await sleep(${settle * 1000});
            const g = F.game.scene.getScene('Game');
            const ft = [];
            const t0 = performance.now();
            await new Promise((res) => { let last = performance.now(); const step = (t) => { ft.push(t - last); last = t; if (t - t0 < ${secs * 1000}) requestAnimationFrame(step); else res(); }; requestAnimationFrame((t) => { last = t; requestAnimationFrame(step); }); });
            const lt = __ltSum(t0, performance.now());
            const s1 = lk.liveStats();
            const sorted = ft.sort((a, b) => a - b);
            const pc = (q) => +sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))].toFixed(1);
            let lkMb = 0;
            for (const k of F.game.textures.getTextureKeys()) if (k.startsWith('lk_')) { const im = F.game.textures.get(k).getSourceImage(); lkMb += (im.width * im.height * 4) / 1048576; }
            const feet = g?.core?.feet?.length ?? -1;
            F.bot(false);
            return { wave: ${w}, frames: ft.length, med: pc(0.5), p95: pc(0.95), p99: pc(0.99), max: pc(1), over20: ft.filter((d) => d > 20).length, lt, packed: s1.packed - s0.packed, packMs: s1.packMs - s0.packMs, painted: s1.painted - s0.painted, lkMb: +lkMb.toFixed(1), feet };`, 180_000);
          out.push(r);
          console.log(`  run ${i + 1}: ${JSON.stringify(r)}`);
        }
        const errs = tab.logs.filter((l) => l.type === 'error' || l.type === 'exception');
        if (errs.length) console.log(`    console errors: ${errs.slice(0, 5).map((e) => e.text.slice(0, 200)).join(' | ')}`);
      } finally {
        await browser.close();
      }
      await sleep(500);
    }
  } finally {
    await vite.close();
  }
  // (the median per wave, then over all)
  for (const w of waves) {
    const rs = out.filter((r) => r.wave === w);
    const keys = Object.keys(rs[0]).filter((k) => typeof rs[0][k] === 'number');
    console.log(`[measure] wave ${w} median: ${JSON.stringify(Object.fromEntries(keys.map((k) => [k, median(rs.map((r) => r[k]))])))}`);
  }
  return out;
}

console.log(`[measure] ${what}, ${runs} runs; load average ${loadavg().map((x) => x.toFixed(1)).join(' ')}`);
const modes = { boot, cards, stage, return: returnVisit, act, play, wave };
const res = modes[what] ? await modes[what]() : (console.error(`one of ${Object.keys(modes).join(', ')}`), process.exit(2));
const keys = Object.keys(res[0]).filter((k) => typeof res[0][k] === 'number');
console.log(`[measure] median: ${JSON.stringify(Object.fromEntries(keys.map((k) => [k, median(res.map((r) => r[k]))])))}`);
process.exit(0);
