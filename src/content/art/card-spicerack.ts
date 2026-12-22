// Spice Rack's card (Rare; Rare fix run F, 2026-12-22, to Tron's note on the spiced peel: "the peel is going through
// the spice dividers so this doesn't make sense physicly"). "Smacks: burn +3, +3% crit, +3% stun" told at a glance,
// with everything resting as it would: a pale beech pizza peel lies flat on a butcher-block worktop by a sunny
// morning window, dressed in three stripes of spice down its blade (red chilli flakes, gold turmeric, black pepper);
// behind it a little wooden spice rack stands on the worktop holding the three jars they came from, each jar behind
// its own stripe, each label marked with its effect (a flame, a glint, a star). Each stripe gives off its cue all the
// time: embers rising off the chilli (burn), a white-gold glint on the turmeric (crit), stun stars circling over the
// pepper (stun). No foot.
//
// Lit by one key: the morning sun through the window off the picture to the left (the blade's hot spot, the jars'
// bright glass edges, shadows falling back and to the right); the kitchen behind in soft warm shade.
//
// Far to near: the kitchen behind, out of focus (per pixel); the worktop, the rack and its jars, the peel lying in
// front, all traced pixel by pixel with march.ts and inked. Motion (top): the cues never stop (embers rising, the
// glint breathing, the stars circling, dust turning in the sun), every term on whole cycles of the loop so it wraps
// seamlessly; the beat rides on top and flares each cue in turn (a lick of flame and a burst of embers, the glint
// flashing with sparkles, the stars swelling and whirling a turn), then all settle back to the steady motion.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowFast } from '../../art/scene/kit';
import { type Sample, type V3, camera, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth, vnoise } from '../../art/scene/pixels';
import { RARE_BUDGET, bump } from '../../art/scene/rare';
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
const TAU = Math.PI * 2;

// ——— the camera (world: z up, y away from us; the worktop at z = 0) ———

const CAM = camera({ cx: 280, cy: 236, k: 960, pitch: 0.5, dist: 9 });
const EYE = CAM.eye;

/** The sun (towards it: left, in front, up), its colour, the kitchen's fill. */
const SUN: V3 = norm([-0.65, -0.5, 0.58]);
const SUN_C: RGB = [1.55, 1.36, 1.08];
const SKY_C: RGB = [0.34, 0.36, 0.46];

// ——— the peel, lying flat on the worktop ———

/** Its front edge's middle (on the worktop), the way along it from the front edge to the handle (towards us and to
 *  the right), across it (to the right), out of its face (up). */
const PE: V3 = [-0.1, 0.8, 0];
const PU: V3 = norm([0.36, -1, 0]);
const PS: V3 = norm([1, 0.36, 0]);
const PN: V3 = [0, 0, 1];
/** The blade's half width, its straight sides' length, its shoulders'; the handle's radius and its end. */
const BW = 1.62;
const BH = 0.72;
const SH = 0.44;
const HR = 0.075;
const HEND = 3.6;

/** A point in the peel's frame: across (s), along (h), up off the worktop (w). */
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
/** The blade's thickness: flat underneath on the worktop, bevelled thin to its front edge, eased round its sides. */
const bladeT = (h: number, d2: number): number => (0.016 + 0.07 * smooth(0, 0.42, h)) * (0.3 + 0.7 * sat(-d2 / 0.2));

/** The three stripes of spice down the blade (chilli, turmeric, pepper, left to right): which one at (s, h) (0, 1, 2;
 *  -1 bare wood) and how thick it lies there (a low ridge, thinning ragged to its edges, bare wood between). */
const CO = [0, 0];
function coatAt(s: number, h: number, d2: number): void {
  CO[0] = -1;
  CO[1] = 0;
  if (h < 0.08 || h > BH + 0.32 || d2 > -0.05) return;
  const f = (s + BW) / ((2 * BW) / 3);
  const i = Math.floor(f);
  if (i < 0 || i > 2) return;
  const fr = f - i;
  const rag = 0.06 * (vnoise(h * 11 + i * 9, i * 3.1) - 0.5) + 0.03 * (vnoise(h * 37, i * 5.3 + 2) - 0.5);
  const lo = 0.1 + rag;
  const hi = 0.9 - rag * 0.8;
  const m = smooth(lo, lo + 0.16, fr) * smooth(hi, hi - 0.16, fr);
  const along = smooth(0.08, 0.2, h) * smooth(BH + 0.32, BH + 0.08 - 0.08 * vnoise(s * 6, 2), h) * sat(-d2 / 0.1);
  const k = m * along;
  if (k <= 0) return;
  CO[0] = i;
  CO[1] = 0.05 * k * (0.75 + 0.35 * vnoise(s * 9, h * 9));
}

