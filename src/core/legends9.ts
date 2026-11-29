// Act 9's Legendaries' rules (docs/pizza-plan.md, section 21), in the core (plain state, no Phaser: docs/core-split-plan.md,
// stage 4), run by the Legendary kit (src/game/pizzaLegends.ts), which calls in at each moment their pizzas declare
// (their numbers: ACT9, src/data/perkVocab.ts) and lends its helpers. What they look and sound like is
// src/game/legendView9.ts: this file decides who, when and how hard; the view only draws what it's told, from the
// plain state objects here (gameplay never reads a picture).
//
// - Gorgon's Last Look (lastLook): a foot whose stomp lands on it (Effect.OnStomp: after every defence, so a stomp a
//   wall, a shield, Granite Crust or Cathedral Crust's stone blocks never meets it, and it never spends a defence)
//   meets Medusa's last look. An ordinary foot is turned to stone for 5 s (the shared Status.Stone, declared on the
//   pizza before this) and recoils 200 px up off the pie as it sets, so the statue never stands over the pie's face;
//   every foot it looks at, bosses and mini-bosses too, takes ×3 from everything for the 5 s (Factor.LastLook; its
//   extra × the stomped pie's strength: enhanced ×4). Bosses, mini-bosses (their echoes and twins), puppets and free
//   feet aren't stoned or moved: their fights' moves stand; they only carry the curse. A second look on a foot
//   starts its 5 s again (never a bigger number than the strongest look on it).
// - Ariadne's Thread (threadWander): each dive on it (a foot starting down at it) is rolled once: 50% (× the pie's
//   strength: enhanced 75%) that the foot loses its way. It turns from the dive and wanders off the table along her
//   thread: a 2.2 s move on the game clock (a `Wander` state object, its place written to the foot's own state each
//   step; the foot is held as a puppet meanwhile, so nothing else moves or takes it), and as it leaves the table it's
//   a kill, paid and counted like any (as the pigeon's carry-off: Pigeon King's Catch). Smacked to death on the way, it
//   dies as any foot. Never a boss or mini-boss (their echoes and twins), a friendly zombie, a puppet, a free foot, a
//   pinned foot, one waiting for a lane or one already being taken (a portal, the pigeon's talons).
// - Triple Crown (tripleBark): every 9 s of feet on the table (÷ the table's strength) Cerberus's three heads bark:
//   three different feet, picked at random (rng.play), each hit ×4 (a Legendary hit, scaled with the heat: it never
//   crits or chains) a head after the other; an ordinary foot is stunned 2 s, bosses and mini-bosses only take the hit.
//   Never a friendly zombie, a puppet, a free foot or a foot being carried off or wandering; fewer than three feet
//   out, a head for each.
//
// Gameplay randomness is rng.play (src/core/rng.ts; the thread's roll, the heads' picks), cosmetic crand (the view's); gameplay
// timing is on the game clock (clockOf), never a Phaser tween.

import { W } from '../config';
import type { PizzaPerk } from '../data/pizzaNames';
import { Action, Hit, Target } from '../effects';
import { ordinaryFoot } from '../effects/status';
import { grantsPerk } from '../effects/trigger';
import type { FootState } from './foot';
import type { LegendArena, LegendHost } from './legendHost';
import type { PizzaState } from './pizza';
import { ACT9 } from '../data/perkVocab';
import { rng } from './rng';

/** Medusa's last look on a foot: until when, how hard it takes (×3, more with the strength), whether it's stone (an
 *  ordinary foot) or only cursed (a boss). */
export interface Petrify {
  perk: PizzaPerk;
  f: FootState;
  pie: PizzaState;
  until: number;
  mult: number;
  stone: boolean;
  light: boolean;
}

/** A foot lost on Ariadne's thread: where it started, where it walks off, how far along (u: 0 → 1, tweened on the
 *  game clock), and the side it leaves by. */
export interface Wander {
  perk: PizzaPerk;
  f: FootState;
  pie: PizzaState;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  u: number;
  side: number;
  light: boolean;
  /** Let go on the way (beaten or zombified): its thread already dropped. */
  dropped?: boolean;
}

/** Cerberus's bark: the feet its three heads went for (in order), and the pies it came from. */
export interface Bark {
  perk: PizzaPerk;
  pies: PizzaState[];
  heads: FootState[];
  light: boolean;
}

/** What Act 9's rules tell their view (src/game/legendView9.ts draws it): each moment, with the plain state objects
 *  above. The view never writes them. */
