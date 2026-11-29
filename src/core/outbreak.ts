// Zombie Outbreak: the Zombie Toes peel's ability, and the zombie perk every zombified foot peel adds to its foot's
// own (src/game/abilities.ts, ZOMBIE_PERK for the numbers). Its rules, in the core (plain state, no Phaser:
// docs/core-split-plan.md, stage 4); what it looks and sounds like is src/game/outbreakView.ts, told through OutbreakLook.
//
// - A kill: a chance to heal a slice on the weakest pizza.
// - A smack that lands on an ordinary foot (canZombify: no boss, boss fight piece, undead or zombie): a chance to turn
//   it into a FRIENDLY zombie. It rots as the Zombie Loafer's do (src/game/zombieArt.ts) but holds still and is
//   immune (Foot.zombieHold: not hittable, takes no damage), and wears a leg badge (src/game/legBadge.ts) so it reads
//   as yours: a heart, HUNT with a countdown ring, BITE!, then BOOM! on a flashing fuse.
//   1. It hunts for up to a second for an ordinary foot within reach (the next lane over), then rears back, lunges and
//      bites it for 3×. A kill heals a slice; a foot that lives turns too (it's spared this zombie's burst) and goes
//      through the same steps, up to 4 zombies per smack.
//   2. Then, bite or no bite, it bursts: 4× to every foot round it (its lane and its neighbours'), a green-black gore
//      burst with chunks, a shockwave and a splat. A burst that kills heals a slice. The zombie itself goes down with it
//      (and counts as a zombified foot defeated, for its zombie peel).
// - Every slice it heals counts towards a cap per wave, by heat.
//
// The turn waits on its look: a foot whose zombie art can't be built simply carries on as it was (never stuck immune),
// as it always has (the view's `turn` says whether it could).
//
// Gameplay rolls use the game's random sequence (rng.play, seeded in the balance sim); everything cosmetic is the
// view's (crand()).

import { ZOMBIE_PERK } from '../game/abilities';
import type { FootState } from './foot';
import type { PizzaState } from './pizza';
import { canZombify } from './zombify';
import { rng } from './rng';

/** What the outbreak may touch in the game (GameScene). */
export interface OutbreakHost {
  feet(): FootState[];
  alivePizzas(): PizzaState[];
  /** One smack's damage right now. */
  smack(): number;
  /** Peel-ability damage (no crit), knocked away from (kx, ky). */
  damage(f: FootState, amount: number, kx: number, ky: number): void;
  /** Take a foot down as an ability kill (it pays out as usual). */
  kill(f: FootState): void;
  /** Heal a slice on a pizza; how many it healed. */
  heal(p: PizzaState, n: number): number;
  heatRank(): number;
  /** A wave is on (not the shop, not over). */
  live(): boolean;
  /** A zombie that burst but was spared the killing blow still counts as a zombified foot defeated. */
  zombieDown(f: FootState): void;
}

export type OutbreakPhase = 'turn' | 'hunt' | 'bite' | 'fuse';

/** A friendly zombie, from its turn to its burst. */
export interface Link {
  f: FootState;
  /** The smack that started it: its zombies so far. */
  chain: { n: number };
  phase: OutbreakPhase;
  t: number;
  /** The foot it bites, and which way (towards it). */
  prey: FootState | null;
  dir: number;
  bitten: boolean;
  /** Feet its burst leaves alone (the foot it bit is turning). */
  spared: Set<FootState>;
}

/** Seconds: the change, the rear-back before the bite (it lands at the end), the fuse. */
export const TURN = 0.55;
export const BITE = 0.32;
export const FUSE = 0.6;

/** What the outbreak's rules tell their view (src/game/outbreakView.ts draws it). The view never writes the state. */
export interface OutbreakLook {
  /** Every frame: the zombie art built ahead for the feet that could turn (`on`: the perk is in use). */
  prepare: (feet: readonly FootState[], dt: number) => void;
  /** A foot starts to turn (`side`: which side the bite or smack came from): its rotting look and badge. False if
   *  they can't be built (the foot carries on as it was). */
  turn: (l: Link, side: number) => boolean;
  /** It's turned (after its state): the rings, the quip, its badge's first frame. */
  turned: (l: Link) => void;
  /** Every frame of a link, as its time moves on (before its rules: the turn's groan, the fuse's swell and blinks). */
  beat: (l: Link, dt: number) => void;
  /** Its badge, every frame after its rules (unless it burst). */
  badge: (l: Link, dt: number) => void;
  /** It moved on to a new phase. */
  phase: (l: Link) => void;
  /** It rears back at its prey. */
  windup: (l: Link) => void;
  /** The lunge (whatever it finds), then, on a prey still there, the jaws (before the hit) and how it went. */
  lunge: (l: Link) => void;
  jaws: (l: Link, t: FootState) => void;
  chomp: (t: FootState, killed: boolean) => void;
  /** A slice healed: a green heart flies from (x, y) to the pizza. */
  heart: (x: number, y: number, p: PizzaState) => void;
  /** The burst (before its hits) and the zombie gone in it (after it's down). */
  gore: (z: FootState) => void;
  gone: (z: FootState) => void;
  /** It's done: its badge and look go (`alive`: the foot is still up, its own badges come back). */
  drop: (l: Link) => void;
  clear: () => void;
}

