// Fridge Magnet's card (Rare: a still and one idle beat; the Rare gate's FM3, the ice house, its hero rebuilt in Rare fix
// run 4, 2026-12-22). The card keeps the pizzas fresh longer, so: inside an old ice house on a country estate, a big
// block of ice in its straw, and on it a stack of three pizzas kept fresh, their cheese, sauce and pepperoni bright
// under a fine rime of frost. Behind them the ice house's frosted brick, and in its low arched door the garden in high
// summer, hot and gold. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is cold, a pale blue daylight from the ice house's roof
// hatch, up and to the left in front, out of the picture. It lands hardest on the top pizza (the hot spot: its frost
// glittering on the crust's ridge), throws the stack's shadow across the block's frosted top, and leaves the block's
// right face and the far wall in a deep navy; the door's summer sun is the counter-light, a warm rim down the stack's
// and the block's right edges and a gold pool on the floor in front of it.
//
// Far to near: the brick wall with its arched door and the floor, per pixel; the garden in the door; then traced
// pixel by pixel with march.ts and inked: a smaller block at the left behind, the big block, the three pizzas (a
// puffed crust with browned blisters, cheese browned in patches over sauce, cupped pepperoni with charred rims, basil,
// all rimed); the icicles on the block's front edge and the straw in front. The beat (top): an icicle's drip swells,
// falls and splashes, and a puff of frost spills off the block's top over its front and rolls out along the floor.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowFast, lightPool } from '../../art/scene/kit';
import { type Sample, type V3, camera, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth, vnoise } from '../../art/scene/pixels';
import { RARE_BUDGET, type RareAmbient, ambientMotes, bump, rareLive, rise } from '../../art/scene/rare';
import { type Ctx, mix, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#050a16';
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);

// ——— the camera (world units: z up, y away from us; the big block's top middle at the origin) ———

const CAM = camera({ cx: 250, cy: 162, k: 820, pitch: 0.55, dist: 9 });
const EYE = CAM.eye;

/** The cold key (towards it: up, left and in front) and the door's sun (towards it: right and behind, low). */
const KEY: V3 = norm([-0.6, -0.28, 0.75]);
const SUN: V3 = norm([0.8, 0.45, 0.32]);
const KEY_C: RGB = [1.02, 1.12, 1.3];
const FILL_C: RGB = [0.16, 0.24, 0.46];
const SUN_C: RGB = [1.25, 0.82, 0.42];

// ——— the ice: rounded blocks ———

interface Block {
  c: V3;
  h: V3;
  r: number;
}
const BIG: Block = { c: [0, 0.2, -0.5], h: [1.6, 0.95, 0.5], r: 0.07 };
const SMALL: Block = { c: [-2.95, 1.75, -0.48], h: [0.8, 0.7, 0.52], r: 0.07 };
const FLOOR_Z = -1.0;

function boxD(p: V3, b: Block): number {
  const qx = Math.abs(p[0] - b.c[0]) - b.h[0] + b.r;
  const qy = Math.abs(p[1] - b.c[1]) - b.h[1] + b.r;
  const qz = Math.abs(p[2] - b.c[2]) - b.h[2] + b.r;
  const out = Math.sqrt(Math.max(qx, 0) ** 2 + Math.max(qy, 0) ** 2 + Math.max(qz, 0) ** 2);
  return out + Math.min(Math.max(qx, qy, qz), 0) - b.r;
}

// ——— the pizzas: three on the block, a little out of true with each other ———

interface Pizza {
  c: V3;
  R: number;
  rot: number;
  top: boolean;
}
const PIZZAS: Pizza[] = [
  { c: [0.06, 0.24, 0.0], R: 1.2, rot: 0.3, top: false },
  { c: [-0.05, 0.18, 0.155], R: 1.18, rot: 1.4, top: false },
  { c: [0.03, 0.2, 0.31], R: 1.22, rot: 2.2, top: true },
];
/** How far in from the rim the crust's ring runs, and its tube's size. */
const CR_IN = 0.15;
const CR_T = 0.1;
/** The top pizza's pepperoni (u, v, radius) and basil (u, v, length, angle), in its own frame. */
const PEP: [number, number, number][] = [
  [-0.5, 0.3, 0.2],
  [0.28, 0.5, 0.19],
  [0.02, -0.16, 0.21],
  [0.55, -0.32, 0.18],
  [-0.38, -0.55, 0.19],
  [-0.62, -0.12, 0.15],
  [0.68, 0.16, 0.15],
];
const BASIL: [number, number, number, number][] = [
  [-0.14, 0.32, 0.22, 0.6],
  [0.36, -0.04, 0.2, -0.9],
  [-0.12, -0.72, 0.18, 2.1],
  [0.5, 0.62, 0.16, 1.2],
];

/** The crust's puff round its ring: uneven, a hand-made round. */
const puff = (a: number, s: number): number => 0.018 * Math.sin(a * 5 + s) + 0.012 * Math.sin(a * 11 + 2 * s) + 0.007 * Math.sin(a * 23 + s * 3);
const rimR = (a: number, R: number, s: number): number => R * (1 + 0.014 * Math.sin(3 * a + s) + 0.01 * Math.sin(7 * a + 2 * s));

/** The local frame of pizza `pz` at p: u, v across (turned by its rot), w up from its base. */
const PL = [0, 0, 0];
function local(p: V3, pz: Pizza): void {
  const x = p[0] - pz.c[0];
  const y = p[1] - pz.c[1];
  const c = Math.cos(pz.rot);
  const s = Math.sin(pz.rot);
  PL[0] = x * c + y * s;
  PL[1] = -x * s + y * c;
  PL[2] = p[2] - pz.c[2];
}

/** The top's cheese height (blisters, a little dome). */
function cheeseH(u: number, v: number): number {
  const b = vnoise(u * 6 + 3, v * 6 - 2);
  return 0.088 + 0.012 * smooth(0.5, 0.85, b) - 0.006 * (u * u + v * v);
}

function pizzaD(p: V3, pz: Pizza, i: number): number {
  local(p, pz);
  const u = PL[0];
  const v = PL[1];
  const w = PL[2];
  const r = len2(u, v);
  // far from it: its bound
  const bound = Math.max(r - pz.R - 0.05, Math.abs(w - 0.09) - 0.16);
  if (bound > 0.08) return bound;
  const a = Math.atan2(v, u);
  const R = rimR(a, pz.R, i * 1.7);
  const ring = R - CR_IN * 0.75;
  // the base with its cheese on top
  const top = pz.top ? cheeseH(u, v) : 0.085;
  let d = Math.max(r - ring, w - top, -w);
  // the crust: a puffed ring round the edge
  const crust = len2((r - ring) / 1.25, w - 0.075) - CR_T - puff(a, i * 2.3);
  d = Math.min(d, Math.max(crust, -w));
  if (!pz.top) return d;
  // the pepperoni: thin discs cupped at their edges, standing a little proud of the cheese
  for (const [pu, pv, pr] of PEP) {
    const q = len2(u - pu, v - pv);
    if (q > pr + 0.08) continue;
    const cup = 0.035 * (q / pr) ** 2;
    d = Math.min(d, Math.max(q - pr, Math.abs(w - 0.106 - cup) - 0.013));
  }
  return d;
}

