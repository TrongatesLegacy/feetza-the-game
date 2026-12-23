// Stampede's card (Rare: a still and one idle beat; the Rare gate, SP1, the bulls; rebuilt in Rare fix run 3,
// 2026-12-22, to the re-grade's plan). Down at street level in a narrow Andalusian street on a hot afternoon: the
// whitewashed walls with their ochre skirting, iron grilles, balconies and geraniums, the cobbles running away to a
// sunlit church at the far end. The herd comes charging down it out of the shade, and the lead bull, head down, ploughs
// horns first into the three feet standing in its path (Pedicure Patty, Barefoot Bob and Clumsy Clara, big and
// front-on), who tip back as they're hit, the dust bursting up round them. Every few seconds the charge: the lead bull
// surges in, SLAM, the three are knocked back, the dust bursts and it all settles.
//
// One key: the sun, high on the left and a little in front of us. The left wall is in shade and throws its shadow over
// the left of the street; the right wall and the cobbles past the shadow are in full sun; the bulls and the feet are lit
// on their left with a hard terminator and a gold rim, the sky's blue in their shade. The street is ray traced pixel by
// pixel (walls, cobbles, the far church, the bulls' cast shadows); the bulls are ray marched solids (hide, muscle, horns,
// hooves); the feet are the roster's own.
//
// Far to near: the street, the far bulls, the dust (painted once); the feet (one sprite: knocked back); the lead bull (a
// sprite: it surges). Live: the beat (the slam's flash and the dust burst), and all loop (the ambient) the dust the
// lead bull drags behind it rolling up and away, and dust glinting in the sun over the street (behind the bull and the
// feet: neither is ever drawn over).

import { type CardSceneSpec, cardVignette } from '../../art/scene/card';
import { formTone, rampOf, sheen } from '../../art/scene/form';
import { type R, glowFast } from '../../art/scene/kit';
import { keyLight } from '../../art/scene/keyLight';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legTop, litFoot, shapedLeg, terminatorOn } from '../../art/scene/litFoot';
import { type V3, dot, norm, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, fbm, hash, lerp3, pixels, put, sat, smooth, vnoise } from '../../art/scene/pixels';
import { RARE_BUDGET, type RareAmbient, bump, rareLive, rise, spring } from '../../art/scene/rare';
import { STANCES } from '../../art/style/figure';
import { pxPerUnit } from '../../art/style/kit';
import { softly } from '../../art/scene/paint';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, type CardSprite, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;

// ——— the camera and the street (world metres: x across, y away from us, z up) ———

/** The vanishing point's x, the horizon, the focal length and the eye's height. */
const VX = 192;
const HY = 196;
const F = 600;
const EZ = 0.55;
/** A world point on the card. */
const proj = (x: number, y: number, z: number): [number, number] => [VX + (F * x) / y, HY - (F * (z - EZ)) / y];
/** The ray from the eye through a point of the card. */
const rayAt = (sx: number, sy: number): V3 => norm([(sx - VX) / F, 1, -(sy - HY) / F]);
/** The street's walls (x), their height and the church across its far end (y). */
const XL = -3.0;
const XR = 3.3;
const WH = 4.6;
const YEND = 46;
/** Towards the sun: high on the left, a little in front of us. */
const SUN: V3 = norm([-0.5, -0.38, 0.78]);
const SUNC: RGB = [255, 236, 200];
const SKYC: RGB = [150, 172, 218];
const BNC: RGB = [236, 198, 150];
/** The key for the kit's helpers (the feet's light, the contact shadows, the grade): the sun's way on the card. */
const L = keyLight({ x: -200, y: -150, col: '#ffd690', reach: 760, dark: '#1c1426', fill: '#5a6a9a', rimCol: '#ffe8b8' });

/** A surface lit: its albedo under the sun (`sun` its visibility, 0…1), the sky over it and the street's bounce. */
function lit(alb: RGB, n: V3, sun: number, ao = 1): RGB {
  const dl = Math.max(0, dot(n, SUN)) * sun * 1.75;
  const sky = (0.6 + 0.4 * n[2]) * 0.62 * ao;
  const bn = (0.5 - 0.5 * n[2] + 0.1) * 0.3 * ao;
  return [
    (alb[0] / 255) * (SUNC[0] * dl + SKYC[0] * sky + BNC[0] * bn),
    (alb[1] / 255) * (SUNC[1] * dl + SKYC[1] * sky + BNC[1] * bn),
    (alb[2] / 255) * (SUNC[2] * dl + SKYC[2] * sky + BNC[2] * bn),
  ];
}

/** How much sun reaches a point past the left wall (its shadow over the street), softened a little. */
function wallSun(x: number, z: number): number {
  const t = (XL - x) / SUN[0];
  if (t <= 0) return 1;
  return smooth(WH - 0.12, WH + 0.12, z + t * SUN[2]);
}

// ——— the bulls (ray marched; local metres: x forward, y to its left, z up) ———

interface Bull {
  x: number;
  y: number;
  /** Its heading on the street (unit, x and y). */
  fx: number;
  fy: number;
  s: number;
}
const unit2 = (x: number, y: number): [number, number] => {
  const l = Math.hypot(x, y);
  return [x / l, y / l];
};
const [LFX, LFY] = unit2(0.75, -0.66);
const [B2X, B2Y] = unit2(0.32, -0.95);
const [B3X, B3Y] = unit2(0.12, -0.99);
/** The lead bull (a sprite) and the two behind it in the shade and the dust. */
const LEAD: Bull = { x: -0.12, y: 5.85, fx: LFX, fy: LFY, s: 0.88 };
const HERD: Bull[] = [
  { x: -0.9, y: 12.5, fx: B3X, fy: B3Y, s: 0.98 },
  { x: -2.0, y: 8.6, fx: B2X, fy: B2Y, s: 0.96 },
];
const BOUND_C: V3 = [0, 0, 0.85];
const BOUND_R = 2.2;

/** Ids: the hide, the horns, the hooves, the eyes, the nose. */
const HIDE = 1;
const HORN = 2;
const HOOF = 3;
const EYE = 4;
const NOSE = 5;

function ell(px: number, py: number, pz: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number): number {
  const x = (px - cx) / rx;
  const y = (py - cy) / ry;
  const z = (pz - cz) / rz;
  const k0 = Math.sqrt(x * x + y * y + z * z);
  const k1 = Math.sqrt((x * x) / (rx * rx) + (y * y) / (ry * ry) + (z * z) / (rz * rz));
  return k1 > 0 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, ry, rz);
}
/** A tapered capsule from a (radius ra) to b (radius rb); also its parameter along it. */
let capT = 0;
function cap(px: number, py: number, pz: number, a: V3, b: V3, ra: number, rb: number): number {
  const bx = b[0] - a[0];
  const by = b[1] - a[1];
  const bz = b[2] - a[2];
  const qx = px - a[0];
  const qy = py - a[1];
  const qz = pz - a[2];
  const h = sat((qx * bx + qy * by + qz * bz) / (bx * bx + by * by + bz * bz));
  capT = h;
  return Math.hypot(qx - bx * h, qy - by * h, qz - bz * h) - (ra + (rb - ra) * h);
}
function smin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/** The legs at the gallop: hip, knee, fetlock, hoof (the near front reaching, the far one tucked; the near hind driving
 *  back, the far one planted under). */
