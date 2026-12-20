#!/usr/bin/env node
// Before/after timings for the art packs: for each mode (packs, then ?noPacks), a fresh Chrome
// profile (nothing in the art cache, nothing in the HTTP cache) on the dev server:
//   boot     page load → the title's art built (performance mark feetza:art), and its main-thread long tasks;
//   locker   the Peel Locker opened cold → every tile on screen showing its thumbnail; then scrolled through to the
//            end (a screen every 150 ms) → every tile filled;
//   run      a new run → its first stage's still art all in (the warmer idle);
//   stage    the shop after wave 5 opened → the rooftop's live layer built (stage 2's backdrop) while it's up;
//   cards    the shop opened with every topping card that has art → every card's art on screen (its still), then every
//            moving card live (src/ui/cardArt.ts's go-live queue: `.cart.live`), the long tasks over the first 3 s and
//            the longest; and each card's memory against its budget (CardSceneSpec.budget: its pieces, its still and
//            its module caches after a loop of its live code; over it fails the run).
//   yours    Your Toppings opened with every full-art (Legendary) card owned and scrolled through: what the cards hold
//            (F.cartMemory: art, canvases, module caches) and Chrome's memory (every process's RSS, after a GC), then
//            again with the window closed (the caches let go).
//   --steps cards (or boot,locker,run,stage,cards) runs only those; --modes noCardArt measures the shop with every
//   card its icon (as before the cards had art); --cards a,b,c deals those cards (up to 6; default the first six with
//   art), e.g. a batch's Legendaries against the pilot's four.
// Long tasks (main thread blocked over 50 ms) are summed for each window: the hitches a player feels.
//
//   node scripts/prebuild/measure.mjs [--modes packs,noPacks] [--steps …] [--cache-dir DIR] [--cdp-port N]

import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { sleep, startChrome, startVite } from './harness.mjs';

const argv = process.argv.slice(2);
const arg = (n, d) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : d);
const modes = String(arg('modes', 'packs,noPacks')).split(',');
const steps = new Set(String(arg('steps', 'boot,locker,run,stage,cards,yours')).split(','));
/** The cards the shop deals for the cards step (default: the first six with art). */
const dealt = arg('cards') ? String(arg('cards')).split(',') : null;
let overBudget = 0;
const { vite, url } = await startVite({ cacheDir: arg('cache-dir') ? resolve(arg('cache-dir')) : undefined });

const PAGE_HELPERS = `
  window.__lt = window.__lt || [];
  if (!window.__ltObs) { window.__ltObs = new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push([e.startTime, e.duration]); }); window.__ltObs.observe({ type: 'longtask', buffered: true }); }
  // the long animation frames (what a long frame spent its time on: its scripts, by source, and its style and layout)
  window.__loaf = window.__loaf || [];
  if (!window.__loafObs && PerformanceObserver.supportedEntryTypes?.includes('long-animation-frame')) { window.__loafObs = new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__loaf.push({ t: e.startTime, d: e.duration, layout: e.startTime + e.duration - (e.styleAndLayoutStart || e.startTime + e.duration), blocking: e.blockingDuration, scripts: e.scripts.map((s) => ({ d: Math.round(s.duration), forced: Math.round(s.forcedStyleAndLayoutDuration), what: (s.invoker || s.invokerType) + ' ' + (s.sourceFunctionName || '') + ' ' + String(s.sourceURL).split('/src/').pop().split('?')[0] })).filter((s) => s.d >= 4) }); }); window.__loafObs.observe({ type: 'long-animation-frame', buffered: true }); }
  window.__ltSum = (a, b) => Math.round(window.__lt.filter(([t]) => t >= a && t <= b).reduce((n, [, d]) => n + d, 0));
`;

/** Chrome's memory: the RSS of its process and all its descendants (MB). */
function rssMb(pid) {
  const rows = execFileSync('ps', ['-A', '-o', 'pid=,ppid=,rss='], { encoding: 'utf8' })
    .trim()
    .split('\n')
    .map((l) => l.trim().split(/\s+/).map(Number));
  const kids = new Map();
  for (const [p, pp] of rows) kids.set(pp, [...(kids.get(pp) ?? []), p]);
  const rss = new Map(rows.map(([p, , r]) => [p, r]));
  let n = 0;
  const todo = [pid];
  while (todo.length) {
    const p = todo.pop();
    n += rss.get(p) ?? 0;
    todo.push(...(kids.get(p) ?? []));
  }
  return Math.round(n / 1024);
}

