// Calzone Bomb's card (Rare: a still and one idle beat; the re-pitch gate's CB4, the windowsill, Rare re-pitch run 1,
// 2026-12-22). The card's kill goes off and hits the feet near it, so: three calzones cooling on a wire rack on a
// cottage's stone windowsill at noon, and the middle one has blown: its crown split open along a jagged tear, a jet of
// steam and molten tomato and ricotta shooting up out of it, a ring of steam and flour knocked out along the rack. Its
// two neighbours are shoved askew by it, slid out on the wires and splashed with its filling. No foot, no fuse.
//
// Lit by one key: the noon sun, high and to the left in front, out of the picture. It gives every crust a hot spot on
// its egg-washed crown, a crisp terminator, and throws the rack's wires' shadows across the sill. The open casement
// behind is the interior's deep shade, which the burst reads against. The split's molten filling is a second light,
// hot orange, only on what faces it: the neighbours' inner flanks, the rack and the sill round it.
//
// Far to near: the dark room behind the open casement, the whitewashed reveal thin at the sides (per pixel); the sill
// and the rack, traced pixel by pixel with march.ts and inked; the two neighbours (sprites that jolt), the middle
// calzone (a hand-crimped rope seam, blistered and charred, flour, a glossy egg wash; the tear's crumb walls and the
// filling welling up in it); the ring's billows, the steam column and the filling's jet and drops (per pixel and
// inked). The beat (top): the tear glows, the jet and the steam flare, a fresh ring of steam and flour rolls out, the
// neighbours jolt, then it settles.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowFast } from '../../art/scene/kit';
import { type Sample, type V3, camera, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth, vnoise } from '../../art/scene/pixels';
import { RARE_BUDGET, ambientMotes, bump, rareLive, rise, spring } from '../../art/scene/rare';
import { type Ctx, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#120a08';
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const smin = (a: number, b: number, k: number): number => {
  const h = sat(0.5 + (0.5 * (b - a)) / k);
  return b + (a - b) * h - k * h * (1 - h);
};
const smax = (a: number, b: number, k: number): number => -smin(-a, -b, k);

// ——— the camera (world: z up, y away from us; the rack's top under the middle calzone at the origin) ———

const CAM = camera({ cx: 280, cy: 220, k: 760, pitch: 0.36, dist: 9 });
const EYE = CAM.eye;

/** The sun (towards it: up, left and a little in front), the sky's fill from above. */
const SUN: V3 = norm([-0.78, -0.4, 0.6]);
const SUN_C: RGB = [1.5, 1.34, 1.08];
const SKY_C: RGB = [0.36, 0.44, 0.62];
const GLOW_C: RGB = [1.9, 0.78, 0.22];

// ——— the calzones ———

interface Calzone {
  /** The middle of its base (on the rack), its radius, its crown's height. */
  c: V3;
  R: number;
  h: number;
  /** Turned on the rack (about z), and rolled (about its own v: one end lifted). */
  yaw: number;
  roll: number;
  seed: number;
}
const MID: Calzone = { c: [0.05, 0.15, 0], R: 1.42, h: 1.0, yaw: -0.62, roll: 0, seed: 1 };
const LEFT: Calzone = { c: [-1.62, 1.3, 0.06], R: 0.98, h: 0.68, yaw: -1.3, roll: -0.2, seed: 2 };
const RIGHT: Calzone = { c: [1.66, 1.25, 0.04], R: 0.98, h: 0.68, yaw: 0.9, roll: 0.16, seed: 3 };
const CALS = [MID, LEFT, RIGHT];

/** A calzone's own frame at p: u along its fold, v across (negative: towards its crimped curve), w up from its base. */
const QL = [0, 0, 0];
function local(p: V3, cz: Calzone): void {
  const x = p[0] - cz.c[0];
  const y = p[1] - cz.c[1];
  const z = p[2] - cz.c[2];
  const cy = Math.cos(cz.yaw);
  const sy = Math.sin(cz.yaw);
  const u0 = x * cy + y * sy;
  const v0 = -x * sy + y * cy;
  const cr = Math.cos(cz.roll);
  const sr = Math.sin(cz.roll);
  QL[0] = u0 * cr + z * sr;
  QL[1] = v0;
  QL[2] = -u0 * sr + z * cr;
}
/** A direction from the calzone's own frame into the world's. */
function toWorld(cz: Calzone, d: V3): V3 {
  const cr = Math.cos(cz.roll);
  const sr = Math.sin(cz.roll);
  const u0 = d[0] * cr - d[2] * sr;
  const z = d[0] * sr + d[2] * cr;
  const cy = Math.cos(cz.yaw);
  const sy = Math.sin(cz.yaw);
  return [u0 * cy - d[1] * sy, u0 * sy + d[1] * cy, z];
}
const worldAt = (cz: Calzone, u: number, v: number, w: number): V3 => {
  const d = toWorld(cz, [u, v, w]);
  return [cz.c[0] + d[0], cz.c[1] + d[1], cz.c[2] + d[2]];
};

/** The half-moon's outline (2D, its own u, v): negative inside; the fold along v = 0, the curve towards −v. */
const moonD = (u: number, v: number, R: number): number => smax(len2(u, v) - R, v - 0.04 * R, 0.12 * R);
/** Its edge's height (where the crimp sits) and the crown's profile. */
const EDGE_K = 0.26;

/** The tear along the middle one's crown: its line (v at u) and its half width. */
const TEAR_V = -0.5;
const tearLine = (u: number): number => TEAR_V + 0.05 * Math.sin(u * 7.3 + 1) + 0.025 * Math.sin(u * 19);
const tearW = (u: number): number => Math.max(0, 0.2 * Math.max(0, 1 - (u / 0.92) ** 2) ** 0.6 + 0.035 * Math.sin(u * 23 + 2) - 0.015);

/** Which part a calzone's distance found: 1 crust, 2 rope, 3 filling, 4 crumb (the tear's walls). */
let CPART = 1;
function calzoneD(p: V3, cz: Calzone, mid: boolean): number {
  local(p, cz);
  const u = QL[0];
  const v = QL[1];
  const w = QL[2];
  const R = cz.R;
  const H0 = cz.h;
  // far away: its bound
  const bound = Math.max(len2(u, v + 0.3 * R) - R * 1.2, Math.abs(w - H0 * 0.5) - H0 * 0.9);
  if (bound > 0.15) {
    CPART = 1;
    return bound;
  }
  const d2 = moonD(u, v, R);
  const e = Math.max(0, -d2);
  const he = EDGE_K * H0;
  // the crown: puffed up from the edge, a little lumpy, its blisters
  const lump = 0.05 * H0 * (fbm(u * 2.6 + cz.seed * 5, v * 2.6, 3) - 0.5) + 0.018 * H0 * smooth(0.62, 0.8, vnoise(u * 9 + cz.seed, v * 9));
  const top = he + (H0 - he) * Math.sqrt(sat(e / (0.62 * R))) + lump * sat(e / (0.2 * R));
  const bot = he * (1 - Math.sqrt(sat(e / (0.22 * R))));
  let d = Math.max(d2, (w - top) * 0.6, (bot - w) * 0.6);
  CPART = 1;
  // the rope: the curved edge folded over and crimped by hand, a twisted roll sitting on the rim
  if (v < 0.1 * R) {
    const rr = len2(u, v);
    const rc = R - 0.035;
    const wc = he + 0.035;
    const a = Math.atan2(v, u);
    const phi = Math.atan2(w - wc, rr - rc);
    const s = -a * R;
    const rt = 0.085 * Math.sqrt(R) * (0.82 + 0.26 * Math.cos(2 * phi + s * 34 + cz.seed));
    let rope = len2(rr - rc, w - wc) - rt;
    // tapering into the fold at the curve's ends
    rope = Math.max(rope, v + 0.02 * R);
    if (rope < d) {
      d = smin(d, rope, 0.02);
      CPART = 2;
    } else d = smin(d, rope, 0.02);
  }
  if (mid) {
    // the tear: a jagged split along the crown, its lips torn open; the filling welling up in it
    const tv = tearLine(u);
    const tw = tearW(u);
    if (tw > 0) {
      const gap = tw - Math.abs(v - tv);
      const deep = w - (H0 * 0.42);
      const cut = Math.min(gap, deep + 0.2);
      if (cut > -0.04) {
        const nd = smax(d, cut, 0.035);
        if (nd > d + 1e-4) CPART = 4;
        d = nd;
      }
      // the filling: a molten mound bulging up out of the tear
      const fu = u / 0.86;
      const fill = len3(fu, (v - tv) / (tw * 0.95 + 0.04), (w - H0 * 0.86) / 0.16) - 1;
      const fd = fill * Math.min(0.16, tw * 0.95 + 0.04, 0.86) * 0.8;
      if (fd < d) {
        d = fd;
        CPART = 3;
      }
    }
  }
  return d;
}

// ——— the rack and the sill ———

/** The rack's wires: their top at z 0, radius WR; long rails along x at these y, cross wires every RX along x. */
const WR = 0.024;
const RAILS = [-1.34, -0.62, 0.1, 0.82, 1.42];
const RX = 0.27;
const RACK = { x0: -3.25, x1: 3.25, y0: -1.38, y1: 1.46 };
const SILL_Z = -0.28;
const SILL_FRONT = -1.95;
const SILL_BACK = 2.2;
const SILL_DROP = 0.42;

function rackD(p: V3): number {
  const [x, y, z] = p;
  const b = Math.max(x - RACK.x1 - 0.05, RACK.x0 - 0.05 - x, y - RACK.y1 - 0.05, RACK.y0 - 0.05 - y, Math.abs(z + 0.14) - 0.2);
  if (b > 0.06) return b;
  // the cross wires (along y), sitting on the rails
  const cx = x - Math.round(x / RX) * RX;
  const cw = Math.max(len2(cx, z + WR), Math.max(y - RACK.y1, RACK.y0 - y));
  // the rails (along x), under them
  let rl = 1e9;
  for (const ry of RAILS) rl = Math.min(rl, len2(y - ry, z + WR * 3));
  rl = Math.max(rl - WR, Math.max(x - RACK.x1 - 0.04, RACK.x0 - 0.04 - x));
  // the frame: a heavier wire round the edge
  const fx = Math.max(Math.abs(x) - RACK.x1, 0);
  const fy = Math.min(Math.abs(y - RACK.y0), Math.abs(y - RACK.y1));
  const frameY = Math.max(len2(fy, z + WR * 2) - WR * 1.3, Math.abs(x) - RACK.x1);
  const frameX = Math.max(len2(Math.abs(x) - RACK.x1, z + WR * 2) - WR * 1.3, Math.max(y - RACK.y1, RACK.y0 - y));
  void fx;
  // its feet: little bent legs at the corners down to the sill
  let legs = 1e9;
  for (const lx of [RACK.x0 + 0.12, RACK.x1 - 0.12]) for (const ly of [RACK.y0 + 0.05, RACK.y1 - 0.05]) legs = Math.min(legs, Math.max(len2(x - lx, y - ly) - WR * 1.2, z - 0, SILL_Z - z));
  return Math.min(cw - WR, rl, frameY, frameX, legs);
}

function sillD(p: V3): number {
  const [, y, z] = p;
  // a slab: its top at SILL_Z, its front edge a little rounded and chipped
  const chip = 0.012 * vnoise(p[0] * 6, z * 6);
  const fy = SILL_FRONT - y + chip;
  const top = z - SILL_Z;
  const q0 = Math.max(fy + 0.04, 0);
  const q1 = Math.max(top + 0.04, 0);
  const round = len2(q0, q1) + Math.min(Math.max(fy, top), 0) - 0.04;
  return Math.max(round, -(z - SILL_Z + SILL_DROP), y - SILL_BACK);
}

// ——— the scene's distance ———

/** What the primary ray may see: 0 everything, 1 the sill and rack only, 2 the left, 3 the right, 4 the middle. */
let SEE = 0;
const DD = [0, 0];
function sdf(p: V3, see = SEE): number {
  let best = 1e9;
  let id = 0;
  if (see <= 1) {
    const s = sillD(p);
    if (s < best) {
      best = s;
      id = 50;
    }
    const r = rackD(p);
    if (r < best) {
      best = r;
      id = 40;
    }
  }
  for (let i = 0; i < 3; i++) {
    const want = i === 0 ? 4 : i + 1;
    if (see !== 0 && see !== want) continue;
    const d = calzoneD(p, CALS[i], i === 0);
    if (d < best) {
      best = d;
      id = i * 10 + CPART;
    }
  }
  DD[0] = best;
  DD[1] = id;
  return best;
}
const sdfAll = (p: V3): number => sdf(p, 0);

/** The sun's soft shadow from p: 1 lit … 0 in shade (every solid casts, whatever the ray may see). */
function sunShadow(p: V3, n: V3): number {
  const o: V3 = [p[0] + n[0] * 0.01, p[1] + n[1] * 0.01, p[2] + n[2] * 0.01];
  let res = 1;
  let t = 0.015;
  for (let i = 0; i < 48 && t < 4; i++) {
    const h = sdf([o[0] + SUN[0] * t, o[1] + SUN[1] * t, o[2] + SUN[2] * t], 0);
    if (h < 0.0006) return 0;
    res = Math.min(res, (22 * h) / t);
    t += Math.max(0.008, h * 0.8);
  }
  return smooth(0, 1, res);
}

/** The split's glow: where it is (the filling's heart, in the world). */
const GLOW: V3 = worldAt(MID, 0, TEAR_V, MID.h * 0.95);
function glowAt(p: V3, n: V3): number {
  const dx = GLOW[0] - p[0];
  const dy = GLOW[1] - p[1];
  const dz = GLOW[2] - p[2];
  const d = len3(dx, dy, dz) + 1e-6;
  const nl = (n[0] * dx + n[1] * dy + n[2] * dz) / d;
  return sat((nl + 0.05) / 0.25) * (0.25 + 0.75 * Math.max(0, nl)) * (1.4 / (1 + d * d * 0.9));
}

/** Light on a surface: the sun (a crisp terminator, its shadow), the sky's fill, the sill's warm bounce from below, the
 *  split's glow; a rim of the sun on edges turned to it. */
function light(p: V3, n: V3, rd: V3, sh: number, alb: RGB, o: { crisp?: number; glowK?: number; rimK?: number } = {}): RGB {
  const l = dot(n, SUN);
  const crisp = o.crisp ?? 0.07;
  const key = sat((l + 0.02) / crisp) * (0.35 + 0.65 * Math.max(0, l)) * sh;
  const sky = 0.2 + 0.22 * Math.max(0, n[2]) - 0.08 * Math.max(0, n[1]);
  const bounce = 0.22 * Math.max(0, -n[2]) + 0.1 * Math.max(0, -n[1]) * 0.5;
  const g = glowAt(p, n) * (o.glowK ?? 1);
  const nv = Math.max(0, -dot(n, rd));
  const rim = (o.rimK ?? 1) * (1 - nv) ** 2.5 * Math.max(0, l) * sh * 1.1;
  const out: RGB = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    out[k] = 255 * (alb[k] * (SUN_C[k] * key + SKY_C[k] * sky + [1.0, 0.78, 0.55][k] * bounce + GLOW_C[k] * g) + SUN_C[k] * rim * (0.4 + 0.6 * alb[k]));
  }
  return out;
}

