#!/usr/bin/env node
// Experiment (roadmap item 4): the Chrome reference for scripts/prebuild-node/run.mjs. Paints the named units on the
// prebuild's own page (src/devPrebuild.ts, ?dev&noArtCache&prebuild=unit), one fresh page each as the prebuild does,
// and keeps the PNG atlases the page posts (before any cwebp) with its result. It also writes the units it painted
// (units.json) so Node paints exactly the same members. Nothing of the shipped prebuild is touched.
//
//   FEETZA_VITE_PORTS=5800-5899 FEETZA_CDP_PORTS=9850-9950 node scripts/prebuild-node/chrome-ref.mjs --out DIR \
//     --units pizzas:6,feet:shared2,live:shared2,bg:rooftop --cards chili,calzonebomb
//   (--cards: a unit of its own for each card, as the cards' buckets paint them; PREBUILD_SWGL=1: Chrome as on CI)

import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { startChrome, startVite } from '../prebuild/harness.mjs';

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
  const units = want.map((id) => all.find((u) => u.id === id) ?? (() => { throw new Error(`no unit ${id}`); })());
  for (const id of cards) units.push({ id: `cards:${id}`, kind: 'cards', pack: 'cards', members: [id] });
  writeFileSync(join(OUT, 'units.json'), JSON.stringify(units, null, 1));
  for (const u of units) {
    dir = join(OUT, u.id.replace(/[^a-z0-9]+/gi, '-'));
    mkdirSync(dir, { recursive: true });
    const t0 = Date.now();
    await tab.go(`${url}?dev&noArtCache&prebuild=unit`);
    await state(tab, ['starting'], 120_000);
    const tReady = Date.now();
    await tab.eval(`window.__prebuildGo = ${JSON.stringify(u)}`);
    await state(tab, ['ready', 'running']);
    const r = await tab.eval('return window.__prebuild.result');
    const wallMs = Date.now() - t0;
    writeFileSync(join(dir, 'result.json'), JSON.stringify({ unit: u, ...r, bootMs: tReady - t0, wallMs }));
    console.log(`[chrome] ${u.id}: ${Object.keys(r.entries).length} entries, ${r.atlases.length} atlases, paint ${r.ms} ms (page boot ${tReady - t0} ms, ${wallMs} ms in all)`);
  }
} finally {
  await browser.close();
  await vite.close();
}