/** Which part: 10 blade, 11 handle, 13–15 a stripe of spice. */
let PPART = 10;
function peelD(p: V3): number {
  peelLocal(p);
  const s = PQ[0];
  const h = PQ[1];
  const w = PQ[2];
  const b = Math.max(Math.abs(s) - BW - 0.1, -h - 0.1, h - HEND - 0.1, w - 0.22, -w - 0.02);
  if (b > 0.12) {
    PPART = 10;
    return b;
  }
  const d2 = bladeD2(s, h);
  // a slab on the worktop: its underside flat on it, its top bevelled; the spice lying on its top
  const bt = bladeT(h, d2);
  coatAt(s, h, d2);
  const top = bt + CO[1];
  const blade = Math.max(d2, -w, w - top);
  // the handle: a round ash pole lying on the worktop too, a rounded end with its hanging hole
  const hc = Math.max(len2(s, w - HR) - HR, BH + SH + 0.1 - h, h - HEND + HR);
  const tip = len2(len2(s, w - HR), h - (HEND - HR)) - HR;
  let handle = Math.min(hc, tip);
  const hole = len2(s, h - (HEND - 0.17)) - 0.028;
  handle = Math.max(handle, -hole);
  if (handle < blade) PPART = 11;
  else PPART = CO[0] >= 0 && w > bt + 0.004 ? 13 + CO[0] : 10;
  return smin(blade, handle, 0.05);
}

// ——— the rack and its jars ———

/** The rack: its half width, its shelf's front and back (y), the jars' radius and their line (y). */
const RX = 1.95;
const RY0 = 1.66;
const RY1 = 2.48;
const JR = 0.3;
const JY = 2.07;
/** The jars: chilli, turmeric, pepper (left to right, each behind its stripe), how full each is. */
const JARS = [
  { x: -1.2, fill: 0.9 },
  { x: 0, fill: 0.94 },
  { x: 1.2, fill: 0.86 },
];
const JZ0 = 0.1;
const JZ1 = 0.68;
const CAP1 = 0.9;
/** The worktop's back edge (beyond it, the kitchen). */
const BACK = 4.2;

/** Which part: 1 worktop, 2 the rack's wood, 3 a cap's steel, 20–22 a jar's glass. */
let BPART = 1;
let JAR = 0;
function rackD(p: V3): number {
  const [x, y, z] = p;
  let best = Math.max(z, y - BACK);
  BPART = 1;
  const bx = Math.max(Math.abs(x) - RX, y - RY1, RY0 - y, z - 1.25);
  if (bx > 0.3) return Math.min(best, bx - 0.05);
  // the shelf, the back board with its arched crest, the sides curving down to the front, the rail across the jars
  const shelf = Math.max(Math.abs(x) - RX, Math.abs(y - (RY0 + RY1) / 2) - (RY1 - RY0) / 2, Math.abs(z - 0.05) - 0.05);
  const crest = 0.98 + 0.2 * (1 - (x / RX) ** 2);
  const back = Math.max(Math.abs(x) - RX, Math.abs(y - (RY1 - 0.04)) - 0.04, z - crest, -z);
  const sideTop = 0.22 + 0.7 * Math.sqrt(sat((y - RY0) / (RY1 - RY0)));
  const side = Math.max(Math.abs(Math.abs(x) - (RX - 0.045)) - 0.045, Math.abs(y - (RY0 + RY1) / 2) - (RY1 - RY0) / 2, z - sideTop, -z);
  const rail = Math.max(len2(y - (RY0 + 0.04), z - 0.14) - 0.035, Math.abs(x) - RX + 0.05);
  const wood = Math.min(shelf, back, side, rail);
  if (wood < best) {
    best = wood;
    BPART = 2;
  }
  // the jars: round glass with a rounded shoulder up to a short neck, a ridged steel shaker cap
  for (let i = 0; i < 3; i++) {
    const jx = x - JARS[i].x;
    const jy = y - JY;
    const r = len2(jx, jy);
    if (r > JR + 0.1) {
      // (far from this jar: its distance is at least this, so the march can't step into it)
      best = Math.min(best, r - JR - 0.02);
      continue;
    }
    const body = Math.max(r - JR, JZ0 - z, z - (JZ1 - 0.1));
    const shoulder = Math.max(len2(Math.max(r - (JR - 0.1), 0), Math.max(z - (JZ1 - 0.1), 0)) - 0.1, JZ0 - z);
    const neck = Math.max(r - 0.21, Math.abs(z - (JZ1 + 0.05)) - 0.07);
    const jar = smin(Math.min(body, shoulder), neck, 0.03);
    if (jar < best) {
      best = jar;
      BPART = 20 + i;
      JAR = i;
    }
    const ridge = 0.005 * Math.sin(Math.atan2(jy, jx) * 44) * smooth(CAP1 - 0.03, CAP1 - 0.06, z);
    const cap = Math.max(r - 0.235 - ridge, Math.abs(z - (CAP1 - 0.075)) - 0.075) - 0.008;
    if (cap < best) {
      best = cap;
      BPART = 3;
      JAR = i;
    }
  }
  return best;
}

let PART = 0;
function sdf(p: V3): number {
  const d = rackD(p);
  const part = BPART;
  const e = peelD(p);
  if (e < d) {
    PART = PPART;
    return e;
  }
  PART = part;
  return d;
}

