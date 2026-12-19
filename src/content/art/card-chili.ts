// Chili Flakes' card (Common: a still; Common batch 38, the gate's CF4, the ember blade). The card makes the peel
// burn what it hits, so the picture is a peel that burns: in a dark pizzeria's wood store at night, a peel leant
// against the log stack, its steel-shod blade dredged in chili flakes so hot they've fused into one ember skin that
// glows like a grill. No foot.
//
// Lit with the kit's lighting pass (keyLight): the ember crust is the only warm light and the brightest read
// (yellow-white at its heart, through orange to a dark red edge, its big fused flakes rimmed in char and split by
// hotter seams). Its light lands as it would: a hot pool on the thin strip of brick floor under the blade (the
// blade's contact shadow in it), red on the ends of the split logs stacked behind, facing it ring by ring, a red rim
// down the handle's grain; the blade's steel shoe heat-tinted from straw by the crust through bronze and blue to
// near-black at its edge. Smoke rises off it in two crisp inked curls. The counter-colour is the wood store's cold blue-black; the timber brown.
//
// Far to near, per pixel in one 3D scene: the store's boarded back wall, the brick floor; traced pixel by pixel with
// march.ts and inked: the split logs (end grain, bark), the peel (its beech blade, the crust's height field, the steel
// shoe, the handle); then the smoke.
//
// Scale: the blade, a big diagonal slab, about two thirds of the clear band's height.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, camera, march, normalAt, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#0a0810';
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);

// ——— the camera (world units: z up, y away from us; the floor z = 0) ———

const CAM = camera({ cx: 262, cy: 200, k: 840, pitch: (15 * Math.PI) / 180, dist: 6.2 });
const EYE = CAM.eye;

// ——— the peel: its blade's front (the steel shoe) on the bricks at the front right, leant back up to the left
// on the logs ———

/** The shoe's middle on the floor, the peel's axis (from the shoe up the handle), across it, and its face's normal. */
const P0: V3 = [0.95, -0.85, 0.05];
const PU: V3 = (() => {
  const v: V3 = [-0.86, 0.22, 0.46];
  const l = len3(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
})();
const PW: V3 = (() => {
  const l = len2(PU[0], PU[1]);
  return [-PU[1] / l, PU[0] / l, 0];
})();
/** The face's normal (up and towards us). */
const PN: V3 = (() => {
  const n: V3 = [PU[1] * PW[2] - PU[2] * PW[1], PU[2] * PW[0] - PU[0] * PW[2], PU[0] * PW[1] - PU[1] * PW[0]];
  return n[2] < 0 ? [-n[0], -n[1], -n[2]] : n;
})();
/** The blade: its length up the axis, half-width, thickness; the shoe's depth; the handle's length. */
const BL = 1.55;
const BW = 0.66;
const BT = 0.035;
const SHOE = 0.21;
const HL = 2.2;
/** The crust: where it lies on the face (along, across) and its heat's heart. */
const CR_S0 = SHOE + 0.05;
const CR_S1 = BL - 0.2;
const CR_W = BW - 0.08;
const HEART: [number, number] = [0.62, 0.05];

const pq: V3 = [0, 0, 0];
/** A world point in the peel's frame: along (from the shoe's edge), across, off the face. */
function peelF(x: number, y: number, z: number, o: V3): void {
  const qx = x - P0[0];
  const qy = y - P0[1];
  const qz = z - P0[2];
  o[0] = qx * PU[0] + qy * PU[1] + qz * PU[2];
  o[1] = qx * PW[0] + qy * PW[1] + qz * PW[2];
  o[2] = qx * PN[0] + qy * PN[1] + qz * PN[2];
}

/** Big fused flakes: a jittered grid of cells (about 0.15 across) on the face: [the distance to the cell's edge (the
 *  seam), the cell's hash, the distance to its centre]. */
function flakes(s: number, t: number): [number, number, number] {
  const k = 4.4;
  const x = s * k;
  const y = t * k;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let d1 = 9;
  let d2 = 9;
  let id = 0;
  let ax = 0;
  let ay = 0;
  let bx = 0;
  let by = 0;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const cx = ix + i + 0.1 + 0.8 * hash(ix + i, iy + j);
      const cy = iy + j + 0.1 + 0.8 * hash(iy + j + 17, ix + i);
      const e = len2(x - cx, y - cy);
      if (e < d1) {
        d2 = d1;
        bx = ax;
        by = ay;
        d1 = e;
        ax = cx;
        ay = cy;
        id = hash(ix + i + 5, iy + j + 9);
      } else if (e < d2) {
        d2 = e;
        bx = cx;
        by = cy;
      }
    }
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2;
  const nx = bx - ax;
  const ny = by - ay;
  const nl = len2(nx, ny) || 1;
  return [Math.abs(((x - mx) * nx + (y - my) * ny) / nl) / k, id, d1 / k];
}
/** The crust's mask on the face (1 inside its ragged edge). */
function crustMask(s: number, t: number): number {
  const rag = 0.06 * (fbm(s * 6 + 3, t * 6, 2) - 0.5);
  const e = Math.min(s - CR_S0, CR_S1 - s, CR_W - Math.abs(t)) + rag;
  return smooth(-0.01, 0.04, e);
}
/** The crust's height above the face: each flake a low pillow, the seams sunk. */
function crustH(s: number, t: number): number {
  const m = crustMask(s, t);
  if (m <= 0) return 0;
  const [edge, id] = flakes(s, t);
  const pillow = smooth(0, 0.05, edge);
  return m * (0.022 + 0.028 * pillow + 0.012 * id);
}

