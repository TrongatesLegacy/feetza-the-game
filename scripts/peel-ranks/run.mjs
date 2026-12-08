#!/usr/bin/env node
// Peel ranks: measures every peel's ability with the balance sim (in Node) and writes its grade within its role to
// src/data/peelGrades.ts (the table the Peel Locker's badges read; the game never does). The roles are the game's own
// (src/game/peelRanks.ts peelRole).
//
//   nice node scripts/peel-ranks/run.mjs                 measure (resumes where it stopped), score, grade, write
//   nice node scripts/peel-ranks/run.mjs --grade-only    re-grade from scripts/peel-ranks/scores.json (no runs): after
//                                                        a role changes, or a new peel shares a measured ability
//   --seeds N (24)  --workers N (3, at most 3)  --runs <file> (.sim/peel-ranks/runs.jsonl: the measured runs, one a line)
//   --remeasure a,b   measure only those abilities (keys, as scores.json lists them) again, on the seeds of the saved
//                     measure (scores.json meta.seeds, unless --seeds), their old runs dropped first; the rest keep theirs
//   --budget <min>    2 by default (scripts/sim/budget.mjs): the measure's real time is estimated first and a measure
//                     over it doesn't start; at the budget it stops cleanly, the runs it finished kept in runs.jsonl
//                     (a measure resumes), nothing scored or graded. --budget 0 for none (a full measure, agreed first).
//
// Regenerate after a change that makes a peel stronger or weaker, or adds one (the check fails on a peel with no
// grade). A full measure is about 700 abilities × 24 seeds × 2 runs (about 33,000 runs), most of a day on 3 workers:
// run it under nice and in the background (nohup) with --budget 0, once agreed; it resumes where it stopped, so a
// stopped measure loses nothing.
// Don't run it while someone is playing.
//
// How it measures:
// - Runs per ability and seed, not per peel: a shiny shares its base's ability (abilityKey), so its grade. A
//   zombified foot's peel (its foot's ability plus Zombie Outbreak) is played as its own: a first measure that scored
//   them as their foot plus a sample's mean difference was dropped, as a zombified peel's score follows its foot's
//   only weakly (r 0.37 over a sample of 15; the outbreak decides most of it) and the sum ran past the top.
// - Two runs on each seed (SETUPS), the full bot, the same seeds for every ability; each measured by how far it gets:
//   the wave it dies on, then (on the same wave) fewer slices lost.
//   - The early run: a fresh run from wave 1 on Extra Hot to wave 40 at most. Extra Hot because there most runs die,
//     and early enough that the peel decides it more than the shop's luck does.
//   - The late run: a kit start (the dev starter kit, sized for the wave) at wave 80 on Extra Hot, to wave 90. The
//     early run alone rewarded early strength (zombie and stomp-guard peels on top, hero and pricey peels low): the
//     late run weighs the peel where the game is long, against the wave 88 boss. About one run in five dies there
//     (most at the boss), the rest are told apart by slices lost; a peel's result on one seed foretells the next
//     (one run's ICC 0.45, against the early run's 0.3), and it agrees with the early run only in part (r 0.41 across
//     abilities): it measures something the early run doesn't. Chosen on a panel of 51 abilities × 4 seeds against
//     a start at 60 to 80 (one run in 14 dies; r 0.73 with the early run, so little new), a start at 80 to 100 (the
//     same deaths and ICC as 80 to 90: no one dies after the boss, so half the time for the same measure) and
//     Inferno from 60 (three runs in five die at the wave 65 boss, two stall; ICC 0.28). scores.json meta.late.
//   What was tried and dropped (scripts/peel-ranks/scores.json meta.dropped): a kit start at wave 30 on Hot, scored on
//   slices lost, seconds a wave and tips. There almost nothing dies, and a peel's result on one seed said nothing of
//   its result on the next (each measure's seed-to-seed correlation about 0): the toppings decide those runs.
// - Each run is scored against every other ability's same run on its seed, as a percentile (0 the worst, 1 the best);
//   the two blended by their weights (half each: meta.blend says why), and an ability's score is the blend's mean over
//   the seeds. Percentiles, so one lucky or disastrous seed can't swamp the rest. A run whose wave never ends (the bot
//   unable to finish it in 10 minutes: stalled) counts as far as it got (ranked as a death on that wave would be); scores.json lists them.
// - Grades within a role, by rank among its abilities (CUTOFFS): the top 10% S, then A (20%), B (40%), C (20%) and
//   D (the last 10%). EX, above S, is the plan's "the God Peel and the best hero peels": the God Peel always, then
//   the hero peels that score in the top EX_TOP of every ability, best first, EX_COUNT in all. (The very top of the
//   measure is otherwise zombified feet whose outbreak heals, and stomp-guarding peels: they're S.) Besides those,
//   the top of the crust ladder (src/data/peelDefs.ts CRUST_TOP, the 20,000-crust peel) is EX when it scores in the
//   top EX_TOP too, outside EX_COUNT (.claude/plans/crust-peel-ladder.md: the only crust peel at EX). And the
//   economy's chase peel (src/game/peelRanks.ts ECONOMY_TOP, the Sole Proprietor's) is EX when it scores top of the
//   economy role, outside EX_COUNT (.claude/plans/peel-strength.md: no economy peel reaches the top EX_TOP of every
//   ability, as their tips buy less survival than a hit does, so it's the top of its role instead).
// - Precision: a grade is good to about one either way. Re-measured, about half the grades would move by one (the
//   stability below), so a letter that moves after a re-measure isn't a balance change by itself.
// - Stability: the seeds are split in two halves and each half graded alone; how often the halves agree is printed
//   and kept in scores.json (meta.stability), with the measure's reliability (how much of a score is the peel and
//   how much the seeds' luck).

