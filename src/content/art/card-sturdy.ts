// Sturdy Crust's card (Rare: a still and one idle beat; the feet budget re-gate's SC4, the rebound; painted in Rare
// batch 22, 2026-12-17). The card lets pizzas shrug off a stomp, so the pizza takes the hardest blow there is and is
// none the worse: in a village smithy at night a big pepperoni pizza lies on the anvil glowing forge-orange from its own
// heat, and the smith's sledge has just bounced back off it: the hammer's face chipped, sparks flying, the CLANG
// ringing out across the pie, which is unmarked. No foot.
//
// Lit with the kit's lighting pass (keyLight): the pizza's own heat is the one light. The pizza is painted pixel by
// pixel as a height field (the crust's ring, the melt, cupped pepperoni, basil) glowing like iron at a yellow heat in its
// middle and orange at its rim; the anvil, its horn, the stump it stands on and the sledge are ray-marched as rounded
// solids (forged iron with hammer marks, a polished face, oak with its bark) lit from the pie above and its glowing rim,
// so their tops and the sledge's face burn orange and everything else falls into the soot-black smithy. The forge's mouth
// is only a faint red smear far back on the left.
//
// Far to near: the smithy, the anvil and its stump, the pizza (still); the clang's rings and the sparks (a sprite of
// light); the sledge (a sprite that slams and rebounds). Live: the beat's flash and one ring running out (top); and all
// loop (the ambient) the pie's heat breathing, embers lifting off it into the dark, sparks still spitting where the
// sledge struck, the clang dying down, the forge's red mouth flickering far back.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt, glowFast } from '../../art/scene/kit';
import { RARE_BUDGET, type RareAmbient, flash, rareLive, spring } from '../../art/scene/rare';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, type CardSprite, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;

// ——— noise ———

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
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  const d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number, oct = 4): number {
  let s = 0;
  let a = 0.5;
  let f = 1;
  for (let o = 0; o < oct; o++) {
    s += a * vnoise(x * f, y * f);
    f *= 2.03;
    a *= 0.5;
  }
  return s / (1 - 0.5 ** oct);
}

const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number): number => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
type V3 = [number, number, number];
type RGB = [number, number, number];
const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

// ——— the camera: the world in units, y up, z towards us; looking down at the anvil from the front ———

const ELEV = (23 * Math.PI) / 180;
const CE = Math.cos(ELEV);
const SE = Math.sin(ELEV);
/** What the camera looks at, where that lands on the card, its distance (and focal length: 1:1 at the target). */
const TGT: V3 = [-10, 172, 0];
const SCR = { x: 272, y: 172 };
const DIST = 1100;
/** The lens: a little wider than 1:1, so the sledge over the pie and the anvil under it both stay in the window. */
const ZOOM = 0.88;
/** The camera's place: back along its view from the target. */
const CAM: V3 = [TGT[0], TGT[1] + SE * DIST, TGT[2] + CE * DIST];
// its axes: right (x), up on the card, forward
const UPV: V3 = [0, CE, -SE];
const FWD: V3 = [0, -SE, -CE];

/** A world point on the card. */
function proj(p: V3): [number, number] {
  const rx = p[0] - CAM[0];
  const ry = p[1] - CAM[1];
  const rz = p[2] - CAM[2];
  const d = rx * FWD[0] + ry * FWD[1] + rz * FWD[2];
  const u = ry * UPV[1] + rz * UPV[2];
  const s = (DIST / d) * ZOOM;
  return [SCR.x + rx * s, SCR.y - u * s];
}

// ——— the scene ———

/** The pizza: its middle on the anvil's face, its radius, the dough's thickness and the crust's height over it. */
const PZ = { x: 10, y: 200, z: 6, r: 158, t: 6, crust: 10 };
/** The anvil's face height; its turn (the horn towards the front left). */
const FACE_Y = 200;
const YAW = 0.42;
const CY = Math.cos(YAW);
const SY = Math.sin(YAW);
/** Where the sledge struck (on the pie) and the sledge itself, bounced back up: its head's middle, its axis (along the
 *  head, face down towards the pie) and the handle's way up out of the picture. */
const HIT: V3 = [52, PZ.y + PZ.t + 2, -46];
const SLEDGE = { c: [66, 288, -60] as V3, half: [22, 38, 22] as V3, tilt: 0.36 };
/** The sledge's own frame: its long axis tilted towards us and right (face at the bottom). */
const ST_C = Math.cos(SLEDGE.tilt);
const ST_S = Math.sin(SLEDGE.tilt);

function sdRoundBox(px: number, py: number, pz: number, bx: number, by: number, bz: number, r: number): number {
  const qx = Math.abs(px) - bx + r;
  const qy = Math.abs(py) - by + r;
  const qz = Math.abs(pz) - bz + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
}

function sdRoundCone(px: number, py: number, pz: number, a: V3, b: V3, r1: number, r2: number): number {
  // a capsule whose radius runs from r1 to r2 (good enough for a horn)
  const bax = b[0] - a[0];
  const bay = b[1] - a[1];
  const baz = b[2] - a[2];
  const l2 = bax * bax + bay * bay + baz * baz;
  const t = sat(((px - a[0]) * bax + (py - a[1]) * bay + (pz - a[2]) * baz) / l2);
  const dx = px - a[0] - bax * t;
  const dy = py - a[1] - bay * t;
  const dz = pz - a[2] - baz * t;
  return Math.hypot(dx, dy, dz) - (r1 + (r2 - r1) * t);
}

function smin(a: number, b: number, k: number): number {
  const h = sat(0.5 + (0.5 * (b - a)) / k);
  return b + (a - b) * h - k * h * (1 - h);
}

const M = { NONE: 0, ANVIL: 1, FACE: 2, STUMP: 3, SLEDGE: 4, HANDLE: 5 } as const;
let MAT = 0;

/** The anvil and its stump (anvil frame: x along the anvil, the horn at -x). */
function sdAnvil(wx: number, wy: number, wz: number): number {
  // stretched along its length and across (its heights as drawn)
  const px = ((wx - 6) * CY - wz * SY) / 1.45;
  const pz = ((wx - 6) * SY + wz * CY) / 1.3;
  const py = wy;
  // the face block, the waist narrowing to it, the feet spreading
  const face = sdRoundBox(px - 14, py - (FACE_Y - 13), pz, 74, 13, 30, 3);
  const waist = sdRoundBox(px - 8, py - 146, pz, 30 - (py - 146) * 0.2, 34, 18 - (py - 146) * 0.08, 5);
  const foot = sdRoundBox(px - 8, py - 108, pz, 62 - (py - 108) * 0.6, 11, 36, 4);
  const horn = sdRoundCone(px, py, pz, [-50, FACE_Y - 13, 0], [-170, FACE_Y - 2, 0], 26, 4);
  const heel = sdRoundBox(px - 92, py - (FACE_Y - 9), pz, 6, 9, 22, 2);
  let d = smin(smin(face, waist, 12), foot, 10);
  d = smin(d, horn, 8);
  d = Math.min(d, heel);
  return d * 0.85;
}

