// Dough Frisbee's card (Common: a still; Common batch 16, the gate's DF3, the chains). The card throws a dough frisbee at
// a random foot every few seconds for a heavy hit, so the picture is the hit: in a misty birch wood a dough frisbee has
// just clanged into a disc-golf basket, flying at us out of the hanging chains, the chains flared out round it in a
// bright fan, flour puffing off its rim. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the frisbee itself. It's a disc of dough, golden from the
// oven, glowing warm from within (hottest at its rolled rim, where the light comes through it thinnest), and its glow
// makes the chains round it blaze: each link a lit, outlined steel solid catching the disc's gold on the side turned to
// it, a hot glint on each, falling off to cool steel away from it. The low sun's shaft through the wood is only a soft
// cool rim on the basket's far side. Against it the cool of the mist: the birches pale blue and dim, the ground dark.
//
// Far to near: the mist (a blue wood, birch trunks paler and hazier with distance, their dark lenticels and knots, a soft
// shaft of the low sun from the upper left rimming their lit sides), the forest floor dark at the foot with a few fallen
// leaves at the lower corners and the disc's light pooled under the basket; the disc's glow; traced pixel by pixel with
// march.ts as solids, every edge inked: the basket (its pole, its yellow top band and cap, the chains in their bold
// links hanging from the band to the collar on the pole, the wire tray below), the chains in front flared out sideways
// round the frisbee, and the frisbee (a flat disc of dough with a lumpy rolled rim, blistered and charred, raised bubbles
// on its face) tipped towards us; then crisp devices: clang arcs either side of the basket's top, flour bursting off the
// disc's rim as crisp shaped flecks (never a cloud).
//
// Scale: the disc and the chains about two thirds of the clear band's height.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, cross, dot, march, norm, normalAt, reflect, sub, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

/** The colours the shading asks for, parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
/** Lengths (Math.hypot is slow in the march's inner loop). */
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);

const W = 560;
const H = 300;
const INK = '#0a0c14';

// ——— the camera (world units: z up, y away from us; the pole's foot under the origin) ———

const CAM = camera({ cx: 280, cy: 346, k: 800, pitch: (3 * Math.PI) / 180, dist: 6.5 });

/** The low sun's shaft: from behind, high at the left (a soft rim only). */
const SUN = norm([-0.6, 0.7, 0.4]);
/** The mist's cool light from above. */
const SKY = norm([0.2, -0.3, 0.93]);

// ——— the basket ———

const POLE_R = 0.045;
/** The top band: its radius, its middle's height and half-height. */
const BAND_R = 0.92;
const BAND_Z = 2.02;
const BAND_H = 0.09;
/** The chains hang from just inside the band to the collar on the pole. */
const TOP_R = 0.84;
const TOP_Z = 1.9;
const BOT_R = 0.1;
const BOT_Z = 0.92;
/** The tray: its rim's radius and height, its bottom ring's. */
const TRAY_R = 0.96;
const TRAY_Z = 0.82;
const TRAY_R2 = 0.7;
const TRAY_Z2 = 0.42;

// ——— the frisbee ———

/** Its middle, its face's normal (tipped up and towards us, a little to the right), its radius. */
const DISC_C: V3 = [0.02, -0.5, 1.4];
const DISC_N = norm([0.22, -0.8, 0.55]);
const DISC_U = norm(cross([0, 0, 1], DISC_N));
const DISC_V = cross(DISC_N, DISC_U);
const DISC_R = 0.66;
/** The rolled rim's tube radius, the plate's half-thickness. */
const RIM_r = 0.085;
const PLATE = 0.028;

// ——— the chains ———

