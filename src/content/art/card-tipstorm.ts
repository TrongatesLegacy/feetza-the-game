// Tip Storm's card (Rare: a still and one idle beat; the re-pitch gate's TS6, the tiers, Rare re-pitch run 3,
// 2026-12-22). "15% of kills: +3 tips" told by a fountain running with money: a carved limestone fountain of three
// tiers in a small piazza at golden evening, gold tip coins pouring over every lip in curtains, as water would, into a
// basin heaped and brimming with them. No foot.
//
// Lit by one key: the low sun from the right, out of the picture. It rakes the stone (a lit right side, a crisp
// terminator, the left in cool shade) and flares the coins' faces and rims; the piazza behind is in blue shade, so
// the gold reads against it.
//
// Far to near: the sky and the piazza's buildings in shade (per pixel); the paving, the fountain and every coin,
// traced pixel by pixel with march.ts (the stone a signed distance, each coin a real milled disc with a raised rim
// and a stamped slice) and inked. The beat (top): a fresh gush of coins bursts up out of the top bowl and rains down
// round the tiers, three glints, a splash of coins thrown up off the heap as they land, then it settles.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowFast } from '../../art/scene/kit';
import { type Sample, type V3, camera, cross, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth, vnoise } from '../../art/scene/pixels';
import { RARE_BUDGET, bump, rareLive, rise } from '../../art/scene/rare';
import { twinkle } from '../../art/scene/treasure';
import { type Ctx, makeCanvas } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#1a0c06';
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const rnd = (i: number, k: number): number => hash(i * 7 + 3, k * 13 + 1);

// ——— the camera (world: z up, y away from us; the fountain's axis at x = y = 0) ———

const CAM_K = 560;
const CAM = camera({ cx: 280, cy: 160, k: CAM_K, pitch: 0.05, dist: 11.5 });
const EYE = CAM.eye;

/** The sun (towards it: right, a little in front, low), its colour, the shade's fill. */
const SUN: V3 = norm([0.92, -0.06, 0.34]);
const SUN_C: RGB = [2.0, 1.42, 0.76];
const SKY_C: RGB = [0.24, 0.3, 0.52];

// ——— the fountain ———

/** The paving's level, the basin (its outer radius, its rim's top), the three bowls (radius, lip height, depth). */
const G = -1.7;
const RB = 2.75;
const RIM = G + 0.6;
const BOWLS = [
  { R: 1.78, z: -0.12, d: 0.5 },
  { R: 1.14, z: 0.98, d: 0.36 },
  { R: 0.64, z: 1.84, d: 0.24 },
];
const TOP = 2.42;

/** The heap in the basin: its height at radius r (with lumps), brimming just over the rim at the wall. */
function heapZ(x: number, y: number): number {
  const r = len2(x, y);
  return RIM + 0.05 + 0.34 * (1 - sat((r - 0.3) / 2.35)) ** 1.2 + 0.06 * (fbm(x * 1.6 + 4, y * 1.6, 3) - 0.5);
}

/** The column's radius at height z: a baluster up from the basin, a stem between each pair of bowls, the finial. */
function colR(z: number): number {
  if (z < BOWLS[0].z) {
    const t = (z - G) / (BOWLS[0].z - G);
    return 0.3 + 0.12 * Math.sin(Math.PI * sat((t - 0.15) / 0.7)) ** 2 + 0.12 * smooth(0.1, 0, t) - 0.05 * smooth(0.82, 0.95, t);
  }
  if (z < BOWLS[1].z) {
    const t = (z - BOWLS[0].z) / (BOWLS[1].z - BOWLS[0].z);
    return 0.2 + 0.08 * Math.sin(Math.PI * t) ** 2;
  }
  if (z < BOWLS[2].z) {
    const t = (z - BOWLS[1].z) / (BOWLS[2].z - BOWLS[1].z);
    return 0.14 + 0.05 * Math.sin(Math.PI * t) ** 2;
  }
  // the finial: a pine cone on a short neck
  const t = (z - BOWLS[2].z) / (TOP - BOWLS[2].z);
  return 0.08 + 0.12 * Math.sin(Math.PI * sat((t - 0.2) / 0.8)) ** 0.8 * (1 - 0.6 * smooth(0.6, 1, t));
}

