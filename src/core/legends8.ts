// Act 8's Legendaries' rules (docs/pizza-plan.md, section 20), in the core (plain state, no Phaser: docs/core-split-plan.md,
// stage 4), run by the Legendary kit (src/game/pizzaLegends.ts), which calls in at each moment their pizzas declare
// (their numbers: ACT8, src/data/perkVocab.ts) and lends its helpers. What they look and sound like is
// src/game/legendView8.ts: this file decides who, when and how hard; the view only draws what it's told, from the
// plain state objects here (gameplay never reads a picture).
//
// - Bifröst Rainbow (bifrostSplit): as each wave starts, each Bifröst Rainbow's bridge links two pizzas (enhanced
//   three): the one with the fewest slices and the one with the most (ties: the leftmost for the weakest, the rightmost for the
//   strongest), never the Ghost's pizza, and never a pie another bridge already holds; a pie the Ghost possesses
//   later leaves the bridge. A stomp that lands on a linked pie (after every defence: the early ones,
//   the walls and the igloo, Pizza Stone, the traps, the stomp shields, the thick crust, Raclette's half) is split
//   evenly across the linked pies, each share kept as a fraction until it makes a whole slice. **The bridge holds**: a
//   share that would finish a pie crosses whole to the linked pie with the most slices left, while that one can take
//   it. A share that crosses isn't a stomp on its pie (its shields and walls don't meet it: as Pizza Party's). A linked
//   pie that's lost leaves the bridge; with fewer than two left, or its own pie off (lost, stale, frozen, possessed),
//   the bridge comes down for the wave. It comes down as the wave closes.
// - Hammer Feast (hammerBolt): every 12th smack (enhanced 8th), counted on each pie for the run (its flags, saved with
//   it), calls Thor's lightning down on the smacked foot; it chains on through 6 feet in all, each hop to the nearest
//   foot not yet struck, at any distance: ×3 each (a Legendary hit, scaled with the heat: it never crits, chains on or
//   sets off what a smack does), and an ordinary foot is thunderstruck (stunned 0.5 s). Never a friendly zombie, a
//   puppet, a free foot or a foot being carried off; bosses and mini-bosses take the hit and aren't stunned.
// - Valhalla Feast (valhallaRegrow): once a run, when a pizza is lost for good, every other pizza on the table regrows
//   to full and is freshened (enhanced: and a stomp shield each). "For good": the feast waits 1.2 s, and a pie that
//   comes back meanwhile (Untouchable, the Pizza Angel, Carbonara's rise, Second Oven) wasn't lost, so the feast
//   waits for the next loss; nor is it spent when there's no other pizza to feast. A pie Olympian Feast or a Mystic
//   Shield keeps standing was never lost. Its own loss counts. Once a run whatever the copies (saved with the run;
//   Echo Slice never copies it: ECHO_SKIP).
//
// Gameplay randomness is rng.play (src/core/rng.ts; none is needed here), cosmetic crand (the view's); gameplay timing is on the
// game clock (clockOf), never a Phaser tween.

import type { PizzaPerk } from '../data/pizzaNames';
import { Action, Hit, Target, grantsPerk } from '../effects';
import { ordinaryFoot, pickEnh } from '../effects/status';
import type { FootState } from './foot';
import type { LegendArena, LegendHost } from './legendHost';
import type { PizzaState } from './pizza';
import { ACT8 } from '../data/perkVocab';

/** Bifröst Rainbow's bridge for the wave: the pie that made it, the pies it links, and each one's share still owed
 *  (a fraction of a slice). */
export interface Rainbow {
  owner: PizzaState;
  pies: PizzaState[];
  owed: Map<PizzaState, number>;
  light: boolean;
}

/** Hammer Feast's lightning: where it came down, the feet it has struck so far (in order). */
export interface Bolt {
  /** Its perk (the view lights every pie granting it). */
  perk: PizzaPerk;
  x: number;
  y: number;
  hit: FootState[];
  light: boolean;
}

/** Valhalla Feast's feast: the pie that fell, the pies that regrow, and whether each gets a shield. */
export interface Feast {
  perk: PizzaPerk;
  fallen: PizzaState;
  pies: PizzaState[];
  shields: number;
  light: boolean;
}

/** What Act 8's rules tell their view (src/game/legendView8.ts draws it): each moment, with the plain state objects
 *  above. The view never writes them. */
export interface Legends8Look {
  bridgeUp: (b: Rainbow) => void;
  /** A stomp on `from` split across the bridge: what each linked pie took (`held`: a share crossed to save a pie). */
  bridgeSplit: (b: Rainbow, from: PizzaState, took: Map<PizzaState, number>, held: PizzaState | null) => void;
  bridgeDown: (b: Rainbow) => void;
  boltStrike: (b: Bolt, f: FootState) => void;
  boltHop: (b: Bolt, from: { x: number; y: number }, f: FootState) => void;
  feast: (f: Feast) => void;
  clear: () => void;
}

