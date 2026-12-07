// A fight's brain and what every fight shares that is plain data or plain rules:
// the Brain interface, the phase cards' shape, the move timers (`Every`), the phase colours and the heat's scaling
// table. No Phaser and no DOM: every fight (src/core/bosses/) uses these with the `Game` as its arena.

import { type HeatId, heatRank } from '../../data/difficulty';
import type { FootState } from '../foot';
import type { PizzaState } from '../pizza';

/** A fight: its phases' names and answers, its cards, and its hooks into the fight's step. `A` is what it reaches the
 *  game through: the `Game`. */
export interface Brain<A, F extends FootState = FootState, P extends PizzaState = PizzaState> {
  /** Phase names, index 0 = phase 1. Longer than the boss's phase count is fine. */
  names: string[];
  /** Per phase: what the move does · what to do about it. Shown on the phase banner and under the boss bar. */
  info: string[];
  onPhase?(f: F, phase: number, a: A): void;
  update?(f: F, dt: number, a: A): void;
  /** Runs every frame even while the boss is stunned or mid phase change (timers on feet, covers, the hot-water bowl). */
  upkeep?(f: F, dt: number, a: A): void;
  /** Return true to cancel the smack's damage (parry, decoy, stone, sting). */
  onSmacked?(f: F, a: A, x: number, y: number, dmg: number): boolean;
  onStomp?(f: F, p: P, a: A): void;
  /** Stomps from this boss ignore pizza defences right now. */
  pierce?(f: F): boolean;
  onDeath?(f: F, a: A): void;
  /** A fixed phase count for this fight on every heat (default: the heat's, one fewer for mini-bosses). */
  phases?(a: A): number;
  /** Per phase (index 0 = phase 1): the card that pauses the fight the first time a player reaches it
   *  (src/ui/phaseCard.ts). A phase without one gets a card made from its `info`. */
  cards?: PhaseCard[];
  /** Fights whose phase list depends on the phase count (Surtr, the Jokester, Hades) set it up for `n` phases here,
   *  so a fresh brain's names and cards match the fight's (phase cards, the boss lab). */
  setPhases?(n: number): void;
}

/** One phase's intro card: what's happening, what to hit and what happens if you don't, with pictures of the
 *  actual targets drawn from the fight's own textures. */
export interface PhaseCard {
  /** What's happening, one short plain line ("The great hourglass flips over"); a function for wording that depends
   *  on the card's heat, as `miss`. */
  what: string | ((heat: HeatId) => string);
  /** What to hit or do ("Smash the hourglass before its sand runs out"); a function for wording by heat, as `miss`. */
  hit: string | ((heat: HeatId) => string);
  /** What happens if you don't ("He eats the time: your peel slows down"); a function for wording that depends on the
   *  card's heat (a number that changes with it). */
  miss?: string | ((heat: HeatId) => string);
  /** The pictures, in order: what to hit (a HIT THIS ring and its hit count) and anything to watch out for.
   *  '@boss' is the boss itself. With none, the card shows the boss and `icon`. */
  show?: PhaseShow[];
  /** A big emoji beside the boss when there's no prop to show (default ⚔️). */
  icon?: string;
}

export interface PhaseShow {
  /** A texture key the fight uses; '@boss' for the boss's portrait, '@foot:<id>' for a foot it brings. */
  key: string;
  /** A short caption under the picture ("Hourglass", "His toes"). */
  label: string;
  /** Hits it takes, as the fight counts them (heat-scaled the same way: `(h) => h.hits(4)`). */
  hits?: number | ((h: HeatScale) => number);
  /** Not a target: something to dodge or watch (a red WATCH OUT instead of HIT THIS). */
  watch?: boolean;
  /** Not this move's target: a foot of the boss's crew (BOSS_CREW), the crowd it brings to the whole fight (drawn beside
   *  the boss, before the arrow, smaller, under a BRINGS flag instead of HIT THIS). On the fight's first card, so the player meets them as the fight starts. */
  crew?: boolean;
  /** Tint, as the fight draws it. */
  tint?: number;
}

export class Every {
  /** Set by the boss director for one update shortly after a phase begins: the first timer that first ran in this phase
   *  and hasn't fired yet fires now (the first such one), so a phase's new move always shows up (instead of the phase being over
   *  before its first cooldown runs out). */
  static kick = false;
  /** The phase the director is updating (each timer remembers the phase it first ran in). */
  static phase = 1;
  t: number;
  every: number;
  private fired = false;
  private born = 0;
  // (no parameter properties: Node runs the core with its types stripped)
  constructor(every: number, start = every) {
    this.every = every;
    this.t = start;
  }
  tick(dt: number): boolean {
    if (!this.born) this.born = Every.phase;
    // one timer takes the kick (the first the brain runs): a phase's move, not a pile-up of every move at once
    if (Every.kick && !this.fired && this.born === Every.phase && this.t > dt) {
      this.t = dt;
      Every.kick = false;
    }
    this.t -= dt;
    if (this.t <= 0) {
      this.t += this.every;
      this.fired = true;
      return true;
    }
    return false;
  }
}

/** Phase colours: amber, red, violet. Every shoe in the fight wears its phase (decoys too). */
export function auraFor(phase: number): number | null {
  return phase <= 1 ? null : phase === 2 ? 0xffa53d : phase === 3 ? 0xff3d3d : 0xc04dff;
}

export type HeatScale = ReturnType<typeof heatScale>;

/** Default scaling for every set-piece (a fight's own numbers win where it has them), for a heat id: Mild … Inferno. */
export function heatScale(id: HeatId) {
  const r = heatRank(id);
  return {
    /** 0 = Mild … 4 = Inferno. */
    rank: r,
    /** Hits to clear a prop. */
    hits: (base: number) => base + [0, 0, 1, 2, 3][r],
    /** Slices a missed move takes. */
    slices: (base: number) => base + [0, 0, 0, 1, 1][r],
    /** Seconds between uses of a move. */
    cooldown: (sec: number) => sec * [1.5, 1.2, 1, 0.85, 0.7][r],
    /** Wind-up before a move lands. */
    windup: (sec: number) => sec * [1.4, 1.2, 1, 0.9, 0.8][r],
    /** Adds summoned (waiters, pigeons, blacksmiths). */
    adds: (base: number) => base + [0, 1, 1, 2, 3][r],
    /** Peel stun and perk freeze length. */
    stun: (sec: number) => sec * [0.7, 1, 1, 1.2, 1.4][r],
  };
}