/** The sun's glint off a glossy surface (a crisp core, a soft bloom). */
function glint(n: V3, rd: V3, sh: number, tight: number, a: number): number {
  const s = Math.max(0, dot(reflect(rd, n), SUN));
  return sh * a * (smooth(tight, tight + (1 - tight) * 0.4, s) + 0.3 * s ** 10);
}

// ——— shading ———

/** Spatters of the filling on a neighbour (world position, its normal): 0 none … 1 sauce, and whether it's ricotta. */
const SPAT = [0, 0];
function spatter(p: V3, n: V3, cz: Calzone): void {
  SPAT[0] = 0;
  SPAT[1] = 0;
  // only on the side turned to the middle, thicker nearer it
  const tx = -Math.sign(cz.c[0]);
  const face = dot(n, norm([tx, -0.1, 0.6]));
  if (face < 0.15) return;
  const near = sat(1 - (Math.abs(p[0]) - 0.9) / 1.4);
  const k = 5.2;
  const gx = p[0] * k;
  const gy = p[1] * k;
  const gz = p[2] * k;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy + gz * 0.7);
  for (let a = -1; a <= 1; a++) {
    for (let b = -1; b <= 1; b++) {
      const h = hash(ix + a + 31, iy + b + 17);
      if (h < 0.72 - near * 0.25) continue;
      const ox = ix + a + 0.5 + (hash(ix + a, iy + b + 5) - 0.5) * 0.5;
      const oy = iy + b + 0.5 + (hash(ix + a + 9, iy + b) - 0.5) * 0.5;
      const r = 0.18 + 0.32 * hash(ix + a + 3, iy + b + 3);
      const dd = len2(gx - ox, gy + gz * 0.7 - oy) + 0.12 * (vnoise(gx * 3, gy * 3) - 0.5);
      if (dd < r) {
        SPAT[0] = Math.max(SPAT[0], smooth(r, r * 0.7, dd) * sat((face + 0.1) / 0.3));
        SPAT[1] = h > 0.93 ? 1 : 0;
      }
    }
  }
}

