// Pizza Stone's card (Common: a still; Common batch 27, the gate's PS2, the guard stone). The card blocks the first
// stomp each wave on the middle pizza, so the picture is a guard that won't be moved: on a curling sheet at night a
// curling stone made of a pizza stone (a pizza baked into its top, a red handle) sits as the middle guard in front of
// the house, and a granite stone thrown at it has just cracked off and spun away, ice spray flying. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is a low rink lamp on the boards at the left. Its warm
// light rims the pizza stone's left edge and its handle, lights the pizza on its top at a graze, pools on the ice round
// its foot (a glare streaked in the pebble towards us) and throws the stone's shadow off to the right; the arena round
// it is a deep blue night, the stones' far sides lit cool from above.
//
// Far to near: the dark stands (tiers of empty seats, their backs lit along their tops, aisles, a rail), the boards
// and their glass, the lamp; then traced pixel by pixel with march.ts, every edge inked: the ice (an analytic plane:
// pebbled, the house's rings and the centre line under it, the lamp's pool and glare, the stones' shadows), the pizza
// stone (a rounded cordierite body, speckled and scorched, a striking band, a pizza baked into its top, a red
// gooseneck handle) and the thrown stone (grey granite, a blue handle, tipped as it spins off); then the ice spray
// (crisp inked shards), the crack and the spin lines.
//
// Scale: the pizza stone and its handle about 65% of the clear band's width, the thrown stone smaller behind it on the
// right, all inside the shop's 1.3:1 crop; the camera at ice level, so the ice is a band.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const TAU = Math.PI * 2;

const W = 560;
const H = 300;
const INK = '#06080f';

// ——— the camera (world units: z up, y away from us; the pizza stone's foot at the origin on the ice) ———

const CAM = camera({ cx: 268, cy: 236, k: 1200, pitch: (14 * Math.PI) / 180, dist: 9 });

// ——— the stones ———

/** A curling stone's radius, its body's half height (its middle at that height) and the rounding of its edge. */
const SR = 1.0;
const SHH = 0.27;
const SRND = 0.2;

