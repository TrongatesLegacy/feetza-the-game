// Crust Shards' card (Rare: a still and one idle beat; the re-pitch gate's CS16, the clay shoot, Rare re-pitch run 4,
// 2026-12-22). "35% of kills: hit 3 random feet", told by one crust clay bursting into shards that hit three others.
// Over a field on a clear afternoon, a clay pigeon baked as crust (the classic shallow dome with a raised ring, golden,
// ribbed and scored, its underside pale) bursts in mid-air: a white-hot flash at its heart, its big jagged pieces
// flying apart, each with a crust face and a pale crumb break, a puff of crumb dust between them. Three of its shards
// streak off on bright arcs into three more crust clays further off, and each one cracks where it's hit, the cracks
// flaring gold, crumbs spitting off. No foot, no gun. The place (Rare fix run G, to Tron's note "the background makes
// zero sense and looks low effort"): a real shooting ground, painted per pixel (the trap house in its turf mound with
// the red flag flying, a dry-stone wall across the field, oaks and a hedge on its far edge, farmland rolling away to
// blue hills, cumulus heaped over them).
//
// Lit by one key: the sun, high and to the upper left, out of the picture. It gives every shard and clay a hot spot, a
// crisp terminator and a rim on the edges turned to it, against a deep clear blue sky; the field's warm bounce lifts
// their undersides; the flash is the only other light, on the shards' inner faces round it.
//
// Far to near: the ground (per pixel: the sky and its clouds, the hills, the trees, the hedge, the wall, the field,
// the trap house; the flag's pole); the three arcs (per pixel, glowing); the three hit clays and the burst's shards,
// traced pixel by pixel with march.ts and inked, in sprites; the flash and the dust. It never sits still: on top, every
// frame, the flag flies, the near grass sways in gusts, rooks wheel far off and cloud shadows slide over the field
// (the still holds their first moment). The beat on top of that: the burst flashes, the three arcs streak, the three
// hits crack and puff in turn, then settle.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowFast } from '../../art/scene/kit';
import { type Sample, type V3, camera, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth, vnoise } from '../../art/scene/pixels';
import { RARE_BUDGET, bump, rise, spring } from '../../art/scene/rare';
import { type Ctx, rgba } from '../../art/util';
import { type CardHooks, type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#1a0c06';
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);

// ——— the camera: low, looking a little up across the field ———

const CAM = camera({ cx: 280, cy: 150, k: 800, pitch: -0.13, dist: 10 });
const EYE = CAM.eye;
/** A point in the world on the card at (sx, sy), `t` along the ray from the eye. */
const at = (sx: number, sy: number, t: number): V3 => {
  const r = CAM.ray(sx, sy);
  return [EYE[0] + r[0] * t, EYE[1] + r[1] * t, EYE[2] + r[2] * t];
};

/** The sun (towards it: up, left, a little in front), its light, the sky's fill, the field's bounce, the flash's. */
const SUN: V3 = norm([-0.6, -0.32, 0.74]);
const SUN_C: RGB = [1.34, 1.22, 1.0];
const SKY_C: RGB = [0.3, 0.42, 0.66];
const FIELD_C: RGB = [0.42, 0.4, 0.16];
const FLASH_C: RGB = [2.2, 1.6, 0.8];

// ——— a clay ———

/** A clay's radius, its dome's height, its shell's thickness. */
const CR = 0.75;
const CH = 0.24;
/** Where the raised ring stands (a fraction of the radius). */
const RING = 0.66;
const CT = 0.045;
/** The dome's outer surface (its own frame: z up from its rim's foot), with its raised ring near the edge and its
 *  ribs. */
function domeZ(r: number): number {
  const t = sat(r / CR);
  // a flattish crown, a raised ring standing up round it, then the shoulder rolling down into a steep skirt
  return CH * (1 - t * t) ** 0.5 + 0.075 * Math.exp(-(((t - RING) / 0.055) ** 2)) - SKIRT * smooth(0.82, 1.0, t) + 0.01 * Math.sin(t * 40) * smooth(0.12, 0.25, t) * smooth(0.56, 0.48, t);
}
/** The clay's distance in its own frame, and which face holds it: 1 crust (top), 3 underside. */
let FACE = 1;
/** How far its skirt drops at the edge (a whole clay's full; a shard's less, so the broken pieces show their crust). */
let SKIRT = 0.13;
function clayD(x: number, y: number, z: number): number {
  const r = len2(x, y);
  const zo = domeZ(r);
  const mid = zo - CT * 0.5;
  const dz = z - mid;
  // the shell, its edge rolled round
  const d = Math.max(Math.abs(dz) - CT * 0.5, r - CR);
  FACE = dz > 0 || r > CR - 0.02 ? 1 : 3;
  return d * 0.6;
}

