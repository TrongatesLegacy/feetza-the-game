// Rubberneck's card (Common: a still; Common batch 32, the gate's RU1, the giraffe). The card makes the wave events
// count for more, so the picture is someone who can't look away from them: over a zoo's high wooden fence at golden
// hour a giraffe cranes its neck to stare goggle-eyed at a golden seagull and a tip balloon drifting past, its ears
// pricked. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the low sun, out of frame on the left and a little in
// front, so the giraffe's face and the near side of its neck take it full (a hard gold rim down its near edge, a firm
// terminator, the violet sky's fill on its far side): a full warm-to-cool range across the neck's roundness. The
// gull and the balloon are small in the top-left corner but glow gold, and their gold catches the giraffe's eyes and
// muzzle. Behind, the zoo's trees in shade (crisp leaf clumps, gold only on their sunward edges) and a brushed
// golden-hour sky; in front, the fence's top as a thin lit band.
//
// Far to near: the sky (pixel by pixel, brushed: stroke texture, cloud banks lit from below), the sun's glow at the
// left edge; the trees (pixel by pixel: leaf clumps on a jittered grid, each leaf lit on its sunward edge); then traced
// pixel by pixel with march.ts, every edge inked: the neck (a tapering tube along a curve, its patches a 3D Voronoi
// wrapped on it, crisp cream lines between), the mane, the head (cranium, muzzle, ossicones with dark tufts, pricked
// ears), the goggle eyes (glossy, the pupils on the gull, crisp catchlights); then the lashes, the fence and the
// flyers.
//
// Scale: the head and neck rise from the fence at the lower right to the head at upper middle (y 40-300, the head
// about 150 wide), inside the shop's 1.3:1 crop; the gull and balloon in the crop's top-left corner.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, cross, dot, march, norm, normalAt, reflect, sub, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const TAU = Math.PI * 2;
const smin = (a: number, b: number, k: number): number => {
  const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k));
  return b + (a - b) * h - k * h * (1 - h);
};

const W = 560;
const H = 300;
const INK = '#1a0e10';

// ——— the camera (world units: z up, y away from us; 100 card units a world unit at the giraffe) ———

const CAM = camera({ cx: 280, cy: 165, k: 1360, pitch: 0, dist: 12 });

/** The sun: low on the left, a little in front of the giraffe and above. */
const SUN = norm([-0.72, -0.48, 0.5]);
const SUN_C = hx('#ffc878');
/** The sky's fill from above and to the right: a cool violet. */
const SKY_D = norm([0.45, -0.25, 0.85]);

/** The flyers on the card (top left) and the gull in the world (its gold lights the face). */
const GULL_S: [number, number] = [108, 64];
const BAL_S: [number, number] = [150, 30];
const GULL_W: V3 = [-1.72, -0.4, 0.86];

// ——— the head ———

/** The head's middle (the cranium's) and its frame: F forward to the muzzle (left, towards us, a little up), U up, S to
 *  its right (away from us). */
const HC: V3 = [0.16, -0.2, 0.5];
const F = norm([-0.86, -0.38, 0.24]);
const U = (() => {
  const u0: V3 = [0.22, 0, 1];
  return norm(addV(u0, F, -dot(u0, F)));
})();
const S = cross(F, U);
/** A world point in the head's frame: [forward, side (+ away from us), up]. */
function hLocal(p: V3): V3 {
  const q = sub(p, HC);
  return [dot(q, F), dot(q, S), dot(q, U)];
}
const hWorld = (a: number, b: number, c: number): V3 => addV(addV(addV(HC, F, a), S, b), U, c);

function ellL(q: V3, c: V3, r: V3): number {
  const x = (q[0] - c[0]) / r[0];
  const y = (q[1] - c[1]) / r[1];
  const z = (q[2] - c[2]) / r[2];
  return (Math.sqrt(x * x + y * y + z * z) - 1) * Math.min(r[0], r[1], r[2]);
}
function segL(q: V3, a: V3, b: V3): [number, number] {
  const ab: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * ab[0] + (q[1] - a[1]) * ab[1] + (q[2] - a[2]) * ab[2]) / dot(ab, ab)));
  return [len3(q[0] - a[0] - ab[0] * t, q[1] - a[1] - ab[1] * t, q[2] - a[2] - ab[2] * t), t];
}

