// Act 1's Legendaries' rules (docs/pizza-plan.md, section 12), in the core (plain state, no Phaser: docs/core-split-plan.md,
// stage 4), run by the Legendary kit (src/game/pizzaLegends.ts), which calls in at each moment their pizzas declare and
// lends its helpers. What they look and sound like is src/game/legendView1.ts: this file decides who, when and how hard;
// the view only draws what it's told, from the plain state objects here.
//
// - Nonna's Masterpiece (nonnaLadle): once a wave (enhanced twice; one more each copy) Nonna's ladle swats the first
//   foot to reach any pizza. The stomp is blocked and the foot takes ×5 (Legendary damage: scaled with the heat),
//   240 ms later, as the ladle lands.
// - Silver Service (silverTray): every 15 s of wave (enhanced 10; two copies twice as often), once a foot is diving, the
//   Head Waiter's silver tray skims the table and bats every diving foot back up to the top. Bosses and mini-bosses
//   are only knocked back; feet a fight moves by hand and friendly zombies are left alone.
// - The First Bake (firstBake): every pizza starts each wave fully fresh (topped up as each wave clears, so the shop
//   shows it, and again as the next starts), and once a run each pizza gets one slice over its maximum (enhanced two),
//   the first time it starts a wave whole. A slice over is eaten first and never grows back.
//
// Gameplay randomness is rng.play (src/core/rng.ts; none is needed here), cosmetic crand (the view's); gameplay timing is on the
// game clock, never a Phaser tween.

import { HOVER_Y, W } from '../config';
import { legendDmg } from '../game/legendary';
import type { FootState } from './foot';
import type { LegendArena, LegendHost } from './legendHost';
import type { PizzaState } from './pizza';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Nonna's swat: the stomp it blocked (the foot, the pie it came down on, the Masterpiece it's from) and its ×5, worked
 *  out as the swing starts. */
export interface Swat {
  f: FootState;
  p: PizzaState;
  src: PizzaState;
  dmg: number;
  light: boolean;
}

/** The silver tray's run across the table: from x0 to x1 (Sine.InOut over `ms`), the side it comes from. */
export interface TrayRun {
  src: PizzaState;
  pies: PizzaState[];
  dir: number;
  x0: number;
  x1: number;
  ms: number;
  light: boolean;
}

/** What Act 1's rules tell their view (src/game/legendView1.ts draws it). The view never writes the state. */
export interface Legends1Look {
  /** The ladle comes up beside the pie and winds back. */
  swing: (s: Swat) => void;
  /** The THWACK (240 ms on): the ladle lands, ragù flies; the foot flashes if it's still up. */
  thwack: (s: Swat) => void;
  trayRun: (t: TrayRun) => void;
  batted: (f: FootState, light: boolean) => void;
  /** The oven breathes across the table (the pies it freshened; src: the First Bake it's from). */
  ovenBreath: (src: PizzaState, pies: PizzaState[], light: boolean) => void;
  /** The slice over the top, on every pie that got it. */
  bakeSlices: (pies: PizzaState[], n: number, src: PizzaState) => void;
}

export class Act1Legends {
  private a: LegendArena;
  private h: LegendHost;
  readonly view: Legends1Look;
  /** Nonna's ladle: swats used this wave. */
  ladleUsed = 0;
  /** The First Bake: the pizza types that have had their slice over the top this run (once a run each, however often
   *  one leaves the table and comes back; saved with the run). */
  baked = new Set<string>();
  /** The First Bake: the stage its oven last breathed in (its moment plays at most once a stage). */
  private ovenStage = -1;

  constructor(arena: LegendArena, host: LegendHost, view: Legends1Look) {
    this.a = arena;
    this.h = host;
    this.view = view;
  }

  private get clock() {
    return this.a.clock();
  }

  runStart(): void {
    this.ladleUsed = 0;
    this.baked.clear();
    this.ovenStage = -1;
  }

  /** A wave starts: Nonna's ladle has its swats again. */
  ladleReady(): void {
    this.ladleUsed = 0;
  }

  /** A wave starts: The First Bake. Every pizza starts the wave fresh (one bought in the shop too), and the first time
   *  each starts a wave whole it gets its slice over the top. */
  firstBake(bakers: PizzaState[]): void {
    this.freshen();
    const n = bakers.some((p) => p.enhanced) ? 2 : 1;
    const got: PizzaState[] = [];
    for (const p of this.a.alivePizzas()) {
      if (this.baked.has(p.type.id) || p.slices < p.maxSlices) continue;
      this.baked.add(p.type.id);
      p.flags.bakeExtra = n;
      p.addSlices(n);
      got.push(p);
    }
    if (got.length) this.clock.after(900, () => this.view.bakeSlices(got, n, bakers[0]));
  }