const LEGS: [V3, V3, V3, V3][] = [
  [[0.66, -0.24, 0.98], [1.0, -0.27, 0.6], [1.26, -0.27, 0.3], [1.31, -0.27, 0.2]],
  [[0.6, 0.24, 0.98], [0.86, 0.27, 0.58], [0.64, 0.27, 0.38], [0.58, 0.27, 0.35]],
  [[-0.7, -0.23, 1.02], [-1.04, -0.26, 0.56], [-1.32, -0.26, 0.22], [-1.38, -0.26, 0.14]],
  [[-0.66, 0.23, 1.02], [-0.66, 0.26, 0.52], [-0.42, 0.26, 0.13], [-0.38, 0.26, 0.07]],
];
/** The horns: from the poll out, forward and up to dark points. */
const HORNS: V3[][] = [1, -1].map((s) => [
  [1.25, 0.15 * s, 0.98],
  [1.31, 0.4 * s, 1.03],
  [1.55, 0.55 * s, 1.1],
  [1.8, 0.46 * s, 1.2],
]);
const HORN_R = [0.08, 0.064, 0.044, 0.012];

let hitId = HIDE;
let hornAlong = 0;
/** The bull's distance at a local point (and, in `hitId`, the part nearest). */
function bullSdf(px: number, py: number, pz: number): number {
  // the body: barrel, the great hump of the neck muscle, chest, rump, the shoulders and haunches, the dewlap
  let d = ell(px, py, pz, -0.05, 0, 1.06, 1.02, 0.42, 0.42);
  d = smin(d, ell(px, py, pz, 0.45, 0, 1.3, 0.56, 0.38, 0.4), 0.2);
  d = smin(d, ell(px, py, pz, 0.62, 0, 0.98, 0.42, 0.41, 0.46), 0.16);
  d = smin(d, ell(px, py, pz, -0.76, 0, 1.1, 0.42, 0.39, 0.4), 0.16);
  const ay = Math.abs(py);
  d = smin(d, ell(px, ay, pz, 0.5, 0.2, 1.02, 0.36, 0.23, 0.38), 0.1);
  d = smin(d, ell(px, ay, pz, -0.7, 0.2, 0.98, 0.38, 0.23, 0.4), 0.1);
  d = smin(d, ell(px, py, pz, 0.9, 0, 0.7, 0.3, 0.14, 0.24), 0.14);
  // the neck and the head, low for the charge: skull with its heavy brow and curly forelock, face, muzzle, ears
  d = smin(d, ell(px, py, pz, 0.98, 0, 1.0, 0.36, 0.3, 0.38), 0.16);
  d = smin(d, ell(px, py, pz, 1.3, 0, 0.82, 0.22, 0.19, 0.23), 0.12);
  d = smin(d, ell(px, py, pz, 1.35, 0, 0.94, 0.12, 0.21, 0.1), 0.06);
  d = smin(d, cap(px, py, pz, [1.36, 0, 0.8], [1.56, 0, 0.56], 0.16, 0.13), 0.07);
  d = smin(d, ell(px, py, pz, 1.6, 0, 0.5, 0.13, 0.14, 0.12), 0.06);
  d = smin(d, ell(px, ay, pz, 1.2, 0.3, 0.92, 0.06, 0.14, 0.05), 0.04);
  // the tail streaming up behind, its tuft
  if (px < -0.9) {
    d = smin(d, cap(px, py, pz, [-1.0, 0, 1.22], [-1.38, 0, 1.5], 0.05, 0.035), 0.06);
    d = Math.min(d, cap(px, py, pz, [-1.38, 0, 1.5], [-1.7, 0, 1.43], 0.035, 0.03));
    d = smin(d, ell(px, py, pz, -1.77, 0, 1.39, 0.13, 0.07, 0.08), 0.04);
  }
  // the legs (only near them): upper and lower, the hooves their own part
  let id = HIDE;
  if (pz < 1.05 && Math.abs(px) > 0.15) {
    for (const [hp, kn, fl, hf] of LEGS) {
      if (Math.abs(px - kn[0]) > 0.75) continue;
      d = smin(d, cap(px, py, pz, hp, kn, 0.17, 0.095), 0.07);
      d = smin(d, cap(px, py, pz, kn, fl, 0.088, 0.064), 0.03);
      const h = ell(px, py, pz, hf[0], hf[1], hf[2], 0.085, 0.07, 0.07);
      if (h < d) {
        d = h;
        id = HOOF;
      }
    }
  }
  // the eyes (set in the skull) and the nose (the muzzle's front)
  if (px > 1.3) {
    const e = ell(px, ay, pz, 1.42, 0.155, 0.87, 0.036, 0.032, 0.03);
    if (e < d) {
      d = e;
      id = EYE;
    } else if (id === HIDE && px > 1.68 && pz < 0.56) id = NOSE;
  }
  // the horns: hard against the poll
  if (px > 1.1 && pz > 0.84) {
    for (const hn of HORNS) {
      for (let k = 0; k < 3; k++) {
        const h = cap(px, py, pz, hn[k], hn[k + 1], HORN_R[k], HORN_R[k + 1]);
        if (h < d) {
          d = h;
          id = HORN;
          hornAlong = (k + capT) / 3;
        }
      }
    }
  }
  hitId = id;
  return d;
}

/** A bull's frame: a world point to its local, a local direction to the world. */
const toLocal = (b: Bull, x: number, y: number, z: number): V3 => {
  const dx = (x - b.x) / b.s;
  const dy = (y - b.y) / b.s;
  return [dx * b.fx + dy * b.fy, -dx * b.fy + dy * b.fx, z / b.s];
};
const dirLocal = (b: Bull, d: V3): V3 => [d[0] * b.fx + d[1] * b.fy, -d[0] * b.fy + d[1] * b.fx, d[2]];
const toWorld = (b: Bull, p: V3): V3 => [b.x + (p[0] * b.fx - p[1] * b.fy) * b.s, b.y + (p[0] * b.fy + p[1] * b.fx) * b.s, p[2] * b.s];

/** A ray against the bull's bounding sphere: [t0, t1] or null. */
function bound(o: V3, d: V3): [number, number] | null {
  const ox = o[0] - BOUND_C[0];
  const oy = o[1] - BOUND_C[1];
  const oz = o[2] - BOUND_C[2];
  const b = ox * d[0] + oy * d[1] + oz * d[2];
  const c = ox * ox + oy * oy + oz * oz - BOUND_R * BOUND_R;
  const disc = b * b - c;
  if (disc <= 0) return null;
  const s = Math.sqrt(disc);
  return [Math.max(0, -b - s), -b + s];
}

function marchBull(o: V3, d: V3, t0: number, t1: number, steps = 140): number {
  let t = t0;
  for (let i = 0; i < steps; i++) {
    const s = bullSdf(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t);
    if (s < 0.0025) return t;
    t += s * 0.85;
    if (t > t1) return -1;
  }
  return -1;
}

function bullNormal(p: V3): V3 {
  const e = 0.006;
  const a = bullSdf(p[0] + e, p[1] - e, p[2] - e);
  const b = bullSdf(p[0] - e, p[1] - e, p[2] + e);
  const c = bullSdf(p[0] - e, p[1] + e, p[2] - e);
  const dd = bullSdf(p[0] + e, p[1] + e, p[2] + e);
  return norm([a - b - c + dd, -a - b + c + dd, -a + b - c + dd]);
}

