// Dragon's Breath's card (Legendary: full art, layered, tilting). No feet: the dragon and its fire are the picture.
// A red dragon rears up from beyond the roof terrace's parapet at night, its neck rising out of the dark on the right,
// its head turned to the left with its jaws wide, and pours a roaring torrent of fire down along the coping onto a
// pizza left on it: the pie burning, charred and glowing, the coping's stones red-hot round it, fire spilling over the
// edge and down the brick, the whole parapet lit orange by the breath. The city's lights far below on the left.
//
// The head is carved as one body (carveField: a loft along its length, its profile and thickness changing smoothly
// from the heavy nose back to the skull, the brow, socket, cheek and nostril worked into it), its scales in relief
// (sculpt's `relief`: shingles laid nose to tail, smaller on the snout, gold plates down the throat), lit pixel by pixel
// by its own fire (a hot point in front of its mouth), the moon's cold rim from behind and the burning pizza's glow;
// the lower jaw a carving of its own (it works as it breathes), teeth in relief on both jaws, bone horns swept back.
// Far to near: the sky and the city's lights (1), the dragon (0.55: its throat, its jaw, its head and neck), the breath
// (0.35), the parapet and the pizza (0.3).
//
// Motion (a 4.8 s loop: two breaths): the dragon draws back a little and drives its head into each breath (eased),
// the jaw dropping wider with it and easing back; the torrent pours on without stopping, billows rolling out of the
// mouth and spreading as they go (fireJet, periodic), surging with each breath; the fire on the pizza and the coping
// burns (fireRow), its light on the wall pulsing with it; embers torn off, smoke from the nostrils. Reduced motion:
// the still.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, liveAll, loopRate } from '../../art/scene/cardLive';
import { fireJet, fireRow } from '../../art/scene/fx';
import { type Box, type R, SPLIT, glowAt, glowFast, polyPath } from '../../art/scene/kit';
import { type FieldPt, type V2, carveField, sculptCarving, sculptFrame } from '../../art/scene/sculpt';
import { bump, texture as tex } from '../../art/scene/texture';
import { fbm } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { pizzaSolid } from './cardBits';
import { H, W, nightSky } from './cardSky';

// ——— the layout ———

/** The coping's near edge, running away from us up the card to the left: from the upper left down to the lower right. */
const C0: V2 = [-20, 252];
const C1: V2 = [580, 440];
const copeY = (x: number) => C0[1] + ((x - C0[0]) / (C1[0] - C0[0])) * (C1[1] - C0[1]);
const SLOPE = Math.atan2(C1[1] - C0[1], C1[0] - C0[0]);
/** The pizza on the coping, where the breath strikes. */
const PIE = { x: 98, y: copeY(98) - 16, w: 156 };
/** The head's frame: its snout's tip on the card, card units a metre, its turn (its back raised to the right). */
const HEAD = { x: 178, y: 258, k: 352, rot: -0.3 };
const F = sculptFrame(HEAD);
/** The jaw's hinge (the head's frame) and how far it hangs open in the still. */
const HINGE: V2 = [0.78, -0.02];
const OPEN = 0.42;
/** Where the breath leaves the mouth, and where it goes: down the coping onto the pie, and on past it. */
const MOUTH = F.at(0.17, -0.1);
const AIM: V2 = [PIE.x - 6, PIE.y - 4];
const JET = {
  ang: Math.atan2(AIM[1] - MOUTH[1], AIM[0] - MOUTH[0]),
  len: Math.hypot(AIM[0] - MOUTH[0], AIM[1] - MOUTH[1]) + 130,
  w0: 48,
  w1: 230,
};
const LOOP = 4.8;
const w = (rate: number) => loopRate(LOOP, rate);

// ——— the carving ———

const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** A smooth profile through points (u ascending): Catmull-Rom. */
function profile(pts: V2[]): (u: number) => number {
  return (u) => {
    if (u <= pts[0][0]) return pts[0][1];
    const n = pts.length;
    if (u >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0;
    while (u > pts[i + 1][0]) i++;
    const p0 = pts[Math.max(0, i - 1)][1];
    const p1 = pts[i][1];
    const p2 = pts[i + 1][1];
    const p3 = pts[Math.min(n - 1, i + 2)][1];
    const t = (u - pts[i][0]) / (pts[i + 1][0] - pts[i][0]);
    return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
  };
}
const smax = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
};
/** A bump of `amp` round (u0, v0), ru × rv. */
const bumpAt = (u: number, v: number, u0: number, v0: number, ru: number, rv: number, amp: number) => {
  const q = ((u - u0) / ru) ** 2 + ((v - v0) / rv) ** 2;
  return q < 1 ? amp * (1 - q) ** 2 : 0;
};
/** Distance from (u, v) to the segment a–b, and how far along it (0…1). */
function seg(u: number, v: number, a: V2, b: V2): [number, number] {
  const du = b[0] - a[0];
  const dv = b[1] - a[1];
  const s = sat(((u - a[0]) * du + (v - a[1]) * dv) / (du * du + dv * dv));
  return [Math.hypot(u - a[0] - du * s, v - a[1] - dv * s), s];
}
/** A curve as a polyline (a quadratic through a, b, c), for tubes along it. */
function curve(a: V2, b: V2, c: V2, n = 14): V2[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const m = 1 - t;
    return [m * m * a[0] + 2 * m * t * b[0] + t * t * c[0], m * m * a[1] + 2 * m * t * b[1] + t * t * c[1]] as V2;
  });
}
/** Distance to a polyline, and how far along it (0…1). */
function along(u: number, v: number, pts: V2[]): [number, number] {
  let best = 1e9;
  let at = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [d, s] = seg(u, v, pts[i], pts[i + 1]);
    if (d < best) {
      best = d;
      at = (i + s) / (pts.length - 1);
    }
  }
  return [best, at];
}