/** A clay's frame: its middle (world), its axes (e1, e2 across the disc, u up through its dome). */
interface Frame {
  c: V3;
  e1: V3;
  e2: V3;
  u: V3;
}
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function frameOf(c: V3, up: V3, spin: number): Frame {
  const u = norm(up);
  const a: V3 = Math.abs(u[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  let e1 = norm(cross(a, u));
  let e2 = cross(u, e1);
  const cs = Math.cos(spin);
  const sn = Math.sin(spin);
  const n1: V3 = [e1[0] * cs + e2[0] * sn, e1[1] * cs + e2[1] * sn, e1[2] * cs + e2[2] * sn];
  e2 = cross(u, n1);
  e1 = n1;
  return { c, e1, e2, u };
}
/** A rotation (axis-angle) as a 3 × 3 (rows). */
function rot(axis: V3, a: number): number[] {
  const [x, y, z] = norm(axis);
  const c = Math.cos(a);
  const s = Math.sin(a);
  const t = 1 - c;
  return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
}

// ——— the shards: the burst clay's disc cut into jagged cells ———

/** The cells' seeds on the disc (its own frame); each cell is a shard. */
const SEEDS: [number, number][] = (() => {
  const out: [number, number][] = [[0.05, 0.02]];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    out.push([Math.cos(a) * 0.36, Math.sin(a) * 0.36]);
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.1;
    out.push([Math.cos(a) * 0.68, Math.sin(a) * 0.68]);
  }
  return out.map(([x, y], i) => [x + (hash(i, 3) - 0.5) * 0.12, y + (hash(i, 5) - 0.5) * 0.12]);
})();
/** How far inside its cell a point of the disc is (negative inside), the break line ragged. */
function cellD(i: number, x: number, y: number): number {
  const [sx, sy] = SEEDS[i];
  let d = -1e9;
  for (let j = 0; j < SEEDS.length; j++) {
    if (j === i) continue;
    const [tx, ty] = SEEDS[j];
    const dx = tx - sx;
    const dy = ty - sy;
    const L = Math.hypot(dx, dy);
    // the bisector's distance (positive past it, towards j)
    const b = ((x - (sx + tx) / 2) * dx + (y - (sy + ty) / 2) * dy) / L;
    if (b > d) d = b;
  }
  // ragged: a saw of little teeth and a wander
  return d + 0.03 * (vnoise(x * 14 + i * 3, y * 14) - 0.5) + 0.018 * (vnoise(x * 40, y * 40 + i) - 0.5);
}

/** The burst clay: its middle and how it's tipped (its dome to us and to the sun). */
const BURST_C = at(194, 136, 7.0);
const BURST: Frame = frameOf(BURST_C, [-0.32, -0.74, 0.6], 0.3);

interface Shard {
  /** Its cell, the frame it flies in, where its cell's middle is (world), its tumble. */
  cell: number;
  f: Frame;
  p: V3;
  r: number[];
  /** a bounding radius (world) */
  br: number;
  /** its scale (a flyer is drawn larger: it is nearer us than its target) */
  k: number;
}
/** The three cells that fly off to the targets (outer ones on the burst's right). */
const FLYERS = [7, 8, 13];
/** The targets: three whole clays further off, each tipped its own way, and where on each the shard strikes. */
interface Target {
  f: Frame;
  /** the strike on its dome (its own frame, x, y) */
  hit: [number, number];
}
const TARGETS: Target[] = [
  { f: frameOf(at(378, 70, 18.5), [-0.45, -0.52, 0.74], 1.1), hit: [-0.32, 0.12] },
  { f: frameOf(at(428, 150, 19), [-0.3, -0.48, 0.8], 2.4), hit: [-0.36, -0.06] },
  { f: frameOf(at(376, 222, 18), [-0.4, -0.5, 0.77], 0.6), hit: [-0.3, -0.2] },
];
/** A target's point on its dome (world). */
function onTarget(t: Target, x: number, y: number, lift = 0): V3 {
  const z = domeZ(len2(x, y)) + lift;
  const f = t.f;
  return [f.c[0] + f.e1[0] * x + f.e2[0] * y + f.u[0] * z, f.c[1] + f.e1[1] * x + f.e2[1] * y + f.u[1] * z, f.c[2] + f.e1[2] * x + f.e2[2] * y + f.u[2] * z];
}
/** A flyer's scale, and where it is: on the line from us to its strike, nearer us (so it shows in front, striking). */
const FLY_K = 1.35;
function flyerAt(k: number): V3 {
  const t = TARGETS[k];
  const h = onTarget(t, t.hit[0] - 0.1, t.hit[1], 0.05);
  const [sx, sy] = CAM.proj(h);
  const d = Math.hypot(h[0] - EYE[0], h[1] - EYE[1], h[2] - EYE[2]);
  return at(sx - 9, sy - 3, d - 3);
}
const SHARDS: Shard[] = SEEDS.map((s, i) => {
  const fi = FLYERS.indexOf(i);
  const ang = Math.atan2(s[1], s[0]);
  const rr = len2(s[0], s[1]);
  // a burst shard: flung out from the middle in the clay's plane and a little up, tumbling
  const out = 0.05 + rr * 0.26 + 0.05 * hash(i, 11);
  const lift = (hash(i, 13) - 0.4) * 0.14;
  const f = BURST;
  let p: V3 = [
    f.c[0] + f.e1[0] * (s[0] + Math.cos(ang) * out) + f.e2[0] * (s[1] + Math.sin(ang) * out) + f.u[0] * lift,
    f.c[1] + f.e1[1] * (s[0] + Math.cos(ang) * out) + f.e2[1] * (s[1] + Math.sin(ang) * out) + f.u[1] * lift,
    f.c[2] + f.e1[2] * (s[0] + Math.cos(ang) * out) + f.e2[2] * (s[1] + Math.sin(ang) * out) + f.u[2] * lift,
  ];
  const axis: V3 = [hash(i, 17) - 0.5, hash(i, 19) - 0.5, hash(i, 23) - 0.5];
  let r = rot(axis, (0.1 + 0.16 * hash(i, 29)) * (i === 0 ? 0.3 : 1));
  if (fi >= 0) {
    // a flyer: just striking its target, its crust to the sun
    p = flyerAt(fi);
    r = rot([0.15, 0.1, 1], 0.6 + fi * 1.4);
  }
  return { cell: i, f, p, r, br: 0.55 * (fi >= 0 ? FLY_K : 1), k: fi >= 0 ? FLY_K : 1 };
});

/** A shard's distance at world p; FACE says crust (1), crumb (2) or underside (3). */
function shardD(s: Shard, p: V3): number {
  const dx = p[0] - s.p[0];
  const dy = p[1] - s.p[1];
  const dz = p[2] - s.p[2];
  const bd = len3(dx, dy, dz) - s.br;
  if (bd > 0.08) return bd;
  // into the clay's frame (B^T), then untumbled (R^T), then back to its cell's place on the disc
  const f = s.f;
  const a = (dx * f.e1[0] + dy * f.e1[1] + dz * f.e1[2]) / s.k;
  const b = (dx * f.e2[0] + dy * f.e2[1] + dz * f.e2[2]) / s.k;
  const c = (dx * f.u[0] + dy * f.u[1] + dz * f.u[2]) / s.k;
  const R = s.r;
  const [sx, sy] = SEEDS[s.cell];
  const qz0 = domeZ(len2(sx, sy)) - CT * 0.5;
  const x = R[0] * a + R[3] * b + R[6] * c + sx;
  const y = R[1] * a + R[4] * b + R[7] * c + sy;
  const z = R[2] * a + R[5] * b + R[8] * c + qz0;
  SKIRT = 0.05;
  const d = clayD(x, y, z);
  SKIRT = 0.13;
  const face = FACE;
  const cd = cellD(s.cell, x, y) + 0.006;
  if (cd > d) {
    FACE = 2;
    return Math.max(d, cd * 0.8) * s.k;
  }
  FACE = face;
  return d * s.k;
}

/** A target's distance at world p, and its face. */
function targetD(t: Target, p: V3): number {
  const dx = p[0] - t.f.c[0];
  const dy = p[1] - t.f.c[1];
  const dz = p[2] - t.f.c[2];
  const bd = len3(dx, dy, dz) - CR - 0.1;
  if (bd > 0.08) return bd;
  const f = t.f;
  const x = dx * f.e1[0] + dy * f.e1[1] + dz * f.e1[2];
  const y = dx * f.e2[0] + dy * f.e2[1] + dz * f.e2[2];
  const z = dx * f.u[0] + dy * f.u[1] + dz * f.u[2];
  return clayD(x, y, z);
}

/** What the primary ray may see: -1 everything, else only shard ids < 100 (the burst) or one target (100 + k). */
let SEE = -1;
const DD = [0, 0];
function sdf(p: V3): number {
  let best = 1e9;
  let id = 0;
  if (SEE < 100) {
    for (let i = 0; i < SHARDS.length; i++) {
      // (the middle one is gone to dust and the flash)
      if (i === 0 || (SEE >= 0 && FLYERS.includes(i) !== (SEE === 1))) continue;
      const d = shardD(SHARDS[i], p);
      if (d < best) {
        best = d;
        id = 10 + i * 4 + FACE;
      }
    }
  }
  for (let k = 0; k < 3; k++) {
    if (SEE >= 0 && SEE !== 100 + k && !(SEE === 1 && false)) continue;
    const d = targetD(TARGETS[k], p);
    if (d < best) {
      best = d;
      id = 100 + k * 4 + FACE;
    }
  }
  DD[0] = best;
  DD[1] = id;
  return best;
}
const sdfAll = (p: V3): number => {
  const s = SEE;
  SEE = -1;
  const d = sdf(p);
  SEE = s;
  return d;
};

/** The sun's soft shadow (only the burst's pieces shade each other). */
function sunShadow(p: V3, n: V3): number {
  const o: V3 = [p[0] + n[0] * 0.01, p[1] + n[1] * 0.01, p[2] + n[2] * 0.01];
  let res = 1;
  let t = 0.015;
  for (let i = 0; i < 32 && t < 1.6; i++) {
    const h = sdfAll([o[0] + SUN[0] * t, o[1] + SUN[1] * t, o[2] + SUN[2] * t]);
    if (h < 0.0006) return 0;
    res = Math.min(res, (18 * h) / t);
    t += Math.max(0.01, h * 0.85);
  }
  return smooth(0, 1, res);
}

/** The flash at the burst's heart (world). */
const FLASH: V3 = [BURST_C[0], BURST_C[1], BURST_C[2]];

/** Light on a surface: the sun (a crisp terminator, its shadow), the sky's fill from above, the field's warm bounce
 *  from below, the flash on faces turned to it (burst pieces only); a rim of the sun on edges turned to it. */
function light(p: V3, n: V3, rd: V3, sh: number, alb: RGB, o: { crisp?: number; flashK?: number; rimK?: number } = {}): RGB {
  const l = dot(n, SUN);
  const crisp = o.crisp ?? 0.06;
  const key = sat((l + 0.02) / crisp) * (0.4 + 0.6 * Math.max(0, l)) * sh;
  const sky = 0.3 + 0.3 * Math.max(0, n[2]);
  const bounce = 0.35 * Math.max(0, -n[2]);
  let fl = 0;
  if (o.flashK) {
    const dx = FLASH[0] - p[0];
    const dy = FLASH[1] - p[1];
    const dz = FLASH[2] - p[2];
    const d = len3(dx, dy, dz) + 1e-6;
    fl = o.flashK * Math.max(0, (n[0] * dx + n[1] * dy + n[2] * dz) / d) * (0.5 / (1 + d * d * 6));
  }
  const nv = Math.max(0, -dot(n, rd));
  const rim = (o.rimK ?? 1) * (1 - nv) ** 2.6 * Math.max(0, l) * sh * 1.2;
  const out: RGB = [0, 0, 0];
  for (let k = 0; k < 3; k++) out[k] = 255 * (alb[k] * (SUN_C[k] * key + SKY_C[k] * sky + FIELD_C[k] * bounce + FLASH_C[k] * fl) + SUN_C[k] * rim * (0.4 + 0.6 * alb[k]));
  return out;
}
function glint(n: V3, rd: V3, sh: number, tight: number, a: number): number {
  const s = Math.max(0, dot(reflect(rd, n), SUN));
  return sh * a * (smooth(tight, tight + (1 - tight) * 0.4, s) + 0.25 * s ** 10);
}

// ——— shading ———

/** Back into a piece's own disc (x, y, z) from world p: shard or target. */
function localOf(id: number, p: V3): V3 {
  if (id >= 100) {
    const t = TARGETS[Math.floor((id - 100) / 4)];
    const dx = p[0] - t.f.c[0];
    const dy = p[1] - t.f.c[1];
    const dz = p[2] - t.f.c[2];
    return [dx * t.f.e1[0] + dy * t.f.e1[1] + dz * t.f.e1[2], dx * t.f.e2[0] + dy * t.f.e2[1] + dz * t.f.e2[2], dx * t.f.u[0] + dy * t.f.u[1] + dz * t.f.u[2]];
  }
  const s = SHARDS[Math.floor((id - 10) / 4)];
  const dx = p[0] - s.p[0];
  const dy = p[1] - s.p[1];
  const dz = p[2] - s.p[2];
  const f = s.f;
  const a = (dx * f.e1[0] + dy * f.e1[1] + dz * f.e1[2]) / s.k;
  const b = (dx * f.e2[0] + dy * f.e2[1] + dz * f.e2[2]) / s.k;
  const c = (dx * f.u[0] + dy * f.u[1] + dz * f.u[2]) / s.k;
  const R = s.r;
  const [sx, sy] = SEEDS[s.cell];
  const qz0 = domeZ(len2(sx, sy)) - CT * 0.5;
  return [R[0] * a + R[3] * b + R[6] * c + sx, R[1] * a + R[4] * b + R[7] * c + sy, R[2] * a + R[5] * b + R[8] * c + qz0];
}

/** The scoring: three slashes across the dome, opened up in baking (distance to the nearest, and along it). */
const SLASH: [number, number, number, number][] = [
  [-0.42, -0.2, 0.3, 0.38],
  [-0.2, -0.46, 0.46, 0.08],
  [-0.5, 0.12, -0.02, 0.5],
];
function slashD(x: number, y: number): number {
  let best = 1e9;
  for (const [a0, b0, a1, b1] of SLASH) {
    const ex = a1 - a0;
    const ey = b1 - b0;
    const t = sat(((x - a0) * ex + (y - b0) * ey) / (ex * ex + ey * ey));
    const w = 0.032 * Math.sin(t * Math.PI) ** 0.5;
    best = Math.min(best, len2(x - a0 - ex * t, y - b0 - ey * t) - w);
  }
  return best;
}

/** The cracks on a target, out from where it was struck: jagged lines, and how near the strike. */
function crackD(t: Target, x: number, y: number, seed: number): number {
  const [hx0, hy0] = t.hit;
  let best = 1e9;
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + seed + 0.4 * (hash(k, seed * 7) - 0.5);
    const L = 0.45 + 0.5 * hash(k, seed * 3 + 1);
    // a crack wanders out from the strike in three kinked steps
    let px = hx0;
    let py = hy0;
    let aa = a;
    for (let j = 0; j < 4; j++) {
      const s = L / 4;
      const qx = px + Math.cos(aa) * s;
      const qy = py + Math.sin(aa) * s;
      const ex = qx - px;
      const ey = qy - py;
      const tt = sat(((x - px) * ex + (y - py) * ey) / (ex * ex + ey * ey));
      const w = 0.046 * (1 - (j + tt) / 4.6);
      best = Math.min(best, len2(x - px - ex * tt, y - py - ey * tt) - w);
      px = qx;
      py = qy;
      aa += (hash(k * 5 + j, seed) - 0.5) * 1.1;
    }
  }
  return best;
}