/** Which part a distance found: 1 basin, 2 column, 3 bowl, 4 a heap (gold), 5 paving. */
let PART = 0;
function stoneD(p: V3): number {
  const [x, y, z] = p;
  const r = len2(x, y);
  const th = Math.atan2(y, x);
  let best = 1e9;
  PART = 0;
  // the paving (ending far off behind, where the buildings stand)
  const pav = Math.max(z - G, y - 8.5);
  if (pav < best) {
    best = pav;
    PART = 5;
  }
  if (r > RB + 0.4 && z > G + 0.25) return Math.min(best, Math.max(r - RB - 0.25, 0.05));
  // the basin: a moulded wall round a plinth step
  {
    const wr = r - (RB - 0.12);
    // its face carved in sunk panels between plain pilasters
    const pa = ((th / (Math.PI * 2)) * 14 + 100) % 1;
    const panel = smooth(0.1, 0.16, pa) * smooth(0.9, 0.84, pa) * smooth(G + 0.17, G + 0.22, z) * smooth(RIM - 0.1, RIM - 0.15, z);
    const wall = Math.max(Math.abs(wr) - 0.12 + 0.03 * panel * smooth(-0.05, 0.05, wr), Math.abs(z - (G + 0.3)) - 0.3);
    const cap = len2(r - (RB - 0.12), z - RIM) - 0.15;
    const bead = len2(r - (RB + 0.01), z - (G + 0.12)) - 0.07;
    const step = Math.max(r - (RB + 0.22), z - (G + 0.07));
    const b = Math.min(wall, cap, bead, step);
    if (b < best) {
      best = b;
      PART = 1;
    }
    // the heap of coins inside it
    if (r < RB - 0.1) {
      const hp = Math.max((z - heapZ(x, y)) * 0.7, r - (RB - 0.16), G - z);
      if (hp < best) {
        best = hp;
        PART = 4;
      }
    }
  }
  if (r > BOWLS[0].R + 0.3) return Math.min(best, r - BOWLS[0].R - 0.2);
  // the column
  if (z < TOP + 0.1) {
    const c = Math.max((r - colR(Math.max(G, z))) * 0.8, z - TOP);
    if (c < best) {
      best = c;
      PART = 2;
    }
  }
  // the bowls: a thin shell of a half ellipsoid, gadrooned underneath, a rounded lip, brimming with coins
  for (const b of BOWLS) {
    if (r > b.R + 0.2 || z > b.z + 0.3 || z < b.z - b.d - 0.15) continue;
    const lobes = 0.022 * Math.abs(Math.cos(th * 12)) * smooth(b.z - 0.04, b.z - b.d * 0.5, z);
    const e = (len2(r / b.R, (z - b.z) / b.d) - 1) * Math.min(b.R, b.d) - lobes;
    const shell = Math.max(Math.abs(e + 0.04) - 0.045, z - b.z);
    const lip = len2(r - b.R + 0.03, z - b.z) - 0.07;
    const s = Math.min(shell, lip);
    if (s < best) {
      best = s;
      PART = 3;
    }
    const fill = Math.max(e + 0.05, z - (b.z + 0.1 + 0.08 * (1 - (r / b.R) ** 2)));
    if (fill < best) {
      best = fill;
      PART = 4;
    }
  }
  return best;
}
const sdfAll = (p: V3): number => stoneD(p);

/** The sun's soft shadow from p (the stone casts; the coins don't). */
function sunShadow(p: V3, n: V3): number {
  const o: V3 = [p[0] + n[0] * 0.012, p[1] + n[1] * 0.012, p[2] + n[2] * 0.012];
  let res = 1;
  let t = 0.02;
  for (let i = 0; i < 44 && t < 7; i++) {
    const h = stoneD([o[0] + SUN[0] * t, o[1] + SUN[1] * t, o[2] + SUN[2] * t]);
    if (h < 0.0008) return 0;
    res = Math.min(res, (20 * h) / t);
    t += Math.max(0.01, h * 0.85);
  }
  return smooth(0, 1, res);
}

// ——— the coins: each a milled disc ———

interface Coin {
  c: V3;
  /** Its axis (the face's normal) and the face's two directions. */
  ax: V3;
  u: V3;
  v: V3;
  r: number;
  id: number;
}
/** A ray against a coin (a capped cylinder): the distance, and the hit's normal in HIT_N, whether it's a face. */
const HIT_N: V3 = [0, 0, 0];
let HIT_CAP = false;
const CR = 0.19;
const CH = 0.026;
let NEXT_ID = 0;
function mkCoin(c: V3, ax: V3, r = CR): Coin {
  const a = norm(ax);
  const t = Math.abs(a[2]) < 0.9 ? cross(a, [0, 0, 1]) : cross(a, [1, 0, 0]);
  const u = norm(t);
  const v = cross(a, u);
  const id = 20 + (NEXT_ID++ % 200);
  return { c, ax: a, u, v, r, id };
}
/** A random tumbling axis from a seed. */
const tumble = (i: number, k: number): V3 => norm([rnd(i, k) * 2 - 1, rnd(i, k + 1) * 2 - 1, rnd(i, k + 2) * 2 - 1]);

