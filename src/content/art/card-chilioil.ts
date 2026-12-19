// Chili Oil's card (Common: a still; Common batch 35, the gate's CO4, the twin-wick lamp). The card burns two feet at
// a time, so the picture is a lamp that burns chili oil from two spouts: in a bare stone niche at night a fat glazed
// terracotta oil lamp, full to its mouth with red chili oil, burns two tall red-gold flames, one off each spout: two
// burns. A few big dried chillies hang from a nail on the niche's back wall and lie on the ledge. No foot.
//
// Lit with the kit's lighting pass (keyLight): the two flames are the only light, hard teardrops (a white-gold core, a
// gold body, a red-orange skin and tip, inked), the brightest things in the picture. Their light lands as it would:
// pooled on the stone ledge round the lamp, with the lamp's and the chillies' shadows cast hard away from each flame;
// ochre on the niche's walls and vault, falling off with distance, each stone's bevel lit on the side turned to it;
// hot rims down the glaze's flame sides, the flames' own reflections in the glaze and the oil, and rims on the
// chillies. The counter-colour is the night's indigo: the stone surround outside the niche, the lamp's shade side.
//
// Far to near, all per pixel in one 3D scene: the niche (a back wall, side walls and a low vault of rough ashlar, the
// surround's voussoirs and blocks in indigo, the stone ledge, its bullnosed sill), then traced pixel by pixel with
// march.ts and inked: the lamp (a squat glazed body on a foot, a raised mouth full of oil with flakes, two tapering
// spouts with wicks, a ring handle) and the chillies (wrinkled, glossy, with stems); then the flames and their strings.
//
// Scale: the lamp with its flames about two thirds of the clear band's height.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type Sample, type V3, camera, march, normalAt, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#0c0812';
/** Colours parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);

// ——— the camera (world units: z up, y away from us; the lamp's foot on the ledge at the origin) ———

const CAM = camera({ cx: 284, cy: 246, k: 760, pitch: (21 * Math.PI) / 180, dist: 9 });
const EYE = CAM.eye;

// ——— the niche ———

/** The wall's face (y), the sill's front (y) and its depth below the ledge, the back wall (y). */
const FACE = -1.0;
const SILL = -1.32;
const SILL_D = 0.26;
const BACK = 1.3;
/** The opening's half-width, the vault's springing height, its circle's centre height and radius (a low segmental
 *  arch). */
const NW = 2.54;
const ZS = 1.4;
const ZC = -0.774;
const VR = 3.344;
const archZ = (x: number): number => ZC + Math.sqrt(Math.max(0, VR * VR - x * x));

// ——— the lamp ———

/** The body: a squat glazed ellipsoid [rx, ry, rz] on its centre's height. */
const BR: V3 = [0.98, 0.86, 0.5];
const BZ = 0.56;
/** The mouth: a raised rim round the filling hole, the oil's level in it. */
const MOUTH = { R: 0.5, r: 0.07, z: 1.03, hole: 0.43, oil: 1.03 };
/** The spouts: from the body's side out to the tip, tapering. */
const SPOUTS: readonly { a: V3; t: V3 }[] = [-1, 1].map((s) => ({ a: [s * 0.55, -0.12, 0.64] as V3, t: [s * 1.34, -0.42, 0.8] as V3 }));
const SP_R1 = 0.27;
const SP_R2 = 0.135;
/** Each spout's wick hole on its top near the tip, and the wick standing out of it. */
const WICKS: V3[] = SPOUTS.map(({ a, t }) => {
  const dx = t[0] - a[0];
  const dy = t[1] - a[1];
  const l = len2(dx, dy);
  return [t[0] - (dx / l) * 0.05, t[1] - (dy / l) * 0.05, t[2] + 0.12];
});
/** The handle: a ring at the back, standing up. */
const HANDLE: V3 = [0, 0.62, 1.02];

/** The flames: each one's light (a point a third of the way up it), its base and its tip. */
const FLAME_H = 1.24;
const FL: V3[] = WICKS.map((w, i) => [w[0] + (i ? 0.03 : -0.03), w[1], w[2] + 0.34]);

function roundCone(px: number, py: number, pz: number, a: V3, b: V3, r1: number, r2: number): number {
  const bx = b[0] - a[0];
  const by = b[1] - a[1];
  const bz = b[2] - a[2];
  const l2 = bx * bx + by * by + bz * bz;
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const qx = px - a[0];
  const qy = py - a[1];
  const qz = pz - a[2];
  const y = qx * bx + qy * by + qz * bz;
  const z = y - l2;
  const cx = qx * l2 - bx * y;
  const cy = qy * l2 - by * y;
  const cz = qz * l2 - bz * y;
  const x2 = cx * cx + cy * cy + cz * cz;
  const y2 = y * y * l2;
  const z2 = z * z * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}
const smin = (a: number, b: number, k: number): number => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return b + (a - b) * h - k * h * (1 - h);
};

