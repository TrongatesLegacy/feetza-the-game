// Flour Bomb's card (Common: a still; Tron's direction, 2026-12-21, from batch 58's storeroom: "have it in a room covered
// in flour from the boom, its grainy air full of the flour mist and the burst bag in the middle"). A kill can go off and
// hit what's near it, so the picture is the moment after the boom: in a bakery's storeroom at night a jute flour sack
// printed FLOUR has burst in the middle of the floor, its top torn open into ragged flaps peeled back like a crown, the
// flour heaped up out of it and spilled down its front; the whole room is blanketed in flour (the boards buried, blast
// grooves combed out from the sack, drifts banked against it, the tiles sprayed and their ledges dusted), and the air
// is grainy with a hanging flour mist. No foot.
//
// One named light: a shaded bulb off the frame's upper left, its tin shade throwing a hard cone (batch 58's). The sack
// is jute (form.ts: a straw crown, ochre, red-brown, a plum-black shade, one crisp terminator), sagging in folds, a red
// band and the word FLOUR printed round its belly, its flaps' insides white with flour. The cone lands as a hard pool on
// the flour blanket and one band up the deep aubergine glazed tiles, and it lights the mist in the air as a grainy
// shaft; out of the cone the mist hangs a cool lilac.
//
// Per pixel in one 3D scene, traced with march.ts and inked; the mist integrated along each ray; the grain drawn over.

import { type CardSceneSpec } from '../../art/scene/card';
import { dither, formTone, rampOf, sheen } from '../../art/scene/form';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, camera, march, normalAt, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, smooth } from '../../art/scene/pixels';
import { type Ctx, makeCanvas } from '../../art/util';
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
const reflect = (d: V3, n: V3): V3 => {
  const k = 2 * dot(d, n);
  return [d[0] - k * n[0], d[1] - k * n[1], d[2] - k * n[2]];
};
/** A rounded box's distance from its half-extents' excess (qx, qy, qz) and its rounding r. */
const boxD = (qx: number, qy: number, qz: number, r: number): number =>
  len3(Math.max(qx + r, 0), Math.max(qy + r, 0), Math.max(qz + r, 0)) + Math.min(Math.max(qx + r, qy + r, qz + r), 0) - r;

// ——— the camera (world units: z up, y away; the floor at z = 0) ———

const CAM = camera({ cx: 280, cy: 272, k: 1090, pitch: (15 * Math.PI) / 180, dist: 8 });
const EYE = CAM.eye;

// ——— the lamp: a bulb under a tin shade off the upper left, a hard cone down and right ———

const LAMP: V3 = [-3.2, -1.4, 4.3];
const LAMP_AIM = nrm([0.3 - LAMP[0], 1.0 - LAMP[1], 0.35 - LAMP[2]]);
const CONE_COS = Math.cos((34 * Math.PI) / 180);
const WARM: RGB = [1.0, 0.8, 0.52];
const coneK = (p: V3): number => dot(nrm([p[0] - LAMP[0], p[1] - LAMP[1], p[2] - LAMP[2]]), LAMP_AIM);
const inCone = (p: V3): number => smooth(CONE_COS - 0.006, CONE_COS + 0.006, coneK(p));
function lampAt(p: V3): [V3, number] {
  const dx = LAMP[0] - p[0];
  const dy = LAMP[1] - p[1];
  const dz = LAMP[2] - p[2];
  const d2 = dx * dx + dy * dy + dz * dz;
  const d = Math.sqrt(d2);
  return [[dx / d, dy / d, dz / d], 30 / (6 + d2)];
}

// ——— the sack: a jute body sagging in folds, its top burst into ragged flaps ———