function shadePiece(p: V3, rd: V3, id: number): Sample {
  const n = normalAt(sdfAll, p, 0.0016);
  const [x, y, z] = localOf(id, p);
  const face = (id - (id >= 100 ? 100 : 10)) % 4;
  const target = id >= 100;
  const sh = dot(n, SUN) > -0.1 ? sunShadow(p, n) : 0;
  const r = len2(x, y);
  const seed = target ? Math.floor((id - 100) / 4) + 1 : Math.floor((id - 10) / 4) + 11;
  let alb: RGB;
  let gloss = 0.25;
  if (face === 2) {
    // the break: pale open crumb, holes, a golden skin line along the top where the crust was
    const pore = vnoise(x * 70 + z * 50, y * 70 - z * 40);
    alb = lerp3(hx('#f6e2b4'), hx('#e8c88a'), fbm(x * 20, y * 20 + z * 20, 2));
    if (pore > 0.68) alb = mul3(alb, 0.6);
    if (pore > 0.82) alb = mul3(alb, 0.7);
    const skin = smooth(-0.012, 0.0, z - (domeZ(r) - 0.016));
    alb = lerp3(alb, hx('#a8601e'), skin * 0.9);
    alb = mul3(alb, 1 / 255);
    gloss = 0;
  } else if (face === 3) {
    // the underside: pale baked dough, dry, a little floury, a tide of browning at the edge
    alb = lerp3(hx('#ead0a0'), hx('#d8b07a'), fbm(x * 9 + seed, y * 9, 3));
    alb = lerp3(alb, hx('#b87838'), smooth(CR * 0.75, CR, r) * 0.6);
    alb = mul3(alb, 1 / 255);
    gloss = 0.05;
  } else {
    // the crust: golden, browning deeper on the raised ring and the ribs, blistered, a little flour; the scoring
    // opened pale along its slashes, their lips dark
    const t = sat(r / CR);
    const g = fbm(x * 6 + seed * 3, y * 6, 3);
    alb = lerp3(hx('#e2a450'), hx('#b8682a'), sat(0.3 + (g - 0.5) * 1.2 + 0.55 * Math.exp(-(((t - RING) / 0.06) ** 2))));
    // ribs darker on their crests
    alb = lerp3(alb, hx('#8a4418'), 0.35 * smooth(0.4, 1, Math.sin(t * 40)) * smooth(0.12, 0.25, t) * smooth(0.56, 0.48, t));
    // blisters: little domes with dark freckles
    const bl = vnoise(x * 16 + seed, y * 16);
    alb = lerp3(alb, hx('#c8823a'), 0.4 * smooth(0.6, 0.72, bl));
    alb = lerp3(alb, hx('#4a1e08'), 0.85 * smooth(0.8, 0.86, vnoise(x * 24 + 3, y * 24 + seed)));
    // flour in the low places
    alb = lerp3(alb, hx('#fbf2dc'), 0.45 * smooth(0.66, 0.8, fbm(x * 14 + 9, y * 14, 2)) * (1 - smooth(0.65, 0.85, t)));
    // the scoring
    const sd = slashD(x, y);
    if (sd < 0.02) {
      alb = lerp3(alb, hx('#5a2a0c'), smooth(0.02, 0.008, sd));
      alb = lerp3(alb, hx('#f2d69a'), smooth(0.0, -0.012, sd));
    }
    alb = mul3(alb, 1 / 255);
    gloss = 0.35;
  }
  let c = light(p, n, rd, sh, alb, { crisp: 0.07, flashK: target ? 0 : 1, rimK: 1.1 });
  c = add3(c, [255, 248, 226], glint(n, rd, sh, 0.9, gloss) * (0.5 + 0.8 * smooth(0.4, 0.7, fbm(x * 30, y * 30, 2))));
  // a target's cracks: dark split lines out from the strike, their edges flaring gold
  if (target && face !== 3) {
    const t = TARGETS[Math.floor((id - 100) / 4)];
    const cd = crackD(t, x, y, seed);
    const near = Math.exp(-len2(x - t.hit[0], y - t.hit[1]) * 3);
    if (cd < 0) c = lerp3(c, hx('#1e0a04'), 0.92);
    else c = add3(c, [255, 140, 30], (0.45 + 0.6 * near) * Math.exp(-cd * 170));
    // the strike's own spot: a crater of crumb
    const hd = len2(x - t.hit[0], y - t.hit[1]);
    if (hd < 0.07) c = lerp3(c, mul3([246, 222, 170], 0.95), smooth(0.07, 0.04, hd));
  }
  return { id, c };
}

function sample(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const t = march(sdf, EYE, rd, 6, 30, 0.0008, 160);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  sdf(p);
  return shadePiece(p, rd, DD[1]);
}

/** Ink: bold round every piece, finer between a piece's faces. */
function inkW(a: number, b: number): number {
  if (a === 0 || b === 0) return 2.2;
  const pa = a >= 100 ? 100 + Math.floor((a - 100) / 4) : Math.floor((a - 10) / 4);
  const pb = b >= 100 ? 100 + Math.floor((b - 100) / 4) : Math.floor((b - 10) / 4);
  if (pa !== pb) return 2.0;
  const fa = (a - (a >= 100 ? 100 : 10)) % 4;
  const fb = (b - (b >= 100 ? 100 : 10)) % 4;
  return fa === 2 || fb === 2 ? 1.1 : 0.9;
}

// ——— the shooting ground (Rare fix run G, Tron: "the background makes zero sense and looks low effort") ———
//
// A clay ground on a fine afternoon, seen from beside the trap house: rolling farmland behind (blue far hills, nearer
// ones in a patchwork of fields and hedgerows, cloud shadows lying on them), a line of oaks and a hedge along the
// ground's far edge, a dry-stone wall across the field, and in front on the left the trap house: a low whitewashed
// concrete bunker banked with turf, its throwing slot dark, the red flag flying on its pole (shooting in progress).
// Fair-weather cumulus heaped over the hills on the left and low on the right, a few small puffs high up, a streak of
// cirrus. One sun, the hero's: high on the left a little behind us, so every cloud, hill, tree, wall and the bunker is
// lit on its top and left with its shade to the right.

/** The horizon (eye level) on the card. */
const HZ = CAM.proj([0, 400, 0])[1];
/** The sun on the card's plane: towards it (x right, y down, z at us), for the clouds' and the hills' forms. */
const SUN2: V3 = norm([-0.62, -0.62, 0.48]);

// — the clouds —

interface Cu {
  /** its base's middle and its width and height (card units), how far it is (0 near … 1 lost in the haze) */
  x: number;
  y: number;
  w: number;
  h: number;
  far: number;
  seed: number;
}
const CLOUDS: Cu[] = [
  { x: 30, y: 200, w: 180, h: 118, far: 0.25, seed: 1 },
  { x: 512, y: 200, w: 150, h: 46, far: 0.45, seed: 2 },
  { x: 505, y: 40, w: 74, h: 22, far: 0.2, seed: 4 },
  { x: 552, y: 104, w: 46, h: 15, far: 0.3, seed: 5 },
];
/** Each cloud's puffs (x, y, r): a heap, biggest in its middle, smaller out to its shoulders, all sitting on its flat
 *  base. */
const PUFFS: [number, number, number][][] = CLOUDS.map((c) => {
  const out: [number, number, number][] = [];
  const n = 9 + Math.round(c.w / 14);
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const s = Math.sin(Math.PI * t);
    const r = c.h * (0.17 + 0.27 * s ** 1.2) * (0.75 + 0.5 * hash(i, c.seed * 7));
    const px = c.x - c.w / 2 + c.w * (0.08 + 0.84 * t) + (hash(i, c.seed * 3) - 0.5) * c.w * 0.05;
    const py = c.y - r * 0.55 - (c.h - r * 1.5) * s ** 1.5 * (0.75 + 0.35 * hash(i, c.seed * 5));
    out.push([px, py, r]);
  }
  // a second, smaller tier on the top of the big ones (the cauliflower)
  for (let i = 0; i < Math.round(n * 0.9); i++) {
    const t = 0.2 + 0.6 * hash(i, c.seed * 11);
    const s = Math.sin(Math.PI * t);
    const r = c.h * (0.14 + 0.16 * s) * (0.8 + 0.4 * hash(i, c.seed * 13));
    out.push([c.x - c.w / 2 + c.w * t, c.y - c.h * (0.5 + 0.4 * s) + r * 0.3, r]);
  }
  return out;
});

/** A cloud at (x, y): its colour and cover (0 none), or null. Each puff is a sphere's cap: lit from the sun on the
 *  left, cool blue-grey in its shade and darker towards its flat base, creased where puffs meet, its edge eaten into
 *  wisps; far ones lost a little in the haze. */
