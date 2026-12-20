// What each place peel's window shows (src/art/peelPlace.ts): the corner of its location's backdrop, the hero motion
// played over it (frame loops painted by the scene's own painters, exported from its scene file), the place's own
// touches each frame, and what happens when a smack lands. Coordinates are the scene's (1920 × 1080 screen px);
// what flies off the peel is sized and sped in peel units (the peel is 220 × 360).
//
// The defs themselves are in src/content/places/<location>.ts, one a file, each with its scene: they load with it
// (src/game/sceneLoad.ts: loadPlace), the Trattoria's at boot, and register themselves here. Which places have a
// window is known from boot (src/content/scenes.ts: the files there), so a peel's look never waits for one.

import type { LocationId } from './backdrops';
import type { Ctx } from './util';
import { traced } from '../game/packTrace';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** What a place's touches see: its clock, the time since the last smack, the smack's envelope, a cosmetic random,
 *  reduced motion, and somewhere to keep its own state. */
export interface PlaceState {
  t: number;
  sm: number;
  hit(len?: number): number;
  r: () => number;
  calm: number;
  mem: Record<string, number>;
  /** The still (a thumbnail): nothing moving. */
  still: boolean;
}

export type PlaceSpr = 'ember' | 'spark' | 'sparkB' | 'sparkG' | 'sparkV' | 'flake' | 'drop' | 'feather' | 'smoke' | 'steam' | 'sauce' | 'dust' | 'glint' | 'mote' | 'confetti';

/** Throw something off the peel: from scene point (sx, sy), moving (vx, vy) peel units/s, sized s0 → s1 peel units,
 *  living `life` s; gravity in peel units/s² (down the screen). */
export type PlaceEmit = (spr: PlaceSpr, sx: number, sy: number, vx: number, vy: number, s0: number, s1: number, life: number, o?: { grav?: number; drag?: number; a?: number; fin?: number; spin?: number }) => void;

/** Where a loop is drawn this frame: shifted, turned and scaled about a pivot (scene px; the box's centre by
 *  default), faded, flipped. */
export interface LoopAt {
  dx?: number;
  dy?: number;
  rot?: number;
  sc?: number;
  px?: number;
  py?: number;
  a?: number;
  flip?: boolean;
}

export interface LoopDef {
  /** Where its frames go (scene px); paint draws one frame in the box's own coordinates. */
  box: Box;
  n: number;
  fps: number;
  /** Added light (fire, glow) rather than painted over. */
  add?: boolean;
  /** On a smack: how much brighter it flares, and how much faster it runs (negative: backwards). */
  flare?: number;
  rush?: number;
  alpha?: number | ((s: PlaceState) => number);
  /** Which frame to show (fractional) instead of running through them. */
  show?(s: PlaceState): number;
  /** Runs of frames that loop on their own (a gull's idle, its call): the cross-fade wraps within each. */
  segs?: [number, number][];
  /** Where it's drawn this frame (null: hidden). */
  at?(s: PlaceState): LoopAt | null;
  paint(c: Ctx, ph: number, i: number): void;
}

export interface PlaceDef {
  /** The scene's box the window shows: this wide about this centre (its height follows the window's shape). */
  crop: { cx: number; cy: number; w: number };
  /** The bezel's colour (its metal, wood or stone). */
  bezel: string;
  /** Layers left out of the window's base (drawn live instead). */
  skip?: string[];
  /** Layers painted on their own and laid over the loops (in front of the motion), or under them (frontUnder):
   *  these, or every layer after `frontFrom`. */
  front?: string[];
  frontFrom?: string;
  frontUnder?: boolean;
  loops?: LoopDef[];
  /** Touch-ups on the painted base (canvas px per scene px k, the crop). */
  base?(c: Ctx, k: number, crop: Box): void;
  /** Each frame, in scene px: under the loops (and the front, when it's over them), and over everything. */
  under?(g: Ctx, s: PlaceState): void;
  fx?(g: Ctx, s: PlaceState): void;
  /** A smack lands. */
  smack?(s: PlaceState, emit: PlaceEmit): void;
  /** The still's moment (its clock). */
  stillT?: number;
  /** A flash of light over the whole window as a smack lands (its colour, its strength; a soft one by default). */
  flash?: [string, number];
}

/** The place defs that are in (registered by their files as they load). */
export const PLACE_DEFS: Partial<Record<LocationId, PlaceDef>> = traced('placeDefs', {});

export function registerPlace(loc: LocationId, def: PlaceDef): void {
  PLACE_DEFS[loc] = def;
}