const BX = 0.05;
const BY = 0.45;
const N = 7;
const DPHI = (Math.PI * 2) / N;
/** The front flap's middle faces a little left of us, so no flap is seen square-on as a plank. */
const PHI0 = -Math.PI / 2 + 0.22;
/** Where the jute tore (the flaps' root) and a flap's thickness. */
const ZW = 0.9;
const TH = 0.035;
/** The body's radius at z and angle th: a sack slumped wide at its foot, its belly bulging, sagging in folds. */
function radAt(z: number, th: number): number {
  const zz = clamp(z, 0, ZW);
  return (
    0.6 +
    0.05 * Math.sin((Math.PI * zz) / ZW) -
    0.08 * smooth(0.35, ZW, zz) +
    0.07 * smooth(0.3, 0.0, zz) +
    (0.022 * Math.sin(th * 5 + zz * 3.2 + 0.6) * smooth(0.0, 0.2, zz) + 0.014 * Math.sin(th * 9 - zz * 5)) * smooth(ZW, ZW - 0.22, zz)
  );
}
const RW = 0.52;
/** Each flap's splay (radians out from upright), its length, and its curl (how far it rolls outward as it goes). */
const SPLAY: number[] = [];
const SLEN: number[] = [];
const CURL: number[] = [];
for (let k = 0; k < N; k++) {
  const th = PHI0 + k * DPHI;
  const front = -Math.sin(th); // 1 facing us, −1 at the back
  const side = Math.abs(Math.cos(th));
  // the front flap torn short and folded right down; the back ones long, fanned back like a crown
  SPLAY.push(((front > 0.6 ? 34 : 22 + 14 * hash(k, 5) + 16 * Math.max(0, front)) * Math.PI) / 180);
  SLEN.push(front > 0.6 ? 0.16 : side > 0.85 ? 0.4 + 0.08 * hash(k, 9) : 0.56 + 0.2 * hash(k, 9));
  CURL.push(0.9 + 0.5 * hash(k, 3));
}
const PC = SPLAY.map((_, k) => Math.cos(PHI0 + k * DPHI));
const PS = SPLAY.map((_, k) => Math.sin(PHI0 + k * DPHI));
const AC = SPLAY.map((a) => Math.cos(a));
const AS = SPLAY.map((a) => Math.sin(a));
const SIN_HALF = Math.sin(DPHI / 2);
const st = { k: 0, u: 0, w2: 0, along: 0 };
/** Flap k at p (relative to the sack's axis, z above the tear): its distance; leaves st's local coordinates. */
function flapD(px: number, py: number, z: number, k: number): number {
  const c = PC[k];
  const s = PS[k];
  const w = px * c + py * s;
  const u = -px * s + py * c;
  const ww = w - RW;
  const zz = z - ZW;
  let w2 = ww * AC[k] - zz * AS[k];
  const z2 = ww * AS[k] + zz * AC[k];
  // rolled outward as it goes
  w2 -= CURL[k] * z2 * Math.max(0, z2);
  // torn: a jagged end, ragged sides, the flap narrowing to its end
  const L = SLEN[k] + 0.05 * Math.sin(u * 31 + k * 2.1) + 0.02 * Math.sin(u * 73 + k);
  const hw = (RW * SIN_HALF + 0.03) * (1 - 0.3 * clamp(z2 / SLEN[k], 0, 1)) + 0.012 * Math.sin(z2 * 37 + k * 3);
  const d = boxD(Math.abs(w2 + TH / 2) - TH / 2, Math.abs(u) - hw, Math.abs(z2 - L / 2) - L / 2, 0.008) * 0.7;
  st.k = k;
  st.u = u;
  st.w2 = w2;
  st.along = z2;
  return d;
}
function flapsD(p: V3): number {
  if (p[2] < ZW - 0.25) return 9;
  const px = p[0] - BX;
  const py = p[1] - BY;
  const th = Math.atan2(py, px);
  const k0 = Math.round((th - PHI0) / DPHI);
  let best = 9;
  let bk = 0;
  let bu = 0;
  let bw = 0;
  let ba = 0;
  for (let j = -1; j <= 1; j++) {
    const k = (((k0 + j) % N) + N) % N;
    const d = flapD(px, py, p[2], k);
    if (d < best) {
      best = d;
      bk = k;
      bu = st.u;
      bw = st.w2;
      ba = st.along;
    }
  }
  st.k = bk;
  st.u = bu;
  st.w2 = bw;
  st.along = ba;
  return best;
}
/** The body: a slumped round sack up to the tear. */
function bodyD(p: V3): number {
  const px = p[0] - BX;
  const py = p[1] - BY;
  const r = len2(px, py);
  const q = r - radAt(p[2], Math.atan2(py, px));
  return Math.max(q * 0.85, p[2] - ZW, -p[2] - 0.2);
}
/** The flour heaped up out of the tear, a lumpy dome over the rim. */
function heapD(p: V3): number {
  const px = p[0] - BX;
  const py = p[1] - BY;
  const r = len2(px, py);
  const top = ZW + 0.4 + 0.2 * (fbm(px * 2.5 + 3, py * 2.5, 2) - 0.5) + 0.12 * (fbm(px * 5, py * 5, 2) - 0.5) - 1.1 * r * r;
  return Math.max((p[2] - top) * 0.7, r - (RW - 0.01), ZW - 0.3 - p[2]);
}
/** Tongues of flour spilled over the tear and run down the body (angle, how far down they reach, width). */
const SPILLS: [number, number, number][] = [
  [-2.0, 0.3, 0.3],
  [-1.05, 0.22, 0.24],
];
/** How much of the body at p a spilled tongue covers: 0 … 1. */
function spillAt(p: V3): number {
  const th = Math.atan2(p[1] - BY, p[0] - BX);
  let m = 0;
  for (const [a, reach, w] of SPILLS) {
    const zEnd = ZW - reach;
    if (p[2] < zEnd - 0.06) continue;
    let da = th - a;
    da -= Math.PI * 2 * Math.round(da / (Math.PI * 2));
    const x = Math.abs(da) * 0.6;
    // a tongue: full width up at the tear, narrowing to a rounded drip at its end
    const f = clamp((p[2] - zEnd) / reach, 0, 1);
    const ww = w * (0.45 + 0.55 * f) * (1 + 0.15 * Math.sin(p[2] * 40 + a * 5));
    const tip = len2(x, Math.min(0, p[2] - zEnd - ww * 0.45) * 1.0);
    m = Math.max(m, smooth(ww * 0.5 + 0.004, ww * 0.5 - 0.004, p[2] > zEnd + ww * 0.45 ? x : tip));
  }
  return m;
}
/** The drift banked against the sack's foot, all round it (the floor's flour, risen). */
function driftH(x: number, y: number): number {
  const r = len2(x - BX, y - BY);
  const ang = Math.atan2(y - BY, x - BX);
  const g = r - 0.62;
  return 0.17 * Math.exp(-(g * g) / 0.05) * (0.7 + 0.5 * fbm(ang * 2.2 + 4, 1.3, 2)) * smooth(0.5, 0.64, r);
}
function driftD(p: V3): number {
  const r = len2(p[0] - BX, p[1] - BY);
  if (r > 1.05 || p[2] > 0.25) return Math.max(p[2] - 0.2, r - 1.05, 0.02);
  return Math.max((p[2] - driftH(p[0], p[1])) * 0.7, -p[2] - 0.3);
}