/** The skull: cranium, a long muzzle and its soft bulbous end, the cheek, the brow over the eyes. */
function skullD(q: V3): number {
  let m = ellL(q, [0, 0, 0], [0.42, 0.31, 0.34]);
  m = smin(m, ellL(q, [0.62, 0, -0.1], [0.5, 0.2, 0.21]), 0.26);
  m = smin(m, ellL(q, [1.0, 0, -0.1], [0.17, 0.18, 0.19]), 0.16);
  m = smin(m, ellL(q, [0.18, 0, -0.17], [0.34, 0.25, 0.2]), 0.1);
  // the brow over each eye
  for (const s of [-1, 1]) m = smin(m, ellL(q, [0.14, s * 0.2, 0.2], [0.16, 0.12, 0.08]), 0.06);
  return m;
}
/** The eyes: big goggling spheres on the sides of the head. */
const EYE_R = 0.15;
const EYES: V3[] = [
  [0.17, -0.27, 0.12],
  [0.17, 0.27, 0.12],
];
function eyeD(q: V3): number {
  return Math.min(len3(q[0] - EYES[0][0], q[1] - EYES[0][1], q[2] - EYES[0][2]), len3(q[0] - EYES[1][0], q[1] - EYES[1][1], q[2] - EYES[1][2])) - EYE_R;
}
/** The ossicones: two horns of skin back on the crown, each a dark tuft on its top. */
const OSS: [V3, V3][] = [
  [
    [-0.1, -0.14, 0.24],
    [-0.24, -0.2, 0.64],
  ],
  [
    [-0.1, 0.14, 0.24],
    [-0.24, 0.2, 0.64],
  ],
];
function ossD(q: V3): number {
  let m = 9;
  for (const [a, b] of OSS) {
    const [d, t] = segL(q, a, b);
    m = Math.min(m, d - (0.065 - 0.012 * t));
  }
  return m;
}
function tuftD(q: V3): number {
  let m = 9;
  for (const [, b] of OSS) m = Math.min(m, ellL(q, [b[0], b[1], b[2] + 0.02], [0.1, 0.1, 0.085]));
  return m;
}
/** The ears: pricked, leaf-shaped, out and up from behind the eyes, each cupped forward. */
interface Ear {
  c: V3;
  a: V3; // its long axis
  w: V3; // across it
  n: V3; // its thin axis (its cup faces -n... forward)
}
const EARS: Ear[] = [-1, 1].map((s) => {
  const a = norm([-0.3, s * 0.82, 0.48]);
  const nn = norm(cross(a, [0, 0, 1]));
  const n0: V3 = norm(addV(nn, [1, 0, 0], 0.6 * s));
  const n = norm(addV(n0, a, -dot(n0, a)));
  const w = cross(n, a);
  return { c: [-0.2 + a[0] * 0.3, s * 0.3 + a[1] * 0.3, 0.2 + a[2] * 0.3], a, w, n };
});
function earD(q: V3): number {
  let m = 9;
  for (const e of EARS) {
    const r = sub(q, e.c);
    const la = dot(r, e.a);
    const lw = dot(r, e.w);
    const ln = dot(r, e.n);
    // a leaf: wide in its middle, pointed at its tip, a little cupped
    const along = la / 0.3;
    const wid = 0.12 * Math.max(0.05, 1 - along * along) * (along > 0 ? 1 - 0.25 * along : 1);
    const cup = 0.03 * (lw / 0.12) ** 2;
    const d = Math.max(Math.abs(la) - 0.3, Math.abs(lw) - wid, Math.abs(ln - cup) - 0.035);
    m = Math.min(m, d * 0.8);
  }
  return m;
}

// ——— the neck ———

function catmull3(p: V3[], n: number): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[Math.min(p.length - 1, i + 2)];
    for (let s = 0; s < n; s++) {
      const t = s / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number): number => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1]), f(p0[2], p1[2], p2[2], p3[2])]);
    }
  }
  out.push(p[p.length - 1]);
  return out;
}
/** The neck's spine from behind the head down behind the fence, its radius along it. */
const NECK = catmull3([hWorld(-0.22, 0.02, -0.18), [0.66, 0.05, -0.14], [1.12, 0.18, -0.86], [1.4, 0.3, -1.9]], 6);
const NECK_R = NECK.map((_, i) => 0.25 + 0.13 * (i / (NECK.length - 1)) ** 1.2);
/** The neck's back (up and to the right of its spine, away from the head): where the mane runs. */
const MANE = NECK.map((p, i) => {
  const a = NECK[Math.max(0, i - 1)];
  const b = NECK[Math.min(NECK.length - 1, i + 1)];
  const t = norm(sub(b, a));
  const back = norm([-t[2], 0.15, t[0]]);
  return addV(p, back, -NECK_R[i] * 0.9);
});
/** A chain of round-cone segments laid out flat for the hot path (no arrays made per call): each segment's start, its
 *  vector, its squared length, its radii, and its bound (its middle, and half its length plus its radius and `pad`). */
interface Chain {
  a: Float64Array;
  ab: Float64Array;
  l2: Float64Array;
  r0: Float64Array;
  r1: Float64Array;
  mid: Float64Array;
  bnd: Float64Array;
  n: number;
}
function chain(pts: V3[], rad: (i: number) => number, pad: number): Chain {
  const n = pts.length - 1;
  const c: Chain = { a: new Float64Array(n * 3), ab: new Float64Array(n * 3), l2: new Float64Array(n), r0: new Float64Array(n), r1: new Float64Array(n), mid: new Float64Array(n * 3), bnd: new Float64Array(n), n };
  for (let i = 0; i < n; i++) {
    const A = pts[i];
    const B = pts[i + 1];
    for (let k = 0; k < 3; k++) {
      c.a[i * 3 + k] = A[k];
      c.ab[i * 3 + k] = B[k] - A[k];
      c.mid[i * 3 + k] = (A[k] + B[k]) / 2;
    }
    c.l2[i] = (B[0] - A[0]) ** 2 + (B[1] - A[1]) ** 2 + (B[2] - A[2]) ** 2;
    c.r0[i] = rad(i);
    c.r1[i] = rad(i + 1);
    c.bnd[i] = Math.sqrt(c.l2[i]) / 2 + Math.max(c.r0[i], c.r1[i]) + pad;
  }
  return c;
}
const NECK_C = chain(NECK, (i) => NECK_R[i], 0.05);
const MANE_C = chain(MANE.slice(1), () => 0.075, 0.05);
/** The nearest distance to a chain at (x, y, z), and where along it (0…1); `at` written to CH_AT. */
let CH_AT = 0;
function chainD(c: Chain, x: number, y: number, z: number): number {
  let m = 9;
  let at = 0;
  for (let i = 0; i < c.n; i++) {
    const i3 = i * 3;
    const mx = x - c.mid[i3];
    const my = y - c.mid[i3 + 1];
    const mz = z - c.mid[i3 + 2];
    const lim = m + c.bnd[i];
    if (lim > 0 && mx * mx + my * my + mz * mz > lim * lim) continue;
    const px = x - c.a[i3];
    const py = y - c.a[i3 + 1];
    const pz = z - c.a[i3 + 2];
    const bx = c.ab[i3];
    const by = c.ab[i3 + 1];
    const bz = c.ab[i3 + 2];
    let t = (px * bx + py * by + pz * bz) / c.l2[i];
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = px - bx * t;
    const dy = py - by * t;
    const dz = pz - bz * t;
    const v = Math.sqrt(dx * dx + dy * dy + dz * dz) - (c.r0[i] + (c.r1[i] - c.r0[i]) * t);
    if (v < m) {
      m = v;
      at = i + t;
    }
  }
  CH_AT = at / c.n;
  return m;
}
function neckAt(p: V3): [number, number] {
  const m = chainD(NECK_C, p[0], p[1], p[2]);
  return [m, CH_AT];
}
const maneD = (p: V3): number => chainD(MANE_C, p[0], p[1], p[2]);