function sdStump(wx: number, wy: number, wz: number): number {
  const rr = Math.hypot(wx - 10, wz - 2);
  const bark = 1.4 * vnoise(Math.atan2(wz - 2, wx - 10) * 18, wy * 0.15);
  const d = rr - (96 + bark);
  return Math.max(d, wy - 97, -wy - 40);
}

function sledgeLocal(wx: number, wy: number, wz: number): V3 {
  const x = wx - SLEDGE.c[0];
  const y = wy - SLEDGE.c[1];
  const z = wz - SLEDGE.c[2];
  // tilt about z (the head leans), so its long axis (local y) leans to the right at the top
  return [x * ST_C + y * ST_S, -x * ST_S + y * ST_C, z];
}

/** The sledge's head (local y along it, its struck face at -y) with a chip broken out of the face's front edge, and its
 *  handle out of the head's side up and to the right. */
function sdSledge(wx: number, wy: number, wz: number): number {
  const [x, y, z] = sledgeLocal(wx, wy, wz);
  const h = SLEDGE.half;
  let d = sdRoundBox(x, y, z, h[0], h[1], h[2], 3);
  // chamfered ends
  d = Math.max(d, (Math.abs(x) + Math.abs(y)) * 0.7071 - (h[0] + h[1]) * 0.7071 + 3);
  // the chip: a bite out of the face's front left corner
  const chip = Math.hypot(x + h[0] * 0.95, y + h[1] - 2, z - h[2] * 0.55) - 11;
  d = Math.max(d, -chip);
  MAT = M.SLEDGE;
  // the handle: through the head across its middle, out along local +x, rising to the top right
  const hx = x - 8;
  const along = hx;
  const rad = 8.4 - sat(along / 300) * 1.2;
  const dh = along < 0 ? 1e9 : Math.hypot(y - along * 0.06, z) - rad;
  if (dh < d) {
    MAT = M.HANDLE;
    d = dh;
  }
  return d;
}

/** The scene (without the pizza): its distance, MAT set to what's nearest. */
function sdf(x: number, y: number, z: number, sledge: boolean): number {
  let d = 1e9;
  let m: number = M.NONE;
  if (!sledge) {
    const a = sdAnvil(x, y, z);
    d = a;
    // the polished face: its top
    m = y > FACE_Y - 3.5 && a < 1.5 ? M.FACE : M.ANVIL;
    const s = sdStump(x, y, z);
    if (s < d) {
      d = s;
      m = M.STUMP;
    }
  } else {
    d = sdSledge(x, y, z);
    m = MAT;
  }
  MAT = m;
  return d;
}

// ——— the pizza ———

const PEPS: [number, number, number][] = [];
{
  let s = 11;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let tries = 0; tries < 500 && PEPS.length < 18; tries++) {
    const a = rnd() * TAU;
    const rr = Math.sqrt(rnd()) * PZ.r * 0.72;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    const r = 19 + rnd() * 4;
    if (PEPS.every(([px, py, pr]) => Math.hypot(px - x, py - y) > pr + r + 4)) PEPS.push([x, y, r]);
  }
}
const BASIL: [number, number, number, number][] = [[-40, -10, 18, 0.6], [60, 40, 16, -0.9], [-80, 70, 15, 2.2], [24, -84, 16, 1.4], [104, -40, 14, -0.2]];

const CHEESE: RGB = [250, 212, 120];
const CHEESE_BR: RGB = [210, 140, 60];
const SAUCE: RGB = [190, 50, 24];
const CRUST: RGB = [224, 160, 84];
const CRUST_BR: RGB = [170, 100, 40];
const PEP: RGB = [176, 44, 30];
const PEP_DK: RGB = [100, 20, 14];
const LEAF: RGB = [46, 100, 38];
const lerp3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

interface Px {
  h: number;
  col: RGB;
  gloss: number;
}

/** The pie's top at (lx, lz) from its middle (units): its height over the dough and its colour. Unmarked: no char. */
function pizzaAt(lx: number, lz: number, out: Px): void {
  const r = Math.hypot(lx, lz);
  const R = PZ.r;
  const ring = R * 0.86;
  if (r > ring) {
    const t = (r - ring) / (R - ring);
    const bub = fbm(Math.atan2(lz, lx) * 16, r * 0.1, 3);
    out.h = PZ.crust * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.05)), 0.6) * (0.85 + 0.3 * bub);
    out.col = lerp3(CRUST, CRUST_BR, sat(smooth(0.3, 0.8, t) * 0.5 + bub * 0.4));
    out.col = lerp3(out.col, [240, 220, 180], smooth(0.75, 1, t) * 0.3 * vnoise(lx * 0.4, lz * 0.4));
    out.gloss = 0.1;
    return;
  }
  const melt = fbm(lx * 0.035, lz * 0.035, 4);
  const fine = vnoise(lx * 0.25, lz * 0.25);
  const cover = melt + 0.38 - smooth(0.6, 1, r / ring) * 0.45;
  const cheese = smooth(0.42, 0.5, cover);
  out.h = 2 + cheese * (1.5 + melt * 2.5 + fine * 0.6);
  const blister = smooth(0.7, 0.8, fbm(lx * 0.06 + 11, lz * 0.06 + 3, 3));
  out.h += blister * 1.2;
  out.col = lerp3(lerp3(SAUCE, [220, 80, 34], fine * 0.4), lerp3(CHEESE, CHEESE_BR, blister * 0.7), cheese);
  out.gloss = 0.3 + cheese * 0.3;
  for (const [px, py, pr] of PEPS) {
    const d = Math.hypot(lx - px, lz - py);
    if (d < pr) {
      const t = d / pr;
      out.h = Math.max(out.h, 4.5) + 1.2 + t * t * 1.8;
      out.col = lerp3(PEP, PEP_DK, smooth(0.78, 1, t) * 0.45 + 0.3 * vnoise(lx * 0.35, lz * 0.35));
      if (vnoise(lx * 0.6 + px, lz * 0.6) > 0.78) out.col = lerp3(out.col, [230, 150, 120], 0.5);
      out.gloss = 0.5 + (1 - t) * 0.5;
      return;
    }
  }
  for (const [bx, by, bl, ba] of BASIL) {
    const c = Math.cos(-ba);
    const s = Math.sin(-ba);
    const u = (lx - bx) * c - (lz - by) * s;
    const v = (lx - bx) * s + (lz - by) * c;
    const half = bl * 0.42 * Math.sin(Math.PI * sat(u / bl + 0.5));
    if (Math.abs(u) < bl / 2 && Math.abs(v) < half) {
      out.h = Math.max(out.h, 5) + 0.6 * (1 - Math.abs(v) / (half || 1));
      out.col = lerp3(LEAF, [90, 150, 60], 0.3 * (1 - Math.abs(v) / (half || 1)) - (Math.abs(v) < 0.6 ? 0.4 : 0));
      out.gloss = 0.5;
      return;
    }
  }
}