/** The lamp's clay (body, foot, mouth's rim, spouts, handle), with the hole and the wick holes cut. */
function clayD(px: number, py: number, pz: number): number {
  // the body: an ellipsoid (the usual cheap bound) on a low foot
  const ex = px / BR[0];
  const ey = py / BR[1];
  const ez = (pz - BZ) / BR[2];
  const k0 = len3(ex, ey, ez);
  const k1 = len3(ex / BR[0], ey / BR[1], ez / BR[2]);
  let d = (k0 * (k0 - 1)) / k1;
  const r = len2(px, py);
  const foot = len2(Math.max(r - 0.5, 0), Math.max(Math.abs(pz - 0.07) - 0.07, 0)) - 0.03;
  d = smin(d, foot, 0.09);
  // the mouth's raised rim
  const rim = len2(r - MOUTH.R, pz - MOUTH.z) - MOUTH.r;
  d = smin(d, rim, 0.06);
  // the spouts
  for (const s of SPOUTS) d = smin(d, roundCone(px, py, pz, s.a, s.t, SP_R1, SP_R2), 0.13);
  // the handle: a ring in the x-z plane at the back
  const hx0 = len2(px - HANDLE[0], pz - HANDLE[2]) - 0.3;
  d = smin(d, len2(hx0, py - HANDLE[1]) - 0.075, 0.05);
  // the filling hole, down to the oil
  d = Math.max(d, -Math.max(r - MOUTH.hole, MOUTH.oil - 0.06 - pz));
  // the wick holes
  for (const w of WICKS) d = Math.max(d, 0.06 - len3(px - w[0], py - w[1], pz - w[2] + 0.06));
  return d;
}
/** The oil in the mouth: a disc filling the hole up to its level. */
function oilD(px: number, py: number, pz: number): number {
  return Math.max(len2(px, py) - MOUTH.hole - 0.01, pz - MOUTH.oil, MOUTH.oil - 0.12 - pz);
}
/** The wicks: twisted cords standing out of their holes. */
function wickD(px: number, py: number, pz: number): number {
  let d = 9;
  for (const w of WICKS) {
    const ex = px - w[0];
    const ey = py - w[1];
    const t = clamp((pz - w[2] + 0.06) / 0.2, 0, 1);
    d = Math.min(d, len3(ex, ey, pz - (w[2] - 0.06 + t * 0.2)) - (0.034 - 0.01 * t));
  }
  return d;
}

// ——— the chillies: tapered curves, wrinkled and glossy, their stems ———

