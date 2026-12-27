#!/usr/bin/env node
// One process of the Node painter (scripts/prebuild-node/painter.mjs spawns it; scripts/prebuild/run.mjs --painter
// node): a fresh page, as the Chrome painter's are. The page's modules load one by one through loader.mjs (esbuild per
// file, Vite's globs expanded, Phaser on the shim's window) on @napi-rs/canvas behind the shim (shim.mjs).
//
//   node scripts/prebuild-node/run.mjs --child '<unit json>' --out DIR   (one unit: its atlases as PNGs and its
//        result, entries, keys and deps, in DIR/<unit>/, as the unit page posts them)
//   node scripts/prebuild-node/run.mjs --page '?dev&prebuild=plan' --state FILE   (the page's plan or check mode)

import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { format } from 'node:util';

const ROOT = resolve(import.meta.dirname, '../..');
const argv = process.argv.slice(2);
const arg = (k) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : undefined);
const ENTRY = pathToFileURL(join(ROOT, 'scripts/prebuild-node/entry.ts')).href;

/** The page's console, as the runner hands it on (painter.mjs, to scripts/prebuild/run.mjs's log as the Chrome tab's
 *  is): log and info on stdout; warn on stderr, each line marked `(warning) `; error, and anything uncaught, on stderr
 *  as it is. */
function tagConsole() {
  console.warn = (...a) => process.stderr.write(format(...a).split('\n').map((l) => `(warning) ${l}\n`).join(''));
}
/** Exit once what the page wrote is out (a pipe's writes are asynchronous on macOS: process.exit would drop them). The
 *  exit itself because painters may leave timers (the art caches' idle drops). */
async function exit() {
  await Promise.all([process.stdout, process.stderr].map((s) => new Promise((r) => s.write('', r))));
  process.exit(0);
}

/** Precise coverage on this process (node:inspector), taken as the prebuild takes Chrome's: after the page loaded
 *  (`noTop`: its modules' top level ran then), and after the paint, with what the code that ran can refer to. As
 *  scripts/prebuild/run.mjs has it: counting while the page loads, binary from the load's take (binary coverage
 *  reports a function once only, so one that ran at load and again in the paint would be missing from the paint's
 *  take if the load had been binary too). */
async function startCoverage(served) {
  const { Session } = await import('node:inspector/promises');
  const s = new Session();
  s.connect();
  await s.post('Profiler.enable');
  await s.post('Profiler.startPreciseCoverage', { callCount: true, detailed: false });
  const { Graph, loadState, unitDeps, usedIdentifiers } = await import('../prebuild/deps.mjs');
  const SRC = pathToFileURL(join(ROOT, 'src')).href + '/';
  const take = async (noTop, used, loadFns) => {
    const r = await s.post('Profiler.takePreciseCoverage');
    const out = new Set();
    const fns = new Map();
    for (const sc of r.result) {
      if (!sc.url.startsWith(SRC)) continue;
      if (noTop) fns.set(sc.url, sc.functions);
      if (!sc.functions.some((f) => f.ranges[0].count > 0 && !(noTop && f.functionName === '' && f.ranges[0].startOffset === 0))) continue;
      const f = `src/${decodeURIComponent(sc.url.slice(SRC.length))}`;
      out.add(f);
      if (used && f.endsWith('.ts')) {
        const code = served.get(sc.url);
        const all = loadFns?.get(sc.url);
        const ids = code === undefined || !all ? null : usedIdentifiers(code, all, sc.functions);
        if (ids) used.set(f, ids);
      }
    }
    return { T: out, fns };
  };
  return {
    async takeLoad() {
      const r = await take(true);
      await s.post('Profiler.startPreciseCoverage', { callCount: false, detailed: false });
      return r;
    },
    /** The unit's deps, and why each counts (what PREBUILD_DEBUG keeps for the Chrome painter). */
    async deps(load, r) {
      const loadL = new Map();
      for (const [cu, fns] of load.fns) loadL.set(`src/${decodeURIComponent(cu.slice(SRC.length))}`, loadState(fns));
      const used = new Map();
      const { T } = await take(false, used, load.fns);
      await s.post('Profiler.stopPreciseCoverage');
      const seeds = new Set([...T, ...(r.data ?? []), ...Object.values(r.regs ?? {}).flat()]);
      const via = new Map();
      const deps = unitDeps(new Graph(ROOT), seeds, T, loadL, used, via);
      const why = { T: [...T].sort(), used: [...used.keys()].sort(), L: [...loadL].filter(([, l]) => l.ran.size).map(([f, l]) => `${f}: ${[...l.ran].join(' ')}`).sort(), via: Object.fromEntries(via) };
      return { deps, why };
    },
  };
}

async function child(u, out) {
  const { installShim } = await import('./shim.mjs');
  installShim();
  const dir = join(out, u.id.replace(/[^a-z0-9]+/gi, '-'));
  mkdirSync(dir, { recursive: true });
  let refs = 0;
  globalThis.__prebuildPost = async (name, png) => {
    const ref = `${name}~${++refs}`;
    writeFileSync(join(dir, `${ref}.png`), png);
    return { ref };
  };
  const { installLoader, served } = await import('./loader.mjs');
  installLoader();
  // the unit's deps as the prebuild finds them (scripts/prebuild/run.mjs coverage → deps.mjs unitDeps), from
  // node:inspector's coverage instead of Chrome's: the same protocol, per file as each module is its own
  const cov = await startCoverage(served);
  const m = await import(ENTRY);
  await m.boot();
  const loadCov = await cov.takeLoad();
  const r = await m.paintUnit(u);
  // (what the paint left queued runs before the coverage is taken, as on the page: Chrome's runner sees the unit done
  // only at its next look, up to 100 ms later, and the page's callbacks (a resource timing observer's, after the last
  // atlas posted) have run by then)
  await new Promise((res) => setTimeout(res, 100));
  const { deps, why } = await cov.deps(loadCov, r);
  writeFileSync(join(dir, 'result.json'), JSON.stringify({ ...r, deps, depsWhy: why }));
  await exit();
}

/** The page's other modes (src/devPrebuild.ts's plan and check, `search` its query), run in this process: its state
 *  (window.__prebuild) written to `file`. */
async function page(search, file) {
  const { installShim } = await import('./shim.mjs');
  installShim({ search, packs: process.env.PREBUILD_NODE_PACKS ? resolve(process.env.PREBUILD_NODE_PACKS) : null });
  const { installLoader } = await import('./loader.mjs');
  installLoader();
  const m = await import(ENTRY);
  const st = await m.runPage();
  writeFileSync(file, JSON.stringify(st));
  await exit();
}

tagConsole();
if (argv.includes('--child')) await child(JSON.parse(arg('child')), resolve(arg('out')));
else if (argv.includes('--page')) await page(arg('page'), resolve(arg('state')));
else {
  console.error('scripts/prebuild-node/run.mjs: --child or --page (scripts/prebuild/run.mjs --painter node runs it)');
  process.exit(1);
}