const BC: V3 = [BX, BY, 0.75];
function sackD(p: V3): number {
  const db = len3(p[0] - BC[0], p[1] - BC[1], p[2] - BC[2]);
  if (db > 1.85) return db - 1.7;
  return Math.min(bodyD(p), flapsD(p), heapD(p));
}
function sceneD(p: V3): number {
  return Math.min(sackD(p), driftD(p));
}

// ——— the print: a red band and FLOUR in big letters round the belly ———

const SW = 720;
const SH = 180;
let print: Uint8ClampedArray | null = null;
function printMask(): Uint8ClampedArray {
  if (print) return print;
  const [, x] = makeCanvas(SW, SH);
  x.fillStyle = '#fff';
  x.font = `700 ${SH * 0.96}px Fredoka, sans-serif`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('FLOUR', SW / 2, SH * 0.54, SW * 0.98);
  print = x.getImageData(0, 0, SW, SH).data;
  return print;
}
/** The print's ink at (arc u round the belly from its front, z): 0 … 1. */
function printAt(u: number, z: number): number {
  const m = printMask();
  const sx = Math.floor(((u + 0.07) / 0.8 + 0.5) * SW);
  const sy = Math.floor(((0.64 - z) / 0.35) * SH);
  let a = 0;
  if (sx >= 0 && sy >= 0 && sx < SW && sy < SH) a = m[(sy * SW + sx) * 4 + 3] / 255;
  // the red bands above and below the word, all the way round
  const band = Math.max(smooth(0.012, 0.004, Math.abs(z - 0.69)), smooth(0.012, 0.004, Math.abs(z - 0.25)));
  // printed on jute: the ink caught by the weave, a little worn
  return Math.max(a, band) * (1 - 0.3 * smooth(0.6, 0.75, fbm(u * 16, z * 22, 2)));
}

// ——— shading ———

const JUTE_FORM = { at: 0.16, edge: 0.05, shadeTop: 0.28, drop: 0.2, crown: 0.7, ease: 1.15, bounce: 0.35 };
/** Jute: a straw crown, ochre, a red-brown at the terminator, a plum-black shade. */
const JUTE = rampOf([
  [0, [20, 8, 12]],
  [0.14, [54, 22, 22]],
  [0.3, [96, 48, 26]],
  [0.48, [150, 92, 42]],
  [0.64, [190, 124, 56]],
  [0.84, [236, 170, 88]],
  [1, [380, 300, 190]],
]);
const RED = rampOf([
  [0, [22, 4, 10]],
  [0.3, [80, 10, 16]],
  [0.55, [150, 24, 22]],
  [0.8, [214, 50, 32]],
  [1, [330, 110, 70]],
]);
const FLOUR = rampOf([
  [0, [46, 36, 66]],
  [0.25, [96, 84, 124]],
  [0.45, [150, 138, 168]],
  [0.7, [300, 280, 250]],
  [1, [480, 460, 410]],
]);

