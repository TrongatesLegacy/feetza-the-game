// Dev-only balance simulator, the page's half: plays whole runs of the real game as fast as the CPU allows. The game's
// own code runs (every foot, boss, topping and peel as in play); only the drawing and real time are gone: the Phaser
// loop sleeps and the scene is stepped by hand with a fixed delta, under the sim's own clock. The bot and the run it
// plays are the core's (src/core/bot.ts: the same bot plays Node's sim, src/core/node.ts); this file is its host on the
// page: the scene's steps, the page's clocks and timers, its windows pressed as a player presses them, its errors.
// One run is `F.sim.run({ seed, heat, … })`; scripts/sim/run.mjs drives many in parallel and writes the report.

import type Phaser from 'phaser';
import { artBooted } from './game/assets';
import { seedCosmetic } from './systems/cosmeticRandom';
import { GameScene } from './scenes/GameScene';
import { persist, save } from './systems/save';
import { playSim, simDefaults, simProfile, type SimHost, type SimOpts, type SimResult } from './core/bot';
import { rng } from './core/rng';

export type { ShopLog, SimOpts, SimResult, WaveRow } from './core/bot';

type AnyScene = Phaser.Scene & Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

// The page's own timers and clock run on game time during a run, so a seed plays out the same every time: the menus'
// timeouts, sound throttles (performance.now) and anything else that would otherwise fire (and draw random numbers)
// on its own real-time schedule. The sim keeps the real ones for itself.
const real = {
  setTimeout: window.setTimeout.bind(window),
  clearTimeout: window.clearTimeout.bind(window),
  setInterval: window.setInterval.bind(window),
  clearInterval: window.clearInterval.bind(window),
  raf: window.requestAnimationFrame.bind(window),
  caf: window.cancelAnimationFrame.bind(window),
  now: performance.now.bind(performance),
  Date,
};
// Where the page's clocks stand as a run starts: the same for every run. They used to start from the real clocks, and
// the numbers the page sees then differ in their last bits from run to run: Date.now() is about 1.8e12, so a step added
// to it rounds to within 2e-4 ms, differently for every start, and Phaser's tweens (a projectile's flight, a tray's
// toss) time themselves by Date.now(): a flight could land a step earlier or later. performance.now() starts later
// than any page's own clock (a stamp the page took before the run reads as long ago, the same in every run), and each
// further run on the same page (--reuse) starts later again, past anything the run before it stamped. The date is a
// fixed one (Monday 5 January 2026, noon UTC: a fixed number, so the tweens round alike on any machine), so goals that
// ask for the time of day or the weekday don't depend on when the sim was run either.
const PERF_BASE = 10_000_000;
/** Between the starts of two runs on one page: longer than any run's game time. */
const PERF_PER_RUN = 1_000_000_000;
const DATE_BASE = Date.UTC(2026, 0, 5, 12);
/** Runs this page has played (each starts its clock past the last). */
let pageRuns = 0;
// during a run only microtasks get a turn (promises settle): a real timer left over from before the run firing
// in between would draw random numbers off the seed's sequence
const yieldNow = () => Promise.resolve();

