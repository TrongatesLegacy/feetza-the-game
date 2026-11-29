// Act 3's Legendaries' rules (docs/pizza-plan.md, section 14), in the core (plain state, no Phaser: docs/core-split-plan.md,
// stage 4), run by the Legendary kit (src/game/pizzaLegends.ts). What they look and sound like is
// src/game/legendView3.ts: this file decides who, when and how hard; the view only draws what it's told.
//
// - Cosmic Crouton Supreme (croutonPortal): each landed smack has a 1% chance (enhanced 1.5%; copies add, at most 5%)
//   to open a crouton portal on the foot it hit. An ordinary foot is taken through it: it's a kill, paid and counted
//   like any (tips, kill counts, the meter, milestones; combo counts smacks, and the smack that opened it counted). A
//   boss or mini-boss is too big to go through: it takes ×10 instead (Legendary damage, scaled with the heat). Friendly
//   zombies and feet a fight moves by hand are left alone.
// - Roar Roast (hearthRoar): every 25 s of wave with a foot on the table (enhanced 17; two copies twice as often) the
//   Alpine Lodge's hearth roars up behind it: every foot reels, stunned 2 s (bosses, mini-bosses and feet a fight moves
//   by hand only slowed 40% for 2 s; a frozen foot stays frozen; friendly zombies left alone), and for 4 s every hit
//   does +30% (one roar's boost: copies don't stack it).
// - Black Olive Hole (blackHole): every 20 s of wave with a foot on the table (enhanced 13; two copies twice as often)
//   the olive at its centre rises into its lane and opens an event horizon for 2 s. Every foot on the table is pulled
//   towards it, hardest in its own lane and weaker with distance (the lane beside it a strong tug, the far side a
//   slight drift). An ordinary foot in its own lane under 30% health is swallowed whole (a kill, counted like the
//   portal's); every other foot caught in the pull takes ×5 near it, less further out (Legendary damage), and is flung
//   back to the top as the hole closes. Bosses and mini-bosses aren't dragged (their fights move them): they take the
//   hit and a knock. Friendly zombies, feet a fight moves by hand, unreachable feet (phased, buried, off the top) and
//   feet pinned by a set-piece are left alone. The pull holds a foot (it can't dive or stomp while it's caught).
//
// Gameplay randomness is rng.play (src/core/rng.ts; none is needed here), cosmetic crand (the view's); gameplay timing is on the
// game clock.

import { HOVER_Y, W } from '../config';
import { Action, Hit, Target, Unit } from '../effects';
import { easeOf } from './clock';
import type { FootState } from './foot';
import type { LegendArena, LegendHost } from './legendHost';
import type { PizzaState } from './pizza';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const cubicInOut = easeOf('Cubic.InOut');
const quadOut = easeOf('Quad.Out');

/** Seconds the event horizon stays open, and the olive's rise before it. */
export const HOLE_OPEN = 2;
export const HOLE_RISE = 0.45;

/** How hard the hole pulls a foot `lanes` lanes from its own (dx over the table's lane spacing): 1 in its own lane, 0.65
 *  in the next, a third two lanes over, 0.2 three over, 0.12 further (the far side's slight drift). */
const PULL = [1, 0.65, 0.33, 0.2, 0.12];
export function holePull(lanes: number): number {
  const d = Math.max(0, lanes - 0.35);
  const i = Math.min(PULL.length - 1, Math.floor(d));
  const j = Math.min(PULL.length - 1, i + 1);
  return PULL[i] + (PULL[j] - PULL[i]) * (d - Math.floor(d));
}

/** A crouton portal (or, on a boss, the blast): where it opens, the foot it's for, the Crouton it's from. */
export interface Portal {
  f: FootState;
  src: PizzaState;
  x: number;
  y: number;
  light: boolean;
  /** The scene went before it opened. */
  cut: boolean;
}

/** A foot caught in the hole's pull. */
export interface Caught {
  f: FootState;
  /** How hard it's pulled (holePull), how far of the way in it's dragged, and whether it's in the hole's own lane. */
  k: number;
  m: number;
  own: boolean;
  boss: boolean;
  /** Where it was (its sole) when the pull caught it. */
  x0: number;
  y0: number;
  /** Sucked in: no longer pulled (it's on its way into the hole). */
  gone: boolean;
}

/** An open Black Olive Hole: where it is (its pie's lane), how long it's been up, what it caught. */
export interface Hole {
  src: PizzaState;
  x: number;
  y: number;
  /** Seconds since the olive began to rise. */
  t: number;
  light: boolean;
  caught: Caught[];
  opened: boolean;
}

