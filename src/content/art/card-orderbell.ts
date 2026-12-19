// Order Bell's card (Common: a still; Common batch 17, the gate's OB1, the ding; reworked in batch 23). The card pays tips at the start of every
// wave, so the picture is the ding that pays them: a brass service bell on a pizzeria's pass at night, just struck,
// rings of sound off its dome and six gold coins leaping out of it. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the pass's heat lamp, red-gold, just above the frame
// (not in it). The polished brass dome mirrors it as a hard white-gold glint and a hot band, the dark kitchen as a
// dark warm belt round its middle and the lit steel of the pass as a warm band at its foot; the coins catch it the
// same way. Its light lands as a red-gold pool on the back wall and on the pass; away from it the steel is teal, and a
// teal bounce from the kitchen lies in the dome's shade and on the base (warm against cool).
//
// Far to near: the kitchen at night (stainless panels with the lamp's pool high in the middle, a steel shelf, the
// ticket rail with six orders of their own sizes and leans, lit warm near the lamp and dim away); traced pixel by pixel
// with march.ts as solids, every edge inked: the pass (brushed steel, the lamp's pool and glare, the bell mirrored in
// it), the bell (an oxblood enamel base with a brass bead, the polished dome, its plunger pressed down) and the six
// coins in the air (each a milled gold disc with a raised rim and a slice stamped on its face); then over them the
// rings of sound on the dome's shoulders and the strike's strokes off the button (crisp inked arcs). All still.
//
// Scale: the bell about 60% of the clear band's height, the coins round its top inside the shop's 1.3:1 crop.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, cross, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

/** The colours the shading asks for, parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
/** Lengths (Math.hypot is slow in the march's inner loop). */
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);

const W = 560;
const H = 300;
const INK = '#07060a';

// ——— the camera (world units: z up, y away from us; the bell's foot at the origin, on the pass) ———

const CAM = camera({ cx: 280, cy: 246, k: 930, pitch: (12 * Math.PI) / 180, dist: 9 });

/** The heat lamp: just above the frame, a little in front of the bell (its glints and hot band). */
const LAMP = norm([-0.42, 0.3, 1]);
/** The kitchen's cool rim: from behind and to the right. */
const RIM = norm([0.75, 0.7, 0.25]);

// ——— the bell ———

/** The base: an enamel disc (radius, height), its brass bead at the top edge. */
const BR = 1.38;
const BH = 0.24;
/** The dome: an ellipsoid's top half over the base (its radius across and its height). */
const DA = 1.14;
const DC = 0.98;
/** The plunger: its rod (from the dome's top) and its button, pressed down. */
const ROD_H = 0.05;
const BTN_R = 0.15;
const DOME_TOP = BH + DC;

function baseD(p: V3): number {
  const r = len2(p[0], p[1]);
  // a disc with a rounded edge, its top edge bevelled in
  const q = len2(Math.max(r - BR + 0.08, 0), Math.max(Math.abs(p[2] - BH / 2) - BH / 2 + 0.08, 0)) - 0.08;
  return Math.min(q, len2(r - DA - 0.06, p[2] - BH) - 0.05);
}

function domeD(p: V3): number {
  const x = p[0];
  const y = p[1];
  const z = p[2] - BH;
  // a bell's dome: a superellipsoid (steep sides, a rounded crown; under the truth, scaled down), cut at its foot; a
  // thin flared lip round its foot
  const rr = len2(x, y) / DA;
  const zz = Math.abs(z) / DC;
  const e = ((rr ** 2.6 + zz ** 2.6) ** (1 / 2.6) - 1) * Math.min(DA, DC) * 0.8;
  const dome = Math.max(e, -z);
  const lip = len2(len2(x, y) - DA - 0.01, z - 0.03) - 0.045;
  return Math.min(dome, lip);
}

function plungerD(p: V3): number {
  const r = len2(p[0], p[1]);
  const z = p[2] - DOME_TOP;
  const rod = Math.max(r - 0.055, Math.abs(z - ROD_H / 2) - ROD_H / 2 - 0.02);
  // the button: a squat rounded cap
  const bz = z - ROD_H - 0.06;
  const btn = len2(Math.max(r - BTN_R + 0.05, 0), Math.max(Math.abs(bz) - 0.02, 0)) - 0.05;
  return Math.min(rod, btn);
}