/** The sun's reach to a local point of the bull: its own soft shadow (its head on its shoulder, its legs on its belly). */
function selfSun(p: V3, s: V3): number {
  let res = 1;
  let t = 0.04;
  for (let i = 0; i < 36 && t < 2.6; i++) {
    const h = bullSdf(p[0] + s[0] * t, p[1] + s[1] * t, p[2] + s[2] * t);
    if (h < 0.002) return 0;
    res = Math.min(res, (10 * h) / t);
    t += Math.max(0.02, h * 0.9);
  }
  return sat(res);
}

/** The hide's ramp: a dark toro's coat, near black in its shade up through chestnut to a hot gold where the sun strikes. */
const HIDE_RAMP = rampOf([
  [0, [16, 10, 10]],
  [0.24, [38, 21, 16]],
  [0.46, [84, 42, 24]],
  [0.64, [124, 64, 34]],
  [0.82, [172, 98, 52]],
  [1, [236, 168, 104]],
]);
const HORN_RAMP = rampOf([
  [0, [44, 36, 30]],
  [0.35, [120, 104, 82]],
  [0.65, [214, 198, 162]],
  [1, [255, 246, 222]],
]);

/** A bull's sample on the card: its part and its colour, lit by the sun (and its own shadow, and the left wall's). */
function bullSampler(b: Bull): (sx: number, sy: number) => { id: number; c: RGB } | null {
  const o = toLocal(b, 0, 0, EZ);
  const sl = dirLocal(b, SUN);
  return (sx, sy) => {
    const d = dirLocal(b, rayAt(sx, sy));
    const bt = bound(o, d);
    if (!bt) return null;
    const t = marchBull(o, d, bt[0], bt[1]);
    if (t < 0) return null;
    const p: V3 = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    bullSdf(p[0], p[1], p[2]);
    const id = hitId;
    const along = hornAlong;
    const n = bullNormal(p);
    const nv = Math.max(0, -dot(n, d));
    const pw = toWorld(b, p);
    const ndl = dot(n, sl);
    const vis = ndl > 0 ? selfSun([p[0] + n[0] * 0.01, p[1] + n[1] * 0.01, p[2] + n[2] * 0.01], sl) * wallSun(pw[0], pw[2]) : 0;
    const tl = formTone(n, { key: sl, at: 0.1, edge: 0.07, shadeTop: 0.3, crown: 0.85, ease: 1.25, bounce: 0.4 }, nv);
    const ts = 0.2 + 0.1 * sat(n[2]) + 0.08 * (1 - nv) ** 2;
    const tone = ts + (Math.max(ts, tl) - ts) * vis;
    const rv = reflect(d, n);
    const [core, bloom] = sheen(rv, sl, { core: 0.07, bloom: 0.34 });
    const fres = (1 - nv) ** 3;
    let c: RGB;
    if (id === HORN) {
      // ivory at the base going dark to the points, glossy
      const h = HORN_RAMP(tone * 0.9 + 0.08);
      const k = 1 - smooth(0.55, 0.98, along) * 0.82;
      c = [h[0] * k + 30 * (1 - k), h[1] * k + 24 * (1 - k), h[2] * k + 20 * (1 - k)];
      c = [c[0] + 255 * core * vis, c[1] + 246 * core * vis, c[2] + 226 * core * vis];
    } else if (id === HOOF || id === EYE || id === NOSE) {
      const base: RGB = id === NOSE ? [44, 30, 30] : id === EYE ? [14, 8, 8] : [30, 22, 20];
      const k = 0.55 + tone * 0.9;
      c = [base[0] * k, base[1] * k, base[2] * k];
      const g = id === HOOF ? 0.5 : 1;
      c = [c[0] + 255 * core * g * Math.max(vis, id === EYE ? 0.6 : 0), c[1] + 246 * core * g * Math.max(vis, id === EYE ? 0.6 : 0), c[2] + 230 * core * g * Math.max(vis, id === EYE ? 0.6 : 0)];
      c = [c[0] + 60 * bloom * vis, c[1] + 50 * bloom * vis, c[2] + 46 * bloom * vis];
    } else {
      // the hide: the coat's lie along the body and its mottling, the legs and face darker, the sky in its shade, the
      // street's warm bounce under it, a gold rim on its sun side and a glossy sheen where the sun glances off muscle
      const hn = vnoise(p[0] * 16, (p[1] + p[2]) * 46);
      const hair = 0.82 + 0.26 * hn + 0.12 * vnoise(p[0] * 40, (p[1] - p[2]) * 90) - 0.06 + 0.12 * (fbm(p[0] * 3 + 7, p[2] * 3 + p[1] * 2, 3) - 0.5);
      // the legs' stockings and the face dark, the forelock's curls on the brow
      let dark = 1 - 0.42 * smooth(0.72, 0.22, p[2]) - 0.26 * smooth(1.32, 1.62, p[0]);
      if (p[0] > 1.2 && p[2] > 0.84) dark *= 0.7 + 0.5 * vnoise(p[1] * 60, p[2] * 60);
      const h = HIDE_RAMP(tone);
      const k = hair * dark;
      c = [h[0] * k, h[1] * k, h[2] * k];
      const sky = sat(n[2]) * (1 - vis);
      const bnc = sat(-n[2]);
      c = [c[0] + 20 * sky + 46 * bnc, c[1] + 28 * sky + 30 * bnc, c[2] + 52 * sky + 18 * bnc];
      const rim = fres * sat(ndl + 0.35) * vis;
      c = [c[0] + 255 * rim * 0.75, c[1] + 196 * rim * 0.75, c[2] + 120 * rim * 0.75];
      const cool = fres * sat(-ndl + 0.2) * 0.8;
      c = [c[0] + 60 * cool, c[1] + 72 * cool, c[2] + 104 * cool];
      const gl = core * 0.3 * hn;
      c = [c[0] + (255 * gl + h[0] * bloom * 0.3) * vis, c[1] + (236 * gl + h[1] * bloom * 0.3) * vis, c[2] + (200 * gl + h[2] * bloom * 0.3) * vis];
    }
    return { id, c };
  };
}

/** The bull's box on the card: its solid sampled coarsely and projected (with a margin for the ink and the AA). */
function bullBox(b: Bull): { x: number; y: number; w: number; h: number } {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const st = 0.05;
  for (let lx = -1.95; lx <= 1.9; lx += st) {
    for (let ly = -0.65; ly <= 0.65; ly += st) {
      for (let lz = 0; lz <= 1.8; lz += st) {
        if (bullSdf(lx, ly, lz) > st * 0.75) continue;
        const w = toWorld(b, [lx, ly, lz]);
        const [sx, sy] = proj(w[0], w[1], w[2]);
        x0 = Math.min(x0, sx);
        y0 = Math.min(y0, sy);
        x1 = Math.max(x1, sx);
        y1 = Math.max(y1, sy);
      }
    }
  }
  return { x: Math.floor(x0) - 4, y: Math.floor(y0) - 4, w: Math.ceil(x1 - x0) + 8, h: Math.ceil(y1 - y0) + 8 };
}

function drawBull(ctx: Ctx, b: Bull): void {
  traceSolid(ctx, bullBox(b), 3, bullSampler(b), (a, c) => (a === 0 || c === 0 ? 1.15 : (a === HORN || c === HORN) ? 0.7 : 0.4), [30, 16, 12], 26);
}

