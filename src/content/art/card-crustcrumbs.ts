// Crust Crumbs' card (Common: a still; Common batch 31, the gate's CC3, the magpie). Kills drop crumbs and ten crumbs
// make a Golden Crust, so the picture is the tenth crumb going in: on a bare hawthorn at frosty dawn a magpie has just
// let the tenth crumb fall from its beak into its nest of crumbs, and the heap flares up into one Golden Crust (the
// game's own crust: a golden slice, its fat crust along the top, two pepperoni). No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the Golden Crust itself, glowing white-gold at its
// heart through gold to amber at its edges, the brightest thing in the picture. Its light lands on the crumbs heaped
// round its tip (a hot pool), on the nest's inner rim and the top of its twigs, rims the magpie's white belly and its
// black breast in gold, and catches the near hawthorn branches on their sides towards it. The cool fill is the frosty
// dawn: a brushed pale blue sky, rime on every twig.
//
// Far to near: the dawn sky (brushed blue to a peach band, crisp stratus banks lit pink underneath), the frosted
// fields (a far hedgerow, a crisp band of mist, furrows, a nearer hedge), the crust's rays; then traced pixel by pixel
// with march.ts and inked: the hawthorn's branches (rimed on top, gold on the side towards the crust), the nest (woven
// twigs, rimed), the heap of crumbs, the big crumbs (crusted, broken faces), the Golden Crust and the magpie (black
// with a blue-green sheen, the white belly and shoulder, a long graduated tail); then the haws, the thorns, the rime's
// needles and the sparkles.
//
// Scale: the nest, crust and bird about two thirds of the frame; the crust's middle near the focus.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type Sample, type V3, addV, camera, cross, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type Pt, type RGB, add3, catmull, fbm, hash, hex, lengths, lerp3, mul3, nearest, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#0c0a14';
/** Colours parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);

// ——— the camera (world units: z up, y away from us; the nest's middle at the origin) ———

const CAM = camera({ cx: 250, cy: 216, k: 1125, pitch: (14 * Math.PI) / 180, dist: 9 });
const EYE = CAM.eye;

// ——— the Golden Crust: a slice standing in the heap, tip down, its crust along the top ———

/** Its frame: the apex (in the crumbs), up along the slice, across it and out of its face (towards us). */
const S0: V3 = [0.02, 0.06, 0.06];
const SV = norm([-0.16, 0.2, 0.97]);
const SU = norm(cross(SV, norm([0.24, -1, 0])));
const SW = cross(SU, SV);
/** The slice's top corners' half-width and height, its top arc's centre and radius, its half-thickness. */
const SL = { hw: 0.55, top: 0.85, cy: 0.235, R: 0.825, th: 0.048 };
/** The crust's tube: its radius along the arc, its thickness, its ends' angles. */
const CR = { R: 0.755, r: 0.112, a0: 0.86, a1: Math.PI - 0.86 };
/** The pepperoni on its face: [u, v, r]. */
const PEPS: readonly (readonly [number, number, number])[] = [
  [-0.14, 0.56, 0.09],
  [0.15, 0.38, 0.078],
];
const SIDE_K = 1 / Math.hypot(0.85, 0.55);

function toSlice(p: V3): V3 {
  const q: V3 = [p[0] - S0[0], p[1] - S0[1], p[2] - S0[2]];
  return [dot(q, SU), dot(q, SV), dot(q, SW)];
}

function sliceD(u: number, v: number, w: number): number {
  const ds = (Math.abs(u) * 0.85 - v * 0.55) * SIDE_K;
  const dc = len2(u, v - SL.cy) - SL.R;
  const d2 = Math.max(ds, dc);
  const dw = Math.abs(w) - SL.th;
  return len2(Math.max(d2, 0), Math.max(dw, 0)) + Math.min(Math.max(d2, dw), 0) - 0.014;
}
function crustD(u: number, v: number, w: number): number {
  const a = clamp(Math.atan2(v - SL.cy, u), CR.a0, CR.a1);
  const cx = CR.R * Math.cos(a);
  const cy = SL.cy + CR.R * Math.sin(a);
  // its bake: a few soft lumps along it
  const lump = 0.012 * Math.sin(a * 23 + 1.3) + 0.008 * Math.sin(a * 41);
  return len3(u - cx, (v - cy) * 1.05, w * 0.92) - CR.r - lump;
}
function pepD(u: number, v: number, w: number): number {
  let m = 9;
  for (const [pu, pv, r] of PEPS) m = Math.min(m, Math.max(len2(u - pu, v - pv) - r, Math.abs(w - SL.th - 0.006) - 0.014));
  return m;
}
function goldD(p: V3): number {
  const [u, v, w] = toSlice(p);
  if (v < -0.2 || v > 1.3 || Math.abs(u) > 0.85 || Math.abs(w) > 0.3) return Math.max(-0.2 - v, v - 1.3, Math.abs(u) - 0.85, Math.abs(w) - 0.3, 0.03);
  return Math.min(sliceD(u, v, w), crustD(u, v, w), pepD(u, v, w));
}

/** The crust's light: points through the slice (its heart brightest), its colour. */
const GL: [V3, number][] = [
  [addV(S0, SV, 0.18), 0.8],
  [addV(S0, SV, 0.48), 1.25],
  [addV(addV(S0, SV, 0.82), SU, -0.32), 0.7],
  [addV(addV(S0, SV, 0.82), SU, 0.32), 0.7],
];
/** The crust's light at p through a normal n: [its diffuse light (wrapped by `wrap`), its strength there]. */
function goldLight(p: V3, n: V3, wrap: number): [number, number] {
  let lit = 0;
  let s = 0;
  for (const [q, k] of GL) {
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const dz = q[2] - p[2];
    const l = len3(dx, dy, dz) || 1;
    const a = (k * 0.7) / (1 + 1.3 * l * l);
    s += a;
    lit += a * smooth(-wrap, 1, (n[0] * dx + n[1] * dy + n[2] * dz) / l);
  }
  return [lit, s];
}
const [GX, GY] = CAM.proj(addV(S0, SV, 0.52));

// ——— the nest: a woven rim and bowl in the hawthorn's fork, a heap of crumbs filling it ———

const NR = 0.84;
const NT = 0.17;
function nestD(p: V3): number {
  const r = len2(p[0], p[1]);
  if (r > 1.25 || p[2] > 0.45 || p[2] < -0.7) return Math.max(r - 1.25, p[2] - 0.45, -0.7 - p[2], 0.03);
  const th = Math.atan2(p[1], p[0]);
  const lump = 0.025 * Math.sin(th * 11 + 0.7) + 0.018 * Math.sin(th * 23 + p[2] * 9);
  const rim = len2(r - NR, (p[2] - 0.1) * 1.1) - NT - lump;
  // the bowl: a squashed ellipsoid under the rim, cut off at the rim's middle
  const k0 = len3(p[0] / 1.0, p[1] / 1.0, (p[2] - 0.06) / 0.5);
  const k1 = len3(p[0] / 1.0, p[1] / 1.0, (p[2] - 0.06) / 0.25);
  const bowl = Math.max((k0 * (k0 - 1)) / (k1 || 1), p[2] - 0.08) - lump * 0.6;
  const h = Math.min(rim, bowl);
  return h * 0.8;
}
function heapD(p: V3): number {
  const r = len2(p[0], p[1]);
  if (r > 0.95 || p[2] > 0.4) return Math.max(r - 0.95, p[2] - 0.4, 0.03);
  const base = 0.1 + 0.15 * Math.max(0, 1 - (r * r) / 0.55);
  if (p[2] - base > 0.06) return Math.max(p[2] - base - 0.02, r - 0.86) * 0.7;
  const top = base + 0.025 * (fbm(p[0] * 9, p[1] * 9, 2) - 0.5);
  return Math.max(p[2] - top, r - 0.86, -p[2]) * 0.7;
}

// ——— the big crumbs: a few chunks of crust, rounded boxes turned every way; the tenth falling from the beak ———

