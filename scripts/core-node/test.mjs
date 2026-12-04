#!/usr/bin/env node
// The core in Node (core split stage 7): the game's core (src/core/node.ts: a `Game` with a host and a look that draw
// nothing) bundled for Node and played on a seeded run to the first boss and past it, with no Phaser, no page and no
// canvas. It fails on:
// - an import that reaches Phaser or a Vite virtual module (the bundle names the chain of imports);
// - the page reached while the run plays (window, document, a canvas, an image, the animation frame…: none is there);
// - a foot kind whose shape Node doesn't know (its art module not in src/content/footKinds.ts);
// - a run that doesn't get through its waves (a stall or an error), or a seed that doesn't play the same twice.
//
//   npm run core:node                  (part of npm run check)
//   node scripts/core-node/test.mjs --seed 7 --waves 6 --heat hot

import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bundleCore } from './bundle.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const seeds = arg('--seed', '1,2').split(',').map(Number);
const waves = Number(arg('--waves', 10));
const heat = arg('--heat', 'regular');

// ——— no page ———
// Node has none of the page's globals (window, document, location, localStorage, a canvas, an image, the animation
// frame…), so a read of one throws, as here for the few Node has of its own. A read behind a `typeof` guard is the
// module's own page-or-not check (src/systems/save.ts keeps the save in memory with no page).
for (const k of ['navigator', 'fetch', 'self']) delete globalThis[k];

// ——— every foot kind's shape is known ———
// (the content art modules that register a foot kind are loaded by src/content/footKinds.ts, the rest of the art
// isn't: a kind left out would give its feet the default hit shape in Node)
const ROOT = join(import.meta.dirname, '../..');
const kindsList = readFileSync(join(ROOT, 'src/content/footKinds.ts'), 'utf8');
const problems = [];
for (const f of readdirSync(join(ROOT, 'src/content/art')).sort()) {
  if (!f.endsWith('.ts') || !/\bregisterKind\(/.test(readFileSync(join(ROOT, 'src/content/art', f), 'utf8'))) continue;
  if (!kindsList.includes(`'./art/${f.replace(/\.ts$/, '')}'`)) problems.push(`src/content/art/${f} registers a foot kind: list it in src/content/footKinds.ts`);
}

/** mulberry32: the gameplay stream's seed (the sim's and the dev seed's, src/dev.ts). */
function seeded(n) {
  let a = n >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const out = mkdtempSync(join(tmpdir(), 'feetza-core-'));
try {
  let file;
  try {
    file = await bundleCore('src/core/node.ts', out);
  } catch (e) {
    problems.push(String(e.message ?? e));
  }
  let n = 0;
  const play = async (seed) => {
    // a fresh copy of the core each run (its modules' state: the save, the run's heat…), on its own seed
    const core = await import(`${pathToFileURL(file).href}?run=${n++}`);
    Math.random = seeded(seed);
    return core.playNode({ heat, waves });
  };
  for (const seed of file ? seeds : []) {
    const t0 = performance.now();
    let a, b;
    try {
      a = await play(seed);
      b = await play(seed);
    } catch (e) {
      problems.push(`seed ${seed}: ${e.stack ?? e}`);
      continue;
    }
    const last = a.waves.at(-1);
    console.log(`seed ${seed}: ${a.outcome} at wave ${last?.wave ?? 0} in ${Math.round((last?.ms ?? 0) / 1000)} s of game time (${a.steps} steps, ${Math.round(performance.now() - t0)} ms for two runs); bosses ${a.bosses.join(', ') || 'none'}`);
    if (a.outcome !== 'reached') problems.push(`seed ${seed}: the run ${a.outcome} before wave ${waves} was cleared (${JSON.stringify(a.waves.at(-1) ?? null)})`);
    if (!a.waves.some((w) => w.wave % 5 === 0)) problems.push(`seed ${seed}: no boss wave was played`);
    if (JSON.stringify(a) !== JSON.stringify(b)) problems.push(`seed ${seed}: the same seed played two different runs:\n  ${JSON.stringify(a.waves)}\n  ${JSON.stringify(b.waves)}`);
  }
} finally {
  rmSync(out, { recursive: true, force: true });
}
if (problems.length) {
  console.error(`core in Node: ${problems.length} problem(s)\n${problems.map((p) => `- ${p}`).join('\n')}`);
  process.exit(1);
}
console.log('core in Node: ok');
