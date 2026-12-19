#!/usr/bin/env node
// The balance simulator's runner: plays many seeded runs of the real game at full CPU speed and writes a report.
//
//   npm run sim -- --heat regular,hot --runs 20 --waves 100
//   npm run sim -- --heat mild --runs 10 --waves 30 --peel classic,hero:zeus --workers 4
//   npm run sim -- --check          (same seed twice: are runs reproducible? every field; exit 1 if not)
//   npm run sim:repeat              (a small fixed set, each run twice: scripts/sim/repeat.mjs)
//   npm run sim -- --heat mild --from 60 --waves 90 --shop auto --bot idle,light,full
//                   (momentum: toppings alone, a lazy player, a busy one; the report splits smack and automatic damage)
//   npm run sim -- --heat mild --bot idle --momentum floor=0.1,drain=4,grace=2,smackGain=0.6   (try other numbers)
//
//   npm run sim -- --heat mild --runs 2 --waves 15 --lineup meteorite,discodiner --enhance
//                   (every run starts with that table, enhanced: a perk family before and after a refactor)
//
// The runs play in Node (scripts/sim/node.mjs: the core with no view, the sim's bot, on worker threads, under nice;
// --workers defaults to 3). A seed plays the same run in Node as in the browser (npm run sim:parity checks it, in
// npm run check). An option the Node sim can't play as the Chrome sim plays it is refused, naming it.
//
// --chrome plays them in the real game in a browser instead (the parity check's other half, and for anything only the
// page shows): the same options, results.json and report. It starts its own Vite dev server and a headless Chrome
// (muted, its own throwaway profile, so the game's save in your browser is never touched; its binary: CHROME or
// --chrome-bin), opens one window per worker and hands each runs to play with F.sim.run (src/devSim.ts).
//
//   npm run sim -- --chrome --heat mild,regular --runs 20 --waves 15
//
// Results land in .sim/<date-time>-<pid>/results.json and report.html (see report.mjs).
//
// Budget (scripts/sim/budget.mjs): --budget <minutes>, 2 by default. The job's real time is estimated up front and
// printed; over the budget it doesn't start and says how to shrink it. At the budget it stops cleanly: the runs that
// finished are kept, reported and marked partial (exit 3). --budget 0 for none (sim:repeat and sim:parity). In Node a
// run is stopped after 60 s of real time (--run-cap <s> for another), logged as an error with its seed, and the job
// carries on.
//
// Repeatable: the same seeds give the same runs, every field, whatever unrelated code changes, and whichever tab or
// how many workers play them. Each worker has a
// window of its own (a background tab gets no animation frames and never finished booting); under ?sim the game draws
// art only when it's first wanted, never in idle time, keeps no art cache, keeps its save in memory (never the
// browser's storage, which the tabs share), and draws with the canvas renderer (WebGL contexts ran out part way
// through a table); the sim pins Phaser's frame figures (game.loop.delta…) to its own step and starts the page's
// clocks at the same numbers every run. --cache-dir (or SIM_CACHE_DIR) gives Vite a cache of its own when several
// checkouts share node_modules.

import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, getPriority, setPriority, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer as netServer } from 'node:net';
import { pathToFileURL } from 'node:url';
import { writeReport } from './report.mjs';
import { budgetMinutes, checkBudget, deadline, estimateSeconds, fmtMin } from './budget.mjs';

const ROOT = resolve(import.meta.dirname, '../..');

