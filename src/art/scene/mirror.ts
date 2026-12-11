// Still water as a mirror, and what breaks it. Generic: a lake, a puddle, a flooded floor. Anything painted above the
// water (a sky, mountains, a foot on a stone) is laid back in it upside down about its own waterline, darkened a little
// and tinted by the water; ripples spreading from a point break the reflection into wobbling bands (each row of it
// slid sideways) and lay rings of light and shade over it, until the water settles back to glass.
//
// - `reflect(ctx, img, at, line, o)`: img (drawn at `at` in the scene) laid in the water flipped about the waterline
//   `line`, in rows, each slid by `o.wobble(y)` (a ripple field's), clipped to `o.clip` (the water's area).
// - `rippleField(sources, t)`: the rows' slide for the rings spreading at time t (seconds) from each source: a
//   function of y for `reflect`'s wobble, and `rings(ctx)` drawing their rings of light and shade.

import { type Ctx, rgba } from '../util';

type Box = { x: number; y: number; w: number; h: number };

export interface ReflectOpts {
  /** How strong the reflection is (0…1, default 0.85: water reflects less than a mirror). */
  a?: number;
  /** Rows (scene units, default 3): smaller is smoother and costs more. */
  row?: number;
  /** Each row's slide sideways at its y in the water (a ripple field's `wobble`); none, it's glass. */
  wobble?: (y: number) => number;
  /** Only within this area (the water's). */
  clip?: Box;
  /** Squash the reflection's height (a water seen at a grazing angle shortens it a little; default 1). */
  squash?: number;
}

/** `img`, drawn at `at` in the scene, laid upside down in the water about the waterline `line`, row by row (each slid
 *  by the ripples). Only what's above the line reflects. */
export function reflect(ctx: Ctx, img: CanvasImageSource & { width: number; height: number }, at: Box, line: number, o: ReflectOpts = {}): void {
  const top = at.y;
  const bot = Math.min(at.y + at.h, line);
  if (bot <= top) return;
  const sq = o.squash ?? 1;
  const row = o.row ?? 3;
  const ky = img.height / at.h;
  // the rows overlap a hair so no seam shows between them; overlapping at less than full strength they'd stripe, so
  // they're laid at full strength on a scratch canvas (the reflection's own area, in the target's pixels) and that is
  // laid in the water once at the reflection's strength
  const m = ctx.getTransform();
  const wob = o.wobble ? 24 : 0;
  const y0 = line + (line - bot) * sq;
  const y1 = y0 + (bot - top) * sq + 1;
  const pts = [
    [at.x - wob, y0],
    [at.x + at.w + wob, y0],
    [at.x - wob, y1],
    [at.x + at.w + wob, y1],
  ].map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]);
  const px0 = Math.floor(Math.min(...pts.map((p) => p[0])));
  const py0 = Math.floor(Math.min(...pts.map((p) => p[1])));
  const pw = Math.ceil(Math.max(...pts.map((p) => p[0]))) - px0;
  const ph = Math.ceil(Math.max(...pts.map((p) => p[1]))) - py0;
  if (pw <= 0 || ph <= 0) return;
  const s = scratch(pw, ph);
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.clearRect(0, 0, pw, ph);
  s.setTransform(m.a, m.b, m.c, m.d, m.e - px0, m.f - py0);
  // (from the waterline down: each row of the reflection is the row of the thing as far above the line)
  for (let d = 0; d < bot - top; d += row) {
    const h = Math.min(row, bot - top - d);
    const sy = bot - d - h;
    const y = y0 + d * sq;
    const dx = o.wobble ? o.wobble(y) : 0;
    s.save();
    s.translate(0, y + h * sq);
    s.scale(1, -1);
    s.drawImage(img, 0, (sy - at.y) * ky, img.width, h * ky, at.x + dx, 0, at.w, h * sq + 0.6);
    s.restore();
  }
  ctx.save();
  if (o.clip) {
    ctx.beginPath();
    ctx.rect(o.clip.x, o.clip.y, o.clip.w, o.clip.h);
    ctx.clip();
  }
  ctx.globalAlpha *= o.a ?? 0.85;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(s.canvas, 0, 0, pw, ph, px0, py0, pw, ph);
  ctx.restore();
}