// the upper head: its profile (the top of the head, the lip line under it) and how thick it is, nose to skull
const HI = profile([[-0.01, 0.07], [0.04, 0.115], [0.1, 0.13], [0.2, 0.14], [0.32, 0.16], [0.4, 0.19], [0.47, 0.245], [0.56, 0.285], [0.7, 0.295], [0.84, 0.27], [1.0, 0.2]]);
const LO = profile([[-0.01, 0.035], [0.04, 0.004], [0.2, -0.006], [0.45, -0.012], [0.6, -0.014], [0.7, -0.03], [0.8, -0.085], [0.92, -0.13], [1.0, -0.16]]);
const TH = profile([[0, 0.045], [0.1, 0.065], [0.3, 0.09], [0.5, 0.12], [0.7, 0.15], [0.95, 0.16]]);
// the lower jaw, closed (its own frame: the head's, turned shut about the hinge)
const JHI = -0.016;
const JLO = profile([[0.03, -0.06], [0.1, -0.085], [0.3, -0.11], [0.55, -0.14], [0.75, -0.17], [0.88, -0.18]]);
const JTH = profile([[0.03, 0.035], [0.3, 0.065], [0.6, 0.1], [0.88, 0.13]]);
// the neck: rising out of the dark below the parapet into the back of the head
const NECK = curve([0.76, 0.12], [1.06, -0.42], [0.62, -1.6]);
const NECK_R = (s: number) => 0.18 + 0.1 * s;
// the horns (bone): the near one, and the far one behind the skull
const HORN_A = curve([0.64, 0.26], [0.92, 0.32], [1.12, 0.36], 10);
const HORN_B = curve([0.58, 0.27], [0.8, 0.35], [0.98, 0.42], 10);
// the frill behind the cheek: spines fanning back, a membrane between them
const FRILL: V2[] = [[1.06, 0.2], [1.12, 0.05], [1.07, -0.1]];
const FRILL_ROOT: V2 = [0.86, 0.06];
// the teeth: [where along the lip, how long, how wide at the root]
const UPPER: [number, number, number][] = [[0.045, 0.034, 0.011], [0.1, 0.078, 0.017], [0.155, 0.035, 0.011], [0.2, 0.044, 0.012], [0.25, 0.036, 0.011], [0.3, 0.046, 0.012], [0.35, 0.034, 0.011], [0.4, 0.04, 0.011], [0.45, 0.03, 0.01], [0.5, 0.032, 0.01], [0.55, 0.024, 0.009]];
const LOWER: [number, number, number][] = [[0.07, 0.06, 0.014], [0.125, 0.03, 0.01], [0.175, 0.038, 0.011], [0.225, 0.03, 0.01], [0.275, 0.036, 0.011], [0.33, 0.028, 0.01], [0.385, 0.032, 0.01], [0.44, 0.026, 0.009], [0.5, 0.024, 0.009]];

/** Materials (the carving's): scales, gold plates, bone (horns and teeth), the frill's membrane. */
const SCALE = 0;
const PLATE = 2;
const BONE = 4;
const SKIN = 5;

/** A row of teeth along a lip at height `lip` (the head's frame), hanging down (dir −1) or standing up (1): the
 *  tooth's height at (u, v), or −1 where there's none. Each is a cone curving back towards the throat. */
function teeth(u: number, v: number, row: [number, number, number][], lip: (u: number) => number, dir: 1 | -1, base: number): number {
  let best = -1;
  for (const [u0, L, w0] of row) {
    const d = (v - lip(u0)) * dir;
    if (d < -0.004 || d > L) continue;
    const cu = u0 + 0.22 * d;
    const wd = w0 * (1 - d / L) ** 0.85 + 0.0015;
    const q = (u - cu) / wd;
    if (Math.abs(q) >= 1) continue;
    const h = base + wd * 0.9 * Math.sqrt(1 - q * q);
    if (h > best) best = h;
  }
  return best;
}