export class Act8Legends {
  private a: LegendArena;
  private h: LegendHost;
  readonly view: Legends8Look;
  /** Bifröst Rainbow: the bridges up this wave. */
  private bridges: Rainbow[] = [];
  /** Valhalla Feast: spent this run (saved with it). */
  feastUsed = false;
  /** Valhalla Feast: the run the feast's waits belong to (a new run drops them). */
  private runToken = 0;
  /** Valhalla Feast: losses waiting out their 1.2 s (saved with the run, so a save in the wait doesn't lose one). */
  private waiting: { p: PizzaState; enhanced: boolean; perk: PizzaPerk }[] = [];

  constructor(arena: LegendArena, host: LegendHost, view: Legends8Look) {
    this.a = arena;
    this.h = host;
    this.view = view;
  }

  private get clock() {
    return this.a.clock();
  }

  runStart(): void {
    this.feastUsed = false;
    this.clear();
  }

  // ════════════════════════════ Bifröst Rainbow ════════════════════════════

  /** A wave starts: each Bifröst Rainbow that grants raises its bridge between the weakest pie and the strongest (and
   *  the next weakest, enhanced), from the pies no other bridge holds. */
  bridgesUp(perk: PizzaPerk): void {
    this.bridgesDown();
    const taken = new Set<PizzaState>();
    const light = this.h.bossFight();
    for (const owner of this.h.granting(perk)) {
      // (the Ghost's pizza is never linked: its stomps are the Ghost's)
      const pool = this.a.alivePizzas().filter((p) => !p.haunted && !taken.has(p)).sort((p, q) => p.slices - q.slices || p.x - q.x);
      if (pool.length < 2) break;
      const n = Math.min(pool.length, pickEnh(ACT8.links, owner.enhanced));
      // the weakest, the strongest, then the next weakest
      const pies = [pool[0], pool[pool.length - 1], ...pool.slice(1, n - 1)].sort((p, q) => p.x - q.x);
      for (const p of pies) taken.add(p);
      const b: Rainbow = { owner, pies, owed: new Map(pies.map((p) => [p, 0])), light };
      this.bridges.push(b);
      // (its aura shows the bridge standing)
      owner.flags.bifrostOn = 1;
      this.view.bridgeUp(b);
    }
  }

  /** A stomp that got through every defence is about to take `dmg` slices from p (Effect.Soften): if a bridge links
   *  p, it's split evenly across the linked pies. Returns the slices p itself takes (or null: no bridge here). */
  bridgeSplit(p: PizzaState, dmg: number, perk: PizzaPerk): number | null {
    // (the Ghost's pizza is never on a bridge: its stomps are the Ghost's)
    if (p.haunted) return null;
    const b = this.bridges.find((r) => r.pies.includes(p) && grantsPerk(r.owner, perk));
    if (!b || dmg <= 0) return null;
    const pies = b.pies.filter((q) => !q.dead && !q.haunted);
    if (pies.length < 2) return null;
    const take = new Map<PizzaState, number>();
    for (const q of pies) {
      const owed = (b.owed.get(q) ?? 0) + dmg / pies.length;
      const whole = Math.floor(owed + 1e-6);
      b.owed.set(q, owed - whole);
      take.set(q, whole);
    }
    // the bridge holds: a share that would finish a pie crosses to the linked pie with the most to spare, if it can
    // take it
    let held: PizzaState | null = null;
    for (const q of pies) {
      const n = take.get(q)!;
      if (n <= 0 || n < q.slices) continue;
      const spare = (r: PizzaState) => r.slices - take.get(r)!;
      const best = pies.filter((r) => r !== q).sort((r, s) => spare(s) - spare(r))[0];
      if (!best || spare(best) <= n) continue;
      take.set(best, take.get(best)! + n);
      take.set(q, 0);
      held = q;
    }
    this.view.bridgeSplit(b, p, take, held);
    // (the shares that cross aren't stomps on their pies: they land as Pizza Party's do)
    for (const q of pies) if (q !== p && take.get(q)! > 0) this.h.shareStomp(q, take.get(q)!);
    return take.get(p) ?? 0;
  }

  /** Every frame: a bridge whose own pie stopped granting, or with fewer than two pies left, comes down. */
  bridgeTick(perk: PizzaPerk): void {
    for (const b of [...this.bridges]) {
      b.pies = b.pies.filter((q) => !q.dead && !q.haunted);
      if (grantsPerk(b.owner, perk) && b.pies.length >= 2) continue;
      this.bridges.splice(this.bridges.indexOf(b), 1);
      b.owner.flags.bifrostOn = 0;
      this.view.bridgeDown(b);
    }
  }

  /** The wave closes (or a new one starts): every bridge comes down. */
  bridgesDown(): void {
    for (const b of this.bridges) {
      b.owner.flags.bifrostOn = 0;
      this.view.bridgeDown(b);
    }
    this.bridges = [];
  }

  /** The bridges up now (the STATS tab, the tests). */
  bridgesNow(): readonly Rainbow[] {
    return this.bridges;
  }

  // ════════════════════════════ Hammer Feast ════════════════════════════

  /** A foot the lightning can strike: on the field and hittable, not a friendly zombie, a puppet, a free foot or a
   *  foot being carried off. */
  private boltable(f: FootState): boolean {
    return f.alive && f.hittable && !f.zombieHold && !f.brain.portal && !f.brain.pigeon && !f.puppet && !f.brain.free && f.y > 0;
  }

