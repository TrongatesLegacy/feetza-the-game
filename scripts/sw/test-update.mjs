#!/usr/bin/env node
// The service worker's update path, on a production build (--dist DIR, built with packs), served under the Pages
// path (/feetza-the-game/) in one Chrome profile:
//
//   A   the build, loaded cold: the worker installs (the code fetched), takes the page and adopts what it fetched.
//   B   a copy of it changed as a deploy changes it: the entry chunk and everything importing it renamed with new
//       contents (window.__build = 'B'), act 2's beach scene's chunk renamed (A's is gone from the server), one of the
//       menu's atlases renamed in the manifest; its sw.js written again (scripts/sw/build.mjs).
//
// Then, with the server switched to B: a new tab gets B's page and B's code and packs (A's worker still running it,
// B's installed and waiting); A's page, still open, can still load A's beach chunk (from the cache: the server has
// none); every tab closed and a new one opened, B's worker runs it and the cache holds only B's files; the server
// stopped, the page loads offline (B's), up to the menu; a preview's path under the scope is left to the network.
//
//   node scripts/sw/test-update.mjs --dist .cache/dist [--keep] [--shots DIR]
//   (--keep: leave B's copy, beside the build; --shots: the menu online and offline as PNGs, DIR/sw-menu-*.png)

import { createServer } from 'node:http';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync, unlinkSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { extname, join, resolve } from 'node:path';
import { ROOT, envRange, freePort, sleep, startChrome } from '../prebuild/harness.mjs';
import { writeServiceWorker } from './build.mjs';

const argv = process.argv.slice(2);
const arg = (n, d) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : d);
const A = resolve(ROOT, String(arg('dist', '.cache/dist')));
if (!existsSync(join(A, 'sw.js'))) throw new Error(`no build with a service worker in ${A}`);
const B = `${A}-swB`;
const CUR = `${A}-swCur`;
const BASE = '/feetza-the-game/';

let failed = 0;
const ok = (cond, what) => {
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${what}`);
  if (!cond) failed++;
};

// ——— B: the build changed as a deploy changes it ———
rmSync(B, { recursive: true, force: true });
if (spawnSync('cp', ['-cR', A, B]).status !== 0) spawnSync('cp', ['-R', A, B]);
const assets = join(B, 'assets');
const html = readFileSync(join(B, 'index.html'), 'utf8');
const entry = /assets\/(index-[\w-]+\.js)/.exec(html)[1];
const beach = readdirSync(assets).find((f) => /^scene-beach-[\w-]+\.js$/.test(f));
const renamed = new Map();
const newName = (f) => f.replace(/-[\w-]{8}(\.\w+)$/, (_, ext) => `-${createHash('sha256').update(f + 'B').digest('base64url').slice(0, 8)}${ext}`);
const change = (f, edit) => {
  const to = newName(f);
  writeFileSync(join(assets, to), edit(readFileSync(join(assets, f), 'utf8')));
  unlinkSync(join(assets, f));
  renamed.set(f, to);
};
change(entry, (s) => `${s}\nwindow.__build = 'B';\n`);
change(beach, (s) => `${s}\n// B\n`);
// (everything naming a renamed file is renamed too, as its contents changed: until nothing more changes)
for (let again = true; again; ) {
  again = false;
  for (const f of readdirSync(assets)) {
    if (!/\.(js|css)$/.test(f) || [...renamed.values()].includes(f)) continue;
    const s = readFileSync(join(assets, f), 'utf8');
    if (![...renamed.keys()].some((k) => s.includes(k))) continue;
    change(f, (x) => [...renamed].reduce((t, [k, v]) => t.split(k).join(v), x));
    again = true;
  }
}
for (const f of readdirSync(assets).filter((x) => /\.(js|css)$/.test(x))) {
  const s = readFileSync(join(assets, f), 'utf8');
  const t = [...renamed].reduce((x, [k, v]) => x.split(k).join(v), s);
  if (t !== s) writeFileSync(join(assets, f), t);
}
writeFileSync(join(B, 'index.html'), [...renamed].reduce((x, [k, v]) => x.split(k).join(v), html));
// one of the menu's atlases (the sprites') under a new name
const man = JSON.parse(readFileSync(join(B, 'packs/manifest.json'), 'utf8'));
const atlas = man.packs.shared.atlases.find((a) => /sprites-/.test(a.file));
const oldAtlas = atlas.file;
atlas.file = oldAtlas.replace(/\.[0-9a-f]{10}\./, '.0123456789.');
renameSync(join(B, 'packs', oldAtlas), join(B, 'packs', atlas.file));
writeFileSync(join(B, 'packs/manifest.json'), JSON.stringify(man));
writeServiceWorker(B);
const newEntry = renamed.get(entry);
console.log(`[sw-test] B: ${renamed.size} chunks renamed (entry ${entry} → ${newEntry}, ${beach} → ${renamed.get(beach)}), atlas ${oldAtlas} → ${atlas.file}`);

// ——— a static server for whichever build CUR points at ———
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.bin': 'application/octet-stream' };
const point = (d) => {
  rmSync(CUR, { force: true });
  symlinkSync(d, CUR);
};
point(A);
const hits = [];
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  hits.push(p);
  if (!p.startsWith(BASE)) return res.writeHead(404).end();
  p = '/' + p.slice(BASE.length);
  if (p.endsWith('/')) p += 'index.html';
  const f = join(CUR, p);
  if (!existsSync(f) || !statSync(f).isFile()) return res.writeHead(404).end('not here');
  res.setHeader('content-type', TYPES[extname(f)] ?? 'application/octet-stream');
  res.setHeader('cache-control', 'max-age=600');
  res.end(readFileSync(f));
});
const port = await freePort(undefined, ...envRange('FEETZA_VITE_PORTS', 5600, 5700));
await new Promise((r) => server.listen(port, '127.0.0.1', r));
const url = `http://127.0.0.1:${port}${BASE}`;