/** A stone in its own frame (its middle at the origin of q, z up its axis): a rounded disc, its top dished a little. */
function stoneBody(q: V3): number {
  const r = len2(q[0], q[1]);
  const dx = r - SR + SRND;
  const dz = Math.abs(q[2]) - SHH + SRND;
  return len2(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - SRND;
}
/** A gooseneck handle on a stone's top (q in its frame): a post, a bar running front to back, its end turned down. */
function handleD(q: V3): number {
  const post = Math.max(len2(q[0], q[1]) - 0.1, q[2] - SHH - 0.2, SHH - 0.02 - q[2]);
  // the bar: along x from behind the post to its grip, at a height, its far end turned down a little
  const bx = Math.max(-0.2, Math.min(0.6, q[0]));
  const bz = SHH + 0.27 - 0.1 * smooth(0.3, 0.6, bx);
  const bar = len3(q[0] - bx, q[1] * 0.8, q[2] - bz) - 0.085;
  return Math.min(post, bar);
}

/** The pizza stone: at the origin, its handle's bar across the screen (along x). Its y is mirrored (q's -p[1]): the
 *  body is symmetric, so that only turns the speckle's pattern in shadePizzaStone. */
const PS_Z = SHH;
/** The pizza baked into its top: radius and a little rise. */
const PIZ_R = 0.78;
function pizzaStoneD(p: V3): number {
  const q: V3 = [p[0], -p[1], p[2] - PS_Z];
  const body = stoneBody(q);
  // the pizza: a thin disc on its top, a crust ring round it
  const r = len2(q[0], q[1]);
  const disc = Math.max(r - PIZ_R, Math.abs(q[2] - SHH - 0.02) - 0.03);
  const crust = len2(r - PIZ_R + 0.04, q[2] - SHH - 0.04) - 0.06;
  return Math.min(body, disc, crust, handleD(q));
}

/** The thrown stone: its middle (world), its tilt (it's lifted on its left as it spins off) and its turn. */
const TS: V3 = [1.5, 3.25, SHH * 0.8 + 0.1];
/** It's a little smaller than the pizza stone (scaled), so the guard stays the hero. */
const TSK = 0.8;
const TS_TILT = 0.24;
const TS_YAW = -0.7;
const TCT = Math.cos(TS_TILT);
const TST = Math.sin(TS_TILT);
const TCY = Math.cos(TS_YAW);
const TSY = Math.sin(TS_YAW);
function thrownLocal(p: V3): V3 {
  const x = p[0] - TS[0];
  const y = p[1] - TS[1];
  const z = p[2] - TS[2];
  // turn about z, then tip about y (its left side up)
  const x1 = x * TCY + y * TSY;
  const y1 = -x * TSY + y * TCY;
  return [(x1 * TCT - z * TST) / TSK, y1 / TSK, (x1 * TST + z * TCT) / TSK];
}
function thrownD(p: V3): number {
  const q = thrownLocal(p);
  return Math.min(stoneBody(q), handleD(q)) * 0.95 * TSK;
}

let wantPS = true;
let wantTS = true;
function sdf(p: V3): number {
  let m = 9;
  if (wantPS) m = pizzaStoneD(p);
  if (wantTS) m = Math.min(m, thrownD(p));
  return m;
}

// ——— the house and the lamp ———

/** The house's middle (behind the pizza stone). */
const HOUSE: [number, number] = [0.3, 4.6];
/** Its rings' radii: the blue twelve-foot, the white, the red, the button. */
const RING_R = [2.0, 1.35, 0.75, 0.25] as const;
/** Where on the ice the stones' shadows can fall (marched only there): short of this y, right of this x. */
const SHADOW_Y1 = 4;
const SHADOW_X0 = -2.5;
/** The lamp: low on the boards at the left (world). */
const LAMP: V3 = [-1.4, 1.9, 0.78];
const LAMP_COL = hex('#ffb45a');

function lampAt(p: V3): [V3, number] {
  const d: V3 = [LAMP[0] - p[0], LAMP[1] - p[1], LAMP[2] - p[2]];
  const l = len3(d[0], d[1], d[2]) || 1;
  return [[d[0] / l, d[1] / l, d[2] / l], 9 / (1 + 0.55 * l * l)];
}

/** How much of the lamp reaches p (a soft shadow marched towards it through the stones). */
function lampShadow(p: V3): number {
  const [ld] = lampAt(p);
  let t = 0.03;
  let k = 1;
  for (let i = 0; i < 36; i++) {
    const q: V3 = [p[0] + ld[0] * t, p[1] + ld[1] * t, p[2] + ld[2] * t];
    const h = Math.min(pizzaStoneD(q), thrownD(q));
    if (h < 0.002) return 0;
    k = Math.min(k, (10 * h) / t);
    t += Math.max(0.02, h);
    if (t > 6 || q[2] > 1.4) break;
  }
  return Math.max(0, Math.min(1, k));
}

// ——— shading ———

/** The arena's cool light from above, a little in front; its rim from behind on the right. */
const FILL = norm([0.3, -0.5, 0.8]);
const RIM = norm([0.7, 0.7, 0.3]);

/** What gloss mirrors along r: the dark arena (blue-black), the lights high up as a cool band, the lamp as a hot glare,
 *  the ice below dark. */
function env(r: V3, p: V3): RGB {
  let c: RGB = lerp3(hx('#04060e'), hx('#16203a'), smooth(-0.1, 0.5, r[2]));
  c = add3(c, hx('#4a6aa8'), 0.6 * smooth(0.55, 0.9, r[2]));
  const [ld] = lampAt(p);
  c = add3(c, hx('#ffb060'), 1.2 * smooth(0.75, 0.97, dot(r, ld)));
  c = add3(c, hx('#fff0d0'), 2.5 * smooth(0.975, 0.995, dot(r, ld)));
  return c;
}

/** A surface lit by the lamp (its warm key, shadowed), the arena's cool fill and rim, a mirror and the lamp's glint. */
function shadeLit(p: V3, n: V3, d: V3, alb: RGB, gloss: number, shadow = 1): RGB {
  const [ld, li] = lampAt(p);
  const nl = dot(n, ld);
  const nv = Math.max(0, -dot(n, d));
  const lit = smooth(-0.15, 1, nl) * li * shadow;
  const fill = smooth(-0.6, 1, dot(n, FILL));
  let c: RGB = [
    alb[0] * (0.08 + 0.34 * fill + lit * (LAMP_COL[0] / 255)),
    alb[1] * (0.09 + 0.4 * fill + lit * (LAMP_COL[1] / 255)),
    alb[2] * (0.13 + 0.55 * fill + lit * (LAMP_COL[2] / 255)),
  ];
  // the lamp's warm rim on the edges turned to it, the arena's cool rim on the far ones
  c = add3(c, hx('#ffa040'), 2.3 * (1 - nv) ** 2 * smooth(-0.1, 0.5, nl) * Math.min(1, li) * shadow);
  c = add3(c, hx('#5a7ad0'), 0.7 * (1 - nv) ** 2 * smooth(0, 0.6, dot(n, RIM)));
  const r = reflect(d, n);
  c = add3(c, env(r, p), gloss * (0.05 + 0.5 * (1 - nv) ** 4));
  const h = norm([ld[0] - d[0], ld[1] - d[1], ld[2] - d[2]]);
  c = add3(c, hx('#fff2d8'), gloss * 2 * Math.min(1.5, li) * Math.max(0, dot(n, h)) ** 50 * shadow);
  return c;
}

/** The pizza stone's body: cordierite, a warm tan speckled dark, scorched in patches; a polished striking band round
 *  its middle; the running surface darker underneath. */
function shadePizzaStone(p: V3, n: V3, d: V3): RGB {
  const q: V3 = [p[0], -p[1], p[2] - PS_Z];
  const a = Math.atan2(q[1], q[0]);
  const z = q[2];
  let alb = lerp3(hx('#d0a06a'), hx('#ecc690'), fbm(a * 5, z * 6, 3));
  // scorches: baked-on browns
  const sc = fbm(a * 3 + 7, z * 3, 3);
  if (sc > 0.58) alb = lerp3(alb, hx('#6a4224'), smooth(0.58, 0.72, sc));
  // speckles
  if (fbm(a * 80, z * 60, 1) > 0.78) alb = mul3(alb, 0.6);
  // the striking band: a smoother, paler ring round its widest part, two grooves
  const band = Math.abs(z) < 0.07;
  if (band) alb = lerp3(alb, hx('#efe0c4'), 0.5);
  let nn = n;
  if (Math.abs(Math.abs(z) - 0.08) < 0.012) nn = norm(addV(n, [0, 0, z > 0 ? 1 : -1], 0.6));
  // darker low down where it sits close to the ice
  alb = mul3(alb, 0.55 + 0.45 * smooth(-SHH, 0.02, z));
  return shadeLit(p, nn, d, alb, band ? 0.7 : 0.25);
}

/** The pizza on its top: cheese browned in spots, sauce at its edge, pepperoni, a crust. */
function shadePizza(p: V3, n: V3, d: V3): RGB {
  const x = p[0];
  const y = p[1];
  const r = len2(x, y);
  let alb: RGB;
  let gl = 0.35;
  if (r > PIZ_R - 0.1) {
    const bl = fbm(Math.atan2(y, x) * 20, r * 8, 3);
    alb = lerp3(hx('#c27a38'), hx('#ebb874'), bl);
    if (bl > 0.68) alb = hx('#6a3414');
    gl = 0.15;
  } else {
    const ch = fbm(x * 6 + 1, y * 6, 3);
    alb = lerp3(hx('#f0b848'), hx('#ffdc84'), ch);
    if (fbm(x * 14, y * 14 + 2, 2) > 0.68) alb = lerp3(alb, hx('#b8641c'), 0.7);
    if (ch < 0.3 || r > PIZ_R - 0.16) alb = lerp3(hx('#b0240c'), hx('#d84418'), fbm(x * 9, y * 9, 2));
    const gx = Math.floor(x / 0.38);
    const gy = Math.floor(y / 0.38);
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const cx = (gx + i + 0.25 + 0.5 * hash(gx + i, gy + j + 5)) * 0.38;
        const cy = (gy + j + 0.25 + 0.5 * hash(gy + j + 21, gx + i)) * 0.38;
        if (len2(cx, cy) > PIZ_R - 0.26 || len2(cx, cy) < 0.14) continue;
        const dd = len2(x - cx, y - cy);
        if (dd < 0.12) {
          alb = lerp3(hx('#6a0e08'), hx('#b82414'), smooth(0.12, 0.02, dd));
          if (dd > 0.1) alb = hx('#3a0806');
          gl = 0.5;
        }
      }
    }
  }
  return shadeLit(p, n, d, alb, gl);
}

