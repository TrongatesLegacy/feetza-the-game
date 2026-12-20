// Napkin Ninja's card (Common: a still; Common batch 47, the gate's NN11, the sweet potato). The card flings a napkin
// at a foot and stuns it, so the picture is a napkin's hit: a little above, in a yaki-imo cart's bed of big hot black
// river stones at night, a roasted sweet potato lies split down its length, and a napkin folded into a throwing star
// is sunk in it, three chunky stun stars spinning over the hit. No foot.
//
// Lit with the kit's lighting pass (keyLight): the potato is the only light and the brightest read, white-gold along
// its split through deep amber-orange flesh to its dark purple-brown skin; the split two tapered bands of flesh
// either side of a white-hot seam, their edges chipped where the skin broke. Its light lands as it would: hard gold
// rims and glints on the stones round it (the far sides of the stones and the stones behind them in its shadow), a
// pool along the cart's black iron lip, and the napkin star's near faces warm cream (its far ones in deep shade).
// The counter-colour is the night's: blue-black stones, a cold moon glint on them, the fire's dull red deep between.
//
// Per pixel in one 3D scene, traced with march.ts and inked: the stones (a jittered grid, each its own ellipsoid),
// the potato (a bent tapered tube, its split bulging out), the napkin star (a folded pinwheel slab) and the iron lip;
// the stun stars drawn over them.
//
// Scale: the potato about 320 across, the star about 130.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, camera, march, normalAt, traceSolid } from '../../art/scene/march';
import { type Pt, type RGB, add3, fbm, hash, hex, lerp3, mul3, smooth } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#0a0708';
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
const nrm = (v: V3): V3 => {
  const l = len3(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const reflect = (d: V3, n: V3): V3 => {
  const k = 2 * dot(d, n);
  return [d[0] - k * n[0], d[1] - k * n[1], d[2] - k * n[2]];
};
const crossV = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ——— the camera (world units: z up, y away; the stones' bed about z = 0) ———

const CAM = camera({ cx: 280, cy: 244, k: 760, pitch: (44 * Math.PI) / 180, dist: 7 });
const EYE = CAM.eye;

// ——— the potato: a bent, tapered tube along x, turned a little, its split along its top ———

const PC: V3 = [-0.05, 0.1, 0.5];
const PL = 1.5;
const PR = 0.56;
const PYAW = (-9 * Math.PI) / 180;
const PCOS = Math.cos(PYAW);
const PSIN = Math.sin(PYAW);
/** The split's middle: turned from the potato's top a little towards us. */
const SPLIT0 = -0.42;
/** The split's half-angle round the tube at u (along it, -1 … 1): fullest in the middle, to nothing short of the
 *  ends; chipped (the skin broken in short jagged pieces). */
function splitA(u: number): number {
  const a = 0.85 * Math.max(0, 1 - (u / 0.82) ** 2) ** 0.5;
  const k = Math.floor(u * 5 + 20);
  const f = u * 5 + 20 - k;
  // most pieces a little in or out; one in three a bite out of the skin's edge, a hard notch
  const notch = hash(k, 7) > 0.62 ? -0.3 * Math.max(0, 1 - Math.abs(f - 0.5) * 3) : 0;
  const chip = (hash(k, 3) - 0.5) * 0.12 + notch;
  return a > 0 ? a * (1 + chip) : 0;
}
/** The potato's own frame at p: along (u, -1 … 1 at the ends), across (y, z from its axis), the angle round from the
 *  top, its radius there. */
const pq = { u: 0, ay: 0, az: 0, ang: 0, r: 0 };
function potatoF(p: V3): void {
  const x = p[0] - PC[0];
  const y = p[1] - PC[1];
  const a = x * PCOS + y * PSIN;
  const b = -x * PSIN + y * PCOS;
  const u = a / PL;
  // bent: its middle bowed away from us, its ends sagging a little
  const ay = b - 0.16 * (1 - u * u);
  const az = p[2] - PC[2] + 0.12 * u * u;
  pq.u = u;
  pq.ay = ay;
  pq.az = az;
  // (measured from the split's middle, turned towards us)
  pq.ang = Math.atan2(ay, az) - SPLIT0;
  // fatter towards its left end (a sweet potato's shoulder), to points at both ends
  const uu = clamp(u, -1, 1);
  // lumpy, as a root is
  const lump = 1 + 0.06 * Math.sin(uu * 7 + 1) + 0.04 * Math.sin(uu * 13 + pq.ang * 2);
  pq.r = PR * lump * (1 + 0.08 * -uu) * Math.max(0, 1 - uu * uu) ** 0.5;
}
/** How far the flesh bulges out of the split at an angle round the tube (0 off it): two bands, a seam between. */
function bulgeAt(u: number, ang: number): number {
  const a = splitA(u);
  if (a <= 0 || Math.abs(ang) > a) return 0;
  const t = Math.abs(ang) / a;
  const band = Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.95)) * 0.11;
  const seam = 0.05 * Math.exp(-((ang / 0.055) ** 2));
  return (band - seam) * Math.max(0, 1 - u * u * 1.2);
}
function potatoD(p: V3): number {
  potatoF(p);
  const ex = Math.max(0, Math.abs(pq.u) - 1) * PL;
  const rad = len2(pq.ay, pq.az);
  const d = len2(ex, Math.max(0, rad - pq.r)) + Math.min(0, rad - pq.r);
  return (d - bulgeAt(pq.u, pq.ang)) * 0.8;
}
/** A point on the seam at u (world). */
function seamAt(u: number): V3 {
  const a = u * PL;
  const r = PR * (1 + 0.06 * Math.sin(u * 7 + 1)) * (1 - 0.08 * u) * Math.max(0, 1 - u * u) ** 0.5;
  const ay = 0.16 * (1 - u * u) + (r + 0.06) * Math.sin(SPLIT0);
  const az = (r + 0.06) * Math.cos(SPLIT0) - 0.12 * u * u;
  return [PC[0] + a * PCOS - ay * PSIN, PC[1] + a * PSIN + ay * PCOS, PC[2] + az];
}

// ——— the light: points along the seam ———

const LPTS: V3[] = [seamAt(-0.55), seamAt(-0.15), seamAt(0.25), seamAt(0.6)];
const LW = [0.8, 1, 1, 0.75];
const POT_COL: RGB = [1.0, 0.66, 0.3];
const LMID = seamAt(0.05);
function potLight(p: V3, n: V3, wrap: number): number {
  let s = 0;
  for (let i = 0; i < LPTS.length; i++) {
    const lp = LPTS[i];
    const dx = lp[0] - p[0];
    const dy = lp[1] - p[1];
    const dz = lp[2] - p[2];
    const d2 = dx * dx + dy * dy + dz * dz;
    const nl = (n[0] * dx + n[1] * dy + n[2] * dz) / (Math.sqrt(d2) || 1);
    s += (LW[i] * clamp((nl + wrap) / (1 + wrap), 0, 1)) / (0.35 + 0.9 * d2);
  }
  return s / 1.6;
}
/** The night's cold light: a moon high behind on the left. */
const MOON: V3 = nrm([-0.5, 0.6, 0.65]);
const lit = (alb: RGB, w: number, fill: number): RGB => [
  alb[0] * (0.04 + fill * 0.22 + 3.2 * w * POT_COL[0]),
  alb[1] * (0.05 + fill * 0.27 + 3.2 * w * POT_COL[1]),
  alb[2] * (0.08 + fill * 0.42 + 3.2 * w * POT_COL[2]),
];
/** A cartoon step: light in hard bands, not an airbrushed ramp. */
function steps(w: number, n: number): number {
  const st = w * n;
  const f = Math.floor(st);
  return (f + smooth(0.75, 1, st - f)) / n;
}

// ——— the stones: a jittered grid, each cell one big ellipsoid river stone ———

const SS = 1.15;
const SI0 = -7;
const SI1 = 7;
const SJ0 = -3;
const SJ1 = 6;
const SNI = SI1 - SI0 + 1;
/** Each stone: centre x, y, z; radii a, b (in its own turn), c (up); its turn's cos and sin; its grey. */
const STONES: Float64Array = (() => {
  const out = new Float64Array(SNI * (SJ1 - SJ0 + 1) * 9);
  for (let j = SJ0; j <= SJ1; j++) {
    for (let i = SI0; i <= SI1; i++) {
      const q = ((j - SJ0) * SNI + (i - SI0)) * 9;
      const t = hash(i * 3 + 1, j * 5 + 2) * Math.PI;
      out[q] = (i + 0.5 + (j % 2) * 0.35) * SS + (hash(i, j) - 0.5) * 0.4;
      out[q + 1] = (j + 0.5) * SS + (hash(i + 9, j - 4) - 0.5) * 0.35;
      out[q + 3] = 0.5 + 0.2 * hash(i - 3, j + 7);
      out[q + 4] = 0.36 + 0.14 * hash(i + 5, j + 1);
      out[q + 5] = 0.17 + 0.08 * hash(i + 2, j - 9);
      out[q + 2] = -0.06 + 0.06 * hash(i - 7, j - 2);
      out[q + 6] = Math.cos(t);
      out[q + 7] = Math.sin(t);
      out[q + 8] = hash(i + 11, j + 13);
    }
  }
  return out;
})();
let stoneHit = 0;
const NST = STONES.length / 9;
/** Which stones a ray has been tested against (a stamp a ray). */
const SEEN = new Int32Array(NST);
let stamp = 0;
const lo: V3 = [0, 0, 0];
const ld: V3 = [0, 0, 0];
/** One stone against a ray from o along d: [the ray's way into the stone's own unit sphere: its origin and direction],
 *  written to lo and ld. */
function toStone(q: number, o: V3, d: V3): void {
  const c = STONES[q + 6];
  const s = STONES[q + 7];
  const x = o[0] - STONES[q];
  const y = o[1] - STONES[q + 1];
  lo[0] = (x * c + y * s) / STONES[q + 3];
  lo[1] = (-x * s + y * c) / STONES[q + 4];
  lo[2] = (o[2] - STONES[q + 2]) / STONES[q + 5];
  ld[0] = (d[0] * c + d[1] * s) / STONES[q + 3];
  ld[1] = (-d[0] * s + d[1] * c) / STONES[q + 4];
  ld[2] = d[2] / STONES[q + 5];
}
/** The stones a ray from o along d may meet between t0 and t1 (the bed's layer), each once: calls f(q). */
function eachStone(o: V3, d: V3, t0: number, t1: number, f: (q: number) => void): void {
  stamp++;
  const n = Math.max(1, Math.ceil(((t1 - t0) * len2(d[0], d[1])) / 0.45));
  for (let k = 0; k <= n; k++) {
    const t = t0 + ((t1 - t0) * k) / n;
    const ci = Math.floor((o[0] + d[0] * t) / SS);
    const cj = Math.floor((o[1] + d[1] * t) / SS);
    for (let j = cj - 1; j <= cj + 1; j++) {
      if (j < SJ0 || j > SJ1) continue;
      for (let i = ci - 1; i <= ci + 1; i++) {
        if (i < SI0 || i > SI1) continue;
        const idx = (j - SJ0) * SNI + (i - SI0);
        if (SEEN[idx] === stamp) continue;
        SEEN[idx] = stamp;
        f(idx * 9);
      }
    }
  }
}
/** The layer the stones lie in: a ray's t range through z in [-0.16, 0.26]. */
function layer(o: V3, d: V3): [number, number] {
  if (Math.abs(d[2]) < 1e-9) return [0, 30];
  const ta = (0.26 - o[2]) / d[2];
  const tb = (-0.16 - o[2]) / d[2];
  return [Math.max(0, Math.min(ta, tb)), Math.max(ta, tb)];
}
/** Whether a stone is in the bed (none in front of the lip). */
const inBed = (q: number): boolean => STONES[q + 1] > LIP_Y + LIP_K * STONES[q] + 0.1;
let hitT = Infinity;
/** The nearest stone a ray from the eye meets: its t (or Infinity), the stone in stoneHit. Exact: each stone an
 *  ellipsoid, met by solving the ray into its unit sphere. */
function rayStones(o: V3, d: V3): number {
  const [t0, t1] = layer(o, d);
  hitT = Infinity;
  if (t1 <= t0) return hitT;
  eachStone(o, d, t0, t1, (q) => {
    if (!inBed(q)) return;
    toStone(q, o, d);
    const a = ld[0] * ld[0] + ld[1] * ld[1] + ld[2] * ld[2];
    const b = lo[0] * ld[0] + lo[1] * ld[1] + lo[2] * ld[2];
    const c = lo[0] * lo[0] + lo[1] * lo[1] + lo[2] * lo[2] - 1;
    const disc = b * b - a * c;
    if (disc < 0) return;
    const t = (-b - Math.sqrt(disc)) / a;
    if (t > 0 && t < hitT) {
      hitT = t;
      stoneHit = q;
    }
  });
  return hitT;
}
/** A stone's normal at p on it. */
function stoneNormal(p: V3, q: number): V3 {
  const c = STONES[q + 6];
  const s = STONES[q + 7];
  const x = p[0] - STONES[q];
  const y = p[1] - STONES[q + 1];
  const A = STONES[q + 3];
  const B = STONES[q + 4];
  const C = STONES[q + 5];
  const a = (x * c + y * s) / (A * A);
  const b = (-x * s + y * c) / (B * B);
  return nrm([a * c - b * s, a * s + b * c, (p[2] - STONES[q + 2]) / (C * C)]);
}

// ——— the cart's iron lip: a rolled black iron rim along the front of the bed ———

const LIP_Y = -0.68;
const LIP_Z = 0.08;
const LIP_R = 0.16;
/** The lip runs a little askew: further from us on the right. */
const LIP_K = 0.07;
function lipD(p: V3): number {
  const y = p[1] - LIP_Y - LIP_K * p[0];
  const bead = len2(y, p[2] - LIP_Z) - LIP_R;
  // its flange down in front
  const fl = Math.max(Math.abs(y + 0.05) - 0.05, p[2] - LIP_Z, -p[2] - 1.5);
  return Math.min(bead, fl);
}

// ——— the napkin star: a four-bladed folded pinwheel, sunk by its lower blade in the split ———

const SR = 0.54;
const SC2 = 0.15;
const STH = 0.035;
/** Its frame: SA across its face, SB up it, SN out of it (towards us, tipped back). */
const SN: V3 = nrm([0.3, -0.8, 0.52]);
const SA: V3 = nrm(crossV([0, 0, 1], SN));
const SB: V3 = crossV(SN, SA);
/** Its turn in its own plane: one blade's tip straight down (the tips sit at atan2(-c, R) + k 90° before it). */
const SROT = Math.atan2(-SC2, SR);
/** How far the down blade's tip is from the centre, and how deep it's sunk in the flesh at the split. */
const STIP = len2(SR, SC2);
const SINK = 0.24;
const SCN: V3 = seamAt(0.2);
const STC: V3 = [SCN[0] + SB[0] * (STIP - SINK), SCN[1] + SB[1] * (STIP - SINK), SCN[2] + SB[2] * (STIP - SINK)];
const SRC = Math.cos(SROT);
const SRS = Math.sin(SROT);
/** In the star's plane (x, y), which part: the blade (0-3) and its facet (0 the leading, 1 the trailing; 2 the
 *  centre's), and the 2D distance outside it. */
const sq = { blade: 0, facet: 0, x: 0, y: 0 };
/** Each blade's turn (cos, sin of -k 90°), and the blade triangle's hypotenuse (to its tip) and crease, worked out
 *  once. */
const BLADE_C = [0, 1, 2, 3].map((k) => Math.cos((-k * Math.PI) / 2));
const BLADE_S = [0, 1, 2, 3].map((k) => Math.sin((-k * Math.PI) / 2));
const HYP_X = SR - SC2;
const HYP_Y = -2 * SC2;
const HYP_L = len2(HYP_X, HYP_Y);
const CREASE_X = SR - SC2;
const CREASE_Y = -SC2;
function star2D(x0: number, y0: number): number {
  const x1 = x0 * SRC - y0 * SRS;
  const y1 = x0 * SRS + y0 * SRC;
  let best = 9;
  for (let k = 0; k < 4; k++) {
    // rotate into blade k's own frame: its base on x = c, its tip at (R, -c)
    const ca = BLADE_C[k];
    const sa = BLADE_S[k];
    const x = x1 * ca - y1 * sa;
    const y = x1 * sa + y1 * ca;
    // the triangle (c, -c), (c, c), (R, -c): three edges
    const e1 = SC2 - x;
    const e2 = -SC2 - y;
    // the hypotenuse from (c, c) to (R, -c)
    const e3 = ((x - SC2) * -HYP_Y + (y - SC2) * HYP_X) / HYP_L;
    const d = Math.max(e1 - 0.02, e2, e3);
    if (d < best) {
      best = d;
      sq.blade = k;
      // the crease from the base's middle to the tip
      sq.facet = (x - SC2) * CREASE_Y - y * CREASE_X > 0 ? 0 : 1;
      sq.x = x;
      sq.y = y;
    }
  }
  const cs = Math.max(Math.abs(x1), Math.abs(y1)) - SC2;
  if (cs < best) {
    best = cs;
    sq.facet = 2;
    sq.x = x1;
    sq.y = y1;
  }
  return best;
}
function starD(p: V3): number {
  const x = p[0] - STC[0];
  const y = p[1] - STC[1];
  const z = p[2] - STC[2];
  const a = x * SA[0] + y * SA[1] + z * SA[2];
  const b = x * SB[0] + y * SB[1] + z * SB[2];
  const c = x * SN[0] + y * SN[1] + z * SN[2];
  const r = len3(a, b, c);
  if (r > SR + 0.2) return r - SR - 0.1;
  const d2 = star2D(a, b);
  // folded: thicker at the centre (the layers), thin to the tips
  const th = STH * (1.3 - 0.6 * smooth(0, SR, len2(a, b)));
  return len2(Math.max(d2, 0), Math.max(Math.abs(c) - th, 0)) + Math.min(Math.max(d2, Math.abs(c) - th), 0) - 0.006;
}

// ——— shading ———

/** The skin: dark purple-brown, roasted, in hard bands of warmth from the split: a gold torn lip, rust, the lit
 *  purple-brown, near-black at its foot; pitted, wrinkled, caramel blisters glossy, a bold cold glint along it. */
function shadeSkin(p: V3, n: V3, d: V3): RGB {
  potatoF(p);
  const u = pq.u;
  const ang = pq.ang;
  const f = fbm(u * 7 + 3, ang * 4, 3);
  let alb: RGB = lerp3([70, 26, 50], [120, 52, 72], f);
  // the skin's long roasted wrinkles, dark
  const wr = Math.abs(Math.sin(ang * 5 + fbm(u * 3, ang, 2) * 3 + u * 2));
  if (wr < 0.1) alb = mul3(alb, 0.5);
  // pits: small dark eyes in the skin
  const pu = u * 16;
  const pa = ang * 5;
  const pi = Math.floor(pu);
  const pj = Math.floor(pa);
  if (hash(pi, pj + 50) < 0.3 && len2(pu - pi - 0.5, (pa - pj - 0.5) * 1.6) < 0.2) alb = mul3(alb, 0.4);
  // a few big caramel blisters: crisp patches of a glossy deep amber
  const bl = fbm(u * 5 - 2, ang * 2.6 + 4, 2);
  const blister = bl > 0.68;
  if (blister) alb = [128, 52, 16];
  const w = potLight(p, n, 0.35);
  const moon = clamp(dot(n, MOON), 0, 1);
  let c = lit(alb, steps(w * 0.9, 3), 0.7 + 1.1 * moon);
  // the hot stones' bounce on its underside (one warm colour, by how far it faces down)
  c = add3(c, [110, 46, 30], smooth(0, -0.7, n[2]) * 0.6);
  // warm from the split in hard bands: a gold torn lip, rust, then the purple-brown
  const a = splitA(u);
  if (a > 0) {
    const off = Math.abs(ang) - a;
    if (off < 0.04) c = lerp3([460, 250, 80], [360, 160, 40], off / 0.04);
    else c = add3(c, mul3([200, 70, 24], 0.6 + 0.4 * f), (1 - smooth(0.04, 0.5, off)) * 0.8);
  }
  // its gloss: the moon a bold cold glint along its back, the blisters' own
  const rv = reflect(d, n);
  const g = dot(rv, MOON);
  c = add3(c, [150, 160, 210], smooth(0.82, 0.86, g) * (blister ? 1 : 0.85));
  if (blister) c = add3(c, [440, 230, 80], smooth(0.75, 0.82, dot(rv, nrm([0.2, -0.3, 0.9]))) * 0.7);
  // its silhouette deeper
  const nv = Math.max(0, -dot(d, n));
  c = mul3(c, 0.6 + 0.4 * smooth(0, 0.45, nv));
  return c;
}
/** The flesh: its own light. Two bands either side of the split: a white-gold seam down the middle in a dark crease,
 *  yellow-gold to amber across each band to a deep orange at its chipped edges; in hard bands, fibrous, a few bright
 *  chips of flesh at the lips and wet glints. */
function shadeFlesh(p: V3, n: V3, d: V3): RGB {
  potatoF(p);
  const u = pq.u;
  const ang = pq.ang;
  const a = splitA(u) || 1e-3;
  const along = Math.max(0, 1 - u * u * 1.1);
  const sw = 0.1 * along + 0.02;
  const aa = Math.abs(ang);
  // the split's crease, dark, and the seam's lips either side of it white-gold
  if (aa < 0.014 * along) return [150, 50, 12];
  if (aa < sw) return aa < sw * 0.6 ? [820, 740, 520] : [700, 560, 270];
  const t = (aa - sw) / Math.max(1e-3, a - sw);
  // across the band: hot near the seam, cooling to its edge; three hard steps
  let h = (1 - t) * (0.6 + 0.4 * along);
  // round where the star went in: the flesh pinched and hotter
  const ds = len3(p[0] - STAB[0], p[1] - STAB[1], p[2] - STAB[2]);
  if (ds < 0.25) h = Math.max(h, 0.95 - ds * 1.4);
  h = clamp(h, 0, 1);
  const hb = steps(h, 3);
  let c: RGB;
  if (hb < 0.34) c = [300, 96, 14];
  else if (hb < 0.67) c = lerp3([300, 96, 14], [480, 240, 50], (hb - 0.33) / 0.34);
  else c = lerp3([480, 240, 50], [640, 460, 160], Math.min(1, (hb - 0.66) / 0.34));
  // fibres along it: fine darker streaks running its length
  const fib = fbm(u * 2.5, ang * 38, 2);
  if (fib > 0.56) c = mul3(c, 0.76);
  // its bands' form: the sides of each band turned away from us a shade deeper
  const nv = Math.max(0, -dot(d, n));
  c = mul3(c, 0.7 + 0.3 * smooth(0.1, 0.6, nv));
  // the star's shadow on the flesh where it goes in: a dark pinch round its blade
  const sd = starD(p);
  c = mul3(c, 0.22 + 0.78 * smooth(0.0, 0.12, sd));
  // wet glints: hard and white, few
  const rv = reflect(d, n);
  c = add3(c, [520, 480, 400], smooth(0.95, 0.975, dot(rv, nrm([-0.2, -0.4, 0.9]))) * 0.6);
  return c;
}
/** The stones: wet-black river stones, cold blue-grey in the night with a crisp moon glint; the potato's light hard on
 *  the sides facing it (in steps, cut by the other stones' shadow), its glow mirrored in them as hard gold bands. */
function shadeStone(p: V3, n: V3, d: V3, q: number): RGB {
  const g = STONES[q + 8];
  const f = fbm(p[0] * 5, p[1] * 5 + p[2] * 3, 3);
  let alb: RGB = lerp3([26, 26, 32], [54, 52, 60], f * 0.7 + g * 0.3);
  // a few pale mineral veins on some
  if (g > 0.6) {
    const v = Math.abs(Math.sin((p[0] - STONES[q]) * 9 + (p[1] - STONES[q + 1]) * 5 + fbm(p[0] * 3, p[1] * 3, 2) * 2));
    if (v < 0.07) alb = [92, 90, 96];
  }
  let w = potLight(p, n, 0);
  if (w > 0.01 && len3(p[0] - LMID[0], p[1] - LMID[1], p[2] - LMID[2]) < 4) w *= stoneShadow(p, q);
  const ws = steps(clamp(w ** 1.5 * 2.8, 0, 1.2), 4);
  let c = lit(alb, ws * 0.55, 0.45);
  // the wet stone's warm sheen where it turns to the potato: a hard-edged crescent, in steps
  const tl = nrm([LMID[0] - p[0], LMID[1] - p[1], LMID[2] - p[2]]);
  const nl = dot(n, tl);
  c = add3(c, [330, 160, 40], ws * smooth(0.35, 0.42, nl) * (0.55 + 0.45 * smooth(0.7, 0.76, nl)));
  // soot towards the bed's gaps, dark
  c = mul3(c, 0.5 + 0.5 * smooth(-0.12, 0.12, p[2] - STONES[q + 2]));
  // under the potato: its own shadow (the flesh's light is on its top), dark at the contact
  if (len2(p[0] - PC[0], p[1] - PC[1]) < 2) c = mul3(c, 0.2 + 0.8 * smooth(0.02, 0.3, potatoD(p)));
  // the gloss: the moon, the potato's hot seam in a hard band, a hard gold rim where it turns from us towards it
  const rv = reflect(d, n);
  c = add3(c, [120, 140, 190], smooth(0.986, 0.992, dot(rv, MOON)) * (0.5 + 0.5 * g));
  const dl = len3(LMID[0] - p[0], LMID[1] - p[1], LMID[2] - p[2]);
  const k = dot(rv, tl);
  const ang = Math.atan(0.42 / dl);
  const band = smooth(Math.cos(ang * 1.05), Math.cos(ang * 0.9), k) * smooth(0.004, 0.03, w);
  c = add3(c, [600, 330, 100], band * 0.9);
  const nv = Math.max(0, -dot(d, n));
  c = add3(c, [520, 260, 70], smooth(0.012, 0.06, w) * smooth(0.72, 0.95, 1 - nv));
  return c;
}
/** Whether the potato's light reaches p (on stone `self`) past the other stones: 1 lit … 0, a narrow penumbra where
 *  the ray towards the seam's middle grazes a stone. */
function stoneShadow(p: V3, self: number): number {
  const d: V3 = [LMID[0] - p[0], LMID[1] - p[1], LMID[2] - p[2]];
  // t runs 0 … 1 to the light; the layer only
  const [t0, t1] = layer(p, d);
  if (t1 <= t0) return 1;
  let res = 1;
  eachStone(p, d, t0, Math.min(1, t1), (q) => {
    if (q === self || !inBed(q) || res <= 0) return;
    toStone(q, p, d);
    const a = ld[0] * ld[0] + ld[1] * ld[1] + ld[2] * ld[2];
    const b = lo[0] * ld[0] + lo[1] * ld[1] + lo[2] * ld[2];
    const t = -b / a;
    if (t <= 0 || t >= 1) return;
    const m = lo[0] * lo[0] + lo[1] * lo[1] + lo[2] * lo[2] - (b * b) / a;
    res = Math.min(res, smooth(0.86, 1.12, m));
  });
  return res;
}
/** The iron lip: black iron, the potato's light pooled hard along its top, its glow mirrored in it as a band. */
function shadeIron(p: V3, n: V3, d: V3): RGB {
  const f = fbm(p[0] * 6, p[2] * 6, 2);
  const alb: RGB = lerp3([20, 20, 24], [40, 36, 40], f);
  const w = potLight(p, n, 0.1);
  let c = lit(alb, steps(w * 1.6, 4), 0.4);
  const rv = reflect(d, n);
  c = add3(c, [110, 130, 170], smooth(0.9, 0.95, dot(rv, MOON)) * 0.6);
  // the pool: the lip's crown under the potato in hard gold, falling off along it
  const crown = smooth(0.4, 0.75, n[2]);
  const along = Math.exp(-(((p[0] - LMID[0]) / 1.6) ** 2));
  c = add3(c, [560, 300, 90], crown * steps(along, 3) * 0.75);
  // the potato in the iron's polish
  const tl = nrm([LMID[0] - p[0], LMID[1] - p[1], LMID[2] - p[2]]);
  const k = dot(rv, tl);
  c = add3(c, [640, 380, 140], smooth(0.93, 0.97, k) * 0.8);
  // its bevel: a crisp highlight line along the crown
  c = add3(c, [420, 260, 110], smooth(0.93, 0.97, n[2]) * (0.3 + 0.7 * steps(along, 3)));
  // rivets down the flange: dark domes, their tops lit gold
  const rx = p[0] / 0.55 - Math.round(p[0] / 0.55);
  const rz = p[2] - (LIP_Z - 0.2);
  const rr = len2(rx * 0.55, rz);
  if (n[2] < 0.3 && rr < 0.045) {
    c = mul3(c, 0.5);
    if (rz > 0.012) c = add3(c, [480, 280, 90], (0.4 + 0.6 * along) * smooth(0.04, 0.02, rr));
  }
  return c;
}
/** The napkin: warm cream where its faces turn to the potato, deep shade on the far blades; its folds' facets each
 *  their own value (the creases inked), a stitched hem, a lit paper edge on the near blades. */
function shadeNapkin(p: V3, d: V3): RGB {
  const x = p[0] - STC[0];
  const y = p[1] - STC[1];
  const z = p[2] - STC[2];
  const a = x * SA[0] + y * SA[1] + z * SA[2];
  const b = x * SB[0] + y * SB[1] + z * SB[2];
  const c0 = x * SN[0] + y * SN[1] + z * SN[2];
  const side = c0 >= 0 ? 1 : -1;
  const e = star2D(a, b);
  // the facet's normal: the face's, tipped along the blade and across its crease (a folded pyramid)
  let n: V3 = side > 0 ? SN : [-SN[0], -SN[1], -SN[2]];
  const ang0 = (sq.blade * Math.PI) / 2 - SROT;
  // the blade's outward direction in the plane, and its across
  const ox = Math.cos(ang0);
  const oy = -Math.sin(ang0);
  const tiltOut = sq.facet === 2 ? 0 : 0.45;
  const tiltAcross = sq.facet === 0 ? 0.6 : sq.facet === 1 ? -0.45 : 0;
  let cx = -ox * tiltOut + -oy * tiltAcross;
  let cy = -oy * tiltOut + ox * tiltAcross;
  if (sq.facet === 2) {
    // the centre: four little facets
    const ax = Math.abs(sq.x) > Math.abs(sq.y);
    cx = ax ? Math.sign(sq.x) * 0.3 : 0;
    cy = ax ? 0 : Math.sign(sq.y) * 0.3;
  }
  n = nrm([
    n[0] + (SA[0] * cx + SB[0] * cy) * side,
    n[1] + (SA[1] * cx + SB[1] * cy) * side,
    n[2] + (SA[2] * cx + SB[2] * cy) * side,
  ]);
  let alb: RGB = [228, 218, 200];
  // a faint embossed weave
  alb = mul3(alb, 0.95 + 0.06 * Math.abs(Math.sin(a * 90) * Math.sin(b * 90)));
  // a stitched hem just in from its edges: short dashes
  if (e > -0.05 && e < -0.036 && sq.facet !== 2 && Math.sin((a + b) * 70) > -0.2) alb = mul3(alb, 0.68);
  const w = potLight(p, n, 0.8);
  // each fold's facet its own value: the leading face of each blade full, the trailing a step down
  const fk = sq.facet === 0 ? 1 : sq.facet === 1 ? 0.62 : 0.84;
  const wk = steps(clamp(w * 0.95, 0, 0.5) * fk, 4);
  let c: RGB = [
    alb[0] * (0.05 + 0.1 + 2.3 * wk),
    alb[1] * (0.06 + 0.12 + 2.3 * wk * 0.78),
    alb[2] * (0.09 + 0.18 + 2.3 * wk * 0.5),
  ];
  // its edges: a lit paper edge where the blade is near the potato, and a hot rim turned to it
  if (e > -0.016 && sq.facet !== 2) c = add3(c, [300, 210, 120], smooth(0.08, 0.2, w));
  const nv = Math.max(0, -dot(d, n));
  c = add3(c, [300, 190, 100], smooth(0.04, 0.14, w) * (1 - nv) ** 2 * 0.8);
  return c;
}

// ——— tracing ———

const ID_LIP = 3;
const ID_STONE = 10;
const ID_SKIN = 30;
const ID_FLESH = 31;
const ID_STAR = 40;
// (The star's facets are ID_STAR + blade · 3 + facet: the creases between them inked thin.)
/** Where the star's lower blade enters the flesh (its tip's way into it). */
const STAB: V3 = SCN;

/** The solids marched (the stones are met exactly, apart). */
function sceneD(p: V3): number {
  let d = lipD(p);
  const dp = len3(p[0] - PC[0], p[1] - PC[1], p[2] - PC[2]);
  d = Math.min(d, dp > 2.1 ? dp - 1.8 : potatoD(p));
  return Math.min(d, starD(p));
}

const BX0: V3 = [-7, -1.2, -1.6];
const BX1: V3 = [7, 1.4, 2.4];
function boxRange(d: V3): [number, number] {
  let t0 = 0;
  let t1 = 1e9;
  for (let a = 0; a < 3; a++) {
    if (Math.abs(d[a]) < 1e-9) {
      if (EYE[a] < BX0[a] || EYE[a] > BX1[a]) return [1, 0];
      continue;
    }
    let ta = (BX0[a] - EYE[a]) / d[a];
    let tb = (BX1[a] - EYE[a]) / d[a];
    if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta);
    t1 = Math.min(t1, tb);
  }
  return [t0, t1];
}