/** The sun's soft shadow from p. */
function sunShadow(p: V3, n: V3): number {
  const o: V3 = [p[0] + n[0] * 0.01, p[1] + n[1] * 0.01, p[2] + n[2] * 0.01];
  let res = 1;
  let t = 0.015;
  for (let i = 0; i < 56 && t < 6; i++) {
    const q: V3 = [o[0] + SUN[0] * t, o[1] + SUN[1] * t, o[2] + SUN[2] * t];
    if (q[2] > 2) break;
    const h = sdf(q);
    if (h < 0.0006) return 0;
    res = Math.min(res, (14 * h) / t);
    t += Math.max(0.008, h * 0.8);
  }
  return smooth(0, 1, res);
}

function light(n: V3, rd: V3, sh: number, alb: RGB, crisp = 0.07, rimK = 1): RGB {
  const l = dot(n, SUN);
  const key = sat((l + 0.02) / crisp) * (0.3 + 0.7 * Math.max(0, l)) * sh;
  const sky = 0.28 + 0.2 * Math.max(0, n[2]) + 0.1 * Math.max(0, -n[1]);
  const bounce = 0.16 * Math.max(0, -n[2]) + 0.08;
  const nv = Math.max(0, -dot(n, rd));
  const rim = rimK * (1 - nv) ** 2.5 * Math.max(0, l) * sh;
  const out: RGB = [0, 0, 0];
  const bc = [0.9, 0.7, 0.45];
  for (let k = 0; k < 3; k++) out[k] = 255 * (alb[k] * (SUN_C[k] * key + SKY_C[k] * sky + bc[k] * bounce) + SUN_C[k] * rim * (0.35 + 0.65 * alb[k]));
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

/** A spice's surface at (u, v) on it (0 chilli, 1 turmeric, 2 pepper): its lit colour, its normal bumped. */
function spiceAt(kind: number, u: number, v: number, n: V3, tu: V3, tv: V3, rd: V3, sh: number): RGB {
  let alb: RGB;
  let nn = n;
  let gloss = 0;
  if (kind === 0) {
    // chilli flakes: torn red flakes every way, darker in their gaps, pale seeds among them; glossy
    grain(u, v, 34);
    const k = GR[2];
    alb = k < 0.1 ? hx('#f2d48a') : lerp3(hx('#a8160a'), hx('#ee4a14'), (k - 0.1) / 0.9);
    alb = mul3(alb, 0.55 + 0.45 * smooth(0.62, 0.2, GR[3]));
    const tilt = 0.9 * (hash(Math.floor(u * 34 * 7), Math.floor(v * 34 * 5)) - 0.5);
    nn = norm([n[0] + tu[0] * tilt + tv[0] * (k - 0.5), n[1] + tu[1] * tilt + tv[1] * (k - 0.5), n[2] + tu[2] * tilt + tv[2] * (k - 0.5)]);
    gloss = 1.6;
  } else if (kind === 1) {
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
  let c = light(nn, rd, sh, mul3(alb, 1 / 255), kind === 1 ? 0.25 : 0.12, kind === 1 ? 0.7 : 1.1);
  if (gloss > 0) c = add3(c, [255, 250, 236], spec(nn, rd, sh, 40, gloss));
  return c;
}

// ——— shading ———

/** The labels' marks (u across, v up, from the label's middle): 0 a flame, 1 a four-point glint, 2 a star. */
function markAt(i: number, u: number, v: number): boolean {
  if (i === 0) {
    // a flame: a tall tongue leaning a little, two shorter tongues licking up either side of it, a round base
    const tongue = (cx: number, base: number, top: number, wd: number, lean: number): boolean => {
      if (v < base || v > top) return false;
      const k = (v - base) / (top - base);
      const half = wd * Math.sin(Math.PI * Math.min(1, 0.25 + k * 0.85)) ** 0.8 * (1 - k) ** 0.35;
      return Math.abs(u - cx - lean * k * k) < half;
    };
    return tongue(0, -0.075, 0.085, 0.05, 0.018) || tongue(-0.034, -0.06, 0.03, 0.026, -0.02) || tongue(0.036, -0.06, 0.04, 0.026, 0.022);
  }
  const r = len2(u, v);
  const a = Math.atan2(v, u);
  if (i === 1) {
    // an impact burst, the crit's mark: ten ragged spikes
    const k = ((((a / TAU) * 10 + 0.25) % 1) + 1) % 1;
    const tip = 0.082 + 0.018 * Math.sin(Math.floor((a / TAU) * 10 + 0.25) * 2.7);
    return r < 0.04 + (tip - 0.04) * Math.abs(1 - 2 * k) ** 1.6;
  }
  // a dizzy spiral, the stun's mark: about three turns out from the middle
  if (r > 0.082) return false;
  const f = r / 0.034 - a / TAU;
  return Math.abs((((f % 1) + 1) % 1) - 0.5) > 0.22 || r < 0.014;
}
const MARK: RGB[] = [hx('#d8300c'), hx('#f07a12'), hx('#3a3e8a')];
const SPICE: RGB[] = [hx('#c42a10'), hx('#f0a820'), hx('#2a2018')];

function shadeRack(p: V3, rd: V3, part: number): Sample {
  const n = normalAt(sdf, p, 0.0015);
  const sh = dot(n, SUN) > -0.1 ? sunShadow(p, n) : 0;
  const [x, y, z] = p;
  if (part >= 20) {
    // a glass jar: the spice pressed against it up to its fill, empty glass above; the window's streak down its sunny
    // side, its rim bright, a little of its colour tinting the glass
    const i = part - 20;
    const jx = x - JARS[i].x;
    const jy = y - JY;
    const a = Math.atan2(jy, jx);
    const u = (a + Math.PI / 2) * JR;
    const v = z - 0.35;
    const nv = Math.max(0, -dot(n, rd));
    const fres = 0.06 + 0.9 * (1 - nv) ** 4;
    // the label: kraft paper round its front, its mark
    if (Math.abs(u) < 0.24 && Math.abs(v) < 0.14) {
      const mk = markAt(i, u / 1.3, (v + 0.004) / 1.3);
      let alb: RGB = mk ? MARK[i] : lerp3(hx('#cdb088'), hx('#e2caa0'), fbm(u * 30, v * 30, 3));
      if (!mk && Math.abs(Math.abs(v) - 0.118) < 0.007) alb = mul3(alb, 0.72);
      let c = light(n, rd, sh, mul3(alb, 1 / 255), 0.12, 0.5);
      c = add3(c, [255, 246, 226], spec(n, rd, sh, 20, 0.12));
      return { id: mk ? 26 + i : 23 + i, c };
    }
    const fillZ = JZ0 + 0.02 + JARS[i].fill * (JZ1 - 0.1 - JZ0);
    let c: RGB;
    if (z < fillZ + 0.012 * Math.sin(a * 5 + i)) {
      c = mul3(spiceAt(i, u * 1.1 + i * 3, z * 1.1, n, [-Math.sin(a), Math.cos(a), 0], [0, 0, 1], rd, sh * 0.9), 0.82);
      // darker deeper into the jar's turn away from us
      c = mul3(c, 0.55 + 0.45 * nv);
    } else {
      // empty glass: the rack's back board seen dim through it, a cool sheen
      const wood: RGB = mul3([150, 98, 56], 0.55 + 0.25 * nv);
      c = lerp3(wood, SPICE[i], 0.15);
    }
    c = lerp3(c, mul3([214, 226, 236], 0.4 + 0.9 * Math.max(0, n[2])), fres * 0.6);
    // the window's streak: a tall soft bright band down the sun's side, and a thin hard one
    const r = reflect(rd, n);
    const streak = Math.max(0, dot(r, SUN)) ** 18 * 1.5 + smooth(0.9, 0.97, dot(norm([r[0], r[1], 0]), norm([SUN[0], SUN[1], 0]))) * 0.5 * smooth(-0.3, 0.3, r[2]);
    c = add3(c, [255, 250, 236], streak * (0.4 + 0.6 * sh));
    return { id: part, c };
  }
  if (part === 3) {
    // a shaker cap: brushed steel, its ridges down the side, its top punched with holes
    const i = JAR;
    const jx = x - JARS[i].x;
    const jy = y - JY;
    if (n[2] > 0.7) {
      const hx2 = jx * 22;
      const hy2 = jy * 22;
      const hole = len2(hx2 - Math.round(hx2), hy2 - Math.round(hy2)) < 0.26 && len2(jx, jy) < 0.16;
      if (hole) return { id: 3, c: [26, 20, 16] };
    }
    const r = reflect(rd, n);
    const env = 0.3 + 1.3 * Math.max(0, dot(r, SUN)) ** 8 + 0.35 * Math.max(0, r[2]) + 0.1 * vnoise(Math.atan2(jy, jx) * 30, z * 200);
    let c: RGB = mul3([214, 218, 224], (0.25 + env) * (0.55 + 0.45 * sh));
    c = add3(c, [255, 250, 240], spec(n, rd, sh, 60, 1.2));
    return { id: 3, c };
  }
  if (part === 1) {
    // the worktop: end-grain butcher block, oiled, a few specks of spilt spice by the rack
    const bx = Math.floor(x * 2.2);
    const by = Math.floor(y * 3.4);
    let alb: RGB = lerp3(hx('#8a5630'), hx('#a8723e'), hash(bx, by) * 0.45 + 0.55 * fbm(x * 4, y * 4, 3));
    // each block's end grain: faint growth rings round a heart off to one side, fading with distance (no shimmer)
    const rings = Math.sin(len2(x * 2.2 - bx - 0.2 - 0.6 * hash(bx + 5, by), y * 3.4 - by + 0.4) * 22 + fbm(x * 6, y * 6, 2) * 3);
    alb = mul3(alb, 1 - 0.05 * rings * smooth(3.5, 1, y));
    const gap = Math.min(Math.abs(x * 2.2 - Math.round(x * 2.2)), Math.abs(y * 3.4 - Math.round(y * 3.4)));
    alb = lerp3(alb, hx('#6a4426'), smooth(0.04, 0.0, gap) * 0.45);
    const sp = hash(Math.floor(x * 60), Math.floor(y * 60));
    if (sp > 0.986 && y > 1.35 && y < 1.72 && Math.abs(x) < RX) alb = SPICE[x < -0.6 ? 0 : x > 0.6 ? 2 : 1];
    alb = mul3(alb, 1 / 255);
    let c = light(n, rd, sh, alb, 0.1, 0.3);
    c = add3(c, [255, 240, 210], spec(n, rd, sh, 20, 0.25));
    // falls away into the soft shade behind
    c = mul3(c, 0.6 + 0.4 * smooth(BACK, 1.5, y));
    if (n[1] > 0.5) c = mul3(c, 0.5);
    // the soft dark where the peel lies on it
    c = mul3(c, 0.6 + 0.4 * smooth(0, 0.1, peelD([x, y, 0.01])));
    return { id: 1, c };
  }
  // the rack's wood: warm oak, its grain along each board
  const front = Math.abs(n[1]) > 0.7;
  const side = Math.abs(n[0]) > 0.7;
  const gu = front ? x : side ? y : x;
  const gv = front || side ? z : y;
  let alb: RGB = lerp3(hx('#7a4620'), hx('#a8683a'), fbm(gu * 1.2, gv * 9 + fbm(gu * 3, gv * 3, 2) * 1.5, 4));
  alb = mul3(alb, 0.86 + 0.16 * Math.sin(gv * 60 + fbm(gu * 2, gv * 4, 3) * 8));
  if (vnoise(gu * 30, gv * 50) > 0.82) alb = mul3(alb, 0.8);
  alb = mul3(alb, 1 / 255);
  let c = light(n, rd, sh, alb, 0.07, 0.9);
  c = add3(c, [255, 236, 200], spec(n, rd, sh, 24, 0.22));
  return { id: 2, c };
}

function shadePeel(p: V3, rd: V3, part: number): Sample {
  const n = normalAt(peelD, p, 0.0012);
  const sh = dot(n, SUN) > -0.1 ? sunShadow(p, n) : 0;
  peelLocal(p);
  const s = PQ[0];
  const h = PQ[1];
  if (part >= 13) {
    const c = spiceAt(part - 13, s * 0.9 + 3, h * 0.9, n, PS, PU, rd, sh);
    return { id: part, c };
  }
  if (part === 11) {
    // the ash handle: long straight grain, worn darker and glossy where it's held, a brass ferrule at the blade
    const a = Math.atan2(PQ[2] - HR, s);
    let alb: RGB = lerp3(hx('#b48654'), hx('#d4ac76'), fbm(h * 1.5, a * 2, 3));
    alb = mul3(alb, 0.88 + 0.14 * Math.sin(a * 6 + h * 3 + fbm(h * 4, a, 2) * 5));
    const held = smooth(2.6, 2.9, h) * smooth(3.5, 3.2, h);
    alb = lerp3(alb, hx('#9a6a3a'), 0.45 * held);
    if (Math.abs(h - (BH + SH + 0.24)) < 0.06) {
      let c: RGB = mul3([226, 170, 70], 0.4 + 0.9 * Math.max(0, dot(n, SUN)) * sh + 0.2);
      c = add3(c, [255, 246, 220], spec(n, rd, sh, 50, 1.4));
      return { id: 12, c };
    }
    alb = mul3(alb, 1 / 255);
    let c = light(n, rd, sh, alb, 0.08, 1.2);
    c = add3(c, [255, 244, 220], spec(n, rd, sh, 30, 0.3 + 0.5 * held));
    return { id: 11, c };
  }
  // beech: pale pink-gold, its grain running along the blade, beech's little dark flecks; scorched at the front edge
  const gs = s + 0.04 * fbm(s * 2, h * 1.5, 3);
  let alb: RGB = lerp3(hx('#d8ac74'), hx('#f0cf9c'), fbm(gs * 3, h * 0.6, 4));
  const ln = Math.abs(((((gs * 38) % 1) + 1) % 1) - 0.5);
  alb = mul3(alb, 1 - 0.3 * smooth(0.18, 0.02, ln) * (0.4 + 0.6 * vnoise(gs * 38, h * 2)));
  if (vnoise(gs * 140, h * 9) > 0.8) alb = lerp3(alb, hx('#b07c4c'), 0.55);
  const char = smooth(0.14, 0.0, h) + 0.6 * smooth(0.08, 0.0, -bladeD2(s, h)) * (0.5 + 0.5 * fbm(s * 7, h * 7, 3));
  alb = lerp3(alb, lerp3(hx('#4a2410'), hx('#1e0e06'), smooth(0.08, 0, h)), sat(char) * (0.6 + 0.4 * fbm(s * 9, h * 20, 2)));
  // a dusting of each spice on the bare wood beside its stripe
  const bi = Math.min(2, Math.max(0, Math.floor((s + BW) / ((2 * BW) / 3))));
  if (h > 0.1 && h < BH + 0.3 && hash(Math.floor(s * 70), Math.floor(h * 70)) > 0.93) alb = lerp3(alb, SPICE[bi], 0.85);
  alb = mul3(alb, 1 / 255);
  let c = light(n, rd, sh, alb, 0.06, 1.2);
  c = add3(c, [255, 246, 226], spec(n, rd, sh, 14, 0.14) + spec(n, rd, sh, 90, 0.25));
  return { id: 10, c };
}

function sample(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const t = march(sdf, EYE, rd, 4, 24, 0.0007, 220);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  sdf(p);
  const part = PART;
  if (part >= 10 && part < 20) return shadePeel(p, rd, part);
  return shadeRack(p, rd, part);
}

function inkW(a: number, b: number): number {
  if (a === 0 || b === 0) {
    const o = a || b;
    return o === 1 ? 1.2 : o >= 10 && o < 20 ? 2.1 : 1.7;
  }
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (lo >= 23) return 0.9;
  if (lo >= 20 && hi >= 23) return 1.0;
  if (lo >= 13 && hi <= 15) return 0.8;
  if (lo === 10 && hi >= 13 && hi <= 15) return 0.9;
  if (lo >= 10 && hi < 20) return 1.0;
  if (lo === 1) return 1.5;
  if (lo === 3 || hi === 3) return 1.1;
  return 1.3;
}

// ——— the kitchen behind, soft (per pixel) ———

function backPx(x: number, y: number, o: Float32Array): void {
  // the kitchen's warm shade, the morning light from the window on the left falling across it
  let c = lerp3(hx('#5a4232'), hx('#3a2a22'), smooth(0, 1, x / W) * 0.7 + 0.3 * (y / H));
  c = mul3(c, 0.92 + 0.12 * fbm(x * 0.01, y * 0.01, 3));
  // the window: bright, out of focus, its glazing bars soft
  const win = smooth(130, 60, x + (y - 30) * 0.25) * smooth(120, 90, y);
  if (win > 0) {
    const bars = smooth(10, 3, Math.abs(x - 50)) + smooth(8, 2, Math.abs(y - 48));
    const glass = lerp3(hx('#f4e2bc'), hx('#e8c48a'), sat(y / 120));
    c = lerp3(c, lerp3(glass, hx('#c8a882'), sat(bars) * 0.7), win);
  }
  // shafts of sun slanting down to the right
  const sh = Math.max(0, Math.sin((x - y * 0.9) * 0.035 + 1)) ** 3 * smooth(420, 80, x);
  c = add3(c, [255, 220, 150], 0.18 * sh);
  // a shelf behind, soft: a copper pan and a pot of basil as blurred shapes, dim
  if (x > 360) {
    const pd = len2((x - 486) / 42, (y - 44) / 36);
    c = lerp3(c, hx('#a8582a'), 0.4 * smooth(1.1, 0.75, pd));
    c = add3(c, [255, 190, 120], 0.2 * smooth(0.5, 0.1, len2((x - 474) / 40, (y - 32) / 30)));
    const bd = len2((x - 400) / 26, (y - 40) / 30);
    c = lerp3(c, hx('#3e5a2a'), 0.38 * smooth(1.1, 0.7, bd));
  }
  put(o, c);
}

// ——— the cues (embers, the glint, the stars, dust) ———

/** A point on the blade's top (s across, h along) on the card. */
const onBlade = (s: number, h: number, w = 0.06): [number, number] => CAM.proj([PE[0] + PS[0] * s + PU[0] * h, PE[1] + PS[1] * s + PU[1] * h, w]);
const BAND = (2 * BW) / 3;
const CHILLI = onBlade(-BAND, 0.62);
const TURM = onBlade(0, 0.58);
const PEPPER = onBlade(BAND, 0.6);

/** An ember: a hot spark with its short trail. */
function ember(ctx: Ctx, x: number, y: number, dx: number, dy: number, r: number, a: number): void {
  if (a <= 0.01) return;
  ctx.strokeStyle = rgba('#ff6a18', 0.55 * a);
  ctx.lineWidth = r * 1.4;
  ctx.beginPath();
  ctx.moveTo(x - dx, y - dy);
  ctx.lineTo(x, y);
  ctx.stroke();
  glowFast(ctx, x, y, r * 4, '#ff7a20', 0.4 * a);
  ctx.fillStyle = rgba('#fff2c0', a);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.8, 0, TAU);
  ctx.fill();
}

/** The crit glint: a four-pointed white-gold star with a soft halo. */
function glint(ctx: Ctx, x: number, y: number, s: number, a: number, rot: number): void {
  if (a <= 0.01 || s <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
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
      const an = rot - Math.PI / 2 + (i / 10) * TAU;
      ctx.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr);
    }
    ctx.closePath();
  };
  ctx.globalAlpha = a;
  path(1);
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
  ctx.arc(x - r * 0.25, y - r * 0.3, r * 0.14, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** The crit's impact burst: a ragged inked starburst, orange round a yellow heart round a white core (r 0: none). */
function impact(ctx: Ctx, x: number, y: number, r: number, rot: number, a: number): void {
  if (r <= 0.5 || a <= 0.01) return;
  const path = (k: number): void => {
    ctx.beginPath();
    for (let i = 0; i < 20; i++) {
      const rr = (i % 2 ? r * 0.5 : r * (0.82 + 0.18 * Math.sin(i * 2.7))) * k;
      const an = rot + (i / 20) * TAU;
      ctx.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr * 0.8);
    }
    ctx.closePath();
  };
  ctx.save();
  ctx.globalAlpha = Math.min(1, a * 2);
  ctx.lineJoin = 'round';
  glowFast(ctx, x, y, r * 1.8, '#ffb040', 0.5 * a);
  path(1);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = '#ff7a1a';
  ctx.fill();
  path(0.62);
  ctx.fillStyle = '#ffd84a';
  ctx.fill();
  path(0.3);
  ctx.fillStyle = '#fffbe8';
  ctx.fill();
  ctx.restore();
}