/** The blade (a rounded slab, its shoulders tapering into the neck), its crust and the handle: [blade, crust,
 *  handle]. */
function peelParts(p: V3): [number, number, number] {
  peelF(p[0], p[1], p[2], pq);
  const s = pq[0];
  const t = pq[1];
  const h = pq[2];
  // the blade's outline: rounded front corners, the shoulders narrowing to the neck past BL
  const sMid = clamp(s, 0.22, BL - 0.25);
  const bw = BW * (1 - 0.62 * smooth(BL - 0.4, BL + 0.15, s));
  const out = len2(Math.max(Math.abs(t) - bw + 0.22, 0), s - sMid) - 0.22;
  const thick = BT * (s < SHOE ? 1.25 : 1);
  const blade = Math.max(out, Math.abs(h) - thick, -s);
  // the crust: a height field over the face
  let crust = 9;
  if (s > CR_S0 - 0.05 && s < CR_S1 + 0.05 && Math.abs(t) < CR_W + 0.05 && h > -0.01 && h < 0.2) {
    const ch = crustH(s, t);
    if (ch > 0.002) crust = Math.max(h - thick - ch, thick - 0.01 - h, out + 0.02) * 0.6;
  }
  // the handle: a turned shaft from the neck
  const hs = clamp(s, BL + 0.05, BL + HL);
  const hr = 0.062 - 0.01 * smooth(BL, BL + HL, s);
  const handle = len3(s - hs, t, h) - hr;
  return [blade, crust, handle];
}

// ——— the light: the ember skin, as three points just off the face across its heat ———

