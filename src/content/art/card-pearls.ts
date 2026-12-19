// Mozzarella Pearls' card (Common: a still; Common batch 37, the gate's MP4, the oyster). The card gives a chance to
// shrug a hit off, so the picture is a pizza kept safe in a shell: on a pearl farm's raft at night a giant oyster lies
// open, and in it a small pizza curled round one huge mozzarella pearl glowing milky white; a mallet that hit the
// shell's lid has bounced off, leaving one star. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the pearl, a warm cream heart (past white: the tone
// curve rolls it off) falling to a cool blue rim, one crisp glint, the brightest thing in the picture. Its light lands
// as a lamp's would (falling off with the square of the distance, on the sides turned to it): a pool on the lid's nacre
// with its rainbow sheen and the pearl mirrored in it, on the flesh's folds, the pizza's crust, the wet planks (the
// pearl mirrored in their sheen), rims on the shells' lips and on the mallet. The counter-colour is the harbour's deep
// blue-black: the water, the sky, every form's shade side.
//
// Far to near: the harbour, per pixel (a night sky over a dark headland, the water in a few broad swells with the
// pearl's light broken on them and rings round the farm's floats, the raft's wet planks with their grain, knots and
// lit lips, and their thin front edge); then traced pixel by pixel with march.ts and inked: the floats, a bucket on
// the deck, the oyster (a rough shell in growth ridges, its lid stood open on its hinge, both lined with nacre in hard
// growth bands each its own orient, the flesh in a few big folds), the pearl, the pizza curled round its base (a
// crust rim, cheese dripping over sauce, pepperoni) and the mallet in the air (pale grained wood, iron hoops); then
// the star where the mallet struck the lid's lip and its bounce.
//
// Scale: the oyster with its lid about four fifths of the clear band's height; the pearl a third of it.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, camera, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#060a16';
/** Colours parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);

// ——— the camera (world units: z up, y away from us; the raft's deck at z 0) ———

const CAM = camera({ cx: 268, cy: 214, k: 760, pitch: 0.36, dist: 10.5 });
const EYE = CAM.eye;

function ellipsoid(x: number, y: number, z: number, rx: number, ry: number, rz: number): number {
  const k0 = len3(x / rx, y / ry, z / rz);
  const k1 = len3(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return k0 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}
function capsule(p: V3, a: V3, b: V3, r: number): number {
  const bx = b[0] - a[0];
  const by = b[1] - a[1];
  const bz = b[2] - a[2];
  const px = p[0] - a[0];
  const py = p[1] - a[1];
  const pz = p[2] - a[2];
  const h = sat((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  return len3(px - bx * h, py - by * h, pz - bz * h) - r;
}

// ——— the oyster ———

/** The bottom shell: a deep rough dish, its rim's centre and half-sizes, its depth. */
const SH: V3 = [0, 0.15, 0.42];
const SH_R: V3 = [1.7, 1.3, 0.48];
/** The lid: the same dish turned up about its hinge at the back, opened past upright. */
const HINGE: V3 = [0, SH[1] + SH_R[1] - 0.05, SH[2]];
const LID_A = 1.95;
const CA = Math.cos(LID_A);
const SA = Math.sin(LID_A);

/** A shell's dish in its own frame (its rim at z 0, its belly below): [distance, inside the nacre?]. Rough and ridged
 *  outside: a few big growth layers and a wavy lip. */
const SD = [0, 0];
function dish(x: number, y: number, z: number): void {
  const a = Math.atan2(y / SH_R[1], x / SH_R[0]);
  // the lip waves in a few big scallops
  const lip = 0.06 * Math.sin(a * 5 + 0.7) + 0.03 * Math.sin(a * 9 + 2);
  const outer = ellipsoid(x, y, z - lip * 0.4, SH_R[0], SH_R[1], SH_R[2]);
  const rr = len2(x / SH_R[0], y / SH_R[1]);
  // growth layers: broad steps round the outside
  const layers = 0.035 * Math.abs(Math.sin(rr * 9 + fbmLite(x, y) * 2));
  // the cavity: a scaled sphere's distance times its least radius, a true bound inside it (the ellipsoid's usual
  // estimate runs long there, and rays stepped through the shell)
  const inner = (len3(x / (SH_R[0] - 0.13), y / (SH_R[1] - 0.12), (z - 0.07) / (SH_R[2] - 0.06)) - 1) * (SH_R[2] - 0.06);
  const o = outer - layers * smooth(0.3, 0.9, rr);
  const top = z - 0.04 - lip;
  const d = Math.max(o, -inner, top);
  // (the ellipsoids' distances run long inside: step short so no ray passes through the thin shell)
  SD[0] = (d - 0.01) * 0.85;
  // the nacre where the inside's surface is the nearest
  SD[1] = -inner > o - 0.005 && top < -0.012 ? 1 : 0;
}
/** A cheap smooth wobble (no hash) for the shell's layers inside the march. */
function fbmLite(x: number, y: number): number {
  return Math.sin(x * 3.1 + 1.3) * Math.sin(y * 2.7 + 0.4) * 0.5 + Math.sin(x * 1.7 - y * 2.2) * 0.5;
}
/** A world point in the lid's frame (its rim at z 0, its belly away from the opening). */
function lidLocal(p: V3): V3 {
  const x = p[0] - HINGE[0];
  const y = p[1] - HINGE[1];
  const z = p[2] - HINGE[2];
  // turn back by the opening about the x axis through the hinge, then mirror through the rim's plane (the lid's
  // belly up when shut): the point in the bottom dish's own place
  const ly = y * CA - z * SA;
  const lz = y * SA + z * CA;
  return [HINGE[0] + x, HINGE[1] + ly, HINGE[2] - lz];
}
/** The flesh: a frilled mantle filling the dish, in a few big folds. */
function fleshH(x: number, y: number): number {
  const a = Math.atan2(y, x);
  const rr = len2(x / (SH_R[0] - 0.2), y / (SH_R[1] - 0.2));
  return SH[2] - 0.12 + 0.14 * Math.sin(x * 4 + 0.8 * Math.sin(y * 2.5) + a) * smooth(0.25, 0.8, rr) - 0.12 * (1 - rr) * smooth(0.6, 0, rr);
}
function fleshD(p: V3): number {
  const x = p[0] - SH[0];
  const y = p[1] - SH[1];
  const rr = len2(x / (SH_R[0] - 0.16), y / (SH_R[1] - 0.15));
  return Math.max((p[2] - fleshH(x, y)) * 0.7, (rr - 1) * 0.6);
}