/** What Act 3's rules tell their view (src/game/legendView3.ts draws it). The view never writes the state. */
export interface Legends3Look {
  /** The pizzas a perk fires from light up (their moment, no quip). */
  fired: (pies: PizzaState[]) => void;
  /** A landed smack while the roar's boost is on: embers off the foot. */
  roarSparks: (f: FootState) => void;
  /** The crouton flies off to the foot and the portal starts to open round it. */
  portalStart: (po: Portal) => void;
  /** The portal opens (200 ms on): stars streak in. */
  portalOpen: (po: Portal) => void;
  /** The foot is taken through it (a kill), drawn in spinning. */
  portalTake: (po: Portal) => void;
  /** The portal snaps shut (760 ms on). */
  portalShut: (po: Portal) => void;
  /** A boss: the crouton flies to it and the portal opens behind it. */
  blastStart: (po: Portal) => void;
  /** The cosmic blast (200 ms on), before the hit; then the boss's flash (if it's still up) and its quip after it. */
  blastOpen: (po: Portal) => void;
  blastFlash: (po: Portal) => void;
  blastHit: (po: Portal) => void;
  /** The hearth's breath in (the roar comes 340 ms on). */
  roarBreath: (src: PizzaState, light: boolean) => void;
  /** THE ROAR: the hearth's flame, the blast of heat and its ripple. */
  roarBurst: (src: PizzaState, light: boolean) => void;
  /** FIRED UP (`any`: there were feet to reel). */
  firedUp: (any: boolean, light: boolean) => void;
  /** A foot hit by the roar: a hot gust off it (then, an ordinary one, its flash before its stun). */
  reeled: (f: FootState, light: boolean) => void;
  reelFlash: (f: FootState) => void;
  /** Every frame: the roar's ripple rolls out. */
  ripple: (dt: number) => void;
  /** The olive comes out of its pie. */
  holeUp: (h: Hole) => void;
  /** The olive's rise into the lane (`u`: 0…1, eased). */
  holeRise: (h: Hole, u: number) => void;
  /** The olive's gone: the horizon is about to open (before the pull catches anyone). */
  holeOpening: (h: Hole) => void;
  /** A foot caught as the horizon opens. */
  caught: (h: Hole, c: Caught) => void;
  /** The horizon has opened (after the catch). */
  holeOpened: (h: Hole) => void;
  /** Every frame it's open: `t` seconds since it opened, `on` how open (0…1). */
  holeStep: (h: Hole, t: number, on: number, dt: number) => void;
  /** A caught foot dragged towards it (`e`: the pull's eased reach), after it's moved. */
  pulled: (h: Hole, c: Caught, e: number, dt: number) => void;
  /** A caught foot let go (its pose put back). */
  letGo: (c: Caught) => void;
  /** A caught foot about to be swallowed (its lean put back), and swallowed. */
  swallowing: (c: Caught) => void;
  swallowed: (h: Hole, c: Caught) => void;
  /** The horizon closes (`quiet`: the wave ended). */
  holeClose: (h: Hole, quiet: boolean) => void;
  /** A foot flung out as it closes (after its hit). */
  flung: (h: Hole, c: Caught) => void;
  flungQuip: (h: Hole) => void;
  /** The scene is going: the open hole (if any) goes at once. */
  clear: (h: Hole | null) => void;
}

export class Act3Legends {
  private a: LegendArena;
  private h: LegendHost;
  readonly view: Legends3Look;
  /** Roar Roast: seconds of wave (with a foot on the table) since the last roar (it carries over); the boost's end. */
  roarT = 0;
  roarUntil = -99;
  /** Black Olive Hole: seconds of wave (with a foot on the table) since the last hole (it carries over). */
  holeT = 0;
  private hole: Hole | null = null;
  /** The portals not open yet (the scene going cuts them). */
  private portals = new Set<Portal>();

  constructor(arena: LegendArena, host: LegendHost, view: Legends3Look) {
    this.a = arena;
    this.h = host;
    this.view = view;
  }

  private get clock() {
    return this.a.clock();
  }

  /** A foot a perk may move or take: on the table and reachable, not a friendly zombie or one a fight moves by hand. */
  private reachable(f: FootState): boolean {
    return f.alive && f.hittable && !f.zombieHold && !f.puppet && !f.brain.free && !f.pinned && f.y > 0;
  }

  runStart(): void {
    this.roarT = 0;
    this.roarUntil = -99;
    this.holeT = 0;
  }