function cloudAt(x: number, y: number, sky: RGB): [RGB, number] | null {
  let best: [RGB, number] | null = null;
  for (let ci = 0; ci < CLOUDS.length; ci++) {
    const c = CLOUDS[ci];
    if (x < c.x - c.w * 0.75 || x > c.x + c.w * 0.75 || y > c.y + 4 || y < c.y - c.h * 1.6 - 20) continue;
    let hb = -1;
    let nb: V3 = [0, 0, 1];
    let second = -1;
    for (const [px, py, r] of PUFFS[ci]) {
      const dx = x - px;
      const dy = y - py;
      const q = r * r - dx * dx - dy * dy;
      if (q <= 0) continue;
      const h = Math.sqrt(q) / r;
      if (h > hb) {
        second = hb;
        hb = h;
        nb = [dx / r, dy / r, h];
      } else if (h > second) second = h;
    }
    // the edge, eaten into wisps (more on the top than the flat base)
    const e = hb + 0.34 * (fbm(x * 0.07 + c.seed * 9, y * 0.09, 4) - 0.55) - 0.02;
    let a = smooth(0.0, 0.2, e);
    // the flat base, a little soft
    a *= smooth(c.y + 2, c.y - 5, y + 3 * (vnoise(x * 0.05, c.seed) - 0.5));
    if (a <= 0.003) continue;
    // (the cauliflower: small billows over each puff, as a bump on its normal)
    const bs = 0.13;
    const b0 = fbm(x * bs + c.seed * 5, y * bs, 3);
    const nbx = (fbm((x + 1.5) * bs + c.seed * 5, y * bs, 3) - b0) * 2.2;
    const nby = (fbm(x * bs + c.seed * 5, (y + 1.5) * bs, 3) - b0) * 2.2;
    const ndl = dot(norm([nb[0] - nbx, nb[1] - nby, nb[2]]), SUN2);
    // lit faces warm white, the shade cool, the underside towards the base darker still
    const lit = smooth(-0.08, 0.5, ndl);
    let col = lerp3(hx('#7282aa'), hx('#fffcf4'), lit);
    col = lerp3(col, hx('#b4c2dc'), 0.4 * (1 - lit) * smooth(0.6, 0, ndl));
    const low = smooth(c.y - c.h * 0.5, c.y, y);
    col = lerp3(col, hx('#7d8aa8'), 0.5 * low * (1 - 0.6 * lit));
    // creases where one puff tucks behind another
    if (second > 0) col = mul3(col, 1 - 0.14 * smooth(0.35, 0, hb - second) * smooth(0.1, 0.4, hb));
    // a bright edge where the sun grazes a puff's sunward rim
    col = lerp3(col, hx('#ffffff'), 0.6 * smooth(0.25, 0.02, hb) * smooth(0.1, 0.6, ndl));
    // far: into the haze
    col = lerp3(col, lerp3(sky, hx('#e8eef4'), 0.5), c.far * 0.45);
    if (!best || a > best[1]) best = [col, a];
  }
  return best;
}

// — the land —

/** The far hills' ridge, the nearer hills', the hedge's top and a tree line's crowns (card y at x). */
const farRidge = (x: number): number => HZ - 58 - 20 * fbm(x * 0.004 + 1.7, 0.3, 3) - 12 * Math.sin(x * 0.009 + 0.8) - 10 * smooth(220, 0, x);
const nearRidge = (x: number): number => HZ - 32 - 12 * fbm(x * 0.007 + 5.1, 0.9, 3) - 8 * Math.sin(x * 0.014 + 2.2) - 6 * smooth(320, 520, x);
/** The oaks along the ground's far edge: (x, crown's middle y, crown's radius). */
const OAKS: [number, number, number][] = [
  [178, HZ - 24, 15],
  [204, HZ - 19, 11],
  [300, HZ - 27, 17],
  [327, HZ - 21, 12],
  [452, HZ - 25, 16],
  [540, HZ - 22, 14],
];
const hedgeTop = (x: number): number => HZ - 9 - 3 * vnoise(x * 0.08, 1.3) - 2 * Math.abs(Math.sin(x * 0.13 + 1.7 * vnoise(x * 0.03, 4)));

/** The dry-stone wall across the field: its top and its foot (card y at x), from WALL_X0 out of the right edge. */
const WALL_X0 = 178;
const wallTop = (x: number): number => HZ + 6 - (x - 150) * 0.006 - 0.8 * vnoise(x * 0.3, 7);
const wallFoot = (x: number): number => HZ + 17 - (x - 150) * 0.004;

/** The trap house (card units): a turf mound (its top's middle, how far it runs each way, where it meets the field)
 *  with the concrete front set into it: the front's left and right, its roof slab's top and the face's foot, and the
 *  throwing slot's top and bottom. */
const TH = { mx: 96, mTop: HZ - 17, mx0: -14, mx1: 204, x0: 34, x1: 166, roof: HZ - 7, foot: HZ + 40, slot: [HZ - 1, HZ + 6] as [number, number] };
/** The flag pole on the mound by the trap house's left end (its foot, its top). */
const POLE = { x: 22, y0: HZ + 2, y1: 160 };

/** By the trap house's right end: a wooden crate with a stack of crust clays on it, and the shooting stand's peg (a
 *  white post, its number on it), all in the sun on their left. */
const CRATE = { x0: 205, x1: 237, y0: HZ + 20, y1: HZ + 34 };
const PEG = { x: 256, y0: HZ + 14, y1: HZ + 31 };
function propsAt(x: number, y: number): RGB | null {
  // the clays: four stacked on the crate, each a shallow dome seen nearly edge-on: its golden crust top lit from the
  // left, a dark rim under it where it sits on the next
  if (x > CRATE.x0 - 1 && x < CRATE.x1 + 1 && y > CRATE.y0 - 15 && y < CRATE.y0 + 0.5) {
    const cx = (CRATE.x0 + CRATE.x1) / 2;
    for (let i = 3; i >= 0; i--) {
      const cy = CRATE.y0 - 2.1 - i * 3.4 + 0.3 * Math.sin(i * 2.3);
      const ex = (x - cx - 0.4 * Math.sin(i * 1.7)) / 12.6;
      const ey = (y - cy) / 2.5;
      if (ex * ex + ey * ey >= 1) continue;
      let c = lerp3(hx('#b8782c'), hx('#f6c068'), smooth(0.6, -0.8, ex) * smooth(0.5, -0.6, ey));
      // the dome's raised ring catching the light, the rim under it in shade
      if (Math.abs(ey + 0.15) < 0.14) c = lerp3(c, hx('#fff0c0'), 0.75);
      // the sun's rim along its top edge
      c = lerp3(c, hx('#fff6d8'), 0.7 * smooth(-0.6, -0.9, ey) * smooth(0.6, -0.4, ex));
      c = lerp3(c, hx('#4a2a10'), smooth(0.2, 0.75, ey));
      return lerp3(c, hx('#2a1606'), 0.8 * smooth(0.82, 1, Math.hypot(ex, ey)));
    }
  }
  if (x > CRATE.x0 && x < CRATE.x1 && y >= CRATE.y0 && y < CRATE.y1) {
    // the crate: slats, lit on its face from the left, dark gaps between the slats
    const v = (y - CRATE.y0) / (CRATE.y1 - CRATE.y0);
    let c = lerp3(hx('#b08250'), hx('#7a5430'), smooth(CRATE.x0, CRATE.x1, x) * 0.6 + 0.2 * vnoise(x * 0.8, y * 0.1));
    if (Math.abs(((v * 3) % 1) - 0) < 0.08) c = mul3(c, 0.55);
    if (y < CRATE.y0 + 1) c = hx('#d8b080');
    const ed = Math.min(x - CRATE.x0, CRATE.x1 - x, CRATE.y1 - y);
    return lerp3(c, hx('#2a1a0c'), 0.75 * smooth(1, 0.2, ed));
  }
  if (Math.abs(x - PEG.x) < 2.2 && y > PEG.y0 && y < PEG.y1) {
    let c = lerp3(hx('#f4f0e4'), hx('#a8a498'), smooth(PEG.x - 1.5, PEG.x + 2, x));
    if (y > PEG.y0 + 3 && y < PEG.y0 + 7 && Math.abs(x - PEG.x) < 1.1) c = hx('#20201c');
    if (y < PEG.y0 + 1) c = hx('#c42a22');
    return lerp3(c, hx('#2a2a22'), 0.6 * smooth(0.6, 0.1, 2.2 - Math.abs(x - PEG.x)));
  }
  return null;
}

/** The land at (x, y) under the sky: the hills, the trees, the hedge, the field, the wall, the trap house. Null where
 *  the sky shows. */
function landAt(x: number, y: number, sky: RGB): RGB | null {
  // the trap house (nearest)
  if (x > TH.mx0 && x < TH.mx1 && y > TH.mTop - 3) {
    const c = trapHouse(x, y);
    if (c) return c;
  }
  if (x > CRATE.x0 - 2 && x < PEG.x + 4 && y > CRATE.y0 - 16 && y < CRATE.y1 + 1) {
    const c = propsAt(x, y);
    if (c) return c;
  }
  const wt = wallTop(x);
  if (x >= WALL_X0 && y >= wt && y <= wallFoot(x)) return wallAt(x, y, wt);
  if (y >= HZ - 1) return fieldAt(x, y);
  // the hedge, then the oaks over it
  for (const [tx, ty, tr] of OAKS) {
    const c = oakAt(x, y, tx, ty, tr);
    if (c) return c;
  }
  if (y >= hedgeTop(x)) {
    const leaf = fbm(x * 0.3, y * 0.3, 3);
    const lit = smooth(hedgeTop(x) + 6, hedgeTop(x), y) * 0.55 + 0.35 * smooth(0.45, 0.8, leaf);
    let c = lerp3(hx('#1e3a1a'), hx('#6a8a32'), lit);
    if (vnoise(x * 0.7, y * 0.7) > 0.76) c = mul3(c, 0.72);
    return lerp3(c, hx('#9ab4b4'), 0.12);
  }
  const nr = nearRidge(x);
  if (y >= nr) {
    // the nearer hills: a patchwork of fields (grass, hay, stubble) parted by dark hedgerows, lit on their sunward
    // slopes; a cloud's shadow lying across them
    const slope = (nearRidge(x + 2) - nearRidge(x - 2)) / 4;
    const dep = sat((y - nr) / (HZ - nr));
    const u = x * (0.012 + 0.01 * (1 - dep)) + 0.8 * fbm(x * 0.01, y * 0.05, 2);
    const v = (y - nr) * 0.075 + 0.4 * fbm(x * 0.02 + 3, 1, 2);
    const fu = u - Math.floor(u);
    const fv = v - Math.floor(v);
    const cell = hash(Math.floor(u), Math.floor(v) + 40);
    let c = lerp3(hx('#6f8f3e'), hx('#a8a85a'), cell);
    c = lerp3(c, hx('#c0b070'), cell > 0.82 ? 0.6 : 0);
    // (the fields' grain: mown lines along each, faint)
    c = mul3(c, 1 - 0.06 * smooth(0.3, 0.9, Math.sin((x * 0.9 + y * 0.3 * (cell > 0.5 ? 1 : -1)) * (cell + 0.6))));
    const row = Math.min(Math.min(fu, 1 - fu) * 6, Math.min(fv, 1 - fv) * 4);
    c = lerp3(c, hx('#34502a'), 0.7 * smooth(0.1, 0.02, row));
    c = mul3(c, 0.8 + 0.4 * smooth(0.3, -0.4, slope) + 0.1 * smooth(nr + 3, nr, y));
    // a cloud's shadow lying across them, and the sun full on the rest
    const cs = smooth(0.45, 0.6, fbm(x * 0.008 + 9, y * 0.03, 3));
    c = mul3(lerp3(c, hx('#4a6a5a'), 0.35 * cs), 1.06 - 0.3 * cs);
    // little trees along the hedgerows
    if (row < 0.12 && vnoise(x * 0.5, y * 0.9) > 0.62) c = lerp3(hx('#2a4020'), hx('#5a7a30'), smooth(0.62, 0.9, vnoise(x * 0.5 - 0.4, y * 0.9 - 0.4)));
    return lerp3(c, hx('#a8c4cc'), 0.3 - 0.12 * sat((y - nr) / 20));
  }
  const fr = farRidge(x);
  if (y >= fr) {
    // the far hills: blue-green in the haze, their sunward slopes a little warmer
    const slope = (farRidge(x + 2) - farRidge(x - 2)) / 4;
    let c = lerp3(hx('#5e8078'), hx('#9cb48e'), smooth(0.25, -0.35, slope));
    // woods and fields on them, soft with distance
    c = lerp3(c, hx('#46665e'), 0.55 * smooth(0.48, 0.66, fbm(x * 0.035 + 2, y * 0.14, 3)));
    c = lerp3(c, hx('#b4bc94'), 0.25 * smooth(0.6, 0.75, fbm(x * 0.02 + 7, y * 0.2, 2)));
    // the ridge's lit crest
    c = lerp3(c, hx('#c4d4c4'), 0.3 * smooth(fr + 2.5, fr, y));
    return lerp3(c, lerp3(sky, hx('#dce8ee'), 0.5), 0.2 + 0.12 * smooth(fr, fr + 18, y));
  }
  return null;
}