interface Crumb {
  c: V3;
  h: V3;
  /** Its frame's axes. */
  ax: [V3, V3, V3];
}
function crumb(c: V3, h: V3, a: number, b: number): Crumb {
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const cb = Math.cos(b);
  const sb = Math.sin(b);
  const e1: V3 = [ca, sa, 0];
  const e2: V3 = [-sa * cb, ca * cb, sb];
  return { c, h, ax: [e1, e2, cross(e1, e2)] };
}
const CRUMBS: Crumb[] = [
  crumb([0.71, -0.16, 0.5], [0.1, 0.08, 0.072], 0.7, 0.5),
  crumb([-0.5, -0.32, 0.25], [0.12, 0.085, 0.07], 0.4, 0.3),
  crumb([0.42, -0.4, 0.26], [0.105, 0.08, 0.065], -0.5, 0.4),
  crumb([-0.2, -0.55, 0.24], [0.09, 0.07, 0.06], 1.1, -0.3),
  crumb([-0.6, 0.18, 0.24], [0.1, 0.075, 0.07], -0.9, 0.2),
  crumb([0.5, 0.22, 0.25], [0.11, 0.08, 0.06], 0.2, -0.4),
  crumb([0.12, -0.62, 0.22], [0.07, 0.06, 0.05], -1.2, 0.6),
  crumb([-0.68, -0.08, 0.24], [0.09, 0.065, 0.06], 0.9, 0.5),
  crumb([0.68, -0.18, 0.24], [0.085, 0.07, 0.055], -0.3, -0.5),
];
function crumbOne(p: V3, k: Crumb): number {
  const q: V3 = [p[0] - k.c[0], p[1] - k.c[1], p[2] - k.c[2]];
  const x = Math.abs(dot(q, k.ax[0])) - k.h[0];
  const y = Math.abs(dot(q, k.ax[1])) - k.h[1];
  const z = Math.abs(dot(q, k.ax[2])) - k.h[2];
  // knocked about: one corner bitten off, the faces a little lumpy
  const bite = len3(dot(q, k.ax[0]) - k.h[0], dot(q, k.ax[1]) - k.h[1], dot(q, k.ax[2]) - k.h[2]) - k.h[0] * 0.9;
  const lump = 0.012 * Math.sin(q[0] * 60 + k.c[0] * 9) * Math.sin(q[1] * 55 + q[2] * 40);
  return Math.max(len3(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - 0.03 + lump, -bite);
}
function crumbsD(p: V3): [number, number] {
  let m = 9;
  let bi = -1;
  for (let i = 0; i < CRUMBS.length; i++) {
    const k = CRUMBS[i];
    const dx = p[0] - k.c[0];
    const dy = p[1] - k.c[1];
    const dz = p[2] - k.c[2];
    const far = len3(dx, dy, dz) - 0.22;
    if (far > 0.05) {
      if (far < m) {
        m = far;
        bi = -1;
      }
      continue;
    }
    const d = crumbOne(p, k);
    if (d < m) {
      m = d;
      bi = i;
    }
  }
  return [m, bi];
}

// ——— the magpie, perched on the nest's rim at the right, facing left over the crust ———

/** Its body's frame: centre, its long axis (tail to chest, up and to the left), across (y), its belly side. */
const MB: V3 = [1.3, 0.04, 0.44];
const MA = norm([-0.55, -0.05, 0.84]);
const MY = norm(cross(MA, [1, 0, 0.6]));
const MZ = cross(MA, MY);
const HEAD: V3 = [1.04, -0.06, 0.88];
const BEAK_TIP: V3 = [0.73, -0.1, 0.76];
/** The wing folded along its side (towards us): centre, long axis (back towards the tail), across. */
const WC: V3 = [1.5, -0.15, 0.5];
const WA = norm([0.72, 0.05, -0.62]);
const WN = norm([0.08, -1, 0.1]);
const WB = cross(WN, WA);
/** The tail: from its root under the wing to its tip, its half-width, thickness. */
const T0: V3 = [1.55, 0.06, 0.2];
const T1: V3 = [2.42, 0.02, -0.28];
const TAX = norm([T1[0] - T0[0], T1[1] - T0[1], T1[2] - T0[2]]);
const TLEN = len3(T1[0] - T0[0], T1[1] - T0[1], T1[2] - T0[2]);
const TN = norm(cross(TAX, [0, 0, 1]));
const TB = cross(TN, TAX);

function ellip(p: V3, c: V3, a: V3, b: V3, n: V3, r: V3): number {
  const q: V3 = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
  const x = dot(q, a);
  const y = dot(q, b);
  const z = dot(q, n);
  const k0 = len3(x / r[0], y / r[1], z / r[2]);
  const k1 = len3(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2]));
  return (k0 * (k0 - 1)) / (k1 || 1);
}
function smin(a: number, b: number, k: number): number {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return b + (a - b) * h - k * h * (1 - h);
}
/** A cone with round ends from a (radius ra) to b (radius rb). */
function roundCone(p: V3, a: V3, b: V3, ra: number, rb: number): number {
  const bx = b[0] - a[0];
  const by = b[1] - a[1];
  const bz = b[2] - a[2];
  const l2 = bx * bx + by * by + bz * bz;
  const t = clamp(((p[0] - a[0]) * bx + (p[1] - a[1]) * by + (p[2] - a[2]) * bz) / l2, 0, 1);
  return len3(p[0] - a[0] - bx * t, p[1] - a[1] - by * t, p[2] - a[2] - bz * t) - (ra + (rb - ra) * t);
}

const birdBody = (p: V3): number => smin(ellip(p, MB, MA, MY, MZ, [0.38, 0.23, 0.25]), len3(p[0] - HEAD[0], p[1] - HEAD[1], p[2] - HEAD[2]) - 0.175, 0.14);
const birdBeak = (p: V3): number => roundCone(p, [HEAD[0] - 0.1, HEAD[1] - 0.02, HEAD[2] - 0.04], BEAK_TIP, 0.06, 0.008);
const birdWing = (p: V3): number => ellip(p, WC, WA, WB, WN, [0.36, 0.14, 0.06]);
function birdTail(p: V3): number {
  const q: V3 = [p[0] - T0[0], p[1] - T0[1], p[2] - T0[2]];
  const s = dot(q, TAX);
  const b = dot(q, TB);
  const n = dot(q, TN);
  const f = clamp(s / TLEN, 0, 1);
  const hw = 0.075 + 0.05 * f;
  const ds = Math.max(-s, s - TLEN + hw * 0.6 * clamp(b / hw, -1, 1) ** 2);
  const db = Math.abs(b) - hw;
  const dn = Math.abs(n) - 0.022 * (1 - 0.5 * f);
  return len3(Math.max(ds, 0), Math.max(db, 0), Math.max(dn, 0)) + Math.min(Math.max(ds, db, dn), 0) - 0.008;
}
const birdLegs = (p: V3): number => Math.min(roundCone(p, [1.24, -0.04, 0.2], [1.2, -0.06, 0.18 - 0.17], 0.025, 0.018), roundCone(p, [1.36, 0.06, 0.2], [1.32, 0.05, 0.0], 0.025, 0.018));

// ——— the scene and its parts ———

const ID_GOLD = 1;
const ID_PEP = 2;
const ID_HEAD = 3;
const ID_WING = 4;
const ID_TAIL = 5;
const ID_BEAK = 6;
const ID_LEGS = 7;
const ID_NEST = 8;
const ID_HEAP = 9;
const ID_CRUMB = 10;
const ID_FALL = 11;
const ID_BRANCH = 20;