// ——— options ———
const argv = process.argv.slice(2);
const arg = (name, def) => {
  const i = argv.indexOf(`--${name}`);
  if (i < 0) return def;
  const v = argv[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
};
const list = (v) => String(v).split(',').map((s) => s.trim()).filter(Boolean);
const check = !!arg('check', false);
// the runs in Node (scripts/sim/node.mjs), or with --chrome in the browser (--node: Node, as by default)
const nodeMode = !argv.includes('--chrome');
const heats = list(arg('heat', 'regular'));
const peels = list(arg('peel', 'classic'));
const runs = Number(arg('runs', check ? 3 : 10));
const waves = Number(arg('waves', 30));
const cores = availableParallelism();
// (Node: 3 workers by default, light on the machine and as fast on a short table: each new worker warms up its JIT)
const workers = nodeMode ? Math.max(1, Math.min(cores, Number(arg('workers', 3)))) : Math.max(1, Math.min(6, Number(arg('workers', 3))));
const seedBase = Number(arg('seed', 1));
const accuracy = Number(arg('accuracy', 0.9));
const dt = Number(arg('dt', 1000 / 60));
const profile = String(arg('profile', 'fresh'));
const chrome = String(arg('chrome-bin', process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'));
const quiet = !!arg('quiet', false);
const trace = Number(arg('trace', 0));
const idleFrom = Number(arg('idle-from', 0));
const shopMode = String(arg('shop', 'rarity'));
// Vite's dependency cache (default: node_modules/.vite); give a separate one when several checkouts share node_modules
const cacheDir = arg('cache-dir', process.env.SIM_CACHE_DIR ?? '');
// how the bot plays (src/core/bot.ts SimOpts.bot): full, casual (a relaxed player: a smack every 450 ms, 3 in 4
// landing), light (a smack every --light-rate ms) or idle (never smacks)
const bots = list(arg('bot', 'full'));
const lightRate = Number(arg('light-rate', 2000));
// momentum overrides: floor=…,drain=…,grace=… for the heat (its momentum effects, src/data/heatEffects.ts tuneHeat),
// smackGain=…,slamGain=… shared (MOMENTUM, src/data/difficulty.ts)
const momentum = Object.fromEntries(
  list(arg('momentum', ''))
    .map((kv) => kv.split('='))
    .filter(([k, v]) => k && v !== undefined && Number.isFinite(Number(v)))
    .map(([k, v]) => [k, Number(v)]),
);
// start each run at this wave (from the shop, with a starter kit sized for it) instead of wave 1
const from = Number(arg('from', 0));
// dev: the starting table (--lineup id,id,id), all enhanced with --enhance
const lineup = list(arg('lineup', ''));
const enhance = argv.includes('--enhance');
// dev: toppings owned from the start (--toppings id:lvl,id:lvl; a one-use topping is armed)
const toppings = Object.fromEntries(list(arg('toppings', '')).map((kv) => kv.split(':')).map(([k, v]) => [k, Number(v ?? 1)]));
// the Pizzeria's levels on a fresh save (--meta id:lvl,id:lvl: weighing a meta upgrade) and Golden Crusts banked as
// the run starts (--crusts N: the Golden Menu's purse)
const metaLevels = Object.fromEntries(list(arg('meta', '')).map((kv) => kv.split(':')).map(([k, v]) => [k, Number(v ?? 1)]));
const crusts = Number(arg('crusts', 0));
// a fresh page for every run (slower to start, but nothing from an earlier run can carry over)
const freshEvery = argv.includes('--reuse') ? 8 : 1;

if (argv.includes('--help')) {
  console.log(`npm run sim -- [--heat mild,regular,hot,extrahot,inferno] [--runs N] [--waves N] [--peel id,id]
                 [--chrome] [--chrome-bin path] [--workers N] [--seed N] [--accuracy 0..1] [--dt ms] [--profile fresh|veteran] [--check]
                 [--from wave] [--shop rarity|auto] [--idle-from wave] [--bot full,casual,light,idle] [--light-rate ms]
                 [--meta id:lvl,id:lvl] [--crusts N]
                 [--jobs file.json] [--out dir] [--budget minutes (2; 0 none)] [--run-cap seconds (60)]
                 [--momentum floor=0.15,drain=6,grace=2.5,smackGain=0.6,slamGain=1]`);
  process.exit(0);
}

// every heat × peel × seed (with --check, each seed twice: the repeats after the first pass, in reverse order, so a
// seed's second run comes at another moment, usually on the other tab, after other runs)
const jobs = [];
for (const heat of heats)
  for (const peel of peels)
    for (const bot of bots)
      for (let i = 0; i < runs; i++) {
        const job = { seed: seedBase + i, heat, peel, waves, accuracy, dt, profile, ...(trace ? { trace } : {}), ...(idleFrom ? { idleFrom } : {}), ...(from ? { from } : {}), ...(lineup.length ? { lineup } : {}), ...(enhance ? { enhance } : {}), ...(Object.keys(toppings).length ? { toppings } : {}), ...(Object.keys(metaLevels).length ? { meta: metaLevels } : {}), ...(crusts ? { crusts } : {}), shop: shopMode, bot, lightRate, ...(Object.keys(momentum).length ? { momentum } : {}) };
        jobs.push(job);
      }
// (--jobs <file>: a fixed list of runs instead, each a job as above with the defaults filled in: sim:parity's)
const jobsFile = arg('jobs', '');
if (jobsFile) jobs.splice(0, jobs.length, ...JSON.parse(readFileSync(resolve(String(jobsFile)), 'utf8')));
if (check) jobs.push(...jobs.map((j) => ({ ...j, repeat: true })).reverse());

// ——— the budget: refused before anything starts when the estimate is over it ———
const budget = budgetMinutes(argv);
const runCapMs = Number(arg('run-cap', 60)) * 1000;
{
  const seconds = estimateSeconds(jobs, Math.min(workers, jobs.length), !nodeMode);
  const fits = Math.max(1, Math.floor(runs * Math.min(1, (budget * 60) / seconds)));
  const shrink = jobsFile ? 'fewer jobs in the --jobs file' : `--runs ${fits}${runs > fits ? '' : ' or fewer'}, fewer --waves or heats, a later --from`;
  if (!checkBudget({ what: `Estimate for ${jobs.length} runs on ${Math.min(workers, jobs.length)} ${nodeMode ? 'Node workers' : 'tabs'}${nodeMode ? '' : ' (Chrome: a rough 10× the Node sim)'}`, seconds, minutes: budget, shrink })) process.exit(2);
}
const stopAt = deadline(budget);
let stopped = 0;

/** A port range from the environment (FEETZA_VITE_PORTS=5800-5899, FEETZA_CDP_PORTS=9850-9950: two checkouts at once
 * keep apart), else the machine's default. */
const envRange = (k, lo, hi) => {
  const v = process.env[k];
  if (!v) return [lo, hi];
  const m = /^(\d+)-(\d+)$/.exec(v);
  if (m && Number(m[1]) <= Number(m[2])) return [Number(m[1]), Number(m[2])];
  console.warn(`${k}=${v} isn't a range lo-hi: using ${lo}-${hi}`);
  return [lo, hi];
};
/** A free port in [lo, hi] (the machine's ranges for the sim's Vite and Chrome; never one in `skip`), or any free one. */
const freePort = async (lo, hi, skip = []) => {
  const tryPort = (port) =>
    new Promise((res) => {
      const s = netServer();
      s.once('error', () => res(null));
      s.listen(port, '127.0.0.1', () => {
        const got = s.address().port;
        s.close(() => res(got));
      });
    });
  // (from a random place in the range, so two sims starting together don't both try the same one first)
  const n = hi - lo + 1;
  const from = Math.floor(Math.random() * n);
  for (let i = 0; i < n; i++) {
    const p = lo + ((from + i) % n);
    if (!skip.includes(p) && (await tryPort(p))) return p;
  }
  return tryPort(0);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ——— the core bundled for Node's workers (or, with --chrome, the dev server and Chrome) ———
let vite = null;
let url = '';
let cdpPort = 0;
let profileDir = '';
let browser = null;
let simFile = '';
/** Node's: a job's options with the sim's defaults (an errored run's, as a played one's: compare.mjs pairs by them). */
let nodeDefaults = (o) => o;
let simDir = '';
if (nodeMode) {
  // (a run the Node sim can't play as Chrome plays it is refused before anything starts)
  const { bundleSim } = await import('./node.mjs');
  simDir = mkdtempSync(join(tmpdir(), 'feetza-sim-node-'));
  try {
    simFile = await bundleSim(simDir);
  } catch (e) {
    rmSync(simDir, { recursive: true, force: true });
    throw e;
  }
  const { simNodeRefuses, simDefaults } = await import(`${pathToFileURL(simFile).href}?refuses`);
  nodeDefaults = simDefaults;
  const refused = [...new Set(jobs.map((j) => simNodeRefuses(j)).filter(Boolean))];
  if (refused.length) {
    console.error(`The Node sim can't play: ${refused.join('; ')}. Run it with --chrome.`);
    rmSync(simDir, { recursive: true, force: true });
    process.exit(2);
  }
  // heavy work for the machine's cores: under nice, as the rest of the machine comes first
  try {
    if (getPriority() < 10) setPriority(10);
  } catch {
    /* not allowed: as it is */
  }
} else {
  const { createServer } = await import(join(ROOT, 'node_modules/vite/dist/node/index.js'));
  vite = await createServer({ root: ROOT, logLevel: 'error', ...(cacheDir && cacheDir !== true ? { cacheDir: resolve(String(cacheDir)) } : {}), server: { port: await freePort(...envRange('FEETZA_VITE_PORTS', 5600, 5700)), strictPort: false, host: '127.0.0.1', fs: { strict: false } } });
  await vite.listen();
  url = vite.resolvedUrls.local[0];
  cdpPort = await freePort(...envRange('FEETZA_CDP_PORTS', 9400, 9800), [9444]);
  profileDir = mkdtempSync(join(tmpdir(), 'feetza-sim-'));
  browser = spawn(
    chrome,
    [
      '--headless=new',
      '--mute-audio',
      `--remote-debugging-port=${cdpPort}`,
      `--user-data-dir=${profileDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      // background tabs must keep running at full speed
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      '--disable-features=CalculateNativeWinOcclusion',
      '--window-size=1280,720',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
}
let closed = false;
const shutdown = async () => {
  if (closed) return;
  closed = true;
  for (const t of tabs) await t.close?.().catch(() => {});
  if (simDir) rmSync(simDir, { recursive: true, force: true });
  if (!browser) return;
  try {
    browserWs?.close();
  } catch {
    /* gone */
  }
  try {
    browser.kill('SIGTERM');
  } catch {
    /* gone */
  }
  await vite.close().catch(() => {});
  await sleep(300);
  try {
    rmSync(profileDir, { recursive: true, force: true });
  } catch {
    /* Chrome may still hold a file */
  }
};
/** Every tab (or Node worker) opened, closed at the end. */
const tabs = [];
process.on('SIGINT', async () => {
  console.log('\nStopping…');
  await shutdown();
  process.exit(130);
});

for (let i = 0; i < 100 && browser; i++) {
  try {
    await fetch(`http://127.0.0.1:${cdpPort}/json/version`);
    break;
  } catch {
    await sleep(100);
  }
}

/** A new page in a window of its own (through the browser's own CDP endpoint): its target id. */
let browserWs = null;
let browserUp = null;
let bn = 0;
const bpend = new Map();
async function newWindow() {
  browserUp ??= (async () => {
    const v = await (await fetch(`http://127.0.0.1:${cdpPort}/json/version`)).json();
    browserWs = new WebSocket(v.webSocketDebuggerUrl);
    browserWs.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id && bpend.has(d.id)) {
        bpend.get(d.id)(d);
        bpend.delete(d.id);
      }
    };
    await new Promise((r) => (browserWs.onopen = r));
  })();
  await browserUp;
  const r = await new Promise((res) => {
    const i = ++bn;
    bpend.set(i, res);
    browserWs.send(JSON.stringify({ id: i, method: 'Target.createTarget', params: { url: 'about:blank', newWindow: true, width: 1280, height: 720 } }));
  });
  return r.result.targetId;
}

// ——— a tab that plays runs ———
class Tab {
  async open() {
    // each tab in a window of its own: a background tab gets no animation frames, so its page couldn't boot (it sat
    // out the ready wait, minutes, before every run)
    const id = await newWindow();
    const t = (await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json()).find((x) => x.id === id);
    this.id = t.id;
    this.ws = new WebSocket(t.webSocketDebuggerUrl);
    this.n = 0;
    this.pend = new Map();
    this.ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id && this.pend.has(d.id)) {
        this.pend.get(d.id)(d);
        this.pend.delete(d.id);
      }
    };
    await new Promise((r) => (this.ws.onopen = r));
    await this.load();
  }
  send(method, params = {}) {
    return new Promise((r) => {
      const i = ++this.n;
      this.pend.set(i, r);
      this.ws.send(JSON.stringify({ id: i, method, params }));
    });
  }
  async eval(expr, timeout = 30 * 60_000) {
    const r = await this.send('Runtime.evaluate', { expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true, timeout });
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text);
    return r.result?.result?.value;
  }
  /** A fresh page (also every few runs, so nothing piles up between them). */
  async load() {
    await this.send('Page.enable');
    await this.send('Page.navigate', { url: `${url}?dev&sim` });
    for (let i = 0; i < 200; i++) {
      await sleep(150);
      const ok = await this.eval('return !!(window.F && F.sim && F.boot)', 5000).catch(() => false);
      if (ok) break;
    }
    await this.eval('await F.boot(); return true');
    // the art is built in the background after boot: wait for all of it (up to 3 minutes)
    for (let i = 0; i < 900; i++) {
      if (await this.eval('return await F.sim.ready()', 5000).catch(() => false)) break;
      await sleep(200);
    }
    this.played = 0;
  }
  async play(job) {
    if (this.played >= freshEvery) await this.load();
    this.played++;
    return this.eval(`return await F.sim.run(${JSON.stringify(job)})`);
  }
}