const DD = [0, 0];
/** The point being shaded (for the key's fall-off across the scene). */
const HP: V3 = [0, 0, 0];
/** The scene's distance; DD gets the nearest part: [distance, which] (1…3 a pizza, 4 the big block, 5 the small). */
function sdf(p: V3): number {
  let best = boxD(p, BIG);
  let id = 4;
  const s = boxD(p, SMALL);
  if (s < best) {
    best = s;
    id = 5;
  }
  for (let i = 0; i < PIZZAS.length; i++) {
    const d = pizzaD(p, PIZZAS[i], i);
    if (d < best) {
      best = d;
      id = i + 1;
    }
  }
  DD[0] = best;
  DD[1] = id;
  return best;
}

/** A soft shadow towards the key from p: 1 lit … 0 in shade (the pizzas' and the blocks' own). */
function shadowK(p: V3, n: V3): number {
  const o: V3 = [p[0] + n[0] * 0.012, p[1] + n[1] * 0.012, p[2] + n[2] * 0.012];
  let res = 1;
  let t = 0.02;
  for (let i = 0; i < 40 && t < 2.6; i++) {
    const h = sdf([o[0] + KEY[0] * t, o[1] + KEY[1] * t, o[2] + KEY[2] * t]);
    if (h < 0.0008) return 0;
    res = Math.min(res, (18 * h) / t);
    t += Math.max(0.01, h);
  }
  return smooth(0, 1, res);
}

/** The light on a surface: the cold key (a crisp terminator), the navy fill, the door's warm rim; and how lit (0…1). */
function light(n: V3, rd: V3, sh: number, alb: RGB, o: { crisp?: number; rimK?: number; fillK?: number } = {}): RGB {
  const l = dot(n, KEY);
  const kf = sat(1.12 - 0.28 * (HP[0] + 0.6) - 0.14 * HP[1]);
  const crisp = o.crisp ?? 0.06;
  const step = sat((l + 0.02) / crisp);
  const key = step * (0.4 + 0.6 * Math.max(0, l)) * sh * kf;
  const fill = (o.fillK ?? 1) * (0.42 + 0.3 * Math.max(0, n[2]));
  const nv = Math.max(0, -dot(n, rd));
  const rimS = Math.max(0, dot(n, SUN));
  const rim = (o.rimK ?? 1) * (1 - nv) ** 2.2 * rimS * 1.6;
  return [
    255 * (alb[0] * (KEY_C[0] * key + FILL_C[0] * fill) + SUN_C[0] * rim * (0.5 + 0.5 * alb[0])),
    255 * (alb[1] * (KEY_C[1] * key + FILL_C[1] * fill) + SUN_C[1] * rim * (0.5 + 0.5 * alb[1])),
    255 * (alb[2] * (KEY_C[2] * key + FILL_C[2] * fill) + SUN_C[2] * rim * (0.5 + 0.5 * alb[2])),
  ];
}

/** The key's glint off a glossy surface (a crisp core, a soft bloom). */
function glint(n: V3, rd: V3, sh: number, tight: number, a: number): number {
  const rf = reflect(rd, n);
  const s = Math.max(0, dot(rf, KEY));
  return sh * a * (smooth(tight, tight + (1 - tight) * 0.35, s) + 0.25 * s ** 8);
}

/** Rime: fine frost crystals on a surface (u, v its own coordinates): coverage 0…1 and a sparkle where a crystal
 *  faces the key. */
const RIME = [0, 0];
function rime(u: number, v: number, more: number): void {
  const f = fbm(u * 9 + 11, v * 9 - 4, 3);
  const cov = sat(smooth(0.62 - more * 0.25, 0.72 - more * 0.2, f));
  const cu = Math.floor(u * 90);
  const cv = Math.floor(v * 90);
  const sp = hash(cu, cv);
  RIME[0] = cov;
  RIME[1] = cov > 0.3 && sp > 0.975 - cov * 0.04 ? (sp - 0.93) * 12 : 0;
}

// ——— shading ———