/** How much of the sun a ground point keeps past the bulls' bodies (their cast shadows on the cobbles). */
function bullsSun(x: number, y: number): number {
  let v = 1;
  for (const b of [LEAD, ...HERD]) {
    const o = toLocal(b, x, y, 0.001);
    const d = dirLocal(b, SUN);
    const bt = bound(o, d);
    if (!bt) continue;
    const t = marchBull(o, d, bt[0], bt[1], 60);
    if (t > 0) v = Math.min(v, 0);
  }
  return v;
}

// ——— the street, ray traced ———

const WASH: RGB = [240, 236, 226];
const OCHRE: RGB = [206, 140, 66];
const TERRA: RGB = [178, 78, 52];
const IRON: RGB = [26, 24, 26];

interface WallHit {
  alb: RGB;
  ao: number;
  /** Its surface turned (a recess's side, a sill's top): added to the wall's normal across and up. */
  nx: number;
  nz: number;
  /** The sun kept off it (a balcony's shadow, a recess). */
  shade: number;
}

/** A wall's surface at u (metres along the street) and v (up): whitewash over an ochre skirting, doors in stone
 *  surrounds, grilled windows, balconies with geraniums, the eaves' tiles at the top. `side` −1 the left wall. */
function wallAt(side: number, u: number, v: number): WallHit {
  const out: WallHit = { alb: WASH, ao: 1, nx: 0, nz: 0, shade: 1 };
  const seed = side < 0 ? 17 : 41;
  // the lime's texture: patches, a faint grime rising from the cobbles, a few flakes showing the stone
  const n = fbm(u * 1.3 + seed, v * 1.3, 4);
  const fl = fbm(u * 3.1 + seed * 2, v * 3.1, 3);
  let alb: RGB = [WASH[0] * (0.95 + 0.07 * n), WASH[1] * (0.95 + 0.07 * n), WASH[2] * (0.94 + 0.07 * n)];
  alb = lerp3(alb, [196, 184, 166], smooth(1.4, 0.1, v) * 0.35);
  if (fl > 0.7) alb = lerp3(alb, [188, 168, 140], smooth(0.7, 0.76, fl) * 0.7);
  // the skirting band
  if (v < 0.82) {
    const base = side < 0 ? TERRA : OCHRE;
    alb = [base[0] * (0.9 + 0.12 * n), base[1] * (0.9 + 0.12 * n), base[2] * (0.9 + 0.12 * n)];
    if (v > 0.78) {
      out.nz = 0.7;
      alb = lerp3(alb, [230, 220, 200], 0.4);
    }
  }
  // the bays: a door, then a grilled window, each 3.6 m, jittered
  const bay = 3.6;
  const bi = Math.floor(u / bay);
  const bu = u - bi * bay;
  const jit = (hash(bi, seed) - 0.5) * 0.4;
  const isDoor = hash(bi, seed + 3) < 0.45;
  const c0 = 1.8 + jit;
  if (isDoor) {
    // a stone surround, the door recessed in it (wood planks, iron studs), a little arch at its head
    const hw = 0.62;
    const top = 2.25 + 0.15 * Math.cos(((bu - c0) / hw) * 1.4);
    const dx = Math.abs(bu - c0);
    if (dx < hw + 0.14 && v < top + 0.14) {
      alb = [214, 198, 172];
      if (dx < hw && v < top) {
        const plank = Math.abs(((bu - c0 + hw) / (hw * 2)) * 5 - Math.round(((bu - c0 + hw) / (hw * 2)) * 5));
        const wood: RGB = hash(bi, seed + 5) < 0.5 ? [92, 54, 30] : [44, 86, 62];
        const g = 0.85 + 0.2 * vnoise(bu * 30, v * 3) - (plank < 0.06 ? 0.4 : 0);
        alb = [wood[0] * g, wood[1] * g, wood[2] * g];
        const stud = ((bu - c0) * 6.5) % 1;
        const sv = (v * 2.4) % 1;
        if (Math.abs(stud) < 0.12 && Math.abs(sv - 0.5) < 0.1) alb = [150, 130, 100];
        // the recess: its jambs in shade, the shadow of the head
        out.ao = 0.75;
        out.shade = smooth(hw - 0.02, hw - 0.18, dx) * smooth(top - 0.02, top - 0.3, v);
        if (dx > hw - 0.07) out.nx = -side * Math.sign(bu - c0) * 0.8;
      }
    }
  } else if (v > 1.05 && v < 2.55) {
    // a window: dark behind its iron grille, a stone sill
    const hw = 0.48;
    const dx = Math.abs(bu - c0);
    if (dx < hw + 0.1 && v > 1.05 && v < 2.55) {
      alb = [214, 198, 172];
      if (dx < hw && v > 1.18 && v < 2.42) {
        alb = [34, 34, 40];
        out.ao = 0.6;
        out.shade = 0.2;
        const bar = Math.abs(((bu - c0 + hw) / (hw * 2)) * 6 - Math.round(((bu - c0 + hw) / (hw * 2)) * 6));
        if (bar < 0.08 || Math.abs(v - 1.5) < 0.025 || Math.abs(v - 2.1) < 0.025) {
          alb = IRON;
          out.shade = 1;
          out.ao = 1;
          out.nx = 0.4;
        }
        // a pot of geraniums on the sill inside the grille
        if (v < 1.42 && dx < hw - 0.08 && hash(bi, seed + 9) < 0.7) {
          const f = vnoise(bu * 26, v * 26);
          alb = f > 0.55 ? [214, 34, 40] : [50, 112, 44];
          out.shade = 1;
          out.ao = 0.9;
        }
      } else if (v < 1.18) out.nz = 0.6;
    }
  }
  // the upper floor: a balcony (its slab, a rail, shutters behind it, geraniums along the rail)
  if (v > 2.85 && v < 4.3) {
    const c1 = c0 + 0.1;
    const dx = Math.abs(bu - c1);
    if (dx < 0.55 && v > 2.98) {
      // the shutters
      alb = hash(bi, seed + 11) < 0.5 ? [46, 98, 70] : [58, 82, 120];
      const sl = Math.abs(v * 14 - Math.round(v * 14));
      if (sl < 0.12) alb = [alb[0] * 0.6, alb[1] * 0.6, alb[2] * 0.6];
      out.ao = 0.85;
    }
    if (dx < 0.82) {
      if (v < 2.98) {
        alb = [218, 206, 186];
        out.nz = -0.6;
      } else if (v < 3.82) {
        const bar = Math.abs((bu - c1) * 11 - Math.round((bu - c1) * 11));
        if (bar < 0.12 || Math.abs(v - 3.78) < 0.035) {
          alb = IRON;
          out.nx = 0.3;
        } else if (v > 3.62 && hash(bi, seed + 13) < 0.8) {
          const f = vnoise(bu * 18, v * 18);
          if (f > 0.42) alb = f > 0.62 ? [220, 36, 44] : [56, 120, 46];
        }
      }
      // the slab's shadow down the wall under it
      if (v > 2.85 - 0.5 && v < 2.86) out.shade = Math.min(out.shade, 0.25);
    }
  }
  if (v > 2.35 && v < 2.86) {
    const dx = Math.abs(bu - c0 - 0.1);
    if (dx < 0.82) out.shade = Math.min(out.shade, smooth(2.35, 2.6, v) < 1 ? 0.3 + 0.7 * smooth(2.86, 2.4, v) * 0 : 0.3);
  }
  // the eaves: the tiles' ends and their shadow
  if (v > WH - 0.3) {
    const t = Math.abs(u * 5 - Math.round(u * 5));
    alb = t < 0.18 ? [120, 50, 34] : [186, 92, 58];
    out.nz = -0.4;
    out.ao = 0.8;
  } else if (v > WH - 0.55) out.shade = Math.min(out.shade, 0.35);
  out.alb = alb;
  return out;
}

