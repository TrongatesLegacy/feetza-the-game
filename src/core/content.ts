// The content's own rules for its feet in the core (an act's feet whose abilities need more than a trait), with the
// `Game` as their arena: plain state, no Phaser, so they run in Node too. The scene's content hooks
// (src/game/contentFx.ts) run these alongside the act layers' looks (src/game/view/acts/); the Node host runs them
// alone (src/core/node.ts). Their looks are their views' (src/game/view/acts/), told through beats
// (`g.look.boss(name, beat)`, as the fights' are).
//
// A new act's feet: a file in ./acts/ exporting `footFx` (keyed by foot id), and its act's own rules `actFx` (keyed by
// act number: a wave of it shown, the act left, a hit) and, if it watches the field every frame, `frame`, listed
// below.

import type { FightGame } from './bosses/beats';
import type { DamageOpts } from './combat';
import type { FootState } from './foot';
import type { ContentHooks } from './game';
import { footFx as trattoria } from './acts/trattoria';
import { footFx as act4 } from './acts/act4';
import { footFx as act7 } from './acts/act7';
import { footFx as act7b } from './acts/act7b';
import { footFx as extras } from './acts/extras';
import { footFx as act8, frame as act8Frame } from './acts/act8';
import { footFx as gods } from './acts/gods';
import { footFx as persians } from './acts/persians';
import { actFx as act9Acts, footFx as act9 } from './acts/act9';
import { actOf } from '../data/stages';
// (the acts' hero moves register themselves with the hero kit)
import './acts/gotham';
import './acts/leonidas';
import './acts/variants';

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
  /** Its stink cloud filled over the pizza below and spoiled a slice (the 'stink' trait). True if it played its own
   *  sound. */
  stink?(g: FightGame, f: FootState): boolean;
  /** Its medic patched up `n` feet near it (the 'medic' trait). */
  medic?(g: FightGame, f: FootState, n: number): void;
  /** A smack slipped off its polish (the 'glossy' trait). True if it played its own sound and words (then the stock
   *  SLIPPED! and boing are skipped). */
  slip?(g: FightGame, f: FootState): boolean;
  /** It tripped on the way down (the 'clumsy' trait). True if it played its own sound and words (then the stock
   *  WHOOPS! is skipped). */
  trip?(g: FightGame, f: FootState): boolean;
  /** It's been held as a friendly zombie: its tick stops, so drop what it had going. */
  zombieHeld?(g: FightGame, f: FootState): void;
  /** True to cancel a killing blow (the foot stays on 1 HP or whatever the hook sets). */
  spare?(g: FightGame, f: FootState, source: DamageOpts['source']): boolean;
}

export const CORE_FOOT_FX: Record<string, CoreFootFx> = { ...trattoria, ...act4, ...act7, ...act7b, ...act8, ...gods, ...persians, ...act9, ...extras };

/** An act's own rules (its feet's are CoreFootFx). */
export interface CoreActFx {
  /** A wave of this act is shown (it began, or a saved run resumed into it). n is the run's wave. */
  enter?(g: FightGame, n: number): void;
  /** The run moved on to another act, or the scene is ending: undo what `enter` did. */
  leave?(g: FightGame): void;
  /** The peel's ability was swapped mid-act (Peel Roulette, Shape-Shift): redo anything built on it. */
  abilityChanged?(g: FightGame): void;
  /** Damage landed on a foot (after armour), from any source. */
  hit?(g: FightGame, f: FootState, x: number, y: number, dealt: number, crit: boolean, source: DamageOpts['source']): void;
  /** A foot was defeated. */
  kill?(g: FightGame, f: FootState): void;
}

const CORE_ACTS: Record<number, CoreActFx> = { ...act9Acts };

/** The act each game is in (its rules' `enter` was the last called). */
const currentAct = new WeakMap<FightGame, number>();

/** The acts' rules, run by the scene's contentFx (with the act layers' looks) and by the Node host. */
export const coreActs = {
  wave(g: FightGame, n: number): void {
    const act = actOf(n);
    const cur = currentAct.get(g);
    if (act !== cur) {
      if (cur !== undefined) CORE_ACTS[cur]?.leave?.(g);
      currentAct.set(g, act);
    }
    CORE_ACTS[act]?.enter?.(g, n);
  },
  /** A new scene, or none: the last act's rules are left. */
  reset(g: FightGame): void {
    const cur = currentAct.get(g);
    if (cur !== undefined) CORE_ACTS[cur]?.leave?.(g);
    currentAct.delete(g);
  },
  abilityChanged(g: FightGame): void {
    const cur = currentAct.get(g);
    if (cur !== undefined) CORE_ACTS[cur]?.abilityChanged?.(g);
  },
  hit(g: FightGame, f: FootState, x: number, y: number, dealt: number, crit: boolean, source: DamageOpts['source']): void {
    const cur = currentAct.get(g);
    if (cur !== undefined) CORE_ACTS[cur]?.hit?.(g, f, x, y, dealt, crit, source);
  },
  kill(g: FightGame, f: FootState): void {
    const cur = currentAct.get(g);
    if (cur !== undefined) CORE_ACTS[cur]?.kill?.(g, f);
  },
};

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
    hit: (f, x, y, dealt, crit, source) => {
      coreActs.hit(gr(), f, x, y, dealt, crit, source);
      fx(f)?.hit?.(gr(), f, dealt, source);
    },
    spare: (f, source) => fx(f)?.spare?.(gr(), f, source) ?? false,
    kill: (f) => {
      coreActs.kill(gr(), f);
      fx(f)?.kill?.(gr(), f);
    },
    steal: (f, n) => fx(f)?.steal?.(gr(), f, n) ?? false,
    scorch: (f) => fx(f)?.scorch?.(gr(), f) ?? false,
    stink: (f) => fx(f)?.stink?.(gr(), f) ?? false,
    medic: (f, n) => fx(f)?.medic?.(gr(), f, n),
    slip: (f) => fx(f)?.slip?.(gr(), f) ?? false,
    trip: (f) => fx(f)?.trip?.(gr(), f) ?? false,
    zombieHeld: (f) => fx(f)?.zombieHeld?.(gr(), f),
    footTick: (f, dt) => coreFootTick(gr(), f, dt),
    abilityChanged: () => coreActs.abilityChanged(gr()),
  };
}