interface Chilli {
  /** The stem's end of the pod, its curve's control point and its tip. */
  p0: V3;
  p1: V3;
  p2: V3;
  r: number;
  /** Its bound: centre and radius. */
  c: V3;
  br: number;
  /** The points along it and their radii (allocation-free per sample). */
  pts: Float64Array;
  rad: Float64Array;
}
const SEGS = 7;
function chilli(p0: V3, p1: V3, p2: V3, r: number): Chilli {
  const pts = new Float64Array((SEGS + 1) * 3);
  const rad = new Float64Array(SEGS + 1);
  for (let i = 0; i <= SEGS; i++) {
    const t = i / SEGS;
    const u = 1 - t;
    for (let k = 0; k < 3; k++) pts[i * 3 + k] = u * u * p0[k] + 2 * u * t * p1[k] + t * t * p2[k];
    // full near the stem's shoulder, tapering to a curled point
    rad[i] = r * (t < 0.12 ? 0.75 + 2.1 * t : 1 - 0.86 * ((t - 0.12) / 0.88) ** 1.25);
  }
  const c: V3 = [(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2, (p0[2] + p2[2]) / 2];
  const br = len3(p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]) / 2 + r + 0.2;
  return { p0, p1, p2, r, c, br, pts, rad };
}
const CHILLIES: Chilli[] = [
  // three hanging from a nail on the back wall at the upper left
  chilli([-2.08, 1.12, 1.98], [-2.1, 1.04, 1.56], [-2.0, 1.0, 1.14], 0.115),
  chilli([-1.93, 1.06, 1.94], [-1.8, 0.96, 1.56], [-1.86, 0.88, 1.2], 0.11),
  chilli([-2.22, 1.1, 1.92], [-2.38, 1.0, 1.58], [-2.28, 0.96, 1.26], 0.1),
  // two lying on the ledge at the right, one at the front left
  chilli([1.7, -0.32, 0.12], [2.05, -0.55, 0.13], [2.3, -0.95, 0.09], 0.12),
  chilli([1.95, 0.36, 0.11], [2.25, 0.16, 0.12], [2.18, -0.14, 0.09], 0.11),
  chilli([-1.75, -0.78, 0.11], [-2.05, -0.62, 0.12], [-2.25, -0.86, 0.09], 0.11),
];
/** A chilli's pod: [distance, where along it 0…1]. */
function podD(ch: Chilli, px: number, py: number, pz: number): number {
  let d = 9;
  const P = ch.pts;
  const R = ch.rad;
  for (let i = 0; i < SEGS; i++) {
    const ax = P[i * 3];
    const ay = P[i * 3 + 1];
    const az = P[i * 3 + 2];
    const bx = P[i * 3 + 3] - ax;
    const by = P[i * 3 + 4] - ay;
    const bz = P[i * 3 + 5] - az;
    const qx = px - ax;
    const qy = py - ay;
    const qz = pz - az;
    const h = clamp((qx * bx + qy * by + qz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
    const s = len3(qx - bx * h, qy - by * h, qz - bz * h) - (R[i] + (R[i + 1] - R[i]) * h);
    if (s < d) d = s;
  }
  return d;
}
function podT(ch: Chilli, px: number, py: number, pz: number): number {
  let best = 9;
  let bt = 0;
  const P = ch.pts;
  for (let i = 0; i <= SEGS; i++) {
    const s = len3(px - P[i * 3], py - P[i * 3 + 1], pz - P[i * 3 + 2]);
    if (s < best) {
      best = s;
      bt = i / SEGS;
    }
  }
  return bt;
}
/** Its stem: a short green-brown stalk out of a calyx, back from the pod's shoulder. */
function stemD(ch: Chilli, px: number, py: number, pz: number): number {
  const dx = ch.p0[0] - ch.p1[0];
  const dy = ch.p0[1] - ch.p1[1];
  const dz = ch.p0[2] - ch.p1[2];
  const l = len3(dx, dy, dz);
  const ux = dx / l;
  const uy = dy / l;
  const uz = dz / l;
  const cal = len3(px - ch.p0[0] - ux * 0.02, py - ch.p0[1] - uy * 0.02, pz - ch.p0[2] - uz * 0.02) - ch.r * 0.78;
  const a: V3 = [ch.p0[0] + ux * 0.04, ch.p0[1] + uy * 0.04, ch.p0[2] + uz * 0.04];
  const b: V3 = [ch.p0[0] + ux * 0.2, ch.p0[1] + uy * 0.2 - 0.02, ch.p0[2] + uz * 0.2 + 0.03];
  return Math.min(cal, roundCone(px, py, pz, a, b, 0.032, 0.022));
}

// ——— the scene's ids ———

const ID_CLAY = 1;
const ID_OIL = 2;
const ID_WICK = 3;
const ID_POD = 10;
const ID_STEM = 20;

/** The lamp's bound (centre and radius). */
const LAMP_C: V3 = [0, -0.12, 0.55];
const LAMP_R = 1.72;

function lampD(px: number, py: number, pz: number): number {
  return Math.min(clayD(px, py, pz), oilD(px, py, pz), wickD(px, py, pz));
}
/** Everything that throws a shadow: the lamp and the chillies (each checked against its bound first). */
function casterD(px: number, py: number, pz: number): number {
  let d = len3(px - LAMP_C[0], py - LAMP_C[1], pz - LAMP_C[2]) - LAMP_R;
  if (d < 0.2) d = clayD(px, py, pz);
  for (const ch of CHILLIES) {
    const b = len3(px - ch.c[0], py - ch.c[1], pz - ch.c[2]) - ch.br;
    d = Math.min(d, b < 0.15 ? podD(ch, px, py, pz) : b);
  }
  return d;
}

/** How much of flame `i`'s light reaches a point (a soft shadow ray towards it, stopping short of the flame). */
function shadowTo(p: V3, i: number): number {
  const L = FL[i];
  let dx = L[0] - p[0];
  let dy = L[1] - p[1];
  let dz = L[2] - p[2];
  const dist = len3(dx, dy, dz);
  dx /= dist;
  dy /= dist;
  dz /= dist;
  let res = 1;
  let t = 0.03;
  const tMax = dist - 0.28;
  for (let s = 0; s < 48 && t < tMax; s++) {
    const h = casterD(p[0] + dx * t, p[1] + dy * t, p[2] + dz * t);
    if (h < 0.002) return 0;
    res = Math.min(res, (10 * h) / t);
    t += clamp(h, 0.02, 0.4);
  }
  return clamp(res, 0, 1);
}

/** The flames' light at a point with normal n: [direct (shadowed, N·L), unshadowed reach (for glows)]. */
function flameLight(p: V3, n: V3, shadow: boolean, wrap = 0): [number, number] {
  let lit = 0;
  let reach = 0;
  for (let i = 0; i < 2; i++) {
    const L = FL[i];
    const dx = L[0] - p[0];
    const dy = L[1] - p[1];
    const dz = L[2] - p[2];
    const d2 = dx * dx + dy * dy + dz * dz;
    const d = Math.sqrt(d2);
    const fall = 1.5 / (1 + 1.9 * d2);
    reach += fall;
    const nl = (n[0] * dx + n[1] * dy + n[2] * dz) / d;
    const k = wrap ? clamp((nl + wrap) / (1 + wrap), 0, 1) : Math.max(0, nl);
    if (k <= 0) continue;
    lit += fall * k * (shadow ? shadowTo(p, i) : 1);
  }
  return [lit, reach];
}

/** The flames as seen in a mirror: how close a reflected ray from p passes to either flame's axis (1 on it). */
function flameGlint(p: V3, r: V3, width = 0.1): number {
  let best = 0;
  for (let i = 0; i < 2; i++) {
    const b = WICKS[i];
    // the flame's axis from its base up FLAME_H, as a vertical segment; the ray's closest approach to it
    const wx = p[0] - b[0];
    const wy = p[1] - b[1];
    const wz = p[2] - b[2] - 0.05;
    const a = r[0] * r[0] + r[1] * r[1];
    if (a < 1e-6) continue;
    const t = -(wx * r[0] + wy * r[1]) / a;
    if (t < 0) continue;
    const z = wz + r[2] * t;
    const h = clamp(z / FLAME_H, 0, 1);
    if (z < -0.02 || z > FLAME_H) continue;
    const dd = len2(wx + r[0] * t, wy + r[1] * t);
    // its half-width along its height: a teardrop
    const hw = width * (h < 0.3 ? 0.5 + 1.66 * h : 1.15 * (1 - (h - 0.3) / 0.7) ** 1.2);
    best = Math.max(best, smooth(hw, hw * 0.55, dd) * (1 - 0.4 * h));
  }
  return best;
}

// ——— shading ———

/** The night's fill: indigo, from above the niche's open front. */
const FILL_D: V3 = [0.25, -0.7, 0.66];

/** The glaze: a deep honey-red over terracotta, thick and glossy; pooled darker low down where it ran, a band of
 *  cream slip dots round the shoulder between two incised grooves; the flames' hot light and rims on the sides
 *  facing them, indigo in the shade, their reflections hard in the glaze. */
function shadeClay(p: V3, n: V3, d: V3): RGB {
  const nv = Math.max(0, -(n[0] * d[0] + n[1] * d[1] + n[2] * d[2]));
  const r = len2(p[0], p[1]);
  const ang = Math.atan2(p[1], p[0]);
  let alb: RGB = lerp3(hx('#b8481c'), hx('#d8702c'), fbm(p[0] * 3 + 4, p[2] * 6, 2));
  // the glaze ran down and pooled darker and redder low on the body, in drips
  const drip = p[2] - 0.32 - 0.16 * fbm(ang * 3.2, 1.5, 2) - 0.08 * Math.sin(ang * 11);
  alb = lerp3(alb, hx('#6a1a0c'), 0.65 * smooth(0.12, -0.08, drip));
  // the foot unglazed: a paler, matt clay
  const onFoot = p[2] < 0.14 && r < 0.58;
  if (onFoot) alb = lerp3(hx('#8a5a3a'), hx('#a8714a'), fbm(ang * 6, p[2] * 30, 2));
  // the shoulder's band: two grooves and a row of cream dots between them (not on the spouts or handle)
  const onBody = Math.abs(p[1]) < 0.95 && r < 1.0 && p[2] > 0.55 && p[2] < 0.98;
  const zb = p[2] - (BZ + BR[2] * 0.62);
  if (onBody) {
    if (Math.abs(zb - 0.07) < 0.012 || Math.abs(zb + 0.07) < 0.012) alb = mul3(alb, 0.45);
    const da = ((ang * 14) / Math.PI + 200) % 1;
    if (Math.abs(zb) < 0.035 && Math.abs(da - 0.5) < 0.17) alb = lerp3(alb, hx('#f0d8a8'), 0.85);
  }
  // the light: the two flames (shadowed by the spouts and the mouth's rim), the night's indigo, the ledge's warm
  // bounce up into the belly
  const [lit] = flameLight(p, n, false);
  const sky = Math.max(0, n[0] * FILL_D[0] + n[1] * FILL_D[1] + n[2] * FILL_D[2]);
  let c: RGB = [alb[0] * (0.08 + 3.4 * lit), alb[1] * (0.07 + 2.8 * lit), alb[2] * (0.1 + 1.7 * lit)];
  c = add3(c, [alb[0] * 0.25, alb[1] * 0.3, alb[2] * 0.9 + 30], 0.25 + 0.5 * sky);
  c = add3(c, hx('#5a2a10'), 0.6 * smooth(0, -0.7, n[2]) * smooth(0.5, 0.05, p[2]));
  // the rims: the flames' gold hard along the edges turned to them, the night's blue on the other side
  const fres = (1 - nv) ** 2.4;
  let side = 0;
  for (let i = 0; i < 2; i++) {
    const L = FL[i];
    const lx = L[0] - p[0];
    const ly = L[1] - p[1];
    const lz = L[2] - p[2];
    const ll = len3(lx, ly, lz);
    side = Math.max(side, smooth(-0.1, 0.5, (n[0] * lx + n[1] * ly + n[2] * lz) / ll) / (1 + 0.3 * ll * ll));
  }
  if (!onFoot) {
    c = add3(c, hx('#ffc060'), 2.4 * fres * side);
    c = add3(c, hx('#5a6ac8'), 0.7 * fres * (1 - side) * smooth(-0.3, 0.6, n[2]));
    // the glaze's gloss: the flames reflected hard in it, and a broad sheen of them
    const k = -2 * (n[0] * d[0] + n[1] * d[1] + n[2] * d[2]);
    const rr: V3 = [d[0] + k * n[0], d[1] + k * n[1], d[2] + k * n[2]];
    const g = flameGlint(p, rr, 0.3);
    // a broad sheen of each flame in the glaze (Blinn), gold
    for (let i = 0; i < 2; i++) {
      const Lp = FL[i];
      let hx0 = Lp[0] - p[0];
      let hy0 = Lp[1] - p[1];
      let hz0 = Lp[2] - p[2];
      const hl = len3(hx0, hy0, hz0);
      hx0 = hx0 / hl - d[0];
      hy0 = hy0 / hl - d[1];
      hz0 = hz0 / hl - d[2];
      const hh = len3(hx0, hy0, hz0);
      const nh = Math.max(0, (n[0] * hx0 + n[1] * hy0 + n[2] * hz0) / hh);
      c = add3(c, hx('#ffc070'), (0.9 * nh ** 30) / (1 + 0.4 * hl * hl));
    }
    c = add3(c, hx('#fff2c8'), 3.2 * g);
    c = add3(c, hx('#ff9a40'), 0.5 * smooth(0.5, 1, rr[2]) * smooth(0.5, 0.9, rr[2]) * side);
    // the night's window of sky on the crown
  }
  return c;
}

/** The oil: dark red and glossy, flakes and seeds floating in it, the flames reflected in it, a hot red edge where
 *  the light comes through it at the rim. */
function shadeOil(p: V3, d: V3): RGB {
  const r = len2(p[0], p[1]);
  let c: RGB = lerp3(hx('#8a1206'), hx('#f04a12'), smooth(MOUTH.hole, 0.05, r));
  // flakes: red-orange chips and pale seeds
  const fx = p[0] * 26;
  const fy = p[1] * 26;
  const h = hash(Math.floor(fx), Math.floor(fy));
  const inCell = len2((fx % 1 + 1) % 1 - 0.5, (fy % 1 + 1) % 1 - 0.5);
  if (h > 0.62 && inCell < 0.32) c = h > 0.9 ? hx('#e8c080') : lerp3(hx('#c02a0a'), hx('#ff6a1a'), (h - 0.62) * 3.5);
  // the light through the oil at its edge: red-hot
  c = add3(c, hx('#ff3a10'), 0.6 * smooth(MOUTH.hole - 0.1, MOUTH.hole, r));
  const k = -2 * d[2];
  const rr: V3 = [d[0], d[1], d[2] + k];
  c = add3(c, hx('#fff0c0'), 3 * flameGlint(p, rr, 0.12));
  c = add3(c, hx('#4a4a9a'), 0.25);
  return c;
}

function shadeWick(p: V3, n: V3): RGB {
  // charred cord, its top an ember under the flame
  const [lit] = flameLight(p, n, false, 0.5);
  let c: RGB = mul3(hx('#2a1a14'), 0.6 + 1.5 * lit);
  let top = 0;
  for (const w of WICKS) top = Math.max(top, smooth(w[2] + 0.04, w[2] + 0.12, p[2]) * smooth(0.08, 0.02, len2(p[0] - w[0], p[1] - w[1])));
  c = lerp3(c, hx('#ff5a10'), 0.9 * top);
  return c;
}

/** A pod: deep crimson, wrinkled along its length, glossy; the flames' rims on its near side and their glints. */
function shadePod(ch: Chilli, p: V3, n0: V3, d: V3): RGB {
  const t = podT(ch, p[0], p[1], p[2]);
  // its wrinkles: ridges along it, and creases across, bending the normal
  const wr = fbm(t * 9 + ch.c[0] * 3, (n0[0] + n0[2]) * 3, 3);
  const n: V3 = [n0[0] + 0.35 * (wr - 0.5), n0[1] - 0.25 * (wr - 0.5), n0[2] + 0.3 * (fbm(t * 22, n0[1] * 4, 2) - 0.5)];
  const nl = len3(n[0], n[1], n[2]);
  n[0] /= nl;
  n[1] /= nl;
  n[2] /= nl;
  const nv = Math.max(0, -(n[0] * d[0] + n[1] * d[1] + n[2] * d[2]));
  let alb: RGB = lerp3(hx('#6a0606'), hx('#a8140c'), smooth(0.25, 0.75, wr));
  alb = lerp3(alb, hx('#3a0404'), 0.5 * smooth(0.75, 1, t));
  const [lit] = flameLight(p, n, true);
  let c: RGB = [alb[0] * (0.16 + 3.6 * lit), alb[1] * (0.12 + 2.2 * lit), alb[2] * (0.2 + 1.4 * lit)];
  c = add3(c, hx('#22265a'), 0.45);
  // the rim on the side turned to the nearest flame
  let side = 0;
  for (let i = 0; i < 2; i++) {
    const L = FL[i];
    const lx = L[0] - p[0];
    const ly = L[1] - p[1];
    const lz = L[2] - p[2];
    const ll = len3(lx, ly, lz);
    side = Math.max(side, smooth(0, 0.5, (n[0] * lx + n[1] * ly + n[2] * lz) / ll) / (1 + 0.25 * ll * ll));
  }
  c = add3(c, hx('#ff8a40'), 2.6 * (1 - nv) ** 2 * side);
  const k = -2 * (n[0] * d[0] + n[1] * d[1] + n[2] * d[2]);
  const rr: V3 = [d[0] + k * n[0], d[1] + k * n[1], d[2] + k * n[2]];
  c = add3(c, hx('#ffe6c0'), 2.4 * flameGlint(p, rr, 0.22));
  return c;
}
function shadeStem(p: V3, n: V3): RGB {
  const [lit] = flameLight(p, n, false, 0.3);
  const alb = lerp3(hx('#3a4a1a'), hx('#7a6a2a'), fbm(p[0] * 30, p[2] * 30, 2));
  let c: RGB = mul3(alb, 0.25 + 2.6 * lit);
  c = add3(c, hx('#22265a'), 0.35);
  return c;
}

// ——— the stone ———

/** A stone face: the block a point is in on a wall laid in courses ([u, v] across and up it), its edge distance and
 *  bevel's direction, and a hash for the block. Courses `ch` high, blocks of varied length. */
function ashlar(u0: number, v0: number, ch: number, bw: number): [number, number, number, number] {
  // rough-hewn: the joints wander a little
  const u = u0 + 0.05 * (fbm(v0 * 3 + 11, u0 * 0.6, 2) - 0.5);
  const v = v0 + 0.05 * (fbm(u0 * 3, v0 * 0.6 + 5, 2) - 0.5);
  const row = Math.floor(v / ch);
  const fv = v / ch - row;
  // blocks in this course: lengths varied by the course's own hash
  const off = hash(row, 7) * bw;
  const uu = u + off;
  const col = Math.floor(uu / bw);
  const len = bw * (0.7 + 0.6 * hash(col, row));
  const start = col * bw;
  const fu = (uu - start) / len;
  const fuC = fu > 1 ? fu - 1 : fu;
  const id = hash(col * 3 + (fu > 1 ? 1 : 0), row);
  // distance to the block's edge (in world units), and which edge is nearest (for the bevel's light): 0 bottom, 1 top,
  // 2 left, 3 right
  const du = Math.min(fuC, 1 - fuC) * len;
  const dv = Math.min(fv, 1 - fv) * ch;
  const e = du < dv ? (fuC < 0.5 ? 2 : 3) : fv < 0.5 ? 0 : 1;
  return [Math.min(du, dv), e, id, fv];
}

/** A stone's colour and light at p on a surface (normal n, its in-plane axes tu and tv for the bevel). */
function stone(p: V3, n: V3, u: number, v: number, tu: V3, tv: V3, ch: number, bw: number, surround: boolean): RGB {
  const [edge, e, id] = ashlar(u, v, ch, bw);
  const mortar = 0.026;
  // rough-hewn: the block's own tone, chisel streaks, pits and chips
  let alb: RGB = lerp3(hx('#7a6c58'), hx('#b09c78'), 0.4 * id + 0.6 * fbm(u * 4 + id * 9, v * 4, 3));
  const chisel = fbm(u * 2 + v * 14 + id * 5, v * 3 - u * 1.5, 2);
  alb = mul3(alb, 0.82 + 0.3 * chisel);
  alb = mul3(alb, 1 - 0.3 * smooth(0.6, 0.8, fbm(u * 9 + 3, v * 9, 2)));
  // the face's roughness: a height field's slope tilting the normal, so the flames pick out its lumps
  const e0 = 0.03;
  const hgt = (a: number, b: number): number => fbm(a * 5 + id * 13, b * 5, 2);
  const h0 = hgt(u, v);
  const gu = (hgt(u + e0, v) - h0) * 3.2;
  const gv = (hgt(u, v + e0) - h0) * 3.2;
  let nn: V3 = [n[0] - gu * tu[0] - gv * tv[0], n[1] - gu * tu[1] - gv * tv[1], n[2] - gu * tu[2] - gv * tv[2]];
  const nl0 = len3(nn[0], nn[1], nn[2]);
  nn = [nn[0] / nl0, nn[1] / nl0, nn[2] / nl0];
  const bev = 0.08;
  if (edge < bev) {
    const k = (1 - edge / bev) * 0.9;
    const ax = e === 0 ? -1 : e === 1 ? 1 : 0;
    const au = e === 2 ? -1 : e === 3 ? 1 : 0;
    nn = [nn[0] + k * (au * tu[0] + ax * tv[0]), nn[1] + k * (au * tu[1] + ax * tv[1]), nn[2] + k * (au * tu[2] + ax * tv[2])];
    const l = len3(nn[0], nn[1], nn[2]);
    nn = [nn[0] / l, nn[1] / l, nn[2] / l];
  }
  const [lit] = surround ? [0] : flameLight(p, nn, true);
  const sky = Math.max(0, nn[0] * FILL_D[0] + nn[1] * FILL_D[1] + nn[2] * FILL_D[2]);
  let c: RGB = [alb[0] * (0.04 + 3.0 * lit), alb[1] * (0.04 + 2.2 * lit), alb[2] * (0.04 + 1.1 * lit)];
  // ochre in the light, indigo in the shade
  const amb = (surround ? 0.42 + 0.7 * sky : 0.3 + 0.45 * sky) * 1;
  c = add3(c, [alb[0] * 0.26 + 6, alb[1] * 0.3 + 8, alb[2] * 0.75 + 22], amb);
  // the moon's cool catch on the surround's top bevels
  if (surround && edge < bev && e === 1) c = add3(c, hx('#6a78d0'), 0.4 * (1 - edge / bev));
  // the joints: dark mortar, a little recessed
  if (edge < mortar) c = mul3(c, 0.28 + 0.3 * (edge / mortar));
  return c;
}

/** The ledge's top: big smooth flags, worn, the lamp's contact shadow under its foot. */
function ledgeStone(p: V3): RGB {
  const n: V3 = [0, 0, 1];
  const u = p[0];
  const v = p[1];
  const flag = Math.floor((u + 0.3) / 1.6);
  const fu = (u + 0.3) / 1.6 - flag;
  const joint = Math.min(fu, 1 - fu) * 1.6;
  const id = hash(flag, 3);
  let alb: RGB = lerp3(hx('#8a7860'), hx('#b09a78'), 0.3 * id + 0.7 * fbm(u * 4 + id * 7, v * 4, 3));
  alb = mul3(alb, 0.85 + 0.25 * fbm(u * 20, v * 20, 2));
  const [lit] = flameLight(p, n, true);
  let c: RGB = [alb[0] * (0.05 + 4.3 * lit), alb[1] * (0.05 + 3.2 * lit), alb[2] * (0.05 + 1.7 * lit)];
  c = add3(c, [alb[0] * 0.26 + 6, alb[1] * 0.3 + 8, alb[2] * 0.75 + 22], 0.4);
  // the oil's drips on the stone round the lamp: dark glossy spots
  if (fbm(u * 7 + 2, v * 7, 2) > 0.7 && len2(u, v) < 1.3) c = mul3(lerp3(c, hx('#5a1206'), 0.5), 0.9);
  // contact: the lamp's foot and the chillies sit in it
  const ao = clamp(lampD(p[0], p[1], p[2] + 0.001) / 0.22, 0, 1);
  c = mul3(c, 0.35 + 0.65 * ao);
  if (joint < 0.02) c = mul3(c, 0.35);
  return c;
}

/** The niche and its surround, per pixel: the first surface a view ray meets. */
function nichePx(x: number, y: number, o: Float32Array): void {
  const d = CAM.ray(x, y);
  let tBest = 1e9;
  let kind = 0;
  // the wall's face (y = FACE), outside the opening, above the sill
  if (d[1] > 0) {
    const t = (FACE - EYE[1]) / d[1];
    const px = EYE[0] + d[0] * t;
    const pz = EYE[2] + d[2] * t;
    const inside = Math.abs(px) < NW && pz > 0 && (pz < ZS || pz < archZ(px));
    if (!inside && pz > -SILL_D) {
      tBest = t;
      kind = 1;
    }
    // the sill's front (y = SILL), below the ledge
    const ts = (SILL - EYE[1]) / d[1];
    const sz = EYE[2] + d[2] * ts;
    if (sz < 0 && ts < tBest) {
      tBest = ts;
      kind = 2;
    }
  }
  // the ledge's top (z = 0), from the sill's front back into the niche
  if (d[2] < 0) {
    const t = -EYE[2] / d[2];
    const py = EYE[1] + d[1] * t;
    const px = EYE[0] + d[0] * t;
    const inNiche = Math.abs(px) < NW && py < BACK;
    if (t < tBest && py > SILL && (py < FACE || inNiche)) {
      tBest = t;
      kind = 3;
    }
  }
  // inside the niche: the back wall, the side walls, the vault
  if (kind === 0 || kind === 3) {
    const tb = (BACK - EYE[1]) / d[1];
    let t = tb;
    let k = 4;
    const bx = EYE[0] + d[0] * tb;
    if (Math.abs(bx) > NW) {
      const ts = ((bx > 0 ? NW : -NW) - EYE[0]) / d[0];
      t = ts;
      k = 5;
    }
    const pz = EYE[2] + d[2] * t;
    const px = EYE[0] + d[0] * t;
    if (pz > ZS && pz > archZ(px)) {
      // the vault: the cylinder round the y axis at height ZC, radius VR
      const oz = EYE[2] - ZC;
      const a = d[0] * d[0] + d[2] * d[2];
      const b = EYE[0] * d[0] + oz * d[2];
      const cc = EYE[0] * EYE[0] + oz * oz - VR * VR;
      const tv = (-b + Math.sqrt(Math.max(0, b * b - a * cc))) / a;
      t = tv;
      k = 6;
    }
    if (t < tBest) {
      tBest = t;
      kind = k;
    }
  }
  const p: V3 = [EYE[0] + d[0] * tBest, EYE[1] + d[1] * tBest, EYE[2] + d[2] * tBest];
  let c: RGB;
  if (kind === 1) {
    // the surround: indigo blocks; voussoirs round the arch, radial
    const ring = len2(p[0], p[2] - ZC) - VR;
    if (p[2] > ZS - 0.05 && ring > 0 && ring < 0.42) {
      const a = Math.atan2(p[0], p[2] - ZC);
      const u = a * VR;
      c = stone(p, [0, -1, 0], u, ring, [1, 0, 0], [0, 0, 1], 0.42, 0.46, true);
    } else c = stone(p, [0, -1, 0], p[0], p[2] + 3, [1, 0, 0], [0, 0, 1], 0.56, 1.2, true);
    // the arch's edge: the intrados' lip catching the flames
    const lip = Math.abs(p[0]) > NW + 0.06 ? -1 : p[2] < ZS ? Math.abs(p[0]) - NW : ring;
    if (lip > 0 && lip < 0.06) c = add3(c, hx('#d89040'), 0.35 * (1 - lip / 0.06));
  } else if (kind === 2) {
    // the sill's front: a bullnose under the ledge's edge, its top catching the flames, indigo stone below
    const z = p[2];
    c = stone(p, [0, -1, 0], p[0] * 0.8, z + 5, [1, 0, 0], [0, 0, 1], 0.5, 1.1, true);
    const nose = smooth(-0.09, -0.01, z);
    c = add3(c, hx('#c87a34'), 0.9 * nose * nose * Math.exp(-p[0] * p[0] * 0.25));
    if (z > -0.02) c = add3(c, hx('#ffc070'), 0.5 * Math.exp(-p[0] * p[0] * 0.3));
  } else if (kind === 3) c = ledgeStone(p);
  else if (kind === 4) c = stone(p, [0, -1, 0], p[0], p[2], [1, 0, 0], [0, 0, 1], 0.55, 1.15, false);
  else if (kind === 5) {
    const s = p[0] > 0 ? 1 : -1;
    c = stone(p, [-s, 0, 0], p[1] * s, p[2], [0, s, 0], [0, 0, 1], 0.55, 1.0, false);
  } else {
    // the vault's underside, its courses running back from the arch
    const a = Math.atan2(p[0], p[2] - ZC);
    const nrm: V3 = [-Math.sin(a), 0, -Math.cos(a)];
    c = stone(p, nrm, p[1] + 2, a * VR, [0, 1, 0], [Math.cos(a), 0, -Math.sin(a)], 0.5, 1.0, false);
  }
  put(o, c);
}

// ——— the lamp and the chillies, traced ———

function sample(x: number, y: number): Sample | null {
  const d = CAM.ray(x, y);
  // the nearest bound the ray enters: the lamp's sphere, each chilli's
  let t0 = 99;
  const enter = (c: V3, r: number): void => {
    const ox = EYE[0] - c[0];
    const oy = EYE[1] - c[1];
    const oz = EYE[2] - c[2];
    const b = ox * d[0] + oy * d[1] + oz * d[2];
    const h = b * b - (ox * ox + oy * oy + oz * oz - r * r);
    if (h > 0 && -b + Math.sqrt(h) > 0) t0 = Math.min(t0, Math.max(0, -b - Math.sqrt(h)));
  };
  enter(LAMP_C, LAMP_R);
  const hit: Chilli[] = [];
  for (const ch of CHILLIES) {
    const before = t0;
    enter(ch.c, ch.br);
    if (t0 !== before || hitsSphere(d, ch.c, ch.br)) hit.push(ch);
  }
  if (t0 > 98) return null;
  const lampHit = hitsSphere(d, LAMP_C, LAMP_R);
  const sdf = (p: V3): number => {
    let m = 9;
    if (lampHit) m = lampD(p[0], p[1], p[2]);
    for (const ch of hit) m = Math.min(m, podD(ch, p[0], p[1], p[2]), stemD(ch, p[0], p[1], p[2]));
    return m;
  };
  const t = march(sdf, EYE, d, t0, 16, 0.0008, 140);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
  const n = normalAt(sdf, p, 0.0012);
  if (lampHit) {
    const dc = clayD(p[0], p[1], p[2]);
    const dO = oilD(p[0], p[1], p[2]);
    const dw = wickD(p[0], p[1], p[2]);
    const m = Math.min(dc, dO, dw);
    if (m < 0.004) {
      if (m === dw) return { id: ID_WICK, c: shadeWick(p, n) };
      if (m === dO) return { id: ID_OIL, c: shadeOil(p, d) };
      return { id: ID_CLAY, c: shadeClay(p, n, d) };
    }
  }
  for (let i = 0; i < hit.length; i++) {
    const ch = hit[i];
    const k = CHILLIES.indexOf(ch);
    if (podD(ch, p[0], p[1], p[2]) < 0.004) return { id: ID_POD + k, c: shadePod(ch, p, n, d) };
    if (stemD(ch, p[0], p[1], p[2]) < 0.004) return { id: ID_STEM + k, c: shadeStem(p, n) };
  }
  return { id: ID_CLAY, c: shadeClay(p, n, d) };
}
function hitsSphere(d: V3, c: V3, r: number): boolean {
  const ox = EYE[0] - c[0];
  const oy = EYE[1] - c[1];
  const oz = EYE[2] - c[2];
  const b = ox * d[0] + oy * d[1] + oz * d[2];
  return b * b - (ox * ox + oy * oy + oz * oz - r * r) > 0;
}
function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (lo === 0) return hi === ID_CLAY ? 3.6 : 2.6;
  if (lo === ID_CLAY && hi === ID_OIL) return 2;
  if (lo === ID_CLAY && hi === ID_WICK) return 1.6;
  if (hi >= ID_STEM && hi - ID_STEM === lo - ID_POD) return 1.4;
  return 2.4;
}

// ——— the flames: hard teardrops, white-gold at the core, red-orange at the skin and tip, inked ———

interface FlameS {
  bx: number;
  by: number;
  h: number;
  w: number;
  lean: number;
}
const FLAMES: FlameS[] = WICKS.map((w, i) => {
  const [bx, by] = CAM.proj([w[0], w[1], w[2] - 0.02]);
  const [, ty] = CAM.proj([w[0], w[1], w[2] - 0.02 + FLAME_H]);
  return { bx, by, h: by - ty, w: (by - ty) * 0.22, lean: i ? 0.08 : -0.08 };
});
/** A teardrop's signed distance (px) and how far up it (0 base … 1 tip): a round bulb low down, tapering to a point
 *  that bends with the flame's lean and a little S. */
function tear(f: FlameS, x: number, y: number, scale: number, lift: number): [number, number] {
  const h = f.h * scale;
  const w = f.w * scale;
  const by = f.by - lift * f.h;
  const v = (by - y) / h;
  const xc = f.bx + f.lean * f.h * v * v + 0.035 * f.h * Math.sin(v * 4.2) * v;
  const vb = 0.22;
  const R = w;
  if (v <= vb) {
    const cy = by - vb * h;
    return [len2(x - f.bx - f.lean * f.h * vb * vb, (y - cy) * 1.0) - R, v];
  }
  if (v > 1) return [y < by - h ? by - h - y + Math.abs(x - xc) : 9, v];
  const hw = R * (1 - (v - vb) / (1 - vb)) ** 1.35;
  return [Math.abs(x - xc) - hw, v];
}
function flamesPx(x: number, y: number, o: Float32Array): void {
  for (const f of FLAMES) {
    if (Math.abs(x - f.bx) > f.w * 2 + 14 || y > f.by + 6 || y < f.by - f.h * 1.25) continue;
    const [sd, v] = tear(f, x, y, 1, 0);
    if (sd > 1.4) continue;
    // the skin: red-orange, deepening to red at the tip and at the base by the wick
    let c: RGB = lerp3(hx('#ff7a18'), hx('#e82a10'), smooth(0.45, 0.95, v));
    c = lerp3(c, hx('#c81a08'), smooth(0.12, -0.05, v) * 0.7);
    // the body: gold
    const [s2, v2] = tear(f, x, y, 0.74, 0.03);
    if (s2 < 0.6) c = lerp3(c, lerp3(hx('#ffd448'), hx('#ffaa28'), smooth(0.3, 0.9, v2)), smooth(0.6, -0.6, s2));
    // the core: white-hot
    const [s3] = tear(f, x, y, 0.46, 0.07);
    if (s3 < 0.6) c = lerp3(c, lerp3(hx('#ffffff'), hx('#fff0b0'), smooth(0.1, 0.7, v)), smooth(0.6, -0.8, s3));
    // the ink round it
    const inkA = smooth(-1.6, -0.6, sd);
    c = lerp3(c, hx('#5a0a06'), inkA);
    put(o, mul3(c, 1), smooth(1.4, 0.4, sd));
    return;
  }
}

/** The strings: twine from an iron nail on the back wall down to the hanging chillies' stems. */
function strings(ctx: Ctx): void {
  const [nx, ny] = CAM.proj([-2.08, 1.25, 2.18]);
  ctx.save();
  ctx.lineCap = 'round';
  for (const k of [0, 1, 2]) {
    const ch = CHILLIES[k];
    const [sx, sy] = CAM.proj([ch.p0[0], ch.p0[1], ch.p0[2] + 0.17]);
    for (const [col, w] of [
      [INK, 3],
      ['#c89a5a', 1.4],
    ] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(nx, ny);
      ctx.quadraticCurveTo((nx + sx) / 2 + (sx - nx) * 0.1, (ny + sy) / 2, sx, sy);
      ctx.stroke();
    }
  }
  // the nail's head: iron, a glint of the flame
  ctx.fillStyle = '#2a2224';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(nx, ny, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffb860';
  ctx.beginPath();
  ctx.arc(nx + 1.4, ny + 1.2, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const MID: [number, number] = [(FLAMES[0].bx + FLAMES[1].bx) / 2, FLAMES[0].by - FLAMES[0].h * 0.35];
const L = keyLight({ x: MID[0], y: MID[1], col: '#ffa23a', reach: 300, dark: '#0c0c2a', fill: '#2a3270', hot: '#fff4d8', rimCol: '#ffd090' });

/** The traced box: the lamp and every chilli. */
const TBOX = { x: 0, y: 0, w: W, h: H };

export const CHILIOIL_CARD: CardSceneSpec = {
  id: 'chilioil',
  frame: 'window',
  motion: 'still',
  focus: { x: 290, y: 168, r: 122 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, nichePx);
        L.surround(ctx, 0.3);
        strings(ctx);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        traceSolid(ctx, TBOX, 3, sample, inkW, hex(INK), 120);
        for (const f of FLAMES) glowAt(ctx, f.bx, f.by - f.h * 0.4, f.h * 0.75, '#ff9a30', 0.22, 1.3);
        pixels(ctx, { x: 0, y: 0, w: W, h: H * 0.8 }, flamesPx, 3);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.06, cool: 0.12, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.5),
};

registerCardScene(CHILIOIL_CARD);