/** An oak's crown on the far edge: a heap of leafy clumps, lit gold-green on its upper left, deep in its hollows, its
 *  trunk under it; hazed a little. */
function oakAt(x: number, y: number, tx: number, ty: number, tr: number): RGB | null {
  if (Math.abs(x - tx) > tr * 1.4 || y < ty - tr * 1.3 || y > HZ) return null;
  // the trunk
  if (y > ty + tr * 0.5 && Math.abs(x - tx - 1) < 1.4 + (y - ty) * 0.03) return lerp3(hx('#2a2018'), hx('#8a9ca0'), 0.18);
  let hb = -1;
  let nb: V3 = [0, 0, 1];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + hash(i, tx) * 0.6;
    const rr = tr * (i ? 0.62 : 0) * (0.8 + 0.3 * hash(i, ty));
    const px = tx + Math.cos(a) * rr;
    const py = ty + Math.sin(a) * rr * 0.75 - (i ? 0 : tr * 0.1);
    const r = tr * (i ? 0.5 : 0.75) * (0.85 + 0.25 * hash(i, tx + 1));
    const dx = x - px;
    const dy = y - py;
    const q = r * r - dx * dx - dy * dy;
    if (q <= 0) continue;
    const h = Math.sqrt(q) / r;
    if (h > hb) {
      hb = h;
      nb = [dx / r, dy / r, h];
    }
  }
  const e = hb + 0.35 * (fbm(x * 0.35, y * 0.35, 3) - 0.5);
  if (e < 0.05) return null;
  const ndl = dot(norm(nb), SUN2);
  const leaf = vnoise(x * 0.9, y * 0.9);
  let c = lerp3(hx('#1c3418'), hx('#7a9a3a'), smooth(-0.1, 0.7, ndl) * (0.75 + 0.35 * leaf));
  if (leaf < 0.25) c = mul3(c, 0.75);
  return lerp3(c, hx('#9ab4b8'), 0.16);
}

/** The field: the far part mown gold-green in the sun beyond the wall, the near part in long mown stripes running away,
 *  coarser and greener at our feet. */
function fieldAt(x: number, y: number): RGB {
  const t = sat((y - HZ) / (H - HZ));
  const xs = (x - 280) / Math.max(0.05, t + 0.12);
  const stripe = Math.sin(xs * 0.05) > 0 ? 1 : 0;
  let c = lerp3(hx('#8aa244'), hx('#b0bc58'), stripe * 0.45 + 0.55 * fbm(x * 0.05, y * 0.35, 3));
  c = lerp3(c, hx('#a8b866'), 0.35 * smooth(0.25, 0, t));
  // tufts and clover, finer far off
  const tuft = vnoise(x * (0.25 + 0.6 * (1 - t)), y * (1.2 + 2 * (1 - t)));
  if (tuft > 0.72) c = mul3(c, 0.82);
  if (tuft < 0.12) c = lerp3(c, hx('#d4d080'), 0.35);
  c = mul3(c, 1.02 - 0.18 * t);
  // nearer: deeper, rougher grass, dark between the tufts
  const near = smooth(HZ + 18, H, y);
  c = lerp3(c, mul3(c, 0.62), near * 0.55 * smooth(0.35, 0.7, fbm(x * 0.12, y * 0.4, 3)));
  c = lerp3(c, hx('#c4cc70'), near * 0.25 * smooth(0.75, 0.9, vnoise(x * 0.7, y * 0.25)));
  // the hedge's foot: a line of shade
  c = mul3(c, 1 - 0.4 * smooth(3, 0, y - HZ));
  // under the wall's foot (it stands in the sun: only a thin shade at its foot, and its shadow off to the right)
  if (x >= WALL_X0) c = mul3(c, 1 - 0.3 * smooth(2.5, 0, y - wallFoot(x)) * (y > wallFoot(x) ? 1 : 0));
  // the crate's and the peg's shadows, off to the right
  if (y > CRATE.y1 - 4 && y < CRATE.y1 + 2 && x > CRATE.x1 - 2 && x < CRATE.x1 + 10) c = mul3(c, 0.72);
  if (y > PEG.y1 - 2 && y < PEG.y1 + 1.5 && x > PEG.x && x < PEG.x + 8) c = mul3(c, 0.75);
  // the mound's shadow off its right end
  const sh = smooth(TH.mx1 + 26, TH.mx1 - 4, x) * smooth(TH.foot - 10, TH.foot - 2, y) * smooth(TH.foot + 6, TH.foot, y) * (x > TH.mx1 - 30 ? 1 : 0);
  c = mul3(c, 1 - 0.3 * sh);
  return lerp3(c, hx('#b8ccc4'), 0.22 * smooth(HZ + 14, HZ, y));
}

/** The dry-stone wall: rough grey limestone in courses, a row of upright coping stones along its top, lit from the
 *  sun on its face, each stone shaded on its right and below, moss in its joints. */
function wallAt(x: number, y: number, wt: number): RGB {
  const wf = wallFoot(x);
  const hgt = wf - wt;
  const v = (y - wt) / hgt;
  if (v < 0.28) {
    // the coping: stones on edge, each a narrow slab
    const u = x * 0.42 + 0.6 * vnoise(x * 0.1, 3);
    const fu = u - Math.floor(u);
    let c = lerp3(hx('#9a9890'), hx('#d8d4c4'), 0.6 + 0.4 * hash(Math.floor(u), 5));
    c = mul3(c, 1 - 0.45 * smooth(0.7, 1, fu) - 0.25 * smooth(0.2, 0.28, v));
    return lerp3(c, hx('#2a2a24'), 0.7 * smooth(0.08, 0, Math.min(fu, 1 - fu)));
  }
  const course = Math.floor((v - 0.28) * 3.2);
  const u = x * 0.22 + course * 0.37 + 0.5 * vnoise(x * 0.08, course + 9);
  const fu = u - Math.floor(u);
  const fv = ((v - 0.28) * 3.2) % 1;
  const id = hash(Math.floor(u), course + 20);
  let c = lerp3(hx('#8a8880'), hx('#cfcabc'), 0.35 + 0.5 * id);
  c = lerp3(c, hx('#7a8a4a'), 0.35 * smooth(0.6, 0.85, vnoise(x * 0.4, y * 0.6)));
  // each stone: lit on its top and left, its right and its underside in shade, the joints dark
  c = mul3(c, 1.05 - 0.3 * smooth(0.55, 1, fu) - 0.25 * smooth(0.5, 1, fv));
  const joint = Math.min(Math.min(fu, 1 - fu) * 3, Math.min(fv, 1 - fv) * 1.2);
  c = lerp3(c, hx('#262620'), 0.8 * smooth(0.16, 0.03, joint));
  return lerp3(c, hx('#b8c8c8'), 0.12);
}

/** The mound's top at x: a long low barrow, flat over the bunker, rounding off down to the field at each end. */
function moundTop(x: number): number {
  const u = (x - TH.mx0) / (TH.mx1 - TH.mx0);
  if (u <= 0 || u >= 1) return 1e9;
  const s = Math.sin(Math.PI * u) ** 0.55;
  return TH.foot + 2 - (TH.foot + 2 - TH.mTop) * s + 1.2 * (vnoise(x * 0.15, 5) - 0.5);
}

/** The trap house: a turf mound (a barrow of rough grass over a bunker, lit on its left, falling into shade on its
 *  right) with the bunker's concrete front set into it: a heavy roof slab, its edge catching the sun; the face below,
 *  weathered grey with board-marks, rust and damp streaks; its long throwing slot dark under the slab (the trap's arm
 *  and a clay just seen in it); a steel door at the left. */
