// Over-Proofed's card (Common: a still; Common batch 25, the gate's OP1, the blob). The card heals the pizzas every
// wave and costs them freshness now (it rose too long), so the picture is the dough that rose too far: in a camper
// van's tiny kitchen at night an over-proofed dough ball has swollen out of its bowl like a living thing, pushed its
// lid off, swallowed half a wooden spoon, and two fresh slices have sprouted from its top. No foot.
//
// Lit with the kit's lighting pass (keyLight): the dough glows pale and warm from within (the one light and the
// brightest read: its thin overhangs and drips glow deepest, a hot heart under its skin), and the van's small dome
// light, an edge at the top of the frame, pools on its crown as a warm glossy highlight. The dough's glow lands on the
// bowl's rim, the lid, the spoon, the slices, the counter and the panelled wall behind it (a warm pool, the corners
// dark); the bowl bounces teal on its underside, a warm rim comes off its upper right; the night in the window is a
// cool blue.
//
// Far to near: the van at night (pine tongue-and-groove panels, a small window of black woods under a deep blue sky
// with gingham curtains tied back, a mint cabinet with a chrome latch, the dome light's rim at the top); then traced
// pixel by pixel with march.ts as solids, every edge inked: the bowl (a teal glaze, a cream band), the dough (a swollen
// crown, lopsided bulges over the rim, drips down the bowl, blisters, pits and flour), the lid sliding off its shoulder, the spoon
// half sunk in it (a collar of dough round it), the two slices standing up out of its top, the counter under them all
// (a speckled laminate with a chrome trim, the drips pooling on it).
//
// Scale: the dough, bowl and slices about 64% of the clear band's height, the slices and steam inside the shop crop.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, cross, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);

const W = 560;
const H = 300;
const INK = '#1a0c06';

// ——— the camera (world units: z up, y away from us; the bowl's foot at the origin) ———

const CAM = camera({ cx: 280, cy: 252, k: 565, pitch: (13 * Math.PI) / 180, dist: 9 });

/** An ellipsoid's distance (a bound, good near its surface), axis-aligned. */
function ellD(p: V3, c: V3, r: V3): number {
  const a = (p[0] - c[0]) / r[0];
  const b = (p[1] - c[1]) / r[1];
  const d = (p[2] - c[2]) / r[2];
  const k0 = len3(a, b, d);
  const k1 = len3(a / r[0], b / r[1], d / r[2]);
  return (k0 * (k0 - 1)) / (k1 || 1);
}
/** A smooth union. */
function smin(a: number, b: number, k: number): number {
  const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k));
  return b * (1 - h) + a * h - k * h * (1 - h);
}

// ——— the bowl ———

/** The bowl: its rim's radius and height, its foot's radius; a thick glazed wall. */
const RIM_R = 1.18;
const RIM_Z = 0.78;
const FOOT_R = 0.62;
function bowlD(p: V3): number {
  const r = len2(p[0], p[1]);
  const z = p[2];
  if (r > RIM_R + 0.3 || z > RIM_Z + 0.2) return Math.max(r - RIM_R - 0.2, z - RIM_Z - 0.1, 0.05);
  // the outside: a curve from the foot out to the rim (a quarter ellipse), the wall 0.07 thick, a rolled lip
  const t = Math.max(0, Math.min(1, z / RIM_Z));
  const rr = FOOT_R + (RIM_R - FOOT_R) * Math.sqrt(1 - (1 - t) * (1 - t));
  const wall = Math.abs(r - rr + 0.035) - 0.035;
  const body = Math.max(wall * 0.8, -z, z - RIM_Z);
  const lip = len2(r - RIM_R + 0.01, z - RIM_Z) - 0.055;
  const foot = Math.max(r - FOOT_R, Math.abs(z - 0.04) - 0.06);
  return Math.min(body, lip, foot);
}

// ——— the dough ———

/** Its drips over the rim (angle round the bowl, how far down, how fat): one long one at the front left that reaches
 *  the counter and pools there, a shorter one at the front right, a stub at the back. */
const DRIPS: readonly (readonly [number, number, number])[] = [
  [-1.95, 0.95, 0.26],
  [-0.85, 0.5, 0.22],
  [0.35, 0.3, 0.2],
];
const DRIP_C = DRIPS.map(([a, down, fat]) => [Math.cos(a) * (RIM_R + 0.08), Math.sin(a) * (RIM_R + 0.08), RIM_Z - down * 0.55, fat, down] as const);
/** The puddle where the long drip reached the counter. */
const PUDDLE: V3 = [Math.cos(-1.95) * (RIM_R + 0.25), Math.sin(-1.95) * (RIM_R + 0.25), 0.03];
/** Bulges on its crown, lopsided (a living thing pushing out): a big lobe low at the front left, one at the right, a
 *  lump at the front, the crown's top heaving back. */
