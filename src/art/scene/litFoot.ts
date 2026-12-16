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
  /** Its shin in shade: `col` multiplied over its leg from its ankle (`from` design units above the sole, about the
   *  foot frame's top, 268) up, at `a` by `to` units up (a far foot's leg stepping back from its lit ankle). */
  shin?: { col: string; a: number; from?: number; to?: number };
}

/** The foot frame's top above the sole (design units): its ankle; a fade that starts below it eats the ankle. */
const ANKLE = 268;

/**
 * A small, far foot's leg and fade (Rare run 2: a foot under about 90 card units whose top was faded inside its own
 * frame, `fade: [270, 222]`, lost its ankle and read as a thumb). Its ankle and a stretch of its own leg stay solid,
 * the shin darkens a little as it rises and the leg fades out well above the ankle, so the eye reads toes, a foot and
 * a leg going up. `light` is the card's; its own `fade` and `shin` are replaced. Pass the result to `litFoot`.
 */
export function farFoot(light: FootLight, o: { leg?: number; shin?: string; a?: number; flip?: boolean } = {}): LitFootOpts {
  const leg = o.leg ?? 110;
  return {
    leg,
    flip: o.flip,
    light: {
      ...light,
      shin: { col: o.shin ?? '#5a5068', a: o.a ?? 0.45, from: ANKLE - 6, to: ANKLE + leg * 0.8 },
      fade: [ANKLE + leg * 0.96, ANKLE + leg * 0.12],
    },
  };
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
  /** Its leg tile's width (texels), centred on the canvas (the figure's). */
  legW?: number;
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
  if (L.shin) {
    const { col, a, from = ANKLE - 6, to = ANKLE + 80 } = L.shin;
    const [m, mx] = makeCanvas(W, H);
    mx.drawImage(c, 0, 0);
    const g = mx.createLinearGradient(0, fig.oy - from * k, 0, fig.oy - to * k);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, col);
    mx.globalCompositeOperation = 'multiply';
    mx.globalAlpha = a;
    mx.fillStyle = g;
    mx.fillRect(0, 0, W, Math.max(0, fig.oy - from * k));
    mx.globalAlpha = 1;
    mx.globalCompositeOperation = 'destination-in';
    mx.drawImage(c, 0, 0);
    x.clearRect(0, 0, W, H);
    x.drawImage(m, 0, 0);
    m.width = 0;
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
  return { canvas: out, ox, oy: fig.oy, k: res, legW: fig.legW };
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

export interface LegShape {
  /** Which way the key light is across the leg: -1 from the left, 1 from the right. */
  key: -1 | 1;
  /** The light's colour laid along the lit side, and how strongly (0.22). */
  lit?: string;
  litA?: number;
  /** The shade's colour down the far side, and how strongly (0.4). */
  shade?: string;
  shadeA?: number;
  /** A light behind it catching the far edge (a rim), its colour and strength. */
  rim?: { col: string; a: number };
  /** The darkness laid down it as it rises out of the light (as `legColumn`'s). */
  dark?: { col: string; a: number };
  /** How far the calf swells out (0.12 of the ankle's width): a cartoon swell, not anatomy. */
  calf?: number;
  /** A bare leg: its colour pulled `a` (0…1) towards `col`, the skin of the foot's instep in the card's light, where the
   *  foot's lit painting and the leg's raw section part company (a bare leg otherwise reads as a pole of another colour
   *  above the ankle). */
  skin?: { col: string; a: number };
  /** Rows of texture a unit of its length (0.5; it's smooth up its length, so a card short of memory can take less). */
  res?: number;
}

/**
 * A lit foot's leg as a round column to run on up out of the picture (Tron 2026-12-13: a straight flat leg reads as a
 * pole or a post): its section under the cut `legTop` cleared, swelling gently at the calf and narrowing to the knee,
 * shaded round (the key's light down one side, a core shadow down the other, a rim off the far edge) and darkening as it
 * rises. `len` card units long (drawn with `drawLegColumn` at that `len`, so the calf sits where it should). Once, in a
 * card's `prepare`.
 */
export function shapedLeg(f: LitFoot, len: number, o: LegShape): HTMLCanvasElement {
  const row = f.legRow ?? 2;
  const W = f.canvas.width;
  // the leg's edges along its section: its tile's width, centred (reading the canvas back would stall a shop slice on
  // the GPU for tens of ms); a foot without one is read
  let cx = W / 2;
  let hw = ((f.legW ?? 0) - 1) / 2;
  if (!f.legW) {
    const px = f.canvas.getContext('2d')!.getImageData(0, row, W, 1).data;
    let l = -1;
    let r = -1;
    for (let i = 0; i < W; i++) {
      if (px[i * 4 + 3] > 60) {
        if (l < 0) l = i;
        r = i;
      }
    }
    if (l < 0) return legColumn(f, o.dark ?? { col: '#000000', a: 0 });
    cx = (l + r + 1) / 2;
    hw = (r - l + 1) / 2;
  }
  // (half a texel a unit down its length: it changes slowly that way)
  const rows = Math.max(32, Math.min(240, Math.round(len * f.k * (o.res ?? 0.5))));
  // the straight column, shaded round across its width (the shading on a layer of its own, faded in over the column's
  // first ankle-width so it meets the foot's own painted leg without a seam)
  const [s, sx] = makeCanvas(W, rows);
  sx.drawImage(f.canvas, 0, row, W, 1, 0, 0, W, rows);
  if (o.skin) {
    sx.globalCompositeOperation = 'color';
    sx.globalAlpha = o.skin.a;
    sx.fillStyle = o.skin.col;
    sx.fillRect(0, 0, W, rows);
    sx.globalAlpha = 1;
    sx.globalCompositeOperation = 'destination-in';
    sx.drawImage(f.canvas, 0, row, W, 1, 0, 0, W, rows);
    sx.globalCompositeOperation = 'source-over';
  }
  const [sh, shx] = makeCanvas(W, rows);
  const lit = o.lit ?? '#fff4e0';
  const shade = o.shade ?? '#1a1420';
  const la = o.litA ?? 0.22;
  const sa = o.shadeA ?? 0.4;
  const from = o.key < 0 ? cx - hw : cx + hw;
  const to = o.key < 0 ? cx + hw : cx - hw;
  const g = shx.createLinearGradient(from, 0, to, 0);
  g.addColorStop(0, rgba(lit, la * 0.5));
  g.addColorStop(0.22, rgba(lit, la));
  g.addColorStop(0.42, rgba(lit, 0));
  g.addColorStop(0.55, rgba(shade, sa * 0.12));
  g.addColorStop(0.75, rgba(shade, sa * 0.6));
  g.addColorStop(0.92, rgba(shade, sa));
  g.addColorStop(1, rgba(shade, sa * 0.85));
  shx.fillStyle = g;
  shx.fillRect(0, 0, W, rows);
  if (o.rim) {
    const rg = shx.createLinearGradient(to - (to - from) * 0.12, 0, to, 0);
    rg.addColorStop(0, rgba(o.rim.col, 0));
    rg.addColorStop(0.7, rgba(o.rim.col, o.rim.a));
    rg.addColorStop(1, rgba(o.rim.col, o.rim.a * 0.4));
    shx.fillStyle = rg;
    shx.fillRect(0, 0, W, rows);
  }
  if (o.dark) {
    const dg = shx.createLinearGradient(0, 0, 0, rows);
    const reach = Math.min(1, 420 / Math.max(1, len));
    dg.addColorStop(0, rgba(o.dark.col, o.dark.a));
    dg.addColorStop(Math.max(0.05, 1 - reach * 0.55), rgba(o.dark.col, o.dark.a * 0.52));
    dg.addColorStop(1, rgba(o.dark.col, 0));
    shx.fillStyle = dg;
    shx.fillRect(0, 0, W, rows);
  }
  shx.globalCompositeOperation = 'destination-in';
  const join = Math.min(0.6, ((hw * 2) / f.k / len) * 1.2);
  const fg = shx.createLinearGradient(0, rows * (1 - join), 0, rows);
  fg.addColorStop(0, 'rgba(0,0,0,1)');
  fg.addColorStop(1, 'rgba(0,0,0,0)');
  shx.fillStyle = fg;
  shx.fillRect(0, 0, W, rows);
  sx.globalCompositeOperation = 'source-atop';
  sx.drawImage(sh, 0, 0);
  sx.globalCompositeOperation = 'source-over';
  // each row widened about the leg's middle by the calf's swell at its height (in ankle widths up from the cut)
  const [c, x] = makeCanvas(W, rows);
  const calf = o.calf ?? 0.12;
  const ankle = (hw * 2) / f.k;
  const sm = (a: number, b: number, v: number) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  for (let y = 0; y < rows; y++) {
    const u = ((rows - y) / rows) * (len / ankle);
    const k = 1 + calf * (sm(0.25, 1.5, u) - 0.55 * sm(1.8, 3.4, u));
    x.drawImage(s, 0, y, W, 1, cx - cx * k, y, W * k, 1);
  }
  return c;
}

/** How `terminator` splits a lit foot into its lit side and its shade. */
export interface Terminator {
  /** Where the split falls across each row, 0 (the near edge) … 1 (the far edge). */
  at: number;
  /** How soft the split is, as a fraction of the row (0.08). */
  soft?: number;
  /** The far side: 'right' (the default) or 'left', the side away from the light. */
  far?: 'left' | 'right';
  /** How dark the shade is (0…1) and the colour it multiplies towards (each channel 0…1: a cool shade). */
  depth: number;
  shade: [number, number, number];
  /** The bounce lifting the shade again right at the far edge (taken off `depth` over its last tenth). */
  lift?: number;
  /** Bend the split out towards the far edge away from the foot's widest row: `mid` and `half` its rows (texels) and
   *  `k` how far (the split at `at + k·v²`, v the rows from `mid` in halves, clamped to ±1.2). */
  bend?: { mid: number; half: number; k: number };
}

const step = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a || 1e-6)));
  return t * t * (3 - 2 * t);
};

