// What a peel ability or a topping proc did, as events. The core
// runs the effects (src/core/peel.ts, Peel.run: damage, burns, slows, stuns, marks, chains, finishes, shields, blasts) and
// fires one of these for each thing that shows; the ability visuals (src/game/abilityFx.ts) listen and play it. The
// events fire at the moment the old drawing calls did, in the same order, so the cosmetic generator draws the same.

import type { Foot } from './Foot';
import type { Vfx } from './abilities';

export const PeelFx = {
  /** The ability's name over the peel (a timed or wave-start ability), or in the middle (a meter ability). */
  Named: 'named',
  /** A hit landed on a foot: its element's mark (frost, fire, a glint, a raindrop, an impact). */
  Hit: 'hit',
  /** A foot set on fire. */
  Burn: 'burn',
  /** A foot frozen, and the freeze's sound (once for the lot). */
  Freeze: 'freeze',
  FreezeSound: 'freezeSound',
  /** Freeze Frame's freeze on a meter ability: its sound. */
  SlamFreezeSound: 'slamFreezeSound',
  /** A foot marked to take more. */
  Mark: 'mark',
  /** A chain's sound, and each jump of it. */
  ChainSound: 'chainSound',
  Chain: 'chain',
  /** A foot finished off. */
  Finished: 'finished',
  /** A pizza's shield up. */
  Shield: 'shield',
  /** A capped shield with nowhere left to go (Action.Shield(…).Cap): MAX and a dull clink on the pizza. */
  ShieldMax: 'shieldMax',
  /** A blast going off, and its sound (once for the lot). */
  Blast: 'blast',
  BlastSound: 'blastSound',
} as const;
export type PeelFxId = (typeof PeelFx)[keyof typeof PeelFx];

/** Each event's data. `F`: the foot as the side firing it holds it (the core's feet are the view's, with their
 *  pictures). */
export interface PeelFxData<F = Foot> {
  named: { name: string; color: number; x: number; y: number; big: boolean };
  hit: { foot: F; vfx: Vfx; color: number };
  burn: { foot: F };
  freeze: { foot: F };
  freezeSound: Record<string, never>;
  slamFreezeSound: Record<string, never>;
  mark: { foot: F; color: number };
  chainSound: Record<string, never>;
  chain: { x1: number; y1: number; x2: number; y2: number };
  finished: { foot: F };
  shield: { x: number; y: number; color: number };
  shieldMax: { x: number; y: number };
  blast: { x: number; y: number; r: number };
  blastSound: Record<string, never>;
}

/** A tiny typed emitter: the scene fires, the ability visuals listen. */
export class PeelFxBus {
  private subs = new Map<PeelFxId, ((d: never) => void)[]>();
  on<E extends PeelFxId>(ev: E, fn: (d: PeelFxData[E]) => void): void {
    this.subs.set(ev, [...(this.subs.get(ev) ?? []), fn as (d: never) => void]);
  }
  emit<E extends PeelFxId>(ev: E, d: PeelFxData[E]): void {
    for (const fn of this.subs.get(ev) ?? []) (fn as (d: PeelFxData[E]) => void)(d);
  }
}