// ——— the scene ———

const HEAD_B: V3 = [0.3, 0, 0.12];
const HEAD_BR = 1.12;
const HEAD_BW = hWorld(HEAD_B[0], HEAD_B[1], HEAD_B[2]);

function headD(p: V3): number {
  const q = hLocal(p);
  return smin(skullD(q), neckAt(p)[0], 0.18);
}
/** The head's parts' bound: a ball round the skull, ears and ossicones (in its frame, and in the world). */
function sdf(p: V3): number {
  const nk = chainD(NECK_C, p[0], p[1], p[2]);
  const hb = len3(p[0] - HEAD_BW[0], p[1] - HEAD_BW[1], p[2] - HEAD_BW[2]) - HEAD_BR;
  let m: number;
  if (hb > 0.05) m = Math.min(nk, hb);
  else {
    const q = hLocal(p);
    m = Math.min(smin(skullD(q), nk, 0.18), eyeD(q), ossD(q), tuftD(q), earD(q));
  }
  return Math.min(m, chainD(MANE_C, p[0], p[1], p[2]));
}

const ID_SKIN = 1;
const ID_EYE = 2;
const ID_OSS = 3;
const ID_TUFT = 4;
const ID_EAR = 5;
const ID_MANE = 6;

function partOf(p: V3): number {
  const q = hLocal(p);
  let id = ID_SKIN;
  let m = headD(p);
  let d = eyeD(q);
  if (d < m) {
    m = d;
    id = ID_EYE;
  }
  d = ossD(q);
  if (d < m) {
    m = d;
    id = ID_OSS;
  }
  d = tuftD(q);
  if (d < m) {
    m = d;
    id = ID_TUFT;
  }
  d = earD(q);
  if (d < m) {
    m = d;
    id = ID_EAR;
  }
  d = maneD(p);
  if (d < m) id = ID_MANE;
  return id;
}

// ——— shading ———

/** 3D cellular noise: [nearest, second nearest, the nearest cell's hash]. */
function cells(x: number, y: number, z: number): [number, number, number] {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  let f1 = 9;
  let f2 = 9;
  let hid = 0;
  for (let dz = -1; dz <= 1; dz++) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = ix + dx;
        const cy = iy + dy;
        const cz = iz + dz;
        const h1 = hash(cx + cz * 151, cy - cz * 97);
        const h2 = hash(cy + cz * 53, cx + 911);
        const h3 = hash(cz + cx * 31, cy + 377);
        const px = cx + 0.15 + 0.7 * h1 - x;
        const py = cy + 0.15 + 0.7 * h2 - y;
        const pz = cz + 0.15 + 0.7 * h3 - z;
        const d = px * px + py * py + pz * pz;
        if (d < f1) {
          f2 = f1;
          f1 = d;
          hid = h1 * 0.5 + h3 * 0.5;
        } else if (d < f2) f2 = d;
      }
    }
  }
  return [Math.sqrt(f1), Math.sqrt(f2), hid];
}

/** The giraffe's coat at p: patches (chestnut, each its own shade, darker at its heart) parted by crisp cream lines;
 *  smaller on the head, faded to cream on the muzzle and the throat. */
function coat(p: V3, q: V3, onHead: boolean, neckK: number): RGB {
  const sc = onHead ? 5.2 : 3.3;
  const wob = 0.12 * fbm(p[0] * 6, p[2] * 6, 2);
  const [f1, f2, h] = cells(p[0] * sc + wob, p[1] * sc, p[2] * sc - wob);
  const edge = f2 - f1;
  let patch: RGB = lerp3(hx('#8e3e14'), hx('#c0661e'), h);
  patch = lerp3(patch, hx('#5e2410'), 0.35 * smooth(0.5, 0.05, f1) * smooth(0.3, 0.9, h));
  // fine hair mottling in the patch
  patch = mul3(patch, 0.9 + 0.18 * fbm(p[0] * 40, p[2] * 40 + p[1] * 30, 2));
  let cream: RGB = lerp3(hx('#ecd6a8'), hx('#fbecc8'), fbm(p[0] * 20, p[2] * 20, 2));
  let lineW = onHead ? 0.16 : 0.11;
  // the muzzle and the face below the eyes: pale, the patches fading out
  let pale = 0;
  if (onHead) {
    pale = smooth(0.42, 0.72, q[0]);
    lineW += 0.4 * pale;
    cream = lerp3(cream, hx('#e8cfa0'), pale);
  } else {
    // the throat (the neck's front, towards the head's side) paler
    pale = 0.2 * neckK;
  }
  const inPatch = smooth(lineW, lineW + 0.03, edge);
  // each patch's edge a crisp darker line just inside it
  patch = lerp3(patch, hx('#4a1a08'), 0.55 * smooth(lineW + 0.02, lineW + 0.05, edge) * smooth(lineW + 0.1, lineW + 0.06, edge));
  return lerp3(cream, patch, inPatch * (1 - pale));
}

/** A form in the low sun: the gold key on its near side with a firm terminator, the violet sky's fill beyond, a hard
 *  gold rim on its edges turned to the sun, the cool sky's rim on its far edges, and the flyers' gold on what faces
 *  them. */