/** The parts in groups, each traced on its own inside its bounding sphere ([centre, radius]). */
const crumbsFrom1 = (p: V3): number => {
  let m = 9;
  for (let i = 1; i < CRUMBS.length; i++) {
    const k = CRUMBS[i];
    const far = len3(p[0] - k.c[0], p[1] - k.c[1], p[2] - k.c[2]) - 0.22;
    m = Math.min(m, far > 0.05 ? far : crumbOne(p, k));
  }
  return m;
};
const birdD = (p: V3): number => Math.min(birdBody(p), birdBeak(p), birdWing(p), birdLegs(p));
const GROUPS: { s: [V3, number]; d: (p: V3) => number; cyl?: boolean }[] = [
  { s: [addV(S0, SV, 0.56), 0.8], d: goldD },
  { s: [[0, 0, -0.1], 1.4], d: (p) => Math.min(nestD(p), heapD(p), crumbsFrom1(p)), cyl: true },
  { s: [[1.22, 0, 0.5], 0.76], d: birdD },
  { s: [[1.985, 0.04, -0.04], 0.66], d: birdTail },
  { s: [CRUMBS[0].c, 0.19], d: (p) => crumbOne(p, CRUMBS[0]) },
];
/** Everything: for the normals and the parts' ids at a hit. */
function sdf(p: V3): number {
  return Math.min(goldD(p), nestD(p), heapD(p), crumbsD(p)[0], birdD(p), birdTail(p));
}

function idAt(p: V3): number {
  const parts: [number, number][] = [
    [goldD(p), ID_GOLD],
    [nestD(p), ID_NEST],
    [heapD(p), ID_HEAP],
    [birdBody(p), ID_HEAD],
    [birdWing(p), ID_WING],
    [birdTail(p), ID_TAIL],
    [birdBeak(p), ID_BEAK],
    [birdLegs(p), ID_LEGS],
  ];
  const [cd, ci] = crumbsD(p);
  parts.push([cd, ci === 0 ? ID_FALL : ID_CRUMB]);
  let best = parts[0];
  for (const q of parts) if (q[0] < best[0]) best = q;
  if (best[1] === ID_GOLD) {
    const [u, v, w] = toSlice(p);
    if (pepD(u, v, w) < Math.min(sliceD(u, v, w), crustD(u, v, w)) + 0.004) return ID_PEP;
  }
  return best[1];
}

const inBox = (b: [number, number, number, number], x: number, y: number): boolean => x > b[0] && x < b[2] && y > b[1] && y < b[3];
/** A view ray's entry and exit through the nest's upright cylinder (radius 1.06, z −0.5…0.36). */
function hitNest(d: V3): [number, number] {
  const a = d[0] * d[0] + d[1] * d[1];
  const b = EYE[0] * d[0] + EYE[1] * d[1];
  const q = EYE[0] * EYE[0] + EYE[1] * EYE[1] - 1.06 * 1.06;
  const h = b * b - a * q;
  if (h < 0) return [-1, -1];
  const sq = Math.sqrt(h);
  let t0 = (-b - sq) / a;
  let t1 = (-b + sq) / a;
  const za = (-0.5 - EYE[2]) / d[2];
  const zb = (0.36 - EYE[2]) / d[2];
  t0 = Math.max(t0, Math.min(za, zb));
  t1 = Math.min(t1, Math.max(za, zb));
  return t1 > t0 ? [t0, t1] : [-1, -1];
}
/** A view ray's entry and exit through a sphere ([−1, −1] if it misses). */
function hitSphere(sp: [V3, number], d: V3): [number, number] {
  const [c, r] = sp;
  const ox = EYE[0] - c[0];
  const oy = EYE[1] - c[1];
  const oz = EYE[2] - c[2];
  const b = ox * d[0] + oy * d[1] + oz * d[2];
  const q = ox * ox + oy * oy + oz * oz - r * r;
  const h = b * b - q;
  if (h < 0) return [-1, -1];
  const sq = Math.sqrt(h);
  return [-b - sq, -b + sq];
}

// ——— shading ———

/** The dawn's cool fill: the sky from above and in front. */
const SKY = norm([-0.3, -0.5, 0.8]);
/** The dawn's faint rose rim from behind at the right. */
const DAWN = norm([0.6, 0.7, 0.3]);
const GOLD = hex('#ffb83a');

/** A surface lit: the sky's cool fill (`fill`), the crust's gold (its diffuse, wrapped by `wrap`), the gold rim on edges
 *  turned to it, the dawn's rose on the far edges. */
function light(alb: RGB, p: V3, n: V3, d: V3, o: { fill?: number; gold?: number; wrap?: number; rim?: number } = {}): RGB {
  const [lit, s] = goldLight(p, n, o.wrap ?? 0.3);
  const f = 0.5 + 0.5 * dot(n, SKY);
  const fk = o.fill ?? 1;
  const g = (o.gold ?? 1) * lit * 2.2;
  let c: RGB = [alb[0] * (0.2 + 0.36 * f * fk + g * (GOLD[0] / 255)), alb[1] * (0.23 + 0.42 * f * fk + g * (GOLD[1] / 255)), alb[2] * (0.32 + 0.55 * f * fk + g * 0.7 * (GOLD[2] / 255))];
  const nv = Math.max(0, -dot(n, d));
  // the gold rim: where an edge turns away from us towards the crust
  c = add3(c, hx('#ffc860'), (o.rim ?? 1) * 1.6 * s * (1 - nv) ** 2 * smooth(0.1, 0.8, lit / (s || 1)));
  c = add3(c, hx('#c89ab8'), 0.25 * (1 - nv) ** 3 * smooth(0, 0.7, dot(n, DAWN)));
  return c;
}

/** The Golden Crust: glowing from within, white-gold at its heart through gold to amber at its edges; its face a
 *  crumb of fine pores, its crust toasted with blisters and a hard glint from the sky; the pepperoni deep red. */
function shadeGold(p: V3, n: V3, d: V3, id: number): RGB {
  const [u, v, w] = toSlice(p);
  const nv = Math.max(0, -dot(n, d));
  const r = reflect(d, n);
  if (id === ID_PEP) {
    let pu = 0;
    let pv = 0;
    let pr = 1;
    for (const [a, b, rr] of PEPS) if (len2(u - a, v - b) < rr + 0.02) [pu, pv, pr] = [a, b, rr];
    const dd = len2(u - pu, v - pv) / pr;
    // flat, cured: a speckled red, its rim curled up a little darker
    let c: RGB = lerp3(hx('#b8260e'), hx('#d84a1e'), fbm(u * 30, v * 30, 2));
    if (fbm(u * 60 + 3, v * 60, 1) > 0.66) c = hx('#f08a5a');
    if (fbm(u * 50, v * 50 + 7, 1) > 0.7) c = hx('#7a1006');
    if (dd > 0.82) c = hx('#6a0e06');
    // the slice's glow round its rim, a glint
    c = add3(c, hx('#ffb040'), 0.7 * smooth(0.7, 1, dd));
    c = add3(c, hx('#fff4e0'), 1.5 * smooth(0.9, 0.97, dot(r, SKY)));
    c = add3(c, hx('#ffe0a0'), 0.9 * smooth(0.045, 0.02, len2(u - pu + pr * 0.4, v - pv - pr * 0.45)));
    return c;
  }
  const inCrust = crustD(u, v, w) < sliceD(u, v, w);
  // the heat: hottest in the middle of the slice, falling off to its edges and along the crust
  const heart = smooth(0.58, 0.0, len2(u * 1.1, (v - 0.48) * 0.95));
  const edge = smooth(0.25, 0.6, len2(u * 1.1, (v - 0.48) * 0.95));
  let c: RGB;
  if (inCrust) {
    const a = Math.atan2(v - SL.cy, u);
    const ph = Math.atan2(w, len2(u, v - SL.cy) - CR.R);
    let alb = lerp3(hx('#f0a028'), hx('#ffd060'), fbm(a * 14, ph * 3, 2));
    // the bake's blisters: toasted rings with pale middles
    const gx = Math.floor(a * 18);
    const gy = Math.floor(ph * 3 + 3);
    const bd = len2(a * 18 - gx - 0.5, (ph * 3 + 3 - gy - 0.5) * 0.8);
    if (hash(gx, gy + 3) > 0.45 && bd < 0.36) alb = bd > 0.24 ? hx('#a8501a') : lerp3(alb, hx('#fff0b0'), 0.5);
    if (fbm(a * 30 + 4, ph * 5, 2) > 0.7) alb = lerp3(alb, hx('#c06a20'), 0.7);
    // modelled round its tube: its top towards the sky lit gold, its underside over the slice a toasted brown
    const form = 0.5 + 0.5 * dot(n, SV);
    c = mul3(alb, 0.6 + 0.55 * form + 0.3 * nv + 0.3 * heart);
    c = lerp3(c, hx('#7a320a'), 0.6 * smooth(0.45, 0.05, form));
    // its edges turned away go a deeper amber
    c = lerp3(c, hx('#a04a0c'), 0.5 * (1 - nv) ** 2);
  } else {
    const face = Math.abs(dot(n, SW));
    // the crumb: pores on a jittered grid, each a dark pit with a bright lower lip
    const px = u * 17;
    const py = v * 17;
    const gx = Math.floor(px);
    const gy = Math.floor(py);
    let pit = 0;
    for (let j = -1; j <= 1 && !pit; j++) {
      for (let i = -1; i <= 1; i++) {
        const cx = gx + i + 0.5 + 0.4 * (hash(gx + i, gy + j) - 0.5);
        const cy = gy + j + 0.5 + 0.4 * (hash(gy + j + 5, gx + i) - 0.5);
        const rr = 0.18 + 0.2 * hash(gx + i + 7, gy + j);
        const dd = len2(px - cx, (py - cy) * 1.2);
        if (dd < rr) {
          pit = py < cy ? 1 : 2;
          break;
        }
      }
    }
    let alb = lerp3(hx('#ffb030'), hx('#ffd868'), fbm(u * 6 + 2, v * 6, 2));
    alb = lerp3(alb, hx('#e07a14'), 0.55 * edge);
    // a toasted band round its cut edges, deep orange-brown
    const din = -Math.max((Math.abs(u) * 0.85 - v * 0.55) * SIDE_K, len2(u, v - SL.cy) - SL.R);
    alb = lerp3(alb, hx('#a8480a'), 0.75 * smooth(0.09, 0.0, din));
    if (pit === 1) alb = lerp3(hx('#c26a14'), hx('#8a3a08'), edge);
    if (pit === 2) alb = hx('#fff2c0');
    c = mul3(alb, 0.95 + 0.25 * nv);
    // the heart: white-gold, running hot
    c = add3(c, hx('#fff6d8'), 1.9 * heart * heart * face);
    // the side walls: a deeper amber band
    c = lerp3(c, hx('#a85408'), 0.7 * (1 - face));
  }
  // a hard glint from the dawn sky on its turned edges and the crust's top
  c = add3(c, hx('#fffaf0'), 1.4 * smooth(0.88, 0.96, dot(r, SKY)) * (inCrust ? 1 : 0.5));
  // the cool sky on its far edges, so the gold keeps its form
  c = add3(c, hx('#6a7ab8'), 0.4 * (1 - nv) ** 3 * smooth(-0.2, 0.6, dot(n, SKY)));
  return c;
}

