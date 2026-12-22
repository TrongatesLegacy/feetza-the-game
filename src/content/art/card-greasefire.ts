// Grease Fire's card (Rare: a still and one idle beat; the re-pitch gate's GF7, the skillet flare, Rare re-pitch run 4,
// 2026-12-22). "On a stomp: burn it and nearby feet", told without a foot by what a stomp does: on a gas hob in a dark
// kitchen at night, a pepperoni slice has been stamped flat into a deep steel sauté pan of hot oil. It lies pressed
// wide and cracked, its tip split, its cheese squeezed out round it in a pale ring, and the oil it threw up stands round
// it as a crown beaded at its rim. The crown has caught: one sheet of flame rises off it. Oil slopped over the pan's
// lip runs down its side and across the hob to the next pan, and a tongue of fire runs along it; the next pan has
// caught too. No foot.
//
// Lit by one key: the flame. It gives the pan's steel lip a hot spot and a crisp terminator, lights the slice and the
// oil from above, throws the hob's cast-iron bars' shadows hard across the enamel and reflects in it. The night's
// cool fill is all the shade gets; the next pan's smaller flame is the only second light.
//
// Far to near: the tiled wall, the hob, its grates, the pans, the oil, the slice and the spill, traced pixel by pixel
// with march.ts and inked; the flames per pixel (a sheet with a hot core, inked at its edge), in sprites. The beat
// (top): the crown flares, the fire runs along the spill, the next pan goes up, then they settle.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowFast } from '../../art/scene/kit';
import { type Sample, type V3, camera, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth, vnoise } from '../../art/scene/pixels';
import { RARE_BUDGET, bump, rareLive, rise } from '../../art/scene/rare';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#140806';
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const smin = (a: number, b: number, k: number): number => {
  const h = sat(0.5 + (0.5 * (b - a)) / k);
  return b + (a - b) * h - k * h * (1 - h);
};

// ——— the camera (world: z up, y away from us; the hob's grate tops at z 0) ———

const CAM = camera({ cx: 284, cy: 212, k: 800, pitch: 0.5, dist: 9.5 });
const EYE = CAM.eye;

/** The main pan: its middle on the grates, its rim's radius, its height, the oil's level, its wall. */
const PC: V3 = [-0.62, 0, 0];
const PR = 1.62;
const PH = 0.56;
const OZ = 0.34;
const PT = 0.035;
/** The next pan, smaller, further back and to the right. */
const NC: V3 = [1.86, 0.86, 0];
const NR = 0.64;
const NH = 0.4;
const NOZ = 0.24;
/** The hob's enamel top and the back wall. */
const HOB_Z = -0.1;
const WALL_Y = 3.3;

/** The flame's light (in the sheet, over the crown's back), the next pan's. */
const FL: V3 = [PC[0] + 0.05, 0.35, 1.35];
const NL: V3 = [NC[0], NC[1], 0.85];
const FIRE_C: RGB = [1.75, 1.0, 0.4];
const NFIRE_C: RGB = [1.6, 0.78, 0.26];
const NIGHT_C: RGB = [0.13, 0.15, 0.26];

// ——— the slice (in the pan's own frame: a along it from crust to tip, b across) ———

/** The slice's middle in the pan, how it's turned, its length from crust to tip, its half width at the crust. */
const SL = { x: 0.02, y: -0.1, yaw: -0.18, a0: -0.98, a1: 0.98, hw: 0.7 };
const SL_Z = OZ + 0.045;
/** The slice's scale in the pan (it was stamped out wide). */
const SLK = 1.2;
function sliceUV(x: number, y: number): [number, number] {
  const dx = x - PC[0] - SL.x;
  const dy = y - PC[1] - SL.y;
  const c = Math.cos(SL.yaw);
  const s = Math.sin(SL.yaw);
  return [(dx * c + dy * s) / SLK, (-dx * s + dy * c) / SLK];
}
/** The slice's outline (2D, negative inside): a wide wedge, its tip split in a V, its edges a little ragged. */
function slice2(a: number, b: number): number {
  const t = (a - SL.a0) / (SL.a1 - SL.a0);
  const hw = SL.hw * (1 - t) + 0.03 + 0.03 * Math.sin(a * 13 + 1) * t;
  let d = Math.max(Math.abs(b) - hw, SL.a0 - a, a - SL.a1);
  // the crust end bulged round
  if (a < SL.a0 + 0.2) d = Math.max(d, len2(Math.max(0, SL.a0 + 0.2 - a) * 1.4, b * 0.98) - SL.hw - 0.02);
  // the tip split
  const sp = 0.4;
  if (a > sp) d = Math.max(d, 0.05 + (a - sp) * 0.42 - Math.abs(b - 0.012 * Math.sin(a * 30)));
  return d;
}
/** The cracks across it (2D distance to the nearest), each a jagged line. */
/** Cracks running out from where the stamp landed (its middle), each from there to the slice's edge. */
const HIT: [number, number] = [-0.28, 0.02];
const CRACKS: [number, number, number, number][] = [
  [-0.8, -0.62],
  [-0.86, 0.58],
  [0.18, -0.46],
  [0.3, 0.36],
  [0.74, 0.02],
  [-0.98, -0.02],
  [-0.4, -0.64],
].map(([x, y]) => [HIT[0], HIT[1], x, y]);
function crack2(a: number, b: number): number {
  let best = 1e9;
  for (const [a0, b0, a1, b1] of CRACKS) {
    const ex = a1 - a0;
    const ey = b1 - b0;
    const t = sat(((a - a0) * ex + (b - b0) * ey) / (ex * ex + ey * ey));
    const jag = 0.025 * Math.sin(t * 40 + a0 * 9) + 0.015 * Math.sin(t * 97);
    best = Math.min(best, len2(a - a0 - ex * t, b - b0 - ey * t + jag) - 0.04 * (1 - 0.7 * t));
  }
  return best;
}
/** The pepperoni, pressed flat on it. */
const PEPS: [number, number, number][] = [
  [-0.58, -0.3, 0.17],
  [-0.6, 0.28, 0.16],
  [-0.15, 0.02, 0.17],
  [0.28, -0.12, 0.14],
  [-0.22, -0.42, 0.11],
];

// ——— the crown of oil thrown up round it ———

const CR_X = PC[0] + 0.0;
const CR_Y = PC[1] + 0.05;
const CR_R = 1.26;
const CR_N = 12;
/** Its height at an angle (towards the back it stands tall, at the front low), and its points. */
function crownH(th: number): number {
  const sn = Math.sin(th);
  const back = 0.22 + 0.26 * smooth(-0.3, 0.7, sn) + 0.16 * (1 - Math.abs(sn));
  const k = Math.abs(Math.cos((th * CR_N) / 2 + 0.3));
  return back * (0.5 + 0.5 * k ** 5);
}
const BEADS: V3[] = Array.from({ length: CR_N }, (_, i) => {
  const th = (i / CR_N) * Math.PI * 2 + ((Math.PI - 0.6) / CR_N);
  const th0 = (2 * (Math.PI * i - 0.3)) / CR_N;
  const h = crownH(th0);
  const r = CR_R + 0.28 * h;
  void th;
  return [CR_X + Math.cos(th0) * r, CR_Y + Math.sin(th0) * r, OZ + h + 0.035];
});

// ——— distances ———

/** A hollow pan (2D profile in q, the distance from its axis, and z): a rounded box, its top open, the wall leaning
 *  out, a rolled lip; and the oil filling it to its level. */