/** Whether the ray from p along l passes within r of c (a cheap test before the march). */
function nearRay(p: V3, l: V3, c: V3, r: number): boolean {
  const ox = c[0] - p[0];
  const oy = c[1] - p[1];
  const oz = c[2] - p[2];
  const t = ox * l[0] + oy * l[1] + oz * l[2];
  if (t < -r) return false;
  return ox * ox + oy * oy + oz * oz - t * t < r * r;
}
function shadowAt(p: V3, l: V3, flaps = true): number {
  if (!nearRay(p, l, BC, 1.7)) return 1;
  let t = 0.03;
  let s = 1;
  for (let i = 0; i < 56; i++) {
    const q: V3 = [p[0] + l[0] * t, p[1] + l[1] * t, p[2] + l[2] * t];
    if (q[2] > 2.6) break;
    const h = flaps ? sackD(q) : Math.min(bodyD(q), heapD(q));
    if (h < 0.002) return 0;
    s = Math.min(s, (40 * h) / t);
    t += clamp(h * 0.9, 0.01, 0.3);
    if (t > 8) break;
  }
  return smooth(0, 1, s);
}
/** How lit p is by the bulb (its cone and the shadow): 0 … 1, with the direction towards it. */
function litAt(p: V3, flaps = true): [V3, number] {
  const [l] = lampAt(p);
  const inC = inCone(p);
  return [l, inC > 0 ? inC * shadowAt(p, l, flaps) : 0];
}
function toneOf(n: V3, l: V3, lit: number, nv: number, o: typeof JUTE_FORM): number {
  const t = formTone(n, { ...o, key: l }, nv);
  const sT = formTone(n, { ...o, key: [-l[0], -l[1], -l[2]] as V3, at: 2, crown: 3 }, nv);
  return sT + (t - sT) * lit;
}
/** The jute's weave: a coarse basket of threads, just a tone in it. */
const weave = (a: number, b: number): number => 0.5 + 0.25 * Math.sin(a * 150) * Math.sin(b * 150) + 0.25 * Math.sin(a * 150 + b * 150);