/** The upper head, the neck, horns, frill and upper teeth: one field. */
function headField(u: number, v: number): FieldPt | null {
  // (nothing below the parapet's coping: it hides the rest of the neck)
  const [, sy] = F.at(u, v);
  if (sy > 470) return null;
  let h = -1e9;
  let sd = 1e9;
  let m = SCALE;
  // (a part's height merged into what's there: melted in over `bl`, the material of whichever stands proud)
  const take = (hh: number, s: number, mat: number, bl = 0) => {
    if (s > bl + 0.004) return;
    if (h < -1e8) {
      h = hh;
      m = mat;
      sd = s;
      return;
    }
    if (hh > h) m = mat;
    h = bl > 0 ? smax(h, hh, bl) : Math.max(h, hh);
    sd = Math.min(sd, s);
  };
  // the neck
  {
    const [d, s] = along(u, v, NECK);
    const r = NECK_R(s);
    const q = d / r;
    const hh = -0.06 + (q < 1 ? r * 0.85 * Math.sqrt(1 - q * q) : -r * (q - 1));
    // (its front, towards the fire, armoured in gold plates)
    const side = (u - NECK[Math.round(s * (NECK.length - 1))][0]) / r;
    take(hh, d - r, q > 0.5 && side < -0.5 && s > 0.12 ? PLATE : SCALE);
    // spines down its back
    for (const sp of [0.22, 0.4, 0.58]) {
      const i = Math.round(sp * (NECK.length - 1));
      const [pu, pv] = NECK[i];
      const [nu, nv] = NECK[Math.min(NECK.length - 1, i + 1)];
      const tu = nu - pu;
      const tv = nv - pv;
      const tl = Math.hypot(tu, tv);
      const rr = NECK_R(sp);
      // (on its back: the side away from the fire)
      const root: V2 = [pu + (-tv / tl) * rr * 0.85, pv + (tu / tl) * rr * 0.85];
      const tip: V2 = [root[0] + (-tv / tl) * 0.1 + (tu / tl) * 0.07, root[1] + (tu / tl) * 0.1 + (tv / tl) * 0.07];
      const [ds, ss] = seg(u, v, root, tip);
      const sr = 0.026 * (1 - ss) + 0.003;
      if (ds < sr) take(-0.02 + sr * Math.sqrt(1 - (ds / sr) ** 2), ds - sr, BONE);
    }
  }
  // the upper head: a loft, nose to skull
  if (u > -0.02 && u < 1.02) {
    const hi = HI(u);
    const lo = LO(u);
    // (the nose rounded off at the front)
    const cap = u < 0.05 ? Math.sqrt(sat(1 - ((0.05 - u) / 0.06) ** 2)) : u > 0.9 ? Math.sqrt(sat(1 - ((u - 0.9) / 0.12) ** 2)) : 1;
    const mid = (hi + lo) / 2;
    const half = ((hi - lo) / 2) * cap;
    const q = (v - mid) / Math.max(half, 1e-4);
    const T = TH(u) * (0.35 + 0.65 * cap);
    if (Math.abs(q) < 1.6 && half > 0) {
      let hh = Math.abs(q) < 1 ? T * (1 - q * q) ** 0.55 : -T * (Math.abs(q) - 1) * 1.6;
      if (Math.abs(q) < 1) {
        // the brow ridge jutting over the eye, the ridge back along the skull's side
        const [db] = seg(u, v, [0.42, 0.21], [0.63, 0.25]);
        if (db < 0.038) hh += 0.05 * (1 - (db / 0.038) ** 2) ** 1.5;
        const [dz] = seg(u, v, [0.56, 0.15], [0.86, 0.16]);
        if (dz < 0.032) hh += 0.022 * (1 - (dz / 0.032) ** 2) ** 1.5;
        // the cheek's muscle, and the hinge's
        hh += bumpAt(u, v, 0.74, 0.06, 0.12, 0.1, 0.05) + bumpAt(u, v, 0.87, -0.04, 0.09, 0.08, 0.035);
        // the nostril's boss, and knobs down the top of the snout
        hh += bumpAt(u, v, 0.045, 0.07, 0.04, 0.032, 0.03);
        for (const k of [0.14, 0.22, 0.3]) hh += bumpAt(u, v, k, HI(k) - 0.014, 0.022, 0.016, 0.016);
        // the lip rolled along the mouth
        if (u < 0.64) hh += 0.012 * sstep(0.035, 0, v - lo) * sstep(0, 0.008, v - lo);
        // the eye's socket, the nostril
        const qe = ((u - 0.505) / 0.042) ** 2 + ((v - 0.182) / 0.028) ** 2;
        if (qe < 1) hh -= 0.055 * (1 - qe) ** 2;
        const qn = ((u - 0.035) / 0.017) ** 2 + ((v - 0.072) / 0.009) ** 2;
        if (qn < 1) hh -= 0.035 * (1 - qn) ** 2;
      }
      const s = Math.max((Math.abs(q) - 1) * half, -0.01 - u, u - 1.02);
      take(hh, s, SCALE, 0.05);
    }
  }
  // the horns
  for (const [pts, r0, depth] of [
    [HORN_A, 0.05, 0.1],
    [HORN_B, 0.038, -0.03],
  ] as const) {
    const [d, s] = along(u, v, pts);
    const r = r0 * (1 - s) ** 0.9 + 0.004;
    if (d < r + 0.01) {
      const q = d / r;
      // (ridged rings round it)
      const hh = depth * (1 - s * 0.6) + (q < 1 ? r * Math.sqrt(1 - q * q) * (1 + 0.06 * Math.sin(s * 70)) : -r * (q - 1));
      take(hh, d - r, BONE, depth < 0 ? 0 : 0.02);
    }
  }
  // the frill: spines fanning back from behind the cheek, a membrane slung between them
  {
    let near = 1e9;
    for (const tip of FRILL) {
      const [d, s] = seg(u, v, FRILL_ROOT, tip);
      const r = 0.02 * (1 - s) + 0.004;
      if (d < r) take(0.15 + r * Math.sqrt(1 - (d / r) ** 2), d - r, BONE);
      near = Math.min(near, d);
    }
    // (inside the fan between the outer spines, sagging between them)
    const a0 = Math.atan2(FRILL[0][1] - FRILL_ROOT[1], FRILL[0][0] - FRILL_ROOT[0]);
    const a2 = Math.atan2(FRILL[2][1] - FRILL_ROOT[1], FRILL[2][0] - FRILL_ROOT[0]);
    const a = Math.atan2(v - FRILL_ROOT[1], u - FRILL_ROOT[0]);
    const rr = Math.hypot(u - FRILL_ROOT[0], v - FRILL_ROOT[1]);
    if (a < a0 && a > a2 && rr < 0.24 - 0.05 * Math.abs(Math.sin(((a - a2) / (a0 - a2)) * Math.PI * 2))) take(0.15 - 0.02 * Math.min(1, near / 0.04), -0.005, SKIN);
  }
  // the upper teeth, hanging from the lip
  if (u < 0.62 && v < 0.01 && v > -0.1) {
    const th = teeth(u, v, UPPER, LO, -1, TH(u) * 0.45);
    if (th > 0) take(th, -0.002, BONE);
  }
  if (h < -1e8) return null;
  return { h, sd, m };
}

/** Turn the head's frame shut about the hinge: where (u, v) on the open jaw sits on the closed one. */
function shut(u: number, v: number, open: number): V2 {
  const c = Math.cos(open);
  const s = Math.sin(open);
  const du = u - HINGE[0];
  const dv = v - HINGE[1];
  // (the jaw opens turning down about the hinge, its tip at the front: shutting it turns it back up)
  return [HINGE[0] + du * c + dv * s, HINGE[1] - du * s + dv * c];
}

/** The lower jaw, hanging open: a loft of its own, its teeth standing up from its lip, gold plates under its chin. */
function jawField(u0: number, v0: number): FieldPt | null {
  const [u, v] = shut(u0, v0, OPEN);
  if (u < 0.0 || u > 0.95) return null;
  const lo = JLO(u);
  const cap = u < 0.06 ? Math.sqrt(sat(1 - ((0.06 - u) / 0.05) ** 2)) : 1;
  const mid = (JHI + lo) / 2;
  const half = ((JHI - lo) / 2) * cap;
  const q = (v - mid) / Math.max(half, 1e-4);
  const T = JTH(u) * (0.4 + 0.6 * cap);
  let h = -1e9;
  let sd = 1e9;
  let m = SCALE;
  if (Math.abs(q) < 1.3 && half > 0) {
    h = Math.abs(q) < 1 ? T * (1 - q * q) ** 0.55 - 0.01 : -T * (Math.abs(q) - 1) * 1.6;
    if (Math.abs(q) < 1) {
      h += bumpAt(u, v, 0.08, -0.04, 0.05, 0.03, 0.012) + bumpAt(u, v, 0.7, -0.07, 0.12, 0.06, 0.025);
      // its lip rolled along the top
      h += 0.01 * sstep(0.03, 0, JHI - v) * sstep(0, 0.008, JHI - v);
    }
    sd = Math.max((Math.abs(q) - 1) * half, 0.03 - u);
    m = v < lo + 0.028 && u > 0.08 ? PLATE : SCALE;
  }
  if (v > JHI - 0.006 && v < 0.08 && u < 0.56) {
    const th = teeth(u, v, LOWER, () => JHI, 1, JTH(u) * 0.4);
    if (th > 0 && th > h - 0.02) {
      h = Math.max(h, th);
      sd = Math.min(sd, -0.002);
      m = BONE;
    }
  }
  if (h < -1e8) return null;
  return { h, sd, m };
}