function shadeCalzone(p: V3, rd: V3, i: number, part: number): Sample {
  const cz = CALS[i];
  const n = normalAt(sdfAll, p, 0.0016);
  local(p, cz);
  const u = QL[0];
  const v = QL[1];
  const w = QL[2];
  const H0 = cz.h;
  const sh = dot(n, SUN) > -0.08 ? sunShadow(p, n) : 0;
  const id = i * 10 + part;
  if (part === 3) {
    // the filling: molten tomato and ricotta, glowing hot in its heart, wet and glossy
    const m = fbm(u * 6 + 3, v * 6, 3);
    let alb: RGB = lerp3(hx('#c8280e'), hx('#f05a18'), m);
    const ric = smooth(0.6, 0.66, fbm(u * 9 + 11, v * 9 - 3, 3));
    alb = lerp3(alb, hx('#fff2dc'), ric * 0.95);
    // basil flecks
    if (vnoise(u * 30, v * 30) > 0.86) alb = lerp3(alb, hx('#2a5a1c'), 0.7);
    alb = mul3(alb, 1 / 255);
    let c = light(p, n, rd, sh, alb, { crisp: 0.05, glowK: 0.4 });
    // its own heat: hottest low in the tear
    const heat = smooth(H0 * 1.0, H0 * 0.72, w) * (1 - ric * 0.6);
    c = add3(c, [255, 110, 30], 0.45 * heat + 0.12);
    c = add3(c, [255, 220, 140], 0.15 * heat * heat);
    c = add3(c, [255, 255, 255], glint(n, rd, sh, 0.9, 1.6));
    return { id, c };
  }
  if (part === 4) {
    // the tear's walls: torn crumb, pale and open-pored, lit orange by the filling
    const pore = vnoise(u * 40 + w * 30, v * 40);
    let alb: RGB = lerp3(hx('#f4dca8'), hx('#e8c488'), fbm(u * 12, w * 12, 2));
    if (pore > 0.7) alb = mul3(alb, 0.62);
    alb = mul3(alb, 1 / 255);
    let c = light(p, n, rd, sh, alb, { glowK: 1.4 });
    c = add3(c, [255, 140, 40], 0.55 * smooth(H0 * 0.7, H0 * 0.42, w));
    return { id, c };
  }
  const up = n[2];
  const e = Math.max(0, -moonD(u, v, cz.R));
  // baked dough: golden under the egg wash, deeper brown on the crown, pale where it sat low; leopard char spots
  const bake = fbm(u * 1.8 + cz.seed * 7, v * 1.8, 3);
  let alb: RGB = lerp3(hx('#e6b466'), hx('#b8662a'), sat(smooth(0.2, 1, up) * 0.75 + 0.35 * (bake - 0.4) + 0.2 * sat(e / cz.R)));
  alb = lerp3(alb, hx('#f2d6a0'), smooth(0.05, -0.6, up) * 0.75);
  const blis = vnoise(u * 5 + cz.seed, v * 5);
  alb = lerp3(alb, hx('#8a4416'), 0.55 * smooth(0.64, 0.8, blis) * smooth(0, 0.6, up));
  const spot = fbm(u * 6 + cz.seed * 3, v * 6 + w * 4, 2);
  alb = lerp3(alb, hx('#5a2a0e'), smooth(0.72, 0.8, spot) * smooth(0.25, 0.7, up) * 0.7);
  if (part === 2) {
    // the rope: its twists browned dark on the ridges, pale and floury in the grooves
    const rr = len2(u, v);
    const a = Math.atan2(v, u);
    const phi = Math.atan2(w - (EDGE_K * H0 + 0.035), rr - (cz.R - 0.035));
    const tw = Math.cos(2 * phi + -a * cz.R * 34 + cz.seed);
    alb = lerp3(hx('#c27a34'), hx('#7a3a12'), smooth(-0.2, 0.9, tw) * 0.9);
    alb = lerp3(alb, hx('#f6e4c0'), smooth(-0.4, -0.9, tw) * 0.65);
    alb = lerp3(alb, hx('#2e1608'), smooth(0.8, 0.9, vnoise(a * 30 + cz.seed, phi * 2)) * 0.8);
  }
  // flour: a dusting, heavier low down and in the creases
  const fl = fbm(u * 7 + 5, v * 7 + w * 5, 3);
  const flour = smooth(0.64, 0.76, fl) * (0.2 + 0.7 * smooth(0.5, -0.3, up)) + (hash(Math.floor(u * 90), Math.floor(v * 90 + w * 60)) > 0.993 ? 0.5 : 0);
  alb = lerp3(alb, hx('#fbf4e6'), sat(flour) * 0.8);
  // the tear's charred lips on the middle one
  if (i === 0) {
    const tw = tearW(u);
    const lip = Math.abs(v - tearLine(u)) - tw;
    if (tw > 0) alb = lerp3(alb, hx('#3a1a0a'), 0.75 * smooth(0.08, 0.0, lip) * smooth(H0 * 0.5, H0 * 0.8, w));
  }
  alb = mul3(alb, 1 / 255);
  // the neighbours: the filling splashed over them
  let gloss = 0.75;
  if (i > 0) {
    spatter(p, n, cz);
    if (SPAT[0] > 0) {
      const sc: RGB = SPAT[1] ? [0.98, 0.93, 0.84] : lerp3([0.74, 0.12, 0.04], [0.92, 0.3, 0.08], vnoise(p[0] * 30, p[1] * 30));
      alb = lerp3(alb, sc, SPAT[0]);
      gloss += SPAT[0] * 1.2;
    }
  }
  let c = light(p, n, rd, sh, alb, { crisp: 0.07, glowK: i === 0 ? 0.25 : 1.6 });
  // the egg wash's gloss: broken by the crust's grain
  c = add3(c, [255, 246, 220], glint(n, rd, sh, 0.88, gloss) * (0.45 + 0.75 * smooth(0.35, 0.65, fbm(u * 16, v * 16, 2))));
  return { id, c };
}