// ——— the pearl and the pizza curled round it ———

const PR = 0.72;
const PC: V3 = [0.05, 0.12, SH[2] - 0.12 + PR];
/** The pizza: a bowl round the pearl's lower part (its rim a crust at RIM_Z). */
const PZ_R = PR + 0.07;
const RIM_Z = PC[2] - 0.18;
/** The pepperoni on the pizza's outside: their directions from the pearl's centre. */
const PEP: V3[] = [norm([-0.55, -0.6, -0.55]), norm([0.4, -0.75, -0.5]), norm([-0.9, 0.1, -0.4]), norm([0.95, -0.15, -0.3]), norm([0.0, -0.85, -0.5])];
function pizzaD(p: V3): number {
  const x = p[0] - PC[0];
  const y = p[1] - PC[1];
  const z = p[2] - PC[2];
  const l = len3(x, y, z);
  // the bowl: a shell round the pearl, below the rim
  const shell = Math.max(Math.abs(l - PZ_R) - 0.06, z - (RIM_Z - PC[2]));
  // the crust rim, a fat ring, wavy where the pizza's folded
  const rz = RIM_Z - PC[2];
  const rr = Math.sqrt(Math.max(0, PZ_R * PZ_R - rz * rz));
  const a = Math.atan2(y, x);
  const ring = len2(len2(x, y) - rr - 0.02, z - rz - 0.02 * Math.sin(a * 3)) - 0.1;
  return Math.min(shell, ring);
}

// ——— the mallet, in the air at the right, bounced off ———

const MH: V3 = [1.8, -0.35, 2.1];
const MA: V3 = norm([0.35, -0.25, 0.9]);
const MH_L = 0.62;
const MH_R = 0.3;
const MHAND: V3 = norm([0.85, -0.3, -0.3]);
const MH_A: V3 = [MH[0] - MA[0] * MH_L, MH[1] - MA[1] * MH_L, MH[2] - MA[2] * MH_L];
const MH_B: V3 = [MH[0] + MA[0] * MH_L, MH[1] + MA[1] * MH_L, MH[2] + MA[2] * MH_L];
const MH_E: V3 = [MH[0] + MHAND[0] * 1.45, MH[1] + MHAND[1] * 1.45, MH[2] + MHAND[2] * 1.45];
function malletD(p: V3): number {
  const head = capsule(p, MH_A, MH_B, MH_R);
  // flatten its ends: a cylinder
  const qx = p[0] - MH[0];
  const qy = p[1] - MH[1];
  const qz = p[2] - MH[2];
  const h = qx * MA[0] + qy * MA[1] + qz * MA[2];
  const cyl = Math.max(head, Math.abs(h) - MH_L - 0.02);
  const handle = capsule(p, MH, MH_E, 0.08);
  return Math.min(cyl, handle);
}

// ——— the raft's things: a bucket on the deck at the right, the farm's floats out on the water ———

const BK: V3 = [2.75, 0.75, 0];
const BK_R = 0.5;
const BK_H = 0.72;
function bucketD(p: V3): number {
  const x = p[0] - BK[0];
  const y = p[1] - BK[1];
  const r = len2(x, y);
  // tapered staves round a solid drum, its top dished a little below the rim (it reads as full), no rope handle
  const rr = BK_R * (0.86 + 0.14 * (p[2] / BK_H));
  const wall = Math.max(r - rr, Math.abs(p[2] - BK_H / 2) - BK_H / 2);
  const hollow = Math.max(r - rr + 0.05, BK_H - 0.04 - p[2]);
  return Math.max(wall, -hollow);
}
/** The farm's floats: big dark buoys on a line out on the water. */
const FLOATS: V3[] = [
  [-3.6, 6.0, -0.25],
  [-1.2, 6.8, -0.25],
  [3.9, 6.2, -0.25],
];
const FLOAT_R = 0.55;
function floatsD(p: V3): number {
  let d = 1e9;
  for (const f of FLOATS) d = Math.min(d, len3(p[0] - f[0], p[1] - f[1], (p[2] - f[2]) * 1.15) - FLOAT_R);
  return Math.max(d, SEA_Z - p[2]);
}

