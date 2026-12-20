// Bulk Buy's card (Common: a still; Common batch 45, the gate's BB7, the third egg). The card makes the third topping
// bought in each shop 20% off, so the picture is the third one being the deal: on a dairy's dark slate shelf three big
// eggs sit in a wooden egg rack, two plain brown, and the third, the nearest, a golden egg glowing butter-gold with a
// big yellow 20% OFF tag hung round it on a short thick string. No foot.
//
// Lit with the kit's lighting pass (keyLight): the golden egg is the only light and the brightest read, near-white at
// its crown falling to deep amber at its foot. Its light lands as it would on what is close: hard gold rims on the two
// plain eggs (their shade sides cool slate-blue), on the rack's thick cups and plank, on the slate's polished top (a
// pool, the egg mirrored in it) and its front edge, on the limewashed wall behind and the slate shelf above, and on a
// butter crock's glaze. The tag hangs in the egg's shade, warm cream-yellow, never paler than the egg. The counter
// colour is the dairy's cold slate-green.
//
// Per pixel in one 3D scene, traced with march.ts and inked: the slate shelf (its top and front edge), the wall and the
// shelf above (analytic planes, shaded with the solids' shadows), the rack (a plank and three cups), the eggs, the
// crock, the string and the tag (its words painted into a small texture first).
//
// Scale: the golden egg about 170 tall, about 45% of the clear band's picture; the plain eggs smaller behind it.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, camera, march, normalAt, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, smooth } from '../../art/scene/pixels';
import { makeCanvas } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#0a0708';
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
/** The cosine between the unit vector rv and the way from p to lp. */
const cosTo = (rv: V3, p: V3, lp: V3): number => {
  const x = lp[0] - p[0];
  const y = lp[1] - p[1];
  const z = lp[2] - p[2];
  return (rv[0] * x + rv[1] * y + rv[2] * z) / (len3(x, y, z) || 1);
};

// ——— the camera (world units: z up, y away; the slate shelf's top at z = 0) ———

const CAM = camera({ cx: 236, cy: 236, k: 700, pitch: (12 * Math.PI) / 180, dist: 7 });
const EYE = CAM.eye;

// ——— the eggs: the golden one nearest, the two plain ones behind it along the rack ———

const ER = 0.64;
const E_TOP = 0.9;
const E_BOT = 0.72;
const EZ = 0.98;
const GE: V3 = [0.62, -0.42, EZ];
/** The rack runs from the golden egg back to the left. */
const RD: V3 = nrm([-1, 1.05, 0]);
const RP: V3 = [-RD[1], RD[0], 0];
const SPACE = 1.42;
const EGGS: V3[] = [
  GE,
  [GE[0] + RD[0] * SPACE, GE[1] + RD[1] * SPACE, EZ],
  [GE[0] + RD[0] * SPACE * 2, GE[1] + RD[1] * SPACE * 2, EZ],
];

/** An egg: an ellipsoid longer above its waist than below (its narrow end up). */
function eggD(p: V3, c: V3): number {
  const x = (p[0] - c[0]) / ER;
  const y = (p[1] - c[1]) / ER;
  const zr = p[2] > c[2] ? E_TOP : E_BOT;
  const z = (p[2] - c[2]) / zr;
  const k0 = len3(x, y, z);
  const k1 = len3(x / ER, y / ER, z / zr);
  return (k0 * (k0 - 1)) / (k1 || 1e-6);
}

// ——— the rack: a thick plank and three turned cups ———

