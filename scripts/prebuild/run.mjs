#!/usr/bin/env node
// The art prebuild: paints the game's fixed art at build time and writes it as packs of WebP atlases with a
// manifest, into public/packs/ (git-ignored; Vite serves it in dev and copies it into dist).
//
//   npm run prebuild                 (also run by npm run build first; paints only the units whose source changed)
//   npm run prebuild -- --force      (paint every unit again)
//   npm run prebuild -- --dry        (only say which units would be painted, and why)
//   npm run prebuild -- --verify     (paint every unit again and compare with the packs: any unit whose pixels
//                                     changed though its version didn't is a dependency the versions miss; fails.
//                                     Exact pixels: verify on a machine like the one that painted them. Skia, in
//                                     either painter, draws a few units a level apart with AVX-512 and without: CI's
//                                     runners mix both, e.g. AMD EPYC 7763 has no AVX-512)
//   npm run prebuild -- --check      (compare a sample of packed art with the painters, pixel by pixel)
//   node scripts/prebuild/run.mjs --current   (paint nothing: keep only the units still current for this source, so
//                                     a build serves them and the game paints the rest; the quick deploy runs it on
//                                     the last deploy's packs. It runs the plan page: registrations can change
//                                     outside a unit's files. It rewrites --out in place, deleting what it doesn't
//                                     keep: locally, point --out at a copy; with no packs, no Chrome or a failure
//                                     it deletes them all)
//   node scripts/prebuild/run.mjs --shard 2/4 --shard-out DIR   (paint only this shard's share of the stale units,
//                                     balanced by each unit's cost (its last paint's time, in build.json; an estimate
//                                     by kind when there's none), into DIR (default .prebuild/shard): its units'
//                                     build entries (shard.json) and the atlases it encoded. --out is read, never
//                                     written. Every shard must start from the same packs and source)
//   node scripts/prebuild/run.mjs --merge DIR…   (no Chrome: puts the shards' units together with the packs in --out
//                                     into a new set, exactly what an unsharded run would have written, and swaps it
//                                     in whole. Fails, leaving --out as it was, unless every shard of one plan is
//                                     there, each from these packs and this source, together covering every stale
//                                     unit once)
//   --dry also prints a line for CI: `[prebuild] plan: stale=S units=U cost=C shards=N` (C: the stale units' recorded
//   seconds of page and cwebp time; N: how many runners to share them over, 1 for a small change, up to
//   --max-shards, default 8)
//   options: --jobs N (pages painting at once; default: CI as many as the cores with Node, one fewer with Chrome; else
//            half the cores, at most 4), --encode-jobs N (cwebp processes at once; default: CI as many as --jobs, else
//            1), --only a,b (unit ids or prefixes, e.g. bg:rooftop,feet:), --sample N (check), --keys a,b (check: only
//            keys starting with one of these, e.g. live:), --out DIR, --cdp-port N, --vite-port N, --cache-dir DIR, --z
//            0-9 (lossless effort), --q 0-100 (lossy quality, opaque backdrop layers), --nl 0-100 (near-lossless level
//            of everything else; 100: exactly lossless), --require (fail instead of skipping when there's no Chrome),
//            --painter chrome|node (or PREBUILD_PAINTER; default chrome)
//
// The painter: Chrome (the default here) or Node with no browser (--painter node, or PREBUILD_PAINTER=node:
// scripts/prebuild-node/painter.mjs; each page is a Node process of its own on @napi-rs/canvas, running the page's own
// code: no Vite, no Chrome). Every mode works with either, with the same outputs: the manifest, build file, deps,
// randomness check and encoding. CI paints with Node (packs.yml and pages.yml set PREBUILD_PAINTER=node: faster on the
// runners, which have no GPU); local builds, and the main checkout's packs (refresh-main.sh), with Chrome. The two
// painters' pixels differ by about the near-lossless bound (Skia's rounding), and Node's text is Chrome's only on
// Linux, with the faces of scripts/prebuild-node/fontmap-linux.json (font-probe.mjs --chrome on the runner image).
// Fallback: CI paints with Chrome again with PREBUILD_PAINTER: chrome in packs.yml's and pages.yml's env. Each unit
// records its painter (build.json), and one painted by the other is stale: a switch paints every unit again once, so
// the packs are always one painter's (--check holds packs to the painter that runs it).
//
// Chrome's runs start their own Vite dev server and one headless Chrome (muted, a throwaway profile). A plan page lists
// the units (src/devPrebuild.ts) and who registers what; every unit whose version (scripts/prebuild/deps.mjs) or
// members changed is painted on a fresh page of its own, several pages at once, while the DevTools protocol's coverage
// notes which modules ran (its dependencies). Each atlas is posted here as a PNG; one whose pixels are the same as last
// time keeps its WebP (and its name, so players' caches keep it), the rest are encoded with cwebp (kept as PNG when
// cwebp isn't installed) and named by a hash of their contents. Units that didn't change keep their atlases as they
// are. The new set is staged and swapped in whole: a failed or interrupted run leaves the old packs.
//
// Rules for new art and new registries:
// - Packed: fixed art only, as near-lossless WebP (--nl; the opaque backdrop layers lossy, --q), each image without
//   its transparent margins (src/game/packs.ts: crop puts them back). Art painted with unseeded randomness (crand,
//   Math.random, the core's rng streams; not a stream seeded by a fixed value), of any kind, is found and left out
//   (painted at run time) and named (art meant to vary stays so; a still that draws it is seeded at its source from
//   something stable), and so is a key two backdrops paint: give each its own name (or move a true duplicate to
//   'shared').
// - A unit depends on the files whose code ran while it was painted, the files that registered what it looked up, the
//   data files it read (traceData) and what those import. A content module that changes shared state at load time
//   other than through a traced registry is invisible to it: give any new registry `traced(…)` / `tracedMap(…)`
//   (src/game/packTrace.ts), and run `--verify` after changing how painters find their content.
// - A production build serves packs only if the prebuild last ran over every unit on exactly this source (build.json
//   records a hash of src/); otherwise it serves none. `?noPacks` (and `?sim`, `?legacyFeet`) turn packs off; F.packs()
//   in dev shows what's loaded. `npm run prebuild:test` checks the dependency lists (a scene file stales only its
//   backdrop; GameScene.ts, ui.ts, Run.ts and style.css stale nothing).

import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { availableParallelism } from 'node:os';
import { copyFileSync, cpSync, existsSync, linkSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ROOT, findChrome, sleep, startChrome, startVite } from './harness.mjs';
import { Graph, RULE, baseHash, fileReader, loadState, regSig, snapshotHash, snapshotSrc, unitDeps, unitVersion, usedIdentifiers } from './deps.mjs';

