// Tip Cup's card (Common: a still; Common batch 8's TC1, the coffee cart, finished in batch 9). The card pays a few more
// coins every wave, so the picture is a tip cup that can't hold them: on the serving shelf of a coffee cart at a city
// dawn a tall paper cup, a kraft sleeve round it with TIPS written on it in marker, heaped over its rim with the game's
// gold coins, the heap spilling down its side onto the shelf, one coin tumbling off. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the cart's warm hatch lamp, out of frame up on the left;
// its pool lies on the shelf, it lights the paper's left face warm and turns the coins white-gold where they face it,
// and throws the cups' shadows down to the right. The counter-colour is the dawn's blue: it fills the cups' shade sides
// (a clean blue past a firm terminator, never a grey) and rims their right edges; the city beyond the shelf a navy sky
// over a rose and gold band, two rows of blocks with lit windows, a few lights out of focus.
//
// Far to near: the dawn city (the sky, the far and near blocks, bokeh); the walnut shelf and the cart's teal front; the
// lidded cup steaming at the back right and the stack of cups at the back left; the tip cup and its coins (traced pixel
// by pixel as solids with march.ts: the paper cone, its rolled rim, its corrugated sleeve and the marker on it, the coins
// with their raised rims, stamped slices and milled edges, every edge inked); the steam; the glints. All still (a Common
// has no motion: the shop's pop on buy is shared code).
//
// Scale: the cup stands about 64% of the clear band's height and its heap takes it to about 88%.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type Sample, type V3, addV, camera, cross, dot, march, norm, normalAt, reflect, sub, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { twinkle } from '../../art/scene/treasure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

/** The colours the shading asks for, parsed once (`hex` parses its string on every call, and these run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));

const W = 560;
const H = 300;
const INK = '#0c0a14';

// ——— the camera and the cups (world units: z up, y away from us; the shelf's top is z = 0) ———

const CAM = camera({ cx: 262, cy: 262, k: 590, pitch: (8 * Math.PI) / 180, dist: 9 });

/** The tip cup: its base radius, its mouth's radius, its height; the sleeve's band; the printed band near the top. */
const RB = 0.74;
const RT = 1.08;
const CH = 2.25;
const SL0 = 0.78;
const SL1 = 1.6;
const radAt = (z: number): number => RB + (RT - RB) * (z / CH);

/** The lidded cup at the back right and the stack of cups at the back left: where each stands, its scale. */
const LID_AT: V3 = [2.72, 1.9, 0];
const LID_K = 0.7;
const STACK_AT: V3 = [-3.3, 1.7, 0];
const STACK_K = 0.68;

/** A capped cone's distance (axis z from z0 to z1, radius r0 at z0 and r1 at z1) at a point relative to its axis's foot. */
function cone(p: V3, z0: number, z1: number, r0: number, r1: number): number {
  const q = Math.hypot(p[0], p[1]);
  const h = (z1 - z0) / 2;
  const y = p[2] - (z0 + z1) / 2;
  const cax = q - Math.min(q, y < 0 ? r0 : r1);
  const cay = Math.abs(y) - h;
  const k2x = r1 - r0;
  const k2y = 2 * h;
  const t = Math.max(0, Math.min(1, ((r1 - q) * k2x + (h - y) * k2y) / (k2x * k2x + k2y * k2y)));
  const cbx = q - r1 + k2x * t;
  const cby = y - h + k2y * t;
  const s = cbx < 0 && cay < 0 ? -1 : 1;
  return s * Math.sqrt(Math.min(cax * cax + cay * cay, cbx * cbx + cby * cby));
}
const torus = (p: V3, z: number, R: number, r: number): number => Math.hypot(Math.hypot(p[0], p[1]) - R, p[2] - z) - r;

/** A bound round an upright cup at (x, y) on the shelf: a cylinder of radius r up to height h (a lower bound on the
 *  distance to anything inside it). */
const cylBound = (p: V3, x: number, y: number, r: number, h: number): number => Math.max(Math.hypot(p[0] - x, p[1] - y) - r, Math.abs(p[2] - h / 2) - h / 2);
/** The parts' distances: 1 the tip cup's paper, 2 its sleeve, 3 its rolled rim, 6 the lidded cup's paper, 7 its lid,
 *  8 its sleeve, 9 the stack's paper, 10 the stack's lips. */
