// Extra Shelf's card (Rare: a still and one idle beat; the gate's ES4, the shop shelf; painted in Rare batch 4,
// finished in Rare batch 8, 2026-12-15). The shop deals one more card, so the shop gets one more shelf: close up on the
// Trattoria's card dresser after hours, a new shelf has just shot out of a slot in its side (sawdust puffing from the
// slot, the shelf still quivering, the card's ghost behind it), a fresh beech board on a brass runner, and on it one
// more card stands up blazing Rare-blue: the one light and the biggest form. The dresser's walnut side, its corner post
// and the sleeping cards on its front shelves are lit and rimmed by it. No foot: the card is the picture. Every few
// seconds the shelf jolts out a little further and springs back, the card flares and sawdust puffs from the slot.
//
// Lit with the kit's lighting pass (keyLight): the new card is the one light, a cold blue-white; the shop falls away
// into a deep navy dark, the oven's banked embers far off a dull warm counter-light. The dresser's side and the new
// board are traced pixel by pixel in 3D (a camera, boxes, the card as an area light): their grain, bevels, varnish
// speculars and soft shadows all come from the card's light where it really falls.
//
// Far to near: the shop and the oven, the card's halo, the dresser (its front's shelves, its side and post: still);
// the new board, its runner and bracket and the card on it (a sprite that jolts along the board). Live: the flare,
// sparkles and sawdust (top).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type R, glowAt, glowFast, solid } from '../../art/scene/kit';
import { surface } from '../../art/scene/paint';
import { texture } from '../../art/scene/texture';
import { RARE_BUDGET, ambientMotes, bump, flash, rareLive, spring } from '../../art/scene/rare';
import { twinkle } from '../../art/scene/treasure';
import { pxPerUnit } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;

// ——— the camera and the world (x right, y up, z away from us; the camera at the origin looking down +z) ———

const CAM = { f: 540, cx: 280, cy: 126 };
/** The dresser's right side: its outer face's plane (x), front and back (z); its corner post's width. */
const SIDE = { x: -0.7, z0: 2.08, z1: 3.6, t: 0.06, post: 0.1 };
/** The new board: its top (y) and thickness, front and back (z), and its end (x); it runs out of the side at SIDE.x. */
const BOARD = { y: -0.52, t: 0.12, z0: 2.2, z1: 3.2, x1: 0.62 };
/** The slot it came out of: its margin round the board. */
const SLOT = 0.06;
/** The new card: its centre across, its foot's depth, its size and its lean back (its top this much further away). */
const CARD = { x: -0.04, z: 2.6, w: 0.66, h: 0.96, lean: 0.07 };

type V3 = [number, number, number];
type V2 = [number, number];
/** A point in the world on the screen. */
const pt = (x: number, y: number, z: number): V2 => [CAM.cx + (CAM.f * x) / z, CAM.cy - (CAM.f * y) / z];

/** The card's corners on the screen: top left, top right, bottom left (its face is a parallelogram near enough). */
const CARD_O = pt(CARD.x - CARD.w / 2, BOARD.y + CARD.h, CARD.z + CARD.lean);
const CARD_U = pt(CARD.x + CARD.w / 2, BOARD.y + CARD.h, CARD.z + CARD.lean);
const CARD_V = pt(CARD.x - CARD.w / 2, BOARD.y + 0.02, CARD.z);
/** The card's heart on the screen: the light. */
const CC: V2 = [(CARD_U[0] + CARD_V[0]) / 2, (CARD_O[1] + CARD_V[1]) / 2 - 6];

/** The one light: the new card, a cold Rare blue, its heart blue-white. */
const L = keyLight({ x: CC[0], y: CC[1], col: '#3f96ff', reach: 200, dark: '#04050d', fill: '#3a2440', hot: '#e6f4ff', rimCol: '#bfe0ff' });

// ——— small noise for grain ———