// ——— the motion ———

const LOOP = 6;
/** The beat: when it starts and how long it runs (s); each cue's flare in it (its start and length, 0…1 of it). */
const BEAT = { at: 2.0, dur: 2.6 };
const F_EMBER = [0, 0.7];
const F_GLINT = [0.2, 0.5];
const F_STARS = [0.36, 0.64];
/** The still: the moment in the beat with all three cues up. */
const STILL_T = BEAT.at + BEAT.dur * 0.33;
/** A flare's strength at beat time u (0 outside it, a soft rise and a longer fall). */
const flare = (u: number, f: number[]): number => {
  const v = (u - f[0]) / f[1];
  return v <= 0 || v >= 1 ? 0 : bump(v, 0.3);
};
const ease = (v: number): number => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v));

/** The steady embers: each rises off the chilli stripe and fades, on a whole number of lives a loop. */
const EMBERS = Array.from({ length: 16 }, (_, i) => {
  const [bx, by] = onBlade(-BAND + (rnd(i, 4) - 0.5) * BAND * 0.6, 0.3 + rnd(i, 5) * 0.65);
  return { bx, by, dx: (rnd(i, 1) - 0.6) * 40, dy: -40 - rnd(i, 2) * 50, r: 1.3 + rnd(i, 3) * 1.2, n: 2 + (i % 3), ph: rnd(i, 6) };
});
/** The beat's burst of embers off the chilli. */
const BURST = Array.from({ length: 18 }, (_, i) => {
  const an = -Math.PI / 2 + (rnd(i, 21) - 0.5) * 1.8;
  const sp = 60 + rnd(i, 22) * 80;
  const [bx, by] = onBlade(-BAND + (rnd(i, 23) - 0.5) * BAND * 0.5, 0.35 + rnd(i, 24) * 0.5);
  return { bx, by, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, r: 1.6 + rnd(i, 25) * 1.4, d: rnd(i, 26) * 0.12 };
});
/** Dust turning in the sun over the worktop: each on its own slow loop. */
const DUST = Array.from({ length: 22 }, (_, i) => ({
  x: 40 + rnd(i, 31) * 300,
  y: 30 + rnd(i, 32) * 200,
  rx: 6 + rnd(i, 33) * 14,
  ry: 4 + rnd(i, 34) * 10,
  n: 1 + (i % 2),
  ph: rnd(i, 35) * TAU,
  r: 0.7 + rnd(i, 36) * 0.9,
}));