const COINS: Coin[] = [];
/** The curtains: from each bowl's lip, streams of coins spilling over and falling, as water does, to the tier below. */
{
  let seed = 0;
  const lands = [heapZ(1.9, -0.6), BOWLS[0].z + 0.12, BOWLS[1].z + 0.1];
  for (let bi = 0; bi < 3; bi++) {
    const b = BOWLS[bi];
    const zEnd = lands[bi];
    // a few wide sheets round the front, with stone showing between them: wide at the lip, thinning as they fall
    const sheets = [5, 4, 3][bi];
    for (let k = 0; k < sheets; k++) {
      seed++;
      const a0 = -Math.PI - 0.15 + ((k + 0.5) / sheets) * (Math.PI + 0.3) + (rnd(seed, 1) - 0.5) * 0.12;
      const half = (0.2 + rnd(seed, 2) * 0.14) * (bi === 0 ? 1 : 0.8);
      const vh = 0.45 + rnd(seed, 3) * 0.3;
      let t = rnd(seed, 5) * 0.05;
      for (let n = 0; n < 30; n++) {
        const z = b.z + 0.12 - 2.6 * t * t;
        if (z < zEnd + 0.04) break;
        const fall = sat((b.z - z) / (b.z - zEnd));
        // across the sheet: several abreast at the lip, fewer lower down
        const across = Math.max(1, Math.round((half * b.R * 2) / (CR * 1.5) * (1 - 0.55 * fall)));
        for (let j = 0; j < across; j++) {
          seed++;
          if (rnd(seed, 6) < 0.12 + 0.3 * fall) continue;
          const a = a0 + ((j + 0.5) / across - 0.5) * 2 * half * (1 - 0.3 * fall) + (rnd(seed, 9) - 0.5) * 0.08;
          const rr = b.R + 0.12 + vh * t + (rnd(seed, 10) - 0.5) * 0.08;
          const zz = z + (rnd(seed, 7) - 0.5) * 0.1;
          const ax = n === 0 ? norm([Math.cos(a) * 0.7, Math.sin(a) * 0.7, 1]) : tumble(seed, 8);
          COINS.push(mkCoin([Math.cos(a) * rr, Math.sin(a) * rr, zz], ax, CR * (0.9 + 0.2 * rnd(seed, 11))));
        }
        // falling faster: further apart lower down
        t += (CR * 1.25) / Math.max(1.4, 5.2 * t);
      }
    }
  }
  // the heap's top layer: coins lying every way over the mound
  for (let i = 0; i < 620; i++) {
    const rr = 0.35 + Math.sqrt(rnd(i, 21)) * (RB - 0.55);
    const a = rnd(i, 22) * Math.PI * 2;
    // only what can be seen (the front and the sides)
    if (Math.sin(a) > 0.55 && rr > 0.9) continue;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    const z = heapZ(x, y);
    const e = 0.05;
    const nx = -(heapZ(x + e, y) - heapZ(x - e, y)) / (2 * e);
    const ny = -(heapZ(x, y + e) - heapZ(x, y - e)) / (2 * e);
    const tl = tumble(i, 23);
    COINS.push(mkCoin([x, y, z + 0.01 + rnd(i, 24) * 0.05], norm([nx + tl[0] * 0.7, ny + tl[1] * 0.7, 1]), CR * 0.9));
  }
  // the bowls' brims: coins heaped over each lip
  for (let bi = 0; bi < 3; bi++) {
    const b = BOWLS[bi];
    const n = [10, 6, 4][bi];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI - 0.6 + rnd(i + bi * 100, 31) * (Math.PI + 1.2);
      const rr = b.R * (0.78 + 0.2 * rnd(i + bi * 100, 32));
      const z = b.z + 0.1 + 0.08 * (1 - (rr / b.R) ** 2) + 0.02;
      const tl = tumble(i + bi * 100, 33);
      COINS.push(mkCoin([Math.cos(a) * rr, Math.sin(a) * rr, z], norm([tl[0] * 0.8, tl[1] * 0.8, 1])));
    }
  }
  // splashing: coins bouncing up off the heap where the curtains land
  for (let i = 0; i < 14; i++) {
    const a = -Math.PI - 0.3 + rnd(i, 41) * (Math.PI + 0.6);
    const rr = 1.9 + rnd(i, 42) * 0.4;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    COINS.push(mkCoin([x, y, heapZ(x, y) + 0.12 + rnd(i, 43) * 0.32], tumble(i, 44)));
  }
  // a few that bounced over the rim, lying on the paving in front
  const GROUND: [number, number][] = [
    [-2.55, -3.25],
    [-2.95, -3.0],
    [2.0, -3.3],
    [2.45, -3.55],
    [2.95, -3.15],
    [3.4, -3.7],
    [1.4, -3.75],
  ];
  GROUND.forEach(([x, y], i) => COINS.push(mkCoin([x, y, G + CH + 0.002], norm([(rnd(i, 51) - 0.5) * 0.3, (rnd(i, 52) - 0.5) * 0.3, 1]), CR * 1.25)));
}

/** The coins binned by where they fall on the card, so a pixel tests only those near it. */
const BIN = 10;
const BW = Math.ceil(W / BIN);
const BH = Math.ceil(H / BIN);
function binCoins(list: Coin[]): Coin[][] {
  const bins: Coin[][] = Array.from({ length: BW * BH }, () => []);
  for (const c of list) {
    const [sx, sy] = CAM.proj(c.c);
    const d = CAM.ray(sx, sy);
    const depth = dot([c.c[0] - EYE[0], c.c[1] - EYE[1], c.c[2] - EYE[2]], d);
    const sr = (CAM_K * (c.r + CH)) / depth + 2;
    for (let j = Math.max(0, Math.floor((sy - sr) / BIN)); j <= Math.min(BH - 1, Math.floor((sy + sr) / BIN)); j++) {
      for (let i = Math.max(0, Math.floor((sx - sr) / BIN)); i <= Math.min(BW - 1, Math.floor((sx + sr) / BIN)); i++) bins[j * BW + i].push(c);
    }
  }
  return bins;
}

let BINS: Coin[][] | null = null;

function hitCoin(ro: V3, rd: V3, c: Coin): number {
  return hitCoinScaled(ro, rd, c, CH);
}

/** The face's relief at (u, v) (in the coin's radii): a raised rim and a stamped pizza slice, 0 the field. */
function relief(u: number, v: number): number {
  const rr = len2(u, v);
  const rim = smooth(0.74, 0.8, rr) * smooth(0.99, 0.93, rr);
  // the slice: a wedge, point down, its crust a raised arc across the top, two pepperoni pressed in
  const y = -v;
  const wedge = smooth(0.04, -0.02, Math.abs(u) - (y + 0.42) * 0.52) * smooth(-0.44, -0.38, y) * smooth(0.5, 0.44, y);
  const crust = smooth(0.06, 0.0, Math.abs(len2(u, y + 0.42) - 0.9)) * smooth(0.05, -0.02, Math.abs(u) - 0.42) * 0.5;
  const pep = smooth(0.11, 0.07, len2(u + 0.09, y - 0.18)) + smooth(0.09, 0.05, len2(u - 0.1, y - 0.0));
  return rim + 0.75 * wedge + crust - 0.35 * pep * wedge;
}

