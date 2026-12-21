// Fresh From the Oven's card (Common: a still; painted to Tron's note (2026-12-21): "just have two slices of a pizza on
// a peel coming out fresh from an oven"). The card heals every pizza two slices at once, so the picture is that: two
// hot slices on a wooden peel sliding out of a brick pizza oven's mouth, steam curling off them. No foot.
//
// Lit with the kit's lighting pass (keyLight): two lights, the kitchen's lamp up and to the left in front (the key: it
// lights the slices' tops, so they are the brightest read, with a hot glint on the melted cheese) and the fire inside
// the oven behind them (an orange back light through the mouth: hot rims on the crusts and the peel's edges, a pool on
// the stone landing in front of the mouth, the arch's inner bricks glowing). The fire itself is kept small and low at
// the back of the oven, so the mouth glows deep orange and never outshines the slices (batch 4's lesson).
//
// Far to near, traced pixel by pixel with march.ts as solids, every edge inked: the oven's brick face with its arched
// mouth (a ring of voussoirs round it; inside, the dome's glow and the fire at the back); the stone landing under the
// mouth; the peel (an ash blade with its grain, its far end still inside the mouth, its handle off the lower left);
// two slices on it side by side, tips towards the oven and their crusts towards us (blistered cheese, pepperoni each its own part, a puffed crust, the
// slices' shadows on the blade). Then crisp shaped steam ribbons off them.
//
// Scale: the two slices together about half the card's width, in the middle of the clear band.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, smooth } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

/** The colours the shading asks for, parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

const W = 560;
const H = 300;
const INK = '#08060a';

// ——— the camera (world units: z up, y away from us; the peel's middle near the origin) ———

const CAM = camera({ cx: 280, cy: 164, k: 760, pitch: (30 * Math.PI) / 180, dist: 9 });

// ——— the oven ———

/** The oven's brick face: the plane y = WALL_Y, its mouth an arch: straight sides from the hearth (z 0) up to SPRING,
 *  then a half-round of radius MOUTH. */
const WALL_Y = 0.75;
const MOUTH = 1.7;
const SPRING = 0.35;
/** How far the arch's opening is inside (positive) at (x, z) on the wall's plane. */
function mouthIn(x: number, z: number): number {
  if (z < 0) return z;
  if (z < SPRING) return MOUTH - Math.abs(x);
  return MOUTH - len2(x, z - SPRING);
}
/** The oven's inside: a dome of radius DOME round (0, DOME_Y, 0), the hearth its floor. */
const DOME_Y = 2.6;
const DOME = 2.3;
function ovenD(p: V3): number {
  // the brick face: a slab half a unit deep, the mouth cut through it
  const wall = Math.max(WALL_Y - p[1], p[1] - WALL_Y - 0.5, p[2] - 4.2, mouthIn(p[0], p[2]));
  // the inside, seen through the mouth: the dome's inner shell behind the face, and the hearth under it
  const shell = Math.max(WALL_Y + 0.3 - p[1], DOME - len3(p[0], p[1] - DOME_Y, p[2]));
  const hearth = Math.max(p[2], WALL_Y - p[1]);
  return Math.min(wall, shell, hearth);
}
/** The stone landing in front of the mouth: a slab with its top at the hearth's level. */
function ledgeD(p: V3): number {
  const dx = Math.abs(p[0]) - 3.6;
  const dy = Math.abs(p[1] - (WALL_Y - 0.8)) - 0.8;
  const dz = Math.abs(p[2] + 0.2) - 0.2;
  return Math.min(Math.max(dx, dy, dz), 0) + len3(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) - 0.02;
}

// ——— the peel ———

const PEEL_Z = 0.07;
/** The blade: a paddle in the plane, its far edge inside the mouth, its near edge rounded; half-width, its y span. */
const BLADE_HW = 1.75;
const BLADE_Y0 = -2.0;
const BLADE_Y1 = 1.05;
const BLADE_T = 0.035;
/** The blade's outline in the plane as a distance (negative inside): a rectangle with rounded near corners, tapering
 *  into the neck at the near middle. */
