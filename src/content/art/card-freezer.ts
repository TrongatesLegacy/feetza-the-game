// Freezer Burn's card (Common: a still; Common batch 39, the gate's FZ5, the snow-cave larder). The card slows the
// feet it hits, so the picture is cold itself: dug into a mountain hut's snowbank at night a small larder cave, and in
// it a pizza on a peel, furred with frost and glowing ice-blue like a moon. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the pizza, near-white at its heart falling to deep
// blue at its crust's far side, the brightest thing in the picture. Its light lands as a sphere's would (falling off
// with the square of the distance, on the sides turned to it): white on the ridges between the carved snow's
// scallops and blue down in them; on the cave's packed floor (lit off the crust: the blade's hard shadow, a lit ring
// past it, the handle's shadow laid through it); white on the mouth's rounded lip, on the shelf's front edge and along
// the peel's handle; blue through the snow plinth under the blade. The counter-colour is the warm wood of the peel and
// the pepperoni's crimson under the frost; the surround is the snowbank's blue-black.
//
// Far to near: the cave, per pixel (its dome carved in big scallops, its floor dug in scoops, the mouth's lip, the
// shelf's front edge below it and the bank round it, the snow glowing blue through near the mouth); then traced pixel by pixel with march.ts and inked: a
// stoneware crock on the floor at the left, the snow plinth, the peel (a wooden blade and its long handle out of the
// mouth to the lower right) and the pizza on it (a puffed crust, cheese, five pepperoni), its frost a few big
// hard-edged feathers over the crust and the cheese.
//
// Scale: the pizza about three quarters of the clear band's height.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, camera, cross, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth } from '../../art/scene/pixels';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#030814';
/** Colours parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);

// ——— the camera (world units: z up, y away from us; the pizza's centre at the origin) ———

const CAM = camera({ cx: 280, cy: 145, k: 760, pitch: 0.28, dist: 9 });
const EYE = CAM.eye;

// ——— the floor (packed snow, rising a little away from us) and the pizza's frame ———

/** The floor's height under (x, y) and its normal. */
const FSL = 0.08;
const FZ0 = -0.95;
const floorZ = (y: number): number => FZ0 + y * FSL;
const FN: V3 = norm([0, -FSL, 1]);
/** The pizza's frame, tipped up towards us on a carved snow plinth: across (U), up its slope (V), out of its face
 *  (NF). */
const TILT = 0.45;
const NF: V3 = norm([0, -TILT, 1]);
const U: V3 = [1, 0, 0];
const V: V3 = norm([0, 1, TILT]);

// ——— the pizza and the peel, in the pizza's frame (u across, v up its slope, w out of its face) ———

/** The pizza's centre (on the blade's top) and radius; the crust's ring and tube. */
const C: V3 = [0, 0, 0];
const R = 1.35;
const CR_R = R - 0.17;
const CR_T = 0.18;
const CR_W = 0.11;
/** The peel's blade (below the pizza: its top at w = 0) and the handle's way across the floor (towards us and right). */
const BL_R = R + 0.3;
const BL_T = 0.07;
const HD: [number, number] = (() => {
  const a = 0.62;
  const b = -0.79;
  const l = len2(a, b);
  return [a / l, b / l];
})();
const NECK0 = BL_R - 0.35;
const NECK1 = BL_R + 0.55;
const HA_LEN = 4.6;
const HA_R = 0.1;
/** Five pepperoni (u, v, radius). */
const PEP: [number, number, number][] = [
  [-0.55, 0.42, 0.22],
  [0.42, 0.58, 0.21],
  [0.05, -0.12, 0.23],
  [-0.5, -0.55, 0.2],
  [0.62, -0.42, 0.21],
];

/** A world point in the pizza's frame. */
const PL = [0, 0, 0];
function local(p: V3): void {
  const x = p[0] - C[0];
  const y = p[1] - C[1];
  const z = p[2] - C[2];
  PL[0] = x * U[0] + y * U[1] + z * U[2];
  PL[1] = x * V[0] + y * V[1] + z * V[2];
  PL[2] = x * NF[0] + y * NF[1] + z * NF[2];
}
/** The handle's way in the blade's plane (world), its ends: from the neck's end, mid-blade, out and a little up. */
const HDP: V3 = [U[0] * HD[0] + V[0] * HD[1], U[1] * HD[0] + V[1] * HD[1], U[2] * HD[0] + V[2] * HD[1]];
const HA0: V3 = [0, 1, 2].map((i) => C[i] + HDP[i] * NECK1 - NF[i] * BL_T * 0.5) as V3;
const HDW: V3 = norm([HDP[0] + NF[0] * 0.28, HDP[1] + NF[1] * 0.28, HDP[2] + NF[2] * 0.28]);
const HA1: V3 = [HA0[0] + HDW[0] * HA_LEN, HA0[1] + HDW[1] * HA_LEN, HA0[2] + HDW[2] * HA_LEN];