/** The world round a coin, as its gold mirrors it: the sun, the gold evening sky on the right, the blue shade. */
function env(r: V3, sh: number): RGB {
  const s = Math.max(0, dot(r, SUN));
  const toward = sat(0.5 + 0.5 * (r[0] * 0.9 - r[1] * 0.2));
  let c: RGB;
  if (r[2] > 0) {
    const low = lerp3([0.42, 0.44, 0.72], [1.5, 0.98, 0.5], toward);
    c = lerp3(low, [0.3, 0.34, 0.62], Math.min(1, r[2] * 1.6));
  } else {
    c = lerp3([0.36, 0.32, 0.38], [0.9, 0.62, 0.36], toward * 0.7);
  }
  const sun = (s ** 300 * 14 + s ** 40 * 2.2 + s ** 6 * 0.5) * sh;
  return [c[0] + sun * 1.2, c[1] + sun * 1.0, c[2] + sun * 0.7];
}

/** Gold's ramp from how much light a coin throws back (0 dark … 1 its body … 2 and over white-hot). */
const RAMP: [number, RGB][] = [
  [0, [40, 16, 2]],
  [0.25, [110, 52, 6]],
  [0.55, [196, 122, 16]],
  [0.9, [248, 190, 48]],
  [1.35, [255, 232, 130]],
  [2.0, [255, 252, 225]],
];
function goldRamp(I: number): RGB {
  if (I <= 0) return [...RAMP[0][1]];
  for (let i = 1; i < RAMP.length; i++) {
    if (I < RAMP[i][0]) {
      const [a, ca] = RAMP[i - 1];
      const [b, cb] = RAMP[i];
      return lerp3(ca, cb, (I - a) / (b - a));
    }
  }
  return add3(RAMP[RAMP.length - 1][1], [255, 255, 255], (I - 2) * 0.3);
}
/** A coin's colour where the ray hit it: polished gold mirroring the world, its relief catching the light. */
function shadeCoin(p: V3, rd: V3, c: Coin, nIn: V3, cap: boolean, sh: number): RGB {
  let n: V3 = nIn;
  const q: V3 = [p[0] - c.c[0], p[1] - c.c[1], p[2] - c.c[2]];
  const qu = dot(q, c.u) / c.r;
  const qv = dot(q, c.v) / c.r;
  let cav = 1;
  if (cap) {
    const e = 0.03;
    const h0 = relief(qu, qv);
    const du = (relief(qu + e, qv) - relief(qu - e, qv)) / (2 * e);
    const dv = (relief(qu, qv + e) - relief(qu, qv - e)) / (2 * e);
    const k = 0.09 * Math.sign(dot(nIn, c.ax));
    n = norm([n[0] - (c.u[0] * du + c.v[0] * dv) * k * 3, n[1] - (c.u[1] * du + c.v[1] * dv) * k * 3, n[2] - (c.u[2] * du + c.v[2] * dv) * k * 3]);
    cav = 0.78 + 0.22 * sat(h0 + 0.3);
  } else {
    // the milled edge: fine ridges round it
    const ph = Math.atan2(qv, qu);
    const g = 0.35 * Math.sin(ph * 90);
    const tg: V3 = [-Math.sin(ph) * c.u[0] + Math.cos(ph) * c.v[0], -Math.sin(ph) * c.u[1] + Math.cos(ph) * c.v[1], -Math.sin(ph) * c.u[2] + Math.cos(ph) * c.v[2]];
    n = norm([n[0] + tg[0] * g, n[1] + tg[1] * g, n[2] + tg[2] * g]);
    cav = 0.85;
  }
  const rf = reflect(rd, n);
  const e = env(rf, sh);
  const nv = Math.max(0, -dot(n, rd));
  const fres = 0.82 + 0.18 * (1 - nv) ** 4;
  const l = Math.max(0, dot(n, SUN));
  // how much light it throws back (the mirror's world, a little diffuse), mapped on to gold's own ramp: a deep
  // orange-brown in the dark, rich yellow, a pale gold hot spot, white at the sun
  const I = cav * ((0.3 * e[0] + 0.55 * e[1] + 0.15 * e[2]) * fres * 0.85 + 0.18 + 0.45 * l * sh);
  const out = goldRamp(I);
  // the sky's cool and the sun's warmth tinting what it mirrors
  out[2] += 40 * sat(e[2] - e[0]) * 0.6;
  // a hot rim on edges turned to the sun
  const rim = (1 - nv) ** 2 * l * sh;
  return add3(out, [255, 236, 170], rim * 0.9);
}

// ——— the stone and the paving ———

function light(n: V3, sh: number, alb: RGB, crisp = 0.07, occ = 1): RGB {
  const l = dot(n, SUN);
  const key = sat((l + 0.02) / crisp) * (0.3 + 0.7 * Math.max(0, l)) * sh;
  const sky = (0.32 + 0.3 * Math.max(0, n[2]) + 0.12 * Math.max(0, -n[0])) * occ;
  const bounce = (0.5 * Math.max(0, -n[2]) + 0.12) * occ;
  const out: RGB = [0, 0, 0];
  for (let k = 0; k < 3; k++) out[k] = 255 * alb[k] * (SUN_C[k] * key + SKY_C[k] * sky + [0.95, 0.62, 0.3][k] * bounce);
  return out;
}

