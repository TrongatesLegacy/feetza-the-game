// A Rare card's motion (the plan's table: "one idle loop every few seconds"): a painted still and one moving layer (a
// flash, a squash, a blink, a sway, a pop) that plays a short beat once a loop and is still the rest of the time.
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
//   and `beat(1)` are the rest too (the shapes below all are). At rest the card says so (CardHooks.resting) and the
//   page doesn't draw it again: most of a Rare's frames cost nothing.
// - Memory: RARE_BUDGET (the base and the still are a frame each, 1.28 MB of it; the sprites, any strip laid over them
//   and any caches share the rest, about 0.47 MB: a foot in two poses and one small prop). Keep sprite boxes tight; a flash over the whole window is a `top` glow (glowFast), not a sprite.

import type { CardHooks, CardLive, CardSprite } from '../../game/cardArt';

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

/** A Rare card's live code from its beat: `setup` gets the card's handle and returns the beat's parts; `sprites` names
 *  the sprite layers the default `rest` resets (and their resting alpha). */
export function rareLive(o: RareBeat & { sprites?: Record<string, number>; setup(k: CardLive): RareParts }): (k: CardLive) => CardHooks {
  if (o.at < 0 || o.at + o.dur > o.loop) throw new Error('rareLive: the beat must fit inside the loop');
  return (k) => {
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
    };
  };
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
