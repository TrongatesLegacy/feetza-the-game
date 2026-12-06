#!/usr/bin/env node
// Peel ranks: measures every peel's ability with the balance sim (in Node) and writes its grade within its role to
// src/data/peelGrades.ts (the table the Peel Locker's badges read; the game never does). The roles are the game's own
// (src/game/peelRanks.ts peelRole).
//
//   nice node scripts/peel-ranks/run.mjs                 measure (resumes where it stopped), score, grade, write
//   nice node scripts/peel-ranks/run.mjs --grade-only    re-grade from scripts/peel-ranks/scores.json (no runs): after
//                                                        a role changes, or a new peel shares a measured ability
//   --seeds N (8)  --workers N (3, at most 3)  --runs <file> (.sim/peel-ranks/runs.jsonl: the measured runs, one a line)
//
// Regenerate after a change that makes a peel stronger or weaker, or adds one (the check fails on a peel with no
// grade). A full measure is 663 abilities × 8 seeds (5,304 runs), about two and a half hours on 3 workers; it resumes
// where it stopped. Don't run it while someone is playing.
//
// How it measures:
// - One run per ability and seed, not per peel: a shiny shares its base's ability (abilityKey), so its grade. A
//   zombified foot's peel (its foot's ability plus Zombie Outbreak) is played as its own: a first measure that scored
//   them as their foot plus a sample's mean difference was dropped, as a zombified peel's score follows its foot's
//   only weakly (r 0.37 over a sample of 15; the outbreak decides most of it) and the sum ran past the top.
// - Each run: a fresh run from wave 1 on Extra Hot, the full bot, to wave TO at most, the same seeds for every
//   ability. The measure is how far it gets: the wave it dies on, then (on the same wave) fewer slices lost.
//   Extra Hot because there most runs die, and early enough that the peel decides it more than the shop's luck does.
//   What was tried and dropped (scripts/peel-ranks/scores.json meta.dropped): a kit start at wave 30 on Hot, scored on
//   slices lost, seconds a wave and tips. There almost nothing dies, and a peel's result on one seed said nothing of
//   its result on the next (each measure's seed-to-seed correlation about 0): the toppings decide those runs.
// - Each run is scored against every other run on its seed, as a percentile (0 the worst, 1 the best); an ability's
//   score is its mean over the seeds. Percentiles, so one lucky or disastrous seed can't swamp the rest.
// - Grades within a role, by rank among its abilities (CUTOFFS): the top 10% S, then A (20%), B (40%), C (20%) and
//   D (the last 10%). EX, above S, is the plan's "the God Peel and the best hero peels": the God Peel always, then
//   the hero peels that score in the top EX_TOP of every ability, best first, EX_COUNT in all. (The very top of the
//   measure is otherwise zombified feet whose outbreak heals, and stomp-guarding peels: they're S.) Besides those,
//   the top of the crust ladder (src/data/peelDefs.ts CRUST_TOP, the 20,000-crust peel) is EX when it scores in the
//   top EX_TOP too, outside EX_COUNT (.claude/plans/crust-peel-ladder.md: the only crust peel at EX).
// - Precision: a grade is good to about one either way. Re-measured, about half the grades would move by one (the
//   stability below), so a letter that moves after a re-measure isn't a balance change by itself.
// - Stability: the seeds are split in two halves and each half graded alone; how often the halves agree is printed
//   and kept in scores.json (meta.stability), with the measure's reliability (how much of a score is the peel and
//   how much the seeds' luck).

import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { getPriority, setPriority, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dirname, '../..');
const SCORES = join(import.meta.dirname, 'scores.json');
const TABLE = join(ROOT, 'src/data/peelGrades.ts');

const argv = process.argv.slice(2);
const arg = (name, def) => {
  const i = argv.indexOf(`--${name}`);
  return i < 0 ? def : argv[i + 1];
};
const gradeOnly = argv.includes('--grade-only');
const SEEDS = Number(arg('seeds', 8));
const WORKERS = Math.max(1, Math.min(3, Number(arg('workers', 3))));
const RUNS = resolve(String(arg('runs', join(ROOT, '.sim/peel-ranks/runs.jsonl'))));

const HEAT = 'extrahot';
const TO = 40;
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
const keys = [...new Set(inputs.map((p) => p.key))];
const measured = keys;

// ——— measure ———
const runKey = (r) => `${r.key}|${r.seed}`;
/** The runs of this setup (an older setup's runs in the same file are left alone). */
const readRuns = () =>
  existsSync(RUNS)
    ? readFileSync(RUNS, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l))
        .filter((r) => r.heat === HEAT && !r.from && r.to === TO)
    : [];

