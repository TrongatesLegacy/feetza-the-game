// Giant Slayer's card (Common: a still; Common batch 55, retry gate 4's GS13, the pawn takes the king). The card hits
// bosses harder, so the picture is the small one felling the big one: on a walnut desk at night a big boxwood chess
// king lies toppled, its cross towards us on the right, and the small ebony pawn that felled it stands upright, front
// left, where it struck. No board, no other pieces, no foot.
//
// One named light: a brass desk lamp off the frame's upper left, its shade throwing a hard-edged cone. The king is
// cream lacquered boxwood shaded as one smooth form (form.ts: cream to honey to a deep red umber, one crisp terminator
// along its length), its lacquer taking the lamp as a crisp highlight; the pawn is glossy ebony with one hard gold rim
// on its lamp side. The lamp's cone lands as a hard pool on the walnut under both pieces, their shadows thrown right,
// and as one broad band up the deep oxblood wall, its striped paper lit stripe by stripe.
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
const INK = '#0c0708';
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

// ——— the camera (world units: z up, y away; the desk's top at z = 0) ———

const CAM = camera({ cx: 300, cy: 222, k: 720, pitch: (13 * Math.PI) / 180, dist: 8 });
const EYE = CAM.eye;

// ——— the lamp: a brass desk lamp off the upper left, its shade a hard cone pointing down and right ———

const LAMP: V3 = [-4.6, 0.9, 4.2];
const LAMP_AIM = nrm([0.35 - LAMP[0], 0.0 - LAMP[1], -0.2 - LAMP[2]]);
const CONE_COS = Math.cos((29 * Math.PI) / 180);
const WARM: RGB = [1.0, 0.8, 0.52];
/** In the lamp's cone: 1 inside, a hard edge (a touch soft: the shade's lip), 0 outside. */
const inCone = (p: V3): number => {
  const l = nrm([p[0] - LAMP[0], p[1] - LAMP[1], p[2] - LAMP[2]]);
  return smooth(CONE_COS - 0.006, CONE_COS + 0.006, dot(l, LAMP_AIM));
};
/** The lamp's direction and falloff at p: [towards the light (unit), strength]. */
function lampAt(p: V3): [V3, number] {
  const dx = LAMP[0] - p[0];
  const dy = LAMP[1] - p[1];
  const dz = LAMP[2] - p[2];
  const d2 = dx * dx + dy * dy + dz * dz;
  const d = Math.sqrt(d2);
  return [[dx / d, dy / d, dz / d], 30 / (6 + d2)];
}

// ——— the pieces: turned primitives along an axis ———

