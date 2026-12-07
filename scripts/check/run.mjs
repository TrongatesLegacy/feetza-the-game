#!/usr/bin/env node
// npm run check, scoped to what changed, and npm run check:fast.
//
//   npm run check             tsc, the lint rules' tests, eslint, the core in Node; then the golden check and the parity
//                             check, each only when a file it depends on changed since main (committed or not)
//   CHECK_ALL=1 npm run check  everything, whatever changed (on main itself it always runs everything)
//   CHECK_BASE=<commit>       scoped against that commit instead of main's merge-base
//   npm run check -- --scope  only say what golden and parity would do
//   npm run check:fast        while working (about 35 s): tsc incremental, eslint --cache on the files changed since
//                             main, the core in Node; never golden or parity. The full check once before the final commit.
//
// What golden and parity depend on is worked out from their code's real imports (the core's bundle, with its globs:
// scripts/core-node/bundle.mjs bundleInputs), widened on purpose:
// - golden: everything its checks (src/devGolden.ts, devCardText, devEffectsAudit, devItemRoles, devContentAudit,
//   game/peelRanks.ts) reach, plus the page they run in that sizes the cards (src/ui, src/scenes, src/style.css) and
//   the audio the content check lists (public/audio);
// - parity: everything the Node sim (src/core/node.ts) reaches, plus the page's sim harness and host (src/devSim.ts,
//   src/dev.ts, src/main.ts, src/scenes, src/systems);
// - both: src/core, src/data, src/effects, src/content, src/game/abilities.ts and legendary.ts, devContentAudit, a deleted file under src, the sim's, golden's and the core
//   test's scripts, the lockfile, tsconfig.json, vite.config.ts and index.html.
// What's left out is mostly the view (src/game's drawing, src/art, the dev labs): a change there can't move a stat or a
// seeded run. When unsure, CHECK_ALL=1.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, branch, changedSince, git, mergeBase } from '../lib/git.mjs';

const fast = process.argv.includes('--fast');
const t0 = Date.now();
const times = [];

/** Run a step (a command in the checkout); stop the check on a failure. */
function step(name, cmd, args) {
  const t = Date.now();
  console.log(`\n▶ ${name}`);
  const r = spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit' });
  const s = (Date.now() - t) / 1000;
  times.push(`${name} ${s.toFixed(0)} s`);
  if (r.status !== 0) {
    console.log(`\n✗ ${name} failed (${s.toFixed(0)} s). ${times.join(', ')}.`);
    process.exit(r.status ?? 1);
  }
}
const bin = (n) => join(ROOT, 'node_modules/.bin', n);
const node = process.execPath;

// ——— what changed since main ———
// (CHECK_BASE=<commit> compares with another commit than main's merge-base: a check of one commit's diff)
const base = process.env.CHECK_BASE ? git('rev-parse', process.env.CHECK_BASE) : mergeBase();
const onMain = !base || (!process.env.CHECK_BASE && base === git('rev-parse', 'HEAD') && (branch() === 'main' || branch() === null));
let changed = [];
let gitFailed = false;
try {
  changed = base ? changedSince(base) : [];
} catch (e) {
  gitFailed = String(e.message ?? e);
}

if (fast) {
  // ——— check:fast ———
  mkdirSync(join(ROOT, '.cache'), { recursive: true });
  step('tsc (incremental)', bin('tsc'), ['--noEmit', '--incremental', '--tsBuildInfoFile', join(ROOT, '.cache/tsc.buildinfo')]);
  const lintable = (f) => /^(src\/.*\.ts|scripts\/.*\.(js|mjs|ts)|tools\/.*\.js)$/.test(f) && existsSync(join(ROOT, f));
  const all = onMain || changed.some((f) => f === 'eslint.config.js' || f.startsWith('tools/eslint/') || f === 'package-lock.json');
  const files = all ? ['src', 'scripts', 'tools'] : changed.filter(lintable);
  if (changed.some((f) => f.startsWith('tools/eslint/'))) step('the lint rules\' tests', node, ['tools/eslint/effects.test.js']);
  if (files.length) step(`eslint --cache (${all ? 'everything' : `${files.length} changed file(s)`})`, bin('eslint'), ['--cache', '--cache-location', join(ROOT, '.cache/eslint/'), ...files]);
  else console.log('\n▶ eslint: no changed file to lint');
  step('core in Node', node, ['scripts/core-node/test.mjs']);
  console.log(`\n✓ check:fast passed in ${((Date.now() - t0) / 1000).toFixed(0)} s (${times.join(', ')}). Not run: golden and parity; npm run check once before the final commit.`);
  process.exit(0);
}

