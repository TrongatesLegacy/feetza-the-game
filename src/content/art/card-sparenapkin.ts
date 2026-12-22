// Sprouting Slice's card (Common: a still; the topping was Spare Napkin until Tron's direction, 2026-12-22: "come up
// with a new name and idea"; its id stays `sparenapkin`). The topping grows back the first slice lost each wave, so the
// picture is a slice growing: a terracotta flowerpot on a kitchen windowsill bench in the morning sun, and out of its
// soil a fresh pizza slice has sprouted point-up, its crust still half in the earth, the soil heaved and cracked round
// it, two seed leaves opening at its foot. No foot, no other props.
//
// One named light: the morning sun through a window off the frame's left, low and a little in front, warm. It comes
// through the window's panes, so it lands as a hard window-shaped patch on the bench and the wall, crossed by the
// mullion's shadow, with the pot's shadow thrown back and right; the room's cool daylight fills the shade. The slice's
// cheese face is the brightest read (form.ts: a cream-gold crown, saturated gold, a browned amber shade); the pot is
// matte terracotta, wheel-ringed, with a white mineral bloom, its right third in shade turning red-brown to plum.
//
// Per pixel in one 3D scene, traced with march.ts and inked.

import { type CardSceneSpec } from '../../art/scene/card';
import { dither, formTone, rampOf, sheen } from '../../art/scene/form';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, camera, march, normalAt, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, smooth } from '../../art/scene/pixels';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#0c0806';
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
const nrm = (v: V3): V3 => {
  const l = len3(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const reflect = (d: V3, n: V3): V3 => {
  const k = 2 * dot(d, n);
  return [d[0] - k * n[0], d[1] - k * n[1], d[2] - k * n[2]];
};
const smin = (a: number, b: number, k: number): number => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return b + (a - b) * h - k * h * (1 - h);
};

// ——— the camera: near eye level, a little above the pot's rim (world units: z up, y away) ———

const CAM = camera({ cx: 280, cy: 252, k: 710, pitch: (20 * Math.PI) / 180, dist: 7.4 });
const EYE = CAM.eye;

// ——— the sun: through a window off the left, low and a little in front ———

const SUN: V3 = nrm([-0.74, -0.5, 0.5]);
const SUNC: RGB = [1.0, 0.86, 0.64];
/** The light's cross-section: two axes square to it, so the window's panes are a rectangle in (u, v). */
const SU = nrm(cross(SUN, [0, 0, 1]));
const SV = cross(SU, SUN);
const HERO_C: V3 = [0, 0.05, 1.1];
const U0 = dot(HERO_C, SU);
const V0 = dot(HERO_C, SV);
/** How much of the sun gets through the window to p (0…1): the panes' rectangle, its mullion and transom bars. */
function gate(p: V3): number {
  const u = dot(p, SU) - U0;
  const v = dot(p, SV) - V0;
  const e = 0.025;
  // the window: wide, the hero well inside it
  let g = smooth(-2.7 - e, -2.7 + e, u) * smooth(2.9 + e, 2.9 - e, u) * smooth(-3.2 - e, -3.2 + e, v) * smooth(1.9 + e, 1.9 - e, v);

  // the mullion between its two casements (u runs towards the left: its shadow falls left of the pot)
  g *= 1 - smooth(0.07 + e, 0.07 - e, Math.abs(u - 2.0));
  return g;
}

// ——— the pot and its saucer: a turned terracotta solid ———

const SAUCER_H = 0.085;
const POT_Z0 = 0.075;
const RIM_Z0 = 0.6;
const RIM_Z1 = 0.79;
const RIM_R = 0.77;
const IN_R = 0.7;
/** The body's radius at height z: a tapered cone. */
const bodyR = (z: number): number => 0.53 + ((0.69 - 0.53) * (z - POT_Z0)) / (RIM_Z0 - POT_Z0);
const SLOPE = Math.sqrt(1 + ((0.69 - 0.53) / (RIM_Z0 - POT_Z0)) ** 2);
function box2(x: number, y: number, bx: number, by: number, r: number): number {
  const qx = Math.abs(x) - bx + r;
  const qy = Math.abs(y) - by + r;
  return len2(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}
function potD(p: V3): number {
  const q = len2(p[0], p[1]);
  const z = p[2];
  const body = Math.max((q - bodyR(z)) / SLOPE, POT_Z0 - z, z - (RIM_Z0 + 0.05));
  const rim = box2(q - RIM_R / 2, z - (RIM_Z0 + RIM_Z1) / 2, RIM_R / 2, (RIM_Z1 - RIM_Z0) / 2, 0.03);
  const outer = smin(body, rim, 0.025);
  // hollow above the soil: the rim's inner wall shows its thickness
  const inner = Math.max(q - IN_R, RIM_Z0 + 0.02 - z);
  return Math.max(outer, -inner);
}
function saucerD(p: V3): number {
  const q = len2(p[0], p[1]);
  const z = p[2];
  const outer = Math.max((q - (0.7 + 0.13 * (z / SAUCER_H))) * 0.99, -z, z - SAUCER_H);
  const hollow = Math.max(q - (0.7 + 0.13 * (z / SAUCER_H)) + 0.035, 0.028 - z);
  return Math.max(outer, -hollow) - 0.004;
}

// ——— the slice: a wedge of pizza standing point-up out of the soil ———

/** Its tip, and its frame: A from the tip down towards the crust, B across, C out of its cheese face. */
const TIP: V3 = [-0.14, 0.26, 2.08];
const C_AX: V3 = nrm([0.24, -0.92, 0.32]);
/** Down and a little right (the tip leans to the window's sun), squared to the face. */
const DOWN: V3 = nrm([0.16, 0, -1]);
const A2: V3 = nrm([DOWN[0] - dot(DOWN, C_AX) * C_AX[0], DOWN[1] - dot(DOWN, C_AX) * C_AX[1], DOWN[2] - dot(DOWN, C_AX) * C_AX[2]]);
const B_AX: V3 = cross(C_AX, A2);
const SR = 1.3;
const BEND = 0.16;
const ROLL = 0.42;
const HA = (27 * Math.PI) / 180;
const HS = Math.sin(HA);
const HC = Math.cos(HA);
/** p in the slice's frame: [down from the tip, across, out of the face]. */
function sliceLocal(p: V3): V3 {
  const x = p[0] - TIP[0];
  const y = p[1] - TIP[1];
  const z = p[2] - TIP[2];
  const a = x * A2[0] + y * A2[1] + z * A2[2];
  // the tip curls a little towards us, as a shoot's tip hooks over
  const k = Math.max(0, 1 - a / SR);
  const b = x * B_AX[0] + y * B_AX[1] + z * B_AX[2];
  // and it sags a little across, as a soft slice does: its right side turns from the sun into a shade
  return [a, b, x * C_AX[0] + y * C_AX[1] + z * C_AX[2] - BEND * k * k + ROLL * b * b];
}
/** The wedge's sides, signed (negative inside), in its plane. */
function sideD(a: number, b: number): number {
  const px = Math.abs(b);
  const py = a;
  return HC * px - HS * py;
}
/** Where the crust's tube runs (its radius from the tip). */
const CR = SR - 0.085;
function sliceParts(p: V3): [number, number] {
  const [a, b, c] = sliceLocal(p);
  const r = len2(a, b);
  const side = sideD(a, b);
  // the body: the wedge (dough and cheese) a slab
  const d2 = Math.max(side, r - CR);
  const slab = Math.abs(c - 0.005) - 0.052;
  const body = len2(Math.max(d2, 0), Math.max(slab, 0)) + Math.min(Math.max(d2, slab), 0) - 0.008;
  // the crust: a puffed tube along the arc, cut off flat by the wedge's sides
  const th = Math.atan2(b, a);
  const puff = 0.098 + 0.014 * Math.sin(th * 23 + 0.6) + 0.01 * Math.sin(th * 41 + 2);
  const tube = len2((r - CR) * 0.95, (c - 0.018) * 1.12) - puff;
  const crust = Math.max(tube, side + 0.004);
  return [smin(body, crust, 0.03), crust];
}
function sliceD(p: V3): number {
  return sliceParts(p)[0];
}
/** The pepperoni on its face: (down, across, radius). */
const PEPS: [number, number, number][] = [
  [0.38, 0.0, 0.12],
  [0.76, -0.2, 0.15],
  [0.8, 0.24, 0.145],
];
function pepD(p: V3, i: number): number {
  const [a, b, c] = sliceLocal(p);
  const [pa, pb, pr] = PEPS[i];
  const q = len2(a - pa, b - pb);
  // a disc lying on the cheese, its rim curled up a little
  const top = 0.074 + 0.012 * smooth(pr * 0.55, pr, q);
  return box2(q - pr / 2, c - (top - 0.016), pr / 2, 0.016, 0.01) * 0.9;
}
function pepsD(p: V3): number {
  return Math.min(pepD(p, 0), pepD(p, 1), pepD(p, 2));
}

// ——— the soil, heaved round the slice's foot; the two seed leaves ———

const SOIL_Z = 0.745;
/** The crust's line where it meets the soil (world), for the heave. */
const CRUST_MID: V3 = [TIP[0] + A2[0] * CR, TIP[1] + A2[1] * CR, TIP[2] + A2[2] * CR];
function soilH(x: number, y: number): number {
  // clods
  let h = SOIL_Z + 0.022 * fbm(x * 9 + 3, y * 9, 2);
  // heaved up round the slice where it broke through, cracked
  const dx = x - CRUST_MID[0];
  const dy = y - CRUST_MID[1];
  const along = dx * B_AX[0] + dy * B_AX[1];
  const across = dx * -B_AX[1] + dy * B_AX[0];
  const heave = smooth(0.8, 0.3, Math.abs(along)) * smooth(0.42, 0.05, Math.abs(across)) * (0.75 + 0.5 * fbm(x * 6, y * 6, 2));
  h += 0.075 * heave;
  return h;
}
function soilD(p: V3): number {
  const q = len2(p[0], p[1]);
  return Math.max((p[2] - soilH(p[0], p[1])) * 0.7, q - IN_R - 0.01, RIM_Z0 - 0.05 - p[2]);
}

/** A seed leaf: its root at the soil, its axis out and up, its width across, cupped. */
interface Leaf {
  root: V3;
  ax: V3;
  side: V3;
  up: V3;
  len: number;
  wid: number;
}
function leafOf(root: V3, dir: V3, face: V3, len: number, wid: number): Leaf {
  const ax = nrm(dir);
  const side = nrm(cross(face, ax));
  const up = cross(ax, side);
  return { root, ax, side, up, len, wid };
}
const LEAVES: Leaf[] = [
  leafOf([-0.3, -0.3, 0.78], [-0.8, -0.3, 0.55], [-0.15, -0.45, 1], 0.78, 0.2),
  leafOf([0.36, -0.24, 0.78], [0.8, -0.32, 0.55], [0.15, -0.45, 1], 0.78, 0.2),
];
function leafD(p: V3, lf: Leaf): number {
  const x = p[0] - lf.root[0];
  const y = p[1] - lf.root[1];
  const z = p[2] - lf.root[2];
  const s = x * lf.ax[0] + y * lf.ax[1] + z * lf.ax[2];
  const w = x * lf.side[0] + y * lf.side[1] + z * lf.side[2];
  let u = x * lf.up[0] + y * lf.up[1] + z * lf.up[2];
  // cupped along its middle, its tip curling up a little
  u -= 4.0 * w * w - 0.25 * Math.max(0, s - lf.len * 0.4) ** 2;
  // the blade: an ellipse from a short stalk, fuller towards its tip
  const sc = s - lf.len * 0.55;
  const taper = 1 - 0.4 * clamp(sc / (lf.len * 0.47), 0, 1);
  const blade = (len2(sc / (lf.len * 0.47), w / (lf.wid * taper)) - 1) * Math.min(lf.wid * taper, lf.len * 0.45) * 0.8;
  const thick = Math.abs(u) - 0.012;
  const bl = Math.max(blade, thick);
  // the stalk: from under the soil to the blade
  const st = len3(Math.max(0, -s, s - lf.len * 0.15), w, u) - 0.03;
  return Math.min(bl, st) * 0.6;
}
function leavesD(p: V3): number {
  return Math.min(leafD(p, LEAVES[0]), leafD(p, LEAVES[1]));
}

// ——— the whole scene ———

const HB: V3 = [0, 0.05, 0.9];
function heroD(p: V3): number {
  const dc = len3(p[0] - HB[0], p[1] - HB[1], (p[2] - HB[2]) * 0.8);
  if (dc > 1.6) return dc - 1.5;
  let d = Math.min(potD(p), saucerD(p));
  if (p[2] > RIM_Z0 - 0.1) {
    d = Math.min(d, soilD(p), leavesD(p));
    if (p[2] > SOIL_Z - 0.12) d = Math.min(d, sliceD(p), pepsD(p));
  }
  return d;
}

// ——— shading ———

/** Whether the ray from p along l passes within r of c. */
function nearRay(p: V3, l: V3, c: V3, r: number): boolean {
  const ox = c[0] - p[0];
  const oy = c[1] - p[1];
  const oz = c[2] - p[2];
  const t = ox * l[0] + oy * l[1] + oz * l[2];
  if (t < -r) return false;
  return ox * ox + oy * oy + oz * oz - t * t < r * r;
}
/** The sun's share at p: through the window and not shadowed by the hero. */
function sunAt(p: V3): number {
  const g = gate(p);
  if (g <= 0) return 0;
  if (!nearRay(p, SUN, HB, 1.65)) return g;
  let t = 0.02;
  let s = 1;
  for (let i = 0; i < 70; i++) {
    const q: V3 = [p[0] + SUN[0] * t, p[1] + SUN[1] * t, p[2] + SUN[2] * t];
    if (q[2] > 2.3) break;
    const h = heroD(q);
    if (h < 0.0015) return 0;
    s = Math.min(s, (30 * h) / t);
    t += clamp(h * 0.9, 0.008, 0.25);
    if (t > 7) break;
  }
  return g * smooth(0, 1, s);
}
function toneOf(n: V3, lit: number, nv: number, o: { at: number; edge: number; shadeTop: number; drop: number; crown: number; ease: number; bounce: number }): number {
  const t = formTone(n, { ...o, key: SUN }, nv);
  const sT = formTone(n, { ...o, key: [-SUN[0], -SUN[1], -SUN[2]] as V3, at: 2, crown: 3 }, nv);
  return sT + (t - sT) * lit;
}
const FORM = { at: 0.12, edge: 0.06, shadeTop: 0.26, drop: 0.2, crown: 0.85, ease: 1.1, bounce: 0.35 };
/** The room's cool daylight on a face (from the window's sky, up and left), and a little warm bounce from the bench. */
function fill(n: V3): RGB {
  const sky = 0.5 + 0.5 * dot(n, nrm([-0.5, -0.4, 0.75]));
  const bench = Math.max(0, -n[2]);
  return [18 + 22 * sky + 26 * bench, 24 + 30 * sky + 16 * bench, 34 + 44 * sky + 8 * bench];
}
/** A cheap occlusion: how open p is along its normal. */
function openAt(p: V3, n: V3): number {
  const a = heroD([p[0] + n[0] * 0.05, p[1] + n[1] * 0.05, p[2] + n[2] * 0.05]);
  const b = heroD([p[0] + n[0] * 0.14, p[1] + n[1] * 0.14, p[2] + n[2] * 0.14]);
  return clamp(0.35 + 0.65 * (0.5 * (a / 0.05) + 0.5 * (b / 0.14)), 0.3, 1);
}

/** Terracotta: a pale apricot crown, orange, a brick red, red-brown and plum-brown in the shade. */
const CLAY = rampOf([
  [0, [30, 14, 18]],
  [0.2, [72, 28, 24]],
  [0.42, [138, 56, 34]],
  [0.62, [198, 96, 54]],
  [0.82, [250, 158, 100]],
  [1, [320, 246, 190]],
]);
function shadePot(p: V3, n: V3, d: V3, saucer: boolean): RGB {
  const nv = Math.max(0, -dot(d, n));
  const lit = sunAt(p);
  const q = len2(p[0], p[1]);
  const th = Math.atan2(p[1], p[0]);
  const z = p[2];
  let t = toneOf(n, lit, nv, { ...FORM, at: 0.2, crown: 0.9, ease: 1.0 });
  // the throwing rings: a few broad, shallow grooves round the body
  const ring = Math.sin(z * 46 + fbm(th * 2, z * 3, 2) * 2);
  t *= 0.975 + 0.025 * ring;
  let c = CLAY(t);
  // the clay's tooth and its firing: mottled, a few darker flashes
  c = mul3(c, 0.9 + 0.16 * fbm(th * 9, z * 14, 3));
  c = mul3(c, 1 - 0.14 * smooth(0.55, 0.7, fbm(th * 2.6 + 7, z * 3.2, 2)));
  // the white mineral bloom: chalky patches low on the body and under the rim, where water seeps through
  const bloomM = smooth(0.58, 0.68, fbm(th * 3.4 + 1, z * 5.5, 3)) * (smooth(0.45, 0.15, z) + smooth(0.62, 0.8, z) * smooth(0.86, 0.8, z)) * (saucer ? 0.7 : 1);
  c = lerp3(c, mul3([222, 214, 198], 0.25 + 0.95 * t), 0.45 * clamp(bloomM, 0, 1));
  // the inside of the rim: shaded, the soil's damp darkening it near the soil
  const inside = !saucer && q < IN_R + 0.02 && z > RIM_Z0;
  if (inside) c = mul3(c, 0.55 + 0.45 * smooth(SOIL_Z, SOIL_Z + 0.07, z));
  // the rim's top edge catches the sun as a hard pale line
  if (!saucer) c = add3(c, [120, 80, 50], smooth(0.012, 0.0, Math.abs(z - (RIM_Z1 - 0.012))) * lit * (inside ? 0.6 : 1));
  // a damp band at the foot
  if (!saucer) c = mul3(c, 0.8 + 0.2 * smooth(POT_Z0, POT_Z0 + 0.12, z));
  // the room's cool fill in the shade, the bench's warm bounce under the rim and low down
  const sh = 1 - smooth(-0.05, 0.3, dot(n, SUN)) * lit;
  c = add3(c, fill(n), sh * 0.8);
  c = mul3(c, openAt(p, n));
  // a matte sheen where it turns to the sun
  const [, bloom] = sheen(reflect(d, n), SUN, { core: 0.05, bloom: 0.45 });
  c = add3(c, [60, 34, 18], bloom * lit * 0.8);
  const dz = dither(p[0] * 90, p[2] * 90);
  return [c[0] + dz, c[1] + dz, c[2] + dz];
}

/** The soil: dark, crumbly, damp; its clods' sunward tops lit warm, a few white grit grains. */
function shadeSoil(p: V3, n: V3): RGB {
  const lit = sunAt(p);
  const x = p[0];
  const y = p[1];
  const f = fbm(x * 9 + 3, y * 9, 2);
  let alb: RGB = lerp3([34, 22, 16], [74, 50, 34], f);
  // cracks in the heave
  const crack = smooth(0.06, 0.0, Math.abs(fbm(x * 5 + 11, y * 5, 2) - 0.5)) * smooth(0.95, 1.0, p[2]);
  alb = mul3(alb, 1 - 0.75 * crack);
  // a few grains of grit
  const gx = Math.floor(x * 22);
  const gy = Math.floor(y * 22);
  const gh = hash(gx, gy);
  if (gh > 0.93) {
    const gc = len2(x * 22 - gx - 0.5, y * 22 - gy - 0.5);
    alb = lerp3(alb, [200, 190, 172], smooth(0.32, 0.2, gc));
  }
  const k = lit * Math.max(0, dot(n, SUN));
  let c: RGB = [alb[0] * (0.3 + 3.2 * k * SUNC[0]), alb[1] * (0.3 + 3.2 * k * SUNC[1]), alb[2] * (0.34 + 3.2 * k * SUNC[2])];
  c = add3(c, fill(n), 0.35);
  // the rim's shadow side darker, the slice's warm bounce near its foot
  const dc = len2(x - CRUST_MID[0], y - CRUST_MID[1]);
  c = add3(c, [60, 34, 8], smooth(0.5, 0.1, dc) * 0.5);
  return mul3(c, openAt(p, n));
}

/** Cheese: a cream-gold crown, saturated gold, a browned amber shade. */
const CHEESE = rampOf([
  [0, [60, 26, 10]],
  [0.25, [146, 76, 18]],
  [0.5, [224, 148, 38]],
  [0.75, [296, 226, 110]],
  [1, [390, 370, 290]],
]);
/** Baked crust: a pale gold crown to a deep toasted brown. */
const CRUST = rampOf([
  [0, [44, 18, 10]],
  [0.25, [110, 50, 18]],
  [0.5, [184, 102, 40]],
  [0.75, [232, 158, 78]],
  [1, [300, 236, 170]],
]);
function shadeSlice(p: V3, n: V3, d: V3): RGB {
  const nv = Math.max(0, -dot(d, n));
  const lit = sunAt(p);
  const [a, b, cc] = sliceLocal(p);
  const [, crustD] = sliceParts(p);
  const r = len2(a, b);
  const th = Math.atan2(b, a);
  const onCrust = crustD < 0.006 && r > CR - 0.11;
  const face = cc > 0.03 && !onCrust;
  let c: RGB;
  if (onCrust) {
    let t = toneOf(n, lit, nv, { ...FORM, at: 0.15 });
    t *= 0.8 + 0.12 * fbm(th * 30, cc * 30, 2);
    c = CRUST(t);
    // the oven's char: a few big leopard spots on its puffs
    const spot = smooth(0.66, 0.72, fbm(th * 18 + 4, cc * 14 + r * 6, 2));
    c = lerp3(c, mul3([36, 16, 10], 0.6 + 0.8 * t), spot * 0.8);
    // a flour dusting on its top
    c = add3(c, [40, 34, 26], smooth(0.6, 0.75, fbm(th * 40, cc * 40, 2)) * smooth(0, 0.08, cc) * 0.6);
  } else if (face) {
    // the cheese's melted relief: big soft lumps and a few browned blisters
    const lump = fbm(a * 7 + 2, b * 7, 3);
    // the melted relief turns the face's normal, so the lumps take the sun and the hollows fall away
    const e = 0.02;
    const ga = (fbm((a + e) * 7 + 2, b * 7, 3) - fbm((a - e) * 7 + 2, b * 7, 3)) / (2 * e);
    const gb = (fbm(a * 7 + 2, (b + e) * 7, 3) - fbm(a * 7 + 2, (b - e) * 7, 3)) / (2 * e);
    const nb = nrm([n[0] - 0.09 * (ga * A2[0] + gb * B_AX[0]), n[1] - 0.09 * (ga * A2[1] + gb * B_AX[1]), n[2] - 0.09 * (ga * A2[2] + gb * B_AX[2])]);
    let t = toneOf(nb, lit, nv, { ...FORM, at: 0.1, crown: 0.8, ease: 1.1 });
    t = clamp(t * (0.86 + 0.24 * lump), 0, 1);
    c = CHEESE(t);
    const blister = smooth(0.68, 0.74, fbm(a * 9 + 13, b * 9 + 5, 2));
    c = lerp3(c, mul3([150, 72, 20], 0.5 + 0.8 * t), blister * 0.7);
    c = lerp3(c, mul3([90, 40, 12], 0.5 + 0.8 * t), smooth(0.78, 0.82, fbm(a * 9 + 13, b * 9 + 5, 2)) * 0.6);
    // the sauce showing through at the edges and between lumps
    const sauce = smooth(0.05, 0.0, -sideD(a, b)) + smooth(0.42, 0.36, lump) * 0.6;
    c = lerp3(c, mul3([200, 40, 22], 0.35 + 0.9 * t), clamp(sauce, 0, 1) * 0.75);
    // grease glints: the sun in the melted cheese
    const [core, bloom] = sheen(reflect(d, n), SUN, { core: 0.07, bloom: 0.4 });
    c = add3(c, [560, 500, 380], core * lit * smooth(0.42, 0.58, lump));
    c = add3(c, [80, 50, 10], bloom * lit);
  } else {
    // the cut side: cheese over a red line of sauce over pale crumb
    const t = toneOf(n, lit, nv, FORM);
    const layer = cc;
    if (layer > 0.022) c = CHEESE(t * 0.95);
    else if (layer > 0.006) c = mul3([200, 46, 24], 0.3 + 0.85 * t);
    else c = mul3([236, 196, 140], 0.25 + 0.85 * t);
    c = mul3(c, 0.9 + 0.15 * fbm(a * 40, cc * 60, 2));
  }
  const sh = 1 - smooth(-0.05, 0.3, dot(n, SUN)) * lit;
  c = add3(c, fill(n), sh * 0.7);
  // the soil's damp, dark where it meets it
  c = mul3(c, 0.55 + 0.45 * smooth(soilH(p[0], p[1]), soilH(p[0], p[1]) + 0.06, p[2]));
  c = mul3(c, openAt(p, n));
  const dz = dither(p[0] * 90, p[2] * 90);
  return [c[0] + dz, c[1] + dz, c[2] + dz];
}
/** Pepperoni: deep red, its cupped rim browned, grease in its cup catching the sun. */
const PEP = rampOf([
  [0, [36, 6, 8]],
  [0.3, [96, 16, 14]],
  [0.6, [172, 38, 24]],
  [0.85, [218, 76, 44]],
  [1, [290, 170, 120]],
]);
function shadePep(p: V3, n: V3, d: V3, i: number): RGB {
  const nv = Math.max(0, -dot(d, n));
  const lit = sunAt(p);
  const [a, b] = sliceLocal(p);
  const [pa, pb, pr] = PEPS[i];
  const q = len2(a - pa, b - pb) / pr;
  let t = toneOf(n, lit, nv, { ...FORM, at: 0.1 });
  t *= 0.88 + 0.2 * fbm(a * 30 + i * 5, b * 30, 2);
  let c = PEP(t);
  // the fat's pale flecks, the charred curled rim
  c = lerp3(c, mul3([230, 140, 120], 0.3 + 0.8 * t), smooth(0.7, 0.76, fbm(a * 50 + i, b * 50, 2)) * 0.6);
  c = lerp3(c, mul3([40, 10, 8], 0.6 + 0.6 * t), smooth(0.78, 0.98, q) * 0.8);
  const [core, bloom] = sheen(reflect(d, n), SUN, { core: 0.08, bloom: 0.35 });
  c = add3(c, [300, 220, 170], core * lit * smooth(0.7, 0.4, q) * 0.5);
  c = add3(c, [70, 20, 10], bloom * lit);
  const sh = 1 - smooth(-0.05, 0.3, dot(n, SUN)) * lit;
  c = add3(c, fill(n), sh * 0.5);
  return c;
}
/** Seed leaves: a yellow-green crown to a deep blue-green shade, a pale midrib, a waxy sheen. */
const LEAF = rampOf([
  [0, [14, 40, 32]],
  [0.25, [32, 84, 44]],
  [0.5, [68, 142, 44]],
  [0.75, [118, 182, 50]],
  [1, [196, 234, 112]],
]);
function shadeLeaf(p: V3, n: V3, d: V3, lf: Leaf): RGB {
  // the face we see: its normal turned towards the eye (a thin blade is lit through from either side)
  const nn: V3 = dot(n, d) > 0 ? [-n[0], -n[1], -n[2]] : n;
  const nv = Math.max(0, -dot(d, nn));
  const lit = sunAt(p);
  const x = p[0] - lf.root[0];
  const y = p[1] - lf.root[1];
  const z = p[2] - lf.root[2];
  const s = x * lf.ax[0] + y * lf.ax[1] + z * lf.ax[2];
  const w = x * lf.side[0] + y * lf.side[1] + z * lf.side[2];
  let t = toneOf(nn, lit, nv, { ...FORM, at: 0.08, crown: 0.85 });
  // the sun through the blade from behind keeps it a lit green, never black
  t = Math.max(t, 0.32 * lit);
  let c = LEAF(t);
  // its edges and its base a shade deeper, where the blade turns and where it meets the soil
  c = mul3(c, (0.72 + 0.28 * smooth(lf.wid * 0.95, lf.wid * 0.3, Math.abs(w))) * (0.6 + 0.4 * smooth(0.0, lf.len * 0.3, s)));
  // the midrib, pale, and a few side veins
  c = lerp3(c, mul3([200, 236, 150], 0.4 + 0.7 * t), smooth(0.014, 0.004, Math.abs(w)) * smooth(lf.len * 0.95, lf.len * 0.2, s) * 0.8);
  const vein = Math.abs(Math.sin((s - Math.abs(w) * 1.3) * 26));
  c = mul3(c, 1 - 0.1 * smooth(0.15, 0.0, vein) * smooth(0.02, 0.05, Math.abs(w)));
  const [core, bloom] = sheen(reflect(d, nn), SUN, { core: 0.09, bloom: 0.4 });
  c = add3(c, [380, 400, 300], core * lit);
  c = add3(c, [40, 60, 20], bloom * lit);
  const sh = 1 - smooth(-0.05, 0.3, dot(nn, SUN)) * lit;
  c = add3(c, fill(nn), sh * 0.5);
  return c;
}

// ——— the bench and the wall ———

const WALL_Y = 1.05;
const BENCH_FRONT = -1.35;
/** The bench: scrubbed pine boards running back to the wall, each its own tone, their seams dark. */
function benchAlb(x: number, y: number): RGB {
  const BW = 0.5;
  const k = Math.floor((x + 0.25) / BW);
  const fu = (x + 0.25) / BW - k;
  const gr = Math.sin(x * 40 + fbm(x * 3 + k * 7, y * 0.7, 3) * 6);
  let alb: RGB = mul3(lerp3([140, 106, 74], [186, 148, 108], 0.5 + 0.4 * gr), (0.86 + 0.24 * hash(k, 5)) * (0.9 + 0.2 * fbm(x * 3 + k, y * 2, 3)));
  // a knot or two
  const kn = len2((x - 1.35) * 1.0, (y - 0.9) * 0.5);
  alb = mul3(alb, 1 - 0.45 * smooth(0.12, 0.04, kn));
  alb = mul3(alb, 1 - 0.7 * smooth(0.035, 0.012, Math.min(fu, 1 - fu)));
  return alb;
}
function shadeBench(p: V3): RGB {
  const x = p[0];
  const y = p[1];
  const alb = benchAlb(x, y);
  const n: V3 = [0, 0, 1];
  const s = sunAt(p);
  const k = s * Math.max(0, dot(n, SUN));
  let c: RGB = [alb[0] * (0.28 + 2.2 * k * SUNC[0]), alb[1] * (0.3 + 2.2 * k * SUNC[1]), alb[2] * (0.36 + 2.2 * k * SUNC[2])];
  c = add3(c, [alb[0] * 0.08, alb[1] * 0.1, alb[2] * 0.16], 1);
  // the sun's sheen on the scrubbed boards in front of the pot
  const d = nrm([x - EYE[0], y - EYE[1], -EYE[2]]);
  const [, bloom] = sheen(reflect(d, n), SUN, { core: 0.05, bloom: 0.3 });
  c = add3(c, [70, 50, 26], bloom * s);
  // the saucer's contact dark and a soft occlusion round it; soil crumbs knocked out on the boards
  const q = len2(x, y);
  c = mul3(c, 0.35 + 0.65 * smooth(0.83, 0.97, q));
  c = mul3(c, 0.8 + 0.2 * smooth(0.8, 1.35, q));
  for (const [cx, cy, r] of CRUMBS) {
    const dd = len2(x - cx, (y - cy) * 1.2);
    if (dd < r) c = lerp3(c, mul3([60, 40, 28], 0.6 + 1.6 * s), smooth(r, r * 0.6, dd));
  }
  // the wall's corner: a soft shade along the back
  c = mul3(c, 0.7 + 0.3 * smooth(WALL_Y, WALL_Y - 0.5, y));
  return c;
}
const CRUMBS: [number, number, number][] = [
  [-1.0, -0.36, 0.045],
  [-1.12, -0.08, 0.03],
  [1.02, -0.5, 0.036],
  [-0.86, -0.72, 0.026],
];
/** The bench's front edge: its rounded nosing and apron, in shade. */
function shadeApron(p: V3): RGB {
  const alb = benchAlb(p[0], p[2] * 0.2);
  const z = p[2];
  const s = sunAt(p);
  const k = s * Math.max(0, -SUN[1]);
  let c: RGB = [alb[0] * (0.16 + 1.6 * k), alb[1] * (0.15 + 1.6 * k * 0.86), alb[2] * (0.16 + 1.6 * k * 0.64)];
  // the nosing's lit top edge
  c = add3(c, [120, 90, 54], smooth(-0.05, -0.01, z) * s);
  return mul3(c, 0.6 + 0.4 * smooth(-0.4, -0.05, z));
}
/** The wall: cool blue-grey lime plaster, its trowel sweeps picked out, warm and bright inside the window's patch. */
function shadeWall(p: V3): RGB {
  const x = p[0];
  const z = p[2];
  // shiplap boards, each its own tone of sage paint, worn to the grey wood here and there
  const BH = 0.56;
  const bi = Math.floor(z / BH);
  const fz = z / BH - bi;
  const grain = fbm(x * 0.9 + bi * 9, z * 14, 2);
  let alb: RGB = mul3([86, 112, 100], (0.88 + 0.16 * hash(bi, 11)) * (0.93 + 0.1 * grain));
  const wear = smooth(0.6, 0.7, fbm(x * 2.4 + bi * 5, z * 9, 3)) * (0.4 + 0.6 * smooth(0.25, 0.0, fz));
  alb = lerp3(alb, mul3([118, 120, 108], 0.85 + 0.2 * grain), wear * 0.6);
  const n: V3 = [0, -1, 0];
  const s = sunAt(p);
  const k = s * Math.max(0, dot(n, SUN));
  let c: RGB = [alb[0] * (0.5 + 2.1 * k * SUNC[0]), alb[1] * (0.54 + 2.1 * k * SUNC[1]), alb[2] * (0.62 + 2.1 * k * SUNC[2])];
  // the lip of the board above throws a hard shadow across each board's top; the lip's own edge catches the sun
  const lip = smooth(0.9, 0.93, fz);
  c = mul3(c, 1 - (0.12 + 0.3 * s) * lip);
  c = add3(c, [70, 62, 46], smooth(0.035, 0.0, fz) * (0.1 + 0.9 * s));
  // the corner shade along the bench
  c = mul3(c, 0.72 + 0.28 * smooth(0, 0.35, z));
  return c;
}

// ——— tracing ———

const ID_BENCH = 1;
const ID_WALL = 2;
const ID_APRON = 3;
const ID_SAUCER = 10;
const ID_POT = 11;
const ID_SOIL = 12;
const ID_LEAF = 13;
const ID_SLICE = 15;
const ID_PEP = 16;

function sample(x: number, y: number): Sample | null {
  const d = CAM.ray(x, y);
  const tb = d[2] < 0 ? -EYE[2] / d[2] : Infinity;
  const tw = (WALL_Y - EYE[1]) / d[1];
  const tf = d[1] > 0 ? (BENCH_FRONT - EYE[1]) / d[1] : Infinity;
  const tEnd = Math.min(tb, tw);
  const t = march(heroD, EYE, d, 4, tEnd, 0.0008, 180);
  if (t > 0) {
    const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
    const n = normalAt(heroD, p, 0.001);
    const ds = [potD(p), saucerD(p), p[2] > RIM_Z0 - 0.1 ? soilD(p) : 9, p[2] > RIM_Z0 - 0.1 ? leavesD(p) : 9, p[2] > SOIL_Z - 0.12 ? sliceD(p) : 9];
    const pe = p[2] > SOIL_Z - 0.12 ? [pepD(p, 0), pepD(p, 1), pepD(p, 2)] : [9, 9, 9];
    const m = Math.min(...ds, ...pe);
    for (let i = 0; i < 3; i++) if (m === pe[i]) return { id: ID_PEP + i, c: shadePep(p, n, d, i) };
    if (m === ds[4]) return { id: ID_SLICE, c: shadeSlice(p, n, d) };
    if (m === ds[3]) {
      const i = leafD(p, LEAVES[0]) < leafD(p, LEAVES[1]) ? 0 : 1;
      return { id: ID_LEAF + i, c: shadeLeaf(p, n, d, LEAVES[i]) };
    }
    if (m === ds[2]) return { id: ID_SOIL, c: shadeSoil(p, n) };
    if (m === ds[1]) return { id: ID_SAUCER, c: shadePot(p, n, d, true) };
    return { id: ID_POT, c: shadePot(p, n, d, false) };
  }
  if (tb < tw) {
    const p: V3 = [EYE[0] + d[0] * tb, EYE[1] + d[1] * tb, 0];
    if (p[1] < BENCH_FRONT) {
      if (tf < Infinity) return { id: ID_APRON, c: shadeApron([EYE[0] + d[0] * tf, BENCH_FRONT, EYE[2] + d[2] * tf]) };
    }
    return { id: ID_BENCH, c: shadeBench(p) };
  }
  return { id: ID_WALL, c: shadeWall([EYE[0] + d[0] * tw, WALL_Y, EYE[2] + d[2] * tw]) };
}
function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (hi < ID_SAUCER) return lo === ID_BENCH && hi === ID_APRON ? 1.6 : 0;
  if (lo < ID_SAUCER) return 3;
  if (lo === ID_POT && hi === ID_SOIL) return 1.6;
  return 2;
}

const [LX, LY] = CAM.proj([-0.4, 0, 1.6]);
const L = keyLight({
  x: LX,
  y: LY,
  col: '#ffc47a',
  reach: 560,
  dark: '#0e1418',
  fill: '#2c4656',
  hot: '#fff4de',
  rimCol: '#ffdca8',
});

export const SPARENAPKIN_CARD: CardSceneSpec = {
  id: 'sparenapkin',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 150, r: 125 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'scene',
      draw: (ctx) => {
        traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 60);
        L.surround(ctx, 0.04);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.05, sat: 0.06 }),
  shade: L.shade({ w: W, h: H }, 0.16, 0.5),
};

registerCardScene(SPARENAPKIN_CARD);