// ——— the scene ———
// ids: 1 the pearl, 2 the pizza's crust, 3 the pizza's cheese (told from the crust when it's shaded, never by
// nearest), 4 the shells' rough outside, 5 the nacre, 6 the flesh, 7 the mallet's head, 8 its handle, 9 the bucket,
// 10 the floats.

const D = [0, 0];
function nearest(p: V3): void {
  let d = 1e9;
  let id = 0;
  // the pearl
  const dp = len3(p[0] - PC[0], p[1] - PC[1], p[2] - PC[2]) - PR;
  d = dp;
  id = 1;
  // (the pizza, and the mallet below, each behind a bounding sphere)
  const bz = dp - 0.35;
  const dz = bz > 0.2 ? bz : pizzaD(p);
  if (dz < d) {
    d = dz;
    id = 2;
  }
  // the bottom shell and the lid (each checked against a bound first)
  const bs = len3((p[0] - SH[0]) / 1.9, (p[1] - SH[1]) / 1.5, (p[2] - SH[2] + 0.1) / 0.8) - 1;
  if (bs < 0.3) {
    dish(p[0] - SH[0], p[1] - SH[1], p[2] - SH[2]);
    if (SD[0] < d) {
      d = SD[0];
      id = SD[1] ? 5 : 4;
    }
  } else d = Math.min(d, bs * 0.8);
  const q = lidLocal(p);
  const bl = len3((q[0] - SH[0]) / 1.9, (q[1] - SH[1]) / 1.5, (q[2] - SH[2] + 0.1) / 0.8) - 1;
  if (bl < 0.3) {
    dish(q[0] - SH[0], q[1] - SH[1], q[2] - SH[2]);
    if (SD[0] < d) {
      d = SD[0];
      id = SD[1] ? 5 : 4;
    }
  } else d = Math.min(d, bl * 0.8);
  if (bs < 0.3) {
    const df = fleshD(p);
    if (df < d) {
      d = df;
      id = 6;
    }
  }
  const dk = len3(p[0] - BK[0], p[1] - BK[1], p[2] - 0.4) - 0.9;
  const dbk = dk < 0.2 ? bucketD(p) : dk;
  if (dbk < d) {
    d = dbk;
    id = 9;
  }
  if (p[1] > 5) {
    const dfl = floatsD(p);
    if (dfl < d) {
      d = dfl;
      id = 10;
    }
  } else d = Math.min(d, 5.2 - p[1]);
  const bm = len3(p[0] - MH[0], p[1] - MH[1], p[2] - MH[2]) - 1.6;
  const dm = bm > 0.2 ? bm : malletD(p);
  if (dm < d) {
    d = dm;
    const qx = p[0] - MH[0];
    const qy = p[1] - MH[1];
    const qz = p[2] - MH[2];
    // the head: within its cylinder (along its axis and round it); the rest the handle
    const h = qx * MA[0] + qy * MA[1] + qz * MA[2];
    const radial = Math.sqrt(Math.max(0, qx * qx + qy * qy + qz * qz - h * h));
    id = Math.abs(h) < MH_L + 0.03 && radial < MH_R + 0.03 ? 7 : 8;
  }
  D[0] = d;
  D[1] = id;
}
const sdf = (p: V3): number => {
  nearest(p);
  return D[0];
};

// ——— the light: the pearl ———

const CREAM = hex('#fff0d4');
const BLUE = hex('#7aa8ff');
/** The pearl's light at p (normal n): a sphere's, falling with the square of the distance, on the side turned to it. */
function pearlLight(p: V3, n: V3, wrap = 0): number {
  const dx = PC[0] - p[0];
  const dy = PC[1] - p[1];
  const dz = PC[2] - p[2];
  const d2 = dx * dx + dy * dy + dz * dz;
  const d = Math.sqrt(d2);
  const nl = (n[0] * dx + n[1] * dy + n[2] * dz) / d;
  const k = wrap ? sat((nl + wrap) / (1 + wrap)) : Math.max(0, nl);
  return (k * PR * PR * 2.4) / (d2 * (0.6 + 0.4 * d));
}
/** Whether a reflected ray from p passes through the pearl: 1 through its heart. */
function pearlSeen(p: V3, r: V3): number {
  const ox = p[0] - PC[0];
  const oy = p[1] - PC[1];
  const oz = p[2] - PC[2];
  const b = ox * r[0] + oy * r[1] + oz * r[2];
  if (b > 0) return 0;
  const m2 = ox * ox + oy * oy + oz * oz - b * b;
  return sat(1 - Math.sqrt(m2) / PR);
}
/** The night's cool fill, from the sky up and behind. */
const SKY: V3 = norm([-0.3, 0.6, 0.75]);
/** The glint's light (the sky's brightest patch), mirrored once in the pearl. */
const GLINT: V3 = norm([-0.5, -0.45, 0.75]);
/** A pastel rainbow (nacre's orient) for a phase 0…1. */
function orient(t: number): RGB {
  const k = Math.PI * 2;
  return [190 + 60 * Math.cos(k * t), 190 + 60 * Math.cos(k * (t - 0.33)), 200 + 55 * Math.cos(k * (t - 0.67))];
}

