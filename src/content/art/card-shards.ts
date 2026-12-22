// Crust Shards' card (Rare: a still and one idle beat; the re-pitch gate's CS16, the clay shoot, Rare re-pitch run 4,
// 2026-12-22). "35% of kills: hit 3 random feet", told by one crust clay bursting into shards that hit three others.
// Over a field on a clear afternoon, a clay pigeon baked as crust (the classic shallow dome with a raised ring, golden,
// ribbed and scored, its underside pale) bursts in mid-air: a white-hot flash at its heart, its big jagged pieces
// flying apart, each with a crust face and a pale crumb break, a puff of crumb dust between them. Three of its shards
// streak off on bright arcs into three more crust clays further off, and each one cracks where it's hit, the cracks
// flaring gold, crumbs spitting off. A clay trap's arm is a low dark shape at the field's edge. No foot, no gun.
//
// Lit by one key: the sun, high and to the upper left, out of the picture. It gives every shard and clay a hot spot, a
// crisp terminator and a rim on the edges turned to it, against a deep clear blue sky; the field's warm bounce lifts
// their undersides; the flash is the only other light, on the shards' inner faces round it.
//
// Far to near: the sky, the far hills, the hedge line and the field (per pixel); the three arcs (per pixel, glowing);
// the three hit clays and the burst's shards, traced pixel by pixel with march.ts and inked, in sprites; the flash and
// the dust. The beat (top): the burst flashes, the three arcs streak, the three hits crack and puff in turn, then settle.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowFast } from '../../art/scene/kit';
import { type Sample, type V3, camera, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth, vnoise } from '../../art/scene/pixels';
import { RARE_BUDGET, bump, rareLive, rise, spring } from '../../art/scene/rare';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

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

// ——— the sky, the hills, the hedge, the field ———

/** The horizon on the card. */
const HZ = CAM.proj([0, 400, 0])[1];
/** The hedge line's top at x (a line of rounded crowns, the odd tree standing up). */
function hedgeTop(x: number): number {
  const base = HZ - 10;
  let top = base - 4 * vnoise(x * 0.05, 1.3) - 3 * Math.abs(Math.sin(x * 0.11 + 1.7 * vnoise(x * 0.02, 4)));
  // trees: a few tall round crowns
  for (const [tx, tw, th] of [
    [40, 26, 22],
    [182, 20, 14],
    [312, 30, 24],
    [520, 24, 18],
  ]) {
    const d = (x - tx) / tw;
    if (Math.abs(d) < 1) top = Math.min(top, base - th * Math.sqrt(1 - d * d) - 3 * vnoise(x * 0.3, 2));
  }
  return top;
}
function skyPx(x: number, y: number, o: Float32Array): void {
  let c: RGB;
  if (y < HZ) {
    // the sky: a deep clear blue overhead, paler and warmer down to the haze on the horizon; the sun's glare in the
    // top left corner
    const t = sat(y / HZ);
    c = lerp3(hx('#1a4ea6'), hx('#4a8ad6'), smooth(0, 0.7, t));
    c = lerp3(c, hx('#a8d0ee'), smooth(0.6, 1, t) * 0.85);
    const sd = len2(x + 40, y + 60);
    c = add3(c, [255, 246, 220], 0.55 * Math.exp(-sd / 90) + 0.12 * Math.exp(-sd / 260));
    // a faint streak of high cirrus, far off
    c = add3(c, [255, 255, 255], 0.16 * smooth(0.56, 0.8, fbm(x * 0.006 + 3, y * 0.05 + x * 0.004, 4)) * smooth(30, 90, y) * smooth(230, 150, y));
    // far hills: low blue-green humps in the haze
    const hill = HZ - 18 - 10 * fbm(x * 0.006 + 2, 0.5, 3) - 6 * Math.sin(x * 0.012);
    if (y > hill) c = lerp3(lerp3(hx('#7aa0a8'), hx('#94b4b0'), smooth(hill, HZ, y)), c, 0.25);
    // the hedge
    const ht = hedgeTop(x);
    if (y > ht) {
      // dark leafy crowns, lit on their tops and left from the sun, deep in their hollows
      const leaf = fbm(x * 0.25, y * 0.25, 3);
      const lit = smooth(ht + 7, ht, y) * 0.6 + 0.3 * smooth(0.5, 0.8, leaf);
      c = lerp3(hx('#1a3418'), hx('#5a7a2a'), lit);
      if (vnoise(x * 0.6, y * 0.6) > 0.78) c = mul3(c, 0.7);
      // haze over it, a little
      c = lerp3(c, hx('#90b0b0'), 0.18);
    }
    // haze lying along the horizon
    c = lerp3(c, hx('#c0d8e4'), 0.28 * Math.exp(-Math.abs(y - HZ + 10) / 9));
  } else {
    // the field: mown in stripes running away, gold-green in the sun, its near part in the hedge's long cool shade
    const t = (y - HZ) / (H - HZ);
    const xs = (x - 280) / Math.max(0.05, t + 0.15);
    const stripe = Math.sin(xs * 0.06) > 0 ? 1 : 0;
    c = lerp3(hx('#8aa040'), hx('#a8b850'), stripe * 0.5 + 0.5 * fbm(x * 0.05, y * 0.3, 3));
    c = mul3(c, 0.95 - 0.25 * t);
    if (vnoise(x * 0.8, y * 1.6) > 0.75) c = mul3(c, 0.85);
    c = lerp3(c, hx('#a8c0b8'), 0.3 * smooth(0.25, 0, t));
    // the hedge's foot: a dark line of shade
    c = mul3(c, 1 - 0.5 * smooth(4, 0, y - HZ));
  }
  put(o, c);
}