const PL_Z = 0.3;
const CUP_Z = 0.62;
const CUP_R = 0.7;
const MID: V3 = [GE[0] + RD[0] * SPACE, GE[1] + RD[1] * SPACE, 0];
const PL_HL = SPACE + 0.82;
const PL_HW = 0.66;
const rq: V3 = [0, 0, 0];
/** A point in the rack's frame: along it (from its middle), across it, up. */
function rackF(p: V3, o: V3): void {
  const x = p[0] - MID[0];
  const y = p[1] - MID[1];
  o[0] = x * RD[0] + y * RD[1];
  o[1] = x * RP[0] + y * RP[1];
  o[2] = p[2];
}
function plankD(p: V3): number {
  rackF(p, rq);
  const r = 0.07;
  const qx = Math.abs(rq[0]) - PL_HL + r;
  const qy = Math.abs(rq[1]) - PL_HW + r;
  const qz = Math.abs(rq[2] - PL_Z / 2) - PL_Z / 2 + r;
  return len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
}
/** A cup round egg i: a squat turned collar, its top rounded, the egg's seat cut out of it. */
function cupD(p: V3, i: number): number {
  const c = EGGS[i];
  const r = len2(p[0] - c[0], p[1] - c[1]);
  // a bulged collar: wider at its middle
  const zc = (p[2] - PL_Z) / (CUP_Z - PL_Z);
  const rr = CUP_R + 0.04 * Math.sin(clamp(zc, 0, 1) * Math.PI);
  const qx = r - rr + 0.08;
  const qz = Math.abs(p[2] - (PL_Z + CUP_Z) / 2 + 0.03) - (CUP_Z - PL_Z) / 2 - 0.03 + 0.08;
  const body = len2(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - 0.08;
  return Math.max(body, -(eggD(p, c) - 0.035));
}

// ——— the butter crock: glazed stoneware, cream over brown, its lid and knob ———

const CK: V3 = [2.05, 0.75, 0];
const CK_R = 0.52;
const CK_H = 0.92;
function crockD(p: V3): number {
  const r = len2(p[0] - CK[0], p[1] - CK[1]);
  const z = p[2];
  // a barrel: its belly a little wider, rounded at the foot and shoulder
  const rr = CK_R + 0.05 * Math.sin(clamp(z / CK_H, 0, 1) * Math.PI);
  const qx = r - rr + 0.1;
  const qz = Math.abs(z - CK_H / 2) - CK_H / 2 + 0.1;
  return len2(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - 0.1;
}
function lidD(p: V3): number {
  const r = len2(p[0] - CK[0], p[1] - CK[1]);
  const z = p[2] - CK_H;
  // a shallow dome and a knob
  const dome = Math.max(r - CK_R + 0.04, Math.abs(z - 0.03) - 0.07) - 0.02;
  const knob = len3(p[0] - CK[0], p[1] - CK[1], (z - 0.22) * 1.2) - 0.16;
  return Math.min(dome, knob);
}

// ——— the string (a loop round the egg's waist, a knot, a short strand) and the tag ———

const ST_Z = EZ - 0.04;
const ST_R = ER + 0.025;
const ST_T = 0.045;
function loopD(p: V3): number {
  const r = len2(p[0] - GE[0], p[1] - GE[1]);
  return len2(r - ST_R, p[2] - ST_Z) - ST_T;
}
/** The tag's frame: its middle, along (its long side), up, its face's normal (towards the camera). */
const T_LEAN = (24 * Math.PI) / 180;
const T_TILT = (-14 * Math.PI) / 180;
const TC: V3 = [1.08, -1.56, 0.46];
const TU0: V3 = [1, 0, 0];
const TV0: V3 = [0, Math.sin(T_LEAN), Math.cos(T_LEAN)];
const TC_T = Math.cos(T_TILT);
const TS_T = Math.sin(T_TILT);
const TU: V3 = nrm([TU0[0] * TC_T + TV0[0] * TS_T, TV0[1] * TS_T, TV0[2] * TS_T]);
const TV: V3 = nrm([-TU0[0] * TS_T + TV0[0] * TC_T, TV0[1] * TC_T, TV0[2] * TC_T]);
const TN: V3 = [TU[1] * TV[2] - TU[2] * TV[1], TU[2] * TV[0] - TU[0] * TV[2], TU[0] * TV[1] - TU[1] * TV[0]];
const T_HU = 0.58;
const T_HV = 0.34;
const T_T = 0.025;
const HOLE_U = -0.42;
const tq: V3 = [0, 0, 0];
function tagF(p: V3, o: V3): void {
  const x = p[0] - TC[0];
  const y = p[1] - TC[1];
  const z = p[2] - TC[2];
  o[0] = x * TU[0] + y * TU[1] + z * TU[2];
  o[1] = x * TV[0] + y * TV[1] + z * TV[2];
  o[2] = x * TN[0] + y * TN[1] + z * TN[2];
}
/** The tag's outline in its plane: a rectangle, its hole end cut to a blunt point (2D distance, < 0 inside). */
function tagShape(u: number, v: number): number {
  const r = 0.05;
  const qx = Math.abs(u) - T_HU + r;
  const qy = Math.abs(v) - T_HV + r;
  const box = len2(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  // the chamfers at the hole's end
  const ch = (-u - T_HU + 0.24 + Math.abs(v) * 0.9) / Math.SQRT2 - 0.02;
  return Math.max(box, ch);
}
function tagD(p: V3): number {
  tagF(p, tq);
  const s = Math.max(tagShape(tq[0], tq[1]), -(len2(tq[0] - HOLE_U, tq[1]) - 0.05));
  return len2(Math.max(s, 0), Math.max(Math.abs(tq[2]) - T_T, 0)) + Math.min(Math.max(s, Math.abs(tq[2]) - T_T), 0);
}
/** The strand: from the loop's front, through the knot, down to the tag's hole. */
const HOLE: V3 = [TC[0] + TU[0] * HOLE_U, TC[1] + TU[1] * HOLE_U, TC[2] + TU[2] * HOLE_U];
const KNOT: V3 = (() => {
  const a = Math.atan2(HOLE[1] - GE[1], HOLE[0] - GE[0]);
  return [GE[0] + Math.cos(a) * (ST_R + 0.02), GE[1] + Math.sin(a) * (ST_R + 0.02), ST_Z - 0.02];
})();
const STR_MID: V3 = [(KNOT[0] + HOLE[0]) / 2 + 0.04, (KNOT[1] + HOLE[1]) / 2 - 0.08, (KNOT[2] + HOLE[2]) / 2 + 0.02];
function segD(p: V3, a: V3, b: V3): number {
  const ex = b[0] - a[0];
  const ey = b[1] - a[1];
  const ez = b[2] - a[2];
  const t = clamp(((p[0] - a[0]) * ex + (p[1] - a[1]) * ey + (p[2] - a[2]) * ez) / (ex * ex + ey * ey + ez * ez), 0, 1);
  return len3(p[0] - a[0] - ex * t, p[1] - a[1] - ey * t, p[2] - a[2] - ez * t);
}
function strandD(p: V3): number {
  const knot = len3(p[0] - KNOT[0], p[1] - KNOT[1], (p[2] - KNOT[2]) * 1.2) - 0.085;
  const s = Math.min(segD(p, KNOT, STR_MID), segD(p, STR_MID, HOLE)) - ST_T;
  return Math.min(knot, s);
}

// ——— the light: the golden egg, a few points up its axis (hotter towards its crown) ———

const LPTS: V3[] = [-0.3, 0.05, 0.38, 0.66].map((h) => [GE[0], GE[1] - 0.05, EZ + h] as V3);
const LW = [0.75, 1, 1.15, 1.25];
const EGG_COL: RGB = [1.0, 0.76, 0.34];

/** How far the segment p→l is blocked by the rack (its plank and cups as one box), 0 clear … 1 blocked. */
function rackBlocks(p: V3, l: V3): number {
  rackF(p, rq);
  const ox = rq[0];
  const oy = rq[1];
  const oz = rq[2];
  rackF(l, rq);
  const dx = rq[0] - ox;
  const dy = rq[1] - oy;
  const dz = rq[2] - oz;
  st0 = 0;
  st1 = 1;
  if (!slab(ox, dx, -PL_HL, PL_HL)) return 0;
  if (!slab(oy, dy, -PL_HW - 0.04, PL_HW + 0.04)) return 0;
  if (!slab(oz, dz, -1, CUP_Z - 0.02)) return 0;
  // soft where the ray only clips a corner: by how far it runs inside
  return st1 > 0.001 ? smooth(0, 0.05, (st1 - st0) * len3(dx, dy, dz)) : 0;
}
/** One slab of rackBlocks' ray-box test, narrowing [st0, st1] (module scratch: no closure per shaded pixel). */
let st0 = 0;
let st1 = 1;
function slab(o: number, d: number, lo: number, hi: number): boolean {
  if (Math.abs(d) < 1e-9) return o >= lo && o <= hi;
  let a = (lo - o) / d;
  let b = (hi - o) / d;
  if (a > b) {
    const t = a;
    a = b;
    b = t;
  }
  st0 = Math.max(st0, a);
  st1 = Math.min(st1, b);
  return st0 <= st1;
}
/** How much an egg or the crock (as balls) shades the segment p→l: 0 clear … 1 blocked, soft at the edge. */
function ballBlocks(p: V3, l: V3, c: V3, r: number): number {
  const dx = l[0] - p[0];
  const dy = l[1] - p[1];
  const dz = l[2] - p[2];
  const L2 = dx * dx + dy * dy + dz * dz;
  const t = clamp(((c[0] - p[0]) * dx + (c[1] - p[1]) * dy + (c[2] - p[2]) * dz) / L2, 0, 1);
  if (t <= 0.001 || t >= 0.999) return 0;
  const d = len3(p[0] + dx * t - c[0], p[1] + dy * t - c[1], p[2] + dz * t - c[2]);
  return 1 - smooth(r * 0.9, r * 1.02, d);
}
const CK_BALL: V3 = [CK[0], CK[1], CK_H * 0.5];
/** The egg's light at p (normal n): each point's N·L over an inverse square, `shadows` tested against the rack, the
 *  plain eggs and the crock. */
function eggLight(p: V3, n: V3, wrap: number, shadows: boolean): number {
  let s = 0;
  for (let i = 0; i < LPTS.length; i++) {
    const lp = LPTS[i];
    const dx = lp[0] - p[0];
    const dy = lp[1] - p[1];
    const dz = lp[2] - p[2];
    const d2 = dx * dx + dy * dy + dz * dz;
    const nl = (n[0] * dx + n[1] * dy + n[2] * dz) / (Math.sqrt(d2) || 1);
    let k = (LW[i] * clamp((nl + wrap) / (1 + wrap), 0, 1)) / (0.35 + 0.75 * d2);
    if (k <= 0) continue;
    if (shadows) {
      // (every light point is above the cups' tops: the rack shades only what is below them)
      let sh = p[2] < CUP_Z ? rackBlocks(p, lp) : 0;
      if (sh < 1) sh = Math.max(sh, ballBlocks(p, lp, EGGS[1], ER * 0.95), ballBlocks(p, lp, EGGS[2], ER * 0.95));
      if (sh < 1) sh = Math.max(sh, ballBlocks(p, lp, CK_BALL, CK_R * 1.05));
      k *= 1 - sh;
    }
    s += k;
  }
  return s / 1.75;
}
/** A material lit by the egg (strength w) and the dairy's cold fill (from above, slate-blue). */
const lit = (alb: RGB, w: number, fill: number): RGB => [
  alb[0] * (0.04 + fill * 0.26 + 2.8 * w * EGG_COL[0]),
  alb[1] * (0.06 + fill * 0.38 + 2.8 * w * EGG_COL[1]),
  alb[2] * (0.09 + fill * 0.52 + 2.8 * w * EGG_COL[2]),
];
/** A hard gold rim where a surface turns from us towards the egg. */
function rimOf(p: V3, n: V3, d: V3, k: number): number {
  const nv = Math.max(0, -dot(d, n));
  // (the unit vector to the egg written out: no array per call)
  const ex = GE[0] - p[0];
  const ey = GE[1] - p[1];
  const ez = EZ + 0.2 - p[2];
  const el = len3(ex, ey, ez) || 1;
  const nl = n[0] * (ex / el) + n[1] * (ey / el) + n[2] * (ez / el);
  return k * smooth(0.05, 0.45, nl) * (1 - nv) ** 2.2;
}

// ——— the room: the slate shelf (top and front edge), the limewashed wall ———

const SL_F = -1.95;
const SL_T = 0.32;
const WALL_Y = 2.05;

/** The golden egg seen in a mirror ray from p along rv (the polished slate's reflection): 0…1, soft-edged. */
function eggInMirror(p: V3, rv: V3): number {
  const ox = p[0] - GE[0];
  const oy = p[1] - GE[1];
  const oz = (p[2] - (EZ + 0.08)) * (ER / 0.82);
  const dz = rv[2] * (ER / 0.82);
  const b = ox * rv[0] + oy * rv[1] + oz * dz;
  if (b > 0) return 0;
  const a = rv[0] * rv[0] + rv[1] * rv[1] + dz * dz;
  const c = ox * ox + oy * oy + oz * oz;
  const t = -b / a;
  const d = Math.sqrt(Math.max(0, c - (b * b) / a));
  return t > 0 ? 1 - smooth(ER * 0.7, ER * 1.05, d) : 0;
}

/** Slate: dark green-grey, honed, a few broad cloudy patches and one or two big pale veins of quartz. */
function slateAlb(u: number, v: number): RGB {
  const f = fbm(u * 0.9, v * 0.9, 3);
  let alb: RGB = lerp3([34, 46, 52], [58, 74, 80], f);
  const vein = Math.abs(fbm(u * 0.5 + 3, v * 0.5, 2) - 0.5);
  if (vein < 0.018) alb = lerp3(alb, [120, 130, 124], 0.6 * (1 - vein / 0.018));
  return alb;
}

function shadeSlateTop(p: V3, d: V3): RGB {
  const n: V3 = [0, 0, 1];
  const alb = slateAlb(p[0], p[1]);
  const w = eggLight(p, n, 0.05, true);
  let c = lit(alb, w * 2.5, 0.6);
  // contact darkening at the rack's and the crock's feet
  rackF(p, rq);
  const out = Math.max(Math.abs(rq[0]) - PL_HL, Math.abs(rq[1]) - PL_HW);
  const ck = len2(p[0] - CK[0], p[1] - CK[1]) - CK_R;
  c = mul3(c, 0.35 + 0.65 * smooth(0, 0.22, out) * (0.35 + 0.65 * smooth(0, 0.25, ck)));
  // polished: the egg mirrored, a little blurred, and a gold sheen near it
  const rv = reflect(d, n);
  const m = eggInMirror(p, rv);
  if (m > 0) c = add3(c, [330, 220, 90], m * 0.55);
  return c;
}
function shadeSlateFront(p: V3): RGB {
  const alb = mul3(slateAlb(p[0] + 7, p[2] * 3), 0.85);
  const n: V3 = [0, -1, 0];
  const w = eggLight(p, n, 0.35, false);
  let c = lit(alb, w * 1.5, 0.6);
  // its top arris: a hard gold line where it turns up to the egg
  const e = smooth(-0.045, -0.03, p[2]);
  c = add3(c, [520, 360, 150], e * clamp(eggLight([p[0], p[1], 0], [0, -0.5, 0.86], 0, false) * 2.4, 0, 1.2));
  // its foot: into the dark under the shelf
  c = mul3(c, 0.7 + 0.3 * smooth(-SL_T, -0.08, p[2]));
  return c;
}
/** Limewash: cold blue-green white in the shade, butter gold where the egg reaches, in broad soft patches (no
 *  marks). */
function shadeWall(p: V3): RGB {
  // big dressed stones in courses under the limewash: each face flat, its edges bevelled (the bevels leaning out, so
  // the egg's light catches the ones turned to it hard), the joints thin and crisp
  const ch = 0.82;
  const row = Math.floor((p[2] + 0.12) / ch);
  const bw = 1.7 + 0.5 * hash(row, 5);
  const off = hash(row, 11) * bw;
  const col = Math.floor((p[0] + off) / bw);
  const fu = (p[0] + off) / bw - col;
  const fv = (p[2] + 0.12) / ch - row;
  const eu = Math.min(fu, 1 - fu) * bw;
  const ev = Math.min(fv, 1 - fv) * ch;
  const e = Math.min(eu, ev);
  const BEV = 0.07;
  let n: V3 = [0, -1, 0];
  if (e < BEV) n = eu < ev ? nrm([fu < 0.5 ? -0.9 : 0.9, -1, 0]) : nrm([0, -1, fv < 0.5 ? -0.9 : 0.9]);
  const id = hash(col, row + 17);
  const f = fbm(p[0] * 0.8 + id * 3, p[2] * 0.8, 3);
  let alb: RGB = lerp3([122, 142, 158], [170, 184, 194], 0.55 * f + 0.45 * id);
  // a damp grey tide line up from the shelf
  alb = mul3(alb, 0.78 + 0.22 * smooth(0, 0.6, p[2]));
  // (the light falls away up the wall, so its top stays cool)
  const w = eggLight(p, n, 0.05, true) * (1 - 0.35 * smooth(1.4, 2.8, p[2]));
  let c = lit(alb, w * 1.6, 0.36);
  // the joints: thin, crisp and dark
  if (e < 0.022) c = mul3(c, 0.35);
  // the slate's gold pool bouncing up the wall's foot, and the egg's light round the room (so its shadows aren't black)
  const bx = p[0] - GE[0];
  const bounce = (1 - smooth(0, 1.6, p[2])) * (1 - smooth(1, 4, Math.abs(bx))) + 0.3;
  c = add3(c, [alb[0] * 0.22, alb[1] * 0.15, alb[2] * 0.06], bounce);
  // the corner with the shelf: a soft dark
  c = mul3(c, 0.55 + 0.45 * smooth(0, 0.3, p[2]));
  return c;
}

// ——— the solids' shading ———

/** The golden egg: it glows from within, near-white at its crown, butter-gold at its waist, deep amber at its foot;
 *  its edges turn deeper, a hard white glint and a faint hammered sheen keep it a solid. */
function shadeGold(p: V3, n: V3, d: V3): RGB {
  const h = p[2] > EZ ? (p[2] - EZ) / E_TOP : (p[2] - EZ) / E_BOT;
  const nv = Math.max(0, -dot(d, n));
  // its heat: up the egg, and towards us (the limb deeper)
  const heat = clamp(0.42 + 0.6 * h + 0.3 * (nv - 0.5), 0, 1);
  let c: RGB =
    heat < 0.5
      ? lerp3([120, 36, 4], [430, 196, 40], heat / 0.5)
      : heat < 0.8
        ? lerp3([430, 196, 40], [560, 380, 150], (heat - 0.5) / 0.3)
        : lerp3([560, 380, 150], [660, 580, 420], (heat - 0.8) / 0.2);
  // a faint mottled sheen across it
  const m = fbm(p[0] * 5 + 2, p[2] * 5 + p[1] * 3, 3);
  c = mul3(c, 0.9 + 0.2 * m);
  // the cup's warm dark round its foot
  c = mul3(c, 0.55 + 0.45 * smooth(CUP_Z - 0.06, CUP_Z + 0.28, p[2]));
  // a hard glint (the shelf's cold window above) on its upper left
  const rv = reflect(d, n);
  const g = Math.max(0, dot(rv, nrm([-0.5, -0.45, 0.75])));
  c = add3(c, [520, 520, 500], smooth(0.975, 0.99, g) * 0.8);
  return c;
}

/** A plain brown egg: matte, freckled in big soft patches; gold on the side to the golden egg, a hard gold rim, slate-
 *  blue in its shade. */
function shadeBrown(i: number, p: V3, n: V3, d: V3): RGB {
  const c0 = EGGS[i];
  const u = p[0] - c0[0];
  const v = p[1] - c0[1];
  const z = p[2] - c0[2];
  const f = fbm(u * 3 + i * 5, z * 3 + v * 2, 3);
  let alb: RGB = lerp3([104, 56, 30], [138, 80, 44], f);
  // a few freckles
  const sp = fbm(u * 10 + i * 3, z * 10 + v * 6, 2);
  if (sp > 0.73) alb = lerp3(alb, [74, 38, 20], smooth(0.73, 0.75, sp) * 0.7);
  // a hard terminator: the light comes on over a short span
  const w0 = eggLight(p, n, 0, false);
  const w = w0 * smooth(0.03, 0.16, w0) * 1.2;
  let c = lit(alb, w * 0.75, 0.5 * smooth(-0.6, 0.8, n[2]) + 0.15);
  // the cold slate-blue in its shade (the dairy's fill)
  c = add3(c, [18, 30, 44], (1 - smooth(0, 0.4, w)) * 0.9);
  c = add3(c, [600, 380, 120], rimOf(p, n, d, 1.6));
  // a soft satin sheen of the golden egg on it
  const rv = reflect(d, n);
  c = add3(c, [300, 210, 90], Math.max(0, cosTo(rv, p, GE)) ** 18 * 0.7);
  // its seat in the cup: dark
  c = mul3(c, 0.45 + 0.55 * smooth(CUP_Z - 0.04, CUP_Z + 0.2, p[2]));
  return c;
}

/** Beech, oiled: warm mid-brown, a broad grain along the rack; gold on the faces turned to the egg, hard rims. */
function shadeWood(p: V3, n: V3, d: V3, cup: boolean): RGB {
  rackF(p, rq);
  const a = cup ? Math.atan2(p[1] - GE[1], p[0] - GE[0]) * 0.6 + p[2] * 4 : rq[0] * 1.2 + rq[2] * 2;
  const gr = Math.sin(a * 6 + fbm(rq[0] * 1.5, rq[2] * 4 + rq[1], 2) * 5);
  let alb: RGB = lerp3([72, 40, 20], [112, 66, 34], 0.5 + 0.5 * gr);
  alb = mul3(alb, 0.88 + 0.2 * fbm(rq[0] * 4, rq[1] * 4 + rq[2] * 4, 2));
  const w = eggLight(p, n, 0.1, false);
  let c = lit(alb, w, 0.55 * smooth(-0.5, 0.9, n[2]) + 0.2);
  c = add3(c, [600, 380, 130], rimOf(p, n, d, 1.5));
  // a cup's rounded top lip: a hard gold arris where it turns up to the light
  if (cup && p[2] > CUP_Z - 0.1) c = add3(c, [620, 400, 140], smooth(0.35, 0.6, n[2]) * clamp(w * 3, 0, 1) * 0.8);
  // an oiled sheen: the egg as a soft highlight
  const rv = reflect(d, n);
  c = add3(c, [260, 180, 80], Math.max(0, cosTo(rv, p, [GE[0], GE[1], EZ + 0.3])) ** 22 * 0.6);
  // the golden egg's glow on its own seat: hot where the cup hugs it
  const ge = eggD(p, GE);
  c = add3(c, [480, 260, 70], Math.exp(-ge * 16) * (cup ? 1 : 0.6));
  // dark where it meets the slate
  c = mul3(c, 0.5 + 0.5 * smooth(0, 0.14, p[2]));
  return c;
}

/** The crock: salt-glazed grey stoneware with cobalt bands; glossy, the egg mirrored on its near side. */
function shadeCrock(p: V3, n: V3, d: V3, lid: boolean): RGB {
  // salt-glazed grey stoneware, two cobalt bands round its belly
  let alb: RGB = [92, 96, 102];
  const bz = p[2];
  if (!lid && ((bz > 0.56 && bz < 0.64) || (bz > 0.24 && bz < 0.29))) alb = [40, 58, 120];
  alb = mul3(alb, 0.92 + 0.14 * fbm(p[0] * 6, p[2] * 6, 2));
  const w = eggLight(p, n, 0.1, false);
  let c = lit(alb, w, 0.6 * smooth(-0.5, 0.9, n[2]) + 0.25);
  c = add3(c, [600, 380, 130], rimOf(p, n, d, 1.6));
  const rv = reflect(d, n);
  c = add3(c, [700, 520, 240], smooth(0.93, 0.985, cosTo(rv, p, [GE[0], GE[1], EZ + 0.2])) * 0.55);
  c = add3(c, [120, 150, 170], smooth(0.9, 0.97, rv[2]) * 0.25);
  c = mul3(c, 0.5 + 0.5 * smooth(0, 0.12, p[2]));
  return c;
}

function shadeString(p: V3, n: V3, d: V3): RGB {
  // baker's twine: crimson twisted with white
  const tw = Math.sin((p[0] * 3 + p[1] * 3 + p[2] * 9) * 7);
  const alb: RGB = tw > 0.35 ? [226, 206, 180] : [176, 26, 30];
  const w = eggLight(p, n, 0.4, false);
  let c = lit(alb, w * 0.7, 0.4);
  c = mul3(c, 0.85 + 0.2 * Math.abs(tw));
  c = add3(c, [300, 160, 70], rimOf(p, n, d, 0.6));
  return c;
}

/** The tag's face: its words (painted into tagTex), read from its own plane. */
let tagTex: Uint8ClampedArray | null = null;
const TEX_W = 232;
const TEX_H = 136;
function tagWords(u: number, v: number): number {
  if (!tagTex) return 0;
  const i = Math.floor(((u + T_HU) / (2 * T_HU)) * TEX_W);
  const j = Math.floor(((T_HV - v) / (2 * T_HV)) * TEX_H);
  if (i < 0 || j < 0 || i >= TEX_W || j >= TEX_H) return 0;
  return tagTex[(j * TEX_W + i) * 4 + 3] / 255;
}
function paintTagTex(): void {
  const [cv, cx] = makeCanvas(TEX_W, TEX_H);
  cx.fillStyle = '#000';
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  const mx = TEX_W * 0.6;
  cx.font = '800 62px Fredoka, sans-serif';
  cx.fillText('20%', mx, TEX_H * 0.35);
  cx.font = '800 44px Fredoka, sans-serif';
  cx.fillText('OFF', mx, TEX_H * 0.77);
  tagTex = cx.getImageData(0, 0, TEX_W, TEX_H).data;
  cv.width = cv.height = 0;
}
/** The tag: yellow card in the egg's shade (warm cream-yellow, lit only from below by the slate's pool and at its top
 *  edge by the egg), its words in dark brown, a brass-ringed hole. */
function shadeTag(p: V3, n: V3, d: V3): RGB {
  tagF(p, tq);
  const u = tq[0];
  const v = tq[1];
  const face = Math.abs(tq[2]) > T_T - 0.006;
  let alb: RGB = [250, 206, 84];
  // a soft crease and a little grime
  alb = mul3(alb, 0.92 + 0.1 * fbm(u * 3, v * 3, 2));
  const hr = len2(u - HOLE_U, v);
  if (hr < 0.085) alb = [176, 132, 64];
  if (face) {
    const t = tagWords(u, v);
    if (t > 0) alb = lerp3(alb, [26, 12, 8], t);
    // the card's cut edge: a thin cream band
    if (t <= 0 && tagShape(u, v) > -0.035) alb = [255, 236, 176];
  }
  const w = eggLight(p, n, 0.5, false);
  let c = lit(alb, w * 0.85, 0.3);
  // the slate's warm pool bouncing up on it (it stays a warm cream-yellow in the egg's shade)
  c = add3(c, [alb[0] * 0.36, alb[1] * 0.28, alb[2] * 0.12], 0.8 + 0.3 * smooth(T_HV, -T_HV, v));
  // its top edge towards the egg: a hard gold rim
  if (!face) c = add3(c, [520, 380, 140], smooth(0.1, T_HV, v) * 0.9);
  c = add3(c, [300, 200, 70], rimOf(p, n, d, 0.5));
  return c;
}

// ——— tracing ———

const ID_SLATE = 1;
const ID_SLATE_F = 2;
const ID_WALL = 3;
const ID_GOLD = 10;
const ID_EGG = 11;
const ID_PLANK = 20;
const ID_CUP = 21;
const ID_CROCK = 25;
const ID_LID = 26;
const ID_LOOP = 30;
const ID_TAG = 31;

/** Each egg's group (the egg and its cup) lies within GR of its middle; the crock and the tag within theirs. */
const GR = 1.08;
const GZ = 0.9;
const TAG_C: V3 = [(TC[0] + KNOT[0]) / 2, (TC[1] + KNOT[1]) / 2, (TC[2] + KNOT[2]) / 2];
const TAG_R = 1.12;
function sceneD(p: V3): number {
  let d = plankD(p);
  for (let i = 0; i < 3; i++) {
    const c = EGGS[i];
    const dc = len3(p[0] - c[0], p[1] - c[1], p[2] - GZ);
    d = Math.min(d, dc > GR + 0.3 ? dc - GR : Math.min(eggD(p, c), cupD(p, i)));
  }
  const dk = len3(p[0] - CK[0], p[1] - CK[1], p[2] - 0.6);
  d = Math.min(d, dk > 1.2 ? dk - 0.9 : Math.min(crockD(p), lidD(p)));
  const dt = len3(p[0] - TAG_C[0], p[1] - TAG_C[1], p[2] - TAG_C[2]);
  return Math.min(d, loopD(p), dt > TAG_R + 0.3 ? dt - TAG_R : Math.min(strandD(p), tagD(p)));
}
const PARTS: ((p: V3) => number)[] = [
  (p) => eggD(p, EGGS[0]),
  (p) => eggD(p, EGGS[1]),
  (p) => eggD(p, EGGS[2]),
  plankD,
  (p) => cupD(p, 0),
  (p) => cupD(p, 1),
  (p) => cupD(p, 2),
  crockD,
  lidD,
  loopD,
  strandD,
  tagD,
];
const PART_ID = [
  ID_GOLD, ID_EGG, ID_EGG + 1, ID_PLANK, ID_CUP, ID_CUP + 1, ID_CUP + 2, ID_CROCK, ID_LID, ID_LOOP, ID_LOOP, ID_TAG,
];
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

/** The solids' bounds (a box) for the march. */
const BX0: V3 = [-2.6, -1.85, -0.01];
const BX1: V3 = [2.65, 1.45, 2.05];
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
  // the slate's top and front, else the wall
  if (d[2] < 0) {
    const tt = -EYE[2] / d[2];
    const y = EYE[1] + d[1] * tt;
    if (y > SL_F && y < WALL_Y) return { id: ID_SLATE, c: shadeSlateTop([EYE[0] + d[0] * tt, y, 0], d) };
    if (y <= SL_F) {
      const tf = (SL_F - EYE[1]) / d[1];
      const zf = EYE[2] + d[2] * tf;
      if (zf > -SL_T) return { id: ID_SLATE_F, c: shadeSlateFront([EYE[0] + d[0] * tf, SL_F, zf]) };
      return { id: ID_SLATE_F, c: [8, 10, 12] };
    }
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
      const id = partAt(p);
      const n = normalAt(sceneD, p, 0.0012);
      if (id === ID_GOLD) return { id, c: shadeGold(p, n, d) };
      if (id === ID_EGG || id === ID_EGG + 1) return { id, c: shadeBrown(id - ID_EGG + 1, p, n, d) };
      if (id === ID_PLANK) return { id, c: shadeWood(p, n, d, false) };
      if (id >= ID_CUP && id <= ID_CUP + 2) return { id, c: shadeWood(p, n, d, true) };
      if (id === ID_CROCK || id === ID_LID) return { id, c: shadeCrock(p, n, d, id === ID_LID) };
      if (id === ID_LOOP) return { id, c: shadeString(p, n, d) };
      return { id, c: shadeTag(p, n, d) };
    }
  }
  return background(d);
}
function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (hi < ID_GOLD) return lo === ID_SLATE && hi === ID_SLATE_F ? 2 : 1.2;
  if (lo < ID_GOLD) return 3;
  if (lo === ID_GOLD && hi === ID_LOOP) return 1.6;
  if (lo === ID_LOOP && hi === ID_TAG) return 1.6;
  if (lo === ID_PLANK && hi >= ID_CUP && hi <= ID_CUP + 2) return 1.8;
  return 2.6;
}

const [LX, LY] = CAM.proj([GE[0], GE[1], EZ + 0.3]);
const L = keyLight({
  x: LX,
  y: LY,
  col: '#ffc040',
  reach: 300,
  dark: '#060a12',
  fill: '#1a2e40',
  hot: '#fff4d0',
  rimCol: '#ffcc70',
});

export const BULKBUY_CARD: CardSceneSpec = {
  id: 'bulkbuy',
  frame: 'window',
  motion: 'still',
  focus: { x: 345, y: 150, r: 120 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'scene',
      draw: (ctx) => {
        paintTagTex();
        traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 3, sample, inkW, hex(INK), 50);
        tagTex = null;
        L.surround(ctx, 0.2);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.08, sat: 0.06 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.5),
};

registerCardScene(BULKBUY_CARD);
