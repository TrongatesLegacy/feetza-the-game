#!/usr/bin/env node
// Experiment (roadmap item 5; stage B): the deps Node found for each unit (run.mjs, node:inspector coverage) against
// the ones a real prebuild found with Chrome's coverage (a build.json), file by file, as a table; and, with --stale,
// which units each painter's deps make stale when a file changes (the files' contents edited in memory, every unit's
// version recomputed as scripts/prebuild/test-deps.mjs does): Node's deps must stale exactly the units Chrome's do.
//   node scripts/prebuild-node/deps-check.mjs DIR [--build public/packs/build.json] [--md] [--stale f1,f2|--stale all]
//   (--stale all: every file any unit of either depends on)
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { baseHash, fileReader, unitVersion } from '../prebuild/deps.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : d);
const ROOT = resolve(import.meta.dirname, '../..');
const DIR = resolve(argv.find((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--')));
const build = JSON.parse(readFileSync(resolve(arg('build', join(ROOT, 'public/packs/build.json'))), 'utf8'));
const md = argv.includes('--md');
const node = new Map();
for (const d of readdirSync(DIR).sort()) {
  const f = join(DIR, d, 'result.json');
  if (!existsSync(f)) continue;
  const r = JSON.parse(readFileSync(f, 'utf8'));
  if (r.deps) node.set(r.unit.id, r.deps);
}
let same = 0;
let missing = 0;
if (md) console.log('| unit | Node | Chrome | only Chrome | only Node |\n|---|---|---|---|---|');
for (const [id, nd] of node) {
  const b = build.units[id]?.deps;
  if (!b) {
    console.log(`${id}: not in the build`);
    continue;
  }
  const only = (a, c) => a.filter((x) => !c.includes(x));
  const [n, c] = [only(nd, b), only(b, nd)];
  if (!n.length && !c.length) same++;
  missing += c.length;
  if (md) console.log(`| ${id} | ${nd.length} | ${b.length} | ${c.join(' ') || '–'} | ${n.join(' ') || '–'} |`);
  else console.log(`${id}: node ${nd.length}, chrome ${b.length}${n.length ? `; only node: ${n.join(' ')}` : ''}${c.length ? `; only chrome: ${c.join(' ')}` : ''}${!n.length && !c.length ? ' (the same)' : ''}`);
}
console.log(`${same} of ${node.size} the same; ${missing} Chrome deps missing from Node's in all`);

const staleArg = arg('stale', '');
const staleAfterAll = staleArg === 'all';
if (staleArg) {
  const base = baseHash(ROOT);
  const read = fileReader(ROOT);
  const ids = [...node.keys()].filter((id) => build.units[id]);
  const files = staleAfterAll ? [...new Set(ids.flatMap((id) => [...node.get(id), ...build.units[id].deps]))].sort() : staleArg.split(',');
  // (named files: every unit's version recomputed with the file edited, as test-deps.mjs does; with all of them, the
  // same thing by membership: a unit's version hashes exactly its listed files, so it moves iff the file is listed)
  const lists = new Map(ids.map((id) => [id, { n: new Set(node.get(id)), c: new Set(build.units[id].deps) }]));
  /** The units whose version moves when `file` changes, by these deps. */
  const staleAfter = (which, file) => {
    if (staleAfterAll) return ids.filter((id) => lists.get(id)[which].has(file));
    const deps = (id) => [...lists.get(id)[which]];
    const edited = (f) => (f === file ? Buffer.concat([read(f) ?? Buffer.alloc(0), Buffer.from('\n// edited\n')]) : read(f));
    return ids.filter((id) => unitVersion(base, deps(id), edited) !== unitVersion(base, deps(id), read));
  };
  let bad = 0;
  for (const f of files) {
    const n = staleAfter('n', f);
    const c = staleAfter('c', f);
    const eq = n.length === c.length && n.every((x, i) => x === c[i]);
    if (!eq) bad++;
    if (!eq || !staleAfterAll) console.log(`${eq ? 'same' : 'DIFF'} ${f}: Node stales ${n.length}, Chrome ${c.length}${eq ? '' : `; only Chrome: ${c.filter((x) => !n.includes(x)).join(' ') || '–'}; only Node: ${n.filter((x) => !c.includes(x)).join(' ') || '–'}`}`);
  }
  console.log(`stale: ${files.length - bad} of ${files.length} files stale the same units both ways`);
  if (bad) process.exitCode = 1;
}