const BULGES: readonly (readonly [number, number, number, number])[] = [
  [-0.82, -0.48, 1.08, 0.5],
  [0.78, -0.32, 1.42, 0.42],
  [0.12, -0.52, 1.72, 0.44],
  [-0.25, 0.22, 2.02, 0.52],
  [0.42, -0.68, 1.06, 0.3],
  [-0.5, -0.2, 1.95, 0.36],
];
/** Where the spoon goes in: a collar of dough risen round it. */
const COLLAR: V3 = [0.84, -0.4, 1.78];

function doughD(p: V3): number {
  const r = len2(p[0], p[1]);
  if (r > 1.95 || p[2] > 2.8 || p[2] < -0.1) return Math.max(r - 1.85, p[2] - 2.7, -p[2], 0.05);
  // the crown: a swollen dome above the rim, leaning a little to the right, its foot inside the bowl
  let d = ellD(p, [0.08, 0, 1.25], [1.02, 0.94, 0.9]);
  for (const [x, y, z, s] of BULGES) d = smin(d, len3(p[0] - x, p[1] - y, p[2] - z) - s, 0.28);
  d = smin(d, len3(p[0] - COLLAR[0], p[1] - COLLAR[1], p[2] - COLLAR[2]) - 0.15, 0.12);
  // the bulge over the rim, thicker at the front left where it's slumping
  const a = Math.atan2(p[1], p[0]);
  const tube = 0.12 + 0.07 * (Math.cos(a + 1.6) + 1) * 0.5;
  d = smin(d, len2(r - RIM_R + 0.03, (p[2] - RIM_Z - 0.1) * 1.2) - tube, 0.2);
  // the drips down the bowl's outside, and the long one's puddle on the counter
  for (const [x, y, z, fat, down] of DRIP_C) d = smin(d, ellD(p, [x, y, z], [fat, fat * 0.8, 0.22 + down * 0.52]), 0.14);
  d = smin(d, ellD(p, PUDDLE, [0.36, 0.3, 0.06]), 0.12);
  return d;
}

/** The counter: a speckled laminate top at z 0, its front edge near us, its back against the wall. */
const CTR_Y0 = -2.6;
const CTR_Y1 = 1.3;
function counterD(p: V3): number {
  return Math.max(p[2], CTR_Y0 - p[1], p[1] - CTR_Y1, -p[2] - 0.3);
}

// ——— the lid, the spoon and the slices ———

/** The pot lid: perched on the crown's left shoulder, tilted, sliding off. Its frame: middle, normal, radius. */
const LID_C: V3 = [-0.95, -0.2, 1.98];
const LID_N = norm([-0.75, -0.2, 0.65]);
const LID_U = norm(cross(LID_N, [0, 1, 0]));
const LID_V = cross(LID_N, LID_U);
const LID_R = 0.62;
function lidD(p: V3): number {
  const q: V3 = [p[0] - LID_C[0], p[1] - LID_C[1], p[2] - LID_C[2]];
  const a = dot(q, LID_N);
  const r = len2(dot(q, LID_U), dot(q, LID_V));
  if (r > LID_R + 0.2 || Math.abs(a) > 0.35) return Math.max(r - LID_R - 0.1, Math.abs(a) - 0.3, 0.05);
  // a shallow dome of pressed steel, a rolled rim, a knob on top
  const dome = a - 0.12 * (1 - (r / LID_R) ** 2);
  const shell = Math.max(Math.abs(dome) - 0.02, r - LID_R);
  const rim = len2(r - LID_R, a) - 0.035;
  const knob = len3(dot(q, LID_U), dot(q, LID_V), (a - 0.2) * 1.3) - 0.1;
  const stem = Math.max(r - 0.045, Math.abs(a - 0.14) - 0.04);
  return Math.min(shell, rim, knob, stem);
}

/** The spoon: its handle from deep in the dough out to the upper right. */
const SP_A: V3 = [0.45, -0.25, 1.55];
const SP_B: V3 = [1.85, -0.75, 2.42];
function spoonD(p: V3): number {
  const bx = SP_B[0] - SP_A[0];
  const by = SP_B[1] - SP_A[1];
  const bz = SP_B[2] - SP_A[2];
  const px = p[0] - SP_A[0];
  const py = p[1] - SP_A[1];
  const pz = p[2] - SP_A[2];
  const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  // a handle, a little fatter towards its end, its end rounded
  return len3(px - bx * t, py - by * t, pz - bz * t) - (0.07 + 0.015 * t);
}

/** A slice standing up out of the crown: its tip (sunk in the dough), the way to its crust (up and out), its width's
 *  way, its length and half-width at the crust. */