/** The thrown stone: grey granite, flecked black and white, a polished band. */
function shadeGranite(p: V3, n: V3, d: V3): RGB {
  const q = thrownLocal(p);
  const a = Math.atan2(q[1], q[0]);
  let alb = lerp3(hx('#8a8e9a'), hx('#c0c4cc'), fbm(a * 8, q[2] * 10, 3));
  // its top face paler (worn smooth), the speckle crisp black and white
  if (q[2] > SHH - 0.08) alb = lerp3(alb, hx('#d8dce4'), 0.4);
  const fl = fbm(a * 30, q[2] * 30, 1);
  if (fl > 0.7) alb = hx('#1e1e24');
  else if (fl < 0.28) alb = hx('#f0f0f4');
  const band = Math.abs(q[2]) < 0.07;
  if (band) alb = lerp3(alb, hx('#c8ccd4'), 0.4);
  const c = shadeLit(p, n, d, alb, band ? 1.1 : 0.6);
  // a little more of the lamp's warmth on its turned side (it's further from the lamp than the guard)
  const [ld, li] = lampAt(p);
  return add3(c, hx('#ffa040'), 0.9 * Math.min(1, li) * (1 - Math.max(0, -dot(n, d))) ** 1.5 * smooth(0, 0.6, dot(n, ld)));
}