const argv = process.argv.slice(2);
const arg = (name, def) => {
  const i = argv.indexOf(`--${name}`);
  if (i < 0) return def;
  const v = argv[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
};
const check = !!arg('check', false);
const verify = !!arg('verify', false);
const dry = !!arg('dry', false);
const current = !!arg('current', false);
const force = !!arg('force', false) || verify;
const require_ = !!arg('require', false) || process.env.PREBUILD_REQUIRED === '1';
const OUT = resolve(ROOT, String(arg('out', 'public/packs'))).replace(/\/+$/, '');
const Z = Number(arg('z', 6));
const Q = Number(arg('q', 90));
/** Near-lossless level of the atlases that aren't lossy (cwebp -near_lossless: 100 is exactly lossless). At 40 a
 * colour or alpha moves by at most 4 levels in 255 (sprites, feet, pizzas, parts and thumbnails: 20–40% smaller,
 * about 50 dB, nothing to see); src/devPrebuild.ts's check holds them to that. */
const NL = Math.max(0, Math.min(100, Number(arg('nl', 40))));
const sample = Number(arg('sample', 40));
const cores = availableParallelism();
const only = arg('only', '') ? String(arg('only')).split(',') : null;
/** Build-file format (bump when its layout or the manifest's changes). */
const FORMAT = 3;
/** --shard i/n: [i, n] (1 ≤ i ≤ n). */
const shard = (() => {
  const v = arg('shard', '');
  if (!v) return null;
  const m = /^(\d+)\/(\d+)$/.exec(String(v));
  if (!m || Number(m[1]) < 1 || Number(m[1]) > Number(m[2])) {
    console.error(`[prebuild] --shard ${v}: give it as i/n, 1 ≤ i ≤ n`);
    process.exit(1);
  }
  return [Number(m[1]), Number(m[2])];
})();
const SHARD_OUT = resolve(ROOT, String(arg('shard-out', '.prebuild/shard'))).replace(/\/+$/, '');
/** --merge DIR…: the shards' outputs (every argument after it up to the next option). */
const mergeDirs = (() => {
  const i = argv.indexOf('--merge');
  if (i < 0) return null;
  const out = [];
  for (let j = i + 1; j < argv.length && !argv[j].startsWith('--'); j++) out.push(resolve(argv[j]));
  return out;
})();
const MAX_SHARDS = Math.max(1, Number(arg('max-shards', 8)) || 8);
/** Who paints: Chrome's pages, or Node processes running the same page code (scripts/prebuild-node/painter.mjs). */
const PAINTER = String(arg('painter', process.env.PREBUILD_PAINTER || 'chrome'));
if (PAINTER !== 'chrome' && PAINTER !== 'node') {
  console.error(`[prebuild] --painter ${PAINTER}: chrome or node`);
  process.exit(1);
}
const NODE = PAINTER === 'node';
/** The painter as each unit records it. Node's carries a hash of its own code (the shim, its fonts and font map, the
 *  loader and entry, @napi-rs/canvas's version), so a change to the Node painter paints every unit again, as a change
 *  to the art code would; Chrome's is the plain name (its pixels follow Chrome, not this repo). */
const PAINTER_TAG = (() => {
  if (!NODE) return 'chrome';
  const dir = join(ROOT, 'scripts/prebuild-node');
  const own = readdirSync(dir).filter((f) => /\.(mjs|ts|json)$/.test(f) && !/^(compare|compare-builds|font-probe)\.mjs$/.test(f)).sort();
  const h = createHash('sha1');
  for (const f of own) h.update(f).update('\0').update(readFileSync(join(dir, f))).update('\0');
  h.update(JSON.parse(readFileSync(join(ROOT, 'node_modules/@napi-rs/canvas/package.json'), 'utf8')).version);
  return `node:${h.digest('hex').slice(0, 12)}`;
})();
/** Pages painting at once. On CI, one Node process a core (measured on the 4-vCPU runner: 4 at once about 5% faster
 * than 3), or one page fewer than the cores for Chrome. */
const JOBS = Math.max(1, Number(arg('jobs', 0)) || (process.env.CI ? (NODE ? cores : Math.max(1, cores - 1)) : Math.min(4, Math.max(1, Math.floor(cores / 2)))));
/** cwebp processes at once (default: as many as pages on CI, else 1: a machine in use stays usable). */
const ENC_JOBS = Math.max(1, Number(arg('encode-jobs', 0)) || (process.env.CI ? JOBS : 1));
if ((shard || mergeDirs) && (only || check || verify || current)) {
  console.error('[prebuild] --shard and --merge go with a whole build: not with --only, --check, --verify or --current');
  process.exit(1);
}

/** --current with nothing it can serve: the packs out of the way (a build serves none without them). */
function dropPacks() {
  rmSync(OUT, { recursive: true, force: true });
  console.log('[prebuild] current: no packs served (the game paints the art)');
}

const chrome = mergeDirs || NODE ? null : findChrome();
if (!chrome && !mergeDirs && !NODE) {
  const msg = '[prebuild] no Chrome found (set CHROME=/path/to/chrome): the art is not pre-built, the game paints it as before';
  if (require_) {
    console.error(msg);
    process.exit(1);
  }
  console.warn(msg);
  // (--current: nothing can be checked, so nothing is kept; packs left there would only be copied into the build)
  if (current) dropPacks();
  process.exit(0);
}
const cwebp = spawnSync('cwebp', ['-version'], { encoding: 'utf8' }).status === 0 ? 'cwebp' : null;
if (!cwebp && !check && !current && !mergeDirs) console.warn('[prebuild] cwebp not found: atlases are kept as PNG (larger). brew install webp / apt install webp');

const t0 = Date.now();
const logLine = (s) => console.log(`[prebuild] ${s}`);
const sha = (b) => createHash('sha256').update(b).digest('hex');
// staged in .prebuild/ (git-ignored; the same disk as the packs, so the swap is a rename, and outside public/, so
// nothing half-made is ever served or copied into a build), and swapped in only when complete
const stage = join(ROOT, '.prebuild', 'new');
const pngDir = join(ROOT, '.prebuild', 'png');
rmSync(stage, { recursive: true, force: true });
rmSync(pngDir, { recursive: true, force: true });
mkdirSync(join(stage, 'a'), { recursive: true });
mkdirSync(pngDir, { recursive: true });
// what else shapes the files besides the source: the encoder and its settings (a change re-encodes everything)
const ENC = cwebp ? `${spawnSync('cwebp', ['-version'], { encoding: 'utf8' }).stdout.trim()} q${Q} z${Z}${NL < 100 ? ` nl${NL}` : ''}` : 'png';
const snap = snapshotSrc(ROOT);
const read = fileReader(ROOT);
const base = baseHash(ROOT);

/** Are the packs in `dir` whole: a manifest, a build file, and every atlas they name? Returns the build file. */
function whole(dir) {
  try {
    const m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
    const b = JSON.parse(readFileSync(join(dir, 'build.json'), 'utf8'));
    if (b.format !== FORMAT) return null;
    for (const p of Object.values(m.packs)) for (const a of p.atlases) if (!existsSync(join(dir, a.file))) return null;
    for (const u of Object.values(b.units)) for (const a of u.atlases) if (!existsSync(join(dir, a.file))) return null;
    return b;
  } catch {
    return null;
  }
}
// (a run that stopped between its two renames: the old packs are put back)
const oldDir = join(ROOT, '.prebuild', 'old');
if (!check && !whole(OUT) && whole(oldDir)) {
  rmSync(OUT, { recursive: true, force: true });
  renameSync(oldDir, OUT);
  console.log('[prebuild] put back the packs an interrupted run had set aside');
}
// A new git worktree has no packs, so its first prebuild would paint every unit (~15 min of Chrome). Start it from the
// main checkout's packs instead (kept current by scripts/prebuild/refresh-main.sh after each merge to main): only the
// units this branch changed are stale and painted. Cloned (APFS copy-on-write) where it can, else copied; checked
// whole before it's put in place. Not on CI (one checkout), not with --check or --merge, and --no-seed turns it off.
if (!check && !mergeDirs && !process.env.CI && !arg('no-seed', false) && !whole(OUT)) {
  const common = spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' });
  const mainRoot = common.status === 0 ? resolve(common.stdout.trim(), '..') : null;
  const from = mainRoot && mainRoot !== ROOT ? join(mainRoot, 'public', 'packs') : null;
  if (from && whole(from)) {
    const seed = join(ROOT, '.prebuild', 'seed');
    rmSync(seed, { recursive: true, force: true });
    mkdirSync(join(ROOT, '.prebuild'), { recursive: true });
    const cloned = process.platform === 'darwin' && spawnSync('cp', ['-cR', from, seed]).status === 0;
    if (!cloned) {
      rmSync(seed, { recursive: true, force: true });
      cpSync(from, seed, { recursive: true });
    }
    // (the main checkout's own refresh may have swapped its packs mid-copy: use the copy only if it's whole)
    if (whole(seed)) {
      rmSync(OUT, { recursive: true, force: true });
      renameSync(seed, OUT);
      console.log(`[prebuild] started from the main checkout's packs (${from})`);
    } else rmSync(seed, { recursive: true, force: true });
  }
}
const old = check ? null : whole(OUT);
/** The old atlases by their pixels (and encoding), to keep instead of encoding again. */
const oldByPng = new Map();
if (old && old.enc === ENC) for (const u of Object.values(old.units)) for (const a of u.atlases) oldByPng.set(`${a.png}/${a.lossy ? 1 : 0}`, a);
/** Which packs a shard started from (a hash of their build file; null: none): every shard of a plan, and the merge,
 * must start from the same ones. */
const oldId = old ? sha(readFileSync(join(OUT, 'build.json'))).slice(0, 16) : null;

/** An atlas into the new set, from the old packs (or `from`, a shard's output): linked, else copied. */
function keepFile(file, from = OUT) {
  const dst = join(stage, file);
  if (existsSync(dst)) return;
  try {
    linkSync(join(from, file), dst);
  } catch {
    copyFileSync(join(from, file), dst);
  }
}
/** The new set (its atlases staged) written out and swapped in whole for the old; returns its atlases' bytes. */
function install(build) {
  const { manifest, shared } = manifestOf(build);
  writeFileSync(join(stage, 'manifest.json'), JSON.stringify(manifest));
  writeFileSync(join(stage, 'build.json'), JSON.stringify(build));
  const random = Object.values(build.units).flatMap((u) => u.random);
  if (random.length) logLine(`left out (painted with randomness: meant to vary, or a still to seed from something stable): ${random.length}: ${random.join(', ')}`);
  if (shared.length) logLine(`left out (one key painted by several backdrops): ${shared.join(', ')}`);
  if (!whole(stage)) throw new Error('the new packs are incomplete');
  // the new packs replace the old ones in one go: old aside, new in, old gone
  rmSync(oldDir, { recursive: true, force: true });
  if (existsSync(OUT)) renameSync(OUT, oldDir);
  renameSync(stage, OUT);
  rmSync(oldDir, { recursive: true, force: true });
  for (const [name, p] of Object.entries(manifest.packs).sort()) console.log(`  ${name.padEnd(8)} ${String(p.atlases.length).padStart(3)} atlases  ${(p.atlases.reduce((n, a) => n + a.bytes, 0) / 1048576).toFixed(2).padStart(7)} MB  ${Object.keys(p.entries).length} entries`);
  return readdirSync(join(OUT, 'a')).reduce((n, f) => n + statSync(join(OUT, 'a', f)).size, 0);
}

/**
 * --merge: the shards' outputs and the packs they started from, put together into the set an unsharded run would
 * have written (the same units in the same order, each painted unit's entry as its shard wrote it, every other as it
 * was), swapped in whole. Anything that doesn't fit (a shard missing, twice, from another plan, other packs or
 * another source, a stale unit no shard painted, an atlas not there) fails it before anything is touched.
 */
function merge(dirs) {
  const fail = (msg) => {
    throw new Error(`merge: ${msg}`);
  };
  if (!dirs.length) fail('no shard outputs given');
  const shards = dirs.map((d) => {
    try {
      return { d, s: JSON.parse(readFileSync(join(d, 'shard.json'), 'utf8')) };
    } catch (e) {
      return fail(`${d}: no shard output (${e.message})`);
    }
  });
  const first = shards[0].s;
  const n = first.shard[1];
  const same = (k) => (s) => JSON.stringify(s[k]) === JSON.stringify(first[k]);
  for (const { d, s } of shards) {
    for (const k of ['format', 'rule', 'enc', 'from', 'source', 'units', 'todo']) if (!same(k)(s)) fail(`${d}: its ${k} isn't the other shards' (not one plan)`);
    if (s.shard[1] !== n) fail(`${d}: shard ${s.shard.join('/')} of a plan in ${n}`);
  }
  if (first.format !== FORMAT || first.rule !== RULE) fail(`the shards were made by another prebuild (format ${first.format}, rule ${first.rule})`);
  const idx = shards.map(({ s }) => s.shard[0]).sort((a, b) => a - b);
  if (idx.length !== n || idx.some((x, i) => x !== i + 1)) fail(`shards ${idx.join(', ')} of ${n}: each must be there once`);
  if (first.from !== oldId) fail(`the shards started from other packs (${first.from ?? 'none'}) than ${OUT} (${oldId ?? 'none'})`);
  const source = snapshotHash(snap);
  if (first.source !== source) fail(`the shards painted another source (${first.source}) than this checkout's (${source})`);
  // every stale unit painted by exactly one shard, and nothing else
  const by = new Map();
  for (const { d, s } of shards)
    for (const id of Object.keys(s.built)) {
      if (by.has(id)) fail(`${id} painted by two shards`);
      by.set(id, { d, e: s.built[id] });
    }
  const todo = new Set(first.todo);
  for (const id of todo) if (!by.has(id)) fail(`${id} is stale and no shard painted it`);
  for (const id of by.keys()) if (!todo.has(id)) fail(`${id} was painted but isn't stale`);
  const build = { format: FORMAT, rule: RULE, enc: first.enc, checked: source, units: {} };
  for (const id of first.units) {
    const got = by.get(id);
    if (got) {
      // (an atlas a shard kept from the old packs is in them; the rest are in its output)
      for (const a of got.e.atlases) {
        const from = existsSync(join(got.d, a.file)) ? got.d : old && existsSync(join(OUT, a.file)) ? OUT : fail(`${id}: its atlas ${a.file} isn't in its shard's output or the packs`);
        keepFile(a.file, from);
      }
      build.units[id] = got.e;
    } else if (old?.units[id]) {
      for (const a of old.units[id].atlases) keepFile(a.file);
      build.units[id] = old.units[id];
    }
  }
  const total = install(build);
  const atl = (s) => Object.values(s.built).reduce((k, u) => k + u.atlases.length, 0);
  logLine(`merged ${n} shards (${shards.sort((a, b) => a.s.shard[0] - b.s.shard[0]).map(({ s }) => `${Object.keys(s.built).length} units, ${atl(s)} atlases`).join(' | ')}): ${by.size} units painted, ${Object.keys(build.units).length - by.size} kept as they were, ${Object.keys(build.units).length} in all; ${(total / 1048576).toFixed(1)} MB in ${OUT}`);
}
if (mergeDirs) {
  try {
    merge(mergeDirs);
  } catch (e) {
    console.error(`[prebuild] failed: ${e.message}`);
    rmSync(stage, { recursive: true, force: true });
    process.exit(1);
  }
  rmSync(stage, { recursive: true, force: true });
  rmSync(pngDir, { recursive: true, force: true });
  process.exit(0);
}

// ——— sharding: the stale units shared out by cost ———

/** A unit's cost when it's painted again, in ms: its last paint's page and cwebp time (build.json), else its paint
 * time, a page's load and cwebp's ~1.8 s a megapixel, else a guess by kind (a full run, locally, hardware GL, 3
 * pages at once: a topping cards unit's page ~40 s and 16 atlases, a backdrop's 9 s and 3…; only the ratios matter). */
const KIND_MS = { bg: 13_000, feet: 23_000, live: 73_000, thumbs: 11_000, pizzas: 35_000, cards: 55_000, sprites: 50_000 };
function costOf(id) {
  const o = old?.units[id];
  if (o?.pageMs !== undefined) return o.pageMs + (o.encMs ?? 0);
  if (o?.ms !== undefined) return o.ms + 5_000 + o.atlases.reduce((n, a) => n + (a.w * a.h) / 550, 0);
  return KIND_MS[id.split(':')[0]] ?? 20_000;
}
/** The units shared over n shards, the costliest first, each to the shard with the least so far (ties: the lower
 * shard): every shard of a plan works this out the same from the same packs. */
function assign(units, n) {
  const parts = Array.from({ length: n }, () => ({ ids: [], ms: 0 }));
  const by = units.map((u) => ({ id: u.id, ms: costOf(u.id) })).sort((a, b) => b.ms - a.ms || (a.id < b.id ? -1 : 1));
  for (const x of by) {
    const p = parts.reduce((m, q) => (q.ms < m.ms ? q : m));
    p.ids.push(x.id);
    p.ms += x.ms;
  }
  return parts;
}
/** How many runners to share the stale units over: one per ~12 minutes of a runner's work (`--jobs` pages at once), and
 * at least one per 16 units (recorded times can be another machine's), up to --max-shards; one for a small change. */
function shardCount(units) {
  const ms = units.reduce((n, u) => n + costOf(u.id), 0);
  return Math.max(1, Math.min(MAX_SHARDS, Math.max(Math.ceil(ms / JOBS / (12 * 60_000)), Math.ceil(units.length / 16))));
}

// ——— encoding: as atlases come in, a few at a time ———

const enc = { encoded: 0, kept: 0, ms: 0, running: 0, queue: [], waiting: new Map() };
/** ref → its atlas (file, bytes, png), once encoded. */
const atlasOf = new Map();
function pump() {
  while (enc.running < ENC_JOBS && enc.queue.length) {
    const job = enc.queue.shift();
    enc.running++;
    void job().finally(() => {
      enc.running--;
      pump();
    });
  }
}
const run = (cmd, args) =>
  new Promise((res) => {
    const p = spawn(cmd, args, { stdio: 'ignore' });
    p.on('close', (c) => res(c));
    p.on('error', () => res(-1));
  });
/** Encode (or keep) one posted atlas; resolves with { file, bytes, png }. */
function encodeAtlas(ref, name, png, lossy) {
  const p = new Promise((resolveAtlas, rejectAtlas) => {
    enc.queue.push(async () => {
      try {
        const kept = oldByPng.get(`${png}/${lossy ? 1 : 0}`);
        if (kept) {
          enc.kept++;
          return resolveAtlas({ file: kept.file, bytes: kept.bytes, png, from: 'old' });
        }
        const te = Date.now();
        const src = join(pngDir, `${ref}.png`);
        let data = readFileSync(src);
        let ext = 'png';
        if (cwebp) {
          const dst = join(pngDir, `${ref}.webp`);
          // opaque backdrop layers: lossy, sharp colour; everything else near-lossless (cwebp ignores -near_lossless
          // with -exact; the colour under a transparent pixel never shows: the game draws these premultiplied), or
          // lossless with its transparent pixels kept exactly at --nl 100
          const opts = lossy ? ['-q', String(Q), '-sharp_yuv', '-m', '5'] : NL < 100 ? ['-lossless', '-near_lossless', String(NL), '-z', String(Z)] : ['-lossless', '-exact', '-z', String(Z)];
          if ((await run(cwebp, ['-quiet', ...opts, src, '-o', dst])) === 0 && existsSync(dst)) {
            data = readFileSync(dst);
            ext = 'webp';
          }
          rmSync(dst, { force: true });
        }
        rmSync(src, { force: true });
        const ms = Date.now() - te;
        enc.ms += ms;
        enc.encoded++;
        // (atlases in a/: named by their contents, cached for good; the manifest beside it is fetched fresh)
        const file = `a/${name}.${sha(data).slice(0, 10)}.${ext}`;
        writeFileSync(join(stage, file), data);
        resolveAtlas({ file, bytes: data.length, png, ms });
      } catch (e) {
        rejectAtlas(e);
      }
    });
    pump();
  });
  p.catch(() => {});
  atlasOf.set(ref, p);
  return p;
}

let refs = 0;
/** The page's endpoint: an atlas (PNG body), stored until its unit says how it's used. */
function endpoints() {
  const body = (req) =>
    new Promise((res) => {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => res(Buffer.concat(chunks)));
    });
  return {
    name: 'prebuild-endpoints',
    configureServer(server) {
      server.middlewares.use('/__prebuild/atlas', async (req, res) => {
        try {
          const sp = new URL(req.url ?? '', 'http://x').searchParams;
          const name = (sp.get('name') ?? 'atlas').replace(/[^a-z0-9_-]/gi, '');
          const png = await body(req);
          const ref = `${name}~${++refs}`;
          writeFileSync(join(pngDir, `${ref}.png`), png);
          pngs.set(ref, { name, png: sha(png) });
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify({ ref }));
        } catch (e) {
          res.statusCode = 500;
          res.end(String(e));
        }
      });
    },
  };
}
const pngs = new Map();

