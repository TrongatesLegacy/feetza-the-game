// Cheap Cheese's card (Common: a still; Common batch 25, the gate's CH2, the spray can). The card pays more coins but
// costs the pizzas freshness, so the picture is the cheap trick that pays: an aerosol can of cheese squirting a gaudy
// neon-orange swirl onto a pizza that droops off its paper plate, gold coins popping out of the nozzle with the squirt.
// No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the swirl itself, glowing neon orange from within. Its
// light lands on the cobalt can's near side (a hot orange band and glints on the chrome), on the pizza round its foot
// (a glowing puddle where it oozed, the cheese and pepperoni lit warm, falling off to the edges), under the coins (gold
// lit from below) and on the plate's fluted rim; the night round it is a deep navy, the can's far side rimmed cool.
//
// Far to near: a near-black navy ground with a cheap advert's burst of dim rays behind the swirl, a halftone print and
// a few dim stars; the coins' trails from the nozzle; then traced pixel by pixel with march.ts as solids, every edge inked: the paper plate's rim, the pizza drooping over it
// (sauce, rubbery cheese, pepperoni, a crust), the swirl (a piped ridged spiral, the stream from the nozzle into its
// tip, a few flung drops), the can (a cobalt label with a yellow band and CHEEZ on it, a chrome shoulder and bead, a red
// actuator, its nozzle) and the coins in the air (milled gold with a stamped slice).
//
// Scale: the swirl about 55% of the clear band's height and the can across the upper left, together about 65%, all
// inside the shop's 1.3:1 crop; the pizza across the bottom, its droop in the lower right.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, cross, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx, makeCanvas } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

/** The colours the shading asks for, parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
/** Lengths (Math.hypot is slow in the march's inner loop). */
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const TAU = Math.PI * 2;

const W = 560;
const H = 300;
const INK = '#07060c';

// ——— the camera (world units: z up, y away from us; the pizza's middle near the origin) ———

const CAM = camera({ cx: 262, cy: 258, k: 880, pitch: (17 * Math.PI) / 180, dist: 9 });

// ——— the pizza and its plate ———

/** The pizza's middle, its radius and its thickness; the paper plate's middle (up and to the left of the pizza's, so
 *  the pizza hangs off its front right) and radius. */
const PC: V3 = [1.2, -0.1, 0];
const PR = 1.38;
const PT = 0.05;
const PLC: V3 = [0.4, 0.15, 0];
const PLATE_R = 1.05;
/** The plate's and the pizza's height (they float on nothing: no table). */
const ZB = 0.3;
/** How far past the plate's rim a point of the pizza lies (0 on the plate), the fold's stiffness there. */
function overhang(x: number, y: number): number {
  return Math.max(0, len2(x - PLC[0], y - PLC[1]) - PLATE_R + 0.06);
}
function foldK(x: number, y: number): number {
  return 1.0 + 0.45 * Math.cos(Math.atan2(y - PC[1], x - PC[0]) * 6 + 1);
}
/** The pizza's underside height at (x, y): flat on the plate's rim, then drooping off it in soft folds. */
function pizzaZ(x: number, y: number): number {
  const t = overhang(x, y);
  return ZB + 0.11 - t * (0.28 + foldK(x, y) * t);
}

function pizzaD(p: V3): number {
  const x = p[0] - PC[0];
  const y = p[1] - PC[1];
  const r = len2(x, y);
  if (r > PR + 0.2 || p[2] > ZB + 0.5) return Math.max(r - PR - 0.1, p[2] - ZB - 0.4, 0.05);
  // the fold's stiffness depends only on the angle round the pizza, so the crust's point (on the same ray) shares it;
  // the slab's slope factor g takes only the droop along the radius (the folds' turn round it is gentle: still a bound)
  const fk = foldK(p[0], p[1]);
  const t = overhang(p[0], p[1]);
  const f = ZB + 0.11 - t * (0.28 + fk * t);
  const g = Math.sqrt(1 + (t > 0 ? 0.28 + 2 * fk * t : 0) ** 2);
  // the bread: a slab following the droop, cut at its rim
  const slab = Math.max((Math.abs(p[2] - f - PT / 2) - PT / 2) / g, r - PR + 0.06);
  // the crust: a fat ring round its edge, following the droop
  const k = (PR - 0.11) / (r || 1);
  const tc = overhang(PC[0] + x * k, PC[1] + y * k);
  const fc = ZB + 0.11 - tc * (0.28 + fk * tc);
  const crust = len2(r - (PR - 0.12), (p[2] - fc - 0.07) * 1.05) - 0.12;
  return Math.min(slab, crust * 0.9);
}

