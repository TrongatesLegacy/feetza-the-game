#!/usr/bin/env node
// Experiment (roadmap items 4 and 5): paint prebuild units in Node, no browser. The painters (src/) load module by
// module through loader.mjs (esbuild per file, Vite's globs expanded, Phaser on the shim's window; round 1's single
// esbuild bundle with PREBUILD_NODE_BUNDLE=1), and each unit is painted in a process of its own (a fresh page, as the
// prebuild has it) on @napi-rs/canvas or skia-canvas (shim.mjs). Its atlases are written as PNGs with the unit's result (entries, frames, ms), the same
// as the prebuild page posts them, for compare.mjs to hold against Chrome's (chrome-ref.mjs).
//
//   node scripts/prebuild-node/run.mjs --units units.json --out DIR      (units.json: [{ id, kind, pack, members }])
//   node scripts/prebuild-node/run.mjs --child '<unit json>' --out DIR   (one unit; what the runner spawns)
//   node scripts/prebuild-node/run.mjs --page '?dev&prebuild=plan' --state FILE   (the page's plan or check mode)

import { spawnSync } from 'node:child_process';
import { globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dirname, '../..');
const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : d);
const OUT = resolve(arg('out', join(ROOT, '.prebuild/node-exp/out')));
const BUNDLE = join(ROOT, '.prebuild/node-exp/bundle.mjs');
const BUNDLED = process.env.PREBUILD_NODE_BUNDLE === '1';

