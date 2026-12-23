// A Rare card's motion (the plan's table: "one idle loop every few seconds"): a painted still and one moving layer (a
// flash, a squash, a blink, a sway, a pop) that plays a short beat once a loop, and an ambient that keeps the card
// alive the rest of the time (loops never pause: Tron's rule, the animation audit of 2026-12-22).
//
// - The scene is the still: its world in still layers (painted once, by the prebuild), the moving thing in a `sprite`
//   layer (baked alone, moved by the beat), and if the beat needs light that adds or a few particles, a `top` layer the
//   beat draws while it plays. The still must tell the card's story on its own: reduced motion and every list row show
//   it, and the beat only makes the moment land.
// - The beat eases out of the still and back into it: nothing in it jumps, pops in, vanishes or flashes on in one frame
//   at its start or its end (a glow ramps in over 0.1 s or more: `rise`, `flash`'s attack), and the loop audit
//   (`npm run cardloop -- <id>`, sheet:loops) flags any jump at the beat's edges.
// - `rareLive` runs the beat: `beat(u)` gets the beat's progress 0…1 while it plays and sets its sprites; outside it
//   every sprite is put back at rest (`rest()`), so the loop is seamless whatever the beat does, as long as `beat(0)`
//   and `beat(1)` are the rest too (the shapes below all are).
// - The ambient (rareLive's `ambient`, made from the card's handle after `setup`): what keeps moving all loop, beat
//   or no beat (leaves falling, motes in a beam, steam, a flicker, the hero's own idle motion). Its `update` runs every
//   frame after the beat's (or the rest's), so it can add to a sprite's placing, and its `draw` every frame under the
//   beat's top drawing (the beat rides on top). It's a function of the loop's phase p (0…1, wrapping at the loop
//   point): whole cycles a loop (sin(TAU * n * p), (p * n + ph) % 1 for a thing that crosses the card and comes round
//   off it), never a clock of its own or crand, so the loop point is seamless and the same a loop later (the audit
//   checks both). Keep it procedural (no new sprites: most Rares are near RARE_BUDGET) and light, a few dozen marks:
//   every Rare with one is drawn every frame it's on screen (at most 30 a second). With k.calm, fewer. The still
//   doesn't show the ambient: what the still shows that the ambient moves live (a leaf in the air) goes in a
//   `stillOnly` sprite, so the still is as it was and nothing hangs frozen live. `ambientMotes` below is a ready-made
//   one (dust drifting in the light).
// - Rest: a card with no ambient says when it's at rest (CardHooks.resting) and the page doesn't draw it again (the
//   frames between its beats cost nothing, and the card is frozen there: the pause the loop audit lists, src/art/scene/
//   pauses.ts). A card with an ambient never rests: it's drawn every frame.
// - Memory: RARE_BUDGET (the base and the still are a frame each, 1.28 MB of it; the sprites, any strip laid over them
//   and any caches share the rest, about 0.47 MB: a foot in two poses and one small prop). Keep sprite boxes tight; a flash over the whole window is a `top` glow (glowFast), not a sprite.

import type { CardHooks, CardLive, CardSprite } from '../../game/cardArt';
import { rgba } from '../util';
import type { Box } from './kit';

/** A Rare card's texture budget (bytes): its base, its still, its sprites and its caches; a ceiling, not a target
 *  (the base and still alone are 1.28 MB, so keep the moving sprites small). Epics take 2.25 MB. */
export const RARE_BUDGET = 1.75 * 1048576;

export interface RareBeat {
  /** The loop (s): the beat comes round once in it. A few seconds: about 4–7. */
  loop: number;
  /** When the beat starts in the loop (s), and how long it plays (s). It must end inside the loop (at + dur ≤ loop). */
  at: number;
  dur: number;
}

export interface RareParts {
  /** Set the sprites for the beat at progress u (0…1, eased by the shapes below). */
  beat(u: number): void;
  /** The sprites at rest (the still's own placing): called on each drawn frame outside the beat (a resting card isn't drawn again). Default: every sprite
   *  `rareLive` was handed put back to x, y 0, no turn, scale 1, alpha 1 (0 for a live-only one). */
  rest?(): void;
  /** Draw the beat's own top layer at progress u (a glow, sparks); only while the beat plays. */
  draw?(ctx: CanvasRenderingContext2D, u: number): void;
  /** Work before the card first moves (a slice a step), as CardHooks.prepare. */
  prepare?(): Iterator<unknown>;
}