function trapHouse(x: number, y: number): RGB | null {
  const inFace = x >= TH.x0 && x <= TH.x1 && y >= TH.roof && y <= TH.foot;
  if (!inFace) {
    const mt = moundTop(x);
    if (y < mt || y > TH.foot + 3) return null;
    // turf: rough grass, lit on the mound's sunward (left) shoulder and top, shaded down its right end
    const u = (x - TH.mx0) / (TH.mx1 - TH.mx0);
    const slope = (moundTop(x + 2) - moundTop(x - 2)) / 4;
    let c = lerp3(hx('#55762c'), hx('#a8b652'), 0.4 + 0.5 * fbm(x * 0.18, y * 0.35, 3));
    c = mul3(c, 0.95 + 0.35 * smooth(0.2, -0.6, slope) - 0.3 * smooth(0.6, 1, u) - 0.12 * smooth(mt + 6, mt + 20, y));
    // tussocks and the lit tips of the grass along its crest
    if (vnoise(x * 0.9, y * 1.5) > 0.72) c = mul3(c, 0.8);
    c = lerp3(c, hx('#d8dc90'), 0.45 * smooth(mt + 2.5, mt, y) * smooth(0.2, -0.3, slope));
    // its foot's contact with the field
    return mul3(c, 1 - 0.3 * smooth(TH.foot - 2, TH.foot + 3, y));
  }
  // the roof slab: a thick concrete edge, lit on its face, its top edge bright
  if (y < TH.roof + 4) {
    let c = lerp3(hx('#d8d2c2'), hx('#a8a294'), 0.25 * fbm(x * 0.2, y, 2) + 0.3 * smooth(TH.x0, TH.x1, x));
    c = lerp3(c, hx('#fff8e8'), smooth(TH.roof + 1.2, TH.roof, y) * 0.8);
    return lerp3(c, hx('#2e2a22'), smooth(TH.roof + 3, TH.roof + 4, y) * 0.8);
  }
  // the face: weathered concrete in the sun, darker into the right, board-marks, streaks down from the slab
  const u = (x - TH.x0) / (TH.x1 - TH.x0);
  let c = lerp3(hx('#c8c2b2'), hx('#a49e8e'), 0.35 * u + 0.35 * fbm(x * 0.07, y * 0.06, 3));
  const streak = smooth(0.55, 0.85, vnoise(x * 0.55, y * 0.02)) * smooth(TH.roof + 4, TH.roof + 16, y);
  c = lerp3(c, hx('#7c7462'), 0.4 * streak);
  c = lerp3(c, hx('#8a5a32'), 0.25 * smooth(0.7, 0.9, vnoise(x * 0.4 + 3, y * 0.08)) * streak);
  if (Math.abs(((y - TH.roof) % 6.5) - 0.5) < 0.35) c = mul3(c, 0.92);
  // under the slab: its shadow
  c = mul3(c, 1 - 0.35 * smooth(TH.roof + 7, TH.roof + 4, y));
  // damp and moss at its foot
  c = lerp3(c, hx('#5e6a3a'), 0.45 * smooth(TH.foot - 7, TH.foot, y) * (0.5 + 0.5 * vnoise(x * 0.3, 2)));
  // the throwing slot
  const [s0, s1] = TH.slot;
  const sx0 = TH.x0 + 34;
  const sx1 = TH.x1 - 10;
  if (x > sx0 && x < sx1 && y > s0 && y < s1) {
    c = lerp3(hx('#0e0e0c'), hx('#2e2a22'), smooth(s0, s1, y) * 0.7);
    // the trap's arm across the dark, a clay on its plate, catching a little light
    if (Math.abs(y - (s1 - 2.2)) < 0.6 && x > 92 && x < 132) c = hx('#4a4a44');
    if (Math.hypot((x - 126) / 5, (y - (s1 - 3.4)) / 1.5) < 1) c = lerp3(hx('#c87a32'), hx('#f0b060'), smooth(s1 - 4.5, s1 - 3, y));
  }
  // the slot's sill in the sun
  if (x > sx0 && x < sx1 && y >= s1 && y < s1 + 1.1) c = hx('#f4eedc');
  // the steel door: grey-green, a frame, two hinges, a handle; in the slab's shadow at its top
  const dx0 = TH.x0 + 8;
  const dx1 = TH.x0 + 26;
  if (x > dx0 && x < dx1 && y > TH.roof + 6) {
    c = lerp3(hx('#56685e'), hx('#80948a'), 0.5 + 0.3 * fbm(x * 0.2, y * 0.2, 2));
    c = mul3(c, 1 - 0.3 * smooth(dx1 - 3, dx1, x) - 0.25 * smooth(TH.roof + 10, TH.roof + 6, y));
    if (x < dx0 + 1 || y < TH.roof + 7) c = hx('#242a26');
    if (Math.hypot(x - (dx1 - 4), y - (TH.roof + 19)) < 1.2) c = hx('#d8d0b0');
    if (x > dx0 + 1 && x < dx0 + 4.5 && (Math.abs(y - TH.roof - 11) < 0.9 || Math.abs(y - TH.roof - 26) < 0.9)) c = hx('#343a34');
  }
  // the face's edges: inked where it meets the mound
  const ed = Math.min(x - TH.x0, TH.x1 - x);
  return lerp3(c, hx('#2e2a20'), 0.75 * smooth(1.2, 0.2, ed));
}

/** The ground's whole backdrop, pixel by pixel: the sky (a deep clear blue overhead paling and warming to the haze, the
 *  sun's glare in the top left), its clouds, the land. */
function groundPx(x: number, y: number, o: Float32Array): void {
  const t = sat(y / HZ);
  let sky = lerp3(hx('#1e56ae'), hx('#4e90d8'), smooth(0, 0.75, t));
  sky = lerp3(sky, hx('#b4d6ee'), smooth(0.62, 1, t) * 0.85);
  const sd = len2(x + 40, y + 60);
  sky = add3(sky, [255, 246, 220], 0.5 * Math.exp(-sd / 90) + 0.12 * Math.exp(-sd / 260));
  // high cirrus: faint combed streaks
  sky = add3(sky, [255, 255, 255], 0.14 * smooth(0.56, 0.8, fbm(x * 0.006 + 3, y * 0.05 + x * 0.004, 4)) * smooth(20, 70, y) * smooth(180, 110, y));
  let c = sky;
  const cl = cloudAt(x, y, sky);
  if (cl) c = lerp3(c, cl[0], cl[1]);
  // the haze lying along the horizon
  c = lerp3(c, hx('#d4e4ec'), 0.3 * Math.exp(-Math.abs(y - HZ + 14) / 12));
  const land = landAt(x, y, sky);
  if (land) c = land;
  put(o, c);
}