// ——— shading ———

function shadePearl(p: V3, rd: V3): Sample {
  const n = norm([p[0] - PC[0], p[1] - PC[1], p[2] - PC[2]]);
  const nv = Math.max(0, -dot(n, rd));
  // milky white mozzarella: a warm cream heart past white, falling to a cool blue rim; a faint orient in between
  const heart = nv ** 1.6;
  let c: RGB = lerp3(mul3(BLUE, 0.85), [300, 280, 250], smooth(0.05, 0.6, nv));
  c = lerp3(c, [540, 480, 360], smooth(0.55, 1, heart));
  c = add3(c, orient(nv * 1.3 + 0.2), 0.12 * smooth(0.2, 0.5, nv) * smooth(0.8, 0.5, nv));
  // the mozzarella's soft skin: a gentle dimpling
  c = mul3(c, 0.95 + 0.08 * fbm(n[0] * 6 + 3, n[1] * 6 + n[2] * 5, 2));
  // sunk in the crust: a soft occlusion just above it
  c = mul3(c, 0.55 + 0.45 * smooth(RIM_Z + 0.02, RIM_Z + 0.22, p[2]));
  // its one crisp glint, and the cool sky on its upper edge
  const rf = reflect(rd, n);
  c = add3(c, [700, 700, 700], smooth(0.985, 0.992, dot(rf, GLINT)));
  c = add3(c, hx('#9ac0ff'), smooth(0.75, 0.98, 1 - nv) * smooth(0, 0.6, n[2]) * 0.8);
  return { id: 1, c };
}

function shadePizza(p: V3, rd: V3): Sample {
  const n = normalAt(pizzaD, p, 0.002);
  const x = p[0] - PC[0];
  const y = p[1] - PC[1];
  const z = p[2] - PC[2];
  const l = len3(x, y, z);
  const lt = pearlLight(p, n, 0.3);
  // inside the bowl (facing the pearl): cheese with sauce showing through and a pepperoni or two
  const inside = l < PZ_R - 0.01 && z < RIM_Z - PC[2] - 0.05;
  const onRim = z > RIM_Z - PC[2] - 0.1;
  let alb: RGB;
  let id = 2;
  if (onRim) {
    // the crust: baked gold with darker blisters and a few charred spots
    alb = lerp3(hx('#c07a30'), hx('#f0bc6a'), fbm(Math.atan2(y, x) * 5, z * 12, 2));
    if (fbm(Math.atan2(y, x) * 9 + 4, z * 20, 2) > 0.7) alb = mul3(alb, 0.55);
  } else if (inside) {
    // its base, against the pearl
    alb = hx('#d8a870');
  } else {
    // curled toppings-out round the pearl: sauce red under it all, melted cheese hanging from the crust in drips over
    // it, big pepperoni
    const a = Math.atan2(y, x);
    const drip = 0.16 + 0.16 * Math.abs(Math.sin(a * 6)) ** 3 + 0.05 * fbm(a * 6, 1, 2);
    const fromRim = RIM_Z - PC[2] - z;
    alb = lerp3(hx('#a8281a'), hx('#c8401e'), fbm(x * 6, y * 6 + z * 6, 2));
    if (fromRim < drip || fbm(x * 5 + 2, y * 5 + z * 5, 2) > 0.64) alb = lerp3(hx('#f4d27a'), hx('#fff0b8'), fbm(x * 7, y * 7 + z * 6, 2));
    const ux = x / l;
    const uy = y / l;
    const uz = z / l;
    for (const [px, py, pz] of PEP) {
      const dd = len3(ux - px, uy - py, uz - pz);
      if (dd < 0.23) alb = dd > 0.2 ? hx('#6a1408') : lerp3(hx('#b0281a'), hx('#e05a32'), fbm(ux * 20, uy * 20, 2) * 0.6 + 0.4 * smooth(0.2, 0, dd));
    }
    id = 3;
  }
  // the dish's bounce: the pearl's light thrown back up off the nacre onto the pizza's underside, silvery pink
  const bounce = 0.35 * smooth(0.2, -0.6, n[2]) + 0.15;
  let c = mul3(alb, 0.15 + 2.2 * lt + bounce);
  c = add3(c, hx('#16264a'), 0.35 * (1 - sat(lt * 3)));
  // a warm rim on its edge turned to the pearl
  const fr = 1 - Math.max(0, -dot(n, rd));
  c = add3(c, CREAM, smooth(0.6, 0.92, fr) * sat(lt * 2) * 0.6);
  return { id, c };
}