  /** The wave closes: The First Bake tops every pizza up, so the shop shows them fresh. */
  bakeFreshen(n: number): void {
    this.freshen(Math.floor((n - 1) / 5));
  }

  /** Every pizza fully fresh, quietly. When one was really low (half fresh or less, or stale) the oven breathes across
   *  the table, at most once a stage (`stage`: the stage it's in; none as a wave starts). */
  private freshen(stage?: number): void {
    const topped: PizzaState[] = [];
    let low = false;
    for (const p of this.a.alivePizzas()) {
      if (!p.freshOn || p.fresh >= p.maxFresh) continue;
      low ||= p.fresh <= p.maxFresh / 2;
      topped.push(p);
      p.setFresh(p.maxFresh);
    }
    if (!topped.length) return;
    this.h.recompute();
    if (stage === undefined || !low || stage === this.ovenStage) return;
    this.ovenStage = stage;
    const src = this.h.granting('firstBake')[0] ?? topped[0];
    if (!src) return;
    this.view.ovenBreath(src, topped, this.h.bossFight());
  }

  // ════════════════════════════ Nonna's Masterpiece ════════════════════════════

  /** A stomp is about to land on p: Nonna's ladle swats it if she has a swat left this wave. True when it's blocked. */
  ladle(f: FootState, p: PizzaState, pies: PizzaState[]): boolean {
    const allowed = pies.reduce((n, q) => n + (q.enhanced ? 2 : 1), 0);
    if (this.ladleUsed >= allowed) return false;
    this.ladleUsed++;
    const src = pies.includes(p) ? p : pies.reduce((b, q) => (Math.abs(q.x - p.x) < Math.abs(b.x - p.x) ? q : b));
    const run = this.h.run();
    const s: Swat = { f, p, src, dmg: legendDmg(5, run.stats.damage, run.heat), light: this.h.bossFight() };
    this.view.swing(s);
    this.clock.after(240, () => {
      this.view.thwack(s);
      if (!f.alive) return;
      f.knock(1000);
      this.h.dealDamage(f, s.dmg, 'explode', 300, 'perk:nonnaLadle');
    });
    return true;
  }

  // ════════════════════════════ Silver Service ════════════════════════════

  /** A foot the tray bats: diving or stomping, and not one a fight moves by hand or a friendly zombie. */
  static batable(f: FootState): boolean {
    return f.alive && f.hittable && !f.zombieHold && !f.puppet && !f.brain.free && (f.state === 'descend' || f.state === 'stomp');
  }

  /** Silver Service's tray (its timer: Effect.Every): it skims the table from one side to the other, just over the
   *  pies, batting every diving foot back up as it passes under it. */
  tray(): void {
    const pies = this.h.granting('silverTray');
    const src = pies[0];
    if (!src) return;
    // (from the side its pie is on, across to the other)
    const dir = src.x <= W / 2 ? 1 : -1;
    const t: TrayRun = { src, pies, dir, x0: dir > 0 ? -170 : W + 170, x1: dir > 0 ? W + 170 : -170, ms: 820, light: this.h.bossFight() };
    this.view.trayRun(t);
    // each diver is batted as the tray passes under it
    const cross = (x: number) => clamp((x - t.x0) / (t.x1 - t.x0), 0, 1);
    for (const f of this.a.allFeet()) {
      if (!f.alive || f.zombieHold || f.puppet || f.brain.free) continue;
      if (!Act1Legends.batable(f) && !(f.isBossLike && (f.state === 'descend' || f.state === 'stomp'))) continue;
      // (Sine.InOut: where along its run the tray is at each moment)
      const u = cross(f.cx);
      const ms = (Math.acos(1 - 2 * u) / Math.PI) * t.ms;
      this.clock.after(ms, () => this.bat(f, t.light));
    }
  }

  private bat(f: FootState, light: boolean): void {
    if (!f.alive || (f.state !== 'descend' && f.state !== 'stomp')) return;
    this.view.batted(f, light);
    if (f.isBossLike) {
      f.knock(1400);
      return;
    }
    // back up to the top (the lift slows as it rises and stops at the hover line, where it picks a new target)
    f.setState('lift');
    f.vy = -Math.sqrt(1400 * Math.max(40, f.y - HOVER_Y + 20));
  }
}