const LIGHTS: V3[] = [
  [0.45, 0.0],
  [0.75, 0.05],
  [1.05, -0.05],
].map(([s, t]) => [
  P0[0] + PU[0] * s + PW[0] * t + PN[0] * 0.18,
  P0[1] + PU[1] * s + PW[1] * t + PN[1] * 0.18,
  P0[2] + PU[2] * s + PW[2] * t + PN[2] * 0.18,
]);
const LW = [1, 1.25, 0.8];
/** The ember's light at p (normal n): N·L, inverse square; `wrap` softens the terminator. */
function emberLight(p: V3, n: V3, wrap = 0): number {
  // only the face's side gets the light (the blade hides the rest)
  const side = (p[0] - P0[0]) * PN[0] + (p[1] - P0[1]) * PN[1] + (p[2] - P0[2]) * PN[2];
  const shade = smooth(-0.35, 0.05, side);
  if (shade <= 0) return 0;
  let lit = 0;
  for (let i = 0; i < 3; i++) {
    const L = LIGHTS[i];
    const dx = L[0] - p[0];
    const dy = L[1] - p[1];
    const dz = L[2] - p[2];
    const d2 = dx * dx + dy * dy + dz * dz;
    const nl = (n[0] * dx + n[1] * dy + n[2] * dz) / Math.sqrt(d2);
    const k = wrap ? clamp((nl + wrap) / (1 + wrap), 0, 1) : Math.max(0, nl);
    if (k <= 0) continue;
    lit += (LW[i] * 0.9 * k * shade) / (1 + 2.6 * d2);
  }
  return lit;
}
/** The ember's warm colour on a material (red-orange, deep). */
const emberOn = (alb: RGB, lit: number, amb: number, fill: RGB): RGB => [
  alb[0] * (amb + 4.2 * lit) + fill[0] * amb,
  alb[1] * (amb + 1.7 * lit) + fill[1] * amb,
  alb[2] * (amb + 0.6 * lit) + fill[2] * amb,
];
const FILL: RGB = [14, 22, 46];
/** The night's cold, faint, from a high window off to the left. */
const SKY_D: V3 = [-0.55, -0.2, 0.8];

// ——— the store: the boarded back wall and the brick floor, per pixel ———

const WALL_Y = 2.4;

function backPx(x: number, y: number, o: Float32Array): void {
  const d = CAM.ray(x, y);
  let c: RGB;
  const tf = d[2] < 0 ? -EYE[2] / d[2] : 1e9;
  const tw = (WALL_Y - EYE[1]) / d[1];
  if (tf < tw) {
    const p: V3 = [EYE[0] + d[0] * tf, EYE[1] + d[1] * tf, 0];
    c = bricks(p);
  } else {
    const p: V3 = [EYE[0] + d[0] * tw, WALL_Y, EYE[2] + d[2] * tw];
    c = boards(p);
  }
  put(o, c);
}

/** The floor: big old bricks laid in a running bond, their arrises worn, the ember's pool hot on them with the peel's
 *  shadow, cold away from it. */
function bricks(p: V3): RGB {
  const u = p[0];
  const v = p[1];
  const bh = 0.3;
  const bw = 0.62;
  const row = Math.floor(v / bh);
  const off = (row & 1) * bw * 0.5;
  const col = Math.floor((u + off) / bw);
  const fu = (u + off) / bw - col;
  const fv = v / bh - row;
  const ed = Math.min(fu * bw, (1 - fu) * bw, fv * bh, (1 - fv) * bh);
  const id = hash(col, row + 3);
  let alb: RGB = lerp3([92, 46, 34], [140, 74, 52], 0.5 * id + 0.5 * fbm(u * 3 + id * 9, v * 3, 3));
  alb = mul3(alb, 0.85 + 0.25 * fbm(u * 10, v * 10, 2));
  // each brick's face a little domed, so the light picks its edges
  const dome = smooth(0, 0.06, ed);
  const n: V3 = [0, 0, 1];
  const lit = emberLight(p, n) * (0.75 + 0.25 * dome);
  let c = emberOn(alb, lit * 1.25, 0.18, FILL);
  if (ed < 0.018) c = mul3(c, 0.3);
  else if (ed < 0.04) c = add3(c, [200, 70, 30], 0.5 * lit * (1 - (ed - 0.018) / 0.022));
  // the peel's contact: its shoe and its shadow under it
  peelF(p[0], p[1], p[2], pq);
  const under = Math.max(Math.abs(pq[1]) - BW, -pq[0], pq[0] - BL - 0.1);
  c = mul3(c, 0.35 + 0.65 * smooth(-0.15, 0.1, under));
  return c;
}