/** A capped cone along local s (from s0, radius r0, to s1, radius r1), at radial distance q (iq's capped cone). */
function cone(q: number, s: number, s0: number, r0: number, s1: number, r1: number): number {
  const h = (s1 - s0) / 2;
  const y = s - (s0 + s1) / 2;
  const k1x = r1;
  const k1y = h;
  const k2x = r1 - r0;
  const k2y = 2 * h;
  const cax = q - Math.min(q, y < 0 ? r0 : r1);
  const cay = Math.abs(y) - h;
  const t = clamp(((k1x - q) * k2x + (k1y - y) * k2y) / (k2x * k2x + k2y * k2y), 0, 1);
  const cbx = q - k1x + k2x * t;
  const cby = y - k1y + k2y * t;
  const sg = cbx < 0 && cay < 0 ? -1 : 1;
  return sg * Math.sqrt(Math.min(cax * cax + cay * cay, cbx * cbx + cby * cby));
}
/** A rounded disc along s from s0 to s1, radius r, edge round e. */
function disc(q: number, s: number, s0: number, s1: number, r: number, e: number): number {
  const dx = q - r + e;
  const dy = Math.abs(s - (s0 + s1) / 2) - (s1 - s0) / 2 + e;
  return len2(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - e;
}

// the king: lying on the desk, its base to the left (where it stood), its cross towards us on the right
const K_BASE: V3 = [-1.05, 0.55, 0];
const K_DIR = nrm([1, -0.26, 0]);
const K_BR = 0.66;
/** The king's axis tilts: its base disc and its crown rest on the desk. */
const K_TILT = Math.asin((K_BR - 0.44) / 1.9);
const K_AX: V3 = nrm([K_DIR[0] * Math.cos(K_TILT), K_DIR[1] * Math.cos(K_TILT), -Math.sin(K_TILT)]);
const K_O: V3 = [K_BASE[0], K_BASE[1], K_BR];
/** A side axis (horizontal, across the king) and an up axis, for the cross's flat. */
const K_SIDE = nrm(crossV(K_AX, [0, 0, 1]));
const K_UP = crossV(K_SIDE, K_AX);
const kq = { s: 0, q: 0, a: 0, b: 0 };
function kingLocal(p: V3): void {
  const x = p[0] - K_O[0];
  const y = p[1] - K_O[1];
  const z = p[2] - K_O[2];
  kq.s = x * K_AX[0] + y * K_AX[1] + z * K_AX[2];
  kq.a = x * K_SIDE[0] + y * K_SIDE[1] + z * K_SIDE[2];
  kq.b = x * K_UP[0] + y * K_UP[1] + z * K_UP[2];
  kq.q = len2(kq.a, kq.b);
}
function kingBodyD(): number {
  const { s, q } = kq;
  // the foot: a broad disc, a bead, a step
  let d = disc(q, s, 0, 0.2, K_BR, 0.05);
  d = Math.min(d, len2(q - 0.56, s - 0.24) - 0.06);
  d = smin(d, disc(q, s, 0.22, 0.36, 0.5, 0.04), 0.04);
  // the body: a tapered column
  d = smin(d, cone(q, s, 0.34, 0.42, 1.42, 0.24), 0.08);
  // the collar: a bold ring under the crown
  d = smin(d, disc(q, s, 1.4, 1.52, 0.38, 0.05), 0.04);
  // the crown: a flared cup, its rim a bead
  d = smin(d, cone(q, s, 1.5, 0.26, 1.92, 0.44), 0.06);
  d = Math.min(d, len2(q - 0.4, s - 1.93) - 0.06);
  // its domed lid
  d = smin(d, Math.max(len2(q, (s - 1.9) * 1.4) - 0.4, 1.9 - s), 0.03);
  return d;
}
function crossD(): number {
  const { s, a, b } = kq;
  // the cross: a post up out of the dome and a bar across it, flat, square-edged, a little rounded
  const box = (u: number, v: number, w: number, hu: number, hv: number, hw: number): number => {
    const qx = Math.abs(u) - hu;
    const qy = Math.abs(v) - hv;
    const qz = Math.abs(w) - hw;
    return len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - 0.025;
  };
  const post = box(s - 2.42, a, b, 0.36, 0.1, 0.1);
  const bar = box(s - 2.5, a, b, 0.1, 0.1, 0.34);
  return Math.min(post, bar);
}
function kingD(p: V3): number {
  kingLocal(p);
  return Math.min(kingBodyD(), crossD());
}

// the pawn: upright, front left, where it struck
const PW: V3 = [-1.68, -0.42, 0];
/** The pawn's size (its turned profile below is drawn at 1). */
const PS = 1.08;
function pawnD(p: V3): number {
  return pawnUnit((p[0] - PW[0]) / PS, (p[1] - PW[1]) / PS, p[2] / PS) * PS;
}
function pawnUnit(x: number, y: number, s: number): number {
  const q = len2(x, y);
  let d = disc(q, s, 0, 0.14, 0.42, 0.04);
  d = Math.min(d, len2(q - 0.38, s - 0.17) - 0.05);
  d = smin(d, cone(q, s, 0.16, 0.32, 0.72, 0.15), 0.07);
  d = smin(d, disc(q, s, 0.7, 0.78, 0.25, 0.035), 0.03);
  d = smin(d, len3(x, y, (s - 0.98) * 1.02) - 0.24, 0.05);
  return d;
}

// ——— shading ———

const WOOD_FORM = { at: 0.08, edge: 0.06, shadeTop: 0.3, drop: 0.15, crown: 0.76, ease: 1.4, bounce: 0.35 };
/** Lacquered boxwood: cream-white at its crown, warm cream, honey, amber at the terminator, a deep red umber shade. */
const BOX = rampOf([
  [0, [26, 6, 8]],
  [0.14, [66, 14, 12]],
  [0.3, [128, 38, 22]],
  [0.48, [212, 126, 46]],
  [0.66, [276, 218, 112]],
  [0.84, [340, 300, 190]],
  [1, [470, 440, 340]],
]);
/** A soft shadow towards the lamp against the pieces: 1 lit … 0 shaded. */
function shadowAt(p: V3, l: V3, skip: number): number {
  let t = 0.03;
  let s = 1;
  for (let i = 0; i < 64; i++) {
    const q: V3 = [p[0] + l[0] * t, p[1] + l[1] * t, p[2] + l[2] * t];
    if (q[2] > 1.6) break;
    const h = Math.min(skip === 1 ? 9 : kingD(q), skip === 2 ? 9 : pawnD(q));
    if (h < 0.002) return 0;
    s = Math.min(s, (36 * h) / t);
    t += clamp(h * 0.9, 0.01, 0.3);
    if (t > 8) break;
  }
  return smooth(0, 1, s);
}

function shadeKing(p: V3, n: V3, d: V3, id: number): RGB {
  const nv = Math.max(0, -dot(d, n));
  const [l] = lampAt(p);
  const inC = inCone(p);
  const lit = inC > 0 ? inC * shadowAt(p, l, 1) : 0;
  // one smooth form lit from the lamp: the tone gated by the lamp's reach
  let t = formTone(n, { ...WOOD_FORM, key: l }, nv);
  const shadeT = formTone(n, { ...WOOD_FORM, key: [-l[0], -l[1], -l[2]] as V3, at: 2, crown: 3 }, nv);
  t = shadeT + (t - shadeT) * lit;
  // where it rests on the desk, its underside falls darker
  t -= 0.14 * smooth(0.25, 0.02, p[2]);
  let c = BOX(clamp(t, 0, 1));
  // the boxwood's grain: long, faint, along the turning, picked out in the light
  kingLocal(p);
  // (atan2's seam lies on the king's far side, out of view)
  const ang = Math.atan2(kq.b, kq.a);
  const gr = fbm(kq.s * 1.2 + 3, ang * 2.2, 3);
  c = mul3(c, 0.92 + 0.13 * gr);
  // its figure: a few long, soft honey streaks along the turning
  c = add3(c, [-36, -30, -18], smooth(0.56, 0.72, fbm(kq.s * 0.8, ang * 3.2 + 7, 2)) * (0.4 + 0.6 * t));
  // the oxblood room in its shade, at the limb
  const sh = 1 - smooth(-0.05, 0.25, dot(n, l));
  c = add3(c, [60, 18, 20], sh * (1 - nv) ** 2 * 0.8);
  // the walnut's warm bounce from below
  c = add3(c, [70, 36, 16], smooth(-0.1, -0.8, n[2]) * 0.8);
  // the lacquer: the lamp as a crisp highlight, a soft sheen round it
  const rv = reflect(d, n);
  const g = dot(rv, l);
  c = add3(c, [560, 500, 400], smooth(0.986, 0.991, g) * lit);
  c = add3(c, [90, 70, 40], smooth(0.85, 0.98, g) * lit * 0.7);
  // the cross's square edges: a hard lit bevel where they turn up to the lamp
  if (id === ID_CROSS) c = add3(c, [120, 90, 50], smooth(0.5, 0.8, dot(n, l)) * lit * 0.5);
  const dz = dither(p[0] * 90, p[2] * 90);
  return [c[0] + dz, c[1] + dz, c[2] + dz];
}

/** Ebony: near-black, a deep brown in its lit side, glossy; one hard gold rim from the lamp, a window in its lacquer. */
function shadePawn(p: V3, n: V3, d: V3): RGB {
  const nv = Math.max(0, -dot(d, n));
  const [l] = lampAt(p);
  const inC = inCone(p);
  const lit = inC > 0 ? inC * shadowAt(p, l, 2) : 0;
  const t = formTone(n, { ...WOOD_FORM, key: l, shadeTop: 0.2 }, nv);
  let c = lerp3([10, 6, 8], [96, 52, 32], t * (0.4 + 0.6 * lit));
  // the ebony's fine grain, a dark streak or two
  c = mul3(c, 0.88 + 0.18 * fbm(p[0] * 6, p[2] * 1.6, 2));
  // the oxblood room in its shade
  c = add3(c, [34, 10, 12], (1 - nv) ** 2 * 0.8);
  const rv = reflect(d, n);
  // its lamp side: one hard gold rim down its silhouette, where it turns from us to the lamp
  c = add3(c, [620, 430, 190], smooth(0.42, 0.2, nv) * smooth(0.1, 0.4, dot(n, l)) * lit);
  // the lacquer: the lamp crisp in it, a soft sheen
  const g = dot(rv, l);
  c = add3(c, [700, 600, 440], smooth(0.982, 0.988, g) * lit);
  c = add3(c, [80, 50, 26], smooth(0.8, 0.97, g) * lit * 0.8);
  // its right side: the lit king and the desk's pool bounce warm into it, a rim down its shade edge
  const kb = nrm([0.4 - p[0], 0.3 - p[1], 0.3 - p[2]]);
  c = add3(c, [150, 84, 40], smooth(0.5, 0.2, nv) * smooth(0.0, 0.5, dot(n, kb)) * 0.9);
  // its foot's top ring catches the lamp a step lighter
  if (p[2] < 0.22 * PS && n[2] > 0.5) c = add3(c, [90, 56, 30], 0.8);
  // the boxwood king mirrored in its right side: a pale warm band
  const tk = nrm([0.2 - p[0], 0.4 - p[1], 0.45 - p[2]]);
  c = add3(c, [110, 80, 46], smooth(0.9, 0.95, dot(rv, tk)) * 0.8);
  return c;
}

// ——— the desk and the wall ———

const WALL_Y = 3.2;
/** Walnut: a broad figured grain across the desk, the lamp's cone a hard pool on it, the pieces' shadows thrown right. */
function shadeDesk(p: V3): RGB {
  const n: V3 = [0, 0, 1];
  const gr = Math.sin(p[1] * 4.2 + fbm(p[0] * 0.45, p[1] * 1.3, 3) * 5 + p[0] * 0.25);
  const f = fbm(p[0] * 1.5 + 3, p[1] * 4, 3);
  const alb: RGB = mul3(lerp3([40, 18, 9], [126, 70, 36], 0.5 + 0.5 * gr), 0.82 + 0.36 * f);
  const [l, fall] = lampAt(p);
  const inC = inCone(p);
  const sh = inC > 0 ? shadowAt(p, l, 0) : 1;
  const k = inC * sh * Math.max(0, dot(n, l)) * Math.min(0.62, fall);
  // the pool: warm, lit with the grain through it, its edge the shade's hard lip
  let c: RGB = [alb[0] * (0.1 + 4.6 * k * WARM[0]), alb[1] * (0.1 + 4.6 * k * WARM[1]), alb[2] * (0.12 + 4.6 * k * WARM[2])];
  // its hotter core under the lamp's aim, crisp-edged too
  c = add3(c, [90, 56, 24], inC * sh * smooth(0.95, 0.965, dot(nrm([p[0] - LAMP[0], p[1] - LAMP[1], p[2] - LAMP[2]]), LAMP_AIM)) * (0.6 + 0.4 * gr));
  // the contact darks right under each piece
  const pc = len2(p[0] - PW[0], p[1] - PW[1]);
  c = mul3(c, 0.2 + 0.8 * smooth(0.36, 0.5, pc));
  // (the king rests on its foot's rim and its crown's)
  const ax = p[0] - K_BASE[0];
  const ay = p[1] - K_BASE[1];
  const along = ax * K_DIR[0] + ay * K_DIR[1];
  const across = Math.abs(-ax * K_DIR[1] + ay * K_DIR[0]);
  const under = smooth(0.5, 0.2, across) * smooth(-0.1, 0.1, along) * smooth(2.1, 1.8, along);
  c = mul3(c, 1 - 0.75 * under);
  // the French polish: the lamp's room picked out in the grain outside the pool, so no corner is dead
  c = add3(c, [alb[0] * 0.35 + 6, alb[1] * 0.3 + 4, alb[2] * 0.3 + 4], 1 - inC * 0.6);
  // the near floor outside the pool: the lamp's amber bounce, the grain's highlights picked out
  const out = 1 - inC;
  c = add3(c, [alb[0] * 0.5 + 10, alb[1] * 0.32 + 4, alb[2] * 0.2], out * smooth(1.0, -1.6, p[1]) * (0.5 + 0.5 * gr));
  return c;
}
/** The wall: deep oxblood paper in broad Regency stripes, a satin stripe and a matt one, the lamp's cone a broad band
 *  up it with a hard curved edge, lit stripe by stripe. */
function shadeWall(p: V3): RGB {
  const x = p[0];
  const z = p[2];
  const SW = 0.82;
  const k = Math.floor(x / SW);
  const fu = x / SW - k;
  const satin = (k & 1) === 0;
  const f = fbm(x * 0.7, z * 0.7, 3);
  let alb: RGB = satin ? [116, 28, 30] : [88, 20, 24];
  alb = mul3(alb, 0.9 + 0.14 * f);
  // a fine gilt pinstripe between them
  const pin = smooth(0.03, 0.012, Math.min(fu, 1 - fu));
  alb = lerp3(alb, [150, 104, 50], pin * 0.8);
  const [l, fall] = lampAt(p);
  // the lamp's light up the wall: one broad band along the desk, its top the shade's lip (a hard curve, highest
  // near the lamp, falling to the right), lit at the pixel mixed with at the stripe's middle, stripe by stripe
  const bandAt = (xx: number): number => {
    const top = 2.05 - 0.2 * (xx + 2.5) + 0.025 * (xx + 2.5) * (xx + 2.5);
    return smooth(top + 0.05, top - 0.05, z) * smooth(-5.2, -3.2, xx) * smooth(4.6, 2.4, xx);
  };
  const lm = 0.6 * bandAt(x) + 0.4 * bandAt((k + 0.5) * SW);
  const nl = Math.max(0, -l[1]);
  const kl = lm * (0.35 + nl) * Math.min(1, fall * 1.3) * 1.2 * (0.7 + 0.3 * smooth(2.0, 0.2, z));
  let c: RGB = [alb[0] * (0.12 + kl * WARM[0]), alb[1] * (0.1 + kl * WARM[1]), alb[2] * (0.11 + kl * WARM[2])];
  // the paper's print: a broad mottle and a faint woven ground, seen where the lamp's light falls
  c = mul3(c, 1 + kl * (0.16 * (fbm(x * 2.2, z * 2.2, 3) - 0.5) + 0.1 * (fbm(x * 14, z * 9, 2) - 0.5)));
  // the gilt line glints where lit
  c = add3(c, [200, 150, 70], pin * kl * 0.7);
  // the room's dark: the paper still readable by the lamp's spill
  c = add3(c, [alb[0] * 0.22, alb[1] * 0.18, alb[2] * 0.2], 1);
  return c;
}

// ——— tracing ———

const ID_DESK = 1;
const ID_WALL = 2;
const ID_KING = 10;
const ID_CROSS = 11;
const ID_PAWN = 12;

const KC: V3 = [K_O[0] + K_AX[0] * 1.35, K_O[1] + K_AX[1] * 1.35, 0.5];
const KR = 1.75;
const PC: V3 = [PW[0], PW[1], 0.65];
const PR = 0.82;
function sceneD(p: V3): number {
  const dk = len3(p[0] - KC[0], p[1] - KC[1], p[2] - KC[2]);
  const dp = len3(p[0] - PC[0], p[1] - PC[1], p[2] - PC[2]);
  return Math.min(dk > KR + 0.3 ? dk - KR : kingD(p), dp > PR + 0.3 ? dp - PR : pawnD(p));
}
function sample(x: number, y: number): Sample | null {
  const d = CAM.ray(x, y);
  // the desk (z 0) or the wall bound the march
  const tdz = d[2] < 0 ? -EYE[2] / d[2] : Infinity;
  const tw = (WALL_Y - EYE[1]) / d[1];
  const tEnd = Math.min(tdz, tw);
  const t = march(sceneD, EYE, d, 4, tEnd, 0.0008, 200);
  if (t > 0) {
    const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
    const n = normalAt(sceneD, p, 0.0012);
    const pd = pawnD(p);
    const kd = kingD(p);
    if (pd < kd) return { id: ID_PAWN, c: shadePawn(p, n, d) };
    // (kingD left kq at p)
    const id = crossD() < kingBodyD() ? ID_CROSS : ID_KING;
    return { id, c: shadeKing(p, n, d, id) };
  }
  if (tdz < tw) return { id: ID_DESK, c: shadeDesk([EYE[0] + d[0] * tdz, EYE[1] + d[1] * tdz, 0]) };
  return { id: ID_WALL, c: shadeWall([EYE[0] + d[0] * tw, WALL_Y, EYE[2] + d[2] * tw]) };
}
function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (hi < ID_KING) return 1.4;
  if (lo < ID_KING) return 3;
  if (lo === ID_KING && hi === ID_CROSS) return 1.6;
  return 2.6;
}

// (the grade and vignette centre on where the lamp's light lands, the king's crown side, not the lamp off the frame)
const L = keyLight({
  x: 200,
  y: 90,
  col: '#ffc070',
  reach: 520,
  dark: '#14070a',
  fill: '#3a1a20',
  hot: '#fff2dc',
  rimCol: '#ffd89a',
});

export const SLAYER_CARD: CardSceneSpec = {
  id: 'slayer',
  frame: 'window',
  motion: 'still',
  focus: { x: 272, y: 168, r: 130 },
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

registerCardScene(SLAYER_CARD);