/** The nest's twig layers: [slant, row height, the share of places with a twig]. */
const TWIGS: readonly (readonly [number, number, number])[] = [
  [0.05, 0.06, 1],
  [-0.55, 0.055, 0.55],
  [0.6, 0.05, 0.45],
];
/** The nest: woven twigs, grey-brown, each rounded across with a dark crevice either side, crossing twigs over them;
 *  rime on the tops away from the crust; the crust's gold on its inner rim and the tops of the twigs. */
function shadeNest(p: V3, n: V3, d: V3): RGB {
  const r = len2(p[0], p[1]);
  const th = Math.atan2(p[1], p[0]);
  const ph = Math.atan2(p[2] - 0.1, r - NR);
  const s = th * NR;
  const y = ph * 0.2 + p[2] * 0.6;
  // three layers of straight twigs at their own slants, the top one showing where it has a twig: each twig a short
  // straight piece, tapered at its ends, so the lower layers show between them
  let across = 2;
  let tone = 0;
  let key = 0;
  for (let k = TWIGS.length - 1; k >= 0; k--) {
    const [m, h, p0] = TWIGS[k];
    const yk = (y - m * s) / h;
    const row = Math.floor(yk);
    const ss = s * 1.5 + hash(row, k + 1) * 9;
    const seg = Math.floor(ss);
    if (k > 0 && hash(seg, row + 31 * k) > p0) continue;
    const t = ss - seg;
    const wdt = k > 0 ? smooth(0, 0.12, t) * smooth(1, 0.88, t) : 1;
    const a = ((yk - row) - 0.5) * 2;
    if (Math.abs(a) > wdt * 0.95 && k > 0) continue;
    across = a / Math.max(wdt, 0.3);
    tone = hash(seg + 7 * k, row);
    key = row * 13 + k;
    break;
  }
  let alb: RGB = lerp3(hx('#4a3628'), hx('#b0927a'), 0.3 + 0.6 * tone + 0.1 * fbm(s * 12, y * 12, 1));
  if (tone > 0.82) alb = lerp3(alb, hx('#6a6a52'), 0.55);
  if (tone < 0.12) alb = lerp3(alb, hx('#2a201c'), 0.5);
  // each twig rounded: dark at its edges, a crevice between
  alb = mul3(alb, 1 - 0.55 * Math.min(1, across * across));
  if (Math.abs(across) > 0.86) alb = hx('#140e0c');
  // bark nicks along it
  if (hash(Math.floor(s * 40), key) > 0.94) alb = mul3(alb, 0.55);
  let c = light(alb, p, n, d, { wrap: 0.15, rim: 0.6 });
  // the rime: crisp white crystals on the tops of the twigs turned up to the sky
  const up = n[2];
  const rime = fbm(s * 26, y * 26, 2);
  if (up > 0.45 && Math.abs(across) < 0.6 && rime > 0.62 - 0.2 * up) c = lerp3(c, rime > 0.74 ? hx('#f4f8ff') : hx('#b8c8e0'), 0.75);
  // the frosty air's bounce under the bowl, so it never sinks to black
  c = add3(c, hx('#4a5a7a'), 0.5 * smooth(0.1, -0.8, n[2]));
  // the crust's light on the rim's inner lip and top, hot gold
  const [lit] = goldLight(p, n, 0);
  c = add3(c, hx('#ffb040'), 0.9 * lit * smooth(-0.2, 0.8, n[2]));
  return c;
}

/** The heap: crumbs packed round the crust's tip, golden-brown, each a lit fleck, flaring hot where the crust's light is
 *  strongest. */
function shadeHeap(p: V3, n: V3, d: V3): RGB {
  const gx = Math.floor(p[0] * 30);
  const gy = Math.floor(p[1] * 30);
  const fx = p[0] * 30 - gx - 0.5;
  const fy = p[1] * 30 - gy - 0.5;
  const h = hash(gx, gy);
  let alb: RGB = lerp3(hx('#9a5418'), hx('#e8b060'), h);
  if (h > 0.75) alb = hx('#f8d890');
  // each crumb's lit upper left and dark crevice round it
  const e = Math.max(Math.abs(fx), Math.abs(fy));
  alb = mul3(alb, 1.15 - 0.6 * smooth(0.3, 0.5, e) - 0.25 * (fx + fy));
  let c = light(alb, p, n, d, { wrap: 0.5, gold: 1.3 });
  // the flare: the heap round the tip burning gold
  const dt = len3(p[0] - S0[0], p[1] - S0[1], p[2] - S0[2]);
  c = add3(c, hx('#ffb040'), 0.75 * smooth(0.6, 0.08, dt) * (0.5 + h));
  return c;
}

/** A big crumb: a chunk of crust, its top toasted brown, its broken faces the pale crumb with pores; the ones nearest
 *  the crust turning gold. */