interface Slice {
  o: V3;
  ea: V3;
  ew: V3;
  en: V3;
}
function sliceAt(o: V3, up: V3, face: V3): Slice {
  const ea = norm(up);
  const ew = norm(cross(face, ea));
  return { o, ea, ew, en: cross(ea, ew) };
}
const SL_LEN = 0.9;
const SL_W = 0.38;
const SLICES: Slice[] = [sliceAt([-0.3, -0.25, 1.95], [-0.45, -0.1, 1], [0.15, -1, 0.1]), sliceAt([0.32, -0.3, 1.95], [0.5, -0.15, 1], [-0.1, -1, 0.15])];
function sliceD(s: Slice, p: V3): number {
  const q: V3 = [p[0] - s.o[0], p[1] - s.o[1], p[2] - s.o[2]];
  const a = dot(q, s.ea);
  const w = dot(q, s.ew);
  const n = dot(q, s.en);
  if (a < -0.2 || a > SL_LEN + 0.3 || Math.abs(w) > SL_W + 0.3 || Math.abs(n) > 0.3)
    return Math.max(-a - 0.15, a - SL_LEN - 0.25, Math.abs(w) - SL_W - 0.25, Math.abs(n) - 0.15, 0.04);
  // a wedge: its sides narrowing to the tip, a little droop of cheese over its face
  const half = (SL_W * Math.max(0, a)) / SL_LEN;
  const side = (Math.abs(w) - half) / Math.sqrt(1 + (SL_W / SL_LEN) ** 2);
  const wedge = Math.max(side, -a, a - SL_LEN, Math.abs(n) - 0.045);
  // the crust: a fat roll along its wide end
  const crust = len2(Math.max(Math.abs(w) - SL_W + 0.02, 0), len2(a - SL_LEN, n * 0.9)) - 0.1;
  return Math.min(wedge, crust);
}

// ——— the scene ———

let wantMain = true;
let wantSpoon = true;
let wantCounter = true;
function sdf(p: V3): number {
  let m = 9;
  if (wantMain) m = Math.min(bowlD(p), doughD(p), lidD(p), sliceD(SLICES[0], p), sliceD(SLICES[1], p));
  if (wantCounter) m = Math.min(m, counterD(p));
  if (wantSpoon) m = Math.min(m, spoonD(p));
  return m;
}

/** Part ids: 1 the dough, 2 the bowl, 3 the lid, 4 the spoon, 5 and 6 the slices, 7 the counter. */
function partAt(p: V3): number {
  let m = doughD(p);
  let id = 1;
  const t = (d: number, i: number): void => {
    if (d < m) {
      m = d;
      id = i;
    }
  };
  t(bowlD(p), 2);
  t(lidD(p), 3);
  t(spoonD(p), 4);
  t(sliceD(SLICES[0], p), 5);
  t(sliceD(SLICES[1], p), 6);
  t(counterD(p), 7);
  return id;
}

/** Boxes on the card a ray must be in to meet the parts. */
function boxOf(pts: V3[], pad: number): [number, number, number, number] {
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1e9;
  let y1 = -1e9;
  for (const q of pts) {
    const [x, y] = CAM.proj(q);
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return [x0 - pad, y0 - pad, x1 + pad, y1 + pad];
}
const corners = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): V3[] => [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [z0, z1].map((z) => [x, y, z] as V3)));
const MAIN_BOX = boxOf(corners(-1.9, 1.9, -1.9, 1.9, -0.1, 3.3), 6);
const SPOON_BOX = boxOf([SP_A, SP_B], 14);
const COUNTER_TOP = CAM.proj([0, CTR_Y1, 0])[1] - 3;
const inBox = (b: [number, number, number, number], x: number, y: number): boolean => x > b[0] && x < b[2] && y > b[1] && y < b[3];

// ——— shading ———

/** The dough's heart (its glow's middle), the dome light (above the frame, a little behind), the window's cool. */
const HEART: V3 = [0, -0.1, 1.3];
const DOME: V3 = [0.4, 0.6, 4.6];
const WINDOW = norm([-0.8, 0.4, 0.45]);
/** Where the dough's warm rim comes from: up and to the right, behind. */
const RIM_DIR = norm([0.8, 0.5, 0.5]);

/** The dough's glow at p (from its heart): direction and strength. */
function glowAt(p: V3): [V3, number] {
  const d: V3 = [HEART[0] - p[0], HEART[1] - p[1], HEART[2] - p[2]];
  const l = len3(d[0], d[1], d[2]) || 1;
  return [[d[0] / l, d[1] / l, d[2] / l], 2.0 / (1 + 0.5 * l * l)];
}
function domeAt(p: V3): V3 {
  return norm([DOME[0] - p[0], DOME[1] - p[1], DOME[2] - p[2]]);
}