function blade2(x: number, y: number): number {
  const cy = (BLADE_Y0 + BLADE_Y1) / 2;
  const hy = (BLADE_Y1 - BLADE_Y0) / 2;
  const rr = 0.45;
  const qx = Math.abs(x) - (BLADE_HW - rr);
  const qy = Math.abs(y - cy) - (hy - rr);
  const box = Math.min(Math.max(qx, qy), 0) + len2(Math.max(qx, 0), Math.max(qy, 0)) - rr;
  // the neck: a tapered strip from the near edge towards the handle
  const t = clamp01((BLADE_Y0 + 0.1 - y) / 0.6);
  const neck = Math.max(Math.abs(x + 0.4 * t) - (0.36 - 0.24 * t), y - (BLADE_Y0 + 0.2), BLADE_Y0 - 0.55 - y);
  return Math.min(box, neck);
}
function bladeD(p: V3): number {
  const d2 = blade2(p[0], p[1]);
  // thinner towards its edges (a bevelled board)
  const th = BLADE_T * (0.55 + 0.45 * smooth(0, -0.25, d2));
  const dz = Math.abs(p[2] - (PEEL_Z - BLADE_T)) - th;
  return Math.min(Math.max(d2, dz), 0) + len2(Math.max(d2, 0), Math.max(dz, 0));
}
/** The handle: a round pole off the neck towards the lower left, out of the frame. */
const H0: V3 = [-0.36, BLADE_Y0 - 0.5, PEEL_Z - BLADE_T];
const H1: V3 = [-4.6, -4.0, PEEL_Z + 0.3];
function handleD(p: V3): number {
  const bx = H1[0] - H0[0];
  const by = H1[1] - H0[1];
  const bz = H1[2] - H0[2];
  const px = p[0] - H0[0];
  const py = p[1] - H0[1];
  const pz = p[2] - H0[2];
  const t = clamp01((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  return len3(px - bx * t, py - by * t, pz - bz * t) - 0.085;
}

// ——— the slices ———

interface Slice {
  /** Its tip (the pizza's middle), the way from its tip to its crust (in the plane), its length and half-angle. */
  tip: [number, number];
  ux: number;
  uy: number;
  len: number;
  half: number;
  seed: number;
}
const SLICE_Z = PEEL_Z;
const SLICE_T = 0.12;
function mkSlice(tx: number, ty: number, ang: number, seed: number): Slice {
  return { tip: [tx, ty], ux: Math.cos(ang), uy: Math.sin(ang), len: 1.85, half: (Math.PI / 8) * 1.04, seed };
}
/** Two slices side by side, tips towards the oven and their puffed crusts towards us, turned a little apart. */
const SLICES: Slice[] = [mkSlice(-0.74, 0.12, -Math.PI / 2 - 0.08, 1), mkSlice(0.78, 0.1, -Math.PI / 2 + 0.07, 2)];
/** A point in a slice's frame: a along it from the tip, b across. */
function sliceLocal(s: Slice, x: number, y: number): [number, number] {
  const qx = x - s.tip[0];
  const qy = y - s.tip[1];
  return [qx * s.ux + qy * s.uy, -qx * s.uy + qy * s.ux];
}
function oneSliceD(s: Slice, p: V3): number {
  const [a, b] = sliceLocal(s, p[0], p[1]);
  const r = len2(a, b);
  const ang = Math.atan2(b, a);
  // its wedge: between the two cut edges, out to the crust's arc
  const side = (Math.abs(ang) - s.half) * Math.max(0.2, r);
  const w = Math.max(side, r - s.len, -a + 0.03);
  // the cheese layer, its top a little domed and wavy (melted), its tip sagging a touch onto the blade
  const top = SLICE_Z + SLICE_T + 0.02 * Math.sin(a * 9 + s.seed) * Math.sin(b * 11) - 0.03 * smooth(0.5, 0, a);
  const slab = Math.max(w, p[2] - top, SLICE_Z - p[2]);
  // the crust: a puffed rim along its arc
  const cr = len2((r - (s.len - 0.17)) * 0.9, p[2] - (SLICE_Z + 0.15)) - 0.17;
  const crust = Math.max(cr, side + 0.01);
  return Math.min(slab, crust) * 0.85;
}
function slicesD(p: V3): number {
  return Math.min(oneSliceD(SLICES[0], p), oneSliceD(SLICES[1], p));
}
/** Pepperoni on each slice: [a, b, r] in its frame. */
const PEPS: [number, number, number][][] = [
  [
    [0.55, 0.02, 0.15],
    [1.12, -0.28, 0.18],
    [1.28, 0.33, 0.17],
  ],
  [
    [0.62, -0.04, 0.16],
    [1.18, 0.3, 0.18],
    [1.32, -0.33, 0.16],
  ],
];

// ——— culling: only test what the pixel can see ———

function sdf(p: V3): number {
  let m = Math.min(ovenD(p), ledgeD(p), bladeD(p), handleD(p));
  if (p[2] < 0.5 && p[1] < 0.6) m = Math.min(m, slicesD(p));
  return m;
}

/** Part ids: 1 the brick face, 2 the inside (hearth and dome), 3 the landing, 4 the blade, 5 the handle, 6 a slice's
 *  cheese, 7 its crust and edges, 10… the pepperoni. */
function partAt(p: V3, n: V3): number {
  const ds = p[2] < 0.5 && p[1] < 0.6 ? slicesD(p) : 9;
  const db = bladeD(p);
  const dh = handleD(p);
  const dl = ledgeD(p);
  const dov = ovenD(p);
  const m = Math.min(ds, db, dh, dl, dov);
  if (m === ds) {
    const i = oneSliceD(SLICES[0], p) <= oneSliceD(SLICES[1], p) ? 0 : 1;
    const s = SLICES[i];
    const [a, b] = sliceLocal(s, p[0], p[1]);
    if (n[2] > 0.55 && len2(a, b) < s.len - 0.2) {
      for (let k = 0; k < PEPS[i].length; k++) {
        const [pa, pb, pr] = PEPS[i][k];
        if (len2(a - pa, b - pb) < pr) return 10 + i * 3 + k;
      }
      return 6;
    }
    return 7;
  }
  if (m === db) return 4;
  if (m === dh) return 5;
  if (m === dl) return 3;
  return p[1] > WALL_Y + 0.45 ? 2 : 1;
}

// ——— the lights ———

/** The kitchen lamp: up and to the left, in front. */
const LAMP: V3 = [-3.2, -4.6, 5.2];
/** The fire, low at the back of the oven on the left. */
const FIRE: V3 = [-0.7, DOME_Y + 0.9, 0.35];
/** The flames at the fire: [x, height, half-width at the foot, phase]. */
const FLAMES: [number, number, number, number][] = [
  [-1.3, 1.0, 0.42, 0],
  [-0.75, 1.4, 0.52, 1.7],
  [-0.15, 1.1, 0.46, 3.1],
  [0.45, 0.8, 0.36, 4.4],
];

function lampAt(p: V3, n: V3): [number, V3] {
  const l: V3 = [LAMP[0] - p[0], LAMP[1] - p[1], LAMP[2] - p[2]];
  const d2 = l[0] * l[0] + l[1] * l[1] + l[2] * l[2];
  const ld = norm(l);
  return [Math.max(0, dot(n, ld)) * (70 / (1 + d2)), ld];
}
/** The oven's glow at p facing n: from the fire, only where the line to it passes through the mouth (or inside). */
function ovenAt(p: V3, n: V3): number {
  const l: V3 = [FIRE[0] - p[0], FIRE[1] - p[1], FIRE[2] - p[2]];
  const d2 = l[0] * l[0] + l[1] * l[1] + l[2] * l[2];
  const ld = norm(l);
  let through = 1;
  if (p[1] < WALL_Y) {
    const t = (WALL_Y - p[1]) / l[1];
    through = smooth(-0.05, 0.25, mouthIn(p[0] + l[0] * t, p[2] + l[2] * t));
  }
  return through * Math.max(0, dot(n, ld) + 0.1) * (9 / (0.6 + d2));
}
const OVEN_COL: RGB = hx('#ff7a1c');

/** Whether the slices stand between p and the lamp (their shadows on the blade). */
function shadowed(p: V3, n: V3, ld: V3): number {
  const o = addV(p, n, 0.015);
  return march(slicesD, o, ld, 0.015, 3, 0.003, 40) > 0 ? 1 : 0;
}

// ——— shading ———

/** Baked mozzarella at (u, v): melted cream-gold, orange grease in the low spots, a few big browned blisters. */
function cheeseAlb(u: number, v: number, seed: number): RGB {
  const g = fbm(u * 2.8 + seed * 3, v * 2.8, 3);
  let alb = lerp3(hx('#eeb444'), hx('#fbdc88'), smooth(0.3, 0.7, g));
  alb = lerp3(alb, hx('#e87a1c'), 0.6 * smooth(0.58, 0.78, fbm(u * 1.9, v * 1.9 + seed, 2)));
  const S = 0.3;
  const cu = Math.floor(u / S);
  const cv = Math.floor(v / S);
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const gu = cu + i;
      const gv = cv + j;
      if (hash(gu + seed * 31, gv) < 0.55) continue;
      const bu = (gu + 0.2 + 0.6 * hash(gu, gv + 7)) * S;
      const bv = (gv + 0.2 + 0.6 * hash(gu + 3, gv)) * S;
      const br = S * (0.18 + 0.14 * hash(gu + 5, gv + 5));
      const e = len2(u - bu, v - bv) / br;
      if (e < 1) alb = lerp3(hx('#d08a38'), hx('#7a3c12'), smooth(0.35, 1, e));
    }
  }
  return alb;
}

