// The bosses' director (docs/core-split-plan.md, stage 6): it runs every boss and mini-boss on the field: their phases,
// moves and smack and stomp hooks. Every main boss changes phase at 66% and 33% health (mini-bosses at 50%), with a
// banner, a camera hit and new moves; every move has a visible tell and a skill answer.
//
// The fights in the core (src/core/bosses/) get the `Game` as their arena. The fights not moved yet
// (src/game/bosses/) are made by the host and run with the scene as theirs (GameHost.fights): later parts of stage 6
// move them in, an act at a time. What the director shows (the phase's aura, the transform beat's rearing up, the
// embers) is told to the view through GameLook.

import type { FootState } from '../foot';
import type { Game } from '../game';
import type { PizzaState } from '../pizza';
import { type Brain, Every } from './brain';
import { FIGHTS } from './fights';
import { hitWindup } from './kit';

export const ENRAGED_INFO = 'Everything it does comes faster · finish it off';

/** The fights not moved into the core yet, made by the host with the arena they run with. */
export interface SceneFights<F extends FootState, P extends PizzaState> {
  make(id: string): Brain<unknown, F, P> | null;
  arena: unknown;
}

interface Running<F extends FootState, P extends PizzaState> {
  b: Brain<unknown, F, P>;
  a: unknown;
}

export class BossDirector<F extends FootState, P extends PizzaState> {
  private brains = new Map<F, Running<F, P>>();
  private phases = new Map<F, number>();
  private readonly g: Game<F, P>;

  constructor(g: Game<F, P>) {
    this.g = g;
  }

  /** A fight's brain for a boss id, with the arena it runs with (null: no fight). */
  private make(id: string): Running<F, P> | null {
    const core = FIGHTS[id];
    if (core) return { b: core() as unknown as Brain<unknown, F, P>, a: this.g };
    const b = this.g.host.fights.make(id);
    return b ? { b, a: this.g.host.fights.arena } : null;
  }

  attach(f: F): void {
    const r = this.make(f.type.id);
    if (!r) return;
    this.brains.set(f, r);
    const n = r.b.phases?.(r.a) ?? (f.type.mini ? Math.max(1, this.g.bossPhases() - 1) : this.g.bossPhases());
    this.phases.set(f, n);
    f.phase = 1;
    // its first move comes soon after it lands, whatever the move's cooldown (and it hovers to make it)
    f.brain.kickT = 2.5;
    f.brain.holdHoverT = 4;
    this.g.look.bossAttached(f);
    this.bossMove(f, r.b.names[0], r.b.info[0]);
  }

  /** The boss's current move and its answer, shown under the boss bar (the main boss's or the mini-boss's). */
  private bossMove(f: F, name: string, info: string): void {
    if (f !== this.g.bossFoot && f !== this.g.miniFoot) return;
    this.g.look.bossMove(name, info);
  }

  /** The current move's name and its answer, e.g. for the boss bar. */
  moveOf(f: F): { name: string; info: string } | null {
    const r = this.brains.get(f);
    if (!r) return null;
    return { name: r.b.names[f.phase - 1] || 'ENRAGED', info: r.b.info[f.phase - 1] || ENRAGED_INFO };
  }

  brainOf(f: F): Brain<unknown, F, P> | undefined {
    return this.brains.get(f)?.b;
  }

  phaseCount(f: F): number {
    return this.phases.get(f) ?? 1;
  }

  /** A fight that sets its own phase count once it's begun (Act 7's Doom: one phase per life on every heat). */
  setPhaseCount(f: F, n: number): void {
    this.phases.set(f, n);
  }

