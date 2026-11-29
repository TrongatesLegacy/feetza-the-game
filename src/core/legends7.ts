// Act 7's Legendaries' rules (docs/pizza-plan.md, section 19), in the core (plain state, no Phaser: docs/core-split-plan.md,
// stage 4), run by the Legendary kit (src/game/pizzaLegends.ts), which calls in at each moment their pizzas declare
// (their numbers: ACT7, src/data/perkVocab.ts) and lends its helpers. What they look and sound like is
// src/game/legendView7.ts: this file decides who, when and how hard; the view only draws what it's told, from the
// plain state objects here (gameplay never reads a picture).
//
// - Doom Gauntlet (doomShockwave): whenever the peel's meter fires (the Peel Slam as it lands, a pressed meter ability,
//   one that goes off by itself as its meter fills: the pizzas' Slam moment) Doomstomp's gauntlet sends a shockwave
//   out from the peel through every foot on the field, reaching each as the ring does (the furthest 0.45 s later):
//   ×20 each (a Legendary hit, scaled with the heat, × the table's strength: enhanced ×30). Ordinary feet are knocked
//   back; bosses, mini-bosses (their echoes and twins), puppets and free feet only take the hit. Friendly zombies and
//   feet being carried off are left alone. A peel whose ability has no meter (a timer, a kill's, a smack's) never
//   fires it.
// - Star-Spangled Crust (shieldRicochet): every 10 s of feet on the table (÷ the table's strength) the peel throws
//   Captain Pizzeria's shield at the foot nearest a pizza; it ricochets on to the nearest foot it hasn't hit, 5 hits
//   in all, ×3 each (a Legendary hit), then flies back to the peel. Its flight is the rules' own (a clock tween moving
//   a plain state object, its target read from the feet's state each frame); a foot that's gone or out of reach
//   before it lands is passed over for the next. Ordinary feet are knocked back a little; bosses only take the hit.
//   It never targets friendly zombies, puppets, free feet or feet being carried off. One shield in the air at a time.
// - Midnight Slice (nightMark): on night stages (src/data/nightStages.ts, by the wave's backdrop) every foot on the
//   field is marked: ×1.5 damage taken (its extra × the table's strength), held each frame its aura holds (the
//   pizzas' runner's Action.Mark: holdMark, src/effects/status.ts). The strongest mark a foot has counts, so it never
//   multiplies with a peel's mark. As a night stage's wave starts, night falls over the table (its showpiece).
//
// Gameplay randomness is rng.play (src/core/rng.ts; none is needed here), cosmetic crand (the view's); gameplay timing is on the
// game clock (clockOf), never a Phaser tween.

import type { PizzaPerk } from '../data/pizzaNames';
import { Action, Hit, Target } from '../effects';
import { ordinaryFoot } from '../effects/status';
import type { FootState } from './foot';
import type { LegendArena, LegendHost } from './legendHost';
import type { PizzaState } from './pizza';
import { ACT7 } from '../data/perkVocab';
import { NIGHT_PLACES } from '../data/nightStages';
import { backdropFor } from '../game/Run';

/** Doom Gauntlet's shockwave: where it went out from, how far it reaches, who it's hit so far (its ring is the
 *  view's, grown over `ms`). */
export interface Shock {
  x: number;
  y: number;
  reach: number;
  ms: number;
  hit: FootState[];
  light: boolean;
}

/** Star-Spangled Crust's shield in flight: where it is now, the foot it's flying at, the feet it's hit, and whether
 *  it's on its way back to the peel. */
export interface Shield {
  x: number;
  y: number;
  target: FootState | null;
  hit: FootState[];
  back: boolean;
  light: boolean;
}

/** What Act 7's rules tell their view (src/game/legendView7.ts draws it): each moment, with the plain state objects
 *  above. The view never writes them. */
export interface Legends7Look {
  shockStart: (s: Shock) => void;
  shockHit: (s: Shock, f: FootState) => void;
  shieldThrow: (s: Shield) => void;
  shieldHop: (s: Shield, f: FootState) => void;
  shieldHome: (s: Shield) => void;
  nightFall: (ps: PizzaState[], light: boolean) => void;
  nightMarked: (f: FootState) => void;
  clear: () => void;
}

/** Is wave n on a night stage (its backdrop one of the game's night places)? */
export const nightStageAt = (n: number): boolean => NIGHT_PLACES.has(backdropFor(n));

export class Act7Legends {
  private a: LegendArena;
  private h: LegendHost;
  readonly view: Legends7Look;
  /** Star-Spangled Crust: the shield in the air (one at a time). */
  private shield: Shield | null = null;
  /** The shockwaves going out now (their hits still to land; dropped with the run). */
  private shocks = new Set<Shock>();