function shadeRack(p: V3, rd: V3): Sample {
  const n = normalAt(sdfAll, p, 0.001);
  const sh = sunShadow(p, n);
  const alb: RGB = [0.24, 0.25, 0.28];
  let c = light(p, n, rd, sh, alb, { crisp: 0.1, glowK: 1.2, rimK: 0.4 });
  c = add3(c, [255, 252, 240], glint(n, rd, sh, 0.9, 0.8));
  c = add3(c, [180, 200, 230], 0.25 * Math.max(0, dot(reflect(rd, n), [0, 0, 1])));
  return { id: 40, c };
}

function shadeSill(p: V3, rd: V3): Sample {
  const n = normalAt(sdfAll, p, 0.002);
  const sh = sunShadow(p, n);
  const [x, y, z] = p;
  const top = n[2] > 0.6;
  // sandstone: warm, its grain in beds along it, pits, a few lichen spots, worn smooth on its front edge
  const su = x * 3;
  const sv = top ? y * 3 : z * 6;
  let alb: RGB = lerp3(hx('#c8b08a'), hx('#e2cca4'), fbm(su * 0.7, sv * 0.7 + 3, 4));
  alb = mul3(alb, 0.9 + 0.12 * Math.sin(sv * 9 + fbm(su, sv, 2) * 4));
  if (vnoise(su * 9, sv * 9) > 0.8) alb = mul3(alb, 0.8);
  if (hash(Math.floor(su * 40), Math.floor(sv * 40)) > 0.97) alb = mul3(alb, 0.7);
  const lich = smooth(0.7, 0.74, fbm(su * 2 + 9, sv * 2, 3));
  alb = lerp3(alb, hx('#a8a878'), lich * 0.6);
  // a joint between two slabs
  if (Math.abs(x - 3.62) < 0.02 || Math.abs(x + 3.9) < 0.02) alb = mul3(alb, 0.45);
  if (!top) alb = mul3(alb, 0.88);
  alb = mul3(alb, 1 / 255);
  let c = light(p, n, rd, sh, alb, { crisp: 0.12, glowK: 1.0, rimK: 0.4 });
  // the front face falls into the cottage wall's shade lower down
  if (!top) c = mul3(c, 0.55 + 0.45 * smooth(SILL_Z - SILL_DROP, SILL_Z, z));
  return { id: 50, c };
}

function sample(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const t = march(sdf, EYE, rd, 5, 16, 0.0008, 180);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  sdf(p);
  const id = DD[1];
  if (id === 50) return shadeSill(p, rd);
  if (id === 40) return shadeRack(p, rd);
  return shadeCalzone(p, rd, Math.floor(id / 10), id % 10);
}

/** Ink: bold round each calzone, finer between its parts, light on the wires. */
function inkW(a: number, b: number): number {
  const ga = a === 0 ? -1 : Math.floor(a / 10);
  const gb = b === 0 ? -1 : Math.floor(b / 10);
  if (ga === 5 || gb === 5) return a === 0 || b === 0 ? 1.6 : ga === 4 || gb === 4 ? 0.7 : 2;
  if (ga === 4 || gb === 4) return 0.8;
  if (ga !== gb) return 2.4;
  const lo = Math.min(a % 10, b % 10);
  const hi = Math.max(a % 10, b % 10);
  if (hi === 3) return 1.4;
  if (lo === 1 && hi === 2) return 0.9;
  return 1.1;
}

// ——— the room behind: the open casement, per pixel ———