  update(dt: number): void {
    for (const [f, { b, a }] of this.brains) {
      if (!f.alive) {
        b.onDeath?.(f, a);
        this.brains.delete(f);
        continue;
      }
      b.upkeep?.(f, dt, a);
      if (Number(f.brain.holdHoverT ?? 0) > 0) f.brain.holdHoverT = Number(f.brain.holdHoverT) - dt;
      // phase 3 and up: embers rise off the boss
      if (f.phase >= 3) this.g.look.bossEmbers(f, dt);
      // the transform beat: the boss holds still, then gets on with its new moves
      const tr = Number(f.brain.transformT ?? 0);
      if (tr > 0) {
        f.brain.transformT = tr - dt;
        if (tr - dt <= 0) {
          f.puppet = false;
          if (!f.brain.wasShielded) f.shielded = false;
          // the new phase's moves come soon after the beat, whatever their cooldowns (and it hovers to make them)
          f.brain.kickT = 0.6;
          f.brain.holdHoverT = 3;
        }
        continue;
      }
      if (f.stunT > 0 && !f.puppet) continue;
      const kt = Number(f.brain.kickT ?? 0);
      const kick = kt > 0 && kt - dt <= 0;
      if (kt > 0) f.brain.kickT = kt - dt;
      Every.phase = f.phase;
      Every.kick = kick;
      try {
        b.update?.(f, dt, a);
      } finally {
        Every.kick = false;
      }
    }
  }

  /** Check phase thresholds after damage. */
  afterDamage(f: F, jump = false): void {
    const r = this.brains.get(f);
    if (!r || !f.alive) return;
    const { b, a } = r;
    const n = this.phaseCount(f);
    const frac = f.hp / f.maxHp;
    const want = Math.min(n, 1 + Math.floor((1 - frac) * n + 1e-6));
    if (f.phase >= want) return;
    // dev starts at a given health go straight to the matching phase, without clamping
    if (jump) {
      while (f.phase < want - 1) {
        f.phase++;
        b.onPhase?.(f, f.phase, a);
      }
      f.hp = Math.max(f.hp, 1);
    }
    // one phase at a time: a huge hit can't skip a phase (or kill the boss) before you've seen it
    f.phase++;
    if (f.phase < n) {
      const floor = (1 - f.phase / n) * f.maxHp;
      if (f.hp <= floor) f.hp = Math.floor(floor) + 1;
    } else if (f.hp <= 0) f.hp = Math.max(1, Math.round(f.maxHp * 0.05)); // the final phase still gets its moment
    const name = b.names[f.phase - 1] || 'ENRAGED';
    const info = b.info[f.phase - 1] || ENRAGED_INFO;
    // the first time a player meets this phase, a card pauses the fight to show what to hit; otherwise the banner
    this.g.host.phaseBanner(f, name, info);
    this.bossMove(f, name, info);
    this.g.dramatic(0.7);
    // transform: it rears up, can't be hurt for a moment, and holds still (unless a move is moving it)
    const transform = !f.puppet;
    if (transform) {
      f.brain.wasShielded = f.shielded;
      f.brain.transformT = 1.1;
      f.puppet = true;
      f.shielded = true;
    }
    this.g.look.bossPhased(f, transform);
    // the 4th phase (Extra Hot, or the second time through) makes everything faster
    if (f.phase >= 4) f.hurry = 1.25;
    b.onPhase?.(f, f.phase, a);
  }

  onSmacked(f: F, x: number, y: number, dmg: number): boolean {
    if (f.brain.decoy) return false;
    // during the transform beat the boss is simply untouchable: no stone cracks, wall hits or parries count
    if (Number(f.brain.transformT ?? 0) > 0) {
      hitWindup(this.g, f);
      return true;
    }
    const r = this.brains.get(f);
    return r?.b.onSmacked?.(f, r.a, x, y, dmg) ?? false;
  }

  onStomp(f: F, p: P): void {
    const r = this.brains.get(f);
    r?.b.onStomp?.(f, p, r.a);
  }

  pierces(f: F): boolean {
    return this.brains.get(f)?.b.pierce?.(f) ?? false;
  }

  /** Drop every brain. `tidy` runs their cleanup (pistons, possession); skip it when the scene is shutting down. */
  clear(tidy = true): void {
    if (tidy) for (const [f, { b, a }] of this.brains) b.onDeath?.(f, a);
    this.brains.clear();
  }
}