/** Ambient occlusion from a few steps along the normal. */
function occlusion(p: V3, n: V3): number {
  let o = 0;
  for (let i = 1; i <= 4; i++) {
    const h = 0.05 * i;
    o += (h - stoneD([p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h])) / (1 + i);
  }
  return sat(1 - 4.2 * o);
}

function shadeStone(p: V3, rd: V3, part: number): Sample {
  const n = normalAt(sdfAll, p, 0.0015);
  const sh = dot(n, SUN) > -0.1 ? sunShadow(p, n) : 0;
  const occ = occlusion(p, n);
  const [x, y, z] = p;
  const th = Math.atan2(y, x);
  const r = len2(x, y);
  if (part === 4) {
    // a heap's bed: the deep of the coins between the coins, gold in the dark
    const g = fbm(x * 9, y * 9 + z * 9, 2);
    const alb: RGB = lerp3([0.42, 0.26, 0.06], [0.78, 0.5, 0.14], g);
    const c = light(n, sh, alb, 0.2, occ);
    return { id: 4, c: add3(mul3(c, 0.7), [255, 210, 120], 0.25 * sh * smooth(0.75, 0.95, g)) };
  }
  if (part === 5) {
    // the flags: worn grey-ochre stone in courses, the joints dark, in the buildings' shade but for the sun's pool
    const fx = x * 1.4;
    const fy = y * 1.4 + (Math.floor(x * 1.4) % 2) * 0.5;
    const gx = Math.abs(fx - Math.round(fx));
    const gy = Math.abs(fy - Math.round(fy));
    let alb: RGB = lerp3(hx('#a89a84'), hx('#cbbca0'), fbm(Math.floor(fx) * 3.1 + fx * 0.6, Math.floor(fy) * 2.3 + fy * 0.6, 3));
    alb = mul3(alb, 0.9 + 0.12 * vnoise(x * 12, y * 12));
    const joint = smooth(0.06, 0.02, Math.min(gx, gy));
    alb = mul3(lerp3(alb, hx('#4a4038'), joint * 0.8), 1 / 255);
    // the sun reaches the paving only in a pool round the fountain, through the gap between the buildings
    const pool = smooth(6.2, 3.4, len2((x - 0.6) * 0.8, y + 0.3));
    let c = light(n, sh * pool, alb, 0.1, occ);
    // the far piazza fades into the evening's blue air
    const far = smooth(2, 8.5, y);
    c = lerp3(c, [92, 98, 140], far * 0.55);
    return { id: 5, c };
  }
  // limestone: warm cream, weathered: pits, grain, dark water stains running down under the lips, moss in the shade
  const su = part === 2 ? th * 0.6 : th * (r + 0.2);
  let alb: RGB = lerp3(hx('#cdbf9f'), hx('#e8dcc0'), fbm(su * 2.2, z * 2.2 + part, 4));
  alb = mul3(alb, 0.9 + 0.12 * fbm(su * 9, z * 9, 2));
  if (vnoise(su * 26, z * 26) > 0.78) alb = mul3(alb, 0.82);
  if (hash(Math.floor(su * 60), Math.floor(z * 60)) > 0.975) alb = mul3(alb, 0.7);
  // water stains: streaks running down, darkest on the bowls' undersides and below the lips
  const streak = smooth(0.45, 0.8, vnoise(su * 7, z * 0.8)) * (0.5 + 0.5 * fbm(su * 3, z * 3, 2));
  let stain = 0;
  if (part === 3) stain = 0.55 * smooth(-0.1, -0.7, n[2]) + 0.4 * streak;
  else if (part === 2) stain = 0.45 * streak + 0.3 * smooth(0.3, 0, z - Math.floor(z));
  else stain = 0.35 * streak * smooth(RIM, G, z);
  alb = lerp3(alb, hx('#5e5844'), sat(stain) * 0.8);
  // moss: in the undersides and the basin's foot, out of the sun
  const moss = smooth(0.58, 0.7, fbm(su * 5 + 7, z * 5, 3)) * (part === 3 ? smooth(-0.2, -0.6, n[2]) : part === 1 ? smooth(G + 0.3, G, z) + 0.4 * smooth(-0.3, -0.7, n[2]) : 0.3 * streak);
  alb = lerp3(alb, hx('#46582a'), sat(moss * 1.3) * 0.85);
  alb = mul3(alb, 1 / 255);
  let c = light(n, sh, alb, 0.06, occ);
  // a warm rim where the stone's edge turns to the sun, and the gold's bounce up under the bowls' lips
  const nv = Math.max(0, -dot(n, rd));
  c = add3(c, [255, 214, 150], (1 - nv) ** 2.5 * Math.max(0, dot(n, SUN)) * sh * 1.3);
  c = add3(c, [200, 140, 50], 0.12 * smooth(-0.3, -0.8, n[2]) * (part === 3 ? 1 : 0));
  return { id: part, c };
}