function hash(i: number, j: number): number {
  let n = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x: number, y: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  const d = hash(i + 1, j + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
const fbm = (x: number, y: number): number => vnoise(x, y) * 0.55 + vnoise(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + vnoise(x * 4.3 + 1, y * 4.3 + 9) * 0.15;

/** Wood's figure: `along` runs with the grain, `across` over it. 0 dark latewood … 1 pale earlywood, and fine pores. */
function grain(along: number, across: number, scale: number, seed: number): number {
  const warp = fbm(along * 0.6 + seed, across * 2 + seed) * 2.2;
  const rings = Math.sin((across * scale + warp) * TAU);
  const ring = 0.5 + 0.5 * Math.sign(rings) * Math.abs(rings) ** 0.6;
  const fibre = vnoise(along * 3 + seed, across * scale * 9) * 0.5 + vnoise(along * 0.8, across * scale * 22 + seed) * 0.5;
  const v = ring * 0.62 + fibre * 0.38;
  return v * v * (3 - 2 * v);
}

// ——— the tracer: boxes, the card as an area light ———

interface Box3 {
  id: 'side' | 'post' | 'board' | 'rail' | 'runner';
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}

const SIDE_BOX: Box3 = { id: 'side', x0: SIDE.x - SIDE.t, x1: SIDE.x, y0: -3, y1: 2, z0: SIDE.z0, z1: SIDE.z1 };
const POST_BOX: Box3 = { id: 'post', x0: SIDE.x - SIDE.post - 0.02, x1: SIDE.x + 0.025, y0: -3, y1: 2, z0: SIDE.z0 - 0.03, z1: SIDE.z0 + SIDE.post };
const BOARD_BOX: Box3 = { id: 'board', x0: SIDE.x - 0.6, x1: BOARD.x1, y0: BOARD.y - BOARD.t, y1: BOARD.y, z0: BOARD.z0, z1: BOARD.z1 };
/** The runner: a brass rail screwed to the side under the board, and the board's own rail slid out along it. */
const RAIL_BOX: Box3 = { id: 'rail', x0: SIDE.x, x1: SIDE.x + 0.36, y0: BOARD.y - BOARD.t - 0.07, y1: BOARD.y - BOARD.t - 0.004, z0: BOARD.z0 - 0.035, z1: BOARD.z0 + 0.04 };
const RUNNER_BOX: Box3 = { id: 'runner', x0: SIDE.x + 0.2, x1: BOARD.x1 - 0.12, y0: BOARD.y - BOARD.t - 0.048, y1: BOARD.y - BOARD.t, z0: BOARD.z0 - 0.02, z1: BOARD.z0 + 0.03 };

/** The slot in the side round the board (in the side's y, z). */
const inSlot = (y: number, z: number): boolean => y > BOARD.y - BOARD.t - SLOT && y < BOARD.y + SLOT && z > BOARD.z0 - SLOT && z < BOARD.z1 + SLOT;

interface Hit {
  t: number;
  b: Box3;
  /** The face: 0 −x, 1 +x, 2 −y, 3 +y, 4 −z, 5 +z. */
  f: number;
}

/** The nearest box along a ray (direction d from o), past tMin. The side's face has the slot cut in it. */
function trace(o: V3, d: V3, boxes: Box3[], tMin = 1e-4): Hit | null {
  let best: Hit | null = null;
  let hole = -1;
  for (const b of boxes) {
    let t0 = tMin;
    let t1 = 1e9;
    let f0 = -1;
    let ok = true;
    for (let a = 0; a < 3 && ok; a++) {
      const lo = a === 0 ? b.x0 : a === 1 ? b.y0 : b.z0;
      const hi = a === 0 ? b.x1 : a === 1 ? b.y1 : b.z1;
      const oa = o[a];
      const da = d[a];
      if (Math.abs(da) < 1e-9) {
        if (oa < lo || oa > hi) ok = false;
        continue;
      }
      let ta = (lo - oa) / da;
      let tb = (hi - oa) / da;
      let fa = a * 2;
      if (ta > tb) {
        [ta, tb] = [tb, ta];
        fa = a * 2 + 1;
      }
      if (ta > t0) {
        t0 = ta;
        f0 = fa;
      }
      if (tb < t1) t1 = tb;
      if (t0 > t1) ok = false;
    }
    if (!ok || f0 < 0) continue;
    if (b.id === 'side') {
      // through the slot: the ray goes on into the dresser (the board is found inside, or the dark)
      const y = o[1] + d[1] * t0;
      const z = o[2] + d[2] * t0;
      if (f0 === 1 && inSlot(y, z)) {
        hole = t0;
        continue;
      }
    }
    if (!best || t0 < best.t) best = { t: t0, b, f: f0 };
  }
  // into the slot past the board: the dark inside the dresser
  return best ?? (hole > 0 ? { t: hole, b: SIDE_BOX, f: -1 } : null);
}

/** Points over the card's face: its light comes from all of it, so its shadows are soft. */
const LIGHTS: V3[] = [];
for (let i = 0; i < 3; i++) {
  for (let j = 0; j < 3; j++) {
    const fy = 0.18 + j * 0.32;
    LIGHTS.push([CARD.x + (i - 1) * CARD.w * 0.32, BOARD.y + CARD.h * fy, CARD.z + CARD.lean * fy - 0.02]);
  }
}
const KEY_NEAR: V3 = [0.96, 0.94, 0.96];
const KEY_FAR: V3 = [0.25, 0.55, 1.0];
/** The oven's embers far off to the right and behind: a dull warm light from there. */
const EMBER_DIR: V3 = (() => {
  const l = Math.hypot(1, 0.15, 0.55);
  return [1 / l, 0.15 / l, 0.55 / l];
})();

/** The street lamp's light through the shop's front window, from in front of the dresser and a little below. */
const FRONT_DIR: V3 = (() => {
  const l = Math.hypot(0.35, -0.3, -1);
  return [0.35 / l, -0.3 / l, -1 / l];
})();

const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number): number => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** A material: its colour at the point (0…1 rgb), how glossy, its specular's tint, and any occlusion. */
interface Mat {
  c: V3;
  gloss: number;
  spec: number;
  metal: boolean;
  ao: number;
}

/** Light a point: the card's face (an area light, its back dimmer), a plum fill from the shop, the embers' warm rim. */
function shade(p: V3, n: V3, m: Mat, occluders: Box3[]): V3 {
  const vl = Math.hypot(p[0], p[1], p[2]);
  const vx = -p[0] / vl;
  const vy = -p[1] / vl;
  const vz = -p[2] / vl;
  let r = 0;
  let g = 0;
  let b = 0;
  let sr = 0;
  let sg = 0;
  let sb = 0;
  for (const q of LIGHTS) {
    let lx = q[0] - p[0];
    let ly = q[1] - p[1];
    let lz = q[2] - p[2];
    const d = Math.hypot(lx, ly, lz);
    lx /= d;
    ly /= d;
    lz /= d;
    const ndl = n[0] * lx + n[1] * ly + n[2] * lz;
    if (ndl <= 0) continue;
    // the card's face looks at us: points in front of it get its full light, those behind only its glow
    const face = 0.3 + 0.7 * sat(lz * 1.4 + 0.15);
    if (occluders.length) {
      const h = trace(p, [lx * d, ly * d, lz * d], occluders, 1e-3);
      if (h && h.t < 0.999) continue;
    }
    const att = (4.6 * face) / (1 + (d / 0.7) ** 2);
    const k = smooth(0.15, 1.2, d);
    const cr = KEY_NEAR[0] + (KEY_FAR[0] - KEY_NEAR[0]) * k;
    const cg = KEY_NEAR[1] + (KEY_FAR[1] - KEY_NEAR[1]) * k;
    const cb = KEY_NEAR[2] + (KEY_FAR[2] - KEY_NEAR[2]) * k;
    const dif = ndl * att;
    r += dif * cr;
    g += dif * cg;
    b += dif * cb;
    // the varnish's (or the brass's) highlight
    let hx = lx + vx;
    let hy = ly + vy;
    let hz = lz + vz;
    const hl = Math.hypot(hx, hy, hz);
    hx /= hl;
    hy /= hl;
    hz /= hl;
    const s = Math.max(0, n[0] * hx + n[1] * hy + n[2] * hz) ** m.gloss * att * m.spec;
    sr += s * cr;
    sg += s * cg;
    sb += s * cb;
  }
  const nL = LIGHTS.length;
  r /= nL;
  g /= nL;
  b /= nL;
  sr /= nL;
  sg /= nL;
  sb /= nL;
  // the shop's warm after-hours light from in front and below (the street lamp through the front window), dim
  const fl = Math.max(0, n[0] * FRONT_DIR[0] + n[1] * FRONT_DIR[1] + n[2] * FRONT_DIR[2]) * 0.42 * m.ao;
  r += fl * 0.95;
  g += fl * 0.62;
  b += fl * 0.42;
  // the shop's plum fill, more from above
  const amb = (0.16 + 0.08 * n[1]) * m.ao;
  // the embers' rim: grazing edges turned to the right and back
  const ndv = Math.max(0, n[0] * vx + n[1] * vy + n[2] * vz);
  const rim = Math.max(0, n[0] * EMBER_DIR[0] + n[1] * EMBER_DIR[1] + n[2] * EMBER_DIR[2]) * (1 - ndv) ** 1.5 * 0.7;
  const c = m.c;
  const tint = m.metal ? c : ([1, 1, 1] as V3);
  if (m.metal) {
    // polished metal mirrors the card's glow where it looks towards it, and the dark shop elsewhere
    const dn = 2 * (vx * n[0] + vy * n[1] + vz * n[2]);
    const rx = dn * n[0] - vx;
    const ry = dn * n[1] - vy;
    const rz = dn * n[2] - vz;
    let gx = LIGHTS[4][0] - p[0];
    let gy = LIGHTS[4][1] - p[1];
    let gz = LIGHTS[4][2] - p[2];
    const gl = Math.hypot(gx, gy, gz);
    gx /= gl;
    gy /= gl;
    gz /= gl;
    const e = Math.max(0, rx * gx + ry * gy + rz * gz) ** 6 * 1.6 + Math.max(0, ry) * 0.35;
    sr += e * 0.7;
    sg += e * 0.85;
    sb += e * 1.1;
  }
  return [
    c[0] * (r * m.ao + amb * 0.36 + rim * 1.0) + sr * tint[0],
    c[1] * (g * m.ao + amb * 0.26 + rim * 0.55) + sg * tint[1],
    c[2] * (b * m.ao + amb * 0.42 + rim * 0.22) + sb * tint[2],
  ];
}

/** Tilt a face's normal towards the edges it's near: a rounded-over bevel `bw` wide. `du0`… are the distances to the
 *  face's four edges along its two axes (ua, va: the axes' indices in xyz), signed outward directions. */
function bevel(n: V3, ua: number, va: number, du0: number, du1: number, dv0: number, dv1: number, bw: number): V3 {
  const m: V3 = [n[0], n[1], n[2]];
  const tilt = (d: number, axis: number, sign: number) => {
    if (d < bw) {
      const s = 1 - d / bw;
      m[axis] += sign * s * 1.4;
    }
  };
  tilt(du0, ua, -1);
  tilt(du1, ua, 1);
  tilt(dv0, va, -1);
  tilt(dv1, va, 1);
  const l = Math.hypot(m[0], m[1], m[2]);
  return [m[0] / l, m[1] / l, m[2] / l];
}

const hex3 = (h: string): V3 => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const WALNUT_D = hex3('#3a1a0c');
const WALNUT_L = hex3('#8a4a26');
const BEECH_D = hex3('#9a5426');
const BEECH_L = hex3('#f6cc8e');
const BRASS = hex3('#e0a84a');

/** The colour and normal where a ray met a box. */
function surfaceAt(h: Hit, p: V3): { n: V3; m: Mat } {
  const { b, f } = h;
  const axis = f >> 1;
  const n: V3 = [0, 0, 0];
  n[axis] = f & 1 ? 1 : -1;
  const lerp3 = (a: V3, c: V3, t: number): V3 => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t];
  if (b.id === 'board') {
    // fresh beech: the grain runs out along the board (x); its top and front rounded over
    const bw = 0.03;
    let nn = n;
    let g: number;
    if (f === 3) {
      nn = bevel(n, 0, 2, 99, BOARD.x1 - p[0], p[2] - BOARD.z0, BOARD.z1 - p[2], bw);
      g = grain(p[0] * 1.4, p[2] * 1.6, 3.2, 11);
    } else if (f === 4) {
      nn = bevel(n, 0, 1, 99, BOARD.x1 - p[0], p[1] - (BOARD.y - BOARD.t), BOARD.y - p[1], bw);
      g = grain(p[0] * 1.4, p[1] * 3 + 4, 3.2, 11);
    } else {
      // the end grain: rings round a heart below and behind it
      const rr = Math.hypot(p[1] - (BOARD.y - 0.5), (p[2] - BOARD.z1 - 0.3) * 0.8);
      g = 0.5 + 0.5 * Math.sin(rr * 70 + fbm(p[1] * 30, p[2] * 30) * 3);
      nn = bevel(n, 1, 2, p[1] - (BOARD.y - BOARD.t), BOARD.y - p[1], p[2] - BOARD.z0, BOARD.z1 - p[2], bw);
      g = g * 0.6 + 0.1;
    }
    let c = lerp3(BEECH_D, BEECH_L, g);
    if (f === 3) {
      // sawdust settled on the top near the slot, and the board's newer, paler wood where it was inside
      const fresh = 1 - smooth(0.0, 0.24, p[0] - SIDE.x);
      c = lerp3(c, [0.98, 0.86, 0.66], fresh * 0.25);
    }
    // the end grain darker, drinking the light
    if (f === 1) c = lerp3(c, BEECH_D, 0.45);
    // where it goes into the slot, the dark inside the dresser
    const inside = smooth(0.0, -0.14, p[0] - SIDE.x);
    return { n: nn, m: { c, gloss: 28 + g * 30, spec: f === 1 ? 0.05 : 0.38, metal: false, ao: 1 - inside * 0.92 } };
  }
  if (b.id === 'rail' || b.id === 'runner') {
    const bw = 0.012;
    const nn = f === 4 ? bevel(n, 0, 1, p[0] - b.x0, b.x1 - p[0], p[1] - b.y0, b.y1 - p[1], bw) : f === 3 ? bevel(n, 0, 2, p[0] - b.x0, b.x1 - p[0], p[2] - b.z0, b.z1 - p[2], bw) : n;
    // brushed brass, the runner's ball-bearing slots a row of dark holes
    let ao = 1;
    if (b.id === 'runner' && f === 4) {
      const ph = ((p[0] - b.x0) / 0.09) % 1;
      if (ph > 0.42 && ph < 0.58 && Math.abs(p[1] - (b.y0 + b.y1) / 2) < 0.012) ao = 0.25;
    }
    const brush = 0.85 + 0.15 * vnoise(p[0] * 40, p[1] * 900);
    const c: V3 = [BRASS[0] * brush, BRASS[1] * brush, BRASS[2] * brush];
    return { n: nn, m: { c, gloss: 40, spec: 1.3, metal: true, ao } };
  }
  if (b.id === 'post') {
    // the corner post: a square walnut pilaster, its edges rounded, a reeded flute down its front
    const bw = 0.03;
    let nn = n;
    let g: number;
    if (f === 1) {
      nn = bevel(n, 1, 2, 99, 99, p[2] - b.z0, b.z1 - p[2], bw);
      g = grain(p[1] * 0.8, p[2] * 2, 4, 3);
    } else {
      // its front: two reeds down it
      const u = (p[0] - b.x0) / (b.x1 - b.x0);
      nn = bevel(n, 0, 1, (p[0] - b.x0), b.x1 - p[0], 99, 99, bw);
      const reed = Math.sin(u * TAU * 2.5);
      nn = [nn[0] + reed * 0.35, nn[1], nn[2]];
      const l = Math.hypot(nn[0], nn[1], nn[2]);
      nn = [nn[0] / l, nn[1] / l, nn[2] / l];
      g = grain(p[1] * 0.8, p[0] * 2, 4, 5);
    }
    const c = lerp3(WALNUT_D, WALNUT_L, g * 0.9);
    return { n: nn, m: { c, gloss: 22, spec: 0.3, metal: false, ao: 1 } };
  }
  // the side: walnut, the grain running up it, a fielded panel above and below the slot with a groove round each
  let nn = n;
  let ao = 1;
  let slot = false;
  const y = p[1];
  const z = p[2];
  const g0 = grain(y * 0.7, z * 1.2, 3.6, 7);
  if (f === 1) {
    const zA = SIDE.z0 + 0.2;
    const zB = SIDE.z1 - 0.16;
    const fields: [number, number][] = [[BOARD.y + 0.2, 0.95], [-1.6, BOARD.y - BOARD.t - 0.2]];
    for (const [ya, yb] of fields) {
      if (y < ya - 0.05 || y > yb + 0.05 || z < zA - 0.05 || z > zB + 0.05) continue;
      const dEdge = Math.min(y - ya, yb - y, z - zA, zB - z);
      const gw = 0.028;
      const s = (dEdge + gw * 0.5) / (gw * 0.5);
      if (s > -1 && s < 1) {
        // the groove's two walls
        const dy = Math.abs(y - ya) < Math.abs(yb - y) ? -1 : 1;
        const dz = Math.abs(z - zA) < Math.abs(zB - z) ? -1 : 1;
        const onY = Math.min(y - ya, yb - y) < Math.min(z - zA, zB - z);
        const tilt = s * 0.9;
        nn = onY ? [1, dy * tilt, 0] : [1, 0, dz * tilt];
        const l = Math.hypot(nn[0], nn[1], nn[2]);
        nn = [nn[0] / l, nn[1] / l, nn[2] / l];
        ao = 0.55 + 0.45 * Math.abs(s);
      } else if (dEdge > 0 && dEdge < 0.06) {
        // the field's bevel rising from the groove
        const tilt = (1 - dEdge / 0.06) * 0.5;
        const onY = Math.min(y - ya, yb - y) < Math.min(z - zA, zB - z);
        const dy = Math.abs(y - ya) < Math.abs(yb - y) ? 1 : -1;
        const dz = Math.abs(z - zA) < Math.abs(zB - z) ? 1 : -1;
        nn = onY ? [1, -dy * tilt, 0] : [1, 0, -dz * tilt];
        const l = Math.hypot(nn[0], nn[1], nn[2]);
        nn = [nn[0] / l, nn[1] / l, nn[2] / l];
      }
    }
    // round the slot: its cut lip pale and splintered
    const dSlot = Math.min(Math.abs(y - (BOARD.y + SLOT)), Math.abs(y - (BOARD.y - BOARD.t - SLOT)));
    if (z > BOARD.z0 - SLOT - 0.01 && z < BOARD.z1 + SLOT + 0.01 && dSlot < 0.018 + vnoise(z * 60, 1) * 0.008) slot = true;
  }
  const c = lerp3(WALNUT_D, WALNUT_L, g0 * 0.85);
  return { n: nn, m: { c: slot ? [1.25, 1.05, 0.8] : c, gloss: 24, spec: 0.32, metal: false, ao } };
}

/** Trace `boxes` into the window's box `bx` at the ctx's resolution (supersampled), drawing what's hit; the rest stays
 *  clear. `occl` are what can shadow (the board shadows the side). `hide` are boxes that block the view but aren't
 *  drawn (the side in front of the board inside the slot). */
function render(ctx: Ctx, bx: { x: number; y: number; w: number; h: number }, boxes: Box3[], occl: Box3[], hide: Box3['id'][] = []): void {
  const k = Math.min(2, pxPerUnit(ctx));
  const nw = Math.ceil(bx.w * k);
  const nh = Math.ceil(bx.h * k);
  const [cv, cg] = makeCanvas(nw, nh);
  const img = cg.createImageData(nw, nh);
  const d = img.data;
  const ss = k >= 2 ? 2 : 3;
  const tone = (v: number): number => {
    const x = v < 0.82 ? v : 0.82 + (v - 0.82) / (1 + (v - 0.82) * 3);
    return Math.round(255 * Math.min(1, x));
  };
  for (let j = 0; j < nh; j++) {
    for (let i = 0; i < nw; i++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let cov = 0;
      for (let sj = 0; sj < ss; sj++) {
        for (let si = 0; si < ss; si++) {
          const sx = bx.x + (i + (si + 0.5) / ss) / k;
          const sy = bx.y + (j + (sj + 0.5) / ss) / k;
          const dir: V3 = [(sx - CAM.cx) / CAM.f, -(sy - CAM.cy) / CAM.f, 1];
          const h = trace([0, 0, 0], dir, boxes);
          if (!h) continue;
          if (hide.includes(h.b.id)) continue;
          if (h.f < 0) {
            r += 0.02;
            g += 0.012;
            b += 0.03;
            cov++;
            continue;
          }
          const p: V3 = [dir[0] * h.t, dir[1] * h.t, dir[2] * h.t];
          const s = surfaceAt(h, p);
          const c = shade(p, s.n, s.m, occl);
          r += c[0];
          g += c[1];
          b += c[2];
          cov++;
        }
      }
      if (!cov) continue;
      const o = (j * nw + i) * 4;
      d[o] = tone(r / cov);
      d[o + 1] = tone(g / cov);
      d[o + 2] = tone(b / cov);
      d[o + 3] = Math.round((255 * cov) / (ss * ss));
    }
  }
  cg.putImageData(img, 0, 0);
  ctx.drawImage(cv, bx.x, bx.y, nw / k, nh / k);
  cv.width = cv.height = 0;
}

// ——— the shop behind ———

function shop(ctx: Ctx, r: R): void {
  // the far wall: old plaster over stone, panelled in walnut below a dado rail
  surface(ctx, r, { x: 0, y: 0, w: W, h: H }, '#2e2840', { vary: 0.5, cells: 6, strokes: 1, warm: '#4a3240', cool: '#161a34', mottle: 0.45, seed: 41 });
  texture(ctx, 'stone', (c) => c.rect(0, 0, W, 168), { x: 0, y: 0, w: W, h: 168 }, { scale: 150, alpha: 0.4 });
  surface(ctx, r, { x: 0, y: 168, w: W, h: H - 168 }, '#3a2018', { vary: 0.4, cells: 5, strokes: 2, strokeAng: Math.PI / 2, warm: '#5a2c1a', cool: '#1a1020', seed: 43 });
  texture(ctx, 'wood', (c) => c.rect(0, 168, W, H - 168), { x: 0, y: 168, w: W, h: H - 168 }, { scale: 70, rot: Math.PI / 2, alpha: 0.45, map: 'c' });
  for (let x = 196; x < W; x += 64) {
    ctx.strokeStyle = rgba('#0a0408', 0.6);
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 6, 180, 52, 120);
    ctx.strokeStyle = rgba('#8ab0ff', 0.12);
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 8, 182, 48, 116);
  }
  L.lit(ctx, { x: 0, y: 160, w: W, h: 14 }, (c) => solid(c, (p) => p.rect(-4, 162, W + 8, 9), { x: -4, y: 162, w: W + 8, h: 9 }, 'wood', '#6a3a22', { line: 1.4, ink: '#0a0408', depth: 0.5 }), { rim: 0.8, rimW: 2 });
  // the menu board on the far wall, chalk on slate in a walnut frame
  const mx = 406;
  const my = 34;
  L.lit(ctx, { x: mx - 8, y: my - 8, w: 140, h: 90 }, (c) => {
    solid(c, (p) => p.rect(mx - 6, my - 6, 132, 84), { x: mx - 6, y: my - 6, w: 132, h: 84 }, 'wood', '#5a3420', { line: 1.6, ink: '#0a0408', depth: 0.5 });
    c.fillStyle = '#18201f';
    c.fillRect(mx, my, 120, 72);
    c.strokeStyle = rgba('#d8e0e8', 0.5);
    c.lineWidth = 1.2;
    for (const [y, w] of [[12, 70], [24, 92], [34, 60], [46, 84], [56, 52]] as const) {
      c.beginPath();
      c.moveTo(mx + 10, my + y);
      for (let x = 0; x < w; x += 4) c.lineTo(mx + 14 + x, my + y + (r() - 0.5) * 2);
      c.stroke();
    }
  }, { rim: 0.9, rimW: 2 });
  // the pizza oven at the far right: a brick dome, its mouth banked with embers (a dull warm counter-light)
  const ox = 540;
  const oy = 170;
  L.lit(ctx, { x: ox - 100, y: oy - 80, w: 130, h: 130 }, (c) => {
    solid(c, (p) => {
      p.ellipse(ox, oy, 92, 70, 0, Math.PI, TAU);
      p.lineTo(ox + 92, oy + 40);
      p.lineTo(ox - 92, oy + 40);
      p.closePath();
    }, { x: ox - 92, y: oy - 70, w: 184, h: 110 }, 'stone', '#6a3a2a', { line: 1.6, ink: '#0a0408', depth: 0.4 });
    c.strokeStyle = rgba('#120a0c', 0.5);
    c.lineWidth = 1.2;
    for (let row = 1; row < 5; row++) {
      c.beginPath();
      c.ellipse(ox, oy, 92 - row * 2, 70 - row * 13, 0, Math.PI, TAU);
      c.stroke();
    }
    c.fillStyle = '#0a0406';
    c.beginPath();
    c.ellipse(ox - 20, oy + 12, 34, 26, 0, Math.PI, TAU);
    c.lineTo(ox + 14, oy + 40);
    c.lineTo(ox - 54, oy + 40);
    c.closePath();
    c.fill();
  }, { rim: 0.9, rimW: 2 });
  for (let i = 0; i < 22; i++) {
    ctx.fillStyle = rgba(r() < 0.5 ? '#ff7a28' : '#ffb050', 0.55 + r() * 0.4);
    ctx.beginPath();
    ctx.arc(ox - 48 + r() * 56, oy + 30 + r() * 8, 1 + r() * 2.2, 0, TAU);
    ctx.fill();
  }
  // the counter across the back: its walnut front, its marble top catching the card on its lip, a brass till and a
  // stack of pizza boxes on it
  const cy0 = 196;
  L.lit(ctx, { x: 300, y: 140, w: 270, h: 160 }, (c) => {
    solid(c, (p) => p.rect(318, cy0 + 8, 260, 100), { x: 318, y: cy0 + 8, w: 260, h: 100 }, 'wood', '#5a2e1c', { line: 1.6, ink: '#0a0408', depth: 0.35 });
    for (let x = 330; x < 570; x += 46) {
      c.strokeStyle = rgba('#0a0408', 0.55);
      c.lineWidth = 1.4;
      c.strokeRect(x, cy0 + 20, 38, 80);
    }
    solid(c, (p) => p.rect(312, cy0, 268, 9), { x: 312, y: cy0, w: 268, h: 9 }, 'stone', '#d8ccbe', { line: 1.4, ink: '#0a0408', depth: 0.35 });
    solid(c, (p) => {
      p.moveTo(470, cy0);
      p.lineTo(474, cy0 - 30);
      p.lineTo(510, cy0 - 34);
      p.lineTo(516, cy0);
      p.closePath();
    }, { x: 470, y: cy0 - 34, w: 46, h: 34 }, 'chrome', '#c8984a', { line: 1.4, ink: '#0a0408', depth: 0.35 });
    for (let k = 0; k < 4; k++) solid(c, (p) => p.rect(366 - k * 1.5, cy0 - 8 - k * 8, 62, 8), { x: 364 - k * 1.5, y: cy0 - 8 - k * 8, w: 64, h: 8 }, 'canvas', '#e0cca8', { line: 1.2, ink: '#0a0408', depth: 0.35 });
  }, { rim: 1, rimW: 2.5 });
  L.contact(ctx, 446, cy0 + 1, 120, 4, 0.5);
}