function shadeCrumb(p: V3, n: V3, d: V3, i: number): RGB {
  const k = CRUMBS[i];
  const q: V3 = [p[0] - k.c[0], p[1] - k.c[1], p[2] - k.c[2]];
  const top = dot(n, k.ax[2]);
  let alb: RGB;
  if (top > 0.55) {
    alb = lerp3(hx('#8a4012'), hx('#c8762a'), fbm(q[0] * 30 + i, q[1] * 30, 2));
    if (fbm(q[0] * 50, q[1] * 50 + i, 1) > 0.68) alb = hx('#5a240a');
  } else {
    alb = lerp3(hx('#e0b878'), hx('#f8e0a8'), fbm(q[0] * 40, q[2] * 40 + i, 2));
    const pore = fbm(q[0] * 90 + i * 3, (q[1] + q[2]) * 90, 1);
    if (pore > 0.66) alb = hx('#9a6a30');
  }
  let c = light(alb, p, n, d, { wrap: 0.35 });
  // turning gold: the nearer the crust, the hotter
  const dt = len3(p[0] - GL[1][0][0], p[1] - GL[1][0][1], p[2] - GL[1][0][2]);
  const flare = i === 0 ? 0.7 : smooth(0.9, 0.4, dt);
  c = lerp3(c, add3(mul3(hx('#ffb040'), 1.05), hx('#fff2c0'), 0.4 * Math.max(0, -dot(n, d))), flare * 0.5);
  c = add3(c, hx('#fffaf0'), 1.2 * smooth(0.9, 0.97, dot(reflect(d, n), SKY)));
  return c;
}

/** The magpie: black with a blue-green sheen on the wing and the tail, the white belly and shoulder; crisp feather
 *  groups; gold where it faces the crust, the dawn's cool on its back. */
function shadeBird(p: V3, n: V3, d: V3, id: number): RGB {
  const r = reflect(d, n);
  const nv = Math.max(0, -dot(n, d));
  if (id === ID_BEAK || id === ID_LEGS) {
    const alb = id === ID_BEAK ? hx('#2a2830') : hx('#22222a');
    let c = light(alb, p, n, d, { gold: 1.2 });
    c = add3(c, hx('#e8f0ff'), 1.2 * smooth(0.9, 0.97, dot(r, SKY)));
    return c;
  }
  let white = false;
  let sheen = 0;
  let alb: RGB = hx('#16161e');
  if (id === ID_HEAD) {
    const q: V3 = [p[0] - MB[0], p[1] - MB[1], p[2] - MB[2]];
    const l = dot(q, MA);
    const fr = dot(q, MZ);
    // the white belly: below the breast, on the front of the body; its upper edge scalloped
    const edge = 0.04 + 0.025 * Math.sin(dot(q, MY) * 40 + dot(q, MZ) * 30);
    white = l < edge && fr > -0.2;
    // the head: its eye (a dark bead with a glint), a faint purple sheen on the crown
    const he = len3(p[0] - 0.96, p[1] + 0.205, p[2] - 0.92);
    if (he < 0.035) {
      let c: RGB = he < 0.028 ? hx('#060608') : hx('#3a3440');
      if (len3(p[0] - 0.955, p[1] + 0.215, p[2] - 0.93) < 0.011) c = hx('#ffffff');
      return add3(c, hx('#ffb040'), 0.3 * goldLight(p, n, 0.3)[0]);
    }
    sheen = 0.35;
  } else if (id === ID_WING) {
    const q: V3 = [p[0] - WC[0], p[1] - WC[1], p[2] - WC[2]];
    const a = dot(q, WA) / 0.4;
    const b = dot(q, WB) / 0.17;
    // the white shoulder: a long patch along its top; the primaries' white inner webs at its back end
    white = b > 0.28 - 0.25 * a && a < 0.4;
    if (a > 0.35 && b < 0.1) {
      const prim = (a * 9 + b * 3) % 1;
      white = prim < 0.35 && a < 0.8;
    }
    sheen = white ? 0 : 1;
    // feather groups: the coverts as rows of rounded scallops, the flight feathers as long blades
    if (!white) {
      if (a < 0.3) {
        const sx = a * 7;
        const sy = b * 5 + 0.5 * Math.floor(sx);
        const fx = sx - Math.floor(sx);
        const fy = sy - Math.floor(sy);
        if (fx > 0.82 || len2(fx - 0.5, (fy - 0.5) * 1.4) > 0.62) alb = hx('#08080c');
      } else if (((a * 9 + b * 3) % 1) > 0.88) alb = hx('#05050a');
    }
  } else {
    // the tail: long graduated feathers, a shaft down each, a bronze-green sheen
    const q: V3 = [p[0] - T0[0], p[1] - T0[1], p[2] - T0[2]];
    const b = dot(q, TB);
    const s = dot(q, TAX) / TLEN;
    const fe = (b / (0.075 + 0.05 * s)) * 2.5 + 2.5;
    const ff = fe - Math.floor(fe);
    if (ff < 0.08 || ff > 0.94) alb = hx('#050508');
    else if (Math.abs(ff - 0.5) < 0.04) alb = hx('#2a2a34');
    sheen = 1.25;
  }
  if (white) {
    alb = lerp3(hx('#d8dce8'), hx('#f4f4f8'), fbm(p[0] * 30, p[2] * 30, 2));
    // the soft feather edges in the white
    if (fbm(p[0] * 60, p[2] * 60 + p[1] * 20, 1) > 0.72) alb = mul3(alb, 0.86);
  } else if (id === ID_HEAD) {
    // the black's feather texture: fine crisp scallops
    const sx = p[0] * 34 + p[1] * 10;
    const sy = p[2] * 34;
    const fx = sx - Math.floor(sx);
    const fy = sy + 0.5 * Math.floor(sx) - Math.floor(sy + 0.5 * Math.floor(sx));
    if (len2(fx - 0.5, fy - 0.3) > 0.55 && fy > 0.5) alb = hx('#2a2a38');
  }
  let c = light(alb, p, n, d, { gold: white ? 1.1 : 1.6, wrap: 0.25 });
  if (sheen > 0) {
    // the iridescence: blue on the wing, green into bronze-purple along the tail, shifting with the view
    const t = 0.5 + 0.5 * dot(r, norm([0.4, -0.2, 0.9]));
    const iri = id === ID_TAIL ? lerp3(hx('#1a9a6a'), hx('#7a3aa8'), smooth(0.3, 0.9, t)) : lerp3(hx('#1a4ac8'), hx('#18a8a0'), t);
    c = add3(c, iri, sheen * 1.15 * smooth(0.3, 0.95, dot(r, SKY)) + sheen * 0.22);
    c = add3(c, hx('#e8f4ff'), sheen * 0.9 * smooth(0.93, 0.985, dot(r, SKY)));
  } else if (!white) c = add3(c, hx('#dce8ff'), 0.7 * smooth(0.92, 0.98, dot(r, SKY)));
  // the crust's gold landing on the side turned to it (its belly and breast), past the falloff: it's the one light
  const gd = norm([GL[1][0][0] - p[0], GL[1][0][1] - p[1], GL[1][0][2] - p[2]]);
  const face = Math.max(0, dot(n, gd));
  c = add3(c, white ? hx('#ffb850') : hx('#c87a28'), (white ? 0.75 : 0.45) * face * face);
  c = add3(c, hx('#ffd890'), 2.2 * (1 - nv) ** 2 * smooth(0, 0.6, dot(n, gd)));
  // the dawn's cool on its back and crown, away from the crust
  c = add3(c, hx('#5a6a98'), (white ? 0.5 : 0.25) * smooth(0, 0.8, dot(n, DAWN)) * (1 - 0.5 * nv));
  return c;
}

// ——— the hawthorn: branches on the card, a radius along each ———

