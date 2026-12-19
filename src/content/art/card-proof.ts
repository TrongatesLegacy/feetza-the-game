// Slow Proof's card (Common: a still; Common batch 40, the gate's SP4, the dough tortoise). The card heals a slice
// of every pizza each wave, slowly, so the picture is the slowest thing that grows back: on a stone step in a kitchen
// garden at night, a tortoise whose shell is a domed, risen loaf of pizza dough, scored into a shell's plates and
// glowing gold through its scores like a loaf baking; one plate on its crown is a fresh slice pushing up as it grows
// back. No foot.
//
// Lit with the kit's lighting pass (keyLight): the shell's scores are the only warm light and the brightest read
// (white-gold deep in the cracks, gold on the plates' edges, falling to a toasted brown crust on each plate's dome,
// egg-washed and glossy). Its light lands as it would: gold on the scaly head and the stubby legs, a pool on the stone
// step round the tortoise (its shadow tight under the shell), rims on the three big lettuces round it; the rest in the
// garden's deep blue-green night. The counter-colour is that blue-green.
//
// Far to near, per pixel in one 3D scene: the sky (crisp moonlit cloud bands, a few stars), a row of round tree crowns,
// the garden's low wall with its moonlit capping, the beds' soil, the stone step and its face; traced pixel by pixel
// with march.ts and inked: the lettuces, the tortoise (its shell, the slice, its head and legs).
//
// Scale: the tortoise about two thirds of the clear band's height (the slice on its crown at the band's upper third).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, camera, march, normalAt, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#06100e';
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
const unit = (v: V3): V3 => {
  const l = len3(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const reflect = (d: V3, n: V3): V3 => {
  const k = 2 * dot(d, n);
  return [d[0] - k * n[0], d[1] - k * n[1], d[2] - k * n[2]];
};

// ——— the camera: at the tortoise's eye, a little above (world: z up, y away; the step's top z = 0) ———

const CAM = camera({ cx: 280, cy: 226, k: 700, pitch: (18 * Math.PI) / 180, dist: 6.6 });
const EYE = CAM.eye;

// ——— the tortoise: its shell a dome of risen dough, its head out to the front left ———

/** The shell's middle and radii (along, across, up); the way it faces (its head's side). */
const SC: V3 = [0.1, 0.15, 0.44];
const SR: V3 = [1.05, 0.88, 0.66];
const HEAD_A = Math.PI + 0.62;
const HX = Math.cos(HEAD_A);
const HY = Math.sin(HEAD_A);

/** The shell's plates: rings by elevation (the marginals round its rim, the costals, the crown's four wedges meeting
 *  at its top), so many to a ring. */
const RINGS: [number, number][] = [
  [0, 13],
  [0.38, 8],
  [0.78, 4],
];
/** The crown's four wedges' turn. */
const CROWN0 = -Math.PI / 2 - Math.PI / 4;

/** Where a point on the shell is: its elevation, azimuth and the plate it's on: [ring, index, distance to the nearest
 *  score (in world units, about)]. */
function plateOf(p: V3): [number, number, number, number] {
  const qx = (p[0] - SC[0]) / SR[0];
  const qy = (p[1] - SC[1]) / SR[1];
  const qz = (p[2] - SC[2]) / SR[2];
  const r = len3(qx, qy, qz) || 1;
  const el = Math.asin(clamp(qz / r, -1, 1));
  const az = Math.atan2(qy, qx);
  let ring = 0;
  for (let i = RINGS.length - 1; i >= 0; i--)
    if (el >= RINGS[i][0]) {
      ring = i;
      break;
    }
  const n = RINGS[ring][1];
  const off = ring === 2 ? CROWN0 : ring * 0.21;
  // a little wobble so the scores aren't ruled lines
  const wob = 0.05 * Math.sin(el * 7 + az * 3);
  const f = ((((az - off + wob) / (2 * Math.PI)) * n) % n + n) % n;
  const idx = Math.floor(f);
  const ca = Math.cos(el) * 0.95;
  const dAz = Math.min(f - idx, 1 - (f - idx)) * ((2 * Math.PI) / n) * ca;
  const lo = RINGS[ring][0];
  const hi = ring < RINGS.length - 1 ? RINGS[ring + 1][0] : 9;
  const dEl = Math.min(el - lo + (ring === 0 ? 9 : 0), hi - el);
  return [ring, idx, Math.min(dAz, dEl) * 0.85, el];
}

/** The shell: an ellipsoid of dough, each plate a little pillowed, the scores sunk between them; the slice raised. */
function shellD(p: V3): number {
  const qx = (p[0] - SC[0]) / SR[0];
  const qy = (p[1] - SC[1]) / SR[1];
  const qz = (p[2] - SC[2]) / SR[2];
  const k0 = len3(qx, qy, qz);
  const k1 = len3(qx / SR[0], qy / SR[1], qz / SR[2]);
  let d = (k0 * (k0 - 1)) / (k1 || 1);
  // under the shell: its flat belly, just above the legs' tops
  d = Math.max(d, SC[2] - 0.12 - p[2]);
  if (d > 0.3) return d;
  const [, , seam, el] = plateOf(p);
  // pillowed plates, sunk scores (deep and soft-sided: the dough has split as it rose)
  const pillow = 0.035 * smooth(0, 0.16, seam);
  const score = 0.05 * smooth(0.05, 0, seam);
  d = d - pillow + score;
  // the marginal rim: a little flared lip
  if (el < 0.12 && el > -0.25) d -= 0.03 * smooth(0.12, 0.0, Math.abs(el - 0.0));
  return d * 0.7;
}

/** The slice: a fresh wedge of pizza pushing up point-first out of the crown, as a new plate grows back: its crust
 *  sunk in the shell, leaning back a little, its topping towards us. In its own frame: across (w), up from its crust
 *  (s), through it (t, towards us). */
const SL_B: V3 = [SC[0] + 0.02, SC[1] - 0.12, SC[2] + SR[2] - 0.1];
const SL_U: V3 = unit([0.08, 0.32, 0.94]);
const SL_X: V3 = unit([1, -0.32, 0]);
const SL_N: V3 = (() => {
  const n: V3 = [
    SL_X[1] * SL_U[2] - SL_X[2] * SL_U[1],
    SL_X[2] * SL_U[0] - SL_X[0] * SL_U[2],
    SL_X[0] * SL_U[1] - SL_X[1] * SL_U[0],
  ];
  return n[1] > 0 ? [-n[0], -n[1], -n[2]] : n;
})();
const SL_H = 0.74;
const SL_W = 0.35;
const SL_T = 0.06;
const sq: V3 = [0, 0, 0];
function sliceF(p: V3): void {
  const x = p[0] - SL_B[0];
  const y = p[1] - SL_B[1];
  const z = p[2] - SL_B[2];
  sq[0] = x * SL_X[0] + y * SL_X[1] + z * SL_X[2];
  sq[1] = x * SL_U[0] + y * SL_U[1] + z * SL_U[2];
  sq[2] = x * SL_N[0] + y * SL_N[1] + z * SL_N[2];
}
const SL_E = Math.hypot(SL_H, SL_W);
function sliceD(p: V3): number {
  sliceF(p);
  const w = sq[0];
  const s = sq[1];
  const t = sq[2];
  // the wedge: its two cut sides meeting at the tip, its crust end at s = 0
  const tri = Math.max(-s, (Math.abs(w) * SL_H + SL_W * s - SL_W * SL_H) / SL_E);
  const slab = Math.max(tri, Math.abs(t - 0.01 * smooth(0.0, SL_H, s)) - SL_T) - 0.012;
  // the crust: a puffed roll along its wide end
  const crust = len2(Math.max(Math.abs(w) - SL_W + 0.03, 0), len2(s - 0.02, t + 0.005)) - 0.065;
  return Math.min(slab, crust);
}

/** The head on its neck, out to the front left; the legs: four stubby scaly columns tucked under the rim. */
const HEAD: V3 = [SC[0] + HX * 1.22, SC[1] + HY * 1.22, 0.5];
const NECK0: V3 = [SC[0] + HX * 0.6, SC[1] + HY * 0.6, 0.36];
function headD(p: V3): number {
  // the neck: a capsule from inside the shell to the head
  const ax = HEAD[0] - NECK0[0];
  const ay = HEAD[1] - NECK0[1];
  const az = HEAD[2] - NECK0[2];
  const l2 = ax * ax + ay * ay + az * az;
  const t = clamp(((p[0] - NECK0[0]) * ax + (p[1] - NECK0[1]) * ay + (p[2] - NECK0[2]) * az) / l2, 0, 1);
  const neck = len3(p[0] - NECK0[0] - ax * t, p[1] - NECK0[1] - ay * t, p[2] - NECK0[2] - az * t) - (0.17 - 0.03 * t);
  // the head: a blunt egg, its snout to the front
  const dx = p[0] - HEAD[0];
  const dy = p[1] - HEAD[1];
  const dz = p[2] - HEAD[2];
  const u = dx * HX + dy * HY;
  const v = -dx * HY + dy * HX;
  const head = len3(u / 0.27, v / 0.2, dz / 0.19) * 0.19 - 0.19;
  // a smooth join
  const k = 0.08;
  const h = clamp(0.5 + (0.5 * (head - neck)) / k, 0, 1);
  return head * (1 - h) + neck * h - k * h * (1 - h);
}
const LEGS: V3[] = [
  [0.58, 0.48, 0],
  [0.58, -0.48, 0],
  [-0.52, 0.5, 0],
  [-0.52, -0.5, 0],
].map(([a, b]) => [SC[0] + a * HX - b * HY, SC[1] + a * HY + b * HX, 0]);
function legsD(p: V3): number {
  let best = 9;
  for (const leg of LEGS) {
    const dx = p[0] - leg[0];
    const dy = p[1] - leg[1];
    // a squat column, a little splayed, rounded at its foot (no toes: a stump)
    const zc = clamp(p[2], 0.1, 0.36);
    const r = 0.2 + 0.03 * smooth(0.36, 0.1, zc);
    best = Math.min(best, len3(dx, dy, p[2] - zc) - r);
  }
  return best;
}

// ——— the lettuces: big round heads in the beds either side ———

const LETTUCES: [V3, number][] = [
  [[-2.15, 0.9, 0.15], 0.62],
  [[2.05, 0.55, 0.12], 0.58],
  [[-1.25, 2.6, 0.15], 0.55],
];
function lettuceD(i: number, p: V3): number {
  const [c, R] = LETTUCES[i];
  const dx = p[0] - c[0];
  const dy = p[1] - c[1];
  const dz = (p[2] - c[2]) * 1.25;
  const r = len3(dx, dy, dz);
  if (r > R * 1.5) return r - R * 1.25;
  const a = Math.atan2(dy, dx);
  const e = Math.atan2(dz, len2(dx, dy));
  // ruffled outer leaves, curling out
  const ruffle = 0.07 * Math.sin(a * 7 + 3 * Math.sin(e * 4 + i)) + 0.04 * Math.sin(a * 17 + e * 9 + i * 2);
  return (r - R * (1 + ruffle * smooth(-0.6, 0.6, e) + 0.12 * smooth(0.0, -0.8, e))) * 0.55;
}

// ——— the light: the shell's glowing scores, as points just off it ———

const LIGHTS: V3[] = [];
const LW: number[] = [];
for (let i = 0; i < 6; i++) {
  const a = (i / 6) * Math.PI * 2 + 0.3;
  LIGHTS.push([SC[0] + Math.cos(a) * SR[0] * 1.02, SC[1] + Math.sin(a) * SR[1] * 1.02, SC[2] + SR[2] * 0.12]);
  LW.push(0.7);
}
LIGHTS.push([SC[0], SC[1] - 0.2, SC[2] + SR[2] + 0.15]);
LW.push(1.1);
/** The scores' light at p (normal n). Under the shell's rim the dough hides it (the shadow under the tortoise). */
function glow(p: V3, n: V3, wrap = 0): number {
  let lit = 0;
  for (let i = 0; i < LIGHTS.length; i++) {
    const lp = LIGHTS[i];
    const dx = lp[0] - p[0];
    const dy = lp[1] - p[1];
    const dz = lp[2] - p[2];
    const d2 = dx * dx + dy * dy + dz * dz;
    const nl = (n[0] * dx + n[1] * dy + n[2] * dz) / Math.sqrt(d2);
    const k = wrap ? clamp((nl + wrap) / (1 + wrap), 0, 1) : Math.max(0, nl);
    if (k > 0) lit += (LW[i] * 2.3 * k) / (1 + 1.1 * d2 + 0.45 * d2 * d2);
  }
  return lit;
}
/** The glow's gold on a material. */
const goldOn = (alb: RGB, lit: number, amb: number, fill: RGB): RGB => [
  alb[0] * (amb + 2.9 * lit) + fill[0] * amb,
  alb[1] * (amb + 2.0 * lit) + fill[1] * amb,
  alb[2] * (amb + 0.9 * lit) + fill[2] * amb,
];
const FILL: RGB = [18, 46, 52];
/** The night's cold: a moon high behind to the right, blue-green. */
const MOON: V3 = unit([0.6, 0.45, 0.66]);

// ——— the garden (per pixel): the step, the beds' soil, the garden wall, the sky ———

/** The step: a big stone slab, its top at z = 0; the beds' soil a little below it. */
const STEP_X = 1.75;
const STEP_Y0 = -1.25;
const STEP_Y1 = 1.5;
const SOIL_Z = -0.18;
const WALL_Y = 4.6;
const WALL_H = 0.6;

function backPx(x: number, y: number, o: Float32Array): void {
  const d = CAM.ray(x, y);
  let c: RGB = [0, 0, 0];
  // the step's top
  const tt = d[2] < 0 ? -EYE[2] / d[2] : 1e9;
  const pt: V3 = [EYE[0] + d[0] * tt, EYE[1] + d[1] * tt, 0];
  // its front face (y = STEP_Y0) and sides
  const tf = (STEP_Y0 - EYE[1]) / d[1];
  const pf: V3 = [EYE[0] + d[0] * tf, STEP_Y0, EYE[2] + d[2] * tf];
  const ts = d[2] < 0 ? (SOIL_Z - EYE[2]) / d[2] : 1e9;
  const ps: V3 = [EYE[0] + d[0] * ts, EYE[1] + d[1] * ts, SOIL_Z];
  if (tt < 1e8 && Math.abs(pt[0]) < STEP_X && pt[1] > STEP_Y0 && pt[1] < STEP_Y1) c = slab(pt);
  else if (pf[2] < 0 && pf[2] > SOIL_Z - 0.02 && Math.abs(pf[0]) < STEP_X) c = slabFace(pf);
  else if (ts < 1e8 && ps[1] < WALL_Y) c = soil(ps);
  else {
    const tw = (WALL_Y - EYE[1]) / d[1];
    const pw: V3 = [EYE[0] + d[0] * tw, WALL_Y, EYE[2] + d[2] * tw];
    c = pw[2] < WALL_H ? wall(pw) : sky(x, y);
  }
  put(o, c);
}

/** The step's top: one big old slab, worn smooth in the middle, chipped at its arrises; the
 *  shell's gold pool on it (the tortoise's shadow tight under it), cold beyond. */
function slab(p: V3): RGB {
  let alb: RGB = lerp3([84, 88, 80], [128, 126, 112], fbm(p[0] * 1.4, p[1] * 1.4, 3));
  alb = mul3(alb, 0.8 + 0.3 * fbm(p[0] * 4, p[1] * 4, 3));
  // worn hollows
  alb = mul3(alb, 1 - 0.2 * smooth(0.6, 0.75, fbm(p[0] * 5 + 2, p[1] * 5, 2)));
  // lichen crusts
  alb = lerp3(alb, [140, 150, 110], smooth(0.62, 0.7, fbm(p[0] * 2.5 + 5, p[1] * 2.5, 3)) * 0.6);
  const e = 0.02;
  const hb = (u: number, v: number): number => 0.09 * fbm(u * 2.6 + 3, v * 2.6, 3);
  const h0 = hb(p[0], p[1]);
  const n = unit([(h0 - hb(p[0] + e, p[1])) / e, (h0 - hb(p[0], p[1] + e)) / e, 1]);
  const lit = glow(p, n);
  const moon = Math.max(0, dot(n, MOON));
  let c = goldOn(alb, lit * 1.0, 0.08 + 0.24 * moon, FILL);
  // the arris at the front: chipped, lit
  const fe = p[1] - STEP_Y0;
  if (fe < 0.06) c = add3(c, [240, 170, 90], lit * 0.8 * smooth(0.06, 0.01, fe));
  // the tortoise's shadow under the shell, the legs' contacts
  const sx = (p[0] - SC[0]) / (SR[0] * 0.98);
  const sy = (p[1] - SC[1]) / (SR[1] * 0.98);
  c = mul3(c, 0.15 + 0.85 * smooth(0.75, 1.12, len2(sx, sy)));
  for (const leg of LEGS) c = mul3(c, 0.4 + 0.6 * smooth(0.18, 0.3, len2(p[0] - leg[0], p[1] - leg[1])));
  // the head's shadow
  c = mul3(c, 0.5 + 0.5 * smooth(0.18, 0.4, len2(p[0] - HEAD[0] + 0.05, p[1] - HEAD[1] - 0.1)));
  return c;
}
/** The step's front face: rough, in shade, gold on its top edge. */
function slabFace(p: V3): RGB {
  let alb: RGB = lerp3([90, 92, 84], [120, 118, 104], fbm(p[0] * 3, p[2] * 9, 3));
  alb = mul3(alb, 0.85 + 0.3 * fbm(p[0] * 9, p[2] * 9, 2));
  const n: V3 = [0, -1, 0];
  const lit = glow(p, n, 0.3);
  let c = goldOn(alb, lit * 1.6, 0.28, FILL);
  c = add3(c, [200, 130, 60], lit * smooth(-0.06, 0, p[2]) * 0.8);
  // chips and seams in its rough face
  if (fbm(p[0] * 7 + 4, p[2] * 20, 2) > 0.72) c = mul3(c, 0.75);
  return c;
}
/** The beds: dark loam in clods, the glow reaching the nearest. */
function soil(p: V3): RGB {
  const cl = fbm(p[0] * 4, p[1] * 4, 3);
  let alb: RGB = lerp3([40, 32, 26], [72, 58, 44], cl);
  alb = mul3(alb, 0.8 + 0.3 * fbm(p[0] * 12, p[1] * 12, 2));
  const n = unit([(cl - fbm(p[0] * 4 + 0.08, p[1] * 4, 3)) * 2, (cl - fbm(p[0] * 4, p[1] * 4 + 0.08, 3)) * 2, 1]);
  const lit = glow(p, n);
  const moon = Math.max(0, dot(n, MOON));
  let c = goldOn(alb, lit * 1.2, 0.1 + 0.3 * moon, FILL);
  // the lettuces' contact shadows
  for (const [lc, R] of LETTUCES) c = mul3(c, 0.35 + 0.65 * smooth(R * 0.8, R * 1.3, len2(p[0] - lc[0], p[1] - lc[1])));
  return mul3(c, 1 - 0.55 * smooth(2, WALL_Y, p[1]));
}
/** The garden wall: big rough stones in blue-green shade, a capping course. */
function wall(p: V3): RGB {
  const K = 1.3;
  const x = p[0] * K * 0.55;
  const y = p[2] * K;
  const row = Math.floor(y);
  const off = hash(row, 7) * 0.9;
  const col = Math.floor(x + off);
  const fx = x + off - col;
  const fy = y - row;
  const ed = Math.min(fx / 0.55, (1 - fx) / 0.55, fy, 1 - fy) / K;
  const id = hash(col, row + 3);
  let alb: RGB = lerp3([34, 54, 56], [52, 76, 76], id);
  alb = mul3(alb, 0.85 + 0.25 * fbm(p[0] * 4, p[2] * 4, 3));
  let c = mul3(alb, 0.55 + 0.45 * smooth(0, 0.1, ed));
  // each stone's rounded top catches the moon; pitted faces
  c = add3(c, [30, 60, 60], smooth(0.55, 0.95, fy) * smooth(0, 0.05, ed));
  if (fbm(p[0] * 10 + id * 4, p[2] * 10, 2) > 0.74) c = mul3(c, 0.84);
  if (ed < 0.025) c = mul3(c, 0.4);
  // its top: a lit edge from the moon behind
  c = add3(c, [40, 80, 80], smooth(WALL_H - 0.06, WALL_H, p[2]));
  return c;
}
/** The sky: deep blue-green night, a mottle of thin cloud, a few stars. */
function sky(x: number, y: number): RGB {
  const sk = fbm(x * 0.01 + 7, y * 0.025, 3);
  let c: RGB = lerp3([6, 22, 28], [18, 44, 50], 0.5 * sk + 0.5 * smooth(0, 160, y));
  // a few crisp-edged bands of thin cloud, moonlit on their tops
  const cl = fbm(x * 0.006 + 3, y * 0.03, 3) + 0.25 * fbm(x * 0.03, y * 0.08, 2);
  const band = smooth(0.62, 0.68, cl);
  c = lerp3(c, lerp3([26, 58, 64], [44, 84, 88], smooth(0.68, 0.85, cl)), band * smooth(10, 50, y));
  // the far trees: round crowns in a row, each its own lump, leafy inside, a cold rim on top
  const cw = 58;
  const ci = Math.floor(x / cw);
  let top = 99;
  for (let j = ci - 1; j <= ci + 1; j++) {
    const r = cw * (0.55 + 0.35 * hash(j, 41));
    const cx = (j + 0.5) * cw + (hash(j, 43) - 0.5) * 24;
    const cy = 88 - 18 * hash(j, 47) + r * 0.55;
    const dx = (x - cx) / r;
    if (Math.abs(dx) < 1) top = Math.min(top, cy - r * Math.sqrt(1 - dx * dx) * 0.8);
  }
  top -= 5 * fbm(x * 0.08, 2, 2);
  if (y > top) {
    const dep = y - top;
    if (dep < 1.6) return [4, 12, 12];
    const lf = fbm(x * 0.09, y * 0.09, 3);
    let t: RGB = lerp3([8, 22, 24], [22, 44, 44], lf);
    t = mul3(t, 0.8 + 0.4 * smooth(0.55, 0.7, fbm(x * 0.2 + 1, y * 0.2, 2)));
    t = add3(t, [40, 90, 90], smooth(7, 1.6, dep) * 0.7);
    return t;
  }
  const st = hash(Math.floor(x / 10), Math.floor(y / 10) + 5);
  if (st > 0.982) {
    const sx = (Math.floor(x / 10) + 0.5) * 10;
    const sy = (Math.floor(y / 10) + 0.5) * 10;
    c = add3(c, [190, 230, 230], smooth(1.6, 0.3, len2(x - sx, y - sy)));
  }
  return c;
}

// ——— tracing ———

const ID_SHELL = 1;
const ID_SLICE = 2;
const ID_HEAD = 3;
const ID_LEGS = 4;
const ID_LET0 = 10;

function tortoiseD(p: V3): number {
  return Math.min(shellD(p), headD(p), legsD(p), sliceD(p));
}
function sceneD(p: V3): number {
  let d = tortoiseD(p);
  for (let i = 0; i < LETTUCES.length; i++) d = Math.min(d, lettuceD(i, p));
  return d;
}

/** Spheres that hold every traced thing: the tortoise (shell, slice, head, legs; all within about 1.35 of its
 *  centre, the slice's tip the highest) and each lettuce (its ruffles within about 1.23 R). */
const BOUNDS: [V3, number][] = [
  [[SC[0] - 0.2, SC[1] - 0.1, 0.55], 1.75],
  ...LETTUCES.map(([c, R]): [V3, number] => [c, R * 1.6]),
];
/** Whether the eye's ray d passes within r of c (ahead of the eye). */
function rayHits(d: V3, c: V3, r: number): boolean {
  const ox = EYE[0] - c[0];
  const oy = EYE[1] - c[1];
  const oz = EYE[2] - c[2];
  const b = ox * d[0] + oy * d[1] + oz * d[2];
  return b * b - (ox * ox + oy * oy + oz * oz - r * r) > 0 && b < 0;
}

function sample(x: number, y: number): Sample | null {
  const d = CAM.ray(x, y);
  // stop at the ground (the step's top, or the soil beside it)
  const tg = d[2] < 0 ? (SOIL_Z - EYE[2]) / d[2] : 30;
  // only march rays that pass near the tortoise or a lettuce (each inside its sphere)
  if (!BOUNDS.some(([c, r]) => rayHits(d, c, r))) return null;
  const t = march(sceneD, EYE, d, 3, Math.min(tg, 30), 0.0008, 200);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
  const n = normalAt(sceneD, p, 0.0012);
  const ds = shellD(p);
  const dh = headD(p);
  const dl = legsD(p);
  const dc = sliceD(p);
  let best = Math.min(ds, dh, dl, dc);
  let id = best === ds ? ID_SHELL : best === dh ? ID_HEAD : best === dl ? ID_LEGS : ID_SLICE;
  for (let i = 0; i < LETTUCES.length; i++) {
    const e = lettuceD(i, p);
    if (e < best) {
      best = e;
      id = ID_LET0 + i;
    }
  }
  let c: RGB;
  if (id === ID_SHELL) {
    const [ring, idx, seam] = plateOf(p);
    c = shadeShell(p, n, d, seam, ring, idx);
  } else if (id === ID_SLICE) {
    c = shadeSlice(p, n, d);
  } else if (id === ID_HEAD || id === ID_LEGS) {
    c = shadeSkin(p, n, d, id === ID_HEAD);
  } else {
    c = shadeLettuce(id - ID_LET0, p, n, d);
  }
  return { id, c };
}

/** The shell's dough: deep in each score white-gold (the heat inside showing through), gold up the score's sides,
 *  each plate's dome a toasted brown crust, darker at its middle, egg-washed (a glossy cold sheen from the moon and a
 *  warm one from the next score). Past 255 on purpose. */
function shadeShell(p: V3, n: V3, d: V3, seam: number, ring: number, idx: number): RGB {
  const id = hash(ring * 17 + idx, 5);
  // the score's heat: deepest in the crack, spreading a little onto each plate's edge
  const s = seam / (0.06 * (0.65 + 0.7 * fbm(p[0] * 2.2 + 4, p[1] * 2.2 + p[2] * 2.2, 2)));
  let c: RGB;
  if (s < 0.25) c = lerp3([760, 640, 380], [640, 420, 170], s / 0.25);
  else if (s < 1) c = lerp3([640, 420, 170], [330, 170, 60], (s - 0.25) / 0.75);
  else {
    // the crust: gold at the plate's edge, toasted brown over its dome, darker and blistered at its middle
    const m = smooth(1, 3.5, s);
    let crust: RGB = lerp3([300, 160, 62], [150, 80, 34], m);
    crust = lerp3(crust, [110, 56, 26], smooth(3, 5, s) * (0.5 + 0.5 * id));
    crust = mul3(crust, 0.86 + 0.24 * fbm(p[0] * 9 + id * 5, p[1] * 9 + p[2] * 9, 3));
    // blisters: a few darker bubbles
    if (fbm(p[0] * 16 + 3, p[2] * 16 + p[1] * 16, 2) > 0.76) crust = mul3(crust, 0.8);
    // toasted creases: a few darker folds where the dough wrinkled as it rose
    const fold = Math.abs(fbm(p[0] * 5 + id * 3, p[1] * 5 + p[2] * 5, 3) - 0.5);
    crust = mul3(crust, 0.72 + 0.28 * smooth(0.0, 0.05, fold));
    const moon = Math.max(0, dot(n, MOON));
    // the dome's own shade: full on its crown, falling off round its sides and under its rim
    c = mul3(crust, (0.45 + 0.65 * smooth(-0.4, 0.85, n[2])) * (0.8 + 0.3 * moon));
    // the neighbouring scores' light on it
    c = add3(c, [220, 120, 40], glow(p, n, 0.2) * 0.35);
  }
  // where the slice pushes up through it, the dough is split and hot
  sliceF(p);
  const near = Math.max(Math.abs(sq[0]) - SL_W - 0.02, Math.abs(sq[2]) - 0.05);
  if (near < 0.07) c = lerp3(c, [720, 560, 300], smooth(0.07, 0.0, near));
  // egg wash: a crisp cold sheen and a warm one
  const r = reflect(d, n);
  c = add3(c, [110, 170, 170], 0.7 * smooth(0.85, 0.95, dot(r, MOON)));
  c = add3(c, [260, 200, 120], 0.5 * smooth(0.9, 0.97, dot(r, unit([-0.3, -0.6, 0.75]))) * smooth(0.6, 1.5, s));
  return c;
}

/** The slice's three pepperoni: (across, up) in its frame. */
const PEPS: [number, number][] = [
  [-0.1, 0.16],
  [0.12, 0.24],
  [0.0, 0.44],
];

/** The slice: its front sauce and bubbling golden cheese with three pepperoni, its cut sides the glowing dough
 *  (white-gold: it's still rising), its crust a puffed gold roll; the back plain dough. */
function shadeSlice(p: V3, n: V3, d: V3): RGB {
  sliceF(p);
  const w = sq[0];
  const s = sq[1];
  const t = sq[2];
  const moon = Math.max(0, dot(n, MOON));
  const lit = glow(p, n, 0.3);
  const side = (SL_W * (1 - s / SL_H) - Math.abs(w)) * (SL_H / SL_E);
  // the crust roll
  if (s < 0.07 && Math.abs(w) < SL_W + 0.06) {
    let c: RGB = lerp3([300, 170, 60], [480, 320, 130], clamp(lit * 1.5 + 0.3 * moon, 0, 1));
    c = mul3(c, 0.85 + 0.25 * fbm(w * 30, t * 30, 2));
    return c;
  }
  // the cut sides and the back: the rising dough, hot
  if (t < SL_T - 0.012 || side < 0.02) {
    const base = smooth(0.25, 0.0, s);
    let c: RGB = lerp3([300, 170, 64], [420, 260, 100], fbm(w * 24, s * 24, 2));
    c = mul3(c, 0.6 + 0.5 * lit + 0.25 * moon);
    return lerp3(c, [740, 600, 340], base * 0.85);
  }
  // the front: sauce at the edges, cheese, pepperoni
  const cheese = fbm(w * 9 + 2, s * 9, 3);
  let c: RGB =
    cheese > 0.4 && side > 0.035 + 0.02 * fbm(w * 30, s * 30, 1)
      ? lerp3([340, 230, 80], [470, 350, 140], smooth(0.4, 0.72, cheese))
      : lerp3([230, 46, 24], [280, 70, 34], fbm(w * 18, s * 18, 2));
  if (fbm(w * 26 + 5, s * 26, 2) > 0.68 && cheese > 0.45) c = lerp3(c, [300, 170, 60], 0.6);
  for (const [pw, ps] of PEPS) {
    const e = len2(w - pw, s - ps);
    if (e < 0.068) {
      c = e > 0.056 ? [140, 30, 18] : lerp3([250, 54, 30], [320, 84, 46], fbm(w * 40, s * 40, 2));
      if (len2(w - pw + 0.02, s - ps - 0.02) < 0.015) c = [420, 260, 200];
    }
  }
  // lit from its base (the hot split it grows out of), cooler towards its tip
  c = mul3(c, (0.55 + 0.35 * moon + 0.22 * Math.min(lit, 1.2)) * (0.8 + 0.4 * smooth(SL_H * 0.8, 0.05, s)));
  // the cut sides' heat on its edge
  c = add3(c, [260, 160, 60], smooth(0.035, 0.02, side) * 0.8);
  const r = reflect(d, n);
  c = add3(c, [200, 200, 180], 0.55 * smooth(0.88, 0.96, dot(r, MOON)));
  return c;
}

/** Tortoise skin: olive-grey, in big scales (each a little domed, its edge dark); lit gold on top by the shell's
 *  glow, the night's blue-green in its shade. An eye on the head. */
function shadeSkin(p: V3, n: V3, d: V3, head: boolean): RGB {
  const k = head ? 15 : 10;
  const x = (p[0] + p[2] * 0.6) * k;
  const y = (p[1] - p[2] * 0.4) * k;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let d1 = 9;
  let d2 = 9;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const cx = ix + i + 0.2 + 0.6 * hash(ix + i, iy + j + 70);
      const cy = iy + j + 0.2 + 0.6 * hash(iy + j + 90, ix + i);
      const e = len2(x - cx, y - cy);
      if (e < d1) {
        d2 = d1;
        d1 = e;
      } else if (e < d2) d2 = e;
    }
  const edge = d2 - d1;
  let alb: RGB = lerp3([92, 96, 66], [140, 136, 92], fbm(p[0] * 5, p[2] * 5 + p[1] * 5, 2));
  alb = mul3(alb, 0.5 + 0.6 * smooth(0, 0.3, edge) * (0.8 + 0.4 * smooth(0.6, 0.1, d1)));
  const lit = glow(p, n, 0.2);
  const moon = Math.max(0, dot(n, MOON));
  let c = goldOn(alb, lit * 1.1, 0.2 + 0.4 * moon, FILL);
  const nv = Math.max(0, -dot(n, d));
  c = add3(c, [360, 240, 110], Math.min(1, lit * 1.8) * (1 - nv) ** 1.8);
  if (head) {
    // the eye: dark, glossy, a gold glint from the shell and a cold one from the moon
    const ex = HEAD[0] + HX * 0.1 - HY * 0.14;
    const ey = HEAD[1] + HY * 0.1 + HX * 0.14;
    const e = len3(p[0] - ex, p[1] - ey, p[2] - HEAD[2] - 0.07);
    if (e < 0.06) {
      c = e > 0.048 ? [30, 24, 16] : [26, 20, 14];
      if (len3(p[0] - ex + 0.02, p[1] - ey + 0.025, p[2] - HEAD[2] - 0.1) < 0.02) c = [600, 520, 360];
    }
    // the mouth: a dark line along the beak
    const u = (p[0] - HEAD[0]) * HX + (p[1] - HEAD[1]) * HY;
    if (u > 0.12 && Math.abs(p[2] - HEAD[2] + 0.04 + 0.12 * (u - 0.12)) < 0.008) c = mul3(c, 0.3);
  }
  return c;
}

/** A lettuce: crisp ruffled leaves, pale at their ribs, dark between; the shell's gold rimming the side to it, the
 *  night's blue-green on the rest. */
function shadeLettuce(i: number, p: V3, n: V3, d: V3): RGB {
  const [c0] = LETTUCES[i];
  const a = Math.atan2(p[1] - c0[1], p[0] - c0[0]);
  const rib = Math.abs(Math.sin(a * 7 + i * 1.3));
  const tone = smooth(0.2, 1, p[2] - c0[2] + 0.3) * 0.6 + 0.4 * fbm(p[0] * 6, p[1] * 6 + p[2] * 6, 2);
  let alb: RGB = lerp3([38, 82, 40], [96, 140, 66], tone);
  alb = lerp3(alb, [170, 210, 130], smooth(0.08, 0.0, rib) * 0.5);
  const lit = glow(p, n, 0.25);
  const moon = Math.max(0, dot(n, MOON));
  let c = goldOn(alb, lit * 2.1, 0.09 + 0.3 * moon, FILL);
  const nv = Math.max(0, -dot(n, d));
  c = add3(c, [380, 290, 110], Math.min(1, lit * 3.2) * (1 - nv) ** 1.6);
  const r = reflect(d, n);
  c = add3(c, [80, 140, 140], 0.5 * smooth(0.85, 0.95, dot(r, MOON)));
  return c;
}

function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (lo === 0) return 3;
  if (lo === ID_SHELL && hi === ID_SLICE) return 1.4;
  return 2;
}

const [LX, LY] = CAM.proj(LIGHTS[LIGHTS.length - 1]);
const L = keyLight({
  x: LX,
  y: LY,
  col: '#ffb040',
  reach: 290,
  dark: '#03141a',
  fill: '#123a40',
  hot: '#fff0c0',
  rimCol: '#ffd080',
});

export const PROOF_CARD: CardSceneSpec = {
  id: 'proof',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 168, r: 112 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, backPx);
        L.surround(ctx, 0.2);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 3, sample, inkW, hex(INK), 160);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.1, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.5),
};

registerCardScene(PROOF_CARD);
