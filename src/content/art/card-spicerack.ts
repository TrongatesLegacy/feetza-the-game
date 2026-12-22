// Spice Rack's card (Rare: a still and one idle beat; the re-pitch gate's SR7, the spiced peel, Rare re-pitch run 3,
// 2026-12-22). "Smacks burn +3, +3% crit, +3% stun" told by a peel dressed in three spices: a pale beech pizza peel
// stands tipped into an open three-compartment spice drawer (red chilli flakes, gold turmeric, black pepper) by a
// sunny kitchen window in the morning. Its front edge is buried across the three, so each third of the blade has come
// up coated in one spice, and each band gives off its cue: chilli embers (burn), a white-gold glint (crit) and little
// stun stars (stun). No foot; no glow on the blade (not Chili Flakes' night ember blade).
//
// Lit by one key: the morning sun through the window, off the picture to the left. It gives the blade a hot spot and
// a crisp terminator along its bevelled front edge, rims on the heaps, and lights the three colours against the
// kitchen's soft shade behind.
//
// Far to near: the kitchen behind, out of focus (per pixel); the worktop, the drawer and its three heaps, traced
// pixel by pixel with march.ts and inked; the peel (a sprite, traced and inked: beech with grain and flecks, a
// charred front edge, a worn ash handle, the three bands of spice); the drawer's front and the heaps in front of the
// blade (traced again over it, so the edge is buried); the cues. The beat (top): the blade flicks up as if swung,
// each band throws its puff with its cue in turn (embers, the glint, the stars), and it drops back and settles.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowFast } from '../../art/scene/kit';
import { type Sample, type V3, camera, cross, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth, vnoise } from '../../art/scene/pixels';
import { RARE_BUDGET, bump, rareLive, rise, spring } from '../../art/scene/rare';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#160c06';
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const rnd = (i: number, k: number): number => hash(i * 7 + 3, k * 13 + 1);
const smin = (a: number, b: number, k: number): number => {
  const h = sat(0.5 + (0.5 * (b - a)) / k);
  return b + (a - b) * h - k * h * (1 - h);
};

// ——— the camera (world: z up, y away from us; the drawer's top in the middle at the origin) ———

const CAM = camera({ cx: 272, cy: 206, k: 790, pitch: 0.4, dist: 9 });
const EYE = CAM.eye;

/** The sun (towards it: left, in front, up), its colour, the kitchen's fill. */
const SUN: V3 = norm([-0.8, -0.42, 0.5]);
const SUN_C: RGB = [1.55, 1.36, 1.08];
const SKY_C: RGB = [0.34, 0.36, 0.46];

// ——— the drawer and its heaps ———

const DX = 1.78;
const DY = 0.72;
const DZ = -0.95;
const WALL = 0.09;
/** The dividers between chilli | turmeric | pepper. */
const DIV = 0.56;
/** Each compartment's middle and its heap's peak. */
const HEAPS = [
  { x: -1.17, peak: 0.2 },
  { x: 0, peak: 0.14 },
  { x: 1.17, peak: 0.1 },
];

// ——— the peel ———

/** Its front edge's middle (buried in the heaps), its turn in its own plane (top to the right) and its lean back. */
const PE: V3 = [0.02, 0.06, -0.22];
const GAM = 0.56;
const BET = 0.16;
const PU: V3 = norm([Math.sin(GAM) * Math.cos(BET), Math.sin(BET), Math.cos(GAM) * Math.cos(BET)]);
const PS: V3 = norm([Math.cos(GAM), 0, -Math.sin(GAM)]);
const PN: V3 = (() => {
  const n = norm(cross(PS, PU));
  return n[1] > 0 ? ([-n[0], -n[1], -n[2]] as V3) : n;
})();
/** The blade's half width, its straight sides' height, its shoulders' height; the handle's end. */
const BW = 1.45;
const BH = 0.95;
const SH = 0.56;
const HEND = 2.62;