/** A link: its middle, its long axis, the two axes across it (its loop lies in the plane of `a` and `s`). */
interface Link {
  c: V3;
  a: V3;
  s: V3;
  n: V3;
}
interface Chain {
  links: Link[];
  /** A bound on the card (x0, y0, x1, y1) round its links. */
  box: [number, number, number, number];
  /** Its part id. */
  id: number;
  /** A box round it in the world (min x, y, z, max x, y, z). */
  wb: number[];
}
/** A link's half-length (straight part), its loop's radius and its wire's. */
const LE = 0.075;
const LR = 0.07;
const LW = 0.025;
const N_CHAINS = 10;
const STEP = 2 * (LE + LR) - 2 * LW - 0.012;

/** The chains: each a quadratic curve from the band down to the collar, sagging out; those in front flared sideways
 *  away from the disc (and out towards us), the fan. Its links laid along it, alternate links turned a quarter. */
const CHAINS: Chain[] = (() => {
  const out: Chain[] = [];
  for (let i = 0; i < N_CHAINS; i++) {
    const ang = ((i + 0.5) / N_CHAINS) * Math.PI * 2 - Math.PI / 2;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const p0: V3 = [TOP_R * ca, TOP_R * sa, TOP_Z];
    const p2: V3 = [BOT_R * ca, BOT_R * sa, BOT_Z];
    // the sag: out from the pole; the fan: the front chains thrown sideways away from the disc and out at us
    const front = Math.max(0, -sa);
    const side = Math.sign(ca) || 1;
    const p1: V3 = [((TOP_R + BOT_R) / 2 + 0.16) * ca + side * (1.5 + 0.5 * Math.abs(ca)) * front, ((TOP_R + BOT_R) / 2 + 0.16) * sa - 0.5 * front, (TOP_Z + BOT_Z) / 2 + 0.1 + 0.2 * front];
    // the curve sampled finely, links laid along it by arc length
    const pts: V3[] = [];
    for (let k = 0; k <= 80; k++) {
      const t = k / 80;
      const a = (1 - t) * (1 - t);
      const b = 2 * t * (1 - t);
      const c = t * t;
      pts.push([a * p0[0] + b * p1[0] + c * p2[0], a * p0[1] + b * p1[1] + c * p2[1], a * p0[2] + b * p1[2] + c * p2[2]]);
    }
    const links: Link[] = [];
    let acc = 0;
    let next = STEP / 2;
    for (let k = 1; k < pts.length; k++) {
      const seg = sub(pts[k], pts[k - 1]);
      const l = len3(seg[0], seg[1], seg[2]);
      while (acc + l >= next) {
        const f = (next - acc) / l;
        const c = addV(pts[k - 1], seg, f);
        const a = norm(seg);
        // a link's loop faces the way the chain swings: alternately across the chain's plane and along it
        const radial = norm([ca, sa, 0]);
        const s0 = norm(cross(a, radial));
        const n0 = cross(a, s0);
        const odd = links.length % 2 === 1;
        links.push({ c, a, s: odd ? n0 : s0, n: odd ? s0 : n0 });
        next += STEP;
      }
      acc += l;
    }
    let x0 = 1e9;
    let y0 = 1e9;
    let x1 = -1e9;
    let y1 = -1e9;
    for (const L of links) {
      const [x, y] = CAM.proj(L.c);
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
    const pad = 22;
    const e = LE + LR + LW + 0.01;
    const wb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (const L of links) {
      for (let k = 0; k < 3; k++) {
        wb[k] = Math.min(wb[k], L.c[k] - e);
        wb[k + 3] = Math.max(wb[k + 3], L.c[k] + e);
      }
    }
    out.push({ links, box: [x0 - pad, y0 - pad, x1 + pad, y1 + pad], id: 3 + (i % 4), wb });
  }
  return out;
})();

/** Which chains a ray through this pixel may meet (a bit a chain): set at the top of each `sample`, before its march
 *  (sdf and partAt run synchronously inside it, so it never leaks between pixels). */
let want = 0;

function linkD(L: Link, p: V3): number {
  // p - the link's middle, in its frame (scalars: no array a step)
  const qx = p[0] - L.c[0];
  const qy = p[1] - L.c[1];
  const qz = p[2] - L.c[2];
  const s = L.s;
  const a = L.a;
  const n = L.n;
  const x = qx * s[0] + qy * s[1] + qz * s[2];
  const y = Math.max(Math.abs(qx * a[0] + qy * a[1] + qz * a[2]) - LE, 0);
  const z = qx * n[0] + qy * n[1] + qz * n[2];
  return len2(len2(x, y) - LR, z) - LW;
}
function chainD(C: Chain, p: V3): number {
  // outside its box: the distance to the box is enough
  const b = C.wb;
  const bx = Math.max(b[0] - p[0], p[0] - b[3], 0);
  const by = Math.max(b[1] - p[1], p[1] - b[4], 0);
  const bz = Math.max(b[2] - p[2], p[2] - b[5], 0);
  const bd = len3(bx, by, bz);
  if (bd > 0.05) return bd;
  let m = 9;
  const ls = C.links;
  for (let k = 0; k < ls.length; k++) {
    const L = ls[k];
    const dz = p[2] - L.c[2];
    // a link this far off in height: its height gap less its reach (LE + LR + LW) is a true lower bound
    if (dz > 0.19 || dz < -0.19) {
      m = Math.min(m, Math.abs(dz) - (LE + LR + LW));
      continue;
    }
    m = Math.min(m, linkD(L, p));
  }
  return m;
}

function discD(p: V3): number {
  const q = sub(p, DISC_C);
  const x = dot(q, DISC_U);
  const y = dot(q, DISC_V);
  const z = dot(q, DISC_N);
  const r = len2(x, y);
  // a flat plate, a little domed, and the rolled rim round it
  const plate = Math.max(r - DISC_R, Math.abs(z - 0.02 * (1 - (r / DISC_R) ** 2)) - PLATE);
  // (well inside the rim, a bound on it is enough)
  const inside = DISC_R - 0.16 - r;
  if (inside > 0.04) return Math.min(plate, inside * 0.85);
  const th = Math.atan2(y, x);
  const rim = (len2(r - DISC_R + RIM_r * 0.6, z * 1.15) - RIM_r * (1 + 0.14 * Math.sin(9 * th + 1.2 * Math.sin(4 * th)) + 0.07 * Math.sin(23 * th + 1))) * 0.85;
  return Math.min(plate, rim);
}

/** Part ids: 1 the disc, 2 the pole, 3–6 the chains, 7 the top band, 8 the tray. */
const D = new Float64Array(9);

/** The band's distance (with its lips and cap), and the tray's (its rim, bottom ring, wires and floor). */
function bandD(r: number, z: number): number {
  // a short wide cylinder's wall, rolled lips at its top and bottom, a shallow cone of a cap over it
  const wall = Math.max(Math.abs(r - BAND_R) - 0.022, Math.abs(z - BAND_Z) - BAND_H);
  const lip = Math.min(len2(r - BAND_R, z - BAND_Z - BAND_H), len2(r - BAND_R, z - BAND_Z + BAND_H)) - 0.034;
  const cap = Math.max(r - BAND_R, Math.abs(z - (BAND_Z + BAND_H + 0.02 - 0.08 * (r / BAND_R))) - 0.015);
  return Math.min(wall, lip, cap);
}
function trayD(p: V3, r: number): number {
  const rim = len2(r - TRAY_R, p[2] - TRAY_Z) - 0.026;
  const ring = len2(r - TRAY_R2, p[2] - TRAY_Z2) - 0.02;
  // the wires: sixteen slanting from the rim down to the bottom ring, only the nearest measured (not a strict bound at a
  // cell's edge, but the wires are 0.016 thin and the march's small steps there never skip one)
  const ang = Math.atan2(p[1], p[0]);
  const cell = Math.round((ang / (Math.PI * 2)) * 16);
  const a0 = (cell / 16) * Math.PI * 2;
  const tz = Math.max(0, Math.min(1, (TRAY_Z - p[2]) / (TRAY_Z - TRAY_Z2)));
  const wr = TRAY_R + (TRAY_R2 - TRAY_R) * tz;
  const wz = TRAY_Z + (TRAY_Z2 - TRAY_Z) * tz;
  const wire = len3(p[0] - wr * Math.cos(a0), p[1] - wr * Math.sin(a0), p[2] - wz) - 0.016;
  const floor = Math.max(r - TRAY_R2, Math.abs(p[2] - TRAY_Z2) - 0.012);
  return Math.min(rim, ring, wire, floor);
}
/** Bounds on the band and the tray (each a slab of a cylinder), so most samples skip their detail. */
const bandB = (r: number, z: number): number => Math.max(r - BAND_R - 0.06, Math.abs(z - BAND_Z - 0.02) - BAND_H - 0.08);
const trayB = (r: number, z: number): number => Math.max(r - TRAY_R - 0.05, TRAY_Z2 - 0.04 - z, z - TRAY_Z - 0.05);

function basketParts(p: V3): void {
  const r = len2(p[0], p[1]);
  D[2] = Math.max(r - POLE_R, p[2] - BAND_Z - BAND_H - 0.04);
  D[7] = bandD(r, p[2]);
  D[8] = trayD(p, r);
}

function sdf(p: V3): number {
  let m = discD(p);
  const r = len2(p[0], p[1]);
  m = Math.min(m, Math.max(r - POLE_R, p[2] - BAND_Z - BAND_H - 0.04));
  const b1 = bandB(r, p[2]);
  m = Math.min(m, b1 > 0.05 ? b1 : bandD(r, p[2]));
  const b2 = trayB(r, p[2]);
  m = Math.min(m, b2 > 0.05 ? b2 : trayD(p, r));
  if (want) {
    for (let i = 0; i < CHAINS.length; i++) if (want & (1 << i)) m = Math.min(m, chainD(CHAINS[i], p));
  }
  return m;
}
function partAt(p: V3): number {
  D.fill(9);
  D[1] = discD(p);
  basketParts(p);
  for (let i = 0; i < CHAINS.length; i++) {
    if (!(want & (1 << i))) continue;
    const d = chainD(CHAINS[i], p);
    if (d < D[CHAINS[i].id]) D[CHAINS[i].id] = d;
  }
  let m = 9;
  let id = 0;
  for (let i = 1; i < D.length; i++) {
    if (D[i] < m) {
      m = D[i];
      id = i;
    }
  }
  return id;
}

// ——— shading ———

/** The disc's glow on a point (its colour's strength), from the disc's face, falling off with distance. */
function glowOn(p: V3, n: V3): number {
  const l = sub(DISC_C, p);
  const dl = len3(l[0], l[1], l[2]);
  const facing = Math.max(0, dot(n, l) / dl);
  return (0.25 + 0.75 * facing) / (1 + ((dl - 0.3) / 0.55) ** 2);
}

/** The dough's colour at a point of the disc: floury pale gold, blistered brown, flour dusted. */
function dough(x: number, y: number, r: number, rimSide: boolean): RGB {
  let c: RGB = rimSide ? hx('#e0a050') : lerp3(hx('#f6dca0'), hx('#e8b464'), smooth(DISC_R * 0.55, DISC_R * 0.9, r));
  // blisters: brown spots with a darker heart, on the rim
  const b = fbm(x * 4.5 + 3, y * 4.5, 3);
  if (rimSide) {
    c = lerp3(c, hx('#a85e22'), smooth(0.52, 0.66, b) * 0.9);
    c = lerp3(c, hx('#3a1a08'), smooth(0.66, 0.7, b) * 0.9);
  }
  // flour: pale patches on the face
  if (!rimSide) c = lerp3(c, hx('#fff6e6'), smooth(0.58, 0.72, fbm(x * 4 + 11, y * 4 + 2, 3)) * 0.55);
  // raised bubbles on the face: each lit on its upper left, shaded on its lower right, a browned top
  if (!rimSide) {
    const bx = Math.floor(x / 0.24);
    const by = Math.floor(y / 0.24);
    const ox = x - (bx + 0.32 + 0.36 * hash(bx, by + 21)) * 0.24;
    const oy = y - (by + 0.32 + 0.36 * hash(bx, by + 22)) * 0.24;
    const br = 0.05 + 0.04 * hash(bx, by + 23);
    const bd = len2(ox, oy);
    if (hash(bx, by + 24) > 0.35 && bd < br) {
      const lit = (-ox + oy) / br;
      c = lerp3(c, lit > 0 ? hx('#fff6e0') : hx('#c07e34'), smooth(0.05, 0.45, Math.abs(lit)) * 0.9);
      // a toasted top, and a crisp dark line round it (darkest on its shade side)
      if (bd < br * 0.45) c = lerp3(c, hx('#d89048'), 0.75);
      if (bd > br * 0.8) c = lit < 0.2 ? hx('#6a3a14') : lerp3(c, hx('#8a5420'), 0.5);
    }
  }
  return c;
}

function shadeDisc(p: V3, n: V3, d: V3): RGB {
  const q = sub(p, DISC_C);
  const x = dot(q, DISC_U);
  const y = dot(q, DISC_V);
  const r = len2(x, y);
  const rimSide = r > DISC_R - RIM_r * 1.4;
  const alb = dough(x, y, r, rimSide);
  const nv = Math.max(0, -dot(n, d));
  // the glow from within: warm, hottest at the rim and where the light comes through thinnest
  const thru = 0.62 + 0.55 * (1 - nv) ** 2 + (rimSide ? 0.35 : 0) * smooth(DISC_R - RIM_r * 1.4, DISC_R, r);
  let c: RGB = mul3([alb[0] * 1.12, alb[1] * 0.86, alb[2] * 0.52], rimSide ? 1 : 0.82);
  c = mul3(c, thru * 1.15);
  // its volume: lit on its upper left, a deeper gold falling to its lower right; the rim's top catching the mist's cool
  // light, its underside deeper
  c = mul3(c, 1.08 - 0.4 * smooth(-0.4, 1.0, (x - y) / (1.4 * DISC_R)));
  const kl = dot(n, SKY);
  c = mul3(c, 0.72 + 0.35 * smooth(-0.6, 0.7, kl));
  c = add3(c, hx('#5a6aa0'), 0.25 * smooth(-0.1, -0.8, kl));
  // the hot gold inside the ink, round its edge
  c = add3(c, hx('#ff9a28'), 1.5 * (1 - nv) ** 2.2);
  // the rim's hot glow where the light comes through it
  if (rimSide) c = add3(c, hx('#ff8a20'), 0.35 * smooth(DISC_R - RIM_r, DISC_R + RIM_r * 0.4, r));
  // a glint along the rim's top
  const rf = reflect(d, n);
  c = add3(c, hx('#fff4d8'), 0.5 * smooth(0.93, 0.99, dot(rf, SKY)));
  return c;
}

/** Steel, lit by the disc's glow (a blaze of gold on the side turned to it, a hot glint), the mist's cool elsewhere,
 *  the sun's soft rim from behind. */
function shadeSteel(alb: RGB, p: V3, n: V3, d: V3, blaze: number): RGB {
  const g = glowOn(p, n);
  const rf = reflect(d, n);
  const nv = Math.max(0, -dot(n, d));
  // what the steel mirrors: the mist (cool, lighter above), the disc's gold where the reflection runs towards it
  const lq = sub(DISC_C, p);
  const ld = len3(lq[0], lq[1], lq[2]);
  const toDisc = dot(rf, [lq[0] / ld, lq[1] / ld, lq[2] / ld]);
  let c: RGB = lerp3(hx('#141a24'), hx('#4a5a70'), smooth(-0.5, 0.8, rf[2]));
  c = lerp3(c, alb, 0.2);
  c = mul3(c, 0.55 + 0.45 * smooth(-0.6, 0.6, dot(n, SKY)));
  c = add3(c, hx('#ff9a30'), blaze * 3.2 * g);
  c = add3(c, hx('#ffd27a'), blaze * 3.0 * g * smooth(0.4, 0.9, toDisc));
  c = add3(c, hx('#fff8e8'), blaze * 1.6 * smooth(0.86, 0.97, toDisc) * Math.min(1, g * 3));
  // the disc's shade on whatever's close behind it
  c = mul3(c, 0.4 + 0.6 * smooth(0.0, 0.22, discD(p)));
  // the sun's soft rim from behind
  c = add3(c, hx('#c8d8f0'), 0.45 * (1 - nv) ** 3 * smooth(0.0, 0.7, dot(n, SUN)));
  return c;
}

function shadeBand(p: V3, n: V3, d: V3): RGB {
  // painted yellow, a dark cap, scuffed; lit by the glow from below and the mist above
  const r = len2(p[0], p[1]);
  let alb: RGB = r < BAND_R - 0.04 ? hx('#3a4048') : hx('#e0b020');
  alb = mul3(alb, 0.8 + 0.25 * fbm(Math.atan2(p[1], p[0]) * 12, p[2] * 20, 2));
  const g = glowOn(p, n);
  let c: RGB = mul3(alb, 0.46 + 0.5 * smooth(-0.4, 0.8, dot(n, SKY)));
  c = add3(c, [alb[0] * 1.2, alb[1] * 0.8, alb[2] * 0.4], 1.6 * g);
  const rf = reflect(d, n);
  c = add3(c, hx('#e8f0ff'), 0.4 * smooth(0.9, 0.98, dot(rf, SKY)));
  c = add3(c, hx('#c8d8f0'), 0.4 * (1 - Math.max(0, -dot(n, d))) ** 3 * smooth(0, 0.7, dot(n, SUN)));
  return c;
}

function shade(id: number, p: V3, n: V3, d: V3): RGB {
  if (id === 1) return shadeDisc(p, n, d);
  if (id === 7) return shadeBand(p, n, d);
  if (id === 2) return shadeSteel(hx('#8a929c'), p, n, d, 0.9);
  if (id === 8) return shadeSteel(hx('#8a929c'), p, n, d, 1.1);
  return shadeSteel(hx('#b0b8c0'), p, n, d, 1);
}

function inkW(a: number, b: number): number {
  if (a === 1 || b === 1) return 3.4;
  if (!a || !b) return 2.8;
  if (a >= 3 && a <= 6 && b >= 3 && b <= 6) return 1.6;
  return 2.2;
}

function paintSolids(ctx: Ctx): void {
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    want = 0;
    for (let i = 0; i < CHAINS.length; i++) {
      const b = CHAINS[i].box;
      if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]) want |= 1 << i;
    }
    const d = CAM.ray(x, y);
    const t = march(sdf, eye, d, 4.8, 8.2, 0.0015, 140);
    if (t < 0) return null;
    const p = addV(eye, d, t);
    const id = partAt(p);
    if (!id) return null;
    return { id, c: shade(id, p, normalAt(sdf, p, 0.0015), d) };
  };
  traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 90);
}