function litForm(alb: RGB, p: V3, n: V3, d: V3, sx: number, sy: number, sheen = 0.25): RGB {
  const lam = dot(n, SUN);
  // a hard terminator: the lit side full and hot, the turn short, the shade side in the violet fill
  const key = smooth(0.0, 0.09, lam) * (0.7 + 0.9 * Math.max(0, lam));
  const f = 0.5 + 0.5 * dot(n, SKY_D);
  let c: RGB = [alb[0] * (0.14 + 0.12 * f), alb[1] * (0.13 + 0.14 * f), alb[2] * (0.26 + 0.28 * f)];
  c = add3(c, [alb[0] * (SUN_C[0] / 255), alb[1] * (SUN_C[1] / 255), alb[2] * (SUN_C[2] / 255)], 1.55 * key);
  // the warm bounce from below (the sunlit fence) on the undersides and low on the neck's shade side
  c = add3(c, [alb[0] * 0.55, alb[1] * 0.28, alb[2] * 0.1], (0.35 * smooth(0, -0.8, n[2]) + 0.3 * smooth(150, 250, sy)) * (1 - key));
  const nv = Math.max(0, -dot(n, d));
  const edge = (1 - nv) ** 2;
  // the hard gold rim on the sunward edges: wide and hot
  c = add3(c, hx('#ffdc90'), 1.9 * smooth(0.2, 0.42, edge) * smooth(-0.25, 0.25, lam));
  // the sky's cool rim on the far edges
  c = add3(c, hx('#8a90e0'), 0.5 * smooth(0.35, 0.7, edge) * smooth(0.0, 0.6, -n[0]) * smooth(-0.05, -0.3, lam));
  // a soft sheen on the short coat where the sun mirrors
  const r = reflect(d, n);
  c = add3(c, hx('#fff0d0'), sheen * smooth(0.6, 0.95, dot(r, SUN)));
  // the flyers' gold on whatever faces them
  const g = sub(GULL_W, p);
  const gl = Math.hypot(g[0], g[1], g[2]);
  c = add3(c, [alb[0] * 1.0, alb[1] * 0.75, alb[2] * 0.25], 0.9 * Math.max(0, dot(n, [g[0] / gl, g[1] / gl, g[2] / gl])) * smooth(2.4, 0.8, gl));
  // the fence's shadow across the neck just above it
  if (sy > 250) c = mul3(c, 1 - 0.55 * smooth(250, 258, sy));
  void sx;
  return c;
}

function shadeSkin(p: V3, n: V3, d: V3, sx: number, sy: number): RGB {
  const q = hLocal(p);
  const [dn, neckK] = neckAt(p);
  const onHead = q[0] > -0.35 && dn > -0.02 && skullD(q) < dn + 0.08;
  let alb = coat(p, q, onHead, neckK);
  if (onHead) {
    // the soft dark round the eyes
    for (const e of EYES) alb = mul3(alb, 1 - 0.35 * smooth(0.24, 0.13, len3(q[0] - e[0], q[1] - e[1], q[2] - e[2])));
  }
  return litForm(alb, p, n, d, sx, sy, onHead && q[0] > 0.8 ? 0.6 : 0.25);
}

/** The eyes: big goggles, a cream white round a dark glossy iris looking at the gull, the pupil, crisp catchlights (the
 *  sun's, a gold one from the gull). */
function shadeEye(p: V3, n: V3, d: V3): RGB {
  const q = hLocal(p);
  const e = q[1] < 0 ? EYES[0] : EYES[1];
  const ew = hWorld(e[0], e[1], e[2]);
  // aimed between the gull and us, so the goggling pupils show turned on it
  const look = norm(addV(norm(sub(GULL_W, ew)), norm(sub(CAM.eye, ew)), 0.8));
  const k = dot(n, look);
  let alb: RGB = hx('#fbf6ee');
  // the iris: a dark brown disc with a warm ring, the big pupil, all turned on the gull
  if (k > 0.62) alb = lerp3(hx('#8a4a1c'), hx('#3a1a0a'), smooth(0.66, 0.84, k));
  if (k > 0.62 && k < 0.66) alb = hx('#1a0c06');
  if (k > 0.86) alb = hx('#06040a');
  const lam = dot(n, SUN);
  let c: RGB = mul3(alb, 0.42 + 0.16 * (0.5 + 0.5 * dot(n, SKY_D)));
  c = add3(c, [alb[0] * (SUN_C[0] / 255), alb[1] * (SUN_C[1] / 255), alb[2] * (SUN_C[2] / 255)], 0.75 * smooth(-0.2, 0.5, lam));
  // a thin shade under the upper lid only
  c = mul3(c, 1 - 0.4 * smooth(0.72, 0.95, dot(n, U)));
  const r = reflect(d, n);
  c = add3(c, hx('#ffffff'), 2.2 * smooth(0.955, 0.975, dot(r, SUN)));
  const g = norm(sub(GULL_W, p));
  c = add3(c, hx('#ffd060'), 1.8 * smooth(0.965, 0.985, dot(r, g)));
  // a soft gloss band
  c = add3(c, hx('#ffe8c0'), 0.18 * smooth(0.6, 0.85, dot(r, SUN)));
  return c;
}

