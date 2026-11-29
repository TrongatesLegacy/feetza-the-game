// Act 5's Legendaries' rules (docs/pizza-plan.md, section 16), in the core (plain state, no Phaser: docs/core-split-plan.md,
// stage 4), run by the Legendary kit (src/game/pizzaLegends.ts),
// which calls in at each moment their pizzas declare (their numbers: ACT5, src/data/perkVocab.ts) and lends its helpers. What
// they look and sound like is src/game/legendView5.ts: this file decides who, when and how hard; the view only draws
// what it's told, from the plain state objects here (gameplay never reads a picture).
//
// - Queen's Glide (queenGlide): every smack that lands glides on to the next foot in its lane (the nearest other foot
//   within 120 px across of it) for ×0.5 (a Legendary hit, × the table's strength: enhanced ×0.75). The glide is its
//   own hit, not a smack: it never crits, chains, splashes or sets off anything a smack does (so it never glides on
//   again), and it doesn't knock the foot. A double smack's second hit is a smack, so it glides too; so does each foot
//   an area smack (Bigger Peel) reaches. It skates over on the game clock (a short flight, its hit as it lands) and
//   never reaches a friendly zombie or a foot being carried off.
// - Brain Freeze (brainFreeze): once a wave (one more for each pizza granting it), as any pizza drops to 3 slices or
//   fewer, whatever took them, Milkshake Max's brain freeze buries every foot: ordinary feet are frozen 4 s (enhanced
//   6 s; insulated boots shrug it off, a longer stun stands); bosses, mini-bosses, their echoes and twins and feet a
//   fight moves by hand only chill, 30% for 2 s, and only when nothing is slowing them (SlowStack.Untouched: a boss's
//   own slow is never touched). A pizza already at 3 or fewer doesn't set it off again until it's grown back above 3.
// - Kraken's Hoard (krakenHoard): each wave cleared without a stomp landing on it adds to its hoard, +5% damage a wave
//   (× its strength), up to 10 waves (+50%); a stomp that lands on it (not one a defence blocked) scatters the hoard
//   back to nothing, and that wave doesn't count. Its damage is a growing value on the run's ledger
//   (PizzaPerkKit.modifiers), so its card's NOW tag and the STATS tab read the ledger. Each copy keeps its own hoard
//   (an Echo Slice copying it too: its own stomps). The hoard is the pizza's (its flags, saved with the run).
//
// Gameplay randomness is rng.play (src/core/rng.ts; none is needed here), cosmetic crand (the view's); gameplay timing is on the
// game clock (clockOf), never a Phaser tween.

import type { PizzaPerk } from '../data/pizzaNames';
import { Action, Hit, SlowStack, Target } from '../effects';
import { ordinaryFoot, pickEnh } from '../effects/status';
import type { FootState } from './foot';
import type { LegendArena, LegendHost } from './legendHost';
import type { PizzaState } from './pizza';
import { ACT5 } from '../data/perkVocab';

/** A glide on its way from the smacked foot to the next in its lane: tweened on the game clock (u: 0 → 1). */
export interface Glide {
  from: FootState;
  to: FootState;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  u: number;
  light: boolean;
}

/** Brain Freeze's moment: the pizza that dropped, the pizza whose freeze it was, who froze and who only chilled. */
export interface Avalanche {
  dropped: PizzaState;
  src: PizzaState;
  frozen: FootState[];
  chilled: FootState[];
  sec: number;
  light: boolean;
}

/** What Act 5's rules tell their view (src/game/legendView5.ts draws it): each moment, with the plain state objects
 *  above. The view never writes them. */
export interface Legends5Look {
  glideOut: (g: Glide, pies: PizzaState[]) => void;
  glideAt: (g: Glide) => void;
  glideHit: (g: Glide, beaten: boolean) => void;
  glideMiss: (g: Glide) => void;
  avalanche: (av: Avalanche) => void;
  hoardGrow: (p: PizzaState, pct: number, light: boolean) => void;
  hoardFull: (p: PizzaState, light: boolean) => void;
  hoardScatter: (p: PizzaState, n: number, light: boolean) => void;
  clear: () => void;
}

export class Act5Legends {
  private a: LegendArena;
  private h: LegendHost;
  readonly view: Legends5Look;
  /** Brain Freeze: freezes used this wave. */
  freezesUsed = 0;
  /** Brain Freeze: each pizza above 3 slices at the last look (so a drop is seen once, as it happens). */
  private above = new WeakMap<PizzaState, boolean>();
  /** When the table was last looked at (game seconds): after a gap (the perk off, the shop) it's looked at afresh. */
  private watchAt = -99;

