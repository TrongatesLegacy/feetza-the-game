// Solids traced pixel by pixel into a card (Common batch 8): the recipe Combo Chef's pan and Rolling Pin's pin wrote
// out by hand, as a kit piece. A card describes its hero in 3D (a signed distance per part, or its own ray test), shades
// each hit, and `traceSolid` rasterises it: every sample of a grid `ss` times finer than the canvas's pixels asks the
// card for a part id and a colour, the edges between ids (and against the empty background) are inked with
// anti-aliased discs of the width the card names, and the grid is filtered down and toned (`put`) into the canvas.
// Painting a hero this way (a lit solid with a bold outline) is what reaches the Epics' finish; canvas strokes and
// gradients read as line art beside them (Common batch 7).
//
// Units: the camera works in the card's units (560 × 300 for a window card); a scale and a move in the context's
// transform are honoured, as `pixels()` does. Paint once into a still; never per frame.

import { type Pt, type RGB, put } from './pixels';
import { type Ctx, makeCanvas } from '../util';

export type V3 = [number, number, number];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const addV = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const scaleV = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
/** The mirror direction of a view ray `d` (towards the surface) off a normal `n`. */
export const reflect = (d: V3, n: V3): V3 => addV(d, n, -2 * dot(d, n));

/** A camera looking along +y (the world's z up), pitched down by `pitch` radians, `dist` from the world's origin; the
 *  origin lands on the card at (cx, cy), `k` the card units a world unit makes at the origin's depth × dist. */
export interface Camera {
  eye: V3;
  /** A world point on the card. */
  proj(p: V3): Pt;
  /** The unit ray from the eye through a point of the card. */
  ray(sx: number, sy: number): V3;
}
export function camera(o: { cx: number; cy: number; k: number; pitch: number; dist: number }): Camera {
  const cp = Math.cos(o.pitch);
  const sp = Math.sin(o.pitch);
  return {
    eye: [0, -o.dist * cp, o.dist * sp],
    proj(p) {
      const d = o.dist + p[1] * cp - p[2] * sp;
      return [o.cx + (o.k * p[0]) / d, o.cy - (o.k * (p[1] * sp + p[2] * cp)) / d];
    },
    ray(sx, sy) {
      const a = (sx - o.cx) / o.k;
      const b = -(sy - o.cy) / o.k;
      return norm([a, cp + b * sp, -sp + b * cp]);
    },
  };
}

/** Sphere-trace a signed distance from `o` along `d`: the distance t of the hit, or -1. */
export function march(sdf: (p: V3) => number, o: V3, d: V3, t0: number, tMax: number, eps = 0.001, steps = 120): number {
  let t = t0;
  for (let i = 0; i < steps; i++) {
    const s = sdf([o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]);
    if (s < eps) return t;
    t += s * 0.9;
    if (t > tMax) break;
  }
  return -1;
}

/** A signed distance's normal at p (four samples on a tetrahedron's corners, step e: two thirds of central
 *  differences' cost). */
export function normalAt(sdf: (p: V3) => number, p: V3, e = 0.0015): V3 {
  const a = sdf([p[0] + e, p[1] - e, p[2] - e]);
  const b = sdf([p[0] - e, p[1] - e, p[2] + e]);
  const c = sdf([p[0] - e, p[1] + e, p[2] - e]);
  const d = sdf([p[0] + e, p[1] + e, p[2] + e]);
  return norm([a - b - c + d, -a - b + c + d, -a + b - c + d]);
}

/** A ray's hit on an upright cylinder's side (axis z through (0, 0), radius r, from z0 to z1): t, or -1 (o outside). */
export function hitCylZ(o: V3, d: V3, r: number, z0: number, z1: number): number {
  const a = d[0] * d[0] + d[1] * d[1];
  const b = 2 * (o[0] * d[0] + o[1] * d[1]);
  const c = o[0] * o[0] + o[1] * o[1] - r * r;
  const disc = b * b - 4 * a * c;
  if (a < 1e-9 || disc < 0) return -1;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  if (t < 0) return -1;
  const z = o[2] + d[2] * t;
  return z >= z0 && z <= z1 ? t : -1;
}

/** What a card's sampler returns for one sample: its part's id (1…255; 0 or null for nothing) and its colour (0…255,
 *  may run hot: `put` tones it). */
export interface Sample {
  id: number;
  c: RGB;
}

/**
 * Trace a solid into `box` (card units): `sample(x, y)` once at every pixel's centre, then again at every point of a
 * grid `ss` × finer only in the pixels that need it (a part's edge: a neighbour with another id; or, with `tol`, a
 * neighbour whose colour differs by more than `tol` in a channel); elsewhere the centre's sample stands for the whole
 * pixel, so a hero costs about one sample a pixel and its edges stay smooth. Then the inks: where two neighbouring
 * samples' ids differ, a disc of `inkW(a, b)` card units across (0: no line) is stamped in `ink`; the background is
 * id 0, so `inkW(id, 0)` is the outline's width. Filtered down and laid over what's painted.
 */