/** Shingled scales (0…1 at a scale's free edge): rows laid nose to tail (their free edges towards +u), `sz` across. */
function shingle(u: number, v: number, sz: number): number {
  const sy = sz * 0.72;
  const row = Math.floor(v / sy);
  const dv = v / sy - row - 0.5;
  const fu = u / sz + (row & 1) * 0.5 + 0.42 * (2 * dv) ** 2;
  const e = fu - Math.floor(fu);
  return e ** 1.5 * (1 - 0.55 * (2 * dv) ** 6);
}
/** The neck's direction (down it), for its scales and plates. */
const ND: V2 = [-0.33, -0.94];
function scaleAt(u: number, v: number, m: number): number {
  if (m === BONE || m === SKIN) return 0;
  if (m === PLATE) {
    // (broad plates across the throat and the front of the neck, each a little domed, their seams in shadow)
    const p = (u * ND[0] + v * ND[1]) / 0.052;
    const f = p - Math.floor(p);
    return Math.sin(f * Math.PI) ** 0.8 * sstep(0.02, 0.12, f) * sstep(0.98, 0.88, f);
  }
  // (small on the snout, bigger over the skull, biggest down the neck, the rows turning to run down it)
  const onNeck = sstep(-0.02, -0.18, v) * sstep(0.7, 0.85, u + (0.2 - v) * 0.1);
  const head = shingle(u, v, 0.015 + 0.012 * sat(u / 0.7));
  if (onNeck <= 0) return head;
  const nu = u * ND[0] + v * ND[1];
  const nv = -u * ND[1] + v * ND[0];
  const neck = shingle(nu, nv, 0.034);
  return head * (1 - onNeck) + neck * onNeck;
}
const RELIEF = (u: number, v: number, m: number) => {
  const sz = m === PLATE ? 0.012 : 0.004 + 0.004 * sat(u / 0.7) + 0.004 * sstep(-0.05, -0.3, v);
  return scaleAt(u, v, m) * sz;
};
const ALB: [number, number, number] = [0, 0, 0];
function albedo(u: number, v: number, m: number): [number, number, number] {
  if (m === BONE) {
    // ivory teeth; horns and spines yellowing to dark at their tips
    const tip = v > 0.2 ? sat((u - 0.75) / 0.35) : u > 0.9 || v < -0.15 ? 0.4 : 0;
    ALB[0] = 0.9 - tip * 0.5;
    ALB[1] = 0.83 - tip * 0.52;
    ALB[2] = 0.68 - tip * 0.45;
    return ALB;
  }
  if (m === SKIN) {
    ALB[0] = 0.5;
    ALB[1] = 0.07;
    ALB[2] = 0.08;
    return ALB;
  }
  const s = scaleAt(u, v, m);
  if (m === PLATE) {
    const k = 0.55 + 0.45 * s;
    ALB[0] = 0.48 * k;
    ALB[1] = 0.28 * k;
    ALB[2] = 0.1 * k;
    return ALB;
  }
  // crimson scales: darker down the back and over the skull's top, a mottle of deeper red; each scale darker where
  // it tucks under the one before, brighter at its free edge
  const back = sstep(0.15, 0.3, v) * 0.3;
  const mot = fbm(u * 6, v * 6, 3, 41) - 0.5;
  const k = (0.5 + 0.55 * s) * (1 - back + mot * 0.5);
  ALB[0] = 0.58 * k;
  ALB[1] = (0.07 + s * 0.05) * k;
  ALB[2] = 0.06 * k;
  return ALB;
}

/** The light on the dragon: its own fire in front of its mouth (the hottest, below), the burning pie's glow, the
 *  moon's cold rim from behind on the left, a dim red from the city below. */
const LAMPS = [
  { dir: [-0.45, -0.78, -0.42] as [number, number, number], col: [0.34, 0.4, 0.78] as [number, number, number], wrap: 0 },
  { at: [MOUTH[0] - 60, MOUTH[1] + 20, 120] as [number, number, number], col: [2.1, 1.0, 0.42] as [number, number, number], reach: 260, wrap: 0.3 },
  { at: [PIE.x, PIE.y, 90] as [number, number, number], col: [1.0, 0.4, 0.14] as [number, number, number], reach: 340, wrap: 0.2 },
  { dir: [0, 1, 0.35] as [number, number, number], col: [0.22, 0.07, 0.05] as [number, number, number], wrap: 0.4 },
];
const LOOK = {
  k: HEAD.k,
  x: HEAD.x,
  y: HEAD.y,
  rot: HEAD.rot,
  lamps: LAMPS,
  ambient: [0.06, 0.022, 0.035] as [number, number, number],
  stone: [0.5, 0.08, 0.07] as [number, number, number],
  albedo,
  relief: RELIEF,
  seed: 23,
  ink: 0.5,
  ao: 1.3,
  grain: 0.05,
  pits: 0,
  sheen: 0.45,
  gloss: 34,
  wet: [0.3, 110] as [number, number],
};

let carvedHead: { canvas: HTMLCanvasElement; box: Box } | null = null;
let carvedJaw: { canvas: HTMLCanvasElement; box: Box } | null = null;
const headCarving = () => (carvedHead ??= sculptCarving(carveField({ x: -0.06, y: -1.7, w: 1.3, h: 2.32 }, HEAD, headField), LOOK));
const jawCarving = () => (carvedJaw ??= sculptCarving(carveField({ x: -0.06, y: -0.5, w: 1.0, h: 0.56 }, HEAD, jawField), LOOK));