function shadeShell(p: V3, rd: V3): Sample {
  const n = normalAt(sdf, p, 0.003);
  const lt = pearlLight(p, n, 0.15);
  // rough limy shell: grey-brown and violet in broad layers, lichen-green at the edge, dark in the cracks
  const layer = fbm(p[0] * 2 + p[2] * 3, p[1] * 2 - p[2] * 2, 3);
  let alb = lerp3(hx('#4a4048'), hx('#8a7a72'), layer);
  alb = lerp3(alb, hx('#5a6a52'), smooth(0.65, 0.8, fbm(p[0] * 3 + 7, p[1] * 3, 2)) * 0.5);
  // its growth ridges, ring on ring out from the hinge: a dark step under each
  const q = p[2] > SH[2] + 0.12 ? lidLocal(p) : p;
  const gt = len2((q[0] - HINGE[0]) / SH_R[0], (q[1] - HINGE[1]) / (SH_R[1] * 2)) * 9 + 0.6 * fbm(q[0] * 2, q[1] * 2, 2);
  const gf = gt - Math.floor(gt);
  alb = mul3(alb, 0.55 + 0.45 * smooth(0, 0.25, gf) + 0.2 * smooth(0.6, 0.95, gf));
  let c = mul3(alb, 0.14 + 2.0 * lt);
  const sky = Math.max(0, dot(n, SKY));
  c = add3(c, mul3(lerp3(hx('#22305a'), alb, 0.5), 1), 0.15 + 0.3 * sky);
  // the deck's pool thrown back up under its lip, warm
  c = add3(c, mul3(alb, 0.9), smooth(0.1, -0.5, n[2]) * smooth(3, 1.2, len2(p[0] - PC[0], p[1] - PC[1])));
  // its lip catches the pearl as a hard rim
  const fr = 1 - Math.max(0, -dot(n, rd));
  c = add3(c, CREAM, smooth(0.65, 0.95, fr) * sat(lt * 3) * 0.9);
  return { id: 4, c };
}

function shadeNacre(p: V3, rd: V3): Sample {
  const n = normalAt(sdf, p, 0.003);
  // (nacre's bright: it throws the pearl's light back hard)
  const lid = p[2] > SH[2] + 0.12;
  const l0 = pearlLight(p, n, 0.1);
  const lt = lid ? l0 * 2.2 : (1.2 * l0) / (0.6 + l0);
  const nv = Math.max(0, -dot(n, rd));
  // mother of pearl in hard growth bands that follow the shell out from its hinge, each its own orient, a fine
  // dark ridge between them; the lid's bands in its own (closed) place
  const q = lid ? lidLocal(p) : p;
  const gd = len2((q[0] - HINGE[0]) / SH_R[0], (q[1] - HINGE[1]) / (SH_R[1] * 2));
  const gt = gd * 7 + 0.5 * fbm(q[0] * 1.2, q[1] * 1.2, 2);
  const gi = Math.floor(gt);
  const gf = gt - gi;
  const ir = orient(nv * 1.2 + hash(gi, 3) * 0.7 + 0.15 * Math.sin(Math.atan2(q[1] - HINGE[1], q[0] - HINGE[0]) * 3));
  let c = mul3(lerp3(hx('#2a3050'), ir, 0.7), (0.12 + 1.8 * lt) * (0.75 + 0.5 * hash(gi, 7)));
  c = mul3(c, 0.55 + 0.45 * smooth(0, 0.07, gf) * smooth(1, 0.9, gf));
  c = add3(c, hx('#141e48'), 0.3);
  // a cool blue rim along its inner lip
  c = add3(c, BLUE, smooth(0.8, 0.95, gd) * 0.5);
  // the pearl's light pooled hard on the nacre behind it: warm cream at its heart
  c = add3(c, CREAM, smooth(0.3, 0.9, lt) * 0.9);
  // the pearl mirrored in it, and its sheen round that
  const rf = reflect(rd, n);
  const seen = pearlSeen(p, rf);
  c = add3(c, lerp3(BLUE, CREAM, seen), smooth(0, 0.4, seen) * 1.3);
  c = add3(c, ir, smooth(0.0, 0.25, seen) * smooth(0.6, 0.25, seen) * 0.6);
  return { id: 5, c };
}