// ——— the coins ———

/** A coin: its middle (world), its face's normal and two axes across its face, its radius. */
interface Coin {
  c: V3;
  n: V3;
  u: V3;
  v: V3;
  r: number;
}
const CR = 0.25;
const CT = 0.045;
/** A coin at (x, z) a little in front of the bell, its face turned by a yaw and a tilt. */
function coinAt(x: number, y: number, z: number, yaw: number, tilt: number, r = CR): Coin {
  // the face's normal: towards us (−y), turned round z by yaw and up by tilt
  const n = norm([Math.sin(yaw) * Math.cos(tilt), -Math.cos(yaw) * Math.cos(tilt), Math.sin(tilt)]);
  const up: V3 = Math.abs(n[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
  const u = norm(cross(up, n));
  const v = cross(n, u);
  return { c: [x, y, z], n, u, v, r };
}
const COINS: Coin[] = [
  coinAt(-0.45, -0.35, 1.64, 0.35, 0.75, 0.27),
  coinAt(-1.08, -0.25, 1.48, -0.7, 0.55),
  coinAt(-1.58, -0.2, 1.22, 1.1, -0.2, 0.24),
  coinAt(0.5, -0.3, 1.74, -0.25, 0.6, 0.27),
  coinAt(1.1, -0.3, 1.50, 0.9, 0.4),
  coinAt(1.5, -0.25, 1.20, -0.4, 0.95, 0.24),
];

function coinD(k: Coin, p: V3): number {
  const qx = p[0] - k.c[0];
  const qy = p[1] - k.c[1];
  const qz = p[2] - k.c[2];
  const a = qx * k.n[0] + qy * k.n[1] + qz * k.n[2];
  const ux = qx - k.n[0] * a;
  const uy = qy - k.n[1] * a;
  const uz = qz - k.n[2] * a;
  const r = len3(ux, uy, uz);
  // a disc with a rounded edge
  return len2(Math.max(r - k.r + 0.025, 0), Math.max(Math.abs(a) - CT + 0.025, 0)) - 0.025;
}

/** Each coin's circle on the card (its middle, a radius holding it), and the coins a ray can meet (set per sample). */
const COIN_PX = COINS.map((k) => {
  const [x, y] = CAM.proj(k.c);
  const rr = CAM.proj([k.c[0] + k.r, k.c[1], k.c[2]])[0] - x;
  return [x, y, rr + 4];
});
const nearCoins = new Int32Array(COINS.length);
let nNear = 0;

/** The pass: a steel shelf (its top at z 0, its front edge at PASS_Y0). */
const PASS_Y0 = -2.6;
function passD(p: V3): number {
  return Math.max(p[2], PASS_Y0 - p[1], -p[2] - 1.2);
}

/** Which parts a ray can meet (set per sample, by its place on the card). */
let wantBell = true;
const BELL_TOP_Y = CAM.proj([0, 0, DOME_TOP + ROD_H + 0.2])[1] - 6;
const BELL_X = CAM.proj([BR + 0.1, -BR, 0])[0] - 280 + 6;

function sdf(p: V3): number {
  let m = passD(p);
  if (wantBell) {
    const b = len3(p[0], p[1], (p[2] - 0.7) * 0.9) - 1.75;
    m = Math.min(m, b > 0.1 ? b : Math.min(baseD(p), domeD(p), plungerD(p)));
  }
  for (let j = 0; j < nNear; j++) m = Math.min(m, coinD(COINS[nearCoins[j]], p));
  return m;
}

/** Part ids: 1 the dome, 2 the base, 3 the plunger, 4… the coins (one id each), 12 the pass. */
function partAt(p: V3): number {
  let m = domeD(p);
  let id = 1;
  const t = (d: number, i: number): void => {
    if (d < m) {
      m = d;
      id = i;
    }
  };
  t(baseD(p), 2);
  t(plungerD(p), 3);
  for (let i = 0; i < COINS.length; i++) t(coinD(COINS[i], p), 4 + i);
  t(passD(p), 12);
  return id;
}

// ——— shading ———

/** What polished metal mirrors, by the way it looks (a reflected ray): the heat lamp above as a hot red-gold glare and
 *  a white-hot heart, the dark kitchen round the horizon with its cool steel, the pass's lit steel below. */
function env(r: V3): RGB {
  const up = r[2];
  const kl = dot(r, LAMP);
  // the kitchen round the horizon: near-black, a dark warm band of its lit walls just above it
  let c: RGB = lerp3(hx('#0c0c0e'), hx('#3a302c'), smooth(0.0, 0.14, up) * smooth(0.46, 0.2, up));
  // the ceiling round the lamp: a deep warm brown, and the lamp itself: a red-gold glare round a white-hot heart
  c = add3(c, hx('#6a3a14'), smooth(0.35, 0.8, up));
  c = add3(c, hx('#ff8a22'), 1.0 * smooth(0.8, 0.93, kl));
  c = add3(c, hx('#ffc070'), 1.8 * smooth(0.94, 0.975, kl));
  c = add3(c, hx('#ffffff'), 2.6 * smooth(0.976, 0.99, kl));
  // the pass below: its lit steel a bright warm band at the horizon, falling darker nearer
  if (up < 0.03) {
    const band = smooth(0.03, 0.0, up) * smooth(-0.55, -0.2, up);
    c = lerp3(c, hx('#f0b468'), band);
    c = lerp3(c, hx('#3a2a22'), smooth(-0.35, -0.7, up));
  }
  return c;
}

/** Polished brass (or gold): the room mirrored, tinted, a little diffuse from the lamp, the cool rim, hard glints. */
function shadeMetal(n: V3, d: V3, tint: RGB, rimK = 1, diffK = 1): RGB {
  const r = reflect(d, n);
  const nv = Math.max(0, -dot(n, d));
  const e = env(r);
  // Fresnel: metal's own colour at the face, nearer the mirror's at grazing angles
  const f = 0.75 + 0.25 * (1 - nv) ** 4;
  let c: RGB = [e[0] * (tint[0] / 255) * f, e[1] * (tint[1] / 255) * f, e[2] * (tint[2] / 255) * f];
  // a little diffuse: the lamp's warm light on the faces turned up to it
  c = add3(c, mul3(tint, 0.22 * diffK), smooth(-0.1, 0.9, dot(n, LAMP)));
  c = add3(c, mul3(tint, 0.05), 1);
  // the kitchen's cool steel-blue rim on the far edges
  c = add3(c, hx('#5aa8d0'), 1.2 * rimK * (1 - nv) ** 1.4 * smooth(-0.1, 0.45, dot(n, RIM)));
  return c;
}

const BRASS = hex('#ffd27a');
const GOLD = hex('#ffe04a');

/** The stamped slice's three pepperoni (across, up the coin's face, in its radius). */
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
    // on a face: a raised rim and a stamped slice (a wedge with a crust), as bumps tilting the normal
    const s = Math.sign(a);
    let du = 0;
    let dv = 0;
    // the rim: a raised ring, its inner wall facing in
    if (rr > 0.72 && rr < 0.84) {
      const k2 = rr < 0.78 ? -1 : 1;
      du += (k2 * 0.9 * u) / rr;
      dv += (k2 * 0.9 * v) / rr;
    }
    // the slice: a wedge pointing down under a thick crust band, three pepperoni on it
    const inWedge = v < 0.32 && v > -0.6 && Math.abs(u) < (v + 0.6) * 0.62;
    const crust = v >= 0.32 && v < 0.55 && Math.abs(u) < 0.62 - (v - 0.32) * 0.5;
    tone = inWedge || crust ? 1.25 : rr < 0.72 ? 0.78 : 1;
    if (inWedge && Math.abs(Math.abs(u) - (v + 0.6) * 0.62) < 0.07) {
      du += Math.sign(u) * 0.9;
      dv -= 0.5;
    }
    if (crust && v > 0.47) dv += 0.9;
    if (Math.abs(v - 0.32) < 0.04 && Math.abs(u) < 0.6) dv -= 0.8;
    for (const [pu, pv] of PEPS) {
      const dd = len2(u - pu, v - pv);
      if (dd < 0.1) {
        tone = 0.8;
        du += ((u - pu) / 0.1) * 0.7;
        dv += ((v - pv) / 0.1) * 0.7;
      }
    }
    nn = norm(addV(addV(scaleN(k.n, s), k.u, -du * 0.35 * s), k.v, -dv * 0.35 * s));
  } else if (Math.abs(a) < CT - 0.012) {
    // the milled edge: fine ridges round it
    const ang = Math.atan2(v, u);
    const ridge = Math.cos(ang * 64);
    nn = norm(addV(n, addV(scaleN(k.u, -Math.sin(ang)), k.v, Math.cos(ang)), ridge * 0.25));
    tone = 0.9;
  }
  return mul3(shadeMetal(nn, d, GOLD, 1.1, 2.6), tone);
}
const scaleN = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];