/** The scene at a point of the card: the nearest of the stone and the coins. */
function sampleWith(bins: Coin[][]): (x: number, y: number) => Sample | null {
  return (x, y) => {
    const rd = CAM.ray(x, y);
    let t = march(sdfAll, EYE, rd, 4, 32, 0.0008, 200);
    let part = 0;
    if (t > 0) {
      stoneD([EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t]);
      part = PART;
    }
    let hit: Coin | null = null;
    let hn: V3 = [0, 0, 1];
    let hcap = false;
    const bx = Math.floor(x / BIN);
    const by = Math.floor(y / BIN);
    if (bx >= 0 && bx < BW && by >= 0 && by < BH) {
      for (const c of bins[by * BW + bx]) {
        const tc = hitCoin(EYE, rd, c);
        if (tc > 0 && (t < 0 || tc < t)) {
          t = tc;
          hit = c;
          hn = [HIT_N[0], HIT_N[1], HIT_N[2]];
          hcap = HIT_CAP;
        }
      }
    }
    if (t < 0) return null;
    const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
    if (hit) {
      if (dot(hn, rd) > 0) hn = [-hn[0], -hn[1], -hn[2]];
      const sh = sunShadow(p, hn);
      return { id: hit.id, c: shadeCoin(p, rd, hit, hn, hcap, 0.25 + 0.75 * sh) };
    }
    return shadeStone(p, rd, part);
  };
}

/** Ink: bold round the fountain and each coin, light between the coins and their heap, none on the paving's far edge. */
function inkW(a: number, b: number): number {
  const ca = a >= 20;
  const cb = b >= 20;
  if (a === 0 || b === 0) {
    const o = a || b;
    return o === 5 ? 0 : o >= 20 ? 1.2 : 1.6;
  }
  if (ca && cb) return 0.9;
  if (ca || cb) return a === 4 || b === 4 ? 0.7 : 1.1;
  if (a === 5 || b === 5) return 1.3;
  if (a === 4 || b === 4) return 1.0;
  return 1.3;
}

// ——— the sky and the piazza's buildings, in shade (per pixel) ———

/** The paving's far edge on the card (where the buildings stand). */
const FAR_Y = CAM.proj([0, 8.5, G])[1];
function backPx(x: number, y: number, o: Float32Array): void {
  // the evening sky: deep blue-violet up and to the left, gold low on the right where the sun is going down
  const gy = y / H;
  let c = lerp3(hx('#3a3c6e'), hx('#8a6a88'), sat(gy * 1.6));
  const sunG = Math.exp(-(len2((x - 600) / 340, (y - 150) / 150) ** 2));
  c = lerp3(c, hx('#ffb45a'), sunG * 0.85);
  c = add3(c, [40, 30, 50], 0.4 * (fbm(x * 0.012, y * 0.03, 3) - 0.5));
  // a few long lit clouds low on the right
  const cl = smooth(0.62, 0.7, fbm(x * 0.008 + 3, y * 0.05, 4)) * smooth(30, 70, y) * smooth(140, 100, y);
  c = lerp3(c, lerp3(hx('#c07a7a'), hx('#ffd29a'), sat((x - 200) / 360)), cl * 0.7);
  // the buildings round the piazza: a campanile on the left, a long palazzo with an arcade, a lower house on the right
  const bell = x > 34 && x < 92;
  let top = 96 + 4 * Math.sin(x * 0.02);
  if (x > 430) top = 120;
  if (bell) top = x > 50 && x < 76 ? 6 : 24;
  if (y > top && y < FAR_Y + 2) {
    // in the shade of the evening: cool blue stucco, the top edge catching the last sun, windows and arches dark
    let b = lerp3(hx('#5a6290'), hx('#6c6a92'), fbm(x * 0.05, y * 0.05, 3));
    if (bell) b = lerp3(hx('#6a6488'), hx('#7a7090'), fbm(x * 0.05, y * 0.05, 3));
    b = mul3(b, 0.86 + 0.16 * fbm(x * 0.25, y * 0.25, 3));
    // worn stucco: patches fallen away to brick, hairline cracks
    if (fbm(x * 0.04 + 5, y * 0.06, 3) > 0.66) b = lerp3(b, hx('#6e5a78'), 0.5);
    if (Math.abs(vnoise(x * 0.08, y * 0.02) - 0.5) < 0.012) b = mul3(b, 0.8);
    // the last sun on the right-hand houses' upper walls, gone gold
    if (x > 420 && !bell) b = lerp3(b, hx('#e8a868'), 0.55 * smooth(top + 30, top + 2, y));
    // the lit cap and a cornice line
    if (y < top + 4) b = x > 300 || bell ? lerp3(b, hx('#ffc27a'), 0.65) : mul3(b, 1.12);
    if (!bell && Math.abs(y - (top + 10)) < 1.4) b = mul3(b, 0.72);
    // windows in rows (dark, plain) and the arcade's arches along the ground
    if (!bell) {
      const wx = (x - 108) % 44;
      const row = y > top + 18 && y < top + 40;
      if (row && wx > 14 && wx < 30) b = wx < 17 ? hx('#7a7aa0') : y < top + 21 ? hx('#3a3a5a') : hx('#22223e');
      const ax = (x - 96) % 52;
      const ay = FAR_Y - y;
      const arch = ax > 8 && ax < 44 && (ay < 30 || len2(ax - 26, ay - 30) < 18);
      if (arch && y > top + 46) b = lerp3(hx('#262444'), hx('#3a3456'), sat(ay / 50));
    } else {
      // the belfry: an open arch with the sky through it
      if (len2(x - 63, y - 40) < 11 || (Math.abs(x - 63) < 11 && y > 40 && y < 58)) b = lerp3(hx('#3a3c6e'), hx('#5a4e7a'), 0.5);
      if (Math.abs(y - 62) < 1.5 || Math.abs(y - 24) < 1.5) b = mul3(b, 0.75);
    }
    // haze: the air between the buildings and us
    b = lerp3(b, hx('#7a7aa8'), 0.18);
    c = b;
  }
  put(o, c);
}

