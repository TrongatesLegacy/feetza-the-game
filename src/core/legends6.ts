// Act 6's Legendaries' rules (docs/pizza-plan.md, section 17), in the core (plain state, no Phaser: docs/core-split-plan.md,
// stage 4), run by the Legendary kit (src/game/pizzaLegends.ts),
// which calls in at each moment their pizzas declare (their numbers: ACT6, src/data/perkVocab.ts) and lends its helpers. What
// they look and sound like is src/game/legendView6.ts: this file decides who, when and how hard; the view only draws
// what it's told, from the plain state objects here (gameplay never reads a picture).
//
// - Hammy Ha (hammyBeam): every 20 s of feet on the table (÷ the table's strength) it charges for 3 s ("OY…",
//   "KAME…", "HAMMY…", a word a second, its crust crackling and its ham glowing), then "HA!": a pink-gold beam fires up
//   its lane, hitting every foot in it for ×6 (a Legendary hit, scaled with the heat) and sending the ordinary ones
//   back up to the top. Bosses, mini-bosses (their echoes and twins) and feet a fight moves by hand only take the hit:
//   the beam never moves them. Friendly zombies and feet being carried off are left alone. With two pies (or an Echo
//   Slice) it fires twice as often, each time from the pie whose lane holds the most feet as the charge starts.
// - The Witching Hour (stompRewind): once a wave (enhanced twice; one more for each copy), a stomp that got through
//   every defence and took slices off any pizza is rewound 0.6 s later: the Phantom King's clock turns back, the
//   slices it took come back (up to the pie's full) and the foot goes back up to the top (an ordinary one: a boss is
//   never moved). It isn't a defence: the defences and stomp shields all come first, so it never spends one. A
//   rewound stomp still landed (everything that answers a stomp has answered it, and its slices were lost this wave);
//   the rewind gives them back. A stomp that destroys its pie can't be rewound (nothing's left to turn back), nor one
//   on the Ghost's pizza; a pie destroyed in the 0.6 s gives its rewind back.
// - Yeti's Igloo (bossIgloo): on boss waves every pizza is packed into an igloo of snow as the wave starts, which
//   blocks 2 stomps (enhanced 3; each copy adds its own), never the Ghost's pizza. It stands at the walls, after the
//   other walls (Granite Crust, the friendly ghost, the sand walls), before Pizza Stone, traps, Grandma's guard and
//   stomp shields: so its blocks go first and the shields keep their count, and a piercing stomp goes through it as
//   through shields. Its count is the pizza's own (flags.igloo), shown by the igloo's courses of snow, not in the
//   shield's hologram (that counts the shield's charges only).
//
// Gameplay randomness is rng.play (src/core/rng.ts; none is needed here), cosmetic crand (the view's); gameplay timing is on the
// game clock (clockOf), never a Phaser tween.

import { HOVER_Y } from '../config';
import type { PizzaPerk } from '../data/pizzaNames';
import { Action, Hit, Target } from '../effects';
import { ordinaryFoot, pickEnh } from '../effects/status';
import type { FootState } from './foot';
import type { LegendArena, LegendHost } from './legendHost';
import type { PizzaState } from './pizza';
import { ACT6 } from '../data/perkVocab';
import { isBossWave } from '../game/Run';

/** Hammy Ha's charge, then its beam: the pie it fires from, the word it's on (1 OY, 2 KAME, 3 HAMMY), and as it fires
 *  who it hit (and of those, who it sent back up). */
export interface Charge {
  p: PizzaState;
  word: number;
  x: number;
  hit: FootState[];
  lifted: FootState[];
  light: boolean;
}

/** The Witching Hour's moment: the stomped pizza, the pie whose rewind it was, the foot (if it's still up), the slices
 *  it took and, once it's turned back, how many came back and whether the foot went back up. */
export interface Rewind {
  p: PizzaState;
  src: PizzaState;
  f: FootState | null;
  took: number;
  back: number;
  lifted: boolean;
  light: boolean;
}

/** What Act 6's rules tell their view (src/game/legendView6.ts draws it): each moment, with the plain state objects
 *  above. The view never writes them. */