/** A Rare's ambient: run every frame of the loop, beat or no beat. `p` is the loop's phase (0…1, wrapping at the loop
 *  point: whole cycles of it only), `u` the beat's progress (0…1) or -1 at rest, so the ambient can answer the beat (the
 *  leaves blown back by a flare). */
export interface RareAmbient {
  /** Each frame, after the beat has set its sprites (or put them at rest): may add to a sprite's placing. */
  update?(p: number, u: number): void;
  /** Each frame, on the `top` layer under the beat's own drawing. */
  draw?(ctx: CanvasRenderingContext2D, p: number, u: number): void;
}

/** rareLive's live code, marked with whether it pauses (no ambient: at rest between its beats, frozen there), for
 *  cardArtProblems: a Rare that pauses must be on PAUSE_ALLOWED (src/art/scene/pauses.ts). */
export type RareLiveFn = ((k: CardLive) => CardHooks) & { readonly rarePauses: boolean };

/** A Rare card's live code from its beat: `setup` gets the card's handle and returns the beat's parts; `sprites` names
 *  the sprite layers the default `rest` resets (and their resting alpha); `ambient` (made after setup, from the same
 *  handle) what keeps moving all loop. */
export function rareLive(o: RareBeat & { sprites?: Record<string, number>; setup(k: CardLive): RareParts; ambient?(k: CardLive): RareAmbient }): RareLiveFn {
  if (o.at < 0 || o.at + o.dur > o.loop) throw new Error('rareLive: the beat must fit inside the loop');
  const fn = (k: CardLive): CardHooks => {
    const parts = o.setup(k);
    const sprites: [CardSprite, number][] = Object.entries(o.sprites ?? {}).map(([id, a]) => [k.sprite(id), a]);
    const restAll = () => {
      for (const [s, a] of sprites) {
        s.x = s.y = s.rotation = 0;
        s.scaleX = s.scaleY = 1;
        s.alpha = a;
      }
      parts.rest?.();
    };
    /** The beat's progress at t, or -1 at rest. */
    const at = (t: number): number => {
      const u = ((((t - o.at) % o.loop) + o.loop) % o.loop) / o.dur;
      return u < 1 ? u : -1;
    };
    let u = -1;
    restAll();
    const amb = o.ambient?.(k);
    if (!amb) {
      // (no ambient: the card as it has always been, at rest between its beats and not drawn again there)
      return {
        loop: o.loop,
        prepare: parts.prepare,
        update(_dt, t) {
          u = at(t);
          if (u < 0) restAll();
          else parts.beat(u);
        },
        draw(ctx) {
          if (u >= 0 && parts.draw) parts.draw(ctx, u);
        },
        resting: (t) => at(t) < 0,
        beats: [[o.at, o.dur]],
      };
    }
    /** The loop's phase at t (0…1). */
    const phase = (t: number): number => (((t % o.loop) + o.loop) % o.loop) / o.loop;
    let p = 0;
    return {
      loop: o.loop,
      prepare: parts.prepare,
      update(_dt, t) {
        u = at(t);
        p = phase(t);
        if (u < 0) restAll();
        else parts.beat(u);
        amb.update?.(p, u);
      },
      draw(ctx) {
        amb.draw?.(ctx, p, u);
        if (u >= 0 && parts.draw) parts.draw(ctx, u);
      },
      beats: [[o.at, o.dur]],
    };
  };
  return Object.assign(fn, { rarePauses: !o.ambient });
}

// ——— beat shapes: each 0 at u = 0 and u = 1, so the beat starts and ends at rest ———

const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

/** A rise and fall: 0 → 1 at `peak` → 0, eased both ways. */
export function bump(u: number, peak = 0.35): number {
  if (u <= 0 || u >= 1) return 0;
  const x = u < peak ? u / peak : (1 - u) / (1 - peak);
  return x * x * (3 - 2 * x);
}

/** A struck spring: kicked to 1 at once, ringing down `n` half-swings (signed), damped to 0 by u = 1. A squash's
 *  wobble, a sign swinging, a bell. */