// ——— the wood ———

/** A birch trunk: its x on the card (at its foot), its width, its depth (0 near … 1 far: paler and hazier), its lean. */
const BIRCHES: [number, number, number, number][] = [
  [30, 34, 0.2, -0.04],
  [104, 13, 0.7, 0.03],
  [168, 8, 0.92, -0.02],
  [214, 5, 0.98, 0.04],
  [352, 6, 0.96, -0.03],
  [404, 12, 0.75, 0.02],
  [452, 20, 0.5, -0.05],
  [536, 30, 0.25, 0.03],
];
/** The birches far to near (the order they're painted in). */
const BIRCH_ORDER = [...BIRCHES].sort((a, b) => b[2] - a[2]);
/** Where the forest floor meets the mist (card units). */
const FLOOR_Y = 250;
function woodPx(x: number, y: number, o: Float32Array): void {
  // the mist: a deep blue overhead (the canopy's dark), a pale blue band low down where it lies thickest
  let c = lerp3(hx('#122036'), hx('#344a66'), smooth(0, 150, y));
  c = lerp3(c, hx('#6888aa'), Math.exp(-(((y - 215) / 45) ** 2)) * 0.8);
  // the low sun's soft shaft from the upper left, crossing the mist
  const sx = x + y * 0.8;
  c = add3(c, hx('#5a5238'), 1.0 * Math.exp(-(((sx - 150) / 60) ** 2)) * smooth(300, 40, y));
  // birches, far to near: the far ones ghosts in the mist, the near ones paler bark, all dim
  for (const [bx, bw, dep, lean] of BIRCH_ORDER) {
    const foot = FLOOR_Y + 30 * (1 - dep);
    if (y > foot) continue;
    const cx = bx + (foot - y) * lean;
    const w = bw * (1 - 0.18 * smooth(foot, 0, y));
    const dx = (x - cx) / (w / 2);
    if (Math.abs(dx) > 1) continue;
    // pale bark, rounded (lit on its left by the shaft, a terminator to its right)
    let b: RGB = lerp3(hx('#d0dcea'), hx('#5a6878'), smooth(-0.2, 1.0, dx));
    const seed = Math.floor(bx);
    // lenticels: short dark dashes across the trunk at uneven heights, each its own length and place
    const lj = Math.floor(y / (5 + 4 * (1 - dep)));
    const h0 = hash(lj, seed);
    if (h0 > 0.62 && Math.abs(dx - (hash(lj, seed + 7) - 0.5)) < 0.12 + 0.3 * hash(lj, seed + 3) && (y / (5 + 4 * (1 - dep)) - lj) < 0.35) b = mul3(b, 0.28);
    // a knot now and then: a dark chevron
    const kj = Math.floor(y / 40);
    const ky = y - (kj + 0.5) * 40;
    if (hash(kj, seed + 11) > 0.55 && Math.abs(ky + Math.abs(dx) * w * 0.25) < 1.6 + 1.2 * (1 - dep) && Math.abs(dx) < 0.85) b = hx('#141820');
    if (Math.abs(dx) > 0.84) b = mul3(b, 0.55);
    // the mist between: the farther the paler and bluer
    const mist = lerp3(hx('#1e2c42'), hx('#6080a0'), Math.exp(-(((y - 215) / 60) ** 2)));
    b = lerp3(b, mist, 0.2 + 0.72 * dep);
    c = mul3(b, 0.8);
    // the shaft's soft cool rim down their lit side
    if (dx < -0.55) c = add3(c, hx('#8aa0c0'), 0.5 * Math.exp(-(((sx - 150) / 90) ** 2)) * (1 - dep * 0.6));
  }
  // the forest floor: a gentle bank under the mist, dark moss and leaf litter, a little mist lying on it
  if (y > FLOOR_Y) {
    const f = fbm(x * 0.06, y * 0.25, 3);
    let g = lerp3(hx('#141c18'), hx('#2c3a2c'), f);
    g = lerp3(g, hx('#4a6070'), smooth(FLOOR_Y + 14, FLOOR_Y, y) * 0.6);
    c = lerp3(c, g, smooth(FLOOR_Y, FLOOR_Y + 3, y));
  }
  put(o, c);
}