  /** The 12th smack (Effect.OnSmack with .Nth): the lightning comes down on the smacked foot (or, if it can't be
   *  struck, the nearest that can) and chains on, a hop every 70 ms on the game clock. */
  bolt(from: FootState, perk: PizzaPerk): boolean {
    const first = this.boltable(from) ? from : this.nearestUnstruck(from.cx, from.cy, []);
    if (!first) return false;
    const b: Bolt = { perk, x: first.cx, y: first.cy, hit: [], light: this.h.bossFight() };
    this.view.boltStrike(b, first);
    this.strike(b, first, perk);
    this.hop(b, perk);
    return true;
  }

  private strike(b: Bolt, f: FootState, perk: PizzaPerk): void {
    b.hit.push(f);
    this.h.strike(f, perk, Action.Damage(Hit.Legend(ACT8.bolt), Target.Struck));
    // (thunderstruck: an ordinary foot only; a boss's, a puppet's or a free foot's moves are their own)
    if (f.alive && ordinaryFoot(f)) this.h.strike(f, perk, Action.Stun(ACT8.boltStun, Target.Struck));
  }

  private hop(b: Bolt, perk: PizzaPerk): void {
    if (b.hit.length >= ACT8.boltHits) return;
    this.clock.after(ACT8.boltHop * 1000, () => {
      const last = b.hit[b.hit.length - 1];
      const at = { x: last.cx, y: last.cy };
      const next = this.nearestUnstruck(at.x, at.y, b.hit);
      if (!next) return;
      this.view.boltHop(b, at, next);
      this.strike(b, next, perk);
      this.hop(b, perk);
    });
  }

  private nearestUnstruck(x: number, y: number, hit: FootState[]): FootState | null {
    let best: FootState | null = null;
    let bd = Infinity;
    for (const f of this.a.allFeet()) {
      if (!this.boltable(f) || hit.includes(f)) continue;
      const d = Math.hypot(f.cx - x, f.cy - y);
      if (d < bd) {
        bd = d;
        best = f;
      }
    }
    return best;
  }

  // ════════════════════════════ Valhalla Feast ════════════════════════════

  /** A pizza was lost (Effect.OnLost, its own loss too). Once a run: the feast waits to see that it stays lost, then
   *  every other pizza regrows. `enhanced`: a Valhalla Feast granting it is enhanced. */
  lost(p: PizzaState, enhanced: boolean, perk: PizzaPerk): boolean {
    if (this.feastUsed) return false;
    const w = { p, enhanced, perk };
    this.waiting.push(w);
    const token = this.runToken;
    this.clock.after(ACT8.feastWait * 1000, () => {
      if (token !== this.runToken || !this.waiting.includes(w)) return;
      this.waiting.splice(this.waiting.indexOf(w), 1);
      this.feast(w.p, w.enhanced, w.perk);
    });
    return true;
  }

  /** A loss's wait is over: if the pie is still lost and another is on the table, the feast (once a run). */
  private feast(p: PizzaState, enhanced: boolean, perk: PizzaPerk): void {
    if (this.feastUsed || !p.dead) return;
    const pies = this.a.alivePizzas().filter((q) => q !== p);
    // (nobody left to feast: the run's end, or Second Oven's table; the feast waits)
    if (!pies.length) return;
    this.feastUsed = true;
    this.markFeasted(perk);
    const shields = pickEnh(ACT8.feastShield, enhanced);
    for (const q of pies) {
      if (q.slices < q.maxSlices) this.h.heal(q, q.maxSlices - q.slices);
      if (q.freshOn) q.setFresh(q.maxFresh);
      if (shields > 0) q.setShield(q.shieldCharges + shields);
    }
    this.h.recompute();
    this.view.feast({ perk, fallen: p, pies, shields, light: this.h.bossFight() });
  }

  /** Every Valhalla Feast on the table shows the feast spent (its aura's flag): as it's held, and one placed after. */
  markFeasted(perk: PizzaPerk): void {
    if (!this.feastUsed) return;
    for (const q of this.a.allPizzas()) if (q.type.perk === perk) q.flags.feasted = 1;
  }

  /** The losses still waiting out their 1.2 s, for the run's save (the pies' places on the table). */
  feastsWaiting(all: PizzaState[]): { i: number; enhanced: boolean; perk: PizzaPerk }[] {
    return this.waiting.map((w) => ({ i: all.indexOf(w.p), enhanced: w.enhanced, perk: w.perk })).filter((w) => w.i >= 0);
  }

  /** A continued run: the losses that were waiting are settled at once (their pies came back or they didn't). */
  restoreFeasts(all: PizzaState[], list: { i: number; enhanced: boolean; perk: PizzaPerk }[]): void {
    for (const w of list) if (all[w.i]) this.feast(all[w.i], w.enhanced, w.perk);
  }

  // ——— the scene ———

  clear(): void {
    this.runToken++;
    this.waiting = [];
    this.bridges = [];
    this.view.clear();
  }
}