if (!gradeOnly) {
  mkdirSync(dirname(RUNS), { recursive: true });
  const done = new Set(readRuns().map(runKey));
  const jobs = [];
  for (let seed = 1; seed <= SEEDS; seed++) for (const key of measured) if (!done.has(`${key}|${seed}`)) jobs.push({ key, seed });
  // (--limit N: only the first N runs, a trial)
  if (arg('limit')) jobs.splice(Number(arg('limit')));
  console.log(`Peel ranks: ${measured.length} abilities × ${SEEDS} seeds; ${jobs.length} runs to play on ${WORKERS} workers`);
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
        const { key, seed } = jobs[next++];
        const job = { seed, heat: HEAT, peel: key, waves: TO, accuracy: 0.9, dt: 1000 / 60, profile: 'fresh', shop: 'rarity', bot: 'full', lightRate: 2000 };
        let row;
        try {
          const r = await tab.play(job);
          if (r.outcome === 'error') throw new Error(r.error ?? r.outcome);
          const lost = r.waves.reduce((n, w) => n + (w.lost ?? 0), 0);
          const tips = r.waves.reduce((n, w) => n + (w.shop?.earned ?? 0), 0);
          // (a run whose wave never ends, the bot unable to finish it in 10 minutes, counts as far as it got: alive)
          if (r.outcome === 'stalled') console.log(`  ${key} seed ${seed}: stalled at wave ${r.wave} (${String(r.stall?.screen ?? '').split('\n')[0]})`);
          row = { key, seed, heat: HEAT, to: TO, dead: r.outcome === 'dead', ...(r.outcome === 'stalled' ? { stalled: true } : {}), wave: r.wave, lost, tips };
        } catch (e) {
          await tab.load().catch(() => {});
          console.log(`  ${key} seed ${seed}: ERROR ${String(e.message ?? e).split('\n')[0]}`);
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
}

// ——— score ———
/** How far a run got: the wave it reached, then fewer slices lost (a run that reached TO is past every death). */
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

/** Each key's score: its mean percentile (and the mean wave it reached). */
function scoresOf(runs) {
  const pct = percentiles(runs);
  const sums = new Map();
  for (const r of runs) {
    const s = sums.get(r.key) ?? { sum: 0, n: 0, waves: 0 };
    s.sum += pct.get(r);
    s.waves += r.wave;
    s.n++;
    sums.set(r.key, s);
  }
  const m = {};
  for (const [k, s] of sums) m[k] = { score: s.sum / s.n, wave: s.waves / s.n, n: s.n };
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
 *  reliability of a mean over `n` seeds. */
function reliability(runs, n) {
  const by = new Map();
  const pct = percentiles(runs);
  for (const r of runs) by.set(r.key, [...(by.get(r.key) ?? []), pct.get(r)]);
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

let scores;
if (gradeOnly) {
  if (!existsSync(SCORES)) {
    console.error(`No ${SCORES}: measure first.`);
    process.exit(1);
  }
  scores = JSON.parse(readFileSync(SCORES, 'utf8'));
} else {
  const runs = readRuns().filter((r) => r.seed <= SEEDS && measured.includes(r.key));
  const missing = measured.filter((k) => !runs.some((r) => r.key === k));
  if (missing.length) {
    console.error(`Not measured yet (or every run errored): ${missing.length} abilities, ${missing.slice(0, 10).join(', ')}…`);
    process.exit(1);
  }
  const { m } = scoresOf(runs);
  // stability: each half of the seeds graded alone
  const a = grade(scoresOf(runs.filter((r) => r.seed % 2 === 1)).m);
  const b = grade(scoresOf(runs.filter((r) => r.seed % 2 === 0)).m);
  const ks = Object.keys(a).filter((k) => b[k]);
  const same = ks.filter((k) => a[k] === b[k]).length;
  const near = ks.filter((k) => Math.abs(ORDER.indexOf(a[k]) - ORDER.indexOf(b[k])) <= 1).length;
  const stability = { abilities: ks.length, sameGrade: +(same / ks.length).toFixed(3), withinOne: +(near / ks.length).toFixed(3), reliability: reliability(runs, SEEDS) };
  console.log(`Stability (odd seeds against even, each half graded alone): ${Math.round(stability.sameGrade * 100)}% the same grade, ${Math.round(stability.withinOne * 100)}% within one`);
  console.log(`Reliability: ${Math.round(stability.reliability.icc * 100)}% of one run's spread is the ability, ${Math.round(stability.reliability.ofMean * 100)}% of a mean over ${SEEDS} seeds`);
  const round = (x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(4) : v]));
  scores = {
    meta: {
      heat: HEAT,
      to: TO,
      seeds: SEEDS,
      runs: runs.length,
      measure: 'how far a run gets from wave 1: the wave it reaches, then fewer slices lost; each run a percentile of its seed',
      cutoffs: CUTOFFS,
      ex: { count: EX_COUNT, heroesInTop: EX_TOP, always: 'the God Peel', crustTop: 'the top of the crust ladder when in the top heroesInTop, outside the count' },
      stalled: runs.filter((r) => r.stalled).map((r) => `${r.key} seed ${r.seed} (wave ${r.wave})`),
      stability,
      dropped: 'a kit start at wave 30 on Hot to wave 42 (2 seeds, 1,120 runs), scored on slices lost, seconds a wave and tips: seed-to-seed correlation -0.002, -0.018 and 0.080; 27 deaths in 1,120 runs',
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
const head = `// Generated by scripts/peel-ranks/run.mjs: don't edit by hand. Each peel's grade within its role (src/game/peelRanks.ts),
// measured with the balance sim: how far a run gets from wave 1 on ${scores.meta.heat === 'extrahot' ? 'Extra Hot' : scores.meta.heat}, ${scores.meta.seeds} seeds (the script's header says how
// the runs are scored and graded; scripts/peel-ranks/scores.json holds the measures). Each with the role it was graded
// in (a grade is a rank within its role: the check fails if the role has changed since). Good to about one grade either
// way. Display only: the Peel Locker's badges and filters read it, the game never does.
//
// Regenerate after a change that makes a peel stronger or weaker, or a new peel (npm run check fails on a peel with
// no grade): \`nice node scripts/peel-ranks/run.mjs\` measures and writes it (about two and a half hours on 3 workers), and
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
