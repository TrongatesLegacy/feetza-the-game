// Sesame Seeds' card (Common: a still; Common batch 37, the gate's SE4, the sesame ball). The card gives a kill a
// chance to throw half its damage at three more feet, so the picture is three hits off one hot thing: in a Chinese
// bakery at night a big fried sesame ball, puffed and glowing hot gold, just lifted out of the wok on a wire skimmer,
// three of its seeds shooting off it on streaks. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the ball itself, white-hot gold at its heart falling to
// toasted brown at its edges, the brightest thing in the picture. Its light lands as a sphere's would (falling off
// with the square of the distance, on the sides turned to it): hot on the skimmer's wires and its rim, a pool on the
// wok's seasoned iron below with the mesh's shadow laid through it and the ball's own reflection, rims on the wok's
// lip, the bamboo handle, the steamer stack and the jar, warm on the tiles near it. The counter-colour is the
// bakery's teal-black: the tiles away from it, every form's shade side.
//
// Far to near: the bakery, per pixel (a wall of glazed teal tiles, the stove's dark steel top, the wok's inside:
// carbon steel spun in rings, blued near its lip); then traced pixel by pixel with march.ts and inked: a stack of
// bamboo steamers at the back left, a glazed storage jar at the back right, the wok's rolled lip, the skimmer (a
// wire bowl of rings and spokes on a rim, its bamboo handle out to the lower right), the ball (a puffed, blistered
// sphere crusted with big pale seeds in a spiral) and three flying seeds, each at the head of a tapered streak.
//
// Scale: the ball about three quarters of the clear band's height.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, camera, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#071010';
/** Colours parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);

// ——— the camera (world units: z up, y away from us; the skimmer's axis through the origin) ———

const CAM = camera({ cx: 280, cy: 222, k: 800, pitch: 0.3, dist: 9 });
const EYE = CAM.eye;

// ——— the ball ———

/** The ball's centre and radius. */
const B: V3 = [0, 0, 1.0];
const BR = 0.9;
/** Its seeds: unit directions on a golden spiral, jittered, each a tangent axis (its point's way) and a size; about
 *  one in six left out, so the crust shows between them in clusters and gaps. */
const NSEED = 118;
const SEED_L = 0.185;
const SEED_W = 0.1;
const SEED_H = 0.04;
const SZ = new Float64Array(NSEED);
const SD = new Float64Array(NSEED * 3);
const SA = new Float64Array(NSEED * 3);
const SB = new Float64Array(NSEED * 3);
for (let i = 0; i < NSEED; i++) {
  const z = 1 - (2 * (i + 0.5)) / NSEED;
  const r = Math.sqrt(1 - z * z);
  const a = i * 2.39996 + (hash(i, 3) - 0.5) * 0.6;
  const d = norm([r * Math.cos(a), r * Math.sin(a), z + (hash(i, 7) - 0.5) * 0.04]);
  SZ[i] = hash(i, 17) < 0.16 ? 0 : 0.8 + 0.5 * hash(i, 19);
  // a tangent turned by a random angle
  const t0 = norm(Math.abs(d[2]) > 0.95 ? [1, 0, 0] : [-d[1], d[0], 0]);
  const t1: V3 = [d[1] * t0[2] - d[2] * t0[1], d[2] * t0[0] - d[0] * t0[2], d[0] * t0[1] - d[1] * t0[0]];
  const th = hash(i, 11) * Math.PI * 2;
  const ca = Math.cos(th);
  const sa = Math.sin(th);
  for (let k = 0; k < 3; k++) {
    SD[i * 3 + k] = d[k];
    SA[i * 3 + k] = t0[k] * ca + t1[k] * sa;
    SB[i * 3 + k] = -t0[k] * sa + t1[k] * ca;
  }
}
/** The nearest seed to a direction from the ball's centre, and where in it: [index, u along, v across (in units), its
 *  size (0: none there)]. */
const SQ = [0, 0, 0, 0];
function seedAt(qx: number, qy: number, qz: number): void {
  let best = -2;
  let bi = 0;
  for (let i = 0; i < NSEED; i++) {
    const c = qx * SD[i * 3] + qy * SD[i * 3 + 1] + qz * SD[i * 3 + 2];
    if (c > best) {
      best = c;
      bi = i;
    }
  }
  const dx = qx - SD[bi * 3];
  const dy = qy - SD[bi * 3 + 1];
  const dz = qz - SD[bi * 3 + 2];
  SQ[0] = bi;
  SQ[1] = (dx * SA[bi * 3] + dy * SA[bi * 3 + 1] + dz * SA[bi * 3 + 2]) * BR;
  SQ[2] = (dx * SB[bi * 3] + dy * SB[bi * 3 + 1] + dz * SB[bi * 3 + 2]) * BR;
  SQ[3] = SZ[bi];
}
/** Whether the seed found by seedAt covers its point, and its height there. */
const onSeedQ = (): boolean => SQ[3] > 0 && seedShape(SQ[1], SQ[2], SEED_L * SQ[3], SEED_W * SQ[3]) < 0;
const seedHQ = (): number => seedHeight(SQ[1], SQ[2], SEED_L * SQ[3], SEED_W * SQ[3]);
/** A seed's shape in its own (u, v): below 0 inside, a teardrop pointed at +u. Its height there (0…1). */
function seedShape(u: number, v: number, L: number, Wd: number): number {
  const s = (2 * u) / L;
  const hw = (Wd / 2) * Math.sqrt(Math.max(0, 1 - s * s)) * (1 - 0.32 * s);
  return Math.abs(v) - hw + (Math.abs(s) > 1 ? 1 : 0);
}
function seedHeight(u: number, v: number, L: number, Wd: number): number {
  const s = (2 * u) / L;
  const t = (2 * v) / Wd / (1 - 0.32 * s);
  return Math.sqrt(sat(1 - s * s - t * t));
}
/** The puffed skin: a sphere swelled a little in lumps. */
function lumps(qx: number, qy: number, qz: number): number {
  return 0.018 * Math.sin(qx * 5 + 1) * Math.sin(qy * 4 + 2) * Math.sin(qz * 5 + 0.5) + 0.012 * Math.sin(qx * 9 + qz * 7);
}
function ballD(p: V3): number {
  const dx = p[0] - B[0];
  const dy = p[1] - B[1];
  const dz = p[2] - B[2];
  const l = len3(dx, dy, dz);
  const d = l - BR;
  if (d > 0.08 || d < -0.1) return d;
  const qx = dx / l;
  const qy = dy / l;
  const qz = dz / l;
  seedAt(qx, qy, qz);
  const bump = onSeedQ() ? SEED_H * SQ[3] * seedHQ() : 0;
  return d - lumps(qx, qy, qz) * BR - bump;
}

