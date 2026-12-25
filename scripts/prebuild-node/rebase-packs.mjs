#!/usr/bin/env node
// Trial only (node-prebuild-trial.yml, and trying the incremental modes locally): makes a set of packs painted from
// another source current for this checkout, without painting. Each unit's version and file hashes are worked out again
// over the deps it recorded, and the build is marked checked against this source; its members, registrations and
// pixels stay as they were. That's only true when the source between them changed nothing the art draws: on this
// branch, main's packs differ only by the paint code's move into src/game/prebuildUnit.ts (its output bit-identical,
// round 2), which changes every unit's base. A real build never does this: it paints what's stale.
//
//   node scripts/prebuild-node/rebase-packs.mjs DIR

import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { baseHash, fileReader, snapshotHash, snapshotSrc, unitVersion } from '../prebuild/deps.mjs';

const ROOT = resolve(import.meta.dirname, '../..');
const dir = resolve(process.argv[2] ?? join(ROOT, 'public/packs'));
const b = JSON.parse(readFileSync(join(dir, 'build.json'), 'utf8'));
const m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
const [base, read, snap] = [baseHash(ROOT), fileReader(ROOT), snapshotSrc(ROOT)];
let moved = 0;
for (const [id, u] of Object.entries(b.units)) {
  const v = unitVersion(base, u.deps, read);
  if (v !== u.v) moved++;
  u.v = v;
  u.hashes = Object.fromEntries(u.deps.map((f) => [f, snap.get(f) ?? null]));
  if (id in m.units) m.units[id] = v;
}
b.checked = snapshotHash(snap);
writeFileSync(join(dir, 'build.json'), JSON.stringify(b));
writeFileSync(join(dir, 'manifest.json'), JSON.stringify(m));
console.log(`[rebase] ${dir}: ${moved} of ${Object.keys(b.units).length} units' versions moved to this source`);