/** The ice: blue-black, pebbled (a fine field of bumps catching the lamp), the house's rings and the centre line
 *  painted under it, the lamp's pool and its glare, the stones' shadows and contact. */

function shadeIce(p: V3, d: V3): RGB {
  const x = p[0];
  const y = p[1];
  // the pebble: tiny domes on a jittered grid, each tilting the normal
  const s = 16;
  const gx = Math.floor(x * s);
  const gy = Math.floor(y * s);
  const cx = (gx + 0.5 + 0.4 * (hash(gx, gy) - 0.5)) / s;
  const cy = (gy + 0.5 + 0.4 * (hash(gy + 3, gx) - 0.5)) / s;
  const dx = (x - cx) * s;
  const dy = (y - cy) * s;
  const pr = len2(dx, dy);
  const n: V3 = pr < 0.38 ? norm([dx * 0.3, dy * 0.3, 1]) : [0, 0, 1];
  // what's under the ice: the house's rings, the centre line, the pale ice
  const hr = len2(x - HOUSE[0], y - HOUSE[1]);
  let under = hx('#0c1628');
  if (hr < RING_R[0]) under = hx('#1a3a8a');
  if (hr < RING_R[1]) under = hx('#c8d4e8');
  if (hr < RING_R[2]) under = hx('#b8202a');
  if (hr < RING_R[3]) under = hx('#c8d4e8');
  if (Math.abs(x - HOUSE[0]) < 0.025 && y > 1.0) under = hx('#1a2238');
  // the far tee line through the house
  if (Math.abs(y - HOUSE[1]) < 0.025) under = hx('#1a2238');
  // scratches in the ice: fine bright lines, a few (JS's % keeps the sign, so they show only where x * 0.6 + y * 0.2 is
  // positive: the far ice and the right, none near the lamp; kept so, as reviewed)
  const scr = Math.abs((((x * 0.6 + y * 0.2) * 3) % 1) - 0.5);
  let c: RGB = mul3(under, 0.45);
  if (scr < 0.008 && hash(Math.floor((x * 0.6 + y * 0.2) * 3), Math.floor(y)) > 0.45) c = add3(c, hx('#5a6a8a'), 0.55);
  // the sweepers' scuffs: short pale arcs near us
  const sw = Math.abs(len2(x - 2.6, y + 2.2) % 0.5 - 0.25);
  if (sw < 0.012 && y < 0.2 && x > 0.8 && hash(Math.floor(len2(x - 2.6, y + 2.2) * 2), Math.floor(Math.atan2(y + 2.2, x - 2.6) * 6)) > 0.5) c = add3(c, hx('#4a5a7a'), 0.6);
  // the lamp: its pool, shadowed by the stones
  const [ld, li] = lampAt(p);
  // the stones' shadows fall away from the lamp, so only the ice short of the house and right of the lamp needs one
  const sh = p[1] < SHADOW_Y1 && p[0] > SHADOW_X0 ? lampShadow(p) : 1;
  const pool = li * Math.max(0, ld[2]) * 3 * sh;
  c = add3(c, mul3(under, 0.3 * pool), 1);
  c = add3(c, hx('#e07a28'), 0.16 * Math.min(pool, 3.5));
  // the glare: the lamp mirrored in the pebble, an amber streak towards us, a thin hot core
  const r = reflect(d, n);
  const g = dot(r, ld);
  c = add3(c, hx('#ff9a38'), 0.5 * smooth(0.9, 0.995, g) * sh);
  c = add3(c, hx('#ffd8a0'), 0.6 * smooth(0.99, 0.9993, g) * sh);
  // the arena's lights high up in the gloss: a cool sheen, and each pebble's cool glint
  c = add3(c, hx('#2a3a62'), 0.35 * smooth(0.1, 0.3, r[2]));
  // the stands mirrored low in the ice: their sections' colours, soft, broken by the pebble
  const sec = Math.floor(Math.atan2(r[0], r[1]) * 5 + 20) % 3;
  const sc2 = sec === 1 ? hx('#5a2034') : sec === 2 ? hx('#1a4a5a') : hx('#24346a');
  c = add3(c, sc2, 0.45 * smooth(0.02, 0.12, r[2]) * smooth(0.3, 0.14, r[2]) * smooth(0.5, 2.5, Math.min(len2(x, y), 3)));
  if (pr < 0.38 && dx < -0.05 && dy > 0.05) c = add3(c, hx('#6a82b8'), 0.12);
  // the stones mirrored in the ice near them (a reflected ray marched against them), dimmed and rippled by the pebble
  const rp = len2(x, y);
  const tr = len2(x - TS[0], y - TS[1]);
  if (rp < 2.3 || tr < 2) {
    const rr: V3 = [r[0] + n[0] * 0.15, r[1] + n[1] * 0.15, r[2]];
    const t = march(sdf, [x, y, 0.002], norm(rr), 0.01, 3, 0.003, 50);
    if (t > 0) {
      const q = addV([x, y, 0.002], norm(rr), t);
      const id = partAt(q);
      const qn = normalAt(sdf, q, 0.003);
      const m = shadePart(id, q, qn, norm(rr));
      c = lerp3(c, mul3(m, 0.55), 0.6 * smooth(2.4, 0.9, Math.min(rp, tr + 0.4)));
    }
  }
  // contact: dark right under each stone; the thrown stone's soft shadow under it as it lifts
  c = mul3(c, 0.25 + 0.75 * smooth(SR - 0.15, SR + 0.12, rp));
  c = mul3(c, 0.3 + 0.7 * smooth(SR * TSK - 0.3, SR * TSK + 0.35, tr));
  return c;
}