function shadeCheese(p: V3, n: V3, d: V3, i: number): RGB {
  const s = SLICES[i];
  const [a, b] = sliceLocal(s, p[0], p[1]);
  const [k, ld] = lampAt(p, n);
  const sh = shadowed(p, n, ld);
  let alb = cheeseAlb(a, b, s.seed);
  // the pepperoni's grease and the sauce pooling round each one, orange-red
  for (const [pa, pb, pr] of PEPS[i]) {
    const e = len2(a - pa, b - pb) / pr;
    alb = lerp3(alb, hx('#d8501c'), 0.7 * smooth(1.45, 1.05, e));
  }
  let c = mul3(alb, 0.16 + 0.95 * Math.min(1.25, k) * (1 - 0.6 * sh));
  // the oven's orange from behind on the crust side, a warm fill from the room
  const nv = Math.max(0, -dot(n, d));
  c = add3(c, OVEN_COL, ovenAt(p, n) * (0.6 + 1.2 * (1 - nv) ** 2));
  c = add3(c, hx('#3a2418'), 0.2);
  // the melted cheese's gloss: a broad sheen and a hot glint from the lamp
  const r = reflect(d, n);
  const sp = dot(r, ld);
  c = add3(c, hx('#fff0c8'), (1 - sh) * (0.3 * smooth(0.7, 0.93, sp) + 1.2 * smooth(0.94, 0.98, sp)));
  return c;
}

