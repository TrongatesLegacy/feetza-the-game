// A picture bent along a curve. Generic: anything pulled, poured or blown out of shape (a foot spaghettified by a black
// hole, a scarf streaming in the wind, a banner, a ribbon of taffy). The picture is cut into thin slices across its
// length, each laid along its own stretch of the curve, turned to it and as wide as the curve says there, so the
// picture follows the curve smoothly; split into strands along its length, each strand can take its own curve (the
// toes of a foot drawn out into separate noodles).
//
// - `ribbon(ctx, img, src, path, o)`: the part `src` of img laid along `path` (points from the end its bottom goes to,
//   up to its top's end), `o.width` wide (a number, or a function of where along it, 0 at the path's start … 1 at its
//   end).
// - `spiralPath(o)`: points along a spiral falling in to a centre on a tilted disc (a whirlpool, an accretion disc,
//   a drain): for ribbon's path.

import type { Ctx } from '../util';

type P = [number, number];

export interface RibbonOpts {
  /** How wide it is along the path (scene units): a number, or a function of where (0 the path's start … 1 its end). */
  width: number | ((s: number) => number);
  /** How strong it is along the path (0…1, as `width`): a strand fading or burning out towards one end. */
  alpha?: (s: number) => number;
  /** How far each slice runs past its own stretch, as a fraction of it (default 0): on a tight curve the slices fan
   *  open on the outside; a little bleed closes the gaps. */
  bleed?: number;
}

/**
 * The part `src` of `img` laid along `path`: its bottom edge at path[0], its top at the path's end, each segment of the
 * path taking an equal share of its rows, turned along the segment and as wide as `o.width` there. A straight path the
 * picture's own height and width draws it as it is.
 */
export function ribbon(ctx: Ctx, img: CanvasImageSource, src: { x: number; y: number; w: number; h: number }, path: P[], o: RibbonOpts): void {
  const n = path.length - 1;
  if (n < 1) return;
  const wAt = typeof o.width === 'number' ? () => o.width as number : o.width;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = path[i];
    const [bx, by] = path[i + 1];
    const dx = ax - bx;
    const dy = ay - by;
    const L = Math.hypot(dx, dy);
    if (L < 0.01) continue;
    // (this segment's rows: from the bottom of the picture up, so path[0] takes its bottom rows)
    const r1 = src.y + src.h * (1 - i / n);
    const r0 = src.y + src.h * (1 - (i + 1) / n);
    const w = wAt((i + 0.5) / n);
    const a = o.alpha ? o.alpha((i + 0.5) / n) : 1;
    if (a <= 0.003) continue;
    ctx.save();
    ctx.translate(bx, by);
    // (local +y runs from the segment's top end, b, to its bottom end, a)
    ctx.rotate(Math.atan2(dy, dx) - Math.PI / 2);
    ctx.globalAlpha *= a;
    // (a hair longer than the segment so neighbours meet without a seam)
    const b = L * (o.bleed ?? 0);
    ctx.drawImage(img, src.x, r0, src.w, r1 - r0, -w / 2, -0.4 - b / 2, w, L + 0.8 + b);
    ctx.restore();
  }
}

export interface SpiralOpts {
  /** The centre it falls in to, and the disc's tilt (its height over its width as we see it). */
  x: number;
  y: number;
  tilt: number;
  /** Its turn of the disc (radians, the ellipse's rotation). */
  rot?: number;
  /** Radius at angle `a0`, and how fast it shrinks per radian (a falling-in spiral: r = r0 · e^(−fall · (a − a0))). */
  r0: number;
  a0: number;
  fall: number;
}

/** The point on a spiral at angle a (radians round the centre, increasing the way things fall in). */
export function spiralAt(o: SpiralOpts, a: number): P {
  const r = o.r0 * Math.exp(-o.fall * (a - o.a0));
  const ex = Math.cos(a) * r;
  const ey = Math.sin(a) * r * o.tilt;
  const c = Math.cos(o.rot ?? 0);
  const s = Math.sin(o.rot ?? 0);
  return [o.x + ex * c - ey * s, o.y + ex * s + ey * c];
}

/** Points along a spiral from angle a0 to a1 (n segments). */
export function spiralPath(o: SpiralOpts, a0: number, a1: number, n: number): P[] {
  return Array.from({ length: n + 1 }, (_, i) => spiralAt(o, a0 + ((a1 - a0) * i) / n));
}