/** What glossy things mirror: the dark van, the window's blue at the left, the dome light above, the dough's warm. */
function env(r: V3): RGB {
  let c: RGB = lerp3(hx('#140e0c'), hx('#2a2018'), smooth(-0.3, 0.5, r[2]));
  c = add3(c, hx('#3a6aa0'), 0.8 * smooth(0.6, 0.95, dot(r, WINDOW)));
  c = add3(c, hx('#fff2d8'), 2.2 * smooth(0.95, 0.99, dot(r, norm([0.08, 0.12, 1]))));
  c = add3(c, hx('#e8a050'), 0.6 * smooth(0.1, -0.5, r[2]));
  return c;
}

/** The dough: glowing from within: its crown a cool pale cream, its overhang and drips a warmer peach-gold (thinner,
 *  the glow comes through), its underside where it meets the bowl shadowed; stretched glossy, blistered and pitted,
 *  floured on its crown; the dome light's pool and sheen on top; darker where the lid, the slices and the spoon press
 *  into it. */
function shadeDough(p: V3, n0: V3, d: V3): RGB {
  // blisters: domes of two sizes on a jittered grid in 3D, each tilting the normal, a crease round its foot; pits:
  // small dark holes where a bubble burst
  let n = n0;
  let crease = 0;
  let pit = 0;
  for (const [cs, th, amp] of BLISTER_SETS) {
    const gx = Math.floor(p[0] / cs);
    const gy = Math.floor(p[1] / cs);
    const gz = Math.floor(p[2] / cs);
    const cx = (gx + 0.2 + 0.6 * hash(gx, gy * 7 + gz)) * cs;
    const cy = (gy + 0.2 + 0.6 * hash(gy + 17, gz * 5 + gx)) * cs;
    const cz = (gz + 0.2 + 0.6 * hash(gz + 11, gx * 3 + gy)) * cs;
    const br = cs * (0.22 + 0.2 * hash(gx + gz, gy + 5));
    const qx = p[0] - cx;
    const qy = p[1] - cy;
    const qz = p[2] - cz;
    const bd = len3(qx, qy, qz);
    const h = hash(gx * 3 + 1, gy + gz * 2);
    if (bd < br && h > th) {
      n = norm(addV(n, [qx / bd, qy / bd, qz / bd], amp * (bd / br)));
      crease = Math.max(crease, smooth(0.78, 1, bd / br));
    } else if (bd < br * 0.45 && h < 0.06) pit = 1;
  }
  const nv0 = Math.max(0, -dot(n0, d));
  const z = p[2];
  // how low it is: the overhang and drips glow warmer
  const low = smooth(RIM_Z + 0.65, RIM_Z - 0.1, z);
  let c: RGB = lerp3(hx('#f4dcb4'), hx('#ffb468'), 0.85 * low);
  // its thin edges (grazing) glow deepest, the faces turned to us pale, a hot heart in the middle of the crown
  c = lerp3(lerp3(hx('#e8803a'), hx('#f0a058'), low), c, smooth(0.04, 0.55, nv0));
  c = lerp3(c, hx('#fff0d4'), 0.4 * smooth(0.6, 0.95, nv0) * (1 - low));
  // its underside where it meets the bowl: shadowed
  c = mul3(c, 1 - 0.6 * smooth(-0.1, -0.65, n0[2]) * smooth(RIM_Z + 0.45, RIM_Z, z));
  // the bowl's teal bounce on its underside, the dome's warm rim on its upper right
  c = add3(c, hx('#2a8a88'), 0.22 * smooth(-0.1, -0.6, n0[2]));
  c = add3(c, hx('#ffc070'), 0.45 * (1 - nv0) ** 2 * smooth(0.1, 0.6, dot(n0, RIM_DIR)));
  // the dome light: a warm pool on its crown, its sides turned away deeper, a glossy highlight and sheen streaks
  const ld = domeAt(p);
  c = mul3(c, 0.7 + 0.38 * smooth(-0.55, 0.85, dot(n, ld)));
  c = add3(c, hx('#fff0d0'), 0.38 * smooth(0.3, 1, dot(n, ld)));
  const r = reflect(d, n);
  c = add3(c, hx('#fffaf0'), 1.5 * smooth(0.9, 0.975, dot(r, ld)));
  c = add3(c, hx('#fff4e0'), 0.3 * smooth(0.55, 0.85, dot(r, ld)) * smooth(0.45, 0.7, fbm(p[0] * 3, z * 14, 2)));
  // its glow from within: a warm light that never goes grey, strongest low and at its edges
  c = add3(c, hx('#ff9a4a'), 0.1 + 0.16 * low + 0.12 * (1 - nv0));
  // the window's cool on its far left edge
  c = add3(c, hx('#4a7ac0'), 0.55 * (1 - nv0) ** 2 * smooth(0, 0.7, dot(n0, WINDOW)));
  // blisters' creases, pits, the flour on its crown
  c = mul3(c, 1 - 0.22 * crease);
  if (pit) c = mul3(c, 0.55);
  const fl = fbm(p[0] * 9, p[1] * 9 + z * 4, 3);
  if (n0[2] > 0.5 && fl > 0.6) c = lerp3(c, hx('#fffcf6'), 0.75 * smooth(0.6, 0.68, fl));
  // stretch lines on the slumping overhang
  const rr = len2(p[0], p[1]);
  if (z < RIM_Z + 0.4 && z > RIM_Z - 0.15 && rr > RIM_R - 0.12) {
    const sl = Math.abs(((Math.atan2(p[1], p[0]) * 16) % 1 + 1) % 1 - 0.5);
    if (sl < 0.05) c = mul3(c, 0.84);
  }
  // contacts: the lid, the slices and the spoon pressing into it
  const near = Math.min(lidD(p), sliceD(SLICES[0], p), sliceD(SLICES[1], p), spoonD(p));
  c = mul3(c, 0.55 + 0.45 * smooth(0.0, 0.1, near));
  return c;
}
/** The blisters' grids: cell size, how few (a hash threshold), how much each tilts the normal. */
const BLISTER_SETS: readonly (readonly [number, number, number])[] = [
  [0.34, 0.72, 0.55],
  [0.15, 0.8, 0.45],
];