export interface Legends6Look {
  chargeWord: (c: Charge) => void;
  beam: (c: Charge) => void;
  fizzle: (c: Charge) => void;
  rewindStart: (r: Rewind) => void;
  rewindDone: (r: Rewind) => void;
  rewindMiss: (r: Rewind) => void;
  iglooBuild: (ps: PizzaState[], light: boolean) => void;
  iglooShells: (ps: PizzaState[], on: boolean) => void;
  iglooBlock: (f: FootState, p: PizzaState, src: PizzaState, left: number, light: boolean) => void;
  iglooMelt: () => void;
  clear: () => void;
}

export class Act6Legends {
  private a: LegendArena;
  private h: LegendHost;
  readonly view: Legends6Look;
  /** Hammy Ha: the charge building now (one at a time). */
  private charging: Charge | null = null;
  /** The Witching Hour: rewinds left this wave, and those waiting their 0.6 s (dropped with the run). */
  rewindsLeft = 0;
  private pending = new Set<Rewind>();

  constructor(arena: LegendArena, host: LegendHost, view: Legends6Look) {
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

  /** Send an ordinary foot back up to the top (the lift slows as it rises and stops at the hover line, where it picks
   *  a new target), as Silver Service's tray does. */
  private lift(f: FootState): boolean {
    if (!f.alive || !ordinaryFoot(f) || f.zombieHold) return false;
    f.setState('lift');
    f.vy = -Math.sqrt(1400 * Math.max(40, f.y - HOVER_Y + 20));
    return true;
  }

  // ════════════════════════════ Hammy Ha ════════════════════════════

  /** A foot the beam reaches: on the table and hittable, not a friendly zombie or a foot being carried off. */
  private beamable(f: FootState): boolean {
    return f.alive && f.hittable && !f.zombieHold && !f.brain.portal && !f.brain.pigeon && f.y > 0;
  }

  /** The feet in p's lane now (above it, or coming down on it, within the beam's half-width of its middle). */
  private inLane(p: PizzaState): FootState[] {
    return this.a.allFeet().filter((f) => this.beamable(f) && Math.abs(f.cx - p.x) <= ACT6.beamHalf && f.cy < p.surfaceY + 40);
  }

  /** Its timer is due (Effect.Every; front: the foot nearest a pizza): the charge starts on the pie whose lane holds
   *  the most feet (ties, and none: the one nearest the front foot). */
  charge(front: FootState, perk: PizzaPerk): boolean {
    if (this.charging) return false;
    const pies = this.h.granting(perk).filter((p) => !p.dead);
    if (!pies.length) return false;
    let best = pies[0];
    let bn = -1;
    let bd = Infinity;
    for (const p of pies) {
      const n = this.inLane(p).length;
      const d = Math.abs(p.x - front.cx);
      if (n > bn || (n === bn && d < bd)) {
        best = p;
        bn = n;
        bd = d;
      }
    }
    const c: Charge = { p: best, word: 1, x: best.x, hit: [], lifted: [], light: this.h.bossFight() };
    this.charging = c;
    best.flags.hamCharge = 1;
    this.view.chargeWord(c);
    const step = (ACT6.charge * 1000) / 3;
    for (const w of [2, 3]) this.clock.after(step * (w - 1), () => {
      if (this.charging !== c) return;
      c.word = w;
      c.p.flags.hamCharge = w;
      this.view.chargeWord(c);
    });
    this.clock.after(ACT6.charge * 1000, () => this.fire(c, perk));
    return true;
  }

  /** "HA!": the beam up its lane. A pie that's gone, gone stale, frozen or possessed meanwhile fizzles out. */
  private fire(c: Charge, perk: PizzaPerk): void {
    if (this.charging !== c) return;
    this.charging = null;
    c.p.flags.hamCharge = 0;
    if (c.p.dead || c.p.removed || !this.h.granting(perk).includes(c.p)) {
      this.view.fizzle(c);
      return;
    }
    c.x = c.p.x;
    c.light = this.h.bossFight();
    for (const f of this.inLane(c.p)) {
      this.h.strike(f, perk, Action.Damage(Hit.Legend(ACT6.beam), Target.Struck));
      c.hit.push(f);
      if (f.alive && this.lift(f)) c.lifted.push(f);
    }
    this.view.beam(c);
  }

  /** The wave closes: a charge still building fizzles out. */
  chargesDown(): void {
    const c = this.charging;
    if (!c) return;
    this.charging = null;
    c.p.flags.hamCharge = 0;
    this.view.fizzle(c);
  }

  /** Is a charge building now (the STATS tab, the tests)? */
  chargingNow(): boolean {
    return !!this.charging;
  }

  // ════════════════════════════ The Witching Hour ════════════════════════════

  /** A wave starts: its rewinds are ready again (one for each pizza granting it, an enhanced one two). */
  rewindReady(perk: PizzaPerk): void {
    this.rewindsLeft = this.h.granting(perk).reduce((k, p) => k + pickEnh(ACT6.rewinds, p.enhanced), 0);
  }

  /** A stomp landed on p and took `took` slices (Effect.OnStomp): while a rewind is left, it's turned back. */
  rewind(f: FootState | null, p: PizzaState, took: number, perk: PizzaPerk): boolean {
    if (took <= 0 || p.dead || p.haunted || this.rewindsLeft <= 0) return false;
    const pies = this.h.granting(perk);
    if (!pies.length) return false;
    this.rewindsLeft--;
    const src = pies.includes(p) ? p : pies.reduce((b, q) => (Math.abs(q.x - p.x) < Math.abs(b.x - p.x) ? q : b), pies[0]);
    const r: Rewind = { p, src, f, took, back: 0, lifted: false, light: this.h.bossFight() };
    this.view.rewindStart(r);
    this.pending.add(r);
    this.clock.after(ACT6.rewindAfter * 1000, () => {
      if (!this.pending.delete(r)) return;
      if (p.dead || p.removed) {
        // (nothing left to turn back: the rewind is kept for the next stomp)
        this.rewindsLeft++;
        this.view.rewindMiss(r);
        return;
      }
      const had = p.slices;
      this.h.heal(p, took);
      r.back = Math.max(0, p.slices - had);
      if (f && f.alive) r.lifted = this.lift(f);
      this.view.rewindDone(r);
    });
    return true;
  }

  // ════════════════════════════ Yeti's Igloo ════════════════════════════

  /** A wave starts: on a boss wave every pizza is packed into an igloo (2 blocks for each Yeti's Igloo, an enhanced one
   *  3; never the Ghost's pizza). */
  iglooUp(perk: PizzaPerk): void {
    const boss = isBossWave(this.h.run().wave);
    const n = boss ? this.h.granting(perk).reduce((k, p) => k + pickEnh(ACT6.igloo, p.enhanced), 0) : 0;
    const set: PizzaState[] = [];
    for (const p of this.a.alivePizzas()) {
      p.flags.igloo = p.haunted ? 0 : n;
      if (n > 0 && !p.haunted) set.push(p);
    }
    if (set.length) this.view.iglooBuild(set, this.h.bossFight());
  }

  /** A stomp meets p's walls (Effect.Defend, Guard.Wall): its igloo takes it. True when it's blocked. */
  iglooStomp(f: FootState, p: PizzaState, perk: PizzaPerk): boolean {
    const left = Number(p.flags.igloo ?? 0);
    if (left <= 0) return false;
    p.flags.igloo = left - 1;
    const pies = this.h.granting(perk);
    const src = pies.includes(p) || !pies.length ? p : pies.reduce((b, q) => (Math.abs(q.x - p.x) < Math.abs(b.x - p.x) ? q : b), pies[0]);
    // (an ordinary foot bounces off the packed snow; a boss, a mini-boss or a foot a fight moves by hand is only
    // blocked: its fight's script stands)
    if (ordinaryFoot(f) && !f.zombieHold) f.knock(700);
    this.view.iglooBlock(f, p, src, left - 1, this.h.bossFight());
    return true;
  }

  /** Every frame: each pizza's igloo (the view's), dimmed while no Yeti's Igloo grants. */
  iglooTick(perk: PizzaPerk): void {
    this.view.iglooShells(this.a.alivePizzas(), this.h.granting(perk).length > 0);
  }

  /** The wave closes: the igloos melt away. */
  iglooDown(): void {
    for (const p of this.a.allPizzas()) if (p.flags.igloo) p.flags.igloo = 0;
    this.view.iglooMelt();
  }

  // ——— the scene ———

  clear(): void {
    if (this.charging) this.charging.p.flags.hamCharge = 0;
    this.charging = null;
    this.rewindsLeft = 0;
    this.pending.clear();
    for (const p of this.a.allPizzas()) if (p.flags.hamCharge) p.flags.hamCharge = 0;
    this.view.clear();
  }
}