/** An atlas the Node painter wrote (its PNG file), taken as the endpoint takes a post: its ref. */
function adopt(name, file) {
  const png = readFileSync(file);
  const ref = `${name.replace(/[^a-z0-9_-]/gi, '')}~${++refs}`;
  renameSync(file, join(pngDir, `${ref}.png`));
  pngs.set(ref, { name, png: sha(png) });
  return ref;
}

// (Chrome's pages are served by a dev server of its own; Node's processes load the source themselves)
const { vite, url } = NODE ? { vite: null, url: null } : await startVite({ port: arg('vite-port') ? Number(arg('vite-port')) : undefined, cacheDir: arg('cache-dir') ? resolve(String(arg('cache-dir'))) : undefined, plugins: check ? [] : [endpoints()] });
let browser = null;
let node = null;
const shutdown = async () => {
  await browser?.close().catch(() => {});
  await node?.close().catch(() => {});
  await vite?.close().catch(() => {});
  rmSync(stage, { recursive: true, force: true });
  rmSync(pngDir, { recursive: true, force: true });
};
for (const sig of ['SIGINT', 'SIGTERM'])
  process.on(sig, async () => {
    console.log('\n[prebuild] stopping…');
    await shutdown();
    process.exit(130);
  });

/** How long a page may take to load its prebuild code (window.__prebuild) before the run fails (a cold Vite's first
 * load takes a minute or so), and how long after an uncaught exception while it loads (a content module that throws
 * as it's imported: the page never gets that far). Either fails the run in minutes, not after pageState's 30. */