function shadePep(p: V3, n: V3, d: V3, i: number, k0: number): RGB {
  const s = SLICES[i];
  const [a, b] = sliceLocal(s, p[0], p[1]);
  const [pa, pb, pr] = PEPS[i][k0];
  const e = len2(a - pa, b - pb) / pr;
  let alb = lerp3(hx('#d0361e'), hx('#7a140c'), smooth(0.55, 1, e));
  // cupped: its curled rim darker and crisper, a lighter ring inside it, a little charred at the edge
  alb = add3(alb, hx('#f06a38'), 0.35 * smooth(0.6, 0.8, e) * smooth(0.95, 0.85, e));
  alb = mul3(alb, 0.85 + 0.3 * fbm(a * 14 + i, b * 14, 2));
  const [k, ld] = lampAt(p, n);
  let c = mul3(alb, 0.2 + 1.0 * Math.min(1.25, k));
  c = add3(c, mul3(OVEN_COL, 0.4), ovenAt(p, n));
  // grease glints catching the lamp
  const r = reflect(d, n);
  c = add3(c, hx('#fff4d8'), 0.9 * smooth(0.93, 0.985, dot(r, ld)) * smooth(0.9, 0.5, e));
  return c;
}

function shadeCrust(p: V3, n: V3, d: V3, i: number): RGB {
  const s = SLICES[i];
  const [sa, sb] = sliceLocal(s, p[0], p[1]);
  const nv = Math.max(0, n[2]);
  const g = fbm(p[0] * 6, p[1] * 6 + p[2] * 6, 3);
  // a puffed, golden, baked crust: gold on its crown, a deeper bake towards its foot, a few char spots
  let alb = lerp3(hx('#c8782e'), hx('#f0bc68'), g);
  alb = lerp3(alb, hx('#f6c878'), smooth(0.5, 0.95, nv) * 0.5);
  const ch = fbm(p[0] * 11, p[1] * 11 + p[2] * 5, 2);
  if (ch > 0.76) alb = lerp3(alb, hx('#4a2410'), smooth(0.76, 0.8, ch));
  // a cut side (away from the crust): its layers, molten cheese over a red sauce line over the pale crumb
  if (len2(sa, sb) < s.len - 0.32) {
    const h = (p[2] - SLICE_Z) / SLICE_T;
    alb = h > 0.62 ? hx('#f4c058') : h > 0.42 ? hx('#c0301a') : lerp3(hx('#d8a868'), hx('#f0d4a0'), fbm(p[0] * 20, p[2] * 30, 2));
  }
  const [k, ld] = lampAt(p, n);
  let c = mul3(alb, 0.18 + 1.0 * Math.min(1.25, k));
  // the lamp's glint on the crust's crown; the oven's back light, a hot orange rim on what faces it
  c = add3(c, hx('#fff0d0'), 0.45 * smooth(0.9, 0.98, dot(reflect(d, n), ld)));
  c = add3(c, OVEN_COL, 1.6 * ovenAt(p, n));
  return c;
}