/** The counter: a speckled cream laminate, the dough's warm pool on it, firm contacts round the bowl and the drips. */
function shadeCounter(p: V3, n: V3, d: V3): RGB {
  if (n[1] < -0.5) {
    // its front edge: a ribbed chrome trim
    const rib = 0.75 + 0.25 * Math.cos(p[2] * 120);
    return mul3(add3(env(reflect(d, n)), hx('#c08050'), 0.4), rib);
  }
  let alb: RGB = lerp3(hx('#d8d0b8'), hx('#e8e0c8'), fbm(p[0] * 3, p[1] * 3, 2));
  if (hash(Math.floor(p[0] * 40), Math.floor(p[1] * 40)) > 0.85) alb = mul3(alb, 0.7);
  if (hash(Math.floor(p[0] * 40) + 9, Math.floor(p[1] * 40)) > 0.92) alb = hx('#c86a4a');
  const [gl, gi] = glowAt(p);
  const warm = gi * smooth(-0.1, 1, dot(n, gl));
  let c: RGB = [alb[0] * (0.16 + warm * 0.85), alb[1] * (0.17 + warm * 0.68), alb[2] * (0.22 + warm * 0.45)];
  const r = reflect(d, n);
  c = add3(c, env(r), 0.12);
  // contacts: the bowl's foot and the dough's puddle, tight and dark; the group's broader shade behind it
  const ao = Math.min(bowlD(p), doughD(p));
  c = mul3(c, 0.25 + 0.75 * smooth(0.0, 0.22, ao));
  return c;
}

/** The bowl: a glossy teal glaze, a cream band under the rim, lit warm by the dough above it, the window's cool. */
function shadeBowl(p: V3, n: V3, d: V3): RGB {
  const nv = Math.max(0, -dot(n, d));
  const band = p[2] > RIM_Z - 0.2 && p[2] < RIM_Z - 0.12;
  let alb: RGB = band ? hx('#f0e2c4') : lerp3(hx('#1a6a72'), hx('#2a8a8a'), fbm(p[0] * 6, p[2] * 6, 2));
  if (p[2] > RIM_Z - 0.04) alb = hx('#e8dcc0');
  const [gl, gi] = glowAt(p);
  const warm = gi * smooth(-0.3, 1, dot(n, gl));
  // the room's dim warm fill from in front, the dough's glow from above
  let c: RGB = [alb[0] * (0.34 + warm * 0.95), alb[1] * (0.36 + warm * 0.78), alb[2] * (0.4 + warm * 0.55)];
  c = add3(c, hx('#3a6aa8'), 0.5 * (1 - nv) ** 2 * smooth(0, 0.7, dot(n, WINDOW)));
  const r = reflect(d, n);
  c = add3(c, env(r), 0.08 + 0.5 * (1 - nv) ** 4);
  c = add3(c, hx('#fff0d8'), 1.2 * smooth(0.94, 0.985, dot(r, domeAt(p))));
  // the dough's drips throw a soft shade on the glaze under them
  c = mul3(c, 0.6 + 0.4 * smooth(0.0, 0.12, doughD(p)));
  return c;
}