function plateD(p: V3): number {
  const x = p[0] - PLC[0];
  const y = p[1] - PLC[1];
  const r = len2(x, y);
  if (r > PLATE_R + 0.1 || p[2] > ZB + 0.3) return Math.max(r - PLATE_R, p[2] - ZB - 0.2, 0.05);
  // a paper plate: a thin dish, its fluted rim rising to its edge
  const a = Math.atan2(y, x);
  const flute = 0.008 * Math.cos(a * 54);
  const top = ZB + 0.1 * smooth(PLATE_R - 0.32, PLATE_R - 0.04, r) + flute * smooth(PLATE_R - 0.33, PLATE_R - 0.15, r);
  return Math.max(Math.abs(p[2] - top + 0.01) - 0.012, r - PLATE_R);
}

// ——— the swirl ———

/** The swirl's foot (on the pizza), its height, the helix's radius at its foot, the rise a turn. */
const SC: V3 = [0.85, 0.0, ZB + 0.16];
const SH = 1.02;
const SR0 = 0.47;
const SP = 0.27;
const swirlR = (h: number): number => SR0 * Math.max(0, 1 - h / (SH + 0.08)) ** 0.85;
const tubeR = (h: number): number => 0.17 - 0.07 * Math.min(1, h / SH);
/** The swirl's light: its heart, a little up from its foot. */
const SL: V3 = [SC[0], SC[1] - 0.25, SC[2] + 0.7];

function swirlD(p: V3): number {
  const x = p[0] - SC[0];
  const y = p[1] - SC[1];
  const h = p[2] - SC[2];
  const r = len2(x, y);
  // the bound: a cone round it
  const bound = Math.max(r - 0.78, h - SH - 0.25, -h - 0.05);
  if (bound > 0.15) return bound;
  const th = Math.atan2(y, x) / TAU;
  const n0 = Math.round(h / SP - th);
  let m = 9;
  for (let n = n0 - 1; n <= n0 + 1; n++) {
    let ht = SP * (n + th);
    if (ht < 0) ht = 0;
    if (ht > SH) ht = SH;
    const R = swirlR(ht);
    const dx = r - R;
    const dz = h - ht;
    // a piped bead with a star tip's ridges along it
    const psi = Math.atan2(dz, dx);
    const d = len2(dx, dz) - tubeR(ht) * (1 + 0.09 * Math.cos(psi * 7));
    if (d < m) m = d;
  }
  // the core, filling the spiral (so no gap shows through)
  const core = Math.max(r - swirlR(Math.max(0, h)) * 0.92, -h, h - SH);
  // its tip: a small curl drawn up to the stream
  const tip = len3(x + 0.03, y, h - SH - 0.06) - 0.09;
  return Math.min(m, core, tip) * 0.7;
}

// ——— the can ———

/** The nozzle's tip (world), the can's axis (towards the nozzle) and two axes across it. */
const NZ: V3 = [0.08, -0.1, 1.62];
const CA = norm([Math.cos(0.15), -0.12, -Math.sin(0.15)]);
const CU = norm(cross(CA, [0, 1, 0]));
const CV = cross(CU, CA);
/** Back along the axis from the nozzle's tip: the nozzle, the actuator, the shoulder, the body and its foot. */
const NOZ_L = 0.26;
const ACT0 = 0.22;
const ACT1 = 0.5;
const SH0 = 0.46;
const BODY0 = 0.74;
const BODY1 = 1.62;
const CANR = 0.36;
/** The stream: from the nozzle's tip to the swirl's tip, bowed down a little (a polyline of capsules). */
const STREAM_N = 10;
const STREAM: V3[] = [];
{
  const a = NZ;
  const c: V3 = [SC[0] - 0.02, SC[1], SC[2] + SH + 0.1];
  const b: V3 = [NZ[0] + CA[0] * 0.35, NZ[1] + CA[1] * 0.35, NZ[2] + CA[2] * 0.35];
  for (let i = 0; i <= STREAM_N; i++) {
    const t = i / STREAM_N;
    const u = 1 - t;
    STREAM.push([u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1], u * u * a[2] + 2 * u * t * b[2] + t * t * c[2]]);
  }
}

/** A point in the can's frame: [along the axis back from the tip, across (away from us), across (up)]. */
function canLocal(p: V3): V3 {
  const q: V3 = [p[0] - NZ[0], p[1] - NZ[1], p[2] - NZ[2]];
  return [-dot(q, CA), dot(q, CV), dot(q, CU)];
}

