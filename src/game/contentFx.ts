// Hooks for content that brings its own behaviour to the game loop, so new acts and feet live in new files:
// - an act's effect layer (weather and lighting that change wave by wave, print overlays, impact words): looks only,
//   modules in src/game/view/acts/ exporting `actFx` (keyed by act number), which also register their feet's and
//   moves' choreography as they load; and
// - the content's rules (feet whose abilities need more than a trait, an act's own rules): the core's
//   (src/core/content.ts), run here on the scene's game, beside the act layers.
// The game scene calls these; each hook is optional.

import { CORE_FOOT_FX, coreActs, coreContentFrame } from '../core/content';
import type { DamageOpts } from '../core/combat';
import { actOf } from '../data/stages';
import type { Arena } from './arena';
import type { Foot } from './Foot';

export interface ActFx {
  /** A wave of this act is shown (it began, or a saved run resumed into it). n is the run's wave. */
  enter?(a: Arena, n: number): void;
  /** The run moved on to another act, or the scene is ending: remove what `enter` made. */
  leave?(a: Arena): void;
  /** The peel's ability was swapped mid-act (Peel Roulette, Shape-Shift): redo anything built on it. */
  abilityChanged?(a: Arena): void;
  /** Every frame, real time (also in the shop and between waves). */
  tick?(a: Arena, dt: number): void;
  /** Damage landed on a foot (after armour), from any source. */
  hit?(a: Arena, f: Foot, x: number, y: number, dealt: number, crit: boolean, source: string): void;
  /** A foot was defeated. */
  kill?(a: Arena, f: Foot): void;
}

export interface FootFx {
  /** Its first frame on the field. */
  spawn?(a: Arena, f: Foot): void;
  /** Every frame it's alive (game time). */
  tick?(a: Arena, f: Foot, dt: number): void;
  kill?(a: Arena, f: Foot): void;
  /** Damage landed on it (after armour), from any source. */
  hit?(a: Arena, f: Foot, dealt: number, source: string): void;
  /** Its parry turned a smack aside (the 'parry' trait). Return true if it played its own sound (then the stock
   * shield sound is skipped). */
  parry?(a: Arena, f: Foot): boolean;
  /** Its stomp swiped n tips (the 'thief' trait). Return true if it played its own sound (then the stock one is
   * skipped). */
  steal?(a: Arena, f: Foot, n: number): boolean;
  /** The pizza it stomped burns another slice (the 'scorch' trait, a moment after the stomp). Return true if it played
   * its own sound (then the stock fire sound is skipped). */
  scorch?(a: Arena, f: Foot): boolean;
  /** Its stink cloud filled and spoiled a slice (the 'stink' trait). Return true if it played its own sound (then the
   * stock squelch is skipped). */
  stink?(a: Arena, f: Foot): boolean;
  /** Its medic patched up `n` feet near it (the 'medic' trait). */
  medic?(a: Arena, f: Foot, n: number): void;
  /** A smack slipped off its polish (the 'glossy' trait). Return true if it played its own sound and words. */
  slip?(a: Arena, f: Foot): boolean;
  /** It tripped on the way down (the 'clumsy' trait). Return true if it played its own sound and words. */
  trip?(a: Arena, f: Foot): boolean;
  /** It's been held as a friendly zombie: its tick stops, so drop what it had going. */
  zombieHeld?(a: Arena, f: Foot): void;
  /** Return true to cancel a killing blow (the foot stays on 1 HP or whatever the hook sets). */
  spare?(a: Arena, f: Foot, source: string): boolean;
}

