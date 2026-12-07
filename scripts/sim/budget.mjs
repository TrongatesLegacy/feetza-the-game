// The sims' time budget (npm run sim, sim:bench, scripts/peel-ranks): a job's real time estimated before it starts, a
// job over its budget refused before it starts, and a deadline that stops it cleanly with what finished.
//
//   --budget <minutes>   2 by default; --budget 0 for none (sim:repeat and sim:parity pass it: their sets are fixed)
//
// The estimate: each run's waves (from its --from, or 1, to its last) at a cost a wave by heat and depth, measured once
// on this machine (Tron's, 2026-12-07, Node sim, 3 workers, classic peel, the full bot), plus a cost a run and a cost
// to start, the runs shared between the workers. It assumes every run lives to its last wave, so a table where most
// runs die early finishes well inside it; a hero or god peel, a casual or idle bot, or a busy machine can take longer.
//
// Measured (one run's real time ÷ waves played): Mild waves 1-10 0.14 s a wave, Regular 0.18, Extra Hot 0.31; a kit
// start at 36 to 42 Extra Hot 0.45-1.2 (a boss wave), at 40 to 45 Mild 0.28, Hot 0.73; at 80 to 85 Mild 0.30, Hot 0.36-0.87,
// Inferno 0.78; at 80 to 90 Extra Hot 0.65 (the peel ranks' late run). So a wave costs about
// 0.14 s at wave 1 rising to 0.29 s by wave 40 (then flat), times the heat's factor below.

/** Real seconds a wave, one worker, Mild: at wave 1 and from wave 40 on (linear between). */
const WAVE_S_FIRST = 0.14;
const WAVE_S_DEEP = 0.29;
const DEEP_FROM = 40;
/** The heat's factor on a wave's cost. */
const HEAT_FACTOR = { mild: 1, regular: 1.3, hot: 2.6, extrahot: 3, inferno: 3.2 };
/** Real seconds a run costs besides its waves (a fresh copy of the core, the kit or the start). */
const RUN_S = 0.3;
/** Real seconds to start (bundling the core, the workers' first imports). */
const START_S = 3;
/** The Chrome sim (--chrome) against the Node sim: about 10 times slower (sim:parity's halves). */
const CHROME_FACTOR = 10;

/** The real seconds one run takes on one worker (a job as run.mjs builds one: heat, from, waves). */
export function runSeconds(job) {
  const first = Math.max(1, Number(job.from) || 1);
  const last = Math.max(first, Number(job.waves) || first);
  const f = HEAT_FACTOR[job.heat] ?? 2.8;
  let s = RUN_S;
  for (let w = first; w <= last; w++) s += f * (WAVE_S_FIRST + (WAVE_S_DEEP - WAVE_S_FIRST) * (Math.min(w, DEEP_FROM) - 1) / (DEEP_FROM - 1));
  return s;
}

/** The whole job's real seconds on `workers` workers (`chrome`: the Chrome sim). */
export function estimateSeconds(jobs, workers, chrome = false) {
  const sum = jobs.reduce((n, j) => n + runSeconds(j), 0);
  return (START_S + sum / Math.max(1, Math.min(workers, jobs.length || 1))) * (chrome ? CHROME_FACTOR : 1);
}

/** --budget from the argv (minutes; 2 by default; 0 or "off" for none: Infinity). */
export function budgetMinutes(argv, def = 2) {
  const i = argv.indexOf('--budget');
  if (i < 0) return def;
  const v = argv[i + 1];
  if (v === 'off' || v === 'none' || Number(v) === 0) return Infinity;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) throw new Error(`--budget takes minutes (got ${v})`);
  return n;
}

export const fmtMin = (s) => (s < 60 ? `${Math.round(s)} s` : `${(s / 60).toFixed(1)} min`);

/** Print the estimate; over the budget, print how to shrink the job and return false (the caller exits). `shrink` is
 *  the caller's own advice (the options that make it smaller). */
export function checkBudget({ what, seconds, minutes, shrink }) {
  if (minutes === Infinity) {
    console.log(`${what}: about ${fmtMin(seconds)} (no budget).`);
    return true;
  }
  if (seconds <= minutes * 60) {
    console.log(`${what}: about ${fmtMin(seconds)}, inside the ${minutes} min budget.`);
    return true;
  }
  console.error(`${what}: about ${fmtMin(seconds)}, over the ${minutes} min budget, so it won't start.`);
  console.error(`  Shrink it (${shrink}), or pass --budget ${Math.ceil((seconds * 1.1) / 60)} if a longer job is agreed (the rule: 2 min a command, 10 min an item; more needs Tron's OK).`);
  return false;
}

/** A deadline `minutes` from now: `left()` the ms left (Infinity with no budget), `over()` true once past it, and
 *  `race(p)` p or, at the deadline, `undefined` (the run it waited on is abandoned). */
export function deadline(minutes) {
  const end = minutes === Infinity ? Infinity : Date.now() + minutes * 60_000;
  let timer = null;
  const hit = end === Infinity ? new Promise(() => {}) : new Promise((r) => (timer = setTimeout(r, end - Date.now())));
  if (timer?.unref) timer.unref();
  return {
    end,
    left: () => end - Date.now(),
    over: () => Date.now() >= end,
    race: (p) => Promise.race([p, hit.then(() => undefined)]),
  };
}
