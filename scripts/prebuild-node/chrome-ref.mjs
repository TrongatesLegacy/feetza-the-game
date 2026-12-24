#!/usr/bin/env node
// Experiment (roadmap item 4): the Chrome reference for scripts/prebuild-node/run.mjs. Paints the named units on the
// prebuild's own page (src/devPrebuild.ts, ?dev&noArtCache&prebuild=unit), one fresh page each as the prebuild does,
// and keeps the PNG atlases the page posts (before any cwebp) with its result. It also writes the units it painted
// (units.json) so Node paints exactly the same members. Nothing of the shipped prebuild is touched.
//
//   FEETZA_VITE_PORTS=5800-5899 FEETZA_CDP_PORTS=9850-9950 node scripts/prebuild-node/chrome-ref.mjs --out DIR \
//     --units pizzas:6,feet:shared2,live:shared2,bg:rooftop --cards chili,calzonebomb
//   (--cards: a unit of its own for each card, as the cards' buckets paint them; PREBUILD_SWGL=1: Chrome as on CI)
//   --units-file F: the units of an earlier run instead (its units.json); --prof: every canvas call timed (prof.mjs,
//   DIR/<unit>/prof.json); --ablate shadow|filter: with --prof, for timing only

import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { startChrome, startVite } from '../prebuild/harness.mjs';
import { installCanvasProf } from './prof.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : d);
const OUT = resolve(arg('out'));
const want = String(arg('units', '')).split(',').filter(Boolean);
const cards = String(arg('cards', '')).split(',').filter(Boolean);
mkdirSync(OUT, { recursive: true });

let dir = OUT;
let refs = 0;
const endpoint = {
  name: 'prebuild-node-ref',
  configureServer(server) {
    server.middlewares.use('/__prebuild/atlas', (req, res) => {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        const name = (new URL(req.url ?? '', 'http://x').searchParams.get('name') ?? 'atlas').replace(/[^a-z0-9_-]/gi, '');
        const ref = `${name}~${++refs}`;
        writeFileSync(join(dir, `${ref}.png`), Buffer.concat(chunks));
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ ref }));
      });
    });
  },
};

const { vite, url } = await startVite({ plugins: [endpoint] });
const browser = await startChrome();
const state = async (tab, from, ms = 15 * 60_000) => {
  const t0 = Date.now();
  for (;;) {
    const s = await tab.eval('return window.__prebuild ? { state: __prebuild.state, error: __prebuild.error } : null', 10_000).catch(() => null);
    if (s && !from.includes(s.state)) {
      if (s.state === 'error') throw new Error(s.error);
      return s.state;
    }
    if (Date.now() - t0 > ms) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 100));
  }
};
try {
  const tab = await browser.open();
  await tab.go(`${url}?dev&noArtCache&prebuild=plan`);
  await state(tab, ['starting']);
  const all = await tab.eval('return __prebuild.units');
  // (--list: every unit of the plan, to pick from)
  if (argv.includes('--list')) writeFileSync(join(OUT, 'all-units.json'), JSON.stringify(all, null, 1));
  const units = arg('units-file') ? JSON.parse(readFileSync(resolve(arg('units-file')), 'utf8')) : want.map((id) => all.find((u) => u.id === id) ?? (() => { throw new Error(`no unit ${id}`); })());
  for (const id of cards) units.push({ id: `cards:${id}`, kind: 'cards', pack: 'cards', members: [id] });
  writeFileSync(join(OUT, 'units.json'), JSON.stringify(units, null, 1));
  for (const u of units) {
    dir = join(OUT, u.id.replace(/[^a-z0-9]+/gi, '-'));
    mkdirSync(dir, { recursive: true });
    const t0 = Date.now();
    // (--coverage count|binary|prebuild: precise coverage on — it slows JS. prebuild: as scripts/prebuild/run.mjs has
    // it now, counting while the page loads, then binary from the take after the load, while it paints)
    const covMode = arg('coverage', '');
    if (covMode) {
      await tab.send('Profiler.enable');
      await tab.send('Profiler.startPreciseCoverage', { callCount: covMode !== 'binary', detailed: false });
    }
    await tab.go(`${url}?dev&noArtCache&prebuild=unit`);
    await state(tab, ['starting'], 120_000);
    if (covMode) await tab.send('Profiler.takePreciseCoverage');
    if (covMode === 'prebuild') await tab.send('Profiler.startPreciseCoverage', { callCount: false, detailed: false });
    const tReady = Date.now();
    if (argv.includes('--prof')) await tab.eval(`window.__prof = (${installCanvasProf.toString()})([CanvasRenderingContext2D.prototype, OffscreenCanvasRenderingContext2D.prototype, Path2D.prototype], ${JSON.stringify({ ablate: arg('ablate', ''), detail: argv.includes('--detail'), eager: argv.includes('--eager') })}); const cb = OffscreenCanvas.prototype.convertToBlob; OffscreenCanvas.prototype.convertToBlob = async function (o) { const t = performance.now(); try { return await cb.call(this, o); } finally { __prof.time('encode png', performance.now() - t, this.width * this.height); } }`);
    await tab.eval(`window.__prebuildGo = ${JSON.stringify(u)}`);
    await state(tab, ['ready', 'running']);
    const r = await tab.eval('return window.__prebuild.result');
    if (covMode) {
      await tab.send('Profiler.takePreciseCoverage');
      await tab.send('Profiler.stopPreciseCoverage');
    }
    const wallMs = Date.now() - t0;
    writeFileSync(join(dir, 'result.json'), JSON.stringify({ unit: u, ...r, bootMs: tReady - t0, wallMs }));
    if (argv.includes('--prof')) writeFileSync(join(dir, 'prof.json'), JSON.stringify(await tab.eval('return __prof.report()'), null, 1));
    console.log(`[chrome] ${u.id}: ${Object.keys(r.entries).length} entries, ${r.atlases.length} atlases, paint ${r.ms} ms (page boot ${tReady - t0} ms, ${wallMs} ms in all)`);
  }
} finally {
  await browser.close();
  await vite.close();
}