function shadeFlesh(p: V3, rd: V3): Sample {
  const n = normalAt(fleshD, p, 0.003);
  const l0 = pearlLight(p, n, 0.2);
  const lt = l0 / (0.5 + l0);
  const x = p[0] - SH[0];
  const y = p[1] - SH[1];
  const rr = len2(x / (SH_R[0] - 0.16), y / (SH_R[1] - 0.15));
  // pale grey-cream flesh, its frilled mantle edge darker and violet-grey
  let alb = lerp3(hx('#9a8a7c'), hx('#c0ac98'), fbm(x * 4, y * 4, 2));
  alb = lerp3(alb, hx('#4a3448'), smooth(0.8, 0.96, rr));
  // the mantle's frilled edge: a dark scalloped band
  alb = mul3(alb, 1 - 0.35 * smooth(0.86, 0.9, rr) * (0.5 + 0.5 * Math.sin(Math.atan2(y, x) * 22)));
  // each fold's face turned to the pearl lit, its far face dark
  const tp = norm([PC[0] - p[0], PC[1] - p[1], PC[2] - p[2]]);
  const face = sat(0.5 + 0.8 * dot(n, tp));
  let c = mul3(alb, 0.05 + 1.5 * lt * face * face);
  c = add3(c, hx('#141e3a'), 0.25);
  const fr = 1 - Math.max(0, -dot(n, rd));
  c = add3(c, CREAM, smooth(0.55, 0.9, fr) * sat(lt * 3) * 0.5);
  // wet: the pearl mirrored in its folds
  const rf = reflect(rd, n);
  c = add3(c, CREAM, smooth(0.3, 0.8, pearlSeen(p, rf)) * 0.45);
  return { id: 6, c };
}

function shadeMallet(id: number, p: V3, rd: V3): Sample {
  const n = normalAt(malletD, p, 0.002);
  const lt = pearlLight(p, n, 0.2) * 1.4;
  const qx = p[0] - MH[0];
  const qy = p[1] - MH[1];
  const qz = p[2] - MH[2];
  const h = qx * MA[0] + qy * MA[1] + qz * MA[2];
  // pale ash wood, a dark iron hoop near each end of its head, its handle's grain
  // (the grain: long streaks along the head's axis, along the handle)
  const along = id === 7 ? h : qx * MHAND[0] + qy * MHAND[1] + qz * MHAND[2];
  const across = id === 7 ? Math.atan2(qy * MA[0] - qx * MA[1], qz) * 2 : qz * 9 + qy * 5;
  const grain = smooth(0.35, 0.75, fbm(along * 2, across * 3, 3));
  let alb = id === 7 ? lerp3(hx('#a07a48'), hx('#dcb47a'), grain) : lerp3(hx('#8a6438'), hx('#c0905a'), grain);
  const hoop = id === 7 && Math.abs(Math.abs(h) - MH_L + 0.12) < 0.06;
  if (hoop) alb = hx('#4a4a52');
  let c = mul3(alb, 0.16 + 2.4 * lt);
  const sky = Math.max(0, dot(n, SKY));
  c = add3(c, mul3(lerp3(hx('#22325a'), alb, 0.4), 1), 0.25 + 0.4 * sky);
  const fr = 1 - Math.max(0, -dot(n, rd));
  // the iron hoops' hard sheen
  if (hoop) c = add3(c, hx('#e0ecff'), smooth(0.5, 0.8, dot(reflect(rd, n), SKY)) * 1.2 + smooth(0.6, 0.9, fr) * 0.4);
  c = add3(c, CREAM, smooth(0.6, 0.92, fr) * sat(lt * 4) * 0.8);
  return { id, c };
}

/** The bucket (oak staves, iron hoops) and the floats (dark rubber): lit by the pearl on the sides turned to it, the
 *  night's blue on the rest. */
function shadeProp(id: number, p: V3, rd: V3): Sample {
  const n = normalAt(id === 9 ? bucketD : floatsD, p, 0.003);
  const lt = pearlLight(p, n, 0.2) * 2.4;
  let alb: RGB;
  if (id === 9) {
    const a = Math.atan2(p[1] - BK[1], p[0] - BK[0]);
    alb = lerp3(hx('#5a4028'), hx('#7a5a38'), fbm(a * 3, p[2] * 6, 2));
    if (Math.abs(Math.sin(a * 9)) > 0.96) alb = mul3(alb, 0.55);
    if (Math.abs(p[2] - 0.14) < 0.05 || Math.abs(p[2] - BK_H + 0.14) < 0.05) alb = hx('#2a2a30');
  } else alb = hx('#2a1c22');
  let c = mul3(alb, 0.2 + 2.2 * lt);
  const sky = Math.max(0, dot(n, SKY));
  c = add3(c, hx('#22325a'), 0.25 + 0.45 * sky);
  const fr = 1 - Math.max(0, -dot(n, rd));
  c = add3(c, id === 9 ? CREAM : hx('#5a7ac8'), smooth(0.6, 0.92, fr) * (id === 9 ? sat(lt * 4) : 0.5) * 0.8);
  // the bucket's top edge caught by the pearl and the sky
  if (id === 9) c = add3(c, lerp3(CREAM, hx('#9ab8ff'), 0.4), smooth(BK_H - 0.05, BK_H - 0.01, p[2]) * 0.7);
  return { id, c };
}

const TBOX = { x: 0, y: 0, w: W, h: H };

function sample(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const tt = rd[2] < 0 ? (-0.01 - EYE[2]) / rd[2] : 40;
  const t = march(sdf, EYE, rd, 5, Math.min(tt + 0.05, rd[2] < 0 ? (SEA_Z - EYE[2]) / rd[2] + 0.05 : 40, 30), 0.0012, 360);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  nearest(p);
  const id = D[1];
  if (id === 1) return shadePearl(p, rd);
  if (id === 2) return shadePizza(p, rd);
  if (id === 4) return shadeShell(p, rd);
  if (id === 5) return shadeNacre(p, rd);
  if (id === 6) return shadeFlesh(p, rd);
  if (id === 9 || id === 10) return shadeProp(id, p, rd);
  return shadeMallet(id, p, rd);
}