/** The mouth's inside, behind the jaw: the throat dark red, the tongue, and the fire's white heart in it. */
function throat(ctx: Ctx): void {
  const top: V2[] = [];
  for (let u = 0.02; u <= 0.66; u += 0.04) top.push(F.at(u, LO(u) + 0.004));
  const bot: V2[] = [];
  for (let u = 0.66; u >= 0.04; u -= 0.04) {
    // (the jaw's lip, opened about the hinge wider than the still's, as wide as the live gape opens, so it never shows a gap)
    const c = Math.cos(OPEN + 0.18);
    const s = Math.sin(OPEN + 0.18);
    const du = u - HINGE[0];
    const dv = JHI - HINGE[1];
    bot.push(F.at(HINGE[0] + du * c - dv * s, HINGE[1] + du * s + dv * c));
  }
  const path = polyPath([...top, ...bot]);
  const [gx, gy] = F.at(0.5, -0.1);
  const g = ctx.createRadialGradient(MOUTH[0], MOUTH[1], 4, gx, gy, 120);
  g.addColorStop(0, '#ffb050');
  g.addColorStop(0.3, '#b8301a');
  g.addColorStop(1, '#2a0406');
  ctx.fillStyle = g;
  path(ctx);
  ctx.fill();
  ctx.save();
  path(ctx);
  ctx.clip();
  // the tongue lying in the jaw: a dark wet muscle, its top catching the fire
  const tongue = polyPath([F.at(0.62, -0.13), F.at(0.4, -0.12), F.at(0.24, -0.15), F.at(0.2, -0.19), F.at(0.36, -0.2), F.at(0.6, -0.2)]);
  const [tx0, ty0] = F.at(0.24, -0.14);
  const [tx1, ty1] = F.at(0.3, -0.2);
  const tg = ctx.createLinearGradient(tx0, ty0, tx1, ty1);
  tg.addColorStop(0, '#c04030');
  tg.addColorStop(1, '#3a0608');
  ctx.fillStyle = tg;
  tongue(ctx);
  ctx.fill();
  glowAt(ctx, MOUTH[0] + 6, MOUTH[1] - 2, 70, '#ff9a2a', 0.8);
  glowAt(ctx, MOUTH[0], MOUTH[1], 30, '#fff4d0', 0.9);
  ctx.restore();
}