/** The reveal's inner edges on the card, and the sill's back line. */
const REV_L = 40;
const REV_R = 520;
function roomPx(x: number, y: number, o: Float32Array): void {
  let c: RGB;
  if (x < REV_L || x > REV_R) {
    // the reveal: whitewash over rough stone, the left one in the wall's shade, the right one in the sun
    const lit = x > REV_R;
    const t = lit ? (x - REV_R) / (W - REV_R) : (REV_L - x) / REV_L;
    let alb = lerp3(hx('#ece6d8'), hx('#f8f4ea'), fbm(x * 0.08, y * 0.05, 3));
    alb = mul3(alb, 0.88 + 0.14 * fbm(x * 0.4, y * 0.4, 2));
    if (vnoise(x * 0.3, y * 0.18) > 0.78) alb = mul3(alb, 0.9);
    c = lit ? mul3(alb, 0.95 - 0.12 * t) : [alb[0] * 0.42, alb[1] * 0.46, alb[2] * 0.58];
    // the edge turned to us: a crisp line of light on the lit one, a dark edge on the other
    if (lit && x < REV_R + 3) c = mul3(c, 1.08);
    put(o, c);
    return;
  }
  // the room: deep warm shade, a little of a kitchen in it (a dresser's shelves with plates, a jug), cooler low
  const gy = y / H;
  c = lerp3(hx('#2a1e1c'), hx('#16121a'), gy);
  c = mul3(c, 0.85 + 0.25 * fbm(x * 0.02, y * 0.02, 3));
  // the dresser against the back wall at the right: oak shelves with blue-and-white plates on edge and a jug,
  // just caught by the light bounced in off the sill
  const d0 = 392;
  const d1 = 516;
  if (x > d0 && x < d1 && y < 168) {
    const wood = lerp3(hx('#3a2418'), hx('#4e3220'), fbm(x * 0.05, y * 0.3, 3));
    c = lerp3(c, mul3(wood, 0.9), 0.85);
    for (const sy of [62, 120]) {
      // the shelf: its lit front edge
      if (y > sy && y < sy + 5) c = y < sy + 1.6 ? hx('#7a5a40') : hx('#4a3020');
      if (y > sy - 40 && y < sy) {
        // plates leaning against the back, blue-and-white
        for (let k = 0; k < 4; k++) {
          const px = d0 + 18 + k * 30 + (sy > 100 ? 8 : 0);
          const py = sy - 18;
          const pr = len2((x - px) / 1.0, (y - py) / 1.08);
          if (pr < 14) {
            let pc = lerp3(hx('#b8bcc4'), hx('#dcdee2'), smooth(14, 4, pr) * 0.5);
            // a blue band round the rim, a sprig in the well
            if (pr > 10 && pr < 11.8) pc = lerp3(pc, hx('#5a72a8'), 0.7);
            if (pr < 4.5) pc = lerp3(pc, hx('#6a80b0'), 0.5 * smooth(4.5, 2, pr));
            if (pr > 13.2) pc = mul3(pc, 0.55);
            c = mul3(pc, 0.3 + 0.2 * smooth(sy - 40, sy, y));
          }
        }
      }
    }
    // a stoneware jug on the bottom shelf's end
    const jx = 500;
    const jy = 152;
    const jw = 11 + 3 * Math.sin(sat((jy - y) / 30) * Math.PI);
    if (y > jy - 30 && y < jy && Math.abs(x - jx) < jw) c = lerp3(hx('#8a6a4a'), hx('#c8a878'), sat((jx - x + jw) / (2 * jw)) * 0.8);
    // its frame
    if (Math.abs(x - d0) < 3 || Math.abs(x - d1) < 2) c = hx('#2a1a10');
  }
  // kept quiet behind the burst
  if (x > d0 - 4 && x < d1 + 4 && y < 168) c = mul3(c, 0.75);
  // the sun's bounce off the sill lighting the room's near side faintly from below
  c = add3(c, [90, 64, 40], 0.35 * smooth(140, 230, y));
  // the open casement leaf at the left, swung in: its frame and glass catching the bright sky
  const lx0 = 46;
  const lx1 = 118;
  if (x > lx0 && x < lx1 && y < 214) {
    const fr = Math.min(x - lx0, lx1 - x, 214 - y);
    const bar = Math.abs(y - 96) < 3 || Math.abs(x - (lx0 + lx1) / 2) < 2.5;
    if (fr < 7 || bar) c = mul3(lerp3(hx('#b8b4a8'), hx('#d8d2c4'), fbm(x * 0.2, y * 0.1, 2)), 0.75);
    else {
      // the glass: the sky in it, brighter up top, a streak of reflection
      const g = lerp3(hx('#8aa4c0'), hx('#4a5a70'), sat(y / 214));
      const streak = smooth(6, 0, Math.abs(x - lx0 - 10 - y * 0.25));
      c = lerp3(c, add3(g, [255, 255, 255], 0.25 * streak), 0.4);
    }
    if (fr < 1.2) c = hx('#1a1210');
  }
  put(o, c);
}

// ——— the burst: steam, the ring, the filling's jet ———

/** The tear's middle on the card (where the jet comes out). */
const JET = CAM.proj(worldAt(MID, 0, TEAR_V, MID.h * 1.05));
const BASE = CAM.proj(worldAt(MID, 0, -0.35, 0));

interface Puff {
  x: number;
  y: number;
  r: number;
  z: number;
  /** flour: paler, drier, a finer edge */
  fl: number;
  /** how squashed it is (1 round) */
  sq: number;
}
const rnd = (i: number, k: number): number => hash(i * 7 + 3, k * 13 + 1);
/** The steam column: a plume of billows rising from the tear, swelling, leaning a little right, its top torn. */
const COLUMN: Puff[] = (() => {
  const out: Puff[] = [];
  // billows bursting out along the tear, low
  for (let i = 0; i < 9; i++) {
    const u = -0.8 + (i / 8) * 1.6;
    const [x, y] = CAM.proj(worldAt(MID, u, tearLine(u), MID.h * 1.02));
    out.push({ x: x + (rnd(i, 31) - 0.5) * 8, y: y - 8 - rnd(i, 32) * 10, r: 11 + rnd(i, 33) * 8, z: 0.6 + rnd(i, 34) * 0.4, fl: 0, sq: 1 });
  }
  // the plume: rising from the tear, swelling, its top torn into lumps
  for (let i = 0; i < 30; i++) {
    const t = (i % 15) / 14;
    const side = i < 15 ? -1 : 1;
    const spread = 16 + t * 64;
    const top = t > 0.92 ? 0.75 : 1;
    out.push({ x: JET[0] + side * spread * (0.2 + 0.7 * rnd(i, 1)) + t * 16, y: JET[1] - 20 - t * 74 + (rnd(i, 2) - 0.5) * 12, r: (15 + t * 16 + rnd(i, 3) * 9) * top, z: rnd(i, 4) * 0.5, fl: 0, sq: 1 });
  }
  return out;
})();
/** The ring: low flattened billows of steam and flour rolling out along the rack either side of the middle one. */
const RING: Puff[] = Array.from({ length: 22 }, (_, i) => {
  const side = i % 2 ? 1 : -1;
  const t = Math.floor(i / 2) / 10;
  const a = Math.PI * (side > 0 ? 0.08 - t * 0.6 : -1.08 + t * 0.6);
  return { x: BASE[0] + Math.cos(a) * (152 + rnd(i, 6) * 22), y: BASE[1] - 18 + Math.sin(a) * 30 + (rnd(i, 7) - 0.5) * 8, r: 15 + rnd(i, 8) * 11 + (1 - t) * 8, z: Math.sin(a), fl: rnd(i, 9) > 0.4 ? 1 : 0, sq: 0.7 };
});

/** Billows per pixel: each a lit lump with a crisp edge, lit from the sun up and to the left, their bellies warmed by
 *  the glow below them. */
function puffPx(list: Puff[], warm: number): (x: number, y: number, o: Float32Array) => void {
  return (x, y, o) => {
    let best = -1;
    let bz = -1e9;
    let nx = 0;
    let ny = 0;
    let nz = 0;
    let edge = 0;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const dx = x - p.x;
      const dy = (y - p.y) / p.sq;
      if (Math.abs(dx) > p.r * 1.2 || Math.abs(dy) > p.r * 1.2) continue;
      const a = Math.atan2(dy, dx);
      const rr = p.r * (1 + 0.08 * Math.sin(a * 5 + i) + 0.05 * Math.sin(a * 9 + i * 2));
      const d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr) continue;
      const h = Math.sqrt(rr * rr - d2);
      const zz = p.z * 40 + h;
      if (zz > bz) {
        bz = zz;
        best = i;
        nx = dx / rr;
        ny = dy / rr;
        nz = h / rr;
        edge = rr - Math.sqrt(d2);
      }
    }
    if (best < 0) return;
    const p = list[best];
    const bmp = fbm(x * 0.16 + best, y * 0.16, 3) - 0.5;
    const n = norm([nx + bmp * 0.4, ny + bmp * 0.4, nz]);
    const l = n[0] * -0.55 + n[1] * -0.62 + n[2] * 0.56;
    const sun = sat((l + 0.05) / 0.22) * (0.45 + 0.55 * Math.max(0, l));
    const alb: RGB = p.fl ? [0.97, 0.94, 0.88] : [0.94, 0.95, 0.98];
    let c: RGB = [255 * alb[0] * (0.36 + 0.78 * sun), 255 * alb[1] * (0.4 + 0.74 * sun), 255 * alb[2] * (0.56 + 0.64 * sun)];
    // the shade side cool, the belly warmed by the burst's glow
    const gd = len2(x - JET[0], y - JET[1]);
    const g = warm * Math.exp(-gd / 70) * Math.max(0, ny + 0.3);
    c = add3(c, [255, 130, 40], g * 0.9);
    c = lerp3(c, hx('#7a8094'), 0.22 * sat(1 - edge * 0.45) * (1 - sun));
    put(o, c, sat(edge * 1.3) * (p.fl ? 0.97 : 0.95));
  };
}

