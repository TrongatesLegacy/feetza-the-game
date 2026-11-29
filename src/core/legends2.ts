// Act 2's Legendaries' rules (docs/pizza-plan.md, section 13), in the core (plain state, no Phaser: docs/core-split-plan.md,
// stage 4), run by the Legendary kit (src/game/pizzaLegends.ts). What they look and sound like is
// src/game/legendView2.ts: this file decides who, when and how hard; the view only draws what it's told.
//
// - Big Top Pie (bigTopCannon): every 20 s of wave with a foot on the table (enhanced 13; two copies twice as often)
//   King Honk's circus cannon fires a cream pie at the toughest foot (bosses too) for ×8, Legendary damage, and every
//   foot laughs: ordinary ones stunned 1 s; bosses, mini-bosses and feet a fight moves by hand only giggle (40% slower
//   for 1 s); a frozen foot stays frozen.
// - Sandcastle Citadel (citadelWall): as each wave starts Sandcastle Sam's citadel goes up and takes 3 stomps (enhanced
//   4; copies add) on any pizza. It's checked where Pizza Stone is, after Phantom Waltz's ghost and Sandcastle
//   Sundae's wall (the Sundae's 2 go first, then the citadel's), so a piercing stomp goes through; bosses are blocked
//   too; once up it lasts the wave even if its pie is lost. Its keep (the aura) flies a pennant for each stomp left.
// - Tidal Tiki (tidalWash): every 4th wave of the run (waves 4, 8, 12…; enhanced every 3rd) the tide comes in once, a
//   few seconds in when the feet are diving: every foot it reaches is washed back up to the top (bosses and
//   mini-bosses knocked back; feet a fight moves by hand and friendly zombies left alone) and every pizza gets a slice
//   back (one for each Tidal Tiki on the table). One tide however many copies.
//
// One hit still lands on a picture's time: the cannon pie's flight is its picture's Phaser tween (360 ms), and the
// view calls `land` as it ends (as it always did; moving it onto the game clock shifts seeded runs: docs/core-split-plan.md,
// "Stage 4: what was built", the debt list).
//
// Gameplay randomness is rng.play (src/core/rng.ts; none is needed here), cosmetic crand (the view's); gameplay timing is on the
// game clock, but for the pie's flight above.

import { HOVER_Y, W } from '../config';
import { TILT } from './pizzaShape';
import type { PizzaPerk } from '../data/pizzaNames';
import { Action, Hit, Target, Unit } from '../effects';
import type { FootState } from './foot';
import { Act1Legends } from './legends1';
import type { LegendArena, LegendHost } from './legendHost';
import type { PizzaState } from './pizza';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** King Honk's cannon: the pie it rolls up beside, the foot it's aimed at, and whether the scene went before it fired. */
export interface Cannon {
  src: PizzaState;
  pies: PizzaState[];
  target: FootState;
  light: boolean;
  /** The scene went (the kit cleared) before it fired. */
  cut: boolean;
}

/** One Citadel pie's walls this wave (it lasts the wave even if its pie is lost). */
export interface CitadelWall {
  p: PizzaState;
  perk: PizzaPerk;
  left: number;
}

/** The tide's run across the back of the table: from x0 to x1 (Sine.InOut over `ms`), the side it comes from, its crest
 *  `ahead` px in front of its middle, and the slices it gives each pie. */
export interface Tide {
  src: PizzaState;
  pies: PizzaState[];
  dir: number;
  /** The back of the table (the highest pie's back edge). */
  table: number;
  sc: number;
  x0: number;
  x1: number;
  ms: number;
  n: number;
  light: boolean;
}

/** What Act 2's rules tell their view (src/game/legendView2.ts draws it). The view never writes the state. */
export interface Legends2Look {
  /** The cannon rolls up beside its pie (then aims, 260 ms on). */
  cannonUp: (c: Cannon) => void;
  cannonAim: (c: Cannon) => void;
  /** It fires (500 ms on): the pie flies to the foot on its picture's tween, and `land` is called as it lands. */
  cannonFire: (c: Cannon, land: () => void) => void;
  /** The pie lands: SPLAT (before the hit; the target flashes if it's still up). */
  splat: (c: Cannon) => void;
  /** The ×8 landed on the target (still up as it hit). */
  splatHit: (c: Cannon) => void;
  /** Every foot laughs: `feet` the ones on the table (a giggle), each one in turn (after its stun or slow; "HA!"s over
   *  a few), then all of them. */
  laughStart: (c: Cannon, feet: FootState[]) => void;
  laughAt: (c: Cannon, f: FootState) => void;
  laughDone: (c: Cannon, feet: FootState[]) => void;
  /** The citadel's walls go up (700 ms into the wave): `walls` this wave's, `n` the stomps they take. */
  citadelRise: (walls: readonly CitadelWall[], n: number) => void;
  /** A stomp hits the citadel behind p: `src` the Citadel pie it's from (`perk` its perk), `leftHere` its stomps left,
   *  `total` the citadel's. */
  citadelBlock: (f: FootState, p: PizzaState, src: PizzaState, leftHere: number, total: number, perk: PizzaPerk, light: boolean) => void;
  tideIn: (t: Tide) => void;
  washed: (f: FootState, light: boolean) => void;
  tideHeal: (t: Tide, p: PizzaState) => void;
}

