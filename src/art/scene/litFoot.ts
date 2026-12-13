// A roster foot lit by a card's own light: the game's styled foot exactly as the game draws it (its toes, nails,
// shape, colours and accessories: `footFigure` in ../style/figure.ts), at a pose and any size, with the card's light
// laid over it: the key's colour on the side towards it and the shade's colour away from it (multiplied, so its own
// painting shows through), a bounce from below, rims along the edges facing lights behind it, and its leg fading
// out upwards. Nothing in it is a new drawing of the foot (Tron 2026-12-11: the cards' feet are the game's feet).
// Paint it once a stance in a card's `prepare` and keep it in the card's cache.

import { FOOT_FRAME } from '../feetArt';
import type { Pose } from '../style/kit';
import { type Stance, footFigureSteps } from '../style/figure';
import { type Ctx, makeCanvas, rgba } from '../util';
import { type Rim, rimLit } from './burn';

export interface FootLight {
  /** The key: the way to it on screen ([-1, 0] the left), the colour multiplied over the side towards it and the
   *  shade's colour over the side away (white leaves the foot's own colour). */
  key?: { from: [number, number]; lit: string; shade: string };
  /** A colour multiplied over all of it (the world's light: a dusk's violet, the sea's blue-green). */
  wash?: string;
  /** Light coming up from under it (the ground's, a fire's): laid over its lower part, `h` of the foot's height. */
  bounce?: { col: string; a: number; h?: number };
  /** Rims along the edges facing lights behind it (`w` and `soft` in card units). */
  rims?: Rim[];
  /** Its leg fading into the picture: fully gone `from` design units above the sole, solid from `to` down. */
  fade?: [number, number];
}

export interface LitFoot {
  canvas: HTMLCanvasElement;
  /** The sole's contact point (canvas px). */
  ox: number;
  oy: number;
  /** Texels per card unit. */
  k: number;
  /** Its leg's cut cleared down to this row (legTop): where drawLegOn takes the leg's section from. */
  legRow?: number;
}

/**
 * A roster foot `w` card units across at `pose`, with `leg` design units of its leg, in `light`; `res` texels a card
 * unit (1: a texel a unit, the live code's rule). `flip` mirrors it (its big toe on the other side) with the light
 * staying where it is.
 */
export function litFoot(id: string, pose: Pose, w: number, o: LitFootOpts): LitFoot {
  const g = litFootSteps(id, pose, w, o);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

export interface LitFootOpts {
  leg?: number;
  light: FootLight;
  res?: number;
  flip?: boolean;
}

/** litFoot a stage at a time (the foot, its light, each rim): for a card's `prepare`. */
export function* litFootSteps(id: string, pose: Pose, w: number, o: LitFootOpts): Generator<void, LitFoot> {
  const res = o.res ?? 1;
  const k = (w / 220) * res;
  // (the figure in its own slices: a page's first foot warms the style kit up)
  const fig = yield* footFigureSteps(id, pose, k, o.leg ?? 160, false);
  yield;
  const W = fig.canvas.width;
  const H = fig.canvas.height;
  const [c, x] = makeCanvas(W, H);
  let ox = fig.ox;
  if (o.flip) {
    x.save();
    x.translate(W, 0);
    x.scale(-1, 1);
    x.drawImage(fig.canvas, 0, 0);
    x.restore();
    ox = W - fig.ox;
  } else x.drawImage(fig.canvas, 0, 0);
  yield;
  const L = o.light;
  // (the foot's own box: its design frame without the padding, the leg above)
  const { padX } = FOOT_FRAME;
  const fx0 = padX * k;
  const fx1 = W - padX * k;
  const top = fig.oy - 270 * k;
  if (L.wash || L.key) {
    const [m, mx] = makeCanvas(W, H);
    mx.drawImage(c, 0, 0);
    mx.globalCompositeOperation = 'multiply';
    if (L.wash) {
      mx.fillStyle = L.wash;
      mx.fillRect(0, 0, W, H);
    }
    if (L.key) {
      const [lx, ly] = L.key.from;
      const n = Math.hypot(lx, ly) || 1;
      const cx = (fx0 + fx1) / 2;
      const cy = (top + fig.oy) / 2;
      const r = Math.max(fx1 - fx0, fig.oy - top) * 0.55;
      const g = mx.createLinearGradient(cx + (lx / n) * r, cy + (ly / n) * r, cx - (lx / n) * r, cy - (ly / n) * r);
      g.addColorStop(0, L.key.lit);
      g.addColorStop(0.45, L.key.lit);
      g.addColorStop(1, L.key.shade);
      mx.fillStyle = g;
      mx.fillRect(0, 0, W, H);
    }
    // (kept to the foot's silhouette)
    mx.globalCompositeOperation = 'destination-in';
    mx.drawImage(c, 0, 0);
    x.clearRect(0, 0, W, H);
    x.drawImage(m, 0, 0);
  }
  if (L.bounce) {
    const h = (L.bounce.h ?? 0.45) * 270 * k;
    x.globalCompositeOperation = 'source-atop';
    const g = x.createLinearGradient(0, fig.oy, 0, fig.oy - h);
    g.addColorStop(0, rgba(L.bounce.col, L.bounce.a));
    g.addColorStop(1, rgba(L.bounce.col, 0));
    x.fillStyle = g;
    x.fillRect(0, fig.oy - h, W, h + 30 * k);
    x.globalCompositeOperation = 'source-over';
  }
  let out = c;
  for (const r of L.rims ?? []) {
    yield;
    out = rimLit(out, [{ ...r, w: (r.w ?? 4) * res, soft: (r.soft ?? 1.5) * res }]) as HTMLCanvasElement;
  }
  if (L.fade) {
    const ox2 = out.getContext('2d')!;
    ox2.globalCompositeOperation = 'destination-in';
    const g = ox2.createLinearGradient(0, fig.oy - L.fade[0] * k, 0, fig.oy - L.fade[1] * k);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,1)');
    ox2.fillStyle = g;
    ox2.fillRect(0, 0, W, H);
    ox2.globalCompositeOperation = 'source-over';
  }
  return { canvas: out, ox, oy: fig.oy, k: res };
}