function shadeBase(p: V3, n: V3, d: V3): RGB {
  const r = reflect(d, n);
  const nv = Math.max(0, -dot(n, d));
  // the bead round its top: brass
  if (p[2] > BH - 0.06 && len2(p[0], p[1]) < DA + 0.13) return shadeMetal(n, d, BRASS, 0.8);
  // black enamel: a deep oxblood black, the lamp's streak along the top edge, the room faintly in its gloss
  const e = env(r);
  let c: RGB = hx('#0c0606');
  c = add3(c, hx('#3a0c08'), 0.6 * smooth(0.2, 0.9, dot(n, LAMP)));
  c = add3(c, e, 0.12 + 0.3 * (1 - nv) ** 3);
  c = add3(c, hx('#5a9ab8'), 0.5 * (1 - nv) ** 3 * smooth(0, 0.6, dot(n, RIM)));
  // the kitchen's teal bounce on the side turned from the lamp
  c = add3(c, hx('#1e5a66'), 0.55 * smooth(0.2, -0.4, dot(n, LAMP)) * (0.5 + 0.5 * nv));
  return c;
}

function shadePass(p: V3, n: V3, d: V3): RGB {
  const r = reflect(d, n);
  if (n[1] < -0.5) {
    // its front edge: brushed steel up and down, the teal of the kitchen in it, the lamp's hot line along its rolled
    // top and the bell's gold caught warm under it
    const vb = fbm(p[0] * 30, p[2] * 0.8, 2);
    let c: RGB = lerp3(hx('#1a2830'), hx('#30444e'), vb);
    c = mul3(c, 0.75 + 0.25 * smooth(-1.2, -0.1, p[2]));
    c = add3(c, hx('#a05020'), 0.55 * Math.exp(-((p[0] / 2.4) ** 2)) * smooth(-0.9, -0.05, p[2]));
    c = add3(c, hx('#ffc088'), 1.4 * smooth(-0.07, -0.015, p[2]));
    c = add3(c, hx('#3a7a88'), 0.3 * smooth(1.2, 3.5, Math.abs(p[0])));
    return c;
  }
  // brushed steel: fine streaks along x, the lamp's red-gold pool round the bell and its hard glare, the bell mirrored
  const brush = fbm(p[0] * 0.5, p[1] * 70, 2);
  let c: RGB = lerp3(hx('#22303a'), hx('#3a4a56'), brush);
  // the steel's own teal, catching the kitchen away from the lamp
  c = add3(c, hx('#1e4a56'), 0.5 * smooth(1.5, 4, Math.abs(p[0])));
  const pool = Math.exp(-((p[0] / 3.4) ** 2) - ((p[1] + 0.6) / 1.8) ** 2);
  const core = Math.exp(-((p[0] / 2.2) ** 2) - ((p[1] + 1.2) / 0.9) ** 2);
  c = add3(c, hx('#b85a28'), 1.2 * pool);
  c = add3(c, hx('#ffa860'), 0.9 * core * (0.6 + 0.6 * brush));
  // the lamp's glare on the steel: a hard bright streak along the brushing
  c = add3(c, hx('#ffe0b0'), 1.6 * smooth(0.55, 0.95, brush) * smooth(0.5, 0.85, dot(r, LAMP)) * (0.3 + pool));
  // the bottom corners: the lamp's warm spill at the left, the kitchen's teal at the right
  c = add3(c, hx('#8a4020'), 0.5 * smooth(-1.5, -4, p[0]) * smooth(0.5, -1.5, p[1]));
  c = add3(c, hx('#2a6a7a'), 0.6 * smooth(1.5, 4, p[0]) * smooth(0.5, -1.5, p[1]));
  // the bell mirrored in the steel, blurred a little along the brushing
  const t0 = Math.abs(p[0]) < BR + 0.2 && p[1] < 0.2 && p[1] > -BR - 1.2 ? bellEntry(p, r) : -1;
  if (t0 >= 0) {
    const t = march(bellD, p, r, Math.max(0.005, t0), 3.5, 0.004, 48);
    if (t > 0) {
      const h = addV(p, r, t);
      const hn = normalAt(bellD, h, 0.003);
      const mc = domeD(h) < baseD(h) ? shadeMetal(hn, r, BRASS, 1, 0.6) : add3(shadeBase(h, hn, r), hx('#2a4a52'), 0.6);
      c = lerp3(c, mul3(mc, 0.85 + 0.25 * brush), 0.76);
    }
  }
  // contact: the base's shadow, tight round its foot
  const q = len2(p[0] - 0.05, (p[1] - 0.12) * 1.1);
  c = mul3(c, 0.15 + 0.85 * smooth(BR * 0.98, BR * 1.18, q));
  // the coins' small shadows below them
  for (const k of COINS) {
    // past this across, the shadow's falloff is already 1
    if (Math.abs(p[0] - k.c[0]) > 0.8) continue;
    const s2 = len2((p[0] - k.c[0] - 0.1) * 0.8, p[1] - k.c[1] - 0.3);
    c = mul3(c, 0.65 + 0.35 * smooth(0.15, 0.5, s2));
  }
  // the far side falls off a little into the kitchen
  return mul3(c, 1 - 0.5 * smooth(0.4, 2.6, p[1]));
}