// ——— run them ———
// (the process id too: two sims started in the same second must not share a folder)
// (--out <dir>: the results go there instead)
const outArg = arg('out', '');
const out = outArg ? resolve(String(outArg)) : join(ROOT, '.sim', `${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}-${process.pid}`);
mkdirSync(out, { recursive: true });
const results = [];
const t0 = Date.now();
let next = 0;
const label = (j) => `${j.heat} ${j.peel}${bots.length > 1 || j.bot !== 'full' ? ` ${j.bot} bot` : ''} seed ${j.seed}${j.repeat ? ' (again)' : ''}`;
console.log(`Feetza balance sim: ${jobs.length} runs (${heats.join(', ')} × ${peels.join(', ')} × ${runs} seeds, to wave ${waves}) on ${workers} ${nodeMode ? 'Node workers' : 'tabs'}`);

const worker = async () => {
  const tab = nodeMode ? new (await import('./node.mjs')).NodeTab(simFile, { capMs: runCapMs }) : new Tab();
  tabs.push(tab);
  await tab.open();
  while (next < jobs.length && !stopAt.over()) {
    const job = jobs[next++];
    const { repeat, ...opts } = job;
    let r;
    try {
      // (at the budget the run in hand is abandoned: its worker or page is closed)
      r = await stopAt.race(tab.play(opts));
      if (r === undefined) {
        stopped++;
        await tab.close?.().catch(() => {});
        return;
      }
    } catch (e) {
      r = { opts: nodeMode ? nodeDefaults(opts) : opts, outcome: 'error', wave: 0, gameSec: 0, realMs: 0, waves: [], boss: null, field: [], table: [], owned: {}, crusts: 0, error: String(e.message ?? e).split('\n').slice(0, 6).join(' | ') };
      await tab.load().catch(() => {});
    }
    r.repeat = !!repeat;
    // (--check pairs a seed's runs by their job: an errored run's opts aren't filled in like a played one's)
    r.job = JSON.stringify(opts);
    results.push(r);
    if (!quiet) {
      const speed = r.realMs ? Math.round((r.gameSec * 1000) / r.realMs) : 0;
      const what = r.outcome === 'dead' ? `died at wave ${r.wave}${r.boss ? ` (${r.boss})` : ''}` : r.outcome === 'reached' ? `reached wave ${waves}` : r.outcome === 'stalled' ? `STALLED at wave ${r.wave}: ${r.stall?.screen}` : `ERROR at wave ${r.wave}: ${r.error}`;
      // guard feet's shields: smacks they blocked, shields broken and replaced
      const gd = r.guard?.blocked ? ` · shields: ${r.guard.blocked} blocked, ${r.guard.broken} broken, ${r.guard.rearmed} re-armed` : '';
      // smack vs automatic damage, and the waves cleared with no smacks at all
      const sp = r.split ? r.split.smack + r.split.auto + r.split.slam + r.split.other : 0;
      const dm = sp ? ` · damage: ${Math.round((r.split.smack / sp) * 100)}% smacks, ${Math.round((r.split.auto / sp) * 100)}% automatic · ${r.noSmackWaves ?? 0} waves with no smacks` : '';
      console.log(`[${results.length}/${jobs.length}] ${label(job)}: ${what}${gd}${dm} · ${(r.realMs / 1000).toFixed(1)} s (${speed}× real time)`);
    }
    writeFileSync(join(out, 'results.json'), JSON.stringify(results));
  }
};