interface Branch {
  p: Pt[];
  s: number[];
  r0: number;
  r1: number;
  front: boolean;
  box: [number, number, number, number];
}
function branch(pts: Pt[], r0: number, r1: number, front: boolean): Branch {
  const p = catmull(pts, 6);
  const s = lengths(p);
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1e9;
  let y1 = -1e9;
  for (const [x, y] of p) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return { p, s, r0, r1, front, box: [x0 - r0 - 2, y0 - r0 - 2, x1 + r0 + 2, y1 + r0 + 2] };
}
const BRANCHES: Branch[] = [
  // the fork under the nest (behind it)
  branch([[196, 312], [206, 286], [222, 262], [236, 246]], 15, 10, false),
  branch([[350, 312], [334, 288], [312, 266], [292, 250]], 14, 9, false),
  branch([[-8, 178], [50, 188], [104, 206], [150, 230]], 10, 7, false),
  branch([[568, 196], [520, 214], [470, 236], [420, 244]], 9, 6, false),
  // the near branches
  branch([[-10, 286], [52, 266], [112, 252], [160, 234], [190, 214]], 13, 5, true),
  branch([[78, 258], [70, 232], [82, 206], [100, 190]], 6, 3, true),
  branch([[-10, 60], [56, 72], [122, 66], [168, 46], [196, 24]], 10, 4, true),
  branch([[58, 72], [80, 40], [94, 10], [100, -8]], 6, 3, true),
  branch([[570, 98], [512, 84], [462, 62], [430, 42], [414, 22]], 10, 4, true),
  branch([[500, 82], [520, 52], [516, 20]], 5, 2.5, true),
  branch([[570, 270], [520, 280], [478, 292], [450, 306]], 11, 7, true),
  // the magpie's perch, off the nest's right side
  branch([[574, 240], [520, 230], [468, 222], [412, 219], [366, 224]], 11, 6, true),
];

/** A branch's bark: grey-brown with crisp fissures, lichen; rounded across, the rime white along its top, gold on the
 *  side towards the crust and rimmed there; the far branches cooler and dimmer. */
function shadeBranch(b: Branch, s: number, a: number, tx: number, ty: number, x: number, y: number): RGB {
  const nz = Math.sqrt(Math.max(0, 1 - a * a));
  const nx = -ty * a;
  const ny = tx * a;
  const ang = Math.asin(clamp(a, -1, 1));
  const ridge = fbm(ang * 4, s * 0.12, 2);
  let alb: RGB = lerp3(hx('#3a3038'), hx('#7a6a64'), ridge);
  if (Math.abs(Math.sin(ang * 5 + 2 * fbm(s * 0.05, ang, 2))) > 0.9) alb = hx('#1a1218');
  if (fbm(ang * 3 + 7, s * 0.08, 2) > 0.7) alb = lerp3(alb, hx('#8a9a88'), 0.5);
  const fx = GX - x;
  const fy = GY - y;
  const fd = Math.hypot(fx, fy) || 1;
  const facing = (nx * fx + ny * fy) / fd;
  const fall = 1 / (1 + (fd / 170) ** 2);
  let c: RGB = [alb[0] * (0.42 + 0.4 * nz), alb[1] * (0.46 + 0.42 * nz), alb[2] * (0.56 + 0.5 * nz)];
  // the crust's gold on the side towards it, and its rim
  c = add3(c, GOLD, 1.3 * fall * smooth(-0.2, 0.8, facing) * (0.4 + 0.6 * ridge));
  c = add3(c, hx('#fff0c0'), 1.5 * fall * smooth(0.45, 0.9, facing) * (1 - nz * 0.8));
  // the rime along its top: crisp white, ragged at its edge
  const up = -ny;
  const rime = up - 0.25 * (fbm(s * 0.5, 3, 2) - 0.5) + 0.12 * (hash(Math.floor(s * 1.5), 1) - 0.5);
  if (rime > 0.35) c = lerp3(c, rime > 0.6 ? hx('#f2f6ff') : hx('#b4c4dc'), 0.85);
  if (!b.front) c = lerp3(mul3(c, 0.78), hx('#5a6a88'), 0.22);
  return c;
}

// ——— tracing ———

function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (lo === 0) return hi === ID_GOLD || hi === ID_PEP ? 4 : hi >= ID_BRANCH ? 2.4 : 3;
  if (lo === ID_GOLD && hi === ID_PEP) return 1.8;
  if (lo <= ID_PEP) return 3.2;
  if (lo >= ID_HEAD && hi <= ID_LEGS) return 1.6;
  if (lo === ID_NEST && hi === ID_HEAP) return 2;
  if (hi >= ID_BRANCH && lo >= ID_BRANCH) return 2;
  return 2.4;
}

function paintSolids(ctx: Ctx): void {
  const branchAt = (x: number, y: number, front: boolean): Sample | null => {
    for (let i = 0; i < BRANCHES.length; i++) {
      const b = BRANCHES[i];
      if (b.front !== front || !inBox(b.box, x, y)) continue;
      const [s, a, tx, ty] = nearest(b.p, b.s, x, y);
      const L = b.s[b.s.length - 1];
      const rr = b.r0 + (b.r1 - b.r0) * (s / L);
      if (Math.abs(a) < rr && s > 0.3 && s < L - 0.3) return { id: ID_BRANCH + i, c: shadeBranch(b, s, a / rr, tx, ty, x, y) };
    }
    return null;
  };
  const sample = (x: number, y: number): Sample | null => {
    const near = branchAt(x, y, true);
    if (near) return near;
    const d = CAM.ray(x, y);
    let best = 1e9;
    for (const g of GROUPS) {
      const [t0, t1] = g.cyl ? hitNest(d) : hitSphere(g.s, d);
      if (t1 <= 0 || t0 > best) continue;
      const t = march(g.d, EYE, d, t0, Math.min(t1, best), 0.0012, 120);
      if (t > 0 && t < best) best = t;
    }
    if (best < 1e9) {
      const p = addV(EYE, d, best);
      const id = idAt(p);
      const n = normalAt(sdf, p, 0.0015);
      if (id === ID_GOLD || id === ID_PEP) return { id, c: shadeGold(p, n, d, id) };
      if (id === ID_NEST) return { id, c: shadeNest(p, n, d) };
      if (id === ID_HEAP) return { id, c: shadeHeap(p, n, d) };
      if (id === ID_CRUMB || id === ID_FALL) return { id, c: shadeCrumb(p, n, d, crumbsD(p)[1]) };
      return { id, c: shadeBird(p, n, d, id) };
    }
    return branchAt(x, y, false);
  };
  traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 3, sample, inkW, hex(INK), 150);
}

// ——— the dawn behind ———

const HORIZON = 206;
/** The sky's brush strokes: [cos, sin of their slant, their width, their strength]. */
const STROKES: readonly (readonly [number, number, number, number])[] = [
  [Math.cos(-0.2), Math.sin(-0.2), 11, 0.8],
  [Math.cos(0.12), Math.sin(0.12), 17, 0.6],
];

