// Greedy Fingers' card (Common: a still; Common batch 34, the gate's GF5, the piggy bank). The card adds to every coin
// earned and costs something for it, so the picture is greed that can't hold itself: on a shelf in a child's bedroom
// at night a china piggy bank so stuffed with gold that it has cracked, gold glowing out of its slot and its cracks,
// coins spilling out of a split in its side onto the shelf. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the gold inside the pig, white-gold in the split in its
// side, hot along its cracks and up out of its slot, the brightest thing in the picture. It rims the glaze gold along
// every crack, lands on the spilled coins and pools on the shelf's thin edge. The counter-colour is the moon through
// the window at the right: the pig's cool blue shade side, its hard white glints, the window's light laid on the wall.
//
// Far to near: the bedroom (a per-pixel wall of indigo wallpaper sprinkled with gilt stars of every size and the odd
// crescent, the window's edge at the right with its frame lit cold and the moon's light laid on the wall and the shelf
// from it, the shelf's thin edge on its brackets); then traced pixel by
// pixel with march.ts and inked: the pig (a pink glazed china body, its snout, ears, trotters and curly tail, a painted
// eye and blush, the slot on its back, the cracks real fractures tapering from white-hot cores, the glaze chipped to
// white bisque along them, the split in its side broken open on a heap of gold inside, its broken edge white bisque)
// and six big gold coins (a stamped slice on each face, milled edges) spilling from the split, two in the air,
// one rolling on its edge, three down on the shelf.
//
// Scale: the pig, trotters to ears, about four fifths of the clear band's height.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type Sample, type V3, camera, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth } from '../../art/scene/pixels';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#0c0814';
/** Colours parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);

// ——— the camera (world units: z up, y away from us; the shelf's top at z 0) ———

const CAM = camera({ cx: 285, cy: 238, k: 760, pitch: 0.24, dist: 9 });
const EYE = CAM.eye;

/** The shelf's front edge (its y) and its depth; the wall behind (its y); the window's edge (its x). */
const EDGE_Y = -1.6;
const SHELF_T = 0.16;
const WALL_Y = 1.4;
const WIN_X = 4.6;

/** The pig turned on the shelf (its snout to the right and towards us): its yaw about z. */
const YAW = -0.52;
const CYW = Math.cos(YAW);
const SYW = Math.sin(YAW);
/** A world point in the pig's frame (x towards its snout, y to its left side, z up) and back. */
const toLocal = (p: V3): V3 => [p[0] * CYW + p[1] * SYW, -p[0] * SYW + p[1] * CYW, p[2]];
const toWorld = (p: V3): V3 => [p[0] * CYW - p[1] * SYW, p[0] * SYW + p[1] * CYW, p[2]];

// ——— the pig ———

/** Its body: an egg (centre, radii). */
const BODY_C: V3 = [0, 0, 1.12];
const BODY_R: V3 = [1.38, 1.0, 0.95];
/** The split in its near side: its middle (x, z) and half-size, and how deep it's broken in. */
const SPLIT = { x: 0.14, z: 0.9, ax: 0.6, az: 0.3, depth: -0.6 };
/** The slot on its back: its middle x, half-length (across), half-width. */
const SLOT = { x: -0.15, hl: 0.36, hw: 0.055 };

const smin = (a: number, b: number, k: number): number => {
  const h = sat(0.5 + (0.5 * (b - a)) / k);
  return b + (a - b) * h - k * h * (1 - h);
};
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
/** The split's outline in the side's (x, z): negative inside, its edges jagged like broken china. */
function splitShape(x: number, z: number): number {
  const u = (x - SPLIT.x) / SPLIT.ax;
  const v = (z - SPLIT.z) / SPLIT.az;
  const jag = 0.18 * Math.abs(((x * 7.3 + (v > 0 ? 0.3 : 0.8)) % 1) - 0.5) * 2 - 0.09;
  return (len2(u, v * (1 + 0.6 * u * u)) - 1 + jag) * SPLIT.az;
}