// ——— the dresser's front: shelves of sleeping cards past its corner ———

/** A sleeping card's face (unit square), dim: a frame of its rarity, a picture window, its text. */
function sleeper(c: Ctx, frame: string, pic: string): void {
  c.fillStyle = mix(frame, '#000000', 0.25);
  c.beginPath();
  c.roundRect(0, 0, 1, 1, 0.07);
  c.fill();
  c.fillStyle = '#1c1826';
  c.beginPath();
  c.roundRect(0.08, 0.06, 0.84, 0.88, 0.05);
  c.fill();
  c.fillStyle = pic;
  c.fillRect(0.13, 0.11, 0.74, 0.42);
  c.fillStyle = mix(pic, '#ffffff', 0.35);
  c.beginPath();
  c.arc(0.5, 0.32, 0.12, 0, TAU);
  c.fill();
  c.fillStyle = '#4a4058';
  c.fillRect(0.18, 0.6, 0.64, 0.07);
  c.fillStyle = '#3a3248';
  for (const y of [0.73, 0.8, 0.87]) c.fillRect(0.2, y, 0.6, 0.035);
}

function front(ctx: Ctx): void {
  const x0 = SIDE.x - SIDE.post - 0.02;
  // the dresser's dark inside, behind its shelves
  const a = pt(x0, 1.2, SIDE.z0);
  const b = pt(x0, -1.6, SIDE.z0);
  ctx.fillStyle = '#120a0a';
  ctx.beginPath();
  ctx.moveTo(-10, -10);
  ctx.lineTo(a[0], -10);
  ctx.lineTo(b[0], H + 10);
  ctx.lineTo(-10, H + 10);
  ctx.closePath();
  ctx.fill();
  // its shelves: lit lips, the cards on them leaning on their little easels
  const shelves = [0.3, -0.5];
  const frames = ['#3a6ab0', '#7a4aa0', '#8a8a94', '#c0903a'];
  const pics = ['#3a5a8a', '#6a3a7a', '#4a5a4a', '#8a6a3a'];
  shelves.forEach((sy, si) => {
    for (let k = 0; k < 2; k++) {
      const cx = x0 - 0.1 - k * 0.34;
      const cz = SIDE.z0 + 0.34;
      const o = pt(cx - 0.26, sy + 0.4, cz + 0.05);
      const u = pt(cx, sy + 0.4, cz + 0.05);
      const v = pt(cx - 0.26, sy + 0.02, cz);
      ctx.save();
      ctx.transform(u[0] - o[0], u[1] - o[1], v[0] - o[0], v[1] - o[1], o[0], o[1]);
      sleeper(ctx, frames[(si * 2 + k) % 4], pics[(si * 2 + k) % 4]);
      ctx.restore();
      // its edge towards the new card catches the light
      ctx.strokeStyle = rgba('#9ccaff', 0.6 - k * 0.3);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(u[0], u[1] + 2);
      ctx.lineTo(u[0] + v[0] - o[0], u[1] + v[1] - o[1] - 2);
      ctx.stroke();
    }
    // the shelf's front lip
    const l0 = pt(x0 - 1.4, sy, SIDE.z0 + 0.02);
    const l1 = pt(x0, sy, SIDE.z0 + 0.02);
    const l2 = pt(x0, sy - 0.07, SIDE.z0 + 0.02);
    ctx.fillStyle = '#4a2414';
    ctx.fillRect(l0[0], l1[1], l1[0] - l0[0], l2[1] - l1[1]);
    ctx.strokeStyle = rgba('#a8c8ff', 0.55);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(l0[0], l1[1] + 0.6);
    ctx.lineTo(l1[0], l1[1] + 0.6);
    ctx.stroke();
  });
}

