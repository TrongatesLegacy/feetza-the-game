// The content's own rules for its feet in the core (an act's feet whose abilities need more than a trait), with the
// `Game` as their arena: plain state, no Phaser, so they run in Node too. The scene's content hooks
// (src/game/contentFx.ts) run these alongside the act layers' looks (src/game/view/acts/); the Node host runs them
// alone (src/core/node.ts). Their looks are their views' (src/game/view/acts/), told through beats
// (`g.look.boss(name, beat)`, as the fights' are).
//
// A new act's feet: a file in ./acts/ exporting `footFx` (keyed by foot id) and, if it watches the field every frame,
// `frame`, listed below.

import type { FightGame } from './bosses/beats';
import type { DamageOpts } from './combat';
import type { FootState } from './foot';
import type { ContentHooks } from './game';
import { footFx as trattoria } from './acts/trattoria';
import { footFx as act8, frame as act8Frame } from './acts/act8';
import { footFx as gods } from './acts/gods';
import { footFx as persians } from './acts/persians';

export interface CoreFootFx {
  /** Its first step on the field. */
  spawn?(g: FightGame, f: FootState): void;
  /** Every step it's alive (game time). */
  tick?(g: FightGame, f: FootState, dt: number): void;
  kill?(g: FightGame, f: FootState): void;
  /** Damage landed on it (after armour), from any source. */
  hit?(g: FightGame, f: FootState, dealt: number, source: DamageOpts['source']): void;
  /** Its parry turned a smack aside (the 'parry' trait). True if it played its own sound (then the stock shield sound
   *  is skipped). */
  parry?(g: FightGame, f: FootState): boolean;
  /** Its stomp swiped n tips (the 'thief' trait). True if it played its own sound. */
  steal?(g: FightGame, f: FootState, n: number): boolean;
  /** The pizza it stomped burns another slice (the 'scorch' trait). True if it played its own sound. */
  scorch?(g: FightGame, f: FootState): boolean;
  /** True to cancel a killing blow (the foot stays on 1 HP or whatever the hook sets). */
  spare?(g: FightGame, f: FootState, source: DamageOpts['source']): boolean;
}

export const CORE_FOOT_FX: Record<string, CoreFootFx> = { ...trattoria, ...act8, ...gods, ...persians };

/** The content's watchers, every frame (real seconds) before the world's steps: the scene's frame, or each of the
 *  Node host's steps. */
const FRAME: ((g: FightGame, real: number) => void)[] = [act8Frame];

export function coreContentFrame(g: FightGame, real: number): void {
  for (const fn of FRAME) fn(g, real);
}

/** A foot's own per-step moment from the core's content (its spawn the first time). */
export function coreFootTick(g: FightGame, f: FootState, dt: number): void {
  const h = CORE_FOOT_FX[f.type.id];
  if (!h) return;
  if (!f.brain.fxSpawned) {
    f.brain.fxSpawned = true;
    h.spawn?.(g, f);
  }
  h.tick?.(g, f, dt);
}

/** The core's content as the game's content hooks (the Node host's: the scene's run these through its own). */
export function coreContentHooks(gr: () => FightGame): ContentHooks<FootState> {
  const fx = (f: FootState) => CORE_FOOT_FX[f.type.id];
  return {
    parry: (f) => fx(f)?.parry?.(gr(), f) ?? false,
    hit: (f, _x, _y, dealt, _crit, source) => fx(f)?.hit?.(gr(), f, dealt, source),
    spare: (f, source) => fx(f)?.spare?.(gr(), f, source) ?? false,
    kill: (f) => fx(f)?.kill?.(gr(), f),
    steal: (f, n) => fx(f)?.steal?.(gr(), f, n) ?? false,
    scorch: (f) => fx(f)?.scorch?.(gr(), f) ?? false,
    footTick: (f, dt) => coreFootTick(gr(), f, dt),
    abilityChanged: () => {},
  };
}