/** A hard terminator across a finished foot's pixels (`d`, `cw` × `ch` RGBA, unpremultiplied): in each row the far
 *  side (away from the light) turns to a flat, cool shade over a few texels, a two-tone split that follows the foot's
 *  own outline rather than a gradient. It reads as volume at shop size where a gradient reads as airbrushed (Rare
 *  batch 16: Mark of the Peel, Do Not Disturb; batch 17: Bubble Wrap, Thin Crust). */
export function terminator(d: Uint8ClampedArray, cw: number, ch: number, o: Terminator): void {
  const soft = o.soft ?? 0.08;
  const lift = o.lift ?? 0;
  const [sr, sg, sb] = o.shade;
  const left = o.far === 'left';
  for (let j = 0; j < ch; j++) {
    let L = -1;
    let R = -1;
    for (let i = 0; i < cw; i++) {
      if (d[(j * cw + i) * 4 + 3] > 128) {
        if (L < 0) L = i;
        R = i;
      }
    }
    if (R - L < 6) continue;
    let thr = o.at;
    if (o.bend) {
      const v = Math.max(-1.2, Math.min(1.2, (j - o.bend.mid) / o.bend.half));
      thr += o.bend.k * v * v;
    }
    for (let i = L; i <= R; i++) {
      const q = (j * cw + i) * 4;
      if (!d[q + 3]) continue;
      const t = left ? (R - i) / (R - L) : (i - L) / (R - L);
      const m = step(thr, thr + soft, t) * (o.depth - lift * step(0.9, 1, t));
      d[q] *= 1 - m + m * sr;
      d[q + 1] *= 1 - m + m * sg;
      d[q + 2] *= 1 - m + m * sb;
    }
  }
}

/** `terminator` on a foot's own canvas (read back, split, put back). */
export function terminatorOn(c: HTMLCanvasElement, o: Terminator): void {
  const x = c.getContext('2d')!;
  const img = x.getImageData(0, 0, c.width, c.height);
  terminator(img.data, c.width, c.height, o);
  x.putImageData(img, 0, 0);
}