  constructor(arena: LegendArena, host: LegendHost, view: Legends7Look) {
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

  /** A foot the shockwave and the shield reach: on the field and hittable, not a friendly zombie or a foot being
   *  carried off. */
  private reachable(f: FootState): boolean {
    return f.alive && f.hittable && !f.zombieHold && !f.brain.portal && !f.brain.pigeon && f.y > 0;
  }

  // ════════════════════════════ Doom Gauntlet ════════════════════════════

  /** The peel's meter fired (Effect.Charged on the pizza): the shockwave goes out from the peel, reaching each foot as
   *  its ring does. `k`: the table's strength. */
  shock(perk: PizzaPerk, k: number): boolean {
    const o = this.a.peelPoint();
    const feet = this.a.allFeet().filter((f) => this.reachable(f));
    const dist = (f: FootState) => Math.hypot(f.cx - o.x, f.cy - o.y);
    const reach = Math.max(260, ...feet.map(dist));
    const s: Shock = { x: o.x, y: o.y, reach, ms: ACT7.shockFor * 1000, hit: [], light: this.h.bossFight() };
    this.shocks.add(s);
    this.view.shockStart(s);
    for (const f of feet)
      this.clock.after((dist(f) / reach) * s.ms, () => {
        if (!this.shocks.has(s) || !this.reachable(f)) return;
        this.h.strike(f, perk, Action.Damage(Hit.Legend(ACT7.shock), Target.Struck), k);
        s.hit.push(f);
        // (an ordinary foot is thrown back by it; a boss, a puppet or a free foot only takes the hit)
        if (f.alive && ordinaryFoot(f)) f.knock(ACT7.shockKnock);
        this.view.shockHit(s, f);
      });
    this.clock.after(s.ms + 50, () => this.shocks.delete(s));
    return true;
  }

  // ════════════════════════════ Star-Spangled Crust ════════════════════════════

  /** A foot the shield can be thrown at: reachable, and one a Legendary may move (never a puppet or a free foot). */
  private shieldable(f: FootState): boolean {
    return this.reachable(f) && !f.puppet && !f.brain.free;
  }

  /** Its timer is due (Effect.Every; front: the foot nearest a pizza): the peel throws the shield at it. */
  throwShield(front: FootState, perk: PizzaPerk): boolean {
    if (this.shield || !this.shieldable(front)) return false;
    const o = this.a.peelPoint();
    const s: Shield = { x: o.x, y: o.y, target: front, hit: [], back: false, light: this.h.bossFight() };
    this.shield = s;
    this.view.shieldThrow(s);
    this.fly(s, perk);
    return true;
  }

  /** The next leg of its flight: at its target (read from the target's state each step, so it follows the foot), or
   *  home to the peel. */
  private fly(s: Shield, perk: PizzaPerk): void {
    if (this.shield !== s) return;
    const goal = () => (s.back || !s.target ? this.a.peelPoint() : { x: s.target.cx, y: s.target.cy });
    const g0 = goal();
    const d = Math.hypot(g0.x - s.x, g0.y - s.y);
    const ms = Math.min(340, Math.max(110, (d / 1800) * 1000));
    const x0 = s.x;
    const y0 = s.y;
    const leg = { u: 0 };
    this.clock.tween({
      targets: leg,
      u: 1,
      duration: ms,
      onUpdate: () => {
        if (this.shield !== s) return;
        const g = goal();
        s.x = x0 + (g.x - x0) * leg.u;
        s.y = y0 + (g.y - y0) * leg.u;
      },
      onComplete: () => this.land(s, perk),
    });
  }

  /** It reaches the end of a leg: a hit and on to the next foot, or home. */
  private land(s: Shield, perk: PizzaPerk): void {
    if (this.shield !== s) return;
    if (s.back) {
      this.shield = null;
      this.view.shieldHome(s);
      return;
    }
    const f = s.target;
    if (f && this.shieldable(f)) {
      this.h.strike(f, perk, Action.Damage(Hit.Legend(ACT7.shieldHit), Target.Struck));
      s.hit.push(f);
      if (f.alive && ordinaryFoot(f)) f.knock(ACT7.shieldKnock);
      this.view.shieldHop(s, f);
    }
    // (the next: the nearest foot it hasn't hit; none left, or its hits done, it flies home)
    const next = s.hit.length >= ACT7.shieldHits ? null : this.nearestUnhit(s);
    s.target = next;
    if (!next) s.back = true;
    this.fly(s, perk);
  }

  private nearestUnhit(s: Shield): FootState | null {
    let best: FootState | null = null;
    let bd = Infinity;
    for (const f of this.a.allFeet()) {
      if (!this.shieldable(f) || s.hit.includes(f)) continue;
      const d = Math.hypot(f.cx - s.x, f.cy - s.y);
      if (d < bd) {
        bd = d;
        best = f;
      }
    }
    return best;
  }

  /** Is the shield in the air (the STATS tab, the tests)? */
  shieldOut(): Shield | null {
    return this.shield;
  }

  // ════════════════════════════ Midnight Slice ════════════════════════════

  /** A wave starts: on a night stage night falls over the table (each Midnight Slice's flag, for its aura; and its
   *  moment, when one grants). The marks themselves are its aura's (Action.Mark, held each frame). */
  nightFall(perk: PizzaPerk): void {
    const night = nightStageAt(this.h.run().wave);
    for (const p of this.a.allPizzas()) if (p.type.perk === perk) p.flags.night = night ? 1 : 0;
    const pies = this.h.granting(perk);
    if (night && pies.length) this.view.nightFall(pies, this.h.bossFight());
  }

  // ——— the scene ———

  clear(): void {
    this.shield = null;
    this.shocks.clear();
    this.view.clear();
  }
}