/** The filling's jet: a column of molten tomato with ricotta in it shooting up from the tear and breaking into drops,
 *  the drops arcing out on to the neighbours. */
const JET_TOP = JET[1] - 84;
/** Where the drops land: on the neighbours' crowns and inner flanks, and the rack between. */
const LAND: [number, number][] = [
  CAM.proj([LEFT.c[0] + 0.35, LEFT.c[1] - 0.35, LEFT.h * 0.95]),
  CAM.proj([LEFT.c[0] + 0.6, LEFT.c[1] - 0.5, LEFT.h * 0.6]),
  CAM.proj([LEFT.c[0] + 0.05, LEFT.c[1] - 0.2, LEFT.h * 0.9]),
  CAM.proj([-1.55, -0.9, 0.02]),
  CAM.proj([RIGHT.c[0] - 0.35, RIGHT.c[1] - 0.35, RIGHT.h * 0.95]),
  CAM.proj([RIGHT.c[0] - 0.6, RIGHT.c[1] - 0.5, RIGHT.h * 0.6]),
  CAM.proj([RIGHT.c[0] - 0.05, RIGHT.c[1] - 0.2, RIGHT.h * 0.9]),
  CAM.proj([1.6, -0.85, 0.02]),
];
const DROPS = Array.from({ length: 18 }, (_, i) => {
  const land = LAND[i % LAND.length];
  const side = land[0] < JET[0] ? -1 : 1;
  return { side, land, s: 0.12 + rnd(i, 11) * 0.8, lift: 50 + rnd(i, 12) * 50, r: 3.6 + rnd(i, 13) * 4.6, ric: rnd(i, 14) > 0.72 };
});
/** A drop's place along its arc (s 0 at the jet's crown … 1 landing): a throw up and out, falling on to its mark. */
function dropAt(d: (typeof DROPS)[number], s: number): [number, number] {
  const x0 = JET[0] + 6 + d.side * 14;
  const y0 = JET_TOP + 10;
  const [x1, y1] = d.land;
  const cx = (x0 + x1) / 2 - d.side * 10;
  const cy = Math.min(y0, y1) - d.lift;
  const q = 1 - s;
  return [q * q * x0 + 2 * q * s * cx + s * s * x1, q * q * y0 + 2 * q * s * cy + s * s * y1];
}

/** A ball of the molten filling (card units): its middle, its radius, ricotta or tomato. */
interface Goo {
  x: number;
  y: number;
  r: number;
  ric: boolean;
}

/** The goo at the jet's length `k` (1 at rest) and the drops' progress `s` along their arcs (1 at rest): the geyser out
 *  of the tear, wide where it wells up, necking, its crown; the drops flying off it, each a bead with a tail. */
function gooBalls(k: number, s: number): Goo[] {
  const out: Goo[] = [];
  const top = JET[1] - (JET[1] - JET_TOP) * k;
  // welling up all along the tear
  for (let i = 0; i < 5; i++) {
    const u = -0.3 + (i / 4) * 0.6;
    const [x, y] = CAM.proj(worldAt(MID, u, tearLine(u), MID.h * 0.98));
    out.push({ x, y: y - 2, r: 5 + 4 * (1 - Math.abs(u) / 0.35), ric: false });
  }
  // the geyser: thick where it leaves the tear, wavering, thinning
  const N = 22;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    if (t > 0.62 && i % 2) continue;
    const y = JET[1] - t * (JET[1] - top);
    const x = JET[0] + 4 * Math.sin(t * 7 + 1) + t * 6;
    const r = (8 + 9 * (1 - t) ** 2) * (1 + 0.2 * Math.sin(t * 17 + 2) + 0.1 * Math.sin(t * 41)) * (t > 0.62 ? 0.85 : 1);
    out.push({ x: x + (rnd(i, 51) - 0.5) * 4, y, r, ric: false });
  }
  // its top breaking up: drops thrown up and out in a spray
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + (i / 8 - 0.5) * 1.9;
    const d = 14 + rnd(i, 52) * 26;
    out.push({ x: JET[0] + 6 + Math.cos(a) * d * 1.3, y: top + 4 + Math.sin(a) * d, r: 2.4 + rnd(i, 53) * 3.2, ric: rnd(i, 54) > 0.75 });
  }
  // ricotta: curds carried up in it, at its surface
  for (let i = 0; i < 10; i++) {
    const t = 0.06 + rnd(i, 21) * 0.9;
    const y = JET[1] + 4 - t * (JET[1] + 4 - top);
    const x = JET[0] + t * 5 + (rnd(i, 22) - 0.5) * 18;
    out.push({ x, y, r: 3 + rnd(i, 23) * 3, ric: true });
  }
  // the drops along their arcs, each a bead and two smaller behind it (its tail)
  for (const d of DROPS) {
    const sd = Math.min(0.97, d.s * s);
    for (let j = 0; j < 3; j++) {
      const [x, y] = dropAt(d, Math.max(0, sd - j * 0.022));
      out.push({ x, y, r: d.r * (1 - j * 0.3), ric: d.ric });
    }
  }
  return out;
}

const GOO_L: V3 = norm([-0.55, -0.62, 0.56]);
const GOO_H: V3 = norm([GOO_L[0], GOO_L[1], GOO_L[2] + 1]);
/** The goo per pixel: a metaball field, lit as a glossy liquid (the sun up and to the left, a sharp highlight), thin
 *  edges glowing through orange, its heart hot near the tear, and inked round its edge. */
