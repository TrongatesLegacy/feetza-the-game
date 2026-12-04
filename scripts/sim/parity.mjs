#!/usr/bin/env node
// The parity check (core split stage 8): a small fixed set of seeded runs played by the Chrome sim and the Node sim
// (scripts/sim/run.mjs, and run.mjs --node), compared run by run, field by field (scripts/sim/compare.mjs). Exit 1 on
// any difference.
//
//   npm run sim:parity                      (about 3 minutes: Chrome's half; Node's takes seconds)
//   npm run sim:parity -- --stream page     (the game's own stream: see below)
//   npm run sim:parity -- --cache-dir <dir> (Vite's cache for the Chrome half; or SIM_CACHE_DIR)
//   npm run sim:parity -- --out <dir>       (keep both sims' results.json there)
//
// The set: sim:repeat's (the default table to wave 6, act1's projectiles, the zombie peel, top3's toppings) and one
// boss wave in each act (a kit start at its fifth wave, on Mild).
//
// The runs are played with the gameplay stream on a generator of its own (--stream own, src/core/rng.ts): in the
// browser the view's own draws on Math.random (Phaser's particle emitters, its random helpers) come out of the same
// sequence as the game's and shift every seed from its first wave, which Node, with no view, can't follow. `--stream
// page` compares the game's runs as they are (every run differs).
//
// First it checks that Node sorts as Chrome does (scripts/sim/v8sort.mjs, which the Node sim plays with): a sort whose
// comparator draws from the gameplay stream draws as often as its comparator is called.

import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromeSort } from './v8sort.mjs';
import { compareRuns, describe, readResults } from './compare.mjs';

const RUN = join(import.meta.dirname, 'run.mjs');
const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const stream = arg('--stream', 'own');
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const keep = arg('--out', '');
const own = ['--stream', '--out'];
const pass = argv.filter((a, i) => !own.includes(a) && !own.includes(argv[i - 1]));

// ——— the runs ———
/** A job as run.mjs builds one (its defaults filled in). */
const job = (o) => ({ seed: 1, peel: 'classic', accuracy: 0.9, dt: 1000 / 60, profile: 'fresh', shop: 'auto', bot: 'full', lightRate: 2000, ...o, stream });
const TOP3 = { pizzastone: 2, midnightsnack: 1, deliveryrush: 2, tipinterest: 1, tiedlaces: 2, sixthsense: 1, doorbell: 1, coldfeet: 1 };
const SETS = [
  ['the default table to wave 6', [job({ heat: 'mild', waves: 6 }), job({ heat: 'regular', waves: 6 })]],
  ['projectiles (act1, Mild seed 2) to wave 15', [job({ heat: 'mild', seed: 2, waves: 15, lineup: ['dragonfruit', 'discodiner', 'meteorite', 'cometcalzone', 'snowballpie'] })]],
  ['the zombie peel to wave 6', [job({ heat: 'mild', waves: 6, peel: 'zombie:sneaker' }), job({ heat: 'regular', waves: 6, peel: 'zombie:sneaker' })]],
  ['toppings (top3, Regular seed 1) to wave 15', [job({ heat: 'regular', waves: 15, toppings: TOP3 })]],
  ['a boss wave in each act (a kit start at its fifth wave, Mild)', Array.from({ length: 10 }, (_, i) => job({ heat: 'mild', waves: 10 * i + 5, from: 10 * i + 5 }))],
];