  /** The wave closes: the roar's boost ends with its wave. */
  roarEnd(): void {
    this.roarUntil = -99;
  }

  /** The wave closes: an open hole closes as the wave clears. */
  holeEnd(): void {
    if (this.hole) this.closeHole(this.hole, true);
  }

  /** Is a Black Olive Hole open now? */
  holeOpen(): boolean {
    return !!this.hole;
  }

  /** Every frame: Roar Roast's and Black Olive Hole's timers (one frame's look at the field for both, as they always
   *  had: a roar can't change whether the hole's clock runs this frame). */
  timersTick(dt: number): void {
    const roar = this.h.c('hearthRoar');
    const bh = this.h.c('blackHole');
    if (roar > 0 || bh > 0) {
      let on = false;
      for (const f of this.a.allFeet()) if (f.alive && f.hittable && f.y > 60) {
        on = true;
        break;
      }
      this.timers(dt, roar, bh, on);
    }
  }

  /** Every frame: an open hole pulls. */
  holeStep(dt: number): void {
    if (this.hole) this.holeTick(this.hole, dt);
  }

  /** Every frame: the roar's ripple rolls out. */
  rippleStep(dt: number): void {
    this.view.ripple(dt);
  }

  private timers(dt: number, roar: number, bh: number, on: boolean): void {
    // Roar Roast: every 25 s (two pies: 12.5) of wave with a foot on the table
    if (roar > 0) {
      if (on) this.roarT += dt;
      if (this.roarT >= 25 / roar && on) {
        this.roarT = 0;
        this.roar();
      }
    }
    // Black Olive Hole: every 20 s (two pies: 10) with a foot on the table, one hole at a time
    if (bh > 0 && !this.hole) {
      if (on) this.holeT += dt;
      if (this.holeT >= 20 / bh && this.a.allFeet().some((f) => this.reachable(f))) {
        this.holeT = 0;
        this.openHole();
      }
    }
  }

  /** Every hit's multiplier from these perks now: the roar's +30%. */
  damageMult(): number {
    return this.a.now() < this.roarUntil ? 1.3 : 1;
  }

  /** Roar Roast's boost is on. */
  roaring(): boolean {
    return this.a.now() < this.roarUntil;
  }

  // ════════════════════════════ Cosmic Crouton Supreme ════════════════════════════

  /** A smack landed on f: Roar Roast's boost shows on the smacks it strengthens. */
  roarSparks(f: FootState): void {
    if (this.roaring() && f.alive) this.view.roarSparks(f);
  }

  /** A smack's 1% (enhanced 1.5%, copies add; rolled on the bus) came up: the crouton opens a portal on f (a boss takes
   *  ×10 instead). */
  portalOn(f: FootState): void {
    const pies = this.h.granting('croutonPortal');
    const src = pies[0];
    if (!src) return;
    this.view.fired(pies);
    if (f.isBossLike) this.croutonBlast(f, src);
    else this.portal(f, src);
  }

  /** An ordinary foot taken through the portal: it opens round the foot, the foot is sucked in, and the portal snaps
   *  shut. A kill. */
  private portal(f: FootState, src: PizzaState): void {
    // (kept fully on screen; the foot is held while the portal opens)
    const po: Portal = { f, src, x: clamp(f.cx, 150, W - 150), y: Math.max(f.cy + 10, 170), light: this.h.bossFight(), cut: false };
    f.brain.portal = 1;
    f.stunT = Math.max(f.stunT, 0.25);
    this.portals.add(po);
    this.view.portalStart(po);
    this.clock.after(200, () => {
      this.portals.delete(po);
      if (po.cut) {
        f.brain.portal = 0;
        return;
      }
      this.view.portalOpen(po);
      // the foot goes: a kill (unless it's slipped out of reach meanwhile)
      if (!f.alive) return;
      if (!this.reachable(f)) {
        f.brain.portal = 0;
        return;
      }
      this.h.kill(f);
      if (f.alive) {
        // (a foot that comes back from a killing blow is spat out)
        f.brain.portal = 0;
        f.knock(900);
        return;
      }
      this.view.portalTake(po);
    });
    // the snap shut
    this.clock.after(760, () => {
      if (!po.cut) this.view.portalShut(po);
    });
  }