export class Act2Legends {
  private a: LegendArena;
  private h: LegendHost;
  readonly view: Legends2Look;
  /** The citadel's walls this wave: each Citadel pie's stomps left. */
  private citadel: CitadelWall[] = [];
  /** Tidal Tiki: this wave's tide is still to come, and seconds of wave so far. */
  private tideDue = false;
  private tideT = 0;
  /** The cannons rolled up and not fired yet (the scene going cuts them). */
  private cannons = new Set<Cannon>();

  constructor(arena: LegendArena, host: LegendHost, view: Legends2Look) {
    this.a = arena;
    this.h = host;
    this.view = view;
  }

  private get clock() {
    return this.a.clock();
  }

  runStart(): void {
    this.tideDue = false;
    this.citadel = [];
  }

  // ════════════════════════════ Big Top Pie ════════════════════════════

  /** Big Top Pie's cannon fires a cream pie at the toughest foot on the table (bosses too) for ×8, and every foot
   *  laughs: ordinary ones stunned 1 s, bosses, mini-bosses and feet a fight moves by hand only giggle (40% slower,
   *  1 s). Its timer: Effect.Every. */
  cannon(target: FootState): void {
    const pies = this.h.granting('bigTopCannon');
    const src = pies[0];
    if (!src) return;
    const c: Cannon = { src, pies, target, light: this.h.bossFight(), cut: false };
    this.cannons.add(c);
    this.view.cannonUp(c);
    // it swings round to aim (anticipation), squashes, and fires
    this.clock.after(260, () => {
      if (!c.cut) this.view.cannonAim(c);
    });
    this.clock.after(500, () => {
      if (c.cut) return;
      this.cannons.delete(c);
      this.view.cannonFire(c, () => this.splat(c));
    });
  }

  /** The pie lands: SPLAT, cream everywhere, ×8 (Legendary-scaled), then every foot laughs. */
  private splat(c: Cannon): void {
    const target = c.target;
    this.view.splat(c);
    if (target.alive) {
      this.h.strike(target, 'bigTopCannon', Action.Damage(Hit.Legend(Unit.Mult(8)), Target.Struck).Knock(Unit.Amount(350)));
      this.view.splatHit(c);
    }
    this.clock.after(220, () => this.laugh(c));
  }

  /** Every foot on the table laughs, and they're stunned (bosses only giggle, slowed). */
  private laugh(c: Cannon): void {
    const feet = this.a.allFeet().filter((f) => f.alive && f.hittable && f.y > 0 && !f.zombieHold);
    if (!feet.length) return;
    this.view.laughStart(c, feet);
    for (const f of feet) {
      if (f.isBossLike || f.puppet || f.brain.free) {
        // (only a slow about to run out is replaced: a longer one is never made stronger)
        if (!f.type.traits.includes('immuneSlow') && (f.slowT <= 1 || f.slowPct >= 0.4)) {
          if (f.slowT <= 1) f.slowPct = 0.4;
          f.slowT = Math.max(f.slowT, 1);
        }
      } else if (!(f.stunT > 0 && f.frozen)) {
        f.stun(1);
      }
      this.view.laughAt(c, f);
    }
    this.view.laughDone(c, feet);
  }

  // ════════════════════════════ Sandcastle Citadel ════════════════════════════

  /** The stomps the citadel can still take this wave. */
  get citadelLeft(): number {
    return this.citadel.reduce((n, c) => n + c.left, 0);
  }

  /** As a wave starts the citadel's walls go up: 3 stomps a pie (enhanced 4), its keep's pennants rising one a stomp. */
  citadelUp(perk: PizzaPerk): void {
    const pies = this.h.granting(perk);
    this.citadel = pies.map((p) => ({ p, perk, left: p.enhanced ? 4 : 3 }));
    for (const c of this.citadel) c.p.flags.citadelLeft = c.left;
    const n = this.citadelLeft;
    if (!n) return;
    this.clock.after(700, () => this.view.citadelRise(this.citadel, n));
  }

  /** The wave closes: the citadel's keep flies all its pennants again in the shop (ready for the next wave). */
  citadelDown(perk: string): void {
    this.citadel = [];
    for (const p of this.a.alivePizzas()) if (p.perk === perk) p.flags.citadelLeft = p.enhanced ? 4 : 3;
  }