// ——— the flying seeds: three, each big, at the head of a streak back to the ball ———

interface Fly {
  /** Its centre, its way (unit, its point leads), its flat face's normal. */
  c: V3;
  a: V3;
  n: V3;
}
const FLY_L = 0.56;
const FLY_W = 0.32;
const FLY_T = 0.08;
const FLY: Fly[] = (
  [
    [norm([-0.8, -0.25, 0.55]), 1.75],
    [norm([0.62, -0.35, 0.7]), 1.85],
    [norm([0.97, -0.25, 0.05]), 1.72],
  ] as [V3, number][]
).map(([u, r], i) => {
  const c: V3 = [B[0] + u[0] * r, B[1] + u[1] * r, B[2] + u[2] * r];
  // each flies outwards, its flat face turned between us and the ball (so the ball's light lands on it)
  const n0 = norm([-u[0] * 0.4 + 0.1 * (i - 1), -1 - u[1] * 0.4, 0.15 - u[2] * 0.4]);
  const a = norm([u[0] - n0[0] * dot(u, n0), u[1] - n0[1] * dot(u, n0), u[2] - n0[2] * dot(u, n0)]);
  return { c, a, n: n0 };
});
const FLY_B = FLY.map((f) => norm([f.n[1] * f.a[2] - f.n[2] * f.a[1], f.n[2] * f.a[0] - f.n[0] * f.a[2], f.n[0] * f.a[1] - f.n[1] * f.a[0]]));
function flyD(p: V3, i: number): number {
  const f = FLY[i];
  const qx = p[0] - f.c[0];
  const qy = p[1] - f.c[1];
  const qz = p[2] - f.c[2];
  const u = qx * f.a[0] + qy * f.a[1] + qz * f.a[2];
  const v = qx * FLY_B[i][0] + qy * FLY_B[i][1] + qz * FLY_B[i][2];
  const w = qx * f.n[0] + qy * f.n[1] + qz * f.n[2];
  // a flattened teardrop: an ellipsoid pinched towards its point
  const s = 1 - 0.55 * sat(u / (FLY_L / 2)) ** 1.5;
  return ellipsoid(u, v, w, FLY_L / 2, (FLY_W / 2) * s, FLY_T / 2) * 0.8;
}

// ——— the skimmer: a shallow wire bowl (a rim, rings and spokes), its bamboo handle ———

/** The bowl's sphere (its centre and radius) and its rim's height and radius; the ball sits in it. */
const SK_R = 2.2;
const SK_C: V3 = [0, 0, 0.08 + SK_R];
const RIM_Z = 0.5;
const RIM_R = Math.sqrt(SK_R * SK_R - (SK_C[2] - RIM_Z) ** 2);
const RING_DR = 0.15;
const SPOKES = 10;
const WIRE = 0.026;
/** The handle: from the rim out to the lower right; its ferrule at the rim. */
const HA_ANG = -0.62;
const HA0: V3 = [RIM_R * Math.cos(HA_ANG), RIM_R * Math.sin(HA_ANG), RIM_Z];
const HA1: V3 = [2.5, -3.3, 0.66];
const HA_R = 0.085;
const FERRULE = 0.42;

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
/** The mesh's 2D distance on the bowl at a point (its distance from the axis and its angle). */
function meshDist(r: number, ang: number): number {
  const ring = Math.abs(((r / RING_DR + 0.5) % 1) - 0.5) * RING_DR;
  const sa = (ang / (Math.PI * 2)) * SPOKES;
  const spoke = r < 0.16 ? 9 : Math.abs(((sa % 1) + 1.5) % 1 - 0.5) * ((Math.PI * 2) / SPOKES) * r;
  return Math.min(ring, spoke);
}
function wiresD(p: V3): number {
  const r = len2(p[0], p[1]);
  // the rim: a thick wire ring
  const rim = len2(r - RIM_R, p[2] - RIM_Z) - WIRE * 1.9;
  if (p[2] > RIM_Z + 0.1 || r > RIM_R + 0.1) return Math.max(rim, -0.5 + len2(r - RIM_R, p[2] - RIM_Z));
  const shell = Math.abs(len3(p[0] - SK_C[0], p[1] - SK_C[1], p[2] - SK_C[2]) - SK_R);
  if (shell > 0.12) return Math.min(rim, shell - 0.05);
  const m = r > RIM_R ? 9 : meshDist(r, Math.atan2(p[1], p[0]));
  return Math.min(rim, len2(shell, m) - WIRE);
}
function handleD(p: V3): number {
  return capsule(p, HA0, HA1, HA_R);
}
/** Where along the handle a point is (0 at the rim), for its nodes and its ferrule. */
const HA_L = len3(HA1[0] - HA0[0], HA1[1] - HA0[1], HA1[2] - HA0[2]);
const HA_U: V3 = [(HA1[0] - HA0[0]) / HA_L, (HA1[1] - HA0[1]) / HA_L, (HA1[2] - HA0[2]) / HA_L];