/** The back wall: wide, rough-sawn vertical boards, cold blue-black, a batten across them. */
function boards(p: V3): RGB {
  const u = p[0];
  const v = p[2];
  const bw = 0.42;
  const col = Math.floor(u / bw);
  const fu = u / bw - col;
  const id = hash(col, 11);
  let alb: RGB = lerp3([52, 40, 34], [86, 64, 50], 0.5 * id + 0.5 * fbm(u * 2, v * 0.6 + id * 9, 3));
  alb = mul3(alb, 0.85 + 0.25 * fbm(u * 30, v * 1.5 + id, 2));
  const n: V3 = [0, -1, 0];
  const lit = emberLight(p, n, 0.2);
  const sky = 0.4;
  let c = emberOn(alb, lit * 1.2, 0.13 + 0.2 * sky, FILL);
  const gap = Math.min(fu, 1 - fu) * bw;
  if (gap < 0.012) c = mul3(c, 0.2);
  if (Math.abs(v - 2.1) < 0.09) c = mul3(c, Math.abs(v - 2.1) > 0.075 ? 0.3 : 1.2);
  return c;
}

// ——— the logs: split rounds stacked end-on behind, traced ———

interface Log {
  /** Its end's centre (the end faces us at y = c[1]), radius, how it's split (an angle: the half-plane kept is the
   *  side its normal points to; 9 for a whole round), its length back. */
  c: V3;
  r: number;
  split: number;
  len: number;
  /** The split's normal: cos and sin of `split`. */
  cs: number;
  sn: number;
}
const LOGS: Log[] = (
  [
    { c: [-1.5, 0.75, 0.36], r: 0.36, split: 9, len: 1.5 },
    { c: [-0.78, 0.7, 0.33], r: 0.34, split: 2.6, len: 1.5 },
    { c: [-0.08, 0.72, 0.38], r: 0.38, split: 9, len: 1.5 },
    { c: [0.7, 0.76, 0.34], r: 0.35, split: -2.2, len: 1.5 },
    { c: [1.42, 0.72, 0.36], r: 0.37, split: 9, len: 1.5 },
    { c: [2.15, 0.74, 0.33], r: 0.34, split: 1.0, len: 1.5 },
    { c: [-1.15, 0.86, 0.98], r: 0.33, split: 9, len: 1.4 },
    { c: [-0.44, 0.84, 1.0], r: 0.34, split: -0.6, len: 1.4 },
    { c: [0.3, 0.88, 1.02], r: 0.35, split: 9, len: 1.4 },
    { c: [1.05, 0.86, 0.99], r: 0.33, split: 2.2, len: 1.4 },
    { c: [1.8, 0.88, 0.98], r: 0.34, split: 9, len: 1.4 },
    { c: [-0.8, 0.98, 1.6], r: 0.33, split: 1.6, len: 1.3 },
    { c: [-0.05, 1.0, 1.62], r: 0.34, split: 9, len: 1.3 },
    { c: [0.7, 0.98, 1.6], r: 0.33, split: -1.4, len: 1.3 },
    { c: [1.45, 1.0, 1.58], r: 0.32, split: 9, len: 1.3 },
  ] as Omit<Log, 'cs' | 'sn'>[]
).map((g) => ({ ...g, cs: Math.cos(g.split), sn: Math.sin(g.split) }));
/** A log's distance: a round along y (its end at c[1], running back), cut flat where it's split. */
function logD(g: Log, p: V3): number {
  const dx = p[0] - g.c[0];
  const dz = p[2] - g.c[2];
  // the bark a little lumpy round it
  const a = Math.atan2(dz, dx);
  const r = g.r * (1 + 0.04 * Math.sin(a * 5 + g.c[0] * 7));
  let d = len2(dx, dz) - r;
  if (g.split < 8) d = Math.max(d, -(dx * g.cs + dz * g.sn) - 0.02 * r);
  const dy = Math.max(g.c[1] - p[1], p[1] - g.c[1] - g.len);
  return Math.max(d, dy) - 0.012;
}
/** End grain: rings round the pith, radial checks, the bark's dark band; the split's flat face rough. Bark on the
 *  sides. Lit red by the ember on the faces turned to it, the store's cold on the rest. */