// ——— the new card ———

/** The card's face drawn in its own pixels (FW × FH), lit from inside: a Rare-blue foil frame with a bevel, a gold
 *  inner border, a faceted gem, a picture window (a slice on a sunburst), its name plate and its text. Kept below
 *  white everywhere, so it holds its detail inside the glow. */
const FW = 248;
const FH = 360;
function cardFace(): HTMLCanvasElement {
  const [cv, c] = makeCanvas(FW, FH);
  const R0 = 18;
  // the foil frame: a deep Rare blue, brighter towards the top left, and the holo's rainbow in streaks across it
  c.beginPath();
  c.roundRect(0, 0, FW, FH, R0);
  const fg = c.createLinearGradient(0, 0, FW, FH);
  fg.addColorStop(0, '#8cd0ff');
  fg.addColorStop(0.35, '#3e8cff');
  fg.addColorStop(0.7, '#1e58e0');
  fg.addColorStop(1, '#16348e');
  c.fillStyle = fg;
  c.fill();
  c.save();
  c.clip();
  c.globalCompositeOperation = 'screen';
  for (let i = 0; i < 7; i++) {
    const x = -FH + i * 90;
    const hg = c.createLinearGradient(x, 0, x + FH * 0.8, FH);
    hg.addColorStop(0, rgba('#ff9ae8', 0));
    hg.addColorStop(0.45, rgba(['#ff9ae8', '#9affe0', '#fff29a'][i % 3], 0.22));
    hg.addColorStop(0.55, rgba('#ffffff', 0));
    c.fillStyle = hg;
    c.fillRect(0, 0, FW, FH);
  }
  c.restore();
  // the frame's bevel: a light edge top-left, a dark one bottom-right
  c.lineWidth = 3;
  c.strokeStyle = rgba('#e8f6ff', 0.9);
  c.beginPath();
  c.roundRect(2, 2, FW - 4, FH - 4, R0 - 2);
  c.stroke();
  c.strokeStyle = rgba('#0a1a5a', 0.55);
  c.beginPath();
  c.moveTo(FW - 2, R0);
  c.lineTo(FW - 2, FH - R0);
  c.quadraticCurveTo(FW - 2, FH - 2, FW - R0, FH - 2);
  c.lineTo(R0, FH - 2);
  c.stroke();
  // the gold inner border
  const gx = 14;
  const gy = 14;
  const gg = c.createLinearGradient(0, 0, FW, FH);
  gg.addColorStop(0, '#fff4c0');
  gg.addColorStop(0.4, '#f0c050');
  gg.addColorStop(0.75, '#c88a24');
  gg.addColorStop(1, '#8a5a14');
  c.strokeStyle = '#4a2c08';
  c.lineWidth = 7;
  c.beginPath();
  c.roundRect(gx, gy, FW - gx * 2, FH - gy * 2, 12);
  c.stroke();
  c.strokeStyle = gg;
  c.lineWidth = 5;
  c.stroke();
  c.strokeStyle = rgba('#fffbe0', 0.8);
  c.lineWidth = 1.2;
  c.beginPath();
  c.roundRect(gx - 1.5, gy - 1.5, FW - gx * 2 + 3, FH - gy * 2 + 3, 13);
  c.stroke();
  // the face inside: a pale blue card stock, lit from within
  const ix = 19;
  const iy = 19;
  c.beginPath();
  c.roundRect(ix, iy, FW - ix * 2, FH - iy * 2, 9);
  const ig = c.createLinearGradient(0, iy, 0, FH - iy);
  ig.addColorStop(0, '#2a5ad0');
  ig.addColorStop(1, '#1a3aa0');
  c.fillStyle = ig;
  c.fill();
  // the picture window: a sunburst, a slice of pizza on it
  const wx = 30;
  const wy = 42;
  const ww = FW - 60;
  const wh = 158;
  c.save();
  c.beginPath();
  c.roundRect(wx, wy, ww, wh, 6);
  c.clip();
  const sb = c.createRadialGradient(wx + ww / 2, wy + wh * 0.45, 4, wx + ww / 2, wy + wh * 0.45, ww * 0.75);
  sb.addColorStop(0, '#d8f0ff');
  sb.addColorStop(0.35, '#6ab8ff');
  sb.addColorStop(1, '#1a3c9a');
  c.fillStyle = sb;
  c.fillRect(wx, wy, ww, wh);
  c.fillStyle = rgba('#ffffff', 0.16);
  for (let i = 0; i < 14; i++) {
    const a0 = (i / 14) * TAU;
    c.beginPath();
    c.moveTo(wx + ww / 2, wy + wh * 0.45);
    c.arc(wx + ww / 2, wy + wh * 0.45, ww, a0, a0 + TAU / 28);
    c.closePath();
    c.fill();
  }
  slice(c, wx + ww / 2, wy + wh * 0.5);
  // the window's inner shadow along its top and left (it's set into the card)
  const ws = c.createLinearGradient(0, wy, 0, wy + 14);
  ws.addColorStop(0, rgba('#061040', 0.55));
  ws.addColorStop(1, rgba('#061040', 0));
  c.fillStyle = ws;
  c.fillRect(wx, wy, ww, 14);
  c.restore();
  c.strokeStyle = '#f0c050';
  c.lineWidth = 3;
  c.beginPath();
  c.roundRect(wx, wy, ww, wh, 6);
  c.stroke();
  c.strokeStyle = rgba('#5a3a0a', 0.8);
  c.lineWidth = 1;
  c.beginPath();
  c.roundRect(wx + 2, wy + 2, ww - 4, wh - 4, 5);
  c.stroke();
  // the name plate: a navy bar in gold, its name in light strokes
  const ny = 214;
  c.fillStyle = '#0e1e5e';
  c.beginPath();
  c.roundRect(32, ny, FW - 64, 28, 7);
  c.fill();
  c.strokeStyle = '#e8b448';
  c.lineWidth = 2;
  c.stroke();
  c.fillStyle = '#e6f2ff';
  for (const [x, w] of [[52, 38], [96, 26], [128, 54]] as const) {
    c.beginPath();
    c.roundRect(x, ny + 10, w, 8, 4);
    c.fill();
  }
  // its text: three lines on a paler panel
  c.fillStyle = rgba('#9cc8ff', 0.28);
  c.beginPath();
  c.roundRect(32, 252, FW - 64, 76, 6);
  c.fill();
  c.fillStyle = '#0c1c58';
  for (const [y, w] of [[266, 150], [284, 132], [302, 98]] as const) {
    c.beginPath();
    c.roundRect(FW / 2 - w / 2, y, w, 7, 3.5);
    c.fill();
  }
  // the gem at the top: a faceted blue stone in a gold setting
  gem(c, FW / 2, 22);
  // corner stars
  for (const [x, y] of [[30, 30], [FW - 30, 30], [30, FH - 30], [FW - 30, FH - 30]] as const) star(c, x, y, 6, '#fff6d0');
  // the foil's sheen: one broad band across the face
  c.save();
  c.beginPath();
  c.roundRect(0, 0, FW, FH, R0);
  c.clip();
  c.globalCompositeOperation = 'screen';
  const sh = c.createLinearGradient(0, FH * 0.1, FW, FH * 0.55);
  sh.addColorStop(0.3, rgba('#ffffff', 0));
  sh.addColorStop(0.46, rgba('#cfefff', 0.32));
  sh.addColorStop(0.52, rgba('#ffe0fa', 0.22));
  sh.addColorStop(0.62, rgba('#ffffff', 0));
  c.fillStyle = sh;
  c.fillRect(0, 0, FW, FH);
  c.restore();
  // the stock and the foil, pixel by pixel: a fine emboss stipple, the foil's grain in fine diagonal lines, and the
  // card brightest at its heart (it's lit from inside), its edges a little deeper
  const im = c.getImageData(0, 0, FW, FH);
  const d = im.data;
  for (let j = 0; j < FH; j++) {
    for (let i = 0; i < FW; i++) {
      const o = (j * FW + i) * 4;
      if (!d[o + 3]) continue;
      const st = (hash(i, j) - 0.5) * 0.09 + (vnoise(i * 0.35, j * 0.35) - 0.5) * 0.08;
      const frame = i < 16 || j < 16 || i > FW - 17 || j > FH - 17;
      const foil = frame ? Math.sin((i + j) * 0.9) * 0.05 : 0;
      const ex = (i / FW - 0.5) * 2;
      const ey = (j / FH - 0.42) * 2;
      const heart = 1.08 - 0.16 * (ex * ex + ey * ey);
      const k = heart * (1 + st + foil);
      d[o] = Math.min(255, d[o] * k);
      d[o + 1] = Math.min(255, d[o + 1] * k);
      d[o + 2] = Math.min(255, d[o + 2] * k);
    }
  }
  c.putImageData(im, 0, 0);
  return cv;
}