/** The head painted: the carving, the eye burning in its socket. */
function dragonHead(ctx: Ctx): void {
  const { canvas, box } = headCarving();
  ctx.drawImage(canvas, box.x, box.y);
  // the eye: amber fire in the socket, a slit pupil, a hard glint; the brow's shadow over its top
  const [ex, ey] = F.at(0.505, 0.18);
  glowAt(ctx, ex, ey, 26, '#ff9a20', 0.5);
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(HEAD.rot - 0.1);
  const ir = ctx.createRadialGradient(-2, 1, 1, 0, 0, 11);
  ir.addColorStop(0, '#fff2a0');
  ir.addColorStop(0.5, '#ffb020');
  ir.addColorStop(1, '#b84a08');
  ctx.fillStyle = ir;
  ctx.beginPath();
  ctx.ellipse(0, 0, 11, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#140200';
  ctx.beginPath();
  ctx.ellipse(1.5, 0, 1.8, 5.8, 0, 0, Math.PI * 2);
  ctx.fill();
  // (the lid's shadow along its top)
  ctx.fillStyle = rgba('#1a0204', 0.75);
  ctx.beginPath();
  ctx.ellipse(0, -3.5, 12, 4.6, 0, Math.PI, 0);
  ctx.fill();
  ctx.restore();
  glowAt(ctx, ex - 4, ey + 1, 2.4, '#ffffff', 1);
}

/** The breath's smoke: a bank of dark billows rolling up over the fire into the sky on the left, their undersides
 *  lit orange by it. */
function smokeBank(ctx: Ctx, r: R): void {
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const x = 20 + t * 230 + (r() - 0.5) * 40;
    const y = 200 - t * 60 - r() * 130;
    const rad = 36 + r() * 44;
    const g = ctx.createRadialGradient(x - rad * 0.2, y - rad * 0.3, rad * 0.1, x, y, rad);
    g.addColorStop(0, rgba('#3a2226', 0.5));
    g.addColorStop(0.7, rgba('#1e1218', 0.32));
    g.addColorStop(1, rgba('#1e1218', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
    // (its underside, towards the fire)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowAt(ctx, x, y + rad * 0.45, rad * 0.75, '#ff6a2a', 0.16, 0.45);
    ctx.restore();
  }
}

// ——— the parapet and the pie ———

/** The parapet: its coping running away up the card to the left (stone slabs, their joints), its brick face below,
 *  all lit by the breath: red-hot round the pie, soot blown up over the stones, the light falling away to the right. */
function parapet(ctx: Ctx, r: R): void {
  const T = 16;
  const F2 = 20;
  const back = (x: number) => copeY(x) - T;
  const top = polyPath([[C0[0], back(C0[0])], [C1[0], back(C1[0])], [C1[0], copeY(C1[0])], [C0[0], copeY(C0[0])]]);
  const face = polyPath([[C0[0], copeY(C0[0])], [C1[0], copeY(C1[0])], [C1[0], copeY(C1[0]) + F2], [C0[0], copeY(C0[0]) + F2]]);
  const wall = polyPath([[C0[0], copeY(C0[0]) + F2], [C1[0], copeY(C1[0]) + F2], [W + 30, H + 30], [-30, H + 30]]);
  const wb: Box = { x: -30, y: copeY(0), w: W + 60, h: H + 30 - copeY(0) };
  // the wall: brick courses parallel to the coping, each brick its own colour, mortar between
  ctx.fillStyle = '#2a1412';
  wall(ctx);
  ctx.fill();
  ctx.save();
  wall(ctx);
  ctx.clip();
  const ca = Math.cos(SLOPE);
  const sa = Math.sin(SLOPE);
  const BH = 15;
  const BW = 40;
  for (let row = 0; row < 26; row++) {
    const off = (row & 1) * BW * 0.5;
    for (let i = -2; i < 18; i++) {
      // (along the course, then down)
      const a = i * BW + off;
      const b = row * BH + F2 + 2;
      const corner = (da: number, db: number): V2 => [C0[0] + (a + da) * ca, C0[1] + (a + da) * sa + b + db];
      const p = [corner(1.2, 1.2), corner(BW - 1.2, 1.2), corner(BW - 1.2, BH - 1.2), corner(1.2, BH - 1.2)];
      const v = r();
      ctx.fillStyle = mix(mix('#6a2a20', '#4a1c18', v), '#7a4030', r() * 0.3);
      polyPath(p)(ctx);
      ctx.fill();
      // its top edge catching the fire's light from above, its foot in shadow
      ctx.strokeStyle = rgba('#ffb070', 0.22);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(...p[0]);
      ctx.lineTo(...p[1]);
      ctx.stroke();
      ctx.strokeStyle = rgba('#0a0204', 0.45);
      ctx.beginPath();
      ctx.moveTo(...p[3]);
      ctx.lineTo(...p[2]);
      ctx.stroke();
    }
  }
  const m = (c: Ctx) => {
    wall(c);
    c.fill();
  };
  tex(ctx, 'stone', m, wb, { alpha: 0.45, scale: 140, offset: [r() * 200, r() * 200] });
  bump(ctx, 'stone', m, wb, { alpha: 0.35, scale: 140, light: [-0.5, -1] });
  // the light: the breath's above, the pie's fire hottest under it, falling away to the right and down
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, PIE.x + 30, copeY(PIE.x) + 40, 330, '#ff5a1a', 0.55, 0.75);
  glowAt(ctx, PIE.x, copeY(PIE.x) + 20, 120, '#ffa040', 0.5, 0.6);
  // fire running down the brick from the coping's edge under the pie
  for (let i = 0; i < 6; i++) {
    const x = PIE.x - 50 + i * 22 + r() * 8;
    const y0 = copeY(x) + F2;
    const len = 26 + r() * 50;
    const g = ctx.createLinearGradient(x, y0, x, y0 + len);
    g.addColorStop(0, rgba('#ffd070', 0.7));
    g.addColorStop(0.4, rgba('#ff7a1c', 0.45));
    g.addColorStop(1, rgba('#b8240e', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 4, y0);
    ctx.quadraticCurveTo(x - 3, y0 + len * 0.6, x, y0 + len);
    ctx.quadraticCurveTo(x + 3, y0 + len * 0.6, x + 4, y0);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  // the dark falling over the wall's lower half and away from the fire
  const dk = ctx.createLinearGradient(0, copeY(0), 0, H);
  dk.addColorStop(0, rgba('#0a0206', 0));
  dk.addColorStop(1, rgba('#0a0206', 0.55));
  ctx.fillStyle = dk;
  ctx.fillRect(-30, 0, W + 60, H + 30);
  ctx.restore();
  // the terrace's floor at the wall's foot: terracotta tiles going off to the right, the fire's light on them
  const FL = 178;
  const floor = polyPath([[C0[0], copeY(C0[0]) + FL], [C1[0], copeY(C1[0]) + FL], [W + 30, H + 30], [-30, H + 30]]);
  const fb: Box = { x: -30, y: copeY(0) + FL, w: W + 60, h: H + 30 - copeY(0) - FL };
  ctx.fillStyle = '#4a2018';
  floor(ctx);
  ctx.fill();
  ctx.save();
  floor(ctx);
  ctx.clip();
  for (let i = 0; i < 14; i++) {
    // (joints along the wall, then across, opening out towards us)
    const y0 = FL + 10 + i * (9 + i * 3);
    ctx.strokeStyle = rgba('#14060a', 0.55);
    ctx.lineWidth = 1 + i * 0.12;
    ctx.beginPath();
    ctx.moveTo(C0[0], C0[1] + y0);
    ctx.lineTo(C1[0], C1[1] + y0);
    ctx.stroke();
  }
  for (let x = -40; x < W + 200; x += 52) {
    const y0 = copeY(x) + FL;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x - 90, H + 40);
    ctx.stroke();
  }
  const fm = (c: Ctx) => {
    floor(c);
    c.fill();
  };
  tex(ctx, 'stone', fm, fb, { alpha: 0.4, scale: 160, offset: [r() * 200, r() * 200] });
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, PIE.x + 40, copeY(PIE.x) + FL + 50, 220, '#ff5a1a', 0.3, 0.45);
  ctx.globalCompositeOperation = 'source-over';
  const fd = ctx.createLinearGradient(0, copeY(0) + FL, 0, H);
  fd.addColorStop(0, rgba('#0a0206', 0.15));
  fd.addColorStop(1, rgba('#0a0206', 0.6));
  ctx.fillStyle = fd;
  ctx.fillRect(-30, 0, W + 60, H + 30);
  ctx.restore();
  // the wall's foot in shadow where it meets the floor
  ctx.strokeStyle = rgba('#0a0204', 0.7);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(C0[0], copeY(C0[0]) + FL);
  ctx.lineTo(C1[0], copeY(C1[0]) + FL);
  ctx.stroke();
  // the coping: stone slabs, lit on top by the fire, joints between them
  const cb: Box = { x: -30, y: back(0) - 4, w: W + 60, h: copeY(W) + F2 - back(0) + 8 };
  const stoneFill = (path: (c: Ctx) => void, col: string, light: readonly [number, number]) => {
    ctx.fillStyle = col;
    path(ctx);
    ctx.fill();
    const mm = (c: Ctx) => {
      path(c);
      c.fill();
    };
    tex(ctx, 'stone', mm, cb, { alpha: 0.6, scale: 110, offset: [r() * 200, r() * 200] });
    bump(ctx, 'stone', mm, cb, { alpha: 0.45, scale: 110, light });
  };
  stoneFill(top, '#8a6658', [0.3, -1]);
  stoneFill(face, '#4a2a26', [0, -1]);
  ctx.save();
  polyPath([[C0[0], back(C0[0])], [C1[0], back(C1[0])], [C1[0], copeY(C1[0]) + F2], [C0[0], copeY(C0[0]) + F2]])(ctx);
  ctx.clip();
  for (let x = PIE.x + 70; x < W + 20; x += 66 + r() * 12) {
    ctx.strokeStyle = rgba('#1a0a08', 0.7);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + 4, back(x));
    ctx.lineTo(x, copeY(x) + F2);
    ctx.stroke();
  }
  // soot blown up over the stones past the pie, then the stones red-hot round it (the lava's crust and glow)
  ctx.fillStyle = rgba('#120404', 0.55);
  ctx.beginPath();
  ctx.ellipse(PIE.x + 40, copeY(PIE.x + 40) - 4, 120, 22, SLOPE, 0, Math.PI * 2);
  ctx.fill();
  const hot = (c: Ctx) => {
    const g = c.createRadialGradient(PIE.x, PIE.y + 6, 4, PIE.x, PIE.y + 6, 110);
    g.addColorStop(0, '#000');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(cb.x, cb.y, cb.w, cb.h);
  };
  tex(ctx, 'lava', hot, cb, { map: 'c', blend: 'lighter', alpha: 0.9, scale: 120, offset: [r() * 200, r() * 200] });
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, PIE.x, PIE.y + 8, 100, '#ff6a1a', 0.55, 0.5);
  ctx.restore();
  // the coping's near edge catching the fire
  ctx.strokeStyle = rgba('#ffc890', 0.4);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(C0[0], copeY(C0[0]));
  ctx.lineTo(C1[0], copeY(C1[0]));
  ctx.stroke();
}

