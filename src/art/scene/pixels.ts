// Painting a card pixel by pixel (Common batch 1, 2026-12-18): what the Rares that passed (Gold Fever, Pizza Drone's
// heirs) each copied into their own file, gathered once. A card describes a material as a function of a point (its
// colour lit by its light, its alpha) and `pixels()` runs it over a box at the canvas's own resolution, so the result is
// as crisp at the prebuild's scale as at 1 texel a unit.
//
//   pixels(ctx, box, (x, y, out) => { …; put(out, rgb, alpha) }, ss)   paint a box (ss × ss samples a pixel for fine edges)
//   hash, vnoise, fbm                                                  noise (value noise and its octaves, 0…1)
//   sat, smooth                                                        clamp to 0…1, smoothstep
//   hex, lerp3, mul3, add3, tint3, norm3, dot3                         colours (0…255) and vectors
//   tone, put                                                          a soft shoulder for hot values, and the output
//   catmull                                                            a smooth path through points
//   homography(from, to)                                               a plane in perspective: four corners to four
//                                                                      (and back with its inverse), for a surface
//                                                                      painted in its own coordinates
//   nearest(path, S, x, y)                                             the nearest point on a polyline: along, across
//
// Everything runs at paint time only (a still's layer or a sprite's bake): nothing here costs a frame.

import { type Ctx, makeCanvas } from '../util';

export type RGB = [number, number, number];
export type V3 = [number, number, number];
export type Pt = [number, number];

/** A hash of two integers, 0…1. */
export function hash(i: number, j: number): number {
  let n = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise, 0…1. */
export function vnoise(x: number, y: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  const d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Octaves of value noise, 0…1. */
export function fbm(x: number, y: number, oct = 4): number {
  let s = 0;
  let a = 0.5;
  let f = 1;
  for (let o = 0; o < oct; o++) {
    s += a * vnoise(x * f, y * f);
    f *= 2.03;
    a *= 0.5;
  }
  return s / (1 - 0.5 ** oct);
}

export const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const smooth = (a: number, b: number, x: number): number => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const lerp3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mul3 = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];
export const add3 = (a: RGB, b: RGB, k = 1): RGB => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
/** Each channel of a times b's (0…255 as 0…1): a colour lit by a light. */
export const tint3 = (a: RGB, b: RGB, k = 1): RGB => [(a[0] * b[0] * k) / 255, (a[1] * b[1] * k) / 255, (a[2] * b[2] * k) / 255];
export function norm3(v: V3): V3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
export const dot3 = (a: readonly number[], b: readonly number[]): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** A soft shoulder for bright values (a hot light rolls off to white rather than clipping). */
export const tone = (v: number): number => (v < 170 ? v : 255 - 85 * Math.exp(-(v - 170) / 85));
/** Write a colour (toned) and an alpha (0…1) to a pixel's out. */
export const put = (o: Float32Array, c: RGB, a = 1): void => {
  o[0] = tone(c[0]);
  o[1] = tone(c[1]);
  o[2] = tone(c[2]);
  o[3] = a;
};

/** Paint a box pixel by pixel in the context's own resolution: `px(x, y, out)` (card units) fills out[0..3] (rgb
 *  0…255, alpha 0…1); the result is laid over what's painted. `ss` samples a pixel ss × ss times (for fine edges).
 *  The context's transform may scale and move (a uniform scale), never rotate or skew. */
export function pixels(ctx: Ctx, box: { x: number; y: number; w: number; h: number }, px: (x: number, y: number, out: Float32Array) => void, ss = 1): void {
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b) || 1;
  const I0 = Math.floor(m.e + box.x * k);
  const J0 = Math.floor(m.f + box.y * k);
  const NI = Math.ceil(box.w * k) + 2;
  const NJ = Math.ceil(box.h * k) + 2;
  const [cv, cx] = makeCanvas(NI, NJ);
  const img = cx.createImageData(NI, NJ);
  const d = img.data;
  const out = new Float32Array(4);
  const n = ss * ss;
  for (let j = 0; j < NJ; j++) {
    for (let i = 0; i < NI; i++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let s = 0; s < n; s++) {
        const x = (I0 + i + ((s % ss) + 0.5) / ss - m.e) / k;
        const y = (J0 + j + (Math.floor(s / ss) + 0.5) / ss - m.f) / k;
        out[3] = 0;
        px(x, y, out);
        const al = Math.min(1, Math.max(0, out[3]));
        if (al <= 0) continue;
        r += out[0] * al;
        g += out[1] * al;
        b += out[2] * al;
        a += al;
      }
      if (a <= 0) continue;
      const q = (j * NI + i) * 4;
      d[q] = r / a;
      d[q + 1] = g / a;
      d[q + 2] = b / a;
      d[q + 3] = (a / n) * 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
}

/** A smooth path through points (Catmull-Rom), `n` steps a span. */
export function catmull(p: Pt[], n: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[Math.min(p.length - 1, i + 2)];
    for (let s = 0; s < n; s++) {
      const t = s / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number): number => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(p[p.length - 1]);
  return out;
}

/** The running length along a polyline at each of its points. */
export function lengths(path: Pt[]): number[] {
  return path.reduce<number[]>((a, p, i) => (a.push(i ? a[i - 1] + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0), a), []);
}

/** The nearest point on a polyline (`S` its `lengths`): [s along it, signed distance across (+ to its right as it
 *  runs, y down), tangent x, y]. */
export function nearest(path: Pt[], S: number[], x: number, y: number): [number, number, number, number] {
  let best = 1e9;
  let bs = 0;
  let bd = 0;
  let tx = 1;
  let ty = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, ay] = path[i];
    const [bx, by] = path[i + 1];
    const ex = bx - ax;
    const ey = by - ay;
    const l2 = ex * ex + ey * ey || 1;
    const t = sat(((x - ax) * ex + (y - ay) * ey) / l2);
    const px = ax + ex * t;
    const py = ay + ey * t;
    const d = Math.hypot(x - px, y - py);
    if (d < best) {
      best = d;
      const l = Math.sqrt(l2);
      tx = ex / l;
      ty = ey / l;
      bs = S[i] + t * l;
      bd = (x - px) * -ty + (y - py) * tx;
    }
  }
  return [bs, bd, tx, ty];
}

/** A projective map of the plane: `map(x, y)` takes `from`'s four corners to `to`'s (in order), `inv` is its
 *  inverse. A flat surface in perspective is painted by running each screen pixel back to the surface's own
 *  coordinates. */
export function homography(from: Pt[], to: Pt[]): { map(x: number, y: number): Pt; inv(x: number, y: number): Pt } {
  const solve = (src: Pt[], dst: Pt[]): number[] => {
    // the 8 unknowns h0…h7 (h8 = 1): two rows a correspondence, by Gaussian elimination
    const A: number[][] = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = src[i];
      const [u, v] = dst[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
    }
    for (let c = 0; c < 8; c++) {
      let p = c;
      for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      [A[c], A[p]] = [A[p], A[c]];
      for (let r = 0; r < 8; r++) {
        if (r === c) continue;
        const f = A[r][c] / A[c][c];
        for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k];
      }
    }
    return [...A.map((row, i) => row[8] / row[i]), 1];
  };
  const apply = (h: number[]) => (x: number, y: number): Pt => {
    const w = h[6] * x + h[7] * y + h[8];
    return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w];
  };
  return { map: apply(solve(from, to)), inv: apply(solve(to, from)) };
}