/** A point in the peel's frame: across (s), up its length (h), out of its face towards us (w). */
const PQ = [0, 0, 0];
function peelLocal(p: V3): void {
  const q: V3 = [p[0] - PE[0], p[1] - PE[1], p[2] - PE[2]];
  PQ[0] = dot(q, PS);
  PQ[1] = dot(q, PU);
  PQ[2] = dot(q, PN);
}
/** The blade's outline (2D, negative inside). */
function bladeD2(s: number, h: number): number {
  const qx = Math.abs(s) - (BW - 0.1);
  const qy = Math.abs(h - BH / 2) - (BH / 2 - 0.1);
  const rect = len2(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 0.1;
  const ell = (len2(s / BW, (h - BH) / SH) - 1) * SH;
  const neck = Math.max(Math.abs(s) - 0.2, Math.abs(h - (BH + SH)) - 0.18);
  return smin(Math.min(rect, ell), neck, 0.22);
}
/** The blade's half thickness: thin and bevelled at its front edge, rounded at its sides. */
const bladeT = (h: number, d2: number): number => (0.008 + 0.042 * smooth(0, 0.42, h)) * (0.25 + 0.75 * sat(-d2 / 0.2));

/** Which part: 10 blade, 11 handle. */
let PPART = 10;
function peelD(p: V3): number {
  peelLocal(p);
  const s = PQ[0];
  const h = PQ[1];
  const w = PQ[2];
  // far: its bound
  const b = Math.max(Math.abs(s) - BW - 0.1, -h - 0.1, h - HEND - 0.1, Math.abs(w) - 0.12);
  if (b > 0.12) {
    PPART = 10;
    return b;
  }
  const d2 = bladeD2(s, h);
  const blade = Math.max(d2, Math.abs(w) - bladeT(h, d2));
  // the handle: a round ash pole, swelling a little where it's held, a rounded end with its hanging hole
  const hr = 0.094 + 0.008 * Math.sin(sat((h - 1.9) / (HEND - 1.9)) * Math.PI);
  const hc = Math.max(len2(s, w) - hr, 1.7 - h, h - HEND + hr);
  const tip = len2(len2(s, w), h - (HEND - hr)) - hr;
  let handle = Math.min(hc, tip);
  const hole = len2(s, h - (HEND - 0.16)) - 0.03;
  handle = Math.max(handle, -hole);
  if (handle < blade) {
    PPART = 11;
    return smin(blade, handle, 0.05);
  }
  PPART = 10;
  return smin(blade, handle, 0.05);
}

/** A heap's height in its compartment at (x, y): mounded high round the blade where it pushed in. */
function heapZ(x: number, y: number): number {
  const i = x < -DIV ? 0 : x > DIV ? 2 : 1;
  const hp = HEAPS[i];
  const ux = (x - hp.x) / 0.6;
  const uy = y / DY;
  const mound = (hp.peak + 0.1) * Math.max(0, 1 - ux * ux) ** 0.7 * Math.max(0, 1 - uy * uy) ** 0.7;
  // the ridge the blade pushed up along its plane
  peelLocal([x, y, 0]);
  const ridge = 0.07 * Math.exp(-((PQ[2] / 0.16) ** 2)) * smooth(BW + 0.1, BW - 0.3, Math.abs(PQ[0]));
  const lump = (i === 1 ? 0.025 : 0.05) * (fbm(x * 3 + i * 7, y * 3, 3) - 0.5);
  return -0.16 + mound + ridge + lump;
}

/** Which part: 1 worktop, 2 the drawer's wood, 3 brass, 4 chilli, 5 turmeric, 6 pepper. */
let BPART = 1;
function drawerD(p: V3): number {
  const [x, y, z] = p;
  let best = 1e9;
  // the worktop: a butcher block the drawer stands on, running back to the kitchen behind
  const top = Math.max(z - DZ, y - 2.4);
  best = top;
  BPART = 1;
  const bx = Math.max(Math.abs(x) - DX, Math.abs(y) - DY, z - 0.02, DZ - z);
  if (bx > 0.6) return Math.min(best, bx - 0.1);
  // the box: walls round it, two dividers, the bottom
  const outer = Math.max(Math.abs(x) - DX, Math.abs(y) - DY, z, DZ - z);
  const inner = Math.max(Math.abs(x) - DX + WALL, Math.abs(y) - DY + WALL, DZ + 0.08 - z);
  let box = Math.max(outer, -inner);
  const dv = Math.max(Math.min(Math.abs(x - DIV), Math.abs(x + DIV)) - 0.035, Math.abs(y) - DY, z + 0.02, DZ - z);
  box = Math.min(box, dv);
  if (box < best) {
    best = box;
    BPART = 2;
  }
  // brass: a cup pull in the middle of the front, a little label frame on each compartment
  const pull = Math.max(len2(x, z + 0.5) - 0.2, Math.abs(y + DY + 0.03) - 0.03, z + 0.5);
  let brass = pull;
  for (const lx of [-1.17, 0, 1.17]) {
    if (lx === 0) continue;
    brass = Math.min(brass, Math.max(Math.abs(x - lx) - 0.22, Math.abs(z + 0.42) - 0.11, Math.abs(y + DY + 0.012) - 0.012));
  }
  if (brass < best) {
    best = brass;
    BPART = 3;
  }
  // the heaps
  if (Math.abs(x) < DX - WALL + 0.01 && Math.abs(y) < DY - WALL + 0.01) {
    const i = x < -DIV ? 4 : x > DIV ? 6 : 5;
    const hp = Math.max((z - heapZ(x, y)) * 0.6, Math.abs(x) - DX + WALL, Math.abs(y) - DY + WALL, DZ - z);
    if (hp < best) {
      best = hp;
      BPART = i;
    }
  }
  return best;
}

/** What a ray may see: 0 everything; 1 the back (no peel); 2 the peel only; 3 the front (what's in front of the blade). */
let SEE = 0;
let PART = 0;
function sdf(p: V3, see = SEE): number {
  if (see === 2) {
    const d = peelD(p);
    PART = PPART;
    return d;
  }
  const d = drawerD(p);
  PART = BPART;
  if (see === 1 || see === 3) return d;
  const e = peelD(p);
  if (e < d) {
    PART = PPART;
    return e;
  }
  return d;
}
const sdfAll = (p: V3): number => sdf(p, 0);

/** The sun's soft shadow from p (everything casts, the peel included; on the peel, only the peel). */
function sunShadow(p: V3, n: V3, see = 0): number {
  const o: V3 = [p[0] + n[0] * 0.01, p[1] + n[1] * 0.01, p[2] + n[2] * 0.01];
  let res = 1;
  let t = 0.015;
  for (let i = 0; i < 48 && t < 5; i++) {
    const h = sdf([o[0] + SUN[0] * t, o[1] + SUN[1] * t, o[2] + SUN[2] * t], see);
    if (h < 0.0006) return 0;
    res = Math.min(res, (18 * h) / t);
    t += Math.max(0.008, h * 0.8);
  }
  return smooth(0, 1, res);
}

function light(p: V3, n: V3, rd: V3, sh: number, alb: RGB, crisp = 0.07, rimK = 1): RGB {
  const l = dot(n, SUN);
  const key = sat((l + 0.02) / crisp) * (0.3 + 0.7 * Math.max(0, l)) * sh;
  const sky = 0.28 + 0.2 * Math.max(0, n[2]) + 0.1 * Math.max(0, -n[1]);
  const bounce = 0.16 * Math.max(0, -n[2]) + 0.08;
  const nv = Math.max(0, -dot(n, rd));
  const rim = rimK * (1 - nv) ** 2.5 * Math.max(0, l) * sh;
  const out: RGB = [0, 0, 0];
  for (let k = 0; k < 3; k++) out[k] = 255 * (alb[k] * (SUN_C[k] * key + SKY_C[k] * sky + [0.9, 0.7, 0.45][k] * bounce) + SUN_C[k] * rim * (0.35 + 0.65 * alb[k]));
  void p;
  return out;
}
const spec = (n: V3, rd: V3, sh: number, pw: number, a: number): number => sh * a * Math.max(0, dot(reflect(rd, n), SUN)) ** pw;

/** A cell-noise grain at (x, y) (its frequency f): the offset to the nearest grain's middle (in cells), its id. */
const GR = [0, 0, 0, 0];
function grain(x: number, y: number, f: number): void {
  const gx = x * f;
  const gy = y * f;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  let bd = 9;
  for (let a = -1; a <= 1; a++) {
    for (let b = -1; b <= 1; b++) {
      const cx = ix + a + 0.15 + 0.7 * hash(ix + a, iy + b);
      const cy = iy + b + 0.15 + 0.7 * hash(ix + a + 57, iy + b + 31);
      const d = len2(gx - cx, gy - cy);
      if (d < bd) {
        bd = d;
        GR[0] = gx - cx;
        GR[1] = gy - cy;
        GR[2] = hash(ix + a + 11, iy + b + 3);
        GR[3] = d;
      }
    }
  }
}

/** A spice's surface at (u, v) on it (a heap's top or the blade's coat): its colour and its bumped normal. */
function spiceAt(kind: number, u: number, v: number, n: V3, tu: V3, tv: V3, rd: V3, sh: number, p: V3): RGB {
  let alb: RGB;
  let nn = n;
  let gloss = 0;
  if (kind === 4) {
    // chilli flakes: torn red flakes every way, darker in their gaps, pale seeds among them; glossy
    grain(u, v, 34);
    const k = GR[2];
    alb = k < 0.1 ? hx('#f2d48a') : lerp3(hx('#a8160a'), hx('#ee4a14'), (k - 0.1) / 0.9);
    alb = mul3(alb, 0.55 + 0.45 * smooth(0.62, 0.2, GR[3]));
    const tilt = 0.9 * (hash(Math.floor(u * 34 * 7), Math.floor(v * 34 * 5)) - 0.5);
    nn = norm([n[0] + tu[0] * tilt + tv[0] * (k - 0.5), n[1] + tu[1] * tilt + tv[1] * (k - 0.5), n[2] + tu[2] * tilt + tv[2] * (k - 0.5)]);
    gloss = 1.6;
  } else if (kind === 5) {
    // turmeric: a fine powder, soft little slumps and a fine tooth
    alb = lerp3(hx('#e6960e'), hx('#f8bc26'), fbm(u * 18, v * 18, 3));
    alb = mul3(alb, 0.92 + 0.12 * vnoise(u * 160, v * 160));
    const e = 0.02;
    const f = (a: number, b: number): number => fbm(a * 9, b * 9, 3);
    const du = (f(u + e, v) - f(u - e, v)) / (2 * e);
    const dv = (f(u, v + e) - f(u, v - e)) / (2 * e);
    nn = norm([n[0] - (tu[0] * du + tv[0] * dv) * 0.06, n[1] - (tu[1] * du + tv[1] * dv) * 0.06, n[2] - (tu[2] * du + tv[2] * dv) * 0.06]);
  } else {
    // black pepper: coarse round grit, near black with brown-grey, each grain catching a sharp highlight
    grain(u, v, 40);
    const k = GR[2];
    const r = 0.44;
    const hgt = Math.sqrt(Math.max(0, 1 - (GR[3] / r) ** 2));
    alb = lerp3(hx('#1c1410'), hx('#5a4a3c'), k * 0.8);
    if (k > 0.85) alb = hx('#8a7a66');
    alb = mul3(alb, 0.4 + 0.6 * hgt);
    const gx = GR[0] / r;
    const gy = GR[1] / r;
    nn = norm([n[0] * hgt + (tu[0] * gx + tv[0] * gy) * 0.9, n[1] * hgt + (tu[1] * gx + tv[1] * gy) * 0.9, n[2] * hgt + (tu[2] * gx + tv[2] * gy) * 0.9]);
    gloss = 2.4 * hgt;
  }
  let c = light(p, nn, rd, sh, mul3(alb, 1 / 255), kind === 5 ? 0.25 : 0.12, kind === 5 ? 0.7 : 1.1);
  if (gloss > 0) c = add3(c, [255, 250, 236], spec(nn, rd, sh, 40, gloss));
  return c;
}

// ——— shading ———

function shadeDrawer(p: V3, rd: V3, part: number): Sample {
  const n = normalAt(sdfAll, p, 0.0015);
  const sh = dot(n, SUN) > -0.1 ? sunShadow(p, n) : 0;
  const [x, y, z] = p;
  if (part >= 4) {
    const c = spiceAt(part, x, y + z * 0.5, n, [1, 0, 0], [0, 1, 0], rd, sh, p);
    // the walls' shade low in each compartment
    const ao = smooth(0.02, 0.18, Math.min(DX - WALL - Math.abs(x), DY - WALL - Math.abs(y), Math.abs(Math.abs(x) - DIV) - 0.035 + 0.02));
    return { id: part, c: mul3(c, 0.62 + 0.38 * ao) };
  }
  if (part === 3) {
    // brass: warm, polished, mirroring the bright window
    const r = reflect(rd, n);
    const env = 0.35 + 1.4 * Math.max(0, dot(r, SUN)) ** 6 + 0.3 * Math.max(0, r[2]);
    let c: RGB = mul3([226, 170, 70], env * (0.4 + 0.6 * sh));
    c = add3(c, [255, 246, 220], spec(n, rd, sh, 60, 1.4));
    return { id: 3, c };
  }
  if (part === 1) {
    // the worktop: end-grain butcher block, oiled, a scatter of spilt spice near the drawer
    const bx = Math.floor(x * 2.2);
    const by = Math.floor(y * 3.4);
    let alb: RGB = lerp3(hx('#b07a44'), hx('#d4a468'), hash(bx, by) * 0.7 + 0.3 * fbm(x * 4, y * 4, 3));
    alb = mul3(alb, 0.88 + 0.12 * Math.sin((x * 2.2 - bx) * 40 + fbm(x * 9, y * 9, 2) * 6));
    const gap = Math.min(Math.abs(x * 2.2 - Math.round(x * 2.2)), Math.abs(y * 3.4 - Math.round(y * 3.4)));
    alb = lerp3(alb, hx('#5a3a20'), smooth(0.05, 0.0, gap) * 0.7);
    // spilt spice by the drawer's foot
    const sp = hash(Math.floor(x * 60), Math.floor(y * 60));
    if (sp > 0.985 && Math.abs(y + DY + 0.15) < 0.25 && Math.abs(x) < DX) alb = x < -DIV ? hx('#c02010') : x > DIV ? hx('#2a201a') : hx('#f0a818');
    alb = mul3(alb, 1 / 255);
    let c = light(p, n, rd, sh, alb, 0.1, 0.3);
    c = add3(c, [255, 240, 210], spec(n, rd, sh, 20, 0.25));
    // falls away into the soft dark behind
    c = mul3(c, 0.55 + 0.45 * smooth(2.2, 0.4, y));
    return { id: 1, c };
  }
  // the drawer: warm oak, its grain running along each board, darker and worn on the rim
  const front = Math.abs(n[1]) > 0.7;
  const side = Math.abs(n[0]) > 0.7;
  const gu = front ? x : side ? y : x;
  const gv = front || side ? z : y;
  let alb: RGB = lerp3(hx('#8a5428'), hx('#b8783e'), fbm(gu * 1.2, gv * 9 + fbm(gu * 3, gv * 3, 2) * 1.5, 4));
  alb = mul3(alb, 0.86 + 0.16 * Math.sin(gv * 60 + fbm(gu * 2, gv * 4, 3) * 8));
  if (vnoise(gu * 30, gv * 50) > 0.82) alb = mul3(alb, 0.8);
  // the rim, worn pale where hands and spoons have rubbed it
  if (z > -0.05) alb = lerp3(alb, hx('#c89a64'), 0.4);
  alb = mul3(alb, 1 / 255);
  let c = light(p, n, rd, sh, alb, 0.07, 0.9);
  c = add3(c, [255, 236, 200], spec(n, rd, sh, 24, 0.22));
  // inside: deep and warm
  if (z < -0.05 && !front && Math.abs(x) < DX - WALL + 0.01 && Math.abs(y) < DY - WALL + 0.01) c = mul3(c, 0.6);
  void y;
  return { id: 2, c };
}

/** Where on the blade each spice coats it: 0 none … 1 thick; which spice (4, 5, 6) by its third. */
function coatAt(s: number, h: number): [number, number] {
  const kind = s < -BW / 3 ? 4 : s > BW / 3 ? 6 : 5;
  // dipped to a ragged line, thinning up to it, a few clumps above it
  // dipped deep: from the edge up to a ragged line well above where it meets the heap now
  const zh = -0.08;
  const hHeap = (zh - (PE[2] + PS[2] * s)) / PU[2];
  const line = Math.max(hHeap, 0) + 0.6 + 0.07 * Math.sin(s * 5 + 1) + 0.1 * (fbm(s * 6, 3, 3) - 0.5);
  const z = h;
  let k = smooth(line + 0.04, line - 0.3, z);
  k = Math.max(k, smooth(0.62, 0.72, fbm(s * 14, h * 14, 3)) * smooth(line + 0.3, line, z) * 0.9);
  // the boundary between bands, a little ragged
  return [k, kind];
}

function shadePeel(p: V3, rd: V3, part: number): Sample {
  const n = normalAt((q) => peelD(q), p, 0.0012);
  const sh = dot(n, SUN) > -0.1 ? sunShadow(p, n, 2) : 0;
  peelLocal(p);
  const s = PQ[0];
  const h = PQ[1];
  const w = PQ[2];
  if (part === 11) {
    // the ash handle: long straight grain, worn darker and glossy where it's held, pale at its end
    const a = Math.atan2(w, s);
    let alb: RGB = lerp3(hx('#b48654'), hx('#d4ac76'), fbm(h * 1.5, a * 2, 3));
    alb = mul3(alb, 0.88 + 0.14 * Math.sin(a * 6 + h * 3 + fbm(h * 4, a, 2) * 5));
    const held = smooth(2.0, 2.25, h) * smooth(2.62, 2.45, h);
    alb = lerp3(alb, hx('#9a6a3a'), 0.45 * held);
    // a brass ferrule where the handle meets the blade
    const ring = smooth(0.02, 0.0, Math.abs(h - 1.82) - 0.06);
    if (ring > 0.5) {
      let c: RGB = mul3([226, 170, 70], 0.4 + 0.9 * Math.max(0, dot(n, SUN)) * sh + 0.2);
      c = add3(c, [255, 246, 220], spec(n, rd, sh, 50, 1.4));
      return { id: 12, c };
    }
    alb = mul3(alb, 1 / 255);
    let c = light(p, n, rd, sh, alb, 0.08, 1.2);
    c = add3(c, [255, 244, 220], spec(n, rd, sh, 30, 0.3 + 0.5 * held));
    return { id: 11, c };
  }
  const [k, kind] = coatAt(s, h);
  const face = Math.abs(w) > bladeT(h, bladeD2(s, h)) * 0.6;
  // beech: pale pink-gold, its grain running up the blade, the little dark flecks beech has; scorched along the front edge
  const gs = s + 0.04 * fbm(s * 2, h * 1.5, 3);
  let alb: RGB = lerp3(hx('#d8ac74'), hx('#f0cf9c'), fbm(gs * 3, h * 0.6, 4));
  // fine straight grain running up the blade, some lines darker
  const ln = Math.abs(((gs * 38) % 1 + 1) % 1 - 0.5);
  alb = mul3(alb, 1 - 0.3 * smooth(0.18, 0.02, ln) * (0.4 + 0.6 * vnoise(gs * 38, h * 2)));
  // beech's little dark flecks (its rays), short dashes along the grain
  if (vnoise(gs * 140, h * 9) > 0.8) alb = lerp3(alb, hx('#b07c4c'), 0.55);
  const char = smooth(0.16, 0.0, h) + 0.75 * smooth(0.09, 0.0, -bladeD2(s, h)) * (0.5 + 0.5 * fbm(s * 7, h * 7, 3));
  alb = lerp3(alb, lerp3(hx('#4a2410'), hx('#1e0e06'), smooth(0.08, 0, h)), sat(char) * (0.6 + 0.4 * fbm(s * 9, h * 20, 2)));
  alb = mul3(alb, 1 / 255);
  let c = light(p, n, rd, sh, alb, 0.06, 1.2);
  // the oiled face's soft sheen: the hot spot
  c = add3(c, [255, 246, 226], spec(n, rd, sh, 14, 0.14) + spec(n, rd, sh, 90, 0.25));
  if (face && k > 0.02) {
    // the coat: the spice stuck to the face, thick at the edge, thin and patchy up to its line
    const patch = kind === 5 ? smooth(0.05, 0.6, k + 0.2 * (fbm(s * 30, h * 30, 3) - 0.5)) : smooth(kind === 6 ? 0.12 : 0.25, kind === 6 ? 0.35 : 0.55, k + 0.35 * (fbm(s * 22 + kind, h * 22, 3) - 0.5));
    if (patch > 0) {
      const sp = spiceAt(kind, s * 0.9 + 3, h * 0.9, n, PS, PU, rd, sh, p);
      c = lerp3(c, sp, patch);
      return { id: 10, c };
    }
  }
  return { id: 10, c };
}

function sampleWith(see: number): (x: number, y: number) => Sample | null {
  return (x, y) => {
    SEE = see;
    const rd = CAM.ray(x, y);
    const t = march(sdf, EYE, rd, 4, 20, 0.0007, 200);
    SEE = 0;
    if (t < 0) return null;
    const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
    sdf(p, see);
    const part = PART;
    if (see === 3) {
      // the front: only what is nearer than the blade, inside the blade's span
      peelLocal(p);
      if (PQ[2] < 0 && Math.abs(PQ[0]) < BW + 0.15 && part !== 1) return null;
      if (part === 1) return null;
    }
    if (part >= 10) return shadePeel(p, rd, part);
    return shadeDrawer(p, rd, part);
  };
}

function inkW(a: number, b: number): number {
  if (a === 0 || b === 0) {
    const o = a || b;
    return o === 1 ? 0 : o >= 10 ? 2.1 : o >= 4 ? 1.3 : 1.7;
  }
  if (a >= 10 && b >= 10) return 1.0;
  if (a === 1 || b === 1) return 1.4;
  if (a === 3 || b === 3) return 0.9;
  if (a >= 4 && b >= 4) return 1.0;
  if (a >= 4 || b >= 4) return 1.1;
  return 1.2;
}

// ——— the kitchen behind, soft (per pixel) ———

function backPx(x: number, y: number, o: Float32Array): void {
  // the kitchen's warm shade, the morning light from the window on the left falling across it
  let c = lerp3(hx('#5a4232'), hx('#3a2a22'), smooth(0, 1, x / W) * 0.7 + 0.3 * (y / H));
  c = mul3(c, 0.92 + 0.12 * fbm(x * 0.01, y * 0.01, 3));
  // the window: bright, out of focus, its glazing bars soft
  const win = smooth(150, 70, x + (y - 40) * 0.25) * smooth(250, 200, y);
  if (win > 0) {
    const bars = smooth(10, 3, Math.abs(x - 60)) + smooth(10, 3, Math.abs(y - 110));
    const glass = lerp3(hx('#f4e2bc'), hx('#e8c48a'), sat(y / 240));
    c = lerp3(c, lerp3(glass, hx('#c8a882'), sat(bars) * 0.7), win);
  }
  // shafts of sun slanting down to the right, dust in them
  const sh = Math.max(0, Math.sin((x - y * 0.9) * 0.035 + 1)) ** 3 * smooth(420, 80, x) * smooth(0, 120, y);
  c = add3(c, [255, 220, 150], 0.2 * sh);
  // dust motes in the light
  {
    const ix = Math.floor(x / 9);
    const iy = Math.floor(y / 9);
    if (hash(ix, iy) > 0.94) {
      const d = len2(x - (ix + 0.5) * 9, y - (iy + 0.5) * 9);
      c = add3(c, [255, 236, 190], smooth(1.4, 0.4, d) * (0.45 * sh + 0.1));
    }
  }
  // a shelf behind, soft: jars and a copper pan as blurred shapes, dim
  const sy = 78;
  if (x > 300) {
    if (Math.abs(y - sy) < 4) c = lerp3(c, hx('#2a1c14'), 0.5 * smooth(4, 1, Math.abs(y - sy)));
    for (let k = 0; k < 4; k++) {
      const jx = 340 + k * 56;
      const jd = len2((x - jx) / 18, (y - (sy - 26)) / 26);
      const jc = [hx('#7a5038'), hx('#6a6a40'), hx('#8a3a20'), hx('#7a6a50')][k];
      c = lerp3(c, jc, 0.45 * smooth(1.15, 0.7, jd));
    }
    const pd = len2((x - 500) / 40, (y - 150) / 40);
    c = lerp3(c, hx('#a8582a'), 0.4 * smooth(1.1, 0.75, pd));
    c = add3(c, [255, 190, 120], 0.2 * smooth(0.5, 0.1, len2((x - 488) / 40, (y - 138) / 40)));
  }
  put(o, c);
}

// ——— the cues (embers, the glint, the stars) ———

/** A point on the blade's face (s across, h up) on the card. */
const onBlade = (s: number, h: number, w = 0.04): [number, number] => CAM.proj([PE[0] + PS[0] * s + PU[0] * h + PN[0] * w, PE[1] + PS[1] * s + PU[1] * h + PN[1] * w, PE[2] + PS[2] * s + PU[2] * h + PN[2] * w]);
const CHILLI = onBlade(-BW * 0.66, 0.95);
const TURM = onBlade(-0.12, 0.52);
const PEPPER = onBlade(BW * 0.66, 0.55);

/** An ember: a hot spark with its short trail. */
function ember(ctx: Ctx, x: number, y: number, dx: number, dy: number, r: number, a: number): void {
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#ff6a18', 0.55 * a);
  ctx.lineWidth = r * 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - dx, y - dy);
  ctx.lineTo(x, y);
  ctx.stroke();
  glowFast(ctx, x, y, r * 4, '#ff7a20', 0.4 * a);
  ctx.fillStyle = rgba('#fff2c0', a);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
const EMBERS = Array.from({ length: 12 }, (_, i) => {
  const [bx, by] = onBlade(-BW + 0.15 + rnd(i, 4) * (BW * 0.6), 0.35 + rnd(i, 5) * 0.55, 0.08);
  return { bx, by, dx: (rnd(i, 1) - 0.65) * 34, dy: -10 - rnd(i, 2) * 40, r: 1.6 + rnd(i, 3) * 1.4 };
});

/** The crit glint: a four-pointed white-gold star with a soft halo. */
function glint(ctx: Ctx, x: number, y: number, s: number, a: number, rot = 0.3): void {
  if (a <= 0.01 || s <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, 0, 0, s * 1.3, '#ffd870', 0.45 * a);
  ctx.fillStyle = rgba('#fffbe8', a);
  for (const [l, wdt] of [
    [s, s * 0.12],
    [s * 0.55, s * 0.08],
  ] as [number, number][]) {
    ctx.beginPath();
    ctx.moveTo(0, -l);
    ctx.quadraticCurveTo(wdt * 0.4, -wdt * 0.4, l, 0);
    ctx.quadraticCurveTo(wdt * 0.4, wdt * 0.4, 0, l);
    ctx.quadraticCurveTo(-wdt * 0.4, wdt * 0.4, -l, 0);
    ctx.quadraticCurveTo(-wdt * 0.4, -wdt * 0.4, 0, -l);
    ctx.fill();
    ctx.rotate(Math.PI / 4);
  }
  ctx.restore();
}

/** A stun star: a fat inked five-pointed star, gold with a pale face and a glint. */
function star(ctx: Ctx, x: number, y: number, r: number, rot: number, a: number): void {
  if (a <= 0.01) return;
  const path = (k: number): void => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = (i % 2 ? r * 0.48 : r) * k;
      const an = rot - Math.PI / 2 + (i / 10) * Math.PI * 2;
      ctx.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr);
    }
    ctx.closePath();
  };
  ctx.save();
  ctx.globalAlpha = a;
  ctx.lineJoin = 'round';
  path(1);
  ctx.fillStyle = INK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = '#f6b82a';
  ctx.fill();
  path(0.62);
  ctx.fillStyle = '#ffe680';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x - r * 0.25, y - r * 0.3, r * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