/** A four-point star. */
function star(c: Ctx, x: number, y: number, s: number, col: string): void {
  c.fillStyle = col;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const rr = i % 2 ? s * 0.22 : s;
    const a = (i / 8) * TAU;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
  c.fill();
}

/** The gem: a cut sapphire, its table and crown facets in three blues, a glint. */
function gem(c: Ctx, x: number, y: number): void {
  const s = 20;
  c.fillStyle = '#c88a24';
  c.beginPath();
  c.moveTo(x, y - s * 0.95);
  c.lineTo(x + s * 1.1, y);
  c.lineTo(x, y + s * 0.95);
  c.lineTo(x - s * 1.1, y);
  c.closePath();
  c.fill();
  c.strokeStyle = '#4a2c08';
  c.lineWidth = 1.5;
  c.stroke();
  const f = (pts: number[][], col: string) => {
    c.fillStyle = col;
    c.beginPath();
    pts.forEach(([px, py], i) => (i ? c.lineTo(x + px * s, y + py * s) : c.moveTo(x + px * s, y + py * s)));
    c.closePath();
    c.fill();
  };
  f([[0, -0.78], [0.9, 0], [0, 0], [-0.9, 0]], '#4aa8ff');
  f([[-0.9, 0], [0, 0], [0, 0.78]], '#1a4ab8');
  f([[0.9, 0], [0, 0], [0, 0.78]], '#0e2a80');
  f([[0, -0.78], [-0.9, 0], [-0.3, -0.1]], '#9ad8ff');
  f([[-0.28, -0.3], [0.28, -0.3], [0.38, 0], [-0.38, 0]], '#c8ecff');
  star(c, x - s * 0.3, y - s * 0.38, 7, '#ffffff');
}