try {
  await Promise.all(Array.from({ length: Math.min(workers, jobs.length) }, worker));
} finally {
  await shutdown();
}
const partial = results.length < jobs.length;

const secs = (Date.now() - t0) / 1000;
const gameSecs = results.reduce((n, r) => n + (r.gameSec ?? 0), 0);
const meta = { heats, peels, bots, lightRate, momentum, runs, waves, workers, accuracy, dt, profile, check, runner: nodeMode ? 'node' : 'chrome', seconds: Math.round(secs), gameSeconds: gameSecs, when: new Date().toISOString(), ...(partial ? { partial: true, planned: jobs.length } : {}) };
writeFileSync(join(out, 'results.json'), JSON.stringify({ meta, results }, null, 0));
const report = writeReport(out, meta, results);
const bad = results.filter((r) => r.outcome === 'stalled' || r.outcome === 'error').length;
console.log(`\nDone: ${results.length} runs in ${secs.toFixed(0)} s, ${(gameSecs / 3600).toFixed(1)} h of game time (${Math.round(gameSecs / secs)}× real time overall).`);
if (bad) console.log(`⚠ ${bad} run(s) stalled or errored: see the report before trusting the numbers.`);
if (partial) console.log(`⚠ PARTIAL: stopped at the ${budget} min budget (${fmtMin(secs)}) with ${results.length} of ${jobs.length} runs finished${stopped ? ` (${stopped} abandoned part way)` : ''}; the report holds only those.`);
// --check: every field of a seed's two runs must match (all but the real time they took)
let differ = 0;
if (check) {
  const pairs = new Map();
  for (const r of results) {
    pairs.set(r.job, [...(pairs.get(r.job) ?? []), r]);
  }
  // (keys sorted at every level: the same numbers in another order are the same)
  const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v);
  const same = (x, y) => JSON.stringify(canon(x)) === JSON.stringify(canon(y));
  const skip = new Set(['realMs', 'repeat', 'job']);
  const fields = (r) => Object.fromEntries(Object.entries(r).filter(([f]) => !skip.has(f)));
  for (const [, [a, b]] of pairs) {
    // (stopped at the budget: a seed whose second run never came isn't a difference)
    if (partial && !b) continue;
    const o = a.opts;
    const name = `${o.heat} ${o.peel}${o.bot !== 'full' ? ` ${o.bot} bot` : ''} seed ${o.seed}`;
    if (a && b && a.outcome !== 'error' && a.outcome !== 'stalled' && same(fields(a), fields(b))) continue;
    differ++;
    const which = b ? [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((f) => !skip.has(f) && !same(a[f], b[f])) : ['(no second run)'];
    const first = b ? a.waves.find((w, i) => !same(w, b.waves[i])) : null;
    console.log(`  differs: ${name}: ${a.outcome} at wave ${a.wave} vs ${b?.outcome} at wave ${b?.wave}${which.length ? `; fields: ${which.join(', ')}` : ` (${a.outcome})`}${first ? `; from wave ${first.wave}` : ''}`);
  }
  console.log(`Reproducible: ${pairs.size - differ}/${pairs.size} seeds gave identical runs, every field.`);
}
console.log(`Report: ${report}`);
if (differ) process.exit(1);
if (partial) process.exit(3);