function shadeOss(p: V3, n: V3, d: V3, sx: number, sy: number): RGB {
  const q = hLocal(p);
  const alb = lerp3(hx('#c07a3a'), hx('#e2b47a'), fbm(q[0] * 20, q[2] * 20, 2));
  return litForm(alb, p, n, d, sx, sy);
}
function shadeTuft(p: V3, n: V3, d: V3, sx: number, sy: number): RGB {
  const q = hLocal(p);
  // short black-brown hair, crisp strands
  const st = fbm(q[1] * 60, q[2] * 14, 2);
  const alb = lerp3(hx('#1a0e08'), hx('#4a2c18'), smooth(0.4, 0.7, st));
  return litForm(alb, p, n, d, sx, sy, 0.1);
}
function shadeEar(p: V3, n: V3, d: V3, sx: number, sy: number): RGB {
  const q = hLocal(p);
  let best = 9;
  let inner = false;
  for (const e of EARS) {
    const r = sub(q, e.c);
    const dd = Math.abs(dot(r, e.n));
    if (len3(r[0], r[1], r[2]) < best) {
      best = len3(r[0], r[1], r[2]);
      // the cupped inner face: the side facing forward and towards us
      const nl: V3 = [dot(n, F), dot(n, S), dot(n, U)];
      inner = dot(nl, e.n) > 0.1 && dd < 0.05;
    }
  }
  let alb: RGB = lerp3(hx('#d4a060'), hx('#ecc890'), fbm(q[0] * 18, q[2] * 18, 2));
  if (inner) alb = lerp3(hx('#e8c0a8'), hx('#f6e0cc'), fbm(q[1] * 25, q[2] * 25, 2));
  return litForm(alb, p, n, d, sx, sy, 0.15);
}
function shadeMane(p: V3, n: V3, d: V3, sx: number, sy: number): RGB {
  // short upright hair: rust with dark strands across the ridge
  const st = Math.abs(((p[0] * 9 + p[2] * 22 + 0.6 * fbm(p[0] * 4, p[2] * 4, 2)) % 1) - 0.5);
  let alb: RGB = lerp3(hx('#6a2e12'), hx('#a8541e'), fbm(p[0] * 10, p[2] * 10, 2));
  if (st < 0.14) alb = mul3(alb, 0.55);
  return litForm(alb, p, n, d, sx, sy, 0.1);
}

function shade(id: number, p: V3, n: V3, d: V3, sx: number, sy: number): RGB {
  switch (id) {
    case ID_EYE:
      return shadeEye(p, n, d);
    case ID_OSS:
      return shadeOss(p, n, d, sx, sy);
    case ID_TUFT:
      return shadeTuft(p, n, d, sx, sy);
    case ID_EAR:
      return shadeEar(p, n, d, sx, sy);
    case ID_MANE:
      return shadeMane(p, n, d, sx, sy);
    default:
      return shadeSkin(p, n, d, sx, sy);
  }
}

function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (lo === 0) return 3.6;
  if (hi === ID_EYE) return 2.6;
  if (lo === ID_SKIN && hi === ID_OSS) return 1.6;
  if (lo === ID_OSS && hi === ID_TUFT) return 1.8;
  return 2.2;
}

/** Where the giraffe can be on the card (so the rays that miss it aren't marched): near the neck's spine's
 *  projection, or in the head's bound's. */
const NECK_S = NECK.map((p) => CAM.proj(p));
const NECK_SR = NECK_R.map((r, i) => (r * 1360) / (12 + NECK[i][1]) + 14);
const [HBX, HBY] = CAM.proj(hWorld(HEAD_B[0], HEAD_B[1], HEAD_B[2]));
const HB_SR = (HEAD_BR * 1360) / 11.6 + 10;
function onCard(x: number, y: number): boolean {
  if (len2(x - HBX, y - HBY) < HB_SR) return true;
  for (let i = 0; i < NECK_S.length - 1; i++) {
    const [ax, ay] = NECK_S[i];
    const [bx, by] = NECK_S[i + 1];
    const ex = bx - ax;
    const ey = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
    if (len2(x - ax - ex * t, y - ay - ey * t) < NECK_SR[i] + (NECK_SR[i + 1] - NECK_SR[i]) * t) return true;
  }
  return false;
}

function paintSolids(ctx: Ctx): void {
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    if (!onCard(x, y)) return null;
    const d = CAM.ray(x, y);
    const t = march(sdf, eye, d, 10.4, 13.6, 0.002, 120);
    if (t < 0) return null;
    const p = addV(eye, d, t);
    const id = partOf(p);
    return { id, c: shade(id, p, normalAt(sdf, p, 0.0016), d, x, y) };
  };
  traceSolid(ctx, { x: 100, y: 0, w: 400, h: H }, 2, sample, inkW, hex(INK), 70);
}

// ——— the sky and the trees behind ———

/** Brush strokes: short horizontal dabs, each its own small shift of tone. */
function strokes(x: number, y: number, row: number): number {
  const r = Math.floor(y / row);
  const L = 18 + 22 * hash(r, 2);
  const s = Math.floor((x + hash(r, 1) * 60) / L);
  return hash(s, r + 17) - 0.5;
}

const SUN_S: [number, number] = [-40, 150];
/** The cloud banks: middle, half-width, half-height (above; their bellies are flatter). */
const CLOUDS: [number, number, number, number][] = [
  [440, 34, 170, 26],
  [520, 100, 110, 14],
  [250, 14, 150, 14],
  [70, 112, 100, 10],
  [360, 126, 90, 9],
];

