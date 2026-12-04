#!/usr/bin/env node
// Two sims' results compared run by run, field by field (scripts/sim/parity.mjs: Node against Chrome; or any two
// results.json, before and after a change). Runs are paired by their options; the real time they took and how they
// were run (`realMs`, `repeat`, `job`) aren't compared.
//
//   node scripts/sim/compare.mjs .sim/<a>/results.json .sim/<b>/results.json

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Keys sorted at every level: the same numbers in another order are the same. */
const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v);
export const same = (x, y) => JSON.stringify(canon(x)) === JSON.stringify(canon(y));
const SKIP = new Set(['realMs', 'repeat', 'job', 'trace']);

/** A run's name: its heat, peel, bot and seed. */
export const runName = (o) => `${o.heat} ${o.peel}${o.bot && o.bot !== 'full' ? ` ${o.bot} bot` : ''} seed ${o.seed}`;
/** A run's key for pairing: its options (the job it was given). */
const keyOf = (r) => JSON.stringify(canon(r.opts));

/** A result file's runs (results.json holds { meta, results } once the sim is done). */
export function readResults(file) {
  const j = JSON.parse(readFileSync(file, 'utf8'));
  return (Array.isArray(j) ? j : j.results).filter((r) => !r.repeat);
}

/** Every value in `v` by its path (a wave row's shop's bought list's first entry: waves.3.shop.bought.0.what). */
function flatten(v, path = '', out = new Map()) {
  if (v && typeof v === 'object') {
    const ks = Object.keys(v);
    if (!ks.length) out.set(path, JSON.stringify(v));
    for (const k of ks) flatten(v[k], path ? `${path}.${k}` : k, out);
  } else out.set(path, v);
  return out;
}

/** Every field of every paired run: { runs, fields, matchRuns, matchFields, leaves, matchLeaves, diffs: [{ name,
 *  fields, wave, a, b }] } (`leaves`: every value in the runs, down to each wave row's). `wave` is the first wave row
 *  that differs (null: none of them does). */
export function compareRuns(as, bs) {
  const byKey = new Map(bs.map((r) => [keyOf(r), r]));
  const out = { runs: 0, fields: 0, matchRuns: 0, matchFields: 0, leaves: 0, matchLeaves: 0, diffs: [], missing: [] };
  for (const a of as) {
    const b = byKey.get(keyOf(a));
    if (!b) {
      out.missing.push(runName(a.opts));
      continue;
    }
    out.runs++;
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !SKIP.has(k)).sort();
    const differ = keys.filter((k) => !same(a[k], b[k]));
    out.fields += keys.length;
    out.matchFields += keys.length - differ.length;
    const fa = flatten(Object.fromEntries(keys.map((k) => [k, a[k]])));
    const fb = flatten(Object.fromEntries(keys.map((k) => [k, b[k]])));
    const paths = new Set([...fa.keys(), ...fb.keys()]);
    out.leaves += paths.size;
    for (const p of paths) if (fa.has(p) && fb.has(p) && fa.get(p) === fb.get(p)) out.matchLeaves++;
    if (!differ.length) {
      out.matchRuns++;
      continue;
    }
    const first = (a.waves ?? []).find((w, i) => !same(w, b.waves?.[i])) ?? (b.waves?.length > a.waves?.length ? b.waves[a.waves.length] : null);
    // the first differing field of that wave row (its shop's too)
    let what = null;
    if (first) {
      const bw = b.waves.find((w) => w.wave === first.wave) ?? {};
      what = Object.keys({ ...first, ...bw }).filter((k) => !same(first[k], bw[k]));
    }
    out.diffs.push({ name: runName(a.opts), fields: differ, wave: first?.wave ?? null, rowFields: what, a, b });
  }
  return out;
}

/** The comparison, as lines to print. */
export function describe(c, labels = ['a', 'b']) {
  const lines = [];
  for (const d of c.diffs) {
    const { a, b } = d;
    lines.push(`  differs: ${d.name}: ${labels[0]} ${a.outcome} at wave ${a.wave}, ${labels[1]} ${b.outcome} at wave ${b.wave}; fields: ${d.fields.join(', ')}${d.wave !== null ? `; from wave ${d.wave} (${d.rowFields.join(', ')})` : ''}`);
  }
  for (const m of c.missing) lines.push(`  missing: ${m} (no run with its options on the other side)`);
  lines.push(`Runs: ${c.matchRuns}/${c.runs} identical; fields: ${c.matchFields}/${c.fields} identical (every value: ${c.matchLeaves}/${c.leaves}).`);
  return lines;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const [fa, fb] = process.argv.slice(2);
  if (!fa || !fb) {
    console.log('node scripts/sim/compare.mjs <a/results.json> <b/results.json>');
    process.exit(2);
  }
  const c = compareRuns(readResults(fa), readResults(fb));
  for (const l of describe(c, ['a', 'b'])) console.log(l);
  process.exit(c.diffs.length || c.missing.length ? 1 : 0);
}