import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { getPriority, setPriority, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { budgetMinutes, checkBudget, deadline, estimateSeconds } from '../sim/budget.mjs';

const ROOT = resolve(import.meta.dirname, '../..');
const SCORES = join(import.meta.dirname, 'scores.json');
const TABLE = join(ROOT, 'src/data/peelGrades.ts');

const argv = process.argv.slice(2);
const arg = (name, def) => {
  const i = argv.indexOf(`--${name}`);
  return i < 0 ? def : argv[i + 1];
};
const gradeOnly = argv.includes('--grade-only');
// (--remeasure a,b: those abilities only, on the saved measure's seeds)
const again = new Set(String(arg('remeasure', '')).split(',').filter(Boolean));
const savedSeeds = existsSync(SCORES) ? JSON.parse(readFileSync(SCORES, 'utf8')).meta?.seeds : undefined;
const SEEDS = Number(arg('seeds', again.size && savedSeeds ? savedSeeds : 24));
const WORKERS = Math.max(1, Math.min(3, Number(arg('workers', 3))));
const RUNS = resolve(String(arg('runs', join(ROOT, '.sim/peel-ranks/runs.jsonl'))));

/** The two runs each ability plays on each seed, and the weight of each in its score (the header says why). */
const SETUPS = [
  { run: 'early', heat: 'extrahot', from: 0, to: 40, weight: 0.5 },
  { run: 'late', heat: 'extrahot', from: 80, to: 90, weight: 0.5 },
];
/** How the measure is made, for scores.json (the header says it at length). */
const METHOD =
  'two runs an ability on each seed, the full bot: early, a fresh run from wave 1 on Extra Hot to wave 40; late, a kit start at wave 80 on Extra Hot to wave 90. Each measured by how far it gets (the wave it reaches, then fewer slices lost), as a percentile among every ability\'s same run on that seed; the two percentiles blended by weight, the score the blend\'s mean over the seeds';
/** What earlier measures tried and dropped, kept in scores.json's meta. */
const HISTORY = {
  late: 'chosen on a panel of 51 abilities (meta.shieldCap\'s 48, the Classic, Sunstone Supreme, the God Peel) x 4 seeds, Extra Hot unless said: a kit start at 60 to 80, 7% of runs die (most at the wave 65 boss), one run\'s ICC 0.446, r 0.73 with the early score (little new); at 80 to 100, 18% die (at waves 86-88, the wave 88 boss), ICC 0.454, r 0.41; at 80 to 90, the same deaths, ICC 0.452, r 0.41, 7.1 s a run against 10.7 (kept); Inferno at 60 to 80, 62% die at wave 65 and 2 of 82 stall, ICC 0.278',
  dropped:
    'a kit start at wave 30 on Hot to wave 42 (2 seeds, 1,120 runs), scored on slices lost, seconds a wave and tips: seed-to-seed correlation -0.002, -0.018 and 0.080; 27 deaths in 1,120 runs',
  replaced:
    'the 8-seed early-only measure (5,304 runs; odd and even seeds agreed on the grade 40.3%, within one 86.3%) and its partial re-measures (meta.estimated, crustLadder, shieldCap, themedLeftovers: 32 seeds beside a panel of 48, placed by a fit): this full measure replaces them all',
};
/** The share of a role's abilities in each grade, best first. */
const CUTOFFS = [
  ['S', 0.1],
  ['A', 0.2],
  ['B', 0.4],
  ['C', 0.2],
  ['D', 0.1],
];
const EX_COUNT = 5;
const EX_TOP = 0.05;
const EX_HEROES = 'hero';
const ORDER = ['EX', 'S', 'A', 'B', 'C', 'D'];

// heavy work for the machine's cores: under nice, as the rest of the machine comes first
try {
  if (getPriority() < 10) setPriority(10);
} catch {
  /* not allowed: as it is */
}

// ——— the peels, their ability keys and roles (the game's own code, bundled for Node) ———
const { bundleCore } = await import('../core-node/bundle.mjs');
const tmp = mkdtempSync(join(tmpdir(), 'feetza-peel-ranks-'));
let inputs;
try {
  const file = await bundleCore('src/game/peelRanks.ts', tmp);
  inputs = (await import(pathToFileURL(file).href)).rankInputs();
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
const noRole = inputs.filter((p) => !p.role);
if (noRole.length) {
  console.error(`No role for: ${noRole.map((p) => p.id).join(', ')} (src/game/peelRanks.ts)`);
  process.exit(1);
}
const roleOf = Object.fromEntries(inputs.map((p) => [p.key, p.role]));
const groupOf = Object.fromEntries(inputs.map((p) => [p.key, p.group]));
const crustTop = new Set(inputs.filter((p) => p.crustTop).map((p) => p.key));
const economyTop = new Set(inputs.filter((p) => p.economyTop).map((p) => p.key));
const keys = [...new Set(inputs.map((p) => p.key))];
const measured = keys;

// ——— measure ———
/** A setup's runs in the file (an older setup's runs in the same file are left alone; the early rows written before
 *  the late run was added carry no `run` or `from`). */
const ofSetup = (r, u) => r.heat === u.heat && (r.from ?? 0) === u.from && r.to === u.to;
const readRuns = (u) => [
  ...(
  existsSync(RUNS)
    ? readFileSync(RUNS, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l))
        .filter((r) => ofSetup(r, u))
        // (one row a key and seed: a row written twice, by two measures at once or a hand edit, keeps its last)
        .reduce((by, r) => by.set(`${r.key}|${r.seed}`, r), new Map())
    : new Map()
  ).values(),
];

if (!gradeOnly) {
  mkdirSync(dirname(RUNS), { recursive: true });
  // (--remeasure a,b: only those abilities, their runs dropped first, after their numbers change; a resumed measure
  // otherwise keeps the old runs of a peel that's since got stronger or weaker)
  const unknown = [...again].filter((k) => !keys.includes(k));
  if (unknown.length) {
    console.error(`--remeasure: no ability ${unknown.join(', ')} (keys as scores.json lists them: a shiny is measured as its base)`);
    process.exit(1);
  }
  const done = new Set(SETUPS.flatMap((u) => readRuns(u).filter((r) => !again.has(r.key)).map((r) => `${u.run}|${r.key}|${r.seed}`)));
  // (seed by seed, both runs of an ability together: a measure stopped part way has whole seeds to look at)
  const jobs = [];
  for (let seed = 1; seed <= SEEDS; seed++)
    for (const key of again.size ? [...again] : measured) for (const u of SETUPS) if (!done.has(`${u.run}|${key}|${seed}`)) jobs.push({ key, seed, u });
  // (--limit N: only the first N runs, a trial)
  if (arg('limit')) jobs.splice(Number(arg('limit')));
  const trial = arg('limit') !== undefined;
  console.log(`Peel ranks: ${again.size ? `${again.size} of ` : ''}${measured.length} abilities × ${SEEDS} seeds × ${SETUPS.length} runs; ${jobs.length} runs to play on ${WORKERS} workers`);
  // the budget, before a run is dropped or played
  // (a run is costed to the mean wave the saved runs of its setup reached: most early runs die long before wave 40)
  const budget = budgetMinutes(argv);
  const reach = Object.fromEntries(
    SETUPS.map((u) => {
      const rs = readRuns(u);
      return [u.run, rs.length ? Math.round(rs.reduce((n, r) => n + r.wave, 0) / rs.length) : u.to];
    }),
  );
  const est = estimateSeconds(
    jobs.map(({ u }) => ({ heat: u.heat, from: u.from, waves: reach[u.run] })),
    WORKERS,
  );
  if (!checkBudget({ what: `Estimate for ${jobs.length} runs`, seconds: est, minutes: budget, shrink: '--remeasure only the abilities that changed, fewer --seeds, or --limit N for a trial' })) process.exit(2);
  if (again.size && existsSync(RUNS)) {
    const kept = readFileSync(RUNS, 'utf8').split('\n').filter((l) => l && !again.has(JSON.parse(l).key));
    writeFileSync(RUNS, kept.map((l) => l + '\n').join(''));
  }
  const stopAt = deadline(budget);
  let partial = false;
  const { NodeTab, bundleSim } = await import('../sim/node.mjs');
  const simDir = mkdtempSync(join(tmpdir(), 'feetza-peel-ranks-sim-'));
  const tabs = [];
  try {
    const simFile = await bundleSim(simDir);
    let next = 0;
    let played = 0;
    const t0 = Date.now();
    const worker = async () => {
      const tab = new NodeTab(simFile);
      tabs.push(tab);
      await tab.open();
      while (next < jobs.length) {
        if (stopAt.over()) {
          partial = true;
          return;
        }
        const { key, seed, u } = jobs[next++];
        const job = { seed, heat: u.heat, peel: key, waves: u.to, ...(u.from ? { from: u.from } : {}), accuracy: 0.9, dt: 1000 / 60, profile: 'fresh', shop: 'rarity', bot: 'full', lightRate: 2000 };
        let row;
        try {
          const r = await stopAt.race(tab.play(job));
          // (at the budget the run in hand is abandoned, its worker closed)
          if (r === undefined) {
            partial = true;
            await tab.close().catch(() => {});
            return;
          }
          if (r.outcome === 'error') throw new Error(r.error ?? r.outcome);
          const lost = r.waves.reduce((n, w) => n + (w.lost ?? 0), 0);
          const tips = r.waves.reduce((n, w) => n + (w.shop?.earned ?? 0), 0);
          // (a run whose wave never ends, the bot unable to finish it in 10 minutes, counts as far as it got, ranked as a death on that wave would be)
          if (r.outcome === 'stalled') console.log(`  ${key} seed ${seed} (${u.run}): stalled at wave ${r.wave} (${String(r.stall?.screen ?? '').split('\n')[0]})`);
          row = { key, seed, run: u.run, heat: u.heat, ...(u.from ? { from: u.from } : {}), to: u.to, dead: r.outcome === 'dead', ...(r.outcome === 'stalled' ? { stalled: true } : {}), wave: r.wave, lost, tips };
        } catch (e) {
          await tab.load().catch(() => {});
          console.log(`  ${key} seed ${seed} (${u.run}): ERROR ${String(e.message ?? e).split('\n')[0]}`);
          continue;
        }
        appendFileSync(RUNS, JSON.stringify(row) + '\n');
        played++;
        if (played % 100 === 0 || played === jobs.length) {
          const per = (Date.now() - t0) / played;
          console.log(`  ${played}/${jobs.length} runs, about ${Math.round(((jobs.length - played) * per) / 60_000)} min to go`);
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(WORKERS, jobs.length) }, worker));
  } finally {
    for (const t of tabs) await t.close().catch(() => {});
    rmSync(simDir, { recursive: true, force: true });
  }
  if (partial) {
    console.log(`PARTIAL: stopped at the ${budget} min budget; the runs it finished are in ${RUNS} (run it again to resume). Nothing scored or graded.`);
    process.exit(3);
  }
  if (trial) {
    console.log('A --limit trial: measured only, the scores and grades are left as they were.');
    process.exit(0);
  }
}

// ——— score ———
/** How far a run got: the wave it reached, then fewer slices lost (a run that reached its last wave is past every death). */
const progress = (r) => r.wave * 1000 - Math.min(999, r.lost);

/** Each run's percentile among its seed's runs (0 the worst, 1 the best; ties share the middle of their places). */
function percentiles(runs) {
  const bySeed = new Map();
  for (const r of runs) bySeed.set(r.seed, [...(bySeed.get(r.seed) ?? []), r]);
  const out = new Map();
  for (const list of bySeed.values()) {
    const vals = list.map(progress).sort((a, b) => a - b);
    for (const r of list) {
      const v = progress(r);
      let lo = 0;
      while (lo < vals.length && vals[lo] < v) lo++;
      let hi = lo;
      while (hi < vals.length && vals[hi] === v) hi++;
      out.set(r, vals.length > 1 ? (lo + (hi - lo - 1) / 2) / (vals.length - 1) : 0.5);
    }
  }
  return out;
}

/** One row per ability and seed with both its runs: each run's percentile among its setup's runs on that seed, and
 *  the two blended by the setups' weights (an ability and seed missing a run, one that errored, is left out). */
function rowsOf(runsBy) {
  const pct = SETUPS.map((u) => percentiles(runsBy[u.run]));
  const at = SETUPS.map((u) => new Map(runsBy[u.run].map((r) => [`${r.key}|${r.seed}`, r])));
  const rows = [];
  for (const [id, first] of at[0]) {
    const rs = at.map((m) => m.get(id));
    if (rs.some((r) => !r)) continue;
    const p = rs.map((r, i) => pct[i].get(r));
    rows.push({ key: first.key, seed: first.seed, value: p.reduce((n, x, i) => n + x * SETUPS[i].weight, 0), p, waves: rs.map((r) => r.wave) });
  }
  return rows;
}

/** Each key's score: its blended percentile's mean over the seeds, with each run's own (and the mean wave each
 *  reached). */
function scoresOf(rows) {
  const sums = new Map();
  for (const r of rows) {
    const s = sums.get(r.key) ?? { sum: 0, n: 0, p: SETUPS.map(() => 0), waves: SETUPS.map(() => 0) };
    s.sum += r.value;
    r.p.forEach((x, i) => (s.p[i] += x));
    r.waves.forEach((x, i) => (s.waves[i] += x));
    s.n++;
    sums.set(r.key, s);
  }
  const m = {};
  for (const [k, s] of sums) {
    m[k] = { score: s.sum / s.n };
    SETUPS.forEach((u, i) => {
      m[k][u.run] = s.p[i] / s.n;
      m[k][`${u.run}Wave`] = s.waves[i] / s.n;
    });
    m[k].n = s.n;
  }
  return { m };
}

/** Grades by key: EX for the very top, then S…D by rank within each role. */
function grade(m) {
  const g = {};
  const byScore = (a, b) => m[b].score - m[a].score || (a < b ? -1 : 1);
  const all = Object.keys(m).sort(byScore);
  const top = all.slice(0, Math.ceil(all.length * EX_TOP));
  const ex = [...all.filter((x) => groupOf[x] === 'god'), ...top.filter((x) => groupOf[x] === EX_HEROES)].slice(0, EX_COUNT);
  for (const k of ex) g[k] = 'EX';
  for (const k of top) if (crustTop.has(k)) g[k] = 'EX';
  // (the economy's chase peel: EX when it scores top of the economy role)
  const econ = Object.keys(m)
    .filter((k) => roleOf[k] === 'economy')
    .sort(byScore);
  if (economyTop.has(econ[0])) g[econ[0]] = 'EX';
  for (const role of new Set(Object.values(roleOf))) {
    const list = Object.keys(m)
      .filter((k) => roleOf[k] === role)
      .sort(byScore);
    // (an EX keeps its place in the count, so a role's S stays its top tenth)
    list.forEach((k, i) => {
      if (g[k]) return;
      let acc = 0;
      for (const [name, share] of CUTOFFS) {
        acc += share;
        if (i < Math.round(acc * list.length) || name === 'D') {
          g[k] = name;
          break;
        }
      }
    });
  }
  return g;
}

/** Of a measure's spread across abilities, the share that's the ability and not the seed (one-way ICC), and so the
 *  reliability of a mean over `n` seeds. `value` reads a row's measure (the blend, or one run's percentile). */
function reliability(rows, n, value = (r) => r.value) {
  const by = new Map();
  for (const r of rows) by.set(r.key, [...(by.get(r.key) ?? []), value(r)]);
  const groups = [...by.values()].filter((v) => v.length === n);
  const all = groups.flat();
  const gm = all.reduce((a, b) => a + b, 0) / all.length;
  let ssb = 0;
  let ssw = 0;
  for (const v of groups) {
    const mean = v.reduce((a, b) => a + b, 0) / v.length;
    ssb += v.length * (mean - gm) ** 2;
    for (const x of v) ssw += (x - mean) ** 2;
  }
  const msb = ssb / (groups.length - 1);
  const msw = ssw / (all.length - groups.length);
  const icc = (msb - msw) / (msb + (n - 1) * msw);
  return { icc: +icc.toFixed(3), ofMean: +((n * icc) / (1 + (n - 1) * icc)).toFixed(3) };
}

/** Pearson's r. */
function corr(x, y) {
  const n = x.length;
  const mx = x.reduce((a, b) => a + b, 0) / n;
  const my = y.reduce((a, b) => a + b, 0) / n;
  let sxy = 0;
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sx += (x[i] - mx) ** 2;
    sy += (y[i] - my) ** 2;
  }
  return sxy / Math.sqrt(sx * sy);
}