function shadeLog(i: number, p: V3, n: V3, d: V3): RGB {
  const g = LOGS[i];
  const dx = p[0] - g.c[0];
  const dz = p[2] - g.c[2];
  const r = len2(dx, dz);
  const a = Math.atan2(dz, dx);
  const end = n[1] < -0.7;
  const bark = r > g.r * 0.88 && !end ? 1 : end ? smooth(g.r * 0.86, g.r * 0.92, r) : 0;
  let alb: RGB;
  if (end) {
    // the rings, wandering a little; the heartwood darker
    const rr = r + 0.012 * Math.sin(a * 3 + i);
    const ring = 0.5 + 0.5 * Math.sin((rr / g.r) * 34 + i);
    alb = lerp3([96, 64, 40], [132, 94, 60], ring * 0.6 + 0.4 * fbm(dx * 9, dz * 9, 2));
    alb = lerp3(alb, [130, 84, 50], 0.5 * smooth(0.45 * g.r, 0.1 * g.r, r));
    // radial checks
    const ck = Math.abs(((a / Math.PI + 1) * 3.5 + 0.3 * fbm(r * 8, i, 2)) % 1 - 0.5);
    if (ck < 0.025 && r > 0.2 * g.r && r < 0.8 * g.r) alb = mul3(alb, 0.4);
    alb = lerp3(alb, [52, 34, 26], bark);
  } else if (bark) {
    // bark: deep furrows along the log
    const fur = fbm(a * 9 + i, p[1] * 3, 3);
    alb = lerp3([34, 24, 20], [80, 60, 46], fur);
  } else {
    // the split face: rough fibres along the log
    alb = lerp3([100, 68, 42], [136, 96, 62], fbm(p[1] * 2 + i, (dx + dz) * 20, 3));
  }
  const lit = emberLight(p, n, 0.1);
  const sky = Math.max(0, n[0] * SKY_D[0] + n[1] * SKY_D[1] + n[2] * SKY_D[2]);
  let c = emberOn(alb, lit * 0.55, 0.13 + 0.36 * sky, FILL);
  // the rim: the ember's red catching the edges turned to it
  const nv = Math.max(0, -(n[0] * d[0] + n[1] * d[1] + n[2] * d[2]));
  c = add3(c, [340, 80, 28], Math.min(1, lit * 2.2) * (1 - nv) ** 1.6);
  // further back into the stack, darker
  c = mul3(c, 1 - 0.55 * smooth(0.0, 0.5, p[1] - g.c[1]));
  return c;
}

// ——— the peel's shading ———

/** The crust: one glowing ember skin of fused flakes. The heat runs from the heart (yellow-white) out through
 *  orange-red to a dark red at its ragged edge; each flake a little charred at its rim, the seams between them hotter;
 *  the odd pale seed glowing gold. Hot values past 255 on purpose (put()'s shoulder takes them to white). */