const mods = import.meta.glob<{ actFx?: Record<number, ActFx> }>('./view/acts/*.ts', { eager: true });
const ACTS: Record<number, ActFx> = {};
const FEET: Record<string, FootFx> = {};
for (const k of Object.keys(mods).sort()) Object.assign(ACTS, mods[k].actFx ?? {});
type Src = DamageOpts['source'];
// the feet whose rules are the core's (src/core/content.ts), on the scene's game
for (const [id, h] of Object.entries(CORE_FOOT_FX)) {
  FEET[id] = {
    spawn: h.spawn && ((a, f) => h.spawn!(a.core, f)),
    tick: h.tick && ((a, f, dt) => h.tick!(a.core, f, dt)),
    kill: h.kill && ((a, f) => h.kill!(a.core, f)),
    hit: h.hit && ((a, f, dealt, source) => h.hit!(a.core, f, dealt, source as Src)),
    parry: h.parry && ((a, f) => h.parry!(a.core, f)),
    steal: h.steal && ((a, f, n) => h.steal!(a.core, f, n)),
    scorch: h.scorch && ((a, f) => h.scorch!(a.core, f)),
    stink: h.stink && ((a, f) => h.stink!(a.core, f)),
    medic: h.medic && ((a, f, n) => h.medic!(a.core, f, n)),
    slip: h.slip && ((a, f) => h.slip!(a.core, f)),
    trip: h.trip && ((a, f) => h.trip!(a.core, f)),
    zombieHeld: h.zombieHeld && ((a, f) => h.zombieHeld!(a.core, f)),
    spare: h.spare && ((a, f, source) => h.spare!(a.core, f, source as Src)),
  };
}

let current: number | null = null;
let arena: Arena | null = null;

export const contentFx = {
  /** A new scene (or none, when it shuts down): the last act's layer is dropped. */
  reset(a: Arena | null): void {
    if (current !== null && arena) {
      coreActs.reset(arena.core);
      ACTS[current]?.leave?.(arena);
    }
    current = null;
    arena = a;
  },
  wave(a: Arena, n: number): void {
    coreActs.wave(a.core, n);
    const act = actOf(n);
    if (act !== current) {
      if (current !== null) ACTS[current]?.leave?.(a);
      current = act;
    }
    ACTS[act]?.enter?.(a, n);
  },
  abilityChanged(a: Arena): void {
    if (current === null) return;
    coreActs.abilityChanged(a.core);
    ACTS[current]?.abilityChanged?.(a);
  },
  tick(a: Arena, dt: number): void {
    // (the core's content watches the field every frame, before the world's steps)
    coreContentFrame(a.core, dt);
    if (current !== null) ACTS[current]?.tick?.(a, dt);
  },
  hit(a: Arena, f: Foot, x: number, y: number, dealt: number, crit: boolean, source: string): void {
    if (current !== null) {
      coreActs.hit(a.core, f, x, y, dealt, crit, source as Src);
      ACTS[current]?.hit?.(a, f, x, y, dealt, crit, source);
    }
    FEET[f.type.id]?.hit?.(a, f, dealt, source);
  },
  parry(a: Arena, f: Foot): boolean {
    return FEET[f.type.id]?.parry?.(a, f) ?? false;
  },
  steal(a: Arena, f: Foot, n: number): boolean {
    return FEET[f.type.id]?.steal?.(a, f, n) ?? false;
  },
  scorch(a: Arena, f: Foot): boolean {
    return FEET[f.type.id]?.scorch?.(a, f) ?? false;
  },
  stink(a: Arena, f: Foot): boolean {
    return FEET[f.type.id]?.stink?.(a, f) ?? false;
  },
  medic(a: Arena, f: Foot, n: number): void {
    FEET[f.type.id]?.medic?.(a, f, n);
  },
  slip(a: Arena, f: Foot): boolean {
    return FEET[f.type.id]?.slip?.(a, f) ?? false;
  },
  trip(a: Arena, f: Foot): boolean {
    return FEET[f.type.id]?.trip?.(a, f) ?? false;
  },
  zombieHeld(a: Arena, f: Foot): void {
    FEET[f.type.id]?.zombieHeld?.(a, f);
  },
  kill(a: Arena, f: Foot): void {
    if (current !== null) {
      coreActs.kill(a.core, f);
      ACTS[current]?.kill?.(a, f);
    }
    FEET[f.type.id]?.kill?.(a, f);
  },
  footTick(a: Arena, f: Foot, dt: number): void {
    const h = FEET[f.type.id];
    if (!h) return;
    if (!f.brain.fxSpawned) {
      f.brain.fxSpawned = true;
      h.spawn?.(a, f);
    }
    h.tick?.(a, f, dt);
  },
  spare(a: Arena, f: Foot, source: string): boolean {
    return FEET[f.type.id]?.spare?.(a, f, source) ?? false;
  },
};