let scores;
if (gradeOnly) {
  if (!existsSync(SCORES)) {
    console.error(`No ${SCORES}: measure first.`);
    process.exit(1);
  }
  scores = JSON.parse(readFileSync(SCORES, 'utf8'));
  const same = Array.isArray(scores.meta?.runs) && scores.meta.runs.length === SETUPS.length && SETUPS.every((u, i) => ofSetup(scores.meta.runs[i], u));
  if (!same) {
    console.error(`${SCORES} is from an older measure (other runs): re-measure (run without --grade-only).`);
    process.exit(1);
  }
} else {
  const runsBy = Object.fromEntries(SETUPS.map((u) => [u.run, readRuns(u).filter((r) => r.seed <= SEEDS && measured.includes(r.key))]));
  const rows = rowsOf(runsBy);
  // every ability on every seed 1..SEEDS, both runs: a part-played seed would rank its abilities among only those that
  // reached it, and an ability short of seeds would average fewer (a stopped measure, a --limit trial, an errored run)
  const have = new Set(SETUPS.flatMap((u) => runsBy[u.run].map((r) => `${u.run}|${r.key}|${r.seed}`)));
  const missing = measured.filter((k) => SETUPS.some((u) => Array.from({ length: SEEDS }, (_, i) => i + 1).some((sd) => !have.has(`${u.run}|${k}|${sd}`))));
  if (missing.length) {
    console.error(`Not measured on every seed 1-${SEEDS} (stopped part way, a trial, or a run errored): ${missing.length} abilities, ${missing.slice(0, 10).join(', ')}…; finish the measure, or pass --seeds with the seeds every ability has.`);
    process.exit(1);
  }
  const { m } = scoresOf(rows);
  // stability: each half of the seeds graded alone
  const a = grade(scoresOf(rows.filter((r) => r.seed % 2 === 1)).m);
  const b = grade(scoresOf(rows.filter((r) => r.seed % 2 === 0)).m);
  const ks = Object.keys(a).filter((k) => b[k]);
  const same = ks.filter((k) => a[k] === b[k]).length;
  const near = ks.filter((k) => Math.abs(ORDER.indexOf(a[k]) - ORDER.indexOf(b[k])) <= 1).length;
  const stability = {
    abilities: ks.length,
    sameGrade: +(same / ks.length).toFixed(3),
    withinOne: +(near / ks.length).toFixed(3),
    reliability: reliability(rows, SEEDS),
    ...Object.fromEntries(SETUPS.map((u, i) => [`${u.run}Reliability`, reliability(rows, SEEDS, (r) => r.p[i])])),
    earlyLateR: +corr(Object.values(m).map((x) => x[SETUPS[0].run]), Object.values(m).map((x) => x[SETUPS[1].run])).toFixed(3),
  };
  console.log(`Stability (odd seeds against even, each half graded alone): ${Math.round(stability.sameGrade * 100)}% the same grade, ${Math.round(stability.withinOne * 100)}% within one`);
  console.log(`Reliability: ${Math.round(stability.reliability.icc * 100)}% of one seed's spread is the ability, ${Math.round(stability.reliability.ofMean * 100)}% of a mean over ${SEEDS} seeds`);
  for (const u of SETUPS) {
    const r = stability[`${u.run}Reliability`];
    console.log(`  the ${u.run} run alone: ${Math.round(r.icc * 100)}%, ${Math.round(r.ofMean * 100)}%`);
  }
  console.log(`The early and late scores' correlation across abilities: r ${stability.earlyLateR}`);
  const round = (x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(4) : v]));
  const all = SETUPS.flatMap((u) => runsBy[u.run].map((r) => ({ ...r, run: u.run })));
  scores = {
    meta: {
      runs: SETUPS.map(({ run, heat, from, to, weight }) => ({ run, heat, from, to, weight, played: runsBy[run].length })),
      seeds: SEEDS,
      measure: METHOD,
      cutoffs: CUTOFFS,
      ex: { count: EX_COUNT, heroesInTop: EX_TOP, always: 'the God Peel', crustTop: 'the top of the crust ladder when in the top heroesInTop, outside the count', economyTop: 'the economy chase peel (the Sole Proprietor) when it scores top of the economy role, outside the count' },
      stalled: all.filter((r) => r.stalled).map((r) => `${r.key} seed ${r.seed} (${r.run}, wave ${r.wave})`),
      stability,
      ...HISTORY,
    },
    abilities: Object.fromEntries(
      Object.keys(m)
        .sort()
        .map((k) => [k, round(m[k])]),
    ),
  };
  writeFileSync(SCORES, JSON.stringify(scores, null, 1) + '\n');
  console.log(`Wrote ${SCORES}`);
}