const out = {};
for (const mode of modes) {
  const browser = await startChrome({ port: arg('cdp-port') ? Number(arg('cdp-port')) : undefined, size: '1600,900' });
  try {
    const tab = await browser.open();
    // the long-task observer from the first moment
    await tab.send('Page.addScriptToEvaluateOnNewDocument', { source: PAGE_HELPERS });
    // (noCardArt: the shop as it was before the topping cards had art, every card its icon)
    await tab.go(`${url}?dev${mode === 'noPacks' ? '&noPacks' : mode === 'noCardArt' ? '&noCardArt' : ''}`);
    const boot = await tab.until(`performance.getEntriesByName('feetza:art')[0] && window.__assetMs !== undefined && { at: Math.round(performance.getEntriesByName('feetza:art')[0].startTime), assetMs: window.__assetMs, lt: __ltSum(0, performance.now()) }`, 180_000, 100);
    await tab.until('window.F && F.boot', 60_000);
    await tab.eval('await F.boot()');
    await sleep(1500);

    // the shop with the topping cards that have art, cold: until every card's art shows, and its memory
    if (steps.has('cards'))
      await tab.eval(`
      await Promise.all([import('/src/content/art.ts'), import('/src/content/cards.ts')]);
      F.startGame({ wave: 12, coins: 900, intros: false, seed: 1 });
      for (let i = 0; i < 600 && !document.querySelector('.shop2 .cards .card'); i++) await new Promise((r) => setTimeout(r, 20));
      await new Promise((r) => setTimeout(r, 1500));`, 120_000);
    // (--profile: a CPU profile of the shop's 3 s, its functions by their own time)
    if (steps.has('cards') && argv.includes('--profile')) {
      await tab.send('Profiler.enable');
      await tab.send('Profiler.setSamplingInterval', { interval: 200 });
      await tab.send('Profiler.start');
    }
    const cards = !steps.has('cards') ? null : await tab.eval(`
      const { cardArtIds } = await import('/src/game/cardArt.ts');
      const { UPGRADE_BY_ID } = await import('/src/content/toppingData.ts');
      const ids = ${JSON.stringify(dealt)} ?? cardArtIds();
      const g = F.scene('Game');
      const t0 = performance.now();
      g.core.shop.cur.cards = ids.slice(0, 6).map((id) => UPGRADE_BY_ID[id]);
      g.core.shop.refresh();
      const renderMs = Math.round(performance.now() - t0);
      const shown = () => document.querySelectorAll('.shop2 .cart.ready').length >= document.querySelectorAll('.shop2 .cart').length;
      for (let i = 0; i < 1200 && !shown(); i++) await new Promise((r) => setTimeout(r, 10));
      const ms = Math.round(performance.now() - t0);
      const lt = __ltSum(t0, performance.now());
      // then every moving card live (the go-live queue marks them .live; a build without it: none, so the 3 s)
      const moving = () => document.querySelectorAll('.shop2 .cart:not(.m-still)').length;
      const lived = () => document.querySelectorAll('.shop2 .cart.live').length >= moving();
      for (let i = 0; i < 300 && !lived() && performance.now() - t0 < 3000; i++) await new Promise((r) => setTimeout(r, 10));
      const liveMs = lived() ? Math.round(performance.now() - t0) : null;
      while (performance.now() - t0 < 3000) await new Promise((r) => setTimeout(r, 50));
      const inWin = window.__lt.filter(([t]) => t >= t0 && t <= t0 + 3000);
      const lt3 = Math.round(inWin.reduce((n, [, d]) => n + d, 0));
      const ltMax = Math.round(inWin.reduce((n, [, d]) => Math.max(n, d), 0));
      const slices = F.cartGoLive ? await F.cartGoLive() : [];
      // (profiling: the memory is measured after the profile stops, so its painting stays out of the shop's 3 s)
      const noMem = new URLSearchParams(location.search).has('noCardArt') || ${argv.includes('--profile')};
      return { renderMs, ms, lt, liveMs, lt3, ltMax, ltCount: inWin.length, longTasks: inWin.map(([t, d]) => [Math.round(t - t0), Math.round(d)]), loaf: window.__loaf.filter((e) => e.t >= t0 && e.t <= t0 + 3000 && e.blocking > 0).map((e) => ({ ...e, t: Math.round(e.t - t0), d: Math.round(e.d), layout: Math.round(e.layout) })), slices, cards: ids.length, memory: noMem ? [] : await F.cardArtMemory() };`, 120_000);
    if (steps.has('cards') && argv.includes('--profile')) {
      const { profile } = (await tab.send('Profiler.stop')).result;
      const self = new Map();
      const dt = new Map(profile.nodes.map((n) => [n.id, 0]));
      const ts = profile.timeDeltas;
      profile.samples.forEach((id, i) => dt.set(id, dt.get(id) + (ts[i + 1] ?? 0) / 1000));
      for (const n of profile.nodes) {
        const cf = n.callFrame;
        const key = `${cf.functionName || '(anon)'} ${cf.url.replace(/^.*\/src\//, 'src/').replace(/\?.*$/, '')}:${cf.lineNumber + 1}`;
        self.set(key, (self.get(key) ?? 0) + dt.get(n.id));
      }
      const top = [...self].filter(([k]) => !/^\((idle|program|garbage collector)\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 30);
      console.log("[profile] the shop's 3 s, by own time:");
      for (const [k, v] of top) console.log(`  ${v.toFixed(1).padStart(7)} ms  ${k}`);
      console.log(`  (idle ${(self.get('(idle) :0') ?? 0).toFixed(0)} ms, GC ${(self.get('(garbage collector) :0') ?? 0).toFixed(0)} ms, program ${(self.get('(program) :0') ?? 0).toFixed(0)} ms)`);
      // whose code it was: the time under each source file of the art (a card, a style pack, the kit), counted once a
      // sample at the innermost such file on its stack
      const parent = new Map();
      for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
      const byId = new Map(profile.nodes.map((n) => [n.id, n]));
      const owner = new Map();
      const ownerOf = (id) => {
        if (owner.has(id)) return owner.get(id);
        const n = byId.get(id);
        const m = n.callFrame.url.match(/\/src\/((?:content|art|ui|game)\/[^?]+)/);
        const o = m ? m[1] : parent.has(id) ? ownerOf(parent.get(id)) : null;
        owner.set(id, o);
        return o;
      };
      // who forces a layout: the time in getBoundingClientRect by its caller (a read with the page's layout dirty pays
      // for the layout there)
      const rectBy = new Map();
      for (const [id, d] of dt) {
        const n = byId.get(id);
        if (n.callFrame.functionName !== 'getBoundingClientRect' || d <= 0 || !parent.has(id)) continue;
        const cf = byId.get(parent.get(id)).callFrame;
        const k = `${cf.functionName || '(anon)'} ${cf.url.replace(/^.*\/src\//, 'src/').replace(/\?.*$/, '')}:${cf.lineNumber + 1}`;
        rectBy.set(k, (rectBy.get(k) ?? 0) + d);
      }
      if (rectBy.size) {
        console.log("[profile] the shop's 3 s, getBoundingClientRect by its caller:");
        for (const [k, v] of [...rectBy].sort((a, b) => b[1] - a[1]).slice(0, 10)) console.log(`  ${v.toFixed(1).padStart(7)} ms  ${k}`);
      }
      const files = new Map();
      for (const [id, d] of dt) {
        const o = ownerOf(id);
        if (o && d > 0) files.set(o, (files.get(o) ?? 0) + d);
      }
      console.log("[profile] the shop's 3 s, by source file (the innermost art file on the stack):");
      for (const [k, v] of [...files].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`  ${v.toFixed(1).padStart(7)} ms  ${k}`);
      if (cards && mode !== 'noCardArt') cards.memory = await tab.eval('return await F.cardArtMemory()', 120_000);
    }
    if (cards) {
      for (const c of cards.memory) {
        if (!c.ok) overBudget++;
        console.log(`[cards] ${c.id}: ${(c.bytes / 1048576).toFixed(2)} MB in ${c.pieces} pieces${c.caches !== undefined ? ` (caches ${(c.caches / 1048576).toFixed(2)})` : ''}, budget ${(c.budget / 1048576).toFixed(2)} MB${c.ok ? '' : ' OVER'}`);
      }
      const by = {};
      for (const x of cards.slices) (by[x.id] ??= []).push(`${x.what} ${x.ms}`);
      for (const [id, l] of Object.entries(by)) console.log(`[cards] ${mode}: ${id} going live: ${l.join(', ')} ms`);
      for (const e of cards.loaf ?? []) console.log(`[cards] ${mode}: a long frame at ${e.t} ms, ${e.d} ms (style and layout ${e.layout} ms): ${e.scripts.map((x) => `${x.what} ${x.d}${x.forced ? ` (forced layout ${x.forced})` : ''}`).join('; ')}`);
      if (cards.longTasks?.length) console.log(`[cards] ${mode}: long tasks (ms after the deal, ms long): ${cards.longTasks.map(([a, d]) => `${a}+${d}`).join(', ')}`);
      console.log(`[cards] ${mode}: the shop drawn in ${cards.renderMs} ms, its art all on screen in ${cards.ms} ms (long tasks ${cards.lt} ms), live in ${cards.liveMs ?? '?'} ms; over its first 3 s ${cards.ltCount} long tasks, ${cards.lt3} ms, the longest ${cards.ltMax} ms`);
    }

    // Your Toppings with every full-art card owned, scrolled through: the memory the cards hold, and Chrome's
    const yours = !steps.has('yours') || mode === 'noCardArt' ? null : await (async () => {
      const before = await tab.eval(`
        await Promise.all([import('/src/content/art.ts'), import('/src/content/cards.ts')]);
        const { cardArtIds, cardScene } = await import('/src/game/cardArt.ts');
        const ids = cardArtIds().filter((id) => cardScene(id)?.frame === 'full');
        window.__ytIds = ids;
        F.startGame({ wave: 12, coins: 900, intros: false, seed: 1, upgrades: Object.fromEntries(ids.map((id) => [id, 1])) });
        for (let i = 0; i < 600 && !document.querySelector('.shop2 .cards .card'); i++) await new Promise((r) => setTimeout(r, 20));
        await new Promise((r) => setTimeout(r, 3000));
        return { owned: ids.length };`, 120_000);
      await tab.send('HeapProfiler.collectGarbage');
      const shopRss = rssMb(browser.pid);
      const open = await tab.eval(`
        const b = [...document.querySelectorAll('button')].find((x) => /YOUR TOPPINGS/i.test(x.textContent));
        b?.click();
        await new Promise((r) => setTimeout(r, 1500));
        const sc = document.querySelector('.yt-list');
        for (let i = 0; sc && i < 200 && sc.scrollTop + sc.clientHeight < sc.scrollHeight - 2; i++) { sc.scrollTop += sc.clientHeight * 0.8; await new Promise((r) => setTimeout(r, 250)); }
        await new Promise((r) => setTimeout(r, 1500));
        if (sc) sc.scrollTop = 0;
        await new Promise((r) => setTimeout(r, 2500));
        return { view: sc?.classList.contains('yt-cards') ? 'cards' : 'rows', mem: F.cartMemory ? await F.cartMemory() : null };`, 120_000);
      await tab.send('HeapProfiler.collectGarbage');
      const openRss = rssMb(browser.pid);
      const shut = await tab.eval(`
        const { ui } = await import('/src/ui/ui.ts');
        ui.close();
        await new Promise((r) => setTimeout(r, 2500));
        const { cardCacheReport } = await import('/src/art/scene/cardCache.ts');
        const shop = [...document.querySelectorAll('.shop2 .cart.live')].map((e) => e.closest('.card')?.dataset.id ?? '?');
        return { mem: F.cartMemory ? await F.cartMemory() : null, held: cardCacheReport(), shop };`, 60_000);
      await tab.send('HeapProfiler.collectGarbage');
      const shutRss = rssMb(browser.pid);
      return { ...before, view: open.view, shopRss, openRss, shutRss, open: open.mem, shut: shut.mem, held: shut.held, shop: shut.shop };
    })();
    if (yours) {
      const mb = (n) => (n / 1048576).toFixed(1);
      const m = (x) => (x ? `cards ${x.cards}, art ${mb(x.art)} MB, canvases ${mb(x.canvases)} MB, caches ${mb(x.caches)} MB, ${x.live} live; ${mb(x.total)} MB in all` : 'n/a');
      console.log(`[yours] ${mode}: ${yours.owned} full-art cards owned, Your Toppings as ${yours.view}: Chrome ${yours.shopRss} MB in the shop → ${yours.openRss} MB with Your Toppings open → ${yours.shutRss} MB closed`);
      console.log(`[yours] ${mode}: open: ${m(yours.open)}`);
      console.log(`[yours] ${mode}: closed: ${m(yours.shut)}`);
      if (yours.held?.length) console.log(`[yours] ${mode}: caches held closed: ${yours.held.map((x) => `${x.id} ${mb(x.bytes)} MB`).join(', ')}; live in the shop: ${yours.shop.join(', ') || 'none'}`);
    }

    // the Peel Locker, cold
    const locker = !steps.has('locker') ? null : await tab.eval(`
      const { ui } = await import('/src/ui/ui.ts');
      const t0 = performance.now();
      ui.closeAll();
      ui.locker(() => {});
      const vis = () => [...document.querySelectorAll('img[data-peel]')].filter((i) => { const r = i.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width > 0; });
      let n = 0;
      for (let i = 0; i < 1200; i++) {
        const v = vis();
        n = v.length;
        if (n >= 8 && v.every((im) => im.getAttribute('src') && im.complete)) break;
        await new Promise((r) => setTimeout(r, 25));
      }
      const ms = Math.round(performance.now() - t0);
      // then scrolled through, a screen every 150 ms, to the last tile filled
      const sc = [...document.querySelectorAll('.scroll')].find((e) => e.querySelector('img[data-peel]'));
      const all = () => [...document.querySelectorAll('img[data-peel]')];
      const t1 = performance.now();
      for (let i = 0; i < 2000; i++) {
        if (sc) sc.scrollTop += sc.clientHeight;
        await new Promise((r) => setTimeout(r, 150));
        if (sc && sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 2 && all().every((im) => im.getAttribute('src'))) break;
      }
      const res = { ms, tiles: n, lt: __ltSum(t0, t1), scrollMs: Math.round(performance.now() - t1), filled: all().filter((im) => im.getAttribute('src')).length + '/' + all().length, scrollLt: __ltSum(t1, performance.now()) };
      ui.closeAll();
      return res;`, 120_000);

    // a new run: its first stage's art
    const run = !steps.has('run') ? null : await tab.eval(`
      const t0 = performance.now();
      F.startGame({ intros: false });
      await new Promise((r) => setTimeout(r, 300));
      for (let i = 0; i < 2400; i++) { if ((await F.artCache.pending()) === 0) break; await new Promise((r) => setTimeout(r, 25)); }
      return { ms: Math.round(performance.now() - t0), lt: __ltSum(t0, performance.now()) };`, 120_000);

    // a stage change: a run at the shop after wave 5 (the boss) opens the shop before wave 6, which builds the
    // rooftop's live layer while it's up (as a real run does)
    const stage = !steps.has('stage') ? null : await tab.eval(`
      F.startGame({ wave: 5, kit: true, intros: false });
      await new Promise((r) => setTimeout(r, 5000));
      const g = F.game.scene.getScene('Game');
      if (window.ui?.closeAll) ui.closeAll();
      const { ui: u } = await import('/src/ui/ui.ts');
      u.closeAll();
      g.core.run.wave = 5;
      const t0 = performance.now();
      g.core.shop.open(true);
      const has = () => F.game.textures.exists('bgk_rooftop_base');
      for (let i = 0; i < 2400 && !has(); i++) await new Promise((r) => setTimeout(r, 20));
      await new Promise((r) => setTimeout(r, 300));
      return { ms: Math.round(performance.now() - t0), ok: has(), lt: __ltSum(t0, performance.now()) };`, 120_000);
    const packs = await tab.eval('return await F.packs()');
    const errors = tab.logs.filter((l) => l.type === 'error' || l.type === 'exception').map((l) => l.text.slice(0, 200));
    out[mode] = { boot, cards, yours, locker, run, stage, fetchedMb: packs.mb, decodes: packs.decodes, decodeMs: packs.decodeMs, hits: packs.hits, misses: packs.misses, errors };
    console.log(mode, JSON.stringify(out[mode]));
  } finally {
    await browser.close();
  }
  await sleep(1000);
}
await vite.close();
console.log(JSON.stringify(out, null, 2));
if (overBudget) {
  console.error(`[cards] ${overBudget} card(s) over their memory budget`);
  process.exitCode = 1;
}