// ——— the scope of golden and parity ———
const { bundleInputs } = await import('../core-node/bundle.mjs');
const BOTH = ['src/core/', 'src/data/', 'src/effects/', 'src/content/', 'src/game/abilities.ts', 'src/game/legendary.ts', 'src/devContentAudit.ts', 'scripts/sim/', 'scripts/golden/', 'scripts/core-node/', 'package-lock.json', 'tsconfig.json', 'vite.config.ts', 'index.html'];
const GOLDEN = ['src/ui/', 'src/scenes/', 'src/style.css', 'public/audio/'];
const PARITY = ['src/devSim.ts', 'src/dev.ts', 'src/main.ts', 'src/scenes/', 'src/systems/'];
/** The changed files a check depends on: those it reaches, under one of its `prefixes`, or deleted under src. */
async function hits(entries, prefixes) {
  const reached = new Set(await bundleInputs(entries));
  return changed.filter((f) => reached.has(f) || prefixes.some((p) => f === p || (p.endsWith('/') && f.startsWith(p))) || (f.startsWith('src/') && !existsSync(join(ROOT, f))));
}
let golden = true;
let parity = true;
let why = '';
if (process.env.CHECK_ALL) why = 'CHECK_ALL=1: everything';
else if (onMain) why = 'on main (nothing to compare with): everything';
else if (gitFailed) why = `${gitFailed}: everything`;
else {
  const g = await hits(['src/devGolden.ts', 'src/devCardText.ts', 'src/devEffectsAudit.ts', 'src/devItemRoles.ts', 'src/devContentAudit.ts', 'src/game/peelRanks.ts'], [...BOTH, ...GOLDEN]);
  const p = await hits(['src/core/node.ts'], [...BOTH, ...PARITY]);
  golden = g.length > 0;
  parity = p.length > 0;
  const some = (l) => `${l.slice(0, 4).join(', ')}${l.length > 4 ? ` and ${l.length - 4} more` : ''}`;
  why = `${changed.length} file(s) changed since ${process.env.CHECK_BASE ? process.env.CHECK_BASE : 'main'} (${base.slice(0, 8)}); golden ${golden ? `runs (${some(g)})` : 'skipped: none of them is one it depends on'}; parity ${parity ? `runs (${some(p)})` : 'skipped: none of them is one it depends on'}`;
}
console.log(`Scope: ${why}.`);
// (--scope: only say what would run)
if (process.argv.includes('--scope')) process.exit(0);

// ——— the check ———
step('tsc', bin('tsc'), ['--noEmit']);
step('the lint rules\' tests', node, ['tools/eslint/effects.test.js']);
step('eslint', bin('eslint'), ['src', 'scripts', 'tools']);
step('core in Node', node, ['scripts/core-node/test.mjs']);
if (golden) step('golden', node, ['scripts/golden/run.mjs']);
if (parity) step('parity', node, ['scripts/sim/parity.mjs']);
const skipped = [!golden && 'golden', !parity && 'parity'].filter(Boolean);
console.log(`\n✓ check passed in ${((Date.now() - t0) / 1000).toFixed(0)} s (${times.join(', ')})${skipped.length ? `; skipped: ${skipped.join(' and ')} (no file they depend on changed; CHECK_ALL=1 runs them)` : ''}.`);