  constructor(arena: LegendArena, host: LegendHost, view: Legends5Look) {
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

  // ════════════════════════════ Queen's Glide ════════════════════════════

  /** A foot the glide may reach: on the table and hittable, not a friendly zombie or a foot being carried off. */
  private glidable(f: FootState): boolean {
    return f.alive && f.hittable && !f.zombieHold && !f.brain.portal && !f.brain.pigeon && f.y > 40;
  }

  /** A smack landed on f (Effect.OnSmack, at the table's strength k): it glides on to the next foot in its lane. */
  glide(f: FootState, k: number, pies: PizzaState[]): boolean {
    let best: FootState | null = null;
    let bd = Infinity;
    for (const o of this.a.allFeet()) {
      if (o === f || !this.glidable(o) || Math.abs(o.cx - f.cx) > ACT5.lane) continue;
      // (the next along the lane: the nearest up or down it, then across)
      const d = Math.abs(o.cy - f.cy) + Math.abs(o.cx - f.cx) * 0.25;
      if (d < bd) {
        bd = d;
        best = o;
      }
    }
    if (!best) return false;
    const to = best;
    const g: Glide = { from: f, to, x0: f.cx, y0: f.cy, x1: to.cx, y1: to.cy, u: 0, light: this.h.bossFight() };
    this.view.glideOut(g, pies);
    const dist = Math.hypot(g.x1 - g.x0, g.y1 - g.y0);
    this.clock.tween({
      targets: g,
      u: 1,
      duration: Math.min(240, 110 + dist * 0.3),
      ease: 'Sine.InOut',
      onUpdate: () => {
        // (it skates to where the foot is now)
        if (to.alive) {
          g.x1 = to.cx;
          g.y1 = to.cy;
        }
        this.view.glideAt(g);
      },
      onComplete: () => {
        if (!this.glidable(to)) {
          this.view.glideMiss(g);
          return;
        }
        this.h.strike(to, 'queenGlide', Action.Damage(Hit.Legend(ACT5.glide), Target.Struck), k);
        this.view.glideHit(g, !to.alive);
      },
    });
    return true;
  }

  // ════════════════════════════ Brain Freeze ════════════════════════════

  /** A wave starts: its freezes are ready again. */
  freezeReady(): void {
    this.freezesUsed = 0;
  }

  /** Every frame of a wave: a pizza that has just dropped to 3 slices or fewer buries every foot, while a freeze is
   *  left this wave (one for each pizza granting it). */
  freezeWatch(perk: PizzaPerk): void {
    const now = this.a.now();
    // (after a gap, the table is looked at afresh: nothing counts as having just dropped)
    const fresh = now - this.watchAt > 0.25;
    this.watchAt = now;
    const drops: PizzaState[] = [];
    for (const p of this.a.allPizzas()) {
      const hi = !p.dead && p.slices > ACT5.freezeAt;
      const was = this.above.get(p);
      this.above.set(p, hi);
      if (!fresh && was === true && !hi) drops.push(p);
    }
    if (!drops.length) return;
    const pies = this.h.granting(perk);
    // (one freeze a frame: another pizza dropping in the same frame waits a frame for its own, while one is left)
    for (const p of drops.slice(1)) if (this.freezesUsed + 1 < pies.length) this.above.set(p, true);
    const dropped = drops[0];
    if (this.freezesUsed >= pies.length) return;
    const src = pies[this.freezesUsed];
    this.freezesUsed++;
    this.bury(dropped, src, perk);
  }

  /** Milkshake Max's brain freeze: every foot frozen (an ordinary one) or chilled (a boss, a mini-boss, a foot a fight
   *  moves by hand, with nothing slowing it). */
  private bury(dropped: PizzaState, src: PizzaState, perk: PizzaPerk): void {
    const sec = pickEnh(ACT5.frozen, src.enhanced);
    const av: Avalanche = { dropped, src, frozen: [], chilled: [], sec, light: this.h.bossFight() };
    for (const f of this.a.allFeet()) {
      if (!f.alive || !f.hittable || f.zombieHold || f.brain.portal || f.brain.pigeon || f.y < -40) continue;
      if (ordinaryFoot(f)) {
        const was = f.stunT;
        this.h.strike(f, perk, Action.Freeze(sec, Target.Struck));
        // (one it froze: a longer stun already on it stands, and that foot isn't counted)
        if (f.frozen && f.stunT > was) av.frozen.push(f);
      } else {
        const was = f.slowT;
        this.h.strike(f, perk, Action.Slow(ACT5.chill, ACT5.chillFor, Target.Struck).Stack(SlowStack.Untouched).Fixed);
        if (f.slowT > was) av.chilled.push(f);
      }
    }
    this.view.avalanche(av);
  }

  // ════════════════════════════ Kraken's Hoard ════════════════════════════

  /** Waves in p's hoard (0…10). */
  hoardWaves(p: PizzaState): number {
    return Math.min(ACT5.hoardMax, Number(p.flags.hoard ?? 0));
  }

  /** Its hoard's damage now, in percent (to one decimal): 5% a wave, up to 10 waves, × its strength. */
  hoardPct(p: PizzaState): number {
    return Math.round(this.hoardWaves(p) * ACT5.hoardPer * 100 * this.h.pk(p) * 10) / 10;
  }

  /** The wave is clear (Effect.WaveClear, each pizza granting it): unstomped this wave, its hoard grows. */
  hoardGrow(p: PizzaState): boolean {
    const w = this.h.run().wave;
    if (p.flags.hoardWave === w) return false;
    const n = this.hoardWaves(p);
    if (n >= ACT5.hoardMax) {
      this.view.hoardFull(p, this.h.bossFight());
      return false;
    }
    p.flags.hoard = n + 1;
    this.h.recompute();
    this.view.hoardGrow(p, this.hoardPct(p), this.h.bossFight());
    return true;
  }

  /** A stomp landed on p (Effect.OnStomp): the hoard scatters, and this wave doesn't count. */
  hoardLost(p: PizzaState): boolean {
    p.flags.hoardWave = this.h.run().wave;
    const n = Number(p.flags.hoard ?? 0);
    if (n <= 0) return false;
    p.flags.hoard = 0;
    this.h.recompute();
    this.view.hoardScatter(p, n, this.h.bossFight());
    return true;
  }

  // ——— the scene ———

  clear(): void {
    this.freezesUsed = 0;
    this.above = new WeakMap();
    this.watchAt = -99;
    this.view.clear();
  }
}
