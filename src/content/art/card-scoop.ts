// Ice Cream Scoop's card (Common: a still; Common batch 41, the gate's IS4, the frozen wasp). The card stuns what it
// smacks, so the picture is the stun: outside a gelato kiosk at night a steel scoop holds up one big pistachio ball
// glowing like a lamp, and the wasp that dived at it hangs frozen stiff in the air beside it, rimed white, three stun
// stars round its head. No foot.
//
// Lit with the kit's lighting pass (keyLight): the pistachio ball is the one light and the brightest read, a glassy
// mint sphere with a near-white heart, scooped in ridges and flecked with nuts. Its light lands as a sphere's would:
// mirrored hard in the scoop's steel bowl and down its handle, mint on the wasp's frost (its near side white, its far
// side blue), on the wafer cone's grid waiting below, on the edge of the awning's scallops above and as a pool on the
// kiosk's dark boards behind, the wasp's and the scoop's shadows thrown across it. The counter-colour is the night's
// deep teal-black; the wafer and the wasp's bands warm.
//
// Far to near, per pixel in one 3D scene: the kiosk's boards and the awning's scalloped valance; traced pixel by pixel
// with march.ts and inked: the cone, the scoop (its bowl and handle), the ball, the wasp (head, thorax, banded
// abdomen, frosted wings, stiff legs); then the stun stars.
//
// Scale: the ball about 120 across, the group (ball, scoop, wasp, cone) filling the clear band.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, camera, march, normalAt, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#06100f';
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
const nrm = (v: V3): V3 => {
  const l = len3(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// ——— the camera (world units: z up, y away from us; the ball's middle at the origin) ———

const CAM = camera({ cx: 250, cy: 140, k: 600, pitch: (7 * Math.PI) / 180, dist: 6 });
const EYE = CAM.eye;

// ——— the ball: the one light ———

const BR = 0.6;
const MINT: RGB = [120, 255, 190];
/** The ball's light at p (normal n): a sphere light's N·L and fall-off; `wrap` softens the terminator. */
function ballLight(p: V3, n: V3, wrap = 0): number {
  const d2 = p[0] * p[0] + p[1] * p[1] + p[2] * p[2];
  const d = Math.sqrt(d2);
  const nl = -(n[0] * p[0] + n[1] * p[1] + n[2] * p[2]) / d;
  // a sphere's light wraps a little round a surface's terminator (its size)
  const k = clamp((nl + 0.25 + wrap) / (1.25 + wrap), 0, 1);
  return (k * BR * BR) / Math.max(d2, BR * BR);
}
/** The mint light on a material: green-white, deep. */
const mintOn = (alb: RGB, lit: number, amb: number, fill: RGB): RGB => [
  alb[0] * (amb + 1.6 * lit) + fill[0] * amb,
  alb[1] * (amb + 3.0 * lit) + fill[1] * amb,
  alb[2] * (amb + 2.3 * lit) + fill[2] * amb,
];
const FILL: RGB = [10, 34, 40];

// ——— the backdrop: the kiosk's boards behind, the awning's valance above ———

const WALL_Y = 1.3;
const AWN_Y = 36;

/** Something between a wall point and the ball (the scoop or the wasp): its shadow. */
function wallShadow(p: V3): number {
  const dx = -p[0];
  const dy = -p[1];
  const dz = -p[2];
  const dl = len3(dx, dy, dz);
  const d: V3 = [dx / dl, dy / dl, dz / dl];
  const t = march(occSdf, p, d, 0.05, dl - BR - 0.02, 0.004, 48);
  return t < 0 ? 1 : 0.5;
}

function backPx(x: number, y: number, o: Float32Array): void {
  let c: RGB;
  if (y < AWN_Y + scallop(x)) {
    c = awning(x, y);
  } else {
    const d = CAM.ray(x, y);
    const t = (WALL_Y - EYE[1]) / d[1];
    const p: V3 = [EYE[0] + d[0] * t, WALL_Y, EYE[2] + d[2] * t];
    c = boards(p);
  }
  put(o, c);
}

/** The valance's scalloped bottom edge: how far each scallop hangs below AWN_Y. */
const SC_W = 62;
const scallop = (x: number): number => {
  const f = (((x + 12) / SC_W) % 1) - 0.5;
  return 14 * Math.sqrt(Math.max(0, 1 - 4 * f * f));
};

/** The awning's valance: broad stripes of teal and cream canvas, front-on; the ball's mint catching its lower
 *  edge (hard, close to the ball) and fading up it; its scallops inked. */
function awning(x: number, y: number): RGB {
  const stripe = Math.floor((x + 12) / (SC_W / 2)) & 1;
  let alb: RGB = stripe ? [214, 206, 180] : [30, 110, 104];
  // the canvas's weave, coarse, and a seam at each stripe
  alb = mul3(alb, 0.84 + 0.22 * fbm(x * 0.12, y * 0.6, 2));
  const fs = (((x + 12) / (SC_W / 2)) % 1) * (SC_W / 2);
  if (fs < 1.4 || fs > SC_W / 2 - 1.4) alb = mul3(alb, 0.55);
  // a fold across it: the valance's hem rolled at its top
  if (y < 6) alb = mul3(alb, 0.6 + 0.4 * (y / 6));
  // the ball's light: from below and in front, strong on the hem near it
  const bx = 250;
  const by = 140;
  const dd = Math.hypot((x - bx) / 100, (y - by) / 100);
  const lit = (0.9 / (1 + 1.6 * dd * dd)) * (0.4 + 0.6 * smooth(0, AWN_Y + 14, y));
  let c = mintOn(alb, lit, 0.1, FILL);
  // the scallops' edge inked, and a hard mint rim just above the ink
  const edge = AWN_Y + scallop(x) - y;
  if (edge < 2) c = [6, 16, 15];
  else if (edge < 4.5) c = add3(c, [160, 360, 280], lit * 0.9);
  return c;
}

/** The kiosk's boards: wide tongue-and-groove, painted a dark teal, worn; the ball's pool on them, the scoop's and
 *  the wasp's shadows thrown into it. */
function boards(p: V3): RGB {
  const u = p[0];
  const v = p[2];
  const bw = 0.5;
  const col = Math.floor(u / bw);
  const fu = u / bw - col;
  const id = hash(col, 21);
  let alb: RGB = lerp3([26, 64, 64], [40, 86, 84], 0.5 * id + 0.5 * fbm(u * 3 + id * 7, v * 0.8, 3));
  // worn paint showing the grey wood through, in streaks along the board
  const wear = fbm(u * 18 + id * 5, v * 2.4, 3);
  if (wear > 0.6) alb = lerp3(alb, [84, 80, 70], smooth(0.6, 0.72, wear));
  // knots and nail heads, a few
  const kn = fbm(u * 7 + 2, v * 3 + id * 4, 2);
  if (kn > 0.8) alb = mul3(alb, 0.6);
  const n: V3 = [0, -1, 0];
  let lit = ballLight(p, n) * 3.6;
  if (lit > 0.03) lit *= wallShadow(p);
  let c = mintOn(alb, lit, 0.18, FILL);
  // the groove: dark, with a lit lip on the side to the ball
  const g = Math.min(fu, 1 - fu) * bw;
  if (g < 0.014) c = mul3(c, 0.22);
  else if (g < 0.03 && (fu < 0.5) === u > 0) c = add3(c, [60, 160, 120], lit * 0.9);
  // a rail across at hip height
  if (Math.abs(v + 1.05) < 0.09) c = mul3(c, Math.abs(v + 1.05) > 0.07 ? 0.3 : 1.25);
  return c;
}

// ——— the scoop: a steel bowl round the ball's lower left, its handle out to the bottom left ———

/** The bowl's opening faces up, right and towards us; the ball sits in it, half out. */
const BOWL_N: V3 = nrm([0.12, -0.28, 1]);
const BOWL_R = 0.68;
const BOWL_T = 0.035;
const BOWL_C: V3 = [-BOWL_N[0] * 0.12, -BOWL_N[1] * 0.12, -BOWL_N[2] * 0.12];
/** The handle leaves the bowl's left side, a little below its rim, and runs down to the bottom left. */
const POLE: V3 = [BOWL_C[0] - BOWL_R * 0.93, BOWL_C[1] - 0.05, BOWL_C[2] - 0.22];
const H_END: V3 = [-2.9, -0.6, -1.55];

function segD(p: V3, a: V3, b: V3): [number, number] {
  const ex = b[0] - a[0];
  const ey = b[1] - a[1];
  const ez = b[2] - a[2];
  const t = clamp(((p[0] - a[0]) * ex + (p[1] - a[1]) * ey + (p[2] - a[2]) * ez) / (ex * ex + ey * ey + ez * ez), 0, 1);
  return [len3(p[0] - a[0] - ex * t, p[1] - a[1] - ey * t, p[2] - a[2] - ez * t), t];
}
function bowlD(p: V3): number {
  const qx = p[0] - BOWL_C[0];
  const qy = p[1] - BOWL_C[1];
  const qz = p[2] - BOWL_C[2];
  const shell = Math.abs(len3(qx, qy, qz) - BOWL_R) - BOWL_T;
  const h = qx * BOWL_N[0] + qy * BOWL_N[1] + qz * BOWL_N[2];
  const cut = h - 0.08;
  // the rolled lip round its rim: a ring
  const rx = qx - BOWL_N[0] * h;
  const ry = qy - BOWL_N[1] * h;
  const rz = qz - BOWL_N[2] * h;
  const lip = Math.hypot(len3(rx, ry, rz) - LIP_R, h - 0.08) - 0.045;
  return Math.min(Math.max(shell, cut), lip);
}
const LIP_R = Math.sqrt(BOWL_R * BOWL_R - 0.08 * 0.08);
/** The handle: a stout steel shaft from the bowl's back, swelling into a grip. */
function handleD(p: V3): number {
  const [d, t] = segD(p, POLE, H_END);
  const r = 0.12 + 0.07 * smooth(0.3, 0.55, t) - 0.02 * smooth(0.92, 1, t);
  return d - r;
}

// ——— the cone: a wafer cone waiting below the ball, tip down out of the frame ———

const CONE_TOP: V3 = [1.5, -0.25, -0.88];
const CONE_R = 0.44;
const CONE_L = 1.9;
function coneD(p: V3): number {
  const qx = p[0] - CONE_TOP[0];
  const qy = p[1] - CONE_TOP[1];
  const qz = p[2] - CONE_TOP[2];
  const h = -qz;
  const rr = CONE_R * (1 - h / CONE_L);
  const r = Math.sqrt(qx * qx + qy * qy);
  const ca = CONE_L / Math.hypot(CONE_L, CONE_R);
  const side = Math.abs((r - rr) * ca) - 0.03;
  // the rolled lip at its top
  const lip = Math.hypot(r - CONE_R, qz + 0.01) - 0.055;
  return Math.min(Math.max(side, qz, h - CONE_L), lip);
}

// ——— the wasp: head to the ball, frozen stiff ———

const WC: V3 = [1.62, 0.0, 0.5];
interface Ell {
  c: V3;
  r: V3;
}
const HEAD: Ell = { c: [WC[0] - 0.42, WC[1] - 0.02, WC[2] + 0.04], r: [0.17, 0.17, 0.18] };
const THOR: Ell = { c: [WC[0] - 0.12, WC[1], WC[2]], r: [0.2, 0.17, 0.18] };
const ABD: Ell = { c: [WC[0] + 0.38, WC[1] + 0.02, WC[2] - 0.12], r: [0.38, 0.2, 0.21] };
/** An ellipsoid's distance (the usual bound). */
function ellD(p: V3, e: Ell): number {
  const x = (p[0] - e.c[0]) / e.r[0];
  const y = (p[1] - e.c[1]) / e.r[1];
  const z = (p[2] - e.c[2]) / e.r[2];
  const k0 = len3(x, y, z);
  const k1 = len3(x / e.r[0], y / e.r[1], z / e.r[2]);
  return (k0 * (k0 - 1)) / (k1 || 1);
}
/** The abdomen tilted down along its length (rotated about y by a little). */
const ABD_TILT = 0.32;
function abdD(p: V3): number {
  const dx = p[0] - ABD.c[0];
  const dz = p[2] - ABD.c[2];
  const cs = Math.cos(ABD_TILT);
  const sn = Math.sin(ABD_TILT);
  const q: V3 = [ABD.c[0] + dx * cs - dz * sn, p[1], ABD.c[2] + dx * sn + dz * cs];
  // pointed at its sting
  const along = (q[0] - ABD.c[0]) / ABD.r[0];
  const pinch = 1 - 0.35 * smooth(0.3, 1, along);
  const e: Ell = { c: ABD.c, r: [ABD.r[0], ABD.r[1] * pinch, ABD.r[2] * pinch] };
  return ellD(q, e);
}
/** The wings: two flat ellipses swept up and back off the thorax, stiff with frost. */
const WINGS: { c: V3; u: V3; v: V3; a: number; b: number }[] = [
  { c: [WC[0] + 0.12, WC[1] - 0.1, WC[2] + 0.38], u: nrm([0.62, -0.2, 0.75]), v: nrm([0.72, 0.1, -0.6]), a: 0.4, b: 0.15 },
  { c: [WC[0] + 0.3, WC[1] + 0.12, WC[2] + 0.3], u: nrm([0.85, 0.15, 0.5]), v: nrm([0.45, 0.2, -0.86]), a: 0.36, b: 0.13 },
];
function wingD(p: V3, w: (typeof WINGS)[number]): number {
  const qx = p[0] - w.c[0];
  const qy = p[1] - w.c[1];
  const qz = p[2] - w.c[2];
  const a = qx * w.u[0] + qy * w.u[1] + qz * w.u[2];
  const b = qx * w.v[0] + qy * w.v[1] + qz * w.v[2];
  const nx = w.u[1] * w.v[2] - w.u[2] * w.v[1];
  const ny = w.u[2] * w.v[0] - w.u[0] * w.v[2];
  const nz = w.u[0] * w.v[1] - w.u[1] * w.v[0];
  const nl = len3(nx, ny, nz);
  const h = (qx * nx + qy * ny + qz * nz) / nl;
  const e = Math.sqrt((a / w.a) ** 2 + (b / w.b) ** 2) - 1;
  return Math.max(e * Math.min(w.a, w.b), Math.abs(h) - 0.012);
}
/** Six legs, stiff, bent once, hanging; two antennae from the head towards the ball. */
const LEGS: [V3, V3, V3][] = [-0.18, -0.06, 0.06].flatMap((dx, i) =>
  [-1, 1].map(
    (s): [V3, V3, V3] => [
      [WC[0] + dx, WC[1] + s * 0.08, WC[2] - 0.12],
      [WC[0] + dx - 0.08 + i * 0.06, WC[1] + s * 0.2, WC[2] - 0.34],
      [WC[0] + dx - 0.02 + i * 0.12, WC[1] + s * 0.24, WC[2] - 0.6],
    ],
  ),
);
const ANT: [V3, V3][] = [
  [
    [HEAD.c[0] - 0.08, HEAD.c[1] - 0.05, HEAD.c[2] + 0.13],
    [HEAD.c[0] - 0.36, HEAD.c[1] - 0.12, HEAD.c[2] + 0.36],
  ],
  [
    [HEAD.c[0] - 0.06, HEAD.c[1] + 0.06, HEAD.c[2] + 0.14],
    [HEAD.c[0] - 0.3, HEAD.c[1] + 0.12, HEAD.c[2] + 0.42],
  ],
];
function legD(p: V3): number {
  let d = 9;
  for (const [a, b, c] of LEGS) d = Math.min(d, segD(p, a, b)[0] - 0.032, segD(p, b, c)[0] - 0.026);
  for (const [a, b] of ANT) d = Math.min(d, segD(p, a, b)[0] - 0.022);
  return d;
}

// ——— the parts, together ———

const ID_BALL = 1;
const ID_BOWL = 2;
const ID_HANDLE = 3;
const ID_CONE = 4;
const ID_HEAD = 5;
const ID_THOR = 6;
const ID_ABD = 7;
const ID_WING = 8;
const ID_LEG = 10;

const ballD = (p: V3): number => len3(p[0], p[1], p[2]) - BR;
function waspD(p: V3): number {
  return Math.min(ellD(p, HEAD), ellD(p, THOR), abdD(p), wingD(p, WINGS[0]), wingD(p, WINGS[1]), legD(p));
}
/** Everything but the ball (what throws a shadow on the boards). */
function occSdf(p: V3): number {
  return Math.min(bowlD(p), handleD(p), waspD(p));
}
const sceneD = (p: V3): number => Math.min(ballD(p), occSdf(p), coneD(p));

/** Which part is nearest p. */
function partAt(p: V3): number {
  let best = ballD(p);
  let id = ID_BALL;
  const tryD = (d: number, i: number): void => {
    if (d < best) {
      best = d;
      id = i;
    }
  };
  tryD(bowlD(p), ID_BOWL);
  tryD(handleD(p), ID_HANDLE);
  tryD(coneD(p), ID_CONE);
  tryD(ellD(p, HEAD), ID_HEAD);
  tryD(ellD(p, THOR), ID_THOR);
  tryD(abdD(p), ID_ABD);
  tryD(wingD(p, WINGS[0]), ID_WING);
  tryD(wingD(p, WINGS[1]), ID_WING + 1);
  tryD(legD(p), ID_LEG);
  return id;
}

// ——— shading ———

/** The night's surroundings, as the steel mirrors them: the teal-black kiosk, the awning's stripes overhead, and the
 *  ball itself, white-mint, wherever a reflected ray meets it. */
function env(o: V3, r: V3, grooves: boolean): RGB {
  // the ball
  const b = dot(o, r);
  const c = dot(o, o) - BR * BR;
  const disc = b * b - c;
  if (disc > 0 && -b - Math.sqrt(disc) > 0) {
    const t = -b - Math.sqrt(disc);
    const q: V3 = [o[0] + r[0] * t, o[1] + r[1] * t, o[2] + r[2] * t];
    const facing = Math.max(0, -dot(nrm(q), r));
    return lerp3([90, 260, 170], [620, 700, 620], facing ** 1.5);
  }
  // the awning overhead: broad pale stripes, lit mint from below
  if (r[2] > 0.3) return [330, 380, 350];
  // the boards' lit pool round the steel's horizon: bright, their grooves dark through it
  if (r[2] > -0.5) {
    const a = Math.atan2(r[0], r[1]);
    const groove = Math.abs((((a * 4) % 1) + 1) % 1 - 0.5) < 0.05;
    // a hard bright band (the boards' pool) between two darks
    const band = r[2] > -0.4 && r[2] < 0.02;
    let c: RGB = band ? lerp3([110, 250, 190], [260, 420, 340], smooth(-0.4, -0.02, r[2])) : r[2] > 0.02 ? [6, 22, 24] : [10, 34, 34];
    if (!band) c = mul3(c, 0.6 + 0.4 * smooth(-0.6, 0.3, r[1]));
    if (groove && grooves) c = mul3(c, 0.35);
    return c;
  }
  // the pavement below, the ball's pool on it
  const tg = (-2.6 - o[2]) / r[2];
  const gx = o[0] + r[0] * tg;
  const gy = o[1] + r[1] * tg;
  const pool = 1 / (1 + 0.35 * (gx * gx + gy * gy));
  return lerp3([4, 12, 14], [60, 160, 130], pool);
}

/** Steel: dark and mirror-bright, the ball in it, a brushed grain along the handle. */
function shadeSteel(p: V3, n: V3, d: V3, handle: boolean): RGB {
  const r: V3 = [d[0] - 2 * dot(d, n) * n[0], d[1] - 2 * dot(d, n) * n[1], d[2] - 2 * dot(d, n) * n[2]];
  let c = env(p, r, !handle);
  const fres = 0.85 + 0.15 * (1 - Math.max(0, -dot(d, n))) ** 2;
  c = mul3(c, fres);
  // the ball's light on it (the steel's diffuse)
  const lit = ballLight(p, n, 0.1);
  c = add3(c, mul3(MINT, 0.35 * lit), 1);
  // the grain: along the handle, round the bowl
  // the ball's mint rim on its edge turned to the ball
  const nv = Math.max(0, -dot(d, n));
  c = add3(c, [140, 330, 250], Math.min(1, lit * 3) * (1 - nv) ** 2);
  return handle ? c : mul3(c, 0.95 + 0.08 * fbm(p[2] * 12, p[0] * 12, 2));
}

/** The ball: a glassy mint sphere glowing from within, near-white at its heart, scooped in curling ridges and flecked
 *  with pistachio bits; a hard window of the awning on its top. Hot values on purpose (put() tones them). */
function shadeBall(p: V3, n: V3, d: V3): RGB {
  const facing = Math.max(0, -dot(n, d));
  // its heart: through more of it, brighter
  const k = facing ** 1.3;
  let c: RGB = lerp3([30, 150, 100], [130, 340, 230], smooth(0, 0.7, k));
  c = lerp3(c, [520, 660, 580], smooth(0.86, 1, k));
  // the scoop's ridges: curling bands round a point on its upper right
  const ax = p[0] - 0.3;
  const az = p[2] - 0.38;
  const ay = p[1] + 0.3;
  const rr = len3(ax, ay, az) * 4.2 + 0.8 * fbm(p[0] * 2, p[2] * 2, 2);
  const ridge = Math.abs(((rr % 1) + 1) % 1 - 0.5);
  if (ridge < 0.08) c = mul3(c, 0.45 + 0.55 * (ridge / 0.08));
  else if (ridge < 0.16) c = add3(c, [80, 130, 100], 0.7 * (1 - (ridge - 0.08) / 0.08));
  // pistachio bits: darker green-brown flecks, a few
  const fl = fbm(p[0] * 14 + 3, p[2] * 14 + p[1] * 14, 2);
  if (fl > 0.8) c = lerp3(c, [40, 110, 40], 0.75);
  // the rim: darker, deeper green, then a fine bright fresnel edge
  c = mul3(c, 0.6 + 0.4 * smooth(0, 0.35, facing));
  c = add3(c, [80, 200, 160], 0.5 * (1 - facing) ** 6);
  // the awning's window: a hard pale slab on its upper left
  const r: V3 = [d[0] - 2 * dot(d, n) * n[0], d[1] - 2 * dot(d, n) * n[1], d[2] - 2 * dot(d, n) * n[2]];
  if (r[2] > 0.5 && r[0] < 0.1 && r[0] > -0.55) c = add3(c, [240, 255, 250], 0.75);
  return c;
}

/** The wafer: golden-brown, a big raised grid; the mint catching the ridges turned to the ball. */
function shadeCone(p: V3, n: V3, d: V3): RGB {
  const qx = p[0] - CONE_TOP[0];
  const qy = p[1] - CONE_TOP[1];
  const qz = p[2] - CONE_TOP[2];
  const ang = Math.atan2(qx, -qy);
  const r = Math.sqrt(qx * qx + qy * qy);
  const lip = r > CONE_R - 0.03 && qz > -0.09;
  let alb: RGB = [196, 136, 70];
  let nn = n;
  if (!lip) {
    // the grid: two sets of diagonal ridges
    const g1 = ang * 3.2 + qz * 4.2;
    const g2 = ang * 3.2 - qz * 4.2;
    const l1 = 0.5 - Math.abs((((g1 % 1) + 1) % 1) - 0.5);
    const l2 = 0.5 - Math.abs((((g2 % 1) + 1) % 1) - 0.5);
    const e = Math.min(l1, l2);
    if (e < 0.06) {
      // the grooves: deep and dark
      alb = [70, 40, 20];
    } else {
      // the raised squares: their top edge catching light (the normal tipped up near it)
      alb = mul3([214, 156, 84], 0.85 + 0.2 * fbm(ang * 6, qz * 12, 2));
      if (e < 0.14) nn = nrm([n[0] * 0.6, n[1] * 0.6, n[2] * 0.6 + 0.6]);
    }
  } else alb = [214, 156, 86];
  // toasted darker down towards its tip
  alb = mul3(alb, 0.75 + 0.25 * smooth(-1.4, -0.2, qz));
  const lit = ballLight(p, nn, 0.15);
  let c = mintOn(alb, lit * 1.1, 0.16, FILL);
  // a warm cast of its own (the wafer's colour in the shade, not blue-black)
  c = add3(c, [40, 22, 8], 0.6);
  const nv = Math.max(0, -dot(d, nn));
  c = add3(c, [150, 340, 250], Math.min(1, lit * 4) * (1 - nv) ** 1.3);
  return c;
}

/** The wasp's body: yellow and black, glossy, and rimed with frost on its tops (white, crystalline); the mint light
 *  white on its near side, the frost blue on its far side. */
function shadeWasp(id: number, p: V3, n: V3, d: V3): RGB {
  let alb: RGB;
  if (id === ID_ABD) {
    // bands along the abdomen: black and yellow
    const along = (p[0] - ABD.c[0]) * Math.cos(ABD_TILT) + (p[2] - ABD.c[2]) * Math.sin(ABD_TILT);
    const band = Math.floor((along / ABD.r[0] + 1) * 3.2);
    alb = band & 1 ? [255, 206, 36] : [22, 18, 16];
  } else if (id === ID_HEAD) {
    // its face yellow, its compound eyes big and black (on its sides, facing us)
    const ex = p[0] - HEAD.c[0];
    const ey = p[1] - HEAD.c[1];
    const ez = p[2] - HEAD.c[2];
    const eye = ey < -0.05 && Math.hypot(ex - 0.01, ez - 0.03) < 0.115;
    alb = eye ? [12, 10, 16] : [255, 206, 36];
  } else if (id === ID_THOR) {
    alb = [26, 22, 20];
    if (Math.abs(p[1] - THOR.c[1] + 0.12) < 0.04 && p[2] > THOR.c[2]) alb = [240, 190, 40];
  } else alb = [30, 26, 24];
  // the frost: on the tops and on the side towards the ball, a crust of crystals
  // (crisp patches of rime, hard-edged, the colours vivid between them)
  const frN = n[2] + 0.35 * -n[0] + 0.5 * (fbm(p[0] * 16, p[1] * 16 + p[2] * 16, 3) - 0.5);
  const fr = frN > 0.3 ? 1 : frN > 0.24 ? 0.6 : 0;
  const crystal = fbm(p[0] * 60 + 3, p[2] * 60 + p[1] * 40, 1) > 0.6;
  alb = lerp3(alb, crystal ? [255, 255, 255] : [206, 232, 244], fr);
  const lit = ballLight(p, n, 0.2);
  let c = mintOn(alb, lit * 2.6, 0.1, FILL);
  // a little warm of its own in the shade, so the yellow holds yellow
  c = add3(c, mul3(alb, 0.22), 1);
  // gloss: a hard white highlight where its chitin turns the ball back to us
  const r: V3 = [d[0] - 2 * dot(d, n) * n[0], d[1] - 2 * dot(d, n) * n[1], d[2] - 2 * dot(d, n) * n[2]];
  const toBall = nrm([-p[0], -p[1], -p[2]]);
  const sp = Math.max(0, dot(r, toBall));
  c = add3(c, [200, 300, 260], sp ** 40 * 1.2);
  // the ball's mint rim on its edges turned to it
  const nv = Math.max(0, -dot(d, n));
  c = add3(c, [140, 330, 250], Math.min(1, lit * 5) * (1 - nv) ** 2);
  // its far side: the night's blue on the frost
  c = add3(c, [30, 60, 90], 0.5 * fr * smooth(0.0, -0.6, -n[0]));
  return c;
}

/** A frosted wing: opaque with rime, white-blue, a few dark veins; lit mint on its edge to the ball. */
function shadeWing(p: V3, n: V3, w: (typeof WINGS)[number]): RGB {
  const qx = p[0] - w.c[0];
  const qy = p[1] - w.c[1];
  const qz = p[2] - w.c[2];
  const a = (qx * w.u[0] + qy * w.u[1] + qz * w.u[2]) / w.a;
  const b = (qx * w.v[0] + qy * w.v[1] + qz * w.v[2]) / w.b;
  let alb: RGB = lerp3([190, 222, 236], [240, 250, 255], 0.5 + 0.5 * fbm(a * 4, b * 4, 2));
  // veins: a spine along it and two cross veins
  if (Math.abs(b - 0.25 * a) < 0.06 || Math.abs(a - 0.1 - 0.2 * b) < 0.04 || Math.abs(a + 0.4 - 0.2 * b) < 0.04) alb = [60, 80, 96];
  // its edge thicker with rime
  const e = Math.sqrt(a * a + b * b);
  if (e > 0.86) alb = [240, 250, 255];
  const nn: V3 = n[1] > 0 ? [-n[0], -n[1], -n[2]] : n;
  const lit = ballLight(p, nn, 0.4);
  return mintOn(alb, lit * 2.4, 0.3, FILL);
}

function sample(x: number, y: number): Sample | null {
  const d = CAM.ray(x, y);
  const t = march(sceneD, EYE, d, 3.5, 9, 0.0008, 160);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
  const id = partAt(p);
  const n = normalAt(sceneD, p, 0.0012);
  switch (id) {
    case ID_BALL:
      return { id, c: shadeBall(p, n, d) };
    case ID_BOWL:
      return { id, c: shadeSteel(p, n, d, false) };
    case ID_HANDLE:
      return { id, c: shadeSteel(p, n, d, true) };
    case ID_CONE:
      return { id, c: shadeCone(p, n, d) };
    case ID_WING:
    case ID_WING + 1:
      return { id, c: shadeWing(p, n, WINGS[id - ID_WING]) };
    default:
      return { id, c: shadeWasp(id, p, n, d) };
  }
}
function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (lo === 0) return 3;
  if (lo === ID_BOWL && hi === ID_HANDLE) return 1.4;
  if (lo === ID_HEAD || lo === ID_THOR || lo === ID_ABD) return 1.6;
  if (lo === ID_BALL) return 2.4;
  return 1.8;
}

// ——— the stun stars: three, crisp, round the wasp's head ———

function stunStars(ctx: Ctx): void {
  const [hx, hy] = CAM.proj([HEAD.c[0], HEAD.c[1], HEAD.c[2] + 0.34]);
  ctx.save();
  // the orbit: a thin inked ellipse they ride on
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = 'rgba(200,255,230,0.55)';
  ctx.beginPath();
  ctx.ellipse(hx, hy, 40, 12, -0.1, 0, Math.PI * 2);
  ctx.stroke();
  for (const [a, r] of [
    [2.6, 12],
    [4.5, 10],
    [0.5, 11],
  ] as [number, number][]) {
    const sx = hx + 40 * Math.cos(a);
    const sy = hy + 12 * Math.sin(a);
    const star = (k: number): void => {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rr = (i & 1 ? r * 0.45 : r) * k;
        const an = -Math.PI / 2 + (i * Math.PI) / 5 + a * 0.3;
        if (i) ctx.lineTo(sx + rr * Math.cos(an), sy + rr * Math.sin(an));
        else ctx.moveTo(sx + rr * Math.cos(an), sy + rr * Math.sin(an));
      }
      ctx.closePath();
    };
    star(1);
    ctx.fillStyle = '#ffd84a';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    star(0.5);
    ctx.fillStyle = '#fffbe0';
    ctx.fill();
  }
  ctx.restore();
}

const [LX, LY] = CAM.proj([0, 0, 0]);
const L = keyLight({
  x: LX,
  y: LY,
  col: '#5affc0',
  reach: 300,
  dark: '#03100f',
  fill: '#123a40',
  hot: '#eafff4',
  rimCol: '#a0ffd8',
});

export const SCOOP_CARD: CardSceneSpec = {
  id: 'scoop',
  frame: 'window',
  motion: 'still',
  focus: { x: 300, y: 140, r: 120 },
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
        traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 3, sample, inkW, hex(INK), 90);
        stunStars(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.03, cool: 0.08, sat: 0.06 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.5),
};

registerCardScene(SCOOP_CARD);