/** The stars' ring over the pepper band: three, on a tilted ellipse. */
function stars(ctx: Ctx, turn: number, k: number, a: number): void {
  const pts: [number, number, number][] = [];
  for (let i = 0; i < 3; i++) {
    const an = turn + (i / 3) * Math.PI * 2;
    pts.push([PEPPER[0] + Math.cos(an) * 34 * k, PEPPER[1] - 40 + Math.sin(an) * 10 * k, Math.sin(an)]);
  }
  pts.sort((p, q) => p[2] - q[2]);
  for (const [x, y, d] of pts) star(ctx, x, y, (14 + 3 * d) * k, turn * 0.6, a);
}

/** Spice trickling back off the blade into its compartment: a thin fall of specks. */
function trickles(ctx: Ctx, off: number, a: number): void {
  const cols = ['#d8300e', '#f6b424', '#2a1e16'];
  for (let b = 0; b < 3; b++) {
    for (let j = 0; j < 2; j++) {
      const s = (b - 1) * BW * 0.66 + (j - 0.5) * 0.35;
      const [x0, y0] = onBlade(s, Math.max(0, (-0.08 - (PE[2] + PS[2] * s)) / PU[2]) + 0.22 + 0.08 * j, 0.06);
      for (let i = 0; i < 12; i++) {
        const t = (i / 12 + off * 0.37 + j * 0.13) % 1;
        const x = x0 + 2 * Math.sin(i * 3);
        const y = y0 + t * 22;
        ctx.fillStyle = rgba(cols[b], a * (1 - t) * 0.95);
        ctx.beginPath();
        ctx.arc(x, y, 2 + 1 * rnd(i, b), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

/** The cues at rest, in the still: a few embers, the glint, the stars. */
function cues(ctx: Ctx): void {
  for (let i = 0; i < 10; i++) {
    const e = EMBERS[i];
    ember(ctx, e.bx + e.dx, e.by + e.dy, e.dx * 0.25, e.dy * 0.25, e.r, 1);
  }
  glint(ctx, TURM[0] + 6, TURM[1] - 4, 18, 1);
  stars(ctx, 0.5, 1, 1);
}

// ——— the layers ———

const L = keyLight({ x: -60, y: 60, col: '#fff0c8', reach: 520, dark: '#1a1010', fill: '#4a4458', hot: '#ffffff' });

/** The peel's box on the card (with room for its flick), the front's box. */
const PEEL_BOX = (() => {
  const pts: [number, number][] = [];
  for (const s of [-BW, BW]) for (const h of [-0.1, BH + SH]) pts.push(onBlade(s, h, 0));
  pts.push(onBlade(0, HEND, 0), onBlade(0.1, HEND, 0), onBlade(-0.1, HEND, 0));
  const xs = pts.map((q) => q[0]);
  const ys = pts.map((q) => q[1]);
  const x = Math.floor(Math.min(...xs)) - 8;
  const y = Math.max(0, Math.floor(Math.min(...ys)) - 8);
  return { x, y, w: Math.min(W, Math.ceil(Math.max(...xs)) + 8) - x, h: Math.ceil(Math.max(...ys)) + 6 - y };
})();
const FRONT_BOX = (() => {
  // only over the blade's buried part: the blade's width, from above the heaps down to its lowest corner
  const top = Math.floor(CAM.proj([0, -DY, 0.26])[1]);
  const lo = Math.max(onBlade(-BW, -0.1, 0)[1], onBlade(BW, -0.1, 0)[1]) + 6;
  const x0 = Math.max(PEEL_BOX.x, Math.floor(CAM.proj([-DX - 0.05, -DY, 0])[0]) - 3);
  const x1 = Math.min(PEEL_BOX.x + PEEL_BOX.w, Math.ceil(CAM.proj([DX + 0.05, -DY, 0])[0]) + 3);
  return { x: x0, y: top, w: x1 - x0, h: Math.ceil(lo) - top };
})();

export const SPICERACK_CARD: CardSceneSpec = {
  id: 'spicerack',
  frame: 'window',
  motion: 'idle',
  focus: { x: 268, y: 160, r: 120 },
  budget: RARE_BUDGET,
  layers: [
    {
      id: 'kitchen',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, backPx);
        L.surround(ctx, 0.3);
        traceSolid(ctx, { x: 0, y: 120, w: W, h: H - 120 }, 2, sampleWith(1), inkW, hex(INK), 40);
      },
    },
    {
      id: 'peel',
      motion: 'sprite',
      box: PEEL_BOX,
      draw: (ctx) => {
        traceSolid(ctx, PEEL_BOX, 2, sampleWith(2), inkW, hex(INK), 40);
        cues(ctx);
      },
    },
    {
      id: 'front',
      box: FRONT_BOX,
      draw: (ctx) => {
        traceSolid(ctx, FRONT_BOX, 2, sampleWith(3), inkW, hex(INK), 40);
        trickles(ctx, 0, 0.9);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.06, cool: 0.1, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.28, 0.55),
};

/** A spray of spice thrown off a band: specks in its colour flung up and out, falling back (a dust's specks stay
 *  small and drift; flakes and grains fall). */
function spray(ctx: Ctx, x: number, y: number, v: number, kind: number, a: number): void {
  if (a <= 0.01) return;
  const n = kind === 5 ? 26 : 18;
  for (let i = 0; i < n; i++) {
    const an = -Math.PI / 2 + (rnd(i, kind) - 0.5) * 2.4;
    const sp = 40 + rnd(i, kind + 9) * 70;
    const px = x + Math.cos(an) * sp * v * (kind === 5 ? 0.8 : 1);
    const py = y + Math.sin(an) * sp * v + (kind === 5 ? 40 : 160) * v * v;
    const r = kind === 5 ? 1.2 + rnd(i, 3) * 1.4 : 1.6 + rnd(i, 4) * 1.8;
    const col = kind === 4 ? (rnd(i, 5) > 0.85 ? '#f4d890' : '#d42a0c') : kind === 5 ? (rnd(i, 6) > 0.5 ? '#ffc232' : '#f09a10') : rnd(i, 7) > 0.8 ? '#7a6a5a' : '#1e1612';
    ctx.fillStyle = rgba(kind === 5 ? col : INK, a * 0.9);
    if (kind !== 5) {
      ctx.beginPath();
      ctx.arc(px, py, r + 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = rgba(col, a);
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // the turmeric's dust: a soft gold haze where it's flung
  if (kind === 5) glowFast(ctx, x, y - 30 * v, 26 + 30 * v, '#ffc040', 0.35 * a);
}
/** When each band throws its spray and its cue, one after another. */
const T_EMBER = 0.26;
const T_GLINT = 0.44;
const T_STARS = 0.6;

registerCardScene(
  SPICERACK_CARD,
  rareLive({
    loop: 5.5,
    at: 1.2,
    dur: 2.4,
    sprites: { peel: 1 },
    setup(k) {
      const peel = k.sprite('peel');
      const piv = onBlade(0, 0, 0);
      peel.pivot = [piv[0], piv[1]];
      /** The flick's lift (units up) at u: a dip into the drawer, a sharp flick up, a drop back with an overshoot. */
      const lift = (u: number): number => {
        const dip = -6 * bump(sat(u / 0.14), 0.5);
        const up = 34 * bump(sat((u - 0.1) / 0.48), 0.3);
        const settle = 7 * spring(sat((u - 0.55) / 0.45), 3, 0.05);
        return dip + up - settle;
      };
      const turnOf = (l: number): number => -0.0045 * l;
      /** Draw in the blade's own frame as it is moved. */
      const onPeel = (ctx: Ctx, l: number, fn: () => void): void => {
        ctx.save();
        ctx.translate(piv[0], piv[1] - l);
        ctx.rotate(turnOf(l));
        ctx.translate(-piv[0], -piv[1]);
        fn();
        ctx.restore();
      };
      return {
        beat(u) {
          const l = lift(u);
          peel.y = -l;
          peel.rotation = turnOf(l);
        },
        draw(ctx, u) {
          const fade = rise(1 - u, 0.08);
          const l = lift(u);
          // spice shaken off the blade's edge as it lifts, trickling back
          onPeel(ctx, l, () => trickles(ctx, u * 3, bump(u, 0.4)));
          // the chilli band: flakes flung and a burst of embers rising
          const ve = sat((u - T_EMBER) / 0.5);
          if (ve > 0) {
            const a = rise(ve, 0.1) * (1 - ve) * fade;
            onPeel(ctx, l, () => {
              spray(ctx, CHILLI[0], CHILLI[1] + 6, ve, 4, a);
              for (let i = 0; i < EMBERS.length; i++) {
                const e = EMBERS[i];
                ember(ctx, e.bx + e.dx * (1 + 1.6 * ve), e.by + e.dy * (1 + 2.2 * ve), e.dx * 0.35, e.dy * 0.35, e.r * 1.4, a);
              }
            });
          }
          // the turmeric band: a gold dust and the crit glint flaring
          const vg = sat((u - T_GLINT) / 0.45);
          if (vg > 0) {
            const a = rise(vg, 0.1) * (1 - vg) * fade;
            const g = bump(vg, 0.3);
            onPeel(ctx, l, () => {
              spray(ctx, TURM[0], TURM[1] + 8, vg, 5, a);
              glint(ctx, TURM[0] + 6, TURM[1] - 4, 18 + 16 * g, g, 0.3 + g * 0.6);
            });
          }
          // the pepper band: grit flung, and a second ring of stars swelling out and spinning round it
          const vs = sat((u - T_STARS) / 0.4);
          if (vs > 0) {
            const a = rise(vs, 0.1) * (1 - vs) * fade;
            const sb = bump(vs, 0.35);
            onPeel(ctx, l, () => {
              spray(ctx, PEPPER[0], PEPPER[1] + 8, vs, 6, a);
              stars(ctx, 0.5 + Math.PI / 3 + vs * Math.PI * 2, 1.15 + 0.45 * sb, sb);
            });
          }
        },
      };
    },
  }),
);