function shadeBlade(p: V3, n: V3, d: V3, handle: boolean): RGB {
  // ash: pale honey with a long grain running along the blade (the handle's along its own length)
  const gu = handle ? len2(p[0] - H0[0], p[1] - H0[1]) : p[1];
  const gv = handle ? p[2] * 30 : p[0];
  const grain = fbm(gv * 4 + 0.6 * fbm(gu * 1.2, gv * 2, 2), gu * 0.5, 3);
  let alb = lerp3(hx('#7a4c24'), hx('#c08a50'), smooth(0.3, 0.7, grain));
  alb = mul3(alb, 0.88 + 0.2 * Math.abs(Math.sin(gv * 26 + 3 * fbm(gu * 2, gv * 3, 2))));
  // scorched where it goes in and out of the oven: its far edge darker
  alb = lerp3(alb, hx('#3a1e0c'), smooth(0.3, 1.0, p[1]) * 0.75);
  const [k, ld] = lampAt(p, n);
  const sh = handle ? 0 : shadowed(p, n, ld);
  // the slices sit on it: a dark contact round each
  if (!handle) alb = mul3(alb, 0.45 + 0.55 * smooth(0.0, 0.14, slicesD(p)));
  let c = mul3(alb, 0.18 + 0.95 * Math.min(1.25, k) * (1 - 0.65 * sh));
  c = add3(c, OVEN_COL, 0.8 * ovenAt(p, n));
  if (!handle) {
    // the blade nearest the mouth takes the fire's orange; its front half falls off into the room's dark
    c = add3(c, mul3(OVEN_COL, 0.5), 0.6 * smooth(-0.9, 0.7, p[1]));
    c = mul3(c, 0.72 + 0.28 * smooth(-2.0, -0.6, p[1]));
  }
  const r = reflect(d, n);
  c = add3(c, hx('#ffe8c0'), 0.18 * smooth(0.85, 0.97, dot(r, ld)) * (1 - sh));
  return c;
}

function shadeLedge(p: V3, n: V3): RGB {
  // worn stone flags, dusted with flour, the mouth's glow pooled on them
  const flag = Math.floor((p[0] + 10) / 0.9);
  const seam = Math.abs(((p[0] + 10) % 0.9) - 0.45) > 0.43;
  const g = fbm(p[0] * 3, p[1] * 3, 3);
  let alb = lerp3(hx('#4a3a34'), hx('#7a665a'), g);
  alb = mul3(alb, 0.85 + 0.3 * hash(flag, 3));
  alb = lerp3(alb, hx('#c8b8a0'), 0.35 * smooth(0.65, 0.8, fbm(p[0] * 7 + 2, p[1] * 7, 2)));
  if (seam && n[2] > 0.5) alb = mul3(alb, 0.4);
  const [k, ld] = lampAt(p, n);
  // the peel's shadow on the landing (from the lamp)
  const o = addV(p, n, 0.02);
  const shp = march((q) => Math.min(bladeD(q), slicesD(q), handleD(q)), o, ld, 0.02, 4, 0.004, 40) > 0 ? 1 : 0;
  let c = mul3(alb, 0.12 + 0.8 * Math.min(1.2, k) * (1 - 0.7 * shp));
  c = add3(c, OVEN_COL, 1.3 * ovenAt(p, n));
  return c;
}