/** The lid: pressed steel, the dough's warm and the window's cool mirrored in it, its knob black. */
function shadeLid(p: V3, n: V3, d: V3): RGB {
  const q: V3 = [p[0] - LID_C[0], p[1] - LID_C[1], p[2] - LID_C[2]];
  if (dot(q, LID_N) > 0.13 && len2(dot(q, LID_U), dot(q, LID_V)) < 0.12) {
    // the knob: black bakelite, a hard glint
    const r = reflect(d, n);
    return add3(add3(hx('#141010'), env(r), 0.25), hx('#ffe8c0'), 1.5 * smooth(0.9, 0.97, dot(r, domeAt(p))));
  }
  const r = reflect(d, n);
  const nv = Math.max(0, -dot(n, d));
  let c: RGB = mul3(env(r), 0.85);
  // the dough's glow on it (it rests on the dough), brushed rings round its middle
  const [gl, gi] = glowAt(p);
  c = add3(c, hx('#e0904a'), 0.55 * gi * smooth(-0.2, 1, dot(n, gl)));
  const rr = len2(dot(q, LID_U), dot(q, LID_V));
  c = mul3(c, 0.88 + 0.12 * Math.sin(rr * 90));
  c = add3(c, hx('#a8b8c8'), 0.15 + 0.25 * (1 - nv));
  return c;
}

/** The spoon: beech, its grain along it, the dough's warm on its underside, the dome's sheen on its top. */
function shadeSpoon(p: V3, n: V3, d: V3): RGB {
  const bx = SP_B[0] - SP_A[0];
  const by = SP_B[1] - SP_A[1];
  const bz = SP_B[2] - SP_A[2];
  const t = ((p[0] - SP_A[0]) * bx + (p[1] - SP_A[1]) * by + (p[2] - SP_A[2]) * bz) / (bx * bx + by * by + bz * bz);
  const gr = fbm(t * 40, (p[0] + p[2]) * 3, 3);
  let alb: RGB = lerp3(hx('#b07a44'), hx('#d8a868'), gr);
  if (Math.abs(((gr * 9) % 1) - 0.5) < 0.06) alb = mul3(alb, 0.8);
  // a hole near its end (to hang it), a dark ring
  const [gl, gi] = glowAt(p);
  const ld = domeAt(p);
  const lit = 0.2 + 0.55 * smooth(-0.2, 1, dot(n, ld)) + 0.7 * gi * smooth(-0.2, 1, dot(n, gl));
  let c: RGB = [alb[0] * lit, alb[1] * lit * 0.95, alb[2] * lit * 0.85];
  c = add3(c, hx('#3a6aa8'), 0.4 * (1 - Math.max(0, -dot(n, d))) ** 2 * smooth(0, 0.7, dot(n, WINDOW)));
  c = add3(c, hx('#fff0d8'), 0.6 * smooth(0.9, 0.98, dot(reflect(d, n), ld)));
  // where it goes into the dough: a tight dark collar
  c = mul3(c, 0.45 + 0.55 * smooth(0, 0.06, doughD(p)));
  return c;
}

/** A slice: melted cheese over its face with pepperoni, its crust toasted, lit by the dough below and the dome above. */
function shadeSlice(s: Slice, p: V3, n: V3, d: V3, k: number): RGB {
  const q: V3 = [p[0] - s.o[0], p[1] - s.o[1], p[2] - s.o[2]];
  const a = dot(q, s.ea);
  const w = dot(q, s.ew);
  const face = Math.abs(dot(n, s.en)) > 0.6;
  let alb: RGB;
  if (a > SL_LEN - 0.08) {
    const bl = fbm(w * 14 + k, a * 10, 3);
    alb = lerp3(hx('#c0742c'), hx('#e8b060'), bl);
    if (bl > 0.68) alb = hx('#7a3a14');
  } else if (!face) {
    alb = hx('#e0c080');
  } else {
    const ch = fbm(w * 10 + k * 3, a * 10, 3);
    alb = lerp3(hx('#f0b83a'), hx('#ffd870'), ch);
    if (ch < 0.3) alb = hx('#d0401c');
    // two pepperoni
    for (const [pa, pw] of [
      [0.62, -0.12 + 0.08 * k],
      [0.4, 0.08 - 0.05 * k],
    ]) {
      const dd = len2(a - pa, w - pw);
      if (dd < 0.1) alb = dd > 0.082 ? hx('#5a1008') : lerp3(hx('#a01c10'), hx('#d03420'), smooth(0.1, 0.02, dd));
    }
  }
  const [gl, gi] = glowAt(p);
  const ld = domeAt(p);
  // the van's warm room light from in front fills it; the dome above and the dough's glow below model it
  const lit = 0.42 + 0.45 * smooth(-0.2, 1, dot(n, ld)) + 0.6 * gi * smooth(-0.5, 1, dot(n, gl));
  let c: RGB = [alb[0] * lit, alb[1] * lit * 0.96, alb[2] * lit * 0.9];
  const r = reflect(d, n);
  c = add3(c, hx('#fff6e0'), 0.9 * smooth(0.92, 0.98, dot(r, ld)));
  c = add3(c, hx('#3a6aa8'), 0.4 * (1 - Math.max(0, -dot(n, d))) ** 2 * smooth(0, 0.7, dot(n, WINDOW)));
  // where its tip sinks into the dough: a dark collar
  c = mul3(c, 0.45 + 0.55 * smooth(0, 0.05, doughD(p)));
  return c;
}