/** Deep between the stones: the fire's dull red glow under the bed. */
function background(d: V3): Sample {
  const tt = (-0.3 - EYE[2]) / (d[2] || -1e-6);
  const x = EYE[0] + d[0] * tt;
  const y = EYE[1] + d[1] * tt;
  const f = fbm(x * 2, y * 2, 2);
  return { id: 1, c: lerp3([18, 6, 8], [90, 22, 8], f * f) };
}

function sample(x: number, y: number): Sample | null {
  const d = CAM.ray(x, y);
  const ts = rayStones(EYE, d);
  const q = stoneHit;
  const [t0, t1] = boxRange(d);
  if (t0 < Math.min(t1, ts)) {
    const t = march(sceneD, EYE, d, t0, Math.min(t1, ts), 0.0012, 160);
    if (t > 0) {
      const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
      const dl = lipD(p);
      const dpo = potatoD(p);
      const dst = starD(p);
      const m = Math.min(dl, dpo, dst);
      if (m === dst) {
        const c = shadeNapkin(p, d);
        return { id: ID_STAR + sq.blade * 3 + sq.facet, c };
      }
      const n = normalAt(sceneD, p, 0.0012);
      if (m === dpo) {
        potatoF(p);
        const fl = Math.abs(pq.ang) < splitA(pq.u);
        return fl ? { id: ID_FLESH, c: shadeFlesh(p, n, d) } : { id: ID_SKIN, c: shadeSkin(p, n, d) };
      }
      return { id: ID_LIP, c: shadeIron(p, n, d) };
    }
  }
  if (ts < Infinity) {
    const p: V3 = [EYE[0] + d[0] * ts, EYE[1] + d[1] * ts, EYE[2] + d[2] * ts];
    const idx = q / 9;
    const ci = (idx % SNI) + SI0;
    const cj = Math.floor(idx / SNI) + SJ0;
    const sid = ID_STONE + (((ci % 3) + 3) % 3) + 3 * (((cj % 3) + 3) % 3);
    return { id: sid, c: shadeStone(p, stoneNormal(p, q), d, q) };
  }
  return background(d);
}
function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (lo === ID_SKIN && hi === ID_FLESH) return 1.6;
  if (lo >= ID_STAR) return 1.1;
  if (hi >= ID_STAR) return 2.6;
  if (hi >= ID_SKIN) return 3;
  if (lo === 1) return 2;
  return 1.8;
}

