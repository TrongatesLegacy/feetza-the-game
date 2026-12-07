#!/usr/bin/env node
// The core in Node (core split stage 7): the game's core (src/core/node.ts: a `Game` with a host and a look that draw
// nothing) bundled for Node and played on a seeded run to the first boss and past it, with no Phaser, no page and no
// canvas, and the late acts from a dev kit start (src/core/acts/: each act's feet and its first boss, on Mild). It fails
// on:
// - an import that reaches Phaser or a Vite virtual module (the bundle names the chain of imports);
// - the page reached while the run plays (window, document, a canvas, an image, the animation frame…: none is there);
// - a foot kind whose shape Node doesn't know (its art module not in src/content/footKinds.ts);
// - a run that doesn't get through its waves (a stall or an error), or a seed that doesn't play the same twice;
// - the sim's set-ups not taken (a hero, a god and a zombie peel, a lineup enhanced, toppings from the start).
//
//   npm run core:node                  (part of npm run check)
//   node scripts/core-node/test.mjs --seed 7 --waves 6 --heat hot
//   node scripts/core-node/test.mjs --from 71 --waves 75 --heat mild    (a kit start at wave 71, as ?kit&wave=71)
//   node scripts/core-node/test.mjs --peel hero:thor --lineup meteorite,discodiner --enhance --toppings doorbell:1

import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bundleCore } from './bundle.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const custom = ['--seed', '--waves', '--heat', '--from', '--peel', '--lineup', '--toppings'].some((k) => argv.includes(k));
const from = arg('--from', null);
/** The sim's dev set-ups, as its options take them. */
const setup = {
  ...(argv.includes('--peel') ? { peel: arg('--peel') } : {}),
  ...(argv.includes('--lineup') ? { lineup: arg('--lineup').split(',') } : {}),
  ...(argv.includes('--enhance') ? { enhance: true } : {}),
  ...(argv.includes('--toppings') ? { toppings: Object.fromEntries(arg('--toppings').split(',').map((kv) => kv.split(':')).map(([k, v]) => [k, Number(v ?? 1)])) } : {}),
};
/** The runs: seeds 1 and 2 on Regular from wave 1 to 10, and a kit start in each late act to its fifth wave (the act's
 *  first boss) on Mild; or the one set the options give. */