function shadePart(id: number, p: V3, n: V3, d: V3): RGB {
  if (id === 1) return shadePizzaStone(p, n, d);
  if (id === 2) return shadePizza(p, n, d);
  if (id === 3) return shadeLit(p, n, d, hx('#d8201c'), 1.2);
  if (id === 4) return shadeGranite(p, n, d);
  return shadeLit(p, n, d, hx('#1a5ad8'), 1.2);
}

function inkW(a: number, b: number): number {
  if (!a || !b) return a === 9 || b === 9 ? 1.2 : 3.4;
  if (a === 9 || b === 9) return 2.6;
  if ((a === 1 && b === 2) || (a === 2 && b === 1)) return 2;
  return 2.6;
}

/** Part ids: 1 the pizza stone's body, 2 the pizza on it, 3 its handle, 4 the thrown stone's body, 5 its handle,
 *  9 the ice. */
function partAt(p: V3): number {
  const q: V3 = [p[0], -p[1], p[2] - PS_Z];
  const tq = thrownLocal(p);
  let m = stoneBody(q);
  let id = 1;
  const t = (dd: number, i: number): void => {
    if (dd < m) {
      m = dd;
      id = i;
    }
  };
  const r = len2(q[0], q[1]);
  t(Math.min(Math.max(r - PIZ_R, Math.abs(q[2] - SHH - 0.02) - 0.03), len2(r - PIZ_R + 0.04, q[2] - SHH - 0.04) - 0.06), 2);
  t(handleD(q), 3);
  t(stoneBody(tq), 4);
  t(handleD(tq), 5);
  return id;
}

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
const RING = Array.from({ length: 16 }, (_, i) => (i / 16) * TAU);
const PS_BOX = boxOf(RING.flatMap((a) => [0, 1.1].map((z) => [1.05 * Math.cos(a), 1.05 * Math.sin(a), z] as V3)), 6);
const TS_BOX = boxOf(RING.flatMap((a) => [-0.2, 1.4].map((z) => [TS[0] + 1.15 * Math.cos(a), TS[1] + 1.15 * Math.sin(a), z] as V3)), 6);
const inBox = (b: [number, number, number, number], x: number, y: number): boolean => x > b[0] && x < b[2] && y > b[1] && y < b[3];