function shadeCrust(s: number, t: number, n: V3, d: V3): RGB {
  const [edge, id, cd] = flakes(s, t);
  const hr = len2((s - HEART[0]) / 0.62, (t - HEART[1]) / 0.5);
  const heat = clamp(1.3 - 0.9 * hr, 0, 1) * (0.88 + 0.2 * id) * smooth(0, 0.05, crustMask(s, t) - 0.3);
  // each flake a curled chip: hotter in its middle, its curled rim a touch darker; the skin glows as one
  const flakeHot = smooth(0.0, 0.06, edge) * (0.8 + 0.2 * smooth(0.14, 0.03, cd));
  const k = heat * (0.78 + 0.22 * flakeHot) + 0.06 * (fbm(s * 9, t * 9, 2) - 0.5);
  let c: RGB =
    k < 0.35
      ? lerp3([60, 10, 6], [260, 44, 12], k / 0.35)
      : k < 0.7
        ? lerp3([260, 44, 12], [480, 140, 28], (k - 0.35) / 0.35)
        : lerp3([480, 140, 28], [640, 500, 260], (k - 0.7) / 0.3);
  // each flake's curled lip: lit hot on the side towards the heart, a dark crescent under it on the far side
  if (edge < 0.03 && edge > 0.007) {
    const dir = (fbm(s * 4.4 + 0.5, t * 4.4, 1) - 0.5) * 2;
    c = dir > 0 ? add3(c, [200, 90, 30], 0.6 * heat * (1 - edge / 0.03)) : mul3(c, 0.72 + 0.28 * (edge / 0.03));
  }
  // the seams between the fused flakes: thin, a little hotter (the heat showing through), cooler at the skin's edge
  if (edge < 0.007) c = heat > 0.4 ? add3(c, [220, 120, 40], heat * (1 - edge / 0.007)) : mul3(c, 0.6);
  // seeds: pale and gold-hot
  const sd = fbm(s * 40 + 7, t * 40, 1);
  if (sd > 0.9 && id > 0.7) c = lerp3(c, [560, 380, 140], 0.6 * heat + 0.1);
  // a glassy gloss on the fused skin: the night's window in it, faint
  const nv = Math.max(0, -(n[0] * d[0] + n[1] * d[1] + n[2] * d[2]));
  c = add3(c, [40, 40, 70], 0.25 * (1 - nv) ** 3);
  return c;
}
/** The shoe's temper colours, from the crust's edge to the blade's. */
const SHOE_STOPS: RGB[] = [
  [236, 196, 116],
  [190, 120, 60],
  [130, 60, 110],
  [56, 84, 190],
  [44, 64, 120],
  [26, 28, 36],
];
/** The steel shoe: heat-tinted from the crust's edge to the blade's: straw, bronze, purple, blue, near-black. */
function shadeShoe(s: number, p: V3, n: V3, d: V3): RGB {
  const u = clamp(1 - s / SHOE, 0, 1);
  const stops = SHOE_STOPS;
  const f = u * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(f));
  let alb = lerp3(stops[i], stops[i + 1], f - i);
  // brushed along it
  alb = mul3(alb, 0.88 + 0.2 * fbm(p[0] * 60, p[1] * 3, 2));
  const lit = emberLight(p, n, 0.3);
  const nv = Math.max(0, -(n[0] * d[0] + n[1] * d[1] + n[2] * d[2]));
  let c: RGB = [alb[0] * (0.35 + 1.1 * lit), alb[1] * (0.35 + 0.9 * lit), alb[2] * (0.35 + 0.8 * lit)];
  // steel's gloss: the crust's glow mirrored along it, and a cold edge
  c = add3(c, [420, 160, 60], 0.5 * smooth(0.5, 1, 1 - nv) * smooth(SHOE, SHOE * 0.4, s));
  c = add3(c, [90, 110, 170], 0.5 * (1 - nv) ** 3);
  return c;
}
/** The blade's beech round the crust, scorched dark near it; the handle's grain, a red rim of the ember along it. */
function shadeWood(handle: boolean, p: V3, n: V3, d: V3): RGB {
  peelF(p[0], p[1], p[2], pq);
  const gr = handle ? fbm(pq[0] * 1.2 + 9, pq[1] * 110 + pq[2] * 110, 3) : fbm(pq[0] * 2.4 + 9, pq[1] * 30, 3);
  let alb: RGB = handle ? lerp3([96, 58, 30], [178, 124, 72], gr * gr * 1.3) : lerp3([128, 82, 44], [196, 142, 86], gr);
  if (!handle) {
    // scorched round the crust, toasted on the margin
    const gap = Math.min(Math.abs(Math.abs(pq[1]) - CR_W), Math.abs(pq[0] - CR_S1), Math.abs(pq[0] - CR_S0));
    const near = smooth(0.12, 0.0, gap);
    alb = lerp3(alb, [40, 18, 10], 0.75 * near);
    alb = mul3(alb, 0.6);
  }
  const lit = emberLight(p, n, 0.35) * (handle ? 1 : 0.35);
  const sky = Math.max(0, n[0] * SKY_D[0] + n[1] * SKY_D[1] + n[2] * SKY_D[2]);
  let c = emberOn(alb, lit, handle ? 0.08 + 0.4 * sky * sky : 0.14 + 0.32 * sky, FILL);
  const nv = Math.max(0, -(n[0] * d[0] + n[1] * d[1] + n[2] * d[2]));
  // the red rim on the side turned to the blade, falling off up the handle
  const fres = (1 - nv) ** 2;
  c = add3(c, [460, 110, 40], fres * Math.min(1.2, lit * 4));
  c = add3(c, [50, 70, 130], 0.4 * fres * (1 - Math.min(1, lit * 4)));
  return c;
}