function panD(q: number, z: number, R: number, Hh: number): number {
  const lean = 0.07 * sat(z / Hh);
  const qq = q - lean;
  const r = 0.16;
  const bx = R - 0.07;
  const by = (Hh + 2) / 2;
  const dx = Math.abs(qq) - bx + r;
  const dy = Math.abs(z - by) - by + r;
  const box = len2(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
  let d = Math.max(Math.abs(box) - PT * (R / PR) ** 0.3, z - Hh);
  // the rolled lip
  d = Math.min(d, len2(q - (R - 0.07 + 0.07 + 0.012), z - Hh) - 0.042 * (R / PR) ** 0.4);
  return d * 0.8;
}
const panIn = (q: number, z: number, R: number, Hh: number): number => {
  const lean = 0.07 * sat(z / Hh);
  const qq = q - lean;
  const r = 0.16;
  const bx = R - 0.07 - PT;
  const dx = Math.abs(qq) - bx + r;
  const dy = r - z - PT;
  return len2(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
};

/** The oil's surface height at (x, y) in the main pan: rings from the stomp, the crown's foot welling up. */
function oilZ(x: number, y: number): number {
  const rr = len2(x - CR_X, y - CR_Y);
  return OZ + 0.006 * Math.sin(rr * 26 - 1) * smooth(1.45, 0.7, rr) + 0.03 * smooth(CR_R - 0.18, CR_R, rr) * smooth(CR_R + 0.3, CR_R, rr);
}

/** Bubbles on the oil: a cell grid of little domes, thick round the edge and round the cheese ring. */
function bubbleD(x: number, y: number, z: number, oz: number, cheese: number): number {
  const k = 11;
  const gx = x * k;
  const gy = y * k;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  let best = 1e9;
  for (let a = -1; a <= 1; a++) {
    for (let b = -1; b <= 1; b++) {
      const h = hash(ix + a + 71, iy + b + 13);
      const q = len2(x - PC[0], y - PC[1]);
      const want = 0.5 + 0.3 * smooth(1.0, 1.38, q) + 0.32 * smooth(0.25, 0.02, Math.abs(cheese - 0.12));
      if (h > want) continue;
      const ox = (ix + a + 0.2 + 0.6 * hash(ix + a, iy + b + 3)) / k;
      const oy = (iy + b + 0.2 + 0.6 * hash(ix + a + 5, iy + b)) / k;
      const r = (0.012 + 0.03 * hash(ix + a + 9, iy + b + 9) ** 2) * 1.2;
      best = Math.min(best, len3(x - ox, y - oy, z - oz + r * 0.35) - r);
    }
  }
  return best;
}

/** What a distance found (its id): see `inkW`. */
let PART = 0;
const DD = [0, 0];
function sdf(p: V3): number {
  const [x, y, z] = p;
  let best = 1e9;
  let id = 0;
  // the wall
  const wl = WALL_Y - y;
  if (wl < best) {
    best = wl;
    id = 2;
  }
  // the hob's enamel
  const hb = z - HOB_Z;
  if (hb < best) {
    best = hb;
    id = 1;
  }
  // the grates: cast-iron bars, a square under each pan with fingers in towards its middle
  if (z < 0.05) {
    const g = grateD(x, y, z);
    if (g < best) {
      best = g;
      id = 3;
    }
  }
  // the spill: a thin film of oil over the hob from the pan to the next one, and its run down the pan's side
  const sp = spillD(x, y, z);
  if (sp < best) {
    best = sp;
    id = 50;
  }
  // the main pan
  const mq = len2(x - PC[0], y - PC[1]);
  // (outside the pan's bound: a safe step towards it, never a hit)
  const mb = Math.max(mq - PR - 0.12, z - PH - 0.6);
  if (mb > 0.16 && mb < best) best = mb;
  if (mq < PR + 0.3 && z < PH + 0.75) {
    const pd = panD(mq, z, PR, PH);
    if (pd < best) {
      best = pd;
      id = 10;
    }
    // the oil, the slice, the cheese ring, the crown, its beads, the bubbles
    const inner = panIn(mq, z, PR, PH);
    if (inner < 0.05) {
      const oz = oilZ(x, y);
      let od = Math.max(z - oz, inner, PT - z);
      const [a, b] = sliceUV(x, y);
      const s2 = slice2(a, b);
      // the cheese ring squeezed out round it: a lumpy pale band on the oil
      const ring = Math.abs(s2 - 0.09 - 0.04 * (fbm(a * 5 + 3, b * 5, 2) - 0.5)) - 0.065 - 0.02 * Math.sin(a * 17 + b * 11);
      const bd = Math.max(bubbleD(x, y, z, oz, s2), inner + 0.012);
      if (bd < od) {
        od = smin(od, bd, 0.006);
        PART = 21;
      } else PART = 20;
      if (od < best) {
        best = od;
        id = PART;
      }
      const chz = Math.max(ring, Math.abs(z - oz - 0.004) - 0.024 - 0.012 * vnoise(a * 9, b * 9));
      const ch = smin(chz, od + 0.02, 0.02) > chz - 1e-4 ? chz : chz;
      if (ch < best) {
        best = ch;
        id = 34;
      }
      // the slice: pressed flat, a rolled crust at its end squashed wide
      if (s2 < 0.1) {
        const crustT = smooth(SL.a0 + 0.26, SL.a0 + 0.08, a);
        const top = SL_Z + 0.02 * crustT + 0.008 * (vnoise(a * 8, b * 8) - 0.5) + 0.016 * smooth(0.6, 0.85, vnoise(a * 11 + 5, b * 11)) * (1 - crustT);
        let sd = Math.max(s2, Math.abs(z - (top - 0.02)) - 0.024 - 0.04 * crustT);
        PART = crustT > 0.5 ? 31 : 30;
        // the cracks
        const cd = crack2(a, b);
        if (cd < 0) {
          sd = Math.max(sd, -(z - (SL_Z - 0.03)));
          if (sd > -0.004) PART = 33;
        }
        // the pepperoni on top
        if (crustT < 0.5) {
          for (const [pa, pb, pr] of PEPS) {
            const pd2 = len2(a - pa, b - pb) - pr - 0.01 * Math.sin(Math.atan2(b - pb, a - pa) * 7);
            if (pd2 > 0.03) continue;
            const pz = Math.max(pd2, Math.abs(z - top - 0.012) - 0.01);
            if (pz < sd) {
              sd = pz;
              PART = 32;
            }
          }
        }
        if (sd < best) {
          best = sd;
          id = PART;
        }
      }
      // the crown: a thin sheet standing up round it, flaring out, its rim pulled into points
      const cx = x - CR_X;
      const cy = y - CR_Y;
      const cr = len2(cx, cy);
      if (Math.abs(cr - CR_R) < 0.45 && z < OZ + 0.7) {
        const th = Math.atan2(cy, cx);
        const h = crownH(th);
        const hz = z - OZ;
        const flare = CR_R + 0.28 * sat(hz / 0.6) * (hz / 0.6);
        const thick = 0.02 * (1 - 0.5 * sat(hz / Math.max(0.05, h))) + 0.006;
        let cd = Math.max(Math.abs(cr - flare) - thick, hz - h, -hz + 0.005);
        cd = smin(cd, od, 0.05);
        if (cd < best - 1e-5 && hz > -0.01) {
          best = Math.min(best, cd);
          id = 22;
        }
        for (const bp of BEADS) {
          const bdd = len3(x - bp[0], y - bp[1], z - bp[2]) - 0.042;
          if (bdd < best) {
            best = bdd;
            id = 23;
          }
        }
      }
    }
  }
  // the next pan
  const nq = len2(x - NC[0], y - NC[1]);
  const nb = Math.max(nq - NR - 0.1, z - NH - 0.15);
  if (nb > 0.13 && nb < best) best = nb;
  if (nq < NR + 0.25 && z < NH + 0.3) {
    const pd = panD(nq, z, NR, NH);
    if (pd < best) {
      best = pd;
      id = 40;
    }
    const inner = panIn(nq, z, NR, NH);
    const od = Math.max(z - NOZ - 0.004 * Math.sin(nq * 30), inner, PT - z);
    if (od < best) {
      best = od;
      id = 42;
    }
  }
  // oil flung out by the stamp: beads on the hob round the pan and on its lip
  if (z < PH + 0.12) {
    for (const [bx, by, bz, br] of SPLAT) {
      const d = len3(x - bx, y - by, (z - bz) * 1.6) - br;
      if (d < best) {
        best = d;
        id = 50;
      }
    }
  }
  // the handles: the main pan's long one out to the left, the next pan's short one back to the right
  const hd = handleD(x, y, z, MH);
  if (hd < best) {
    best = hd;
    id = 11;
  }
  const nd = handleD(x, y, z, NHD);
  if (nd < best) {
    best = nd;
    id = 41;
  }
  DD[0] = best;
  DD[1] = id;
  return best;
}

/** The splashes of oil the stamp threw out (world x, y, z of each bead's middle, its radius). */
const SPLAT: [number, number, number, number][] = (() => {
  const out: [number, number, number, number][] = [];
  for (let i = 0; i < 22; i++) {
    const th = -Math.PI * (0.1 + 0.8 * hash(i, 61)) + (i % 3 === 0 ? Math.PI * 0.15 : 0);
    const onLip = i % 4 === 0;
    const rr = onLip ? PR + 0.02 : PR + 0.18 + 0.75 * hash(i, 62) ** 1.4;
    const r = 0.018 + 0.03 * hash(i, 63);
    out.push([PC[0] + Math.cos(th) * rr, PC[1] + Math.sin(th) * rr * 0.9, onLip ? PH + 0.03 : HOB_Z + r * 0.3, r]);
  }
  return out;
})();

interface Handle {
  a: V3;
  b: V3;
  r: number;
}
const MH: Handle = { a: [PC[0] - PR + 0.05, PC[1] - 0.18, PH - 0.1], b: [PC[0] - PR - 1.55, PC[1] - 0.68, PH + 0.12], r: 0.07 };
const NHD: Handle = { a: [NC[0] + NR * 0.55, NC[1] + NR * 0.75, NH - 0.06], b: [NC[0] + NR + 0.6, NC[1] + NR + 0.95, NH + 0.12], r: 0.05 };
/** A handle: a flattened bar, wider towards its end, with a hanging hole. */
function handleD(x: number, y: number, z: number, h: Handle): number {
  const ex = h.b[0] - h.a[0];
  const ey = h.b[1] - h.a[1];
  const ez = h.b[2] - h.a[2];
  const L2 = ex * ex + ey * ey + ez * ez;
  const px = x - h.a[0];
  const py = y - h.a[1];
  const pz = z - h.a[2];
  const t = sat((px * ex + py * ey + pz * ez) / L2);
  const dx = px - ex * t;
  const dy = py - ey * t;
  const dz = pz - ez * t;
  const w = h.r * (0.8 + 0.7 * t);
  // flattened: thin in z, wide across
  let d = len2(len2(dx, dy) / Math.max(0.6, w / h.r) - h.r * 0.2, dz * 1.6) - h.r * 0.75;
  if (t > 0.86) {
    const cx = h.a[0] + ex * 0.93;
    const cy = h.a[1] + ey * 0.93;
    d = Math.max(d, -(len2(x - cx, y - cy) - h.r * 0.42));
  }
  return d;
}

/** The grates: bars under each pan. */
function grateD(x: number, y: number, z: number): number {
  const bar = (dx: number, dy: number, half: number): number => {
    const ax = Math.abs(dx) - half;
    return Math.max(len2(Math.max(ax, 0), 0) + Math.min(ax, 0) * 0, 0) + Math.max(ax, 0) * 0 + Math.max(Math.abs(dy) - 0.045, ax, Math.abs(z + 0.05) - 0.05);
  };
  let d = 1e9;
  // the main one: a square frame, half 1.75, and fingers in from each side
  const mx = x - PC[0];
  const my = y - PC[1];
  const S = 1.78;
  d = Math.min(d, bar(mx, my - S, S), bar(mx, my + S, S), bar(my, mx - S, S), bar(my, mx + S, S));
  for (const [ax, ay] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const cx = ax * (S - 0.5);
    const cy = ay * (S - 0.5);
    d = Math.min(d, ax ? bar(mx - cx, my, 0.5) : bar(my - cy, mx, 0.5));
  }
  // the next one
  const nx = x - NC[0];
  const ny = y - NC[1];
  const T = 0.95;
  d = Math.min(d, bar(nx, ny - T, T), bar(nx, ny + T, T), bar(ny, nx - T, T), bar(ny, nx + T, T));
  for (const [ax, ay] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    d = Math.min(d, ax ? bar(nx - ax * (T - 0.3), ny, 0.3) : bar(ny - ay * (T - 0.3), nx, 0.3));
  }
  return d;
}

/** The spill's path over the hob (world x, y), from under the main pan's lip to the next pan's foot. */
const SPILL: [number, number][] = [
  [PC[0] + (PR + 0.1) * Math.cos(-0.4), PC[1] + (PR + 0.1) * Math.sin(-0.4)],
  [1.24, -0.6],
  [1.46, -0.36],
  [1.56, -0.05],
  [NC[0] - NR * 0.42, NC[1] - NR * 0.88],
];
function spillDist(x: number, y: number): [number, number] {
  let best = 1e9;
  let bs = 0;
  let acc = 0;
  for (let i = 0; i < SPILL.length - 1; i++) {
    const [ax, ay] = SPILL[i];
    const [bx, by] = SPILL[i + 1];
    const ex = bx - ax;
    const ey = by - ay;
    const L = Math.hypot(ex, ey);
    const t = sat(((x - ax) * ex + (y - ay) * ey) / (L * L));
    const d = len2(x - ax - ex * t, y - ay - ey * t);
    if (d < best) {
      best = d;
      bs = acc + t * L;
    }
    acc += L;
  }
  return [best, bs];
}
const SPILL_LEN = (() => {
  let a = 0;
  for (let i = 0; i < SPILL.length - 1; i++) a += Math.hypot(SPILL[i + 1][0] - SPILL[i][0], SPILL[i + 1][1] - SPILL[i][1]);
  return a;
})();
function spillD(x: number, y: number, z: number): number {
  if (z > PH + 0.1) return 1e9;
  // on the hob: a puddle along the path, lobed
  const [d, s] = spillDist(x, y);
  const w = 0.15 + 0.06 * Math.sin(s * 7 + 1) + 0.05 * vnoise(x * 6, y * 6);
  let out = Math.max(d - w, Math.abs(z - HOB_Z) - 0.014, PR + 0.02 - len2(x - PC[0], y - PC[1]));
  // down the pan's side: a run from the lip to the hob, on its outside
  const q = len2(x - PC[0], y - PC[1]);
  const th = Math.atan2(y - PC[1], x - PC[0]);
  const th0 = -0.4;
  const wr = 0.09 + 0.05 * (1 - sat(z / PH));
  const dth = Math.abs(th - th0 - 0.04 * Math.sin(z * 14)) * PR - wr;
  const lean = 0.07 * sat(z / PH);
  const run = Math.max(dth, Math.abs(q - (PR - 0.07 + lean + PT + 0.006)) - 0.012, z - PH, HOB_Z - z);
  out = Math.min(out, run);
  return out;
}

// ——— light ———

/** The spill's fire (a light low over the hob halfway along it). */
const SPL: V3 = [...spillAt(SPILL_LEN * 0.45), 0.22] as V3;

/** The soft shadow from p towards a light at `l`: 1 lit … 0 in shade. */
function shadowTo(p: V3, n: V3, l: V3, soft = 16): number {
  const o: V3 = [p[0] + n[0] * 0.012, p[1] + n[1] * 0.012, p[2] + n[2] * 0.012];
  const dx = l[0] - o[0];
  const dy = l[1] - o[1];
  const dz = l[2] - o[2];
  const L = len3(dx, dy, dz);
  const d: V3 = [dx / L, dy / L, dz / L];
  let res = 1;
  let t = 0.02;
  let i = 0;
  for (; i < 90 && t < L - 0.15; i++) {
    const h = sdf([o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]);
    if (h < 0.0008) return 0;
    res = Math.min(res, (soft * h) / t);
    t += Math.max(0.012, h * 0.85);
  }
  // (out of steps short of the light: call it shaded)
  if (i >= 90) return 0;
  return smooth(0, 1, res);
}

interface LightO {
  crisp?: number;
  rimK?: number;
  /** The next pan's light (0 off). */
  nk?: number;
  /** skip the shadow (cheap surfaces far off) */
  noShadow?: boolean;
}
/** Light on a surface: the flame (a crisp terminator, falling off with distance, its shadow), the next pan's flame, the
 *  night's cool fill; a rim of the flame on edges turned to it. */
function light(p: V3, n: V3, rd: V3, alb: RGB, o: LightO = {}): RGB {
  const crisp = o.crisp ?? 0.08;
  const lx = FL[0] - p[0];
  const ly = FL[1] - p[1];
  const lz = FL[2] - p[2];
  const ld = len3(lx, ly, lz);
  const l = (n[0] * lx + n[1] * ly + n[2] * lz) / ld;
  const att = 1.25 / (1 + ld * ld * 0.24);
  const sh = l > -0.05 && !o.noShadow ? shadowTo(p, n, FL) : l > -0.05 ? 1 : 0;
  const key = sat((l + 0.02) / crisp) * (0.3 + 0.7 * Math.max(0, l)) * sh * att;
  // the next pan's flame
  let nk = 0;
  const nkK = o.nk ?? 1;
  if (nkK > 0) {
    const mx = NL[0] - p[0];
    const my = NL[1] - p[1];
    const mz = NL[2] - p[2];
    const md = len3(mx, my, mz);
    const ml = (n[0] * mx + n[1] * my + n[2] * mz) / md;
    if (ml > 0) nk = nkK * ml * (0.6 / (1 + md * md * 1.2)) * (md < 2.2 ? shadowTo(p, n, NL, 10) : 1);
    // the fire running along the spill, low over the hob
    const sx = SPL[0] - p[0];
    const sy = SPL[1] - p[1];
    const sz = SPL[2] - p[2];
    const sd = len3(sx, sy, sz);
    const sl = (n[0] * sx + n[1] * sy + n[2] * sz) / sd;
    if (sl > 0) nk += ((0.55 * sl) / (1 + sd * sd * 2.5)) * (sd < 1.6 ? shadowTo(p, n, SPL, 10) : 1);
  }
  const sky = 0.55 + 0.45 * n[2];
  const nv = Math.max(0, -dot(n, rd));
  const rim = (o.rimK ?? 1) * (1 - nv) ** 2.6 * Math.max(0, l) * sh * att * 1.2;
  const out: RGB = [0, 0, 0];
  for (let k = 0; k < 3; k++) out[k] = 255 * (alb[k] * (FIRE_C[k] * key + NFIRE_C[k] * nk + NIGHT_C[k] * sky) + FIRE_C[k] * rim * (0.35 + 0.65 * alb[k]));
  return out;
}

/** The flame's glint off a glossy surface (tight: how sharp). */
function glint(p: V3, n: V3, rd: V3, tight: number, a: number, toL: V3 = FL): number {
  const r = reflect(rd, n);
  const lx = toL[0] - p[0];
  const ly = toL[1] - p[1];
  const lz = toL[2] - p[2];
  const ld = len3(lx, ly, lz);
  const s = Math.max(0, (r[0] * lx + r[1] * ly + r[2] * lz) / ld);
  return a * (smooth(tight, tight + (1 - tight) * 0.5, s) + 0.35 * s ** 12) * (2.2 / (1 + ld * ld * 0.12));
}

/** What a polished surface mirrors: the fire's sheet above the main pan (a tall bright patch), the next pan's, the
 *  warm air over the hob, the dark. */
function env(p: V3, r: V3): RGB {
  let c: RGB = [6, 6, 12];
  const fire = (src: V3, wx: number, hz: number, col: RGB, k: number): void => {
    const dx = src[0] - p[0];
    const dy = src[1] - p[1];
    const dd = Math.hypot(dx, dy) + 1e-6;
    // the ray's heading towards the source across, and its climb against the sheet's height
    const across = Math.abs((r[0] * dy - r[1] * dx) / dd) / Math.max(0.05, len2(r[0], r[1]));
    const toward = (r[0] * dx + r[1] * dy) / dd;
    if (toward <= 0 || r[2] < -0.05) return;
    const tt = dd / Math.max(0.05, toward * len2(r[0], r[1]));
    const zz = p[2] + r[2] * tt;
    const inX = smooth(wx, wx * 0.3, across * tt);
    const inZ = smooth(-0.1, 0.2, zz - (src[2] - hz * 0.7)) * smooth(src[2] + hz, src[2] + hz * 0.3, zz);
    c = add3(c, col, k * inX * inZ);
  };
  fire(FL, 1.0, 1.4, [255, 190, 90], 1.3);
  fire(NL, 0.35, 0.6, [255, 150, 60], 0.9);
  c = add3(c, [90, 40, 14], 0.35 * sat(r[2] + 0.3));
  return c;
}

// ——— shading ———

function shadeHob(p: V3, rd: V3): Sample {
  const n: V3 = [0, 0, 1];
  const [x, y] = p;
  // black enamel, worn, a film of grease, flecks of burnt-on fat
  let alb: RGB = lerp3([0.05, 0.05, 0.06], [0.09, 0.08, 0.08], fbm(x * 2, y * 2, 3));
  if (hash(Math.floor(x * 60), Math.floor(y * 60)) > 0.985) alb = [0.16, 0.1, 0.05];
  let c = light(p, n, rd, alb, { crisp: 0.15, rimK: 0 });
  // its gloss: the fires mirrored in it, smeared by the grease film
  const rough = 0.06 * (fbm(x * 3 + 5, y * 3, 3) - 0.5);
  const r = reflect(rd, norm([rough, rough * 0.7, 1]));
  const f = 0.12 + 0.6 * (1 - Math.max(0, -dot(rd, n))) ** 4;
  c = add3(c, env(p, r), f * 0.9 * shadowSoft(p));
  return { id: 1, c };
}
/** The mirror on the hob is blocked where a pan stands between it and the fire (a cheap test: under the pan's foot). */
function shadowSoft(p: V3): number {
  const q = len2(p[0] - PC[0], p[1] - PC[1]);
  // (in front of the pan, its body stands between the hob and the fire it would mirror)
  const front = p[1] < PC[1] ? smooth(PR - 0.3, PR + 0.25, Math.abs(p[0] - PC[0])) : 1;
  return smooth(PR - 0.1, PR + 0.15, q) * front;
}

function shadeWall(p: V3, rd: V3): Sample {
  const n: V3 = [0, -1, 0];
  const [x, , z] = p;
  // glazed tiles, cream gone yellow, dark grout; a few streaks of old fat
  const T = 0.42;
  const tx = x / T;
  const tz = (z - HOB_Z) / T;
  const fx = tx - Math.floor(tx);
  const fz = tz - Math.floor(tz);
  const gr = Math.min(fx, 1 - fx, fz, 1 - fz);
  const tileId = hash(Math.floor(tx) + 3, Math.floor(tz) + 7);
  let alb: RGB = lerp3([0.2, 0.18, 0.15], [0.25, 0.22, 0.18], tileId);
  alb = mul3(alb, 0.9 + 0.1 * fbm(x * 4, z * 4, 2));
  const streak = smooth(0.62, 0.7, fbm(x * 9, z * 0.8, 3)) * smooth(1.2, 0.2, z);
  alb = lerp3(alb, [0.36, 0.26, 0.12], streak * 0.6);
  const groutK = smooth(0.035, 0.018, gr);
  alb = lerp3(alb, [0.14, 0.12, 0.1], groutK);
  // each tile's glaze bulges a little at its edges
  const bn = norm([(fx - 0.5) * 0.25 * smooth(0.3, 0.5, Math.abs(fx - 0.5)), -1, (fz - 0.5) * 0.25 * smooth(0.3, 0.5, Math.abs(fz - 0.5))]);
  let c = light(p, bn, rd, alb, { crisp: 0.2, rimK: 0, noShadow: true });
  c = add3(c, [255, 200, 120], glint(p, bn, rd, 0.985, 0.35) * (1 - groutK));
  void n;
  return { id: 2, c };
}

function shadeGrate(p: V3, rd: V3): Sample {
  const n = normalAt(sdf, p, 0.002);
  // cast iron: near black, rough, a dull grey bloom on its edges, burnt grease
  const g = fbm(p[0] * 20, p[1] * 20 + p[2] * 20, 3);
  const alb: RGB = lerp3([0.11, 0.1, 0.1], [0.2, 0.18, 0.16], g);
  let c = light(p, n, rd, alb, { crisp: 0.06, rimK: 0.8 });
  c = add3(c, [255, 170, 90], glint(p, n, rd, 0.9, 0.25));
  return { id: 3, c };
}

/** Stainless steel: dark in what it mirrors, brushed, a hot spot of the flame, heat-tinted low on the outside. */
function shadeSteel(p: V3, rd: V3, id: number): Sample {
  const n = normalAt(sdf, p, 0.0018);
  const main = id === 10 || id === 11;
  const ctr = main ? PC : NC;
  const R = main ? PR : NR;
  const Hh = main ? PH : NH;
  const q = len2(p[0] - ctr[0], p[1] - ctr[1]);
  const outside = (p[0] - ctr[0]) * n[0] + (p[1] - ctr[1]) * n[1] > 0;
  const th = Math.atan2(p[1] - ctr[1], p[0] - ctr[0]);
  // the brushing: fine streaks round the pan
  const brush = fbm(th * 60, p[2] * 4, 2) - 0.5;
  let alb: RGB = [0.3 + 0.05 * brush, 0.31 + 0.05 * brush, 0.34 + 0.05 * brush];
  if (outside && id !== 11 && id !== 41) {
    // heat tint low on the outside: straw, bronze, a violet-blue band, the bottom browned with old fat
    const t = sat(p[2] / Hh);
    const tint = lerp3(lerp3([0.42, 0.24, 0.12], [0.22, 0.2, 0.36], smooth(0.05, 0.25, t)), [0.46, 0.38, 0.2], smooth(0.22, 0.42, t));
    alb = lerp3(alb, tint, 0.55 * smooth(0.55, 0.1, t));
    alb = lerp3(alb, [0.12, 0.07, 0.04], 0.5 * smooth(0.65, 0.75, fbm(th * 5, p[2] * 6, 3)) * smooth(0.6, 0.2, t));
  }
  if (!outside && q < R && p[2] > OZ - 0.05) {
    // the inside wall above the oil: a varnish of old fat in a band at the oil line
    alb = lerp3(alb, [0.34, 0.2, 0.08], 0.5 * smooth(0.12, 0.0, Math.abs(p[2] - (main ? OZ : NOZ) - 0.04)));
  }
  let c = light(p, n, rd, alb, { crisp: 0.06, rimK: 1.1, nk: main ? 0.4 : 1.4 });
  // what it mirrors
  const r = reflect(rd, n);
  const f = 0.35 + 0.65 * (1 - Math.max(0, -dot(rd, n))) ** 3;
  c = add3(c, env(p, r), 0.55 * f);
  // the flame's hot spot: a crisp core on the lip, a long streak along the brushing
  c = add3(c, [255, 235, 190], glint(p, n, rd, 0.96, 0.9) + glint(p, n, rd, 0.8, 0.12));
  if (!main) c = add3(c, [255, 200, 120], glint(p, n, rd, 0.95, 0.6, NL));
  // handles: a darker bakelite-free steel, riveted; the main handle's grip worn
  void Hh;
  return { id, c };
}

function shadeOil(p: V3, rd: V3, id: number): Sample {
  const main = id !== 42;
  const n = id === 21 ? normalAt(sdf, p, 0.0012) : oilN(p, main);
  // deep gold oil: dark where it's deep and in its shade, glowing amber where the fire shines through it
  const q = len2(p[0] - (main ? PC[0] : NC[0]), p[1] - (main ? PC[1] : NC[1]));
  const R = main ? PR : NR;
  const edge = smooth(R * 0.7, R - 0.05, q);
  let alb: RGB = lerp3([0.62, 0.36, 0.06], [0.42, 0.2, 0.04], edge);
  alb = lerp3(alb, [0.75, 0.48, 0.1], 0.25 * fbm(p[0] * 4, p[1] * 4, 2));
  let c = light(p, n, rd, alb, { crisp: 0.3, rimK: 0, nk: main ? 0.2 : 2 });
  // the fire shining down into it and back out: a warm glow under the surface, strongest under the flame
  const gd = len2(p[0] - FL[0], p[1] - FL[1]);
  if (main) c = add3(c, [255, 150, 40], 0.35 * Math.exp(-gd * gd * 0.5) + 0.38);
  else c = add3(c, [255, 120, 30], 0.35);
  // the meniscus: dark where it climbs the wall
  c = mul3(c, 0.45 + 0.55 * smooth(R - 0.03, R - 0.22, q));
  // its mirror: the flame in it, the dark
  const r = reflect(rd, n);
  const f = 0.08 + 0.85 * (1 - Math.max(0, -dot(rd, n))) ** 5;
  c = add3(c, env(p, r), f * 1.1);
  c = add3(c, [255, 240, 200], glint(p, n, rd, 0.97, id === 21 ? 1.6 : 0.9, main ? FL : NL));
  if (id === 21) {
    // a bubble's rim: a thin bright ring, its dome showing the oil through
    const nv = Math.max(0, -dot(n, rd));
    c = add3(c, [255, 210, 120], 0.6 * (1 - nv) ** 3);
  }
  return { id: main ? id : 42, c };
}
function oilN(p: V3, main: boolean): V3 {
  if (!main) {
    const q = len2(p[0] - NC[0], p[1] - NC[1]) + 1e-6;
    const k = 0.004 * 30 * Math.cos(q * 30);
    return norm([-(p[0] - NC[0]) / q * k, -(p[1] - NC[1]) / q * k, 1]);
  }
  const e = 0.004;
  const zx = (oilZ(p[0] + e, p[1]) - oilZ(p[0] - e, p[1])) / (2 * e);
  const zy = (oilZ(p[0], p[1] + e) - oilZ(p[0], p[1] - e)) / (2 * e);
  return norm([-zx, -zy, 1]);
}

function shadeCrown(p: V3, rd: V3, id: number): Sample {
  const n = normalAt(sdf, p, 0.0012);
  // the thrown oil: thin, the fire glowing through it, glossy; its beads bright
  const hz = p[2] - OZ;
  const alb: RGB = [0.78, 0.46, 0.1];
  let c = light(p, n, rd, alb, { crisp: 0.2, rimK: 1.8 });
  // light through the thin sheet: deep amber low, hot gold towards its torn top where it's thinnest
  const th = Math.atan2(p[1] - CR_Y, p[0] - CR_X);
  const top = sat(hz / Math.max(0.05, crownH(th)));
  c = add3(c, [255, 150, 40], 0.12 + 0.75 * smooth(0.45, 1, top));
  const r = reflect(rd, n);
  c = add3(c, env(p, r), 0.5);
  c = add3(c, [255, 250, 225], glint(p, n, rd, 0.92, id === 23 ? 2.4 : 1.2));
  return { id, c };
}

function shadeSlice(p: V3, rd: V3, id: number): Sample {
  const n = normalAt(sdf, p, 0.0014);
  const [a, b] = sliceUV(p[0], p[1]);
  let alb: RGB;
  let gloss = 0.4;
  if (id === 32) {
    // pepperoni: deep red, its fat glistening, the edges charred and curled a little
    const pr = PEPS.reduce((m, [pa, pb, rr]) => Math.min(m, len2(a - pa, b - pb) / rr), 9);
    alb = lerp3(hx('#b8281a'), hx('#7a1408'), smooth(0.55, 1, pr));
    alb = lerp3(alb, hx('#e85a3a'), 0.35 * smooth(0.6, 0.75, vnoise(a * 40, b * 40)));
    alb = lerp3(alb, hx('#3a0c04'), smooth(0.85, 1.0, pr) * 0.8);
    alb = mul3(alb, 1 / 255);
    gloss = 1.4;
  } else if (id === 33) {
    // in the cracks: sauce and the oil seeping up
    alb = mul3(hx('#8a1a08'), 1 / 255);
    gloss = 1.2;
  } else if (id === 31) {
    // the crust: squashed wide, golden-brown, blistered and charred, floury, split
    const g = fbm(a * 10, b * 10, 3);
    alb = lerp3(hx('#d89a4a'), hx('#9a5420'), sat(g * 1.2 - 0.1));
    alb = lerp3(alb, hx('#3a1a08'), 0.8 * smooth(0.68, 0.76, vnoise(a * 18 + 3, b * 18)));
    alb = lerp3(alb, hx('#f2dcb0'), 0.4 * smooth(0.66, 0.8, fbm(a * 25 + 7, b * 25, 2)));
    // a split in it
    if (Math.abs(b + 0.1 + 0.05 * Math.sin(a * 30)) < 0.012) alb = hx('#4a1a08');
    alb = mul3(alb, 1 / 255);
    gloss = 0.3;
  } else {
    // the cheese on top: pale gold, pressed flat and oily, browned blisters, sauce showing where it tore thin
    const g = fbm(a * 7 + 1, b * 7, 3);
    alb = lerp3(hx('#e8bc56'), hx('#d89a34'), g);
    const bl = vnoise(a * 11 + 5, b * 11);
    alb = lerp3(alb, hx('#a8581a'), 0.85 * smooth(0.6, 0.74, bl));
    alb = lerp3(alb, hx('#4a1e08'), 0.75 * smooth(0.8, 0.9, bl));
    alb = mul3(alb, 0.85);
    alb = lerp3(alb, hx('#c83a1a'), 0.6 * smooth(0.7, 0.76, fbm(a * 5 + 9, b * 5 + 2, 3)));
    // the dent where it landed: pressed darker, the cheese torn thin to the sauce
    const hd = len2(a - HIT[0], b - HIT[1]);
    alb = lerp3(alb, hx('#b8401a'), 0.55 * smooth(0.2, 0.05, hd));
    alb = mul3(alb, 1 / 255);
    gloss = 0.9;
  }
  let c = light(p, n, rd, alb, { crisp: 0.06, rimK: 1.2 });
  c = add3(c, [255, 245, 220], glint(p, n, rd, 0.9, gloss));
  return { id, c };
}

function shadeCheese(p: V3, rd: V3): Sample {
  const n = normalAt(sdf, p, 0.0014);
  const [a, b] = sliceUV(p[0], p[1]);
  // the squeezed-out cheese: pale cream, lumpy, molten at its edge, frying gold where it meets the oil
  const g = fbm(a * 9 + 4, b * 9, 3);
  let alb: RGB = lerp3(hx('#fffaf0'), hx('#f6e6bc'), g);
  const s2 = slice2(a, b);
  alb = lerp3(alb, hx('#d89a3a'), 0.7 * smooth(0.14, 0.24, s2));
  // frying: little gold-brown lace at its outer edge, pits where it bubbles
  if (vnoise(a * 40, b * 40) > 0.72) alb = mul3(alb, 0.82);
  alb = mul3(alb, 1 / 255);
  let c = light(p, n, rd, alb, { crisp: 0.07, rimK: 1.0 });
  c = add3(c, [255, 250, 230], glint(p, n, rd, 0.9, 1.0));
  return { id: 34, c };
}

function shadeSpill(p: V3, rd: V3): Sample {
  const n = normalAt(sdf, p, 0.0015);
  // oil on the black enamel: gold where it's thick, a mirror
  const alb: RGB = [0.5, 0.28, 0.05];
  let c = light(p, n, rd, alb, { crisp: 0.2, rimK: 0.5, nk: 1.5 });
  const r = reflect(rd, n);
  c = add3(c, env(p, r), 0.75);
  c = add3(c, [255, 140, 40], 0.25);
  c = add3(c, [255, 240, 200], glint(p, n, rd, 0.95, 1.2) + glint(p, n, rd, 0.95, 0.8, NL));
  return { id: 50, c };
}

function sample(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const t = march(sdf, EYE, rd, 4, 22, 0.0008, 200);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  sdf(p);
  const id = DD[1];
  if (id === 1) return shadeHob(p, rd);
  if (id === 2) return shadeWall(p, rd);
  if (id === 3) return shadeGrate(p, rd);
  if (id === 10 || id === 11 || id === 40 || id === 41) return shadeSteel(p, rd, id);
  if (id === 20 || id === 21 || id === 42) return shadeOil(p, rd, id);
  if (id === 22 || id === 23) return shadeCrown(p, rd, id);
  if (id === 34) return shadeCheese(p, rd);
  if (id >= 30 && id <= 33) return shadeSlice(p, rd, id);
  if (id === 50) return shadeSpill(p, rd);
  return null;
}

/** Ink: bold round the pans and their handles, firm round the slice, fine on the oil's parts, none in the wall. */
function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (lo === 0) return 1.6;
  if (lo === 1 && hi === 2) return 0.9;
  if (lo === 1 && hi === 50) return 0.7;
  if (hi === 3 || lo === 3) return 1.1;
  if (lo === 20 && hi === 21) return 0.5;
  if (lo === 20 && hi === 22) return 0;
  if (lo === 22 && hi === 23) return 0.6;
  if ((lo === 20 || lo === 21) && hi === 34) return 1.0;
  if (lo >= 30 && hi <= 33) return lo === 30 && hi === 32 ? 1.0 : lo === 30 && hi === 33 ? 0.9 : 1.1;
  if (lo >= 30 && lo <= 34 && hi <= 34) return 1.3;
  if (lo === 10 && hi === 11) return 1.2;
  if (lo === 40 && hi === 41) return 1.0;
  if (lo === 10 || lo === 11 || lo === 40 || lo === 41 || hi === 10 || hi === 11 || hi === 40 || hi === 41) return 2.0;
  return 1.2;
}

// ——— the flames, per pixel ———

/** One tongue of a flame: its foot (card units), its half width there, its height, how far its tip leans (card units)
 *  and sways, a seed. A flame is a few tongues overlapping into one sheet. */
interface Tongue {
  x: number;
  y: number;
  w: number;
  h: number;
  lean: number;
  sway: number;
  seed: number;
}
const BACK = CAM.proj([CR_X, CR_Y + CR_R * 0.55, OZ + 0.32]);
const FRONT = CAM.proj([CR_X, CR_Y - CR_R * 0.2, OZ + 0.05]);
const tg = (x: number, y: number, w: number, h: number, lean: number, sway: number, seed: number): Tongue => ({ x, y, w, h, lean, sway, seed });
/** The sheet off the crown: one big flame, its foot spread along the crown's back, a tall middle and lower shoulders. */
const SX = BACK[0] + 2;
const SY0 = BACK[1] + 8;
/** The sheet's tallest point stays inside the window. */
const HM = SY0 - 20;
const SHEET: Tongue[] = [
  tg(SX + 4, SY0, 74, HM, 14, 8, 1),
  tg(SX - 46, SY0 + 2, 54, HM * 0.74, -14, 7, 2),
  tg(SX + 52, SY0 + 2, 54, HM * 0.8, 22, 7, 3),
  tg(SX - 98, SY0 + 8, 36, HM * 0.46, -18, 5, 4),
  tg(SX + 100, SY0 + 8, 36, HM * 0.52, 20, 5, 5),
  // licks broken off the top, rising free
  tg(SX + 14, SY0 - HM * 0.93, 9, 20, 5, 2, 31),
  tg(SX - 48, SY0 - HM * 0.72, 7, 16, -3, 2, 32),
  tg(SX + 74, SY0 - HM * 0.76, 7, 15, 6, 2, 33),
];
const NBASE = CAM.proj([NC[0], NC[1], NOZ + 0.05]);
/** The next pan going up (the beat's): its whole oil caught, three tall tongues. */
const NBIG: Tongue[] = [
  tg(NBASE[0], NBASE[1] + 5, 27, 96, 10, 5, 14),
  tg(NBASE[0] - 21, NBASE[1] + 5, 18, 60, -6, 4, 15),
  tg(NBASE[0] + 22, NBASE[1] + 5, 19, 72, 14, 4, 16),
];
const NFLAME: Tongue[] = [
  tg(NBASE[0] - 10, NBASE[1] + 5, 15, 40, 6, 3, 11),
  tg(NBASE[0] - 30, NBASE[1] + 4, 10, 24, -4, 2, 12),
  tg(NBASE[0] + 14, NBASE[1] + 5, 12, 30, 8, 3, 13),
];
/** The tongue of fire along the spill: small flames stepping along it, leaning on towards the next pan. */
const TONGUE: Tongue[] = (() => {
  const out: Tongue[] = [];
  const N = 8;
  for (let i = 0; i < N; i++) {
    const s = 0.08 + (i / (N - 1)) * 0.84;
    const [x, y] = spillAt(s * SPILL_LEN);
    const [sx, sy] = CAM.proj([x, y, HOB_Z]);
    out.push(tg(sx, sy + 3, 13 + 4 * hash(i, 41), 18 + 20 * hash(i, 42) + 10 * (1 - s), 10, 4, 20 + i));
  }
  return out;
})();
function spillAt(s: number): [number, number] {
  let acc = 0;
  for (let i = 0; i < SPILL.length - 1; i++) {
    const [ax, ay] = SPILL[i];
    const [bx, by] = SPILL[i + 1];
    const L = Math.hypot(bx - ax, by - ay);
    if (acc + L >= s) {
      const t = (s - acc) / L;
      return [ax + (bx - ax) * t, ay + (by - ay) * t];
    }
    acc += L;
  }
  return SPILL[SPILL.length - 1];
}

/** The bands of a flame, outside in: each the tongue's shape shrunk towards its foot. */
const BAND_C: [RGB, RGB][] = [
  [hx('#c0300e'), hx('#e8521a')],
  [hx('#f27a18'), hx('#ffa42a')],
  [hx('#ffc23a'), hx('#ffe070')],
  [hx('#fff2b0'), hx('#fffdf0')],
];
/** How far inside a tongue shrunk by `s` a point is (card units; < 0 outside), and its height up it (0 … 1). */
function tongueIn(t: Tongue, x: number, y: number, s: number, nx: number): [number, number] {
  const v = (t.y - y) / (t.h * s);
  if (v > 1 || v < -0.2) return [-99, v];
  const vv = Math.max(0, v);
  const cx = t.x + (t.lean * vv * vv + t.sway * Math.sin(vv * 4.2 + t.seed) * vv) * s;
  let wv = t.w * s * (1 - vv) ** 0.72 * (1 + 0.55 * vv);
  // its foot rounded
  if (v < 0) wv *= Math.sqrt(Math.max(0, 1 - (v / 0.2) ** 2));
  return [wv - Math.abs(x + nx * (0.4 + vv) - cx), v];
}
/** Flames per pixel: nested bands (a dark red edge, orange, yellow, a white-hot core), inked thin at the edge, licking
 *  noise flowing up through them, the foot fading into what it burns off. */
function flamePx(list: Tongue[], footFade = 0.08, t = 0): (x: number, y: number, o: Float32Array) => void {
  let x0 = 1e9;
  let x1 = -1e9;
  let y0 = 1e9;
  let y1 = -1e9;
  for (const f of list) {
    x0 = Math.min(x0, f.x - f.w * 1.3 - Math.abs(f.lean) - f.sway);
    x1 = Math.max(x1, f.x + f.w * 1.3 + Math.abs(f.lean) + f.sway);
    y0 = Math.min(y0, f.y - f.h);
    y1 = Math.max(y1, f.y + f.h * 0.2);
  }
  let base = -1e9;
  let tall = 0;
  for (const f of list) {
    base = Math.max(base, f.y);
    tall = Math.max(tall, f.h);
  }
  const wref = list[0].w;
  const TH = [0, 0.15, 0.36, 0.6];
  return (x, y, o) => {
    if (x < x0 || x > x1 || y < y0 - 4 || y > y1 + 4) return;
    const nx = (fbm(x * (1.6 / wref) + 7, y * (1.1 / wref) + t * 2, 3) - 0.5) * wref * 0.7;
    // the union's depth inside (card units) and the height up the tongue that holds it
    let D = -99;
    let bv = 0;
    for (const f of list) {
      const [d, v] = tongueIn(f, x, y, 1, nx);
      if (d > D) {
        D = d;
        bv = v;
      }
    }
    if (D <= 0) {
      // the ink line just outside its edge, and the heat's glow round it
      if (D > -1.0) put(o, hx('#6a1606'), 0.8 * smooth(-1.0, -0.4, D) * smooth(-0.15, 0.02, bv));
      else if (D > -14) put(o, [255, 120, 30], 0.32 * Math.exp((D + 1.0) / 4) * smooth(-0.1, 0.1, bv));
      return;
    }
    // heat: how deep inside, against how wide the sheet is at this height; one hot core low in its middle
    const hv = sat((base - y) / tall);
    const heat = (D / (wref * (1.1 - 0.8 * hv))) * (1 - 0.3 * hv) + 0.04 * (fbm(x * 0.07, y * 0.03 + 5 + t, 2) - 0.5);
    let band = 0;
    for (let b = 1; b < TH.length; b++) if (heat > TH[b]) band = b;
    const [lo, hi] = BAND_C[band];
    let c = lerp3(hi, lo, smooth(0.0, 0.9, hv));
    // streaks licking up inside each band
    c = mul3(c, 0.92 + 0.16 * fbm(x * 0.08, y * 0.025 + 3 + t, 2));
    // a soft step between the bands
    if (band > 0) {
      const e = smooth(TH[band], TH[band] + 0.05, heat);
      const [plo, phi] = BAND_C[band - 1];
      c = lerp3(lerp3(phi, plo, smooth(0, 0.9, hv)), c, 0.3 + 0.7 * e);
    }
    // the ink at the outer edge, inside
    c = lerp3(c, hx('#6a1606'), 0.75 * smooth(0.6, 0, D));
    put(o, c, smooth(-0.15, footFade, bv) * (band === 0 ? 0.95 : 1));
  };
}
const boxOfT = (list: Tongue[], pad = 4): { x: number; y: number; w: number; h: number } => {
  let x0 = 1e9;
  let x1 = -1e9;
  let y0 = 1e9;
  let y1 = -1e9;
  for (const f of list) {
    x0 = Math.min(x0, f.x - f.w * 1.3 - Math.max(0, -f.lean) - f.sway);
    x1 = Math.max(x1, f.x + f.w * 1.3 + Math.max(0, f.lean) + f.sway);
    y0 = Math.min(y0, f.y - f.h);
    y1 = Math.max(y1, f.y + f.h * 0.2);
  }
  return { x: Math.floor(x0 - pad), y: Math.floor(y0 - pad), w: Math.ceil(x1 - x0 + 2 * pad), h: Math.ceil(y1 - y0 + 2 * pad) };
};

/** Embers rising off the sheet. */
function embers(ctx: Ctx, n: number, x0: number, y0: number, w: number, h: number, k: number, a: number, seed: number): void {
  for (let i = 0; i < n; i++) {
    const r1 = hash(i + seed, 3);
    const r2 = hash(i + seed, 7);
    const r3 = hash(i + seed, 11);
    const x = x0 + (r1 - 0.5) * w + Math.sin(r2 * 9 + k * 3) * 8;
    const y = y0 - r2 * h - k * 20;
    const s = 1 + r3 * 1.6;
    glowFast(ctx, x, y, s * 3.2, '#ff8a20', 0.5 * a);
    ctx.fillStyle = rgba(r3 > 0.5 ? '#fff0b0' : '#ffb040', a);
    ctx.beginPath();
    ctx.arc(x, y, s * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ——— the layers ———

const L = keyLight({ x: SX, y: SY0 - 80, col: '#ff9a30', reach: 380, dark: '#0c0810', fill: '#2a3258', hot: '#fff8e0' });

const SHEET_BOX = boxOfT(SHEET);
const NF_BOX = boxOfT(NFLAME, 10);
const TONGUE_BOX = boxOfT(TONGUE);

function glowsUnder(ctx: Ctx): void {
  // the fire's light in the air round it, and pooled on the wall behind
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, SX, SY0 - 120, 240, '#ff6a10', 0.26);
  glowFast(ctx, SX, SY0 - 110, 120, '#ff9a30', 0.16);
  glowFast(ctx, NBASE[0], NBASE[1] - 30, 110, '#ff7a20', 0.28);
  ctx.restore();
}

export const GREASEFIRE_CARD: CardSceneSpec = {
  id: 'greasefire',
  frame: 'window',
  motion: 'idle',
  focus: { x: 296, y: 150, r: 125 },
  budget: RARE_BUDGET,
  layers: [
    {
      id: 'kitchen',
      draw: (ctx) => {
        traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 40);
        glowsUnder(ctx);
      },
    },
    { id: 'tongue', motion: 'sprite', box: TONGUE_BOX, draw: (ctx) => pixels(ctx, TONGUE_BOX, flamePx(TONGUE, 0.18), 2) },
    {
      id: 'next',
      motion: 'sprite',
      box: NF_BOX,
      draw: (ctx) => {
        pixels(ctx, NF_BOX, flamePx(NFLAME, 0.12), 2);
        embers(ctx, 6, NBASE[0], NBASE[1] - 40, 50, 60, 0, 0.8, 40);
      },
    },
    {
      id: 'sheet',
      motion: 'sprite',
      box: SHEET_BOX,
      draw: (ctx) => {
        pixels(ctx, SHEET_BOX, flamePx(SHEET, 0.1), 2);
        embers(ctx, 16, SX, SY0 - 120, 220, 110, 0, 0.9, 1);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.06, cool: 0.14, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.36, 0.5),
};

/** A small flame for the beat's run along the spill (painted once). */
let RUN: HTMLCanvasElement | OffscreenCanvas | null = null;
function runFlame(): HTMLCanvasElement | OffscreenCanvas {
  if (RUN) return RUN;
  const f = [tg(24, 58, 13, 50, 5, 3, 33)];
  const [cv, cx] = makeCanvas(48, 62);
  pixels(cx, { x: 0, y: 0, w: 48, h: 62 }, flamePx(f, 0.15), 2);
  RUN = cv;
  return cv;
}

/** The next pan's big flame (the beat's), painted once. */
const NB_BOX = boxOfT(NBIG, 8);
let BIG: HTMLCanvasElement | OffscreenCanvas | null = null;
function bigFlame(): HTMLCanvasElement | OffscreenCanvas {
  if (BIG) return BIG;
  const [cv, cx] = makeCanvas(NB_BOX.w, NB_BOX.h);
  cx.translate(-NB_BOX.x, -NB_BOX.y);
  pixels(cx, NB_BOX, flamePx(NBIG, 0.12), 2);
  BIG = cv;
  return cv;
}

registerCardScene(
  GREASEFIRE_CARD,
  rareLive({
    loop: 5.5,
    at: 2.0,
    dur: 2.4,
    sprites: { sheet: 1, next: 1, tongue: 1 },
    setup(k) {
      const sh = k.sprite('sheet');
      const nx = k.sprite('next');
      const tg = k.sprite('tongue');
      sh.pivot = [SX, SY0];
      nx.pivot = [NBASE[0], NBASE[1]];
      tg.pivot = [TONGUE_BOX.x + TONGUE_BOX.w / 2, TONGUE_BOX.y + TONGUE_BOX.h];
      return {
        prepare: function* () {
          runFlame();
          yield;
          bigFlame();
          yield;
        },
        beat(u) {
          // the crown gathers (a dip), then flares: the sheet surges up and settles
          const dip = bump(sat(u / 0.1), 0.6);
          const a = bump(sat((u - 0.06) / 0.94), 0.12) * 0.9 + 0.15 * bump(sat((u - 0.25) / 0.5), 0.3);
          sh.scaleY = 1 - 0.07 * dip + 0.13 * a;
          sh.scaleX = 1 + 0.02 * dip + 0.06 * a;
          // the fire runs along the spill: the tongue stands up as it passes
          const r = bump(sat((u - 0.15) / 0.55), 0.5);
          tg.scaleY = 1 + 0.45 * r;
          // the next pan's little flames swell as it goes up
          const n = bump(sat((u - 0.42) / 0.58), 0.2);
          nx.scaleY = 1 + 0.6 * n;
          nx.scaleX = 1 + 0.25 * n;
        },
        draw(ctx, u) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          // the flare's light
          const a = bump(sat((u - 0.06) / 0.94), 0.12);
          glowFast(ctx, SX, SY0 - 100, 200 + 60 * a, '#ff7a20', 0.4 * a);
          glowFast(ctx, FRONT[0], FRONT[1] - 10, 110, '#ffd080', 0.32 * a);
          // the run's head along the spill: a hot bright head and its glow
          const s = sat((u - 0.15) / 0.4);
          const on = rise(s, 0.12) * rise(1 - s, 0.12) * (u < 0.56 ? 1 : 0);
          if (on > 0.01) {
            const [wx, wy] = spillAt((0.05 + 0.9 * s) * SPILL_LEN);
            const [x, y] = CAM.proj([wx, wy, HOB_Z]);
            glowFast(ctx, x, y - 14, 70, '#ff8a20', 0.6 * on);
            glowFast(ctx, x, y - 10, 26, '#fff0b0', 0.6 * on);
          }
          // the next pan's whump
          const n = bump(sat((u - 0.42) / 0.58), 0.2);
          glowFast(ctx, NBASE[0], NBASE[1] - 50, 130, '#ff7a20', 0.5 * n);
          ctx.restore();
          if (on > 0.01) {
            const [wx, wy] = spillAt((0.05 + 0.9 * s) * SPILL_LEN);
            const [x, y] = CAM.proj([wx, wy, HOB_Z]);
            ctx.globalAlpha = on;
            ctx.drawImage(runFlame() as CanvasImageSource, x - 24, y - 62 + 6, 48, 62);
            ctx.globalAlpha = 1;
          }
          if (n > 0.01) {
            // the next pan's whole oil goes up: its big flame grows out of the little ones
            const big = bigFlame();
            const g = 0.55 + 0.45 * n;
            ctx.globalAlpha = Math.min(1, n * 1.6);
            ctx.drawImage(big as CanvasImageSource, NBASE[0] + (NB_BOX.x - NBASE[0]) * g, NBASE[1] + (NB_BOX.y - NBASE[1]) * g, NB_BOX.w * g, NB_BOX.h * g);
            ctx.globalAlpha = 1;
          }
          // oil spat up off the crown as it flares
          const sp = sat((u - 0.06) / 0.5);
          if (sp > 0 && sp < 1) {
            const al = rise(sp, 0.1) * (1 - sp);
            for (let i = 0; i < 12; i++) {
              const ang = -Math.PI * (0.1 + 0.8 * hash(i, 81));
              const v = 90 + 90 * hash(i, 82);
              const x = FRONT[0] + Math.cos(ang) * v * sp * 1.4;
              const y = FRONT[1] - 6 + Math.sin(ang) * v * sp + 260 * sp * sp;
              const r = 1.6 + 2 * hash(i, 83);
              ctx.fillStyle = rgba(INK, al);
              ctx.beginPath();
              ctx.arc(x, y, r + 0.9, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = rgba('#ffc040', al);
              ctx.beginPath();
              ctx.arc(x, y, r, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = rgba('#fffbe0', al);
              ctx.beginPath();
              ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          // sparks thrown up by the flare
          const e = sat((u - 0.05) / 0.7);
          if (e > 0 && e < 1) embers(ctx, 12, SX, SY0 - 140, 200, 30, e * 4, rise(e, 0.15) * (1 - e), 90);
        },
      };
    },
  }),
);