/** The flag pole on the trap house (painted with the world; the flag itself flies live). */
function pole(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3a3a36';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(POLE.x, POLE.y0);
  ctx.lineTo(POLE.x, POLE.y1);
  ctx.stroke();
  ctx.strokeStyle = rgba('#f4f0e0', 0.8);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(POLE.x - 0.5, POLE.y0);
  ctx.lineTo(POLE.x - 0.5, POLE.y1);
  ctx.stroke();
  ctx.fillStyle = '#e8e0c8';
  ctx.beginPath();
  ctx.arc(POLE.x, POLE.y1 - 1, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ——— the arcs ———

/** A shard's flight from the burst to its target (card units): out of the burst's edge, up and over, down on to it. */
interface Arc {
  pts: [number, number][];
}
const BURST_XY = CAM.proj(BURST_C);
const ARCS: Arc[] = TARGETS.map((_, k) => {
  const [hxp, hyp] = CAM.proj(flyerAt(k));
  const [sx, sy] = [BURST_XY[0] + 40 + k * 6, BURST_XY[1] - 26 + k * 26];
  const cx = (sx + hxp) / 2 - 10;
  const cy = Math.min(sy, hyp) - 40 + k * 18;
  const pts: [number, number][] = [];
  for (let i = 0; i <= 40; i++) {
    const s = i / 40;
    const q = 1 - s;
    pts.push([q * q * sx + 2 * q * s * cx + s * s * hxp, q * q * sy + 2 * q * s * cy + s * s * hyp]);
  }
  return { pts };
});
/** The arcs per pixel: a streak thickening towards its head, a white-gold core and a warm glow round it, fading out
 *  towards its tail. */
function arcPx(x: number, y: number, o: Float32Array): void {
  let best = 0;
  let core = 0;
  for (const a of ARCS) {
    for (let i = 0; i < a.pts.length - 1; i++) {
      const [ax, ay] = a.pts[i];
      const [bx, by] = a.pts[i + 1];
      const ex = bx - ax;
      const ey = by - ay;
      const t = sat(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey));
      const d = len2(x - ax - ex * t, y - ay - ey * t);
      if (d > 14) continue;
      const s = (i + t) / (a.pts.length - 1);
      const w = 0.6 + 2.6 * s;
      const fade = smooth(0, 0.5, s);
      const g = Math.exp(-((d / (w * 3.2)) ** 2)) * fade;
      const k = smooth(w + 0.6, w - 0.4, d) * fade;
      if (g > best) best = g;
      if (k > core) core = k;
    }
  }
  if (best < 0.01) return;
  const c = lerp3([255, 196, 90], [255, 252, 236], core);
  put(o, c, Math.min(1, best * 0.7 + core));
}

// ——— the flash and the dust ———

/** Crumb dust round the burst: soft puffs of pale crumb, lit from the sun, between the shards. */
const DUST = Array.from({ length: 14 }, (_, i) => {
  const a = (i / 14) * Math.PI * 2 + hash(i, 1);
  const d = 16 + 46 * hash(i, 2);
  return { x: BURST_XY[0] + Math.cos(a) * d * 1.3, y: BURST_XY[1] + Math.sin(a) * d * 0.9, r: 8 + 10 * hash(i, 3) };
});
function dust(ctx: Ctx, k: number, a: number): void {
  for (const p of DUST) {
    const x = BURST_XY[0] + (p.x - BURST_XY[0]) * k;
    const y = BURST_XY[1] + (p.y - BURST_XY[1]) * k;
    const g = ctx.createRadialGradient(x - p.r * 0.3, y - p.r * 0.35, p.r * 0.1, x, y, p.r);
    g.addColorStop(0, rgba('#fff4dc', 0.7 * a));
    g.addColorStop(0.55, rgba('#ead2a0', 0.45 * a));
    g.addColorStop(1, rgba('#c8a070', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}
/** Crumbs flung out of the burst: little inked pale-and-gold chips. */
function crumbs(ctx: Ctx, cx: number, cy: number, n: number, rad: number, k: number, a: number, seed: number): void {
  for (let i = 0; i < n; i++) {
    const ang = hash(i, seed) * Math.PI * 2;
    const d = rad * (0.4 + 0.6 * hash(i, seed + 1)) * k;
    const x = cx + Math.cos(ang) * d;
    const y = cy + Math.sin(ang) * d * 0.8 + 6 * k * k;
    const s = 1.2 + 2.2 * hash(i, seed + 2);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(hash(i, seed + 3) * 6);
    // a jagged chip: a crust face, its break pale on one edge
    const pts: [number, number][] = [
      [-s, -s * 0.5],
      [s * 0.2, -s * 0.8],
      [s, -s * 0.1],
      [s * 0.3, s * 0.7],
      [-s * 0.7, s * 0.4],
    ];
    const path = (g: number): void => {
      ctx.beginPath();
      pts.forEach(([px, py], j) => (j ? ctx.lineTo(px * g, py * g) : ctx.moveTo(px * g, py * g)));
      ctx.closePath();
    };
    ctx.fillStyle = rgba(INK, a);
    path(1 + 1.4 / s);
    ctx.fill();
    ctx.fillStyle = rgba(hash(i, seed + 4) > 0.35 ? '#c07a30' : '#e8c07a', a);
    path(1);
    ctx.fill();
    ctx.fillStyle = rgba('#f4e0b0', 0.8 * a);
    ctx.fillRect(-s * 0.7, s * 0.1, s * 0.9, s * 0.3);
    ctx.restore();
  }
}
/** The flash: a white-hot heart with short spikes, a warm bloom. */
function flashAt(ctx: Ctx, x: number, y: number, k: number, a: number): void {
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, x, y, 70 * k, '#ffb040', 0.5 * a);
  glowFast(ctx, x, y, 30 * k, '#fff2c0', 0.9 * a);
  ctx.fillStyle = rgba('#fffbe8', 0.9 * a);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + 0.2;
    const L = (i % 2 ? 26 : 44) * k;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(ang) * L, y + Math.sin(ang) * L);
    ctx.lineTo(x + Math.cos(ang + 0.16) * 6 * k, y + Math.sin(ang + 0.16) * 6 * k);
    ctx.lineTo(x + Math.cos(ang - 0.16) * 6 * k, y + Math.sin(ang - 0.16) * 6 * k);
    ctx.fill();
  }
  ctx.restore();
}


// ——— the ground's own motion (never still: Tron's rule, 2026-12-22) ———

/** The loop (s); every motion below comes round a whole number of times in it. */
const LOOP = 5.5;
const TAU = Math.PI * 2;
/** Whole turns a loop at about `hz` a second. */
const turns = (hz: number): number => (TAU * Math.max(1, Math.round(hz * LOOP))) / LOOP;

/** The red flag on the trap house's pole, flying out to the right in the breeze: a cloth rippling in waves that run
 *  out along it, lit on the faces turned up to the sun, dark in its troughs, hemmed and inked. */
function flag(ctx: Ctx, t: number): void {
  const w = 26;
  const h = 15;
  const x0 = POLE.x + 1;
  const y0 = POLE.y1 + 1;
  const n = 24;
  const om = turns(1.6);
  const om2 = turns(0.8);
  const wave = (u: number): number => Math.sin(u * 7.5 - om * t) * (0.6 + 3.2 * u) + 1.2 * u * Math.sin(u * 3.1 - om2 * t);
  const slope = (u: number): number => (wave(u + 0.02) - wave(u - 0.02)) / 0.04;
  ctx.save();
  ctx.lineJoin = 'round';
  // (the cloth: top edge and bottom edge, the fly end a little lower, sagging)
  const top: [number, number][] = [];
  const bot: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const dy = wave(u);
    const x = x0 + u * w * (1 - 0.06 * Math.abs(Math.sin(u * 7.5 - om * t)));
    top.push([x, y0 + dy + u * 2.5]);
    bot.push([x, y0 + h + dy * 0.85 + u * 3.5 - u * 2]);
  }
  const path = new Path2D();
  path.moveTo(top[0][0], top[0][1]);
  for (const [x, y] of top) path.lineTo(x, y);
  for (let i = n; i >= 0; i--) path.lineTo(bot[i][0], bot[i][1]);
  path.closePath();
  ctx.fillStyle = '#c42a22';
  ctx.fill(path);
  // its folds: light on the faces turned to the sun, shade in the troughs, strip by strip
  ctx.save();
  ctx.clip(path);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const sl = slope(u);
    const k = Math.max(-1, Math.min(1, -sl / 9));
    ctx.fillStyle = k > 0 ? rgba('#ff8a60', 0.55 * k) : rgba('#3a0606', -0.6 * k);
    ctx.fillRect(top[i][0], Math.min(top[i][1], top[i + 1][1]) - 2, top[i + 1][0] - top[i][0] + 0.6, h + 8);
  }
  // the hem along the pole
  ctx.fillStyle = rgba('#f4e8d8', 0.85);
  ctx.fillRect(x0, y0 - 2, 1.6, h + 4);
  ctx.restore();
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = '#3a0c0a';
  ctx.stroke(path);
  ctx.restore();
}

/** Rooks wheeling far off over the hills: (the middle of its circle, its radii, its phase), dark little gull-wings,
 *  beating. */
const ROOKS: [number, number, number, number, number][] = [
  [50, 46, 22, 7, 0],
  [62, 52, 16, 5, 2.2],
  [40, 58, 12, 4, 4.1],
  [496, 82, 18, 5, 1.0],
  [520, 74, 12, 4, 3.4],
];
function rooks(ctx: Ctx, t: number): void {
  const om = TAU / LOOP;
  const flap = turns(2.6);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ROOKS.forEach(([cx, cy, rx, ry, ph], i) => {
    const dir = i % 2 ? -1 : 1;
    const a = dir * om * t + ph;
    const x = cx + Math.cos(a) * rx;
    const y = cy + Math.sin(a) * ry + 1.5 * Math.sin(2 * a);
    const s = 2.6 + 0.6 * Math.sin(a) + (i < 3 ? 0.6 : 0);
    const f = Math.sin(flap * t + i * 1.7);
    ctx.strokeStyle = rgba('#20222c', 0.85);
    ctx.lineWidth = 0.9 + 0.15 * s;
    ctx.beginPath();
    ctx.moveTo(x - s * 1.6, y - s * 0.5 * f - s * 0.2);
    ctx.quadraticCurveTo(x - s * 0.6, y - s * 0.4 - s * 0.6 * f, x, y);
    ctx.quadraticCurveTo(x + s * 0.6, y - s * 0.4 - s * 0.6 * f, x + s * 1.6, y - s * 0.5 * f - s * 0.2);
    ctx.stroke();
  });
  ctx.restore();
}

