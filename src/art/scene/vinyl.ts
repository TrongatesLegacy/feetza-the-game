// Glossy things painted pixel by pixel: inflated vinyl (a bouncy castle, a lilo, a beach ball), wet rubber, lacquer.
// Generic: the caller describes the surface as a field over the picture, a pixel at a time (how much of the pixel it
// covers, its colour, its height out of the picture, optionally the way its surface faces before that height bends
// it, and its occlusion); this works out its normal from the height and lights it as one glossy material:
//
// - a key light wrapped round the form (its colour), the shade taking an ambient colour (the sky's, the room's);
// - the environment reflected in it (`env`: what the surface sees in the direction a mirror would show, by how far up
//   that direction points), stronger at grazing angles (Fresnel), so tops show the sky and edges glare;
// - two highlights: the key's sharp one and a rim light's (a light from behind catching the edges);
// - occlusion where forms meet.
//
// `vinyl(ctx, box, field, o)` paints it (in the context's own scale: crisp at any bake). `skyEnv()` makes an
// environment from a sky's colours. Pizza Party's bouncy castle and balloons, Endless Feast's hydra.

import { type Ctx, makeCanvas } from '../util';
import type { Box } from './kit';

export type RGB = [number, number, number];
export type V3 = [number, number, number];

/** One pixel of the surface: its coverage (0…1), colour (0–255), height out of the picture (units), the way it faces
 *  before the height bends it (default straight out at us), its occlusion (1 open … 0 shut). */
export interface VinylPx {
  a: number;
  col: RGB;
  h: number;
  n?: V3;
  ao?: number;
}

export interface VinylOpts {
  /** Towards the key light (x right, y down, z out of the picture), its colour, how much it lights. */
  light: V3;
  lightCol: string;
  lightA?: number;
  /** The shade's colour and strength (the light from everything else). */
  ambient: string;
  ambientA?: number;
  /** The reflected world: its colour for a direction whose upward part is `up` (−1 straight down … 1 straight up)
   *  and sideways part `side`. */
  env: (up: number, side: number) => RGB;
  /** How mirror-like it is (0 matt … 1 a mirror at grazing angles; vinyl ~0.55). */
  gloss?: number;
  /** The key's highlight: its sharpness (a Phong exponent) and strength. */
  shine?: number;
  specA?: number;
  /** A light from behind catching its edges (towards it), its colour and strength. */
  rim?: V3;
  rimCol?: string;
  rimA?: number;
}

const rgbOf = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const norm = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const lerp3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** An environment from a sky: its zenith, its horizon (and a glow on it towards `glowSide`: −1 left … 1 right), the
 *  ground under it. */
export function skyEnv(zenith: string, horizon: string, ground: string, glow?: string, glowSide = 0): (up: number, side: number) => RGB {
  const Z = rgbOf(zenith);
  const Hc = rgbOf(horizon);
  const G = rgbOf(ground);
  const Gl = glow ? rgbOf(glow) : null;
  return (up, side) => {
    if (up < 0) return lerp3(Hc, G, Math.min(1, -up * 3));
    let c = lerp3(Hc, Z, Math.min(1, Math.pow(up, 0.6)));
    if (Gl) {
      const g = Math.max(0, 1 - up * 2.2) * Math.max(0, 1 - Math.abs(side - glowSide) * 0.9);
      c = lerp3(c, Gl, g * 0.8);
    }
    return c;
  };
}