function pizzaD(u: number, v: number, w: number): number {
  const r = len2(u, v);
  // the base: cheese over sauce on the dough, a little domed
  const base = Math.max(r - CR_R, Math.abs(w - 0.05) - 0.05 - 0.015 * (1 - (r / R) ** 2));
  // the crust: a puffed ring, a little lumpy
  const ang = Math.atan2(v, u);
  const puff = 0.018 * Math.sin(ang * 7 + 1) + 0.012 * Math.sin(ang * 13 + 2);
  const crust = len2((r - CR_R) / 1.15, w - CR_W) - CR_T - puff;
  let d = Math.min(base, Math.max(crust, -w));
  // the pepperoni: thin discs, cupped up at their edges
  for (const [pu, pv, pr] of PEP) {
    const q = len2(u - pu, v - pv);
    if (q > pr + 0.1) continue;
    const cup = 0.03 * (q / pr) ** 2;
    d = Math.min(d, Math.max(q - pr, Math.abs(w - 0.105 - cup) - 0.015));
  }
  return d;
}
/** The blade in 2D (u, v): a round blade with a neck to the handle. */
function bladeD2(u: number, v: number): number {
  const c = len2(u, v) - BL_R;
  const al = u * HD[0] + v * HD[1];
  const ac = Math.abs(-u * HD[1] + v * HD[0]);
  const h = sat((al - NECK0) / (NECK1 - NECK0));
  const neck = al < NECK0 - 0.6 ? 9 : Math.max(ac - (0.5 - 0.36 * h), al - NECK1, NECK0 - 0.6 - al);
  // a smooth join
  const k = 0.25;
  const m = sat(0.5 + (0.5 * (neck - c)) / k);
  return neck * (1 - m) + c * m - k * m * (1 - m);
}
function bladeD(u: number, v: number, w: number): number {
  const d2 = bladeD2(u, v);
  return len2(Math.max(d2, 0), Math.max(Math.abs(w + BL_T / 2) - BL_T / 2, 0)) + Math.min(Math.max(d2, Math.abs(w + BL_T / 2) - BL_T / 2), 0) - 0.008;
}
/** The plinth: a drum of packed snow carved under the blade, its top cut to the blade's tilt, standing on the floor. */
const PK_R = BL_R + 0.06;
function plinthD(p: V3, w: number): number {
  const top = w + BL_T + 0.005;
  const side = len2(p[0] - C[0], (p[1] - C[1]) * 1.05) - PK_R + 0.04 * Math.sin(Math.atan2(p[1], p[0]) * 5 + p[2] * 3);
  return Math.max(side, top, floorZ(p[1]) - p[2] - 0.05);
}
function capsule(p: V3, a: V3, b: V3, r: number): number {
  const bx = b[0] - a[0];
  const by = b[1] - a[1];
  const bz = b[2] - a[2];
  const px = p[0] - a[0];
  const py = p[1] - a[1];
  const pz = p[2] - a[2];
  const h = sat((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  return len3(px - bx * h, py - by * h, pz - bz * h) - r;
}

// ——— the frost: a few big feathers, each a curved spine with barbs either side, on the pizza's face ———

interface Feather {
  /** The spine's start, a control point and its end (u, v); its barbs' length at the root. */
  a: [number, number];
  b: [number, number];
  c: [number, number];
  len: number;
}
const FEATHERS: Feather[] = [
  { a: [-1.4, 0.35], b: [-0.95, 0.15], c: [-0.3, 0.2], len: 0.5 },
  { a: [0.55, 1.35], b: [0.45, 0.9], c: [0.85, 0.45], len: 0.42 },
  { a: [-0.45, -1.4], b: [-0.15, -0.95], c: [0.4, -0.85], len: 0.44 },
];
/** Each spine sampled once into a polyline: its points and their running length. */
const FS = 14;
const FP = FEATHERS.map((f) => {
  const pts: [number, number][] = [];
  for (let i = 0; i <= FS; i++) {
    const t = i / FS;
    const s = 1 - t;
    pts.push([s * s * f.a[0] + 2 * s * t * f.b[0] + t * t * f.c[0], s * s * f.a[1] + 2 * s * t * f.b[1] + t * t * f.c[1]]);
  }
  const lens = [0];
  for (let i = 1; i <= FS; i++) lens.push(lens[i - 1] + len2(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, lens };
});
/** The frost at (u, v): 0 none; 1 a barb or a spine (its crystal), with how far into it (0 at its edge … 1 its
 *  middle) in FR[1] and which side of its barb faces the light in FR[2] (−1…1). */
const FR = [0, 0, 0];
function frostAt(u: number, v: number): void {
  FR[0] = 0;
  for (let k = 0; k < FEATHERS.length; k++) {
    const f = FEATHERS[k];
    const { pts, lens } = FP[k];
    // nearest point on the spine
    let best = 1e9;
    let along = 0;
    let side = 0;
    for (let i = 0; i < FS; i++) {
      const ax = pts[i][0];
      const ay = pts[i][1];
      const bx = pts[i + 1][0] - ax;
      const by = pts[i + 1][1] - ay;
      const l2 = bx * bx + by * by;
      const h = sat(((u - ax) * bx + (v - ay) * by) / l2);
      const dx = u - ax - bx * h;
      const dy = v - ay - by * h;
      const d = dx * dx + dy * dy;
      if (d < best) {
        best = d;
        along = lens[i] + h * Math.sqrt(l2);
        side = bx * dy - by * dx > 0 ? 1 : -1;
      }
    }
    const L = lens[FS];
    const d = Math.sqrt(best);
    const t = along / L;
    if (d > f.len * 1.1 || t <= 0 || t >= 1.02) continue;
    // the spine: a ridge tapering to the tip
    const sw = 0.09 * (1 - 0.5 * t);
    if (d < sw) {
      FR[0] = 1;
      FR[1] = 1 - d / sw;
      FR[2] = side;
      return;
    }
    // the barbs: straight blades swept towards the tip, shorter towards it
    const bl = f.len * (1 - 0.75 * t) * (0.85 + 0.3 * hash(k, Math.floor(along / 0.25)));
    if (d > bl) continue;
    const sweep = along - d * 0.9;
    const sp = 0.25;
    const ph = ((sweep / sp) % 1 + 1) % 1;
    const bw = 0.56 * (1 - (d / bl) * 0.6);
    if (Math.abs(ph - 0.5) < bw / 2) {
      FR[0] = 1;
      FR[1] = 1 - Math.abs(ph - 0.5) / (bw / 2);
      FR[2] = ph > 0.5 ? 1 : -1;
      return;
    }
  }
}

// ——— the scene ———
// ids: 1 the crust, 2 the cheese, 3 a pepperoni, 4 frost on the pizza, 5 the blade, 6 the handle, 7 the snow
// plinth, 9 the crock (8 unused). nearest() tells only 2 (the pizza), 5, 6, 7 and 9; shadePizza tells 1, 3 and 4.

const D = [0, 0];
/** The handle's middle (its bounding sphere's centre). */
const HMID: V3 = [(HA0[0] + HA1[0]) / 2, (HA0[1] + HA1[1]) / 2, (HA0[2] + HA1[2]) / 2];
function nearest(p: V3): void {
  let d = 1e9;
  let id = 0;
  const bb = len3(p[0] - C[0], p[1] - C[1], p[2] - C[2]) - (BL_R + 1.0);
  if (bb < 0.2) {
    local(p);
    const u = PL[0];
    const v = PL[1];
    const w = PL[2];
    const dp = pizzaD(u, v, w);
    d = dp;
    id = 2;
    const db = bladeD(u, v, w);
    if (db < d) {
      d = db;
      id = 5;
    }
    const dk = plinthD(p, w);
    if (dk < d) {
      d = dk;
      id = 7;
    }
  } else d = bb;
  const bh = len3(p[0] - HMID[0], p[1] - HMID[1], p[2] - HMID[2]) - HA_LEN / 2 - 0.3;
  const dh = bh < 0.2 ? capsule(p, HA0, HA1, HA_R) : bh;
  if (dh < d) {
    d = dh;
    id = 6;
  }
  const bc = len3(p[0] - CK[0], p[1] - CK[1], p[2] - CK[2] - 0.4) - 0.85;
  const dc = bc < 0.2 ? crockD(p) : bc;
  if (dc < d) {
    d = dc;
    id = 9;
  }
  D[0] = d;
  D[1] = id;
}
const sdf = (p: V3): number => {
  nearest(p);
  return D[0];
};

// ——— the light: the pizza, a disc of cold light ———

/** Its heart (a little above the face) and its size as a light. */
const LC: V3 = [C[0] + NF[0] * 0.55, C[1] + NF[1] * 0.55, C[2] + NF[2] * 0.55];
const LR = 1.1;
/** The pizza's light at p (normal n): a sphere's, falling with the square of the distance, on the side turned to it;
 *  stronger off its face than off its edge. */
function moonLight(p: V3, n: V3, wrap = 0): number {
  const dx = LC[0] - p[0];
  const dy = LC[1] - p[1];
  const dz = LC[2] - p[2];
  const d2 = dx * dx + dy * dy + dz * dz;
  const d = Math.sqrt(d2);
  const nl = (n[0] * dx + n[1] * dy + n[2] * dz) / d;
  const k = wrap ? sat((nl + wrap) / (1 + wrap)) : Math.max(0, nl);
  const face = -(NF[0] * dx + NF[1] * dy + NF[2] * dz) / d;
  return ((k * LR * LR) / d2) * (0.45 + 0.75 * sat(face + 0.2));
}
/** The handle's shadow: how near the ray from p to the light passes the handle (1 lit … 0 in its shade). */
function handleShade(p: V3): number {
  // closest approach of the segment p→LC to the handle's axis
  const d1: V3 = [LC[0] - p[0], LC[1] - p[1], LC[2] - p[2]];
  const d2: V3 = [HA1[0] - HA0[0], HA1[1] - HA0[1], HA1[2] - HA0[2]];
  const r: V3 = [p[0] - HA0[0], p[1] - HA0[1], p[2] - HA0[2]];
  const a = dot(d1, d1);
  const e = dot(d2, d2);
  const f = dot(d2, r);
  const c = dot(d1, r);
  const b = dot(d1, d2);
  const den = a * e - b * b;
  let s = den > 1e-9 ? sat((b * f - c * e) / den) : 0;
  let t = (b * s + f) / e;
  if (t < 0) {
    t = 0;
    s = sat(-c / a);
  } else if (t > 1) {
    t = 1;
    s = sat((b - c) / a);
  }
  const gx = p[0] + d1[0] * s - HA0[0] - d2[0] * t;
  const gy = p[1] + d1[1] * s - HA0[1] - d2[1] * t;
  const gz = p[2] + d1[2] * s - HA0[2] - d2[2] * t;
  const g = len3(gx, gy, gz);
  // the penumbra: a little wider the further the handle is from the light (the light is big)
  const far = (1 - s) * Math.sqrt(a);
  return 0.25 + 0.75 * smooth(HA_R * 0.6, HA_R + 0.12 * far, g);
}

/** The cold-light ramp: deep blue through ice-blue to past white (the tone curve rolls the top off). */
function iceCol(e: number): RGB {
  if (e < 0.25) return lerp3(hx('#030a22'), hx('#0e2f78'), e / 0.25);
  if (e < 0.5) return lerp3(hx('#0e2f78'), hx('#2e78d8'), (e - 0.25) / 0.25);
  if (e < 0.75) return lerp3(hx('#2e78d8'), hx('#9ad4ff'), (e - 0.5) / 0.25);
  if (e < 0.92) return lerp3(hx('#9ad4ff'), [330, 380, 420], (e - 0.75) / 0.17);
  return lerp3([330, 380, 420], [470, 500, 530], (e - 0.92) / 0.08);
}

// ——— shading: the pizza glows from within ———

/** The pizza's glow at a point (its local u, v, its normal n, the ray rd): 1 at its heart, falling to its rim and to
 *  the crust's far side. */
function glowAt(u: number, v: number, n: V3, rd: V3): number {
  const r = len2(u, v) / R;
  const facing = dot(n, NF);
  const nv = Math.max(0, -dot(n, rd));
  return sat(1.12 - 0.66 * r * r + 0.25 * (facing - 1) + 0.12 * (nv - 0.7));
}

function shadePizza(p: V3, rd: V3): Sample {
  const n = normalAt(sdf, p, 0.002);
  local(p);
  const u = PL[0];
  const v = PL[1];
  const w = PL[2];
  const r = len2(u, v);
  const g = glowAt(u, v, n, rd);
  // which part: a pepperoni, the crust, the cheese
  let id = 2;
  let pep = -1;
  for (let i = 0; i < PEP.length; i++) if (len2(u - PEP[i][0], v - PEP[i][1]) < PEP[i][2] + 0.004 && w > 0.08) pep = i;
  if (pep >= 0) id = 3;
  else if (r > CR_R - 0.04 && w > 0.02) id = 1;
  // the frost over it all: big feathers in hard crystals
  frostAt(u, v);
  if (FR[0] && w > 0.06) {
    // a crystal: white at its middle, a hard blue edge on one side of each barb (the side turned from the lower right)
    const lit = FR[2] * (u * 0.3 + v * 0.5) < 0 ? 1 : 0.5;
    const e = sat(g * 1.0 + 0.12) * (0.72 + 0.28 * FR[1]) * lit + 0.06;
    return { id: 4, c: mul3(iceCol(e), 1.1) };
  }
  // the frost's shadow: a crystal just towards the heart from here casts a hard blue edge outwards
  const rr = Math.max(r, 0.01);
  frostAt(u - (u / rr) * 0.045, v - (v / rr) * 0.045);
  const fsh = FR[0] ? 0.55 : 1;
  if (id === 3) {
    // the pepperoni: a deep crimson frozen dark, rimmed in rime, its cupped edge catching the glow
    const pr = PEP[pep][2];
    const q = len2(u - PEP[pep][0], v - PEP[pep][1]) / pr;
    const fat = fbm(u * 18 + pep * 3, v * 18, 2);
    let c = lerp3(hx('#2a0820'), hx('#9a2c4c'), sat(g * 1.1 - 0.15));
    c = mul3(c, (0.85 + 0.3 * smooth(0.55, 0.75, fat)) * (1 - 0.4 * smooth(0.55, 0.95, q)) * fsh);
    // rime on it, a cold bloom over the meat; its cupped lip lit hard on the side towards the heart
    c = add3(c, hx('#6a90e0'), 0.3 * g * smooth(0.45, 0.75, fbm(u * 9 + 2, v * 9, 2)));
    const lip = (-(u - PEP[pep][0]) * u - (v - PEP[pep][1]) * v) / (pr * rr);
    if (q > 0.78) c = add3(c, [300, 240, 280], smooth(0.2, 0.8, lip) * g * 0.8);
    // patches of rime on it, hard-edged
    if (fbm(u * 14 + pep * 5, v * 14, 2) > 0.64) c = lerp3(c, iceCol(sat(g * 0.95)), 0.75);
    // a hard sheen of ice on it
    const rf = reflect(rd, n);
    c = add3(c, [220, 240, 255], smooth(0.93, 0.98, rf[2]) * 0.6);
    return { id, c };
  }
  if (id === 1) {
    // the crust: baked bread under the frost, its blisters and its top glowing, its far side deep blue
    const ang = Math.atan2(v, u);
    const bl = fbm(ang * 6 + 3, w * 9 + r * 4, 3);
    const top = smooth(-0.2, 0.9, dot(n, NF));
    const e = sat(g * (0.72 + 0.35 * top) + 0.12 * (bl - 0.5) - 0.06 * smooth(0.6, 0.8, fbm(ang * 22, w * 30, 2)));
    let c = mul3(iceCol(e), fsh);
    // a hint of its bake: warm in its blisters' deeps
    c = add3(c, hx('#6a3a3a'), 0.22 * smooth(0.55, 0.75, bl) * (1 - e));
    return { id, c };
  }
  // the cheese: melted and frozen in pools with hard-set edges, sauce showing between them; each pool's slope turned
  // to the heart glows, turned away goes blue
  const ch = fbm(u * 3.5 + 7, v * 3.5, 3);
  const cx = fbm(u * 3.5 + 7.04, v * 3.5, 3) - ch;
  const cy = fbm(u * 3.5 + 7, v * 3.5 + 0.04, 3) - ch;
  const slope = (cx * -u + cy * -v) / rr / 0.04;
  const sauce = smooth(0.3, 0.26, ch);
  const alb: RGB = lerp3([1, 1, 1], [0.42, 0.58, 0.95], sauce);
  const e = sat(g * (0.84 + 0.12 * smooth(0.4, 0.7, ch)) - 0.08 * sauce + 0.3 * Math.max(-0.5, Math.min(0.5, slope)) + 0.05);
  let c = mul3(iceCol(e), fsh);
  c = [c[0] * alb[0], c[1] * alb[1], c[2] * alb[2]];
  // the set edge of each pool: a crisp line where it steps down
  if (Math.abs(ch - 0.5) < 0.008) c = mul3(c, 0.7);
  // the cheese's gloss: a hard cold sheen
  const rf = reflect(rd, n);
  c = add3(c, [180, 200, 220], smooth(0.9, 0.97, rf[2]) * 0.35);
  return { id, c };
}

function shadeBlade(p: V3): Sample {
  const n = normalAt(sdf, p, 0.002);
  local(p);
  const u = PL[0];
  const v = PL[1];
  // warm wood, grain along the handle's way; the pizza's light hard on its margin round the pizza and its edge
  const al = u * HD[0] + v * HD[1];
  const ac = -u * HD[1] + v * HD[0];
  const grain = fbm(ac * 9, al * 1.2, 3);
  let alb = lerp3(hx('#6a4024'), hx('#a8703e'), grain);
  if (Math.abs(((ac * 6 + grain * 2) % 1) - 0.5) < 0.05) alb = mul3(alb, 0.7);
  const dc = len2(u, v) - R;
  const lt = moonLight(p, n, 0.3) * 3.2 * (0.35 + 0.65 * smooth(0, 0.18, dc));
  let c = mul3(alb, 0.18 + 1.9 * lt);
  c = add3(c, hx('#bfe4ff'), Math.min(1.1, lt * 1.1));
  c = add3(c, hx('#0a1c48'), 0.35 * (1 - sat(lt * 3)));
  // rime on its edge: a crisp white crust of frost where it meets the cold
  const edge = -bladeD2(u, v);
  if (edge < 0.05) c = lerp3(c, iceCol(sat(0.35 + lt * 1.3)), 0.8);
  return { id: 5, c };
}

function shadePlinth(p: V3): Sample {
  const n = normalAt((x) => {
    local(x);
    return plinthD(x, PL[2]);
  }, p, 0.003);
  // packed snow cut by a shovel in a few big flat facets; the pizza's light hard along its top edge, falling to blue
  const ang = Math.atan2(p[1] - C[1], p[0] - C[0]);
  const fac = Math.floor(ang * 2.4 + 0.5 * fbm(p[2] * 2, ang, 2));
  const tw = (hash(fac, 3) - 0.5) * 0.5;
  const nn = norm([n[0] + tw * n[1], n[1] - tw * n[0], n[2]]);
  local(p);
  const below = -PL[2] - BL_T;
  const l = moonLight(p, nn, 0.35) * 6 * (0.3 + 0.7 * smooth(0.9, 0.0, below));
  let c = snowCol(l, 0.5);
  // the pizza's light through the snow under it: a saturated blue glowing just below the top, deep at its foot
  c = add3(c, hx('#1648c8'), smooth(0.75, 0.0, below) * (0.75 + 0.25 * hash(fac, 9)));
  if (below < 0.05) c = lerp3(c, iceCol(0.8), 0.45);
  return { id: 7, c };
}

/** The handle's length (for how far along it a point is: 0 at the blade, 1 at its end). */
const HLEN = len3(HA1[0] - HA0[0], HA1[1] - HA0[1], HA1[2] - HA0[2]);
function shadeHandle(p: V3, rd: V3): Sample {
  const n = normalAt((x) => capsule(x, HA0, HA1, HA_R), p, 0.002);
  const along = ((p[0] - HA0[0]) * HDW[0] + (p[1] - HA0[1]) * HDW[1] + (p[2] - HA0[2]) * HDW[2]) / HLEN;
  const lt = moonLight(p, n, 0.15) * 9;
  // turned ash: pale warm wood, long grain; the light a hard white stripe on its top
  const side = Math.atan2(n[2], n[0]);
  let alb = lerp3(hx('#8a5a30'), hx('#c08a50'), fbm(along * 30, side * 2, 2));
  alb = mul3(alb, 0.88 + 0.12 * Math.sin(side * 9 + along * 3));
  let c = mul3(alb, 0.16 + 2.0 * lt);
  c = add3(c, hx('#c8ecff'), Math.min(1.2, lt * 1.3));
  const rf = reflect(rd, n);
  const toL = norm([LC[0] - p[0], LC[1] - p[1], LC[2] - p[2]]);
  c = add3(c, [360, 400, 440], smooth(0.8, 0.95, dot(rf, toL)) * Math.min(1, lt * 6));
  c = add3(c, hx('#0c2050'), 0.4 * (1 - sat(lt * 4)));
  // a hard white stripe of the pizza's light along its top, rimed with frost near the blade
  c = lerp3(c, [330, 380, 430], smooth(0.5, 0.62, dot(n, toL)) * (1 - 0.5 * along));
  // rime crusted on it near the blade: hard white crystals on its top, thinning out along it
  if (n[2] > 0.1 && fbm(along * 60, side * 3, 2) > 0.45 + 0.9 * along) c = lerp3(c, iceCol(sat(0.55 + lt)), 0.85);
  return { id: 6, c };
}

const TBOX = { x: 0, y: 0, w: W, h: H };

function sample(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const t = march(sdf, EYE, rd, 3, 16, 0.0012, 140);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  nearest(p);
  const id = D[1];
  if (id === 2) return shadePizza(p, rd);
  if (id === 5) return shadeBlade(p);
  if (id === 7) return shadePlinth(p);
  if (id === 9) return shadeCrock(p, rd);
  return shadeHandle(p, rd);
}

// ——— the cave, per pixel ———

/** The cave's dome: an ellipsoid round the pizza, cut by the floor and, in front, by the bank's face (its mouth). */
const EC: V3 = [0, 0.3, -0.3];
const EA = 3.4;
const EB = 2.6;
const EH = 2.6;
const YM = -1.6;
/** The mouth's lip: how wide its rounded edge is (in the mouth's own measure). */
const LIP = 0.09;
const MS = Math.sqrt(1 - ((YM - EC[1]) / EB) ** 2);

// ——— a crock on the floor ———

/** A stoneware crock on the floor at the back left, lidded. */
const CK: V3 = [-2.45, 0.4, 0];
CK[2] = FZ0 + CK[1] * FSL;
function crockD(p: V3): number {
  const x = p[0] - CK[0];
  const y = p[1] - CK[1];
  const z = p[2] - CK[2];
  const r = len2(x, y);
  // a fat drum with a rolled shoulder, its lid a low dome with a knob
  const body = Math.max(r - 0.42 - 0.05 * Math.sin((z / 0.7) * Math.PI), Math.abs(z - 0.35) - 0.35);
  const rim = len2(r - 0.36, z - 0.7) - 0.05;
  const lid = Math.max(len3(x, y, (z - 0.66) * 2.4) - 0.4, 0.68 - z);
  const knob = len3(x, y, z - 0.88) - 0.07;
  return Math.min(body, rim, lid, knob) * 0.9;
}

function shadeCrock(p: V3, rd: V3): Sample {
  const n = normalAt(crockD, p, 0.002);
  const lt = moonLight(p, n, 0) * 9;
  const z = p[2] - CK[2];
  // salt-glazed stoneware: a warm cream body, a brown dipped top and lid, the pizza's light hard on its near side
  let alb = z > 0.5 ? lerp3(hx('#5a3418'), hx('#7a4a24'), fbm(p[0] * 9, z * 9, 2)) : lerp3(hx('#a89070'), hx('#c8b08a'), fbm(p[0] * 7, z * 7, 2));
  if (Math.abs(z - 0.5) < 0.025) alb = mul3(alb, 0.7);
  let c = mul3(alb, 0.05 + 1.3 * lt);
  c = add3(c, hx('#6ab0ff'), Math.min(0.9, lt * 0.9));
  c = add3(c, hx('#061436'), 0.6 * (1 - sat(lt * 3)));
  const rf = reflect(rd, n);
  const toL = norm([LC[0] - p[0], LC[1] - p[1], LC[2] - p[2]]);
  c = add3(c, [360, 400, 440], smooth(0.9, 0.98, dot(rf, toL)));
  // where it sits in the snow, and a band of rime round its foot
  c = mul3(c, 0.5 + 0.5 * smooth(0, 0.12, z));
  if (z < 0.1 + 0.05 * fbm(Math.atan2(p[1] - CK[1], p[0] - CK[0]) * 5, 1, 2)) c = lerp3(c, iceCol(sat(0.2 + lt * 1.2)), 0.7);
  return { id: 9, c };
}

/** The snow's colour under the pizza's light: blue down in the shade, white where it's lit. */
function snowCol(l: number, deep: number): RGB {
  let c = iceCol(sat(l));
  // snow glows blue in its hollows (the light scattered through it)
  c = add3(c, hx('#1a58d8'), deep * sat(l * 2.5) * 0.55);
  return c;
}

/** The dome's scallops: cells on the dome (by its angles), each a dish carved by a shovel. */
function cell(gx: number, gy: number): [number, number, number, number] {
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  let f1 = 9;
  let f2 = 9;
  let cx = 0;
  let cy = 0;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const px = ix + i + 0.15 + 0.7 * hash(ix + i, iy + j);
      const py = iy + j + 0.15 + 0.7 * hash(iy + j + 31, ix + i + 7);
      const d = len2(gx - px, gy - py);
      if (d < f1) {
        f2 = f1;
        f1 = d;
        cx = px;
        cy = py;
      } else if (d < f2) f2 = d;
    }
  }
  return [f1, f2, gx - cx, gy - cy];
}

function domeCol(p: V3): RGB {
  const qx = (p[0] - EC[0]) / EA;
  const qy = (p[1] - EC[1]) / EB;
  const qz = (p[2] - EC[2]) / EH;
  const n0 = norm([-qx / EA, -qy / EB, -qz / EH]);
  const th = Math.atan2(qx, qy);
  const ph = Math.asin(Math.max(-1, Math.min(1, qz)));
  // (the cells warped a little, so the scallops are dug by hand, not tiled)
  const gx = th * 2.3 + 10 + 0.45 * (fbm(th * 2, ph * 2, 2) - 0.5);
  const gy = ph * 2.5 + 10 + 0.45 * (fbm(th * 2 + 5, ph * 2 + 3, 2) - 0.5);
  const [f1, f2, ox, oy] = cell(gx, gy);
  const rw = 0.035 + 0.04 * fbm(th * 9, ph * 9, 2);
  const t1 = norm(cross([0, 0, 1], n0));
  const t2 = cross(n0, t1);
  const k = 2.2;
  const n = norm([n0[0] - k * (ox * t1[0] + oy * t2[0]), n0[1] - k * (ox * t1[1] + oy * t2[1]), n0[2] - k * (ox * t1[2] + oy * t2[2])]);
  const l = moonLight(p, n, 0) * 9;
  const deep = 1 - smooth(0.0, 0.55, f1);
  // each scallop: its side turned to the pizza lit, its hollow a deep saturated blue
  let c = snowCol(l * (0.55 + 0.45 * (1 - deep)), deep);
  c = add3(c, hx('#0c3cb0'), deep * sat(0.3 + l) * 0.55);
  // the ridge where two scallops meet: a crisp white edge where it's lit, a dark crease under it
  const ridge = f2 - f1;
  const l0 = moonLight(p, n0, 0.1) * 9;
  if (ridge < rw) c = lerp3(c, iceCol(sat(0.25 + l0 * 1.1)), smooth(rw, rw * 0.6, ridge));
  else if (ridge < rw + 0.04) c = mul3(c, 0.75 + 0.25 * smooth(rw, rw + 0.04, ridge));
  // the crease where the dome meets the floor
  const fz = floorZ(p[1]);
  c = mul3(c, 0.45 + 0.55 * smooth(0, 0.5, p[2] - fz));
  return c;
}

function floorCol(p: V3): RGB {
  // packed snow dug flat with a shovel: big shallow scoops, each lip lit hard where it faces the pizza
  const wx = 0.6 * (fbm(p[0] * 0.8, p[1] * 0.8, 2) - 0.5);
  const [f1, f2, ox, oy] = cell(p[0] * 0.8 + 20 + wx, p[1] * 1.3 + 20 - wx);
  const n = norm([FN[0] - 0.45 * ox, FN[1] - 0.45 * oy, FN[2]]);
  local(p);
  // down here the floor sees the pizza's glowing crust, not its face: the light from the near side of the crust, and
  // the blade's hard shadow where the ray to it is cut by the blade's plane inside its outline
  const pu = PL[0];
  const pv = PL[1];
  const pw = PL[2];
  const pr = Math.max(0.01, len2(pu, pv));
  const su = (pu / pr) * CR_R;
  const sv = (pv / pr) * CR_R;
  const tb = (-BL_T - pw) / (CR_W + CR_T - pw);
  const sh = tb > 0 && tb < 1 ? smooth(-0.025, 0.025, bladeD2(pu + (su - pu) * tb, pv + (sv - pv) * tb)) : 1;
  const hd = handleShade(p);
  const sx = C[0] + U[0] * su + V[0] * sv + NF[0] * (CR_W + CR_T);
  const sy = C[1] + U[1] * su + V[1] * sv + NF[1] * (CR_W + CR_T);
  const sz = C[2] + U[2] * su + V[2] * sv + NF[2] * (CR_W + CR_T);
  const dx = sx - p[0];
  const dy = sy - p[1];
  const dz = sz - p[2];
  const d2 = dx * dx + dy * dy + dz * dz;
  const crust = (Math.max(0, (n[0] * dx + n[1] * dy + n[2] * dz) / Math.sqrt(d2)) * 0.6) / (d2 + 0.3);
  const l = (moonLight(p, n, 0.05) * 5 + crust * 4) * hd * (0.1 + 0.9 * sh);
  const deep = 1 - smooth(0, 0.6, f1);
  let c = snowCol(l, 0.3 + 0.5 * deep);
  const l0 = l * 1.15;
  // a scoop's lip: lit only on its side towards the pizza (its far side a dark crease)
  const lipLit = ox * -p[0] + oy * -p[1] > 0;
  if (f2 - f1 < 0.05) c = lipLit ? lerp3(c, iceCol(sat(0.1 + l0)), 0.8 * smooth(0.05, 0.03, f2 - f1)) : mul3(c, 0.7);
  // the crock's contact shadow, thrown away from the pizza
  c = mul3(c, 0.35 + 0.65 * smooth(0.0, 0.3, len2(p[0] - CK[0] + 0.12, p[1] - CK[1]) - 0.42));
  // the crease where the floor meets the dome
  const qx = (p[0] - EC[0]) / EA;
  const qy = (p[1] - EC[1]) / EB;
  const qz = (p[2] - EC[2]) / EH;
  c = mul3(c, 0.45 + 0.55 * smooth(1, 0.85, len3(qx, qy, qz)));
  return c;
}

/** The bank's face round the mouth (and the shelf's front below it): blue-black snow, glowing faintly through near
 *  the mouth, a few big wind-carved forms; a faint cold sky fill on its tops. */
function bankCol(x: number, z: number, rho: number, below: boolean): RGB {
  const d = fbm(x * 0.7 + 2, z * 1.1, 3);
  const n: V3 = norm([(d - 0.5) * 0.8, -1, (fbm(x * 0.7 + 9, z * 1.1, 3) - 0.5) * 0.9 + 0.25]);
  const sky = sat(n[2] * 1.4 + 0.15);
  // the light through the snow near the mouth
  const glow = below ? smooth(0.6, 0, floorZ(YM) - z) : smooth(0.55, 0, rho - 1 - LIP);
  let c = lerp3(hx('#02050e'), hx('#0a1636'), sky);
  c = add3(c, hx('#123a80'), glow * 0.35);
  return c;
}

function cavePx(x: number, y: number, o: Float32Array): void {
  const rd = CAM.ray(x, y);
  const tm = (YM - EYE[1]) / rd[1];
  const mx = EYE[0] + rd[0] * tm;
  const mz = EYE[2] + rd[2] * tm;
  const fzm = floorZ(YM);
  if (mz < fzm) {
    // the shelf's front, under the mouth: its top edge rounded and lit
    const e = fzm - mz;
    if (e < 0.16) {
      const t = e / 0.16;
      const n = norm([0, -t, 1 - t]);
      const l = moonLight([mx, YM, mz], n, 0.1) * 6.5;
      put(o, add3(snowCol(l, 0.3), bankCol(mx, mz, 9, true), 0.4));
      return;
    }
    put(o, bankCol(mx, mz, 9, true));
    return;
  }
  // (its edge dug by hand: a few big lumps along it)
  const rho = len2(mx / EA, (mz - EC[2]) / EH) / MS + 0.035 * (fbm(Math.atan2(mx / EA, mz - EC[2]) * 4 + 3, 1.5, 2) - 0.5);
  if (rho > 1) {
    if (rho < 1 + LIP) {
      // the lip: its rounded edge turns from the bank's face into the cave
      const t = (rho - 1) / LIP;
      const inw = norm([-mx / (EA * EA), 0, -(mz - EC[2]) / (EH * EH)]);
      const n = norm([inw[0] * (1 - t), -t - 0.15, inw[2] * (1 - t)]);
      const l = moonLight([mx, YM, mz], n, 0.05) * 4.5;
      put(o, t > 0.85 ? mul3(bankCol(mx, mz, rho, false), 0.4) : snowCol(l, 0.2));
      return;
    }
    put(o, bankCol(mx, mz, rho, false));
    return;
  }
  // into the cave: the floor or the dome, whichever the ray meets first
  // the floor: z = FZ0 + y·FSL
  const tf = (FZ0 + EYE[1] * FSL - EYE[2]) / (rd[2] - rd[1] * FSL);
  // the dome's far side
  const ox = (EYE[0] - EC[0]) / EA;
  const oy = (EYE[1] - EC[1]) / EB;
  const oz = (EYE[2] - EC[2]) / EH;
  const dx = rd[0] / EA;
  const dy = rd[1] / EB;
  const dz = rd[2] / EH;
  const a = dx * dx + dy * dy + dz * dz;
  const b = ox * dx + oy * dy + oz * dz;
  const cc = ox * ox + oy * oy + oz * oz - 1;
  const te = (-b + Math.sqrt(Math.max(0, b * b - a * cc))) / a;
  if (tf > tm && tf < te) {
    put(o, floorCol([EYE[0] + rd[0] * tf, EYE[1] + rd[1] * tf, EYE[2] + rd[2] * tf]));
    return;
  }
  put(o, domeCol([EYE[0] + rd[0] * te, EYE[1] + rd[1] * te, EYE[2] + rd[2] * te]));
}

const PIZ_S = CAM.proj(C);
const L = keyLight({ x: PIZ_S[0], y: PIZ_S[1], col: '#7ac0ff', reach: 280, dark: '#02060f', fill: '#0c2050', hot: '#f0faff', rimCol: '#d8f0ff' });

export const FREEZER_CARD: CardSceneSpec = {
  id: 'freezer',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 150, r: 130 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, TBOX, cavePx, 1);
        L.surround(ctx, 0.6);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        traceSolid(
          ctx,
          TBOX,
          2,
          sample,
          (a, b) => (a === 0 || b === 0 ? 2.6 : a === 4 || b === 4 ? 0.7 : (a === 2 && b === 3) || (a === 3 && b === 2) ? 1.1 : 1.6),
          hex(INK),
          40,
        );
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.06, cool: 0.12, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.5),
};

registerCardScene(FREEZER_CARD);