function gooPx(balls: Goo[]): (x: number, y: number, o: Float32Array) => void {
  const T = 0.26;
  return (x, y, o) => {
    let F = 0;
    let gx = 0;
    let gy = 0;
    let Fr = 0;
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      const R = b.r * 1.64;
      const dx = x - b.x;
      const dy = y - b.y;
      if (Math.abs(dx) > R || Math.abs(dy) > R) continue;
      const q = (dx * dx + dy * dy) / (R * R);
      if (q >= 1) continue;
      const m = 1 - q;
      const wgt = m * m * m;
      const dw = (-6 * m * m) / (R * R);
      if (b.ric) Fr += wgt;
      F += wgt;
      gx += dw * dx;
      gy += dw * dy;
    }
    if (F < T - 0.05) return;
    const g = Math.sqrt(gx * gx + gy * gy) + 1e-6;
    const dist = (F - T) / g;
    const cover = sat(dist / 0.8 + 0.5);
    if (cover <= 0) return;
    const h = Math.sqrt(Math.max(1e-4, F - T));
    const K = 7;
    const n = norm([(gx / (2 * h)) * K, (gy / (2 * h)) * K, 1]);
    const ric = Fr > F * 0.55;
    const l = dot(n, GOO_L);
    const dif = 0.32 + 0.68 * sat((l + 0.05) / 0.25) * (0.4 + 0.6 * Math.max(0, l));
    const sp = Math.max(0, dot(n, GOO_H)) ** 70;
    let c: RGB;
    if (ric) c = mul3([250, 240, 222], dif);
    else {
      const thin = smooth(0.5, 0.0, h);
      c = mul3(lerp3([200, 40, 14], [255, 112, 40], thin * 0.8), dif);
      // its heart hot low in the jet, where it leaves the tear
      const hot = Math.exp(-len2(x - JET[0], (y - JET[1]) * 0.5) / 14);
      c = add3(c, [255, 140, 40], hot * 0.35);
      // a hot core down the thick of the jet
      c = lerp3(c, [255, 150, 60], smooth(0.55, 0.95, h) * 0.3 * dif);
    }
    c = add3(c, [255, 255, 250], sp * 1.4 + 0.25 * Math.max(0, dot(n, [0, -1, 0.2])) ** 6);
    // the ink round its edge (about 1.2 units)
    const ink = smooth(1.5, 0.9, dist);
    c = lerp3(c, hx(INK), ink);
    put(o, c, cover);
  };
}