const bellD = (p: V3): number => Math.min(baseD(p), domeD(p));
/** Where a ray from o along d enters the sphere round the bell's base and dome (centre (0, 0, 0.7), radius 1.6), or -1
 *  if it misses: the mirror's trace skips the rays that can't meet the bell and starts the rest at its edge. */
function bellEntry(o: V3, d: V3): number {
  const ox = o[0];
  const oy = o[1];
  const oz = o[2] - 0.7;
  const b = ox * d[0] + oy * d[1] + oz * d[2];
  const q = ox * ox + oy * oy + oz * oz - 1.6 * 1.6;
  const disc = b * b - q;
  if (disc < 0) return -1;
  const t1 = -b + Math.sqrt(disc);
  return t1 < 0 ? -1 : Math.max(0, -b - Math.sqrt(disc));
}

function shade(id: number, p: V3, n: V3, d: V3): Sample {
  if (id === 1) return { id, c: add3(shadeMetal(n, d, BRASS, 1, 0.6), hx('#2a7a98'), 0.95 * smooth(0.2, -0.5, dot(n, LAMP)) * smooth(-0.5, 0.4, n[0])) };
  if (id === 2) return { id, c: shadeBase(p, n, d) };
  if (id === 3) return { id, c: shadeMetal(n, d, BRASS, 1, 1.3) };
  if (id === 12) return { id, c: shadePass(p, n, d) };
  return { id, c: shadeCoin(COINS[id - 4], p, n, d) };
}

