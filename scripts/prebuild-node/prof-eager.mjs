#!/usr/bin/env node
// Experiment (roadmap item 5): an eager profile (PREBUILD_NODE_PROF_EAGER=1 / chrome-ref.mjs --eager --detail) of two
// runs side by side: each call's own raster time, grouped by call and its blur (rounded), on the same target size.
//   node scripts/prebuild-node/prof-eager.mjs --unit bg-rooftop --top 20 DIR_A DIR_B
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : d);
const unit = arg('unit');
const top = +arg('top', 20);
const dirs = argv.filter((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--'));
const norm = (k) => k.replace(/blur ([\d.]+)/, (_m, v) => `blur ${(+v).toFixed(1)}`).replace(/blur\(([\d.]+)px\)/, (_m, v) => `blur(${(+v).toFixed(1)}px)`).replace(/ ×[\d.]+$/, '');
const runs = dirs.map((d) => {
  const m = new Map();
  for (const x of JSON.parse(readFileSync(join(d, unit, 'prof.json'), 'utf8'))) {
    const k = norm(x.key);
    const a = m.get(k) ?? { ms: 0, n: 0 };
    a.ms += x.ms;
    a.n += x.n;
    m.set(k, a);
  }
  return { m, ms: JSON.parse(readFileSync(join(d, unit, 'result.json'), 'utf8')).ms };
});
const keys = [...new Set(runs.flatMap((r) => [...r.m].sort((a, b) => b[1].ms - a[1].ms).slice(0, top).map(([k]) => k)))];
keys.sort((a, b) => (runs[0].m.get(b)?.ms ?? 0) - (runs[0].m.get(a)?.ms ?? 0));
console.log(`${unit}: paint ${runs.map((r) => r.ms).join(' / ')} ms (${dirs.join(' / ')})`);
for (const k of keys) {
  const v = runs.map((r) => r.m.get(k));
  const ratio = v[0] && v[1] && v[1].ms > 1 ? `${(v[0].ms / v[1].ms).toFixed(1)}×` : '';
  console.log(`  ${k.slice(0, 52).padEnd(52)} ${v.map((x) => (x ? `${x.ms.toFixed(0).padStart(6)} ms ${String(x.n).padStart(6)}×` : ' '.repeat(17))).join(' | ')} ${ratio}`);
}