export interface Legends9Look {
  /** Medusa's last look lands on a foot (`fresh`: it wasn't under one already). */
  lastLook: (p: Petrify, fresh: boolean) => void;
  lookStep: (p: Petrify, now: number) => void;
  lookEnd: (p: Petrify) => void;
  threadLost: (w: Wander) => void;
  threadStep: (w: Wander) => void;
  /** It walked off the table (`off`: a kill) or was beaten on the way. */
  threadGone: (w: Wander, off: boolean) => void;
  barkRise: (b: Bark) => void;
  barkHit: (b: Bark, i: number, f: FootState) => void;
  clear: () => void;
}

export class Act9Legends {
  private a: LegendArena;
  private h: LegendHost;
  readonly view: Legends9Look;
  /** Gorgon's Last Look: the feet under her look now. */
  private looked = new Map<FootState, Petrify>();
  /** Ariadne's Thread: the feet whose dive has been rolled (until it ends), and the feet wandering off. */
  private rolled = new Set<FootState>();
  private wandering = new Map<FootState, Wander>();

  constructor(arena: LegendArena, host: LegendHost, view: Legends9Look) {
    this.a = arena;
    this.h = host;
    this.view = view;
  }

  private get clock() {
    return this.a.clock();
  }

  runStart(): void {
    this.clear();
  }

  // ════════════════════════════ Gorgon's Last Look ════════════════════════════

  /** A stomp landed on a Gorgon's Last Look (Effect.OnStomp, after its Status.Stone): the foot meets her last look.
   *  k: the stomped pie's strength. */
  lastLook(f: FootState, pie: PizzaState, perk: PizzaPerk, k: number): boolean {
    if (!f.alive || f.zombieHold) return false;
    const now = this.a.now();
    const mult = 1 + (ACT9.look - 1) * k;
    const had = this.looked.get(f);
    const stone = ordinaryFoot(f);
    const p: Petrify = had ?? { perk, f, pie, until: 0, mult: 1, stone, light: this.h.bossFight() };
    p.until = now + ACT9.lookFor;
    p.mult = Math.max(had && now < had.until ? had.mult : 1, mult);
    p.pie = pie;
    this.looked.set(f, p);
    // (the statue recoils up off the pie as it sets, so it never stands over the pie's face: an ordinary foot only,
    // held where it stops by its stone)
    if (stone && !had) {
      const up = Math.max(80, f.y - ACT9.lookRecoil);
      // (lifting: as the stone wears off it goes on up, never into a second stomp from up there)
      if (f.state === 'stomp' || f.state === 'descend') {
        f.setState('lift');
        f.vy = 0;
      }
      this.clock.tween({ targets: f, y: up, duration: 260, ease: 'Quad.Out' });
    }
    this.view.lastLook(p, !had);
    return true;
  }

  /** What a foot takes now from her look (Factor.LastLook: ×3 while it lasts). */
  lookMult(f: FootState): number {
    const p = this.looked.get(f);
    return p && this.a.now() < p.until ? p.mult : 1;
  }

  /** Every frame (a prop: it plays out after its pie goes): the looks wear off. */
  lookTick(): void {
    const now = this.a.now();
    for (const [f, p] of this.looked) {
      if (f.alive && now < p.until) {
        this.view.lookStep(p, now);
        continue;
      }
      this.looked.delete(f);
      this.view.lookEnd(p);
    }
  }

  /** The feet under her look now (the STATS tab, the tests). */
  looksNow(): readonly Petrify[] {
    return [...this.looked.values()];
  }

  // ════════════════════════════ Ariadne's Thread ════════════════════════════

  /** A foot that can lose its way: an ordinary one on the table, moved by nothing else. */
  private wanderable(f: FootState): boolean {
    return f.alive && f.hittable && ordinaryFoot(f) && !f.zombieHold && !f.pinned && !f.held && !f.brain.portal && !f.brain.pigeon && !this.wandering.has(f) && f.y > 60;
  }

  /** Every frame: each dive that's just started on a pie granting the thread is rolled, once. */
  threadWatch(perk: PizzaPerk): void {
    // (a foot that died mid-dive is let go of here, never held for the rest of the run)
    for (const f of this.rolled) if (!f.alive) this.rolled.delete(f);
    for (const f of this.a.allFeet()) {
      if (f.state !== 'descend') {
        this.rolled.delete(f);
        continue;
      }
      if (this.rolled.has(f)) continue;
      const p = f.target;
      if (!p || !grantsPerk(p, perk)) continue;
      this.rolled.add(f);
      if (!this.wanderable(f)) continue;
      if (rng.play() < Math.min(1, ACT9.threadChance * this.h.pk(p))) this.lose(f, p, perk);
    }
  }