  /** A stomp on p, after Phantom Waltz's ghost and Sandcastle Sundae's wall: the citadel takes it if it can (checked
   *  where Pizza Stone is, so a piercing stomp goes through; bosses are blocked too). True when blocked. */
  citadelStomp(f: FootState, p: PizzaState): boolean {
    const open = this.citadel.filter((c) => c.left > 0);
    if (!open.length) return false;
    // (from the Citadel nearest the stomped pie)
    const c = open.reduce((b, q) => (Math.abs(q.p.x - p.x) < Math.abs(b.p.x - p.x) ? q : b));
    c.left--;
    c.p.flags.citadelLeft = c.left;
    // Sam's citadel wall bursts up out of the sand behind the pie, the foot slams into it and bounces off
    this.view.citadelBlock(f, p, c.p, c.left, this.citadelLeft, c.perk, this.h.bossFight());
    f.knock(900);
    return true;
  }

  // ════════════════════════════ Tidal Tiki ════════════════════════════

  /** A wave starts: Tidal Tiki's tide is due every 4th wave (enhanced every 3rd). (A Tiki frozen or stale as the wave
   *  starts still brings its tide: it comes once the Tiki grants again.) */
  tideReady(wave: number, perk: PizzaPerk): void {
    const tiki = [...new Set([...this.h.granting(perk), ...this.a.alivePizzas().filter((p) => p.type.perk === perk && !p.haunted)])];
    this.tideDue = tiki.length > 0 && wave % (tiki.some((p) => p.enhanced) ? 3 : 4) === 0;
    this.tideT = 0;
  }

  /** The wave closes: no tide still to come. */
  tideOff(): void {
    this.tideDue = false;
  }

  /** Every 4th wave (enhanced every 3rd) the tide comes in once, a few seconds in, once the feet are pressing. */
  tideTick(dt: number, tikis: PizzaState[]): void {
    if (!this.tideDue) return;
    this.tideT += dt;
    if (this.tideT < 3) return;
    const feet = this.a.allFeet();
    const diving = feet.some((f) => Act1Legends.batable(f) && f.y > 300);
    const any = feet.some((f) => f.alive && f.hittable && f.y > 60);
    if (!diving && !(this.tideT >= 10 && any)) return;
    // (the tide waits for a Tiki that grants it)
    if (!tikis.length) return;
    this.tideDue = false;
    this.tide();
  }

  /** The tide rolls across the table behind the pizzas from the Tiki's side: every foot it reaches is washed back up
   *  to the top (bosses and mini-bosses knocked back; feet a fight moves by hand and friendly zombies left alone), and
   *  as it passes every pizza gets a slice back (one for each Tidal Tiki). */
  private tide(): void {
    const pies = this.h.granting('tidalWash');
    const src = pies[0];
    if (!src) return;
    const table = Math.min(...this.a.alivePizzas().map((p) => p.surfaceY - p.radius * TILT), src.surfaceY - src.radius * TILT);
    const dir = src.x <= W / 2 ? 1 : -1;
    const sc = 1.3;
    const t: Tide = { src, pies, dir, table, sc, x0: dir > 0 ? -520 : W + 520, x1: dir > 0 ? W + 520 : -520, ms: 1600, n: pies.length, light: this.h.bossFight() };
    this.view.tideIn(t);
    // each foot is washed up as the wave's front reaches it
    const cross = (x: number) => clamp((x - t.x0) / (t.x1 - t.x0), 0, 1);
    for (const f of this.a.allFeet()) {
      if (!f.alive || !f.hittable || f.zombieHold || f.puppet || f.brain.free) continue;
      // (the crest runs 260 px ahead of the wave's middle)
      const u = cross(f.cx - dir * 260 * sc);
      const ms = (Math.acos(1 - 2 * u) / Math.PI) * t.ms;
      this.clock.after(ms, () => this.wash(f, t.light));
    }
    // and as it passes each pizza, a slice back
    for (const p of this.a.alivePizzas()) {
      const u = cross(p.x - dir * 260 * sc);
      const ms = (Math.acos(1 - 2 * u) / Math.PI) * t.ms;
      this.clock.after(ms, () => {
        if (p.dead) return;
        this.h.heal(p, t.n);
        this.view.tideHeal(t, p);
      });
    }
  }

  private wash(f: FootState, light: boolean): void {
    if (!f.alive || !f.hittable || f.zombieHold || f.puppet || f.brain.free) return;
    this.view.washed(f, light);
    if (f.isBossLike) {
      f.knock(1400);
      return;
    }
    if (f.state === 'descend' || f.state === 'stomp') {
      // swept back up to the top (the lift slows as it rises and stops at the hover line, where it picks a new target)
      f.setState('lift');
      f.vy = -Math.sqrt(1400 * Math.max(40, f.y - HOVER_Y + 20));
    } else if (f.state === 'hover') {
      // (a hovering foot starts its wait over, and backs off a little: never down)
      f.stateT = 0;
      f.y = Math.min(f.y, Math.max(HOVER_Y - 30, f.y - 50));
    }
  }

  // ——— the scene ———

  /** The scene is going: a cannon not fired yet never fires. */
  clear(): void {
    for (const c of this.cannons) c.cut = true;
    this.cannons.clear();
  }
}
