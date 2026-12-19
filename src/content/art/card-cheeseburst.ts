// Cheese Burst's card (Common: a still; Common batch 17, the gate's CB1, the fondue). The card gives a kill a chance to
// burst and hurt the feet round it, so the picture is the burst: in an alpine chalet at night a fondue pot erupts, a
// geyser of molten cheese frozen at its peak, splashing down over the forks round its rim. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the molten cheese itself, glowing gold, the brightest
// thing in the picture: it lights the pot's glazed shoulders and rim, the forks' steel and the table round the stand
// from above. The small blue burner flame under the pot only rims its belly cool from below, and the window's snowy
// night at the upper left puts a cool glint in every gloss (warm against cool).
//
// Far to near: the chalet at night (near-black log walls warmed round the geyser, a small window on the snow);
// traced pixel by pixel with march.ts as solids, every edge inked: the table (a thin plank edge), the wrought-iron stand
// and its burner with the blue flame, the caquelon (a red glazed pot with a white flower band and a stubby handle), the
// forks leaning on its rim (steel shafts, wooden handles with coloured ends, bread on two), a cowbell hanging at the
// upper right, and the cheese: a pool welling in the pot, a column swelling in lobes as it rises to a flared crown torn
// into spikes each swelling to a drop, two ropes flung down onto the bread (coated, dripping), thin drips down the
// pot's front, a few drops let go. All still.
//
// Scale: the pot the widest form (about 37% of the card across, the most of the 1.3:1 crop's middle), the geyser above
// it about as tall again, inside the shop's crop.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

/** The colours the shading asks for, parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
/** Lengths (Math.hypot is slow in the march's inner loop). */
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
/** A smooth union (the cheese's parts flowing into each other). */
const smin = (a: number, b: number, k: number): number => {
  const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k));
  return b + (a - b) * h - k * h * (1 - h);
};

const W = 560;
const H = 300;
const INK = '#0a0608';

// ——— the camera (world units: z up, y away from us; the pot's foot at the origin) ———

const CAM = camera({ cx: 280, cy: 252, k: 680, pitch: (13 * Math.PI) / 180, dist: 9 });

/** The cheese's light: the geyser's heart. */
const GLOW: V3 = [0, -0.1, 1.55];
/** The window's cool night: from above and to the left, a little in front (the glints in every gloss). */
const MOON = norm([-0.6, -0.35, 0.72]);
/** The burner's flame under the pot. */
const FLAME: V3 = [0, 0, -0.15];

// ——— the pot (a caquelon) ———

const PA = 1.38;
const PC = 0.8;
const PZ = 0.4;
const POT_TOP = 0.92;
const MOUTH = PA * Math.sqrt(1 - ((POT_TOP - PZ) / PC) ** 2);
const POOL_Z = POT_TOP - 0.08;

/** The pot's body: its glazed shell and rim (its handle apart, so it takes its own id). */
function bodyD(p: V3): number {
  const r = len2(p[0], p[1]);
  const z = p[2] - PZ;
  // an ellipsoid shell cut flat at its foot and its mouth (under the truth, scaled)
  const e = (len2(r / PA, z / PC) - 1) * Math.min(PA, PC) * 0.9;
  const shell = Math.max(e, -e - 0.08, -p[2], p[2] - POT_TOP);
  // the rim: a rolled lip
  const rim = len2(r - MOUTH + 0.02, p[2] - POT_TOP) - 0.065;
  return Math.min(shell, rim);
}
/** The pot: its body and its handle (a stubby tapered bar out to the back left). */
const potD = (p: V3): number => Math.min(bodyD(p), handleD(p));
const HA0: V3 = [-1.2, 0.35, 0.62];
const HA1: V3 = [-2.05, 0.75, 0.8];
const HAD = norm([HA1[0] - HA0[0], HA1[1] - HA0[1], HA1[2] - HA0[2]]);
const HAL = len3(HA1[0] - HA0[0], HA1[1] - HA0[1], HA1[2] - HA0[2]);
function handleD(p: V3): number {
  const qx = p[0] - HA0[0];
  const qy = p[1] - HA0[1];
  const qz = p[2] - HA0[2];
  const t = Math.max(0, Math.min(HAL, qx * HAD[0] + qy * HAD[1] + qz * HAD[2]));
  return len3(qx - HAD[0] * t, qy - HAD[1] * t, qz - HAD[2] * t) - (0.13 - 0.03 * (t / HAL));
}

// ——— the stand, the burner and the table ———