function shadePizza(p: V3, rd: V3, i: number): Sample {
  const pz = PIZZAS[i];
  const n = normalAt(sdf, p, 0.0018);
  local(p, pz);
  const u = PL[0];
  const v = PL[1];
  const w = PL[2];
  const r = len2(u, v);
  const a = Math.atan2(v, u);
  const R = rimR(a, pz.R, i * 1.7);
  const ring = R - CR_IN * 0.75;
  const sh = dot(n, KEY) > -0.05 ? shadowK(p, n) : 0;
  const id0 = (i + 1) * 10;
  // the pepperoni (the top pizza only)
  if (pz.top && w > 0.088) {
    for (let k = 0; k < PEP.length; k++) {
      const [pu, pv, pr] = PEP[k];
      const q = len2(u - pu, v - pv) / pr;
      if (q > 1.01) continue;
      const fat = fbm((u - pu) * 26 + k * 3, (v - pv) * 26, 2);
      let alb: RGB = lerp3(hx('#a0241a'), hx('#c8402a'), fbm((u - pu) * 9 + k, (v - pv) * 9, 2));
      alb = lerp3(alb, hx('#e8a08a'), 0.55 * smooth(0.6, 0.72, fat));
      // the cupped rim browned and charred at its very edge
      alb = lerp3(alb, hx('#4a1208'), smooth(0.72, 0.98, q) * (0.6 + 0.4 * vnoise(a * 9 + k, q * 4)));
      alb = mul3(alb, 1 / 255);
      rime(u * 1.4, v * 1.4, 0);
      alb = lerp3(alb, [0.78, 0.86, 0.98], RIME[0] * 0.5);
      let c = light(n, rd, sh, alb, { crisp: 0.05 });
      // oil's gloss and the rime's sparkle
      c = add3(c, [255, 255, 255], glint(n, rd, sh, 0.86, 0.9));
      c = add3(c, [300, 330, 360], RIME[1] * sh * 0.9);
      return { id: id0 + 2, c };
    }
  }
  const onTop = pz.top && r < ring - 0.02 && w > 0.06;
  if (onTop) {
    // basil: a few leaves wilted flat into the cheese
    for (const [bu, bv, bl, ba] of BASIL) {
      const du = u - bu;
      const dv = v - bv;
      const lu = du * Math.cos(ba) + dv * Math.sin(ba);
      const lv = -du * Math.sin(ba) + dv * Math.cos(ba);
      const half = bl * 0.45 * Math.sqrt(sat(1 - (lu / bl) ** 2));
      if (Math.abs(lu) < bl && Math.abs(lv) < half) {
        const vein = Math.abs(lv) < 0.006 ? 0.75 : 1;
        let alb = mul3(lerp3(hx('#1e5a1c'), hx('#3c8a2a'), 0.5 + lv / (half * 2 + 1e-6)), vein / 255);
        rime(u * 1.2 + 5, v * 1.2, 0.2);
        alb = lerp3(alb, [0.75, 0.86, 0.96], RIME[0] * 0.6);
        let c = light(n, rd, sh, alb);
        c = add3(c, [255, 255, 255], glint(n, rd, sh, 0.9, 0.5));
        return { id: id0 + 3, c };
      }
    }
    // the cheese: browned in patches, blistered, the sauce showing through its gaps
    const m = fbm(u * 3.2 + 7, v * 3.2 - 1, 4);
    const bl = vnoise(u * 6 + 3, v * 6 - 2);
    const sauce = smooth(0.41, 0.35, m);
    let alb: RGB = lerp3(hx('#f6e8bc'), hx('#fff6d8'), fbm(u * 14, v * 14, 2));
    // browning: golden on the blisters' crowns, darker rings round them, a few charred spots
    alb = lerp3(alb, hx('#d89a48'), 0.8 * smooth(0.56, 0.78, bl));
    alb = lerp3(alb, hx('#8a4a1a'), 0.8 * smooth(0.84, 0.92, bl));
    alb = lerp3(alb, hx('#e4b46a'), 0.4 * smooth(0.55, 0.7, fbm(u * 8 + 2, v * 8, 2)));
    // the sauce between: red, darker in its deeps, a little oregano
    let sc = lerp3(hx('#a82a14'), hx('#d0482a'), fbm(u * 12, v * 12 + 4, 2));
    if (hash(Math.floor(u * 70) + 9, Math.floor(v * 70)) > 0.93) sc = mul3(sc, 0.5);
    alb = lerp3(alb, sc, sauce);
    // the cheese's pits: small dark holes where it bubbled
    const pit = hash(Math.floor(u * 40), Math.floor(v * 40));
    const pc = len2(((u * 40) % 1 + 1) % 1 - 0.5, ((v * 40) % 1 + 1) % 1 - 0.5);
    if (pit > 0.86 && pc < 0.22 && sauce < 0.3) alb = mul3(alb, 0.72);
    alb = mul3(alb, 1 / 255);
    // the rime: a dusting, heavier towards the crust
    rime(u, v, smooth(0.7, 1.0, r / ring) * 0.5 - 0.15);
    alb = lerp3(alb, [0.8, 0.88, 1.0], RIME[0] * 0.3);
    let c = light(n, rd, sh, alb, { crisp: 0.05 });
    c = add3(c, [240, 248, 255], glint(n, rd, sh, 0.9, 0.55) * (1 - sauce * 0.4));
    c = add3(c, [320, 340, 370], RIME[1] * sh);
    return { id: id0 + 1, c };
  }
  // the crust and the base's edge: baked bread, browned on its crown, blistered with dark spots, flour, rime on top
  const up = n[2];
  const bake = fbm(u * 5 + i * 5, v * 5 + w * 9, 3);
  let alb: RGB = lerp3(hx('#dca660'), hx('#b0642a'), smooth(0.2, 0.9, up) * 0.8 + 0.25 * bake);
  alb = lerp3(alb, hx('#f0d4a0'), smooth(0.1, -0.5, up) * 0.7);
  // leopard spots: dark char blisters on its crown
  const spot = vnoise(u * 13 + i * 7, v * 13 + w * 30);
  alb = lerp3(alb, hx('#3a1a0a'), smooth(0.74, 0.82, spot) * smooth(0.3, 0.7, up));
  alb = lerp3(alb, hx('#7a3e14'), 0.5 * smooth(0.6, 0.74, spot) * smooth(0.2, 0.6, up));
  // the cheese and sauce showing at the base's edge, under the crust (lower pizzas: seen from the side)
  if (!pz.top && w > 0.06 && up < 0.3) alb = lerp3(alb, hx('#f0d890'), 0.3);
  alb = mul3(alb, 1 / 255);
  rime(u * 0.8 + w * 2, v * 0.8 - w * 2, smooth(0.2, 0.9, up) * 0.7);
  alb = lerp3(alb, [0.82, 0.9, 1.0], RIME[0] * (0.25 + 0.4 * smooth(0, 0.8, up)));
  let c = light(n, rd, sh, alb, { crisp: 0.07 });
  c = add3(c, [330, 350, 380], RIME[1] * sh * 1.1);
  c = add3(c, [255, 255, 255], glint(n, rd, sh, 0.93, 0.25));
  return { id: id0, c };
}

/** Straight fractures in the ice's faces (its own coordinates, −1…1). */
const CRACKS: [number, number, number, number][] = [
  [-0.78, 0.7, -0.6, 0.05],
  [-0.6, 0.05, -0.72, -0.45],
  [0.42, 0.75, 0.55, 0.2],
  [0.55, 0.2, 0.8, 0.02],
  [0.12, -0.25, 0.26, -0.7],
];

/** Ice: a clear block frosted on its top, cloudy at its heart, cracked and bubbled, a glassy edge, cold blue in its
 *  shade and the door's warm light through its right side. */