function shade(id: number, p: V3, n: V3, d: V3): Sample {
  if (id === 1) return { id, c: shadeDough(p, n, d) };
  if (id === 2) return { id, c: shadeBowl(p, n, d) };
  if (id === 3) return { id, c: shadeLid(p, n, d) };
  if (id === 4) return { id, c: shadeSpoon(p, n, d) };
  if (id === 7) return { id, c: shadeCounter(p, n, d) };
  return { id, c: shadeSlice(SLICES[id - 5], p, n, d, id - 5) };
}

function inkW(a: number, b: number): number {
  if (!a || !b) return 3.6;
  return 2.6;
}

function paintSolids(ctx: Ctx): void {
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    wantMain = inBox(MAIN_BOX, x, y);
    wantSpoon = inBox(SPOON_BOX, x, y);
    wantCounter = y > COUNTER_TOP;
    if (!wantMain && !wantSpoon && !wantCounter) return null;
    const d = CAM.ray(x, y);
    const t = march(sdf, eye, d, 5, 14, 0.0015, 120);
    if (t < 0) return null;
    const p = addV(eye, d, t);
    wantMain = wantSpoon = wantCounter = true;
    const id = partAt(p);
    return shade(id, p, normalAt(sdf, p, 0.002), d);
  };
  traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 90);
}