/** The flame's lick over the chilli at strength f (time t for its flicker). */
function flame(ctx: Ctx, x: number, y: number, f: number, t: number): void {
  if (f <= 0.01) return;
  glowFast(ctx, x, y - 10, 40 + 30 * f, '#ff7a20', 0.45 * f);
  for (let k = 0; k < 3; k++) {
    const hgt = (26 + 30 * f) * [1, 0.72, 0.5][k];
    const wd = (12 + 8 * f) * [1, 0.7, 0.45][k];
    const sway = 3 * Math.sin((t / LOOP) * TAU * 12 + k) * f;
    ctx.fillStyle = rgba(['#ff5a10', '#ffa020', '#fff0a0'][k], (0.8 - k * 0.1) * f);
    ctx.beginPath();
    ctx.moveTo(x - wd, y);
    ctx.quadraticCurveTo(x - wd * 0.9, y - hgt * 0.55, x + sway, y - hgt);
    ctx.quadraticCurveTo(x + wd * 0.9, y - hgt * 0.5, x + wd, y);
    ctx.quadraticCurveTo(x, y + wd * 0.35, x - wd, y);
    ctx.fill();
  }
}

/** The whole moving picture at t (0…LOOP). */
function scene(ctx: Ctx, t: number): void {
  const u = (t - BEAT.at) / BEAT.dur;
  const fe = flare(u, F_EMBER);
  const fg = flare(u, F_GLINT);
  const fs = flare(u, F_STARS);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  // dust in the sun
  for (const d of DUST) {
    const an = d.ph + (t / LOOP) * TAU * d.n;
    const sun = smooth(380, 60, d.x + d.y * 0.4);
    ctx.fillStyle = rgba('#ffecc0', 0.35 * sun * (0.6 + 0.4 * Math.sin(an * 2)));
    ctx.beginPath();
    ctx.arc(d.x + Math.cos(an) * d.rx, d.y + Math.sin(an) * d.ry, d.r, 0, TAU);
    ctx.fill();
  }
  // burn: the flame's lick, the steady embers rising off the chilli, the burst
  flame(ctx, CHILLI[0], CHILLI[1] + 2, fe, t);
  for (const e of EMBERS) {
    const life = ((((t / LOOP) * e.n + e.ph) % 1) + 1) % 1;
    const a = Math.sin(Math.PI * life) ** 1.5 * (0.85 + 0.15 * fe);
    const x = e.bx + e.dx * life + 3 * Math.sin(life * 9 + e.ph * 6);
    const y = e.by + e.dy * life * (1 + 0.6 * fe);
    ember(ctx, x, y, e.dx * 0.08, e.dy * 0.12, e.r, a);
  }
  if (u > F_EMBER[0] && u < F_EMBER[0] + F_EMBER[1]) {
    const v = (u - F_EMBER[0]) / F_EMBER[1];
    for (const b of BURST) {
      const w = sat((v - b.d) / (1 - b.d));
      if (w <= 0 || w >= 1) continue;
      const tt = w * 1.2;
      const x = b.bx + b.vx * tt;
      const y = b.by + b.vy * tt + 30 * tt * tt;
      ember(ctx, x, y, b.vx * 0.06, (b.vy + 60 * tt) * 0.06, b.r, Math.sin(Math.PI * w) ** 0.8);
    }
  }
  // crit: little glints twinkling on the turmeric all the time; in the beat, an impact burst pops off it with a ping
  for (let i = 0; i < 6; i++) {
    const ph = ((t / LOOP) * 2 + i / 6) % 1;
    const an = (i / 6) * TAU + 0.4;
    const rr = 10 + 26 * ph;
    const a = Math.sin(Math.PI * ph) * (0.55 + 0.45 * fg);
    glint(ctx, TURM[0] + Math.cos(an) * rr, TURM[1] - 4 + Math.sin(an) * rr * 0.6, 4.5 + 3 * fg, a, 0.3);
  }
  const breathe = 0.5 + 0.5 * Math.sin((t / LOOP) * TAU * 3);
  glint(ctx, TURM[0] + 2, TURM[1] - 4, 9 + 3 * breathe, (0.6 + 0.3 * breathe) * (1 - fg), 0.3 + 0.25 * Math.sin((t / LOOP) * TAU));
  const vp = (u - F_GLINT[0] - 0.08) / 0.3;
  if (vp > 0 && vp < 1) {
    ctx.strokeStyle = rgba('#fff6d0', 0.9 * (1 - vp) ** 1.5);
    ctx.lineWidth = 3 * (1 - vp) + 0.8;
    ctx.beginPath();
    ctx.ellipse(TURM[0], TURM[1] - 10, 14 + 50 * vp, (14 + 50 * vp) * 0.62, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
  impact(ctx, TURM[0], TURM[1] - 10, 26 * fg, 0.25 * fg, fg);
  // stun: three stars circling over the pepper, two turns a loop and one more in the beat, swelling as they whirl
  const turn = (t / LOOP) * TAU * 2 + TAU * ease(sat((u - F_STARS[0]) / F_STARS[1]));
  const k = 1 + 0.35 * fs;
  const ox = PEPPER[0];
  const oy = PEPPER[1] - 26 - 6 * fs;
  const at = (an: number): [number, number] => [ox + Math.cos(an) * 34 * k, oy + Math.sin(an) * 10 * k];
  const pts: [number, number, number][] = [];
  for (let i = 0; i < 3; i++) {
    const an = turn + (i / 3) * TAU;
    pts.push([...at(an), Math.sin(an)]);
  }
  pts.sort((p, q) => p[2] - q[2]);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // the dizzy ring: a faint orbit, and each star's swish trailing behind it
  ctx.strokeStyle = rgba('#fff4c8', 0.28);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(ox, oy, 34 * k, 10 * k, 0, 0, TAU);
  ctx.stroke();
  // a dizzy swirl turning in the middle of the ring
  ctx.strokeStyle = rgba('#f4f0ff', 0.85);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let j = 0; j <= 40; j++) {
    const q = j / 40;
    const an = -turn * 2 + q * TAU * 2.2;
    const rr = (3 + 17 * q) * k;
    ctx.lineTo(ox + Math.cos(an) * rr, oy + Math.sin(an) * rr * 0.42);
  }
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const an = turn + (i / 3) * TAU;
    for (let j = 0; j < 9; j++) {
      const [x0, y0] = at(an - (j + 1) * 0.12);
      const [x1, y1] = at(an - j * 0.12);
      ctx.strokeStyle = rgba('#fff0b0', 0.75 * (1 - j / 9));
      ctx.lineWidth = 3.2 * (1 - j / 11);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  }
  for (const [x, y, d] of pts) star(ctx, x, y, (13.5 + 2.5 * d) * k, turn * 0.6, 1);
  ctx.restore();
}

// ——— the layers ———

const L = keyLight({ x: -60, y: 60, col: '#fff0c8', reach: 520, dark: '#1a1010', fill: '#4a4458', hot: '#ffffff' });

export const SPICERACK_CARD: CardSceneSpec = {
  id: 'spicerack',
  frame: 'window',
  motion: 'idle',
  focus: { x: 272, y: 150, r: 125 },
  budget: RARE_BUDGET,
  layers: [
    {
      id: 'kitchen',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, backPx);
        L.surround(ctx, 0.3);
        traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 40);
      },
    },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  shade: L.shade({ w: W, h: H }, 0.28, 0.55),
};

registerCardScene(SPICERACK_CARD, (k) => {
  let t = 0;
  return {
    loop: LOOP,
    update(_dt, time) {
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      scene(ctx, k.calm ? STILL_T : t);
    },
  };
});