function shadeSack(p: V3, n: V3, d: V3, flap: boolean): RGB {
  const nv = Math.max(0, -dot(d, n));
  // (the thin flaps throw no shadow down the body: their jagged wedges read as a paper case)
  const [l, lit] = litAt(p, flap);
  const th = Math.atan2(p[1] - BY, p[0] - BX);
  let t = toneOf(n, l, lit, nv, JUTE_FORM);
  let inner = 0;
  let along = 0;
  if (flap) {
    flapsD(p);
    // the flap's inside (towards the sack's middle): floured
    inner = smooth(-TH * 0.35, -TH * 0.75, st.w2);
    along = st.along;
  }
  const wv = weave(th * 0.6, p[2]);
  t = clamp(t * (0.96 + 0.06 * wv), 0, 1);
  let c = JUTE(t);
  // the jute's coarse fibres: a few dark slubs
  c = mul3(c, 1 - 0.18 * smooth(0.62, 0.8, fbm(th * 9, p[2] * 20, 2)));
  if (!flap) {
    // the print, red ink lit with the jute
    const arc = (th - (PHI0 - 0.22)) * 0.62;
    const pm = printAt(arc, p[2]);
    if (pm > 0) c = lerp3(c, RED(clamp(t * 0.95, 0, 1)), pm * 0.94);
    // the spilled tongues: thick flour, lit with the jute's form, a little proud of it
    const sp = spillAt(p);
    if (sp > 0) c = lerp3(c, FLOUR(clamp(0.22 + 0.8 * t, 0, 1)), sp);
    // flour dusted on its shoulder under the tear, in patches, settled on its lit upper side, and banked at its foot
    const dust = smooth(0.6, 0.75, fbm(th * 4, p[2] * 6, 2) + 0.3 * smooth(ZW - 0.2, ZW, p[2]) + 0.4 * smooth(0.2, 0.05, p[2]) + 0.25 * smooth(0.3, 0.8, dot(n, l)) * smooth(0.35, ZW, p[2]));
    c = lerp3(c, FLOUR(0.3 + 0.7 * t), dust * 0.55 * (0.6 + 0.4 * fbm(th * 30, p[2] * 40, 2)));
  } else {
    // flour caked on the flap's inside, and dusted on its outside near the tear
    const dust = Math.max(inner * smooth(0.45, 0.6, fbm(st.u * 9 + st.k, along * 7, 2) + 0.1 * smooth(0.3, 0, along)), smooth(0.55, 0.65, fbm(st.u * 12 + st.k, along * 9, 2) + 0.2 * smooth(0.25, 0, along)));
    c = lerp3(c, FLOUR(0.3 + 0.66 * t), dust * 0.6);
  }
  // a flap's inside faces the lit heap: its flour throws a pale bounce into it (never a dark hole)
  c = add3(c, [120, 104, 92], inner * (0.4 + 0.6 * (1 - lit)));
  // the room's aubergine in its shade at the limb; the floury floor's bounce from below
  const sh = 1 - smooth(-0.05, 0.3, dot(n, l));
  c = add3(c, [34, 12, 32], sh * (1 - nv) ** 2 * 0.9);
  c = add3(c, [40, 30, 40], sh * smooth(0.0, -0.7, n[2]) * 0.6);
  // the lit flour round it throws light back into its shade side
  c = add3(c, [30, 18, 16], sh * smooth(-0.6, 0.4, n[0]) * 0.5);
  // a hard rim down its shade-side edge, where the lit drifts and tiles behind graze it
  const rb = nrm([0.75, 0.5, 0.2]);
  c = add3(c, [240, 170, 110], smooth(0.3, 0.16, nv) * smooth(0.1, 0.5, dot(n, rb)) * sh);
  // the jute's hairy fibres catch the bulb on the lit side as a fine sheen
  const rv = reflect(d, n);
  const [, bloom] = sheen(rv, l, { core: 0.07, bloom: 0.5 });
  c = add3(c, [120, 90, 50], bloom * lit * 0.7 * (1 - inner));
  const dz = dither(p[0] * 90, p[2] * 90);
  return [c[0] + dz, c[1] + dz, c[2] + dz];
}
function shadeHeap(p: V3, n: V3, d: V3): RGB {
  const nv = Math.max(0, -dot(d, n));
  const [l, lit] = litAt(p);
  const t = toneOf(n, l, lit, nv, { ...JUTE_FORM, at: 0.12, crown: 0.7, drop: 0.24 });
  // matte flour, a coarse grain in it, little craters where clumps fell back; its shade a cool blue-violet
  const cr = smooth(0.66, 0.74, fbm(p[0] * 9 + 2, p[1] * 9, 2));
  return mul3(FLOUR(clamp(t - 0.12 * cr, 0, 1)), 0.9 + 0.16 * fbm(p[0] * 30, p[1] * 30, 2));
}

// ——— the floor (a flour blanket over the boards) and the wall ———