/** Steam off the fresh slices: a crisp curl over each, inked, pale. */
function steam(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const s of SLICES) {
    const top = addV(s.o, s.ea, SL_LEN + 0.12);
    const [x, y] = CAM.proj(top);
    for (const [dx, h, k] of [
      [-6, 26, 1],
      [7, 20, -1],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(x + dx, y - 4);
      ctx.bezierCurveTo(x + dx + 7 * k, y - 4 - h * 0.35, x + dx - 7 * k, y - 4 - h * 0.65, x + dx + 2 * k, y - 4 - h);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = '#f4ece0';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ——— the van at night ———

const [HX, HY] = CAM.proj(HEART);
/** The window (card units): its box and corner radius. */
const WIN = { x0: 34, y0: 34, x1: 168, y1: 150, r: 18 };
/** The dome light's middle, just above the frame. */
const DOME_PX: [number, number] = [318, -18];

function vanPx(x: number, y: number, o: Float32Array): void {
  // the dough's glow on the van: warm round it
  const gd = len2(x - HX, (y - HY) * 1.15);
  const glow = Math.exp(-gd / 150) * 1.2;
  const dd = len2(x - DOME_PX[0], y - DOME_PX[1]);
  const dome = Math.exp(-dd / 110);
  // pine tongue-and-groove: boards down the wall, their grain, a groove between each
  const bw = 26;
  const bx = ((x % bw) + bw) % bw;
  const bi = Math.floor(x / bw);
  const grain = fbm(x * 0.5 + bi * 7, y * 0.03, 3);
  let c: RGB = lerp3(hx('#5a3a22'), hx('#7a5230'), grain);
  if (Math.abs(((grain * 7) % 1) - 0.5) < 0.05) c = mul3(c, 0.82);
  const knot = len2((bx - 8 - 8 * hash(bi, 2)) * 1.6, y - 60 - 200 * hash(bi, 4));
  if (knot < 5) c = mul3(c, 0.6 + 0.08 * knot);
  if (bx < 2) c = mul3(c, 0.35);
  else if (bx < 3.5) c = mul3(c, 1.15);
  c = mul3(c, 0.3);
  // the cabinet: mint, upper right, a door panel and a chrome latch
  if (x > 360 && y < 120) {
    c = lerp3(hx('#3a6a62'), hx('#4a7a70'), fbm(x * 0.04, y * 0.04, 2));
    c = mul3(c, 0.45);
    if (y > 114) c = mul3(hx('#2a1c12'), 0.9);
    else if (x > 372 && x < 548 && y > 10 && y < 104) {
      // the door's raised panel: a bevel lit on its top-left
      if (x < 376 || y < 14) c = mul3(c, 1.5);
      else if (x > 544 || y > 100) c = mul3(c, 0.55);
    }
    if (x > 368 && x < 374) c = mul3(c, 0.5);
    const lx = x - 392;
    const ly = y - 60;
    if (Math.abs(lx) < 6 && Math.abs(ly) < 11) c = Math.abs(lx) < 2.5 ? hx('#e8eef4') : mul3(hx('#a0aab4'), 0.7);
  }
  // the window: black woods under a deep blue sky, its rounded frame, gingham curtains tied back
  const wx = Math.max(WIN.x0 + WIN.r - x, 0, x - WIN.x1 + WIN.r);
  const wy = Math.max(WIN.y0 + WIN.r - y, 0, y - WIN.y1 + WIN.r);
  const wd = len2(wx, wy) - WIN.r;
  if (wd < 6) {
    if (wd < 0) {
      // the night: deep blue, a few stars, pines in black against it, the glass's sheen
      let s: RGB = lerp3(hx('#0c1a3c'), hx('#1a2e5a'), smooth(WIN.y0, WIN.y1, y));
      if (hash(Math.floor(x / 4), Math.floor(y / 4)) > 0.975 && len2((x % 4) - 2, (y % 4) - 2) < 0.9) s = hx('#e8f0ff');
      let pine = 999;
      for (let i = 0; i < 7; i++) {
        const px = WIN.x0 + 6 + i * 21 + 8 * hash(i, 1);
        const top = WIN.y0 + 30 + 40 * hash(i, 3);
        const half = Math.max(0, (y - top) * (0.34 + 0.06 * hash(i, 5)));
        const saw = 3 * Math.abs(((y - top) / 9) % 1 - 0.5);
        if (Math.abs(x - px) < half + saw - 1.5) pine = Math.min(pine, y);
      }
      if (pine < 999) s = lerp3(hx('#040a12'), hx('#0a1622'), fbm(x * 0.2, y * 0.2, 2));
      if (y > WIN.y1 - 22) s = lerp3(hx('#040a12'), hx('#081420'), fbm(x * 0.1, y * 0.3, 2));
      // the glass: two crisp diagonal sheens of the dough's warm
      const sh = x + y * 0.8;
      if ((sh > 120 && sh < 128) || (sh > 134 && sh < 137)) s = add3(s, hx('#a87850'), 0.35);
      c = s;
    } else {
      // the frame: cream enamel, lit warm on its inner right
      c = add3(mul3(hx('#d8ccb0'), 0.25), hx('#e0a060'), 0.5 * glow + 0.2);
      if (wd > 4.5) c = mul3(c, 0.5);
    }
  }
  // the curtains: red gingham, gathered either side of the window, tied back
  for (const [cx0, cx1, tie] of [
    [18, 52, 1],
    [150, 186, -1],
  ] as const) {
    const fold = (y - 20) * 0.08 * tie;
    const wav = Math.sin((x - cx0) * 0.6) * 0.5 + 0.5;
    const narrow = y > 96 && y < 110 ? 8 : 0;
    if (y > 20 && y < 176 && x > cx0 + narrow + fold * 0.2 && x < cx1 - narrow + fold * 0.2) {
      const chk = (Math.floor((x + y * 0.1) / 7) + Math.floor(y / 7)) % 2;
      let g: RGB = chk ? hx('#c83a32') : hx('#f0e0d0');
      if ((Math.floor((x + y * 0.1) / 7) % 2) && Math.floor(y / 7) % 2) g = hx('#8a1a18');
      g = mul3(g, 0.3 + 0.35 * wav);
      g = add3(g, hx('#e89050'), 0.4 * glow);
      if (y > 98 && y < 108) g = mul3(hx('#d8c090'), 0.45);
      c = g;
    }
  }
  // the ceiling's dome light: a bright rim of its lens at the top edge, its pool on the panels below
  if (y < 12) {
    c = mul3(hx('#3a2a1e'), 0.6);
    const ld = len2((x - DOME_PX[0]) / 1.8, y - 2);
    if (ld < 30) c = ld < 22 ? lerp3(hx('#fff6e0'), hx('#ffd8a0'), ld / 22) : hx('#c0b0a0');
  }
  c = add3(c, hx('#ffd8a0'), 0.35 * dome);
  c = add3(c, hx('#e8883a'), 0.85 * glow);
  // the counter: a dark edge under the dough at the bottom
  if (y > 286) c = lerp3(hx('#3a2a22'), hx('#5a4436'), fbm(x * 0.05, y, 2));
  put(o, c);
}

const L = keyLight({ x: HX, y: HY, col: '#ffb060', reach: 300, dark: '#0c0a14', fill: '#2a3a5a', hot: '#fff0d8', rimCol: '#ffd8a8' });

export const OVERPROOFED_CARD: CardSceneSpec = {
  id: 'overproofed',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 160, r: 120 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, vanPx);
        L.surround(ctx, 0.62);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        paintSolids(ctx);
        steam(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.18, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.42, 0.42),
};

registerCardScene(OVERPROOFED_CARD);