const GLOB_RE = /import\.meta\.glob\s*(?:<[\s\S]*?>)?\(\s*((['"])[^'"]+\2|\[[^\]]*\])\s*(,\s*\{[^}]*\})?\s*\)/g;
/** Vite's globs as plain imports: eager ones as modules, lazy ones as `() => import(…)` (keys as Vite keys them). */
function expandGlobs(file, src) {
  const imports = [];
  let n = 0;
  const out = src.replace(GLOB_RE, (_m, arg, _q, opts) => {
    const eager = !!opts && /eager\s*:\s*true/.test(opts);
    const patterns = [...arg.matchAll(/(['"])([^'"]+)\1/g)].map((m) => m[2]);
    const pos = patterns.filter((x) => !x.startsWith('!'));
    const neg = patterns.filter((x) => x.startsWith('!')).map((x) => x.slice(1));
    const rooted = pos[0].startsWith('/');
    const base = rooted ? ROOT : dirname(file);
    const strip = (x) => (rooted && x.startsWith('/') ? x.slice(1) : x);
    const files = [...new Set(pos.flatMap((x) => globSync(strip(x), { cwd: base, exclude: neg.map(strip) })))].sort();
    const entries = files.map((f) => {
      const abs = resolve(base, f);
      const rel = relative(dirname(file), abs);
      const key = rooted ? `/${relative(ROOT, abs)}` : rel.startsWith('../') ? rel : `./${rel}`;
      if (!eager) return `${JSON.stringify(key)}: () => import(${JSON.stringify(abs)})`;
      const id = `__glob_${n++}`;
      imports.push(`import * as ${id} from ${JSON.stringify(abs)};`);
      return `${JSON.stringify(key)}: ${id}`;
    });
    return `({ ${entries.join(', ')} })`;
  });
  return imports.join('\n') + '\n' + out;
}

async function bundle() {
  const { build } = await import(join(ROOT, 'node_modules/esbuild/lib/main.js'));
  const t0 = Date.now();
  await build({
    entryPoints: [join(ROOT, 'scripts/prebuild-node/entry.ts')],
    outfile: BUNDLE,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    logLevel: 'warning',
    tsconfig: join(ROOT, 'tsconfig.json'),
    absWorkingDir: ROOT,
    define: { 'import.meta.env': JSON.stringify({ DEV: true, PROD: false, MODE: 'development', SSR: false, BASE_URL: '/' }) },
    loader: { '.png': 'empty', '.jpg': 'empty', '.webp': 'empty', '.mp3': 'empty', '.ogg': 'empty', '.css': 'empty', '.woff': 'empty', '.woff2': 'empty' },
    plugins: [
      {
        name: 'prebuild-node',
        setup(b) {
          // Phaser: its built file (the source wants webpack's defines), loaded on the shim's window
          b.onResolve({ filter: /^phaser$/ }, () => ({ path: 'phaser', namespace: 'phaser' }));
          b.onLoad({ filter: /.*/, namespace: 'phaser' }, () => ({ contents: `import { createRequire } from 'node:module'; export default createRequire(${JSON.stringify(join(ROOT, 'package.json'))})(${JSON.stringify(join(ROOT, 'node_modules/phaser/dist/phaser.js'))});`, loader: 'js' }));
          // Vite's virtual modules: the versions are only cache keys (empty here: no art cache, no packs)
          b.onResolve({ filter: /^virtual:/ }, (a) => ({ path: a.path, namespace: 'virtual' }));
          b.onLoad({ filter: /.*/, namespace: 'virtual' }, (a) => ({ contents: a.path === 'virtual:audio-manifest' ? 'export default [];' : a.path === 'virtual:audio-packs' ? 'export default new Proxy({}, { get: () => ({ parts: [] }) });' : 'export default {};', loader: 'js' }));
          b.onLoad({ filter: /\.ts$/ }, (a) => {
            const src = readFileSync(a.path, 'utf8');
            return { contents: src.includes('import.meta.glob') ? expandGlobs(a.path, src) : src, loader: 'ts' };
          });
        },
      },
    ],
  });
  return Date.now() - t0;
}

/** Precise coverage on this process (node:inspector), taken as the prebuild takes Chrome's: after the page loaded
 *  (`noTop`: its modules' top level ran then), and after the paint, with what the code that ran can refer to. As
 *  scripts/prebuild/run.mjs has it: counting while the page loads, binary from the load's take (binary coverage
 *  reports a function once only, so one that ran at load and again in the paint would be missing from the paint's
 *  take if the load had been binary too). PREBUILD_NODE_CALLCOUNT=1: counting throughout. */
async function startCoverage(served) {
  const { Session } = await import('node:inspector/promises');
  const s = new Session();
  s.connect();
  await s.post('Profiler.enable');
  const COUNT = process.env.PREBUILD_NODE_CALLCOUNT === '1';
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
      if (!COUNT) await s.post('Profiler.startPreciseCoverage', { callCount: false, detailed: false });
      return r;
    },
    async deps(load, r) {
      const loadL = new Map();
      for (const [cu, fns] of load.fns) {
        loadL.set(`src/${decodeURIComponent(cu.slice(SRC.length))}`, loadState(fns));
      }
      const used = new Map();
      const { T } = await take(false, used, load.fns);
      await s.post('Profiler.stopPreciseCoverage');
      const seeds = new Set([...T, ...(r.data ?? []), ...Object.values(r.regs ?? {}).flat()]);
      const via = new Map();
      const deps = unitDeps(new Graph(ROOT), seeds, T, loadL, used, via);
      // (why each file counts, as PREBUILD_DEBUG keeps it for the Chrome prebuild)
      deps.via = Object.fromEntries(via);
      deps.T = [...T].sort();
      // (every src/ module loaded when the page was ready, to hold against what Chrome's page loads)
      deps.L = [...loadL].filter(([, l]) => l.ran.size).map(([f, l]) => `${f}: ${[...l.ran].join(' ')}`).sort();
      deps.loaded = [...load.fns.keys()].map((cu) => `src/${decodeURIComponent(cu.slice(SRC.length))}`).sort();
      return deps;
    },
  };
}

async function child(u) {
  const { installShim, createCanvas, BACKEND, shimStats } = await import('./shim.mjs');
  installShim();
  // (PREBUILD_NODE_PROF=1: every canvas call timed, prof.mjs; PREBUILD_NODE_ABLATE=shadow|filter: for timing only)
  let prof = null;
  if (process.env.PREBUILD_NODE_PROF === '1') {
    const { installCanvasProf } = await import('./prof.mjs');
    prof = installCanvasProf([Object.getPrototypeOf(createCanvas(1, 1).getContext('2d')), globalThis.Path2D.prototype], { ablate: process.env.PREBUILD_NODE_ABLATE, detail: process.env.PREBUILD_NODE_PROF_DETAIL === '1', eager: process.env.PREBUILD_NODE_PROF_EAGER === '1' });
    globalThis.__profEncode = prof.time;
  }
  const dir = join(OUT, u.id.replace(/[^a-z0-9]+/gi, '-'));
  mkdirSync(dir, { recursive: true });
  let refs = 0;
  globalThis.__prebuildPost = async (name, png) => {
    const ref = `${name}~${++refs}`;
    writeFileSync(join(dir, `${ref}.png`), png);
    return { ref };
  };
  const t0 = performance.now();
  // the modules one by one (loader.mjs), as the page has them; PREBUILD_NODE_BUNDLE=1: round 1's one bundle
  let m;
  let cov = null;
  if (BUNDLED) m = await import(pathToFileURL(BUNDLE).href);
  else {
    const { installLoader, served } = await import('./loader.mjs');
    installLoader();
    // the unit's deps as the prebuild finds them (scripts/prebuild/run.mjs coverage → deps.mjs unitDeps), from
    // node:inspector's coverage instead of Chrome's: the same protocol, per file now that each module is its own
    if (process.env.PREBUILD_NODE_DEPS !== '0') cov = await startCoverage(served);
    m = await import(pathToFileURL(join(ROOT, 'scripts/prebuild-node/entry.ts')).href);
  }
  const loadMs = Math.round(performance.now() - t0);
  const bootMs = await m.boot();
  const loadCov = cov && (await cov.takeLoad());
  const r = await m.paintUnit(u);
  // (what the paint left queued runs before the coverage is taken, as on the page: Chrome's runner sees the unit done
  // only at its next look, up to 100 ms later, and the page's callbacks (a resource timing observer's, after the last
  // atlas posted) have run by then)
  await new Promise((res) => setTimeout(res, 100));
  if (cov) {
    const tc = performance.now();
    r.deps = await cov.deps(loadCov, r);
    r.depsWhy = { via: r.deps.via, T: r.deps.T, L: r.deps.L, loaded: r.deps.loaded };
    r.depsMs = Math.round(performance.now() - tc);
  }
  const wallMs = Math.round(performance.now() - t0);
  writeFileSync(join(dir, 'result.json'), JSON.stringify({ unit: u, ...r, loadMs, bootMs, wallMs, backend: BACKEND, shim: shimStats }));
  if (prof) writeFileSync(join(dir, 'prof.json'), JSON.stringify(prof.report(), null, 1));
  console.log(`[${BACKEND}] ${u.id}: ${Object.keys(r.entries).length} entries, ${r.atlases.length} atlases, paint ${r.ms} ms (module load ${loadMs} ms, scenes ${bootMs} ms, ${wallMs} ms in all${r.deps ? `, ${r.deps.length} deps in ${r.depsMs} ms` : ''}${shimStats.bounded ? `, ${shimStats.bounded} blurs bounded` : ''})${r.failed.length ? `; FAILED ${r.failed.join(' | ')}` : ''}${r.skipped.length ? `; skipped ${r.skipped.join(', ')}` : ''}`);
  // (painters may leave timers: the art caches' idle drops)
  process.exit(0);
}

/** The page's other modes (src/devPrebuild.ts's plan and check, `search` its query), run in this process: its state
 *  (window.__prebuild) written to `file`. What scripts/prebuild/run.mjs --painter node runs for its plan and check. */
async function page(search, file) {
  const { installShim } = await import('./shim.mjs');
  installShim({ search, packs: process.env.PREBUILD_NODE_PACKS ? resolve(process.env.PREBUILD_NODE_PACKS) : null });
  const { installLoader } = await import('./loader.mjs');
  installLoader();
  const m = await import(pathToFileURL(join(ROOT, 'scripts/prebuild-node/entry.ts')).href);
  const st = await m.runPage();
  writeFileSync(file, JSON.stringify(st));
  process.exit(0);
}

if (argv.includes('--child')) await child(JSON.parse(arg('child')));
else if (argv.includes('--page')) await page(arg('page'), resolve(arg('state')));
else {
  const units = JSON.parse(readFileSync(resolve(arg('units')), 'utf8'));
  if (BUNDLED && !argv.includes('--no-bundle')) console.log(`[node] bundled in ${await bundle()} ms`);
  for (const u of units) {
    const t0 = Date.now();
    const r = spawnSync(process.execPath, [...(process.env.PREBUILD_NODE_CPUPROF ? ['--cpu-prof', '--cpu-prof-dir', resolve(process.env.PREBUILD_NODE_CPUPROF)] : []), import.meta.filename, '--child', JSON.stringify(u), '--out', OUT], { stdio: 'inherit' });
    console.log(`[node]   ${u.id}: process ${Date.now() - t0} ms, exit ${r.status}`);
  }
}