function skyPx(x: number, y: number, o: Float32Array): void {
  const t = x / W;
  // across: gold and peach by the sun, rose, then violet to the right; down: deeper above, paler to the horizon
  const lowC = lerp3(lerp3(hx('#ffc47a'), hx('#f2967e'), smooth(0, 0.55, t)), hx('#9a7ab8'), smooth(0.45, 1, t));
  const topC = lerp3(lerp3(hx('#f0a070'), hx('#b8708a'), smooth(0, 0.5, t)), hx('#4a4a8e'), smooth(0.35, 1, t));
  let c = lerp3(topC, lowC, smooth(-20, 220, y));
  // brushed: long low-frequency swells and short dabs
  c = mul3(c, 0.92 + 0.14 * fbm(x * 0.004, y * 0.05, 3) + 0.1 * strokes(x, y, 3));
  // cloud banks: long lenses with flat bellies, crisp edges; their bellies lit gold and pink towards the sun, their
  // tops violet with a pale lit lip
  for (const [cx, cy, hw, hh] of CLOUDS) {
    const u = (x - cx) / hw;
    if (u < -1.1 || u > 1.1) continue;
    const v = (y - cy) / (y > cy ? hh * 0.45 : hh);
    const e = u * u + v * v + 0.5 * (fbm(x * 0.025, y * 0.07, 3) - 0.5) + 0.25 * (fbm(x * 0.09, y * 0.2, 2) - 0.5);
    const m = smooth(1.04, 0.96, e);
    if (m <= 0) continue;
    const warm = smooth(560, 40, x);
    const belly = smooth(-0.1, 0.7, v);
    let cc = lerp3(hx('#5e4c86'), hx('#8a6a9e'), warm);
    cc = lerp3(cc, lerp3(hx('#e88a7a'), hx('#ffd48a'), warm), belly);
    // the pale lip on the top edge, catching the sky
    cc = add3(cc, hx('#c8a8d8'), 0.35 * smooth(0.6, 0.95, e) * smooth(0.2, -0.5, v));
    cc = mul3(cc, 0.95 + 0.1 * strokes(x + 7, y, 2));
    c = lerp3(c, cc, m);
  }
  // the sun's glow at the left edge
  const ds = len2(x - SUN_S[0], (y - SUN_S[1]) * 1.3);
  c = add3(c, hx('#ffe0a0'), 0.9 * Math.exp(-ds / 120));
  put(o, c);
}

/** The trees, each its own silhouette, built of leaf clumps lit as balls (x, y, r, squash, depth: nearer in front):
 *  a flat-topped acacia on the left in two tiers, low shrubs behind the neck, a tall round tree on the right. */
const CLUMPS: [number, number, number, number, number][] = [
  // the acacia: a wide flat canopy, its lower tier under it
  [20, 172, 46, 0.42, 0],
  [72, 160, 50, 0.4, 0.1],
  [128, 164, 46, 0.42, 0.05],
  [172, 176, 30, 0.45, 0],
  [-10, 186, 40, 0.42, 0.2],
  [46, 192, 42, 0.38, 0.3],
  [104, 190, 40, 0.38, 0.3],
  // the shrubs behind the neck
  [206, 254, 32, 0.75, 0.6],
  [252, 246, 38, 0.75, 0.5],
  [302, 248, 34, 0.75, 0.6],
  [346, 256, 30, 0.75, 0.7],
  // the tall round tree
  [486, 112, 44, 0.9, 0],
  [530, 132, 48, 0.9, 0.1],
  [452, 152, 44, 0.9, 0.2],
  [500, 172, 52, 0.85, 0.3],
  [560, 168, 46, 0.9, 0.2],
  [430, 204, 42, 0.85, 0.45],
  [480, 218, 44, 0.85, 0.55],
  [548, 214, 42, 0.85, 0.5],
];
/** The trunks: x0, y0, x1, y1, half-width (the acacia's fork, the round tree's bole). */
const TRUNKS: [number, number, number, number, number][] = [
  [84, 300, 70, 214, 6],
  [70, 214, 40, 186, 4],
  [72, 216, 118, 180, 4],
  [492, 300, 490, 220, 7],
];
/** The sun on the trees, in the card's plane: from the left, a little up and out of it. */
const TSUN = norm([-0.78, -0.3, 0.55]);
function treePx(x: number, y: number, o: Float32Array): void {
  // the frontmost clump here, its ball's normal
  let best = -9;
  let nx = 0;
  let ny = 0;
  let nz = 0;
  // a ragged edge: leaves stick out of it
  const rag = 0.92 + 0.16 * fbm(x * 0.09, y * 0.09, 2);
  for (const [cx, cy, r, sq, z] of CLUMPS) {
    const rr = r * rag;
    const dx = (x - cx) / rr;
    const dy = (y - cy) / (rr * sq);
    if (dx > 1 || dx < -1 || dy > 1 || dy < -1) continue;
    const q = 1 - dx * dx - dy * dy;
    if (q <= 0) continue;
    const h = Math.sqrt(q) * 0.5 + z;
    if (h > best) {
      best = h;
      nx = dx;
      ny = dy;
      nz = Math.sqrt(q);
    }
  }
  if (best < -1) {
    for (const [x0, y0, x1, y1, w] of TRUNKS) {
      const ex = x1 - x0;
      const ey = y1 - y0;
      const t = Math.max(0, Math.min(1, ((x - x0) * ex + (y - y0) * ey) / (ex * ex + ey * ey)));
      const px = x0 + ex * t;
      const dd = len2(x - px, y - y0 - ey * t);
      if (dd < w) {
        let c = lerp3(hx('#1e1218'), hx('#3e2a26'), fbm(x * 0.3, y * 0.05, 2));
        // its sunward side lit gold
        c = add3(c, hx('#f0a050'), 0.8 * smooth(w * 0.1, w * 0.8, px - x));
        put(o, c);
        return;
      }
    }
    if (y < 250) return;
    // the low scrub at the fence's foot
    put(o, lerp3(hx('#141e26'), hx('#22343a'), fbm(x * 0.08, y * 0.08, 2)));
    return;
  }
  // leaves: a jittered 6-unit grid of turned ovals, each lit on its sunward edge, dark gaps between
  let leaf = 0;
  let lit = 0;
  const gi = Math.floor(x / 6);
  const gj = Math.floor(y / 6);
  for (let dj = -1; dj <= 1; dj++) {
    for (let di = -1; di <= 1; di++) {
      const i = gi + di;
      const j = gj + dj;
      const cx = i * 6 + 3 + (hash(i, j) - 0.5) * 4;
      const cy = j * 6 + 3 + (hash(j, i + 9) - 0.5) * 4;
      const a = hash(i + 5, j) * Math.PI;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const dx = x - cx;
      const dy = y - cy;
      const u = dx * ca + dy * sa;
      const v = -dx * sa + dy * ca;
      const e = (u / 4.6) ** 2 + (v / 2.6) ** 2;
      if (e < 1 && 1 - e > leaf) {
        leaf = 1 - e;
        lit = smooth(0.2, -0.8, (dx * 0.85 + dy * 0.5) / 3.5) * (0.6 + 0.4 * hash(i, j + 3));
      }
    }
  }
  // the clump's ball: lit on its sunward side, a firm terminator, its shade a deep teal
  const lam = nx * TSUN[0] + ny * TSUN[1] + nz * TSUN[2];
  const key = smooth(0.0, 0.3, lam);
  const rim = smooth(0.4, 0.1, nz) * smooth(0.0, 0.45, -nx * 0.8 - ny * 0.6);
  let c: RGB = lerp3(hx('#0a161c'), hx('#142628'), 0.5 + 0.5 * key);
  if (leaf > 0) {
    let lc = lerp3(hx('#142a30'), hx('#24463e'), lit);
    lc = lerp3(lc, lerp3(hx('#3a5a3e'), hx('#6e8048'), lit), key * 0.6);
    lc = lerp3(lc, lerp3(hx('#d89848'), hx('#ffe098'), lit), rim);
    c = lerp3(c, lc, smooth(0, 0.25, leaf));
  }
  // the air: the trees towards the sun hazed warm, the far right cooler
  c = add3(c, hx('#ff9a5a'), 0.16 * smooth(300, 0, x));
  c = add3(c, hx('#5a5a9a'), 0.12 * smooth(300, 560, x));
  put(o, c);
}

