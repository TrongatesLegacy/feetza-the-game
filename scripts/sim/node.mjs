// The balance sim in Node (core split stage 8): the game's core with no view (src/core/node.ts simNode), played by the
// sim's own bot (src/core/bot.ts, the one the Chrome sim plays) on a pool of worker threads, one run at a time on each.
// No Vite, no Chrome, no page. scripts/sim/run.mjs plays its runs here (unless --chrome), with the same options, the same
// results.json and the same report.
//
// The core is bundled once (scripts/core-node/bundle.mjs) and each run imports a fresh copy of it (its modules keep a
// run's state: the save, the run's heat…), so a worker is replaced after a few runs to let their memory go.
//
//   import { NodeTab, bundleSim } from './node.mjs';
//   const file = await bundleSim(dir);  const tab = new NodeTab(file);  await tab.open();  await tab.play(job);  tab.close();

import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { pathToFileURL } from 'node:url';

/** Runs a worker plays before it's replaced by a fresh one (each run's copy of the modules stays in its memory). */
const RUNS_PER_WORKER = 8;
/** Real time a run may take before its worker is stopped and the run counted as an error (logged with its seed; the
 *  job carries on with the next run). A normal run takes 0.5-10 s; a job's `maxRealMs` sets another. (The core's own
 *  cap, `maxRealMs` in src/core/bot.ts simDefaults, 10 min, ends a run as stalled between steps; this one also stops
 *  a step that never returns.) */
export const RUN_CAP_MS = 60_000;

/** The core's sim bundled for Node into `dir`: its path. */
export async function bundleSim(dir) {
  const { bundleCore } = await import('../core-node/bundle.mjs');
  return bundleCore('src/core/node.ts', dir);
}

/** A worker thread that plays runs, one at a time (as run.mjs's Tab plays them in a page). */
export class NodeTab {
  /** `capMs`: the per-run cap (RUN_CAP_MS by default). */
  constructor(file, { capMs = RUN_CAP_MS } = {}) {
    this.file = file;
    this.capMs = capMs;
    this.worker = null;
    this.played = 0;
  }
  async open() {
    this.worker = new Worker(new URL(import.meta.url), { workerData: { file: this.file } });
    this.played = 0;
  }
  /** A fresh worker (after an error, or every few runs). */
  async load() {
    await this.close();
    await this.open();
  }
  /** (a worker stopped for hanging is replaced before the next run) */
  async ensure() {
    if (!this.worker) await this.open();
  }
  async play(job) {
    await this.ensure();
    if (this.played >= RUNS_PER_WORKER) await this.load();
    this.played++;
    const w = this.worker;
    return new Promise((resolve, reject) => {
      const cap = job.maxRealMs ? job.maxRealMs + 10_000 : this.capMs;
      const limit = setTimeout(() => {
        done();
        this.worker = null;
        void w.terminate();
        reject(new Error(`the run took over ${Math.round(cap / 1000)} s of real time (the per-run cap): its worker was stopped`));
      }, cap);
      const done = () => {
        clearTimeout(limit);
        w.off('message', onMsg);
        w.off('error', onErr);
        w.off('exit', onExit);
      };
      const onMsg = (m) => {
        done();
        if (m.error) reject(new Error(m.error));
        else resolve(m.result);
      };
      const onErr = (e) => {
        done();
        reject(e);
      };
      const onExit = (code) => {
        done();
        reject(new Error(`the worker stopped (exit ${code})`));
      };
      w.on('message', onMsg);
      w.on('error', onErr);
      w.on('exit', onExit);
      w.postMessage({ job, n: this.played });
    });
  }
  async close() {
    const w = this.worker;
    this.worker = null;
    if (w) await w.terminate();
  }
}

// ——— the worker ———
if (!isMainThread) {
  // Node has none of the page's globals; the few it has of its own go too, so a read of one fails as it would in the
  // core test (scripts/core-node/test.mjs)
  for (const k of ['navigator', 'fetch', 'self']) delete globalThis[k];
  // the browser's sort, comparison for comparison, cold (no comparator in the game draws, so the order is the same
  // whichever sort runs it: scripts/sim/v8sort.mjs)
  const { chromeSort } = await import('./v8sort.mjs');
  Object.defineProperty(Array.prototype, 'sort', { value: chromeSort, writable: true, configurable: true, enumerable: false });
  const href = pathToFileURL(workerData.file).href;
  parentPort.on('message', async ({ job, n }) => {
    try {
      // (a traced run's draws are listed by their place in the source)
      if (job.trace) process.setSourceMapsEnabled(true);
      // a fresh copy of the core for each run
      const core = await import(`${href}?run=${n}`);
      parentPort.postMessage({ result: await core.simNode(job) });
    } catch (e) {
      parentPort.postMessage({ error: String(e?.stack ?? e) });
    }
  });
}
