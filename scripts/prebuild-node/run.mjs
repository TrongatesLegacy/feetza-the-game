#!/usr/bin/env node
// Experiment (roadmap item 4): paint prebuild units in Node, no browser. The painters (src/) are bundled for Node
// with esbuild (as scripts/core-node/bundle.mjs does, with Vite's lazy globs too, and Phaser kept: it loads on the
// shim's window), then each unit is painted in a process of its own (a fresh page, as the prebuild has it) on
// @napi-rs/canvas (shim.mjs). Its atlases are written as PNGs with the unit's result (entries, frames, ms), the same
// as the prebuild page posts them, for compare.mjs to hold against Chrome's (chrome-ref.mjs).
//
//   node scripts/prebuild-node/run.mjs --units units.json --out DIR      (units.json: [{ id, kind, pack, members }])
//   node scripts/prebuild-node/run.mjs --child '<unit json>' --out DIR   (one unit; what the runner spawns)

import { spawnSync } from 'node:child_process';
import { globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dirname, '../..');
const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : d);
const OUT = resolve(arg('out', join(ROOT, '.prebuild/node-exp/out')));
const BUNDLE = join(ROOT, '.prebuild/node-exp/bundle.mjs');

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

async function child(u) {
  const { installShim } = await import('./shim.mjs');
  installShim();
  const dir = join(OUT, u.id.replace(/[^a-z0-9]+/gi, '-'));
  mkdirSync(dir, { recursive: true });
  let refs = 0;
  globalThis.__prebuildPost = async (name, png) => {
    const ref = `${name}~${++refs}`;
    writeFileSync(join(dir, `${ref}.png`), png);
    return { ref };
  };
  const t0 = performance.now();
  const m = await import(pathToFileURL(BUNDLE).href);
  const loadMs = Math.round(performance.now() - t0);
  const bootMs = await m.boot();
  const r = await m.paintUnit(u);
  const wallMs = Math.round(performance.now() - t0);
  writeFileSync(join(dir, 'result.json'), JSON.stringify({ unit: u, ...r, loadMs, bootMs, wallMs }));
  console.log(`[node] ${u.id}: ${Object.keys(r.entries).length} entries, ${r.atlases.length} atlases, paint ${r.ms} ms (module load ${loadMs} ms, scenes ${bootMs} ms, ${wallMs} ms in all)${r.failed.length ? `; FAILED ${r.failed.join(' | ')}` : ''}${r.skipped.length ? `; skipped ${r.skipped.join(', ')}` : ''}`);
  // (painters may leave timers: the art caches' idle drops)
  process.exit(0);
}

if (argv.includes('--child')) await child(JSON.parse(arg('child')));
else {
  const units = JSON.parse(readFileSync(resolve(arg('units')), 'utf8'));
  if (!argv.includes('--no-bundle')) console.log(`[node] bundled in ${await bundle()} ms`);
  for (const u of units) {
    const t0 = Date.now();
    const r = spawnSync(process.execPath, [import.meta.filename, '--child', JSON.stringify(u), '--out', OUT], { stdio: 'inherit' });
    console.log(`[node]   ${u.id}: process ${Date.now() - t0} ms, exit ${r.status}`);
  }
}