const RUNS = custom
  ? arg('--seed', '1,2')
      .split(',')
      .map((s) => ({ seed: Number(s), heat: arg('--heat', 'regular'), waves: Number(arg('--waves', 10)), ...(from ? { wave: Number(from), kit: true } : {}), ...setup }))
  : [
      { seed: 1, heat: 'regular', waves: 10 },
      { seed: 2, heat: 'regular', waves: 10 },
      { seed: 2, heat: 'mild', waves: 65, wave: 61, kit: true },
      { seed: 1, heat: 'mild', waves: 75, wave: 71, kit: true },
      { seed: 1, heat: 'mild', waves: 85, wave: 81, kit: true },
      { seed: 1, heat: 'mild', waves: 95, wave: 91, kit: true },
      // the sim's other set-ups (scripts/sim/run.mjs): a hero, a god and a zombie peel, a chosen lineup enhanced, and
      // toppings from the start (sim:repeat's top3 set)
      { seed: 1, heat: 'mild', waves: 5, peel: 'hero:batpeel' },
      { seed: 2, heat: 'mild', waves: 5, peel: 'hero:zeus' },
      { seed: 1, heat: 'regular', waves: 5, peel: 'zombie:sneaker' },
      { seed: 2, heat: 'mild', waves: 5, lineup: ['dragonfruit', 'discodiner', 'meteorite', 'cometcalzone', 'snowballpie'], enhance: true },
      { seed: 1, heat: 'regular', waves: 5, toppings: { pizzastone: 2, midnightsnack: 1, deliveryrush: 2, tipinterest: 1, tiedlaces: 2, sixthsense: 1, doorbell: 1, coldfeet: 1 } },
    ];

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
  // a shield's levers (src/effects/shieldLevers.ts): a cap starts afresh each wave, every n-th fires on the n-th
  try {
    const sl = await import(pathToFileURL(await bundleCore('src/effects/shieldLevers.ts', join(out, 'levers'))).href);
    const flags = {};
    const capped = { n: 1, cap: 3 };
    const got = [];
    for (const wave of [1, 1, 1, 1, 2, 2, 2, 2, 3]) {
      const k = sl.shieldRoom(flags, 'peel', wave, capped);
      if (k) sl.shieldTaken(flags, 'peel', wave, k);
      got.push(k);
    }
    if (got.join('') !== '111011101') problems.push(`a capped shield (3 a wave) gave ${got.join('')} over waves 1,1,1,1,2,2,2,2,3 (wanted 111011101)`);
    const counts = {};
    const fires = [1, 2, 3, 4, 5, 6].map(() => (sl.nthFires(counts, 'peel', 3) ? 1 : 0)).join('');
    if (fires !== '001001') problems.push(`an every-3rd shield fired ${fires} (wanted 001001)`);
  } catch (e) {
    problems.push(`the shield levers: ${e.stack ?? e}`);
  }
  let n = 0;
  const play = async (r) => {
    // a fresh copy of the core each run (its modules' state: the save, the run's heat…), on its own seed
    const core = await import(`${pathToFileURL(file).href}?run=${n++}`);
    // (the page's Math.random, which the core never draws from; the run's streams start from its seed)
    Math.random = seeded(r.seed);
    return core.playNode(r);
  };
  for (const r of file ? RUNS : []) {
    const { seed, waves } = r;
    const extras = [r.peel && `the ${r.peel} peel`, r.lineup && `a lineup${r.enhance ? ' enhanced' : ''}`, r.toppings && 'toppings'].filter(Boolean);
    const label = `seed ${seed}${r.kit ? ` from wave ${r.wave}` : ''} on ${r.heat}${extras.length ? ` with ${extras.join(', ')}` : ''}`;
    const t0 = performance.now();
    let a, b;
    try {
      a = await play(r);
      b = await play(r);
    } catch (e) {
      problems.push(`${label}: ${e.stack ?? e}`);
      continue;
    }
    const last = a.waves.at(-1);
    console.log(`${label}: ${a.outcome} at wave ${last?.wave ?? 0} in ${Math.round((last?.ms ?? 0) / 1000)} s of game time (${a.steps} steps, ${Math.round(performance.now() - t0)} ms for two runs); bosses ${a.bosses.join(', ') || 'none'}${r.kit ? `; the act's feet ${a.content.join(', ') || 'none'}` : ''}`);
    if (a.outcome !== 'reached') problems.push(`${label}: the run ${a.outcome} before wave ${waves} was cleared (${JSON.stringify(a.waves.at(-1) ?? null)})`);
    if (!a.waves.some((w) => w.wave % 5 === 0)) problems.push(`${label}: no boss wave was played`);
    if ((r.peel ?? 'classic') !== a.peel) problems.push(`${label}: played the ${a.peel} peel`);
    if (r.enhance && !a.enhanced) problems.push(`${label}: no pizza was enhanced`);
    if (r.toppings && a.toppings < Object.keys(r.toppings).length) problems.push(`${label}: the toppings weren't given (${a.toppings})`);
    if (r.kit && !a.content.length) problems.push(`${label}: no foot with the content's own rules (src/core/acts/) was met`);
    if (JSON.stringify(a) !== JSON.stringify(b)) problems.push(`${label}: the same seed played two different runs:\n  ${JSON.stringify(a.waves)}\n  ${JSON.stringify(b.waves)}`);
  }
} finally {
  rmSync(out, { recursive: true, force: true });
}
if (problems.length) {
  console.error(`core in Node: ${problems.length} problem(s)\n${problems.map((p) => `- ${p}`).join('\n')}`);
  process.exit(1);
}
console.log('core in Node: ok');