// ——— the wok (its rolled lip traced; its inside painted per pixel) ———

/** The wok's rim: its centre, its radius and height; its bowl's sphere. */
const WK: V3 = [0, 1.3, -0.1];
const WK_R = 2.95;
const WK_DEPTH = 1.15;
const WK_S = (WK_R * WK_R + WK_DEPTH * WK_DEPTH) / (2 * WK_DEPTH);
const WK_C: V3 = [WK[0], WK[1], WK[2] - WK_DEPTH + WK_S];
function lipD(p: V3): number {
  return len2(len2(p[0] - WK[0], p[1] - WK[1]) - WK_R, p[2] - WK[2]) - 0.075;
}

// ——— the back: the wall, the counter, a stack of steamers and a ladle ———

const WALL_Y = 5.1;
const STEAM: V3 = [-3.55, 4.2, -0.1];
const ST_R = 0.98;
const ST_TIER = 0.42;
const ST_N = 3;
function steamD(p: V3): number {
  const r = len2(p[0] - STEAM[0], p[1] - STEAM[1]);
  const z = p[2] - STEAM[2];
  const top = ST_N * ST_TIER;
  // the tiers: one drum with a bead at each joint; the lid a low dome
  let d = Math.max(r - ST_R, Math.abs(z - top / 2) - top / 2);
  for (let i = 1; i <= ST_N; i++) d = Math.min(d, len2(r - ST_R, z - i * ST_TIER) - 0.05);
  const lid = len3(p[0] - STEAM[0], p[1] - STEAM[1], (z - top + 0.35) * 2.2) - ST_R * 0.98;
  d = Math.min(d, Math.max(lid, top - z));
  // the lid's knob
  d = Math.min(d, len3(p[0] - STEAM[0], p[1] - STEAM[1], z - top - 0.3) - 0.11);
  return d;
}
/** The jar: a glazed brown storage jar with a lid at the back right, a red paper diamond pasted on it. */
const JAR: V3 = [3.95, 4.0, -0.1];
const JAR_R = 0.78;
const JAR_H = 1.35;
function ellipsoid(x: number, y: number, z: number, rx: number, ry: number, rz: number): number {
  const k0 = len3(x / rx, y / ry, z / rz);
  const k1 = len3(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return k0 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}
function jarD(p: V3): number {
  const x = p[0] - JAR[0];
  const y = p[1] - JAR[1];
  const z = p[2] - JAR[2];
  // a fat shouldered body on a flat foot, a short neck with a rolled rim, a low lid with a knob
  let d = Math.max(ellipsoid(x, y, z - 0.62, JAR_R, JAR_R, 0.72), -z);
  const r = len2(x, y);
  d = Math.min(d, Math.max(r - 0.42, Math.abs(z - 1.25) - 0.12));
  d = Math.min(d, len2(r - 0.42, z - JAR_H) - 0.05);
  d = Math.min(d, Math.max(ellipsoid(x, y, z - JAR_H, 0.46, 0.46, 0.16), JAR_H - z));
  d = Math.min(d, len3(x, y, z - JAR_H - 0.2) - 0.08);
  return d;
}

// ——— the scene ———
// ids: 1 the ball's skin, 2 a seed on it, 3 a flying seed, 4 the skimmer's wire, 5 the handle's bamboo, 6 its
// ferrule, 7 the wok's lip, 8 the steamers, 9 the jar.

const D = [0, 0, 0];
function nearest(p: V3): void {
  let d = 1e9;
  let id = 0;
  let k = -1;
  // bounds first: everything near the ball, the handle's run, the back's two groups
  const bb = len3(p[0] - B[0], p[1] - B[1], p[2] - B[2]) - 2.4;
  if (bb < 0.3) {
    const db = ballD(p);
    d = db;
    id = 1;
    for (let i = 0; i < 3; i++) {
      const df = flyD(p, i);
      if (df < d) {
        d = df;
        id = 3;
        k = i;
      }
    }
    const dw = wiresD(p);
    if (dw < d) {
      d = dw;
      id = 4;
    }
  } else d = bb;
  const dh = handleD(p);
  if (dh < d) {
    d = dh;
    const along = (p[0] - HA0[0]) * HA_U[0] + (p[1] - HA0[1]) * HA_U[1] + (p[2] - HA0[2]) * HA_U[2];
    id = along < FERRULE ? 6 : 5;
  }
  const dl = lipD(p);
  if (dl < d) {
    d = dl;
    id = 7;
  }
  const bs = len3(p[0] - STEAM[0], p[1] - STEAM[1], p[2] - STEAM[2] - 0.8) - 1.75;
  const ds = bs < 0.2 ? steamD(p) : bs;
  if (ds < d) {
    d = ds;
    id = 8;
  }
  const bj = len3(p[0] - JAR[0], p[1] - JAR[1], p[2] - JAR[2] - 0.7) - 1.1;
  const dd = bj < 0.2 ? jarD(p) : bj;
  if (dd < d) {
    d = dd;
    id = 9;
  }
  D[0] = d;
  D[1] = id;
  D[2] = k;
}
const sdf = (p: V3): number => {
  nearest(p);
  return D[0];
};
/** Seeds' ids: a seed on the ball is told from the skin when it's shaded (its id comes from where on the ball). */

// ——— the light: the ball, a sphere of light ———

const GOLD = hex('#ffb648');
const HOT = hex('#fff2cc');
/** The ball's light at p (normal n): a sphere's, falling with the square of the distance, on the side turned to it. */
function ballLight(p: V3, n: V3, wrap = 0): number {
  const dx = B[0] - p[0];
  const dy = B[1] - p[1];
  const dz = B[2] - p[2];
  const d2 = dx * dx + dy * dy + dz * dz;
  const d = Math.sqrt(d2);
  const nl = (n[0] * dx + n[1] * dy + n[2] * dz) / d;
  const k = wrap ? sat((nl + wrap) / (1 + wrap)) : Math.max(0, nl);
  return (k * BR * BR) / d2;
}
/** How much of the ball's light passes the skimmer's mesh on its way to p (a ray to the ball's centre, met with the
 *  bowl's sphere: on a wire, shade). */
function meshShade(p: V3): number {
  const dx = B[0] - p[0];
  const dy = B[1] - p[1];
  const dz = B[2] - p[2];
  const l = len3(dx, dy, dz);
  const ux = dx / l;
  const uy = dy / l;
  const uz = dz / l;
  // the ray against the bowl's sphere: the hit below the rim
  const ox = p[0] - SK_C[0];
  const oy = p[1] - SK_C[1];
  const oz = p[2] - SK_C[2];
  const b = ox * ux + oy * uy + oz * uz;
  const c = ox * ox + oy * oy + oz * oz - SK_R * SK_R;
  const disc = b * b - c;
  if (disc < 0) return 1;
  const t = -b - Math.sqrt(disc);
  if (t < 0) return 1;
  const hx0 = p[0] + ux * t;
  const hy0 = p[1] + uy * t;
  const hz0 = p[2] + uz * t;
  if (hz0 > RIM_Z) return 1;
  const r = len2(hx0, hy0);
  const m = r > RIM_R ? 9 : meshDist(r, Math.atan2(hy0, hx0));
  // the ball's own body blocks nothing below it; the mesh casts a crisp shadow, a little softened by the ball's size
  return 0.18 + 0.82 * smooth(WIRE * 0.9, WIRE * 2.6, m);
}

/** The ball's heat as seen from the eye at a surface point: 1 at its heart (facing us), 0 at its edge. */
/** Where the heat burns hottest on the ball: towards us, up and to the left. */
const HEAT_D: V3 = norm([-0.38, -1, 0.45]);
/** The ball's heat at a surface point (normal q), as seen: 1 at its heart, 0 at its edge. */
function heatAt(q: V3, rd: V3): number {
  const nv = Math.max(0, -dot(q, rd));
  const hd = Math.max(0, dot(q, HEAT_D));
  // blisters: the skin's lumps toasted darker
  const bl = fbm(q[0] * 7 + q[2] * 3 + 11, q[1] * 7 - q[2] * 4, 3);
  return sat(0.85 * nv ** 0.6 + 0.22 * hd ** 4 - 0.1 - 0.16 * smooth(0.55, 0.85, bl) + 0.08 * (bl - 0.5));
}
function heatCol(h: number): RGB {
  if (h < 0.35) return lerp3(hx('#2a1004'), hx('#7a3a0c'), h / 0.35);
  if (h < 0.6) return lerp3(hx('#7a3a0c'), hx('#e08424'), (h - 0.35) / 0.25);
  if (h < 0.85) return lerp3(hx('#e08424'), hx('#ffc650'), (h - 0.6) / 0.25);
  return lerp3(hx('#ffbe48'), hx('#fff4d8'), (h - 0.85) / 0.15);
}

// ——— shading ———

function shadeBall(p: V3, rd: V3): Sample {
  const n = normalAt(sdf, p, 0.002);
  const l = len3(p[0] - B[0], p[1] - B[1], p[2] - B[2]);
  const q: V3 = [(p[0] - B[0]) / l, (p[1] - B[1]) / l, (p[2] - B[2]) / l];
  // the heat seen at the sphere's own normal (the seeds' bumps bend only their shading)
  const h = heatAt(q, rd);
  // how the bumps turn to the heat: a seed's side towards it lit, the other side shaded
  const tilt = (n[0] - q[0]) * HEAT_D[0] + (n[1] - q[1]) * HEAT_D[1] + (n[2] - q[2]) * HEAT_D[2];
  seedAt(q[0], q[1], q[2]);
  if (onSeedQ()) {
    // a seed: a pale grain, cream to toasted at its edge, lit by the heat under it
    const ht = seedHQ();
    const toast = hash(SQ[0], 5);
    let c = lerp3(hx('#a87440'), hx('#fff0c4'), sat(0.2 + 0.8 * ht - 0.3 * toast));
    const nv = Math.max(0, -dot(n, rd));
    c = mul3(c, 0.3 + 1.0 * sat(h * 1.05 + 0.12) * (0.7 + 0.3 * nv));
    c = add3(c, hx('#a85a14'), 0.3 * (1 - h));
    // its edge towards the heat bright, its far edge in shade
    c = add3(c, HOT, sat(tilt * 5) * (0.5 + 0.5 * h));
    c = mul3(c, 1 - 0.45 * sat(-tilt * 5));
    return { id: 2, c };
  }
  // the heat runs hot: its heart past white (the tone curve rolls it off), its edge a deep toast
  let c = mul3(heatCol(h), 0.95 + 0.85 * h * h);
  // the fried crust: blistered lumps (lit on their heat side) and fine cracks, through the gold as well as the brown
  const bk = fbm(q[0] * 16 + 3, q[1] * 16 + q[2] * 13, 3);
  const bk2 = fbm(q[0] * 16 + 3.06, q[1] * 16 + q[2] * 13 + 0.05, 3);
  c = mul3(c, 0.88 + 0.22 * smooth(0.3, 0.7, bk) + 1.8 * (bk2 - bk));
  const cr = Math.abs(fbm(q[0] * 9 + 7, q[2] * 9 - q[1] * 6, 3) - 0.5);
  if (cr < 0.018) c = lerp3(c, hx('#5a2408'), 0.55 * (1 - cr / 0.018));
  const pr = fbm(q[0] * 40, q[1] * 40 + q[2] * 30, 2);
  c = mul3(c, 1 - 0.18 * smooth(0.62, 0.75, pr));
  // each seed's shadow on the crust, on its side away from the heat
  const sx = q[0] + HEAT_D[0] * 0.04;
  const sy = q[1] + HEAT_D[1] * 0.04;
  const sz = q[2] + HEAT_D[2] * 0.04;
  const sl = len3(sx, sy, sz);
  seedAt(sx / sl, sy / sl, sz / sl);
  if (onSeedQ()) c = mul3(c, 0.5);
  // its underside darkened where it sits down in the skimmer
  c = mul3(c, 0.55 + 0.45 * smooth(B[2] - BR + 0.02, B[2] - BR + 0.3, p[2]));
  // a soft gloss of oil: a hard bright sheen up and left
  const rf = reflect(rd, n);
  c = add3(c, HOT, smooth(0.92, 0.975, dot(rf, norm([-0.55, -0.35, 0.75]))) * 0.45);
  // the cool bakery at its far edge: a thin teal rim where it turns away, low and to the right
  const fr = 1 - Math.max(0, -dot(n, rd));
  c = add3(c, hx('#46b0aa'), smooth(0.8, 0.97, fr) * 1.0 * smooth(-0.1, 0.45, q[0] - q[2] * 0.5));
  return { id: 1, c };
}

function shadeFly(i: number, p: V3, rd: V3): Sample {
  const n = normalAt((x) => flyD(x, i), p, 0.002);
  // close to the ball and still hot from the fryer: its light on them strong
  const lt = ballLight(p, n, 0.15) * 3.4;
  const f = FLY[i];
  const u = ((p[0] - f.c[0]) * f.a[0] + (p[1] - f.c[1]) * f.a[1] + (p[2] - f.c[2]) * f.a[2]) / (FLY_L / 2);
  // a pale grain: cream, toasted towards its tail; the ball's gold hard on the side turned to it, teal in its shade
  const v = ((p[0] - f.c[0]) * FLY_B[i][0] + (p[1] - f.c[1]) * FLY_B[i][1] + (p[2] - f.c[2]) * FLY_B[i][2]) / (FLY_W / 2);
  const sw = 1 - 0.55 * sat(u) ** 1.5;
  // its edge toasted, a raised seam along it (light, with a crease beside it)
  let alb = lerp3(hx('#f4dcaa'), hx('#c08848'), smooth(0.3, -1, u));
  alb = lerp3(alb, hx('#a86a30'), smooth(0.55, 0.95, Math.abs(v) / sw) * 0.7);
  const seam = Math.abs(v / sw - 0.12);
  if (seam < 0.07 && u > -0.8 && u < 0.85) alb = mul3(alb, 0.72);
  else if (seam < 0.16 && v / sw > 0.12 && u > -0.8 && u < 0.85) alb = lerp3(alb, hx('#fff6dc'), 0.45);
  let c = mul3(alb, 0.1 + 2.0 * lt);
  c = add3(c, GOLD, Math.min(0.8, lt * 1.6));
  c = add3(c, hx('#1e5a5c'), 0.4 * (1 - sat(lt * 3)));
  const rf = reflect(rd, n);
  const toB = norm([B[0] - p[0], B[1] - p[1], B[2] - p[2]]);
  c = add3(c, HOT, smooth(0.75, 0.95, dot(rf, toB)) * 0.8);
  return { id: 3, c };
}

function shadeWire(p: V3, rd: V3): Sample {
  const n = normalAt(sdf, p, 0.0015);
  const lt = ballLight(p, n);
  const r = len2(p[0], p[1]);
  // dark steel wire: the ball's gold hard on the side turned to it (its top and the bowl's inside), teal-black away
  let c = mul3(hx('#3a3e40'), 0.25 + 1.2 * lt);
  c = add3(c, GOLD, Math.min(1.6, lt * 2.2));
  const rf = reflect(rd, n);
  const toB = norm([B[0] - p[0], B[1] - p[1], B[2] - p[2]]);
  c = add3(c, HOT, smooth(0.8, 0.96, dot(rf, toB)) * 1.1);
  c = add3(c, hx('#2a6060'), 0.2 * smooth(0.2, 0.8, n[2]) * (1 - sat(lt * 4)));
  // the pocket where the ball sits on the mesh: the wires right under it in its occlusion
  const gap = len3(p[0] - B[0], p[1] - B[1], p[2] - B[2]) - BR;
  c = mul3(c, 0.35 + 0.65 * smooth(0.02, 0.2, gap));
  // the rim's wire a touch brighter: thicker, it catches more
  if (r > RIM_R - 0.04 && p[2] > RIM_Z - 0.08) c = add3(c, GOLD, 0.15);
  return { id: 4, c };
}

function shadeHandle(id: number, p: V3, rd: V3): Sample {
  const n = normalAt(handleD, p, 0.002);
  const along = (p[0] - HA0[0]) * HA_U[0] + (p[1] - HA0[1]) * HA_U[1] + (p[2] - HA0[2]) * HA_U[2];
  const lt = ballLight(p, n, 0.2);
  const rf = reflect(rd, n);
  const toB = norm([B[0] - p[0], B[1] - p[1], B[2] - p[2]]);
  const spec = smooth(0.85, 0.97, dot(rf, toB));
  if (id === 6) {
    // the ferrule: a brass sleeve wound with wire
    let c = mul3(hx('#8a6a30'), 0.2 + 1.6 * lt);
    c = add3(c, GOLD, Math.min(1, lt * 1.5));
    if (Math.abs(((along * 30) % 1) - 0.5) < 0.18) c = mul3(c, 0.6);
    c = add3(c, HOT, spec * 1.0);
    return { id, c };
  }
  // the bamboo: straw-gold with fine grain, a node every so often, varnished
  let alb = lerp3(hx('#a87a3a'), hx('#d0a45a'), fbm(along * 2, Math.atan2(n[2], n[0]) * 4, 2));
  const node = Math.abs(((along - FERRULE) / 0.9) % 1 - 0.5);
  if (node > 0.47) alb = mul3(alb, 0.55);
  if (node > 0.44 && node < 0.47) alb = lerp3(alb, hx('#f0d090'), 0.4);
  alb = mul3(alb, 0.85 + 0.15 * Math.sin(Math.atan2(n[2], n[1]) * 18));
  let c = mul3(alb, 0.12 + 2.4 * lt);
  c = add3(c, GOLD, Math.min(0.5, lt * 0.8));
  c = add3(c, hx('#1a4a4c'), 0.3 * (1 - sat(lt * 5)));
  c = add3(c, HOT, spec * 0.7);
  return { id: 5, c };
}

function shadeLip(p: V3, rd: V3): Sample {
  const n = normalAt(lipD, p, 0.002);
  const lt = ballLight(p, n, 0.15);
  // black seasoned iron, the ball's gold rim along its top, blued with heat at its edge
  let c = mul3(hx('#1c2024'), 0.4 + 1.2 * lt);
  c = add3(c, GOLD, Math.min(1.1, lt * 2.6));
  const rf = reflect(rd, n);
  const toB = norm([B[0] - p[0], B[1] - p[1], B[2] - p[2]]);
  c = add3(c, HOT, smooth(0.9, 0.985, dot(rf, toB)) * 1.4);
  c = add3(c, GOLD, smooth(0.7, 0.95, dot(rf, toB)) * 0.5);
  c = add3(c, hx('#3a6a8a'), 0.25 * smooth(0.3, 0.9, n[2]) * (1 - sat(lt * 6)));
  return { id: 7, c };
}

function shadeSteam(p: V3, rd: V3): Sample {
  const n = normalAt(steamD, p, 0.003);
  const lt = ballLight(p, n, 0.3) * 4.2;
  const z = p[2] - STEAM[2];
  const ang = Math.atan2(p[1] - STEAM[1], p[0] - STEAM[0]);
  // woven bamboo bands: a criss-cross of strips; the lid's slats radial
  let alb = lerp3(hx('#a07a44'), hx('#c8a062'), fbm(ang * 9, z * 5, 2));
  const top = ST_N * ST_TIER;
  if (z < top + 0.02) {
    const wv = Math.abs(Math.sin(ang * 36 + z * 14)) > 0.85 || Math.abs(Math.sin(ang * 36 - z * 14)) > 0.85;
    if (wv) alb = mul3(alb, 0.62);
    // the bead at each joint a darker binding
    const j = Math.abs(((z / ST_TIER + 0.5) % 1) - 0.5) * ST_TIER;
    if (j < 0.04) alb = lerp3(hx('#6a4a24'), hx('#b08850'), smooth(0.0, 0.04, j));
  } else if (Math.abs(Math.sin(ang * 18)) > 0.9) alb = mul3(alb, 0.6);
  let c = mul3(alb, 0.1 + 2.6 * lt);
  c = add3(c, GOLD, Math.min(0.5, lt * 0.9));
  c = add3(c, hx('#1e5254'), 0.5 * (1 - sat(lt * 4)));
  const fr = 1 - Math.max(0, -dot(n, rd));
  c = add3(c, GOLD, smooth(0.6, 0.95, fr) * sat(lt * 5) * 0.6);
  return { id: 8, c };
}

function shadeJar(p: V3, rd: V3): Sample {
  const n = normalAt(jarD, p, 0.002);
  const lt = ballLight(p, n, 0.2) * 3;
  const x = p[0] - JAR[0];
  const y = p[1] - JAR[1];
  const z = p[2] - JAR[2];
  const ang = Math.atan2(y, x);
  // a deep brown glaze running darker near the foot; a red paper diamond pasted on its front, gold-edged
  let alb = lerp3(hx('#3a1e10'), hx('#6a3a1c'), fbm(ang * 4, z * 6, 2));
  alb = lerp3(alb, hx('#1e0e08'), smooth(0.3, 0.0, z));
  const du = (ang + Math.PI / 2 + 0.55) * JAR_R;
  const dv = z - 0.68;
  const dia = Math.abs(du) + Math.abs(dv);
  let paper = false;
  if (dia < 0.36 && z < 1.1) {
    paper = true;
    alb = dia > 0.31 ? hx('#c89a40') : lerp3(hx('#a8160e'), hx('#c82a14'), fbm(du * 9, dv * 9, 2));
  }
  let c = mul3(alb, 0.2 + 2.6 * lt);
  c = add3(c, hx('#1a4a4c'), 0.3 * (1 - sat(lt * 4)));
  if (!paper) {
    // the glaze's gloss: the ball mirrored hard, a cool sheen of the tiles on its far side
    const rf = reflect(rd, n);
    const toB = norm([B[0] - p[0], B[1] - p[1], B[2] - p[2]]);
    c = add3(c, HOT, smooth(0.9, 0.975, dot(rf, toB)) * 1.3);
    c = add3(c, GOLD, smooth(0.6, 0.9, dot(rf, toB)) * 0.25);
    c = add3(c, hx('#3a7a7a'), smooth(0.4, 0.8, rf[1]) * smooth(-0.1, 0.4, rf[2]) * 0.3);
  }
  return { id: 9, c };
}

const TBOX = { x: 0, y: 0, w: W, h: H };

function sample(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const tw = (WALL_Y - EYE[1]) / rd[1];
  const tt = rd[2] < 0 ? (WK[2] - 0.12 - EYE[2]) / rd[2] : 40;
  const t = march(sdf, EYE, rd, 3, Math.min(tw, tt) + 0.05, 0.0012, 140);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  nearest(p);
  const id = D[1];
  if (id === 1) return shadeBall(p, rd);
  if (id === 3) return shadeFly(D[2], p, rd);
  if (id === 4) return shadeWire(p, rd);
  if (id === 5 || id === 6) return shadeHandle(id, p, rd);
  if (id === 7) return shadeLip(p, rd);
  if (id === 8) return shadeSteam(p, rd);
  return shadeJar(p, rd);
}

// ——— the bakery, per pixel ———

/** The ball's reflection in a polished surface: how near a reflected ray passes the ball (1 through its heart). */
function ballSeen(p: V3, r: V3): number {
  const ox = p[0] - B[0];
  const oy = p[1] - B[1];
  const oz = p[2] - B[2];
  const b = ox * r[0] + oy * r[1] + oz * r[2];
  if (b > 0) return 0;
  const m2 = ox * ox + oy * oy + oz * oz - b * b;
  return sat(1 - Math.sqrt(m2) / BR);
}

function wokInside(p: V3, rd: V3): RGB {
  // the inside of the wok: carbon steel spun in fine rings, dark and seasoned, blued and straw-tinted near its lip
  const n = norm([WK_C[0] - p[0], WK_C[1] - p[1], WK_C[2] - p[2]]);
  const r = len2(p[0] - WK[0], p[1] - WK[1]);
  const ring = 0.5 + 0.5 * Math.sin(r * 70 + fbm(p[0] * 2, p[1] * 2, 2) * 6);
  let alb = lerp3(hx('#15181c'), hx('#22262a'), ring * 0.6 + 0.4 * fbm(p[0] * 5, p[1] * 5, 2));
  // hammer dimples from its forging, each a small dark-rimmed dish, and worn bright patches of bare steel
  const dm = fbm(p[0] * 9 + 2, p[1] * 9, 2);
  alb = mul3(alb, 0.8 + 0.4 * smooth(0.35, 0.65, dm));
  alb = lerp3(alb, hx('#3a3a3a'), 0.35 * smooth(0.62, 0.75, fbm(p[0] * 2.5 + 9, p[1] * 2.5, 3)));
  const edge = smooth(WK_R - 1.1, WK_R - 0.1, r);
  alb = lerp3(alb, lerp3(hx('#2a3a5a'), hx('#5a4a2a'), fbm(Math.atan2(p[1] - WK[1], p[0] - WK[0]) * 3, 1, 2)), edge * 0.6);
  const lt = ballLight(p, n) * 5.8 * meshShade(p);
  let c = mul3(alb, 0.75 + 0.3 * lt);
  c = add3(c, hx('#ff9a34'), Math.min(1.0, lt * 0.7));
  // the ball and its glow mirrored in the seasoned iron, blurred by the spun rings
  const rf = reflect(rd, n);
  const seen = ballSeen(p, [rf[0], rf[1], rf[2] + 0.04 * (ring - 0.5)]);
  c = add3(c, lerp3(hx('#d07020'), hx('#ffd890'), seen), smooth(0, 0.6, seen) * 0.55);
  // the cool bakery mirrored in its far wall
  c = add3(c, hx('#1e5054'), 0.5 * smooth(0.2, 0.7, rf[2]) * (1 - edge * 0.5));
  return c;
}

function bakeryCol(x: number, y: number): RGB {
  const rd = CAM.ray(x, y);
  const tw = (WALL_Y - EYE[1]) / rd[1];
  const tz = rd[2] < 0 ? (WK[2] - EYE[2]) / rd[2] : Infinity;
  if (tz < tw) {
    const p: V3 = [EYE[0] + rd[0] * tz, EYE[1] + rd[1] * tz, WK[2]];
    const rr = len2(p[0] - WK[0], p[1] - WK[1]);
    if (rr < WK_R) {
      // into the wok: its inside, where the ray meets the bowl's sphere on the way out
      const ox = EYE[0] - WK_C[0];
      const oy = EYE[1] - WK_C[1];
      const oz = EYE[2] - WK_C[2];
      const b = ox * rd[0] + oy * rd[1] + oz * rd[2];
      const c0 = ox * ox + oy * oy + oz * oz - WK_S * WK_S;
      const t2 = -b + Math.sqrt(Math.max(0, b * b - c0));
      return wokInside([EYE[0] + rd[0] * t2, EYE[1] + rd[1] * t2, EYE[2] + rd[2] * t2], rd);
    }
    // the stove's top: dark brushed steel round the wok, the ball's light on it, its glow mirrored in streaks
    const n: V3 = [0, 0, 1];
    const lt = ballLight(p, n);
    const brush = fbm(p[0] * 30, p[1] * 1.5, 2);
    let c = mul3(lerp3(hx('#1e2a2c'), hx('#2e3c3e'), brush), 0.7 + 2.4 * lt);
    c = add3(c, GOLD, Math.min(0.7, lt * 2.4));
    const rf = reflect(rd, n);
    const seen = ballSeen(p, [rf[0] + 0.12 * (brush - 0.5), rf[1], rf[2]]);
    c = add3(c, GOLD, smooth(0, 0.5, seen) * 0.35);
    // its shade under the wok's lip
    c = mul3(c, 0.35 + 0.65 * smooth(0.02, 0.35, rr - WK_R));
    // a burner ring's grille at the front corners
    return c;
  }
  // the wall: glazed teal tiles, each a little different, dark grout, the ball's warmth on them near it
  const p: V3 = [EYE[0] + rd[0] * tw, WALL_Y, EYE[2] + rd[2] * tw];
  const [px, , pz] = p;
  const TS = 0.42;
  const tx = px / TS;
  const tz0 = pz / TS;
  const ix = Math.floor(tx);
  const iz = Math.floor(tz0);
  const fx = tx - ix;
  const fz = tz0 - iz;
  const hsh = hash(ix * 7 + 3, iz * 13 + 1);
  let alb = lerp3(hx('#0e3436'), hx('#18484a'), hsh);
  alb = lerp3(alb, hx('#0a2a30'), fbm(px * 3, pz * 3, 2) * 0.4);
  // each tile's glaze pooled at its edges (a bevel: lighter on its top edge, darker at its bottom)
  const ex = Math.min(fx, 1 - fx);
  const ez = Math.min(fz, 1 - fz);
  const grout = Math.min(ex, ez) < 0.045;
  const n: V3 = norm([fx < 0.12 ? -0.5 : fx > 0.88 ? 0.5 : 0, -1, fz < 0.12 ? -0.5 : fz > 0.88 ? 0.5 : 0]);
  const lt = ballLight(p, n) * 5;
  let c = grout ? mul3(hx('#060e10'), 1 + lt * 2) : mul3(alb, 1.0 + 1.6 * lt);
  if (!grout) {
    c = add3(c, GOLD, Math.min(0.7, lt * 0.7));
    // the glaze's gloss: the ball mirrored as a warm smear in each tile near it, and its crazing
    const rf = reflect(rd, n);
    c = add3(c, hx('#ffc070'), smooth(0.05, 0.6, ballSeen(p, rf)) * 0.6);
    c = add3(c, hx('#5a9a98'), 0.12 * smooth(0.88, 0.98, fz));
    if (fbm(px * 22 + hsh * 9, pz * 22, 2) > 0.74) c = mul3(c, 0.82);
  }
  // the wall's foot: a darker band behind the counter
  c = mul3(c, 0.55 + 0.45 * smooth(-0.1, 0.6, pz));
  return c;
}

function bakeryPx(x: number, y: number, o: Float32Array): void {
  put(o, bakeryCol(x, y));
}

// ——— the streaks behind the flying seeds ———

const BALL_S = CAM.proj(B);
function streaks(ctx: Ctx): void {
  for (const f of FLY) {
    // from the ball's edge to the seed's tail (hidden under it): a tapered wedge, as wide as the seed where it meets it
    const hb = CAM.proj([f.c[0] - f.a[0] * FLY_L * 0.3, f.c[1] - f.a[1] * FLY_L * 0.3, f.c[2] - f.a[2] * FLY_L * 0.3]);
    const dx = hb[0] - BALL_S[0];
    const dy = hb[1] - BALL_S[1];
    const l = Math.hypot(dx, dy);
    const ux = dx / l;
    const uy = dy / l;
    const tail: [number, number] = [BALL_S[0] + ux * 62, BALL_S[1] + uy * 62];
    const hw = 10;
    const g = ctx.createLinearGradient(tail[0], tail[1], hb[0], hb[1]);
    g.addColorStop(0, 'rgba(255,170,60,0)');
    g.addColorStop(0.5, 'rgba(255,176,70,0.35)');
    g.addColorStop(1, 'rgba(255,214,140,0.85)');
    ctx.beginPath();
    ctx.moveTo(tail[0], tail[1]);
    ctx.lineTo(hb[0] - uy * hw, hb[1] + ux * hw);
    ctx.arc(hb[0], hb[1], hw, Math.atan2(ux, -uy), Math.atan2(-ux, uy), true);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    // a hot core line down its middle
    const g2 = ctx.createLinearGradient(tail[0], tail[1], hb[0], hb[1]);
    g2.addColorStop(0, 'rgba(255,240,200,0)');
    g2.addColorStop(1, 'rgba(255,250,232,1)');
    ctx.beginPath();
    ctx.moveTo(tail[0] + ux * 20, tail[1] + uy * 20);
    ctx.lineTo(hb[0] - uy * 2, hb[1] + ux * 2);
    ctx.lineTo(hb[0] + uy * 2, hb[1] - ux * 2);
    ctx.closePath();
    ctx.fillStyle = g2;
    ctx.fill();
  }
}

const L = keyLight({ x: BALL_S[0], y: BALL_S[1], col: '#ffae40', reach: 260, dark: '#041214', fill: '#1a4a4c', hot: '#fff4d8', rimCol: '#ffe0a0' });

export const SESAME_CARD: CardSceneSpec = {
  id: 'sesame',
  frame: 'window',
  motion: 'still',
  focus: { x: 290, y: 140, r: 132 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, bakeryPx, 1);
        L.surround(ctx, 0.25);
        streaks(ctx);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        traceSolid(
          ctx,
          TBOX,
          2,
          sample,
          (a, b) => (a === 0 || b === 0 ? (a === 4 || b === 4 ? 1.1 : 2.6) : (a === 1 && b === 2) || (a === 2 && b === 1) ? 0.9 : a === 4 || b === 4 ? 1 : 1.8),
          hex(INK),
          40,
        );
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.1, cool: 0.18, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.5),
};

registerCardScene(SESAME_CARD);