// (--out <dir> keeps both sims' results there: <dir>/chrome/results.json, <dir>/node/results.json)
const dir = keep ? resolve(keep) : mkdtempSync(join(tmpdir(), 'feetza-parity-'));
mkdirSync(dir, { recursive: true });
const failed = [];
try {
  // ——— Node sorts as Chrome ———
  const sortOk = await sortParity();
  console.log(sortOk === true ? 'Sorting: Node sorts as Chrome does, call for call.' : `Sorting: ${sortOk}`);
  if (sortOk !== true) failed.push('sorting');

  // ——— both sims ———
  const jobs = SETS.flatMap(([, js]) => js);
  const jobsFile = join(dir, 'jobs.json');
  writeFileSync(jobsFile, JSON.stringify(jobs));
  const play = (name, extra) => {
    const out = join(dir, name);
    const t0 = Date.now();
    const r = spawnSync(process.execPath, [RUN, ...pass, '--jobs', jobsFile, '--out', out, '--quiet', ...extra], { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`${name}: run.mjs failed (${r.status})\n${r.stdout}`);
    console.log(`${name}: ${jobs.length} runs in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    return readResults(join(out, 'results.json'));
  };
  console.log(`\nPlaying ${jobs.length} runs on each (stream: ${stream})…`);
  const node = play('node', ['--node']);
  const chromeRuns = play('chrome', ['--workers', String(arg('--workers', 3))]);

  // ——— compared ———
  const total = { runs: 0, fields: 0, matchRuns: 0, matchFields: 0, leaves: 0, matchLeaves: 0 };
  for (const [name, js] of SETS) {
    const keys = new Set(js.map((j) => JSON.stringify(j)));
    const inSet = (rs) => rs.filter((r) => keys.has(r.job));
    const c = compareRuns(inSet(chromeRuns), inSet(node));
    console.log(`\n— ${name}`);
    for (const l of describe(c, ['Chrome', 'Node'])) console.log(l);
    for (const k of Object.keys(total)) total[k] += c[k] ?? 0;
    if (c.diffs.length || c.missing.length) failed.push(name);
  }
  console.log(`\nParity: ${total.matchRuns}/${total.runs} runs identical; top-level fields ${total.matchFields}/${total.fields}, every value ${total.matchLeaves}/${total.leaves}.`);
} finally {
  if (!keep) rmSync(dir, { recursive: true, force: true });
}
console.log(failed.length ? `Differs: ${failed.join('; ')}.` : 'Node and Chrome play every run alike.');
process.exit(failed.length ? 1 : 0);

/** The same sorts in Chrome and in Node's chromeSort: true, or what differs. Arrays of 1 to 300 elements, with random,
 *  consistent, tied and part-sorted comparators, each comparison's pair logged. */
async function sortParity() {
  const probe = String(function probe(sort) {
    let a = 11;
    const r = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const out = [];
    const lens = [...Array.from({ length: 70 }, (_, i) => i + 1), 96, 127, 128, 129, 200, 300];
    for (const n of lens)
      for (let kind = 0; kind < 5; kind++) {
        const keys = Array.from({ length: n }, () => (kind === 2 ? Math.floor(r() * 3) : kind === 4 ? Math.floor(r() * 1000) : r()));
        if (kind === 4) for (let i = 0; i + 30 < n; i += 47) keys.splice(i, 30, ...keys.slice(i, i + 30).sort((x, y) => x - y));
        const arr = Array.from({ length: n }, (_, i) => i);
        const log = [];
        sort(arr, (x, y) => (log.push(x, y), kind === 0 ? r() - 0.5 : kind === 3 ? keys[x] - keys[y] + (r() - 0.5) * 0.3 : keys[x] - keys[y]));
        out.push(`${n}:${kind}:${log.join(',')}:${arr.join(',')}`);
      }
    return out;
  });
  const page = join(dir, 'sort.html');
  writeFileSync(page, `<!doctype html><body><script>const probe = ${probe}; document.body.textContent = 'PROBE' + JSON.stringify(probe((a, c) => a.sort(c))) + 'END';</script></body>`);
  const profile = join(dir, 'sort-profile');
  const html = await new Promise((res, rej) => {
    const p = spawn(chrome, ['--headless=new', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--dump-dom', `file://${page}`], { stdio: ['ignore', 'pipe', 'ignore'] });
    let s = '';
    p.stdout.on('data', (d) => (s += d));
    p.on('error', rej);
    p.on('close', () => res(s));
  });
  const m = /PROBE(.*)END/s.exec(html);
  if (!m) return "Chrome's sort couldn't be probed";
  const theirs = JSON.parse(m[1]);
  // eslint-disable-next-line no-new-func
  const ours = new Function(`return (${probe})`)()((a, c) => chromeSort.call(a, c));
  const i = ours.findIndex((x, k) => x !== theirs[k]);
  if (i < 0 && ours.length === theirs.length) return true;
  const [n, kind] = (theirs[i] ?? ours[i]).split(':');
  return `Node's sort (scripts/sim/v8sort.mjs) differs from this Chrome's from an array of ${n} (comparator ${kind}): the Node sim draws differently in a sort`;
}