// ——— the fence ———

const FENCE_TOP = 262;
/** The fence: a palisade of peeled log poles, round-topped, lit warm from the left, each its own height. */
function fencePx(x: number, y: number, o: Float32Array): void {
  const pw = 26;
  const i = Math.floor((x + 6) / pw);
  const u = ((x + 6) / pw - i) * 2 - 1;
  const half = 0.92;
  if (Math.abs(u) > half) {
    if (y > FENCE_TOP + 10) put(o, hx('#140a0a'));
    return;
  }
  const top = FENCE_TOP + 5 * hash(i, 3) - 2;
  const capR = (pw / 2) * half;
  const yc = top + capR * 0.55;
  const cap = y < yc ? Math.sqrt(Math.max(0, 1 - ((yc - y) / (capR * 0.55)) ** 2)) : 1;
  if (Math.abs(u) > half * cap) return;
  // the round pole: its normal across, lit from the left, dark on its right
  const nx = u / half;
  const lam = Math.max(0, -nx * 0.85 + 0.35);
  const g = fbm(x * 0.5 + i * 13, y * 0.06, 3);
  let alb: RGB = lerp3(hx('#7a4a2c'), hx('#b8804a'), g);
  const gl = Math.abs(((u * 3 + 0.8 * fbm(y * 0.04, i * 3, 2)) % 1) - 0.5);
  if (gl < 0.06) alb = mul3(alb, 0.72);
  let c: RGB = mul3(alb, 0.32 + 1.05 * lam);
  c = add3(c, hx('#ffd890'), 0.7 * smooth(-0.6, -0.92, nx));
  // its cut top: a pale end grain, lit
  if (y < yc + 2) c = lerp3(c, mul3(hx('#e8c080'), 0.6 + 0.6 * lam), smooth(yc + 2, yc - 2, y) * 0.8);
  // the rope lashing them, one band across
  if (Math.abs(y - 284 - 2 * nx * nx) < 3) {
    c = mul3(lerp3(hx('#6a5030'), hx('#c0a070'), 0.5 + 0.5 * Math.sin((x + y) * 1.4)), 0.4 + 0.9 * lam);
  }
  c = mul3(c, 1 - 0.3 * smooth(286, 300, y));
  c = add3(c, hx('#ff9a50'), 0.1 * smooth(400, 0, x));
  put(o, c);
}

// ——— the lashes, the flyers ———

/** The near nostril (a dark comma near the muzzle's top end) and the mouth (a long line low along the muzzle, turned
 *  up at its end: a gawp). */
function face(ctx: Ctx): void {
  const pt = (a: number, b: number, c: number): [number, number] => CAM.proj(hWorld(a, b, c));
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.4;
  const m = [pt(0.74, -0.16, -0.27), pt(0.94, -0.15, -0.27), pt(1.1, -0.12, -0.21), pt(1.14, -0.1, -0.16)];
  ctx.beginPath();
  ctx.moveTo(m[0][0], m[0][1]);
  ctx.bezierCurveTo(m[1][0], m[1][1], m[2][0], m[2][1], m[3][0], m[3][1]);
  ctx.stroke();
  const [nx, ny] = pt(1.08, -0.13, 0.0);
  ctx.fillStyle = '#2a1410';
  ctx.beginPath();
  ctx.ellipse(nx, ny, 4.2, 2.2, -0.5, 0, TAU);
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

function lashes(ctx: Ctx): void {
  // the near eye's upper rim on the card: an arc over its top, long lashes curling up and back off it
  const e = EYES[0];
  const [cx, cy] = CAM.proj(hWorld(e[0], e[1], e[2]));
  const [ux, uy] = CAM.proj(hWorld(e[0], e[1], e[2] + EYE_R));
  const r = Math.hypot(ux - cx, uy - cy) + 1;
  const up = Math.atan2(uy - cy, ux - cx);
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(cx, cy, r, up - 1.25, up + 1.05);
  ctx.stroke();
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 5; i++) {
    const a = up - 0.85 + i * 0.4;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    const L = 8 + 2 * Math.sin((i / 4) * Math.PI);
    const ox = Math.cos(a);
    const oy = Math.sin(a);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + ox * L * 0.8, y + oy * L * 0.8, x + ox * L + 3, y + oy * L - 1);
    ctx.stroke();
  }
  ctx.restore();
}