  /** A boss is too big for the portal: it opens behind it and a cosmic blast hits it for ×10 (Legendary-scaled). */
  private croutonBlast(f: FootState, src: PizzaState): void {
    const po: Portal = { f, src, x: f.cx, y: f.cy, light: this.h.bossFight(), cut: false };
    this.portals.add(po);
    this.view.blastStart(po);
    this.clock.after(200, () => {
      this.portals.delete(po);
      if (po.cut) return;
      this.view.blastOpen(po);
      if (!f.alive) return;
      this.view.blastFlash(po);
      this.h.strike(f, 'croutonPortal', Action.Damage(Hit.Legend(Unit.Mult(10)), Target.Struck).Knock(Unit.Amount(300)));
      this.view.blastHit(po);
    });
  }

  // ════════════════════════════ Roar Roast ════════════════════════════

  /** The Lodge's hearth roars up behind the Roast: a breath in, then the roar, every foot reeling (stunned 2 s; bosses
   *  slowed), and every hit +30% for 4 s. */
  private roar(): void {
    const pies = this.h.granting('hearthRoar');
    const src = pies[0];
    if (!src) return;
    const light = this.h.bossFight();
    this.view.fired(pies);
    this.view.roarBreath(src, light);
    this.clock.after(340, () => {
      this.view.roarBurst(src, light);
      // every foot reels
      const feet = this.a.allFeet().filter((f) => f.alive && f.hittable && f.y > 0 && !f.zombieHold);
      for (const f of feet) {
        const d = Math.hypot(f.cx - src.x, f.cy - src.surfaceY);
        this.clock.after(Math.min(380, d * 0.25), () => this.reel(f, light));
      }
      // FIRED UP: +30% for 4 s
      this.roarUntil = this.a.now() + 4;
      this.view.firedUp(feet.length > 0, light);
    });
  }

  /** A foot hit by the roar: stunned 2 s (bosses and fights' feet slowed 40%). */
  private reel(f: FootState, light: boolean): void {
    if (!f.alive || !f.hittable || f.zombieHold) return;
    this.view.reeled(f, light);
    if (f.isBossLike || f.puppet || f.brain.free) {
      // (only a slow about to run out is replaced: a longer one is never made stronger)
      if (!f.type.traits.includes('immuneSlow') && (f.slowT <= 2 || f.slowPct >= 0.4)) {
        if (f.slowT <= 2) f.slowPct = 0.4;
        f.slowT = Math.max(f.slowT, 2);
      }
      return;
    }
    this.view.reelFlash(f);
    if (!(f.stunT > 0 && f.frozen)) f.stun(2);
    f.knock(300);
  }

  // ════════════════════════════ Black Olive Hole ════════════════════════════

  /** The olive rises out of the pie into its lane and opens the event horizon there. */
  private openHole(): void {
    const pies = this.h.granting('blackHole');
    // (from the pie whose lane has the most feet in it: any of them would do, this is the best show)
    const src = pies.slice().sort((p, q) => this.laneCount(q) - this.laneCount(p))[0];
    if (!src) return;
    this.view.fired(pies);
    // (in its lane, between the hover line and the table: its pull's lensing stops short of the pies and their bars)
    const h: Hole = { src, x: clamp(src.x, 160, W - 160), y: src.surfaceY - src.radius * 0.5 - 290, t: 0, light: this.h.bossFight(), caught: [], opened: false };
    this.view.holeUp(h);
    this.hole = h;
  }

  private laneCount(p: PizzaState): number {
    return this.a.allFeet().filter((f) => this.reachable(f) && Math.abs(f.cx - p.x) < p.radius * 1.2).length;
  }

  private holeTick(h: Hole, dt: number): void {
    h.t += dt;
    // the olive's rise: up out of the pie into the lane (anticipation)
    if (h.t < HOLE_RISE) {
      this.view.holeRise(h, cubicInOut(h.t / HOLE_RISE));
      return;
    }
    if (!h.opened) {
      h.opened = true;
      this.view.holeOpening(h);
      this.capture(h);
      this.view.holeOpened(h);
    }
    const t = h.t - HOLE_RISE;
    const open = Math.min(1, t / 0.3);
    const close = t > HOLE_OPEN - 0.3 ? Math.max(0, (HOLE_OPEN - t) / 0.3) : 1;
    this.view.holeStep(h, t, open * close, dt);
    this.pull(h, Math.min(1, t / 0.9), dt);
    if (t >= HOLE_OPEN) this.closeHole(h, false);
  }

  /** The table's lane spacing: the average gap between the pizzas (a lone pizza: a fifth of the table). */
  private laneGap(): number {
    const xs = this.a.alivePizzas().map((p) => p.x).sort((p, q) => p - q);
    if (xs.length < 2) return W / 5;
    return (xs[xs.length - 1] - xs[0]) / (xs.length - 1);
  }