const TABLE_Z = -0.5;
/** The stand's three legs' angles round the pot: two at the front either side, one at the back. */
const LEGS = [-Math.PI / 2 + 0.5, Math.PI / 2, (3 * Math.PI) / 2 - 0.5];
function standD(p: V3): number {
  const r = len2(p[0], p[1]);
  // the ring cradling the pot's belly
  let m = len2(r - PA * 0.96, p[2] - 0.12) - 0.045;
  for (const a of LEGS) {
    const x0 = Math.cos(a) * PA * 0.96;
    const y0 = Math.sin(a) * PA * 0.96;
    const x1 = Math.cos(a) * PA * 1.12;
    const y1 = Math.sin(a) * PA * 1.12;
    // a leg: a capsule from the ring down to the table, flared out
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dz = TABLE_Z - 0.12;
    const L2 = dx * dx + dy * dy + dz * dz;
    const t = Math.max(0, Math.min(1, ((p[0] - x0) * dx + (p[1] - y0) * dy + (p[2] - 0.12) * dz) / L2));
    m = Math.min(m, len3(p[0] - x0 - dx * t, p[1] - y0 - dy * t, p[2] - 0.12 - dz * t) - 0.05);
  }
  return m;
}
function burnerD(p: V3): number {
  // a brass cup on the table under the pot
  const r = len2(p[0], p[1]);
  return Math.max(r - 0.3, Math.abs(p[2] - (TABLE_Z + 0.1)) - 0.1) - 0.02;
}
function flameD(p: V3): number {
  // a small blue flame: a teardrop on the cup
  const z = p[2] - (TABLE_Z + 0.2);
  if (z < -0.05 || z > 0.3) return Math.max(-0.05 - z, z - 0.3, 0.02);
  const w = 0.15 * Math.sqrt(Math.max(0, 1 - z / 0.3)) * smooth(-0.05, 0.06, z);
  return (len2(p[0], p[1]) - w) * 0.8;
}
function tableD(p: V3): number {
  return Math.max(p[2] - TABLE_Z, -p[2] + TABLE_Z - 0.3, -2.4 - p[1]);
}

/** A cowbell hanging on its strap from out of frame at the upper right (the chalet's one alpine hint): a tapered brass box,
 *  its mouth open at the bottom, a clapper's ball under it. */
const BELL: V3 = [2.6, 1.0, 2.5];
const BELL_H = 0.62;
function bellD(p: V3): number {
  const x = p[0] - BELL[0];
  const y = p[1] - BELL[1];
  const z = p[2] - BELL[2];
  // t: 0 at its crown, 1 at its mouth
  const t = Math.max(0, Math.min(1, -z / BELL_H));
  const qx = Math.abs(x) - (0.17 + 0.12 * t);
  const qy = Math.abs(y) - (0.11 + 0.06 * t);
  const qz = Math.abs(z + BELL_H / 2) - BELL_H / 2;
  const box = (len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - 0.04) * 0.85;
  const strap = Math.max(Math.abs(x) - 0.05, Math.abs(y) - 0.015, -z - 0.02, z - 2);
  const ball = len3(x, y, z + BELL_H + 0.06) - 0.06;
  return Math.min(box, strap, ball);
}

// ——— the forks ———

interface Fork {
  a: V3;
  d: V3;
  len: number;
  col: string;
  bread: boolean;
}
/** A fork leaning on the rim at an angle round it, tines in the cheese, handle out and up. */
function forkAt(ang: number, lean: number, len: number, col: string, bread = false): Fork {
  const a: V3 = [Math.cos(ang) * MOUTH * 0.55, Math.sin(ang) * MOUTH * 0.55, POOL_Z - 0.05];
  const d = norm([Math.cos(ang) * lean, Math.sin(ang) * lean, 1]);
  return { a, d, len, col, bread };
}
const FORKS: Fork[] = [
  forkAt(Math.PI + 0.3, 1.25, 1.7, '#d83020', true),
  forkAt(Math.PI - 0.55, 0.95, 1.6, '#2a6ad0'),
  forkAt(-0.25, 1.3, 1.5, '#2a9a40', true),
  forkAt(0.6, 0.9, 1.6, '#e8b020'),
];
const HANDLE_T = 0.6;
function forkD(f: Fork, p: V3): number {
  const qx = p[0] - f.a[0];
  const qy = p[1] - f.a[1];
  const qz = p[2] - f.a[2];
  const t = Math.max(0, Math.min(f.len, qx * f.d[0] + qy * f.d[1] + qz * f.d[2]));
  const e = len3(qx - f.d[0] * t, qy - f.d[1] * t, qz - f.d[2] * t);
  // a thin steel shaft, a wooden handle on its last stretch, a ball at its end
  const r = t > f.len * HANDLE_T ? 0.075 : 0.035;
  let m = e - r;
  const bx = qx - f.d[0] * f.len;
  const by = qy - f.d[1] * f.len;
  const bz = qz - f.d[2] * f.len;
  m = Math.min(m, len3(bx, by, bz) - 0.1);
  return m;
}
/** The bread on a fork: a cube on the shaft just above the rim. */
const BREAD_T = 0.78;
/** Each fork's bread's middle (by the fork's index; held once, not made per step). */
const BREAD_C: V3[] = FORKS.map((f) => addV(f.a, f.d, BREAD_T));
/** The breads' middles (the cheese coats them). */
const BREAD_COATS: V3[] = BREAD_C.filter((_, i) => FORKS[i].bread);
function breadD(i: number, p: V3): number {
  const c = BREAD_C[i];
  const qx = Math.abs(p[0] - c[0]) - 0.13;
  const qy = Math.abs(p[1] - c[1]) - 0.13;
  const qz = Math.abs(p[2] - c[2]) - 0.13;
  return len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - 0.03;
}

// ——— the cheese ———