/** A golden seagull, wings up mid-beat, gliding left: gold leaf lit from the sun, a white-hot glint, inked. */
function gull(ctx: Ctx, x: number, y: number, s: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const gold = (y0: number, y1: number): CanvasGradient => {
    const g = ctx.createLinearGradient(-10, y0, 10, y1);
    g.addColorStop(0, '#fff6c8');
    g.addColorStop(0.35, '#ffd250');
    g.addColorStop(0.75, '#d88a18');
    g.addColorStop(1, '#8a4a10');
    return g;
  };
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2 / s;
  // far wing (behind): up and back
  ctx.fillStyle = gold(-26, 0);
  ctx.beginPath();
  ctx.moveTo(2, -2);
  ctx.quadraticCurveTo(8, -16, 20, -24);
  ctx.quadraticCurveTo(18, -12, 12, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // body: a teardrop, head to the left
  ctx.fillStyle = gold(-8, 8);
  ctx.beginPath();
  ctx.moveTo(-16, -3);
  ctx.quadraticCurveTo(-14, -9, -7, -7);
  ctx.quadraticCurveTo(4, -6, 16, -2);
  ctx.lineTo(22, -4);
  ctx.lineTo(19, 1);
  ctx.quadraticCurveTo(6, 6, -8, 3);
  ctx.quadraticCurveTo(-14, 2, -16, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // beak
  ctx.fillStyle = '#ff9a2a';
  ctx.beginPath();
  ctx.moveTo(-15.5, -4.5);
  ctx.lineTo(-22, -2.5);
  ctx.lineTo(-15, -1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // near wing: up and out, its primaries in steps
  ctx.fillStyle = gold(-30, 0);
  ctx.beginPath();
  ctx.moveTo(-4, -4);
  ctx.quadraticCurveTo(-8, -18, -2, -30);
  ctx.lineTo(1, -26);
  ctx.lineTo(3, -29);
  ctx.lineTo(5, -24);
  ctx.lineTo(8, -26);
  ctx.quadraticCurveTo(8, -12, 6, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // eye
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(-11.5, -5, 1.3, 0, TAU);
  ctx.fill();
  // glints
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(-3, -2, 5, 1.4, -0.15, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The tip balloon: the game's red balloon with the gold tip coin on it, drifting up, its string trailing. */
function balloon(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  // the string
  ctx.strokeStyle = 'rgba(40,20,20,0.9)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + 1, y + r * 1.22);
  ctx.bezierCurveTo(x + 8, y + r * 2, x - 4, y + r * 2.8, x + 6, y + r * 3.6);
  ctx.stroke();
  // the knot
  ctx.fillStyle = '#a01a1a';
  ctx.beginPath();
  ctx.moveTo(x - 3, y + r * 1.25);
  ctx.lineTo(x + 3, y + r * 1.25);
  ctx.lineTo(x, y + r * 1.06);
  ctx.closePath();
  ctx.fill();
  // the balloon: lit from the sun on its left
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r * 1.25);
  g.addColorStop(0, '#ff9a80');
  g.addColorStop(0.35, '#f0302a');
  g.addColorStop(0.8, '#a0141e');
  g.addColorStop(1, '#5a0a18');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 1.18, -0.15, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // the gold coin printed on it
  const cg = ctx.createLinearGradient(x - r * 0.4, y - r * 0.4, x + r * 0.4, y + r * 0.4);
  cg.addColorStop(0, '#fff0a0');
  cg.addColorStop(0.5, '#ffc030');
  cg.addColorStop(1, '#c07010');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(x + r * 0.05, y + r * 0.1, r * 0.48, 0, TAU);
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#8a4a08';
  ctx.font = `bold ${Math.round(r * 0.7)}px Fredoka, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('$', x + r * 0.05, y + r * 0.13);
  // its sheen
  ctx.fillStyle = 'rgba(255,240,230,0.9)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.45, y - r * 0.5, r * 0.16, r * 0.3, 0.5, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function flyers(ctx: Ctx): void {
  // their gold glow round them
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y, r, a] of [
    [GULL_S[0], GULL_S[1] - 8, 60, 0.5],
    [BAL_S[0], BAL_S[1], 36, 0.3],
  ] as const) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,214,110,${a})`);
    g.addColorStop(1, 'rgba(255,180,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.restore();
  balloon(ctx, BAL_S[0], BAL_S[1], 16);
  gull(ctx, GULL_S[0], GULL_S[1], 1.35);
  // sparkles off the gull
  ctx.save();
  ctx.fillStyle = '#fffbe8';
  for (const [x, y, r] of [
    [GULL_S[0] - 30, GULL_S[1] - 22, 4],
    [GULL_S[0] + 30, GULL_S[1] + 8, 3],
    [GULL_S[0] - 6, GULL_S[1] + 14, 2.5],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(x, y - r * 2);
    ctx.lineTo(x + r * 0.4, y - r * 0.4);
    ctx.lineTo(x + r * 2, y);
    ctx.lineTo(x + r * 0.4, y + r * 0.4);
    ctx.lineTo(x, y + r * 2);
    ctx.lineTo(x - r * 0.4, y + r * 0.4);
    ctx.lineTo(x - r * 2, y);
    ctx.lineTo(x - r * 0.4, y - r * 0.4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

const L = keyLight({ x: 60, y: 120, col: '#ffc46a', reach: 420, dark: '#1a1430', fill: '#4a4a8a', hot: '#fff4d8', rimCol: '#ffe0a0' });

export const RUBBERNECK_CARD: CardSceneSpec = {
  id: 'rubberneck',
  frame: 'window',
  motion: 'still',
  focus: { x: 262, y: 118, r: 120 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, skyPx);
        pixels(ctx, { x: 0, y: 70, w: W, h: H - 70 }, treePx);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        paintSolids(ctx);
        face(ctx);
        lashes(ctx);
        pixels(ctx, { x: 0, y: FENCE_TOP - 6, w: W, h: H - FENCE_TOP + 6 }, fencePx);
        flyers(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.06, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.55),
};

registerCardScene(RUBBERNECK_CARD);