/** The pie's heat: glowing like iron, yellow-white in the middle, orange out to its rim, the crust a deeper orange. */
function heatAt(r: number): number {
  return 0.55 + 0.6 * (1 - smooth(0, PZ.r, r)) ** 1.3;
}

// ——— the lights: the pie (its top and its glowing rim), the sparks at the strike, the forge far back ———

interface PL {
  p: V3;
  c: RGB;
  i: number;
  d: number;
  /** Lights on the pie's top: blocked for anything under the pie. */
  top: boolean;
}
const HEAT_C = hex('#ff8a30');
const HOT_C = hex('#ffd080');
const LIGHTS: PL[] = [];
LIGHTS.push({ p: [PZ.x, PZ.y + 30, PZ.z], c: HOT_C, i: 1.6, d: 190, top: true });
for (let k = 0; k < 6; k++) {
  const a = (k / 6) * TAU + 0.3;
  LIGHTS.push({ p: [PZ.x + Math.cos(a) * PZ.r * 0.6, PZ.y + 16, PZ.z + Math.sin(a) * PZ.r * 0.6], c: HEAT_C, i: 0.55, d: 140, top: true });
}
for (let k = 0; k < 10; k++) {
  const a = (k / 10) * TAU;
  LIGHTS.push({ p: [PZ.x + Math.cos(a) * (PZ.r + 3), PZ.y + 2, PZ.z + Math.sin(a) * (PZ.r + 3)], c: HEAT_C, i: 0.6, d: 100, top: false });
}
LIGHTS.push({ p: [HIT[0] + 10, HIT[1] + 26, HIT[2] + 6], c: hex('#ffe0a0'), i: 1.3, d: 70, top: false });
LIGHTS.push({ p: [-430, 150, -260], c: hex('#ff3a14'), i: 0.4, d: 260, top: false });

/** Is the way from p to a light on the pie's top cut by the pie? (p under the pie's top) */
function underPie(p: V3, L: PL): boolean {
  if (!L.top || p[1] >= PZ.y + PZ.t) return false;
  const t = (PZ.y + PZ.t * 0.5 - p[1]) / (L.p[1] - p[1]);
  if (t <= 0 || t >= 1) return false;
  const x = p[0] + (L.p[0] - p[0]) * t - PZ.x;
  const z = p[2] + (L.p[2] - p[2]) * t - PZ.z;
  return x * x + z * z < PZ.r * PZ.r;
}

// ——— the trace ———

const AMB: RGB = hex('#241a26');

/** The ray through the card's (sx, sy). */
function ray(sx: number, sy: number): V3 {
  const rx = (sx - SCR.x) / DIST / ZOOM;
  const ry = -(sy - SCR.y) / DIST / ZOOM;
  const dx = rx;
  const dy = FWD[1] + UPV[1] * ry;
  const dz = FWD[2] + UPV[2] * ry;
  const l = Math.hypot(dx, dy, dz);
  return [dx / l, dy / l, dz / l];
}

/** The pie along a ray: its top (a plane, its relief only in the shading) or its rim. Returns t, or Infinity. */
let PIE_SIDE = false;
function hitPie(o: V3, d: V3): number {
  PIE_SIDE = false;
  const top = PZ.y + PZ.t + 4;
  let best = Infinity;
  if (d[1] < 0) {
    const t = (top - o[1]) / d[1];
    const x = o[0] + d[0] * t - PZ.x;
    const z = o[2] + d[2] * t - PZ.z;
    if (t > 0 && x * x + z * z < PZ.r * PZ.r) best = t;
  }
  // the rim: a cylinder from the dough's foot to the crust's top
  const px = o[0] - PZ.x;
  const pz = o[2] - PZ.z;
  const A = d[0] * d[0] + d[2] * d[2];
  const B = px * d[0] + pz * d[2];
  const C = px * px + pz * pz - PZ.r * PZ.r;
  const disc = B * B - A * C;
  if (disc > 0) {
    const t = (-B - Math.sqrt(disc)) / A;
    const y = o[1] + d[1] * t;
    if (t > 0 && t < best && y > PZ.y && y < top) {
      best = t;
      PIE_SIDE = true;
    }
  }
  return best;
}

function march(o: V3, d: V3, tmax: number, sledge: boolean): number {
  let t = 0;
  for (let i = 0; i < 96 && t < tmax; i++) {
    const h = sdf(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t, sledge);
    if (h < 0.15) return t;
    t += h * 0.9;
  }
  return Infinity;
}