// ——— the crisp devices ———

function inked(ctx: Ctx, draw: () => void, fill: string, w = 2): void {
  draw();
  ctx.lineWidth = w;
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.fillStyle = fill;
  ctx.fill();
}

const DISC_ON = CAM.proj(DISC_C);
const DISC_RX = Math.abs(CAM.proj(addV(DISC_C, DISC_U, DISC_R))[0] - DISC_ON[0]);

/** The clang: crisp sound arcs either side of the basket's top, as if it rang. */
function clang(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  const [cx, cy] = CAM.proj([0, 0, BAND_Z - 0.3]);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const rr = 172 + i * 14;
      const span = 0.2 - i * 0.025;
      const a0 = side > 0 ? -0.3 : Math.PI + 0.3;
      for (const [w, col] of [
        [7.5, INK],
        [3.8, '#fff2c8'],
      ] as [number, string][]) {
        ctx.lineWidth = w;
        ctx.strokeStyle = col;
        ctx.beginPath();
        ctx.arc(cx, cy, rr, a0 - span, a0 + span);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

/** A flour fleck: a crisp, irregular flake of flour, white with a cool shade facet and an ink edge. */
function fleck(ctx: Ctx, x: number, y: number, s: number, a: number, seed: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  const pts: [number, number][] = [];
  const n = 5 + Math.floor(hash(seed, 2) * 3);
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const rr = s * (0.55 + 0.5 * hash(seed, i + 5));
    pts.push([Math.cos(t) * rr, Math.sin(t) * rr * 0.75]);
  }
  const path = (): void => {
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
  };
  inked(ctx, path, '#f8f4ec', 2);
  ctx.fillStyle = '#b8c4d8';
  ctx.beginPath();
  ctx.moveTo(pts[n - 1][0] * 0.8, pts[n - 1][1] * 0.8);
  ctx.lineTo(pts[0][0] * 0.8, pts[0][1] * 0.8);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Flour bursting off the disc's rim: crisp flecks thrown out round it. */
function flour(ctx: Ctx): void {
  const [cx, cy] = DISC_ON;
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + (hash(i, 81) - 0.5) * 0.3;
    const d = DISC_RX * (1.12 + 0.4 * hash(i, 82));
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d * 0.82;
    if (y < 40 || y > 262) continue;
    fleck(ctx, x, y, 5 + 5 * hash(i, 83), hash(i, 84) * 6, i);
  }
}

/** Fallen birch leaves on the forest floor at the lower corners: small, yellow, inked, dim. */
function leaves(ctx: Ctx): void {
  for (let i = 0; i < 14; i++) {
    const left = i % 2 === 0;
    const x = left ? 8 + 120 * hash(i, 101) : 432 + 120 * hash(i, 101);
    const y = 270 + 26 * hash(i, 102);
    const s = 4 + 3 * hash(i, 103);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(hash(i, 104) * 6);
    const path = (): void => {
      ctx.beginPath();
      ctx.moveTo(-s, 0);
      ctx.quadraticCurveTo(0, -s * 0.8, s, 0);
      ctx.quadraticCurveTo(0, s * 0.8, -s, 0);
      ctx.closePath();
    };
    inked(ctx, path, ['#8a7a2a', '#a08a30', '#7a5a22'][i % 3], 1.2);
    ctx.restore();
  }
}

const L = keyLight({ x: DISC_ON[0], y: DISC_ON[1], col: '#ffa848', reach: 240, dark: '#0a1018', fill: '#34465e', hot: '#fff0c8', rimCol: '#ffd890' });

export const FRISBEE_CARD: CardSceneSpec = {
  id: 'frisbee',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 150, r: 118 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, woodPx);
        L.surround(ctx, 0.35);
        // the disc's glow round it, on the mist behind
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(DISC_ON[0], DISC_ON[1], DISC_RX * 0.6, DISC_ON[0], DISC_ON[1], DISC_RX * 2.6);
        g.addColorStop(0, rgba('#ff9a40', 0.42));
        g.addColorStop(1, rgba('#ff7020', 0));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
        // its light on the forest floor under the basket, and the pole's contact there
        const [gx, gy] = CAM.proj([0, 0, 0]);
        L.pool(ctx, gx, gy + 4, 150, 16, 0.45);
        L.contact(ctx, gx, gy, 16, 4, 0.8);
        leaves(ctx);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        paintSolids(ctx);
        clang(ctx);
        flour(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.1, cool: 0.25, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.4, 0.5),
};

registerCardScene(FRISBEE_CARD);