/** Paint a glossy surface over `box` (units) from its field (see the module's comment). */
export function vinyl(ctx: Ctx, box: Box, field: (x: number, y: number) => VinylPx | null, o: VinylOpts): void {
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b) || 1;
  const Wp = Math.max(2, Math.round(box.w * k));
  const Hp = Math.max(2, Math.round(box.h * k));
  const n = Wp * Hp;
  const A = new Float32Array(n);
  const Hh = new Float32Array(n);
  const C = new Float32Array(n * 3);
  const N = new Float32Array(n * 3);
  const O = new Float32Array(n);
  for (let j = 0; j < Hp; j++) {
    const y = box.y + ((j + 0.5) * box.h) / Hp;
    for (let i = 0; i < Wp; i++) {
      const p = j * Wp + i;
      const f = field(box.x + ((i + 0.5) * box.w) / Wp, y);
      if (!f || f.a <= 0) continue;
      A[p] = Math.min(1, f.a);
      Hh[p] = f.h;
      C[p * 3] = f.col[0];
      C[p * 3 + 1] = f.col[1];
      C[p * 3 + 2] = f.col[2];
      const nb = f.n ?? [0, 0, 1];
      N[p * 3] = nb[0];
      N[p * 3 + 1] = nb[1];
      N[p * 3 + 2] = nb[2];
      O[p] = f.ao ?? 1;
    }
  }
  const L = norm(o.light);
  const Lc = rgbOf(o.lightCol);
  const la = o.lightA ?? 1;
  const Am = rgbOf(o.ambient);
  const aa = o.ambientA ?? 0.45;
  const gloss = o.gloss ?? 0.55;
  const shine = o.shine ?? 60;
  const specA = o.specA ?? 0.9;
  // (the half vectors: the viewer is straight out of the picture)
  const Hk = norm([L[0], L[1], L[2] + 1]);
  const R = o.rim ? norm(o.rim) : null;
  const Hr = R ? norm([R[0], R[1], R[2] + 1]) : null;
  const Rc = rgbOf(o.rimCol ?? '#ffffff');
  const ra = o.rimA ?? 0.6;
  const [cv, cx] = makeCanvas(Wp, Hp);
  const img = cx.createImageData(Wp, Hp);
  const d = img.data;
  for (let j = 0; j < Hp; j++) {
    for (let i = 0; i < Wp; i++) {
      const p = j * Wp + i;
      const a = A[p];
      if (a <= 0) continue;
      // the height's slope (units per unit), only between covered pixels
      const hl = i > 0 && A[p - 1] > 0 ? Hh[p - 1] : Hh[p];
      const hr = i < Wp - 1 && A[p + 1] > 0 ? Hh[p + 1] : Hh[p];
      const hu = j > 0 && A[p - Wp] > 0 ? Hh[p - Wp] : Hh[p];
      const hd = j < Hp - 1 && A[p + Wp] > 0 ? Hh[p + Wp] : Hh[p];
      const gx = ((hr - hl) * k) / 2;
      const gy = ((hd - hu) * k) / 2;
      let nx = N[p * 3] - gx;
      let ny = N[p * 3 + 1] - gy;
      let nz = N[p * 3 + 2];
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl;
      ny /= nl;
      nz /= nl;
      const ao = O[p];
      // diffuse, wrapped a little round the form
      const nd = nx * L[0] + ny * L[1] + nz * L[2];
      const dif = Math.max(0, (nd + 0.25) / 1.25) * la;
      // the reflection of the view (straight in) about the normal: up is −y
      const rz = 2 * nz * nz - 1;
      const up = -2 * nz * ny;
      const side = 2 * nz * nx;
      const e = o.env(Math.max(-1, Math.min(1, up)), side);
      const fres = gloss * (0.08 + 0.92 * Math.pow(1 - Math.max(0, nz), 3)) * (0.6 + 0.4 * Math.max(0, rz + 1) * 0.5);
      const sp = Math.pow(Math.max(0, nx * Hk[0] + ny * Hk[1] + nz * Hk[2]), shine) * specA;
      const sp2 = Hr ? Math.pow(Math.max(0, nx * Hr[0] + ny * Hr[1] + nz * Hr[2]), shine * 0.35) * ra * Math.pow(1 - Math.max(0, nz), 1.5) : 0;
      for (let c = 0; c < 3; c++) {
        const alb = C[p * 3 + c] / 255;
        const lit = alb * (Am[c] * aa + Lc[c] * dif) * ao;
        const v = lit * (1 - fres * 0.6) + e[c] * fres * (0.4 + 0.6 * ao) + Lc[c] * sp * ao + Rc[c] * sp2;
        d[p * 4 + c] = v > 255 ? 255 : v < 0 ? 0 : v;
      }
      d[p * 4 + 3] = a * 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.drawImage(cv, box.x, box.y, box.w, box.h);
}

/** A tube's height across it: a rounded section (a cylinder's, squarer with `square` > 0, an inflated seam's), from
 *  its middle (u 0) to its edge (|u| 1), times its radius. */
export function tubeH(u: number, r: number, square = 0.3): number {
  const a = Math.abs(u);
  if (a >= 1) return 0;
  return r * Math.pow(1 - Math.pow(a, 2 + square * 4), 0.5);
}