  /** Every foot it can reach is caught as the horizon opens. */
  private capture(h: Hole): void {
    const gap = this.laneGap();
    for (const f of this.a.allFeet()) {
      if (!this.reachable(f)) continue;
      const lanes = Math.abs(f.cx - h.x) / gap;
      const k = holePull(lanes);
      // (dragged all the way in its own lane; across the table a tug that falls off fast: the next lane well over
      // towards it, the far side a drift)
      const dist = Math.hypot(h.x - f.x, h.y - 44 - f.y) || 1;
      const m = lanes < 0.35 ? 1 : Math.min(Math.pow(k, 1.8), (600 * Math.pow(k, 1.5)) / dist);
      const c: Caught = { f, k, m, own: lanes < 0.35, boss: f.isBossLike, x0: f.x, y0: f.y, gone: false };
      h.caught.push(c);
      this.view.caught(h, c);
      if (!c.boss) {
        // (held: it can't dive or stomp while it's caught, by a short stun topped up each frame; its own stun or
        // freeze, or one it's given while held, carries on after)
        f.stunT = Math.max(f.stunT, 0.2);
        if (f.state === 'descend' || f.state === 'stomp' || f.state === 'lift') f.vy = 0;
      }
    }
  }

  /** The pull, `u` (0…1) of the way in: each foot dragged towards the hole by its pull; an ordinary foot in its own
   *  lane under 30% health is swallowed. */
  private pull(h: Hole, u: number, dt: number): void {
    const e = quadOut(u);
    // (the soles go to just above the horizon: the feet's bodies sit on its rim)
    const tx = h.x;
    const ty = h.y - 44;
    for (const c of h.caught) {
      const f = c.f;
      if (c.gone) continue;
      if (c.boss) continue;
      // (a foot that died, or stopped being one the hole can move (a friendly zombie now, pinned or moved by a fight,
      // phased or buried), is let go, its pose put back)
      if (!f.alive || !this.reachable(f)) {
        c.gone = true;
        this.view.letGo(c);
        continue;
      }
      const jit = c.own ? Math.sin(h.t * 40 + c.x0) * 4 * e : 0;
      f.x = c.x0 + (tx - c.x0) * c.m * e + jit;
      f.y = c.y0 + (ty - c.y0) * c.m * e;
      f.stunT = Math.max(f.stunT, 0.2);
      this.view.pulled(h, c, e, dt);
      if (c.own && u > 0.55 && !f.isBossLike && f.hp / f.maxHp < 0.3) this.swallow(h, c);
    }
  }

  /** Swallowed whole: a kill, the foot drawn into the black. */
  private swallow(h: Hole, c: Caught): void {
    const f = c.f;
    c.gone = true;
    this.view.swallowing(c);
    this.h.kill(f);
    if (f.alive) {
      // (a foot that comes back from a killing blow is spat back out with the rest)
      c.gone = false;
      return;
    }
    this.view.swallowed(h, c);
  }

  /** The horizon closes: everything still caught is flung back to the top, hit ×5 near it (less further out).
   *  `quiet`: the wave ended (no hits). */
  private closeHole(h: Hole, quiet: boolean): void {
    this.hole = null;
    this.view.holeClose(h, quiet);
    let hits = 0;
    for (const c of h.caught) {
      const f = c.f;
      if (c.gone || !f.alive) continue;
      if (!c.boss) {
        this.view.letGo(c);
        // (the pull's hold ends; a longer stun or freeze, its own or one given while it was held, carries on)
        if (f.stunT <= 0.3) f.stunT = 0.01;
      }
      if (!quiet && f.hittable) {
        this.h.strike(f, 'blackHole', Action.Damage(Hit.Legend(Unit.Mult(5)), Target.Struck).Knock(Unit.Amount(0)), c.k);
        hits++;
      }
      if (!f.alive) continue;
      if (c.boss) {
        if (!quiet) f.knock(1400 * c.k);
        continue;
      }
      if (!quiet) this.view.flung(h, c);
      // flung back up to the top (the lift slows as it rises and stops at the hover line, where it picks a new target)
      f.setState('lift');
      f.vy = -Math.sqrt(1400 * Math.max(40, f.y - HOVER_Y + 20)) * (0.7 + 0.3 * c.k);
    }
    if (hits) this.view.flungQuip(h);
  }

  // ——— the scene ———

  clear(): void {
    for (const po of this.portals) po.cut = true;
    this.portals.clear();
    this.view.clear(this.hole);
    this.hole = null;
  }
}
