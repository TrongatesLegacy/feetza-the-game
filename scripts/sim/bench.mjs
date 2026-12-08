#!/usr/bin/env node
// The seed bench: a change's effect on a few fixed seeds, before → after. The same sim (scripts/sim/run.mjs, in
// Node) plays the same seeds on the code at main's merge-base (the baseline) and on this checkout, and each seed's
// result is printed side by side with a one-line verdict.
//
//   npm run sim:bench -- --from 36 --waves 45 --heat extrahot
//   npm run sim:bench -- --from 60 --waves 70 --heat hot,inferno --peel hero:zeus --bot casual
//   npm run sim:bench -- --waves 15 --heat regular --seeds 10 --budget 3
//   npm run sim:bench -- --from 60 --waves 100 --heat hot --base-only   (the baseline alone: measure main before a change)
//
// How to use it:
// - Start a few waves before the change shows (--from W, a kit start), so the waves bench what changed: a paired seed
//   stays comparable only until the two runs diverge, and a long run mostly measures the shop's luck after that.
// - 6 seeds a heat (seeds 1-6, --seeds N for more) show a clear shift; a borderline verdict wants more seeds, within
//   the budget.
// - Any other run.mjs option passes through (--peel, --bot, --shop, --lineup, --toppings, --accuracy…).
// - The baseline is played once per main commit and options, in the main checkout's .sim/baselines/<sha>/<hash>.json
//   (git-ignored, shared by every worktree), and reused; --rebase plays it again. It's played from a copy of that
//   commit's src and scripts (git archive) in a temporary folder, with this checkout's node_modules.
// - --budget <min> (2 by default, scripts/sim/budget.mjs) covers both halves: over it the bench doesn't start; at it the
//   sim in hand is stopped and what finished is compared (marked partial).

import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { budgetMinutes, checkBudget, deadline, estimateSeconds, fmtMin } from './budget.mjs';
import { ROOT, git, mainRoot, mergeBase } from '../lib/git.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
if (argv.includes('--help') || !argv.includes('--waves')) {
  console.log('npm run sim:bench -- --waves N [--from W] [--heat h,h] [--seeds 6] [--peel id] [--bot full|casual|light|idle] [--budget min] [--rebase] [other run.mjs options]');
  process.exit(argv.includes('--help') ? 0 : 1);
}
const seeds = Number(arg('--seeds', 6));
const heats = String(arg('--heat', 'regular')).split(',').filter(Boolean);
const from = Number(arg('--from', 0));
const waves = Number(arg('--waves'));
const WORKERS = 3;
// the bench's own options; the rest goes to run.mjs as given
const own = new Set(['--seeds', '--budget', '--rebase', '--base-only', '--runs', '--seed', '--out', '--workers', '--quiet']);
const flags = new Set(['--rebase', '--base-only', '--quiet', '--enhance', '--chrome', '--check']);
// (the baseline alone, saved for the benches to come; this checkout isn't played and both columns show main)
const baseOnly = argv.includes('--base-only');
if (['--peel', '--bot'].some((k) => String(arg(k, '')).includes(','))) {
  console.error('sim:bench takes one --peel and one --bot (a bench a peel or bot: run it again for another).');
  process.exit(1);
}
if (argv.includes('--chrome') || argv.includes('--check')) {
  console.error('sim:bench plays in Node only (no --chrome or --check).');
  process.exit(1);
}
const pass = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  const takes = a.startsWith('--') && !flags.has(a) && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--');
  if (!own.has(a)) pass.push(...(takes ? [a, argv[i + 1]] : [a]));
  if (takes) i++;
}
const simArgs = [...pass, '--runs', String(seeds), '--seed', '1', '--workers', String(WORKERS), '--quiet', '--budget', '0'];

// ——— the baseline's commit and file ———
const sha = mergeBase();
if (!sha) {
  console.error('No main branch to bench against (git merge-base HEAD main).');
  process.exit(1);
}
// (the options as pairs, sorted: the same bench in another order is the same baseline)
const pairs = [];
for (let i = 0; i < pass.length; i++) pairs.push(pass[i + 1] !== undefined && !pass[i + 1].startsWith('--') ? `${pass[i]}=${pass[++i]}` : pass[i]);
// (v2: each run's tips by tenth wave and its late slices lost are kept too)
const key = createHash('sha256').update(JSON.stringify([...pairs.sort(), `seeds=${seeds}`, 'v2'])).digest('hex').slice(0, 16);
const baseDir = join(mainRoot(), '.sim/baselines', sha);
const baseFile = join(baseDir, `${key}.json`);
const haveBase = existsSync(baseFile) && !argv.includes('--rebase');