/** One scratch canvas for reflect, grown as needed (one reflection at a time). */
let scratchCtx: CanvasRenderingContext2D | null = null;
function scratch(w: number, h: number): CanvasRenderingContext2D {
  if (!scratchCtx || scratchCtx.canvas.width < w || scratchCtx.canvas.height < h) {
    const c = document.createElement('canvas');
    c.width = Math.max(w, scratchCtx?.canvas.width ?? 0);
    c.height = Math.max(h, scratchCtx?.canvas.height ?? 0);
    scratchCtx = c.getContext('2d')!;
  }
  return scratchCtx;
}

export interface RippleSource {
  /** Where it starts (the scene's point on the water), and when (seconds). */
  x: number;
  y: number;
  t0: number;
  /** How far it spreads (its radius at the end, scene units) and how long it lasts (s). */
  r: number;
  life: number;
  /** How hard it disturbs the water (the rows' slide at its start, units; default 4). */
  amp?: number;
}

/** The water seen at an angle: a ring of radius r shows as an ellipse this flat. */
const FLAT = 0.17;

/**
 * The ripples spreading from `sources` at time t: `wobble(y)` (how far the reflection's row at y slides: rows near each
 * spreading ring rock to and fro, dying as it spreads) and `rings(ctx)` (each source's rings: two or three concentric
 * crests, each a line of the sky's light on its near side and a shade on its far side, fading as they spread). A
 * source before its start or after its life adds nothing, so a loop that ends with every ring gone is seamless.
 */
export function rippleField(sources: RippleSource[], t: number, o: { light?: string; shade?: string } = {}): { wobble(y: number): number; rings(ctx: Ctx): void; calm: boolean } {
  const live = sources
    .map((s) => ({ s, k: (t - s.t0) / s.life }))
    .filter(({ k }) => k > 0 && k < 1)
    .map(({ s, k }) => {
      // (fast out, slowing: a ring decelerates as it spreads)
      const e = 1 - (1 - k) ** 2;
      return { s, k, rad: s.r * e, die: (1 - k) ** 1.6 };
    });
  return {
    calm: live.length === 0,
    wobble(y) {
      let dx = 0;
      for (const { s, k, rad, die } of live) {
        const ry = rad * FLAT;
        const d = Math.abs(y - s.y);
        // (the rows the rings cross, out to the outer ring: rocking, faster near the centre)
        if (d > ry + 6) continue;
        const edge = 1 - Math.max(0, (d - ry) / 6);
        dx += (s.amp ?? 4) * die * edge * Math.sin(d * 0.9 - k * 40 + s.x * 0.01);
      }
      return dx;
    },
    rings(ctx) {
      const light = o.light ?? '#e8f2ff';
      const shade = o.shade ?? '#0a1a34';
      ctx.save();
      for (const { s, rad, die } of live)
        for (let j = 0; j < 3; j++) {
          const rr = rad * (1 - j * 0.22);
          if (rr <= 2) continue;
          const a = die * (1 - j * 0.25);
          const ry = rr * FLAT;
          // (the shade on the crest's far side, then its lit near side: a little lower)
          ctx.strokeStyle = rgba(shade, 0.35 * a);
          ctx.lineWidth = 1.6 + rr * 0.012;
          ctx.beginPath();
          ctx.ellipse(s.x, s.y - 0.8, rr, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = rgba(light, 0.55 * a);
          ctx.lineWidth = 1 + rr * 0.008;
          ctx.beginPath();
          ctx.ellipse(s.x, s.y + 0.9, rr, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      ctx.restore();
    },
  };
}