const CROWN: V3 = [0, -0.06, 1.95];
const CAP_R = 0.7;
const CAP_H = 0.3;
/** A capsule between two points with a radius at each end. */
function capsule(p: V3, a: V3, b: V3, ra: number, rb: number): number {
  const bx = b[0] - a[0];
  const by = b[1] - a[1];
  const bz = b[2] - a[2];
  const px = p[0] - a[0];
  const py = p[1] - a[1];
  const pz = p[2] - a[2];
  const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return len3(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
}

/** A chain of capsules (a rope of cheese): its points, its radius at each, and its box. */
interface Rope {
  pts: V3[];
  rad: number[];
  lo: V3;
  hi: V3;
}
function rope(pts: V3[], rad: number[]): Rope {
  const lo: V3 = [9, 9, 9];
  const hi: V3 = [-9, -9, -9];
  pts.forEach((q, i) => {
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], q[k] - rad[i]);
      hi[k] = Math.max(hi[k], q[k] + rad[i]);
    }
  });
  return { pts, rad, lo, hi };
}
const ROPES: Rope[] = [];
/** A rope flung off the crown's rim in an arc onto a point (a fork's shaft), thinning, a fat drop at its end. */
function arcTo(ang: number, tgt: V3, rise: number, th: number): void {
  const a: V3 = [CROWN[0] + Math.cos(ang) * CAP_R * 0.8, CROWN[1] + Math.sin(ang) * CAP_R * 0.8, CROWN[2]];
  const pts: V3[] = [];
  const rad: number[] = [];
  const n = 8;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([a[0] + (tgt[0] - a[0]) * t, a[1] + (tgt[1] - a[1]) * t, a[2] + (tgt[2] - a[2]) * t + rise * 4 * t * (1 - t)]);
    rad.push(i === n ? th * 1.25 : th * (1 - 0.4 * t));
  }
  ROPES.push(rope(pts, rad));
}
/** The pot's outer radius at a height (its ellipsoid). */
const potR = (z: number): number => PA * Math.sqrt(Math.max(0, 1 - ((z - PZ) / PC) ** 2));
/** Cheese welling over the rim and running down the pot's outside at an angle round it, to a drop. */
function overflow(ang: number, down: number, th: number): void {
  const pts: V3[] = [];
  const rad: number[] = [];
  const n = 5;
  for (let i = 0; i <= n; i++) {
    const z = POT_TOP + 0.04 - down * (i / n);
    const r = (i === 0 ? MOUTH : potR(z)) + th * 0.55;
    pts.push([Math.cos(ang) * r, Math.sin(ang) * r, z]);
    rad.push(i === n ? th * 1.45 : th * (1 - 0.15 * (i / n)));
  }
  ROPES.push(rope(pts, rad));
}
/** The crown: where the column opens into a flared cup at its top, its rim torn into spikes each swelling to a drop. */
const N_SPIKE = 9;
const CUP_Z = CROWN[2] - 0.32;
/** The cup's wall's radius at a height h above its foot. */
const cupR = (h: number): number => 0.24 + 0.55 * h + 0.9 * h * h;
/** Its rim's height at an angle: low between the spikes, rising to each spike's point. */
const cupTop = (a: number): number => {
  const k = 0.5 + 0.5 * Math.cos(N_SPIKE * a + 0.5 * Math.sin(2 * a));
  return 0.3 + 0.05 * Math.sin(a * 3 + 1) + 0.26 * k ** 6;
};
const BULBS: [V3, number][] = [];
for (let i = 0; i < N_SPIKE; i++) {
  const a = (i / N_SPIKE) * Math.PI * 2;
  const h = cupTop(a) + 0.03;
  const r = cupR(h);
  BULBS.push([[Math.cos(a) * r, CROWN[1] + Math.sin(a) * r, CUP_Z + h], 0.075 + 0.03 * hash(i, 1)]);
}
function cupD(p: V3): number {
  const h = p[2] - CUP_Z;
  if (h < -0.1 || h > 0.75) return 9;
  const x = p[0];
  const y = p[1] - CROWN[1];
  const r = len2(x, y);
  const hc = Math.max(0, h);
  const R = cupR(hc);
  // far from its wall: a cheap bound (no angle needed)
  if (Math.abs(r - R) > 0.3) return (Math.abs(r - R) - 0.2) * 0.5;
  const a = Math.atan2(y, x);
  const slope = 0.55 + 1.8 * hc;
  const th = 0.09 - 0.04 * Math.min(1, hc / 0.5);
  const wall = (Math.abs(r - R) - th) / Math.sqrt(1 + slope * slope);
  let m = Math.max(wall, (h - cupTop(a)) * 0.6, -h);
  if (h > 0.2) for (const [c, rr] of BULBS) m = Math.min(m, len3(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - rr);
  return m;
}
/** Where the overflow runs (the light it throws on the pot's front). */
const OVERFLOW: [number, number, number][] = [
  [-Math.PI / 2 - 0.45, 0.22, 0.075],
  [-Math.PI / 2 + 0.5, 0.3, 0.07],
];
for (const [a, dn, th] of OVERFLOW) overflow(a, dn * 0.7, th * 0.6);
// two ropes flung far out onto the forks at either side
for (const i of [0, 2]) {
  const f = FORKS[i];
  const tgt = addV(f.a, f.d, f.len * 0.5);
  arcTo(Math.atan2(tgt[1] - CROWN[1], tgt[0] - CROWN[0]), [tgt[0], tgt[1], tgt[2] + 0.08], 0.12, 0.1);
}
/** The overflow's glow on the pot's front: a light at each run's middle, just off the glaze. */
const RUN_LIGHTS: V3[] = OVERFLOW.map(([a, dn]) => {
  const z = POT_TOP - dn * 0.5;
  const r = potR(z) + 0.25;
  return [Math.cos(a) * r, Math.sin(a) * r, z];
});
/** Drops just let go of the crown. */
const DROPS: [V3, number][] = [
  [[-0.72, -0.3, 2.42], 0.09],
  [[0.62, -0.4, 2.48], 0.08],
  [[0.08, -0.35, 2.66], 0.08],
  [[-0.25, -0.4, 2.56], 0.06],
];

const COL_LOBES = [1.08, 1.38];
function cheeseD(p: V3): number {
  // the pool, welling up round the column's foot
  const r = len2(p[0], p[1]);
  let m = r < MOUTH && p[2] < POT_TOP + 0.4 ? Math.max(p[2] - POOL_Z - 0.14 * Math.exp(-r * r * 2.5), r - MOUTH + 0.02, POOL_Z - 0.4 - p[2]) : 9;
  if (p[2] > POOL_Z - 0.1 && p[2] < CROWN[2] + CAP_H + 0.1 && r < CAP_R + 0.3) {
    // the column: thick at its foot, swelling in lobes as it rises to the crown
    const z = p[2];
    let cr = 0.36 - 0.12 * smooth(POOL_Z, CUP_Z, z);
    for (const lz of COL_LOBES) cr += 0.07 * Math.exp(-(((z - lz) / 0.11) ** 2));
    const cy = CROWN[1] * smooth(POOL_Z, CUP_Z, z);
    const col = Math.max(len2(p[0], p[1] - cy) - cr, POOL_Z - z, z - CUP_Z - 0.05);
    m = smin(m, col * 0.85, 0.16);
    // the crown: the cup flaring open at the column's top
    m = smin(m, cupD(p), 0.08);
  }
  // the ropes (each bounded by its box first)
  for (const R of ROPES) {
    const bx = Math.max(R.lo[0] - p[0], p[0] - R.hi[0], R.lo[1] - p[1], p[1] - R.hi[1], R.lo[2] - p[2], p[2] - R.hi[2]);
    // (past the smooth union's reach)
    if (bx > m + 0.09) continue;
    let d = 9;
    for (let i = 0; i < R.pts.length - 1; i++) d = Math.min(d, capsule(p, R.pts[i], R.pts[i + 1], R.rad[i], R.rad[i + 1]));
    m = smin(m, d, 0.09);
  }
  for (const [c, rr] of DROPS) m = Math.min(m, len3(p[0] - c[0], p[1] - c[1], (p[2] - c[2]) * 0.8) - rr);
  // a glossy coat of cheese over each fork's bread, a drop hanging off its front
  for (const c of BREAD_COATS) {
    // (the coat and its drop lie within 0.35 of the bread's middle)
    if (len3(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - 0.35 > m + 0.05) continue;
    const qx = Math.abs(p[0] - c[0]) - 0.12;
    const qy = Math.abs(p[1] - c[1]) - 0.12;
    const qz = Math.abs(p[2] - c[2] - 0.12) - 0.03;
    m = Math.min(m, len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - 0.055);
    m = smin(m, capsule(p, [c[0], c[1] - 0.12, c[2] + 0.08], [c[0] + 0.02, c[1] - 0.17, c[2] - 0.1], 0.05, 0.065), 0.05);
  }
  return m;
}

// ——— which parts a ray can meet (by its place on the card) ———

/** A world box's rectangle on the card (padded). */
function sbox(lo: V3, hi: V3): [number, number, number, number] {
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1e9;
  let y1 = -1e9;
  for (let k = 0; k < 8; k++) {
    const [x, y] = CAM.proj([k & 1 ? hi[0] : lo[0], k & 2 ? hi[1] : lo[1], k & 4 ? hi[2] : lo[2]]);
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return [x0 - 4, y0 - 4, x1 + 4, y1 + 4];
}
const inBox = (b: [number, number, number, number], x: number, y: number): boolean => x > b[0] && x < b[2] && y > b[1] && y < b[3];
const CHEESE_BOX = sbox([-1.75, -1.75, 0.35], [1.75, 1.0, 2.75]);
const POT_BOX = sbox([-2.25, -1.5, -0.05], [1.5, 1.5, 1.05]);
const STAND_BOX = sbox([-1.7, -1.7, TABLE_Z], [1.7, 1.7, 0.25]);
const TABLE_BOX = sbox([-6, -2.4, TABLE_Z - 0.3], [6, 6, TABLE_Z]);
const BELL_BOX = sbox([BELL[0] - 0.3, BELL[1] - 0.2, BELL[2] - BELL_H - 0.15], [BELL[0] + 0.3, BELL[1] + 0.2, BELL[2] + 2]);
let wantBell = true;
const FORK_BOX = FORKS.map((f) => {
  const b = addV(f.a, f.d, f.len);
  return sbox([Math.min(f.a[0], b[0]) - 0.2, Math.min(f.a[1], b[1]) - 0.2, Math.min(f.a[2], b[2]) - 0.2], [Math.max(f.a[0], b[0]) + 0.2, Math.max(f.a[1], b[1]) + 0.2, Math.max(f.a[2], b[2]) + 0.2]);
});
let wantCheese = true;
let wantPot = true;
let wantStand = true;
let wantTable = true;
const wantFork = FORKS.map(() => true);
function wantAll(on: boolean, x = 0, y = 0): void {
  wantCheese = on || inBox(CHEESE_BOX, x, y);
  wantPot = on || inBox(POT_BOX, x, y);
  wantStand = on || inBox(STAND_BOX, x, y);
  wantTable = on || inBox(TABLE_BOX, x, y);
  wantBell = on || inBox(BELL_BOX, x, y);
  for (let i = 0; i < FORKS.length; i++) wantFork[i] = on || inBox(FORK_BOX[i], x, y);
}

// ——— the scene's distance and parts ———

function sdf(p: V3): number {
  let m = 9;
  if (wantTable) m = tableD(p);
  if (wantBell) m = Math.min(m, bellD(p));
  if (wantStand) m = Math.min(m, standD(p), burnerD(p), flameD(p));
  if (wantPot) {
    const r = len2(p[0], p[1]);
    const pb = Math.max(r - 2.3, -p[2] - 0.1, p[2] - POT_TOP - 0.2);
    m = Math.min(m, pb > 0.1 ? pb : potD(p));
  }
  for (let i = 0; i < FORKS.length; i++) {
    if (!wantFork[i]) continue;
    const f = FORKS[i];
    m = Math.min(m, forkD(f, p));
    if (f.bread) m = Math.min(m, breadD(i, p));
  }
  if (wantCheese && p[2] > 0.3) m = Math.min(m, cheeseD(p));
  return m;
}

/** Part ids: 1 the cheese, 2 the pot, 3 its handle, 4 the stand, 5 the burner, 6 the flame, 7 the table, 8…11 the
 *  forks, 12…15 the bread on them, 16 the cowbell. */
function partAt(p: V3): number {
  let m = cheeseD(p);
  let id = 1;
  const t = (d: number, i: number): void => {
    if (d < m) {
      m = d;
      id = i;
    }
  };
  t(bodyD(p), 2);
  t(handleD(p), 3);
  t(standD(p), 4);
  t(burnerD(p), 5);
  t(flameD(p), 6);
  t(tableD(p), 7);
  t(bellD(p), 16);
  FORKS.forEach((f, i) => {
    t(forkD(f, p), 8 + i);
    if (f.bread) t(breadD(i, p), 12 + i);
  });
  return id;
}

// ——— shading ———

/** The cheese's light on a point facing n: from the geyser's heart, falling off with distance. */
function glowAt(p: V3, n: V3): number {
  const lx = GLOW[0] - p[0];
  const ly = GLOW[1] - p[1];
  const lz = GLOW[2] - p[2];
  const ld = len3(lx, ly, lz);
  let k = Math.max(0, (lx * n[0] + ly * n[1] + lz * n[2]) / ld + 0.15) * (2.6 / (0.6 + ld * ld));
  // the overflow running down the pot's front lights the glaze round it
  for (const q of RUN_LIGHTS) {
    const qx = q[0] - p[0];
    const qy = q[1] - p[1];
    const qz = q[2] - p[2];
    const qd = len3(qx, qy, qz);
    k += Math.max(0, (qx * n[0] + qy * n[1] + qz * n[2]) / qd + 0.2) * (0.22 / (0.05 + qd * qd));
  }
  return k;
}
function flameAt(p: V3, n: V3): number {
  const lx = FLAME[0] - p[0];
  const ly = FLAME[1] - p[1];
  const lz = FLAME[2] - p[2];
  const ld = len3(lx, ly, lz);
  return Math.max(0, (lx * n[0] + ly * n[1] + lz * n[2]) / ld) * (0.5 / (0.2 + ld * ld));
}
/** A hard glint of the cheese's light in a gloss (how near the reflected ray points at the geyser's heart). */
function glowGlint(p: V3, r: V3): number {
  const l = norm([GLOW[0] - p[0], GLOW[1] - p[1], GLOW[2] - p[2]]);
  return dot(r, l);
}

const CHEESE_EDGE = hex('#c4500a');
const CHEESE_MID = hex('#ffaa1a');
const CHEESE_CORE = hex('#fff0a8');

/** The direction the cheese's form is lit from (its glow reads strongest on its upper faces). */
const TOPL = norm([-0.3, -0.5, 0.8]);

/** The molten cheese: glowing gold from within (hottest where it's thick, facing us; a deep orange at its edges), with
 *  a broad cool sheen and a hard white glint of the window, and the glow's own hot gloss. */
function shadeCheese(p: V3, n: V3, d: V3): RGB {
  const nv = Math.max(0, -dot(n, d));
  const r = reflect(d, n);
  // molten gold, glowing from within: a firm terminator from its own top light (the form reads as lobes), deep orange
  // underneath and at the edges, a pale-gold heart where it's thick and faces us
  const lit = smooth(-0.25, 0.35, dot(n, TOPL));
  let c = lerp3(CHEESE_EDGE, CHEESE_MID, lit);
  c = lerp3(c, CHEESE_CORE, smooth(0.5, 1, nv) * lit * 0.9);
  // white-hot at the geyser's foot, where it's thickest
  c = add3(c, hx('#fff6d8'), 0.6 * smooth(0.6, 1, nv) * smooth(1.6, 1.0, p[2]) * smooth(0.6, 0.9, p[2]) * lit);
  c = mul3(c, 1 - 0.4 * (1 - nv) ** 2.5);
  // the gloss: the window's cool sheen and its hard white glint
  c = add3(c, hx('#bcd8ff'), 0.3 * smooth(0.8, 0.93, dot(r, MOON)));
  c = add3(c, hx('#ffffff'), 1.7 * smooth(0.95, 0.975, dot(r, MOON)));
  return mul3(c, 1.1);
}

/** The red glazed pot: lit gold from above by the cheese, its belly rimmed cool by the burner, a white flower band. */
function shadePot(p: V3, n: V3, d: V3, handle: boolean): RGB {
  const r = reflect(d, n);
  const nv = Math.max(0, -dot(n, d));
  const rr = len2(p[0], p[1]);
  let alb: RGB = hx('#a8160e');
  // inside the mouth: the glaze's inner wall, darker
  if (!handle && rr < MOUTH - 0.03 && p[2] > POOL_Z - 0.05) alb = hx('#5a0c08');
  // the flower band round the belly: small white edelweiss on the red
  if (!handle && p[2] > 0.2 && p[2] < 0.62 && rr > PA * 0.85) {
    const a = Math.atan2(p[1], p[0]);
    const u = a * PA;
    const cell = Math.round(u / 0.42);
    const du = u - cell * 0.42;
    const dz = p[2] - 0.41 - (cell % 2 ? 0.05 : -0.05);
    const fr = len2(du, dz);
    const th = Math.atan2(dz, du);
    if (fr < 0.11 * (0.55 + 0.45 * Math.abs(Math.cos(2.5 * th)))) alb = hx('#f4ece0');
    if (fr < 0.03) alb = hx('#f0b020');
    // a thin white line above and below the band
    if (Math.abs(p[2] - 0.2) < 0.012 || Math.abs(p[2] - 0.62) < 0.012) alb = hx('#f4ece0');
  }
  if (handle) alb = hx('#8a120c');
  let c = mul3(alb, 0.06);
  // the cheese's light from above: gold on the shoulders and the rim
  const g = glowAt(p, n);
  c = add3(c, [alb[0] * 1.1, alb[1] * 0.9 + 30, alb[2] * 0.5 + 6], 0.9 * g);
  // the burner's cool light up the belly
  c = add3(c, hx('#2a5ad0'), 2.0 * flameAt(p, n) * (0.4 + 0.6 * (1 - nv)));
  // the night's cool fill in the shade side
  c = add3(c, hx('#1a2a48'), 0.35 * smooth(-0.2, 0.8, dot(n, MOON)));
  // the glaze: the cheese's hot gold mirrored, and the window's white glint
  c = add3(c, hx('#ffd070'), 1.3 * smooth(0.8, 0.95, glowGlint(p, r)));
  c = add3(c, hx('#ffe8d0'), 0.7 * smooth(0.97, 0.988, dot(r, MOON)));
  c = add3(c, hx('#ffb050'), 0.6 * (1 - nv) ** 3 * smooth(0.0, 0.5, n[2]));
  return c;
}

function shadeFork(f: Fork, p: V3, n: V3, d: V3): RGB {
  const r = reflect(d, n);
  const t = dot([p[0] - f.a[0], p[1] - f.a[1], p[2] - f.a[2]], f.d);
  const g = glowAt(p, n);
  if (t > f.len - 0.12) {
    // the coloured ball at its end: glossy
    const alb = hx(f.col);
    let c = mul3(alb, 0.12 + 0.75 * g);
    c = add3(c, hx('#2a3a60'), 0.3 * smooth(-0.2, 0.8, dot(n, MOON)));
    c = add3(c, hx('#ffe0a0'), 1.0 * smooth(0.85, 0.96, glowGlint(p, r)));
    return add3(c, hx('#ffffff'), 1.2 * smooth(0.96, 0.985, dot(r, MOON)));
  }
  if (t > f.len * HANDLE_T) {
    // the wooden handle: grain along it, the glow on the side facing the geyser
    const grain = 0.8 + 0.2 * Math.sin(t * 60 + fbm(t * 8, p[2] * 8, 2) * 6);
    let c = mul3(hx('#7a4220'), (0.12 + 0.8 * g) * grain);
    c = add3(c, hx('#1e2a44'), 0.3 * smooth(-0.2, 0.8, dot(n, MOON)));
    return add3(c, hx('#ffd8a0'), 0.5 * smooth(0.85, 0.95, glowGlint(p, r)));
  }
  // the steel shaft: the dark room and the cheese's gold mirrored in it
  let c: RGB = lerp3(hx('#10141c'), hx('#3a4250'), smooth(-0.3, 0.6, r[2]));
  c = add3(c, hx('#ffb030'), 1.4 * smooth(0.6, 0.95, glowGlint(p, r)));
  c = add3(c, hx('#fff0c0'), 1.5 * smooth(0.95, 0.99, glowGlint(p, r)));
  c = add3(c, hx('#c0d8ff'), 0.8 * smooth(0.94, 0.98, dot(r, MOON)));
  return c;
}

function shadeBread(i: number, p: V3, n: V3): RGB {
  // a cube of crusty bread: a golden-brown crust on its edges and back, its torn crumb on the faces, pocked with holes
  const c0 = BREAD_C[i];
  const ax = Math.abs(p[0] - c0[0]);
  const ay = Math.abs(p[1] - c0[1]);
  const az = Math.abs(p[2] - c0[2]);
  // on an edge: the second-largest offset near the cube's half-size too
  const edge = ax + ay + az - Math.max(ax, ay, az) - Math.min(ax, ay, az) > 0.1;
  const hole = fbm(p[0] * 40 + p[2] * 7, p[2] * 40 + p[1] * 40, 2) > 0.66;
  let alb: RGB = edge ? hx('#8a4a18') : lerp3(hx('#d89a48'), hx('#a8642a'), fbm(p[0] * 20, p[2] * 20 + p[1] * 20, 2));
  if (!edge && hole) alb = hx('#5a3010');
  let c = mul3(alb, 0.25 + 0.9 * Math.min(1.2, glowAt(p, n)));
  c = add3(c, hx('#1a2440'), 0.3 * smooth(-0.2, 0.8, dot(n, MOON)));
  return c;
}

function shadeIron(p: V3, n: V3, d: V3): RGB {
  const r = reflect(d, n);
  // under the pot the cheese's light can't reach
  const occ = p[2] < 0.05 && len2(p[0], p[1]) < PA * 0.9 ? 0.08 : 1;
  let c: RGB = mul3(hx('#2a2420'), 0.15 + 0.9 * occ * glowAt(p, n));
  c = add3(c, hx('#3a6ae0'), 1.2 * flameAt(p, n));
  c = add3(c, hx('#ffc070'), 0.5 * occ * smooth(0.9, 0.98, glowGlint(p, r)));
  return c;
}

/** Splashes of cheese on the boards: their middles and sizes. */
const SPLATS: readonly (readonly [number, number, number])[] = [
  [-1.7, -0.75, 0.13],
  [1.85, -0.5, 0.11],
  [-1.25, -1.35, 0.09],
  [1.2, -1.25, 0.1],
];

function shadeTable(p: V3, n: V3): RGB {
  if (n[1] < -0.7) {
    // the plank's front edge: dark, its top arris lit
    return lerp3(hx('#0e0806'), hx('#6a3a18'), smooth(TABLE_Z - 0.08, TABLE_Z, p[2]));
  }
  // dark pine boards, the grain along them, the cheese's gold pool round the stand, drips of cheese on it
  const grain = fbm(p[0] * 1.2, p[1] * 22, 3);
  let c: RGB = lerp3(hx('#140c08'), hx('#2a1810'), grain);
  if (Math.abs(((p[1] * 1.6) % 1 + 1) % 1 - 0.5) > 0.48) c = mul3(c, 0.4);
  c = add3(c, hx('#d07a20'), 1.5 * Math.exp(-(p[0] * p[0]) / 5 - ((p[1] + 0.2) * (p[1] + 0.2)) / 2.6) * smooth(PA * 0.75, PA * 1.15, len2(p[0], p[1] - 0.15)));
  c = add3(c, hx('#2a4ac0'), 0.8 * Math.exp(-(p[0] * p[0] + p[1] * p[1]) / 0.4));
  // splashes of cheese on the boards
  for (const [x, y, s] of SPLATS) {
    if (len2((p[0] - x) * 0.8, p[1] - y) < s * (0.8 + 0.4 * fbm(p[0] * 9, p[1] * 9, 2))) return CHEESE_MID;
  }
  // the stand's shadow and the pot's (cast away from the glow, a tight dark round the burner)
  c = mul3(c, 0.4 + 0.6 * smooth(0.25, 0.5, len2(p[0], p[1])));
  for (const a of LEGS) {
    const q = len2(p[0] - Math.cos(a) * PA * 1.12, p[1] - Math.sin(a) * PA * 1.12);
    c = mul3(c, 0.35 + 0.65 * smooth(0.04, 0.16, q));
  }
  return mul3(c, 1 - 0.6 * smooth(0.3, 2.5, p[1]));
}

function shade(id: number, p: V3, n: V3, d: V3): Sample {
  if (id === 1) return { id, c: shadeCheese(p, n, d) };
  if (id === 2 || id === 3) return { id, c: shadePot(p, n, d, id === 3) };
  if (id === 4 || id === 5) return { id, c: shadeIron(p, n, d) };
  if (id === 6) {
    const z = (p[2] - (TABLE_Z + 0.2)) / 0.3;
    return { id, c: lerp3(hx('#a8e0ff'), hx('#2a5aff'), smooth(0.05, 0.8, z)) };
  }
  if (id === 7) return { id, c: shadeTable(p, n) };
  if (id === 16) {
    // the cowbell's old brass: dark, the geyser's gold on the side facing it and in its gloss, the window's glint
    const r = reflect(d, n);
    const strap = p[2] > BELL[2] + 0.02;
    let c: RGB = mul3(strap ? hx('#5a2a14') : hx('#a07028'), 0.12 + 1.6 * glowAt(p, n));
    c = add3(c, hx('#1a2a48'), 0.4 * smooth(-0.2, 0.8, dot(n, MOON)));
    if (!strap) {
      c = add3(c, hx('#ffc060'), 1.0 * smooth(0.8, 0.95, glowGlint(p, r)));
      c = add3(c, hx('#ffffff'), 0.8 * smooth(0.96, 0.985, dot(r, MOON)));
      // a painted band of red with a white cross round its waist
      if (Math.abs(p[2] - BELL[2] + BELL_H * 0.45) < 0.07 && n[1] < -0.5) c = mul3(Math.abs(p[0] - BELL[0]) < 0.035 || Math.abs(p[2] - BELL[2] + BELL_H * 0.45) < 0.015 ? hx('#f0e8e0') : hx('#c01c10'), 0.2 + 1.5 * glowAt(p, n));
    }
    return { id, c };
  }
  if (id >= 12) return { id, c: shadeBread(id - 12, p, n) };
  return { id, c: shadeFork(FORKS[id - 8], p, n, d) };
}

function inkW(a: number, b: number): number {
  if (!a || !b) return 3.2;
  const pair = (x: number, y: number): boolean => (a === x && b === y) || (a === y && b === x);
  if (pair(2, 3)) return 1.6;
  if (pair(5, 6)) return 1.2;
  return 2.4;
}

function paintSolids(ctx: Ctx): void {
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    wantAll(false, x, y);
    const d = CAM.ray(x, y);
    const t = march(sdf, eye, d, 4, 16, 0.002, 110);
    if (t < 0) return null;
    const p = addV(eye, d, t);
    wantAll(true);
    const id = partAt(p);
    return shade(id, p, normalAt(sdf, p, 0.002), d);
  };
  traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 90);
}

// ——— the chalet at night ———

const GLOW_PX = CAM.proj(GLOW);

function chaletPx(x: number, y: number, o: Float32Array): void {
  // log walls: round logs stacked, each shaded as a cylinder, near-black, the gold of the geyser warming them near it
  const LOG = 38;
  const ly = (((y + 6) % LOG) + LOG) % LOG;
  const k = ly / LOG;
  const round = Math.sin(k * Math.PI);
  const grain = fbm(x * 0.03, Math.floor((y + 6) / LOG) * 3.1 + k * 0.6, 3);
  let c: RGB = lerp3(hx('#07060a'), hx('#14100e'), round * (0.6 + 0.4 * grain));
  if (k > 0.93 || k < 0.05) c = hx('#050304');
  const gd = len2(x - GLOW_PX[0], (y - GLOW_PX[1]) * 1.2);
  c = add3(c, mul3(hx('#6a3410'), round * 0.7 + 0.3), Math.exp(-gd / 120) * 0.75);
  // a small window at the upper left on the snowy night: deep blue, snow on the sill outside, flakes, a cross mullion
  const wx0 = 70;
  const wx1 = 158;
  const wy0 = 16;
  const wy1 = 96;
  if (x > wx0 - 8 && x < wx1 + 8 && y > wy0 - 8 && y < wy1 + 8) {
    const inside = x > wx0 && x < wx1 && y > wy0 && y < wy1;
    if (!inside) c = lerp3(hx('#2a1a10'), hx('#4a2c18'), smooth(wy1 + 8, wy0 - 8, y));
    else {
      c = lerp3(hx('#14305a'), hx('#081530'), smooth(wy0, wy1, y));
      // a snowy slope outside and a far pine
      const hill = wy1 - 18 - 8 * Math.sin((x - wx0) * 0.03);
      if (y > hill) c = lerp3(hx('#7a98c0'), hx('#46628c'), smooth(hill, wy1, y));
      const tx = x - 135;
      if (Math.abs(tx) < (y - (hill - 46)) * 0.35 && y < hill + 2 && y > hill - 46) c = hx('#0e1e30');
      // snow falling: round flakes, a few to each cell
      const gx = Math.floor(x / 9);
      const gy = Math.floor(y / 9);
      if (hash(gx, gy) > 0.55) {
        const fx = gx * 9 + 2 + 5 * hash(gx, gy + 7);
        const fy = gy * 9 + 2 + 5 * hash(gx + 3, gy);
        c = add3(c, hx('#e8f2ff'), 0.6 * smooth(1.6, 0.6, len2(x - fx, y - fy)));
      }
      // the mullions
      if (Math.abs(x - (wx0 + wx1) / 2) < 3 || Math.abs(y - (wy0 + wy1) / 2) < 3) c = hx('#2a1a10');
      // frost in the pane's corners
      const cx = Math.min(x - wx0, wx1 - x);
      const cy = Math.min(y - wy0, wy1 - y);
      c = add3(c, hx('#c0d8ff'), 0.4 * smooth(14, 0, Math.min(cx, cy)) * fbm(x * 0.3, y * 0.3, 2));
    }
  }
  put(o, c);
}

const L = keyLight({ x: GLOW_PX[0], y: GLOW_PX[1], col: '#ffb030', reach: 300, dark: '#07050a', fill: '#1a2a4a', hot: '#fff0c0', rimCol: '#ffd080' });

export const CHEESEBURST_CARD: CardSceneSpec = {
  id: 'cheeseburst',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 150, r: 118 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, chaletPx);
        L.bloom(ctx, 0.35, 90);
      },
    },
    { id: 'solids', draw: (ctx) => paintSolids(ctx) },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.04, cool: 0.2, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.35, 0.45),
};

registerCardScene(CHEESEBURST_CARD);