export class ZombieOutbreak {
  readonly view: OutbreakLook;
  private links: Link[] = [];
  /** Feet turning or bitten mid-chain (nothing else may claim them). */
  private claimed = new Set<FootState>();
  /** Slices healed this wave. */
  healed = 0;
  /** A bite or burst is dealing damage (its kills heal by their own rule, not the kill roll). */
  private dealing = false;
  /** Counts for dev checks (F.outbreak()). */
  stats = { turned: 0, bites: 0, biteKills: 0, bursts: 0, burstKills: 0, killHeals: 0, heals: 0, capped: 0 };
  /** Its numbers (dev checks can change them for a test). */
  readonly perk = ZOMBIE_PERK;

  constructor(private h: OutbreakHost, view: OutbreakLook) {
    this.view = view;
  }

  private get cap(): number {
    return ZOMBIE_PERK.heals[Math.max(0, Math.min(4, this.h.heatRank()))];
  }

  /** A new wave: the heal cap starts again. */
  wave(): void {
    this.healed = 0;
  }

  /** A smack landed on `f` (x: where the peel was). */
  smacked(f: FootState, x: number): void {
    if (!this.h.live() || !f.alive || !f.hittable || this.claimed.has(f) || !canZombify(f)) return;
    if (rng.play() >= ZOMBIE_PERK.turn) return;
    this.turn(f, x < f.x ? -1 : 1, { n: 0 });
  }

  /** A foot went down (any source). The bite and burst heal by their own rule. */
  killed(f: FootState): void {
    if (this.dealing || f.zombieHold) return;
    if (rng.play() < ZOMBIE_PERK.killHeal && this.healOne(f.cx, f.cy)) this.stats.killHeals++;
  }

  /** Heal a slice on the weakest pizza, under the wave's cap. */
  private healOne(x: number, y: number): boolean {
    if (this.healed >= this.cap) {
      this.stats.capped++;
      return false;
    }
    const p = [...this.h.alivePizzas()].filter((q) => q.slices < q.maxSlices).sort((a, b) => a.slices / a.maxSlices - b.slices / b.maxSlices)[0];
    if (!p || this.h.heal(p, 1) <= 0) return false;
    this.healed++;
    this.stats.heals++;
    this.view.heart(x, y, p);
    return true;
  }

  /** Turn a foot into a friendly zombie (side: which side the bite or smack came from). */
  private turn(f: FootState, side: number, chain: { n: number }): void {
    const link: Link = { f, chain, phase: 'turn', t: 0, prey: null, dir: 1, bitten: false, spared: new Set() };
    // its looks first: if they can't be built, the foot simply carries on as it was (never stuck immune)
    if (!this.view.turn(link, side)) return;
    chain.n++;
    this.stats.turned++;
    this.claimed.add(f);
    f.zombified = true;
    f.holdAsZombie(true);
    // (a boss's mark on it goes: it's ours now)
    f.brain.marked = false;
    this.links.push(link);
    this.view.turned(link);
  }

  update(dt: number): void {
    // with the perk in use, zombie art builds in the background for every foot that could turn (no other peel pays
    // for it); links already going finish whatever the peel (Shape-Shift can swap it mid-chain)
    this.view.prepare(this.h.feet(), dt);
    if (this.links.length) for (const l of [...this.links]) this.step(l, dt);
  }

  private step(l: Link, dt: number): void {
    const f = l.f;
    // (a foot whose picture is gone is no longer alive: it's destroyed, 'gone')
    if (!f.alive) return this.drop(l);
    l.t += dt;
    this.view.beat(l, dt);
    switch (l.phase) {
      case 'turn':
        if (l.t >= TURN) this.go(l, 'hunt');
        break;
      case 'hunt': {
        const prey = this.findPrey(f);
        if (prey && this.h.live()) {
          l.prey = prey;
          l.dir = Math.sign(prey.x - f.x) || 1;
          this.claimed.add(prey);
          this.view.windup(l);
          this.go(l, 'bite');
        } else if (l.t >= ZOMBIE_PERK.hunt) this.go(l, 'fuse');
        break;
      }
      case 'bite':
        if (!l.bitten && l.t >= BITE) this.bite(l);
        if (l.t >= BITE + 0.28) this.go(l, 'fuse');
        break;
      case 'fuse':
        if (l.t >= FUSE) return this.burst(l);
        break;
    }
    this.view.badge(l, dt);
  }