function canD(p: V3): number {
  // canLocal inlined: this is the hottest call near the can
  const qx = p[0] - NZ[0];
  const qy = p[1] - NZ[1];
  const qz = p[2] - NZ[2];
  const s = -(qx * CA[0] + qy * CA[1] + qz * CA[2]);
  const u = qx * CV[0] + qy * CV[1] + qz * CV[2];
  const v = qx * CU[0] + qy * CU[1] + qz * CU[2];
  const r = len2(u, v);
  // the bound: a capsule round it
  if (s < -0.1 || s > BODY1 + 0.1 || r > CANR + 0.12) return Math.max(-s - 0.1, s - BODY1 - 0.1, r - CANR - 0.1, 0.02);
  // the nozzle: a slim tube, flared a little at its tip
  const nr = 0.05 + 0.012 * smooth(0.06, 0, s);
  const noz = Math.max(r - nr, Math.abs(s - NOZ_L / 2) - NOZ_L / 2);
  // the actuator: a squat cap, rounded
  const act = len2(Math.max(r - 0.15, 0), Math.max(Math.abs(s - (ACT0 + ACT1) / 2) - (ACT1 - ACT0) / 2 + 0.04, 0)) - 0.04;
  // the shoulder: a dome from the actuator out to the body, a bead where it meets the body
  const dome = Math.max(len2(r / CANR, (s - BODY0) / (BODY0 - SH0 + 0.04)) - 1, s - BODY0) * 0.26;
  const bead = len2(r - CANR + 0.005, s - BODY0) - 0.028;
  // the body, its foot's edge rounded
  const body = len2(Math.max(r - CANR + 0.03, 0), Math.max(Math.abs(s - (BODY0 + BODY1) / 2) - (BODY1 - BODY0) / 2 + 0.03, 0)) - 0.03;
  const foot = len2(r - CANR + 0.01, s - BODY1 + 0.06) - 0.03;
  return Math.min(noz, act, dome, bead, body, foot);
}

function streamD(p: V3): number {
  let m = 9;
  for (let i = 0; i < STREAM.length - 1; i++) {
    const a = STREAM[i];
    const b = STREAM[i + 1];
    const bx = b[0] - a[0];
    const by = b[1] - a[1];
    const bz = b[2] - a[2];
    const px = p[0] - a[0];
    const py = p[1] - a[1];
    const pz = p[2] - a[2];
    const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
    const d = len3(px - bx * t, py - by * t, pz - bz * t) - (0.055 + 0.035 * ((i + t) / STREAM_N));
    if (d < m) m = d;
  }
  return m;
}

/** Flung drops of the cheese (middle, radius). */
const DROPS: readonly (readonly [number, number, number, number])[] = [
  [1.5, -0.1, 1.35, 0.06],
  [1.72, -0.15, 1.05, 0.045],
  [0.2, -0.1, 0.95, 0.05],
  [1.95, -0.2, 0.7, 0.035],
  [-0.05, -0.2, 0.62, 0.035],
  [-0.75, -0.5, 0.42, 0.05],
  [-1.15, -0.6, 0.05, 0.04],
  [-0.45, -0.7, -0.05, 0.035],
];
function dropsD(p: V3): number {
  let m = 9;
  for (const [x, y, z, r] of DROPS) m = Math.min(m, len3((p[0] - x) * 0.85, p[1] - y, p[2] - z) - r);
  return m;
}

// ——— the coins ———