/** Where the ice ends at the far boards (world y). */
const ICE_FAR = 7.5;

function paintSolids(ctx: Ctx): void {
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    const d = CAM.ray(x, y);
    let tp = 1e9;
    if (d[2] < 0) {
      const t = -eye[2] / d[2];
      if (eye[1] + d[1] * t < ICE_FAR) tp = t;
    }
    wantPS = inBox(PS_BOX, x, y);
    wantTS = inBox(TS_BOX, x, y);
    if (wantPS || wantTS) {
      const t = march(sdf, eye, d, 4, Math.min(tp, 16), 0.0012, 140);
      if (t > 0) {
        const p = addV(eye, d, t);
        wantPS = wantTS = true;
        const id = partAt(p);
        return { id, c: shadePart(id, p, normalAt(sdf, p, 0.0015), d) };
      }
    }
    if (tp > 1e8) return null;
    wantPS = wantTS = true;
    return { id: 9, c: shadeIce(addV(eye, d, tp), d) };
  };
  traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 90);
}

// ——— the arena behind ———

const [LPX, LPY] = CAM.proj(LAMP);
const LAMP_FOOT = CAM.proj([LAMP[0], LAMP[1], 0]);
/** The boards' top and the ice's far edge on the card. */
const BOARD_Y = CAM.proj([0, ICE_FAR, 0.55])[1];
const ICE_Y = CAM.proj([0, ICE_FAR, 0])[1];

function arenaPx(x: number, y: number, o: Float32Array): void {
  const dl = len2(x - LPX, y - LPY);
  let c: RGB;
  if (y < BOARD_Y - 6) {
    // the stands: tiers of seats rising away, each row's seat backs a crisp band lit along its top, aisles of steps
    const rowH = 13;
    const row = Math.floor(y / rowH);
    const v = y - row * rowH;
    const aisle = Math.abs((x % 150) - 75) < 7;
    c = lerp3(hx('#0a1022'), hx('#141c34'), fbm(x * 0.03, y * 0.03, 2));
    if (!aisle) {
      // a seat: a back with a rounded top, a gap between seats; the sections' colours, a few seats tipped up
      const sx = x % 16;
      const seat = Math.floor(x / 16);
      const sec = Math.floor(x / 150);
      const up = hash(seat, row) > 0.88;
      if (v > (up ? 5 : 3) && v < 10 && sx > 2 && sx < 14) {
        const base = sec % 3 === 1 ? hx('#5a1a2a') : sec % 3 === 2 ? hx('#1a4a5a') : hx('#1a2a5a');
        c = lerp3(base, mul3(base, 1.5), fbm(x * 0.2, y * 0.2, 1) * 0.6 + 0.4 * hash(seat + 7, row));
        if (v < (up ? 6.6 : 4.6)) c = add3(c, hx('#5a72b8'), 0.55);
        if (sx < 3 || sx > 13 || v > 9) c = mul3(c, 0.6);
      }
      if (v >= 10) c = hx('#070b18');
    } else {
      // the steps: lit edges
      c = v < 2 ? hx('#3a4a6a') : hx('#0e1428');
    }
    // the rail along the front of the stands, and a handrail every few tiers
    if (Math.abs(y - (BOARD_Y - 22)) < 1.6) c = hx('#8a9ac0');
    if (row % 3 === 0 && v > 10.5 && v < 12) c = hx('#4a5a80');
    // the higher tiers further off: darker
    c = mul3(c, 0.6 + 0.4 * smooth(0, BOARD_Y, y));
    // a banner hung along the rail: a dark red band with pale lettering blocks
    if (y > BOARD_Y - 20 && y < BOARD_Y - 8 && x > 300 && x < 470) {
      c = lerp3(hx('#4a1020'), hx('#6a1a2a'), fbm(x * 0.1, y * 0.3, 1));
      if (y > BOARD_Y - 17 && y < BOARD_Y - 11 && (x - 300) % 14 < 9 && x > 312 && x < 458) c = hx('#c8a8b0');
    }
  } else if (y < BOARD_Y) {
    // the glass above the boards: dark, a cool streak
    c = lerp3(hx('#101a30'), hx('#2a3a5a'), smooth(BOARD_Y - 6, BOARD_Y, y));
  } else {
    // the boards: white-ish, a yellow kick strip, ad panels dim; under them the ice's far edge
    c = lerp3(hx('#5a6278'), hx('#8a92a8'), smooth(BOARD_Y, BOARD_Y + 4, y));
    if (y > BOARD_Y + 3) c = lerp3(hx('#3a4058'), hx('#4a526a'), fbm(x * 0.05, y * 0.2, 1));
    const panel = Math.floor(x / 90);
    if (y > BOARD_Y + 5 && y < ICE_Y - 4 && (x % 90) > 6 && (x % 90) < 84) c = lerp3(c, panel % 2 ? hx('#2a4a8a') : hx('#7a2a3a'), 0.5);
    if (y > ICE_Y - 3) c = hx('#b89a3a');
  }
  // the lamp's warmth on what's near it
  c = add3(c, hx('#ff9a40'), 0.55 * Math.exp(-dl / 70));
  c = add3(c, hx('#6a3a28'), 0.3 * Math.exp(-dl / 180));
  put(o, c);
}