const LOAD_MS = 3 * 60_000;
const LOAD_GRACE = 15_000;
async function pageLoaded(tab) {
  const t0 = Date.now();
  let threw = 0;
  for (;;) {
    if (tab.dead) throw new Error(tab.dead);
    if (await tab.eval('return !!window.__prebuild', 10_000).catch(() => false)) return;
    const ex = tab.logs.slice(tab.logMark ?? 0).find((l) => l.type === 'exception');
    if (ex) threw ||= Date.now();
    if (ex && Date.now() - threw > LOAD_GRACE) throw new Error(`the page failed to load: ${ex.text.slice(0, 800)}`);
    if (Date.now() - t0 > LOAD_MS) throw new Error(`the page never loaded its prebuild code (${LOAD_MS / 1000} s)`);
    await sleep(200);
  }
}

/** A page's state, once it has left `starting` (or the given states). */
async function pageState(tab, not = ['starting', 'running'], ms = 30 * 60_000) {
  await pageLoaded(tab);
  const cond = `window.__prebuild && ${not.map((s) => `window.__prebuild.state !== '${s}'`).join(' && ')} && window.__prebuild.state`;
  const st = await tab.until(cond, ms, 100).catch(async (e) => {
    throw new Error(`${e.message}: ${JSON.stringify(await tab.eval('return window.__prebuild && { state: __prebuild.state, step: __prebuild.step, error: __prebuild.error }', 5000).catch(() => null))}`);
  });
  if (st === 'error') throw new Error(await tab.eval('return window.__prebuild.error'));
  return st;
}