/** The clay trap at the field's edge, bottom left: a low dark box on its stand, its arm lying level with a clay on
 *  its plate, a short stack of clays beside it (all a silhouette against the hedge, rimmed by the sun). */
function trap(ctx: Ctx): void {
  const gx = 96;
  const gy = HZ + 8;
  ctx.save();
  ctx.translate(gx, gy);
  ctx.scale(1.5, 1.5);
  ctx.translate(-gx, -gy);
  ctx.fillStyle = '#141c12';
  ctx.strokeStyle = '#141c12';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // the stand: a low A-frame and a skid on the grass
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(gx - 30, gy);
  ctx.lineTo(gx + 26, gy);
  ctx.moveTo(gx - 22, gy);
  ctx.lineTo(gx - 12, gy - 9);
  ctx.moveTo(gx + 18, gy);
  ctx.lineTo(gx + 8, gy - 9);
  ctx.stroke();
  // the box
  ctx.beginPath();
  ctx.rect(gx - 16, gy - 16, 30, 8);
  ctx.fill();
  // the arm, level, out to the right, its plate with a clay on it
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(gx - 2, gy - 17);
  ctx.lineTo(gx + 40, gy - 17);
  ctx.stroke();
  ctx.fillRect(gx + 30, gy - 19.5, 16, 2.5);
  ctx.beginPath();
  ctx.ellipse(gx + 38, gy - 21, 7, 2.2, 0, Math.PI, 0);
  ctx.fill();
  // a stack of clays beside it on an upturned crate
  ctx.fillRect(gx - 50, gy - 7, 14, 7);
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.ellipse(gx - 43, gy - 8.5 - i * 2.6, 7, 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // the sun's rim on its upper left edges
  ctx.strokeStyle = rgba('#e8e4b8', 0.55);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(gx - 15.5, gy - 16.5);
  ctx.lineTo(gx + 13, gy - 16.5);
  ctx.moveTo(gx - 1, gy - 17.8);
  ctx.lineTo(gx + 39, gy - 17.8);
  ctx.moveTo(gx - 49.5, gy - 17.6);
  ctx.lineTo(gx - 40, gy - 18);
  ctx.stroke();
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
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, skyPx);
        trap(ctx);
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
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.08, sat: 0.06 }),
  shade: L.shade({ w: W, h: H }, 0.22, 0.6),
};

registerCardScene(
  SHARDS_CARD,
  rareLive({
    loop: 5.5,
    at: 1.8,
    dur: 2.6,
    sprites: { burst: 1, t0: 1, t1: 1, t2: 1 },
    setup(k) {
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
        draw(ctx, u) {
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
    },
  }),
);
