// Sugar High's card (Common: a still; Common batch 49, the gate's SU10, the sugar-bowl battery; shipped by the
// Commons technique study 2, 2026-12-20). The card charges the Peel Slam faster for a little less damage, so the
// picture is sugar as charge: in a dark hotel tearoom at night, on a walnut tea trolley with a brass rail, a squat
// glazed sugar bowl is a battery, a brass + terminal on its domed lid and four wide hot-pink charge bars on its belly,
// glowing white-pink and lighting the whole glaze: full. A sugar cube sits on its saucer, a cobalt teacup beside it.
// No foot, no spoon.
//
// Lit with the kit's lighting pass (keyLight): the bars are the only light and the brightest read, white-pink in their
// hearts. The glaze is shaded as one smooth form (form.ts: a broad ramp from white-pink through hot pink and raspberry
// to a wine-plum shade side, one crisp terminator down its right; never stepped bands, which read as painted pink),
// with a crisp window highlight and a lamp glint, so it reads as china, and a chip out of the lid's rim (its own
// inked part, a cream bisque face). Its light lands as it would on what is close: a pool on the walnut falling off
// smoothly with a crisp hotter core, the grain through it; hard pink rims on the saucers, the cup and the rail's
// brass; one hard mirrored band of the bowl in the cup's cobalt glaze; the sugar cube's near faces; the teal silk wall
// and its damask. The counter colour is the tearoom's night teal.
//
// Per pixel in one 3D scene, traced with march.ts and inked: the trolley's walnut top, the wall (analytic planes,
// shaded with the solids' shadows), the bowl (its body with the battery's window and bars, a relief read from a small
// map painted first; its lid, chip and terminal), the saucers, the cup, the sugar cube and the rail on its posts.
//
// Scale: the bowl, saucer to terminal, about 160 tall, about half the frame's height.