/** Shade a solid (anvil, stump, sledge) at p with normal n, seen along d. */
function shadeSolid(p: V3, n: V3, d: V3, mat: number, out: number[], sledge: boolean): void {
  // its material
  let a: RGB;
  let ks = 0.3;
  let sh = 20;
  let metal = false;
  const [x, y, z] = p;
  if (mat === M.STUMP) {
    // oak: bark down its sides, sawn rings on its top
    if (n[1] > 0.7) {
      const rr = Math.hypot(x - 10, z - 2);
      const rings = 0.5 + 0.5 * Math.sin(rr * 0.9 + fbm(x * 0.05, z * 0.05) * 6);
      const k = 0.7 + 0.25 * rings;
      a = [0.46 * k, 0.3 * k, 0.18 * k];
      ks = 0.08;
    } else {
      const g = fbm(Math.atan2(z - 2, x - 10) * 10, y * 0.12, 3);
      const furrow = smooth(0.35, 0.6, vnoise(Math.atan2(z - 2, x - 10) * 22, y * 0.05));
      const k = 0.4 + 0.4 * g - 0.18 * furrow;
      a = [0.3 * k, 0.22 * k, 0.16 * k];
      ks = 0.04;
    }
  } else if (mat === M.HANDLE) {
    const [lx, ly] = sledgeLocal(x, y, z);
    const g = 0.5 + 0.5 * Math.sin(lx * 0.4 + fbm(lx * 0.05, ly * 0.4) * 5);
    a = [0.62 - g * 0.08, 0.42 - g * 0.06, 0.22];
    ks = 0.35;
    sh = 30;
  } else {
    // forged iron: dark, blue-grey, hammer-dimpled; the face and the sledge's face polished bright
    const dimple = vnoise(x * 0.22 + z * 0.1, y * 0.22 - z * 0.1);
    const k = 0.42 + 0.12 * fbm(x * 0.08, y * 0.08 + z * 0.05) - 0.05 * smooth(0.6, 0.9, dimple);
    a = [k * 0.9, k * 0.92, k * 1.02];
    ks = 0.8;
    sh = 26;
    metal = true;
    if (mat === M.FACE) {
      a = [0.62, 0.62, 0.66];
      sh = 50;
    }
    if (mat === M.SLEDGE) {
      a = [a[0] * 1.2, a[1] * 1.2, a[2] * 1.25];
      const [, ly] = sledgeLocal(x, y, z);
      if (ly < -SLEDGE.half[1] + 4) {
        // the struck face: polished, chipped
        a = [0.5, 0.48, 0.5];
        sh = 60;
      }
    }
  }
  let r = 0;
  let g = 0;
  let b = 0;
  const vx = -d[0];
  const vy = -d[1];
  const vz = -d[2];
  // a little occlusion from the solids round it
  let occ = 0;
  for (let k = 1; k <= 4; k++) {
    const s = k * 5;
    occ += (s - sdf(x + n[0] * s, y + n[1] * s, z + n[2] * s, sledge)) / s / k;
  }
  const ao = sat(1 - occ * 0.55);
  for (const L of LIGHTS) {
    let lx = L.p[0] - x;
    let ly = L.p[1] - y;
    let lz = L.p[2] - z;
    const dl = Math.hypot(lx, ly, lz);
    lx /= dl;
    ly /= dl;
    lz /= dl;
    const ndl = n[0] * lx + n[1] * ly + n[2] * lz;
    if (ndl <= 0) continue;
    if (!sledge && underPie(p, L)) continue;
    const fall = L.i / (1 + (dl / L.d) ** 2);
    const hx = lx + vx;
    const hy = ly + vy;
    const hz = lz + vz;
    const hl = Math.hypot(hx, hy, hz);
    const sp = ks * Math.max(0, (n[0] * hx + n[1] * hy + n[2] * hz) / hl) ** sh * fall * 2;
    const kd = metal ? 0.45 : 1;
    r += L.c[0] * (a[0] * ndl * fall * kd + sp * (metal ? 0.9 : 1));
    g += L.c[1] * (a[1] * ndl * fall * kd + sp * (metal ? 0.8 : 1));
    b += L.c[2] * (a[2] * ndl * fall * kd + sp * (metal ? 0.75 : 1));
  }
  // metal mirrors the pie's glow where it faces it
  if (metal) {
    let tx = PZ.x - x;
    let ty = PZ.y + PZ.t - y;
    let tz = PZ.z - z;
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl;
    ty /= tl;
    tz /= tl;
    const up = sat(n[0] * tx + n[1] * ty + n[2] * tz);
    const env = 0.08 + 0.9 * up * up;
    r += a[0] * env * HEAT_C[0] * 0.9;
    g += a[1] * env * HEAT_C[1] * 0.9;
    b += a[2] * env * HEAT_C[2] * 0.9;
  }
  // a hot rim on the edges turned towards the pie (its silhouette towards the glow)
  {
    let tx = PZ.x - x;
    let ty = PZ.y + PZ.t - y;
    let tz = PZ.z - z;
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl;
    ty /= tl;
    tz /= tl;
    const edge = (1 - Math.abs(n[0] * vx + n[1] * vy + n[2] * vz)) ** 2.2;
    const face = sat(n[0] * tx + n[1] * ty + n[2] * tz + 0.25);
    const near = 1 / (1 + (tl / 220) ** 2);
    const rim = edge * face * near * (sledge ? 2.6 : 2.4) * (underPie(p, LIGHTS[0]) ? 0.7 : 1);
    r += HEAT_C[0] * rim;
    g += HEAT_C[1] * rim * 0.85;
    b += HEAT_C[2] * rim * 0.7;
  }
  const amb = 0.18 + 0.1 * Math.max(0, n[2]);
  out[0] += (r + AMB[0] * a[0] * amb * 3) * ao;
  out[1] += (g + AMB[1] * a[1] * amb * 3) * ao;
  out[2] += (b + AMB[2] * a[2] * amb * 3) * ao;
}

/** The smithy's dark: a soot-black stone wall and the trodden floor, lit only by the pie's glow falling off. */
function shadeRoom(d: V3, out: number[]): number {
  // the floor (y 0) or the back wall (z -320)
  const o = CAM;
  let t = Infinity;
  let floor = false;
  if (d[1] < 0) {
    t = -o[1] / d[1];
    floor = true;
  }
  const tw = (-320 - o[2]) / d[2];
  if (tw > 0 && tw < t) {
    t = tw;
    floor = false;
  }
  const x = o[0] + d[0] * t;
  const y = o[1] + d[1] * t;
  const z = o[2] + d[2] * t;
  let a: RGB;
  let n: V3;
  if (floor) {
    // trodden earth and flags, scattered scale from the anvil
    const fl = fbm(x * 0.02, z * 0.02);
    const flag = Math.min(Math.abs(((x + 1000) % 90) - 45), Math.abs(((z + 1000) % 70) - 35));
    const k = 0.2 + 0.12 * fl - (flag > 42 ? 0.06 : 0);
    a = [k * 1.05, k * 0.92, k * 0.82];
    n = [0, 1, 0];
    const scale = vnoise(x * 0.4, z * 0.4) > 0.85 && Math.hypot(x, z) < 200 ? 0.15 : 0;
    a = [a[0] + scale, a[1] + scale, a[2] + scale];
  } else {
    // stone blocks, soot-black, their faces catching a little of the glow
    const by = Math.floor(y / 40);
    const off = by % 2 ? 45 : 0;
    const gx = (((x + off) % 90) + 90) % 90;
    const gy = ((y % 40) + 40) % 40;
    const dm = Math.min(gx, 90 - gx, gy, 40 - gy);
    const k = (0.09 + 0.07 * fbm(x * 0.03, y * 0.03)) * (dm < 2.5 ? 0.45 : 1) * (0.85 + 0.3 * vnoise(Math.floor((x + off) / 90) * 3.1, by * 1.7));
    a = [k * 1.0, k * 0.9, k * 0.85];
    n = [0, 0, 1];
  }
  let r = 0;
  let g = 0;
  let b = 0;
  const p: V3 = [x, y, z];
  for (const L of LIGHTS) {
    let lx = L.p[0] - x;
    let ly = L.p[1] - y;
    let lz = L.p[2] - z;
    const dl = Math.hypot(lx, ly, lz);
    lx /= dl;
    ly /= dl;
    lz /= dl;
    const ndl = n[0] * lx + n[1] * ly + n[2] * lz;
    if (ndl <= 0) continue;
    if (underPie(p, L)) continue;
    const fall = L.i / (1 + (dl / L.d) ** 2);
    r += L.c[0] * a[0] * ndl * fall;
    g += L.c[1] * a[1] * ndl * fall;
    b += L.c[2] * a[2] * ndl * fall;
  }
  // the anvil's and the stump's shadow on the floor: dark round the stump's foot
  let ao = 1;
  if (floor) {
    const rr = Math.hypot(x - 10, z - 2);
    ao = 1 - 0.75 * Math.exp(-Math.max(0, rr - 96) / 18);
  }
  out[0] += (r + AMB[0] * a[0] * 0.5) * ao;
  out[1] += (g + AMB[1] * a[1] * 0.5) * ao;
  out[2] += (b + AMB[2] * a[2] * 0.5) * ao;
  return floor ? 1 : 2;
}