const browser = await startChrome({ size: '1280,720' });
const tabs = [];
const open = async () => {
  const t = await browser.open();
  tabs.push(t);
  return t;
};
const close = async (t) => {
  await fetch(`http://127.0.0.1:${browser.cdpPort}/json/close/${t.targetId}`).catch(() => {});
  t.ws?.close();
};
const toMenu = async (t) => {
  await t.until(`document.querySelector('.splash-hint')`, 120_000, 100);
  await t.eval(`document.querySelector('.splash-hint').closest('.screen').dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); return 1`);
  await t.until(`document.querySelector('.menu-stats')`, 60_000, 100);
};
const shots = arg('shots', null);
const shot = async (t, name) => {
  if (!shots) return;
  mkdirSync(shots, { recursive: true });
  await sleep(1500);
  const r = await t.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(shots, `sw-menu-${name}.png`), Buffer.from(r.result.data, 'base64'));
};
const errors = (t) => t.logs.slice(t.logMark ?? 0).filter((l) => l.type === 'error' || l.type === 'exception').map((l) => l.text.slice(0, 160));
const cached = (t) => t.eval(`const c = await caches.open((await caches.keys()).find((n) => n.startsWith('feetza-sw'))); return (await c.keys()).map((r) => new URL(r.url).pathname)`);
const pages = (t) => t.eval(`const c = await caches.open((await caches.keys()).find((n) => n.startsWith('feetza-sw'))); return (await c.keys()).map((r) => r.url).filter((u) => u.includes('?build='))`);
const fetchedNames = (t) => t.eval(`return performance.getEntriesByType('resource').map((e) => new URL(e.name).pathname.split('/').pop())`);