interface Coin {
  c: V3;
  n: V3;
  u: V3;
  v: V3;
  r: number;
}
const CR = 0.21;
const CT = 0.04;
function coinAt(x: number, y: number, z: number, yaw: number, tilt: number, r = CR): Coin {
  const n = norm([Math.sin(yaw) * Math.cos(tilt), -Math.cos(yaw) * Math.cos(tilt), Math.sin(tilt)]);
  const up: V3 = Math.abs(n[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
  const u = norm(cross(up, n));
  const v = cross(n, u);
  return { c: [x, y, z], n, u, v, r };
}
const COINS: Coin[] = [
  coinAt(0.32, -0.4, 1.78, 0.5, 0.5, 0.19),
  coinAt(0.82, -0.35, 1.96, -0.5, 0.3),
  coinAt(1.44, -0.3, 1.96, 0.9, -0.2),
  coinAt(2.02, -0.25, 1.7, -0.3, 0.8, 0.22),
  coinAt(2.42, -0.3, 1.22, 1.2, 0.1, 0.2),
  coinAt(-1.95, -0.45, 0.82, -0.8, 0.4, 0.22),
  coinAt(-1.55, -0.6, 0.3, 0.6, -0.5, 0.2),
  coinAt(2.45, -0.75, 0.12, -0.9, 0.6, 0.21),
];
function coinD(k: Coin, p: V3): number {
  const qx = p[0] - k.c[0];
  const qy = p[1] - k.c[1];
  const qz = p[2] - k.c[2];
  const a = qx * k.n[0] + qy * k.n[1] + qz * k.n[2];
  const r = len3(qx - k.n[0] * a, qy - k.n[1] * a, qz - k.n[2] * a);
  return len2(Math.max(r - k.r + 0.022, 0), Math.max(Math.abs(a) - CT + 0.022, 0)) - 0.022;
}
const COIN_PX = COINS.map((k) => {
  const [x, y] = CAM.proj(k.c);
  const rr = CAM.proj([k.c[0] + k.r, k.c[1], k.c[2]])[0] - x;
  return [x, y, rr + 5];
});
const nearCoins = new Int32Array(COINS.length);
let nNear = 0;

// ——— the scene ———

/** Which parts a ray can meet, set per sample by its place on the card: the can, the swirl (with the stream and the
 *  drops), the pizza and plate. */
let wantCan = true;
let wantSwirl = true;
let wantPizza = true;
function sdf(p: V3): number {
  let m = 9;
  if (wantPizza) m = Math.min(pizzaD(p), plateD(p));
  if (wantSwirl) m = Math.min(m, swirlD(p), streamD(p), dropsD(p));
  if (wantCan) m = Math.min(m, canD(p));
  for (let j = 0; j < nNear; j++) m = Math.min(m, coinD(COINS[nearCoins[j]], p));
  return m;
}

/** A box round some world points on the card (padded). */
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
const inBox = (b: [number, number, number, number], x: number, y: number): boolean => x > b[0] && x < b[2] && y > b[1] && y < b[3];
const SWIRL_BOX = boxOf(
  [...STREAM, ...DROPS.map(([x, y, z]) => [x, y, z] as V3), ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [0, SH + 0.2].map((h) => [SC[0] + 0.8 * Math.cos(i), SC[1] + 0.8 * Math.sin(i), SC[2] + h] as V3))],
  8,
);
/** How many points round the pizza's and the plate's rims bound them on the card. */
const RING_N = 12;
const PIZZA_BOX = boxOf(
  Array.from({ length: RING_N }, (_, i) => (i / RING_N) * TAU).flatMap((a) =>
    [ZB + 0.25, ZB - 1.2].flatMap((z) => [
      [PC[0] + (PR + 0.1) * Math.cos(a), PC[1] + (PR + 0.1) * Math.sin(a), z] as V3,
      [PLC[0] + PLATE_R * Math.cos(a), PLC[1] + PLATE_R * Math.sin(a), z] as V3,
    ]),
  ),
  8,
);
/** The can on the card: its axis from the nozzle to its foot, and its half-width (px). */
const CAN_A = CAM.proj(NZ);
const CAN_B = CAM.proj(addV(NZ, CA, -BODY1));
const CAN_W = CAM.proj(addV(addV(NZ, CA, -1.5), CU, CANR))[1] - CAM.proj(addV(NZ, CA, -1.5))[1];
function nearCan(x: number, y: number): boolean {
  const bx = CAN_B[0] - CAN_A[0];
  const by = CAN_B[1] - CAN_A[1];
  const t = Math.max(0, Math.min(1, ((x - CAN_A[0]) * bx + (y - CAN_A[1]) * by) / (bx * bx + by * by)));
  return len2(x - CAN_A[0] - bx * t, y - CAN_A[1] - by * t) < Math.abs(CAN_W) + 14;
}

/** Part ids: 1 the swirl (and the stream and drops), 2 the can's body, 3 its chrome, 4 the actuator, 5 the nozzle,
 *  6 the pizza, 7 the plate, 10 and up the coins (10 + its index). */
function partAt(p: V3): number {
  let m = swirlD(p);
  let id = 1;
  const t = (d: number, i: number): void => {
    if (d < m) {
      m = d;
      id = i;
    }
  };
  t(streamD(p), 1);
  t(dropsD(p), 1);
  t(pizzaD(p), 6);
  t(plateD(p), 7);
  const cd = canD(p);
  if (cd < m) {
    m = cd;
    const s = canLocal(p)[0];
    id = s < NOZ_L - 0.02 ? 5 : s < ACT1 - 0.02 ? 4 : s < BODY0 + 0.04 || s > BODY1 - 0.1 ? 3 : 2;
  }
  for (let i = 0; i < COINS.length; i++) t(coinD(COINS[i], p), 10 + i);
  return id;
}

// ——— shading ———

/** The swirl's light at p: its direction (unit) and its strength. */
function swirlLight(p: V3): [V3, number] {
  const d: V3 = [SL[0] - p[0], SL[1] - p[1], SL[2] - p[2]];
  const l = len3(d[0], d[1], d[2]) || 1;
  return [[d[0] / l, d[1] / l, d[2] / l], 2.6 / (1 + 0.45 * l * l)];
}
/** The night's cool rim: from behind and above, at the left. */
const RIM = norm([-0.6, 0.7, 0.5]);
/** The night's cool fill: from in front, above and to the left. */
const FILL = norm([-0.45, -0.6, 0.65]);
const ORANGE = hex('#ff7a1a');

/** What polished metal mirrors along r from p: the night's navy, the swirl as an orange glare with a hot heart. */
function env(r: V3, p: V3): RGB {
  const [ld] = swirlLight(p);
  const kl = dot(r, ld);
  let c: RGB = lerp3(hx('#07060e'), hx('#18203e'), smooth(-0.2, 0.7, r[2]));
  c = add3(c, hx('#3a4c9a'), 0.6 * smooth(0.5, 0.95, dot(r, RIM)));
  // the night's cool sky in front, a soft bright window for the gloss
  c = add3(c, hx('#b8c8ff'), 1.3 * smooth(0.9, 0.975, dot(r, FILL)));
  // below: the lit pizza and the swirl's spill, warm
  c = add3(c, hx('#b04a14'), 0.9 * smooth(0.0, -0.6, r[2]));
  c = add3(c, hx('#ff6a10'), 1.2 * smooth(0.35, 0.92, kl));
  c = add3(c, hx('#ffd890'), 2.0 * smooth(0.93, 0.985, kl));
  return c;
}

function shadeMetal(p: V3, n: V3, d: V3, tint: RGB, diffK = 1): RGB {
  const r = reflect(d, n);
  const nv = Math.max(0, -dot(n, d));
  const e = env(r, p);
  const f = 0.75 + 0.25 * (1 - nv) ** 4;
  let c: RGB = [e[0] * (tint[0] / 255) * f, e[1] * (tint[1] / 255) * f, e[2] * (tint[2] / 255) * f];
  const [ld, li] = swirlLight(p);
  c = add3(c, mul3(tint, 0.3 * diffK * li), smooth(-0.3, 1, dot(n, ld)));
  c = add3(c, mul3(tint, 0.12), smooth(-0.8, 1, dot(n, FILL)));
  c = add3(c, hx('#4a6ad0'), 1.1 * (1 - nv) ** 1.6 * smooth(-0.1, 0.5, dot(n, RIM)));
  // the swirl's orange rim on the edges turned to it
  c = add3(c, hx('#ff7a20'), 1.3 * li * (1 - nv) ** 2 * smooth(0, 0.7, dot(n, ld)));
  return c;
}

/** A glossy painted or plastic surface: its colour lit by the swirl (wrap-around a little), a cool fill, a clear-coat
 *  mirror of the room and a hard glint of the swirl. */
function shadeGloss(p: V3, n: V3, d: V3, alb: RGB, gloss = 1, cool = 0.3, wrap = 0.25): RGB {
  const [ld, li] = swirlLight(p);
  const nl = dot(n, ld);
  const nv = Math.max(0, -dot(n, d));
  const lit = smooth(-wrap, 1, nl) * li;
  // the night's cool fill from above, the swirl's orange from its side
  const fill = cool * smooth(-0.6, 1, dot(n, FILL));
  let c: RGB = [alb[0] * (0.05 + 0.25 * fill + lit * 1.05 * (ORANGE[0] / 255)), alb[1] * (0.05 + 0.32 * fill + lit * 1.0 * (ORANGE[1] / 255)), alb[2] * (0.08 + 0.5 * fill + lit * 0.8 * (ORANGE[2] / 255) + 0.04)];
  // the night's cool rim on the far edges
  c = add3(c, hx('#3a5cc8'), 0.9 * (1 - nv) ** 2 * smooth(-0.2, 0.6, dot(n, RIM)));
  // the swirl's orange bounce rimming the edges turned to it
  c = add3(c, hx('#ff6a14'), 0.9 * li * (1 - nv) ** 2 * smooth(-0.1, 0.7, nl));
  const r = reflect(d, n);
  const e = env(r, p);
  const fr = 0.06 + 0.5 * (1 - nv) ** 4;
  c = add3(c, e, fr * gloss);
  const h = norm([ld[0] - d[0], ld[1] - d[1], ld[2] - d[2]]);
  c = add3(c, hx('#fff0d0'), gloss * 1.6 * li * Math.max(0, dot(n, h)) ** 70);
  return c;
}

/** The swirl's neon cheese: glowing from within (hotter in its thick heart and where it faces us), deep orange in the
 *  grooves between its ridges, a wet gloss with hard white highlights. */
function shadeSwirl(p: V3, n: V3, d: V3): RGB {
  const nv = Math.max(0, -dot(n, d));
  const h = p[2] - SC[2];
  const r = len2(p[0] - SC[0], p[1] - SC[1]);
  // its heart: brighter towards the spiral's core, where the cheese is thickest
  const heart = smooth(0.9, 0.1, r / Math.max(0.15, swirlR(Math.max(0, h)) + tubeR(Math.max(0, h))));
  let c: RGB = lerp3(hx('#d03000'), hx('#ff7410'), smooth(0.05, 0.8, nv));
  c = lerp3(c, hx('#ffb030'), 0.5 * nv ** 3 + 0.2 * heart);
  // grazing edges deep and saturated (it glows from within: the thin edge is the darkest)
  c = mul3(c, 0.7 + 0.3 * smooth(0.0, 0.45, nv));
  // the night's cool on the beads' tops
  c = add3(c, hx('#2a1a5a'), 0.35 * smooth(0.3, 1, n[2]) * (1 - nv));
  // wet gloss: a hard white glint from the upper left and a softer warm sheen round it
  const rr = reflect(d, n);
  c = add3(c, hx('#fff6e0'), 2.2 * smooth(0.86, 0.96, dot(rr, norm([-0.55, -0.35, 0.75]))));
  c = add3(c, hx('#ffe8b0'), 0.5 * smooth(0.6, 0.9, dot(rr, norm([-0.55, -0.35, 0.75]))));
  return c;
}

const COBALT = hex('#1f4ad8');
const YELLOW = hex('#ffd418');
const RED = hex('#e8261c');
const CHROME = hex('#dfe6f0');

/** The label's word, drawn once at paint into a mask and read per sample (dropped after the paint). */
interface Mask {
  w: number;
  h: number;
  a: Uint8Array;
}
let wordMask: Mask | null = null;
function buildMask(text: string, w: number, h: number, px: number): Mask {
  const [cv, g] = makeCanvas(w, h);
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${px}px Fredoka, sans-serif`;
  g.fillText(text, w / 2, h / 2 + 3);
  const dd = g.getImageData(0, 0, w, h).data;
  const a = new Uint8Array(w * h);
  for (let i = 0; i < a.length; i++) a[i] = dd[i * 4 + 3];
  cv.width = cv.height = 0;
  return { w, h, a };
}
function maskAt(m: Mask | null, u: number, v: number): number {
  if (!m || u <= 0 || u >= 1 || v <= 0 || v >= 1) return 0;
  return m.a[Math.floor((1 - v) * m.h) * m.w + Math.floor(u * m.w)] / 255;
}

/** The can's label: cobalt, a wide yellow band down its front with the word on it in red, white pinstripes, a red ring
 *  under the shoulder. */
function shadeCan(p: V3, n: V3, d: V3): RGB {
  const [s, u, v] = canLocal(p);
  // the angle round the can from the side facing us (towards −y), up positive
  const phi = Math.atan2(v, -u);
  let alb = COBALT;
  const band = Math.abs(phi) < 0.66;
  if (band) alb = YELLOW;
  if (Math.abs(Math.abs(phi) - 0.7) < 0.04) alb = hx('#f4f4ff');
  if (s < BODY0 + 0.12) alb = RED;
  if (s > BODY0 + 0.12 && s < BODY0 + 0.16) alb = hx('#f4f4ff');
  // the word along the can, read left to right (the can's foot is to the left)
  if (band && s > BODY0 + 0.2) {
    const mu = (BODY1 - 0.15 - s) / (BODY1 - BODY0 - 0.4);
    const mv = (phi + 0.6) / 1.2;
    const m = maskAt(wordMask, mu, mv);
    if (m > 0.5) alb = RED;
    else if (maskAt(wordMask, mu + 0.012, mv - 0.04) > 0.5) alb = hx('#7a1008');
  }
  return shadeGloss(p, n, d, alb, 1, 1, 0.6);
}

/** The pizza: cheap rubbery cheese over a thin sauce, pepperoni, the crust; lit by the swirl, a puddle of its neon
 *  cheese round its foot glowing. */
function shadePizza(p: V3, n: V3, d: V3): RGB {
  const x = p[0] - PC[0];
  const y = p[1] - PC[1];
  const r = len2(x, y);
  const a = Math.atan2(y, x);
  const fz = pizzaZ(p[0], p[1]);
  const top = p[2] > fz + PT * 0.6;
  let alb: RGB;
  let gl = 0.35;
  if (r > PR - 0.24 || p[2] > fz + PT + 0.01) {
    // the crust: toasted, blistered, floury
    const bl = fbm(a * 26, r * 6 + p[2] * 8, 3);
    alb = lerp3(hx('#c87a34'), hx('#e8b46a'), bl);
    if (bl > 0.66) alb = hx('#6a3414');
    gl = 0.15;
  } else if (!top) {
    // the underside: pale bread
    alb = hx('#a07848');
    gl = 0.05;
  } else {
    // cheese: pale cheap yellow, rubbery, thin over a red sauce showing through at its edges
    const ch = fbm(x * 5, y * 5, 3);
    alb = lerp3(hx('#e8c46a'), hx('#f8e09a'), ch);
    // a few browned blisters where it bubbled
    const bl = fbm(x * 14 + 3, y * 14, 2);
    if (bl > 0.7) alb = lerp3(alb, hx('#b86a26'), smooth(0.7, 0.78, bl));
    if (ch < 0.3 || r > PR - 0.27) alb = lerp3(hx('#b8260e'), hx('#d84418'), fbm(x * 9, y * 9, 2));
    // pepperoni: rounds scattered on a jittered grid (the swirl's puddle covers any under it)
    const gx = Math.floor(x / 0.55);
    const gy = Math.floor(y / 0.55);
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const cx = (gx + i + 0.25 + 0.5 * hash(gx + i, gy + j)) * 0.55;
        const cy = (gy + j + 0.25 + 0.5 * hash(gy + j + 17, gx + i)) * 0.55;
        if (len2(cx, cy) > PR - 0.4) continue;
        const dd = len2(x - cx, y - cy);
        if (dd < 0.15) {
          alb = lerp3(hx('#9a1a10'), hx('#c8301c'), smooth(0.15, 0.04, dd));
          if (dd > 0.125) alb = hx('#6a120a');
          gl = 0.6;
        }
      }
    }
    // the slice cuts: thin dark grooves from the middle
    const cut = Math.abs(((a / TAU) * 8 + 8.5) % 1 - 0.5) * r;
    if (cut < 0.012) alb = mul3(alb, 0.55);
  }
  let c = shadeGloss(p, n, d, alb, gl, 0.3, 0.8);
  // the neon cheese oozed round the swirl's foot: a glowing puddle with a crisp edge
  const sr = len2(p[0] - SC[0], p[1] - SC[1]);
  const sa = Math.atan2(p[1] - SC[1], p[0] - SC[0]);
  const pr = 0.52 + 0.07 * Math.sin(sa * 5) + 0.05 * Math.cos(sa * 9);
  if (top && sr < pr) c = lerp3(hx('#ff8a1c'), hx('#ffc860'), smooth(pr, 0.3, sr) * 0.6);
  else if (top) c = add3(c, hx('#ff6a10'), 0.6 * Math.exp(-(((sr - pr) / 0.3) ** 2)));
  return c;
}

function shadePlate(p: V3, n: V3, d: V3): RGB {
  const a = Math.atan2(p[1] - PLC[1], p[0] - PLC[0]);
  // white paper, fluted, in the pizza's shade where it lies under it
  const fl = 0.85 + 0.15 * Math.cos(a * 54);
  const c = shadeGloss(p, n, d, mul3(hx('#f4eee4'), fl), 0.1, 0.5, 0.9);
  return mul3(c, 0.3 + 0.7 * smooth(PR - 0.05, PR + 0.15, len2(p[0] - PC[0], p[1] - PC[1])));
}

const GOLD = hex('#ffd84a');
const PEPS: readonly (readonly [number, number])[] = [
  [0, 0.12],
  [-0.12, -0.16],
  [0.12, -0.1],
];
function shadeCoin(k: Coin, p: V3, n: V3, d: V3): RGB {
  const q: V3 = [p[0] - k.c[0], p[1] - k.c[1], p[2] - k.c[2]];
  const a = dot(q, k.n);
  const u = dot(q, k.u) / k.r;
  const v = dot(q, k.v) / k.r;
  const rr = len2(u, v);
  let nn = n;
  let tone = 1;
  if (Math.abs(a) > CT - 0.012 && rr < 0.93) {
    const s = Math.sign(a);
    let du = 0;
    let dv = 0;
    if (rr > 0.72 && rr < 0.84) {
      const k2 = rr < 0.78 ? -1 : 1;
      du += (k2 * 0.9 * u) / rr;
      dv += (k2 * 0.9 * v) / rr;
    }
    const inWedge = v < 0.32 && v > -0.6 && Math.abs(u) < (v + 0.6) * 0.62;
    const crust = v >= 0.32 && v < 0.55 && Math.abs(u) < 0.62 - (v - 0.32) * 0.5;
    tone = inWedge || crust ? 1.25 : rr < 0.72 ? 0.8 : 1;
    if (inWedge && Math.abs(Math.abs(u) - (v + 0.6) * 0.62) < 0.07) {
      du += Math.sign(u) * 0.9;
      dv -= 0.5;
    }
    if (crust && v > 0.47) dv += 0.9;
    for (const [pu, pv] of PEPS) {
      const dd = len2(u - pu, v - pv);
      if (dd < 0.1) {
        tone = 0.8;
        du += ((u - pu) / 0.1) * 0.7;
        dv += ((v - pv) / 0.1) * 0.7;
      }
    }
    nn = norm(addV(addV([k.n[0] * s, k.n[1] * s, k.n[2] * s], k.u, -du * 0.35 * s), k.v, -dv * 0.35 * s));
  } else if (Math.abs(a) < CT - 0.012) {
    const ang = Math.atan2(v, u);
    const ridge = Math.cos(ang * 60);
    nn = norm(addV(n, addV([k.u[0] * -Math.sin(ang), k.u[1] * -Math.sin(ang), k.u[2] * -Math.sin(ang)], k.v, Math.cos(ang)), ridge * 0.25));
    tone = 0.9;
  }
  return mul3(shadeMetal(p, nn, d, GOLD, 2.4), tone);
}

function shade(id: number, p: V3, n: V3, d: V3): Sample {
  if (id === 1) return { id, c: shadeSwirl(p, n, d) };
  if (id === 2) return { id, c: shadeCan(p, n, d) };
  if (id === 3) return { id, c: shadeMetal(p, n, d, CHROME, 0.8) };
  if (id === 4) return { id, c: shadeGloss(p, n, d, RED, 1.2) };
  if (id === 5) return { id, c: shadeGloss(p, n, d, hx('#f0f0f4'), 1) };
  if (id === 6) return { id, c: shadePizza(p, n, d) };
  if (id === 7) return { id, c: shadePlate(p, n, d) };
  return { id, c: shadeCoin(COINS[id - 10], p, n, d) };
}

function inkW(a: number, b: number): number {
  if (!a || !b) return 3.4;
  if ((a === 2 && b === 3) || (a === 3 && b === 2)) return 1.8;
  return 2.6;
}

function paintSolids(ctx: Ctx): void {
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    nNear = 0;
    for (let i = 0; i < COIN_PX.length; i++) {
      const [dx, dy, dr] = COIN_PX[i];
      if (Math.abs(x - dx) < dr && Math.abs(y - dy) < dr) nearCoins[nNear++] = i;
    }
    wantCan = nearCan(x, y);
    wantSwirl = inBox(SWIRL_BOX, x, y);
    wantPizza = inBox(PIZZA_BOX, x, y);
    if (!wantCan && !wantSwirl && !wantPizza && !nNear) return null;
    const d = CAM.ray(x, y);
    const t = march(sdf, eye, d, 4, 16, 0.0015, 120);
    if (t < 0) return null;
    const p = addV(eye, d, t);
    wantCan = wantSwirl = wantPizza = true;
    const id = partAt(p);
    return shade(id, p, normalAt(sdf, p, 0.002), d);
  };
  try {
    wordMask = buildMask('CHEEZ', 320, 96, 84);
    traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 90);
  } finally {
    wordMask = null;
  }
}

// ——— the night behind ———

const [SWX, SWY] = CAM.proj([SC[0], SC[1], SC[2] + SH * 0.45]);

function nightPx(x: number, y: number, o: Float32Array): void {
  const dx = x - SWX;
  const dy = y - SWY;
  const dd = len2(dx, dy);
  // a near-black navy, a fine grain
  const g = fbm(x * 0.35, y * 0.35, 2);
  let c: RGB = lerp3(hx('#06061a'), hx('#0e1030'), g);
  // a cheap advert's burst behind the swirl: crisp alternate rays, dim, fading out
  const ang = Math.atan2(dy, dx);
  const ray = Math.abs(((ang / TAU) * 18 + 18.25) % 1 - 0.5) < 0.25;
  const fade = Math.exp(-dd / 210);
  if (ray) c = add3(c, hx('#3a1a3a'), 0.7 * fade);
  // a cheap print's halftone over the rays: crisp dots, bigger towards the swirl
  const hs = 7;
  const gx = x - (Math.floor(x / hs) + 0.5) * hs;
  const gy = y - (Math.floor(y / hs) + 0.5) * hs;
  const dr = (ray ? 2.3 : 1.2) * (0.3 + Math.exp(-dd / 240));
  if (gx * gx + gy * gy < dr * dr) c = add3(c, ray ? hx('#5a2234') : hx('#161a40'), 0.45 * (0.25 + fade));
  // the swirl's glow on the night: an orange haze close round it
  c = add3(c, hx('#ff5a0a'), 0.55 * Math.exp(-dd / 75));
  c = add3(c, hx('#5a2048'), 0.25 * Math.exp(-dd / 150));
  put(o, c);
}

/** The cheap advert's stars on the night: dim, crisp, five-pointed. */
const STARS: readonly (readonly [number, number, number, number])[] = [
  [58, 132, 13, 0.2],
  [156, 262, 10, -0.3],
  [505, 168, 12, 0.5],
  [26, 268, 9, 0.1],
  [212, 22, 9, -0.2],
  [548, 88, 8, 0.3],
];
function adStars(ctx: Ctx): void {
  ctx.save();
  ctx.lineJoin = 'round';
  for (const [x, y, r, rot] of STARS) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = rot - Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = '#3c1c4c';
    ctx.fill();
    ctx.strokeStyle = '#7a3a6a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

/** Where the coins pop out of the nozzle: a curved trail behind each of the first coins, back towards the nozzle.
 *  Drawn under the solids. */
function pops(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  const [nx, ny] = CAM.proj(NZ);
  for (let i = 0; i < 4; i++) {
    const [cx, cy, cr] = COIN_PX[i];
    // a trail bowed up from the nozzle, ending at the coin's edge
    const mx = (nx + cx) / 2;
    const my = Math.min(ny, cy) - 22 - i * 4;
    const l = len2(cx - mx, cy - my) || 1;
    const ex = cx - ((cx - mx) / l) * (cr - 2);
    const ey = cy - ((cy - my) / l) * (cr - 2);
    const sx = nx + (mx - nx) * 0.55;
    const sy = ny + (my - ny) * 0.55;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(mx + (ex - mx) * 0.3, my, ex, ey);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = '#c86a1a';
    ctx.lineWidth = 3.6;
    ctx.stroke();
    ctx.strokeStyle = '#ffe2a0';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.restore();
}

const L = keyLight({ x: SWX, y: SWY, col: '#ff7a1a', reach: 280, dark: '#05051a', fill: '#1c2a6a', hot: '#ffe0a0', rimCol: '#ffc890' });

export const CHEAPCHEESE_CARD: CardSceneSpec = {
  id: 'cheapcheese',
  frame: 'window',
  motion: 'still',
  focus: { x: 278, y: 160, r: 120 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, nightPx);
        adStars(ctx);
        L.surround(ctx, 0.15);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        pops(ctx);
        paintSolids(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.2, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.45),
};

registerCardScene(CHEAPCHEESE_CARD);