interface FakeTimer {
  id: number;
  at: number;
  fn: (...a: unknown[]) => void;
  args: unknown[];
  every: number;
  raf: boolean;
}
class GameClock {
  ms = 0;
  private base = PERF_BASE + PERF_PER_RUN * pageRuns++;
  private dateBase = DATE_BASE;
  private timers = new Map<number, FakeTimer>();
  private nextId = 1_000_000;
  errors: string[] = [];
  now(): number {
    return this.base + this.ms;
  }
  install(): void {
    const add = (fn: unknown, ms: unknown, args: unknown[], every: number, raf = false) => {
      if (typeof fn !== 'function') return 0;
      const id = this.nextId++;
      this.timers.set(id, { id, at: this.ms + Math.max(0, Number(ms) || 0), fn: fn as FakeTimer['fn'], args, every, raf });
      return id;
    };
    const w = window as unknown as Record<string, unknown>;
    w.setTimeout = (fn: unknown, ms?: unknown, ...args: unknown[]) => add(fn, ms, args, 0);
    w.setInterval = (fn: unknown, ms?: unknown, ...args: unknown[]) => add(fn, ms, args, Math.max(1, Number(ms) || 1));
    w.clearTimeout = w.clearInterval = (id: number) => void this.timers.delete(id);
    w.requestAnimationFrame = (fn: unknown) => add(fn, 16, [], 0, true);
    w.cancelAnimationFrame = (id: number) => void this.timers.delete(id);
    performance.now = () => this.now();
    // Date.now(), and new Date() with no arguments (the hour a night run counts by, the hero goals' weekdays)
    const dateNow = () => this.dateBase + this.ms;
    const RealDate = real.Date;
    const SimDate = function (this: unknown, ...args: unknown[]) {
      if (!new.target) return new RealDate(dateNow()).toString();
      return Reflect.construct(RealDate, args.length ? args : [dateNow()], new.target) as Date;
    } as unknown as DateConstructor;
    Object.setPrototypeOf(SimDate, RealDate);
    (SimDate as unknown as { prototype: Date }).prototype = RealDate.prototype;
    SimDate.now = dateNow;
    w.Date = SimDate;
  }
  uninstall(): void {
    const w = window as unknown as Record<string, unknown>;
    w.setTimeout = real.setTimeout;
    w.clearTimeout = real.clearTimeout;
    w.setInterval = real.setInterval;
    w.clearInterval = real.clearInterval;
    w.requestAnimationFrame = real.raf;
    w.cancelAnimationFrame = real.caf;
    performance.now = real.now;
    w.Date = real.Date;
  }
  /** Move game time on and run whatever timers fell due, in order. */
  advance(dt: number): void {
    this.ms += dt;
    for (let guard = 0; guard < 500; guard++) {
      let due: FakeTimer | null = null;
      for (const t of this.timers.values()) if (t.at <= this.ms && (!due || t.at < due.at || (t.at === due.at && t.id < due.id))) due = t;
      if (!due) return;
      if (due.every) due.at += due.every;
      else this.timers.delete(due.id);
      try {
        if (due.raf) due.fn(this.now());
        else due.fn(...due.args);
      } catch (e) {
        this.errors.push(String((e as Error)?.stack ?? e).split('\n').slice(0, 3).join(' | '));
      }
    }
  }
}

/** What's in front of the bot right now (for stall reports). */
function screenOf(g: AnyScene): string {
  if (g.core.over) return 'game over';
  if (document.querySelector('.pickwin')) return 'pick window';
  if (document.querySelector('.swap2')) return 'pizza swap';
  if (document.querySelector('.intro')) return 'intro card';
  if (g.core.inUpgrade && g.core.shop.cur) return 'shop';
  if (g.core.inUpgrade && g.actEl) return 'act end';
  if (g.core.inUpgrade) return 'between waves';
  if (g.core.waveActive) return 'wave';
  return 'other';
}

/** Clear any window the run is waiting on (intro cards, Pick and Roulette windows, the pizza swap, act ends,
 *  the second chance offer). True if it pressed something. */
function clearWindows(g: AnyScene): boolean {
  const click = (sel: string) => {
    const el = document.querySelector<HTMLElement>(sel);
    if (!el) return false;
    el.click();
    return true;
  };
  if (click('.intro .btn')) return true;
  // Pizza Slots' prize: ADD IT (its card has no button of its own: pressing it did nothing, and the run stalled)
  if (click('.slotswin .btn.green')) return true;
  if (click('.pickwin .card, .pickwin .roul-tile')) return true;
  // the Saffron Crown's picker: crown the pizza it offers first
  if (click('.crown2 .swapfoot .btn')) return true;
  if (click('.swap2 .swapfoot .btn.green')) return true;
  // the second chance offer: decline (it costs crusts the sim doesn't spend)
  if (click('.second .btn.cream')) return true;
  // the ending: skipped at once (as Node's bot skips it), its victory screen next
  if (g.skipEnding) {
    g.skipEnding();
    return true;
  }
  if (g.core.inUpgrade && !g.core.shop.cur && g.actEl) {
    const b = g.actEl.querySelector('.v-choice .btn.green') as HTMLElement | null;
    if (b) return b.click(), true;
  }
  return false;
}

/** Ready for a run: the title's art built. (Under ?sim no other art is drawn in idle time, and none comes from the
 *  art cache: every run starts from the same art, whatever real time the page had. src/game/assets.ts NO_WARMER) */