function shadeIce(p: V3, rd: V3, b: Block, id: number): Sample {
  const n = normalAt(sdf, p, 0.002);
  const sh = dot(n, KEY) > -0.05 ? shadowK(p, n) : 0;
  const nv = Math.max(0, -dot(n, rd));
  const fres = (1 - nv) ** 3;
  // where on the block (its own coordinates, 0…1 across each axis)
  const lx = (p[0] - b.c[0]) / b.h[0];
  const ly = (p[1] - b.c[1]) / b.h[1];
  const lz = (p[2] - b.c[2]) / b.h[2];
  const top = smooth(0.6, 0.9, n[2]);
  const front = smooth(0.6, 0.9, -n[1]);
  const side = smooth(0.6, 0.9, Math.abs(n[0]));
  // the face's own coordinates, for its cracks and clouds
  const fu = front > 0.5 ? lx : side > 0.5 ? ly : lx;
  const fv = top > 0.5 ? ly : lz;
  // its heart: cloudy white under the face, clearer at the edges; cracks; bubbles
  const cloud = fbm(fu * 3.4 + id * 4, fv * 1.1 + 1, 4);
  const core = smooth(0.35, 0.75, cloud) * (1 - 0.6 * Math.max(Math.abs(fu), Math.abs(fv)) ** 3);
  let alb: RGB = lerp3([0.16, 0.42, 0.66], [0.62, 0.84, 0.98], core * 0.85);
  // cracks: thin white planes, a dark line beside each
  for (const [ax, ay, bx, by] of front > 0.5 ? CRACKS : []) {
    const ex = bx - ax;
    const ey = by - ay;
    const h = sat(((fu - ax) * ex + (fv - ay) * ey) / (ex * ex + ey * ey));
    const d = (fu - ax - ex * h) * ey - (fv - ay - ey * h) * ex;
    const dd = Math.abs(d) / Math.sqrt(ex * ex + ey * ey);
    const wob = 0.004 * Math.sin(h * 40 + ax * 9);
    const fade = smooth(0, 0.15, h) * smooth(1, 0.85, h) * 0.5 + 0.5;
    if (dd + wob < 0.007) alb = lerp3(alb, [0.97, 0.99, 1], 0.85 * fade);
    else if (dd < 0.03 && d > 0) alb = lerp3(alb, [0.55, 0.8, 0.98], 0.4 * (1 - dd / 0.03));
  }
  // bubbles: small bright beads in strings
  const bu = Math.floor(fu * 26);
  const bv = Math.floor(fv * 22);
  if (hash(bu + id * 31, bv) > 0.9) {
    const ox = ((fu * 26) % 1 + 1) % 1 - 0.5;
    const oy = ((fv * 22) % 1 + 1) % 1 - 0.5;
    const rr = len2(ox, oy);
    if (rr < 0.22) alb = lerp3(alb, rr < 0.1 ? [1, 1, 1] : [0.3, 0.55, 0.8], 0.7);
  }
  // the top: frosted white, its rime thicker towards the edges
  rime(lx * 1.6 + id, ly * 1.6, 0.5);
  alb = lerp3(alb, [0.86, 0.93, 1.0], top * (0.55 + 0.35 * RIME[0]));
  alb = lerp3(alb, [0.88, 0.94, 1.0], front * 0.4 * smooth(0.55, 0.95, lz) * RIME[0]);
  // deeper blue low down (the ice thick below us)
  alb = mul3(alb, 1 - 0.3 * front * smooth(0.2, -0.9, lz));
  // the stack's contact on the block's top: a dark ring under the bottom pizza's crust
  if (id === 1 && top > 0.5) {
    const pz = PIZZAS[0];
    const rr = len2(p[0] - pz.c[0], p[1] - pz.c[1]);
    alb = mul3(alb, 1 - 0.8 * smooth(pz.R + 0.34, pz.R - 0.02, rr));
  }
  // glassy streaks inside the front face: light caught on the ice's inner planes, at a slant
  if (front > 0.5) {
    const sl = fu * 0.8 + fv * 0.5;
    const band = Math.max(smooth(0.06, 0.0, Math.abs(sl + 0.35)), 0.6 * smooth(0.03, 0.0, Math.abs(sl + 0.18)), 0.5 * smooth(0.05, 0.0, Math.abs(sl - 0.55)));
    alb = lerp3(alb, [0.9, 0.97, 1], band * 0.5);
  }
  if (id === 2) alb = mul3(alb, 0.62);
  let c = light(n, rd, sh, alb, { crisp: 0.08, rimK: id === 1 ? 0.5 : 0.12, fillK: id === 1 ? 1.2 : 0.9 });
  // the block's edges: a bright bevel where two faces meet, hottest on the lit front-top edge
  const ex = smooth(0.9, 0.99, Math.abs(lx));
  const ey = smooth(0.9, 0.99, Math.abs(ly));
  const ez = smooth(0.86, 0.99, Math.abs(lz));
  const edge = Math.max(ex * ey, ey * ez, ex * ez);
  c = add3(c, [255, 255, 255], edge * (0.25 + 0.75 * sh * smooth(0, 0.8, lz)) * (id === 1 ? 1 : 0.5));
  // light inside the ice: the key carried through to the shade side, and the sun's warmth through the right face
  c = add3(c, [70, 150, 220], 0.35 * core * (1 - sh * 0.5));
  c = add3(c, [255, 160, 70], (id === 1 ? 0.9 : 0.15) * smooth(0.3, 0.9, n[0]) * (0.4 + 0.6 * core) * smooth(-1, 0.4, ly));
  // the glassy faces: the sky of the room in them, a glint at the edges, sparkle on the frosted top
  c = add3(c, [180, 220, 255], fres * 0.5);
  c = add3(c, [255, 255, 255], glint(n, rd, sh, 0.94, 1.3));
  c = add3(c, [320, 340, 380], RIME[1] * sh * top);
  return { id: 40 + id, c };
}

function sample(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const t = march(sdf, EYE, rd, 5, 15, 0.0009, 160);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  sdf(p);
  HP[0] = p[0];
  HP[1] = p[1];
  HP[2] = p[2];
  const id = DD[1];
  if (id <= 3) return shadePizza(p, rd, id - 1);
  return shadeIce(p, rd, id === 4 ? BIG : SMALL, id - 3);
}

/** Ink: the outline against the room, the lines between the pizzas and the ice, finer ones inside a pizza. */
function inkW(a: number, b: number): number {
  if (a === 0 || b === 0) return 2.4;
  const pa = Math.floor(a / 10);
  const pb = Math.floor(b / 10);
  if (pa !== pb) return pa >= 4 && pb >= 4 ? 1.4 : 1.7;
  const lo = Math.min(a % 10, b % 10);
  const hi = Math.max(a % 10, b % 10);
  if (lo === 0) return 1.3;
  if (hi === 3) return 0.6;
  return 0.9;
}

// ——— the ice house, per pixel ———

/** The door (screen units): its middle, half width, the spring of its round arch, its sill (the floor's line). */
const DOOR = { cx: 466, hw: 60, spring: 126, sill: 224 };
const REVEAL = 18;
/** How far (x, y) is inside the door's opening (negative outside), and grown by g. */
function doorIn(x: number, y: number, g = 0): number {
  const { cx, hw, spring, sill } = DOOR;
  const side = hw + g - Math.abs(x - cx);
  const bottom = sill + g - y;
  if (y < spring) return Math.min(hw + g - len2(x - cx, y - spring), bottom);
  return Math.min(side, bottom);
}