// ——— the harbour, per pixel ———

const DECK_F = -1.75;
const DECK_B = 1.9;
const DECK_T = 0.14;
const SEA_Z = -0.35;

function sea(p: V3, rd: V3): RGB {
  // broad swells: a low normal, no fine marks; the pearl's light broken across them in hard bands
  const sw = fbm(p[0] * 0.35 + 3, p[1] * 0.5, 2) * 2 - 1;
  const sw2 = fbm(p[0] * 0.35 + 3.08, p[1] * 0.5 + 0.1, 2) * 2 - 1;
  const n = norm([1.6 * (sw2 - sw), 2.0 * (sw2 - sw) + 0.15 * sw, 1]);
  const far = smooth(4, 30, p[1]);
  let c = lerp3(hx('#06101e'), hx('#12264a'), 0.5 + 0.5 * sw);
  const rf = reflect(rd, n);
  // the sky mirrored, lighter to the horizon
  c = add3(c, hx('#1a2c58'), smooth(0.05, 0.3, 1 - rf[2]) * 0.5 * (0.6 + 0.4 * far));
  c = add3(c, hx('#2a4478'), smooth(0.55, 0.8, sw) * 0.35);
  // rings round the farm's floats
  for (const f of FLOATS) {
    const rr = len2(p[0] - f[0], (p[1] - f[1]) * 1.1);
    if (rr < 1.6 && rr > FLOAT_R) c = add3(c, hx('#2a4070'), smooth(0.6, 0.85, Math.sin(rr * 9)) * smooth(1.6, 0.6, rr) * 0.6);
  }
  // the pearl's light: a broken column of hard bright bands on the water below it
  const lt = pearlLight(p, n) * 3;
  const band = smooth(0.3, 0.55, sw) * smooth(1.0, 0.3, Math.abs(p[0] - PC[0]) / (1.4 + p[1] * 0.25));
  c = add3(c, lerp3(BLUE, CREAM, 0.6), Math.min(0.9, lt * 4 + 0.15) * band);
  return c;
}