/** The card's picture: a slice of pizza, its crust at the top, melted cheese and three pepperoni. */
function slice(c: Ctx, x: number, y: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(-0.12);
  const s = 56;
  // its shadow on the sunburst
  c.fillStyle = rgba('#0a1a5a', 0.35);
  c.beginPath();
  c.moveTo(-s * 0.85 + 5, -s * 0.7 + 7);
  c.quadraticCurveTo(5, -s * 1.0 + 7, s * 0.85 + 5, -s * 0.7 + 7);
  c.lineTo(5, s * 1.0 + 7);
  c.closePath();
  c.fill();
  // the cheese
  const ch = c.createLinearGradient(-s, -s, s, s);
  ch.addColorStop(0, '#ffe890');
  ch.addColorStop(0.6, '#ffc040');
  ch.addColorStop(1, '#e08a20');
  c.fillStyle = ch;
  c.beginPath();
  c.moveTo(-s * 0.85, -s * 0.7);
  c.quadraticCurveTo(0, -s * 1.0, s * 0.85, -s * 0.7);
  c.lineTo(0, s * 1.0);
  c.closePath();
  c.fill();
  c.strokeStyle = '#6a3008';
  c.lineWidth = 2.4;
  c.stroke();
  // a drip off its tip
  c.fillStyle = '#ffc040';
  c.beginPath();
  c.moveTo(-6, s * 0.86);
  c.quadraticCurveTo(-2, s * 1.18, 2, s * 0.9);
  c.closePath();
  c.fill();
  // the crust
  const cr = c.createLinearGradient(0, -s * 1.05, 0, -s * 0.62);
  cr.addColorStop(0, '#f0b060');
  cr.addColorStop(1, '#a8601e');
  c.fillStyle = cr;
  c.beginPath();
  c.moveTo(-s * 0.95, -s * 0.66);
  c.quadraticCurveTo(0, -s * 1.12, s * 0.95, -s * 0.66);
  c.quadraticCurveTo(s * 0.92, -s * 0.54, s * 0.82, -s * 0.58);
  c.quadraticCurveTo(0, -s * 0.86, -s * 0.82, -s * 0.58);
  c.quadraticCurveTo(-s * 0.92, -s * 0.54, -s * 0.95, -s * 0.66);
  c.closePath();
  c.fill();
  c.strokeStyle = '#5a2a08';
  c.lineWidth = 2.2;
  c.stroke();
  c.strokeStyle = rgba('#ffe8b0', 0.8);
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(-s * 0.7, -s * 0.78);
  c.quadraticCurveTo(0, -s * 1.0, s * 0.5, -s * 0.84);
  c.stroke();
  // the pepperoni, each with a darker rim and a glint
  for (const [px, py, pr] of [[-0.3, -0.38, 0.17], [0.28, -0.42, 0.16], [0.0, 0.08, 0.15], [-0.05, 0.52, 0.1]] as const) {
    c.fillStyle = '#b8281a';
    c.beginPath();
    c.arc(px * s, py * s, pr * s, 0, TAU);
    c.fill();
    c.fillStyle = '#e04a2a';
    c.beginPath();
    c.arc(px * s - 1, py * s - 1, pr * s * 0.72, 0, TAU);
    c.fill();
    c.fillStyle = rgba('#fff0e0', 0.85);
    c.beginPath();
    c.ellipse(px * s - pr * s * 0.35, py * s - pr * s * 0.4, pr * s * 0.28, pr * s * 0.14, -0.6, 0, TAU);
    c.fill();
  }
  // basil
  for (const [px, py, a] of [[0.3, 0.05, 0.6], [-0.38, 0.02, -0.4]] as const) {
    c.fillStyle = '#3a9a3a';
    c.beginPath();
    c.ellipse(px * s, py * s, 6, 3, a, 0, TAU);
    c.fill();
  }
  c.restore();
}

/** Draw an image into the card's quad (o top left, u top right, v bottom left). */
function onCard(ctx: Ctx, img: HTMLCanvasElement, dx = 0, alpha = 1): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.transform((CARD_U[0] - CARD_O[0]) / FW, (CARD_U[1] - CARD_O[1]) / FW, (CARD_V[0] - CARD_O[0]) / FH, (CARD_V[1] - CARD_O[1]) / FH, CARD_O[0] + dx, CARD_O[1]);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}
const CARD_FAR: V2 = [CARD_U[0] + CARD_V[0] - CARD_O[0], CARD_U[1] + CARD_V[1] - CARD_O[1]];
function cardPath(ctx: Ctx, dx = 0, grow = 0): void {
  const cx = (CARD_O[0] + CARD_FAR[0]) / 2;
  const cy = (CARD_O[1] + CARD_FAR[1]) / 2;
  const g = (p: V2): V2 => {
    const ex = p[0] - cx;
    const ey = p[1] - cy;
    const l = Math.hypot(ex, ey);
    return [p[0] + (ex / l) * grow + dx, p[1] + (ey / l) * grow];
  };
  const pts = [g(CARD_O), g(CARD_U), g(CARD_FAR), g(CARD_V)];
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < 4; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

// ——— the layers ———

/** The card's halo on the shop and the dresser behind it (still: big glows stay out of the sprite). */
function halo(ctx: Ctx, r: R): void {
  L.bloom(ctx, 0.85, 110);
  glowAt(ctx, CC[0], CC[1] + 10, 150, '#2a6aff', 0.22, 1.1);
  // the light the card gives off at its edges, round where it stands
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [w, col, a] of [[9, '#3f96ff', 0.35], [4.5, '#8ac8ff', 0.6]] as const) {
    ctx.strokeStyle = rgba(col, a);
    ctx.lineWidth = w;
    cardPath(ctx, 0, 0.5);
    ctx.stroke();
  }
  ctx.restore();
  // dust hanging in its light
  for (let i = 0; i < 40; i++) {
    const a = r() * TAU;
    const d = 70 + r() * 110;
    const x = CC[0] + Math.cos(a) * d * 1.2;
    const y = CC[1] + Math.sin(a) * d * 0.8;
    const k = 1 - d / 190;
    ctx.fillStyle = rgba('#d8ecff', (0.25 + r() * 0.5) * k + 0.1);
    const z = 0.8 + r() * 1.2;
    ctx.fillRect(x, y, z, z);
  }
}

/** Sawdust hanging in the light by the slot: the board has just shot out. */
function dust(ctx: Ctx, r: R): void {
  const s = pt(SIDE.x + 0.02, BOARD.y - BOARD.t / 2, (BOARD.z0 + BOARD.z1) / 2);
  // the puff out of the slot, lit blue on its side towards the card
  for (let i = 0; i < 5; i++) glowAt(ctx, s[0] + 8 + i * 7, s[1] - 4 - i * 3, 16 + i * 4, '#c8d8f0', 0.08, 0.7);
  for (let i = 0; i < 46; i++) {
    const a = r();
    const x = s[0] + 2 + a * 46 + (r() - 0.5) * 10;
    const y = s[1] - 14 + (r() - 0.3) * 40 + a * a * 30;
    ctx.fillStyle = rgba(r() < 0.6 ? '#ffe8c8' : '#bfe0ff', 0.35 + r() * 0.5);
    const z = 0.8 + r() * 1.4;
    ctx.fillRect(x, y, z, z);
  }
}

function world(ctx: Ctx, r: R): void {
  shop(ctx, r);
  L.surround(ctx, 1);
  halo(ctx, r);
  front(ctx);
  // the dresser's side and corner post, traced: the board in its slot shadows it but is drawn by the sprite
  const sx = pt(SIDE.x - SIDE.post - 0.02, 0, SIDE.z0)[0];
  const ex = pt(SIDE.x, 0, SIDE.z1)[0];
  render(ctx, { x: Math.max(0, sx - 4), y: 0, w: ex - Math.max(0, sx - 4) + 4, h: H }, [SIDE_BOX, POST_BOX, BOARD_BOX], [BOARD_BOX]);
  // sawdust hanging by the slot
  dust(ctx, r);
}