/** The church across the far end: an ochre stone front, its door, and the bell tower rising over the roofs. */
function churchAt(x: number, z: number): { alb: RGB; ao: number } | null {
  const tower = Math.abs(x + 0.4) < 1.6 && z < 15.5;
  const front = x > XL && x < XR && z < 7.2;
  const cap = Math.abs(x + 0.4) < 1.6 - Math.max(0, z - 15.5) * 0.9 && z >= 15.5 && z < 17.3;
  if (!front && !tower && !cap) return null;
  if (cap) return { alb: [168, 84, 56], ao: 1 };
  let alb: RGB = [226, 190, 132];
  const n = fbm(x * 2 + 3, z * 2, 3);
  alb = [alb[0] * (0.92 + 0.1 * n), alb[1] * (0.92 + 0.1 * n), alb[2] * (0.92 + 0.1 * n)];
  // the stone courses
  if (Math.abs(z * 2.2 - Math.round(z * 2.2)) < 0.08) alb = [alb[0] * 0.85, alb[1] * 0.85, alb[2] * 0.85];
  // the belfry's arch, dark, a bell in it
  if (tower && z > 11.2 && z < 14.2 && Math.abs(x + 0.4) < 0.75 && (z < 13.4 || Math.hypot(x + 0.4, z - 13.4) < 0.75)) {
    const bell = Math.hypot((x + 0.4) / 0.42, (z - 12.4) / 0.6) < 1 && z > 11.8;
    return { alb: bell ? [150, 112, 50] : [40, 30, 34], ao: bell ? 0.8 : 0.5 };
  }
  // the west door and a rose window
  if (front && Math.abs(x + 0.4) < 0.9 && z < 3 + 0.4 * Math.cos((x + 0.4) * 1.7)) return { alb: [70, 40, 26], ao: 0.6 };
  if (front && Math.hypot(x + 0.4, z - 5.2) < 0.8) return { alb: [60, 50, 60], ao: 0.6 };
  // the cornice
  if (front && z > 6.9) return { alb: [240, 214, 160], ao: 1 };
  return { alb, ao: 1 };
}

const SKY_TOP: RGB = [70, 120, 196];
const SKY_LOW: RGB = [214, 224, 236];
const HAZE: RGB = [232, 214, 182];

/** The street at a point of the card. */
function streetPx(sx: number, sy: number, o: Float32Array): void {
  const d = rayAt(sx, sy);
  let t = Infinity;
  let what = 0;
  // the cobbles, the two walls, the church at the end
  if (d[2] < 0) {
    const tg = -EZ / d[2];
    if (tg < t) {
      t = tg;
      what = 1;
    }
  }
  if (d[0] < 0) {
    const tw = XL / d[0];
    const z = EZ + d[2] * tw;
    if (tw < t && z >= 0 && z <= WH) {
      t = tw;
      what = 2;
    }
  }
  if (d[0] > 0) {
    const tw = XR / d[0];
    const z = EZ + d[2] * tw;
    if (tw < t && z >= 0 && z <= WH) {
      t = tw;
      what = 3;
    }
  }
  const te = YEND / d[1];
  if (te < t) {
    const x = d[0] * te;
    const z = EZ + d[2] * te;
    if (churchAt(x, z)) {
      t = te;
      what = 4;
    }
  }
  let c: RGB;
  if (what === 0) {
    // the sky: deep blue overhead, paling to the hazy horizon, brighter towards the sun on the left
    const k = smooth(-0.05, 0.5, d[2]);
    c = lerp3(SKY_LOW, SKY_TOP, k);
    c = lerp3(c, [255, 246, 224], sat(-d[0] * 0.8) * (1 - k) * 0.5);
    put(o, c);
    return;
  }
  const x = d[0] * t;
  const y = d[1] * t;
  const z = EZ + d[2] * t;
  const fp = t / F / 1.6;
  if (what === 1) c = cobbles(x, y, fp);
  else if (what === 4) {
    const ch = churchAt(x, z)!;
    c = lit(ch.alb, [0, -1, 0], 1, ch.ao);
  } else {
    const side = what === 2 ? -1 : 1;
    const w = wallAt(side, y, z);
    // detail fades into the wall's mean with distance
    const k = sat((0.06 - fp) / 0.04);
    const alb = lerp3([214, 204, 190], w.alb, Math.max(k, 0.25));
    const n = norm([-side + w.nx * side * -1, 0, w.nz]);
    const sun = side < 0 ? 0 : w.shade * (k * 1 + (1 - k) * 0.85);
    c = lit(alb, n, sun, w.ao);
    // the sunlit cobbles' warm bounce low on the shaded wall
    if (side < 0) {
      const b = smooth(2.4, 0, z) * 0.5;
      c = [c[0] + 46 * b, c[1] + 34 * b, c[2] + 20 * b];
    }
  }
  // the air: warm, dusty haze with distance
  const a = sat((t - 9) / 70) * 0.62;
  c = lerp3(c, HAZE, a);
  put(o, c);
}

/** The cobbles at a ground point (fp: the ground a card unit spans, for fading the stones into their mean): rounded
 *  river stones set close in sand, each its own size, tone and tilt, domed and lit by the sun, the joints dark. */
function cobbles(x: number, y: number, fp: number): RGB {
  const S = 0.13;
  const gx = x / S;
  const gy = y / (S * 0.82);
  const ci = Math.floor(gx);
  const cj = Math.floor(gy);
  let d1 = 9;
  let d2 = 9;
  let bi = 0;
  let bj = 0;
  let bdx = 0;
  let bdy = 0;
  for (let j = cj - 1; j <= cj + 1; j++) {
    for (let i = ci - 1; i <= ci + 1; i++) {
      const px = i + 0.15 + hash(i, j) * 0.7;
      const py = j + 0.15 + hash(i + 31, j - 17) * 0.7;
      const dx = gx - px;
      const dy = gy - py;
      const dd = Math.sqrt(dx * dx + dy * dy);
      if (dd < d1) {
        d2 = d1;
        d1 = dd;
        bi = i;
        bj = j;
        bdx = dx;
        bdy = dy;
      } else if (dd < d2) d2 = dd;
    }
  }
  const hh = hash(bi * 3 + 1, bj * 5 + 2);
  const h2 = hash(bi + 7, bj - 3);
  // the joint: where the two nearest stones meet; the dome falls to it
  const edge = (d2 - d1) * S * 0.5;
  const gap = 0.006 + h2 * 0.006;
  const dome = sat((edge - gap) / 0.034);
  const inStone = edge > gap;
  const r = Math.max(0.2, d1 + (d2 - d1) * 0.5);
  const lean = (1 - dome) * 1.5 + 0.12;
  const n = norm([(bdx / r) * lean + (hash(bi, bj + 9) - 0.5) * 0.25, (bdy / r) * lean + (hash(bi + 9, bj) - 0.5) * 0.25, 1]);
  let alb: RGB = lerp3([142, 132, 122], [188, 170, 140], hh);
  if (h2 > 0.82) alb = [122, 116, 112];
  const k = 0.84 + 0.26 * h2;
  alb = [alb[0] * k, alb[1] * k, alb[2] * k];
  const speck = vnoise(x * 70, y * 70);
  alb = [alb[0] * (0.92 + 0.16 * speck), alb[1] * (0.92 + 0.16 * speck), alb[2] * (0.92 + 0.16 * speck)];
  const sun = wallSun(x, 0) * bullsSun(x, y);
  let c: RGB = inStone ? lit(alb, n, sun, 0.5 + 0.5 * dome) : lit([132, 112, 86], [0, 0, 1], sun * 0.45, 0.5);
  // the polish on their crowns where the sun glances off them
  if (inStone && sun > 0) {
    const g = Math.max(0, dot(n, norm([SUN[0], SUN[1] + 0.6, SUN[2]]))) ** 24 * dome;
    c = [c[0] + 110 * g * sun, c[1] + 100 * g * sun, c[2] + 80 * g * sun];
  }
  // far off, the stones merge into the street's mean tone
  const kf = sat((0.035 - fp) / 0.025);
  const mean = lit([146, 132, 114], [0, 0, 1], sun, 0.75);
  return lerp3(mean, c, kf);
}