function parts(p: V3, out: number[]): void {
  // (each cup only where a point is near it; further off its bound stands for it)
  const b1 = cylBound(p, 0, 0, RT + 0.15, CH + 0.15);
  if (b1 > 0.2) out[1] = out[2] = out[3] = b1;
  else {
    out[1] = cone(p, 0, CH, RB, RT);
    out[2] = cone(p, SL0, SL1, radAt(SL0) + 0.035, radAt(SL1) + 0.035) - 0.004;
    out[3] = torus(p, CH, RT - 0.005, 0.05);
  }
  const b2 = cylBound(p, LID_AT[0], LID_AT[1], (RT + 0.2) * LID_K, (CH + 0.3) * LID_K);
  if (b2 > 0.2) out[6] = out[7] = out[8] = b2;
  else lidParts(p, out);
  const b3 = cylBound(p, STACK_AT[0], STACK_AT[1], (RT + 0.15) * STACK_K, 2.7 * STACK_K);
  if (b3 > 0.2) out[9] = out[10] = b3;
  else stackParts(p, out);
}
function lidParts(p: V3, out: number[]): void {
  // the lidded cup (its own units, scaled)
  const l: V3 = [(p[0] - LID_AT[0]) / LID_K, (p[1] - LID_AT[1]) / LID_K, p[2] / LID_K];
  out[6] = cone(l, 0, CH - 0.05, RB, RT) * LID_K;
  out[8] = (cone(l, SL0, SL1, radAt(SL0) + 0.035, radAt(SL1) + 0.035) - 0.004) * LID_K;
  const lidQ = Math.hypot(l[0], l[1]);
  const lidRing = torus(l, CH - 0.02, RT + 0.02, 0.075);
  const lidTop = Math.max(lidQ - (RT - 0.04), Math.abs(l[2] - CH - 0.1) - 0.08);
  const lidDome = Math.max(Math.hypot(l[0] * 1.0, l[1] * 1.0, (l[2] - CH + 0.05) * 2.2) - 0.72, -(l[2] - CH));
  out[7] = Math.min(lidRing, lidTop, lidDome) * LID_K;
}
function stackParts(p: V3, out: number[]): void {
  // the stack: cups upside down, nested, their lips stepping down to the shelf
  const s: V3 = [(p[0] - STACK_AT[0]) / STACK_K, (p[1] - STACK_AT[1]) / STACK_K, p[2] / STACK_K];
  out[9] = cone(s, 0, 2.6, RT, RB) * STACK_K;
  let lips = 9;
  for (let i = 0; i < 4; i++) lips = Math.min(lips, torus(s, 0.05 + i * 0.2, RT + 0.02 - i * 0.025, 0.055));
  out[10] = lips * STACK_K;
}
const PART_IDS = [1, 2, 3, 6, 7, 8, 9, 10];
const scratch: number[] = new Array(11).fill(9);
function sdf(p: V3): number {
  parts(p, scratch);
  let m = 9;
  for (const i of PART_IDS) m = Math.min(m, scratch[i]);
  return m;
}
function partAt(p: V3): number {
  parts(p, scratch);
  let m = 9;
  let id = 0;
  for (const i of PART_IDS) {
    if (scratch[i] < m) {
      m = scratch[i];
      id = i;
    }
  }
  return id;
}

// ——— the coins ———

/** A coin: its centre, its face's normal (unit), its radius. All share the thickness CT (half). */
interface Coin {
  c: V3;
  n: V3;
  r: number;
}
const CT = 0.034;
const h1 = (i: number, j: number): number => hash(i * 7 + 3, j * 13 + 5);

/** The heap's dome over the mouth: its height above the rim at a radius from the axis. */
const DOME = 0.9;
const domeZ = (q: number): number => CH + DOME * Math.max(0, 1 - (q / (RT + 0.05)) ** 2);

