#!/usr/bin/env node
// Experiment (roadmap item 5): the deps Node found for each unit (run.mjs, node:inspector coverage) against the ones
// the last real prebuild found with Chrome's coverage (public/packs/build.json), file by file.
//   node scripts/prebuild-node/deps-check.mjs DIR [--build public/packs/build.json]
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : d);
const ROOT = resolve(import.meta.dirname, '../..');
const DIR = resolve(argv.find((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--')));
const build = JSON.parse(readFileSync(resolve(arg('build', join(ROOT, 'public/packs/build.json'))), 'utf8'));
let same = 0;
for (const d of readdirSync(DIR).sort()) {
  const f = join(DIR, d, 'result.json');
  if (!existsSync(f)) continue;
  const r = JSON.parse(readFileSync(f, 'utf8'));
  if (!r.deps) continue;
  const b = build.units[r.unit.id]?.deps;
  if (!b) {
    console.log(`${r.unit.id}: not in the build`);
    continue;
  }
  const only = (a, c) => a.filter((x) => !c.includes(x));
  const [n, c] = [only(r.deps, b), only(b, r.deps)];
  if (!n.length && !c.length) same++;
  console.log(`${r.unit.id}: node ${r.deps.length}, chrome ${b.length}${n.length ? `; only node: ${n.join(' ')}` : ''}${c.length ? `; only chrome: ${c.join(' ')}` : ''}${!n.length && !c.length ? ' (the same)' : ''}`);
}
console.log(`${same} the same`);