function inkW(a: number, b: number): number {
  if (!a || !b) return 3.4;
  if ((a === 12 && b === 2) || (a === 2 && b === 12)) return 3.0;
  if ((a === 1 && b === 3) || (a === 3 && b === 1)) return 2.2;
  return 2.6;
}

function paintSolids(ctx: Ctx): void {
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    wantBell = y > BELL_TOP_Y && Math.abs(x - 280) < BELL_X;
    nNear = 0;
    for (let i = 0; i < COIN_PX.length; i++) {
      const [dx, dy, dr] = COIN_PX[i];
      if (Math.abs(x - dx) < dr && Math.abs(y - dy) < dr) nearCoins[nNear++] = i;
    }
    const d = CAM.ray(x, y);
    const t = march(sdf, eye, d, 4, 16, 0.0015, 110);
    if (t < 0) return null;
    const p = addV(eye, d, t);
    wantBell = true;
    nNear = 0;
    for (let i = 0; i < COIN_PX.length; i++) nearCoins[nNear++] = i;
    const id = partAt(p);
    return shade(id, p, normalAt(sdf, p, 0.002), d);
  };
  traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 90);
}

// ——— the kitchen at night ———

/** The orders on the rail: left edge, width, length, lean (px across per px down), the header's colour ('' none). */
const TICKETS: readonly (readonly [number, number, number, number, string])[] = [
  [14, 40, 64, 0.03, '#b83a2a'],
  [96, 34, 52, -0.04, ''],
  [176, 44, 76, 0.02, '#2a7a80'],
  [356, 38, 58, -0.03, '#b83a2a'],
  [446, 46, 70, 0.04, ''],
  [520, 36, 50, -0.02, '#2a7a80'],
];