/** The sprite: the new board, its runner and the card on it. */
function shelf(ctx: Ctx, r: R): void {
  const bb = SHELF_BOX;
  // the board and its brass runner, traced (the side hides the board's part still in the slot)
  render(ctx, bb, [SIDE_BOX, POST_BOX, BOARD_BOX, RAIL_BOX, RUNNER_BOX], [], ['side', 'post']);
  // the board's contact shadow under the card's foot, and the card's light pooled on the board round it
  const foot = pt(CARD.x, BOARD.y, CARD.z - 0.02);
  L.contact(ctx, foot[0], foot[1] + 2, (CARD_U[0] - CARD_O[0]) * 0.56, 5, 1);
  // the card mirrored in the board's varnish, broken by its grain, fading out towards us
  const face = cardFace();
  try {
    {
    const top = [pt(SIDE.x, BOARD.y, BOARD.z0), pt(BOARD.x1, BOARD.y, BOARD.z0), pt(BOARD.x1, BOARD.y, BOARD.z1), pt(SIDE.x, BOARD.y, BOARD.z1)];
    const ro = pt(CARD.x - CARD.w / 2, BOARD.y - CARD.h * 0.5, CARD.z + CARD.lean * 0.5);
    const ru = pt(CARD.x + CARD.w / 2, BOARD.y - CARD.h * 0.5, CARD.z + CARD.lean * 0.5);
    const rv = pt(CARD.x - CARD.w / 2, BOARD.y - 0.005, CARD.z);
    ctx.save();
    ctx.beginPath();
    top.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.clip();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.42;
    // the mirror image: the card's bottom half, upside down (its foot at the foot), squashed into the board's depth
    ctx.transform((ru[0] - ro[0]) / FW, (ru[1] - ro[1]) / FW, (rv[0] - ro[0]) / (FH * 0.5), (rv[1] - ro[1]) / (FH * 0.5), ro[0], ro[1]);
    ctx.drawImage(face, 0, FH * 0.5, FW, FH * 0.5, 0, 0, FW, FH * 0.5);
    ctx.restore();
  }
  // its motion: the card's ghosts behind it and speed lines off its trailing edge
  onCard(ctx, face, -26, 0.08);
  onCard(ctx, face, -14, 0.16);
  ctx.save();
  ctx.lineCap = 'round';
  for (const [fy, len, a] of [[0.2, 34, 0.75], [0.42, 50, 0.9], [0.64, 40, 0.8], [0.84, 26, 0.6]] as const) {
    const x = CARD_O[0] + (CARD_V[0] - CARD_O[0]) * fy - 30;
    const y = CARD_O[1] + (CARD_V[1] - CARD_O[1]) * fy;
    const g = ctx.createLinearGradient(x - len, y, x, y);
    g.addColorStop(0, rgba('#bfe0ff', 0));
    g.addColorStop(1, rgba('#e8f4ff', a));
    ctx.strokeStyle = g;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x - len, y);
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  ctx.restore();
  // the easel: a brass strut behind the card down to the board
  const s0 = pt(CARD.x + 0.05, BOARD.y + CARD.h * 0.55, CARD.z + CARD.lean * 0.6 + 0.01);
  const s1 = pt(CARD.x + 0.08, BOARD.y, CARD.z + 0.24);
  ctx.strokeStyle = '#1e0c02';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(s0[0], s0[1]);
  ctx.lineTo(s1[0], s1[1]);
  ctx.stroke();
  ctx.strokeStyle = '#d8a848';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  // the card: its stock's edge a sliver on its right, then its face
  ctx.fillStyle = '#9ac8ff';
  ctx.beginPath();
  ctx.moveTo(CARD_U[0], CARD_U[1]);
  ctx.lineTo(CARD_U[0] + 2.5, CARD_U[1] + 2);
  ctx.lineTo(CARD_FAR[0] + 2.5, CARD_FAR[1]);
  ctx.lineTo(CARD_FAR[0], CARD_FAR[1]);
  ctx.closePath();
  ctx.fill();
  onCard(ctx, face);
  // the white-hot rim of its frame (its glow past the edge is in the still: added light stays out of a sprite)
  ctx.strokeStyle = rgba('#f4fbff', 0.95);
  ctx.lineWidth = 1.8;
  cardPath(ctx, 0, 0.5);
  ctx.stroke();
  // the easel's lip across its foot, brass
  const lip0 = pt(CARD.x - CARD.w / 2 - 0.03, BOARD.y + 0.045, CARD.z - 0.01);
  const lip1 = pt(CARD.x + CARD.w / 2 + 0.03, BOARD.y + 0.045, CARD.z - 0.01);
  ctx.save();
  ctx.lineCap = 'round';
  for (const [w, col] of [[7, '#2a1404'], [4.6, '#c88a2a'], [2, '#ffe6a0']] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(lip0[0], lip0[1] - (w === 2 ? 1.2 : 0));
    ctx.lineTo(lip1[0], lip1[1] - (w === 2 ? 1.2 : 0));
    ctx.stroke();
  }
  ctx.restore();
  // its light on the board's top in front of it
  glowAt(ctx, foot[0], foot[1] + 8, 100, '#3f96ff', 0.3, 0.2);
  // the bracket: a brass knee screwed to the side under the rail, its brace curving up to the runner, a scroll in it
  const bz = BOARD.z0 + 0.005;
  const by = BOARD.y - BOARD.t - 0.07;
  const k0 = pt(SIDE.x + 0.012, by, bz);
  const k1 = pt(SIDE.x + 0.2, by, bz);
  const k2 = pt(SIDE.x + 0.012, by - 0.16, bz);
  const brass = (path: () => void, w: number) => {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [lw, col] of [[w + 2.6, '#1a0a02'], [w, '#9a6a1c'], [w * 0.5, '#e8b850']] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      path();
      ctx.stroke();
    }
    // its edges facing the card catch it
    ctx.save();
    ctx.translate(0.8, -0.8);
    ctx.strokeStyle = rgba('#d8ecff', 0.75);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    path();
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  };
  brass(() => {
    ctx.moveTo(k0[0], k0[1]);
    ctx.lineTo(k2[0], k2[1]);
  }, 4.5);
  brass(() => {
    ctx.moveTo(k2[0], k2[1] - 4);
    ctx.quadraticCurveTo(k0[0] + (k1[0] - k0[0]) * 0.25, k0[1] + (k2[1] - k0[1]) * 0.25, k1[0], k1[1]);
  }, 3);
  brass(() => {
    ctx.arc(k0[0] + (k1[0] - k0[0]) * 0.3, k0[1] + (k2[1] - k0[1]) * 0.45, 4.5, Math.PI * 0.3, Math.PI * 1.9);
  }, 1.6);
  for (const q of [pt(SIDE.x + 0.012, by - 0.06, bz), pt(SIDE.x + 0.012, by - 0.13, bz)]) {
    ctx.fillStyle = '#2a1404';
    ctx.beginPath();
    ctx.arc(q[0], q[1], 2.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffe8a0';
    ctx.beginPath();
    ctx.arc(q[0] - 0.4, q[1] - 0.5, 0.9, 0, TAU);
    ctx.fill();
  }
  // the slot's shadow on the board where it comes out: the dresser's dark still on its root
  const sr0 = pt(SIDE.x, BOARD.y, BOARD.z0);
  const sr1 = pt(SIDE.x + 0.16, BOARD.y, BOARD.z0);
  const sg = ctx.createLinearGradient(sr0[0], 0, sr1[0], 0);
  sg.addColorStop(0, rgba('#05030a', 0.75));
  sg.addColorStop(1, rgba('#05030a', 0));
  ctx.fillStyle = sg;
  const st = [pt(SIDE.x, BOARD.y, BOARD.z0 - 0.01), pt(SIDE.x + 0.16, BOARD.y, BOARD.z0 - 0.01), pt(SIDE.x + 0.16, BOARD.y, BOARD.z1), pt(SIDE.x, BOARD.y, BOARD.z1)];
  ctx.beginPath();
  st.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
  // sawdust kicked along the board's top behind the card, and a curl of shaving on it
  for (let i = 0; i < 40; i++) {
    const q = pt(SIDE.x + 0.04 + r() * 0.5, BOARD.y, BOARD.z0 + 0.04 + r() * 0.9);
    ctx.fillStyle = rgba(r() < 0.5 ? '#fff0d0' : '#e8c890', 0.5 + r() * 0.4);
    ctx.fillRect(q[0], q[1] - 0.5, 1.3, 1);
  }
  const sc = pt(BOARD.x1 - 0.2, BOARD.y, BOARD.z0 + 0.2);
  ctx.strokeStyle = '#f0d8a8';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let i = 0; i <= 20; i++) {
    const a = (i / 20) * TAU * 1.6;
    const rr = 1.5 + i * 0.25;
    const xx = sc[0] + Math.cos(a) * rr;
    const yy = sc[1] - 3 + Math.sin(a) * rr * 0.6;
    if (i) ctx.lineTo(xx, yy);
    else ctx.moveTo(xx, yy);
  }
  ctx.stroke();
  } finally {
    face.width = face.height = 0;
  }
}

/** The sprite's box: the board from the slot to its end, the runner, the card and its ghosts, the quiver. */
const SHELF_BOX = (() => {
  const a = pt(SIDE.x, BOARD.y + SLOT, BOARD.z1 + SLOT);
  const b = pt(SIDE.x, BOARD.y - BOARD.t - 0.42, BOARD.z0 - 0.04);
  const e = pt(BOARD.x1, BOARD.y - BOARD.t - 0.08, BOARD.z0);
  const x = Math.floor(Math.min(a[0], b[0]) - 4);
  const y = Math.floor(CARD_O[1] - 8);
  const x1 = Math.ceil(Math.max(e[0] + 6, CARD_U[0] + 12));
  const y1 = Math.min(H, Math.ceil(Math.max(b[1], e[1]) + 4));
  return { x, y, w: x1 - x, h: y1 - y };
})();

/** The direction the board comes out (screen), for the beat's jolt. */
const OUT = (() => {
  const a = pt(0, BOARD.y, BOARD.z0);
  const b = pt(1, BOARD.y, BOARD.z0);
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] as const;
})();