const KEY2D: [number, number] = [140, -60];
function wallPx(x: number, y: number, o: Float32Array): void {
  const FY = DOOR.sill;
  const inDoor = doorIn(x, y);
  if (inDoor > 0) return;
  // the light across the room: brightest up and left (the hatch), falling off to the right and down
  const kd = len2(x - KEY2D[0], y - KEY2D[1]);
  const lit = 0.68 / (1 + (kd / 230) ** 2);
  let c: RGB;
  const rev = doorIn(x, y, REVEAL);
  if (rev > 0 && y < FY) {
    // the reveal: the wall's thickness round the door, dressed stone, the sun hot on its inner edge
    const da = Math.atan2(y - DOOR.spring, x - DOOR.cx);
    const vs = y < DOOR.spring ? Math.floor((da + Math.PI) / 0.2) : Math.floor(y / 22) + 40;
    const t = 1 - rev / REVEAL;
    let alb = lerp3(hx('#8a90a0'), hx('#a0a4b0'), hash(vs, 3));
    alb = mul3(alb, 0.85 + 0.2 * fbm(x * 0.2, y * 0.2, 3));
    const joint = y < DOOR.spring ? Math.abs((((da + Math.PI) / 0.2) % 1) - 0.5) > 0.46 : Math.abs(((y / 22) % 1) - 0.5) > 0.45;
    if (joint) alb = mul3(alb, 0.55);
    const sun = smooth(0.25, 1, t) ** 1.5;
    c = add3(mul3(alb, 0.32), [255, 190, 110], sun * 0.75);
    c = add3(c, [40, 60, 110], (1 - t) * 0.3);
    put(o, c);
    return;
  }
  if (y < FY) {
    // brick: old reds and browns rimed with frost, each brick's top edge catching the key, its foot in shade
    const row = Math.floor(y / 19);
    const bx = x + (row % 2) * 23;
    const col = Math.floor(bx / 46);
    const fx = bx - col * 46;
    const fy = y - row * 19;
    const e = Math.min(fx, 46 - fx, fy, 19 - fy);
    const g = fbm(x * 0.15, y * 0.15, 3);
    if (e < 1.4 + 0.6 * vnoise(x * 0.3, y * 0.3)) {
      const m = mul3(hx('#4a4c56'), 0.7 + 0.5 * g);
      c = mul3(m, 0.35 + 0.5 * lit);
    } else {
      const hb = hash(col, row);
      let alb = lerp3(hx('#6e4a48'), hx('#8a5c50'), hb);
      alb = lerp3(alb, hx('#6a3a30'), 0.6 * hash(col + 7, row) * hash(col, row + 3));
      alb = mul3(alb, 0.8 + 0.35 * g);
      // spalled faces, pits
      if (vnoise(x * 0.5 + col, y * 0.5) > 0.78) alb = mul3(alb, 0.78);
      const bev = fy < 3 ? 1.35 : 19 - fy < 3 ? 0.6 : 1;
      alb = mul3(alb, bev);
      // rime: heavier low down and towards the left (nearer the ice)
      const rf = fbm(x * 0.09 + 3, y * 0.11, 4);
      const rc = smooth(0.6 - 0.25 * (y / FY), 0.75 - 0.2 * (y / FY), rf);
      alb = lerp3(alb, hx('#c4d4ec'), rc * 0.55);
      c = [alb[0] * (0.2 + 0.85 * lit) * 0.95, alb[1] * (0.22 + 0.85 * lit), alb[2] * (0.3 + 0.95 * lit) * 1.05];
      if (hash(Math.floor(x * 2), Math.floor(y * 2)) > 0.985 && rc > 0.3) c = add3(c, [200, 220, 255], 0.6 * lit + 0.2);
    }
    // the floor's cold air pooling at the foot of the wall
    c = lerp3(c, [40, 70, 120], 0.35 * smooth(FY - 50, FY, y));
    // the door's warm spill on the wall round it
    const dd = -rev;
    c = add3(c, [255, 170, 90], 0.35 * Math.exp(-dd / 26) * smooth(DOOR.spring - DOOR.hw - 20, FY, y));
    put(o, c);
    return;
  }
  // the floor: flagstones in perspective, straw on them, the door's sun in a long gold pool
  const VP: [number, number] = [260, 40];
  const depth = (y - VP[1]) / (H - VP[1]);
  const fx = VP[0] + (x - VP[0]) / depth;
  const fz = 1 / depth;
  const jx = Math.abs(((fx / 120) % 1 + 1) % 1 - 0.5);
  const jz = Math.abs(((fz * 2.4) % 1 + 1) % 1 - 0.5);
  let alb = lerp3(hx('#6a6e78'), hx('#8a8a90'), hash(Math.floor(fx / 120), Math.floor(fz * 2.4)));
  alb = mul3(alb, 0.8 + 0.35 * fbm(fx * 0.05, fz * 6, 3));
  if (jx > 0.48 || jz > 0.47) alb = mul3(alb, 0.45);
  const pool = smooth(0, 1, 1 - Math.abs(x - (DOOR.cx + (y - FY) * 0.3)) / (DOOR.hw + (y - FY) * 0.5)) * smooth(FY - 2, FY + 8, y);
  c = mul3(alb, 0.35 + 0.35 * lit);
  c = [c[0] * 0.85, c[1] * 0.95, c[2] * 1.2];
  c = add3(c, [255, 200, 120], pool * 0.6 * (0.9 - 0.4 * (y - FY) / (H - FY)));
  put(o, c);
}

/** The garden in the door: hot blue sky, trees and a clipped hedge, the lawn in stripes, a rose border, a stone urn,
 *  all washed with the sun. */