import { type CardSceneSpec } from '../../art/scene/card';
import { dither, formTone, rampOf } from '../../art/scene/form';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, camera, march, normalAt, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hex, lerp3, mul3, smooth } from '../../art/scene/pixels';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#0c0609';
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
const nrm = (v: V3): V3 => {
  const l = len3(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const reflect = (d: V3, n: V3): V3 => {
  const k = 2 * dot(d, n);
  return [d[0] - k * n[0], d[1] - k * n[1], d[2] - k * n[2]];
};
const wrapA = (a: number): number => (a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a);

// ——— the camera (world units: z up, y away; the trolley's top at z = 0) ———

const CAM = camera({ cx: 268, cy: 252, k: 760, pitch: (9 * Math.PI) / 180, dist: 7 });
const EYE = CAM.eye;

// ——— the bowl on its saucer ———

const BX = -0.22;
const BY = 0.05;
const SC_H = 0.09;
const SC_R = 1.2;
const BR = 0.86;
const BH = 0.84;
const B0 = SC_H + 0.01;
/** The body's radius at height z above its foot: a squat drum, its belly a little full, drawn in to a foot ring. */
function bodyR(z: number): number {
  const t = clamp(z / BH, 0, 1);
  let r = BR * (0.9 + 0.1 * Math.sin(Math.PI * t ** 0.9));
  if (z < 0.08) r -= (0.08 - z) * 1.2;
  return r;
}
/** A saucer: a shallow dish with a raised well and a rolled rim. */
function saucerD(p: V3, cx: number, cy: number, r: number, h: number): number {
  const q = len2(p[0] - cx, p[1] - cy);
  const z = p[2];
  // its top dips a little towards the well; its underside on a foot
  const top = h * (0.55 + 0.45 * smooth(r * 0.55, r * 0.95, q));
  const s = Math.max(q - r, z - top, -z + 0.015 * smooth(r * 0.6, r, q));
  return s - 0.018;
}

// the battery's face: a window (a rounded frame raised round it) and four bars, read from a map over (arc, height)
const FA_TH = -Math.PI / 2 + 0.1;
const FA_Z = 0.42;
const FA_HU = 0.5;
const FA_HV = 0.36;
const FM_W = 200;
const FM_H = 144;
/** Per texel: the relief's height (0…1), and what it is: 0 glaze, 1 the frame, 2 the window's ground, 3…6 a bar. */
let faceH: Float32Array | null = null;
let faceK: Uint8Array | null = null;
const BAR_N = 4;
/** The window's half width and half height, its corners' radius; the bars' margin, height and gap. */
const WU = 0.29;
const WV = 0.3;
const RR = 0.07;
const BAR_M = 0.05;
const BAR_G = 0.035;
const BAR_H = (2 * (WV - BAR_M) - (BAR_N - 1) * BAR_G) / BAR_N;
function faceShape(u: number, v: number): [number, number] {
  // the window: a rounded rectangle; its frame a raised band round it
  const qx = Math.abs(u) - WU + RR;
  const qy = Math.abs(v + 0.02) - WV + RR;
  let sd = len2(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - RR;
  // the battery's nub on top of the window: a short tab
  const nx = Math.abs(u) - 0.09;
  const ny = Math.abs(v - WV + 0.02 - 0.035) - 0.035;
  const nub = len2(Math.max(nx, 0), Math.max(ny, 0)) + Math.min(Math.max(nx, ny), 0) - 0.01;
  sd = Math.min(sd, nub);
  if (sd > 0.06) return [0, 0];
  if (sd > 0 || nub < 0) {
    // the frame: a rounded bead (the nub raised solid)
    if (nub < 0) return [1, 1];
    const x = (sd - 0.03) / 0.03;
    return [Math.sqrt(Math.max(0, 1 - x * x)), 1];
  }
  // the bars: four wide ones stacked, a gap between
  const inner = -sd;
  const vb = v + 0.02 + WV - BAR_M;
  const k = Math.floor(vb / (BAR_H + BAR_G));
  const fv = vb - k * (BAR_H + BAR_G);
  if (inner > BAR_M - 0.005 && k >= 0 && k < BAR_N && fv < BAR_H && Math.abs(u) < WU - BAR_M) {
    const e = Math.min(fv, BAR_H - fv, WU - BAR_M - Math.abs(u));
    return [0.3 + 0.25 * smooth(0, 0.02, e), 3 + (BAR_N - 1 - k)];
  }
  return [0, 2];
}
function paintFace(): void {
  const h = new Float32Array(FM_W * FM_H);
  const k = new Uint8Array(FM_W * FM_H);
  for (let j = 0; j < FM_H; j++) {
    const v = FA_HV - (j / (FM_H - 1)) * 2 * FA_HV;
    for (let i = 0; i < FM_W; i++) {
      const u = (i / (FM_W - 1)) * 2 * FA_HU - FA_HU;
      const [hh, kk] = faceShape(u, v);
      h[j * FM_W + i] = hh;
      k[j * FM_W + i] = kk;
    }
  }
  faceH = h;
  faceK = k;
}
const fq = { u: 0, v: 0, on: false };
/** The battery face's coordinates at a point on the body (into fq). */
function faceUV(p: V3): void {
  const x = p[0] - BX;
  const y = p[1] - BY;
  const z = p[2] - B0;
  fq.on = false;
  if (y > -0.3 || z < FA_Z - FA_HV || z > FA_Z + FA_HV) return;
  fq.u = wrapA(Math.atan2(y, x) - FA_TH) * BR;
  fq.v = z - FA_Z;
  fq.on = Math.abs(fq.u) < FA_HU;
}
function faceAt(): number {
  if (!fq.on || !faceH) return 0;
  const fx = ((fq.u + FA_HU) / (2 * FA_HU)) * (FM_W - 1);
  const fy = ((FA_HV - fq.v) / (2 * FA_HV)) * (FM_H - 1);
  if (fx < 0 || fy < 0 || fx >= FM_W - 1 || fy >= FM_H - 1) return 0;
  const i = fx | 0;
  const j = fy | 0;
  const a = fx - i;
  const b = fy - j;
  const q = j * FM_W + i;
  const m = faceH;
  return (m[q] * (1 - a) + m[q + 1] * a) * (1 - b) + (m[q + FM_W] * (1 - a) + m[q + FM_W + 1] * a) * b;
}
function faceKind(): number {
  if (!fq.on || !faceK) return 0;
  const i = Math.round(((fq.u + FA_HU) / (2 * FA_HU)) * (FM_W - 1));
  const j = Math.round(((FA_HV - fq.v) / (2 * FA_HV)) * (FM_H - 1));
  if (i < 0 || j < 0 || i >= FM_W || j >= FM_H) return 0;
  return faceK[j * FM_W + i];
}
const FACE_D = 0.03;
function bodyD(p: V3): number {
  const x = p[0] - BX;
  const y = p[1] - BY;
  const z = p[2] - B0;
  let d = (len2(x, y) - bodyR(z)) * 0.92;
  faceUV(p);
  if (fq.on) d -= faceAt() * FACE_D;
  return Math.max(d, -z, z - BH);
}
const RIM_R = BR * 0.86;
function rimD(p: V3): number {
  return len2(len2(p[0] - BX, p[1] - BY) - RIM_R, p[2] - B0 - BH + 0.01) - 0.055;
}
const LID_Z = B0 + BH + 0.02;
/** The chip off the lid's rim: a bite out of the flange at the front left. */
const CHIP: V3 = [BX + Math.cos(-2.05) * (RIM_R + 0.1), BY + Math.sin(-2.05) * (RIM_R + 0.1), LID_Z + 0.04];
const CHIP_R = 0.34;
/** The chip's bite: the distance to its (squashed) ball, cut out of the lid, its broken face where it's under 0. */
const chipD = (p: V3): number => len3(p[0] - CHIP[0], p[1] - CHIP[1], (p[2] - CHIP[2]) * 1.3) - CHIP_R;
function lidD(p: V3): number {
  const x = p[0] - BX;
  const y = p[1] - BY;
  const z = p[2] - LID_Z;
  const r = len2(x, y);
  const fl = len2(Math.max(r - RIM_R + 0.02, 0), Math.max(Math.abs(z - 0.035) - 0.03, 0)) - 0.025;
  const rx = RIM_R - 0.08;
  const dome = Math.max((len3(x / rx, y / rx, z / 0.34) - 1) * Math.min(rx, 0.34), -z);
  const lid = Math.min(fl, dome);
  // the chip: a shallow conchoidal bite
  return Math.max(lid, -chipD(p));
}
/** The bowl's two ears: thick china loops on its sides. */
const EAR_Z = B0 + 0.56;
function earD(p: V3): number {
  const x = p[0] - BX;
  const y = p[1] - BY;
  const ax = Math.abs(x) - bodyR(EAR_Z - B0) - 0.06;
  const z = p[2] - EAR_Z;
  const loop = len2(len2(ax, z) - 0.12, y * 0.9) - 0.045;
  return Math.max(loop, -ax - 0.06);
}
/** The brass + terminal: a short drum on the dome's crown, a domed cap. */
const TM_Z = LID_Z + 0.32;
function termD(p: V3): number {
  const r = len2(p[0] - BX, p[1] - BY);
  const z = p[2] - TM_Z;
  // a battery's terminal: a short drum, a rounded cap
  const drum = len2(Math.max(r - 0.14, 0), Math.max(Math.abs(z - 0.04) - 0.07, 0)) - 0.02;
  const cap = Math.max(len3(p[0] - BX, p[1] - BY, (z - 0.1) * 2.4) - 0.13, 0.08 - z);
  return Math.min(drum, cap);
}
/** The + inlaid in gilt on the dome's front, under the terminal: is the point on it? (In the dome's front view.) */
function onPlus(p: V3): boolean {
  if (p[1] - BY > -0.15) return false;
  const u = Math.abs(p[0] - BX - 0.0);
  const v = Math.abs(p[2] - (LID_Z + 0.17));
  return (u < 0.1 && v < 0.032) || (u < 0.032 && v < 0.1);
}

// ——— the sugar cube on the bowl's saucer ———

const CU_S = 0.15;
const CU: V3 = [BX - 0.66, BY - 0.74, SC_H * 0.62 + CU_S];
const CU_YAW = -0.93;
const CU_C = Math.cos(CU_YAW);
const CU_S2 = Math.sin(CU_YAW);
function cubeD(p: V3): number {
  const x = p[0] - CU[0];
  const y = p[1] - CU[1];
  const lx = x * CU_C + y * CU_S2;
  const ly = -x * CU_S2 + y * CU_C;
  const r = 0.016;
  const qx = Math.abs(lx) - CU_S + r;
  const qy = Math.abs(ly) - CU_S + r;
  const qz = Math.abs(p[2] - CU[2]) - CU_S + r;
  return len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
}

// ——— the teacup on its saucer, to the right ———

const CX = 1.32;
const CY = 0.42;
const CS_R = 0.78;
const CS_H = 0.07;
const CP_R = 0.47;
const CP_H = 0.48;
const CP_Z = CS_H * 0.6;
/** The cup: a bowl flaring from a narrow foot to its rim, a hollow inside. */
function cupR(z: number): number {
  const t = clamp(z / CP_H, 0, 1);
  return CP_R * (0.56 + 0.44 * Math.sin((Math.PI / 2) * t ** 0.75));
}
function cupD(p: V3): number {
  const x = p[0] - CX;
  const y = p[1] - CY;
  const z = p[2] - CP_Z;
  const r = len2(x, y);
  const outer = Math.max((r - cupR(z)) * 0.85, -z, z - CP_H);
  const inner = Math.max((r - cupR(z) + 0.04) * 0.85, 0.06 - z);
  let d = Math.max(outer, -inner);
  // the rim rolled round
  d = Math.min(d, len2(r - cupR(CP_H) + 0.02, z - CP_H) - 0.024);
  // the handle: a thick loop on its right
  const hx = x - cupR(0.62 * CP_H) - 0.1;
  const hz = z - 0.26;
  const loop = len2(len2(hx, hz) - 0.12, y) - 0.042;
  return Math.min(d, Math.max(loop, -(x - cupR(0.6 * CP_H) + 0.02)));
}

// ——— the brass rail along the trolley's back, on two posts ———

const RL_Y = 1.35;
const RL_Z = 0.62;
const RL_R = 0.075;
const POSTS = [-1.9, 2.6];
function railD(p: V3): number {
  const tube = len2(p[1] - RL_Y, p[2] - RL_Z) - RL_R;
  let d = tube;
  for (const px of POSTS) {
    const r = len2(p[0] - px, p[1] - RL_Y);
    const post = Math.max(r - 0.065, p[2] - RL_Z);
    const ball = len3(p[0] - px, p[1] - RL_Y, p[2] - RL_Z) - 0.1;
    const foot = len3(p[0] - px, p[1] - RL_Y, (p[2] - 0.03) * 2) - 0.12;
    d = Math.min(d, post, ball, foot);
  }
  return d;
}

// ——— the light: the bars, and the whole lit glaze round them ———

const PINK: RGB = [1.0, 0.42, 0.66];
const LZ = [0.25, 0.5, 0.75];
const LW = [1.0, 1.1, 0.8];
/** How much a ball shades the segment p→l: 0 clear … 1 blocked, soft at the edge. */
function ballBlocks(p: V3, l: V3, c: V3, r: number): number {
  const dx = l[0] - p[0];
  const dy = l[1] - p[1];
  const dz = l[2] - p[2];
  const L2 = dx * dx + dy * dy + dz * dz;
  const t = clamp(((c[0] - p[0]) * dx + (c[1] - p[1]) * dy + (c[2] - p[2]) * dz) / L2, 0, 1);
  if (t <= 0.001 || t >= 0.999) return 0;
  const d = len3(p[0] + dx * t - c[0], p[1] + dy * t - c[1], p[2] + dz * t - c[2]);
  return 1 - smooth(r * 0.85, r * 1.03, d);
}
const CUP_BALL: V3 = [CX, CY, CP_Z + CP_H * 0.5];
/** The bowl's light at p (normal n): from points on its skin facing p (the front, with the bars, the strongest), N·L
 *  over an inverse square, `shadows` tested against the cup and the cube. */
function bowlLight(p: V3, n: V3, wrap: number, shadows: boolean): number {
  const ox = p[0] - BX;
  const oy = p[1] - BY;
  const ol = len2(ox, oy) || 1;
  const ux = ox / ol;
  const uy = oy / ol;
  // the bars face the front: the light strongest towards it
  const front = 0.55 + 0.45 * clamp(-uy * 0.9 + 0.2, 0, 1);
  let s = 0;
  for (let i = 0; i < LZ.length; i++) {
    const lz = B0 + LZ[i];
    const lr = bodyR(LZ[i]) * 0.92;
    const lp: V3 = [BX + ux * lr, BY + uy * lr, lz];
    const dx = lp[0] - p[0];
    const dy = lp[1] - p[1];
    const dz = lp[2] - p[2];
    const d2 = dx * dx + dy * dy + dz * dz;
    const nl = (n[0] * dx + n[1] * dy + n[2] * dz) / (Math.sqrt(d2) || 1);
    let k = (LW[i] * clamp((nl + wrap) / (1 + wrap), 0, 1)) / (0.3 + 0.7 * d2);
    if (k <= 0) continue;
    if (shadows) {
      let sh = p[0] > 0.9 ? ballBlocks(p, lp, CUP_BALL, CP_R * 0.95) : 0;
      if (sh < 1 && p[0] < BX - 0.6) sh = Math.max(sh, ballBlocks(p, lp, CU, CU_S * 1.2));
      k *= 1 - sh;
    }
    s += k;
  }
  return (s * front) / 1.5;
}
/** A material lit by the bowl (strength w) and the tearoom's teal night fill. */
const lit = (alb: RGB, w: number, fill: number): RGB => [
  alb[0] * (0.04 + fill * 0.14 + 2.7 * w * PINK[0]),
  alb[1] * (0.06 + fill * 0.3 + 2.7 * w * PINK[1]),
  alb[2] * (0.08 + fill * 0.36 + 2.7 * w * PINK[2]),
];
/** A hard pink rim where a surface turns from us towards the bowl. */
function rimOf(p: V3, n: V3, d: V3, k: number): number {
  const nv = Math.max(0, -dot(d, n));
  const ex = BX - p[0];
  const ey = BY - 0.3 - p[1];
  const ez = B0 + 0.45 - p[2];
  const el = len3(ex, ey, ez) || 1;
  const nl = n[0] * (ex / el) + n[1] * (ey / el) + n[2] * (ez / el);
  // (not on what faces up: a flat top seen edge-on isn't a rim)
  return k * smooth(0.1, 0.45, nl) * smooth(0.6, 0.25, nv) * (1 - smooth(0.55, 0.9, n[2]));
}
/** Is the ray from p along rv seen hitting the bowl (an upright cylinder from its foot to its lid)? 0…1, hard-edged. */
function bowlInMirror(p: V3, rv: V3): number {
  const ox = p[0] - BX;
  const oy = p[1] - BY;
  const a = rv[0] * rv[0] + rv[1] * rv[1];
  if (a < 1e-6) return 0;
  const b = ox * rv[0] + oy * rv[1];
  if (b > 0) return 0;
  const t = -b / a;
  const d = Math.sqrt(Math.max(0, ox * ox + oy * oy - (b * b) / a));
  const z = p[2] + rv[2] * t;
  return (1 - smooth(BR * 0.8, BR * 0.95, d)) * smooth(B0, B0 + 0.08, z) * smooth(LID_Z + 0.2, LID_Z + 0.05, z);
}

const BOWL_BALL: V3 = [BX, BY, B0 + 0.5];
/** The bowl seen as a ball in a mirror ray from p along rv: 1 inside its disc, a hard edge. */
function bowlBall(p: V3, rv: V3): number {
  const ox = BOWL_BALL[0] - p[0];
  const oy = BOWL_BALL[1] - p[1];
  const oz = BOWL_BALL[2] - p[2];
  const dd = len3(ox, oy, oz) || 1;
  const c = (rv[0] * ox + rv[1] * oy + rv[2] * oz) / dd;
  const cr = Math.sqrt(Math.max(0, 1 - (BR * BR) / (dd * dd)));
  return smooth(cr - 0.004, cr + 0.004, c);
}

// ——— the room: the trolley's walnut top, the tearoom's wall ———

const WALL_Y = 2.3;

/** Walnut, French-polished: a broad figured grain across the trolley, the bowl's pool falling off smoothly through
 *  it, its glow mirrored in the polish. */
function shadeTop(p: V3, d: V3): RGB {
  const n: V3 = [0, 0, 1];
  const gr = Math.sin(p[1] * 5 + fbm(p[0] * 0.5, p[1] * 1.4, 3) * 5 + p[0] * 0.3);
  const f = fbm(p[0] * 1.6 + 3, p[1] * 4, 3);
  const alb: RGB = mul3(lerp3([24, 11, 6], [112, 62, 32], 0.5 + 0.5 * gr), 0.8 + 0.4 * f);
  const w = bowlLight(p, n, 0.04, true);
  // the pool falls off smoothly (no flat steps), the walnut's figure showing through it all the way in
  const pool = 1 - Math.exp(-w * 2.2);
  let c = lit(alb, pool * 1.1, 1.3);
  c = add3(c, [120, 26, 64], pool * pool * (0.55 + 0.45 * (0.5 + 0.5 * gr)));
  // its hot core: a crisp-edged brighter pool right under the bars, the grain still running through it
  c = add3(c, [230, 60, 130], smooth(0.62, 0.66, pool) * (0.7 + 0.3 * gr));
  // the saucers' and the cube's contact darks
  const sc = len2(p[0] - BX, p[1] - BY) - SC_R * 0.97;
  const cc = len2(p[0] - CX, p[1] - CY) - CS_R * 0.97;
  c = mul3(c, (0.22 + 0.78 * smooth(0, 0.12, sc)) * (0.22 + 0.78 * smooth(0, 0.12, cc)));
  // the polish in the dark: the figured grain picked out by the room's teal night, so no corner is dead black
  c = add3(c, [alb[0] * 0.5 + 10, alb[1] * 0.55 + 16, alb[2] * 0.6 + 20], 0.5 + 0.5 * f);
  // the near polish outside the pool: its figure picked out, a few long streaks of the room's window in it
  const out = 1 - pool;
  c = add3(c, [alb[0] * 0.6, alb[1] * 0.5, alb[2] * 0.45], out * (0.5 + 0.5 * gr) * 0.8);
  c = add3(c, [46, 52, 66], out * smooth(0.93, 0.97, Math.sin(p[0] * 2.1 + p[1] * 0.4 + fbm(p[0], p[1] * 3, 2) * 2)));
  // the polish: the bowl mirrored (its glow, hard-edged, the grain breaking it), the dark room elsewhere
  const rv = reflect(d, n);
  const m = bowlInMirror(p, rv);
  const near = 1 - smooth(0.9, 1.6, len2(p[0] - BX, p[1] - BY));
  if (m > 0 && near > 0) c = add3(c, [300, 110, 170], smooth(0.3, 0.6, m) * (0.5 + 0.3 * gr) * near);
  return c;
}
/** The tearoom's wall: teal silk in broad stripes, a damask medallion woven into each wide one (a close dark, its
 *  satin catching the light), a dado rail and walnut dado; the bowl's light falling off smoothly up and across it. */
function shadeWall(p: V3): RGB {
  const n: V3 = [0, -1, 0];
  const DADO = 0.9;
  let alb: RGB;
  let sheen = 0;
  let motif = 0;
  if (p[2] > DADO + 0.08) {
    const sw = 0.42;
    const k = Math.floor(p[0] / sw);
    const fu = p[0] / sw - k;
    const wide = (k & 1) === 0;
    alb = wide ? [22, 60, 66] : [14, 40, 46];
    if (Math.min(fu, 1 - fu) < 0.035) alb = [10, 26, 30];
    if (wide) {
      // the damask: a six-lobed medallion a stripe wide, one above another, its satin face a step lighter
      const v = (p[2] - DADO) / 0.95;
      const fv = v - Math.floor(v) - 0.5;
      const du = (fu - 0.5) * 2 * 0.42 / 0.95;
      const r = Math.hypot(du, fv * 1.25);
      const th = Math.atan2(fv, du);
      const edge = 0.3 + 0.07 * Math.cos(th * 6) - r;
      motif = smooth(-0.012, 0.012, edge) * (0.6 + 0.4 * smooth(0.02, -0.02, r - 0.1 - 0.04 * Math.cos(th * 3)));
      alb = lerp3(alb, [40, 98, 102], motif * 0.75);
    }
    sheen = 0.5 + 0.5 * Math.sin(p[2] * 2.2 + fbm(p[0] * 0.8, p[2] * 0.8, 2) * 3);
    alb = mul3(alb, 0.85 + 0.25 * sheen);
  } else if (p[2] > DADO) {
    alb = [76, 44, 24];
  } else {
    const gr = Math.sin(p[2] * 9 + fbm(p[0] * 1.4, p[2] * 3, 2) * 4);
    alb = mul3(lerp3([30, 16, 9], [52, 28, 14], 0.5 + 0.5 * gr), 1);
    const fx = p[0] / 1.3 - Math.floor(p[0] / 1.3);
    if (Math.min(fx, 1 - fx) < 0.04 || p[2] > DADO - 0.08) alb = mul3(alb, 0.55);
  }
  // the bowl's light, smooth, falling away up the wall (the bowl sits low)
  const sz = p[2] > DADO ? Math.min(p[2], 1.2) : p[2];
  const w = bowlLight([p[0], p[1], sz], n, 0.1, false) * (0.45 + 0.55 * smooth(2.5, 0.9, p[2]));
  const wl = 1 - Math.exp(-w * 3.4);
  let c = lit(alb, wl * 1.3, 0.7);
  // the silk's satin (and the damask's woven face) catches the pink harder
  c = add3(c, [240, 80, 150], wl * (0.06 + sheen * 0.22 + motif * 0.4));
  if (p[2] > DADO && p[2] <= DADO + 0.08) c = add3(c, [420, 180, 260], smooth(DADO + 0.04, DADO + 0.07, p[2]) * clamp(w * 6, 0, 1) * 0.7);
  c = add3(c, [8, 18, 22], 1);
  return c;
}

// ——— the solids' shading ———

const GLINT = nrm([-0.9, -0.1, 0.42]);
const GL_U = nrm([GLINT[1], -GLINT[0], 0]);
const GL_V: V3 = [
  GLINT[1] * GL_U[2] - GLINT[2] * GL_U[1],
  GLINT[2] * GL_U[0] - GLINT[0] * GL_U[2],
  GLINT[0] * GL_U[1] - GLINT[1] * GL_U[0],
];
/** The tearoom's tall window seen in a glaze along rv: a sash of four panes, hard-edged (0…1). */
function windowIn(rv: V3): number {
  const k = dot(rv, GLINT);
  if (k < 0.9) return 0;
  const u = dot(rv, GL_U) / k;
  const v = dot(rv, GL_V) / k;
  const fr = Math.max(Math.abs(u) / 0.17, Math.abs(v) / 0.3);
  if (fr > 1) return 0;
  if (Math.abs(u) < 0.013 || Math.abs(v) < 0.013) return 0.1;
  return smooth(1, 0.9, fr);
}

const KEY_D = nrm([-0.55, -0.55, 0.62]);
const GLAZE_FORM = { key: KEY_D, at: 0.16, edge: 0.06, shadeTop: 0.3, drop: 0.14, crown: 0.97, ease: 1.0, bounce: 0.3 };
/** Cream china lit pink from within: white-pink at its crown, hot pink, raspberry, a wine-plum shade, its foot dark. */
const GLAZE = rampOf([
  [0, [12, 4, 20]],
  [0.15, [40, 10, 62]],
  [0.3, [104, 18, 92]],
  [0.48, [214, 46, 112]],
  [0.66, [300, 84, 140]],
  [0.84, [340, 110, 165]],
  [1, [450, 260, 315]],
]);
/** The bowl's glaze: cream china lit hot pink from the bars within, one smooth form from white-pink round them to a
 *  wine-plum shade side and foot; the window highlight and glint, the dark glaze edge round the chip. The bars:
 *  white-pink hearts. */
function shadeBowl(p: V3, n: V3, d: V3, part: number): RGB {
  const nv = Math.max(0, -dot(d, n));
  const x = p[0] - BX;
  const y = p[1] - BY;
  const z = p[2] - B0;
  const th = Math.atan2(y, x);
  // how near the bars (the front of the belly) a point is: the glow spreads from them through the glaze
  const da = Math.abs(wrapA(th - FA_TH));
  const near = part === ID_BODY ? Math.exp(-da * da * 4) * (1 - 0.6 * smooth(0.2, 0.6, Math.abs(z - FA_Z))) : 0;
  // one smooth form (form.ts): a broad ramp lit from the key (up and left, towards the room's window) and the bars'
  // glow, one crisp terminator down the right third, the shade side falling to a deep wine-plum, never bands
  let t = formTone(n, GLAZE_FORM, nv);
  t += 0.2 * near * smooth(-0.2, 0.3, dot(n, KEY_D)) + (part === ID_LID ? 0.04 : 0);
  if (part === ID_BODY) t -= 0.32 * smooth(0.3, 0.02, z);
  let c = GLAZE(clamp(t, 0, 1));
  // the battery's face
  if (part === ID_BODY || part === ID_BAR) {
    faceUV(p);
    const kind = faceKind();
    if (kind === 1) {
      // the frame: a raised bead of glaze lit hard on its top (from the window) and dark under
      c = mul3(c, 0.7 + 0.6 * smooth(-0.3, 0.6, n[2]));
    } else if (kind === 2) {
      // the window's ground: a deep raspberry glaze the bars glow out of
      c = lerp3([26, 4, 48], [110, 16, 96], smooth(0.4, 0, Math.abs(fq.u) / WU) * 0.5 + 0.2);
    } else if (kind >= 3) {
      // a bar: a white-pink heart, hot pink to its edges
      const vb = fq.v + 0.02 + WV - BAR_M;
      const fv = vb - Math.floor(vb / (BAR_H + BAR_G)) * (BAR_H + BAR_G);
      const e = Math.min(fv / BAR_H, 1 - fv / BAR_H) * 2;
      const eu = (WU - BAR_M - Math.abs(fq.u)) / (WU - BAR_M);
      const hot = clamp(Math.min(e * 1.2, eu * 2.4), 0, 1);
      // hot pink at its edges, a white-pink heart (lit up and left a touch more, as a lit tile)
      c = lerp3([480, 70, 230], [700, 520, 640], smooth(0.35, 0.9, hot));
    }
  }
  // the unglazed foot ring
  if (part === ID_BODY && z < 0.06) c = lerp3(c, [120, 70, 80], 0.6);
  // the chip's dark glaze edge round its notch
  if (part === ID_LID) {
    const ch = chipD(p);
    if (ch < 0.03) c = mul3(c, 0.45 + 0.55 * smooth(0.004, 0.03, ch));
    if (p[2] < LID_Z + 0.02) c = mul3(c, 0.6);
  }
  if (part === ID_RIM) c = mul3(c, 0.8 + 0.3 * smooth(-0.2, 0.8, n[2]));
  // the window highlight, crisp (not on the bars)
  if (part !== ID_BAR) {
    const rv = reflect(d, n);
    c = add3(c, [760, 730, 760], windowIn(rv) * 1.1);
    c = add3(c, [760, 720, 740], smooth(0.9895, 0.9905, dot(rv, LAMP)));
    // one crisp white glint on the upper-left shoulder (the room's lamp over the door)
    c = add3(c, [900, 860, 880], smooth(0.9935, 0.9942, dot(rv, GLINT_L)));
  }
  const dz = dither(p[0] * 90, p[2] * 90);
  return [c[0] + dz, c[1] + dz, c[2] + dz];
}

/** The chip's broken face: dull white bisque, lit from above where it faces up, falling dark inside the notch, a
 *  little rough. */
function shadeChip(p: V3, n: V3): RGB {
  const up = smooth(-0.2, 0.7, n[2]);
  const c = lerp3([110, 50, 56], [540, 450, 360], up * 0.55 + 0.45 * smooth(-0.3, 0.6, dot(n, KEY_D)));
  return mul3(c, 0.86 + 0.24 * fbm(p[0] * 50, p[2] * 50 + p[1] * 30, 2));
}
const LAMP = nrm([0.6, -0.3, 0.75]);
const GLINT_L = nrm([-0.62, -0.55, 0.56]);
/** The trolley's brass (the rail, its posts, the terminal): a mirror of the dark room, the bowl in it as one hard
 *  pink band, a hard pink rim. */
function shadeBrass(p: V3, n: V3, d: V3, k: number): RGB {
  const gold: RGB = [1.0, 0.76, 0.42];
  const rv = reflect(d, n);
  let env: RGB = rv[2] < 0 ? [34, 18, 12] : [14, 26, 30];
  env = add3(env, [120, 140, 150], windowIn(rv) * 0.9);
  let c: RGB = [env[0] * gold[0], env[1] * gold[1], env[2] * gold[2]];
  const m = bowlBall(p, rv);
  c = add3(c, [640, 280, 440], m * k);
  // the brass's own warm body: a mid-tone the highlights sit on
  c = add3(c, [150, 100, 40], 0.6 + 0.4 * smooth(-0.5, 0.8, n[2]));
  // a hard white highlight from the room's lamp high on the right
  c = add3(c, [380, 340, 280], smooth(0.93, 0.96, dot(rv, LAMP)) * 0.9);
  const w = bowlLight(p, n, 0, false);
  c = add3(c, [150 * gold[0], 110 * gold[1], 70 * gold[2]], w * 1.8);
  // the bowl's glow as one hard pink-gold line along the brass (its mirror direction towards the glowing belly)
  const tb = nrm([BX - p[0], BY - 0.4 - p[1], B0 + 0.45 - p[2]]);
  c = add3(c, [820, 330, 500], smooth(0.86, 0.9, dot(rv, tb)) * k);
  // its near side, turned to the bowl, one hard pink line
  c = add3(c, [820, 260, 480], smooth(0.9, 0.94, dot(n, tb)) * k * 0.8);
  c = add3(c, [700, 300, 440], rimOf(p, n, d, 1.6));
  return c;
}

/** Cream china (the saucers): glossy, lit pink by the bowl, a hard pink rim, the window. */
function shadeChina(p: V3, n: V3, d: V3, cobalt: boolean): RGB {
  const alb: RGB = cobalt ? [70, 108, 226] : [224, 210, 200];
  const w0 = bowlLight(p, n, 0.05, true);
  const wc = Math.min(w0 * (cobalt ? 1.8 : 1), 0.55);
  // (lit smoothly: the bowl's light falling off across it, no steps)
  const w = wc * 0.62 * smooth(0.01, 0.06, w0);
  let c = lit(alb, w * (cobalt ? 3.2 : 1.1), 0.4 * smooth(-0.6, 0.9, n[2]) + (cobalt ? 0.9 : 0.2));
  // the cream turned to the bowl takes its pink
  if (!cobalt) c = add3(c, [280, 70, 160], clamp(w0 * 1.8, 0, 1) * 0.95);
  c = add3(c, [700, 260, 440], rimOf(p, n, d, cobalt ? 2.4 : 2.0));
  const rv = reflect(d, n);
  // the bowl mirrored: on the cobalt, one hard band
  const m = bowlBall(p, rv);
  c = add3(c, cobalt ? [560, 240, 380] : [300, 120, 190], m * (cobalt ? 1 : 0.5));
  // the cobalt lit pink on the side turned to the bowl
  if (cobalt) {
    // cobalt's own mid-tone (the glaze is deep, never navy-black), lighter on the side turned to the bowl
    c = add3(c, [26, 52, 150], 0.45 + 0.55 * smooth(0.4, -0.6, n[0]));
    c = add3(c, [300, 80, 200], clamp(w0 * 2, 0, 1) * 0.9);
    // the side turned to the bowl: one hard pink band down the glaze
    const tb = nrm([BX - p[0], BY - p[1], B0 + 0.45 - p[2]]);
    c = add3(c, [640, 220, 420], smooth(0.35, 0.42, dot(n, tb)) * smooth(-0.2, 0.1, n[2] + 0.3));
  }
  c = add3(c, [300, 320, 340], windowIn(rv) * 0.6);
  return c;
}
/** The cup: cobalt glaze outside, cream inside, a gilt line round its rim. */
function shadeCup(p: V3, n: V3, d: V3): RGB {
  const x = p[0] - CX;
  const y = p[1] - CY;
  const z = p[2] - CP_Z;
  const r = len2(x, y);
  const inside = r < cupR(z) - 0.012 && z > 0.06 && n[0] * x + n[1] * y < 0;
  const gilt = z > CP_H - 0.035;
  if (gilt) {
    const c = shadeBrass(p, n, d, 1.0);
    return add3(c, [200, 150, 80], 0.3);
  }
  return shadeChina(p, n, d, !inside);
}
/** The sugar cube: white sugar grain, its near faces pink from the bowl, its far ones teal. */
function shadeCube(p: V3, n: V3, d: V3): RGB {
  const g = fbm(p[0] * 70 + p[1] * 40, p[2] * 70, 2);
  const alb: RGB = mul3([236, 230, 226], 0.8 + 0.3 * g);
  const w = bowlLight(p, n, 0, false);
  let c = lit(alb, w * 2.4, 0.5 * smooth(-0.6, 0.9, n[2]) + 0.3);
  // white sugar in the shade: the pink saucer's bounce and the room's teal keep it pale, never charcoal
  c = add3(c, [alb[0] * 0.56, alb[1] * 0.3, alb[2] * 0.46], 1);
  // the faces turned to the bowl: hot pink
  const tb = nrm([BX - p[0], BY - p[1], B0 + 0.45 - p[2]]);
  c = add3(c, [460, 150, 290], smooth(0.0, 0.5, dot(n, tb)));
  // sugar is translucent: the bowl's pink glows through it, and the pink saucer bounces up into its shade
  c = add3(c, [230, 96, 160], 0.32);
  // white sugar: a cream base under it all, so it reads as a bright cube
  c = add3(c, [120, 108, 112], 1);
  // its far faces a step down in the room's teal shade (a lit face, a shaded face)
  c = mul3(c, Math.min(1, 0.72 + 0.28 * smooth(-0.3, 0.3, dot(n, tb)) + 0.3 * smooth(0.5, 0.9, n[2])));
  // a crisp pink-white edge where its rounded top edges turn
  c = add3(c, [560, 360, 440], smooth(0.3, 0.45, n[2]) * smooth(0.97, 0.8, n[2]));
  // its top lit by the glowing lid above it
  c = add3(c, [300, 170, 220], smooth(0.5, 0.9, n[2]) * 0.8);
  // sparkling grains where the light is
  if (g > 0.68) c = add3(c, [400, 260, 330], smooth(0.68, 0.74, g) * clamp(w * 3, 0, 1));
  c = add3(c, [600, 260, 400], rimOf(p, n, d, 1.6));
  return c;
}

// ——— tracing ———

const ID_TOP = 1;
const ID_WALL = 2;
const ID_BODY = 10;
const ID_RIM = 11;
const ID_LID = 12;
const ID_BAR = 13;
const ID_TERM = 14;
const ID_PLUS = 15;
const ID_EAR = 16;
const ID_CHIP = 17;
const ID_SAUCER = 20;
const ID_CSAUCER = 21;
const ID_CUP = 22;
const ID_CUBE = 23;
const ID_RAIL = 30;

const BOWL_C: V3 = [BX, BY, 0.7];
const BOWL_BR = 1.4;
const CUP_C: V3 = [CX, CY, 0.3];
const CUP_BR = 0.9;
function sceneD(p: V3): number {
  const db = len3(p[0] - BOWL_C[0], p[1] - BOWL_C[1], p[2] - BOWL_C[2]);
  let d =
    db > BOWL_BR + 0.3
      ? db - BOWL_BR
      : Math.min(bodyD(p), rimD(p), lidD(p), termD(p), earD(p), saucerD(p, BX, BY, SC_R, SC_H), cubeD(p));
  const dc = len3(p[0] - CUP_C[0], p[1] - CUP_C[1], p[2] - CUP_C[2]);
  d = Math.min(d, dc > CUP_BR + 0.3 ? dc - CUP_BR : Math.min(cupD(p), saucerD(p, CX, CY, CS_R, CS_H)));
  return Math.min(d, railD(p));
}
const PARTS: ((p: V3) => number)[] = [
  bodyD,
  rimD,
  lidD,
  termD,
  earD,
  (p) => saucerD(p, BX, BY, SC_R, SC_H),
  (p) => saucerD(p, CX, CY, CS_R, CS_H),
  cupD,
  cubeD,
  railD,
];
const PART_ID = [ID_BODY, ID_RIM, ID_LID, ID_TERM, ID_EAR, ID_SAUCER, ID_CSAUCER, ID_CUP, ID_CUBE, ID_RAIL];
function partAt(p: V3): number {
  let best = 0;
  let bd = Infinity;
  for (let i = 0; i < PARTS.length; i++) {
    const v = PARTS[i](p);
    if (v < bd) {
      bd = v;
      best = i;
    }
  }
  return PART_ID[best];
}

const BX0: V3 = [-3.4, -1.3, -0.01];
const BX1: V3 = [3.4, 1.5, 1.6];
function boxRange(d: V3): [number, number] {
  let t0 = 0;
  let t1 = 1e9;
  for (let a = 0; a < 3; a++) {
    if (Math.abs(d[a]) < 1e-9) {
      if (EYE[a] < BX0[a] || EYE[a] > BX1[a]) return [1, 0];
      continue;
    }
    let ta = (BX0[a] - EYE[a]) / d[a];
    let tb = (BX1[a] - EYE[a]) / d[a];
    if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta);
    t1 = Math.min(t1, tb);
  }
  return [t0, t1];
}
function background(d: V3): Sample {
  if (d[2] < 0) {
    const tt = -EYE[2] / d[2];
    const y = EYE[1] + d[1] * tt;
    if (y < WALL_Y) return { id: ID_TOP, c: shadeTop([EYE[0] + d[0] * tt, y, 0], d) };
  }
  const tw = (WALL_Y - EYE[1]) / d[1];
  return { id: ID_WALL, c: shadeWall([EYE[0] + d[0] * tw, WALL_Y, EYE[2] + d[2] * tw]) };
}
function sample(x: number, y: number): Sample | null {
  const d = CAM.ray(x, y);
  const [t0, t1] = boxRange(d);
  if (t0 < t1) {
    const t = march(sceneD, EYE, d, t0, t1, 0.0008, 160);
    if (t > 0) {
      const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
      let id = partAt(p);
      if (id === ID_BODY) {
        faceUV(p);
        if (faceKind() >= 3) id = ID_BAR;
      } else if (id === ID_LID && onPlus(p)) id = ID_PLUS;
      else if (id === ID_LID && chipD(p) < 0.004) id = ID_CHIP;
      const n = normalAt(sceneD, p, 0.0012);
      if (id >= ID_BODY && id <= ID_BAR) return { id, c: shadeBowl(p, n, d, id) };
      if (id === ID_EAR) return { id, c: shadeBowl(p, n, d, ID_RIM) };
      if (id === ID_CHIP) return { id, c: shadeChip(p, n) };
      if (id === ID_PLUS) return { id, c: add3(shadeBrass(p, n, d, 1.2), [420, 260, 150], 0.8) };
      if (id === ID_RAIL) return { id, c: shadeBrass(p, n, d, 1) };
      if (id === ID_TERM) {
        // the terminal: its underside lit pink by the glowing lid, a bright band round its drum
        const c = shadeBrass(p, n, d, 0.8);
        return { id, c: add3(c, [520, 260, 260], smooth(0.2, -0.6, n[2]) * 0.8 + smooth(0.97, 0.995, -dot(d, n)) * 0.3) };
      }
      if (id === ID_SAUCER) return { id, c: shadeChina(p, n, d, false) };
      if (id === ID_CSAUCER) return { id, c: shadeChina(p, n, d, true) };
      if (id === ID_CUP) return { id, c: shadeCup(p, n, d) };
      return { id, c: shadeCube(p, n, d) };
    }
  }
  return background(d);
}
function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (hi < ID_BODY) return 1.2;
  if (lo < ID_BODY) return 3;
  if (lo === ID_BODY && hi === ID_BAR) return 1.4;
  if (lo === ID_LID && hi === ID_PLUS) return 1.5;
  if (lo === ID_BODY && hi === ID_RIM) return 1.5;
  if (lo === ID_RIM && hi === ID_LID) return 2;
  if (hi === ID_CHIP && lo >= ID_BODY) return 1.8;
  return 2.4;
}

const [LX, LY] = CAM.proj([BX, BY - BR, B0 + FA_Z]);
const L = keyLight({
  x: LX,
  y: LY,
  col: '#ff6aa8',
  reach: 300,
  dark: '#060c10',
  fill: '#16343c',
  hot: '#fff0f6',
  rimCol: '#ff9ac8',
});

export const SUGARHIGH_CARD: CardSceneSpec = {
  id: 'sugarhigh',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 165, r: 120 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'scene',
      draw: (ctx) => {
        paintFace();
        try {
          traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 3, sample, inkW, hex(INK), 50);
        } finally {
          // (the face's maps let go whatever happens to the paint)
          faceH = null;
          faceK = null;
        }
        L.surround(ctx, 0.06);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.08, sat: 0.06 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.5),
};

registerCardScene(SUGARHIGH_CARD);