// ——— grade and write the table ———
const m = scores.abilities;
const unmeasured = keys.filter((k) => !m[k]);
if (unmeasured.length) {
  console.error(`No measure for ${unmeasured.join(', ')}: measure them (run without --grade-only).`);
  process.exit(1);
}
const g = grade(m);
const lines = inputs.map((p) => `  '${p.id}': ['${g[p.key]}', '${p.role}'],`);
const heatName = { mild: 'Mild', regular: 'Regular', hot: 'Hot', extrahot: 'Extra Hot', inferno: 'Inferno' };
const runsText = scores.meta.runs
  .map((u) => `${u.from ? `a kit start at wave ${u.from}` : 'a run from wave 1'} on ${heatName[u.heat] ?? u.heat} to wave ${u.to}`)
  .join(' and ');
const head = `// Generated by scripts/peel-ranks/run.mjs: don't edit by hand. Each peel's grade within its role (src/game/peelRanks.ts),
// measured with the balance sim: how far ${runsText} get, blended, ${scores.meta.seeds} seeds (the script's header says how
// the runs are scored and graded; scripts/peel-ranks/scores.json holds the measures). Each with the role it was graded
// in (a grade is a rank within its role: the check fails if the role has changed since). Good to about one grade either
// way. Display only: the Peel Locker's badges and filters read it, the game never does.
//
// Regenerate after a change that makes a peel stronger or weaker, or a new peel (npm run check fails on a peel with
// no grade): \`nice node scripts/peel-ranks/run.mjs\` measures and writes it (most of a day on 3 workers; it resumes), and
// \`node scripts/peel-ranks/run.mjs --grade-only\` re-grades from scores.json (a changed role, a new peel sharing a
// measured ability).
`;
writeFileSync(
  TABLE,
  `${head}\nexport type PeelGrade = 'EX' | 'S' | 'A' | 'B' | 'C' | 'D';\nexport type GradedRole = 'attack' | 'defence' | 'control' | 'economy';\n\n/** By peel: its grade, and the role it was graded within. */\nexport const PEEL_GRADES: Record<string, readonly [PeelGrade, GradedRole]> = {\n${lines.join('\n')}\n};\n`,
);
console.log(`Wrote ${TABLE}`);

// ——— the distribution, per role ———
const dist = {};
for (const p of inputs) {
  dist[p.role] ??= Object.fromEntries(ORDER.map((k) => [k, 0]));
  dist[p.role][g[p.key]]++;
}
for (const [role, d] of Object.entries(dist))
  console.log(
    `${role}: ${Object.entries(d)
      .map(([k, n]) => `${k} ${n}`)
      .join(', ')} (peels)`,
  );
console.log(`EX: ${Object.keys(g).filter((k) => g[k] === 'EX').join(', ')}`);