export function simReady(): boolean {
  return artBooted();
}

export async function simRun(game: Phaser.Game, o: SimOpts, start: (opts: Record<string, unknown>) => void): Promise<SimResult> {
  const opts = simDefaults(o);
  // the game's art must be built first (several tabs booting at once can take a while)
  for (let i = 0; i < 600 && !artBooted(); i++) await new Promise((r) => setTimeout(r, 100));
  // the browser's own save comes back when the run is done
  const before = JSON.stringify(save);
  simProfile(opts);
  const errors: string[] = [];
  const onErr = (e: ErrorEvent) => errors.push(`${e.message} @ ${e.filename?.split('/').pop()}:${e.lineno}`);
  window.addEventListener('error', onErr);
  // the loop sleeps from the start and game time takes over the page's clock, so the scene is built (and every
  // random number drawn) on the sim's own steps
  game.loop.sleep();
  // cosmetic randomness from the same seed every run (it can reach play: src/systems/cosmeticRandom.ts)
  seedCosmetic(opts.seed);
  const clock = new GameClock();
  clock.install();
  let g: AnyScene | null = null;
  // the loop sleeps, so its frame figures would stay whatever the last real frame left (real time, varying with the
  // machine's load and the page's boot): code that reads them (a waiter's tray flies by game.loop.delta) gets the
  // sim's own step instead. They're put back when the run is done.
  const loop = game.loop as unknown as Record<'delta' | 'rawDelta' | 'actualFps' | 'time' | 'now', number>;
  const loopBefore = { delta: loop.delta, rawDelta: loop.rawDelta, actualFps: loop.actualFps, time: loop.time, now: loop.now };
  const host: SimHost = {
    core: () => g?.core ?? null,
    step: () => {
      // the feet's pictures stay on their state (drawn between steps only for the eye)
      const sc = game.scene.getScene('Game') as AnyScene | null;
      if (sc) sc.lerpFeet = false;
      loop.delta = loop.rawDelta = opts.dt;
      loop.actualFps = 1000 / opts.dt;
      loop.time = loop.now = clock.now();
      game.scene.update(clock.now(), opts.dt);
      clock.advance(opts.dt);
      g = game.scene.getScene('Game') as AnyScene;
    },
    clearWindows: () => clearWindows(g!),
    screen: () => screenOf(g!),
    windows: () => [...document.querySelectorAll('.screen:not(.leaving), .modal, .pickwin, .intro')].map((e) => e.className).slice(0, 8),
    smack: (x, y) => g!.smack(x, y),
    slam: () => g!.peelSlam(),
    yieldNow,
    errors: () => [...errors.splice(0), ...clock.errors.splice(0)],
    realNow: () => real.now(),
    traceSmacks: (fn) => {
      const log = g!.logSmack;
      g!.logSmack = function (this: AnyScene, x: number, y: number, blocked?: string, result?: string) {
        fn(x, y, blocked, result);
        return log.call(this, x, y, blocked, result);
      };
    },
    started: () => g!.scene.setVisible(false),
  };
  try {
    // a brand-new game scene each run: Phaser restarts reuse the scene object, and fields a run doesn't reset
    // (the garlic timer…) would carry over and nudge the next run off its seed
    const old = game.scene.getScene('Game');
    if (old) {
      game.scene.stop('Game');
      game.scene.remove('Game');
    }
    game.scene.add('Game', GameScene, false);
    for (const k of game.scene.getScenes(true).map((x) => x.sys.settings.key)) if (k !== 'Game') game.scene.stop(k);
    // (the run's streams start from its seed as the scene sets the run up: src/core/rng.ts)
    rng.pin(opts.seed);
    start({ heat: opts.heat, intros: false, seed: opts.seed, ...(opts.from ? { wave: opts.from, kit: true } : opts.lineup?.length ? { lineup: opts.lineup } : {}) });
    return await playSim(host, opts);
  } finally {
    // leave the game quiet for the next run, and put the browser's save back
    window.removeEventListener('error', onErr);
    rng.pin(null);
    clock.uninstall();
    Object.assign(loop, loopBefore);
    game.loop.wake();
    Object.assign(save, JSON.parse(before));
    persist();
  }
}
