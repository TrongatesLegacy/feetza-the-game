// Spatula Swipe's card (Common: a still; Common batch 41, the gate's SP5, the chestnuts). The card knocks back the
// feet round the one it smacks, so the picture is the knock-back, three at once: at a street chestnut-roaster's
// brazier at night a giant steel spatula sweeps across the pan and three roasted chestnuts fly back off its edge,
// split and smoking. No foot.
//
// Lit with the kit's lighting pass (keyLight): the three chestnuts are the light and the brightest read, their split
// shells curled back from glowing white-gold kernels. Their light lands as it would: mirrored hard in the spatula's
// steel blade (dark to near-white, hot rims along its edges), gold on each other's glossy shells, on the smoke and on
// the stone wall behind; the brazier's fire, banked low under the perforated pan, glows red through its holes and
// round its rim, a secondary warm from below. The counter-colour is the street's cold blue-black.
//
// Far to near, per pixel in one 3D scene: the street's stone wall and a thin edge of cobbles; traced pixel by pixel
// with march.ts and inked: the pan (its floor's holes glowing, its rolled rim), the spatula (blade, neck, handle),
// the chestnuts, with three smoke curls drawn behind them (on the solids' layer, before the trace).
//
// Scale: the chestnuts about 70 across each, the blade about 160; the group filling the clear band.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, camera, march, normalAt, traceSolid } from '../../art/scene/march';
import { type Pt, type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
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
/** The mirror direction of d off n. */
const reflect = (d: V3, n: V3): V3 => {
  const k = 2 * dot(d, n);
  return [d[0] - k * n[0], d[1] - k * n[1], d[2] - k * n[2]];
};
/** The cosine between the unit vector rv and the way from p to lp (no array made). */
const cosTo = (rv: V3, p: V3, lp: V3): number => {
  const x = lp[0] - p[0];
  const y = lp[1] - p[1];
  const z = lp[2] - p[2];
  return (rv[0] * x + rv[1] * y + rv[2] * z) / (len3(x, y, z) || 1);
};
const crossV = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ——— the camera (world units: z up, y away; the pan's middle at the origin, its rim at z = 0) ———

const CAM = camera({ cx: 270, cy: 215, k: 700, pitch: (21 * Math.PI) / 180, dist: 7 });
const EYE = CAM.eye;

// ——— the chestnuts: three, flying up and back off the blade's edge ———

interface Nut {
  /** The split's turn on its face (radians) and its arms' lengths. */
  rot: number;
  arm: [number, number];
  c: V3;
  /** Its frame: a (its long axis, base to tip), b, n (the split's way: out of the cut). */
  a: V3;
  b: V3;
  n: V3;
  r: number;
}
const mkNut = (c: V3, tip: V3, cut: V3, r: number, rot: number, arm: [number, number]): Nut => {
  const a = nrm(tip);
  const b = nrm(crossV(cut, a));
  const n = crossV(a, b);
  return { c, a, b, n, r, rot, arm };
};
const NUTS: Nut[] = [
  mkNut([0.92, -0.66, 0.52], [0.5, -0.2, 0.84], [-0.3, -0.85, 0.4], 0.38, 0.25, [1, 0.8]),
  mkNut([1.34, -0.3, 1.0], [0.8, 0.1, 0.6], [-0.45, -0.8, 0.3], 0.33, -0.35, [0.85, 1]),
  mkNut([0.5, -0.12, 1.3], [-0.4, -0.1, 0.9], [0.3, -0.9, 0.45], 0.3, 0.6, [1, 0.7]),
];
const nq: V3 = [0, 0, 0];
/** A point in a nut's frame (along a, b, n), scaled by its size. */
function nutF(g: Nut, p: V3, o: V3): void {
  const x = p[0] - g.c[0];
  const y = p[1] - g.c[1];
  const z = p[2] - g.c[2];
  o[0] = (x * g.a[0] + y * g.a[1] + z * g.a[2]) / g.r;
  o[1] = (x * g.b[0] + y * g.b[1] + z * g.b[2]) / g.r;
  o[2] = (x * g.n[0] + y * g.n[1] + z * g.n[2]) / g.r;
}
/** A chestnut: a plump rounded body, flattened front to back, its base broad and its top drawn up to a tip. */
function nutD(g: Nut, p: V3): number {
  // far off, a bound: the nut lies within 1.25 r of its middle
  const dc = len3(p[0] - g.c[0], p[1] - g.c[1], p[2] - g.c[2]);
  if (dc > 1.8 * g.r) return dc - 1.3 * g.r;
  nutF(g, p, nq);
  const u = nq[0];
  // its profile turned round its long axis: a round broad base, drawn up to a point at its tip; flattened front to
  // back a little; the base cut flat (its pale scar)
  const rad = len2(nq[1], nq[2] / 0.86);
  // a plump round body, and a short nub of a tip
  const body = Math.sqrt(Math.max(0, 1 - (u / (u > 0 ? 0.95 : 1)) ** 2));
  const nub = u > 0.5 && u < 1.25 ? 0.42 * (1 - (u - 0.5) / 0.75) ** 1.1 : 0;
  const R0 = Math.max(body, nub);
  const d = (rad - R0) * 0.5;
  const ends = Math.max(-u - 0.9, u - 1.25);
  return Math.max(d, ends) * g.r;
}

// ——— the light: the three kernels (white-gold) and the fire under the pan (red, low) ———

/** Each kernel's light: just out of its split. */
const NUT_L: V3[] = NUTS.map((g) => [
  g.c[0] + g.n[0] * g.r * 1.1,
  g.c[1] + g.n[1] * g.r * 1.1,
  g.c[2] + g.n[2] * g.r * 1.1,
]);
const NUT_COL: RGB = [1.0, 0.72, 0.36];
const FIRE_L: V3 = [0.2, -0.6, 0.02];
const FIRE_COL: RGB = [1.0, 0.34, 0.1];
/** All the warm light at p (normal n): the kernels' and the fire's, each N·L and an inverse square; `skip` a nut that
 *  is p's own (it doesn't light itself). */
function warmAt(p: V3, n: V3, skip = -1, wrap = 0.1): RGB {
  let r = 0;
  let g = 0;
  let b = 0;
  for (let i = 0; i < 3; i++) {
    if (i === skip) continue;
    const lp = NUT_L[i];
    const dx = lp[0] - p[0];
    const dy = lp[1] - p[1];
    const dz = lp[2] - p[2];
    const d2 = dx * dx + dy * dy + dz * dz;
    const nl = (n[0] * dx + n[1] * dy + n[2] * dz) / (Math.sqrt(d2) || 1);
    const k = clamp((nl + wrap) / (1 + wrap), 0, 1) / (0.25 + 2.2 * d2);
    r += NUT_COL[0] * k;
    g += NUT_COL[1] * k;
    b += NUT_COL[2] * k;
  }
  const dx = FIRE_L[0] - p[0];
  const dy = FIRE_L[1] - p[1];
  const dz = FIRE_L[2] - p[2];
  const d2 = dx * dx + dy * dy + dz * dz;
  const nl = (n[0] * dx + n[1] * dy + n[2] * dz) / (Math.sqrt(d2) || 1);
  const k = (0.9 * clamp((nl + 0.3) / 1.3, 0, 1)) / (1 + 0.5 * d2);
  r += FIRE_COL[0] * k;
  g += FIRE_COL[1] * k;
  b += FIRE_COL[2] * k;
  return [r, g, b];
}
/** A material lit by the warm light and the night's cold fill. */
const lit = (alb: RGB, w: RGB, amb: number): RGB => [
  alb[0] * (amb * 0.6 + 2.2 * w[0]),
  alb[1] * (amb * 0.8 + 2.2 * w[1]),
  alb[2] * (amb * 1.4 + 2.2 * w[2]),
];

// ——— the backdrop: the street's stone wall and a thin edge of cobbles ———

const WALL_Y = 3.4;
const GROUND_Z = -0.55;

function backPx(x: number, y: number, o: Float32Array): void {
  const d = CAM.ray(x, y);
  const tw = (WALL_Y - EYE[1]) / d[1];
  const pz = EYE[2] + d[2] * tw;
  let c: RGB;
  if (pz > GROUND_Z) c = wall([EYE[0] + d[0] * tw, WALL_Y, pz]);
  else {
    const tg = (GROUND_Z - EYE[2]) / d[2];
    c = cobbles([EYE[0] + d[0] * tg, EYE[1] + d[1] * tg, GROUND_Z]);
  }
  put(o, c);
}

/** Big rough-dressed stone blocks in courses, their joints deep; the fire's and the kernels' warm on their faces,
 *  falling away up the wall into the street's cold. */
function wall(p: V3): RGB {
  const u = p[0];
  const v = p[2];
  const ch = 0.86;
  const row = Math.floor((v + 0.3) / ch);
  const bw = 1.3 + 0.6 * hash(row, 4);
  const off = hash(row, 7) * bw;
  const col = Math.floor((u + off) / bw);
  const fu = (u + off) / bw - col;
  const fv = (v + 0.3) / ch - row;
  const id = hash(col, row + 30);
  let alb: RGB = lerp3([66, 60, 58], [112, 100, 88], 0.5 * id + 0.5 * fbm(u * 1.5 + id * 5, v * 1.5, 3));
  alb = mul3(alb, 0.8 + 0.3 * fbm(u * 6, v * 6 + id, 3));
  // each block's face rough and domed: its normal leans out at its edges
  const eu = Math.min(fu, 1 - fu) * bw;
  const ev = Math.min(fv, 1 - fv) * ch;
  const e = Math.min(eu, ev);
  let n: V3 = [0, -1, 0];
  if (e < 0.12) {
    const k = 0.7 * (1 - e / 0.12);
    n = nrm(eu < ev ? [(fu < 0.5 ? -1 : 1) * k, -1, 0] : [0, -1, (fv < 0.5 ? -1 : 1) * k]);
  }
  const w = warmAt(p, n, -1, 0.4);
  let c = lit(alb, mul3(w, 2.4), 0.1);
  c = add3(c, [6, 10, 24], 1);
  // the joints: deep and dark
  if (e < 0.035) c = mul3(c, 0.2 + 0.4 * (e / 0.035));
  return c;
}

/** The cobbles: a thin edge of rounded setts, the fire's warm on their tops. */
function cobbles(p: V3): RGB {
  const s = 0.5;
  const row = Math.floor(p[1] / s);
  const off = (row & 1) * 0.5 * s;
  const col = Math.floor((p[0] + off) / s);
  const fu = (p[0] + off) / s - col - 0.5;
  const fv = p[1] / s - row - 0.5;
  const r = len2(fu, fv);
  const id = hash(col, row + 50);
  const alb: RGB = lerp3([46, 44, 50], [70, 64, 64], id);
  const n = nrm([fu * 1.4, fv * 1.4, 1]);
  const w = warmAt(p, n, -1, 0.3);
  let c = lit(alb, mul3(w, 2.2), 0.14);
  c = add3(c, [6, 10, 24], 1);
  if (r > 0.46) c = mul3(c, 0.45);
  return c;
}

// ——— the pan: a broad, shallow iron pan, its floor perforated over the fire, a rolled rim ———

const PAN_R = 2.2;
const FLOOR_Z = -0.2;
function panD(p: V3): number {
  const r = len2(p[0], p[1]);
  const floor = Math.max(r - PAN_R, Math.abs(p[2] - FLOOR_Z) - 0.03);
  const wallD = Math.max(Math.abs(r - PAN_R) - 0.03, p[2], FLOOR_Z - p[2]);
  const rim = len2(r - PAN_R - 0.02, p[2]) - 0.06;
  return Math.min(floor, wallD, rim);
}
/** A hole of the perforated floor at a point: [how far inside (> 0 inside), its id]. One ring of six holes of
 *  varied size, 0.6 out from the middle. */
const HOLE_RING = 0.6;
const HOLES = 6;
const HOLE_TURN = 0.37;
function holeAt(x: number, y: number): [number, number] {
  if (Math.round(len2(x, y) / HOLE_RING) !== 1) return [-1, 0];
  const k = Math.round((Math.atan2(y, x) / (2 * Math.PI)) * HOLES + HOLE_TURN);
  const ha = ((k - HOLE_TURN) / HOLES) * 2 * Math.PI;
  const hx = Math.cos(ha) * HOLE_RING;
  const hy = Math.sin(ha) * HOLE_RING;
  return [0.09 + 0.08 * hash(k, 3) - len2(x - hx, y - hy), hash(1, k)];
}
/** Black iron, blued and oily from the heat: its holes glowing with the fire under it, red to orange-white; the warm
 *  of the kernels and the fire on its rim and floor. */
function shadePan(p: V3, n: V3, d: V3): RGB {
  const r = len2(p[0], p[1]);
  const onFloor = Math.abs(p[2] - FLOOR_Z - 0.03) < 0.01 && r < PAN_R - 0.04;
  let alb: RGB = lerp3([34, 30, 32], [58, 52, 54], fbm(p[0] * 3, p[1] * 3, 3));
  if (onFloor) {
    const [h, id] = holeAt(p[0], p[1]);
    if (h > 0) {
      // the fire through the hole, hotter the nearer the middle
      const heat = (0.55 + 0.45 * id) * (1 - 0.6 * smooth(0, PAN_R, r)) * smooth(0, 0.04, h);
      return heat > 0.5
        ? lerp3([420, 120, 30], [620, 420, 160], (heat - 0.5) / 0.5)
        : lerp3([90, 16, 6], [420, 120, 30], heat / 0.5);
    }
    // a red-hot lip round each hole
    if (h > -0.03) alb = add3(alb, [200, 50, 14], (1 + h / 0.03) * 0.9);
    // soot and ash on the floor, scorched round the fire
    alb = lerp3(alb, [70, 60, 56], 0.4 * smooth(0.55, 0.8, fbm(p[0] * 5 + 3, p[1] * 5, 3)));
  }
  const w = warmAt(p, n, -1, 0.2);
  let c = lit(alb, w, 0.2);
  // the fire's glow on the floor round the holes (it's hot), banked low
  if (onFloor) {
    const pr = len2(p[0] - FIRE_L[0], p[1] - FIRE_L[1]);
    c = add3(c, [180, 50, 14], 0.45 * (1 - smooth(0.3, PAN_R, r)) + 0.5 * (1 - smooth(0.9, 1.05, pr)));
  }
  // the iron's oily sheen: the kernels mirrored as hard gold glints
  const rv = reflect(d, n);
  for (const lp of NUT_L) c = add3(c, [700, 520, 260], Math.max(0, cosTo(rv, p, lp)) ** 90 * 0.9);
  return c;
}

// ——— the spatula: its blade swept across the pan, its front edge lifted under the chestnuts, its neck and steel
// handle up to the top left ———

/** The blade's frame: its middle, along (towards its front edge), across, its face's normal. */
const BC: V3 = [-0.12, -0.78, FLOOR_Z + 0.3];
const BU: V3 = nrm([1, 0.22, 0.36]);
const BV: V3 = nrm(crossV([0, 0, 1], BU));
const BN: V3 = crossV(BU, BV);
const BLU = 0.92;
const BLV = 0.7;
const BLT = 0.018;
const NECK0: V3 = [BC[0] - BU[0] * BLU, BC[1] - BU[1] * BLU, BC[2] - BU[2] * BLU];
const NECK1: V3 = [NECK0[0] - 0.45, NECK0[1] - 0.1, NECK0[2] + 0.42];
const HAND1: V3 = [NECK1[0] - 2.4, NECK1[1] - 0.7, NECK1[2] + 1.5];
const bq: V3 = [0, 0, 0];
function bladeF(p: V3, o: V3): void {
  const x = p[0] - BC[0];
  const y = p[1] - BC[1];
  const z = p[2] - BC[2];
  o[0] = x * BU[0] + y * BU[1] + z * BU[2];
  o[1] = x * BV[0] + y * BV[1] + z * BV[2];
  o[2] = x * BN[0] + y * BN[1] + z * BN[2];
}
function bladeD(p: V3): number {
  bladeF(p, bq);
  // a broad blade, its front corners rounded, a little dished across (its sides turned up)
  const r = 0.12;
  const qx = Math.abs(bq[0]) - BLU + r;
  const qy = Math.abs(bq[1]) - BLV + r;
  const out = len2(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  const dish = 0.06 * (bq[1] / BLV) ** 2;
  return Math.max(out, Math.abs(bq[2] - dish) - BLT);
}
/** The distance from p to the segment a-b; where along it the nearest point lies is left in segT. */
let segT = 0;
function segD(p: V3, a: V3, b: V3): number {
  const ex = b[0] - a[0];
  const ey = b[1] - a[1];
  const ez = b[2] - a[2];
  const t = clamp(((p[0] - a[0]) * ex + (p[1] - a[1]) * ey + (p[2] - a[2]) * ez) / (ex * ex + ey * ey + ez * ez), 0, 1);
  segT = t;
  return len3(p[0] - a[0] - ex * t, p[1] - a[1] - ey * t, p[2] - a[2] - ez * t);
}
const neckD = (p: V3): number => segD(p, NECK0, NECK1) - 0.08;
function handleD(p: V3): number {
  const d = segD(p, NECK1, HAND1);
  return d - (0.11 + 0.04 * smooth(0, 0.25, segT));
}

/** The steel: mirror-dark, the kernels mirrored white-gold in it, the street's cold above, hot rims at its edges;
 *  brushed along the blade. */
function shadeSteel(p: V3, n: V3, d: V3, edgeHot: number, isBlade: boolean): RGB {
  const rv = reflect(d, n);
  // the environment, hard-edged: the cold sky above (near-black), the warm-lit wall as a bright band, the dark pan
  // with its fire below
  let c: RGB =
    rv[2] > 0.3
      ? lerp3([40, 48, 80], [6, 8, 16], smooth(0.3, 0.7, rv[2]))
      : rv[2] > -0.05
        ? lerp3([380, 250, 170], [200, 120, 80], smooth(-0.05, 0.3, rv[2]))
        : lerp3([20, 14, 16], [110, 40, 18], smooth(-0.05, -0.6, rv[2]));
  // the kernels in it: each a hard white-gold disc where the mirror ray meets it
  for (let i = 0; i < 3; i++) {
    const g = NUTS[i];
    const ox = p[0] - g.c[0];
    const oy = p[1] - g.c[1];
    const oz = p[2] - g.c[2];
    const b = ox * rv[0] + oy * rv[1] + oz * rv[2];
    const cc = ox * ox + oy * oy + oz * oz - g.r * g.r * 0.9;
    if (b < 0 && b * b - cc > 0) {
      // which side of the nut: its split (gold) or its shell (dark brown with a hot edge)
      const t = -b - Math.sqrt(b * b - cc);
      const hx = ox + rv[0] * t;
      const hy = oy + rv[1] * t;
      const hz = oz + rv[2] * t;
      const fac = (hx * g.n[0] + hy * g.n[1] + hz * g.n[2]) / g.r;
      c = fac > 0.25 ? [720, 560, 300] : [90, 40, 22];
    }
  }
  // one bold hard stripe of the lit wall across the blade's face (bq stays in the blade's frame for the brushing)
  bladeF(p, bq);
  const sk = bq[0] * 0.55 + bq[1] * 0.85;
  if (isBlade && edgeHot < 1 && Math.abs(bq[2]) < BLT + 0.08 && sk > 0.05 && sk < 0.2) {
    c = add3(c, [300, 230, 170], 0.9);
  }
  // the warm light on the steel's own face (it's a little rough)
  const w = warmAt(p, n, -1, 0.1);
  c = add3(c, [w[0] * 60, w[1] * 50, w[2] * 44], 1);
  // the kernels' light as hard highlights (a mirror's sharp sun)
  for (const lp of NUT_L) c = add3(c, [760, 600, 340], Math.max(0, cosTo(rv, p, lp)) ** 30);
  // brushed
  c = mul3(c, 0.88 + 0.2 * fbm(bq[0] * 2, bq[1] * 60, 2));
  // hot rims on the edges turned to the light
  const nv = Math.max(0, -dot(d, n));
  c = add3(c, [700, 380, 140], edgeHot * (0.4 + 0.6 * (1 - nv) ** 2));
  return c;
}

/** A chestnut: its shell glossy mahogany, finely striped, a pale rough patch at its base; split across its front in
 *  an X, the four flaps curled back from the kernel, which glows white-gold at its heart through gold to a deep
 *  amber in its wrinkles; the papery inner skin a hot tan lip round it. Lit by the other two and the fire below. */
function shadeNut(i: number, p: V3, n: V3, d: V3): RGB {
  const g = NUTS[i];
  nutF(g, p, nq);
  const u = nq[0];
  const v = nq[1];
  const w = nq[2];
  // the split: an X cut across the front, burst open: two crossed cracks, wide at the middle, tapering to their
  // ragged ends, the kernel glowing in them
  const rho = len2(u, v);
  const jag = 0.05 * (fbm(u * 9 + i * 7, v * 9, 2) - 0.5);
  const ca = Math.cos(Math.PI / 4 + g.rot);
  const sa = Math.sin(Math.PI / 4 + g.rot);
  // each crack's distance across (a) and along (l): one arm's across is the other's along
  const a1 = Math.abs(u * ca + v * sa);
  const a2 = Math.abs(u * sa - v * ca);
  const l1 = a2;
  const l2 = a1;
  // (one arm longer than the other, the split torn unevenly, wide open at its middle)
  const wid = (l: number, k: number): number => 0.13 * (1 - l / (0.78 * k)) + 0.025;
  const crack = Math.max(wid(l1, g.arm[0]) - a1, wid(l2, g.arm[1]) - a2, 0.2 - rho) + jag * 1.6;
  const open = w > 0 && crack > 0 && l1 < 0.78 * g.arm[0] && l2 < 0.78 * g.arm[1];
  if (open) {
    // the kernel: wrinkled, glowing; white-hot at the cross's middle
    const wr = fbm(u * 6 + i * 3, v * 6, 3);
    const groove = Math.abs(wr - 0.5) < 0.04;
    const heat = (1 - smooth(0, 0.6, rho)) * (0.8 + 0.3 * wr) * smooth(0, 0.05, crack);
    let c: RGB =
      heat > 0.7
        ? lerp3([560, 320, 80], [780, 700, 460], (heat - 0.7) / 0.3)
        : lerp3([260, 80, 14], [560, 320, 80], heat / 0.7);
    if (groove) c = mul3(c, 0.7);
    return c;
  }
  // the shell
  // dark mahogany, striped along its length in lighter brown
  const st = Math.sin(v * 16 + w * 6 + fbm(u * 4, v * 4, 2) * 4);
  let alb: RGB = st > 0.55 ? [128, 62, 30] : lerp3([52, 20, 10], [92, 40, 20], 0.5 + 0.5 * st);
  // its base: a pale rough patch
  if (u < -0.45) alb = lerp3(alb, [196, 166, 122], smooth(-0.45, -0.55, u) * (0.75 + 0.25 * fbm(v * 20, w * 20, 2)));
  // the tip's little dry tuft
  if (u > 0.9) alb = [168, 136, 100];
  // the split's lips: the shell curled back off it, a pale tan underside showing, a dark crease beyond
  const lipD = -crack;
  const flap = w > 0 && lipD < 0.13 && l1 < 0.86 * g.arm[0] && l2 < 0.86 * g.arm[1];
  if (flap) alb = lipD < 0.06 ? [210, 150, 90] : lerp3(alb, [30, 12, 8], 0.7);
  const wl = warmAt(p, n, i, 0.15);
  let c = lit(alb, mul3(wl, 0.6), 0.18);
  // its own kernel's light on the curled flaps
  if (flap && lipD < 0.06) c = add3(c, [520, 300, 110], 0.9 * (1 - lipD / 0.06));
  // gloss: the other kernels and the fire as hard highlights, and the cold sky's sheen on top
  const rv = reflect(d, n);
  for (let j = 0; j < 3; j++) {
    if (j !== i) c = add3(c, [700, 560, 300], Math.max(0, cosTo(rv, p, NUT_L[j])) ** 24 * 1.1);
  }
  // the street's cold sky as a hard window on its top, a hot rim of the fire under it
  if (rv[2] > 0.78) c = add3(c, [120, 140, 190], 0.35);
  const nv = Math.max(0, -dot(d, n));
  c = add3(c, [420, 160, 60], (1 - nv) ** 2.5 * smooth(0.1, -0.6, n[2]));
  return c;
}

// ——— tracing ———

const ID_PAN = 1;
const ID_BLADE = 2;
const ID_NECK = 3;
const ID_HANDLE = 4;
const ID_NUT = 10;

function sceneD(p: V3): number {
  let d = Math.min(panD(p), bladeD(p), neckD(p), handleD(p));
  for (const g of NUTS) d = Math.min(d, nutD(g, p));
  return d;
}
/** Which part a hit point is on: the nearest. */
function partAt(p: V3): number {
  const ds = [panD(p), bladeD(p), neckD(p), handleD(p), nutD(NUTS[0], p), nutD(NUTS[1], p), nutD(NUTS[2], p)];
  let best = 0;
  for (let i = 1; i < ds.length; i++) if (ds[i] < ds[best]) best = i;
  return best < 4 ? best + ID_PAN : ID_NUT + best - 4;
}

function sample(x: number, y: number): Sample | null {
  const d = CAM.ray(x, y);
  const t = march(sceneD, EYE, d, 2.5, 14, 0.0008, 200);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
  const id = partAt(p);
  const n = normalAt(sceneD, p, 0.0012);
  if (id === ID_PAN) return { id, c: shadePan(p, n, d) };
  if (id === ID_BLADE) {
    bladeF(p, bq);
    // the front edge hot (the kernels just over it), the side edges a little
    const edge = smooth(BLU - 0.07, BLU, bq[0]) * 1.3 + 0.6 * smooth(BLV - 0.05, BLV, Math.abs(bq[1]));
    return { id, c: shadeSteel(p, n, d, edge, true) };
  }
  if (id === ID_NECK) return { id, c: shadeSteel(p, n, d, 0.6, false) };
  if (id === ID_HANDLE) return { id, c: shadeSteel(p, n, d, 0.5, false) };
  return { id, c: shadeNut(id - ID_NUT, p, n, d) };
}
function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (lo === 0) return 3;
  if (lo === ID_BLADE && hi === ID_NECK) return 1.2;
  if (lo === ID_NECK && hi === ID_HANDLE) return 1.6;
  if (lo === ID_PAN) return 2.2;
  return 2.4;
}

// ——— the smoke: a few crisp inked curls off the split shells ———

function smoke(ctx: Ctx): void {
  const curls: [number, number, number][] = [
    [0, 1, 88],
    [1, -1, 80],
    [2, 1, 76],
  ];
  ctx.save();
  ctx.lineJoin = 'round';
  for (const [i, dir, hgt] of curls) {
    const g = NUTS[i];
    const [x0, y0] = CAM.proj([g.c[0], g.c[1], g.c[2]]);
    const N = 36;
    const cx: number[] = [];
    const cy: number[] = [];
    const hw: number[] = [];
    for (let k = 0; k <= N; k++) {
      const u = k / N;
      cx.push(x0 - 46 * u + dir * 12 * Math.sin(u * Math.PI * 2.2) * (0.3 + u));
      cy.push(y0 - hgt * u);
      hw.push(11 * (1 - u) ** 0.8 + 5 * Math.sin(Math.PI * u) * (1 - u) ** 0.3);
    }
    const side = (k0: number): Pt[] => {
      const out: Pt[] = [];
      for (let k = 0; k <= N; k++) {
        const a = Math.max(0, k - 1);
        const b = Math.min(N, k + 1);
        const l = Math.hypot(cx[b] - cx[a], cy[b] - cy[a]) || 1;
        out.push([cx[k] - ((cy[b] - cy[a]) / l) * hw[k] * k0, cy[k] + ((cx[b] - cx[a]) / l) * hw[k] * k0]);
      }
      return out;
    };
    const Lp = side(1);
    const Rp = side(-1).reverse();
    ctx.beginPath();
    [...Lp, ...Rp].forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    const gr = ctx.createLinearGradient(0, y0, 0, y0 - hgt);
    gr.addColorStop(0, '#ffa860');
    gr.addColorStop(0.5, '#c88c74');
    gr.addColorStop(1, '#7a6a80');
    ctx.fillStyle = gr;
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  ctx.restore();
}

const [LX, LY] = CAM.proj(NUT_L[0]);
const L = keyLight({
  x: LX,
  y: LY,
  col: '#ffb040',
  reach: 300,
  dark: '#07080f',
  fill: '#1c2448',
  hot: '#fff0c8',
  rimCol: '#ffc070',
});

export const SPATULA_CARD: CardSceneSpec = {
  id: 'spatula',
  frame: 'window',
  motion: 'still',
  focus: { x: 300, y: 150, r: 120 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, backPx);
        L.surround(ctx, 0.2);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        smoke(ctx);
        traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 3, sample, inkW, hex(INK), 90);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.08, sat: 0.06 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.5),
};

registerCardScene(SPATULA_CARD);