function harbourCol(x: number, y: number): RGB {
  const rd = CAM.ray(x, y);
  const td = rd[2] < 0 ? -EYE[2] / rd[2] : Infinity;
  if (td < Infinity) {
    const p: V3 = [EYE[0] + rd[0] * td, EYE[1] + rd[1] * td, 0];
    if (p[1] < DECK_F) {
      // the deck's thin front edge, then the sea below it
      const tf = (DECK_F - EYE[1]) / rd[1];
      const fz = EYE[2] + rd[2] * tf;
      const fx = EYE[0] + rd[0] * tf;
      if (fz > -DECK_T) {
        const fp: V3 = [fx, DECK_F, fz];
        const lt = pearlLight(fp, [0, -1, 0.3]) * 3;
        let c = mul3(lerp3(hx('#3a2e28'), hx('#6a5440'), fbm(fx * 1.5, fz * 40, 2)), 0.9 + 3 * lt);
        c = add3(c, CREAM, smooth(-0.04, -0.005, fz) * (0.25 + Math.min(1, lt * 2)));
        return c;
      }
      const ts = (SEA_Z - EYE[2]) / rd[2];
      return sea([EYE[0] + rd[0] * ts, EYE[1] + rd[1] * ts, SEA_Z], rd);
    }
    if (p[1] < DECK_B && Math.abs(p[0]) < 6) {
      // the planks: wide wet boards running across, dark, their gaps; the pearl pooled on them and mirrored in the wet
      const pw = 0.85;
      const fy = (((p[1] - DECK_F) / pw) % 1 + 1) % 1;
      const iy = Math.floor((p[1] - DECK_F) / pw);
      let alb = lerp3(hx('#2e2620'), hx('#54443a'), hash(iy, 5) * 0.5 + 0.5 * fbm(p[0] * 0.8, p[1] * 4, 2));
      // its grain, long along the board, and a knot here and there
      const gr = fbm(p[0] * 0.5 + iy * 7, p[1] * 16, 2);
      alb = mul3(alb, 0.8 + 0.4 * smooth(0.3, 0.7, gr));
      const kx = ((p[0] + hash(iy, 9) * 3) % 2.6 + 2.6) % 2.6 - 1.3;
      const kd = len2(kx * 2.2, (fy - 0.5) * pw * 5);
      if (kd < 0.3) alb = mul3(alb, 0.6 + 0.4 * smooth(0.12, 0.3, kd));
      const gap = fy < 0.035 || fy > 0.985;
      if (gap) alb = hx('#0c0e12');
      const n: V3 = [0, 0, 1];
      const lt = pearlLight(p, n) * 2.4;
      // the oyster's shadow under it: its dish's footprint
      const sx = (p[0] - SH[0]) / (SH_R[0] + 0.1);
      const sy = (p[1] - SH[1]) / (SH_R[1] + 0.1);
      const occ = smooth(0.85, 1.15, len2(sx, sy));
      let c = mul3(alb, 0.6 + 4.2 * lt * occ);
      c = add3(c, CREAM, Math.min(0.9, lt * 0.9) * occ);
      c = add3(c, hx('#1a2a4a'), 0.25);
      if (!gap) {
        // wet: the pearl mirrored long in the boards, the sky's sheen on their crowns (the board's middle)
        const wet = smooth(0.4, 0.7, fbm(p[0] * 0.7 + 4, p[1] * 2.5, 2));
        const rf = reflect(rd, [0.03 * (fbm(p[0] * 2, p[1] * 2, 2) - 0.5), 0, 1]);
        c = add3(c, lerp3(BLUE, CREAM, 0.7), smooth(0.05, 0.5, pearlSeen(p, rf)) * (0.5 + 0.5 * wet) * occ);
        c = add3(c, hx('#3a4a7a'), smooth(0.2, 0.5, fy) * smooth(0.8, 0.5, fy) * wet * 0.35);
      } else if (fy > 0.5) {
        // the lit lip of the next board along the gap
        c = add3(mul3(alb, 0.6), CREAM, Math.min(0.8, lt * 1.5) * occ);
      }
      c = mul3(c, 0.35 + 0.65 * occ);
      return c;
    }
    if (p[1] < DECK_B) {
      const ts = (SEA_Z - EYE[2]) / rd[2];
      return sea([EYE[0] + rd[0] * ts, EYE[1] + rd[1] * ts, SEA_Z], rd);
    }
  }
  // past the deck: the sea out to the horizon, a dark headland, the night sky
  if (rd[2] < 0) {
    const ts = (SEA_Z - EYE[2]) / rd[2];
    if (ts > 0 && ts < 200) return sea([EYE[0] + rd[0] * ts, EYE[1] + rd[1] * ts, SEA_Z], rd);
  }
  const el = rd[2];
  const az = Math.atan2(rd[0], rd[1]);
  const hill = 0.02 + 0.03 * fbm(az * 3 + 1, 0.5, 3) + 0.025 * smooth(-0.2, 0.3, az);
  if (el < hill) return lerp3(hx('#060a14'), hx('#0a1020'), fbm(az * 8, el * 30, 2));
  let c = lerp3(hx('#1a2a54'), hx('#08102a'), smooth(0, 0.35, el));
  // a few big soft bands of cloud, darker than the sky
  c = mul3(c, 0.9 + 0.15 * smooth(0.4, 0.7, fbm(az * 1.5, el * 2, 2)));
  return c;
}

function harbourPx(x: number, y: number, o: Float32Array): void {
  put(o, harbourCol(x, y));
}

// ——— the star where the mallet struck, and its bounce ———

const STRIKE = CAM.proj([1.35, 1.4, 2.0]);
const MH_S = CAM.proj(MH);
function strike(ctx: Ctx): void {
  ctx.save();
  // the bounce: one crisp curved line from the lip out to the mallet
  ctx.beginPath();
  ctx.moveTo(STRIKE[0] + 8, STRIKE[1] - 6);
  ctx.quadraticCurveTo((STRIKE[0] + MH_S[0]) / 2 + 6, Math.min(STRIKE[1], MH_S[1]) - 34, MH_S[0] - 26, MH_S[1] - 24);
  ctx.strokeStyle = 'rgba(220,232,255,0.7)';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([9, 6]);
  ctx.stroke();
  ctx.setLineDash([]);
  // the star: five hard points, inked, white-gold
  const R = 21;
  const r = 8.5;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2 + 0.2;
    const rr = i % 2 === 0 ? R : r;
    ctx.lineTo(STRIKE[0] + Math.cos(a) * rr, STRIKE[1] + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = '#fff6c8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fill();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2 + 0.2;
    const rr = i % 2 === 0 ? R * 0.5 : r * 0.5;
    ctx.lineTo(STRIKE[0] + Math.cos(a) * rr, STRIKE[1] + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();
}

const PC_S = CAM.proj(PC);
const L = keyLight({ x: PC_S[0], y: PC_S[1], col: '#fff0d0', reach: 260, dark: '#040814', fill: '#1a2a5a', hot: '#ffffff', rimCol: '#fff4e0' });

export const PEARLS_CARD: CardSceneSpec = {
  id: 'pearls',
  frame: 'window',
  motion: 'still',
  focus: { x: 305, y: 150, r: 122 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, TBOX, harbourPx, 1);
        L.surround(ctx, 0.2);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        traceSolid(ctx, TBOX, 2, sample, (a, b) => (a === 0 || b === 0 ? 2.6 : (a === 4 && b === 5) || (a === 5 && b === 4) ? 1.4 : 1.8), hex(INK), 40);
      },
    },
    {
      id: 'fx',
      draw: (ctx) => {
        strike(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.06, cool: 0.18, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.5),
};

registerCardScene(PEARLS_CARD);
