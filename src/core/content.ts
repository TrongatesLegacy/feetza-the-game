// The content's own rules for its feet in the core (an act's feet whose abilities need more than a trait), with the
// `Game` as their arena: plain state, no Phaser, so they run in Node too. The scene's content hooks
// (src/game/contentFx.ts) run these alongside the acts still on the scene (src/game/acts/); the Node host runs them
// alone (src/core/node.ts). A foot's hooks are in one place or the other, never both.
//
// A new act's feet: a file in ./acts/ exporting `footFx` (keyed by foot id), listed below.

import type { FightGame } from './bosses/beats';
import type { FootState } from './foot';
import { footFx as trattoria } from './acts/trattoria';

export interface CoreFootFx {
  /** Its first step on the field. */
  spawn?(g: FightGame, f: FootState): void;
  /** Every step it's alive (game time). */
  tick?(g: FightGame, f: FootState, dt: number): void;
}

export const CORE_FOOT_FX: Record<string, CoreFootFx> = { ...trattoria };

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