function street(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, streetPx, 1);
}

// ——— the feet ———

/** The three in the lead bull's path (world metres: where each stands), nearest the horns first; how far each is
 *  knocked back, and its stance. */
const FEET = [
  { id: 'patty', x: 1.18, y: 5.0, tilt: 0.3, pose: 'thrown' as const },
  { id: 'clara', x: 1.85, y: 5.55, tilt: 0.17, pose: 'struck' as const },
  { id: 'bob', x: 2.42, y: 6.2, tilt: 0.1, pose: 'struck' as const },
];
/** A foot's width (metres). */
const FW = 0.54;
const footAt = (f: (typeof FEET)[number]) => {
  const [x, y] = proj(f.x, f.y, 0);
  return { x, y, w: (F * FW) / f.y };
};

const FOOT_LIGHT = (): FootLight => ({
  key: { from: [-0.72, -0.69], lit: '#fff2dc', shade: '#9a94b8' },
  wash: '#fff8ee',
  bounce: { col: '#e8b480', a: 0.3, h: 0.3 },
  rims: [
    { from: [-0.75, -0.66], col: '#ffe0a0', a: 0.95, w: 3.5 },
    { from: [0.85, -0.4], col: '#c4d4ff', a: 0.6, w: 2.4 },
  ],
});

/** One foot, knocked back: pivoting on the outer edge of its sole (away from the bull), its leg a round column on up
 *  out of the picture. */
function foot(ctx: Ctx, f: (typeof FEET)[number]): void {
  const a = footAt(f);
  const res = Math.min(3, Math.max(2, pxPerUnit(ctx)));
  const lf: LitFoot = litFoot(f.id, STANCES[f.pose].pose, a.w, { leg: 70, light: FOOT_LIGHT(), res });
  terminatorOn(lf.canvas, { at: 0.58, soft: 0.07, depth: 0.46, lift: 0.3, shade: [0.44, 0.46, 0.72] });
  legTop(lf, Math.round(8 * res));
  const len = a.y + 60;
  const leg = shapedLeg(lf, len, { key: -1, lit: '#ffe6b8', litA: 0.25, shade: '#2a2038', shadeA: 0.45, rim: { col: '#c4d4ff', a: 0.5 }, dark: { col: '#3a2a3a', a: 0.25 }, calf: 0.14 });
  const st = { tilt: 0, sx: 1, sy: 1, lift: 0 };
  const piv = a.w * 0.4;
  ctx.save();
  ctx.translate(a.x + piv, a.y);
  ctx.rotate(f.tilt);
  drawLegColumn(ctx, lf, leg, st, -piv, 0, a.w, len);
  drawLitFoot(ctx, lf, st, -piv, 0, a.w);
  ctx.restore();
}

function feet(ctx: Ctx): void {
  for (const f of [...FEET].reverse()) foot(ctx, f);
}

// ——— the scene ———

/** Where the lead bull's near horn meets Patty. */
const IMPACT = (() => {
  const a = footAt(FEET[0]);
  return { x: a.x - a.w * 0.36, y: a.y - a.w * 0.42 };
})();

/** Dust kicked up off the cobbles: a low billow of round puffs, each lit on its sun side (up and left) and warm in
 *  its shade, the lower ones in front, softened. */
function dust(ctx: Ctx, r: R, x: number, y: number, w: number, h: number, a = 0.8): void {
  softly(ctx, { x: x - w * 1.3, y: y - h * 3.2, w: w * 2.6, h: h * 4 }, (g) => {
    const n = 18;
    const ps: [number, number, number][] = [];
    for (let i = 0; i < n; i++) {
      const up = r();
      ps.push([x + (r() - 0.5) * w * 1.7 * (1 - up * 0.3), y - up * h * 1.7, h * (0.55 + r() * 0.6) * (1 + up * 0.5)]);
    }
    ps.sort((p, q) => p[1] - q[1]);
    for (const [bx, by, rad] of ps) {
      const gr = g.createRadialGradient(bx - rad * 0.35, by - rad * 0.45, rad * 0.05, bx, by, rad);
      gr.addColorStop(0, rgba('#f6e2be', a * 0.9));
      gr.addColorStop(0.45, rgba('#d6b68a', a * 0.75));
      gr.addColorStop(0.8, rgba('#b08e68', a * 0.4));
      gr.addColorStop(1, rgba('#a08060', 0));
      g.fillStyle = gr;
      g.beginPath();
      g.arc(bx, by, rad, 0, Math.PI * 2);
      g.fill();
    }
  }, 0.34);
}

/** A point of a bull on the card. */
const onCard = (b: Bull, p: V3): [number, number] => {
  const w = toWorld(b, p);
  return proj(w[0], w[1], w[2]);
};