const COINS: Coin[] = (() => {
  const out: Coin[] = [];
  const tilt = (n: V3, i: number, k: number): V3 => norm([n[0] + (h1(i, 1) - 0.5) * k, n[1] + (h1(i, 2) - 0.5) * k, n[2] + (h1(i, 3) - 0.5) * k * 0.5]);
  // the heap: coins over the dome in a sunflower spiral, each lying roughly along the dome, tipped a little at random
  const N = 34;
  for (let i = 0; i < N; i++) {
    const q = (RT + 0.02) * Math.sqrt((i + 0.5) / N);
    const a = i * 2.39996 + 0.4;
    const x = Math.cos(a) * q;
    const y = Math.sin(a) * q;
    // (never lower than just over the rim, so the rolled rim reads whole under the heap's front)
    const z = Math.max(CH + 0.17, domeZ(q) - 0.05 - 0.05 * h1(i, 4));
    const slope = (2 * DOME * q) / (RT + 0.05) ** 2;
    const n0 = norm([(Math.cos(a) * slope) / 1, (Math.sin(a) * slope) / 1, 1]);
    out.push({ c: [x, y, z], n: tilt(n0, i, 0.62), r: 0.31 + 0.03 * h1(i, 5) });
  }
  // coins sliding off the heap's lip, tipped steeply out
  for (const [a, q, zk] of [
    [-1.25, 0.98, 0.0],
    [-0.35, 1.0, -0.02],
    [-2.3, 0.97, 0.02],
    [0.55, 0.99, 0],
  ] as const) {
    out.push({ c: [Math.cos(a) * q, Math.sin(a) * q, CH + 0.12 + zk], n: norm([Math.cos(a) * 1.3, Math.sin(a) * 1.3, 1]), r: 0.26 });
  }
  // the spill: one leaning on the sleeve at its foot, three on the shelf, one on its edge rolling away
  out.push({ c: [0.66, -0.66, 0.31], n: norm([0.25, -0.55, 0.3]), r: 0.31 });
  out.push({ c: [1.12, -0.58, CT], n: [0, 0, 1], r: 0.31 });
  out.push({ c: [0.98, -1.1, CT * 3], n: norm([-0.15, -0.35, 1]), r: 0.31 });
  out.push({ c: [1.42, -1.0, CT * 5], n: norm([-0.3, -0.4, 1]), r: 0.31 });
  out.push({ c: [-1.02, -0.78, CT * 3], n: norm([0.2, -0.35, 1]), r: 0.31 });
  out.push({ c: [1.7, -0.3, 0.31], n: norm([0.7, -0.7, 0.05]), r: 0.31 });
  // the pour: coins sliding down the cup's front right, each lying against the paper
  for (const [ang, z, tw] of [
    [-0.42, 1.95, 0.12],
    [-0.32, 1.45, -0.1],
    [-0.45, 0.98, 0.08],
  ] as const) {
    const q = radAt(z) + 0.04;
    // (each turned a little towards us as it tumbles, so its face shows)
    const nn = norm([Math.cos(ang) * 0.2 + tw - 0.55, Math.sin(ang) - 0.85, 0.5]);
    out.push({ c: [Math.cos(ang) * q, Math.sin(ang) * q, z], n: nn, r: 0.29 });
  }
  // one tumbling off the heap's right side, in the air
  out.push({ c: [1.38, -0.3, 2.25], n: norm([0.6, -0.5, 0.6]), r: 0.26 });
  return out;
})();
/** Each coin's face frame (u, v in its face), worked out once. */
const FRAMES = COINS.map((k) => {
  const a: V3 = Math.abs(k.n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const u = norm(cross(a, k.n));
  return { u, v: cross(k.n, u) };
});
/** Each coin's circle on the card (its centre and a radius round its whole rim, a little over), so a sample tests only
 *  the coins it can hit. */
const COIN_BOX = COINS.map((k, i) => {
  const [x, y] = CAM.proj(k.c);
  let r = 0;
  for (const [a, b] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const q = CAM.proj(addV(addV(k.c, FRAMES[i].u, a * k.r), FRAMES[i].v, b * k.r));
    r = Math.max(r, Math.hypot(q[0] - x, q[1] - y));
  }
  return [x, y, (r + 4) ** 2];
});

/** A ray's hit on coin i: t, the normal, the face-or-edge flag and the point in its face's frame, or null. */
function hitCoin(i: number, o: V3, d: V3): { t: number; n: V3; face: boolean; lx: number; ly: number } | null {
  const k = COINS[i];
  const f = FRAMES[i];
  const oc = sub(o, k.c);
  const ox = dot(oc, f.u);
  const oy = dot(oc, f.v);
  const oz = dot(oc, k.n);
  const dx = dot(d, f.u);
  const dy = dot(d, f.v);
  const dz = dot(d, k.n);
  let tz0 = -Infinity;
  let tz1 = Infinity;
  if (Math.abs(dz) > 1e-9) {
    const a = (-CT - oz) / dz;
    const b = (CT - oz) / dz;
    tz0 = Math.min(a, b);
    tz1 = Math.max(a, b);
  } else if (Math.abs(oz) > CT) return null;
  const A = dx * dx + dy * dy;
  const B = 2 * (ox * dx + oy * dy);
  const C = ox * ox + oy * oy - k.r * k.r;
  const disc = B * B - 4 * A * C;
  if (disc < 0 || A < 1e-12) return null;
  const sq = Math.sqrt(disc);
  const tc0 = (-B - sq) / (2 * A);
  const tc1 = (-B + sq) / (2 * A);
  const t0 = Math.max(tz0, tc0);
  const t1 = Math.min(tz1, tc1);
  if (t0 > t1 || t0 < 0) return null;
  const lx = ox + dx * t0;
  const ly = oy + dy * t0;
  if (t0 === tz0) {
    const s = dz < 0 ? 1 : -1;
    return { t: t0, n: [k.n[0] * s, k.n[1] * s, k.n[2] * s], face: true, lx: lx / k.r, ly: ly / k.r };
  }
  const l = Math.hypot(lx, ly) || 1;
  return { t: t0, n: norm(addV([f.u[0] * (lx / l), f.u[1] * (lx / l), f.u[2] * (lx / l)], f.v, ly / l)), face: false, lx: lx / k.r, ly: ly / k.r };
}

/** The heap's dark mass under the coins (an ellipsoid's cap over the mouth), so a gap between coins reads as more gold
 *  in shadow, never as the empty cup. */
function hitMass(o: V3, d: V3): number {
  const c: V3 = [0, 0, CH - 0.08];
  const rx = RT - 0.04;
  const rz = DOME * 0.88;
  const oc: V3 = [(o[0] - c[0]) / rx, (o[1] - c[1]) / rx, (o[2] - c[2]) / rz];
  const dd: V3 = [d[0] / rx, d[1] / rx, d[2] / rz];
  const A = dot(dd, dd);
  const B = 2 * dot(oc, dd);
  const C = dot(oc, oc) - 1;
  const disc = B * B - 4 * A * C;
  if (disc < 0) return -1;
  const t = (-B - Math.sqrt(disc)) / (2 * A);
  if (t < 0) return -1;
  return o[2] + d[2] * t > CH - 0.02 ? t : -1;
}

// ——— the light ———

/** The hatch lamp (towards it from the cups: up, left, towards us), warm; the dawn's rim from behind on the right. */
const KEY = norm([-0.78, -0.45, 0.45]);
const RIM = norm([0.8, 0.5, 0.3]);
const KEY_C = hx('#ffbc6a');
const FILL_C = hx('#5a7ed8');
const RIM_C = hx('#9cc6ff');

const L = keyLight({ x: -40, y: -30, col: '#ffb45a', reach: 520, dark: '#08102a', fill: '#3a5288', hot: '#fff2d0', rimCol: '#ffd89a' });

/** Matte paper or card: the key wrapped a little (a firm terminator), the dawn's blue in the shade, its rim on the
 *  right edge, the shelf's warm bounce under. */
function matte(alb: RGB, n: V3, view: V3, k = 1, z = 9): RGB {
  const nl = dot(n, KEY);
  // a firm terminator: the lit side full, the turn quick, the shade in the dawn's blue
  const key = smooth(-0.02, 0.07, nl) * 0.55 + 0.85 * Math.max(0, nl);
  let c = mul3([alb[0] * KEY_C[0], alb[1] * KEY_C[1], alb[2] * KEY_C[2]], (key * 1.75 * k) / 255);
  // (the shade a clean dawn blue, never a grey: the sky's light filling it)
  c = add3(c, [alb[0] * FILL_C[0], alb[1] * FILL_C[1], alb[2] * FILL_C[2]], ((0.92 + 0.1 * n[2]) * (1 - 0.55 * smooth(-0.02, 0.14, nl))) / 255);
  // the coated paper's sheen where it mirrors the lamp, the dawn's rim down the far edge
  const nv = Math.max(0, dot(n, view));
  const rr = reflect([-view[0], -view[1], -view[2]], n);
  c = add3(c, hx('#ffe4b8'), 0.45 * k * Math.max(0, dot(rr, KEY)) ** 8);
  // the dawn's rim down the far edge: a crisp band, not a gradient
  c = add3(c, RIM_C, 1.5 * smooth(0.6, 0.72, 1 - nv) * smooth(0, 0.4, dot(n, RIM)));
  // and the lamp's own crisp rim down the lit edge
  c = add3(c, KEY_C, 0.55 * k * smooth(0.62, 0.74, 1 - nv) * smooth(0, 0.4, nl));
  // the shelf's warm bounce low down
  c = add3(c, hx('#a0602a'), 0.3 * smooth(0.5, 0, z) * (1 - smooth(-0.1, 0.4, nl)));
  return c;
}

/** What gold mirrors: the hatch lamp's warm glare up on the left, the dawn's blue overhead and behind, the dark street. */
function goldEnv(r: V3): RGB {
  let c: RGB = [30, 18, 8];
  c = add3(c, hx('#ffe2a0'), 2.2 * Math.max(0, dot(r, KEY)) ** 4);
  // the lamp's broad warm glow overhead and to the left: a face-up coin mirrors it gold
  c = add3(c, hx('#ffb850'), 0.75 * smooth(0.25, 0.85, r[2]) * smooth(0.45, -0.4, r[0]));
  c = add3(c, hx('#fff6dc'), 2.2 * Math.max(0, dot(r, KEY)) ** 40);
  c = add3(c, hx('#5a7ac8'), 0.7 * smooth(-0.1, 0.7, r[2]) * smooth(-0.3, 0.6, r[1]));
  // the dawn on the right: the coins turned that way go cool
  c = add3(c, hx('#4a78d8'), 0.3 * smooth(0.1, 0.8, r[0]) * smooth(-0.3, 0.4, r[2]));
  c = add3(c, hx('#9cc6ff'), 0.9 * Math.max(0, dot(r, RIM)) ** 8);
  c = add3(c, hx('#5a3418'), 0.5 * smooth(0, -0.6, r[2]));
  return c;
}
const GOLD: RGB = [1, 0.74, 0.3];

/** The slice stamped on a coin's face (its own units, -1…1): 0 outside, 1 the slice, 2 its crust, 3 a pepperoni. */
function inSlice(x: number, y: number): number {
  // a wedge pointing down: its crust across the top at y -0.46, its tip at y 0.5
  if (y < -0.5 || y > 0.5) return 0;
  const half = ((0.5 - y) / 1.0) * 0.5;
  if (Math.abs(x) > half) return 0;
  if (y < -0.32) return 2;
  if (Math.hypot(x + 0.1, y + 0.08) < 0.1 || Math.hypot(x - 0.08, y - 0.18) < 0.08) return 3;
  return 1;
}

function shadeCoin(i: number, h: { n: V3; face: boolean; lx: number; ly: number }, d: V3): RGB {
  const n = h.n;
  const view: V3 = [-d[0], -d[1], -d[2]];
  let body = 1;
  if (h.face) {
    const q = Math.hypot(h.lx, h.ly);
    // across the face, a ramp towards the lamp (its direction laid in the face's plane): every coin lit on its lamp
    // side, a core shadow on the far side, so each reads as its own disc in the heap
    const f = FRAMES[i];
    const ku = dot(KEY, f.u);
    const kv = dot(KEY, f.v);
    const kl = Math.hypot(ku, kv) || 1;
    const g = (h.lx * ku + h.ly * kv) / kl;
    if (q > 0.74 && q < 0.82) body = 0.6;
    else if (q >= 0.82) {
      // the raised rim: bright on the lamp's side, dark on the far side
      body = 0.42 + 1.15 * Math.max(0, g);
    } else {
      // the stamp in relief: the slice raised, its crust higher, the pepperoni sunk; lit on its upper-left edges
      const s0 = inSlice(h.lx, h.ly);
      body = [0.8, 1.15, 1.3, 0.68][s0];
      const e = 0.07;
      if (inSlice(h.lx + e, h.ly + e) !== s0) body *= 0.62;
      else if (inSlice(h.lx - e, h.ly - e) !== s0) body *= 1.3;
    }
    body *= 0.8 + 0.3 * g;
  } else {
    // the milled edge: darker than the faces, its ridges catching the light in steps
    body = 0.4 + 0.18 * (Math.sin(Math.atan2(h.ly, h.lx) * 46) > 0 ? 1 : 0);
  }
  const r = reflect(d, n);
  const e = goldEnv(r);
  let c: RGB = [e[0] * GOLD[0] * 1.8, e[1] * GOLD[1] * 1.8, e[2] * GOLD[2] * 1.8];
  // the gold's own body in the light, and a little white in the glare (the fresnel)
  c = add3(c, hx('#d08a12'), 0.5 + 0.7 * Math.max(0, dot(n, KEY)));
  const nv = Math.max(0, dot(n, view));
  c = add3(c, e, 0.25 * (1 - nv) ** 3);
  return mul3(c, body);
}

// ——— the marker on the sleeve ———

/** TIPS and a heart written round the sleeve's front, as a mask (u across the front, v down the band). */
function markerMask(): { w: number; h: number; a: Uint8ClampedArray } {
  const w = 320;
  const h = 120;
  const [cv, cx] = makeCanvas(w, h);
  cx.fillStyle = '#000';
  cx.translate(w / 2 - 14, h / 2 + 4);
  cx.rotate(-0.06);
  cx.font = 'bold 84px "Lilita One", "Fredoka", sans-serif';
  cx.lineWidth = 5;
  cx.lineJoin = 'round';
  cx.strokeStyle = '#000';
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  cx.fillText('TIPS', 0, 0);
  cx.strokeText('TIPS', 0, 0);
  // a heart after it, and an underline swash
  cx.translate(128, -8);
  cx.beginPath();
  cx.moveTo(0, 16);
  cx.bezierCurveTo(-26, -2, -16, -24, 0, -10);
  cx.bezierCurveTo(16, -24, 26, -2, 0, 16);
  cx.fill();
  cx.translate(-128, 8);
  cx.lineWidth = 6;
  cx.lineCap = 'round';
  cx.strokeStyle = '#000';
  cx.beginPath();
  cx.moveTo(-104, 42);
  cx.quadraticCurveTo(0, 52, 112, 36);
  cx.stroke();
  const a = cx.getImageData(0, 0, w, h).data;
  cv.width = cv.height = 0;
  return { w, h, a };
}

// ——— the trace ———

function shadeCup(id: number, p: V3, n: V3, d: V3, mk: { w: number; h: number; a: Uint8ClampedArray }): RGB {
  const view: V3 = [-d[0], -d[1], -d[2]];
  const ang = Math.atan2(p[1], p[0]);
  const paper = hx('#f6efe2');
  if (id === 1 || id === 3) {
    let alb = paper;
    // the printed band under the rim: a deep teal ring with a cream line through it
    const z = p[2];
    if (id === 1 && z > CH - 0.42 && z < CH - 0.2) alb = z > CH - 0.33 && z < CH - 0.3 ? hx('#f0e2c0') : hx('#1e6a74');
    // the paper's crumple: a faint bend in the normal from its own noise
    const cu = fbm(ang * 5 + 9, z * 4, 3) - 0.5;
    const nb = id === 1 ? norm(addV(n, [-Math.sin(ang) * cu, Math.cos(ang) * cu, 0], 0.14)) : n;
    let c = matte(alb, nb, view, 1.06, p[2]);
    // the seam: where the paper's overlap runs up the cup, a thin shadow and a lit lip
    const sa = ang + 2.25;
    if (id === 1 && Math.abs(sa) < 0.03) c = mul3(c, 0.7);
    else if (id === 1 && sa > 0.03 && sa < 0.05) c = mul3(c, 1.15);
    // the paper's fine tooth, the seam at the back left, the shadow under the rolled rim and under the heap's lip
    c = mul3(c, 0.88 + 0.2 * fbm(ang * 9, z * 10, 2));
    if (id === 1) c = mul3(c, 1 - 0.32 * smooth(CH - 0.16, CH - 0.04, z));
    if (id === 3) c = add3(c, hx('#fff6e0'), 0.5 * Math.max(0, dot(reflect(d, n), KEY)) ** 12);
    return c;
  }
  if (id === 2 || id === 8) {
    // kraft card, corrugated: vertical ribs bend the normal; the marker on the front (the tip cup's only)
    const rib = Math.sin(ang * 70);
    const tn: V3 = [-Math.sin(ang), Math.cos(ang), 0];
    const nn = norm(addV(n, tn, rib * 0.22));
    let c = matte(hx('#c08a52'), nn, view, 1.0, p[2]);
    c = mul3(c, 0.9 + 0.12 * fbm(ang * 30, p[2] * 6, 2));
    if (id === 2) {
      const u = 0.5 + (ang + Math.PI / 2 + 0.1) / 1.55;
      const v = (SL1 - 0.03 - p[2]) / (SL1 - SL0 - 0.06);
      if (u > 0 && u < 1 && v > 0 && v < 1) {
        const ai = mk.a[(Math.floor(v * mk.h) * mk.w + Math.floor(u * mk.w)) * 4 + 3] / 255;
        c = lerp3(c, hx('#141018'), ai * 0.94);
      }
      // the sleeve's top and bottom edges: a thin dark line where the card stands off the paper
      c = mul3(c, 1 - 0.3 * smooth(SL0 + 0.04, SL0, p[2]) - 0.3 * smooth(SL1 - 0.04, SL1, p[2]));
    }
    return c;
  }
  if (id === 7) {
    // the lid: white plastic, a hard sheen
    let c = matte(hx('#ece8e4'), n, view, 1.1);
    c = add3(c, hx('#fff8ea'), 1.1 * Math.max(0, dot(reflect(d, n), KEY)) ** 30);
    return c;
  }
  // the lidded cup's and the stack's paper (6, 9, 10): the same white, the stack's lips a hair warmer
  let c = matte(id === 10 ? hx('#efe2cc') : paper, n, view, id >= 9 ? 0.95 : 1.2, p[2]);
  if (id === 6 && p[2] > (CH - 0.42) * LID_K && p[2] < (CH - 0.2) * LID_K) c = matte(hx('#1e6a74'), n, view, 0.95);
  c = mul3(c, 0.95 + 0.08 * fbm(ang * 12, p[2] * 14, 2));
  return c;
}

/** Each part's ink against the empty background, against another part, and between coins. */
function inkW(a: number, b: number): number {
  const hero = (i: number): boolean => i === 1 || i === 2 || i === 3 || i === 5 || i >= 20;
  if (!a || !b) return hero(a || b) ? 3.4 : 2.4;
  if (a >= 20 && b >= 20) return 2.2;
  if (a >= 20 || b >= 20) return 1.8;
  if ((a === 5) !== (b === 5)) return 1.6;
  return 1.2;
}

function paintCups(ctx: Ctx): void {
  const mk = markerMask();
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    const d = CAM.ray(x, y);
    let best = Infinity;
    let out: Sample | null = null;
    const t = march(sdf, eye, d, 4, 15, 0.005, 90);
    if (t > 0) {
      const p = addV(eye, d, t);
      const id = partAt(p);
      best = t;
      out = { id, c: shadeCup(id, p, normalAt(sdf, p), d, mk) };
    }
    const tm = hitMass(eye, d);
    if (tm > 0 && tm < best) {
      best = tm;
      const p = addV(eye, d, tm);
      // packed coins in the heap's shadow: dark gold, broken up into rims
      const g = fbm(p[0] * 9, p[1] * 9 + p[2] * 5, 3);
      out = { id: 5, c: lerp3(hx('#160802'), hx('#5a3206'), smooth(0.4, 0.75, g)) };
    }
    for (let i = 0; i < COINS.length; i++) {
      const [bx, by, br] = COIN_BOX[i];
      if ((x - bx) ** 2 + (y - by) ** 2 > br) continue;
      const h = hitCoin(i, eye, d);
      if (h && h.t < best) {
        best = h.t;
        out = { id: 20 + i, c: shadeCoin(i, h, d) };
      }
    }
    return out;
  };
  traceSolid(ctx, { x: 30, y: 24, w: 510, h: 262 }, 2, sample, inkW, hex(INK), 110);
}