/** The rink lamp on its stand at the boards: a hooded flood, its lens glowing hot, a bloom. */
function lamp(ctx: Ctx): void {
  ctx.save();
  const x = LPX;
  const y = LPY;
  // the stand: a short pole down to its foot on the ice, three splayed legs
  const fy = LAMP_FOOT[1];
  ctx.fillStyle = '#1a1e2a';
  ctx.fillRect(x - 3, y + 8, 6, fy - y - 8);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 3, y + 8, 6, fy - y - 8);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 14, fy + 3);
  ctx.lineTo(x, fy - 10);
  ctx.lineTo(x + 14, fy + 3);
  ctx.moveTo(x, fy - 10);
  ctx.lineTo(x + 2, fy + 5);
  ctx.stroke();
  ctx.strokeStyle = '#4a5068';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // the hood: a dark can, turned towards the stone, its rim lit
  ctx.translate(x, y);
  ctx.rotate(0.25);
  ctx.beginPath();
  ctx.moveTo(-16, -11);
  ctx.lineTo(6, -13);
  ctx.lineTo(6, 13);
  ctx.lineTo(-16, 11);
  ctx.closePath();
  ctx.fillStyle = '#22262e';
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.fillStyle = '#5a5248';
  ctx.fillRect(-14, -9, 3, 18);
  // the lens: hot
  ctx.beginPath();
  ctx.ellipse(7, 0, 5, 13, 0, 0, TAU);
  const g = ctx.createRadialGradient(8, 0, 1, 7, 0, 13);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.5, '#fff0c0');
  g.addColorStop(1, '#ffb050');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

// ——— the spray, the crack and the spin ———

/** Where the thrown stone struck the pizza stone (on the card). */
const HIT = CAM.proj([0.93, 0.36, 0.3]);
const [TSX, TSPY] = CAM.proj(TS);

/** Ice spray: shards flung up and out from the strike, and a trail behind the thrown stone; [dx, dy, size, turn]. */
const SHARDS: readonly (readonly [number, number, number, number])[] = [
  [12, -46, 10, 0.3],
  [30, -74, 8, 1.2],
  [48, -50, 11, 2.1],
  [14, -100, 7, 0.8],
  [54, -94, 6, 2.7],
  [-6, -76, 7, 1.9],
  [36, -122, 5, 0.5],
  [70, -118, 5, 1.4],
  [-18, -42, 7, 2.4],
  [-30, -66, 5, 0.9],
  [-10, -126, 4.5, 2.2],
  [74, -72, 6, 1.1],
  [-34, -100, 4.5, 2.6],
  [92, -46, 5, 0.6],
];