function scene(ctx: Ctx, r: R): void {
  street(ctx);
  // the far bulls coming on down the street, the dust they drag behind them
  for (const b of HERD) {
    const [hx, hy] = onCard(b, [-1.2, 0, 0]);
    dust(ctx, r, hx, hy, 40 * (5.6 / b.y), 14 * (5.6 / b.y), 0.55);
  }
  for (const b of HERD) drawBull(ctx, b);
  // each foot's shadow thrown back and right on the cobbles, then the tight contact under its sole
  for (const f of FEET) {
    const a = footAt(f);
    ctx.save();
    ctx.fillStyle = rgba('#1c1426', 0.42);
    ctx.beginPath();
    ctx.ellipse(a.x + a.w * 0.42, a.y - a.w * 0.06, a.w * 0.62, a.w * 0.13, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    L.contact(ctx, a.x + a.w * 0.08, a.y + 1, a.w * 0.5, a.w * 0.08, 0.9);
  }
  // the bulls' hooves on the ground: a tight contact under each one that's down
  for (const b of [LEAD, ...HERD]) {
    for (const lg of LEGS) {
      const hf = lg[3];
      if (hf[2] > 0.2) continue;
      const [x, y] = onCard(b, [hf[0], hf[1], 0]);
      const k = (F / toWorld(b, hf)[1]) * b.s;
      L.contact(ctx, x + k * 0.03, y, k * 0.13, k * 0.035, 0.85);
    }
  }
  // the lead bull's dust behind it, thrown up by its driving hind hooves
  const [hx, hy] = onCard(LEAD, [-1.45, -0.1, 0]);
  dust(ctx, r, hx - 10, hy + 2, 52, 16, 0.75);
}

/** The lead bull's sprite box. */
const LEAD_BOX = bullBox(LEAD);
const FEET_BOX = (() => {
  const a = footAt(FEET[0]);
  const c = footAt(FEET[2]);
  return { x: Math.floor(a.x - a.w * 0.65), y: 0, w: Math.ceil(c.x + c.w * 0.75 - (a.x - a.w * 0.65)) + 30, h: Math.ceil(a.y + a.w * 0.1) };
})();

function leadBull(ctx: Ctx, r: R): void {
  drawBull(ctx, LEAD);
  // the dust bursting up where its front hoof strikes, and round Patty's sole where the horns land
  const [fx, fy] = onCard(LEAD, [1.3, -0.27, 0]);
  dust(ctx, r, fx, fy + 2, 26, 9, 0.7);
  const p = footAt(FEET[0]);
  dust(ctx, r, p.x - p.w * 0.1, p.y + 3, p.w * 0.55, 10, 0.72);
  // the slam where the horn meets her: a hot white-gold burst with short rays, chips of grit flying
  impact(ctx, r, 1);
}

/** The slam at the horn's tip: a glow, a star of short rays, grit thrown out (k its strength, 0…1+). */
function impact(ctx: Ctx, r: R | null, k: number): void {
  const { x, y } = IMPACT;
  glowFast(ctx, x, y, 26 * k, '#fff0c0', 0.7 * Math.min(1, k));
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * 0.95 + (i / 8) * Math.PI * 1.5 + (r ? (r() - 0.5) * 0.2 : 0);
    const r0 = 8 * k;
    const r1 = (18 + (i % 3) * 7) * k;
    ctx.strokeStyle = rgba('#fff6dc', 0.85 * Math.min(1, k));
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
    ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.restore();
  glowFast(ctx, x, y, 7 * k, '#ffffff', 0.95 * Math.min(1, k));
}

// ——— live: the dust never settles (the ambient) ———

const TAU = Math.PI * 2;

/** A sprite's coverage at a card point (0…1), with its live placing: its baked image's alpha sampled once on a coarse
 *  grid (a few kB, no canvas kept), the point taken back through the sprite's offset, turn and scale round its pivot. */
function coverOf(k: CardLive, id: string, s: CardSprite, step = 3): (x: number, y: number) => number {
  const { img, box } = k.image(id);
  const gw = Math.ceil(box.w / step);
  const gh = Math.ceil(box.h / step);
  let a: Uint8Array | null = null;
  return (x, y) => {
    if (!a) {
      const [c, g] = makeCanvas(gw, gh);
      g.drawImage(img, 0, 0, gw, gh);
      const d = g.getImageData(0, 0, gw, gh).data;
      c.width = c.height = 0;
      a = new Uint8Array(gw * gh);
      for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
    }
    const [px, py] = s.pivot;
    const dx = x - px - s.x;
    const dy = y - py - s.y;
    const cs = Math.cos(-s.rotation);
    const sn = Math.sin(-s.rotation);
    const lx = (dx * cs - dy * sn) / s.scaleX + px;
    const ly = (dx * sn + dy * cs) / s.scaleY + py;
    const gx = Math.floor((lx - box.x) / step);
    const gy = Math.floor((ly - box.y) / step);
    if (gx < 0 || gy < 0 || gx >= gw || gy >= gh) return 0;
    return a[gy * gw + gx] / 255;
  };
}

/** A sprite's baked image laid down again with its live placing, clipped to `clip` (card units): over what the ambient
 *  drew where the sprite stands in front of it (its own pixels exactly as the stack drew them). */
function redraw(ctx: Ctx, k: CardLive, id: string, s: CardSprite, clip: (c: Ctx) => void): void {
  const { img, box } = k.image(id);
  ctx.save();
  ctx.beginPath();
  clip(ctx);
  ctx.clip();
  const [px, py] = s.pivot;
  ctx.translate(px + s.x, py + s.y);
  ctx.rotate(s.rotation);
  ctx.scale(s.scaleX, s.scaleY);
  ctx.translate(-px, -py);
  ctx.drawImage(img, box.x, box.y, box.w, box.h);
  ctx.restore();
}

/** One puff of the rolling dust: lit on its sun side (up and left), warm in its shade, as the still's dust. */
function puff(ctx: Ctx, x: number, y: number, rad: number, a: number): void {
  const gr = ctx.createRadialGradient(x - rad * 0.35, y - rad * 0.45, rad * 0.05, x, y, rad);
  gr.addColorStop(0, rgba('#f6e2be', a * 0.9));
  gr.addColorStop(0.45, rgba('#d6b68a', a * 0.75));
  gr.addColorStop(0.8, rgba('#b08e68', a * 0.4));
  gr.addColorStop(1, rgba('#a08060', 0));
  ctx.fillStyle = gr;
  ctx.beginPath();
  ctx.arc(x, y, rad, 0, TAU);
  ctx.fill();
}

/** The ambient (all loop, under the beat): the dust the lead bull's driving hind hooves throw up behind it rolling up
 *  and back and thinning, again and again, as the herd's dust never settles; and dust glinting in the sun over the
 *  street, drifting up on the heat (dim in the left wall's shade, bright in the sun). The bull's hind quarters stand in
 *  front of its dust, so they're laid down again over it; the motes are kept off the bull and the feet. A function of
 *  the loop's phase p only (whole cycles), so the loop is seamless. */
function stampedeAmbient(k: CardLive): RareAmbient {
  const bull = k.sprite('herd');
  const fs = k.sprite('feet');
  const onBull = coverOf(k, 'herd', bull);
  const onFeet = coverOf(k, 'feet', fs);
  const [hx, hy] = onCard(LEAD, [-1.45, -0.1, 0]);
  const DX = hx - 10;
  const DY = hy + 2;
  const NP = k.calm ? 5 : 12;
  const puffs = Array.from({ length: NP }, (_, i) => ({
    x: DX + (hash(i, 31) - 0.55) * 80,
    f0: (i + hash(i, 32) * 0.5) / NP,
    c: hash(i, 33) < 0.35 ? 2 : 1,
    r: 13 + hash(i, 34) * 11,
    up: 34 + hash(i, 35) * 30,
    back: 26 + hash(i, 36) * 40,
    ph: hash(i, 37) * TAU,
  }));
  const NM = k.calm ? 22 : 64;
  const motes = Array.from({ length: NM }, (_, i) => ({
    x: 20 + hash(i, 41) * 530,
    f0: hash(i, 42),
    c: 1 + Math.floor(hash(i, 43) * 2),
    sway: 1 + Math.floor(hash(i, 44) * 2),
    amp: 5 + hash(i, 45) * 12,
    glint: 3 + Math.floor(hash(i, 46) * 3),
    ph: hash(i, 47) * TAU,
    r: 1.2 + hash(i, 48) * 1.2,
  }));
  /** The hind quarters (the bull's part left of its head and above the front hoof's dust and the slam): laid down again
   *  over the rolling dust. */
  const HIND = LEAD_BOX.x + LEAD_BOX.w * 0.55;
  return {
    draw(ctx, p) {
      // the dust behind the bull, rolling up and back
      for (const q of puffs) {
        const f = (q.f0 + q.c * p) % 1;
        const e = 1 - (1 - f) * (1 - f);
        const x = q.x - q.back * e + Math.sin(TAU * p + q.ph) * 3;
        const y = DY - 4 - q.up * e;
        const a = 0.55 * Math.sin(Math.PI * f) ** 1.2;
        if (a > 0.01) puff(ctx, x, y, q.r * (0.6 + 0.9 * e), a);
      }
      redraw(ctx, k, 'herd', bull, (c) => c.rect(LEAD_BOX.x - 40, 0, HIND - LEAD_BOX.x + 40, H));
      // the motes in the sun
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const m of motes) {
        const f = (m.f0 + m.c * p) % 1;
        const y = 262 - f * 150;
        const x = m.x + Math.sin(TAU * m.sway * p + m.ph) * m.amp + f * 14;
        // (lit in the sun: the left wall's shade over the street's left side; none on the bull or the feet)
        const sun = smooth(70, 200, x + (250 - y) * 0.35);
        const clear = (1 - onBull(x, y)) * (1 - onFeet(x, y));
        const a = sun * clear * Math.sin(Math.PI * f) * (0.45 + 0.55 * Math.sin(TAU * m.glint * p + m.ph) ** 2);
        if (a < 0.02) continue;
        ctx.fillStyle = rgba('#fff2cc', a);
        ctx.beginPath();
        ctx.arc(x, y, m.r, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    },
  };
}

export const STAMPEDE_CARD: CardSceneSpec = {
  id: 'stampede',
  frame: 'window',
  motion: 'idle',
  focus: { x: 300, y: 150, r: 124 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'street', draw: (ctx, r) => scene(ctx, r) },
    { id: 'feet', motion: 'sprite', box: FEET_BOX, draw: (ctx) => feet(ctx) },
    { id: 'herd', motion: 'sprite', box: LEAD_BOX, draw: (ctx, r) => leadBull(ctx, r) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.14, cool: 0.18, sat: 0.08 }),
  shade: cardVignette({ frame: 'window' }, 0.32, '#160c14', 0.55),
};

registerCardScene(
  STAMPEDE_CARD,
  rareLive({
    loop: 5,
    at: 2.0,
    dur: 1.9,
    sprites: { herd: 1, feet: 1 },
    setup(k) {
      const bull = k.sprite('herd');
      const fs = k.sprite('feet');
      const [hx, hy] = proj(LEAD.x, LEAD.y, 0);
      bull.pivot = [hx, hy];
      const f0 = footAt(FEET[1]);
      const fb = footAt(FEET[0]);
      fs.pivot = [f0.x + f0.w * 0.5, f0.y];
      /** When the horns land. */
      const HIT = 0.24;
      let uu = -1;
      return {
        beat(u) {
          uu = u;
          // the charge: the lead bull draws back a touch, lunges in along its line and slams, then eases back to its
          // stride
          const back = u < 0.12 ? -bump(u / 0.12, 0.5) * 0.25 : 0;
          const lunge = u < HIT ? rise((u - 0.08) / (HIT - 0.08), 1) : 1 - rise((u - HIT) / (0.92 - HIT), 1);
          const v = Math.max(0, lunge) + back;
          bull.x = v * 30;
          bull.y = v * 7;
          bull.scaleX = 1 + v * 0.06 - (u > HIT && u < HIT + 0.08 ? 0.03 * bump((u - HIT) / 0.08, 0.3) : 0);
          bull.scaleY = 1 + v * 0.05;
          // the slam: the three knocked back hard, squashed by it, then ringing back to their stand
          const kk = u > HIT ? spring((u - HIT) / (1 - HIT), 3, 0.05) : 0;
          const ka = Math.max(0, kk) + Math.min(0, kk) * 0.4;
          fs.rotation = ka * 0.32;
          fs.x = ka * 34;
          fs.y = -Math.max(0, kk) * 10;
          fs.scaleX = 1 + Math.max(0, kk) * 0.04;
          fs.scaleY = 1 - Math.max(0, kk) * 0.04;
        },
        rest() {
          uu = -1;
        },
        draw(ctx) {
          const u = uu;
          if (u < HIT - 0.03) return;
          const v = (u - HIT + 0.03) / (1 - HIT + 0.03);
          const env = rise(v, 0.05) * rise(1 - v, 0.6);
          // the flash and the star where the horns land, quick to go
          const fl = rise(v, 0.04) * rise(1 - v / 0.35, 0.6) * (v < 0.35 ? 1 : 0);
          glowFast(ctx, IMPACT.x, IMPACT.y, 90 * fl, '#fff0c0', 0.5 * fl);
          if (fl > 0.01) impact(ctx, null, 1 + fl * 1.4);
          // the shockwave running out over the cobbles from their feet
          const rw = 20 + v * 190;
          ctx.save();
          ctx.strokeStyle = rgba('#fff2d0', 0.55 * env * (1 - v));
          ctx.lineWidth = 3 * (1 - v) + 1;
          ctx.beginPath();
          ctx.ellipse(fb.x + 30, fb.y + 4, rw, rw * 0.16, 0, Math.PI, Math.PI * 2.0);
          ctx.stroke();
          ctx.restore();
          // the dust bursting out round their feet and rolling away, lit on its sun side
          for (let i = 0; i < 16; i++) {
            const ang = Math.PI * (1.02 + (i / 15) * 0.98);
            const dd = 10 + Math.sqrt(v) * 110 * (0.6 + (i % 4) * 0.13);
            const x = fb.x + 40 + Math.cos(ang) * dd * 1.25;
            const y = fb.y + 2 + Math.sin(ang) * dd * 0.42;
            const sz = 9 + Math.sqrt(v) * 22 * (0.8 + (i % 3) * 0.15);
            ctx.fillStyle = rgba('#a68664', 0.5 * env);
            ctx.beginPath();
            ctx.arc(x + sz * 0.15, y + sz * 0.15, sz, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = rgba('#f4dcb4', 0.7 * env);
            ctx.beginPath();
            ctx.arc(x - sz * 0.18, y - sz * 0.2, sz * 0.78, 0, Math.PI * 2);
            ctx.fill();
          }
          // speed streaks off the three as they're flung back
          const sp = Math.max(0, spring((u - HIT) / (1 - HIT), 3, 0.05)) * (u > HIT ? 1 : 0);
          if (sp > 0.05) {
            ctx.save();
            ctx.lineCap = 'round';
            for (const f of FEET) {
              const a = footAt(f);
              for (let j = 0; j < 3; j++) {
                const yy = a.y - a.w * (0.35 + j * 0.3);
                ctx.strokeStyle = rgba('#ffffff', 0.7 * sp);
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(a.x - a.w * 0.6, yy);
                ctx.lineTo(a.x - a.w * 0.6 - 26 * sp, yy + 3);
                ctx.stroke();
              }
            }
            ctx.restore();
          }
        },
      };
    },
    ambient: stampedeAmbient,
  }),
);