// ——— the budget (both halves, or this checkout's alone when the baseline is saved) ———
const budget = budgetMinutes(argv);
const jobs = heats.flatMap((heat) => Array.from({ length: seeds }, () => ({ heat, from, waves })));
const half = estimateSeconds(jobs, WORKERS);
console.log(`Seed bench: ${heats.join(', ')} × seeds 1-${seeds}, ${from ? `a kit start at wave ${from}` : 'from wave 1'} to wave ${waves}${pairs.length ? ` (${pairs.join(' ')})` : ''}; baseline ${sha.slice(0, 8)} (main's merge-base) ${haveBase ? 'saved' : 'to play'}`);
if (!checkBudget({ what: `Estimate for ${haveBase ? '' : 'the baseline and '}this checkout's ${jobs.length} runs`, seconds: (haveBase ? 0 : half) + (baseOnly ? 0 : half), minutes: budget, shrink: 'fewer --seeds or heats, fewer waves (a later --from)' })) process.exit(2);
const stopAt = deadline(budget);

/** A run's tips held after every tenth wave it cleared ({ 60: 1234 }), and its slices lost from wave 71 on (Acts 8-10). */
function banked(waves) {
  const tips = {};
  for (const w of waves) if (w.wave % 10 === 0 && typeof w.coins === 'number') tips[w.wave] = Math.round(w.coins);
  return { tips, lateLost: waves.filter((w) => w.wave > 70).reduce((n, w) => n + (w.lost ?? 0), 0) };
}

/** Play the sim (run.mjs under `root`) into `out`: its runs, and whether it finished. Stopped at the budget. */
async function play(root, out) {
  const p = spawn(process.execPath, [join(root, 'scripts/sim/run.mjs'), ...simArgs, '--out', out], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] });
  const exit = new Promise((r) => p.on('close', (code) => r(code)));
  const code = await stopAt.race(exit);
  if (code === undefined) {
    p.kill('SIGINT');
    await exit;
  }
  const file = join(out, 'results.json');
  if (!existsSync(file)) return { runs: [], done: false };
  const j = JSON.parse(readFileSync(file, 'utf8'));
  const runs = (Array.isArray(j) ? j : j.results).map((r) => ({ heat: r.opts?.heat, seed: r.opts?.seed, outcome: r.outcome, wave: r.wave, lost: (r.waves ?? []).reduce((n, w) => n + (w.lost ?? 0), 0), ms: r.realMs, error: r.error, ...banked(r.waves ?? []) }));
  return { runs, done: code === 0 && !Array.isArray(j) };
}