/** The pie at a hit: its top shaded from its height field and glowing with its heat, or its glowing rim. */
const PX: Px = { h: 0, col: [0, 0, 0], gloss: 0 };
function shadePie(p: V3, d: V3, out: number[]): void {
  const lx = p[0] - PZ.x;
  const lz = p[2] - PZ.z;
  const r = Math.hypot(lx, lz);
  if (PIE_SIDE) {
    // the crust's edge, glowing deep orange, darker towards its foot
    const v = sat((p[1] - PZ.y) / (PZ.t + 4));
    const bub = fbm(Math.atan2(lz, lx) * 20, p[1] * 0.3, 3);
    const e = (0.7 + 0.5 * v) * (0.8 + 0.4 * bub);
    out[0] += 1.25 * e;
    out[1] += 0.5 * e;
    out[2] += 0.16 * e;
    return;
  }
  const e = 0.6;
  pizzaAt(lx, lz, PX);
  const h0 = PX.h;
  const col: RGB = [PX.col[0] / 255, PX.col[1] / 255, PX.col[2] / 255];
  const gloss = PX.gloss;
  pizzaAt(lx + e, lz, PX);
  const hx = PX.h;
  pizzaAt(lx, lz + e, PX);
  const hz = PX.h;
  let nx = -(hx - h0) / e;
  let nz = -(hz - h0) / e;
  let ny = 1;
  const nl = Math.hypot(nx, ny, nz);
  nx /= nl;
  ny /= nl;
  nz /= nl;
  // its heat: the colours of the pie, glowing; brighter on what stands up (the melt's crowns, the crust) and in the middle
  const heat = heatAt(r) * (0.82 + 0.05 * h0);
  // the light off the strike and the hammer's rebound: a little relief lighting from up and right
  const L = [0.35, 0.85, 0.4];
  const ndl = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
  const relief = 0.55 + 0.6 * ndl;
  const lum = col[0] * 0.3 + col[1] * 0.59 + col[2] * 0.11;
  let rr = (col[0] * 0.9 + 0.35) * heat * relief * 1.35;
  let gg = (col[1] * 0.55 + 0.12) * heat * relief * 1.25;
  let bb = (col[2] * 0.25 + 0.03) * heat * relief * 1.1;
  // the hottest: towards yellow-white
  const white = smooth(0.95, 1.3, heat * (0.7 + lum * 0.6));
  rr += white * 0.4;
  gg += white * 0.45;
  bb += white * 0.25;
  // the glint of the grease and the melt, off the sparks
  let sx = HIT[0] + 10 - p[0];
  let sy = HIT[1] + 40 - p[1];
  let sz = HIT[2] + 6 - p[2];
  const sl = Math.hypot(sx, sy, sz);
  sx /= sl;
  sy /= sl;
  sz /= sl;
  const hhx = sx - d[0];
  const hhy = sy - d[1];
  const hhz = sz - d[2];
  const hl = Math.hypot(hhx, hhy, hhz);
  const sp = gloss * Math.max(0, (nx * hhx + ny * hhy + nz * hhz) / hl) ** 40 * 1.6 / (1 + (sl / 140) ** 2);
  out[0] += rr + sp;
  out[1] += gg + sp * 0.92;
  out[2] += bb + sp * 0.75;
}

/** One sample through (sx, sy): the world (no sledge) or only the sledge. Returns what it hit (an id), and its cover. */
function sample(sx: number, sy: number, out: number[], sledge: boolean): number {
  const d = ray(sx, sy);
  const tp = sledge ? Infinity : hitPie(CAM, d);
  const side = PIE_SIDE;
  const ts = march(CAM, d, Math.min(tp, 2600), sledge);
  if (ts < tp) {
    const p: V3 = [CAM[0] + d[0] * ts, CAM[1] + d[1] * ts, CAM[2] + d[2] * ts];
    sdf(p[0], p[1], p[2], sledge);
    const mat = MAT;
    const e = 0.3;
    const nx = sdf(p[0] + e, p[1], p[2], sledge) - sdf(p[0] - e, p[1], p[2], sledge);
    const ny = sdf(p[0], p[1] + e, p[2], sledge) - sdf(p[0], p[1] - e, p[2], sledge);
    const nz = sdf(p[0], p[1], p[2] + e, sledge) - sdf(p[0], p[1], p[2] - e, sledge);
    const nl = Math.hypot(nx, ny, nz) || 1;
    shadeSolid(p, [nx / nl, ny / nl, nz / nl], d, mat, out, sledge);
    return 10 + mat;
  }
  if (sledge) return 0;
  if (tp < Infinity) {
    PIE_SIDE = side;
    shadePie([CAM[0] + d[0] * tp, CAM[1] + d[1] * tp, CAM[2] + d[2] * tp], d, out);
    return side ? 31 : 30;
  }
  return shadeRoom(d, out);
}

/** Trace into the context's pixels over `box` (card units): the world, or only the sledge (with its cover as alpha). */
function traced(ctx: Ctx, box: { x: number; y: number; w: number; h: number }, sledge: boolean): void {
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b) || 1;
  const I0 = Math.max(0, Math.floor(m.e + box.x * k));
  const J0 = Math.max(0, Math.floor(m.f + box.y * k));
  const I1 = Math.min(ctx.canvas.width, Math.ceil(m.e + (box.x + box.w) * k));
  const J1 = Math.min(ctx.canvas.height, Math.ceil(m.f + (box.y + box.h) * k));
  const Wp = I1 - I0;
  const Hp = J1 - J0;
  if (Wp <= 0 || Hp <= 0) return;
  const col = new Float32Array(Wp * Hp * 4);
  const ids = new Int32Array(Wp * Hp);
  const o = [0, 0, 0];
  const at = (i: number, j: number, ax: number, ay: number) => {
    o[0] = o[1] = o[2] = 0;
    return sample((I0 + i + 0.5 + ax - m.e) / k, (J0 + j + 0.5 + ay - m.f) / k, o, sledge);
  };
  for (let j = 0; j < Hp; j++) {
    for (let i = 0; i < Wp; i++) {
      const q = j * Wp + i;
      ids[q] = at(i, j, 0, 0);
      col[q * 4] = o[0];
      col[q * 4 + 1] = o[1];
      col[q * 4 + 2] = o[2];
      col[q * 4 + 3] = sledge ? (ids[q] ? 1 : 0) : 1;
    }
  }
  const SS: [number, number][] = [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]];
  const ink = new Float32Array(Wp * Hp).fill(1);
  for (let j = 0; j < Hp; j++) {
    for (let i = 0; i < Wp; i++) {
      const q = j * Wp + i;
      const id = ids[q];
      const nb = [i > 0 ? ids[q - 1] : id, i < Wp - 1 ? ids[q + 1] : id, j > 0 ? ids[q - Wp] : id, j < Hp - 1 ? ids[q + Wp] : id];
      if (nb.every((v) => v === id)) continue;
      // the outline: the solids and the pie against what's behind them
      if (id >= 10 && nb.some((v) => v < id && v !== 0 ? v < 10 || v === 30 : v === 0)) ink[q] = id === 30 || id === 31 ? 0.75 : 0.45;
      let r = col[q * 4];
      let g = col[q * 4 + 1];
      let b = col[q * 4 + 2];
      let a = col[q * 4 + 3];
      for (const [ax, ay] of SS) {
        const hid = at(i, j, ax, ay);
        r += o[0];
        g += o[1];
        b += o[2];
        a += sledge ? (hid ? 1 : 0) : 1;
      }
      col[q * 4] = r / 5;
      col[q * 4 + 1] = g / 5;
      col[q * 4 + 2] = b / 5;
      col[q * 4 + 3] = a / 5;
    }
  }
  const [cv, cx] = makeCanvas(Wp, Hp);
  const img = cx.createImageData(Wp, Hp);
  const dd = img.data;
  for (let q = 0; q < Wp * Hp; q++) {
    const a = col[q * 4 + 3];
    const un = a > 0 ? 1 / a : 0;
    for (let c = 0; c < 3; c++) dd[q * 4 + c] = 255 * (1 - Math.exp(-col[q * 4 + c] * un * 1.5)) * ink[q];
    dd[q * 4 + 3] = a * 255;
  }
  cx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cv, I0, J0);
  ctx.restore();
  cv.width = cv.height = 0;
}