// ——— the dawn city, the shelf ———

/** The bokeh: the city's lights far out of focus (x, y, radius, colour, strength). */
const BOKEH: [number, number, number, string, number][] = (() => {
  const out: [number, number, number, string, number][] = [];
  for (let i = 0; i < 24; i++) {
    const x = 10 + 540 * h1(i, 21);
    const y = 40 + 150 * h1(i, 22) ** 0.8;
    const r = 6 + 13 * h1(i, 23);
    const warm = h1(i, 24) < 0.42;
    out.push([x, y, r, warm ? (h1(i, 25) < 0.5 ? '#ffb05a' : '#ffd890') : h1(i, 25) < 0.5 ? '#6ab0ff' : '#a8d4ff', 0.18 + 0.36 * h1(i, 26)]);
  }
  return out;
})();

/** The shelf's back and front edges on the card (it runs from 1.3 in front of the cup to 2.6 behind it). */
const SHELF_BACK = CAM.proj([0, 2.6, 0])[1];
const SHELF_FRONT = CAM.proj([0, -1.3, 0])[1];

function backPx(x: number, y: number, o: Float32Array): void {
  if (y < SHELF_BACK) {
    // the dawn: a deep navy overhead, a band of rose and gold low behind the city; two rows of blocks against it, the
    // far row hazed blue-violet, the near row dark with its windows lit warm; a few of the city's lights out of focus
    let c = lerp3(hx('#0a1238'), hx('#24408e'), smooth(0, 150, y));
    c = lerp3(c, hx('#d8708a'), smooth(105, 165, y) * 0.75);
    c = lerp3(c, hx('#ffb86a'), smooth(140, 190, y));
    c = lerp3(c, hx('#ffe0a0'), smooth(170, 200, y) * 0.8);
    // the far row
    const fx = Math.floor((x + 7) / 31);
    const ftop = 128 + 34 * hash(fx, 71) + (hash(fx, 72) > 0.8 ? -22 : 0);
    const fe = smooth(ftop - 1, ftop + 1, y);
    c = lerp3(c, lerp3(hx('#5a5a9a'), hx('#7a6a9e'), smooth(130, 200, y)), fe * 0.85);
    // the near row: darker, its tops rimmed by the dawn, its windows lit
    const nx = Math.floor((x + 20) / 46);
    const ntop = 150 + 40 * hash(nx, 77) + 6 * Math.sin(x * 0.02);
    const ne = smooth(ntop - 1, ntop + 1, y);
    c = lerp3(c, lerp3(hx('#141a3e'), hx('#1e2450'), hash(nx, 78)), ne);
    c = add3(c, hx('#ffa070'), 0.7 * smooth(ntop - 1, ntop + 0.5, y) * (1 - smooth(ntop + 1, ntop + 2.5, y)));
    const wx = (x + 20) % 46;
    const wy = y - ntop - 8;
    if (ne > 0.5 && wx > 6 && wx < 40 && wy > 0) {
      const cx = Math.floor((wx - 6) / 7);
      const cy = Math.floor(wy / 9);
      const inWin = (wx - 6) % 7 < 4 && wy % 9 < 5;
      if (inWin && hash(nx * 13 + cx, cy + 40) > (x > 300 ? 0.48 : 0.62)) c = lerp3(c, hash(nx + cx, cy) > 0.3 ? hx('#ffc070') : hx('#9ad0ff'), 0.85);
    }
    for (const [bx0, by0, r, col, a] of BOKEH) {
      const dd = Math.hypot(x - bx0, y - by0);
      if (dd > r + 1.5) continue;
      // each disc crisp-edged, a brighter ring round its rim (a lens's bokeh)
      const disc = 1 - smooth(r - 0.8, r + 0.4, dd);
      const ring = smooth(r - 3, r - 0.8, dd) * disc;
      c = add3(c, hex(col), a * (disc * 0.45 + ring * 0.55));
    }
    put(o, c);
    return;
  }
  if (y < SHELF_FRONT) {
    // the shelf's top: oiled walnut in perspective, its grain running across, the lamp's warm pool on its left
    const z = (y - SHELF_BACK) / (SHELF_FRONT - SHELF_BACK);
    let c = lerp3(hx('#3a2418'), hx('#5a3420'), z);
    const g = fbm(x * 0.012, (y - SHELF_BACK) * 0.5 / (0.4 + z), 3);
    c = mul3(c, 0.7 + 0.6 * g);
    // the grain: long dark streaks across, tightening with distance
    const st = fbm(x * 0.006, (y - SHELF_BACK) * 1.4 / (0.4 + z), 2);
    c = mul3(c, 0.66 + 0.55 * smooth(0.35, 0.62, st));
    // the grain's dark lines running across, wandering, closer with distance
    const gl = ((y - SHELF_BACK) * 0.55) / (0.4 + z) + 2.6 * fbm(x * 0.005 + 4, y * 0.02, 2);
    const gf = gl - Math.floor(gl);
    c = mul3(c, 1 - 0.55 * smooth(0, 0.1, gf) * smooth(0.32, 0.16, gf));
    // the hatch lamp's pool: a warm oval with a firm edge, hottest under the lamp
    const pe = Math.hypot((x - 170) / 210, (z - 0.55) / 0.9);
    c = add3(c, hx('#ff9a4a'), (1.0 * (1 - smooth(0.82, 1.0, pe)) + 0.5 * Math.exp(-((pe / 0.5) ** 2))) * (0.5 + 0.5 * z));
    // the back edge: a thin lit line where the shelf ends against the street
    if (y < SHELF_BACK + 1.6) c = add3(c, hx('#ffd8a0'), 0.6);
    put(o, c);
    return;
  }
  // the shelf's front lip: a rolled steel edge (a bright line on top, the street's blue mirrored under), then the
  // cart's painted front in shade
  if (y < SHELF_FRONT + 9) {
    const t = (y - SHELF_FRONT) / 9;
    let c = lerp3(hx('#fff0d4'), hx('#2a3a66'), smooth(0.12, 0.5, t));
    c = lerp3(c, hx('#0c1228'), smooth(0.6, 1, t));
    c = add3(c, hx('#ffcf8e'), 0.5 * Math.exp(-(((x - 140) / 200) ** 2)) * (1 - t));
    put(o, c);
    return;
  }
  // the cart's painted front: deep teal, the lamp's warm on its left, a cream pinstripe and its rivets
  let c = lerp3(hx('#1e5a64'), hx('#0e2a34'), smooth(SHELF_FRONT + 9, H, y));
  c = mul3(c, 0.85 + 0.2 * fbm(x * 0.04, y * 0.2, 2));
  c = add3(c, hx('#ff9a4a'), 0.35 * Math.exp(-(((x - 150) / 190) ** 2)));
  const ps = Math.abs(y - SHELF_FRONT - 15);
  if (ps < 1.8) c = lerp3(c, hx('#fff0c8'), smooth(1.8, 0.9, ps));
  const rv = Math.hypot(((x + 12) % 40) - 20, y - SHELF_FRONT - 24);
  if (rv < 2.4) c = lerp3(c, hx('#e8d8b8'), smooth(2.4, 1.4, rv) * (rv < 1.2 ? 1 : 0.6));
  put(o, c);
}