/** Draw a lit foot at a stance (its lean, squash and lift; the pose is the one it was painted at) with its sole's
 *  contact at (x, y), `w` card units across (the width it was painted at, or another: it scales). */
export function drawLitFoot(ctx: Ctx, f: LitFoot, stance: Pick<Stance, 'tilt' | 'sx' | 'sy' | 'lift'>, x: number, y: number, w: number, paintedW = w): void {
  const s = w / paintedW;
  const d = s / f.k;
  ctx.save();
  ctx.translate(x, y - stance.lift * (w / 220));
  ctx.rotate(stance.tilt);
  ctx.scale(stance.sx, stance.sy);
  ctx.drawImage(f.canvas, -f.ox * d, -f.oy * d, f.canvas.width * d, f.canvas.height * d);
  ctx.restore();
}

/** Clear a lit foot's top rows (its leg's cut: the outline and the rims run across it) so `drawLegOn` can carry the leg
 *  on up from below them without a seam. Once, in a card's `prepare`. */
export function legTop(f: LitFoot, rows = 6): LitFoot {
  f.canvas.getContext('2d')!.clearRect(0, 0, f.canvas.width, rows);
  f.legRow = rows;
  return f;
}

/** Run a lit foot's leg on up out of the picture (Tron 2026-12-12: a leg fading out reads as a column at small sizes; a
 *  grounded leg running out of the frame doesn't): its leg's section (a row of its canvas under the cut `legTop`
 *  cleared: its colours, the card's light across it, its outline) stretched `len` units on up, at the stance
 *  `drawLitFoot` draws it at (draw it first, under the foot). For a foot painted without `fade`, with leg enough to clear
 *  its cuff. */
export function drawLegOn(ctx: Ctx, f: LitFoot, stance: Pick<Stance, 'tilt' | 'sx' | 'sy' | 'lift'>, x: number, y: number, w: number, paintedW = w, len = 1200): void {
  const s = w / paintedW;
  const d = s / f.k;
  const row = f.legRow ?? 2;
  ctx.save();
  ctx.translate(x, y - stance.lift * (w / 220));
  ctx.rotate(stance.tilt);
  ctx.scale(stance.sx, stance.sy);
  // (down over the cleared rows and a row into the foot's canvas, so there's no seam)
  ctx.drawImage(f.canvas, 0, row, f.canvas.width, 1, -f.ox * d, -f.oy * d - len, f.canvas.width * d, len + (row + 1) * d);
  ctx.restore();
}

/** A lit foot's leg as a column to run on up out of the picture (its section under the cut `legTop` cleared, stretched),
 *  with a darkness laid down it: `col` at `a` at its top, half that a little under halfway, none at the foot (a leg
 *  rising out of a scene's light into its night: a forest fire's, a plasma globe's). Once, in a card's `prepare`. */
export function legColumn(f: LitFoot, dark: { col: string; a: number }, rows = 96): HTMLCanvasElement {
  const row = f.legRow ?? 2;
  const [c, x] = makeCanvas(f.canvas.width, rows);
  x.drawImage(f.canvas, 0, row, f.canvas.width, 1, 0, 0, f.canvas.width, rows);
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(0, 0, 0, rows);
  g.addColorStop(0, rgba(dark.col, dark.a));
  g.addColorStop(0.45, rgba(dark.col, dark.a * 0.52));
  g.addColorStop(1, rgba(dark.col, 0));
  x.fillStyle = g;
  x.fillRect(0, 0, f.canvas.width, rows);
  return c;
}

/** Draw a `legColumn` under a lit foot at its stance (as `drawLegOn` does), `len` units on up: make it just long enough
 *  to leave the picture, so its darkness falls where the picture's top is. */
export function drawLegColumn(ctx: Ctx, f: LitFoot, col: HTMLCanvasElement, stance: Pick<Stance, 'tilt' | 'sx' | 'sy' | 'lift'>, x: number, y: number, w: number, len: number, paintedW = w): void {
  const d = w / paintedW / f.k;
  const row = f.legRow ?? 2;
  ctx.save();
  ctx.translate(x, y - stance.lift * (w / 220));
  ctx.rotate(stance.tilt);
  ctx.scale(stance.sx, stance.sy);
  ctx.drawImage(col, -f.ox * d, -f.oy * d - len, f.canvas.width * d, len + (row + 1) * d);
  ctx.restore();
}