/** The cirrus wisps: [x where it starts, y there, length, slope, thickness]; long, crisp, rising to the right. */
const WISPS: readonly (readonly [number, number, number, number, number])[] = [
  [-20, 70, 330, -0.16, 9],
  [250, 40, 340, -0.1, 7],
  [330, 150, 260, -0.12, 6],
  [-10, 150, 220, -0.08, 5],
];
/** A hedge's twig lines in a cell: the distance to the cell's twig (a short straight piece at its own angle). */
function twigLine(x: number, y: number, cs: number): number {
  const gx = Math.floor(x / cs);
  const gy = Math.floor(y / cs);
  let best = 9;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      if (hash(gx + i + 2, gy + j + 9) < 0.4) continue;
      const cx = (gx + i + hash(gx + i, gy + j)) * cs;
      const cy = (gy + j + hash(gy + j + 3, gx + i)) * cs;
      const a = -1.2 + 2.4 * hash(gx + i + 11, gy + j + 5) - Math.PI / 2;
      const ex = Math.cos(a);
      const ey = Math.sin(a);
      const t = Math.max(-cs * 0.7, Math.min(cs * 0.7, (x - cx) * ex + (y - cy) * ey));
      best = Math.min(best, Math.hypot(x - cx - ex * t, y - cy - ey * t));
    }
  }
  return best;
}
function skyPx(x: number, y: number, o: Float32Array): void {
  const t = Math.min(1, y / HORIZON);
  // a cool steel blue high up, through a pale frost blue, to the dawn's peach on the horizon, warmest behind the crust
  let c: RGB = t < 0.55 ? lerp3(hx('#3e5680'), hx('#7f96b8'), t / 0.55) : lerp3(hx('#7f96b8'), hx('#d8b4a4'), smooth(0.55, 1, t));
  c = add3(c, hx('#ffb890'), 0.35 * smooth(0.6, 1, t) * Math.exp(-(((x - 250) / 220) ** 2)));
  // brushed: slanting strokes, each its own shade, their edges crisp, laid at two angles
  for (const [ca, sa, wd, k] of STROKES) {
    const u = x * ca + y * sa;
    const v = -x * sa + y * ca;
    const row = Math.floor(v / wd);
    const seg = Math.floor((u + hash(row, 7) * 300) / (70 + 50 * hash(row, 2)));
    c = add3(c, [10, 11, 13], k * (hash(seg, row) - 0.5) * 2);
  }
  // the wisps: crisp-edged, lilac-grey, lit peach and gold along their undersides
  for (const [x0, y0, l, m, th] of WISPS) {
    const f = (x - x0) / l;
    if (f < 0 || f > 1) continue;
    const yc = y0 + m * (x - x0) + 6 * Math.sin(f * 5 + x0);
    const half = th * Math.sin(Math.PI * f) ** 0.6 * (0.55 + 0.6 * fbm(x * 0.02 + x0, y0, 2));
    const dy = y - yc;
    if (Math.abs(dy) < half) {
      const k = (dy / half + 1) / 2;
      c = lerp3(hx('#6a7aa2'), hx('#9aa6c6'), fbm(x * 0.05, y * 0.3 + x0, 2));
      c = add3(c, hx('#ffb49a'), 0.75 * smooth(0.45, 1, k) * (0.4 + 0.6 * t));
      if (k < 0.18) c = add3(c, hx('#c8d4ec'), 0.35);
    }
  }
  // a fine grain over it all
  c = add3(c, [6, 6, 7], hash(Math.floor(x * 1.7), Math.floor(y * 1.7)) - 0.5);
  if (y > HORIZON - 14) {
    // the far hedgerow: a blue-grey band with tree crowns, frosted along its top
    const ht = HORIZON - 4 - 6 * fbm(x * 0.06, 2, 2) - 14 * Math.max(0, Math.sin(x * 0.021 + 1)) ** 6 - 10 * Math.max(0, Math.sin(x * 0.013 + 4)) ** 8;
    if (y > ht) {
      c = lerp3(hx('#3e4a66'), hx('#56627e'), fbm(x * 0.2, y * 0.2, 2));
      if (y < ht + 1.6) c = hx('#a8b8d4');
    }
  }
  if (y > HORIZON + 2) {
    // the mist: a crisp pale band; then the ploughed field, frost on every ridge, its furrows running to us
    const mt = HORIZON + 4 + 2 * fbm(x * 0.03, 5, 2);
    if (y > mt && y < mt + 7) c = lerp3(hx('#c8cede'), hx('#aab2c8'), (y - mt) / 7);
    else if (y >= mt + 7) {
      const fz = y - mt - 7;
      const fur = ((((x - 260) / (fz + 10)) * 2.2 + 100) % 1) - 0.5;
      c = Math.abs(fur) < 0.22 ? lerp3(hx('#9aa8c4'), hx('#c8d4ea'), smooth(0.22, 0, Math.abs(fur))) : lerp3(hx('#6a7894'), hx('#4a5674'), smooth(0, 50, fz));
      c = mul3(c, 1 - 0.25 * smooth(0, 50, fz));
      // the nearer hedge: dark, a tangle of rimed twigs
      const hh = 254 - 10 * fbm(x * 0.05 + 3, 7, 2) - 8 * Math.max(0, Math.sin(x * 0.03)) ** 4;
      if (y > hh) {
        c = lerp3(hx('#2a3450'), hx('#3a4664'), fbm(x * 0.08, y * 0.08, 2));
        const tl = twigLine(x, y, 18);
        if (tl < 0.8) c = hx('#7a88a8');
        else if (tl < 1.8) c = hx('#1a2036');
        if (y < hh + 2) c = hx('#c4d0e6');
      }
    }
  }
  // the crust's warmth carried into the air round it
  const dd = Math.hypot(x - GX, y - GY);
  c = add3(c, hx('#ffa040'), 0.45 * Math.exp(-dd / 90));
  put(o, c);
}

/** The crust's rays behind it: long crisp tapered spikes, alternating long and short. */
function rays(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.12;
    const len = (i % 2 ? 110 : 175) * (0.85 + 0.3 * hash(i, 4));
    const wdt = i % 2 ? 0.05 : 0.075;
    const g = ctx.createLinearGradient(GX, GY, GX + Math.cos(a) * len, GY + Math.sin(a) * len);
    g.addColorStop(0, 'rgba(255,236,170,0.75)');
    g.addColorStop(0.45, 'rgba(255,190,80,0.35)');
    g.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(GX + Math.cos(a - wdt) * 30, GY + Math.sin(a - wdt) * 30);
    ctx.lineTo(GX + Math.cos(a) * len, GY + Math.sin(a) * len);
    ctx.lineTo(GX + Math.cos(a + wdt) * 30, GY + Math.sin(a + wdt) * 30);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  glowAt(ctx, GX, GY, 150, '#ffb040', 0.25);
}

// ——— the near things: thorns, haws, rime needles, the crumb's fall, sparkles ———