function shadeBrick(p: V3, n: V3): RGB {
  const x = p[0];
  const z = p[2];
  const mi = mouthIn(x, z);
  let c: RGB;
  if (n[1] < -0.5 && mi < -0.05) {
    // the face: running bond, and a ring of voussoirs round the arch
    const ring = -mi;
    if (ring < 0.42 && z > SPRING - 0.05) {
      const ang = Math.atan2(z - SPRING, x);
      const seg = Math.floor(ang / (Math.PI / 15));
      const f = (ang / (Math.PI / 15)) % 1;
      const mortar = f < 0.07 || ring > 0.39;
      const tone = 0.75 + 0.4 * hash(seg, 11);
      c = mortar ? hx('#1a1210') : mul3(lerp3(hx('#8a3a22'), hx('#b4552e'), fbm(x * 5, z * 5, 2)), tone);
    } else {
      const BH = 0.2;
      const BW = 0.5;
      const row = Math.floor(z / BH);
      const off = row % 2 ? BW / 2 : 0;
      const bx = (((x + off) % BW) + BW) % BW;
      const bz = ((z % BH) + BH) % BH;
      const mortar = bx < 0.03 || bz < 0.03;
      const tone = 0.7 + 0.45 * hash(Math.floor((x + off) / BW), row);
      c = mortar ? hx('#1a1210') : mul3(lerp3(hx('#6a2c1a'), hx('#9a4a2a'), fbm(x * 4, z * 4, 2)), tone);
      // each brick's top edge catching the light
      if (!mortar) c = mul3(c, 1 + 0.3 * smooth(BH - 0.05, BH - 0.01, bz));
    }
  } else {
    // the arch's inner faces (the soffit and jambs), turned towards the fire: they glow
    c = mul3(lerp3(hx('#7a3420'), hx('#a8502c'), fbm(x * 6, p[1] * 6 + z * 6, 2)), 0.9);
  }
  const [k] = lampAt(p, n);
  let out = mul3(c, 0.14 + 0.75 * Math.min(1.2, k));
  out = add3(out, OVEN_COL, 1.6 * ovenAt(p, n));
  // the glow spilling out of the mouth onto the face round it
  const near = smooth(0.9, 0, -mi) * smooth(-0.6, 0.2, z);
  out = add3(out, mul3(c, 1), 0.9 * near);
  return out;
}

function shadeInside(p: V3, n: V3): RGB {
  // the hearth and the dome, lit by the fire: deep orange-red, brighter near the fire, embers on the floor; the fire
  // itself a small bed of flames low on the left at the back
  const dF = len3(p[0] - FIRE[0], (p[1] - FIRE[1]) * 0.7, (p[2] - FIRE[2]) * 0.8);
  let c = lerp3(hx('#2a0a04'), hx('#a8341a'), Math.exp(-dF * 0.6));
  if (n[2] > 0.7) {
    // the hearth: dark near the mouth, glowing hotter towards the fire's bed at the back, embers on it
    c = lerp3(mul3(c, 0.6), hx('#e0581c'), smooth(2.4, 4.6, p[1]) * 0.85);
    const e = fbm(p[0] * 4, p[1] * 4, 2);
    c = lerp3(c, hx('#ff9a30'), smooth(0.78, 0.82, e) * Math.exp(-dF * 0.5));
  }
  // the flames: a few tongues rising from the fire's bed, seen against the dome, each a crisp teardrop (orange, a
  // gold heart, a small white-hot core at its foot)
  if (p[1] > DOME_Y + 0.8 && p[2] > 0.005 && n[2] < 0.7) {
    for (const [fx0, fh, fw, ph] of FLAMES) {
      const fz = p[2] / fh;
      if (fz < 0 || fz > 1) continue;
      const sway = 0.12 * Math.sin(fz * 4 + ph) * fz;
      const half = fw * Math.sqrt(Math.max(0, 1 - fz)) * Math.min(1, fz * 5 + 0.3);
      const e = Math.abs(p[0] - fx0 - sway) / Math.max(0.001, half);
      if (e < 1) {
        const heat = (1 - e) * (1 - fz);
        c = lerp3(hx('#c8401a'), hx('#f8962a'), smooth(0.1, 0.5, heat));
        if (heat > 0.66) c = [330, 260, 140];
      }
    }
  }
  return c;
}