const tmp = mkdtempSync(join(tmpdir(), 'feetza-bench-'));
let base;
let now;
try {
  // ——— the baseline: saved, or played from a copy of main's merge-base ———
  if (haveBase) base = JSON.parse(readFileSync(baseFile, 'utf8'));
  else {
    const t0 = Date.now();
    const src = join(tmp, 'base');
    mkdirSync(src);
    const tar = join(tmp, 'base.tar');
    if (git('archive', '--format=tar', '-o', tar, sha, 'src', 'scripts', 'tsconfig.json', 'package.json') === null) throw new Error(`git archive ${sha} failed`);
    const x = spawnSync('tar', ['-xf', tar, '-C', src]);
    if (x.status !== 0) throw new Error(`tar: ${x.stderr}`);
    symlinkSync(join(ROOT, 'node_modules'), join(src, 'node_modules'));
    const r = await play(src, join(tmp, 'base-out'));
    base = { sha, args: pairs, seeds, runs: r.runs, partial: !r.done, seconds: Math.round((Date.now() - t0) / 1000) };
    // (a baseline with an errored or stalled run isn't saved: the next bench plays it again)
    const bad = r.runs.filter((x) => x.outcome === 'error' || x.outcome === 'stalled').length;
    if (r.done && !bad) {
      mkdirSync(baseDir, { recursive: true });
      writeFileSync(baseFile, JSON.stringify(base));
    }
    console.log(`Baseline: ${r.runs.length} runs in ${fmtMin(base.seconds)}${r.done && !bad ? `, saved (${baseFile})` : r.done ? ` (${bad} errored or stalled: not saved)` : ' (partial: not saved)'}`);
  }
  // ——— this checkout ———
  const t0 = Date.now();
  const r = baseOnly ? { runs: base.runs, done: !base.partial } : stopAt.over() ? { runs: [], done: false } : await play(ROOT, join(tmp, 'now-out'));
  now = { runs: r.runs, partial: !r.done, seconds: Math.round((Date.now() - t0) / 1000) };
  console.log(`This checkout: ${r.runs.length} runs in ${fmtMin(now.seconds)}${r.done ? '' : ' (partial)'}`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

// ——— before → after, seed by seed ———
const what = (r) => (r.outcome === 'dead' ? `died ${r.wave}` : r.outcome === 'reached' ? `reached ${waves}` : `${r.outcome} ${r.wave}`);
const pad = (s, n) => String(s).padEnd(n);
const rows = [];
for (const heat of heats)
  for (let seed = 1; seed <= seeds; seed++) {
    const a = base.runs.find((x) => x.heat === heat && x.seed === seed);
    const b = now.runs.find((x) => x.heat === heat && x.seed === seed);
    rows.push({ heat, seed, a, b });
    if (!a || !b) {
      console.log(`  ${pad(heat, 9)} seed ${pad(seed, 3)} ${a ? what(a) : '(not played)'} → ${b ? what(b) : '(not played)'}`);
      continue;
    }
    const sameRun = a.outcome === b.outcome && a.wave === b.wave && a.lost === b.lost;
    console.log(`  ${pad(heat, 9)} seed ${pad(seed, 3)} ${sameRun ? '=' : '≠'} ${pad(`${what(a)} → ${what(b)}`, 28)} slices lost ${pad(`${a.lost} → ${b.lost}`, 12)} ${(a.ms / 1000).toFixed(1)} → ${(b.ms / 1000).toFixed(1)} s${b.error ? `  (${b.error.slice(0, 80)})` : ''}`);
  }

// ——— tips held and the late game, heat by heat (means over the seeds played on both sides) ———
const avg = (xs) => (xs.length ? Math.round(xs.reduce((n, x) => n + x, 0) / xs.length) : '-');
for (const heat of heats) {
  const rs = rows.filter((r) => r.heat === heat && r.a && r.b);
  if (!rs.length) continue;
  const at = (k, w) => avg(rs.map((r) => r[k].tips?.[w]).filter((x) => x !== undefined));
  const tens = [...new Set(rs.flatMap((r) => [...Object.keys(r.a.tips ?? {}), ...Object.keys(r.b.tips ?? {})]))].map(Number).sort((x, y) => x - y);
  const late = (k) => (rs.reduce((n, r) => n + (r[k].lateLost ?? 0), 0) / rs.length).toFixed(1);
  const lateDeaths = (k) => rs.filter((r) => r[k].outcome === 'dead' && r[k].wave > 70).length;
  console.log(`  ${pad(heat, 9)} tips held ${tens.map((w) => `w${w} ${at('a', w)} → ${at('b', w)}`).join(', ')}; waves 71+: slices lost ${late('a')} → ${late('b')} a run, deaths ${lateDeaths('a')} → ${lateDeaths('b')}`);
}

// ——— the verdict ———
const both = rows.filter((r) => r.a && r.b && r.a.outcome !== 'error' && r.b.outcome !== 'error');
const mean = (xs) => (xs.length ? xs.reduce((n, x) => n + x, 0) / xs.length : 0);
const deaths = (k) => both.filter((r) => r[k].outcome === 'dead').length;
const wv = (k) => mean(both.map((r) => r[k].wave));
const lost = (k) => mean(both.map((r) => r[k].lost));
const changed = both.filter((r) => r.a.outcome !== r.b.outcome || r.a.wave !== r.b.wave || r.a.lost !== r.b.lost).length;
const partial = base.partial || now.partial || both.length < rows.length;
// (stronger or weaker: deaths first, then the wave reached, then slices lost; "borderline" when the shift is a death or
// less and under a slice and a half a run)
const dDeaths = deaths('b') - deaths('a');
const dWave = wv('b') - wv('a');
const dLost = lost('b') - lost('a');
const score = -dDeaths * 3 + dWave - dLost / 4;
let verdict;
if (!both.length) verdict = 'nothing to compare';
else if (!changed) verdict = `no change: all ${both.length} seeds played the same`;
else {
  const dir = score > 0 ? 'stronger' : score < 0 ? 'weaker' : 'mixed';
  const borderline = Math.abs(dDeaths) <= 1 && Math.abs(dLost) < 1.5 && Math.abs(dWave) < 1;
  verdict = `${borderline ? `borderline (${dir}; more seeds to tell)` : dir}: ${changed}/${both.length} seeds changed; deaths ${deaths('a')} → ${deaths('b')}, mean wave ${wv('a').toFixed(1)} → ${wv('b').toFixed(1)}, slices lost ${lost('a').toFixed(1)} → ${lost('b').toFixed(1)} a run`;
}
console.log(`Verdict: ${verdict}${partial ? ' (PARTIAL: not every seed played on both sides)' : ''}.`);
process.exit(partial ? 3 : 0);