function garden(ctx: Ctx): void {
  const { cx, hw, spring, sill } = DOOR;
  const x0 = cx - hw;
  const top = spring - hw;
  const hz = spring + 22;
  pixels(ctx, { x: x0, y: top, w: hw * 2, h: sill - top }, (x, y, o) => {
    if (doorIn(x, y) <= 0) return;
    let c: RGB;
    if (y < hz - 26) {
      // the sky: deep blue up top to a hot pale haze low
      const t = sat((y - top) / (hz - top));
      c = lerp3(hx('#4a98e0'), hx('#fff4d0'), t ** 1.4);
      // a fair-weather cloud
      const cl = fbm(x * 0.05, y * 0.09, 4) * smooth(top + 50, top + 20, y);
      c = lerp3(c, hx('#ffffff'), smooth(0.55, 0.62, cl) * 0.9);
    } else {
      c = hx('#000000');
    }
    // the trees: rounded crowns behind the hedge
    const tc = fbm(x * 0.06 + 2, 4, 3);
    const tt = hz - 26 - 18 * tc - 12 * vnoise(x * 0.12, 1);
    if (y > tt && y < hz - 8) {
      const leaf = fbm(x * 0.3, y * 0.3, 3);
      c = lerp3(hx('#3e7a32'), hx('#b8dc78'), sat(leaf * 0.9 + 0.3 * smooth(tt + 12, tt, y)));
    }
    // the clipped hedge, lit gold along its top
    if (y >= hz - 8 && y < hz + 6) {
      const leaf = fbm(x * 0.4, y * 0.4, 2);
      c = lerp3(hx('#2e5e26'), hx('#78a83c'), leaf);
      if (y < hz - 5) c = lerp3(c, hx('#e8f0a0'), 0.7);
    }
    // the lawn: mown in stripes, sunlit
    if (y >= hz + 6) {
      const t = (y - hz) / (sill - hz);
      const stripe = Math.floor(((x - cx) / (0.4 + t * 1.6)) / 18) % 2 === 0;
      c = lerp3(hx('#a8d860'), hx('#78b040'), t);
      if (stripe) c = mul3(c, 0.9);
      c = mul3(c, 0.92 + 0.12 * fbm(x * 0.3, y * 0.5, 2));
      // the rose border at the left
      if (x < x0 + 34 && y < hz + 30) {
        const b = fbm(x * 0.25, y * 0.25, 2);
        c = lerp3(hx('#3a6a2a'), hx('#5a8a3a'), b);
        const f = hash(Math.floor(x / 3), Math.floor(y / 3));
        if (f > 0.82) c = [hx('#f05a7a'), hx('#ffd0dc'), hx('#c070e0'), hx('#fff4f0')][Math.floor(f * 100) % 4];
      }
    }
    // the urn on its plinth at the right
    const ux = cx + 30;
    const uy = hz + 30;
    if (Math.abs(x - ux) < 6 && y > uy - 16 && y < uy) c = lerp3(hx('#d8ccb0'), hx('#fff0d0'), sat((ux - x + 6) / 12));
    if (y > uy - 28 && y < uy - 16 && Math.abs(x - ux) < 12 - (uy - 16 - y) * -0.3) c = lerp3(hx('#c8bca0'), hx('#fff4dc'), sat((ux - x + 12) / 24));
    if (y > uy - 34 && y < uy - 27 && Math.abs(x - ux) < 11) c = hash(Math.floor(x / 3), 9) > 0.5 ? hx('#e04a6a') : hx('#4a8a3a');
    // the sun: a gold haze over all of it, blazing low
    c = lerp3(c, hx('#fff0c0'), 0.1 + 0.14 * smooth(hz - 30, sill, y));
    c = mul3(c, 0.8);
    put(o, c);
  });
}

/** An icicle hanging at (x, y): a tapering glassy cone, lit on its left, a bead at its tip. */
function icicle(ctx: Ctx, x: number, y: number, len: number, w: number): void {
  const g = ctx.createLinearGradient(x - w, 0, x + w, 0);
  g.addColorStop(0, '#f4fbff');
  g.addColorStop(0.35, '#c4e4ff');
  g.addColorStop(0.7, '#5a90c8');
  g.addColorStop(1, '#2a5488');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.quadraticCurveTo(x - w * 0.5, y + len * 0.55, x, y + len);
  ctx.quadraticCurveTo(x + w * 0.4, y + len * 0.55, x + w, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.9);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.55, y + 1.5);
  ctx.quadraticCurveTo(x - w * 0.35, y + len * 0.5, x - w * 0.05, y + len * 0.85);
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', 0.95);
  ctx.beginPath();
  ctx.arc(x - 0.3, y + len - 1.2, 0.9, 0, Math.PI * 2);
  ctx.fill();
}

/** The big block's front top edge on the card (where its icicles hang), at world x. */
const edgeAt = (wx: number): [number, number] => CAM.proj([wx, BIG.c[1] - BIG.h[1] + 0.02, BIG.c[2] + BIG.h[2] - 0.05]);
const ICICLES: [number, number, number][] = [
  [-1.25, 14, 3.2],
  [-0.95, 26, 4.2],
  [-0.78, 11, 2.6],
  [0.55, 18, 3.4],
  [0.78, 9, 2.4],
  [1.3, 15, 3],
];
/** The drip's icicle (the second) and where the drip lands on the floor. */
const DRIP = (() => {
  const [x, y] = edgeAt(ICICLES[1][0]);
  return { x, y: y + ICICLES[1][1] - 1, land: CAM.proj([ICICLES[1][0], BIG.c[1] - BIG.h[1] - 0.2, FLOOR_Z])[1] };
})();

const L = keyLight({ x: 250, y: 92, col: '#bfe2ff', reach: 300, dark: '#030816', fill: '#18305e', hot: '#f4fbff', rimCol: '#e8f6ff' });

function room(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, wallPx, 1);
  L.surround(ctx, 0.85);
  garden(ctx);
  // the door's edge: a crisp line round the opening, the sun on its sill
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  const { cx, hw, spring, sill } = DOOR;
  for (const g of [0, REVEAL]) {
    ctx.moveTo(cx - hw - g, sill);
    ctx.lineTo(cx - hw - g, spring);
    ctx.arc(cx, spring, hw + g, Math.PI, 0);
    ctx.lineTo(cx + hw + g, sill);
  }
  ctx.stroke();
  ctx.restore();
  // icicles round the arch
  for (let k = 0; k < 11; k++) {
    const a = Math.PI + ((k + 0.5) / 11) * Math.PI;
    icicle(ctx, cx + Math.cos(a) * (hw + 4), spring + Math.sin(a) * (hw + 4), 7 + ((k * 7) % 5) * 3, 2.2 + (k % 3) * 0.6);
  }
  // the blocks' shadows on the floor: the big one's thrown right and back from the key, a firm contact under each
  for (const b of [BIG, SMALL]) {
    const fl = CAM.proj([b.c[0] - b.h[0], b.c[1] - b.h[1], FLOOR_Z]);
    const fr = CAM.proj([b.c[0] + b.h[0], b.c[1] - b.h[1], FLOOR_Z]);
    const br = CAM.proj([b.c[0] + b.h[0] + 0.55, b.c[1] + b.h[1] + 0.3, FLOOR_Z]);
    const bl = CAM.proj([b.c[0] - b.h[0] + 0.55, b.c[1] + b.h[1] + 0.3, FLOOR_Z]);
    ctx.save();
    ctx.fillStyle = rgba('#020610', 0.55);
    ctx.filter = 'blur(3px)';
    ctx.beginPath();
    ctx.moveTo(fl[0], fl[1]);
    ctx.lineTo(fr[0] + 14, fr[1]);
    ctx.lineTo(br[0] + 18, br[1]);
    ctx.lineTo(bl[0], bl[1]);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    L.contact(ctx, (fl[0] + fr[0]) / 2, fl[1] + 1, (fr[0] - fl[0]) / 2 + 6, 6, 0.9);
  }
}

function solids(ctx: Ctx): void {
  traceSolid(ctx, { x: 0, y: 20, w: W, h: H - 20 }, 2, sample, inkW, hex(INK), 44);
}