function spray(ctx: Ctx): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const [hx0, hy0] = HIT;
  // the strike's flash: a crisp white star, inked
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.2;
    const rr = i % 2 ? 7 : 17 + 5 * hash(i, 4);
    ctx.lineTo(hx0 + Math.cos(a) * rr, hy0 + Math.sin(a) * rr * 0.85);
  }
  ctx.closePath();
  ctx.fillStyle = '#f4faff';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  // the burst: crisp strokes out from the strike, beyond the flash
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI * (0.05 + 0.13 * i);
    const r0 = 24;
    const r1 = 44 + 10 * (i % 2);
    for (const [w, col] of [
      [6, INK],
      [3, '#e8f4ff'],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(hx0 + Math.cos(a) * r0, hy0 + Math.sin(a) * r0);
      ctx.lineTo(hx0 + Math.cos(a) * r1, hy0 + Math.sin(a) * r1);
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.stroke();
    }
  }
  // the shards: faceted, pale blue-white, a lit facet and an ink edge
  for (let i = 0; i < SHARDS.length; i++) {
    const [dx, dy, s, rot] = SHARDS[i];
    const x = hx0 + dx;
    const y = hy0 + dy;
    const pts: [number, number][] = [];
    for (let j = 0; j < 5; j++) {
      const a = rot + (j / 5) * TAU;
      const rr = s * (0.55 + 0.6 * hash(i + 3, j));
      pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
    }
    ctx.beginPath();
    pts.forEach(([px, py], j) => (j ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
    ctx.fillStyle = '#bcd8f4';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo(pts[1][0], pts[1][1]);
    ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
  ctx.restore();
}

/** The crack: a jagged white split in the ice from the strike, inked; and the thrown stone's skid, a pale curved
 *  scrape from the strike to its foot. */
function crack(ctx: Ctx): void {
  const [x0, y0] = CAM.proj([1.0, 0.15, 0]);
  const pts: [number, number][] = [
    [x0, y0],
    [x0 + 14, y0 + 6],
    [x0 + 22, y0 + 3],
    [x0 + 38, y0 + 11],
    [x0 + 50, y0 + 8],
    [x0 + 64, y0 + 16],
  ];
  const branch: [number, number][] = [
    [x0 + 22, y0 + 3],
    [x0 + 30, y0 - 4],
    [x0 + 44, y0 - 3],
  ];
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // the thrown stone's skid: a pale curved scrape on the ice from the strike to its foot
  const [ax, ay] = CAM.proj([1.0, 0.6, 0]);
  const [bx, by] = CAM.proj([TS[0] - 0.3, TS[1] - 0.6, 0]);
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo((ax + bx) / 2 + 30, (ay + by) / 2 + 6, bx, by);
  ctx.strokeStyle = 'rgba(200,220,255,0.35)';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(235,245,255,0.7)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  for (const path of [pts, branch]) {
    for (const [w, col] of [
      [4.6, INK],
      [2, '#e8f4ff'],
    ] as const) {
      ctx.beginPath();
      path.forEach(([px, py], j) => (j ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The spin: crisp curved arcs round the thrown stone. */
function spin(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const [r, a0, a1] of [
    [104, -2.8, -2.0],
    [112, 0.1, 0.8],
    [98, -1.0, -0.5],
  ] as const) {
    for (const [w, col] of [
      [7.5, INK],
      [3.6, '#dfeaff'],
    ] as const) {
      ctx.beginPath();
      ctx.ellipse(TSX, TSPY - 6, r, r * 0.42, 0, a0, a1);
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.stroke();
    }
  }
  ctx.restore();
}

const L = keyLight({ x: LPX, y: LPY, col: '#ffa848', reach: 300, dark: '#040816', fill: '#1a2a5a', hot: '#fff4e0', rimCol: '#ffd8a0' });

export const PIZZASTONE_CARD: CardSceneSpec = {
  id: 'pizzastone',
  frame: 'window',
  motion: 'still',
  focus: { x: 318, y: 165, r: 120 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, arenaPx);
        L.surround(ctx, 0.4);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        paintSolids(ctx);
        lamp(ctx);
        L.bloom(ctx, 0.5, 40);
        crack(ctx);
        spin(ctx);
        spray(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.2, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.35, 0.45),
};

registerCardScene(PIZZASTONE_CARD);
