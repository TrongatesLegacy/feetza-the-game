#!/usr/bin/env node
// Experiment (roadmap item 5): paint times of the same units across runs (each DIR from chrome-ref.mjs or run.mjs:
// DIR/<unit>/result.json), one column a run, with the last column over the first as a ratio, and the totals.
//   node scripts/prebuild-node/times.mjs label=DIR[,DIR…] label=DIR …
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const cols = process.argv.slice(2).map((a) => {
  const [label, dirs] = a.split('=');
  const ms = new Map();
  for (const d of dirs.split(','))
    for (const u of readdirSync(d)) {
      const f = join(d, u, 'result.json');
      if (existsSync(f)) ms.set(u, JSON.parse(readFileSync(f, 'utf8')).ms);
    }
  return { label, ms };
});
const units = [...new Set(cols.flatMap((c) => [...c.ms.keys()]))].filter((u) => cols.every((c) => c.ms.has(u))).sort();
const w = 12;
console.log(`${'unit'.padEnd(20)}${cols.map((c) => c.label.padStart(w)).join('')}${'last/first'.padStart(w)}`);
const tot = cols.map(() => 0);
for (const u of units) {
  const v = cols.map((c) => c.ms.get(u));
  v.forEach((x, i) => (tot[i] += x));
  console.log(`${u.padEnd(20)}${v.map((x) => String(x).padStart(w)).join('')}${`${(v.at(-1) / v[0]).toFixed(2)}×`.padStart(w)}`);
}
console.log(`${'total'.padEnd(20)}${tot.map((x) => String(x).padStart(w)).join('')}${`${(tot.at(-1) / tot[0]).toFixed(2)}×`.padStart(w)}`);