// ——— the beat's coins: small traced sprites, turned at eight angles ———

/** The beat's coin sprites (px across) at eight turns, from face on to edge on. */
const SPR = 44;
function coinSprites(): HTMLCanvasElement[] {
  const out: HTMLCanvasElement[] = [];
  for (let i = 0; i < 8; i++) {
    const turn = (i / 8) * Math.PI * 0.92;
    const cn = mkCoin([0, 0, 0], norm([0.18, -Math.cos(turn), Math.sin(turn)]), 1);
    const [cv, cx] = makeCanvas(SPR, SPR);
    const R0 = SPR / 2 - 2.5;
    const samp = (x: number, y: number): Sample | null => {
      const ro: V3 = [(x - SPR / 2) / R0, -5, -(y - SPR / 2) / R0];
      const rd: V3 = [0, 1, 0];
      const t = hitCoinUnit(ro, rd, cn);
      if (t < 0) return null;
      let hn: V3 = [HIT_N[0], HIT_N[1], HIT_N[2]];
      if (dot(hn, rd) > 0) hn = [-hn[0], -hn[1], -hn[2]];
      const p: V3 = [ro[0] + rd[0] * t, ro[1] + rd[1] * t, ro[2] + rd[2] * t];
      return { id: 1, c: shadeCoin(p, rd, cn, hn, HIT_CAP, 1) };
    };
    traceSolid(cx, { x: 0, y: 0, w: SPR, h: SPR }, 2, samp, () => 2.2, hex(INK));
    out.push(cv);
  }
  return out;
}
/** hitCoin for a unit coin (its thickness scaled up with it). */
function hitCoinUnit(ro: V3, rd: V3, c: Coin): number {
  const save = c.r;
  c.r = 1;
  const t = hitCoinScaled(ro, rd, c, CH / CR);
  c.r = save;
  return t;
}
/** A ray against a coin of half-thickness h (iq's capped cylinder). */
function hitCoinScaled(ro: V3, rd: V3, c: Coin, h: number): number {
  const ba: V3 = [c.ax[0] * 2 * h, c.ax[1] * 2 * h, c.ax[2] * 2 * h];
  const oc: V3 = [ro[0] - (c.c[0] - c.ax[0] * h), ro[1] - (c.c[1] - c.ax[1] * h), ro[2] - (c.c[2] - c.ax[2] * h)];
  const baba = dot(ba, ba);
  const bard = dot(ba, rd);
  const baoc = dot(ba, oc);
  const k2 = baba - bard * bard;
  const k1 = baba * dot(oc, rd) - baoc * bard;
  const k0 = baba * dot(oc, oc) - baoc * baoc - c.r * c.r * baba;
  let hh = k1 * k1 - k2 * k0;
  if (hh < 0 || Math.abs(k2) < 1e-9) return -1;
  hh = Math.sqrt(hh);
  let t = (-k1 - hh) / k2;
  const y = baoc + t * bard;
  if (y > 0 && y < baba && t > 0) {
    for (let k = 0; k < 3; k++) HIT_N[k] = (oc[k] + t * rd[k] - (ba[k] * y) / baba) / c.r;
    HIT_CAP = false;
    return t;
  }
  t = ((y < 0 ? 0 : baba) - baoc) / bard;
  if (t > 0 && Math.abs(k1 + k2 * t) < hh) {
    const s = Math.sign(y) / Math.sqrt(baba);
    for (let k = 0; k < 3; k++) HIT_N[k] = ba[k] * s;
    HIT_CAP = true;
    return t;
  }
  return -1;
}

// ——— the layers ———

const L = keyLight({ x: 620, y: 110, col: '#ffb048', reach: 520, dark: '#141634', fill: '#3a4878', hot: '#fff4d8' });

/** Where the beat's coins burst from (the top bowl's crown) and where they land (the heap). */
const CROWN = CAM.proj([0, 0, BOWLS[2].z + 0.25]);
const HEAP_Y = CAM.proj([0, -1.9, heapZ(0, -1.9)])[1];
const HEAP_X0 = CAM.proj([-2.3, -1.2, RIM])[0];
const HEAP_X1 = CAM.proj([2.3, -1.2, RIM])[0];

export const TIPSTORM_CARD: CardSceneSpec = {
  id: 'tipstorm',
  frame: 'window',
  motion: 'idle',
  focus: { x: 280, y: 150, r: 120 },
  budget: RARE_BUDGET,
  layers: [
    {
      id: 'world',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, backPx);
        L.surround(ctx, 0.45);
        BINS ??= binCoins(COINS);
        traceSolid(ctx, { x: 0, y: Math.floor(FAR_Y) - 6, w: W, h: H - Math.floor(FAR_Y) + 6 }, 2, sampleWith(BINS), inkW, hex(INK), 40);
        traceSolid(ctx, { x: 80, y: 0, w: 400, h: Math.floor(FAR_Y) - 6 }, 2, sampleWith(BINS), inkW, hex(INK), 40);
        // the coins' warm glow where the light pours off them
        glowFast(ctx, 300, HEAP_Y - 30, 160, '#ffb040', 0.12);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.08, cool: 0.12, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.55),
};

/** The beat's gush: a fresh flood of coins spilling over the top bowl's lip all round, cascading down outside the
 *  tiers and pelting the heap. Each: its side, its throw out, its delay, its spin. */