// ——— tracing ———

const ID_BLADE = 1;
const ID_CRUST = 2;
const ID_SHOE = 3;
const ID_HANDLE = 4;
const ID_LOG = 20;

/** The peel's bounding box in its own frame (along, across, off the face): the blade, its crust and the handle. */
const BOX_LO: V3 = [-0.02, -(BW + 0.04), -0.09];
const BOX_HI: V3 = [BL + HL + 0.08, BW + 0.04, 0.17];
const EYE_Q: V3 = [0, 0, 0];
const dq: V3 = [0, 0, 0];
peelF(EYE[0], EYE[1], EYE[2], EYE_Q);
/** Where a ray enters and leaves the peel's box ([-1, -1] if it misses). */
function boxIO(d: V3): [number, number] {
  dq[0] = d[0] * PU[0] + d[1] * PU[1] + d[2] * PU[2];
  dq[1] = d[0] * PW[0] + d[1] * PW[1] + d[2] * PW[2];
  dq[2] = d[0] * PN[0] + d[1] * PN[1] + d[2] * PN[2];
  let t0 = 0;
  let t1 = 1e9;
  for (let i = 0; i < 3; i++) {
    const inv = 1 / dq[i];
    let a = (BOX_LO[i] - EYE_Q[i]) * inv;
    let b = (BOX_HI[i] - EYE_Q[i]) * inv;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
    // (also a miss for the NaN of a ray lying exactly in a face's plane)
    if (!(t0 < t1)) return [-1, -1];
  }
  return [t0, t1];
}
const peelSdf = (p: V3): number => {
  const [b, c, h] = peelParts(p);
  return Math.min(b, c, h);
};

function sample(x: number, y: number): Sample | null {
  const d = CAM.ray(x, y);
  const [t0, t1] = boxIO(d);
  if (t0 < 0) return null;
  const t = march(peelSdf, EYE, d, t0, t1, 0.0008, 180);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
  const n = normalAt(peelSdf, p, 0.0012);
  // (peelParts leaves the point's peel frame in pq)
  const [b, c, h] = peelParts(p);
  const s = pq[0];
  const tt = pq[1];
  if (h < b && h < c) return { id: ID_HANDLE, c: shadeWood(true, p, n, d) };
  if (c <= b) return { id: ID_CRUST, c: shadeCrust(s, tt, n, d) };
  if (s < SHOE) return { id: ID_SHOE, c: shadeShoe(s, p, n, d) };
  // the blade's face inside the crust's ragged edge is the crust's (a thin skin there)
  if (pq[2] > 0 && crustMask(s, tt) > 0.5) return { id: ID_CRUST, c: shadeCrust(s, tt, n, d) };
  return { id: ID_BLADE, c: shadeWood(false, p, n, d) };
}
function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (lo === 0) return 3.2;
  if (lo === ID_BLADE && hi === ID_CRUST) return 1.6;
  if (lo === ID_BLADE && hi === ID_SHOE) return 1.8;
  if (lo === ID_BLADE && hi === ID_HANDLE) return 1.6;
  return 2.2;
}

function logSample(x: number, y: number): Sample | null {
  const d = CAM.ray(x, y);
  let best = 1e9;
  let bi = -1;
  for (let i = 0; i < LOGS.length; i++) {
    const g = LOGS[i];
    // the round's end face first (most of what's seen), then its sides
    const te = (g.c[1] - EYE[1]) / d[1];
    const ex = EYE[0] + d[0] * te - g.c[0];
    const ez = EYE[2] + d[2] * te - g.c[2];
    if (len2(ex, ez) < g.r * 2.4 && te - 0.05 < best) {
      const t = march((p) => logD(g, p), EYE, d, te - 0.05, te + g.len, 0.0008, 60);
      if (t > 0 && t < best) {
        best = t;
        bi = i;
      }
    }
  }
  if (bi < 0) return null;
  const g = LOGS[bi];
  const p: V3 = [EYE[0] + d[0] * best, EYE[1] + d[1] * best, EYE[2] + d[2] * best];
  const n = normalAt((q) => logD(g, q), p, 0.0015);
  return { id: ID_LOG + bi, c: shadeLog(bi, p, n, d) };
}
const logInk = (a: number, b: number): number => (a && b ? 2.2 : 2.6);