// ——— the strike ———

const HIT2 = proj(HIT);

/** The CLANG: rings racing out across the pie from the strike (flat on it), a hot flash, sparks thrown up and out. */
function clang(ctx: Ctx, k = 1, a = 1): void {
  const [x, y] = HIT2;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // the rings, on the pie's plane: squashed by the camera's slope
  const sq = SE * 1.04;
  for (const [rr, w, al] of [[34, 2.6, 0.8], [58, 2.2, 0.6], [84, 1.8, 0.4]] as const) {
    const R = rr * k;
    ctx.strokeStyle = rgba('#ff9a3a', 0.45 * al * a);
    ctx.lineWidth = w * 3;
    ctx.beginPath();
    ctx.ellipse(x, y, R, R * sq, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = rgba('#fff0c8', 0.9 * al * a);
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.ellipse(x, y, R, R * sq, 0, 0, TAU);
    ctx.stroke();
  }
  // the clang's shock: short strokes standing out round the strike
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * TAU + hash(i, 2) * 0.2;
    const r0 = 26 * k;
    const r1 = (32 + hash(i, 3) * 18) * k;
    ctx.strokeStyle = rgba('#fff4d8', 0.8 * a);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0 * sq - 6);
    ctx.lineTo(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1 * sq - 6);
    ctx.stroke();
  }
  // the rebound: streaks up from the strike after the sledge's face
  const face = proj([SLEDGE.c[0] + SLEDGE.half[1] * ST_S, SLEDGE.c[1] - SLEDGE.half[1] * ST_C, SLEDGE.c[2]]);
  ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    const ox = i * 7;
    const g = ctx.createLinearGradient(x + ox, y - 14, face[0] + ox, face[1] + 6);
    g.addColorStop(0, rgba('#ffd8a0', 0));
    g.addColorStop(1, rgba('#ffd8a0', (0.55 - Math.abs(i) * 0.12) * a));
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + ox * 0.6, y - 16);
    ctx.lineTo(face[0] + ox, face[1] + 8);
    ctx.stroke();
  }
  glowAt(ctx, x, y - 6, 50 * k, '#ff9a30', 0.35 * a);
  glowAt(ctx, x, y - 8, 10 * k, '#fff2d0', 0.8 * a);
  // sparks: thrown up and out from the strike, falling in arcs, white-hot heads and orange tails
  for (let i = 0; i < 34; i++) {
    const ang = -Math.PI / 2 + (hash(i, 9) - 0.5) * 2.9;
    const sp = (50 + hash(i, 10) * 80) * k;
    const t1 = 0.45 + hash(i, 11) * 0.55;
    const pts: [number, number][] = [];
    for (let s = 0; s <= 8; s++) {
      const t = (t1 * s) / 8;
      pts.push([x + Math.cos(ang) * sp * t, y - 8 + Math.sin(ang) * sp * t * 0.8 + 60 * t * t * k]);
    }
    const tail = pts.slice(-6);
    ctx.lineCap = 'round';
    for (const [w, c, al] of [[3.6, '#ff5a10', 0.35], [1.8, '#ffa040', 0.9], [0.9, '#fff2c0', 0.95]] as const) {
      ctx.strokeStyle = rgba(c, al * a);
      ctx.lineWidth = w;
      ctx.beginPath();
      (w < 1 ? tail.slice(-3) : tail).forEach(([px, py], j) => (j ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The clang's box: its fastest spark ends about 138 out from the strike, so keep spark speeds inside this if raised. */
const CLANG_BOX = { x: HIT2[0] - 140, y: HIT2[1] - 140, w: 280, h: 210 };

// ——— the picture ———

const PIE2 = proj([PZ.x, PZ.y, PZ.z]);
/** The one light: the pie's own heat. */
const L = keyLight({ x: PIE2[0], y: PIE2[1] - 10, col: '#ff8a2a', reach: 250, dark: '#0a0608', fill: '#3a2230', hot: '#fff0c8', rimCol: '#ffc070' });

function world(ctx: Ctx): void {
  traced(ctx, { x: 0, y: 0, w: W, h: H }, false);
  // the forge's mouth far back on the left: only a faint red smear in the dark
  glowAt(ctx, 40, 112, 96, '#ff2a10', 0.26, 0.55);
  glowAt(ctx, 36, 116, 34, '#ff6a20', 0.24, 0.45);
  tools(ctx);
  L.surround(ctx, 0.45);
  // the pie's heat in the air over it
  glowAt(ctx, PIE2[0], PIE2[1] - 30, 270, '#ff7a20', 0.22, 0.55);
  // its glow on the floor round the stump's foot
  const foot = proj([10, 0, 2]);
  glowAt(ctx, foot[0], foot[1] + 4, 200, '#ff8a30', 0.16, 0.22);
}

/** The sledge, traced, then the pie's orange glow up its lower half and hot on its struck face, a glint in the chip. */
function sledge(ctx: Ctx): void {
  traced(ctx, SLEDGE_BOX, true);
  const toW = (lx: number, ly: number, lz: number): V3 => [SLEDGE.c[0] + lx * ST_C - ly * ST_S, SLEDGE.c[1] + lx * ST_S + ly * ST_C, SLEDGE.c[2] + lz];
  const [bx, by] = proj(toW(0, -SLEDGE.half[1], SLEDGE.half[2]));
  const [tx, ty] = proj(toW(0, SLEDGE.half[1] * 0.4, SLEDGE.half[2]));
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const g = ctx.createLinearGradient(bx, by, tx, ty);
  g.addColorStop(0, rgba('#ff9a3a', 0.75));
  g.addColorStop(0.25, rgba('#ff7a20', 0.35));
  g.addColorStop(1, rgba('#ff6a10', 0));
  ctx.fillStyle = g;
  ctx.fillRect(SLEDGE_BOX.x, SLEDGE_BOX.y, SLEDGE_BOX.w, SLEDGE_BOX.h);
  ctx.restore();
  // the struck face's edge, hot from the blow, and the chip's bright broken steel
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const [lx0, ly0] = proj(toW(-SLEDGE.half[0] * 0.6, -SLEDGE.half[1] + 1, SLEDGE.half[2]));
  const [lx1, ly1] = proj(toW(SLEDGE.half[0] * 0.9, -SLEDGE.half[1] + 1, SLEDGE.half[2]));
  ctx.strokeStyle = rgba('#ffd090', 0.85);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(lx0, ly0);
  ctx.lineTo(lx1, ly1);
  ctx.stroke();
  const [cx, cy] = proj(toW(-SLEDGE.half[0] * 0.85, -SLEDGE.half[1] + 5, SLEDGE.half[2] * 0.8));
  glowAt(ctx, cx, cy, 9, '#ffc070', 0.7);
  ctx.restore();
}

/** Smith's tools on the wall at the right: tongs and hammers on a rail, dark, their edges caught by the pie's glow. */
function tools(ctx: Ctx): void {
  ctx.save();
  const railY = 44;
  ctx.fillStyle = '#120a08';
  ctx.fillRect(452, railY - 3, 108, 5);
  ctx.strokeStyle = rgba('#ff9040', 0.35);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(452, railY - 3);
  ctx.lineTo(560, railY - 3);
  ctx.stroke();
  const tong = (x: number, len: number, spread: number) => {
    for (const s of [-1, 1]) {
      ctx.strokeStyle = '#1c110c';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x, railY);
      ctx.quadraticCurveTo(x + s * spread * 0.3, railY + len * 0.6, x + s * spread, railY + len);
      ctx.stroke();
      ctx.strokeStyle = rgba('#ffa850', 0.95);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x - 1.2, railY + 2);
      ctx.quadraticCurveTo(x + s * spread * 0.3 - 1.2, railY + len * 0.6, x + s * spread - 1.2, railY + len);
      ctx.stroke();
    }
  };
  tong(470, 70, 6);
  tong(500, 82, 8);
  // a hammer hanging head down
  ctx.fillStyle = '#1c110c';
  ctx.fillRect(531, railY, 3, 54);
  ctx.fillRect(522, railY + 52, 22, 11);
  ctx.strokeStyle = rgba('#ff9a40', 0.75);
  ctx.lineWidth = 1.2;
  ctx.strokeRect(522, railY + 52, 22, 11);
  ctx.restore();
}

/** The sledge's sprite box: where its head and the handle's first stretch fall on the card. */
const SLEDGE_BOX = (() => {
  const c = proj(SLEDGE.c);
  return { x: Math.floor(c[0] - 60), y: -4, w: W - Math.floor(c[0] - 60) + 4, h: Math.ceil(c[1] + 70) };
})();

export const STURDY_CARD: CardSceneSpec = {
  id: 'sturdy',
  frame: 'window',
  motion: 'idle',
  focus: { x: 300, y: 150, r: 130 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'clang', motion: 'sprite', blend: 'lighter', box: CLANG_BOX, draw: (ctx) => clang(ctx) },
    { id: 'sledge', motion: 'sprite', box: SLEDGE_BOX, draw: (ctx) => sledge(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.2, cool: 0.26, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.55, 0.32),
};

/** The beat (0…1): the sledge lifts, comes down on the pie, CLANG, and bounces back up to where the still holds it. */
const SLAM = 0.36;
const DROP = (() => {
  const top = proj(SLEDGE.c);
  return HIT2[1] - (top[1] + 42);
})();

// ——— live: the iron never cools (the ambient) ———

/** A fire's flicker (−1…1), whole cycles of the loop only: quick waves riding slow ones. */
const flicker = (p: number, ph: number): number => 0.42 * Math.sin(TAU * (4 * p + ph)) + 0.28 * Math.sin(TAU * (9 * p + ph * 1.7)) + 0.18 * Math.sin(TAU * (17 * p + ph * 2.9)) + 0.08 * Math.sin(TAU * (29 * p + ph * 4.3));

/** A light swelling (k > 0) or sinking (k < 0) round (x, y), out to r: it scales what's already lit there instead of
 *  adding over it, so the soot-black stays black (card-double's flameLight). */
function heatLight(ctx: Ctx, x: number, y: number, r: number, k: number, sy = 1): void {
  if (Math.abs(k) < 0.005) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, sy);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  const col = k > 0 ? '#5a2a08' : '#7a6a70';
  const a = Math.min(1, Math.abs(k));
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(0.5, rgba(col, a * 0.6));
  g.addColorStop(1, rgba(col, 0));
  ctx.globalCompositeOperation = k > 0 ? 'color-dodge' : 'multiply';
  ctx.fillStyle = g;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
}

/** How much of a sprite covers a point on the card (0…1), from its baked image's alpha sampled once at a third of its
 *  size, taken back through its live placing (Stampede's coverOf). */
function coverOf(k: CardLive, id: string, s: CardSprite, step = 3): (x: number, y: number) => number {
  const { img, box } = k.image(id);
  const gw = Math.ceil(box.w / step);
  const gh = Math.ceil(box.h / step);
  let a: Uint8Array | null = null;
  return (x, y) => {
    if (!a) {
      const [c, g] = makeCanvas(gw, gh);
      g.drawImage(img, 0, 0, gw, gh);
      const d = g.getImageData(0, 0, gw, gh).data;
      c.width = c.height = 0;
      a = new Uint8Array(gw * gh);
      for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
    }
    const [px, py] = s.pivot;
    const dx = x - px - s.x;
    const dy = y - py - s.y;
    const cs = Math.cos(-s.rotation);
    const sn = Math.sin(-s.rotation);
    const lx = (dx * cs - dy * sn) / s.scaleX + px;
    const ly = (dx * sn + dy * cs) / s.scaleY + py;
    const gx = Math.floor((lx - box.x) / step);
    const gy = Math.floor((ly - box.y) / step);
    if (gx < 0 || gy < 0 || gx >= gw || gy >= gh) return 0;
    return a[gy * gw + gx] / 255;
  };
}

/** The clang's level at rest (the beat's end to its next start, s after the end): ringing on, dying down to a hum. */
const BEAT_END = 3.2;
const LOOP = 5;
const clangLevel = (p: number): number => {
  const s = (((p * LOOP - BEAT_END) % LOOP) + LOOP) % LOOP;
  const d = Math.exp(-s / 0.7);
  return 0.5 + 0.5 * d + 0.06 * Math.sin(TAU * 15 * p) * d;
};

/** The ambient (all loop, under the beat): the pie's heat breathing like iron at a yellow heat; embers lifting off it
 *  and swaying up into the dark, kept off the sledge (in front); a few sparks still spitting off the strike, arcing out
 *  and falling; the clang ringing on and dying down to a hum; the forge's red mouth far back flickering. A function of
 *  the loop's phase p only, so the loop is seamless. */
function sturdyAmbient(k: CardLive): RareAmbient {
  const sl = k.sprite('sledge');
  const cl = k.sprite('clang');
  const cover = coverOf(k, 'sledge', sl);
  // (a little round each point too: no ember clips the sledge's corner)
  const onSledge = (x: number, y: number): number => Math.max(cover(x, y), cover(x - 3, y + 2), cover(x + 3, y + 2), cover(x, y - 3));
  const NE = k.calm ? 18 : 56;
  const embers = Array.from({ length: NE }, (_, i) => {
    // from a point on the pie's top (its inner three quarters), in the world
    const a = hash(i, 71) * TAU;
    const r = Math.sqrt(hash(i, 72)) * PZ.r * 0.8;
    const [x, y] = proj([PZ.x + Math.cos(a) * r, PZ.y + PZ.t + 4, PZ.z + Math.sin(a) * r]);
    return { x, y, f0: hash(i, 73), c: 1 + Math.floor(hash(i, 74) * 2), rise: 120 + hash(i, 75) * 90, sway: 1 + Math.floor(hash(i, 76) * 3), amp: 4 + hash(i, 77) * 9, ph: hash(i, 78) * TAU, s: 1.8 + hash(i, 79) * 1.6 };
  });
  const NS = k.calm ? 4 : 10;
  const spits = Array.from({ length: NS }, (_, i) => ({ f0: i / NS + hash(i, 81) * 0.05, ang: -Math.PI / 2 + (hash(i, 82) - 0.5) * 2.6, sp: 70 + hash(i, 83) * 60 }));
  /** Spits a loop each (whole). */
  const SPIT_C = 6;
  return {
    update(p, u) {
      // (the beat's first part fades the still's clang as the sledge lifts: from where it has died down to)
      if (u < 0 || u < SLAM) cl.alpha *= clangLevel(p);
    },
    draw(ctx, p) {
      // the forge's mouth far back, flickering red in the dark
      heatLight(ctx, 40, 114, 110, 0.32 * flicker(p, 0.3), 0.8);
      // the pie's heat breathing, slow, with a little quiver
      const br = 0.75 * Math.sin(TAU * 2 * p) + 0.25 * Math.sin(TAU * (7 * p + 0.4));
      heatLight(ctx, PIE2[0], PIE2[1] - 6, 190, 0.17 * br, 0.55);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // embers lifting off the pie
      for (const e of embers) {
        const f = (e.f0 + e.c * p) % 1;
        const x = e.x + Math.sin(TAU * e.sway * p + e.ph) * e.amp * f;
        const y = e.y - f * e.rise;
        const clear = 1 - onSledge(x, y);
        // (in over the first tenth, out as it cools)
        const life = Math.min(1, f / 0.1) * (1 - f) ** 1.3;
        const fl = 0.7 + 0.3 * Math.sin(TAU * 11 * p + e.ph);
        const a = life * fl * clear;
        if (a < 0.02) continue;
        glowFast(ctx, x, y, e.s * 8, f < 0.5 ? '#ffb040' : '#ff6a18', 0.75 * a);
        ctx.fillStyle = rgba(f < 0.4 ? '#fff2c0' : '#ffc070', a);
        ctx.beginPath();
        ctx.arc(x, y, e.s, 0, TAU);
        ctx.fill();
      }
      // sparks still spitting off the strike: streaks thrown up and out, falling as they cool
      ctx.lineCap = 'round';
      for (const s of spits) {
        const f = (s.f0 + SPIT_C * p) % 1;
        // (each flies for the first 60 % of its turn, then waits)
        const t = f / 0.6;
        if (t >= 1) continue;
        const life = Math.min(1, t / 0.08) * (1 - t);
        const at = (tt: number): [number, number] => [HIT2[0] + Math.cos(s.ang) * s.sp * tt, HIT2[1] - 8 + Math.sin(s.ang) * s.sp * tt * 0.8 + 70 * tt * tt];
        const [x0, y0] = at(Math.max(0, t - 0.12));
        const [x1, y1] = at(t);
        const clear = 1 - onSledge(x1, y1);
        if (life * clear < 0.02) continue;
        for (const [w, c, al] of [[3.6, '#ff5a10', 0.4], [1.9, '#ffa040', 0.9], [1, '#fff2c0', 1]] as const) {
          ctx.strokeStyle = rgba(c, al * life * clear);
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
        }
      }
      ctx.restore();
    },
  };
}

registerCardScene(
  STURDY_CARD,
  rareLive({
    loop: 5,
    at: 1.4,
    dur: 1.8,
    sprites: { sledge: 1, clang: 1 },
    setup(k) {
      const sl = k.sprite('sledge');
      const cl = k.sprite('clang');
      cl.pivot = [HIT2[0], HIT2[1]];
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          if (u < SLAM) {
            // up a little more, then down hard onto the pie
            const w = u / SLAM;
            const lift = Math.sin(Math.min(1, w / 0.55) * Math.PI * 0.5) * 18;
            const fall = w > 0.55 ? ((w - 0.55) / 0.45) ** 2 : 0;
            sl.y = -lift * (1 - fall) + DROP * fall;
            sl.x = -8 * fall;
            sl.rotation = 0.05 * fall;
            // (the still's clang fades as the sledge lifts)
            cl.alpha = 1 - Math.min(1, w / 0.2);
          } else {
            // the rebound: up past the still's place and settling into it
            const v = (u - SLAM) / (1 - SLAM);
            const back = 1 - Math.min(1, v / 0.22) ** 0.6;
            const ring = spring(v, 2, 0.05) * 0.3;
            sl.y = DROP * back - 14 * ring;
            sl.x = -8 * back;
            sl.rotation = 0.05 * back - 0.04 * ring;
            cl.alpha = Math.min(1, v * 6);
            const s = 0.55 + 0.45 * Math.min(1, v / 0.35);
            cl.scaleX = cl.scaleY = s;
          }
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < SLAM) return;
          const v = (u - SLAM) / (1 - SLAM);
          const f = flash(v, 0.35);
          if (f > 0) {
            glowFast(ctx, HIT2[0], HIT2[1] - 8, 160, '#ff9a30', 0.4 * f);
            glowFast(ctx, HIT2[0], HIT2[1] - 8, 50, '#fff2d0', 0.7 * f);
          }
          // a ring racing out past the still's rings
          const R = 40 + v * 170;
          const a = (1 - v) * 0.8;
          if (a > 0.02) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = rgba('#ffe0a0', a);
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.ellipse(HIT2[0], HIT2[1], R, R * SE * 1.04, 0, 0, TAU);
            ctx.stroke();
            ctx.restore();
          }
        },
      };
    },
    ambient: sturdyAmbient,
  }),
);