const WALL_Y = 2.6;
/** The flour's own height: soft ripples and drifts blown out from the sack. */
function flourH(x: number, y: number): number {
  const r = len2(x - BX, y - BY);
  const ang = Math.atan2(y - BY, x - BX);
  // the blast's rays: grooves combed out from the sack, and ridges where the flour piled up as it slid
  const rays = 0.03 * Math.sin(ang * 22 + fbm(ang * 4, r * 0.8, 2) * 4) * smooth(0.6, 1.0, r) * smooth(3.5, 1.5, r);
  return 0.03 * fbm(ang * 4, r * 2.5, 3) + 0.016 * Math.sin(r * 7 + fbm(ang * 3, r, 2) * 5) + rays + driftH(x, y);
}
/** A blanket of flour over the whole floor (the boards' seams only a ghost under it), the bulb's hard pool on it. */
function shadeFloor(p: V3): RGB {
  const x = p[0];
  const y = p[1];
  const e = 0.01;
  const hx = (flourH(x + e, y) - flourH(x - e, y)) / (2 * e);
  const hy = (flourH(x, y + e) - flourH(x, y - e)) / (2 * e);
  // the flour: its normal from its ripples and grooves
  const n: V3 = nrm([-hx * 1.6, -hy * 1.6, 1]);
  // the boards' seams under it, a faint line where the flour sank into each
  const fu = (x + 0.1) / 0.5 - Math.floor((x + 0.1) / 0.5);
  const seam = smooth(0.03, 0.01, Math.min(fu, 1 - fu)) * smooth(0.8, 1.6, len2(x - BX, y - BY));
  const alb: RGB = mul3([196, 184, 172], (0.9 + 0.16 * fbm(x * 24, y * 24, 2)) * (1 - 0.35 * seam));
  const [l, fall] = lampAt(p);
  const inC = inCone(p);
  const sh = inC > 0 ? shadowAt(p, l) : 1;
  const kk = inC * sh * Math.max(0, dot(n, l)) * Math.min(0.62, fall);
  // (the flour takes the bulb a pale cream)
  const wm: RGB = [0.96, 0.86, 0.7];
  let c: RGB = [alb[0] * (0.1 + 3.2 * kk * wm[0]), alb[1] * (0.1 + 3.2 * kk * wm[1]), alb[2] * (0.13 + 3.2 * kk * wm[2])];
  // out of the cone: a cool lilac in the room's dark, its ripples picked out by the fill from the left
  const fillN = smooth(-0.1, 0.3, dot(n, nrm([-0.6, -0.4, 0.7])));
  c = add3(c, [40, 34, 62], (1 - inC * 0.6) * (0.6 + 0.5 * fillN));
  // in the sack's shadow the flour still holds its ripples in the room's lilac fill (never a flat black wedge)
  c = add3(c, [34, 28, 50], inC * (1 - sh) * (0.7 + 0.6 * fillN));
  // the flour's sparkle: a few grains catch the bulb
  const g = hash(Math.floor(x * 160), Math.floor(y * 160));
  c = add3(c, [300, 260, 200], smooth(0.985, 0.995, g) * inC * sh);
  // the contact dark under the sack's foot (soft: the drift is banked against it)
  const gd = len2(x - BX, y - BY) - 0.62;
  return mul3(c, 0.45 + 0.55 * smooth(-0.02, 0.1, gd));
}
/** Deep aubergine glazed tiles, square, in a grid, splattered with flour from the boom and every tile's top ledge
 *  dusted; the bulb's cone one band up the wall, lit tile by tile. */
function shadeWall(p: V3, d: V3): RGB {
  const x = p[0];
  const z = p[2];
  const T = 0.62;
  const kx = Math.floor((x + 0.31) / T);
  const kz = Math.floor((z - 0.05) / T);
  const u = (x + 0.31) / T - kx - 0.5;
  const v = (z - 0.05) / T - kz - 0.5;
  const grout = Math.max(Math.abs(u), Math.abs(v)) > 0.47;
  const tone = 0.86 + 0.24 * hash(kx, kz + 40);
  let alb: RGB = grout ? [30, 24, 26] : mul3([34, 13, 30], tone);
  const pu = smooth(0.3, 0.47, Math.abs(u)) * Math.sign(u);
  const pv = smooth(0.3, 0.47, Math.abs(v)) * Math.sign(v);
  const nw: V3 = grout ? [0, -1, 0] : nrm([pu * 0.5, -1, pv * 0.5]);
  alb = mul3(alb, 0.94 + 0.12 * fbm(x * 5, z * 5, 2));
  // the boom's splatter: streaks thrown out from behind the sack, thinning upwards and outwards
  const sx = x - BX;
  const sz = z - 0.7;
  const sr = len2(sx, sz * 1.2);
  const sa = Math.atan2(sz, sx);
  const ray = 0.6 * smooth(0.64, 0.7, fbm(sa * 9 + 2, sr * 0.5, 2) + 0.12 * Math.sin(sa * 17)) * smooth(2.0, 0.9, sr) * smooth(0.3, 0.8, fbm(sa * 3, sr * 4, 2) + 0.3);
  const spot = smooth(0.82, 0.86, fbm(x * 9 + 9, z * 9, 2)) * smooth(2.6, 1.2, sr);
  // flour settled on each tile's top ledge and caught in the grout under it
  const ledge = !grout ? smooth(0.36, 0.44, v) * smooth(0.3, 0.6, fbm(x * 5, kz * 3.7, 2) + 0.25) * smooth(0.4, 0.7, fbm(x * 9, kz * 3.7, 2) + 0.2) : (Math.abs(v) > 0.47 ? smooth(0.2, 0.6, fbm(x * 8, z * 8, 2)) * 0.3 : 0);
  const fw = clamp(Math.max(ray * 0.75, spot * 0.7, ledge * 0.85) * smooth(-0.2, 0.3, z), 0, 1);
  alb = lerp3(alb, [214, 202, 192], fw);
  const nf: V3 = fw > 0.5 && !grout ? nrm([0, -1, 0.5 * smooth(0.32, 0.46, -v)]) : nw;
  const [l, fall] = lampAt(p);
  const inC = inCone(p);
  const sh = inC > 0 ? shadowAt(p, l) : 1;
  const mid: V3 = [(kx + 0.5) * T - 0.31, WALL_Y, (kz + 0.5) * T + 0.05];
  const lm = 0.6 * inC + 0.4 * inCone(mid);
  const kl = lm * sh * Math.max(0, dot(nf, l)) * Math.min(1, fall * 1.4) * 1.45;
  let c: RGB = [alb[0] * (0.2 + kl * WARM[0]), alb[1] * (0.18 + kl * WARM[1]), alb[2] * (0.22 + kl * WARM[2])];
  if (!grout) {
    const rv = reflect(d, nw);
    const [core, bloom] = sheen(rv, l, { core: 0.08, bloom: 0.4 });
    c = add3(c, [520, 440, 380], core * sh * lm * (1 - fw));
    c = add3(c, [120, 60, 90], bloom * sh * lm * 0.8 * (1 - fw));
    c = add3(c, [40, 18, 34], smooth(0.1, 0.5, dot(nw, l)) * smooth(0.36, 0.46, Math.max(Math.abs(u), Math.abs(v))) * (0.6 + lm));
  }
  c = add3(c, [alb[0] * 0.1 + 3, alb[1] * 0.08 + 2, alb[2] * 0.11 + 5], 1);
  c = add3(c, [36, 26, 22], smooth(0.8, 0.0, z) * (0.3 + inC));
  return c;
}