/** The pizza on the coping, caught in the breath: charred black where it struck, its cheese blistering, embers glowing
 *  in the cracks, burning. */
function pie(ctx: Ctx, r: R): void {
  const { x, y, w: pw } = PIE;
  const [c, g] = makeCanvas(W, H);
  g.setTransform(ctx.getTransform());
  pizzaSolid(g, 'pepperoni', x, y, pw, 0.34, { rot: 0.06, thick: 0.08, under: '#ff8a2a', underA: 0.8 });
  // the char: from its right, where the breath hits, a scorched crust; then glowing cracks
  g.globalCompositeOperation = 'source-atop';
  const ch = g.createRadialGradient(x + pw * 0.4, y - 8, 6, x + pw * 0.2, y, pw * 0.7);
  ch.addColorStop(0, rgba('#0a0202', 0.75));
  ch.addColorStop(0.45, rgba('#2a0a04', 0.35));
  ch.addColorStop(1, rgba('#2a0a04', 0));
  g.fillStyle = ch;
  g.fillRect(x - pw, y - pw, pw * 2, pw * 2);
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    let px = x + (r() - 0.3) * pw * 0.7;
    let py = y + (r() - 0.5) * pw * 0.2;
    g.strokeStyle = rgba(i % 3 ? '#ff6a1a' : '#ffc050', 0.85);
    g.lineWidth = 1.2 + r();
    g.beginPath();
    g.moveTo(px, py);
    for (let k = 0; k < 3; k++) {
      px += (r() - 0.5) * 16;
      py += (r() - 0.5) * 5;
      g.lineTo(px, py);
    }
    g.stroke();
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(c, 0, 0);
  ctx.restore();
  c.width = 0;
}

/** The fire on the pie and along the coping past it (still; live it burns). */
const PIE_FIRE = { x0: -56, x1: 64, h: 84 };
const PIE_COLS = ['#ffe8a0', '#ffc04a', '#ff8a24', '#f0501a', '#b8240e'];
function pieFire(ctx: Ctx, ph: number, o = PIE_FIRE): void {
  fireRow(ctx, PIE.x + o.x0, PIE.x + o.x1, PIE.y + 4, o.h, ph, { n: 3, seed: 12, cols: PIE_COLS });
}