function kitchenPx(x: number, y: number, o: Float32Array): void {
  // the back wall: stainless panels, a cool steel-teal in the dark, brushed down their length, a seam between each
  // (a dark groove, its edge catching the lamp)
  const brush = fbm(x * 0.9, y * 0.02, 2);
  let c = lerp3(hx('#102030'), hx('#1e3446'), brush);
  c = mul3(c, 1 - 0.3 * smooth(60, 260, y));
  // the heat lamp's pool on the wall under it: red-gold, hottest high in the middle, the brushing catching it
  const pw = Math.exp(-(((x - 262) / 175) ** 2) - (((y - 60) / 125) ** 2));
  const pc = Math.exp(-(((x - 262) / 120) ** 2) - (((y - 40) / 80) ** 2));
  c = add3(c, hx('#a8461a'), 1.0 * pw);
  c = add3(c, hx('#ff9a48'), 0.55 * pc * (0.6 + 0.7 * brush));
  const sx = (((x - 22) % 104) + 104) % 104;
  if (sx < 3) c = mul3(c, 0.4);
  else if (sx < 5) c = add3(c, hx('#ffa060'), 0.25 + 0.9 * pw);
  // a steel shelf across the back, its lip catching the lamp warm in the middle and cool towards the sides
  if (y > 146 && y < 164) {
    if (y < 149) c = lerp3(hx('#ffb07a'), hx('#4a8a9a'), smooth(80, 280, Math.abs(x - 262)));
    else c = lerp3(lerp3(hx('#4a3a36'), hx('#24343e'), smooth(60, 240, Math.abs(x - 262))), hx('#0e161c'), (y - 149) / 15);
  }
  if (y >= 164 && y < 172) c = mul3(c, 0.45 + 0.55 * smooth(164, 172, y));
  // the ticket rail across the top: a steel bar, the lamp's line along it
  if (y > 20 && y < 28) c = y < 22.5 ? lerp3(hx('#ffc890'), hx('#7aa0aa'), smooth(80, 300, Math.abs(x - 262))) : lerp3(hx('#3a4a56'), hx('#141c22'), (y - 22.5) / 5.5);
  // the orders clipped on it: each its own size and lean, lit warm where the lamp reaches, cool and dim away
  for (let i = 0; i < TICKETS.length; i++) {
    const [tx0, tw, tl, lean, head] = TICKETS[i];
    const ty = y - 28;
    if (ty < 0 || ty > tl) continue;
    const lx = x - tx0 - lean * ty;
    if (lx < 0 || lx > tw) continue;
    const k = ty / tl;
    const lit = Math.exp(-(((tx0 + tw / 2 - 262) / 210) ** 2));
    // paper: cream, the light falling off down it, a soft fold across a third of the way and a curl at its foot
    let pc2 = lerp3(hx('#f4e2c4'), hx('#8a8070'), 0.55 * k);
    pc2 = mul3(pc2, 1 - 0.12 * smooth(0.02, 0, Math.abs(k - 0.36)) + 0.06 * smooth(0.36, 0.4, k));
    if (k > 0.9) pc2 = mul3(pc2, 0.7 + 0.3 * smooth(1, 0.92, k));
    // the header band and the printed order: lines of varied length, a total at its foot
    if (head && ty > 4 && ty < 12) pc2 = lerp3(pc2, hx(head), 0.85);
    const line = Math.floor((ty - 15) / 6.5);
    const ly = (ty - 15) % 6.5;
    if (ty > 15 && ty < tl - 8 && ly < 1.6 && lx > 5 && lx < tw - 6 - (tw - 14) * 0.6 * hash(i, line)) pc2 = mul3(pc2, 0.45);
    if (ty > tl - 8 && ty < tl - 5 && lx > tw * 0.5 && lx < tw - 5) pc2 = mul3(pc2, 0.35);
    // the clip at its top
    if (ty < 4) pc2 = lx > tw * 0.3 && lx < tw * 0.7 ? hx('#9aa4aa') : mul3(pc2, 0.7);
    // the lamp on it: warm near, cool far; the edge facing away darker
    pc2 = mul3(pc2, 0.5 + 0.5 * lit);
    pc2 = [pc2[0] * (0.75 + 0.35 * lit), pc2[1] * (0.7 + 0.25 * lit), pc2[2] * (0.75 + 0.05 * lit)];
    if (lx > tw - 2.5) pc2 = mul3(pc2, 0.7);
    c = pc2;
  }
  // the heat lamp's red-gold spill from just above the frame
  const ld = len2((x - 262) * 0.8, y + 60);
  c = add3(c, hx('#6a200a'), 0.5 * Math.exp(-ld / 120));
  c = add3(c, hx('#ff8a3a'), 0.25 * Math.exp(-ld / 60));
  put(o, c);
}