/** The pig in its own frame: its distance, and its part (1 glaze, 2 the gold inside the split, 3 the slot's inside,
 *  8 the broken edge). */
const PD = [0, 0];
function pig(q: V3): void {
  const [x, y, z] = q;
  let d = ellipsoid(x - BODY_C[0], y - BODY_C[1], z - BODY_C[2], BODY_R[0], BODY_R[1], BODY_R[2]);
  // the snout: a short drum on its front, a little turned up
  const sx = x - 1.42;
  const sr = len2(y, z - 1.18) - 0.36;
  const snout = Math.max(sr, Math.abs(sx) - 0.14) - 0.04;
  d = smin(d, snout, 0.18);
  // its ears: pointed flaps on its head, tipped forward
  for (const ey of [-0.5, 0.5]) d = smin(d, ellipsoid(x - 0.78, y - ey, z - 1.95, 0.12, 0.26, 0.3) - 0.01, 0.08);
  // its trotters: four stubby legs
  for (const [lx, ly] of [
    [0.75, -0.52],
    [0.75, 0.52],
    [-0.72, -0.52],
    [-0.72, 0.52],
  ]) {
    d = smin(d, capsule(q, [lx, ly, 0.2], [lx * 0.9, ly * 0.85, 0.6], 0.24), 0.1);
  }
  d = Math.max(d, -z);
  // its tail: a curl at its back
  const tq = len2(x + 1.42, z - 1.32) - 0.12;
  d = Math.min(d, len2(tq, y) - 0.045);
  let id = 1;
  // the slot cut down into its back
  const ds = Math.max(Math.abs(x - SLOT.x) - SLOT.hw, Math.abs(y) - SLOT.hl, 1.9 - z);
  if (-ds > d) {
    d = -ds;
    id = 3;
  }
  // the split broken into its near side, on a heap of gold
  const cav = Math.max(splitShape(x, z), y - SPLIT.depth);
  if (-cav > d) {
    d = -cav;
    id = y < SPLIT.depth - 0.03 ? 8 : 2;
  }
  PD[0] = d;
  PD[1] = id;
}

// ——— the coins ———