try {
  console.log('[sw-test] A, cold');
  const t1 = await open();
  await t1.go(url);
  await toMenu(t1);
  // installed (its code fetched) and running the page, then what the page fetched before adopted
  const st = await t1.until(`navigator.serviceWorker.controller && (async () => { const r = await navigator.serviceWorker.getRegistration(); return r.active && !r.installing && r.active.state === 'activated' ? 1 : 0 })()`, 120_000, 300);
  ok(!!st, 'A: the worker installed, activated and took the page');
  const swA = readFileSync(join(A, 'sw.js'), 'utf8');
  const buildA = JSON.parse(/^const BUILD = (.*);$/m.exec(swA)[1]);
  let have = [];
  for (let k = 0; k < 40; k++) {
    have = await cached(t1);
    if (have.includes(`${BASE}packs/${oldAtlas}`)) break;
    await sleep(500);
  }
  ok(buildA.pre.every((p) => have.includes(BASE + p)), `A: all ${buildA.pre.length} code files in the cache`);
  ok(have.includes(`${BASE}packs/${oldAtlas}`), 'A: the menu atlas fetched before the worker came adopted into the cache');
  ok(have.includes(BASE), "A: A's page kept for offline");
  ok(errors(t1).length === 0, `A: no console errors ${errors(t1).join(' | ')}`);

  console.log('[sw-test] deploy B; a new tab');
  point(B);
  const mark = hits.length;
  const t2 = await open();
  await t2.go(url);
  await toMenu(t2);
  ok((await t2.eval('return window.__build ?? null')) === 'B', "B's page (network first)");
  const names2 = await fetchedNames(t2);
  ok(names2.includes(newEntry) && !names2.includes(entry), "B's code");
  ok(names2.includes(atlas.file.split('/').pop()) && !names2.includes(oldAtlas.split('/').pop()), "B's packs (the renamed atlas)");
  const waiting = await t2.until(`(async () => { const r = await navigator.serviceWorker.getRegistration(); return r.waiting ? 1 : 0 })()`, 120_000, 300).catch(() => 0);
  ok(!!waiting, "B's worker installed and waiting (A's runs the open pages)");
  ok(errors(t2).length === 0, `B: no console errors ${errors(t2).join(' | ')}`);
  ok((await pages(t2)).length === 2, "both builds' pages kept meanwhile (each worker serves its own offline)");

  console.log("[sw-test] A's page, still open: a chunk B's server doesn't have");
  const old = await t1.eval(`const r = await fetch('${BASE}assets/${beach}'); return r.status`);
  ok(old === 200, `A's beach chunk (${beach}) still served to A's page: ${old}`);
  const imp = await t1.eval(`try { await import('${BASE}assets/${beach}'); return 'ok'; } catch (e) { return String(e); }`);
  ok(imp === 'ok', `and imported: ${imp}`);
  ok(!hits.slice(mark).some((h) => h.endsWith(beach)), "(and the server wasn't asked for it)");

  console.log('[sw-test] every tab closed, a new one');
  await close(t1);
  await close(t2);
  await sleep(1500);
  const t3 = await open();
  await t3.go(url);
  await toMenu(t3);
  ok((await t3.eval('return window.__build ?? null')) === 'B', "B's page");
  const act = await t3.until(`(async () => { const r = await navigator.serviceWorker.getRegistration(); return r.active && !r.waiting && navigator.serviceWorker.controller ? 1 : 0 })()`, 60_000, 300).catch(() => 0);
  ok(!!act, "B's worker active, running the page");
  await sleep(1500);
  have = await cached(t3);
  const swB = JSON.parse(/^const BUILD = (.*);$/m.exec(readFileSync(join(B, 'sw.js'), 'utf8'))[1]);
  const named = new Set(['', ...swB.hashed, ...swB.other].map((p) => BASE + p));
  const extra = have.filter((p) => !named.has(p));
  ok(extra.length === 0, `the cache holds only B's files (${have.length}; others: ${extra.slice(0, 4).join(', ')})`);
  ok(!have.includes(`${BASE}assets/${entry}`) && !have.includes(`${BASE}assets/${beach}`) && !have.includes(`${BASE}packs/${oldAtlas}`), "A's own files let go");
  ok(swB.pre.every((p) => have.includes(BASE + p)), `all ${swB.pre.length} of B's code files in the cache`);
  ok((await pages(t3)).length === 1, "only B's page kept");
  ok(errors(t3).length === 0, `no console errors ${errors(t3).join(' | ')}`);
  await shot(t3, 'online');

  console.log('[sw-test] offline (the server stopped)');
  await new Promise((r) => {
    server.close(r);
    server.closeAllConnections?.();
  });
  t3.logMark = t3.logs.length;
  await t3.eval('window.__gone = true; return 1');
  await t3.send('Page.reload', {});
  await t3.until('!window.__gone && document.querySelector(".splash-hint")', 60_000, 200);
  await toMenu(t3);
  ok((await t3.eval('return window.__build ?? null')) === 'B', 'the page loads offline (B, from the cache), up to the menu');
  await shot(t3, 'offline');
  console.log(`    (console errors offline: ${errors(t3).length}${errors(t3).length ? `: ${errors(t3).slice(0, 3).join(' | ')}` : ''})`);
  await new Promise((r) => server.listen(port, '127.0.0.1', r));

  console.log('[sw-test] one tab, a deploy (A again), reloaded');
  point(A);
  t3.logMark = t3.logs.length;
  await t3.eval('window.__gone = true; return 1');
  await t3.send('Page.reload', {});
  await t3.until('!window.__gone && document.querySelector(".splash-hint")', 60_000, 200);
  await toMenu(t3);
  ok((await t3.eval('return window.__build ?? null')) === null, "A's page");
  // (A's worker installs, waits, and is asked by A's page, the only one open, to take over)
  const took = await t3.until(`(async () => { const r = await navigator.serviceWorker.getRegistration(); if (r.waiting || r.installing) return 0; const c = await caches.open((await caches.keys()).find((n) => n.startsWith('feetza-sw'))); const ks = (await c.keys()).map((x) => new URL(x.url).pathname); return ks.includes('${BASE}assets/${entry}') && !ks.includes('${BASE}assets/${newEntry}') ? 1 : 0 })()`, 120_000, 500).catch(() => 0);
  ok(!!took, "the reloaded tab's own build's worker took over (no tab of another build open), B's files let go");
  ok(errors(t3).length === 0, `no console errors ${errors(t3).join(' | ')}`);

  console.log('[sw-test] the way out: a build whose worker only clears up (FEETZA_SW_KILL=1)');
  const K = `${A}-swKill`;
  rmSync(K, { recursive: true, force: true });
  if (spawnSync('cp', ['-cR', A, K]).status !== 0) spawnSync('cp', ['-R', A, K]);
  process.env.FEETZA_SW_KILL = '1';
  writeServiceWorker(K);
  delete process.env.FEETZA_SW_KILL;
  point(K);
  t3.logMark = t3.logs.length;
  await t3.send('Page.reload', {});
  const gone = await t3
    .until(`(async () => (await navigator.serviceWorker.getRegistrations()).length === 0 && !(await caches.keys()).some((n) => n.startsWith('feetza-sw')) && document.querySelector('.splash-hint') ? 1 : 0)()`, 90_000, 500)
    .catch(() => 0);
  ok(!!gone, 'the worker unregistered itself and its caches are gone; the page loads from the network');
  rmSync(K, { recursive: true, force: true });

  console.log("[sw-test] a preview's path under the scope");
  const t4 = await open();
  await t4.go(`${url}pr-preview/pr-1/`);
  await sleep(1500);
  const body = await t4.eval('return document.body?.innerText ?? ""');
  ok(/not here/.test(body), `left to the network (the server's 404: "${body.slice(0, 30)}")`);
} finally {
  await browser.close();
  server.close();
  rmSync(CUR, { force: true });
  if (!argv.includes('--keep')) rmSync(B, { recursive: true, force: true });
}
console.log(failed ? `[sw-test] ${failed} failed` : '[sw-test] all passed');
process.exit(failed ? 1 : 0);