export function spring(u: number, n = 3, attack = 0.06): number {
  if (u <= 0 || u >= 1) return 0;
  const a = sat(u / attack);
  return a * Math.cos(u * n * Math.PI) * (1 - u) ** 1.6;
}

/** A ramp in: 0 at u = 0 up to 1 by u = `len`, eased. Fade in what the beat adds at its start (a ring, a glow, a
 *  speck) over 0.1 s or more (`len` = 0.1 / the beat's dur), so nothing pops on in one frame; `rise(1 - u, len)` fades
 *  it out at the end. */
export function rise(u: number, len: number): number {
  const x = sat(u / len);
  return x * x * (3 - 2 * x);
}

/** A flash: on at once (or over `attack` of the beat: one at the beat's start needs 0.1 s of it, 0.1 / dur, or it
 *  pops on in one frame), a second dimmer flicker, out by `len` of the beat. */
export function flash(u: number, len = 0.45, attack = 0): number {
  if (u <= 0 || u >= len) return 0;
  const x = u / len;
  const on = Math.max(0.18, attack / len + 0.06);
  return Math.max(x < on ? 1 : 0, x > 0.3 && x < 0.48 ? 0.6 : 0) * (1 - x * 0.4) * (attack > 0 ? rise(u, attack) : 1);
}

/** Squash and stretch for a sprite at rest scale 1 from a signed spring value (+ squashed wide and low). */
export function squash(s: CardSprite, v: number, amt = 0.14): void {
  s.scaleX = 1 + v * amt;
  s.scaleY = 1 - v * amt;
}

// ——— a ready-made ambient ———

const TAU = Math.PI * 2;
/** A fixed hash of (i, j) in 0…1: the same every loop and every visit (an ambient never draws crand). */
const h01 = (i: number, j: number): number => {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

export interface AmbientMotesOpts {
  /** Where they drift: each crosses it and comes round, fading out at its top and bottom edges. */
  box: Box;
  n: number;
  /** Falling (down) instead of rising. */
  down?: boolean;
  /** Times a mote crosses the box in a loop (each mote one of 1…cross: whole numbers, so the loop is seamless). */
  cross?: number;
  /** Radius (scene units, a range). */
  size?: [number, number];
  col?: string;
  /** The brightest a mote gets. */
  a?: number;
  /** How lit a mote is where it is (0…1: in a beam, near a fire), default everywhere. */
  lit?: (x: number, y: number) => number;
  /** k.calm: a third as many. */
  calm?: boolean;
}

/** Dust drifting through the light, a function of the loop's phase (a Rare's ambient): each mote crosses its box a
 *  whole number of times a loop, swaying and glinting in whole cycles, faded out where it comes round. Light that adds
 *  ('lighter'). */
export function ambientMotes(o: AmbientMotesOpts): RareAmbient {
  const b = o.box;
  const n = o.calm ? Math.ceil(o.n / 3) : o.n;
  const cross = Math.max(1, Math.round(o.cross ?? 1));
  const [s0, s1] = o.size ?? [0.8, 1.6];
  const ms = Array.from({ length: n }, (_, i) => ({
    x: b.x + h01(i, 1) * b.w,
    y0: h01(i, 2),
    c: 1 + Math.floor(h01(i, 3) * cross),
    sway: 1 + Math.floor(h01(i, 4) * 2),
    amp: 2 + h01(i, 5) * 5,
    glint: 2 + Math.floor(h01(i, 6) * 3),
    ph: h01(i, 7) * TAU,
    r: s0 + h01(i, 8) * (s1 - s0),
  }));
  return {
    draw(ctx, p) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const m of ms) {
        const f = (((m.y0 + (o.down ? 1 : -1) * m.c * p) % 1) + 1) % 1;
        const y = b.y + f * b.h;
        const x = m.x + Math.sin(TAU * m.sway * p + m.ph) * m.amp;
        const l = o.lit ? o.lit(x, y) : 1;
        // (faded out at the box's edges, where it comes round: never a pop)
        const a = (o.a ?? 0.55) * l * Math.sin(Math.PI * f) * (0.6 + 0.4 * Math.sin(TAU * m.glint * p + m.ph));
        if (a <= 0.004) continue;
        ctx.fillStyle = rgba(o.col ?? '#fff0c8', a);
        ctx.beginPath();
        ctx.arc(x, y, m.r, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    },
  };
}