export function traceSolid(
  ctx: Ctx,
  box: { x: number; y: number; w: number; h: number },
  ss: number,
  sample: (x: number, y: number) => Sample | null,
  inkW: (a: number, b: number) => number,
  ink: RGB,
  tol = Infinity,
): void {
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b) || 1;
  const I0 = Math.floor(m.e + box.x * k);
  const J0 = Math.floor(m.f + box.y * k);
  const NI = Math.ceil(box.w * k) + 2;
  const NJ = Math.ceil(box.h * k) + 2;
  const GI = NI * ss;
  const GJ = NJ * ss;
  const col = new Float32Array(GI * GJ * 3);
  const ids = new Uint8Array(GI * GJ);
  // one sample at each pixel's centre
  const pid = new Uint8Array(NI * NJ);
  const pcol = new Float32Array(NI * NJ * 3);
  for (let j = 0; j < NJ; j++) {
    for (let i = 0; i < NI; i++) {
      const s = sample((I0 + i + 0.5 - m.e) / k, (J0 + j + 0.5 - m.f) / k);
      if (!s || !s.id) continue;
      const q = j * NI + i;
      pid[q] = s.id;
      pcol[q * 3] = s.c[0];
      pcol[q * 3 + 1] = s.c[1];
      pcol[q * 3 + 2] = s.c[2];
    }
  }
  // the fine grid: sampled afresh where a pixel needs it, the centre's sample copied where it doesn't
  const busy = (q: number, r: number): boolean => {
    if (pid[q] !== pid[r]) return true;
    if (!pid[q] || tol === Infinity) return false;
    for (let c = 0; c < 3; c++) if (Math.abs(pcol[q * 3 + c] - pcol[r * 3 + c]) > tol) return true;
    return false;
  };
  for (let j = 0; j < NJ; j++) {
    for (let i = 0; i < NI; i++) {
      const q = j * NI + i;
      const fine = (i > 0 && busy(q, q - 1)) || (i < NI - 1 && busy(q, q + 1)) || (j > 0 && busy(q, q - NI)) || (j < NJ - 1 && busy(q, q + NI));
      for (let sj = 0; sj < ss; sj++) {
        for (let si = 0; si < ss; si++) {
          const f = (j * ss + sj) * GI + i * ss + si;
          if (!fine) {
            if (!pid[q]) continue;
            ids[f] = pid[q];
            col[f * 3] = pcol[q * 3];
            col[f * 3 + 1] = pcol[q * 3 + 1];
            col[f * 3 + 2] = pcol[q * 3 + 2];
            continue;
          }
          const s = sample((I0 + i + (si + 0.5) / ss - m.e) / k, (J0 + j + (sj + 0.5) / ss - m.f) / k);
          if (!s || !s.id) continue;
          ids[f] = s.id;
          col[f * 3] = s.c[0];
          col[f * 3 + 1] = s.c[1];
          col[f * 3 + 2] = s.c[2];
        }
      }
    }
  }
  const inkA = new Float32Array(GI * GJ);
  const u = k * ss;
  const stamp = (ci: number, cj: number, rad: number): void => {
    const R = Math.ceil(rad);
    for (let y = -R; y <= R; y++) {
      const jj = cj + y;
      if (jj < 0 || jj >= GJ) continue;
      for (let x = -R; x <= R; x++) {
        const ii = ci + x;
        if (ii < 0 || ii >= GI) continue;
        const cov = Math.max(0, Math.min(1, rad + 0.5 - Math.hypot(x, y)));
        if (cov > inkA[jj * GI + ii]) inkA[jj * GI + ii] = cov;
      }
    }
  };
  for (let j = 0; j < GJ - 1; j++) {
    for (let i = 0; i < GI - 1; i++) {
      const a = ids[j * GI + i];
      for (let e = 0; e < 2; e++) {
        const b = e === 0 ? ids[j * GI + i + 1] : ids[(j + 1) * GI + i];
        if (a === b) continue;
        const w = inkW(a, b);
        if (w > 0) stamp(i, j, (w * u) / 2);
      }
    }
  }
  const [cv, cx] = makeCanvas(NI, NJ);
  const img = cx.createImageData(NI, NJ);
  const dd = img.data;
  const o = new Float32Array(4);
  const n = ss * ss;
  for (let j = 0; j < NJ; j++) {
    for (let i = 0; i < NI; i++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sj = 0; sj < ss; sj++) {
        for (let si = 0; si < ss; si++) {
          const q = (j * ss + sj) * GI + i * ss + si;
          const al = inkA[q];
          const a0 = ids[q] ? 1 : 0;
          const aa = al + a0 * (1 - al);
          if (aa <= 0) continue;
          r += ink[0] * al + col[q * 3] * a0 * (1 - al);
          g += ink[1] * al + col[q * 3 + 1] * a0 * (1 - al);
          b += ink[2] * al + col[q * 3 + 2] * a0 * (1 - al);
          a += aa;
        }
      }
      if (a <= 0) continue;
      put(o, [r / a, g / a, b / a]);
      const q = (j * NI + i) * 4;
      dd[q] = o[0];
      dd[q + 1] = o[1];
      dd[q + 2] = o[2];
      dd[q + 3] = (a / n) * 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
}