interface Coin {
  c: V3;
  n: V3;
}
/** The split's middle in the world, where the coins come from. */
const SPLIT_W = toWorld([SPLIT.x, -0.98, SPLIT.z]);
const COIN_R = 0.24;
const COIN_T = 0.04;
/** Six coins spilling out: two in the air, one caught on the split's lip, one rolling on its edge, two flat. */
const COINS: Coin[] = [
  { c: [SPLIT_W[0] - 0.12, SPLIT_W[1] - 0.2, SPLIT_W[2] + 0.02], n: norm([-0.35, -0.8, 0.5]) },
  { c: [SPLIT_W[0] - 0.7, SPLIT_W[1] - 0.62, SPLIT_W[2] - 0.52], n: norm([0.5, -0.6, 0.45]) },
  { c: [SPLIT_W[0] + 0.36, SPLIT_W[1] - 0.12, SPLIT_W[2] - 0.2], n: norm([0.15, -0.5, 0.85]) },
  { c: [SPLIT_W[0] - 1.1, SPLIT_W[1] - 0.45, COIN_R], n: norm([0.55, -0.82, 0]) },
  { c: [SPLIT_W[0] - 0.35, SPLIT_W[1] - 0.95, COIN_T], n: [0, 0, 1] },
  { c: [SPLIT_W[0] + 0.48, SPLIT_W[1] - 0.78, COIN_T + 0.01], n: norm([0.08, 0.05, 1]) },
];
/** Each coin's face axes (for its stamp). */
const COIN_U = COINS.map((k) => norm(Math.abs(k.n[2]) > 0.9 ? [1, 0, 0] : [-k.n[1], k.n[0], 0]));
function coinD(p: V3, k: Coin): number {
  const qx = p[0] - k.c[0];
  const qy = p[1] - k.c[1];
  const qz = p[2] - k.c[2];
  const h = qx * k.n[0] + qy * k.n[1] + qz * k.n[2];
  const r = len3(qx - k.n[0] * h, qy - k.n[1] * h, qz - k.n[2] * h);
  const a = r - (COIN_R - 0.02);
  const b = Math.abs(h) - (COIN_T - 0.02);
  return len2(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - 0.02;
}

// ——— the scene ———
// ids: 1 the glaze, 2 the gold inside the split, 3 the slot's inside, 4 a coin, 7 a crack's glowing core, 8 the
// split's broken edge (white bisque).

const D = [0, 0, 0];
function nearest(p: V3): void {
  pig(toLocal(p));
  let d = PD[0];
  let id = PD[1];
  let ci = -1;
  for (let i = 0; i < COINS.length; i++) {
    const dc = coinD(p, COINS[i]);
    if (dc < d) {
      d = dc;
      id = 4;
      ci = i;
    }
  }
  D[0] = d * 0.85;
  D[1] = id;
  D[2] = ci;
}
const sdf = (p: V3): number => {
  nearest(p);
  return D[0];
};

// ——— the light ———

/** The gold inside: at the split (strong), up out of the slot, and a little along the cracks. */
const GOLD_AT: { at: V3; k: number; reach: number }[] = [
  { at: [SPLIT_W[0], SPLIT_W[1] - 0.25, SPLIT_W[2]], k: 1.5, reach: 1.1 },
  { at: toWorld([SLOT.x, 0, 2.35]), k: 0.55, reach: 0.9 },
];
const GOLD = hex('#ffb840');
function goldOn(p: V3, n: V3, rk = 1): number {
  let f = 0;
  for (const g of GOLD_AT) {
    const dx = g.at[0] - p[0];
    const dy = g.at[1] - p[1];
    const dz = g.at[2] - p[2];
    const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    f += (g.k * (Math.max(0, (n[0] * dx + n[1] * dy + n[2] * dz) / l) * 0.85 + 0.15)) / (1 + (l / (g.reach * rk)) ** 2);
  }
  return f;
}
/** The moon, through the window at the right and behind: the cool light on the pig's far side. */
const MOON: V3 = norm([0.75, 0.35, 0.55]);
/** The window mirrored in the glaze: up and to the right. */
const GLINT: V3 = norm([0.45, -0.55, 0.7]);

/** The cracks in the glaze, in the pig's side's (x, z) (they run over its near side and its back): each a polyline
 *  from where it starts (the slot, the split) and its width there; it tapers to a hairline at its end. */
const CRACKS: { w: number; pts: [number, number][] }[] = [
  {
    w: 0.05,
    pts: [
      [-0.12, 2.06],
      [-0.28, 1.84],
      [-0.2, 1.62],
      [-0.42, 1.42],
      [-0.3, 1.2],
      [-0.4, 1.02],
    ],
  },
  {
    w: 0.05,
    pts: [
      [-0.06, 2.06],
      [0.16, 1.82],
      [0.1, 1.58],
      [0.32, 1.38],
      [0.26, 1.2],
    ],
  },
  {
    w: 0.045,
    pts: [
      [0.68, 0.98],
      [0.86, 1.14],
      [0.98, 1.06],
      [1.14, 1.2],
    ],
  },
  {
    w: 0.04,
    pts: [
      [-0.5, 1.6],
      [-0.84, 1.48],
      [-0.98, 1.62],
      [-1.18, 1.36],
    ],
  },
  {
    w: 0.032,
    pts: [
      [0.1, 1.58],
      [0.42, 1.7],
      [0.6, 1.58],
    ],
  },
  {
    w: 0.03,
    pts: [
      [-0.2, 1.62],
      [-0.5, 1.6],
    ],
  },
  {
    w: 0.028,
    pts: [
      [-0.3, 1.2],
      [-0.6, 1.14],
      [-0.72, 0.92],
    ],
  },
  {
    w: 0.026,
    pts: [
      [0.32, 1.38],
      [0.56, 1.3],
    ],
  },
];
/** Each crack's length along it (for its taper). */
const CRACK_L = CRACKS.map((C) => {
  let l = 0;
  for (let i = 1; i < C.pts.length; i++) l += len2(C.pts[i][0] - C.pts[i - 1][0], C.pts[i][1] - C.pts[i - 1][1]);
  return l;
});
/** How far (x, z) is from the nearest crack, in its own width there (below 1 inside it). */
function crackK(x: number, z: number): number {
  let best = 1e9;
  for (let c = 0; c < CRACKS.length; c++) {
    const C = CRACKS[c].pts;
    let run = 0;
    for (let i = 1; i < C.length; i++) {
      const ax = C[i - 1][0];
      const az = C[i - 1][1];
      const bx = C[i][0] - ax;
      const bz = C[i][1] - az;
      const sl = len2(bx, bz);
      const h = sat(((x - ax) * bx + (z - az) * bz) / (sl * sl));
      const e = len2(x - ax - bx * h, z - az - bz * h);
      const t = (run + h * sl) / CRACK_L[c];
      const w = CRACKS[c].w * (1 - 0.72 * t) + 0.006;
      const k = e / w;
      if (k < best) best = k;
      run += sl;
    }
  }
  return best;
}

// ——— shading ———

function shadeGlaze(p: V3, rd: V3): Sample {
  const n = normalAt(sdf, p, 0.002);
  const q = toLocal(p);
  const [x, y, z] = q;
  // the cracks over its near side and its top: a glowing gold core (its own part, so it's inked), a hot rim on the glaze
  // the cracks: a white-hot core, gold to their edges (their own part, so they're inked), the glaze chipped along them
  const ck = y < 0.35 ? crackK(x, z) : 99;
  if (ck < 1) return { id: 7, c: mul3(lerp3(hx('#fffae8'), hx('#ff9a24'), smooth(0.25, 0.95, ck)), 1.25) };
  if (ck < 2.2 && fbm(x * 13 + 3, z * 13, 2) > 0.6 - 0.12 * smooth(2.2, 1, ck)) {
    // a chip flaked off the glaze: the white bisque under it, lit gold
    return { id: 8, c: add3(mul3(hx('#efe4d4'), 0.45 + goldOn(p, n, 0.62) * 0.5), GOLD, 0.35) };
  }
  // the glaze: china pink, a painted blush and eye, the trotters' tips darker
  let alb = hx('#f0a2b4');
  const ex = x - 1.06;
  const ez = z - 1.5;
  const eyeY = y < 0 ? -0.4 : 0.4;
  const eyeD = len3(ex, (y - eyeY) * 0.8, ez);
  if (len3(x - 1.1, (y - eyeY * 1.15) * 0.8, z - 1.2) < 0.16) alb = lerp3(alb, hx('#e8708c'), 0.55);
  let id = 1;
  if (z < 0.12) alb = hx('#c87088');
  const fr = 1 - Math.abs(dot(n, rd));
  const moon = Math.max(0, dot(n, MOON));
  const g = goldOn(p, n, 0.62);
  // the cool shade and the moon on its far side; the gold from inside landing on the near side round the split
  let c = mul3(alb, 0.18 + 0.85 * moon);
  c = add3(c, hx('#2a3490'), 0.42 * (1 - moon));
  // its belly and underside deeper, the shelf's gold bounced up into them
  c = mul3(c, 0.6 + 0.4 * smooth(-0.8, 0.2, n[2]));
  c = add3(c, [alb[0] * GOLD[0] / 255, alb[1] * GOLD[1] / 255, alb[2] * GOLD[2] / 255], smooth(0, -0.7, n[2]) * Math.min(0.8, goldOn([p[0], p[1], 0], [0, 0, 1]) * 0.9));
  c = add3(c, [alb[0] * GOLD[0] / 255, alb[1] * GOLD[1] / 255, alb[2] * GOLD[2] / 255], Math.min(1.3, g * 1.3));
  // the hot gold glow in the glaze round each crack (the gold shining through the china)
  if (ck < 7) c = add3(c, hx('#ffa838'), smooth(5, 1, ck) ** 2 * 0.9 + smooth(7, 2, ck) * 0.18);
  // the painted eye: a black bead with a white glint, a lid line over it
  if (eyeD < 0.085 && Math.abs(y) > 0.25) {
    c = hx('#140c14');
    if (len2(ex + 0.025, ez - 0.03) < 0.026) c = hx('#ffffff');
    id = 5;
  }
  // its nostrils on the snout's face
  if (x > 1.5 && (len2(y - 0.13, z - 1.18) < 0.06 || len2(y + 0.13, z - 1.18) < 0.06)) c = mul3(hx('#8a3a50'), 0.4 + g);
  // the glaze's gloss: a hard white window glint, the moon's cool rim, the gold mirrored where it faces the coins
  const rf = reflect(rd, n);
  c = add3(c, hx('#ffffff'), smooth(0.978, 0.988, dot(rf, GLINT)) * 0.95);
  c = add3(c, hx('#dce8ff'), smooth(0.95, 0.98, dot(rf, MOON)) * 0.5);
  c = add3(c, hx('#a8c0ff'), smooth(0.68, 0.82, fr) * smooth(0.1, 0.5, moon) * 0.8);
  c = add3(c, GOLD, smooth(0.8, 0.97, dot(rf, norm([GOLD_AT[0].at[0] - p[0], GOLD_AT[0].at[1] - p[1], GOLD_AT[0].at[2] - p[2]]))) * 0.5);
  c = add3(c, GOLD, smooth(-0.2, -0.75, rf[2]) * 0.16 * (0.3 + fr));
  return { id, c };
}

function shadeInside(id: number, p: V3, rd: V3): Sample {
  const q = toLocal(p);
  const n = normalAt(sdf, p, 0.002);
  if (id === 8) {
    // the broken edge: white bisque, the gold on it
    const c = add3(mul3(hx('#e8dccc'), 0.35 + goldOn(p, n) * 0.8), GOLD, 0.25);
    return { id, c };
  }
  // the gold heaped inside: the edges of stacked coins, white-hot deep in, gold to its edge
  const [x, , z] = q;
  const row = Math.abs(((z * 18 + Math.sin(x * 9) * 0.4) % 1) - 0.5);
  const deep = id === 3 ? smooth(1.9, 2.15, z) : sat(1 + splitShape(x, z) / SPLIT.az);
  let c = lerp3(hx('#fff4c8'), hx('#ffa020'), deep * 0.8);
  if (row < 0.09) c = lerp3(c, hx('#c86a10'), 0.6);
  c = add3(c, hx('#ffffff'), smooth(0.2, 0.0, row) * 0.15);
  void rd;
  return { id, c: mul3(c, 1.35) };
}

function shadeCoin(ci: number, p: V3, rd: V3): Sample {
  const k = COINS[ci];
  const n0 = normalAt((q) => coinD(q, k), p, 0.002);
  const qx = p[0] - k.c[0];
  const qy = p[1] - k.c[1];
  const qz = p[2] - k.c[2];
  const h = qx * k.n[0] + qy * k.n[1] + qz * k.n[2];
  const ux = COIN_U[ci];
  const vx = norm([k.n[1] * ux[2] - k.n[2] * ux[1], k.n[2] * ux[0] - k.n[0] * ux[2], k.n[0] * ux[1] - k.n[1] * ux[0]]);
  const u = (qx * ux[0] + qy * ux[1] + qz * ux[2]) / COIN_R;
  const v = (qx * vx[0] + qy * vx[1] + qz * vx[2]) / COIN_R;
  const r = len2(u, v);
  let n = n0;
  const face = Math.abs(h) > COIN_T - 0.025;
  // the face: a raised rim, a stamped slice in its middle (lit on one side, shaded on the other)
  if (face) {
    const tilt = r > 0.78 && r < 0.9 ? 0.5 : r > 0.92 ? -0.4 : 0;
    n = norm([n0[0] + ux[0] * u * tilt * 0.6, n0[1] + ux[1] * u * tilt * 0.6, n0[2] + ux[2] * u * tilt * 0.6]);
  }
  const g = goldOn(p, n);
  const rf = reflect(rd, n);
  // polished gold: dark warm in its shade, the room's gold glow and the moon's cold glint mirrored hard
  let c = mul3(hx('#7a4a10'), 0.5 + 0.5 * Math.max(0, dot(n, MOON)));
  c = add3(c, hx('#ffc850'), Math.min(1.6, g * 1.5));
  c = add3(c, hx('#ffe8a0'), smooth(0.75, 0.95, dot(rf, norm([GOLD_AT[0].at[0] - p[0], GOLD_AT[0].at[1] - p[1], GOLD_AT[0].at[2] - p[2]]))) * 0.9);
  c = add3(c, hx('#ffffff'), smooth(0.94, 0.975, dot(rf, GLINT)) * 0.9);
  c = add3(c, hx('#c8d8ff'), smooth(0.9, 0.97, dot(rf, MOON)) * 0.5);
  // the stamp: a slice, its field sunk (a touch darker), its crust a raised bar along the top, two pepperoni dots
  if (face && r < 0.76) {
    const inSlice = Math.abs(u) < 0.34 * (v + 0.5) / 0.95 && v > -0.45 && v < 0.5;
    if (inSlice) {
      if (v > 0.32) c = add3(c, hx('#fff0c0'), 0.35);
      else if (len2(u - 0.1, v - 0.08) < 0.09 || len2(u + 0.06, v + 0.18) < 0.07) c = mul3(c, 0.55);
      else c = mul3(c, 0.8);
    }
    // the ring stamped round it
    if (r > 0.62 && r < 0.68) c = mul3(c, 0.7);
  }
  // the edge: milled ridges
  if (!face && Math.abs(Math.sin(Math.atan2(v, u) * 40)) < 0.35) c = mul3(c, 0.7);
  return { id: 4, c };
}

/** The traced box: the pig and the coins. */
const TBOX = { x: 70, y: 24, w: 440, h: 262 };

function sample(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const tt = rd[2] < 0 ? -EYE[2] / rd[2] : 30;
  const t = march(sdf, EYE, rd, 5, Math.min(16, tt + 0.02), 0.0012, 150);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  nearest(p);
  const id = D[1];
  if (id === 1) return shadeGlaze(p, rd);
  if (id === 4) return shadeCoin(D[2], p, rd);
  return shadeInside(id, p, rd);
}

// ——— the bedroom, per pixel ———

function roomCol(x: number, y: number): RGB {
  const rd = CAM.ray(x, y);
  const tw = (WALL_Y - EYE[1]) / rd[1];
  const tt = rd[2] < 0 ? -EYE[2] / rd[2] : Infinity;
  if (tt < tw) {
    const p: V3 = [EYE[0] + rd[0] * tt, EYE[1] + rd[1] * tt, 0];
    if (p[1] < EDGE_Y) {
      // the shelf's front edge, then the wall under it in the dark
      const tf = (EDGE_Y - EYE[1]) / rd[1];
      const fz = EYE[2] + rd[2] * tf;
      const fx = EYE[0] + rd[0] * tf;
      const fp: V3 = [fx, EDGE_Y, fz];
      if (fz > -SHELF_T) {
        const g = goldOn(fp, [0, -1, 0]);
        let c = mul3(lerp3(hx('#d8d0e0'), hx('#e8e2ee'), fbm(fx * 3, fz * 30, 2)), 0.14 + g * 1.4);
        c = add3(c, GOLD, Math.min(0.8, g * 0.9));
        // its top arris, a line of light
        c = add3(c, lerp3(hx('#8aa0e0'), GOLD, Math.min(1, g * 2)), smooth(-0.04, -0.008, fz) * 0.7);
        return c;
      }
      let c = lerp3(hx('#0c0c22'), hx('#16163a'), fbm(fx * 2, fz * 2, 2));
      // the shelf's shadow under it, and a bracket at each end
      c = mul3(c, 0.4 + 0.6 * smooth(-SHELF_T, -SHELF_T - 0.6, fz));
      for (const bx of [-2.6, 3.0]) if (Math.abs(fx - bx) < 0.06 && fz > -SHELF_T - 0.5 + (Math.abs(fx - bx) < 0.06 ? 0 : 0)) c = lerp3(hx('#2a2a48'), hx('#6a6a9a'), smooth(0.06, -0.06, fx - bx));
      return c;
    }
    // the shelf's top: painted wood, the gold pooled on it, the coins' and the pig's contact
    let alb = lerp3(hx('#b8a890'), hx('#d8cab0'), fbm(p[0] * 0.8, p[1] * 12, 3));
    alb = mul3(alb, 0.85 + 0.3 * Math.abs(Math.sin(p[1] * 30 + fbm(p[0], p[1] * 4, 2) * 6)) * 0.5);
    const g = goldOn(p, [0, 0, 1]);
    let c = mul3(alb, 0.08 + 0.18 * smooth(WIN_X - 3, WIN_X, p[0]) + g * 1.3);
    c = add3(c, GOLD, Math.min(0.7, g * 0.6));
    // the moonlight through the window laid across the shelf at the right, cut by a glazing bar
    const mx = p[0] - (WIN_X - 1.9) - p[1] * 0.45;
    if (mx > 0 && mx < 1.5 && Math.abs(mx - 0.75) > 0.05) c = add3(c, hx('#6a88e0'), 0.32 * smooth(0, 0.12, mx) * smooth(1.5, 1.35, mx));
    const q = toLocal(p);
    const od = ellipsoid(q[0], q[1], 0, BODY_R[0] * 0.9, BODY_R[1] * 0.85, 1);
    c = mul3(c, 0.3 + 0.7 * smooth(-0.1, 0.35, od));
    for (const k of COINS) {
      const dd = len2(p[0] - k.c[0], p[1] - k.c[1]) - COIN_R * (k.c[2] < 0.3 ? 1 : 0.6);
      c = mul3(c, 0.4 + 0.6 * smooth(-0.02, k.c[2] < 0.3 ? 0.1 : 0.4, dd));
    }
    return c;
  }
  // the wall: indigo wallpaper with little stars; the window's moonlight laid on it at the right; the gold near the pig
  const p: V3 = [EYE[0] + rd[0] * tw, WALL_Y, EYE[2] + rd[2] * tw];
  const [px, , pz] = p;
  if (px > WIN_X) {
    // the window's edge: its painted frame (lit cold), then the night through it with the moon's glow
    if (px < WIN_X + 0.22) {
      const a = (px - WIN_X) / 0.22;
      return lerp3(hx('#d0dcff'), hx('#4a5880'), smooth(0, 1, a));
    }
    // the sill along the bottom, its top edge catching the moon
    if (pz < 0.5) return lerp3(hx('#3a4670'), hx('#c8d4ff'), smooth(0.38, 0.5, pz));
    let c = lerp3(hx('#3a5aa8'), hx('#121a48'), smooth(0, 4, pz));
    c = lerp3(c, hx('#1a2458'), smooth(WIN_X + 0.2, WIN_X + 2.2, px) * 0.5);
    c = add3(c, hx('#c8d8ff'), Math.exp(-len2(px - (WIN_X + 1.2), pz - 3.4) / 0.6) * 0.8);
    if (hash(Math.floor(px * 14), Math.floor(pz * 14)) > 0.985) c = hx('#ffffff');
    return c;
  }
  let alb = lerp3(hx('#1a1a48'), hx('#24245a'), fbm(px * 1.4, pz * 1.4, 3));
  // the stars on the paper: little five-pointed ones in rows, gilt
  const sx = px / 0.55;
  const sz = pz / 0.55 + (Math.floor(sx) % 2) * 0.5;
  const cx = Math.floor(sx);
  const cz = Math.floor(sz);
  const hs = hash(cx * 3 + 1, cz * 7 + 2);
  // each star its own size and tilt, a few left out, a little moon now and then
  const fu = sx - cx - 0.5 - (hash(cx, cz) - 0.5) * 0.3;
  const fv = sz - cz - 0.5 - (hash(cz, cx + 9) - 0.5) * 0.3;
  const size = 0.07 + 0.08 * hs;
  const sr = len2(fu, fv);
  const ang = Math.atan2(fv, fu) + hs * 6;
  const moonMotif = hs > 0.95;
  const star = moonMotif
    ? sr < size * 1.1 && len2(fu - size * 0.5, fv - size * 0.3) > size * 0.9
    : hs > 0.12 && sr < size * (0.5 + 0.5 * Math.cos(ang * 5));
  const twinkle = hs < 0.12 && sr < 0.025;
  if (star) alb = lerp3(hx('#a88440'), hx('#e0bc68'), hs);
  if (twinkle) alb = hx('#8a7a68');
  const g = goldOn(p, [0, -1, 0]);
  let c = mul3(alb, 0.55 + g * 2.2);
  if (star) c = add3(c, GOLD, Math.min(1, g * 2.5));
  // the moonlight through the window laid on the wall, a slanted pane with its glazing bars
  const mx = px - (WIN_X - 1.6) + (pz - 1) * 0.35;
  if (mx > 0 && mx < 1.45 && pz > 0.4 && pz < 3.2) {
    const bar = Math.abs(mx - 0.72) < 0.05 || Math.abs(pz - 1.8) < 0.05;
    if (!bar) c = add3(c, hx('#5a78d8'), 0.45 * smooth(0, 0.1, mx) * smooth(1.45, 1.3, mx));
  }
  return c;
}

function roomPx(x: number, y: number, o: Float32Array): void {
  put(o, roomCol(x, y));
}

/** Where the gold sits on the card. */
const SPLIT_S = CAM.proj(SPLIT_W);
const SLOT_S = CAM.proj(toWorld([SLOT.x, 0, 2.06]));

const L = keyLight({ x: SPLIT_S[0], y: SPLIT_S[1], col: '#ffb030', reach: 230, dark: '#08081e', fill: '#2a2c6a', hot: '#fff6d8', rimCol: '#ffe0a0' });

export const GREEDY_CARD: CardSceneSpec = {
  id: 'greedy',
  frame: 'window',
  motion: 'still',
  focus: { x: 275, y: 150, r: 120 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, roomPx, 1);
        L.surround(ctx, 0.3);
        glowAt(ctx, SPLIT_S[0], SPLIT_S[1], 170, '#ffa830', 0.16);
        L.pool(ctx, SPLIT_S[0] - 20, 262, 170, 16, 0.45);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        traceSolid(ctx, TBOX, 2, sample, (a, b) => (a === 0 || b === 0 ? 3.2 : a === 7 || b === 7 ? 1.3 : a === 5 || b === 5 || a === 8 || b === 8 ? 1.1 : 2), hex(INK), 40);
      },
    },
    {
      id: 'fx',
      draw: (ctx) => {
        // the gold's glow out of the split and up out of the slot
        glowAt(ctx, SPLIT_S[0], SPLIT_S[1], 50, '#ffc040', 0.16);
        glowAt(ctx, SPLIT_S[0], SPLIT_S[1], 18, '#fff4d0', 0.25);
        glowAt(ctx, SLOT_S[0], SLOT_S[1] - 6, 34, '#ffc040', 0.35, 0.6);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.12, cool: 0.2, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.5),
};

registerCardScene(GREEDY_CARD);