/** The src/ modules any of whose functions ran since the last take (the module's own top level left out when
 * `noTop`: it ran when the page loaded). Counts are only tested for > 0: call counts or binary (0 or 1) alike. */
async function coverage(tab, noTop, used, loadFns) {
  const r = await tab.send('Profiler.takePreciseCoverage');
  if (r.error) throw new Error(`coverage: ${r.error.message}`);
  const out = new Set();
  for (const s of r.result.result) {
    const m = s.url.match(/^https?:\/\/[^/]+\/(src\/[^?#]+)/);
    if (!m) continue;
    if (noTop) loadFns?.set(s.url, s.functions);
    if (!s.functions.some((f) => f.ranges[0].count > 0 && !(noTop && f.functionName === '' && f.ranges[0].startOffset === 0))) continue;
    const f = decodeURIComponent(m[1]);
    out.add(f);
    // what its code that ran can refer to (the module as the page got it: the dev server's transform, cached)
    if (used && f.endsWith('.ts')) {
      const code = await servedCode(s.url);
      const all = loadFns?.get(s.url);
      const ids = code === null || !all ? null : usedIdentifiers(code, all, s.functions);
      if (ids) used.set(f, ids);
    }
  }
  return out;
}
const served = new Map();
function servedCode(u) {
  if (!served.has(u)) served.set(u, fetch(u).then((r) => (r.ok ? r.text() : null)).catch(() => null));
  return served.get(u);
}

/** The players' manifest from a build file: every unit's atlases and entries, by pack (`keep`: only these units).
 * Keys painted by more than one backdrop are left out (possibly two textures under one name), counted over every
 * unit of the build, kept or not. */
function manifestOf(build, keep = null) {
  const owners = new Map();
  for (const [id, u] of Object.entries(build.units)) if (id.startsWith('bg:')) for (const k of u.keys) owners.set(k, (owners.get(k) ?? 0) + 1);
  const shared = [...owners].filter(([, n]) => n > 1).map(([k]) => k);
  const manifest = { format: FORMAT, units: {}, packs: {} };
  for (const [id, u] of Object.entries(build.units)) {
    if (keep && !keep.has(id)) continue;
    manifest.units[id] = u.v;
    const p = (manifest.packs[u.pack] ??= { atlases: [], entries: {} });
    const off = p.atlases.length;
    for (const a of u.atlases) p.atlases.push({ file: a.file, w: a.w, h: a.h, bytes: a.bytes, ...(a.lossy ? { lossy: true } : a.near !== undefined ? { near: a.near } : {}) });
    for (const [k, e] of Object.entries(u.entries)) {
      if (shared.includes(k)) continue;
      p.entries[k] = { ...e, f: e.f.map(([i, ...r]) => [i + off, ...r]), u: id };
    }
  }
  return { manifest, shared };
}

/**
 * --current (the quick deploy): paint nothing, keep only the units still current for this source (their files,
 * members and registrations as when they were painted) and say the packs were checked against it, so a build
 * serves those and the game paints the rest. The atlases of the units left out are deleted (they'd only be copied
 * into the build). Without packs (or with another format's) they're all deleted, and the build serves none.
 */
function serveCurrent(units, why) {
  if (!old) return dropPacks();
  const keep = new Set(units.filter((u) => old.units[u.id] && !why.get(u.id)).map((u) => u.id));
  const build = { ...old, checked: snapshotHash(snap), units: Object.fromEntries(Object.entries(old.units).filter(([id]) => keep.has(id))) };
  const { manifest } = manifestOf(old, keep);
  const files = new Set(Object.values(build.units).flatMap((u) => u.atlases.map((a) => a.file)));
  // (the manifest first, then the build file, then the atlases no longer named: a run stopped anywhere leaves
  // nothing served that isn't there)
  const tmp = join(ROOT, '.prebuild');
  mkdirSync(tmp, { recursive: true });
  writeFileSync(join(tmp, 'manifest.json'), JSON.stringify(manifest));
  renameSync(join(tmp, 'manifest.json'), join(OUT, 'manifest.json'));
  writeFileSync(join(tmp, 'build.json'), JSON.stringify(build));
  renameSync(join(tmp, 'build.json'), join(OUT, 'build.json'));
  let dropped = 0;
  for (const f of readdirSync(join(OUT, 'a'))) {
    if (files.has(`a/${f}`)) continue;
    rmSync(join(OUT, 'a', f), { force: true });
    dropped++;
  }
  const stale = units.filter((u) => why.get(u.id)).map((u) => u.id);
  logLine(`current: ${keep.size} of ${units.length} units served as they are; ${stale.length} left to the game to paint${stale.length ? ` (${stale.slice(0, 8).join(', ')}${stale.length > 8 ? '…' : ''})` : ''}; ${dropped} atlases dropped`);
}

const graph = new Graph(ROOT);

try {
  const onLog = (type, text) => {
    if (text.startsWith('[prebuild]')) {
      if (!/^\[prebuild\] (checked|backdrop)/.test(text) || check) console.log(text);
    } else if (type === 'error' || type === 'exception' || type === 'warning') console.log(`[page ${type}] ${text.slice(0, 400)}`);
  };
  if (NODE) {
    const { nodePainter } = await import('../prebuild-node/painter.mjs');
    node = await nodePainter({ root: ROOT, out: OUT, onLog });
  } else browser = await startChrome({ chrome, port: arg('cdp-port') ? Number(arg('cdp-port')) : undefined });

  if (check) {
    const search = `&sample=${sample}${typeof arg('keys', '') === 'string' && arg('keys', '') ? `&keys=${encodeURIComponent(String(arg('keys')))}` : ''}`;
    let res;
    if (NODE) res = await node.check(search);
    else {
      const tab = await browser.open();
      tab.onLog = onLog;
      await tab.go(`${url}?dev&noArtCache&prebuild=check${search}`);
      await pageState(tab);
      res = await tab.eval('return window.__prebuild.results');
    }
    const bad = res.filter((r) => !r.ok);
    for (const r of res) console.log(`  ${r.ok ? 'ok  ' : 'DIFF'} ${r.key}  max ${r.max}  ${r.diff}/${r.px * 4} channels${r.note ? `  (${r.note})` : ''}`);
    console.log(`[prebuild] check: ${res.length - bad.length}/${res.length} match (lossless within 1/255 of the colour shown, near-lossless within its level's bound, lossy at 38 dB or better)`);
    await shutdown();
    process.exit(bad.length ? 1 : 0);
  }

  // the plan: every unit, and who registers what
  let plan;
  if (NODE) plan = await node.plan();
  else {
    const planTab = await browser.open();
    planTab.onLog = onLog;
    await planTab.go(`${url}?dev&noArtCache&prebuild=plan`);
    await pageState(planTab);
    plan = await planTab.eval('return { units: __prebuild.units, registrants: __prebuild.registrants }');
  }
  const { units, registrants } = plan;
  const sigOf = (u) => JSON.stringify([u.pack, u.members]);
  const why = new Map();
  for (const u of units) {
    const o = old?.units[u.id];
    if (only && !only.some((p) => u.id === p || u.id.startsWith(p))) {
      if (!o) why.set(u.id, null);
      continue;
    }
    let w = null;
    if (!o) w = 'new';
    else if (force) w = verify ? 'verify' : 'forced';
    // (--current paints nothing: how an atlas was encoded doesn't make it stale)
    else if (old.enc !== ENC && !current) w = 'encoder changed';
    // (a unit painted by the other painter: its pixels are that painter's, so a switch paints every unit again, and
    // --check holds the packs to one painter; --current doesn't mind: they're good art either way)
    else if ((o.painter ?? 'chrome') !== PAINTER_TAG && !current) w = `painter changed (${o.painter ?? 'chrome'})`;
    else if (o.sig !== sigOf(u)) w = 'members changed';
    else if (o.v !== unitVersion(base, o.deps, read)) w = `source changed (${o.deps.filter((f) => !o.hashes || o.hashes[f] !== (snap.get(f) ?? null)).slice(0, 3).join(', ') || 'base'})`;
    else if (JSON.stringify(regSig(Object.keys(o.regs), registrants)) !== JSON.stringify(o.regs)) w = 'registrations changed';
    if (w) why.set(u.id, w);
  }
  if (current) {
    serveCurrent(units, why);
    await shutdown();
    process.exit(0);
  }
  const todo = units.filter((u) => why.get(u.id));
  const skipped = units.filter((u) => why.has(u.id) && !why.get(u.id));
  logLine(`${units.length} units; ${todo.length} to paint (${JOBS} at once)${only ? `, ${skipped.length} new ones left out (--only)` : ''}`);
  for (const u of todo.slice(0, 40)) console.log(`  ${u.id}: ${why.get(u.id)}`);
  if (todo.length > 40) console.log(`  … and ${todo.length - 40} more`);
  const sameUnits = !!old && Object.keys(old.units).sort().join() === units.filter((u) => old.units[u.id]).map((u) => u.id).sort().join() && units.every((u) => old.units[u.id] || why.has(u.id));
  if (dry) logLine(`plan: stale=${todo.length} units=${units.length} cost=${Math.round(todo.reduce((n, u) => n + costOf(u.id), 0) / 1000)} shards=${only ? 1 : shardCount(todo)}`);
  /** What this run paints: every stale unit, or this shard's share of them. */
  let mine = todo;
  if (shard) {
    const parts = assign(todo, shard[1]);
    const ids = new Set(parts[shard[0] - 1].ids);
    mine = todo.filter((u) => ids.has(u.id));
    logLine(`shard ${shard[0]}/${shard[1]}: ${mine.length} of the ${todo.length} stale units (~${Math.round(parts[shard[0] - 1].ms / 1000)} s of ${parts.map((p) => Math.round(p.ms / 1000)).join(' / ')} s recorded)`);
  }
  if (dry || (!shard && !todo.length && sameUnits)) {
    if (!dry) {
      logLine('packs match the source: nothing to do (--force paints them again)');
      // every unit's files and registrations were checked against this source: a production build may serve them
      const checked = only ? null : snapshotHash(snap);
      if (old.checked !== checked) {
        const tmp = join(ROOT, '.prebuild', 'build.json');
        writeFileSync(tmp, JSON.stringify({ ...old, checked }));
        renameSync(tmp, join(OUT, 'build.json'));
      }
    }
    await shutdown();
    process.exit(0);
  }

  // ——— paint, several pages at once ———
  const done = new Map();
  let paintMs = 0;
  let next = 0;
  let painted = 0;
  const tp = Date.now();
  /** One unit on a Chrome page: its result, deps (and why each counts, for PREBUILD_DEBUG). */
  async function paintOnPage(tab, u) {
    // (coverage from the page's first script: what runs while it loads, then what runs while it paints. Binary
    // while it paints: call counting keeps V8 from optimising and inlining, which made the cards 3–4× slower. But
    // binary coverage reports a function once only (one that ran, was taken and ran again isn't reported again),
    // so the load is counted: its take lists every function and resets the counts, and the switch to binary right
    // after it makes the paint's take list every function that ran since, those that ran at load too, as counting
    // did. The deps of 30 units of every kind came out the same both ways)
    await tab.send('Profiler.startPreciseCoverage', { callCount: true, detailed: false });
    await tab.go(`${url}?dev&noArtCache&prebuild=unit`);
    await pageState(tab, ['starting'], 120_000);
    const loadFns = new Map();
    await coverage(tab, true, null, loadFns);
    const loadL = new Map();
    for (const [cu, fns] of loadFns) {
      const m = cu.match(/^https?:\/\/[^/]+\/(src\/[^?#]+)/);
      loadL.set(decodeURIComponent(m[1]), loadState(fns));
    }
    await tab.send('Profiler.startPreciseCoverage', { callCount: false, detailed: false });
    await tab.eval(`window.__prebuildGo = ${JSON.stringify(u)}`);
    await pageState(tab, ['starting', 'ready', 'running']);
    const used = new Map();
    const T = await coverage(tab, false, used, loadFns);
    await tab.send('Profiler.stopPreciseCoverage');
    const r = await tab.eval('return window.__prebuild.result');
    const seeds = new Set([...T, ...r.data, ...Object.values(r.regs).flat()]);
    const via = process.env.PREBUILD_DEBUG ? new Map() : null;
    const deps = unitDeps(graph, seeds, T, loadL, used, via);
    return { r, deps, why: via && { T: [...T].sort(), used: [...used.keys()].sort(), L: [...loadL].filter(([, l]) => l.ran.size).map(([f, l]) => `${f}: ${[...l.ran].join(' ')}`).sort(), via: Object.fromEntries(via) } };
  }
  async function worker() {
    const tab = NODE ? null : await browser.open();
    if (tab) {
      tab.onLog = onLog;
      await tab.send('Profiler.enable');
    }
    while (next < mine.length) {
      const u = mine[next++];
      const tu = Date.now();
      const { r, deps, why } = NODE ? await node.unit(u, adopt) : await paintOnPage(tab, u);
      if (process.env.PREBUILD_DEBUG && why) {
        mkdirSync(join(ROOT, '.prebuild', 'debug'), { recursive: true });
        writeFileSync(join(ROOT, '.prebuild', 'debug', `${u.id.replace(/[^a-z0-9]+/gi, '-')}.json`), JSON.stringify(why, null, 1));
      }
      const atlases = r.atlases.map((a) => {
        const p = pngs.get(a.ref);
        if (!p) throw new Error(`${u.id}: atlas ${a.ref} never arrived`);
        if (!verify) void encodeAtlas(a.ref, p.name, p.png, !!a.lossy);
        return { ...a, png: p.png };
      });
      done.set(u.id, { u, r, deps, atlases, pageMs: Date.now() - tu });
      paintMs += r.ms;
      painted++;
      console.log(`  ${String(painted).padStart(3)}/${mine.length} ${u.id}: ${Object.keys(r.entries).length} entries, ${atlases.length} atlases, ${deps.length} files, ${r.ms} ms paint (${Date.now() - tu} ms with its ${NODE ? 'process' : 'page'})${r.random.length ? `; left out, painted with randomness: ${r.random.join(', ')}` : ''}`);
    }
    tab?.ws?.close();
  }
  await Promise.all(Array.from({ length: Math.min(JOBS, mine.length) }, () => worker()));
  const paintWall = Date.now() - tp;
  if (verify) {
    // every unit was painted again: did any whose version stayed the same come out different?
    const holes = [];
    // (a unit the other painter painted: its pixels are that painter's, so no telling a hole from the painters' own
    // difference; not compared, and listed)
    const other = [];
    let compared = 0;
    for (const [id, d] of done) {
      const o = old?.units[id];
      if (!o || o.v !== unitVersion(base, d.deps, read) || o.sig !== sigOf(d.u)) continue;
      if ((o.painter ?? 'chrome') !== PAINTER_TAG) {
        other.push(`${id} (${o.painter ?? 'chrome'})`);
        continue;
      }
      compared++;
      const a = o.atlases.map((x) => x.png).join();
      const b = d.atlases.map((x) => x.png).join();
      if (a !== b) holes.push(id);
    }
    if (other.length) logLine(`verify: ${other.length} unit(s) painted by another painter, or another version of this one, not compared (${PAINTER_TAG} now; paint them with it first): ${other.slice(0, 8).join(', ')}${other.length > 8 ? '…' : ''}`);
    if (!old) logLine('verify: no packs to compare with');
    else if (holes.length) {
      console.error(`[prebuild] verify: ${holes.length} unit(s) painted differently with the same version (a dependency the versions miss, or art that isn't the same twice): ${holes.join(', ')}`);
      await shutdown();
      process.exit(1);
    } else logLine(`verify: every unchanged unit painted the same (${compared} of ${done.size} units compared)`);
    await shutdown();
    process.exit(0);
  }

  await Promise.all([...atlasOf.values()]);
  const encodeWall = Date.now() - tp - paintWall;

  // the source mustn't have changed under the painting (its versions are of the files as they were at the start)
  const after = snapshotSrc(ROOT);
  const moved = [...new Set([...snap.keys(), ...after.keys()])].filter((f) => snap.get(f) !== after.get(f));
  if (moved.length) throw new Error(`the source changed while the prebuild ran (${moved.slice(0, 5).join(', ')}): run it again`);

  // ——— the units, new and kept ———
  /** A painted unit's build entry (its atlases once encoded, or kept from the old packs). */
  async function entryOf(d) {
    const atlases = [];
    let encMs = 0;
    let encoded = 0;
    for (const a of d.atlases) {
      const got = await atlasOf.get(a.ref);
      if (got.from === 'old' && !shard) keepFile(got.file);
      if (got.from !== 'old') (encMs += got.ms), encoded++;
      atlases.push({ file: got.file, w: a.w, h: a.h, bytes: got.bytes, png: got.png, ...(a.lossy ? { lossy: true } : cwebp && NL < 100 ? { near: NL } : {}) });
    }
    return {
      v: unitVersion(base, d.deps, read),
      sig: sigOf(d.u),
      pack: d.u.pack,
      painter: PAINTER_TAG,
      deps: d.deps,
      hashes: Object.fromEntries(d.deps.map((f) => [f, snap.get(f) ?? null])),
      regs: d.r.regs,
      keys: d.r.keys,
      random: d.r.random,
      // (times, to share the next sharded run's units by cost: its paint, its page in all, its atlases' cwebp; an
      // unchanged atlas isn't encoded again, so the last encode's time is kept)
      ms: d.r.ms,
      pageMs: d.pageMs,
      encMs: encoded ? encMs : (old?.units[d.u.id]?.encMs ?? 0),
      atlases,
      entries: d.r.entries,
    };
  }

  if (shard) {
    // a shard's output: its units' build entries and the atlases it encoded (an atlas kept from the old packs is
    // in them already: the merge takes it from there); the merge checks it against the others and the packs
    const built = {};
    for (const u of mine) built[u.id] = await entryOf(done.get(u.id));
    const out = { format: FORMAT, rule: RULE, enc: ENC, shard, from: oldId, source: snapshotHash(snap), units: units.map((u) => u.id), todo: todo.map((u) => u.id), built };
    writeFileSync(join(stage, 'shard.json'), JSON.stringify(out));
    rmSync(SHARD_OUT, { recursive: true, force: true });
    mkdirSync(resolve(SHARD_OUT, '..'), { recursive: true });
    try {
      renameSync(stage, SHARD_OUT);
    } catch {
      // (another disk)
      cpSync(stage, SHARD_OUT, { recursive: true });
    }
    const bytes = readdirSync(join(SHARD_OUT, 'a')).reduce((n, f) => n + statSync(join(SHARD_OUT, 'a', f)).size, 0);
    logLine(`shard ${shard[0]}/${shard[1]}: painted ${done.size} units in ${Math.round(paintWall / 1000)} s (${Math.round(paintMs / 1000)} s of painting over ${JOBS} ${NODE ? 'processes' : 'pages'}); atlases: ${enc.encoded} encoded (${Math.round(enc.ms / 1000)} s of cwebp, ${Math.round(encodeWall / 1000)} s after the painting), ${enc.kept} unchanged kept; ${(bytes / 1048576).toFixed(1)} MB in ${SHARD_OUT}; ${Math.round((Date.now() - t0) / 1000)} s in all`);
  } else {
    // (`checked`: the source every unit was checked against, when every unit was: a production build serves the
    // packs only for that source)
    const build = { format: FORMAT, rule: RULE, enc: ENC, checked: only ? null : snapshotHash(snap), units: {} };
    for (const u of units) {
      const d = done.get(u.id);
      if (d) build.units[u.id] = await entryOf(d);
      else if (old?.units[u.id]) {
        for (const a of old.units[u.id].atlases) keepFile(a.file);
        build.units[u.id] = old.units[u.id];
      }
    }
    const total = install(build);
    logLine(`painted ${done.size} of ${units.length} units in ${Math.round(paintWall / 1000)} s (${Math.round(paintMs / 1000)} s of painting over ${JOBS} ${NODE ? 'processes' : 'pages'}); atlases: ${enc.encoded} encoded (${Math.round(enc.ms / 1000)} s of cwebp, ${Math.round(encodeWall / 1000)} s after the painting), ${enc.kept} unchanged kept; ${(total / 1048576).toFixed(1)} MB in ${OUT}; ${Math.round((Date.now() - t0) / 1000)} s in all`);
  }
} catch (e) {
  console.error(`[prebuild] failed: ${e.stack ?? e}`);
  await shutdown();
  if (current) dropPacks();
  process.exit(require_ || check || verify ? 1 : 0);
}
await shutdown();
await sleep(50);
