// Coupon Clipper's card (Common: a still; Common batch 55, retry gate 4's CP11, the −2 stamp). The card makes rerolls
// cost less, so the picture is a discount stamped: on a shop counter at night a rubber stamp has just lifted off a sheet
// of cream paper, leaving a fresh red −2 inside a dashed coupon border: 2 off. The stamp hangs just over the paper,
// rocked back as it lifts, so its wet red rubber face shows the −2 reversed in relief. No foot, no other props.
//
// One named light: a desk lamp off the frame's upper left, its shade throwing a hard cone. The stamp is turned and
// boxy primitives (a red lacquered knob, a beech neck, a brass collar, a beech block, a red rubber face), each shaded
// as one smooth form (form.ts) with a crisp terminator; the knob's lacquer and the collar's brass take the lamp as
// crisp highlights. The cone lands as a hard pool on the paper with the stamp's shadow thrown off it (it's in the
// air), and as one broad band on the deep mustard plaster wall behind the counter.
//
// Per pixel in one 3D scene, traced with march.ts and inked.

import { type CardSceneSpec } from '../../art/scene/card';
import { dither, formTone, rampOf } from '../../art/scene/form';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, camera, march, normalAt, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hex, lerp3, mul3, smooth } from '../../art/scene/pixels';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#0d0806';
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
const nrm = (v: V3): V3 => {
  const l = len3(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const crossV = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const reflect = (d: V3, n: V3): V3 => {
  const k = 2 * dot(d, n);
  return [d[0] - k * n[0], d[1] - k * n[1], d[2] - k * n[2]];
};
const smin = (a: number, b: number, k: number): number => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return b + (a - b) * h - k * h * (1 - h);
};
/** A rounded box's distance (half sizes h, rounding r). */
const rbox = (x: number, y: number, z: number, hx: number, hy: number, hz: number, r: number): number => {
  const qx = Math.abs(x) - hx + r;
  const qy = Math.abs(y) - hy + r;
  const qz = Math.abs(z) - hz + r;
  return len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
};
const segD = (u: number, v: number, ax: number, ay: number, bx: number, by: number): number => {
  const px = u - ax;
  const py = v - ay;
  const dx = bx - ax;
  const dy = by - ay;
  const h = clamp((px * dx + py * dy) / (dx * dx + dy * dy), 0, 1);
  return len2(px - dx * h, py - dy * h);
};

// ——— the −2: one glyph, stamped on the paper and raised (reversed) on the rubber ———

const GW = 0.11;
const ARC_C: [number, number] = [0.3, 0.2];
const ARC_R = 0.27;
const A0 = (-42 * Math.PI) / 180;
const A1 = (165 * Math.PI) / 180;
const ARC_E: [number, number] = [ARC_C[0] + ARC_R * Math.cos(A0), ARC_C[1] + ARC_R * Math.sin(A0)];
/** The −2's distance in its own units (about 1.6 wide, 1 tall, centred): a fat minus and a fat 2, strokes GW thick. */
function glyphD(u: number, v: number): number {
  // the minus
  let d = segD(u, v, -0.78, 0.0, -0.36, 0.0) - GW;
  // the 2: its top bowl (an arc from upper left over to lower right), its diagonal, its foot
  const a = Math.atan2(v - ARC_C[1], u - ARC_C[0]);
  const onArc = a >= A0 && a <= A1;
  const da = onArc
    ? Math.abs(len2(u - ARC_C[0], v - ARC_C[1]) - ARC_R)
    : Math.min(len2(u - ARC_C[0] - ARC_R * Math.cos(A1), v - ARC_C[1] - ARC_R * Math.sin(A1)), len2(u - ARC_E[0], v - ARC_E[1]));
  d = Math.min(d, da - GW);
  d = Math.min(d, segD(u, v, ARC_E[0], ARC_E[1], 0.02, -0.46) - GW);
  d = Math.min(d, segD(u, v, 0.02, -0.46, 0.62, -0.46) - GW);
  return d;
}

// ——— the camera (world units: z up, y away; the counter's top at z = 0) ———

const CAM = camera({ cx: 276, cy: 214, k: 620, pitch: (20 * Math.PI) / 180, dist: 8 });
const EYE = CAM.eye;

// ——— the lamp: off the upper left, a hard cone ———

const LAMP: V3 = [-4.4, 0.4, 4.6];
const LAMP_AIM = nrm([0.2 - LAMP[0], 0.1 - LAMP[1], 0 - LAMP[2]]);
const CONE_COS = Math.cos((30 * Math.PI) / 180);
const WARM: RGB = [1.0, 0.84, 0.6];
const inCone = (p: V3): number => {
  const l = nrm([p[0] - LAMP[0], p[1] - LAMP[1], p[2] - LAMP[2]]);
  return smooth(CONE_COS - 0.006, CONE_COS + 0.006, dot(l, LAMP_AIM));
};
function lampAt(p: V3): [V3, number] {
  const dx = LAMP[0] - p[0];
  const dy = LAMP[1] - p[1];
  const dz = LAMP[2] - p[2];
  const d2 = dx * dx + dy * dy + dz * dz;
  const d = Math.sqrt(d2);
  return [[dx / d, dy / d, dz / d], 30 / (6 + d2)];
}

// ——— the paper and its mark ———

const PAPER_C: [number, number] = [-0.2, 0.15];
const PAPER_A = (-7 * Math.PI) / 180;
const PAPER_H: [number, number] = [2.5, 1.7];
/** A point on the counter in the paper's coordinates. */
const paperUV = (x: number, y: number): [number, number] => {
  const dx = x - PAPER_C[0];
  const dy = y - PAPER_C[1];
  const c = Math.cos(PAPER_A);
  const s = Math.sin(PAPER_A);
  return [dx * c + dy * s, -dx * s + dy * c];
};
/** The mark's middle on the paper, and its scale (paper units per glyph unit). */
const MARK: [number, number] = [-0.55, 0.0];
const MARK_K = 1.05;
const PAPER_T = 0.012;

// ——— the stamp: hanging just over the paper, rocked back as it lifts ———

const ST_C: V3 = [0.6, -0.2, 0.56];
/** The stamp's scale. */
const SS = 1.15;
const ST_U = nrm([0.2, 0.44, 0.88]);
const ST_X = nrm([1 - ST_U[0] * ST_U[0], -ST_U[0] * ST_U[1], -ST_U[0] * ST_U[2]]);
const ST_Y = crossV(ST_U, ST_X);
const sq = { x: 0, y: 0, z: 0 };
function stampLocal(p: V3): void {
  const dx = p[0] - ST_C[0];
  const dy = p[1] - ST_C[1];
  const dz = p[2] - ST_C[2];
  sq.x = (dx * ST_X[0] + dy * ST_X[1] + dz * ST_X[2]) / SS;
  sq.y = (dx * ST_Y[0] + dy * ST_Y[1] + dz * ST_Y[2]) / SS;
  sq.z = (dx * ST_U[0] + dy * ST_U[1] + dz * ST_U[2]) / SS;
}
/** The rubber face's glyph scale (the mark is the face's print, so the same size as on the paper). */
const FACE_K = MARK_K * 0.62;
function rubberD(): number {
  const { x, y, z } = sq;
  const pad = rbox(x, y, z - 0.06, 0.62, 0.42, 0.04, 0.015);
  // the relief: the −2 reversed, raised under the pad
  const g = glyphD(-x / FACE_K, y / FACE_K) * FACE_K;
  const rel = Math.max(g, Math.abs(z - 0.005) - 0.022, Math.abs(x) - 0.62, Math.abs(y) - 0.42);
  return Math.min(pad, rel);
}
function blockD(): number {
  const { x, y, z } = sq;
  // the beech block, its top edges rounded
  return rbox(x, y, z - 0.33, 0.66, 0.46, 0.23, 0.06);
}
function collarD(): number {
  const { x, y, z } = sq;
  return rbox(len2(x, y), 0, z - 0.6, 0.24, 1, 0.05, 0.02);
}
function neckD(): number {
  const { x, y, z } = sq;
  const r = 0.17 - 0.045 * Math.sin(clamp((z - 0.64) / 0.52, 0, 1) * Math.PI);
  return Math.max(len2(x, y) - r, Math.abs(z - 0.9) - 0.27) * 0.9;
}
function knobD(): number {
  const { x, y, z } = sq;
  const ex = x / 0.42;
  const ey = y / 0.42;
  const ez = (z - 1.36) / 0.34;
  const k0 = len3(ex, ey, ez);
  const k1 = len3(ex / 0.42, ey / 0.42, ez / 0.34);
  return (k0 * (k0 - 1)) / (k1 || 1e-6);
}
function stampD(p: V3): number {
  stampLocal(p);
  return Math.min(rubberD(), blockD(), collarD(), smin(neckD(), knobD(), 0.06)) * SS;
}
const ST_B: V3 = [ST_C[0] + ST_U[0] * 0.75 * SS, ST_C[1] + ST_U[1] * 0.75 * SS, ST_C[2] + ST_U[2] * 0.75 * SS];
const ST_BR = 1.15 * SS;

// ——— shading ———

const FORM = { at: 0.08, edge: 0.06, shadeTop: 0.3, drop: 0.16, crown: 0.56, ease: 1.3, bounce: 0.35 };
/** Red lacquer: a pink-white crown, scarlet, crimson, a wine-maroon shade. */
const LACQ = rampOf([
  [0, [30, 4, 10]],
  [0.16, [74, 8, 22]],
  [0.32, [140, 16, 26]],
  [0.5, [230, 36, 30]],
  [0.7, [320, 90, 60]],
  [0.86, [400, 200, 160]],
  [1, [460, 330, 290]],
]);
/** Beech: a cream crown, honey, a warm tan, a red-brown shade. */
const BEECH = rampOf([
  [0, [34, 14, 10]],
  [0.16, [80, 34, 18]],
  [0.32, [142, 74, 36]],
  [0.5, [266, 200, 118]],
  [0.7, [330, 262, 170]],
  [0.86, [430, 390, 290]],
  [1, [470, 430, 350]],
]);
/** A shadow towards the lamp against the stamp: 1 lit … 0. */
function stampShadow(p: V3, l: V3): number {
  const oc: V3 = [ST_B[0] - p[0], ST_B[1] - p[1], ST_B[2] - p[2]];
  const tc = dot(oc, l);
  const dc = len3(oc[0] - l[0] * tc, oc[1] - l[1] * tc, oc[2] - l[2] * tc);
  if (dc > ST_BR + 0.1 || tc < -ST_BR) return 1;
  let t = 0.03;
  let s = 1;
  for (let i = 0; i < 64; i++) {
    const h = stampD([p[0] + l[0] * t, p[1] + l[1] * t, p[2] + l[2] * t]);
    if (h < 0.002) return 0;
    s = Math.min(s, (9 * h) / t);
    t += clamp(h * 0.9, 0.01, 0.3);
    if (t > tc + ST_BR + 0.2) break;
  }
  return smooth(0, 1, s);
}

function shadeStamp(p: V3, n: V3, d: V3, id: number): RGB {
  const nv = Math.max(0, -dot(d, n));
  const [l] = lampAt(p);
  const lit = inCone(p);
  let t = formTone(n, { ...FORM, key: l }, nv);
  const shadeT = formTone(n, { ...FORM, key: [-l[0], -l[1], -l[2]] as V3, at: 2, crown: 3 }, nv);
  t = shadeT + (t - shadeT) * lit;
  const rv = reflect(d, n);
  const g = dot(rv, l);
  let c: RGB;
  if (id === ID_KNOB) {
    c = LACQ(clamp(t, 0, 1));
    // the lacquer: the lamp crisp in it, a soft bloom round it; the room's window, a pane
    c = add3(c, [700, 640, 560], smooth(0.986, 0.991, g) * lit);
    c = add3(c, [140, 60, 40], smooth(0.85, 0.98, g) * lit * 0.7);
  } else if (id === ID_COLLAR) {
    // brass: its own warm mid-tone, the dark room mirrored, the lamp a hard band
    c = lerp3([60, 34, 10], [250, 180, 70], t);
    c = add3(c, [520, 420, 220], smooth(0.9, 0.95, g) * lit);
    c = add3(c, [140, 80, 30], smooth(0.4, -0.4, rv[2]) * 0.5);
  } else if (id === ID_RUBBER || id === ID_RELIEF) {
    // red rubber, matte; the relief wet with fresh ink, a glossy darker red with a crisp glint
    stampLocal(p);
    c = mul3(lerp3([40, 6, 8], [196, 40, 34], t), 0.9 + 0.15 * fbm(sq.x * 18, sq.y * 18, 2));
    if (id === ID_RELIEF) {
      c = lerp3([60, 2, 8], [230, 20, 30], t);
      c = add3(c, [460, 200, 180], smooth(0.95, 0.975, g) * lit);
    }
    // the light thrown back up off the lit paper into the face
    c = add3(c, [120, 40, 30], smooth(0.2, 0.9, -n[2]) * 0.8);
  } else {
    // beech: the block and the neck, a long fine grain along it
    c = BEECH(clamp(t, 0, 1));
    stampLocal(p);
    const gr = id === ID_NECK ? fbm(sq.z * 2, Math.atan2(sq.y, sq.x) * 3, 3) : fbm(sq.x * 1.4 + 2, sq.z * 7 + sq.y * 3, 3);
    c = mul3(c, 0.88 + 0.2 * gr);
    c = add3(c, [-34, -26, -14], smooth(0.58, 0.72, fbm(sq.x * 0.8 + sq.z * 3, sq.y * 6 + 4, 2)) * (0.4 + 0.6 * t));
    // its varnish: a soft sheen of the lamp, crisp on its rounded edges
    c = add3(c, [150, 120, 80], smooth(0.75, 0.97, g) * lit * 0.9);
    // the block's underside: the lit paper bouncing up into it
    c = add3(c, [70, 50, 30], smooth(0.2, 0.9, -n[2]) * 0.8);
  }
  // the mustard room in the shade, at the limb
  c = add3(c, [44, 30, 8], (1 - smooth(-0.05, 0.3, dot(n, l))) * (1 - nv) ** 2 * 0.8);
  // a hard warm rim where it turns from us to the lamp
  c = add3(c, [300, 220, 130], smooth(0.35, 0.15, nv) * smooth(0.15, 0.45, dot(n, l)) * lit * 0.7);
  const dz = dither(p[0] * 90, p[2] * 90);
  return [c[0] + dz, c[1] + dz, c[2] + dz];
}

/** The counter: dark oak, then the paper on it (cream, its fibres, its edge), the −2 in red ink in a dashed border,
 *  the lamp's pool on all of it, the stamp's shadow thrown off it. */
function shadeCounter(p: V3): [number, RGB] {
  const n: V3 = [0, 0, 1];
  const [l, fall] = lampAt(p);
  const cone = inCone(p);
  const sh = cone > 0 ? stampShadow(p, l) : 1;
  const k = cone * sh * Math.max(0, dot(n, l)) * Math.min(0.66, fall) * (0.62 + 0.38 * smooth(-2.6, -0.4, p[0]));
  const [u, v] = paperUV(p[0], p[1]);
  const onPaper = Math.abs(u) < PAPER_H[0] && Math.abs(v) < PAPER_H[1];
  let alb: RGB;
  let id = ID_COUNTER;
  if (onPaper) {
    id = ID_PAPER;
    // cream paper, its fibre a faint mottle, a little warmer towards its edges
    const fb = fbm(u * 6, v * 6, 3);
    alb = mul3([212, 196, 164], 0.93 + 0.1 * fb);
    // its fibres: short pale and dark streaks laid along the sheet, crisp enough to hold at shop size
    const fib = fbm(u * 3 + 1, v * 34, 2);
    alb = mul3(alb, 0.95 + 0.1 * smooth(0.55, 0.7, fib) - 0.07 * smooth(0.4, 0.28, fib));
    // its edge toned a little darker and warmer (it's been handled), and one soft fold across its right end
    const ed = Math.min(PAPER_H[0] - Math.abs(u), PAPER_H[1] - Math.abs(v));
    alb = mul3(alb, 0.86 + 0.14 * smooth(0.0, 0.22, ed));
    const fold = u - 1.35 - 0.18 * v;
    alb = mul3(alb, 1 - 0.14 * smooth(0.0, -0.06, fold) * smooth(-0.32, -0.06, fold) + 0.08 * smooth(0.0, 0.03, fold) * smooth(0.25, 0.03, fold));
    // the coupon's border: a dashed red rule round the mark
    const bu = u - MARK[0];
    const bv = v - MARK[1];
    const BX = 1.2;
    const BY = 0.82;
    const ob = Math.max(Math.abs(bu) - BX, Math.abs(bv) - BY);
    const edge = Math.abs(ob);
    const along = Math.abs(bu) - BX > Math.abs(bv) - BY ? bv : bu;
    const dash = Math.abs(((along + 10) / 0.22) % 1 - 0.5) < 0.3;
    const ink = fbm(u * 22, v * 22, 2);
    let mark = edge < 0.03 && dash ? 1 : 0;
    // the −2: fresh rubber-stamp ink, its edge a little broken, its body speckled where the rubber didn't take
    const gd = glyphD(bu / MARK_K, bv / MARK_K) * MARK_K;
    const brk = (fbm(u * 9, v * 9, 2) - 0.5) * 0.035;
    if (gd + brk < 0) mark = Math.max(mark, ink > 0.2 ? 1 : 0.55);
    // the fresh ink bleeding a faint pink into the fibres just round its strokes
    alb = lerp3(alb, [206, 150, 140], 0.35 * smooth(0.035, 0.0, gd + brk) * (1 - mark));
    if (mark > 0) {
      id = ID_MARK;
      alb = lerp3(alb, mul3([178, 24, 30], 0.9 + 0.12 * ink), 0.95 * mark);
    }
  } else {
    // dark oak: a broad grain along the counter
    const gr = Math.sin(p[1] * 5 + fbm(p[0] * 0.5, p[1] * 1.4, 3) * 5);
    alb = mul3(lerp3([34, 18, 10], [104, 62, 32], 0.5 + 0.5 * gr), 0.85 + 0.3 * fbm(p[0] * 2, p[1] * 5, 2));
    // its figure: a few long dark grain lines, crisp, along the counter
    const ln = Math.abs(Math.sin(p[1] * 13 + fbm(p[0] * 0.7, p[1] * 2, 2) * 6));
    alb = mul3(alb, 0.7 + 0.3 * smooth(0.04, 0.16, ln));
  }
  let c: RGB = [alb[0] * (0.1 + 3.0 * k * WARM[0]), alb[1] * (0.1 + 3.0 * k * WARM[1]), alb[2] * (0.1 + 3.0 * k * WARM[2])];
  // the stamp hangs close: a soft dark gathers on the paper right under its face
  const sd = sceneD(p);
  c = mul3(c, 0.55 + 0.45 * smooth(0.05, 0.55, sd));
  // outside the pool: the room's mustard fill picks the grain and the paper out, so no corner is dead
  c = add3(c, [alb[0] * 0.2 + 6, alb[1] * 0.16 + 4, alb[2] * 0.1], 1 - cone * 0.7);
  // the paper's edge: a thin shadow on the counter along its far and right sides
  if (!onPaper) {
    const du = Math.abs(u) - PAPER_H[0];
    const dv = Math.abs(v) - PAPER_H[1];
    const near = Math.max(du, dv);
    if (near < 0.06 && near > 0) c = mul3(c, 0.55 + 0.45 * smooth(0.0, 0.06, near));
  }
  return [id, c];
}

const WALL_Y = 3.4;
/** The wall: deep mustard plaster, trowelled in a few broad strokes, the lamp's light one broad slanted band across it
 *  with hard edges, falling off towards its right. */
function shadeWall(p: V3): RGB {
  const x = p[0];
  const z = p[2];
  const f = fbm(x * 0.8, z * 0.8, 3);
  // the trowel: broad overlapping sweeps laid on the slant, each a flat plane a step lighter or darker than the next,
  // its lit lip a soft ridge
  const sw = fbm(x * 0.7 + z * 0.9, z * 0.6 - x * 0.5, 3);
  const plane = Math.floor(sw * 6) / 6;
  const lip = smooth(0.0, 0.05, sw * 6 - Math.floor(sw * 6)) * smooth(0.3, 0.08, sw * 6 - Math.floor(sw * 6));
  let alb: RGB = mul3([176, 124, 34], 0.74 + 0.14 * f + 0.22 * plane + 0.1 * lip);
  // old damp: one or two soft darker blooms low on the wall
  alb = mul3(alb, 1 - 0.16 * smooth(0.58, 0.7, fbm(x * 0.45 + 3, z * 0.7 + 1, 3)) * smooth(2.2, 0.6, z));
  // fine sand in the plaster
  alb = mul3(alb, 0.93 + 0.12 * fbm(x * 14, z * 14, 2));
  const s = x + 0.55 * z;
  const band = smooth(-2.7, -2.58, s) * smooth(0.95, 0.83, s) * smooth(-0.1, 0.1, z);
  const [l, fall] = lampAt(p);
  const kl = band * Math.max(0, -l[1] + 0.3) * Math.min(1, fall * 1.4) * (0.6 + 0.4 * smooth(0.9, -2.4, s));
  let c: RGB = [alb[0] * (0.3 + 0.95 * kl * WARM[0]), alb[1] * (0.24 + 0.95 * kl * WARM[1]), alb[2] * (0.16 + 0.95 * kl * WARM[2])];
  // the counter's lit paper bounces a little warmth up its foot
  c = add3(c, [40, 26, 8], smooth(0.9, 0.0, z) * 0.6);
  return c;
}

// ——— tracing ———

const ID_COUNTER = 1;
const ID_WALL = 2;
const ID_PAPER = 3;
const ID_MARK = 4;
const ID_BLOCK = 10;
const ID_NECK = 11;
const ID_COLLAR = 12;
const ID_KNOB = 13;
const ID_RUBBER = 14;
const ID_RELIEF = 15;

function sceneD(p: V3): number {
  const db = len3(p[0] - ST_B[0], p[1] - ST_B[1], p[2] - ST_B[2]);
  return db > ST_BR + 0.3 ? db - ST_BR : stampD(p);
}
function stampPart(p: V3): number {
  stampLocal(p);
  const parts: [number, number][] = [
    [rubberD(), ID_RUBBER],
    [blockD(), ID_BLOCK],
    [collarD(), ID_COLLAR],
    [neckD(), ID_NECK],
    [knobD(), ID_KNOB],
  ];
  let best = parts[0];
  for (const q of parts) if (q[0] < best[0]) best = q;
  if (best[1] === ID_RUBBER && sq.z < 0.025) {
    const g = glyphD(-sq.x / FACE_K, sq.y / FACE_K) * FACE_K;
    if (g < 0.004) return ID_RELIEF;
  }
  return best[1];
}
function sample(x: number, y: number): Sample | null {
  const d = CAM.ray(x, y);
  const tdz = d[2] < 0 ? (PAPER_T - EYE[2]) / d[2] : Infinity;
  const tw = (WALL_Y - EYE[1]) / d[1];
  const tEnd = Math.min(tdz, tw);
  const t = march(sceneD, EYE, d, 4, tEnd, 0.0008, 200);
  if (t > 0) {
    const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
    const n = normalAt(sceneD, p, 0.0012);
    const id = stampPart(p);
    return { id, c: shadeStamp(p, n, d, id) };
  }
  if (tdz < tw) {
    const [id, c] = shadeCounter([EYE[0] + d[0] * tdz, EYE[1] + d[1] * tdz, 0]);
    return { id, c };
  }
  return { id: ID_WALL, c: shadeWall([EYE[0] + d[0] * tw, WALL_Y, EYE[2] + d[2] * tw]) };
}
function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  // (the stamped ink isn't outlined: it's a print on the paper)
  if (hi === ID_MARK && lo < ID_BLOCK) return 0;
  if (hi < ID_BLOCK) return lo === ID_COUNTER && hi === ID_PAPER ? 1.2 : 1.4;
  if (lo < ID_BLOCK) return 3;
  if (hi === ID_RELIEF) return 1.2;
  if (lo === ID_NECK && hi === ID_KNOB) return 2;
  return 2.2;
}

const L = keyLight({
  x: 180,
  y: 90,
  col: '#ffc878',
  reach: 520,
  dark: '#160e04',
  fill: '#40300e',
  hot: '#fff4e0',
  rimCol: '#ffdca0',
});

export const COUPONCLIPPER_CARD: CardSceneSpec = {
  id: 'couponclipper',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 160, r: 125 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'scene',
      draw: (ctx) => {
        traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 3, sample, inkW, hex(INK), 50);
        L.surround(ctx, 0.05);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.06, sat: 0.06 }),
  shade: L.shade({ w: W, h: H }, 0.2, 0.55),
};

registerCardScene(COUPONCLIPPER_CARD);