export const EXTRASHELF_CARD: CardSceneSpec = {
  id: 'extrashelf',
  frame: 'window',
  motion: 'idle',
  focus: { x: 286, y: 150, r: 128 },
  budget: RARE_BUDGET,
  textures: ['wood', 'stone'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    {
      id: 'shelf',
      motion: 'sprite',
      box: SHELF_BOX,
      draw: (ctx, r) => shelf(ctx, r),
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.15 }),
  shade: L.shade({ w: W, h: H }, 0.55, 0.3),
};

/** A fixed hash of (i, j) in 0…1 (the ambient never draws crand). */
const h01 = (i: number, j: number): number => {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** Whether (x, y) is on the card (moved `dx`, `dy` with the board), soft-edged over `m`: 1 on it, 0 clear. */
function onCardAt(x: number, y: number, dx: number, dy: number, m: number): number {
  // (the card's face as a parallelogram: its across and down coordinates, 0…1 on it)
  const ux = CARD_U[0] - CARD_O[0];
  const uy = CARD_U[1] - CARD_O[1];
  const vx = CARD_V[0] - CARD_O[0];
  const vy = CARD_V[1] - CARD_O[1];
  const det = ux * vy - uy * vx;
  const px = x - CARD_O[0] - dx;
  const py = y - CARD_O[1] - dy;
  const a = (px * vy - py * vx) / det;
  const b = (ux * py - uy * px) / det;
  const lu = Math.hypot(ux, uy);
  const lv = Math.hypot(vx, vy);
  return sat(Math.min(a * lu, (1 - a) * lu, b * lv, (1 - b) * lv) / m + 1);
}

/** The ambient (all loop, under the beat): sawdust still settling out of the slot onto the new board, flakes turning
 *  and glinting as they fall; dust drifting up through the card's light round it; and the card's foil catching it, a
 *  sheen sweeping across its face and its corner stars winking (riding the board as it jolts). */
function shelfAmbient(k: CardLive) {
  const sh = k.sprite('shelf');
  let dx = 0;
  let dy = 0;
  const halo = ambientMotes({
    box: { x: 184, y: 6, w: 250, h: 200 },
    n: 44,
    cross: 1,
    size: [0.7, 1.5],
    col: '#cfe6ff',
    a: 0.9,
    lit: (x, y) => sat(1 - Math.hypot((x - CC[0]) / 1.25, y - CC[1]) / 150) * (1 - onCardAt(x, y, dx, dy, 6)),
    calm: k.calm,
  });
  // the slot's mouth on the screen (a slit along the dresser's side, the board's top edge where it comes out), where the
  // sawdust comes from: each flake drifts out of it and settles on the board
  const s0 = pt(SIDE.x, BOARD.y, BOARD.z0 + 0.06);
  const s1 = pt(SIDE.x, BOARD.y, BOARD.z1 - 0.06);
  const flakes = Array.from({ length: k.calm ? 10 : 30 }, (_, i) => {
    const a = h01(i, 1);
    return {
      x0: s0[0] + (s1[0] - s0[0]) * a,
      y0: s0[1] + (s1[1] - s0[1]) * a - 3,
      drift: 10 + h01(i, 2) * 22,
      fall: 4 + h01(i, 4) * 12 + (1 - a) * 6,
      lift: 3 + h01(i, 3) * 8,
      c: 1 + Math.floor(h01(i, 5) * 2),
      ph: h01(i, 6),
      spin: 3 + Math.floor(h01(i, 7) * 4),
      warm: h01(i, 8) < 0.7,
      z: 1.3 + h01(i, 9) * 1.1,
    };
  });
  // the face's corner stars and its gem (across, down: 0…1 on the face)
  const stars: [number, number, number][] = [
    [0.08, 0.06, 0],
    [0.92, 0.06, 0.37],
    [0.08, 0.94, 0.71],
    [0.92, 0.94, 0.18],
    [0.5, 0.01, 0.55],
  ];
  const face = (u: number, v: number): [number, number] => [CARD_O[0] + dx + (CARD_U[0] - CARD_O[0]) * u + (CARD_V[0] - CARD_O[0]) * v, CARD_O[1] + dy + (CARD_U[1] - CARD_O[1]) * u + (CARD_V[1] - CARD_O[1]) * v];
  return {
    draw(ctx: Ctx, p: number) {
      dx = sh.x;
      dy = sh.y;
      halo.draw?.(ctx, p, -1);
      // the sawdust: each flake drifts out from the slot and settles towards the board, turning (its glint), born and
      // gone at nothing
      ctx.save();
      for (const f of flakes) {
        const q = (f.c * p + f.ph) % 1;
        // (puffed up a little out of the slot, then sinking onto the board)
        const x = f.x0 + f.drift * Math.sqrt(q);
        const y = f.y0 - f.lift * Math.sin(Math.PI * Math.min(1, q * 1.6)) + f.fall * q * q;
        const turn = Math.abs(Math.cos(TAU * f.spin * p + f.ph * 9));
        const a = Math.sin(Math.PI * q) ** 0.8 * (0.35 + 0.65 * turn);
        if (a < 0.02) continue;
        ctx.fillStyle = rgba(f.warm ? '#ffe2b8' : '#c8e2ff', a);
        ctx.fillRect(x - f.z / 2, y - (f.z * (0.4 + 0.6 * turn)) / 2, f.z, f.z * (0.4 + 0.6 * turn));
      }
      ctx.restore();
      // the foil's sheen: a soft band of light crossing the face once a loop, between the beats (from just after one ends
      // to just before the next starts; off the face the rest of the loop, and it wraps there)
      const s = -0.45 + 3.5 * ((p + 0.34) % 1);
      if (s > -0.45 && s < 1.85) {
        ctx.save();
        cardPath(ctx, dx);
        ctx.clip();
        ctx.transform(CARD_U[0] - CARD_O[0], CARD_U[1] - CARD_O[1], CARD_V[0] - CARD_O[0], CARD_V[1] - CARD_O[1], CARD_O[0] + dx, CARD_O[1] + dy);
        // (slanted: a band leaning back across the face)
        ctx.transform(1, 0, 0.45, 1, 0, 0);
        const g = ctx.createLinearGradient(s - 0.5 - 0.24, 0, s - 0.5 + 0.24, 0);
        g.addColorStop(0, 'rgba(200,232,255,0)');
        g.addColorStop(0.35, 'rgba(210,236,255,0.14)');
        g.addColorStop(0.5, 'rgba(240,250,255,0.32)');
        g.addColorStop(0.65, 'rgba(210,236,255,0.14)');
        g.addColorStop(1, 'rgba(200,232,255,0)');
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = g;
        ctx.fillRect(-1, 0, 3, 1);
        ctx.restore();
      }
      // the stars winking, each twice a loop
      for (const [u, v, ph] of stars) {
        const a = Math.max(0, Math.sin(TAU * (2 * p + ph))) ** 5;
        if (a < 0.02) continue;
        const [x, y] = face(u, v);
        twinkle(ctx, x, y, 5 + 4 * a, a, 0, '#e8f6ff');
      }
    },
  };
}

registerCardScene(
  EXTRASHELF_CARD,
  rareLive({
    loop: 5,
    at: 1.8,
    dur: 1.4,
    sprites: { shelf: 1 },
    ambient: shelfAmbient,
    setup(k) {
      const sh = k.sprite('shelf');
      return {
        beat(u) {
          // the board shoots out a little further along its runner and springs back, the card riding it
          const j = 17 * bump(Math.min(1, u / 0.35), 0.3) + 5 * spring(Math.max(0, (u - 0.2) / 0.8), 3, 0.1);
          sh.x = OUT[0] * j;
          sh.y = OUT[1] * j;
        },
        draw(ctx, u) {
          // the card flares and sparkles
          const f = flash(Math.max(0, u - 0.06), 0.55);
          glowFast(ctx, CC[0] + sh.x, CC[1] + sh.y, 190, '#3f96ff', 0.5 * f);
          glowFast(ctx, CC[0] + sh.x, CC[1] + sh.y, 70, '#e6f4ff', 0.35 * f);
          for (let i = 0; i < 7; i++) {
            const g = bump(Math.max(0, Math.min(1, (u - 0.08 - i * 0.06) / 0.4)), 0.35);
            if (g <= 0) continue;
            const a = (i / 7) * TAU + 0.4;
            twinkle(ctx, CC[0] + sh.x + Math.cos(a) * (80 + i * 4), CC[1] + sh.y + Math.sin(a) * (104 + i * 3), 10 + (i % 2) * 5, g, 0, '#e8f6ff');
          }
          // a puff of sawdust out of the slot
          const s = pt(SIDE.x + 0.02, BOARD.y - BOARD.t / 2, (BOARD.z0 + BOARD.z1) / 2);
          const v = Math.max(0, Math.min(1, (u - 0.04) / 0.7));
          if (v > 0 && v < 1) {
            ctx.save();
            for (let i = 0; i < 12; i++) {
              const x = s[0] + 4 + v * (18 + (i % 4) * 10) + Math.sin(i * 2.3) * 6 * v;
              const y = s[1] - 6 + Math.cos(i * 1.7) * 10 * v + v * v * (14 + i * 3);
              ctx.fillStyle = i % 3 ? '#ffe8c8' : '#bfe0ff';
              ctx.globalAlpha = 0.75 * (1 - v);
              ctx.fillRect(x, y, 2, 2);
            }
            ctx.restore();
          }
        },
      };
    },
  }),
);
