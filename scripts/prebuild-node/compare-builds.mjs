#!/usr/bin/env node
// Two sets of packs (scripts/prebuild/run.mjs --out, either painter) held against each other, unit by unit: their
// build files and manifests, everything but the times. Fails on any difference.
// - What a painter decides: each unit's version, members, pack, deps (and their hashes), registrations, keys, the keys
//   left out for randomness, its entries (frames and data) and its atlases' sizes and encodings.
// - With --same-pixels, also its atlases' pixels (their PNG hashes), files and bytes: a set painted again by the same
//   painter, or put together from shards, must be the very same.
// Without it, a difference in the frames or atlas sizes is listed apart: two painters' pixels differ within the bound,
// and a trimmed frame's box or a live frame's delta tiles can follow a pixel at the edge of what they keep.
// - With --other-source, the two were built from different sources (the deployed packs against a branch's): the
//   versions, file hashes and the build's checked source aren't compared, and the deps' differences are
//   summed up by file (how many units have it only in A, only in B) rather than failing, for the reader to judge
//   against the source's own diff. The rest (members, keys, registrations, entries) must still be the same.
// Each set's painters are listed (a unit's painter isn't compared: Chrome's and Node's sets are meant to agree).
//
//   node scripts/prebuild-node/compare-builds.mjs A B [--same-pixels] [--other-source] [--units a,b] [--quiet]

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const argv = process.argv.slice(2);
const [A, B] = argv.filter((a) => !a.startsWith('--') && argv[argv.indexOf(a) - 1] !== '--units').map((d) => resolve(d));
const SAME = argv.includes('--same-pixels');
const QUIET = argv.includes('--quiet');
const OTHER = argv.includes('--other-source');
const only = argv.includes('--units') ? new Set(argv[argv.indexOf('--units') + 1].split(',')) : null;
const read = (d, f) => JSON.parse(readFileSync(join(d, f), 'utf8'));
const [ba, bb, ma, mb] = [read(A, 'build.json'), read(B, 'build.json'), read(A, 'manifest.json'), read(B, 'manifest.json')];
/** JSON with every object's keys sorted: the order a painter met them in (registrations, entries) means nothing. */
const J = (x) => JSON.stringify(x, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : v));

const hard = [];
const soft = [];
for (const k of ['format', 'rule', 'enc', ...(OTHER ? [] : ['checked'])]) if (J(ba[k]) !== J(bb[k])) hard.push(`build.${k}: ${J(ba[k])} vs ${J(bb[k])}`);
const ids = [...new Set([...Object.keys(ba.units), ...Object.keys(bb.units)])].filter((id) => !only || only.has(id));
if (J(Object.keys(ba.units).filter((id) => !only || only.has(id))) !== J(Object.keys(bb.units).filter((id) => !only || only.has(id)))) hard.push('the units (or their order) differ');
const atl = (u) => u.atlases.map((a) => ({ w: a.w, h: a.h, lossy: a.lossy, near: a.near, ...(SAME ? { file: a.file, bytes: a.bytes, png: a.png } : {}) }));
let same = 0;
/** --other-source: file → [units with it in A's deps only, in B's only] */
const depsApart = new Map();
for (const id of ids) {
  const [x, y] = [ba.units[id], bb.units[id]];
  if (!x || !y) {
    hard.push(`${id}: only in ${x ? 'A' : 'B'}`);
    continue;
  }
  const h = [];
  const s = [];
  if (OTHER)
    for (const [f, i] of [...x.deps.filter((f) => !y.deps.includes(f)).map((f) => [f, 0]), ...y.deps.filter((f) => !x.deps.includes(f)).map((f) => [f, 1])]) {
      const c = depsApart.get(f) ?? [0, 0];
      c[i]++;
      depsApart.set(f, c);
    }
  for (const k of OTHER ? ['sig', 'pack', 'regs', 'keys', 'random'] : ['v', 'sig', 'pack', 'deps', 'hashes', 'regs', 'keys', 'random']) if (J(x[k]) !== J(y[k])) h.push(k === 'deps' ? `deps (A only: ${x.deps.filter((f) => !y.deps.includes(f)).join(' ') || '-'}; B only: ${y.deps.filter((f) => !x.deps.includes(f)).join(' ') || '-'})` : k);
  if (J(Object.keys(x.entries).sort()) !== J(Object.keys(y.entries).sort())) h.push('entry keys');
  else {
    const fr = Object.keys(x.entries).filter((k) => J(x.entries[k].f) !== J(y.entries[k].f));
    const da = Object.keys(x.entries).filter((k) => J({ ...x.entries[k].d, x: undefined }) !== J({ ...y.entries[k].d, x: undefined }));
    const dx = Object.keys(x.entries).filter((k) => J(x.entries[k].d?.x) !== J(y.entries[k].d?.x));
    const rest = Object.keys(x.entries).filter((k) => J({ ...x.entries[k], f: 0, d: 0 }) !== J({ ...y.entries[k], f: 0, d: 0 }));
    if (da.length) h.push(`entry data: ${da.slice(0, 4).join(', ')}`);
    if (rest.length) h.push(`entry fields: ${rest.slice(0, 4).join(', ')}`);
    (SAME ? h : s).push(...(fr.length ? [`frames of ${fr.length} entries (${fr.slice(0, 3).join(', ')})`] : []), ...(dx.length ? [`live deltas of ${dx.length} (${dx.slice(0, 3).join(', ')})`] : []));
  }
  if (J(atl(x)) !== J(atl(y))) (SAME ? h : s).push(`atlases (${x.atlases.length} vs ${y.atlases.length}${SAME ? '' : '; sizes'})`);
  if (h.length) hard.push(`${id}: ${h.join('; ')}`);
  if (s.length) soft.push(`${id}: ${s.join('; ')}`);
  if (!h.length && !s.length) same++;
}
// the players' manifest: the same units, versions and entries (and, --same-pixels, files)
const strip = (m) => ({ ...m, packs: Object.fromEntries(Object.entries(m.packs).map(([n, p]) => [n, { entries: SAME ? p.entries : Object.keys(p.entries), atlases: SAME ? p.atlases : p.atlases.length }])) });
if (!only && !OTHER && J(ma.units) !== J(mb.units)) hard.push('manifest: unit versions differ');
if (!only && J(strip(ma)) !== J(strip(mb))) (SAME ? hard : soft).push('manifest: packs differ');
if (!QUIET || hard.length) for (const l of hard) console.log(`DIFF ${l}`);
if (!QUIET) for (const l of soft) console.log(`near ${l}`);
for (const [f, [a, b]] of [...depsApart].sort()) console.log(`deps apart: ${f}: only in A on ${a} units, only in B on ${b}`);
const painters = (b) => J(Object.values(b.units).reduce((n, u) => ({ ...n, [u.painter ?? 'chrome']: (n[u.painter ?? 'chrome'] ?? 0) + 1 }), {}));
console.log(`painters: A ${painters(ba)}, B ${painters(bb)}`);
console.log(`${ids.length} units: ${same} the same${SAME ? ' (pixels and files too)' : ''}, ${hard.length} differing${SAME ? '' : `, ${soft.length} with only frame boxes or atlas sizes apart (pixels)`}`);
process.exit(hard.length ? 1 : 0);