// ——— the mist: flour hanging in the air, thick over the sack, lit where the cone crosses it ———

const CLOUD: V3 = [BX - 0.1, BY + 0.7, 1.75];
const MIST_IN: RGB = [520, 460, 370];
const MIST_OUT: RGB = [26, 20, 36];
/** The mist's density at p: a thin haze through the room, thick in the cloud rising off the burst. */
function mistAt(p: V3): number {
  const dx = p[0] - CLOUD[0];
  const dy = (p[1] - CLOUD[1]) * 1.2;
  const dz = (p[2] - CLOUD[2]) * 1.1;
  const cl = Math.exp(-(dx * dx + dy * dy + dz * dz) / 0.9);
  const n = fbm(p[0] * 1.6 + p[1] * 0.7, p[2] * 1.9 + 3, 2);
  // (and a low layer, settling over the floor)
  const low = 0.022 * smooth(0.9, 0.1, p[2]) * smooth(2.6, 0.5, p[1]);
  return (0.008 * smooth(2.7, 1.2, p[1]) + low + 0.36 * cl) * (0.35 + 1.3 * n) * smooth(-0.1, 0.4, p[2]) * smooth(3.4, 2.0, p[2]);
}
/** The mist laid over a ray's colour c, from the room's front (y −1.6) to the hit at t. */
function mistOver(c: RGB, d: V3, tHit: number): RGB {
  const t0 = d[1] > 0 ? Math.max(0, (-1.6 - EYE[1]) / d[1]) : 0;
  const t1 = Math.min(tHit, 13);
  if (t1 <= t0) return c;
  const NS = 6;
  const dt = (t1 - t0) / NS;
  let tau = 0;
  let r = 0;
  let g = 0;
  let b = 0;
  for (let i = 0; i < NS; i++) {
    const t = t0 + (i + 0.5) * dt;
    const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
    const m = mistAt(p) * dt;
    if (m <= 0) continue;
    const inC = inCone(p);
    const [, fall] = lampAt(p);
    const lt = inC * Math.min(1.3, fall * 1.6);
    const tr = Math.exp(-tau);
    r += m * tr * (MIST_OUT[0] + MIST_IN[0] * lt);
    g += m * tr * (MIST_OUT[1] + MIST_IN[1] * lt);
    b += m * tr * (MIST_OUT[2] + MIST_IN[2] * lt);
    tau += m * 1.15;
  }
  const tr = Math.exp(-tau);
  return [c[0] * tr + r, c[1] * tr + g, c[2] * tr + b];
}

// ——— tracing ———

const ID_FLOOR = 1;
const ID_WALL = 2;
const ID_BODY = 10;
const ID_FLAP = 11;
const ID_HEAP = 31;
const ID_SPILL = 32;