/** The rings of sound off the dome: crisp arcs either side, each an inked band with a hot core. */
function rings(ctx: Ctx): void {
  const [cx, cy] = CAM.proj([0, 0, BH + DC * 0.5]);
  ctx.save();
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      // short arcs off the dome's shoulders, each wider and further out
      const r = 130 + i * 14;
      const mid = -0.02 - 0.02 * i;
      const half = 0.24 - 0.03 * i;
      const a0 = side < 0 ? Math.PI - mid - half : mid - half;
      const a1 = side < 0 ? Math.PI - mid + half : mid + half;
      const w = 6 - i * 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, a0, a1);
      ctx.strokeStyle = INK;
      ctx.lineWidth = w + 4;
      ctx.stroke();
      ctx.strokeStyle = rgba('#ffb040', 1);
      ctx.lineWidth = w;
      ctx.stroke();
      ctx.strokeStyle = rgba('#fff2c8', 1);
      ctx.lineWidth = w * 0.4;
      ctx.stroke();
    }
  }
  // the strike: short inked strokes flying off the pressed button
  const [bx, by] = CAM.proj([0, 0, DOME_TOP + ROD_H + 0.12]);
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.42;
    const r0 = 20;
    // the middle stroke a little longer, straight up off the button
    const r1 = i === 2 ? 34 : 32;
    ctx.beginPath();
    ctx.moveTo(bx + Math.cos(a) * r0, by + Math.sin(a) * r0);
    ctx.lineTo(bx + Math.cos(a) * r1, by + Math.sin(a) * r1);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = '#fff2c8';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }
  ctx.restore();
}

const LAMP_PX: [number, number] = [250, -50];
const L = keyLight({ x: LAMP_PX[0], y: LAMP_PX[1], col: '#ff7a2a', reach: 300, dark: '#06070c', fill: '#1a3448', hot: '#ffe0b0', rimCol: '#ffc890' });

export const ORDERBELL_CARD: CardSceneSpec = {
  id: 'orderbell',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 170, r: 118 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, kitchenPx);
        L.surround(ctx, 0.2);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        paintSolids(ctx);
        rings(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.2, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.35, 0.45),
};

registerCardScene(ORDERBELL_CARD);