export const DRAGON_CARD: CardSceneSpec = {
  id: 'dragon',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 300, y: 196, r: 112 },
  textures: ['stone', 'lava', 'smoke'],
  // (raised from 5.25: the dragon is three carved sprites, so its jaw can work)
  budget: 6 * 1048576,
  layers: [
    {
      id: 'sky',
      depth: 1,
      draw(ctx, r) {
        nightSky(ctx, r, {
          stops: [
            [0, '#05040f'],
            [0.45, '#140c22'],
            [0.8, '#3a1420'],
            [1, '#7a2a18'],
          ],
          stars: 130,
          glow: '#ff6a2a',
          glowA: 0.45,
          to: 360,
        });
        // the sky lit by the breath: its smoke and haze glowing over the coping
        const all = { x: -24, y: -24, w: W + 48, h: 400 };
        tex(ctx, 'smoke', (c) => c.fillRect(all.x, all.y, all.w, all.h), all, { alpha: 0.35, scale: 280, blend: 'soft-light', offset: [r() * 300, r() * 300] });
        ctx.globalCompositeOperation = 'lighter';
        glowAt(ctx, 150, 260, 260, '#ff5a1a', 0.3, 0.7);
        ctx.globalCompositeOperation = 'source-over';
        // the breath's smoke rolling up into the sky over it, lit from under by the fire
        smokeBank(ctx, r);
        ctx.globalCompositeOperation = 'lighter';
        // the city's lights far below beyond the parapet, out of focus: warm windows, a few cold ones
        for (let i = 0; i < 70; i++) {
          const x = r() * W;
          const y = copeY(x) - 14 - r() ** 2 * 70;
          const warm = r() > 0.2;
          glowAt(ctx, x, y, 2 + r() * 4, warm ? '#ffc070' : '#a8c8ff', 0.25 + r() * 0.4);
        }
        ctx.globalCompositeOperation = 'source-over';
      },
    },
    {
      // the mouth's inside (behind the jaw)
      id: 'throat',
      depth: 0.55,
      motion: 'sprite',
      box: { x: 180, y: 140, w: 260, h: 220 },
      draw(ctx) {
        throat(ctx);
      },
    },
    {
      // the lower jaw (it works as the dragon breathes)
      id: 'jaw',
      depth: 0.55,
      motion: 'sprite',
      box: { x: 180, y: 150, w: 300, h: 230 },
      draw(ctx) {
        const { canvas, box } = jawCarving();
        ctx.drawImage(canvas, box.x, box.y);
      },
    },
    {
      // the head and neck
      id: 'head',
      depth: 0.55,
      motion: 'sprite',
      box: { x: 180, y: 0, w: W - 180, h: 446 },
      draw(ctx) {
        dragonHead(ctx);
      },
    },
    {
      id: 'parapet',
      depth: 0.3,
      box: { x: 0, y: copeY(0) - 24, w: W, h: H - copeY(0) + 24 },
      draw(ctx, r) {
        parapet(ctx, r);
      },
    },
    {
      // the breath and the fire it lit (still; live, the top drawing pours it)
      id: 'breath',
      depth: 0.35,
      motion: 'sprite',
      box: { x: -20, y: 60, w: 400, h: 340 },
      draw(ctx) {
        fireJet(ctx, MOUTH[0], MOUTH[1], JET.ang, JET.len, JET.w0, JET.w1, 0, { smoke: 0.8, rise: 40, a: 1.15 });
      },
    },
    {
      // the pizza in the fire (in front of the breath: it burns on it, its own fire round it)
      id: 'pie',
      depth: 0.3,
      motion: 'sprite',
      box: { x: PIE.x - 110, y: PIE.y - 90, w: 260, h: 150 },
      draw(ctx, r) {
        pie(ctx, r);
      },
    },
    {
      // its fire (still; live, the top drawing burns it)
      id: 'pieFire',
      depth: 0.3,
      motion: 'sprite',
      box: { x: PIE.x - 110, y: PIE.y - 120, w: 300, h: 180 },
      draw(ctx) {
        pieFire(ctx, 0);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffb890', 0.08, { ...SPLIT, cool: mix(SPLIT.cool, '#4a2a5a', 0.4) }),
  shade: cardVignette({ frame: 'full' }, 0.55, '#08040a', 0.45),
};

registerCardScene(DRAGON_CARD, (k) => {
  const hd = k.sprite('head');
  const jw = k.sprite('jaw');
  const th = k.sprite('throat');
  const br = k.sprite('breath');
  const pf = k.sprite('pieFire');
  // (the pie's own sprite shows only in the still: live, the top drawing lays it over the breath)
  const pieSp = k.sprite('pie');
  const pieImg = k.image('pie');
  const [hx, hy] = F.at(0.95, -0.6);
  hd.pivot = [hx, hy];
  th.pivot = [hx, hy];
  const hinge = F.at(...HINGE);
  jw.pivot = [hinge[0], hinge[1]];
  const dx = Math.cos(JET.ang);
  const dy = Math.sin(JET.ang);
  const fx = liveAll(
    embersLive({ x: PIE.x + 40, y: PIE.y, w: 180, h: 220, n: 28, wind: 14 }),
    embersLive({ x: MOUTH[0] - 60, y: MOUTH[1], w: 140, h: 160, n: 12, wind: -8 }),
  );
  const [nx, ny] = F.at(0.035, 0.085);
  let surge = 0;
  let drive = 0;
  return {
    loop: LOOP,
    update(dt, t) {
      fx.update(dt, k.calm);
      br.visible = k.calm;
      pf.visible = k.calm;
      pieSp.visible = k.calm;
      if (k.calm) return;
      // two breaths a loop: it draws back (anticipation), drives its head into the breath (eased), holds, eases back
      const b = (t / (LOOP / 2)) % 1;
      drive = b < 0.18 ? -sstep(0, 1, b / 0.18) * 0.35 : b < 0.34 ? -0.35 + sstep(0, 1, (b - 0.18) / 0.16) * 1.35 : b < 0.55 ? 1 : 1 - sstep(0, 1, (b - 0.55) / 0.45);
      surge = Math.max(0, drive);
      const sway = Math.sin(t * w(1.3)) * 0.6 + Math.sin(t * w(2.7)) * 0.25;
      hd.x = dx * 14 * drive + sway * 2;
      hd.y = dy * 14 * drive + Math.sin(t * w(1.9)) * 3;
      hd.rotation = -0.045 * drive + Math.sin(t * w(1.1)) * 0.01;
      th.x = hd.x;
      th.y = hd.y;
      th.rotation = hd.rotation;
      // the jaw drops wider into the breath, a beat behind the head, and shudders with the roar
      jw.x = hd.x;
      jw.y = hd.y;
      jw.rotation = hd.rotation - 0.15 * sstep(0.2, 0.45, b) * (1 - sstep(0.6, 1, b)) + Math.sin(t * w(31)) * 0.006 * surge;
    },
    draw(ctx, t) {
      if (!k.calm) {
        // the fire on the pie and the coping, then the torrent pouring onto it (it surges with each breath)
        ctx.save();
        ctx.translate(...k.shift(0.35));
        const m = F.at(0.17, -0.1);
        const mx = m[0] + dx * 14 * drive;
        const my = m[1] + dy * 14 * drive;
        fireJet(ctx, mx, my, JET.ang + Math.sin(t * w(1.6)) * 0.03, JET.len * (0.9 + surge * 0.12), JET.w0 * (0.8 + surge * 0.4), JET.w1 * (0.8 + surge * 0.3), (t / 0.6) % 1, {
          smoke: 0.8,
          rise: 40,
          a: 0.78 + surge * 0.22,
        });
        ctx.restore();
        // the pie over it, burning
        ctx.save();
        ctx.translate(...k.shift(0.3));
        ctx.drawImage(pieImg.img, pieImg.box.x, pieImg.box.y, pieImg.box.w, pieImg.box.h);
        pieFire(ctx, (t / 1.2) % 1);
        ctx.restore();
        // its light on everything: on the wall and the dragon, pulsing with the breath
        glowFast(ctx, PIE.x + 40, PIE.y + 30, 260, '#ff6a2a', 0.07 + surge * 0.06 + Math.sin(t * w(13)) * 0.015);
        // smoke curling off the nostril
        for (let i = 0; i < 3; i++) {
          const p = ((t / 1.6 + i / 3) % 1);
          glowFast(ctx, nx + hd.x - p * 20, ny + hd.y - p * 34, 6 + p * 14, '#6a4a4a', 0.12 * Math.sin(p * Math.PI));
        }
      }
      fx.draw(ctx, t);
    },
  };
});