// ——— the stun stars: three chunky bevelled stars on an orbit over the hit ———

function stunStar(ctx: Ctx, x: number, y: number, r: number, rot: number): void {
  const pts: Pt[] = [];
  for (let i = 0; i < 10; i++) {
    const a = rot + (i * Math.PI) / 5 - Math.PI / 2;
    const rr = i % 2 ? r * 0.5 : r;
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
  }
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
  ctx.lineWidth = 3.8;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // bevelled: each point two facets, the lower (towards the potato) warm and lit, the upper a deeper gold
  for (let i = 0; i < 10; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % 10];
    const mx = (a[0] + b[0]) / 2 - x;
    const my = (a[1] + b[1]) / 2 - y;
    const lightK = clamp(0.5 + (my * 0.8 - mx * 0.25) / r, 0, 1);
    const col = lerp3([214, 138, 26], [255, 226, 120], lightK);
    ctx.fillStyle = `rgb(${col.map((v) => Math.round(v)).join(',')})`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.closePath();
    ctx.fill();
  }
  // a crisp glint
  ctx.fillStyle = 'rgba(255,250,230,0.9)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.2, y - r * 0.35, r * 0.14, r * 0.08, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
function stunStars(ctx: Ctx): void {
  const [sx, sy] = CAM.proj(STC);
  const ox = sx + 4;
  const oy = sy - 18;
  ctx.save();
  // the orbit: a thin crisp ellipse, its back half dimmer
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,210,130,0.35)';
  ctx.beginPath();
  ctx.ellipse(ox, oy, 96, 20, -0.08, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,150,0.75)';
  ctx.beginPath();
  ctx.ellipse(ox, oy, 96, 20, -0.08, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
  const at = (a: number): Pt => [ox + Math.cos(a) * 96, oy + Math.sin(a) * 20 - Math.cos(a) * 8];
  const s: [number, number, number][] = [
    [Math.PI * 1.05, 21, 0.3],
    [Math.PI * 0.1, 24, -0.2],
    [Math.PI * 1.64, 18, 0.5],
  ];
  for (const [a, r, rot] of s) {
    const [x, y] = at(a);
    stunStar(ctx, x, y, r, rot);
  }
}

const [LX, LY] = CAM.proj(LMID);
const L = keyLight({
  x: LX,
  y: LY,
  col: '#ff9a3c',
  reach: 300,
  dark: '#07060f',
  fill: '#1c2034',
  hot: '#fff0d0',
  rimCol: '#ffc070',
});

export const NAPKINNINJA_CARD: CardSceneSpec = {
  id: 'napkinninja',
  frame: 'window',
  motion: 'still',
  focus: { x: 300, y: 138, r: 120 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'scene',
      draw: (ctx) => {
        traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 3, sample, inkW, hex(INK), 70);
        stunStars(ctx);
        L.surround(ctx, 0.2);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.08, sat: 0.06 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.5),
};

registerCardScene(NAPKINNINJA_CARD);