const TOPLIP = CAM.proj([0, -0.3, BOWLS[2].z + 0.1]);
const GUSH = Array.from({ length: 56 }, (_, i) => {
  const side = i % 2 ? 1 : -1;
  const out = rnd(i, 61);
  return { x0: side * (24 + out * 14), vx: side * (70 + out * 150), vy: -(rnd(i, 62) * 40), t0: 0.14 + (i % 4) * 0.07 + rnd(i, 63) * 0.12, spin: 4 + rnd(i, 64) * 8, ph: rnd(i, 65) * 8, s: 12 + rnd(i, 66) * 5, land: HEAP_Y - 4 + rnd(i, 67) * 22 };
});
/** The splash off the heap as they land: coins flipped up, each where a gush coin lands. */
const SPLASH = Array.from({ length: 26 }, (_, i) => {
  const g = GUSH[(i * 2 + 1) % GUSH.length];
  return { g, vx: (rnd(i, 72) - 0.5) * 120, vy: -(120 + rnd(i, 73) * 120), ph: rnd(i, 75) * 8, s: 12 + rnd(i, 76) * 5 };
});
/** Where a gush coin is at beat time u (or null before it starts or once it has landed), and when it lands. */
function gushAt(c: (typeof GUSH)[number], u: number): [number, number, number] | null {
  const v = (u - c.t0) * 1.6;
  if (v <= 0) return null;
  const x = TOPLIP[0] + c.x0 + c.vx * v;
  const y = TOPLIP[1] + c.vy * v + 420 * v * v;
  return [x, y, v];
}
/** The beat time a gush coin lands on the heap. */
function gushLand(c: (typeof GUSH)[number]): number {
  const A = 420;
  const B = c.vy;
  const C = TOPLIP[1] - c.land;
  const v = (-B + Math.sqrt(B * B - 4 * A * C)) / (2 * A);
  return c.t0 + v / 1.6;
}
/** The three glints: where on the curtains' biggest faces, and when. */
const GLINTS: [number, number, number][] = [
  [...CAM.proj([-1.95, -0.7, -0.45]), 0.2] as [number, number, number],
  [...CAM.proj([1.3, -0.45, 0.65]), 0.32] as [number, number, number],
  [...CAM.proj([2.0, -0.8, -0.75]), 0.46] as [number, number, number],
];

function drawCoin(ctx: Ctx, spr: HTMLCanvasElement[], x: number, y: number, s: number, turn: number, a: number): void {
  if (a <= 0.01) return;
  const f = ((Math.floor(turn) % 16) + 16) % 16;
  const i = f < 8 ? f : 15 - f;
  ctx.globalAlpha = a;
  ctx.drawImage(spr[i], x - s, y - s, s * 2, s * 2);
  ctx.globalAlpha = 1;
}

registerCardScene(
  TIPSTORM_CARD,
  rareLive({
    loop: 5,
    at: 1.4,
    dur: 2.2,
    setup() {
      let spr: HTMLCanvasElement[] | null = null;
      return {
        prepare: function* () {
          spr = coinSprites();
          yield 0;
        },
        beat() {},
        draw(ctx, u) {
          spr ??= coinSprites();
          const fade = rise(1 - u, 0.1);
          // the anticipation: the top bowl brims, a glow swelling and pulsing at its crown
          const g = bump(u, 0.14) + 0.5 * bump(sat((u - 0.12) / 0.2), 0.5);
          glowFast(ctx, CROWN[0], CROWN[1], 22 + 30 * g, '#ffc860', 0.55 * g * fade);
          drawCoin(ctx, spr, CROWN[0], CROWN[1] - 6 - 10 * g, 10 + 6 * g, u * 30, g * fade);
          twinkle(ctx, CROWN[0] + 4, CROWN[1] - 10 - 10 * g, 26 * g, g, u);
          // the gush: over the lip and down round the tiers, a little glow on each as it catches the sun
          for (const c of GUSH) {
            const q = gushAt(c, u);
            if (!q || q[1] > c.land) continue;
            drawCoin(ctx, spr, q[0], q[1], c.s, c.ph + q[2] * c.spin * 2, rise(q[2], 0.1) * fade);
          }
          // the splash: coins flipped up off the heap where the gush lands, a flash of gold there
          for (const sp of SPLASH) {
            const tl = gushLand(sp.g);
            const v = (u - tl) * 2.2;
            if (v <= 0) continue;
            const x0 = TOPLIP[0] + sp.g.x0 + sp.g.vx * (tl - sp.g.t0) * 1.6;
            const x = x0 + sp.vx * v;
            const y = sp.g.land + sp.vy * v + 420 * v * v;
            if (y > sp.g.land + 6) continue;
            drawCoin(ctx, spr, x, y, sp.s, sp.ph + v * 16, rise(v, 0.06) * fade);
            glowFast(ctx, x0, sp.g.land, 26, '#ffd070', 0.5 * bump(v, 0.15) * fade);
          }
          const hit = bump(sat((u - 0.42) / 0.5), 0.25);
          glowFast(ctx, (HEAP_X0 + HEAP_X1) / 2, HEAP_Y - 10, 200, '#ffc060', 0.4 * hit);
          // three glints on the curtains' coins
          for (const [x, y, t] of GLINTS) {
            const b = bump(sat((u - t) / 0.24), 0.4);
            if (b > 0.01) twinkle(ctx, x, y, 40 * b, b, u * 2);
          }
        },
      };
    },
  }),
);