// ——— the smoke: a few crisp inked curls off the crust ———

function smoke(ctx: Ctx): void {
  // two curls: [where on the crust (along, across), which way it leans, how high it rises]
  const curls: [number, number, number, number][] = [
    [0.55, 0.12, 1, 70],
    [1.0, -0.15, -1, 84],
  ];
  ctx.save();
  for (const [s, t, dir, hgt] of curls) {
    const w: V3 = [
      P0[0] + PU[0] * s + PW[0] * t + PN[0] * 0.08,
      P0[1] + PU[1] * s + PW[1] * t + PN[1] * 0.08,
      P0[2] + PU[2] * s + PW[2] * t + PN[2] * 0.08,
    ];
    const [x0, y0] = CAM.proj(w);
    // a wisp rising in a lazy S, swaying twice, tapering out at its top
    const N = 40;
    const cx: number[] = [];
    const cy: number[] = [];
    const hw: number[] = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      cx.push(x0 + dir * (11 * Math.sin(u * 2 * Math.PI * 1.1) * (0.4 + u) + 6 * u));
      cy.push(y0 - hgt * u);
      hw.push(0.8 + 8.2 * Math.sin(Math.PI * Math.min(1, u * 1.6 + 0.05)) ** 0.6 * (1 - u) ** 0.5);
    }
    // the ribbon's outline as a polygon: left side up, right side down
    const side = (k: number): [number, number][] => {
      const out: [number, number][] = [];
      for (let i = 0; i <= N; i++) {
        const a = Math.max(0, i - 1);
        const b2 = Math.min(N, i + 1);
        let tx = cx[b2] - cx[a];
        let ty = cy[b2] - cy[a];
        const l = Math.hypot(tx, ty) || 1;
        tx /= l;
        ty /= l;
        out.push([cx[i] - ty * hw[i] * k, cy[i] + tx * hw[i] * k]);
      }
      return out;
    };
    const L1 = side(1);
    const R1 = side(-1).reverse();
    const shape = (): void => {
      ctx.beginPath();
      [...L1, ...R1].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
    };
    // ink, then the smoke's body: lit red-grey low, cold blue-grey high, a hot edge on the side to the crust
    ctx.lineJoin = 'round';
    shape();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    const g = ctx.createLinearGradient(0, y0, 0, y0 - hgt - 12);
    g.addColorStop(0, '#e88a68');
    g.addColorStop(0.45, '#9a88a0');
    g.addColorStop(1, '#64729a');
    ctx.fillStyle = g;
    shape();
    ctx.fill();
    // a lighter band down its middle (its lit roll)
    ctx.strokeStyle = 'rgba(255,190,160,0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx[2] - dir * 1.2, cy[2]);
    for (let i = 3; i < N - 4; i++) ctx.lineTo(cx[i] - dir * 1.2, cy[i]);
    ctx.stroke();
  }
  ctx.restore();
}

const [LX, LY] = CAM.proj(LIGHTS[1]);
const L = keyLight({
  x: LX,
  y: LY,
  col: '#ff5a24',
  reach: 300,
  dark: '#070814',
  fill: '#1c2650',
  hot: '#ffe2b0',
  rimCol: '#ff9a60',
});

export const CHILI_CARD: CardSceneSpec = {
  id: 'chili',
  frame: 'window',
  motion: 'still',
  focus: { x: 300, y: 165, r: 115 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, backPx);
        traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, logSample, logInk, hex(INK));
        L.surround(ctx, 0.25);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 3, sample, inkW, hex(INK), 110);
        smoke(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.1, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.5),
};

registerCardScene(CHILI_CARD);
