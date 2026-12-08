#!/usr/bin/env node
// Before/after timings for the art packs: for each mode (packs, then ?noPacks), a fresh Chrome
// profile (nothing in the art cache, nothing in the HTTP cache) on the dev server:
//   boot     page load → the title's art built (performance mark feetza:art), and its main-thread long tasks;
//   locker   the Peel Locker opened cold → every tile on screen showing its thumbnail; then scrolled through to the
//            end (a screen every 150 ms) → every tile filled;
//   run      a new run → its first stage's still art all in (the warmer idle);
//   stage    the shop after wave 5 opened → the rooftop's live layer built (stage 2's backdrop) while it's up;
//   cards    the shop opened with every topping card that has art → every card's art on screen, and each card's
//            texture memory against its budget (CardSceneSpec.budget: over it fails the run).
//   --steps cards (or boot,locker,run,stage,cards) runs only those; --modes noCardArt measures the shop with every
//   card its icon (as before the cards had art); --cards a,b,c deals those cards (up to 6; default the first six with
//   art), e.g. a batch's Legendaries against the pilot's four.
// Long tasks (main thread blocked over 50 ms) are summed for each window: the hitches a player feels.
//
//   node scripts/prebuild/measure.mjs [--modes packs,noPacks] [--steps …] [--cache-dir DIR] [--cdp-port N]

import { resolve } from 'node:path';
import { sleep, startChrome, startVite } from './harness.mjs';

const argv = process.argv.slice(2);
const arg = (n, d) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : d);
const modes = String(arg('modes', 'packs,noPacks')).split(',');
const steps = new Set(String(arg('steps', 'boot,locker,run,stage,cards')).split(','));
/** The cards the shop deals for the cards step (default: the first six with art). */
const dealt = arg('cards') ? String(arg('cards')).split(',') : null;
let overBudget = 0;
const { vite, url } = await startVite({ cacheDir: arg('cache-dir') ? resolve(arg('cache-dir')) : undefined });

const PAGE_HELPERS = `
  window.__lt = window.__lt || [];
  if (!window.__ltObs) { window.__ltObs = new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push([e.startTime, e.duration]); }); window.__ltObs.observe({ type: 'longtask', buffered: true }); }
  window.__ltSum = (a, b) => Math.round(window.__lt.filter(([t]) => t >= a && t <= b).reduce((n, [, d]) => n + d, 0));
`;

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
    const cards = !steps.has('cards') ? null : await tab.eval(`
      await import('/src/content/art.ts');
      const { cardArtIds } = await import('/src/game/cardArt.ts');
      const { UPGRADE_BY_ID } = await import('/src/content/toppingData.ts');
      const ids = ${JSON.stringify(dealt)} ?? cardArtIds();
      F.startGame({ wave: 12, coins: 900, intros: false, seed: 1 });
      for (let i = 0; i < 600 && !document.querySelector('.shop2 .cards .card'); i++) await new Promise((r) => setTimeout(r, 20));
      const g = F.scene('Game');
      const t0 = performance.now();
      g.core.shop.cur.cards = ids.slice(0, 6).map((id) => UPGRADE_BY_ID[id]);
      g.core.shop.refresh();
      const renderMs = Math.round(performance.now() - t0);
      const shown = () => document.querySelectorAll('.shop2 .cart.ready').length >= document.querySelectorAll('.shop2 .cart').length;
      for (let i = 0; i < 1200 && !shown(); i++) await new Promise((r) => setTimeout(r, 10));
      const ms = Math.round(performance.now() - t0);
      const lt = __ltSum(t0, performance.now());
      return { renderMs, ms, lt, cards: ids.length, memory: new URLSearchParams(location.search).has('noCardArt') ? [] : await F.cardArtMemory() };`, 120_000);
    if (cards) {
      for (const c of cards.memory) {
        if (!c.ok) overBudget++;
        console.log(`[cards] ${c.id}: ${(c.bytes / 1048576).toFixed(2)} MB in ${c.pieces} pieces, budget ${(c.budget / 1048576).toFixed(2)} MB${c.ok ? '' : ' OVER'}`);
      }
      console.log(`[cards] ${mode}: the shop drawn in ${cards.renderMs} ms, its art all on screen in ${cards.ms} ms (long tasks ${cards.lt} ms)`);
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
    out[mode] = { boot, cards, locker, run, stage, fetchedMb: packs.mb, decodes: packs.decodes, decodeMs: packs.decodeMs, hits: packs.hits, misses: packs.misses, errors };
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