/** Thorns along the near branches: [branch, s (0…1), side]. */
const THORNS: readonly (readonly [number, number, number])[] = [
  [4, 0.18, -1],
  [4, 0.42, 1],
  [4, 0.66, -1],
  [6, 0.25, 1],
  [6, 0.5, -1],
  [6, 0.78, 1],
  [8, 0.2, -1],
  [8, 0.45, 1],
  [8, 0.7, -1],
  [10, 0.4, -1],
  [7, 0.5, 1],
];
function thorns(ctx: Ctx): void {
  ctx.save();
  ctx.lineJoin = 'round';
  for (const [bi, f, side] of THORNS) {
    const b = BRANCHES[bi];
    const L = b.s[b.s.length - 1];
    const k = Math.min(b.p.length - 2, Math.floor(f * (b.p.length - 1)));
    const [x0, y0] = b.p[k];
    const [x1, y1] = b.p[k + 1];
    const tl = Math.hypot(x1 - x0, y1 - y0) || 1;
    const tx = (x1 - x0) / tl;
    const ty = (y1 - y0) / tl;
    const r = b.r0 + (b.r1 - b.r0) * f;
    const nx = -ty * side;
    const ny = tx * side;
    const bx = x0 + nx * (r - 1);
    const by = y0 + ny * (r - 1);
    const len = 9 + 0.04 * L * 0.1;
    ctx.beginPath();
    ctx.moveTo(bx - tx * 3.5, by - ty * 3.5);
    ctx.lineTo(bx + nx * len + tx * 3, by + ny * len + ty * 3);
    ctx.lineTo(bx + tx * 3.5, by + ty * 3.5);
    ctx.closePath();
    const g = ctx.createLinearGradient(bx, by, bx + nx * len, by + ny * len);
    g.addColorStop(0, '#5a4a4a');
    g.addColorStop(1, '#1e1418');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // its frosted tip
    ctx.fillStyle = '#e8f0ff';
    ctx.beginPath();
    ctx.arc(bx + nx * len + tx * 3, by + ny * len + ty * 3, 1.2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** The haws: [x, y, r] in clusters, glossy red, lit gold on the side towards the crust, frosted on top. */
const HAWS: readonly (readonly [number, number, number])[] = [
  [62, 88, 9],
  [77, 98, 6.5],
  [134, 82, 7.5],
  [32, 254, 9.5],
  [48, 268, 6],
  [102, 218, 7],
  [496, 100, 9],
  [512, 112, 6],
  [440, 72, 7],
  [530, 262, 8],
];
function haws(ctx: Ctx): void {
  ctx.save();
  for (const [x, y, r] of HAWS) {
    const fx = GX - x;
    const fy = GY - y;
    const fd = Math.hypot(fx, fy) || 1;
    const ux = fx / fd;
    const uy = fy / fd;
    const warm = 1 / (1 + (fd / 200) ** 2);
    // its stalk
    ctx.strokeStyle = '#2a1e1e';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + 2, y - r - 5);
    ctx.stroke();
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, 0.5, x, y, r);
    const ripe = hash(Math.round(x), Math.round(y));
    g.addColorStop(0, ripe > 0.5 ? '#ff7060' : '#ff8a58');
    g.addColorStop(0.45, ripe > 0.5 ? '#c81c1c' : '#b83418');
    g.addColorStop(1, ripe > 0.5 ? '#5a0610' : '#5a140a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    // the crust's gold on the side towards it
    const wg = ctx.createRadialGradient(x + ux * r * 0.6, y + uy * r * 0.6, 0, x + ux * r * 0.6, y + uy * r * 0.6, r * 1.2);
    wg.addColorStop(0, `rgba(255,190,80,${(0.85 * warm).toFixed(3)})`);
    wg.addColorStop(1, 'rgba(255,190,80,0)');
    ctx.fillStyle = wg;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    // the frost on its top, its calyx, its glint
    ctx.fillStyle = 'rgba(230,240,255,0.85)';
    ctx.beginPath();
    ctx.arc(x, y, r - 1, Math.PI * 1.15, Math.PI * 1.85);
    ctx.lineTo(x + r * 0.3, y - r * 0.55);
    ctx.lineTo(x - r * 0.3, y - r * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2a0a0a';
    ctx.beginPath();
    ctx.arc(x + r * 0.15, y + r * 0.2, r * 0.18, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x - r * 0.38, y - r * 0.1, r * 0.2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** The rime's needles: fine white crystals standing up off the near branches' tops. */
function needles(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const b of BRANCHES) {
    if (!b.front) continue;
    const L = b.s[b.s.length - 1];
    for (let i = 1; i < b.p.length - 1; i++) {
      const [x0, y0] = b.p[i];
      const [x1, y1] = b.p[i + 1];
      const tl = Math.hypot(x1 - x0, y1 - y0) || 1;
      const tx = (x1 - x0) / tl;
      const ty = (y1 - y0) / tl;
      // the side that faces up
      let nx = -ty;
      let ny = tx;
      if (ny > 0) {
        nx = -nx;
        ny = -ny;
      }
      if (ny > -0.3) continue;
      const r = b.r0 + (b.r1 - b.r0) * (b.s[i] / L);
      for (let j = 0; j < 3; j++) {
        const f = (j + hash(i, j)) / 3;
        const bx = x0 + (x1 - x0) * f + nx * (r - 1.5);
        const by = y0 + (y1 - y0) * f + ny * (r - 1.5);
        const len = 3 + 5 * hash(i + 9, j);
        const tilt = (hash(j, i + 3) - 0.5) * 0.9;
        const ex = bx + (nx + tx * tilt) * len;
        const ey = by + (ny + ty * tilt) * len;
        ctx.strokeStyle = '#7a8cb0';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.strokeStyle = '#f4f8ff';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

/** Twigs sticking out of the nest: [angle round it, height, length, tilt]. */
const STRAYS: readonly (readonly [number, number, number, number])[] = [
  [3.05, 0.16, 0.36, 0.6],
  [3.4, -0.02, 0.3, -0.3],
  [4.45, -0.16, 0.22, -0.5],
  [5.95, 0.02, 0.3, -0.3],
  [2.75, 0.22, 0.28, 0.8],
];
function strays(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const [a, z, l, tilt] of STRAYS) {
    const r0 = NR + NT * 0.6;
    const p0: V3 = [r0 * Math.cos(a), r0 * Math.sin(a), z];
    const p1: V3 = [(r0 + l) * Math.cos(a + tilt * 0.3), (r0 + l) * Math.sin(a + tilt * 0.3), z + tilt * l * 0.6];
    const [x0, y0] = CAM.proj(p0);
    const [x1, y1] = CAM.proj(p1);
    // crooked: a kink a little past halfway, a short side twig off it
    const kx = x0 + (x1 - x0) * 0.6 + (y1 - y0) * 0.12;
    const ky = y0 + (y1 - y0) * 0.6 - (x1 - x0) * 0.12;
    const line = (): void => {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(kx, ky);
      ctx.lineTo(x1, y1);
      ctx.moveTo(kx, ky);
      ctx.lineTo(kx + (x1 - x0) * 0.25 - (y1 - y0) * 0.25, ky + (y1 - y0) * 0.25 + (x1 - x0) * 0.25 * Math.sign(tilt));
      ctx.stroke();
    };
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    line();
    ctx.strokeStyle = '#6a5444';
    ctx.lineWidth = 3.4;
    line();
    ctx.strokeStyle = 'rgba(232,240,255,0.85)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x0, y0 - 1);
    ctx.lineTo(kx, ky - 1);
    ctx.lineTo(x1, y1 - 1);
    ctx.stroke();
  }
  ctx.restore();
}

/** The magpie's toes gripping the perch: three dark claws over its top at each foot. */
function toes(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const f of [
    [1.2, -0.06, 0.02],
    [1.32, 0.05, 0.02],
  ] as V3[]) {
    const [x, y] = CAM.proj(f);
    for (const [dx, k] of [
      [-6, 1],
      [-1, 0.8],
      [5, 1],
    ]) {
      const claw = (): void => {
        ctx.beginPath();
        ctx.moveTo(x, y - 2);
        ctx.quadraticCurveTo(x + dx * 1.2, y - 1, x + dx * 1.4, y + 5 * k);
        ctx.stroke();
      };
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.2;
      claw();
      ctx.strokeStyle = '#3a3a46';
      ctx.lineWidth = 2;
      claw();
    }
  }
  ctx.restore();
}

/** The tenth crumb's fall from the beak: two crisp motion ticks above it and a short gold trail. */
function fall(ctx: Ctx): void {
  const [x, y] = CAM.proj(CRUMBS[0].c);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  const ticks = (): void => {
    for (const [dx, l] of [
      [-15, 12],
      [15, 10],
      [0, 7],
    ]) {
      const top = dx ? y - 34 : y - 38;
      ctx.beginPath();
      ctx.moveTo(x + dx + 2, top);
      ctx.lineTo(x + dx, top + l);
      ctx.stroke();
    }
  };
  ticks();
  ctx.strokeStyle = '#ffe8a8';
  ctx.lineWidth = 1.4;
  ticks();
  // its drop: a few gold specks shed on the way down from the beak
  const [bx, by] = CAM.proj(BEAK_TIP);
  for (let i = 1; i <= 3; i++) {
    const f = i / 4;
    const sx = bx + (x - bx) * f + 3;
    const sy = by + (y - 14 - by) * f;
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(sx, sy, 2.6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffd068';
    ctx.beginPath();
    ctx.arc(sx, sy, 1.5, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** Sparkles round the crust: four-pointed stars, crisp, inked. */
const SPARKS: readonly (readonly [number, number, number])[] = [
  [168, 92, 9],
  [334, 70, 7],
  [196, 46, 6],
  [312, 168, 6],
  [150, 150, 6],
  [286, 30, 5],
];
function sparkles(ctx: Ctx): void {
  ctx.save();
  for (const [x, y, s] of SPARKS) {
    const star = (k: number): void => {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU - Math.PI / 2;
        const rr = i % 2 ? s * 0.26 * k : s * k;
        if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      ctx.closePath();
    };
    star(1.18);
    ctx.fillStyle = INK;
    ctx.fill();
    star(1);
    ctx.fillStyle = '#ffe9a0';
    ctx.fill();
    star(0.5);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
  ctx.restore();
}

const L = keyLight({ x: GX, y: GY, col: '#ffb43a', reach: 300, dark: '#1c2a48', fill: '#6a86b0', hot: '#fff6d8', rimCol: '#ffd890' });

export const CRUSTCRUMBS_CARD: CardSceneSpec = {
  id: 'crustcrumbs',
  frame: 'window',
  motion: 'still',
  focus: { x: 290, y: 160, r: 125 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, skyPx);
        L.surround(ctx, 0.55);
        rays(ctx);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        paintSolids(ctx);
        strays(ctx);
        toes(ctx);
        thorns(ctx);
        needles(ctx);
        haws(ctx);
        fall(ctx);
        sparkles(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.06, cool: 0.12, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.24, 0.45),
};

registerCardScene(CRUSTCRUMBS_CARD);