function shade(id: number, p: V3, n: V3, d: V3): Sample {
  if (id === 1) return { id, c: shadeBrick(p, n) };
  if (id === 2) return { id, c: shadeInside(p, n) };
  if (id === 3) return { id, c: shadeLedge(p, n) };
  if (id === 4 || id === 5) return { id, c: shadeBlade(p, n, d, id === 5) };
  if (id === 6 || id === 7) {
    const i = oneSliceD(SLICES[0], p) <= oneSliceD(SLICES[1], p) ? 0 : 1;
    return { id: id + i * 20, c: id === 6 ? shadeCheese(p, n, d, i) : shadeCrust(p, n, d, i) };
  }
  const k = id - 10;
  return { id, c: shadePep(p, n, d, Math.floor(k / 3), k % 3) };
}

function inkW(a: number, b: number): number {
  if (!a || !b) return 3.0;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  // the inside of the oven has no lines of its own; the brick face's edge to it is the mouth's line
  if (lo === 1 && hi === 2) return 2.4;
  if (lo === 2 || hi === 2) return 0;
  // the two slices' cheese and crust: a line where they meet, finer
  if ((lo === 6 && hi === 7) || (lo === 26 && hi === 27)) return 1.6;
  if (hi >= 10 && hi < 20) return 1.4;
  return 2.2;
}

function paintSolids(ctx: Ctx): void {
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    const d = CAM.ray(x, y);
    const t = march(sdf, eye, d, 4, 22, 0.0015, 160);
    if (t < 0) return null;
    const p = addV(eye, d, t);
    const n = normalAt(sdf, p, 0.0015);
    return shade(partAt(p, n), p, n, d);
  };
  traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 90);
}

// ——— steam ———

/** Crisp shaped steam ribbons off each slice: S-curved, tapering, cream-white with a soft warm side. */
function steam(ctx: Ctx): void {
  const wisps: [number, number, number, number][] = [
    // foot x, foot y (the card), height, phase
    [228, 150, 86, 0],
    [262, 140, 70, 1.8],
    [326, 142, 92, 3.1],
    [358, 152, 64, 4.4],
  ];
  ctx.save();
  for (const [x0, y0, h, ph] of wisps) {
    const N = 24;
    const left: [number, number][] = [];
    const right: [number, number][] = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const y = y0 - t * h;
      const x = x0 + 9 * Math.sin(t * 5.2 + ph) * (0.3 + t);
      const w = 6.4 * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 - 0.5 * t) + 0.3;
      const dx = 9 * 5.2 * Math.cos(t * 5.2 + ph) * (0.3 + t) / h + (9 * Math.sin(t * 5.2 + ph)) / h;
      const l = Math.hypot(1, dx);
      left.push([x - w / l, y - (w * dx) / l]);
      right.push([x + w / l, y + (w * dx) / l]);
    }
    ctx.beginPath();
    left.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, y0, 0, y0 - h);
    g.addColorStop(0, 'rgba(255,246,228,0)');
    g.addColorStop(0.18, 'rgba(255,244,222,0.92)');
    g.addColorStop(0.75, 'rgba(255,236,206,0.7)');
    g.addColorStop(1, 'rgba(255,236,210,0)');
    ctx.fillStyle = g;
    ctx.fill();
  }
  ctx.restore();
}

const L = keyLight({ x: 280, y: 120, col: '#ffb060', reach: 330, dark: '#0a0608', fill: '#2a1c28', hot: '#fff4d8', rimCol: '#ffc080' });

export const OVEN_CARD: CardSceneSpec = {
  id: 'oven',
  frame: 'window',
  motion: 'still',
  focus: { x: 290, y: 170, r: 112 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'solids',
      draw: (ctx) => {
        ctx.fillStyle = '#0a0608';
        ctx.fillRect(0, 0, W, H);
        paintSolids(ctx);
        steam(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.06, cool: 0.12, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.4),
};

registerCardScene(OVEN_CARD);
