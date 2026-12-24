#!/usr/bin/env node
// Experiment (roadmap item 5): the top canvas costs of one or more profiled runs (prof.json from run.mjs with
// PREBUILD_NODE_PROF=1, or from chrome-ref.mjs --prof), side by side per unit.
//
//   node scripts/prebuild-node/prof-table.mjs --unit feet-shared2 --top 15 DIR_A DIR_B …
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : d);
const unit = arg('unit');
const top = +arg('top', 15);
const dirs = argv.filter((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--'));
const runs = dirs.map((d) => {
  const f = join(d, unit, 'prof.json');
  const res = JSON.parse(readFileSync(join(d, unit, 'result.json'), 'utf8'));
  return { d, rows: existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : [], ms: res.ms };
});
const keys = [...new Set(runs.flatMap((r) => r.rows.slice(0, top).map((x) => x.key)))];
const by = runs.map((r) => new Map(r.rows.map((x) => [x.key, x])));
const total = runs.map((r) => r.rows.reduce((s, x) => s + x.ms, 0));
console.log(`${unit}: paint ms ${runs.map((r) => r.ms).join(' / ')}; canvas calls ms ${total.map((t) => t.toFixed(0)).join(' / ')}  (${dirs.join(' / ')})`);
keys.sort((a, b) => (by[0].get(b)?.ms ?? 0) - (by[0].get(a)?.ms ?? 0));
for (const k of keys) console.log(`  ${k.padEnd(30)} ${by.map((m) => { const x = m.get(k); return x ? `${x.ms.toFixed(0).padStart(6)} ms ${String(x.n).padStart(6)}× ${(x.px / 1e6).toFixed(1).padStart(6)}Mpx` : ' '.repeat(29); }).join(' | ')}`);