/** In front: the icicles along the big block's front edge, straw on the floor, a low cold mist. */
function front(ctx: Ctx): void {
  for (const [wx, len, w] of ICICLES) {
    const [x, y] = edgeAt(wx);
    icicle(ctx, x, y - 1, len, w);
  }
  // straw: stalks in tufts round the blocks' feet and across the floor
  let s = 7;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const tufts: [number, number, number][] = [[96, 292, 26], [180, 296, 16], [330, 294, 18], [418, 286, 22], [520, 296, 14], [30, 248, 14]];
  ctx.lineCap = 'round';
  for (const [tx, ty, n] of tufts) {
    for (let k = 0; k < n; k++) {
      const x = tx + (rnd() - 0.5) * 40;
      const y = ty + (rnd() - 0.5) * 8;
      const a = -Math.PI / 2 + (rnd() - 0.5) * 2.2;
      const l = 6 + rnd() * 12;
      const x1 = x + Math.cos(a) * l;
      const y1 = y + Math.sin(a) * l * 0.6;
      ctx.strokeStyle = rgba(INK, 0.8);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      const warm = x > 380;
      ctx.strokeStyle = mix(warm ? '#e8c070' : '#b8b4a0', warm ? '#fff0b0' : '#dce4ec', rnd() * 0.6);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  }
  // the cold lying low over the floor
  for (let k = 0; k < 9; k++) glowFast(ctx, 20 + k * 62, 292 - (k % 2) * 6, 40, '#cfe6ff', 0.14);
  lightPool(ctx, 250, 112, 140, 70, '#e8f6ff', 0.12);
}

// ——— the beat: the drip and the frost puff ———

/** A billow of frost: a soft blue underside, a white crown, a crisp lit edge. */
function billow(ctx: Ctx, x: number, y: number, s: number, a: number): void {
  if (a <= 0.01) return;
  glowFast(ctx, x, y, s * 1.7, '#a8d0ff', a * 0.35);
  ctx.fillStyle = rgba('#4a78b8', a * 0.7);
  ctx.beginPath();
  ctx.ellipse(x + s * 0.12, y + s * 0.2, s, s * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rgba('#f4faff', a * 0.85);
  ctx.beginPath();
  ctx.ellipse(x - s * 0.08, y - s * 0.06, s * 0.86, s * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rgba('#ffffff', a * 0.9);
  ctx.beginPath();
  ctx.ellipse(x - s * 0.3, y - s * 0.2, s * 0.38, s * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** The puff's billows: where along the block's front edge each spills (world x), how far it rolls, its size, which
 *  way it rolls and when it sets off; drawn back to front (the late, low ones last). */
const PUFFS = Array.from({ length: 30 }, (_, i) => {
  const wx = -1.5 + (hash(i, 3)) * 3.0;
  return { wx, d: 0.5 + hash(i, 5) * 0.8, s: 12 + hash(i, 7) * 11, side: wx < 0 ? -1 : 1, t0: hash(i, 9) * 0.16 };
}).sort((p, q) => p.t0 - q.t0);

/** The frost's glints on the top pizza: points round its crust's crown and a few on its cheese (on the card), each
 *  with when the sweep of cold light reaches it (0…1, left to right). */
const GLINTS = (() => {
  const pz = PIZZAS[2];
  const out: { x: number; y: number; t: number; s: number }[] = [];
  const add = (u: number, v: number, w: number, s: number) => {
    const c = Math.cos(pz.rot);
    const sn = Math.sin(pz.rot);
    const [x, y] = CAM.proj([pz.c[0] + u * c - v * sn, pz.c[1] + u * sn + v * c, pz.c[2] + w]);
    out.push({ x, y, t: 0, s });
  };
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.3;
    const rr = pz.R - CR_IN * 0.75;
    add(Math.cos(a) * rr, Math.sin(a) * rr, 0.075 + CR_T, 0.8 + hash(i, 61) * 0.5);
  }
  for (let i = 0; i < 5; i++) add((hash(i, 62) - 0.5) * 1.3, (hash(i, 63) - 0.5) * 1.3, 0.1, 0.6);
  const x0 = Math.min(...out.map((g) => g.x));
  const x1 = Math.max(...out.map((g) => g.x));
  for (const g of out) g.t = (g.x - x0) / (x1 - x0);
  return out;
})();

/** A four-pointed glint: a white cross of tapering rays with a cool halo. */
function star(ctx: Ctx, x: number, y: number, r: number, a: number): void {
  if (a <= 0.01) return;
  glowFast(ctx, x, y, r * 1.6, '#cfe8ff', 0.5 * a);
  ctx.fillStyle = rgba('#ffffff', a);
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.16, y - r * 0.16);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x + r * 0.16, y + r * 0.16);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r * 0.16, y + r * 0.16);
  ctx.lineTo(x - r, y);
  ctx.lineTo(x - r * 0.16, y - r * 0.16);
  ctx.closePath();
  ctx.fill();
}

// ——— the ambient: what keeps moving between the drips (loops never pause) ———

const TAU = Math.PI * 2;
/** The cold mist always spilling over the big block's front edge: each wisp sets off from a point along the edge,
 *  sinks down the block's face (cold air falls) and spreads out over the floor, thinning to nothing. */
const SPILL = Array.from({ length: 16 }, (_, i) => ({ wx: -1.5 + ((i + hash(i, 201) * 0.8) / 16) * 3.0, c: 1, ph: hash(i, 202), side: hash(i, 203) < 0.5 ? -1 : 1, d: 20 + hash(i, 204) * 40, r: 20 + hash(i, 205) * 12 }));
/** The mist lying on the floor: wide flat banks drifting slowly along it (each crosses the card once a loop). */
const BANKS = Array.from({ length: 6 }, (_, i) => ({ ph: i / 6 + hash(i, 206) * 0.05, y: 272 + hash(i, 207) * 20, rx: 60 + hash(i, 208) * 40 }));
/** Frost glinting on the top pizza and along the block's lit edge: each flashes in turn, whole flashes a loop. */
const TWINKLE = (() => {
  const out: { x: number; y: number; n: number; ph: number; s: number }[] = GLINTS.map((g, i) => ({ x: g.x, y: g.y, n: 1 + (i % 2), ph: hash(i, 211), s: 0.45 * g.s }));
  for (let i = 0; i < 7; i++) {
    const [x, y] = edgeAt(-1.45 + (i + 0.5) * 0.42);
    out.push({ x: x + (hash(i, 212) - 0.5) * 10, y: y + 1, n: 1 + (i % 2), ph: hash(i, 213), s: 0.35 });
  }
  return out;
})();
/** How lit a point is by the summer sun coming in at the door: inside its opening, and its shaft laid on the floor in
 *  front of it (widening towards us). */
const sunAt = (x: number, y: number): number => {
  if (doorIn(x, y) > 0) return 0.7;
  if (y <= DOOR.sill) return 0;
  const half = DOOR.hw + (y - DOOR.sill) * 0.5;
  const off = Math.abs(x - DOOR.cx + (y - DOOR.sill) * 0.4) - half;
  return off < 0 ? Math.min(1, -off / 16) : 0;
};

/** The ambient: cold mist keeps spilling over the big block's front edge, sinking down its face and spreading over the
 *  floor, a bank of it drifting along the floor; frost glints in turn on the top pizza and the block's edge; and gold
 *  dust drifts in the summer sun at the door. The drip and the frost puff ride on top. */
function fridgeAmbient(k: CardLive): RareAmbient {
  const spill = k.calm ? SPILL.slice(0, 6) : SPILL;
  const tw = k.calm ? TWINKLE.slice(0, 8) : TWINKLE;
  const dust = ambientMotes({ box: { x: 414, y: 92, w: 140, h: 200 }, n: 44, cross: 1, size: [0.9, 1.7], col: '#ffe0a0', a: 0.9, lit: sunAt, calm: k.calm });
  return {
    draw(ctx, p) {
      dust.draw?.(ctx, p, -1);
      ctx.save();
      // the banks on the floor
      for (const b of BANKS) {
        const q = (((p + b.ph) % 1) + 1) % 1;
        const x = -80 + q * (W + 160);
        ctx.save();
        ctx.translate(x, b.y);
        ctx.scale(1, 0.22);
        glowFast(ctx, 0, 0, b.rx, '#cfe6ff', 0.24 * Math.sin(Math.PI * q));
        ctx.restore();
      }
      // the spill: over the edge, down the face, out over the floor
      for (const s of spill) {
        const q = (((p * s.c + s.ph) % 1) + 1) % 1;
        const [ex, ey] = edgeAt(s.wx);
        const drop = Math.min(1, q / 0.55);
        const roll = Math.max(0, (q - 0.55) / 0.45);
        const x = ex + s.side * (roll * s.d + q * 6);
        const y = ey + 4 + drop * drop * (DRIP.land - ey - 8) + roll * 4;
        const a = 0.3 * Math.min(1, q / 0.15) * (1 - roll) ** 1.2;
        glowFast(ctx, x, y, s.r * (0.6 + 0.5 * q + roll * 0.8), '#cfe6ff', a);
      }
      // the frost glinting
      for (const g of tw) {
        const v = Math.sin(TAU * (g.n * p + g.ph));
        const kk = v > 0 ? v ** 10 : 0;
        star(ctx, g.x, g.y, 13 * g.s * (0.5 + 0.5 * kk), kk);
      }
      ctx.restore();
    },
  };
}

export const FRIDGE_CARD: CardSceneSpec = {
  id: 'fridge',
  frame: 'window',
  motion: 'idle',
  focus: { x: 250, y: 150, r: 118 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'room', draw: (ctx) => room(ctx) },
    { id: 'solids', draw: (ctx) => solids(ctx) },
    { id: 'front', draw: (ctx) => front(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.08, cool: 0.14, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.38, 0.45),
};

registerCardScene(
  FRIDGE_CARD,
  rareLive({
    loop: 5,
    at: 2.0,
    dur: 2.4,
    ambient: fridgeAmbient,
    setup() {
      return {
        beat() {},
        draw(ctx, u) {
          // a sweep of cold light over the top pizza, left to right: its frost glints as the sweep passes
          for (const g of GLINTS) {
            const at = 0.06 + g.t * 0.5;
            const k = bump(sat((u - at) / 0.22), 0.35);
            star(ctx, g.x, g.y, 13 * g.s * (0.4 + 0.6 * k), k);
          }
          // the drip: swells on the icicle's tip, lets go, falls, splashes in a ring with a few beads thrown up
          const fall = sat((u - 0.22) / 0.1);
          if (u < 0.32) {
            const grow = rise(u, 0.2);
            const y = DRIP.y + fall * fall * (DRIP.land - DRIP.y);
            const rr = 1.2 + grow * 2.6;
            ctx.fillStyle = rgba('#e8f6ff', 0.95 * rise(u, 0.06));
            ctx.strokeStyle = rgba(INK, 0.85 * rise(u, 0.06));
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.ellipse(DRIP.x, y + rr * 0.3, rr, rr * (1.2 + fall * 0.8), 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = rgba('#ffffff', rise(u, 0.06));
            ctx.beginPath();
            ctx.arc(DRIP.x - rr * 0.35, y, rr * 0.3, 0, Math.PI * 2);
            ctx.fill();
          } else if (u < 0.7) {
            const v = (u - 0.32) / 0.38;
            const a = 1 - v;
            ctx.strokeStyle = rgba('#f0f8ff', 0.9 * a);
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.ellipse(DRIP.x, DRIP.land, 5 + v * 26, 1.6 + v * 6, 0, 0, Math.PI * 2);
            ctx.stroke();
            for (let k = 0; k < 4; k++) {
              const ang = -Math.PI / 2 + (k - 1.5) * 0.55;
              const dd = v * 22;
              ctx.fillStyle = rgba('#f4faff', a);
              ctx.beginPath();
              ctx.arc(DRIP.x + Math.cos(ang) * dd, DRIP.land + Math.sin(ang) * dd * 0.9 + v * v * 30, 1.6, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          // the frost puff: billows spill over the block's front top edge, roll down its face and out along the floor
          const bank = bump(sat((u - 0.06) / 0.9), 0.4);
          if (bank > 0) {
            // the cold air under the billows: a pale haze down the block's face and over the floor
            for (let k = 0; k < 7; k++) {
              const [ex, ey] = edgeAt(-1.4 + k * 0.47);
              glowFast(ctx, ex, ey + 40, 60, '#cfe6ff', 0.28 * bank);
            }
          }
          for (const pf of PUFFS) {
            const p = sat((u - 0.06 - pf.t0) / 0.78);
            if (p <= 0) continue;
            const a = bump(p, 0.3) * 0.95;
            const [ex, ey] = edgeAt(pf.wx);
            // over the edge and down the face (falling, as cold air does), then rolling out along the floor
            const drop = Math.min(1, p * 1.7);
            const roll = Math.max(0, p * 1.7 - 1) / 0.7;
            const x = ex + pf.side * (roll * 70 * pf.d + p * 12);
            const y = ey + 2 + drop * drop * (DRIP.land - ey - 4) - roll * 6;
            billow(ctx, x, y, pf.s * (0.7 + 0.9 * p), a);
          }
        },
      };
    },
  }),
);