/** The near grass along the bottom edge: blades leaning and swaying as gusts run through them left to right. */
const BLADES = Array.from({ length: 320 }, (_, i) => ({
  x: -4 + (568 * (i + hash(i, 61))) / 320,
  h: 7 + 11 * hash(i, 67) ** 1.5,
  lean: 0.8 + 1.4 * hash(i, 71),
  tone: hash(i, 73),
  w: 1.6 + 1.4 * hash(i, 79),
}));
function grass(ctx: Ctx, t: number): void {
  const om = turns(0.55);
  ctx.save();
  ctx.lineCap = 'round';
  for (const b of BLADES) {
    const g = Math.sin(om * t - b.x * 0.018) * 0.6 + 0.4 * Math.sin(2 * om * t - b.x * 0.05 + b.tone * 3);
    const tipX = b.x + b.lean * 2 + g * (1.4 + b.h * 0.14);
    const tipY = H + 1 - b.h + Math.abs(g) * 0.6;
    const lit = b.tone;
    // a blade: tapering from its foot to its tip, curving over with the lean
    const mx = b.x + (tipX - b.x) * 0.3;
    const my = H + 1 - b.h * 0.55;
    ctx.fillStyle = lit > 0.62 ? '#a4b64e' : lit > 0.32 ? '#7c9838' : lit > 0.12 ? '#526c24' : '#3a5018';
    ctx.beginPath();
    ctx.moveTo(b.x - b.w / 2, H + 2);
    ctx.quadraticCurveTo(mx - b.w * 0.3, my, tipX, tipY);
    ctx.quadraticCurveTo(mx + b.w * 0.3, my, b.x + b.w / 2, H + 2);
    ctx.closePath();
    ctx.fill();
    // the sun along its left edge
    if (lit > 0.45) {
      ctx.strokeStyle = rgba('#e8e8a0', 0.5);
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(b.x - 0.3, H - b.h * 0.3);
      ctx.quadraticCurveTo(b.x + (tipX - b.x) * 0.3 - 0.3, H + 1 - b.h * 0.6, tipX - 0.2, tipY + 0.4);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Cloud shadows sliding over the near field beyond the wall's foot: soft dark patches drifting right, each growing
 *  and fading as its cloud thins (two at a time, half a loop apart). */
function cloudShadows(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(TH.mx1 - 10, HZ + 17, W, H - HZ);
  ctx.clip();
  for (let i = 0; i < 2; i++) {
    const p = (t / LOOP + i * 0.5) % 1;
    const a = Math.sin(Math.PI * p) ** 2;
    const x = 250 + 160 * i + 40 * p;
    const y = HZ + 30;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 90);
    g.addColorStop(0, rgba('#14281a', 0.2 * a));
    g.addColorStop(1, rgba('#14281a', 0));
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.22);
    ctx.translate(-x, -y);
    ctx.beginPath();
    ctx.arc(x, y, 90, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** All of it at t. */
function ground(ctx: Ctx, t: number): void {
  cloudShadows(ctx, t);
  rooks(ctx, t);
  flag(ctx, t);
  grass(ctx, t);
}

// ——— the layers ———

const L = keyLight({ x: 60, y: -40, col: '#fff4d8', reach: 520, dark: '#0e2450', fill: '#3a5a9a', hot: '#ffffff' });

/** A box round a set of world points' projections. */
function boxAround(c: V3, rad: number, pad = 6): { x: number; y: number; w: number; h: number } {
  const [x, y] = CAM.proj(c);
  const d = c[1] - EYE[1];
  const rp = (rad * 800) / Math.max(1, d);
  return { x: Math.floor(x - rp - pad), y: Math.floor(y - rp - pad), w: Math.ceil(2 * (rp + pad)), h: Math.ceil(2 * (rp + pad)) };
}
const BURST_BOX = boxAround(BURST_C, 1.04);
const TBOX = TARGETS.map((t) => {
  const b = boxAround(t.f.c, CR * 1.45, 4);
  return { x: b.x - 26, y: b.y - 8, w: b.w + 26, h: b.h + 8 };
});

function traced(ctx: Ctx, see: number, box: { x: number; y: number; w: number; h: number }): void {
  SEE = see;
  traceSolid(ctx, box, 2, sample, inkW, hex(INK), 40);
  SEE = -1;
}

export const SHARDS_CARD: CardSceneSpec = {
  id: 'shards',
  frame: 'window',
  motion: 'idle',
  focus: { x: 276, y: 148, r: 120 },
  budget: RARE_BUDGET,
  layers: [
    {
      id: 'sky',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, groundPx);
        pole(ctx);
        pixels(ctx, { x: BURST_XY[0], y: 20, w: W - BURST_XY[0], h: 250 }, arcPx, 2);
      },
    },
    ...TARGETS.map((_, k) => ({
      id: `t${k}`,
      motion: 'sprite' as const,
      box: TBOX[k],
      draw: (ctx: Ctx) => {
        traced(ctx, 100 + k, TBOX[k]);
        // its flying shard, striking it
        SEE = 1;
        traceSolid(ctx, TBOX[k], 2, sample, inkW, hex(INK), 40);
        SEE = -1;
        const hp = CAM.proj(onTarget(TARGETS[k], TARGETS[k].hit[0], TARGETS[k].hit[1]));
        // the strike: a small hot flash where the shard meets it, chips spitting off
        flashAt(ctx, hp[0], hp[1], 0.32, 0.9);
        crumbs(ctx, hp[0], hp[1], 8, 22, 1, 0.95, 40 + k * 9);
      },
    })),
    {
      id: 'burst',
      motion: 'sprite',
      box: BURST_BOX,
      draw: (ctx) => {
        dust(ctx, 1, 0.8);
        flashAt(ctx, BURST_XY[0], BURST_XY[1], 1, 0.85);
        traced(ctx, 0, BURST_BOX);
        crumbs(ctx, BURST_XY[0], BURST_XY[1], 30, 130, 1, 0.95, 7);
        // the heart of the flash, over the pieces
        flashAt(ctx, BURST_XY[0], BURST_XY[1], 0.55, 0.7);
      },
    },
    // (the ground's motion at the loop's start, for the still: live, it's drawn each frame on top)
    { id: 'ground', motion: 'sprite', stillOnly: true, box: { x: 0, y: 0, w: W, h: H }, draw: (ctx) => ground(ctx, 0) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.08, sat: 0.06 }),
  shade: L.shade({ w: W, h: H }, 0.22, 0.6),
};

/** The beat: from AT for DUR in the loop. */
const AT = 1.8;
const DUR = 2.6;

registerCardScene(
  SHARDS_CARD,
  ((k: CardLive): CardHooks => {
    const parts = ((): { beat(u: number): void; rest(): void; draw(ctx: Ctx, u: number): void } => {
      const b = k.sprite('burst');
      b.pivot = [BURST_XY[0], BURST_XY[1]];
      const ts = TARGETS.map((t, i) => {
        const s = k.sprite(`t${i}`);
        const c = CAM.proj(t.f.c);
        s.pivot = [c[0], c[1]];
        return s;
      });
      /** When each arc's head lands (beat progress). */
      const LAND = [0.34, 0.44, 0.54];
      return {
        rest() {
          for (const sp of [b, ...ts]) {
            sp.x = sp.y = sp.rotation = 0;
            sp.scaleX = sp.scaleY = 1;
          }
        },
        beat(u) {
          // the burst kicks out and settles
          // a swell before it goes (anticipation), then the kick out and a settle
          const pre = bump(sat(u / 0.12), 0.7);
          const kick = spring(sat((u - 0.08) / 0.6), 2, 0.08);
          b.scaleX = b.scaleY = 1 - 0.04 * pre + 0.09 * kick;
          // each target jolts as its shard lands
          ts.forEach((s, i) => {
            const v = sat((u - LAND[i]) / 0.4);
            const j = spring(v, 3, 0.05);
            s.x = 9 * j;
            s.y = -3 * j;
            s.rotation = 0.1 * j;
          });
        },
        draw(ctx: Ctx, u: number) {
          // the burst flashes
          // first a hot pinprick gathering at its heart, then the flash
          const pin = bump(sat(u / 0.1), 0.8);
          flashAt(ctx, BURST_XY[0], BURST_XY[1], 0.35, pin);
          const f = bump(sat((u - 0.07) / 0.93), 0.1);
          flashAt(ctx, BURST_XY[0], BURST_XY[1], 1 + 0.6 * f, f);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          glowFast(ctx, BURST_XY[0], BURST_XY[1], 160, '#fff0c8', 0.25 * f);
          ctx.restore();
          // fresh dust rolling out
          const dv = sat(u / 0.7);
          if (dv > 0 && dv < 1) dust(ctx, 1 + 0.5 * dv, 0.5 * rise(dv, 0.12) * (1 - dv));
          // the three arcs streak: a bright head running each one, a short hot trail
          ARCS.forEach((a, i) => {
            const s0 = LAND[i] - 0.3;
            const s = sat((u - s0) / 0.3);
            const on = rise(s, 0.1) * (u < LAND[i] ? 1 : 0);
            if (on <= 0.01) return;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const n = a.pts.length - 1;
            // a hot trail behind the head, tapering back along the arc
            for (let j = 0; j < 12; j++) {
              const s1 = Math.max(0, s - j * 0.03);
              const s2 = Math.max(0, s - (j + 1) * 0.03);
              const q1 = a.pts[Math.min(n, Math.round(s1 * n))];
              const q2 = a.pts[Math.min(n, Math.round(s2 * n))];
              ctx.strokeStyle = rgba('#fff2c8', 0.75 * on * (1 - j / 12));
              ctx.lineWidth = 6 * (1 - j / 12) + 0.5;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(q1[0], q1[1]);
              ctx.lineTo(q2[0], q2[1]);
              ctx.stroke();
            }
            const q = a.pts[Math.min(n, Math.round(s * n))];
            glowFast(ctx, q[0], q[1], 22, '#ffd890', 0.7 * on);
            glowFast(ctx, q[0], q[1], 9, '#ffffff', 0.9 * on);
            ctx.restore();
          });
          // the three hits: a flash, the cracks flaring, a puff of crumb and dust
          TARGETS.forEach((t, i) => {
            const v = sat((u - LAND[i]) / (1 - LAND[i]));
            if (v <= 0 || v >= 1) return;
            const hp = CAM.proj(onTarget(t, t.hit[0], t.hit[1]));
            const hf = bump(v, 0.08) * rise(v, 0.03);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            glowFast(ctx, hp[0], hp[1], 34 + 10 * hf, '#ffc860', 0.7 * hf);
            glowFast(ctx, hp[0], hp[1], 12, '#fffbe8', 0.8 * hf);
            // the cracks flaring across the clay
            const cc = CAM.proj(t.f.c);
            glowFast(ctx, (cc[0] + hp[0]) / 2, (cc[1] + hp[1]) / 2, 40, '#ff9a30', 0.45 * bump(v, 0.15));
            ctx.restore();
            flashAt(ctx, hp[0], hp[1], 0.5 + 0.3 * hf, hf);
            // a white ring snapping out from the strike
            const rv = sat(v / 0.35);
            if (rv > 0 && rv < 1) {
              ctx.strokeStyle = rgba('#ffffff', 0.85 * rise(rv, 0.1) * (1 - rv));
              ctx.lineWidth = 2.5 * (1 - rv) + 0.5;
              ctx.beginPath();
              ctx.ellipse(hp[0], hp[1], 6 + 30 * rv, 4 + 20 * rv, -0.3, 0, Math.PI * 2);
              ctx.stroke();
            }
            const pv = sat(v / 0.8);
            const pa = rise(pv, 0.1) * (1 - pv) ** 1.5;
            for (let j = 0; j < 7; j++) {
              const ang = Math.PI * (0.6 + 0.8 * hash(j, i + 3)) + Math.PI * 0.2;
              const d = 6 + 30 * pv * (0.6 + 0.4 * hash(j, i + 5));
              const x = hp[0] + Math.cos(ang) * d;
              const y = hp[1] + Math.sin(ang) * d * 0.7;
              const r = 5 + 10 * pv;
              const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
              g.addColorStop(0, rgba('#fff4dc', 0.85 * pa));
              g.addColorStop(1, rgba('#d8b880', 0));
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.arc(x, y, r, 0, Math.PI * 2);
              ctx.fill();
            }
            crumbs(ctx, hp[0], hp[1], 6, 26, 0.3 + pv, pa, 60 + i * 7);
          });
        },
      };
    })();
    let u = -1;
    let tt = 0;
    parts.rest();
    return {
      loop: LOOP,
      update(_dt, t) {
        tt = ((t % LOOP) + LOOP) % LOOP;
        const v = (((t - AT) % LOOP) + LOOP) % LOOP;
        u = v < DUR ? v / DUR : -1;
        if (u < 0) parts.rest();
        else parts.beat(u);
      },
      draw(ctx) {
        // the ground never sits still: the grass, the flag, the rooks, the clouds' shadows; the beat over it
        ground(ctx, tt);
        if (u >= 0) parts.draw(ctx, u);
      },
    };
  }),
);