/** The cups' shadows on the shelf, thrown down and right from the lamp; the coins' contacts. */
function shadows(ctx: Ctx): void {
  const foot = (p: V3): [number, number] => CAM.proj(p);
  const [cx0, cy0] = foot([0, 0, 0]);
  const [lx, ly] = foot(LID_AT);
  const [sx, sy] = foot(STACK_AT);
  ctx.save();
  ctx.fillStyle = rgba('#05040a', 0.66);
  ctx.beginPath();
  ctx.ellipse(cx0 + 46, cy0 + 1, 84, 9, 0, 0, Math.PI * 2);
  ctx.ellipse(lx + 30, ly + 1, 56, 6, 0, 0, Math.PI * 2);
  ctx.ellipse(sx + 34, sy + 1, 58, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  L.contact(ctx, cx0, cy0, 46, 5, 1);
  L.contact(ctx, cx0 + 4, cy0 + 1, 38, 2.6, 1);
  L.contact(ctx, lx, ly, 32, 3.5, 0.9);
  L.contact(ctx, sx, sy, 36, 4, 0.9);
  for (const k of COINS) {
    if (k.c[2] > 0.3) continue;
    const [x, y] = foot([k.c[0], k.c[1], 0]);
    L.contact(ctx, x + 2, y + 1, 19, 3, 1);
    L.contact(ctx, x + 1, y + 0.5, 14, 1.8, 1);
  }
}

// ——— the steam ———

/** Steam curling up off the lidded cup's sip hole: crisp, shaped ribbons (tapered, lit warm on their left, the dawn's
 *  blue on their right), never soft puffs. */
function steam(ctx: Ctx): void {
  const [x0, y0] = CAM.proj([LID_AT[0] - 0.25, LID_AT[1], (CH + 0.16) * LID_K]);
  const ribbon = (dx: number, len: number, sw: number, phase: number, a: number): void => {
    const pts: [number, number, number][] = [];
    const n = 24;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = x0 + dx + Math.sin(t * 5.2 + phase) * 11 * t + t * 10;
      const y = y0 - 4 - t * len;
      const w = sw * Math.sin(Math.PI * Math.min(1, t * 1.25 + 0.06)) * (1 - t * 0.5);
      pts.push([x, y, Math.max(0.2, w)]);
    }
    const left: [number, number][] = [];
    const right: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const [x, y, w] = pts[i];
      const [x1, y1] = pts[Math.min(n, i + 1)];
      const [xa, ya] = pts[Math.max(0, i - 1)];
      const tx = x1 - xa;
      const ty = y1 - ya;
      const l = Math.hypot(tx, ty) || 1;
      left.push([x - (ty / l) * w * -1, y + (tx / l) * w * -1]);
      right.push([x + (ty / l) * w * -1, y - (tx / l) * w * -1]);
    }
    const path = new Path2D();
    path.moveTo(left[0][0], left[0][1]);
    for (const [x, y] of left) path.lineTo(x, y);
    for (let i = right.length - 1; i >= 0; i--) path.lineTo(right[i][0], right[i][1]);
    path.closePath();
    const g = ctx.createLinearGradient(x0 - 14, 0, x0 + 24, 0);
    g.addColorStop(0, rgba('#fff0d8', a));
    g.addColorStop(1, rgba('#a8c4ee', a * 0.85));
    ctx.fillStyle = g;
    ctx.fill(path);
  };
  ctx.save();
  ribbon(-4, 92, 6.5, 0.3, 0.85);
  ribbon(6, 70, 4.8, 2.4, 0.72);
  ribbon(-12, 54, 3.6, 4.1, 0.6);
  ctx.restore();
}