  private go(l: Link, p: OutbreakPhase): void {
    l.phase = p;
    l.t = 0;
    this.view.phase(l);
  }

  /** The nearest ordinary foot within reach that nothing else has claimed. */
  private findPrey(z: FootState): FootState | null {
    let best: FootState | null = null;
    let bd = Infinity;
    for (const o of this.h.feet()) {
      // (not a foot a boss has marked: the Zombie Loafer's bite is on its way to it)
      if (o === z || !o.hittable || this.claimed.has(o) || o.brain.marked || !canZombify(o)) continue;
      const dx = Math.abs(o.x - z.x);
      const d = Math.hypot(o.cx - z.cx, o.cy - z.cy);
      if (dx > ZOMBIE_PERK.reach || d > ZOMBIE_PERK.reach * 1.25 || o.cy < 120) continue;
      if (d < bd) {
        bd = d;
        best = o;
      }
    }
    return best;
  }

  /** The lunge: jaws snap shut on the prey, 3×. A kill heals; a foot that lives turns too (and is spared the burst). */
  private bite(l: Link): void {
    const h = this.h;
    l.bitten = true;
    const t = l.prey;
    this.view.lunge(l);
    // (what it reared back at may have gone under, phased, been carried off or left the screen since)
    if (!t || !t.alive || !t.hittable) {
      if (t) this.claimed.delete(t);
      return;
    }
    this.stats.bites++;
    this.view.jaws(l, t);
    const was = t.alive;
    this.dealing = true;
    try {
      h.damage(t, ZOMBIE_PERK.bite * h.smack(), l.f.cx, l.f.cy);
    } finally {
      this.dealing = false;
    }
    this.claimed.delete(t);
    if (was && !t.alive) {
      this.stats.biteKills++;
      this.view.chomp(t, true);
      this.healOne(t.cx, t.cy);
    } else if (t.alive && l.chain.n < ZOMBIE_PERK.links && canZombify(t) && h.live()) {
      l.spared.add(t);
      this.turn(t, -l.dir, l.chain);
    } else if (t.alive) this.view.chomp(t, false);
  }

  /** The burst: 4× round it, then it goes down. */
  private burst(l: Link): void {
    const h = this.h;
    const z = l.f;
    const x = z.cx;
    const y = z.cy;
    this.stats.bursts++;
    this.view.gore(z);
    let kills = 0;
    this.dealing = true;
    try {
      for (const o of [...h.feet()]) {
        if (o === z || !o.hittable || l.spared.has(o)) continue;
        if (Math.hypot(o.cx - x, o.cy - y) > ZOMBIE_PERK.radius) continue;
        const was = o.alive;
        h.damage(o, ZOMBIE_PERK.blast * h.smack(), x, y);
        if (was && !o.alive) kills++;
      }
    } finally {
      this.dealing = false;
    }
    if (kills) {
      this.stats.burstKills += kills;
      this.healOne(x, y);
    }
    // it goes down with it (a zombified foot defeated: GameScene.killFoot counts it), no getting back up
    this.drop(l);
    z.holdAsZombie(false);
    z.reviveUsed = true;
    z.wool = 0;
    this.dealing = true;
    try {
      h.kill(z);
    } finally {
      this.dealing = false;
    }
    if (z.alive) {
      // (spared the killing blow by something: it's gone anyway, and still counts as a zombified foot defeated)
      h.zombieDown(z);
      z.die();
    }
    // nothing left of it: the foot is gone in the burst (not yanked off as a smacked foot is)
    this.view.gone(z);
  }

  /** It's done (burst, or killed some other way): its badge and look go, its claim lifts. */
  private drop(l: Link): void {
    const i = this.links.indexOf(l);
    if (i >= 0) this.links.splice(i, 1);
    this.claimed.delete(l.f);
    if (l.prey) this.claimed.delete(l.prey);
    this.view.drop(l);
    if (l.f.alive) l.f.holdAsZombie(false);
  }

  /** End everything (the scene is going, or the run ended). */
  clear(): void {
    for (const l of [...this.links]) this.drop(l);
    this.claimed.clear();
    this.view.clear();
  }
}