/** Where the eye's ray d enters and leaves the sphere (c, r): [enter, leave], or [∞, −∞] if it misses. */
function span(d: V3, c: V3, r: number): [number, number] {
  const ox = c[0] - EYE[0];
  const oy = c[1] - EYE[1];
  const oz = c[2] - EYE[2];
  const t = ox * d[0] + oy * d[1] + oz * d[2];
  const h = r * r - (ox * ox + oy * oy + oz * oz - t * t);
  if (h < 0) return [Infinity, -Infinity];
  const q = Math.sqrt(h);
  return [t - q, t + q];
}
function sample(x: number, y: number): Sample | null {
  const d = CAM.ray(x, y);
  const tdz = d[2] < 0 ? -EYE[2] / d[2] : Infinity;
  const tw = (WALL_Y - EYE[1]) / d[1];
  const tEnd = Math.min(tdz, tw);
  // march only across the sack's bounding sphere (the drift lies inside it)
  const [a0, a1] = span(d, BC, 1.75);
  const t0 = Math.max(4, a0);
  const t1 = Math.min(tEnd + 0.01, a1);
  const t = t1 > t0 ? march(sceneD, EYE, d, t0, t1, 0.001, 160) : -1;
  if (t > 0) {
    const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
    const bd = bodyD(p);
    const fd = flapsD(p);
    const hd = heapD(p);
    const dd = driftD(p);
    const m = Math.min(bd, fd, hd, dd);
    if (m === dd) return { id: ID_FLOOR, c: mistOver(shadeFloor(p), d, t) };
    const n = normalAt(sackD, p, 0.0012);
    if (m === hd) return { id: ID_HEAP, c: mistOver(shadeHeap(p, n, d), d, t) };
    if (m === fd) return { id: ID_FLAP + st.k, c: mistOver(shadeSack(p, n, d, true), d, t) };
    return { id: spillAt(p) > 0.5 ? ID_SPILL : ID_BODY, c: mistOver(shadeSack(p, n, d, false), d, t) };
  }
  if (tdz < tw) return { id: ID_FLOOR, c: mistOver(shadeFloor([EYE[0] + d[0] * tdz, EYE[1] + d[1] * tdz, 0]), d, tdz) };
  return { id: ID_WALL, c: mistOver(shadeWall([EYE[0] + d[0] * tw, WALL_Y, EYE[2] + d[2] * tw], d), d, tw) };
}
function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (hi < ID_BODY) return 1.2;
  if (lo < ID_BODY) return lo === ID_FLOOR && hi === ID_BODY ? 2.2 : 3;
  if (hi === ID_SPILL) return lo === ID_HEAP ? 0 : 1.4;
  if (hi === ID_HEAP) return 1.6;
  return 2;
}

// ——— the grain in the air ———

/** The grain: motes of flour hanging in the air, bright and crisp in the cone, faint lilac out of it. */
function grain(ctx: Ctx): void {
  ctx.save();
  for (let i = 0; i < 5200; i++) {
    const p: V3 = [-3.6 + 7.2 * hash(i, 1), -1.4 + 3.8 * hash(i, 2), 0.05 + 2.6 * hash(i, 3) ** 1.3];
    const m = mistAt(p);
    if (hash(i, 4) > m * 5) continue;
    const [sx, sy] = CAM.proj(p);
    if (sx < -2 || sx > W + 2 || sy < -2 || sy > H + 2) continue;
    const inC = inCone(p);
    const [, fall] = lampAt(p);
    const lt = inC * Math.min(1, fall * 1.4);
    const near = 8 / (8 + p[1]);
    const s = (0.8 + 1.6 * hash(i, 5) ** 3) * near;
    const a = 0.3 + 0.65 * lt;
    ctx.fillStyle = lt > 0.15 ? `rgba(255,246,226,${a})` : `rgba(180,166,206,${0.2 + 0.15 * hash(i, 6)})`;
    ctx.fillRect(sx - s / 2, sy - s / 2, s, s);
  }
  ctx.restore();
}

// (the grade and vignette centre on where the bulb's light lands, round the sack)
const [LX, LY] = CAM.proj([BX - 0.4, BY, 1.0]);
const L = keyLight({
  x: LX,
  y: LY,
  col: '#ffb468',
  reach: 520,
  dark: '#12060f',
  fill: '#3a1a34',
  hot: '#fff0da',
  rimCol: '#ffd496',
});

export const FLOUR_CARD: CardSceneSpec = {
  id: 'flour',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 160, r: 130 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'scene',
      draw: (ctx) => {
        traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 80);
        L.surround(ctx, 0.04);
        grain(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.06, sat: 0.06 }),
  shade: L.shade({ w: W, h: H }, 0.18, 0.55),
};

registerCardScene(FLOUR_CARD);