/** Glints where coins face the lamp: crisp four-point stars. */
function glints(ctx: Ctx): void {
  for (const [i, s] of [
    [3, 9],
    [17, 7],
    [30, 10],
    [41, 6],
    [8, 6],
    [24, 7],
    [44, 6],
    [COINS.length - 1, 8],
  ] as const) {
    const [x, y] = CAM.proj(COINS[i].c);
    twinkle(ctx, x - 6, y - 5, s, 0.95);
  }
}

/** The hatch lamp's light over everything on its side: a warm wash (screened) falling from the top left, so the lamp
 *  reads as the one named light on the cups, the coins and the shelf. */
function lampWash(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const g = ctx.createRadialGradient(-20, -40, 0, -20, -40, 430);
  g.addColorStop(0, rgba('#ffb050', 0.42));
  g.addColorStop(0.55, rgba('#ff9a40', 0.16));
  g.addColorStop(1, rgba('#ff9a40', 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// ——— the layers ———

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, backPx);
  L.surround(ctx, 0.8);
  // the hatch lamp's warm spill from up on the left, out of frame
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, 40, -30, 420, '#ff9a40', 0.32, 0.8);
  glowAt(ctx, 150, 250, 170, '#ffb060', 0.3, 0.22);
  ctx.restore();
  shadows(ctx);
}

export const TIPCUP_CARD: CardSceneSpec = {
  id: 'tipcup',
  frame: 'window',
  motion: 'still',
  focus: { x: 262, y: 168, r: 106 },
  budget: 1.5 * 1048576,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'cups', draw: (ctx) => paintCups(ctx) },
    { id: 'lamp', draw: (ctx) => lampWash(ctx) },
    { id: 'steam', draw: (ctx) => steam(ctx) },
    { id: 'glints', draw: (ctx) => glints(ctx) },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.18, cool: 0.25, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.6, 0.42),
};

registerCardScene(TIPCUP_CARD);