  /** The foot loses its way: it turns from its dive and wanders off the table by the nearer side. */
  private lose(f: FootState, pie: PizzaState, perk: PizzaPerk): void {
    // (held as a puppet: its own steps stop, nothing else moves or takes it; hovering, so nothing sees it diving)
    f.puppet = true;
    f.vy = 0;
    f.setState('hover');
    const side = f.x < W / 2 ? -1 : 1;
    const w: Wander = { perk, f, pie, x0: f.x, y0: f.y, x1: side < 0 ? -ACT9.wanderOff : W + ACT9.wanderOff, y1: Math.max(330, f.y - 20), u: 0, side, light: this.h.bossFight() };
    this.wandering.set(f, w);
    this.view.threadLost(w);
    this.clock.tween({
      targets: w,
      u: 1,
      duration: ACT9.wanderFor * 1000,
      ease: 'Sine.In',
      onUpdate: () => {
        // (beaten on the way, or zombified as a friendly zombie mid-wander: it's no longer the thread's)
        if (!f.alive || f.zombieHold) {
          f.puppet = false;
          // (its thread drops at once, not left hanging where it was until the wander's time is up)
          if (!w.dropped) {
            w.dropped = true;
            this.view.threadGone(w, false);
          }
          return;
        }
        // (its place, in its state: it lifts out of the dive, then meanders off sideways, lost)
        const u = w.u;
        f.x = w.x0 + (w.x1 - w.x0) * u + Math.sin(u * Math.PI * 3) * 46 * (1 - u) * -w.side;
        f.y = w.y0 + (w.y1 - w.y0) * Math.min(1, u * 2.4) + Math.sin(u * Math.PI * 5) * 14 * (1 - u);
        this.view.threadStep(w);
      },
      onComplete: () => this.walkedOff(w),
    });
  }

  /** Off the table: a kill (paid and counted), unless it was beaten on the way or shrugs off the blow. */
  private walkedOff(w: Wander): void {
    const f = w.f;
    this.wandering.delete(f);
    if (!f.alive || f.zombieHold) {
      f.puppet = false;
      if (!w.dropped) this.view.threadGone(w, false);
      return;
    }
    // (being taken: nothing bites it, takes it again or raises it; its kill is paid at the table's edge, where its
    // tips can be seen, then it's gone off the side)
    f.brain.portal = 1;
    f.x = Math.min(W - ACT9.edgePay, Math.max(ACT9.edgePay, f.x));
    this.h.kill(f);
    if (f.alive) {
      // (back from a killing blow, Not Dead Yet: it finds its way back to the top of the table)
      f.brain.portal = 0;
      f.puppet = false;
      f.x = Math.min(W - 120, Math.max(120, w.x0));
      f.y = 60;
      f.setState('enter');
      this.view.threadGone(w, false);
      return;
    }
    f.puppet = false;
    this.view.threadGone(w, true);
  }

  /** The feet wandering off now (the tests). */
  wanderingNow(): readonly Wander[] {
    return [...this.wandering.values()];
  }

  // ════════════════════════════ Triple Crown ════════════════════════════

  /** A foot a head can bark at (the declaration's Barkable, checked again as the head lunges). */
  private barkable(f: FootState): boolean {
    return f.alive && f.hittable && !f.zombieHold && !f.puppet && !f.brain.free && !f.brain.portal && !f.brain.pigeon && f.y > 60;
  }

  /** The timer came round (Effect.Every): Cerberus's three heads bark at three different feet, picked at random. */
  bark(perk: PizzaPerk): boolean {
    const pool = this.a.allFeet().filter((f) => this.barkable(f));
    if (!pool.length) return false;
    const heads: FootState[] = [];
    while (heads.length < ACT9.barkHeads && pool.length) heads.push(pool.splice(Math.floor(rng.play() * pool.length), 1)[0]);
    const b: Bark = { perk, pies: this.h.granting(perk), heads, light: this.h.bossFight() };
    this.view.barkRise(b);
    heads.forEach((f, i) => {
      this.clock.after((ACT9.barkWind + i * ACT9.barkGap) * 1000, () => {
        // (a foot gone or out of reach by the time the head lunges: that head snaps at nothing)
        if (!this.barkable(f)) return;
        this.view.barkHit(b, i, f);
        this.h.strike(f, perk, Action.Damage(Hit.Legend(ACT9.bark), Target.Struck));
        // (stunned: an ordinary foot only; a boss's, a puppet's or a free foot's moves are their own)
        if (f.alive && ordinaryFoot(f)) this.h.strike(f, perk, Action.Stun(ACT9.barkStun, Target.Struck));
      });
    });
    return true;
  }

  // ——— the scene ———

  clear(): void {
    for (const f of this.wandering.keys()) f.puppet = false;
    this.wandering.clear();
    this.rolled.clear();
    this.looked.clear();
    this.view.clear();
  }
}