/** Flour thrown out: fine pale specks flying outwards from the base. */
function flour(ctx: Ctx, k: number, a: number): void {
  for (let i = 0; i < 110; i++) {
    const ang = Math.PI + rnd(i, 41) * Math.PI;
    const r = (60 + rnd(i, 42) * 170) * k;
    const x = BASE[0] + Math.cos(ang) * r * 1.15;
    const y = BASE[1] - 26 + Math.sin(ang) * r * 0.32 - rnd(i, 43) * 20;
    ctx.fillStyle = rgba('#fff8ec', a * (0.5 + 0.5 * rnd(i, 44)));
    ctx.beginPath();
    ctx.arc(x, y, 1 + rnd(i, 45) * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The beat's spit of filling: each bead's throw (card units a second-ish) and size. */
const SPRAY = Array.from({ length: 14 }, (_, i) => {
  const side = i % 2 ? 1 : -1;
  return { vx: side * (60 + rnd(i, 71) * 170), vy: -(90 + rnd(i, 72) * 110), r: 2.5 + rnd(i, 73) * 3.5, ric: rnd(i, 74) > 0.7 };
});

/** A bead of filling (the beat's): inked, glossy. */
function bead(ctx: Ctx, x: number, y: number, r: number, ric: boolean, a: number): void {
  if (a <= 0.01) return;
  ctx.fillStyle = rgba(INK, a);
  ctx.beginPath();
  ctx.arc(x, y, r + 1.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rgba(ric ? '#f6ecdc' : '#d8340e', a);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.9 * a);
  ctx.beginPath();
  ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
}

/** A billow of steam (the beat's): a lit white crown, a cool shade, soft. */
function puff(ctx: Ctx, x: number, y: number, r: number, a: number): void {
  if (a <= 0.01) return;
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, rgba('#ffffff', a));
  g.addColorStop(0.6, rgba('#e8ecf4', a * 0.9));
  g.addColorStop(1, rgba('#a8b0c4', 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

// ——— the layers ———

const L = keyLight({ x: 150, y: -60, col: '#fff0d0', reach: 420, dark: '#120c10', fill: '#3a4664', hot: '#ffffff' });

const NB_BOX = (cz: Calzone): { x: number; y: number; w: number; h: number } => {
  const pts = [] as [number, number][];
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI + (i / 24) * Math.PI;
    for (const w of [-0.05, 0.5, 1.08]) {
      const k = w > 1 ? 0.7 : 1.04;
      pts.push(CAM.proj(worldAt(cz, Math.cos(a) * cz.R * k, Math.min(0.05, Math.sin(a)) * cz.R * k, w * cz.h)));
    }
  }
  const xs = pts.map((q) => q[0]);
  const ys = pts.map((q) => q[1]);
  const x = Math.floor(Math.min(...xs)) - 4;
  const y = Math.floor(Math.min(...ys)) - 4;
  return { x, y, w: Math.ceil(Math.max(...xs)) + 4 - x, h: Math.ceil(Math.max(...ys)) + 4 - y };
};
const LBOX = NB_BOX(LEFT);
const RBOX = NB_BOX(RIGHT);
const MBOX = NB_BOX(MID);
/** The front sprite (never moved): the middle one, its plume and its jet, over the neighbours. */
const FRONT_Y = Math.max(0, Math.floor(JET_TOP - 44));
const FRONT_BOX = { x: 120, y: FRONT_Y, w: 320, h: MBOX.y + MBOX.h - FRONT_Y };

function traced(ctx: Ctx, see: number, box: { x: number; y: number; w: number; h: number }): void {
  SEE = see;
  traceSolid(ctx, box, 2, sample, inkW, hex(INK), 40);
  SEE = 0;
}

export const CALZONEBOMB_CARD: CardSceneSpec = {
  id: 'calzonebomb',
  frame: 'window',
  motion: 'idle',
  focus: { x: 280, y: 150, r: 120 },
  budget: RARE_BUDGET,
  layers: [
    {
      id: 'room',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, roomPx);
        L.surround(ctx, 0.35);
        traced(ctx, 1, { x: 0, y: 140, w: W, h: H - 140 });
        pixels(ctx, { x: 0, y: 100, w: W, h: 150 }, puffPx(RING, 0.4), 2);
        pixels(ctx, { x: 120, y: 0, w: 320, h: JET[1] + 20 }, puffPx(COLUMN, 1), 2);
        flour(ctx, 1, 0.8);
      },
    },
    { id: 'left', motion: 'sprite', box: LBOX, draw: (ctx) => traced(ctx, 2, LBOX) },
    { id: 'right', motion: 'sprite', box: RBOX, draw: (ctx) => traced(ctx, 3, RBOX) },
    {
      id: 'front',
      motion: 'sprite',
      box: FRONT_BOX,
      draw: (ctx) => {
        traced(ctx, 4, MBOX);
        // the glow on the tear's lips, the filling's jet and its drops
        glowFast(ctx, JET[0], JET[1], 60, '#ff9a40', 0.45);
        pixels(ctx, FRONT_BOX, gooPx(gooBalls(1, 1)), 2);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.08, cool: 0.12, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.32, 0.5),
};

const TAU = Math.PI * 2;

/** The ambient (all loop, under the beat; procedural: the card is at its budget): the column's steam peeling off its
 *  edges in wisps that curl out and up over the dark room; steam curling up off the two neighbours' hot crowns (riding
 *  their jolt); the split's molten heart glowing and dimming as it bubbles; and flour dust sinking through the noon
 *  light in front of the casement. */
function calzoneAmbient(k: CardLive) {
  const lf = k.sprite('left');
  const rt = k.sprite('right');
  // wisps peeling off the column: each from a billow on the plume's outer edge, curling out to its side and up
  const plume = COLUMN.slice(9);
  const NW = k.calm ? 6 : 14;
  const wisps = Array.from({ length: NW }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    // (the billows furthest out on this side, from low to high up the plume)
    const pool = plume.filter((q) => (q.x - JET[0]) * side > 0).sort((a, b) => b.y - a.y);
    const q = pool[Math.floor(((i >> 1) / Math.ceil(NW / 2)) * pool.length)];
    return { x: q.x + side * q.r * 1.1, y: q.y, side, out: 34 + rnd(i, 81) * 34, up: 18 + rnd(i, 82) * 26, r: 6 + rnd(i, 83) * 5, ph: rnd(i, 84) };
  });
  // the neighbours' crowns, where their steam rises from (on the card, at rest)
  const crowns = [
    { s: lf, at: CAM.proj(worldAt(LEFT, 0.1, -0.35, LEFT.h * 1.02)) },
    { s: rt, at: CAM.proj(worldAt(RIGHT, -0.1, -0.35, RIGHT.h * 1.02)) },
  ];
  const curls = crowns.flatMap((c, i) => [0, 1].map((j) => ({ c, dx: (j - 0.5) * 18 + (rnd(i * 2 + j, 85) - 0.5) * 6, ph: rnd(i * 2 + j, 86), lean: (i ? 1 : -1) * (4 + rnd(i * 2 + j, 87) * 6) })));
  const dust = ambientMotes({
    box: { x: REV_L + 10, y: 0, w: REV_R - REV_L - 20, h: 150 },
    n: 40,
    down: true,
    cross: 1,
    size: [0.8, 1.5],
    col: '#fff4e0',
    a: 0.55,
    // (brightest in the sun's side, up and to the left; gone before the calzones' crowns, which are in front of it)
    lit: (x, y) => (0.45 + 0.55 * sat(1 - x / 560) * sat(1 - y / 200)) * sat((116 - y) / 14),
    calm: k.calm,
  });
  return {
    draw(ctx: Ctx, p: number) {
      dust.draw?.(ctx, p, -1);
      // the split's heart bubbling: its glow swelling and dimming
      const b = 0.5 + 0.35 * Math.sin(TAU * 3 * p) + 0.15 * Math.sin(TAU * 7 * p + 1);
      glowFast(ctx, JET[0], JET[1], 34 + 10 * b, '#ff8a30', 0.2 + 0.2 * b);
      // wisps off the column
      // (each a short trail of soft puffs, thinning back towards the column it tore from)
      for (const w of wisps) {
        for (let j = 0; j < 5; j++) {
          const f = (p + w.ph - j * 0.04 + 1) % 1;
          const a = Math.sin(Math.PI * f) ** 1.4 * 0.42 * (1 - j * 0.15);
          if (a < 0.01) continue;
          const x = w.x + w.side * w.out * f + Math.sin(TAU * (f + w.ph) * 2) * 3;
          const y = w.y - w.up * f - 6 * Math.sin(Math.PI * f);
          puff(ctx, x, y, w.r * (0.7 + 0.9 * f) * (1 - j * 0.12), a);
        }
      }
      // steam curling up off the neighbours' crowns: a stream of little puffs, swaying as it rises
      for (const q of curls) {
        const [x0, y0] = q.c.at;
        for (let i = 0; i < 14; i++) {
          const f = (p * 2 + q.ph + i / 14) % 1;
          const a = sat(f / 0.08) * (1 - f) ** 1.3 * 0.24;
          if (a < 0.01) continue;
          const x = x0 + q.c.s.x + q.dx + q.lean * f + Math.sin(f * 6 + TAU * q.ph) * 4 * f;
          const y = y0 + q.c.s.y + 6 - f * 50;
          puff(ctx, x, y, 3.5 + f * 8, a);
        }
      }
    },
  };
}

registerCardScene(
  CALZONEBOMB_CARD,
  rareLive({
    loop: 5,
    at: 2.0,
    dur: 1.8,
    sprites: { left: 1, right: 1 },
    ambient: calzoneAmbient,
    setup(k) {
      const lf = k.sprite('left');
      const rt = k.sprite('right');
      lf.pivot = [LBOX.x + LBOX.w * 0.3, LBOX.y + LBOX.h * 0.85];
      rt.pivot = [RBOX.x + RBOX.w * 0.7, RBOX.y + RBOX.h * 0.85];
      return {
        beat(u) {
          // the neighbours jolt outwards as the burst hits them, and settle
          const j = spring(sat((u - 0.18) / 0.82), 3, 0.05);
          lf.x = -18 * j;
          lf.y = -8 * Math.max(0, j);
          lf.rotation = -0.1 * j;
          rt.x = 18 * j;
          rt.y = -8 * Math.max(0, j);
          rt.rotation = 0.1 * j;
        },
        draw(ctx, u) {
          // the tear's crack glows up first, then the jet and the steam flare, a fresh ring rolls out
          const g = bump(u, 0.22);
          glowFast(ctx, JET[0], JET[1], 40 + 60 * g, '#ff7a20', 0.42 * g);
          glowFast(ctx, JET[0], JET[1] - 4, 16 + 14 * g, '#fff0b0', 0.45 * g);
          // the flare: a fresh gout of steam up out of the tear and a spit of filling thrown both ways
          const v = sat((u - 0.16) / 0.84);
          if (v > 0) {
            const a = rise(v, 0.1) * (1 - v) ** 1.3;
            for (let i = 0; i < 9; i++) {
              const t = v * (0.6 + 0.4 * rnd(i, 61));
              const x = JET[0] + (rnd(i, 62) - 0.5) * 50 * (0.3 + t) + t * 20;
              const y = JET[1] - 20 - t * 150 * (0.6 + 0.4 * rnd(i, 63));
              puff(ctx, x, y, (12 + 16 * t) * (0.7 + 0.5 * rnd(i, 64)), a * 0.95);
            }
            for (const sp of SPRAY) {
              const x = JET[0] + sp.vx * v;
              const y = JET[1] - 20 + sp.vy * v + 260 * v * v;
              bead(ctx, x, y, sp.r * (1 - 0.3 * v), sp.ric, a);
            }
          }
          // a fresh ring of steam and flour rolling out along the rack
          const r = sat((u - 0.2) / 0.8);
          if (r > 0) {
            const a = rise(r, 0.1) * (1 - r) ** 1.4;
            for (let i = 0; i < 14; i++) {
              const side = i % 2 ? 1 : -1;
              const ang = Math.PI * (side > 0 ? -0.1 - (i >> 1) * 0.1 : -0.9 + (i >> 1) * 0.1);
              const rr = 150 + 120 * r;
              puff(ctx, BASE[0] + Math.cos(ang) * rr, BASE[1] - 8 + Math.sin(ang) * (10 + 14 * r), 10 + 8 * r, a * 0.85);
            }
            flour(ctx, 0.7 + 0.7 * r, a);
          }
          // the blast reaching the neighbours: a hot flush on their inner flanks as it hits
          const hit = bump(sat((u - 0.18) / 0.6), 0.25);
          if (hit > 0.01) {
            glowFast(ctx, LAND[1][0] + 6, LAND[1][1], 46, '#ff9a40', 0.45 * hit);
            glowFast(ctx, LAND[5][0] - 6, LAND[5][1], 46, '#ff9a40', 0.45 * hit);
          }
        },
      };
    },
  }),
);
