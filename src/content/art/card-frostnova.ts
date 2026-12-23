// Frost Nova's card (Rare: a still and one idle beat; the re-pitch gate's FN4, the frozen splash, Rare re-pitch run 5,
// 2026-12-22). "Every 9 s: freeze feet near the peel" is told by the splash round a peel freezing solid: a pizza peel
// has been slapped flat into a puddle on a flagged yard at a winter dawn, and the splash it threw up has frozen in the
// air into a crown of clear ice spikes round its blade, droplets hanging over their tips, while a ring of frost races
// out over the wet flags. No foot.
//
// Lit by one key: the low pink-white dawn sun, behind the crown and a little to the left. It shines through the ice, so
// every spike has a bright rim and a coloured core (the dawn sky bent through it), and it throws the spikes' long, cold,
// pale shadows across the frost towards us. The sky's violet is the fill. No glow on the ice of its own.
//
// Far to near: the dawn sky, the sun, a far hedge line and a barn's roof in haze, the yard's low stone wall (per pixel);
// the yard's flags (wet and dark, the sky in them, the sun's glitter), the frost ring (a bright ferned line, the ground
// inside it white with rime), the frozen puddle round the blade, the peel (a beech blade with a straight front edge, its
// ash handle out to the lower right) and the ice crown with its droplets, all traced pixel by pixel with march.ts and
// inked. The beat (top): a cold flash at the blade, the ring races out again, glints run up the spikes, then it settles.
// Under it, all loop (the ambient: loops never pause), snow drifts down through the dawn, lit pink-white by the sun
// behind, and points of the rime wink in the sun (snowAmbient).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowFast } from '../../art/scene/kit';
import { type Sample, type V3, addV, camera, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth, vnoise } from '../../art/scene/pixels';
import { RARE_BUDGET, type RareAmbient, bump, rareLive, rise } from '../../art/scene/rare';
import { type Ctx, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#160f24';
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const smin = (a: number, b: number, k: number): number => {
  const h = sat(0.5 + (0.5 * (b - a)) / k);
  return b + (a - b) * h - k * h * (1 - h);
};

// ——— the camera (world: z up, y away from us; the blade's middle on the ground at the origin) ———

const CAM = camera({ cx: 280, cy: 218, k: 880, pitch: 0.24, dist: 8 });
const EYE = CAM.eye;

/** The dawn sun: behind the crown, a little left, low. Its colour, the sky's fill. */
const SUN: V3 = norm([-0.42, 1, 0.32]);
const SUN_C: RGB = [1.6, 1.26, 1.12];
const SKY_C: RGB = [0.36, 0.38, 0.6];
/** Where the sun is painted (card units) and its radius. */
const SUN_S = { x: 100, y: 104, r: 13 };

// ——— the peel ———

/** The handle's direction on the ground (out to the lower right, towards us), and across it. */
const HD: [number, number] = (() => {
  const l = len2(0.62, -1);
  return [0.62 / l, -1 / l];
})();
const HP: [number, number] = [-HD[1], HD[0]];
/** The blade in its own frame: u along the handle (its front edge at U0, straight), v across. */
const U0 = -0.86;
const U1 = 0.74;
const VB = 0.76;
const BLADE_T = 0.055;
const HANDLE_R = 0.062;
const HANDLE_U = [0.92, 5.2];

const toLocal = (x: number, y: number): [number, number] => [x * HD[0] + y * HD[1], x * HP[0] + y * HP[1]];
const fromLocal = (u: number, v: number): [number, number] => [u * HD[0] + v * HP[0], u * HD[1] + v * HP[1]];

/** The blade's outline (2D, its own u, v): a square with a straight front edge, its back corners rounded and its
 *  shoulders narrowing into the neck. */
function bladeOutline(u: number, v: number): number {
  // the square, its back corners rounded
  const cu = (U0 + U1) / 2;
  const hu = (U1 - U0) / 2;
  const rc = 0.26;
  const qx = Math.abs(u - cu) - hu + rc;
  const qy = Math.abs(v) - VB + rc;
  let d = Math.min(Math.max(qx, qy), 0) + len2(Math.max(qx, 0), Math.max(qy, 0)) - rc;
  // the front edge square (its corners only a little eased)
  if (u < cu) {
    const fq = Math.max(U0 - u, Math.abs(v) - VB);
    d = Math.max(fq, Math.min(d, fq + 0.03));
    if (Math.abs(v) > VB - 0.04 && u < U0 + 0.04) d = Math.max(fq, len2(U0 + 0.04 - u, Math.abs(v) - VB + 0.04) - 0.04);
  }
  // the shoulders and the neck: a taper from the back edge into the handle
  const t = sat((u - (U1 - 0.1)) / 0.32);
  const neck = Math.max(Math.abs(v) - (0.42 * (1 - t) + 0.07 * t) - 0.0, u - (U1 + 0.24), U1 - 0.1 - u);
  return Math.min(d, neck);
}

/** The blade's thickness at u: full over most of it, bevelled thin to its front edge. */
const bladeTh = (u: number): number => BLADE_T * (0.32 + 0.68 * smooth(U0, U0 + 0.3, u));

function bladeD(p: V3): number {
  const [u, v] = toLocal(p[0], p[1]);
  if (u < U0 - 0.3 || u > U1 + 0.6 || Math.abs(v) > VB + 0.3) return Math.max(U0 - 0.25 - u, u - U1 - 0.55, Math.abs(v) - VB - 0.25, 0.05);
  const d2 = bladeOutline(u, v);
  const th = bladeTh(u);
  const dz = Math.abs(p[2] - th / 2) - th / 2;
  const wx = Math.max(d2, 0);
  const wy = Math.max(dz, 0);
  return Math.min(Math.max(d2, dz), 0) + len2(wx, wy) - 0.004;
}

function handleD(p: V3): number {
  const [u, v] = toLocal(p[0], p[1]);
  const uc = Math.min(HANDLE_U[1], Math.max(HANDLE_U[0], u));
  // its end swells a little where it meets the neck (a turned collar)
  const r = HANDLE_R * (1 + 0.35 * smooth(HANDLE_U[0] + 0.2, HANDLE_U[0], u));
  return Math.sqrt((u - uc) ** 2 + v * v + (p[2] - HANDLE_R) ** 2) - r;
}

// ——— the ice crown ———

interface Spike {
  /** base, middle, tip (world), their radii, its index, its height */
  b: V3;
  m: V3;
  t: V3;
  rb: number;
  rm: number;
  i: number;
  h: number;
  /** a bounding sphere */
  c: V3;
  br: number;
  /** a crack's plane through it (its normal) */
  cn: V3;
}
const rnd = (i: number, k: number): number => hash(i * 7 + 13, k * 31 + 5);

/** The crown's footing in the blade's frame: a rounded square just outside the blade (its local radius at angle a). */
const CROWN_R = 1.0;
const sqR = (a: number): number => CROWN_R / Math.pow(Math.abs(Math.cos(a)) ** 4 + Math.abs(Math.sin(a)) ** 4, 0.25);
/** The handle leaves the crown through a gap at a = 0 (its own direction). */
const GAP = 0.3;

const SPIKES: Spike[] = (() => {
  const out: Spike[] = [];
  const N = 34;
  for (let i = 0; i < N; i++) {
    const a = -Math.PI + ((i + 0.5 + (rnd(i, 1) - 0.5) * 0.95) / N) * Math.PI * 2;
    if (Math.abs(a) < GAP) continue;
    const r = sqR(a) + 0.02;
    const lu = Math.cos(a) * r;
    const lv = Math.sin(a) * r;
    const [x, y] = fromLocal(lu, lv);
    // outward: the rounded square's normal
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const on = fromLocal(Math.sign(ca) * Math.abs(ca) ** 3, Math.sign(sa) * Math.abs(sa) ** 3);
    const ol = len2(on[0], on[1]);
    const ox = on[0] / ol;
    const oy = on[1] / ol;
    // tallest at the back (far from us) so the crown stands against the sky; low at the front so the blade shows
    const back = sat((y + 1.15) / 2.3);
    const hmax = 0.3 + 1.18 * back ** 1.25;
    const tall = rnd(i, 2);
    const h = hmax * (0.32 + 0.68 * (i % 3 === 0 ? 0.92 + 0.08 * tall : tall));
    const lean = 0.26 + 0.4 * rnd(i, 3) ** 1.5 + 0.14 * (1 - back) + (i % 5 === 2 ? 0.28 : 0);
    const twist = (rnd(i, 4) - 0.5) * 0.6;
    const tx = ox * Math.cos(twist) - oy * Math.sin(twist);
    const ty = ox * Math.sin(twist) + oy * Math.cos(twist);
    const b: V3 = [x, y, 0.02];
    // a splash's finger flares outwards as it rises: the middle leans less, the tip more
    const m: V3 = [x + tx * h * Math.sin(lean * 0.55) * 0.55, y + ty * h * Math.sin(lean * 0.55) * 0.55, h * 0.55];
    const t: V3 = [x + tx * h * Math.sin(lean) * 1.05, y + ty * h * Math.sin(lean) * 1.05, h * Math.cos(lean * 0.6)];
    const rb = (0.05 + 0.08 * rnd(i, 5) ** 1.5) * (0.7 + 0.45 * Math.sqrt(h));
    const rm = rb * (0.5 + 0.1 * rnd(i, 6));
    const c: V3 = [(b[0] + t[0]) / 2, (b[1] + t[1]) / 2, (b[2] + t[2]) / 2];
    const br = Math.hypot(t[0] - c[0], t[1] - c[1], t[2] - c[2]) + rb + 0.02;
    const ca2 = rnd(i, 7) * Math.PI;
    out.push({ b, m, t, rb, rm, i: out.length, h, c, br, cn: norm([Math.cos(ca2), Math.sin(ca2), 0.4 * (rnd(i, 8) - 0.5)]) });
  }
  return out;
})();

/** Droplets: thrown off the taller fingers' tips and frozen where they hung, apart from them (no balls on the tips). */
interface Drop {
  c: V3;
  r: number;
  /** its long axis (along its flight) */
  ax: V3;
}
const DROPS: Drop[] = (() => {
  const out: Drop[] = [];
  const tall = SPIKES.filter((s) => s.h > 0.5);
  tall.forEach((s, j) => {
    if (rnd(j, 20) > 0.7) return;
    const dir = norm([s.t[0] - s.m[0], s.t[1] - s.m[1], s.t[2] - s.m[2]]);
    const k = 0.13 + 0.22 * rnd(j, 21);
    const r = 0.022 + 0.022 * rnd(j, 22);
    out.push({ c: [s.t[0] + dir[0] * (k + r), s.t[1] + dir[1] * (k + r), s.t[2] + dir[2] * (k + r) + 0.02], r, ax: dir });
    if (rnd(j, 23) > 0.55) {
      const k2 = k + 0.14 + 0.15 * rnd(j, 24);
      const r2 = r * 0.6;
      out.push({ c: [s.t[0] + dir[0] * k2 + 0.05 * (rnd(j, 25) - 0.5), s.t[1] + dir[1] * k2, s.t[2] + dir[2] * k2 + 0.06], r: r2, ax: dir });
    }
  });
  return out;
})();

/** A cone with round ends (iq's): from a (radius r1) to b (radius r2). */
function roundCone(p: V3, a: V3, b: V3, r1: number, r2: number): number {
  const bax = b[0] - a[0];
  const bay = b[1] - a[1];
  const baz = b[2] - a[2];
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const pax = p[0] - a[0];
  const pay = p[1] - a[1];
  const paz = p[2] - a[2];
  const y = pax * bax + pay * bay + paz * baz;
  const z = y - l2;
  const xx = pax * l2 - bax * y;
  const xy = pay * l2 - bay * y;
  const xz = paz * l2 - baz * y;
  const x2 = xx * xx + xy * xy + xz * xz;
  const y2 = y * y * l2;
  const z2 = z * z * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}

function spikeD(p: V3, s: Spike): number {
  const dc = Math.hypot(p[0] - s.c[0], p[1] - s.c[1], p[2] - s.c[2]) - s.br;
  if (dc > 0.06) return dc;
  const a = roundCone(p, s.b, s.m, s.rb, s.rm);
  const b = roundCone(p, s.m, s.t, s.rm, 0.006);
  return smin(a, b, 0.04);
}

/** The crown's root: a low torn sheet of ice round the blade that the fingers rise out of. */
function sheetD(p: V3): number {
  if (p[2] > 0.5) return p[2] - 0.45;
  const [u, v] = toLocal(p[0], p[1]);
  const a = Math.atan2(v, u);
  const rr = Math.pow(Math.abs(u) ** 4 + Math.abs(v) ** 4, 0.25);
  const R0 = sqR(0) * 0.0 + CROWN_R;
  // leaning outwards as it rises
  const d = Math.abs(rr - R0 - 0.02 - p[2] * 0.4) * 0.8 - 0.03;
  const top = 0.1 + 0.07 * Math.sin(a * 11 + 1) + 0.05 * Math.sin(a * 23) + 0.04 * vnoise(a * 8, 3);
  let out = Math.max(d, p[2] - top, -p[2]);
  // the gap the handle runs out through
  out = Math.max(out, GAP * 0.8 - Math.abs(a));
  return out;
}

function dropD(p: V3, d: Drop): number {
  const qx = p[0] - d.c[0];
  const qy = p[1] - d.c[1];
  const qz = p[2] - d.c[2];
  const along = qx * d.ax[0] + qy * d.ax[1] + qz * d.ax[2];
  const ox = qx - d.ax[0] * along;
  const oy = qy - d.ax[1] * along;
  const oz = qz - d.ax[2] * along;
  // a bead drawn out a little along its flight (a teardrop's tail behind it)
  const tail = along < 0 ? 1.7 : 1.15;
  return (Math.sqrt(ox * ox + oy * oy + oz * oz + (along / tail) ** 2) - d.r) * 0.85;
}

/** The crown's bound: a cylinder round the blade. */
const CROWN_BOUND = 2.3;
/** Which part the last distance found: 1 the blade, 2 the handle, 3 the sheet, 4 + i a spike, 60 a drop. */
let PART = 0;
/** What it may see: 0 all, 1 the peel only, 2 the ice only. */
function sceneD(p: V3, see = 0): number {
  let best = 1e9;
  PART = 0;
  if (see !== 2) {
    const h = handleD(p);
    if (h < best) {
      best = h;
      PART = 2;
    }
    const bl = bladeD(p);
    if (bl < best) {
      best = bl;
      PART = 1;
    }
  }
  if (see !== 1) {
    const rb = len2(p[0], p[1]) - CROWN_BOUND;
    if (rb > 0.2 || p[2] > 2.0) return Math.min(best, Math.max(rb, p[2] - 1.95));
    const sh = sheetD(p);
    let ice = sh;
    let ip = 3;
    let bestSpike = 1e9;
    let si = -1;
    for (const s of SPIKES) {
      const d = spikeD(p, s);
      if (d < bestSpike) {
        bestSpike = d;
        si = s.i;
      }
    }
    if (si >= 0) {
      const m = smin(ice, bestSpike, 0.07);
      if (bestSpike < ice) ip = 4 + si;
      ice = m;
    }
    for (const d of DROPS) {
      const dd = dropD(p, d);
      if (dd < ice) {
        ice = dd;
        ip = 60;
      }
    }
    if (ice < best) {
      best = ice;
      PART = ip;
    }
  }
  return best;
}
const allD = (p: V3): number => sceneD(p, 0);
const iceD = (p: V3): number => sceneD(p, 2);
const peelD = (p: V3): number => sceneD(p, 1);

// ——— the backdrop: sky, sun, the far hedge and barn, the yard's wall (per pixel; also what the ice and the wet
// flags show bent or mirrored) ———

/** The wall's top and its foot on the card. */
const WALL_Y = 3.5;
function wallTop(x: number): number {
  // a dry-stone wall: a ragged line of coping stones
  const st = Math.floor(x / 13);
  const f = x / 13 - st;
  return 132 + 3.5 * hash(st, 3) - 2.6 * Math.sin(f * Math.PI) + 0.8 * Math.sin(x * 0.9);
}
function skyAt(x: number, y: number): RGB {
  const yy = Math.max(-200, y);
  // violet high, mauve, a band of rose, peach-gold low by the sun
  let c: RGB;
  if (yy < 30) c = lerp3(hx('#1e1c4c'), hx('#3a3070'), sat((yy + 200) / 230));
  else if (yy < 75) c = lerp3(hx('#3a3070'), hx('#8a5688'), (yy - 30) / 45);
  else if (yy < 106) c = lerp3(hx('#8a5688'), hx('#e8828a'), (yy - 75) / 31);
  else c = lerp3(hx('#e8828a'), hx('#ffbe94'), sat((yy - 106) / 22));
  // the sun's glow: warm and wide along the horizon, a hot white heart
  const dx = x - SUN_S.x;
  const dy = yy - SUN_S.y;
  const d = len2(dx * 0.6, dy);
  c = add3(c, [255, 150, 120], 0.5 * Math.exp(-d / 130));
  c = add3(c, [255, 190, 150], 0.75 * Math.exp(-d / 45));
  c = add3(c, [255, 240, 225], 1.3 * Math.exp(-len2(dx, dy) / 16));
  // long thin clouds, lit rose underneath, violet on top
  const band = (cy: number, th: number, x0: number, x1: number, seed: number): void => {
    const w = sat((x - x0) / 40) * sat((x1 - x) / 40);
    if (w <= 0) return;
    const off = 3 * (fbm(x * 0.012 + seed, seed, 3) - 0.5) * 2;
    const t = (yy - cy - off) / th;
    if (Math.abs(t) > 1.6) return;
    const body = smooth(1.2, 0.2, Math.abs(t)) * w * (0.55 + 0.45 * fbm(x * 0.03 + seed, yy * 0.2, 3));
    const lit = smooth(-0.4, 0.9, t);
    const cc = lerp3(hx('#5a4a7a'), hx('#ffb0a0'), lit * (0.5 + 0.5 * Math.exp(-Math.abs(x - SUN_S.x) / 180)));
    c = lerp3(c, cc, body * 0.85);
  };
  band(46, 3.2, 20, 250, 1);
  band(62, 2.4, 300, 548, 2);
  band(78, 2.2, -10, 180, 3);
  band(90, 1.6, 360, 520, 4);
  // the sun's disc, a hot white-pink, its edge soft
  const sd = len2(dx, dy);
  c = lerp3(c, [255, 248, 238], smooth(SUN_S.r + 1, SUN_S.r - 1.2, sd));
  return c;
}
function farAt(x: number, y: number): RGB | null {
  // the far land in haze: a long hedge line, rounded thorn crowns along it, a barn's roof at the left
  let top = 124 + 2.2 * (fbm(x * 0.04, 2, 3) - 0.5) * 2;
  for (const [tx, tr] of [
    [70, 15],
    [176, 9],
    [402, 13],
    [486, 18],
  ] as const) {
    const dx = (x - tx) / tr;
    if (Math.abs(dx) < 1) top = Math.min(top, 124 - tr * 0.9 * Math.sqrt(1 - dx * dx) * (0.9 + 0.1 * fbm(x * 0.2, 5, 2)));
  }
  // the barn: a long roof, its gable end square
  if (x > 92 && x < 168) top = Math.min(top, 108 + 0.08 * (x - 92) + (x > 160 ? (x - 160) * 2.4 : 0));
  if (y < top) return null;
  const haze = sat((y - top) / 16);
  // backlit: a soft violet, the edge facing the sun warmed
  let c = lerp3(hx('#8a6690'), hx('#5a4672'), haze);
  c = add3(c, [255, 170, 150], 0.3 * Math.exp(-Math.abs(x - SUN_S.x) / 110) * smooth(3, 0, y - top));
  return c;
}
function wallAt(x: number, y: number): RGB | null {
  const top = wallTop(x);
  if (y < top) return null;
  // stones: rough courses, near black-violet in the wall's shade, their tops caught pink by the sun
  const row = Math.floor((y - top) / 6);
  const sx = Math.floor((x + row * 7) / (11 + 4 * hash(row, 9)));
  const sh = hash(sx, row);
  let c = lerp3(hx('#2c2236'), hx('#3e3248'), sh);
  const jy = ((y - top) % 6) / 6;
  if (jy < 0.16) c = mul3(c, 0.55);
  c = mul3(c, 0.85 + 0.25 * fbm(x * 0.3, y * 0.3, 2));
  // the coping's top edge rimmed by the sun behind it
  const rim = smooth(2.2, 0, y - top);
  c = add3(c, [255, 176, 150], rim * (0.55 + 0.45 * Math.exp(-Math.abs(x - SUN_S.x) / 120)));
  return c;
}
/** The backdrop at a point of the card (rows above the top are more sky). */
function backdrop(x: number, y: number): RGB {
  if (y > 118) {
    const w = wallAt(x, y);
    if (w) return w;
  }
  if (y > 90) {
    const f = farAt(x, y);
    if (f) return f;
  }
  return skyAt(x, y);
}
/** What a ray leaving the scene sees: the backdrop where its direction lands on the card. */
function backdropDir(d: V3): RGB {
  const far: V3 = [EYE[0] + d[0] * 400, EYE[1] + d[1] * 400, EYE[2] + d[2] * 400];
  // rays below the horizon behind the wall: the wall
  if (d[1] <= 0.02) return skyAt(280, -200);
  const [x, y] = CAM.proj(far);
  return backdrop(Math.max(0, Math.min(W, x)), y);
}

// ——— light ———

/** A soft shadow from p towards the sun through `sdf` (1 lit … 0 in its shade). */
function softShadow(sdf: (p: V3) => number, p: V3, tMax: number): number {
  let res = 1;
  let t = 0.03;
  for (let i = 0; i < 56 && t < tMax; i++) {
    const h = sdf([p[0] + SUN[0] * t, p[1] + SUN[1] * t, p[2] + SUN[2] * t]);
    if (h < 0.0008) return 0;
    res = Math.min(res, (14 * h) / t);
    t += Math.max(0.012, h * 0.85);
  }
  return smooth(0, 1, res);
}
/** The sun's light reaching p: the peel blocks it, the clear ice lets most of it through (its shade pale and cold). */
function sunAt(p: V3): number {
  // only rays passing near the crown or the handle can be shaded
  const s2 = len2(SUN[0], SUN[1]);
  const dx = SUN[0] / s2;
  const dy = SUN[1] / s2;
  const along = -(p[0] * dx + p[1] * dy);
  const across = Math.abs(p[0] * dy - p[1] * dx);
  let sh = 1;
  if (across < CROWN_BOUND + 0.2 && along < CROWN_BOUND + 0.4) {
    const ice = softShadow(iceD, p, 7);
    sh *= 0.4 + 0.6 * ice;
  }
  const [u, v] = toLocal(p[0], p[1]);
  if ((Math.abs(v) < 0.5 && u > 0.6 && u < HANDLE_U[1] + 0.5) || (across < 1.3 && along < 1.6)) sh *= softShadow(peelD, p, 3);
  return sh;
}

function light(n: V3, rd: V3, sh: number, alb: RGB, crisp = 0.08, rimK = 1): RGB {
  const l = dot(n, SUN);
  const key = sat((l + 0.02) / crisp) * (0.3 + 0.7 * Math.max(0, l)) * sh;
  const sky = 0.32 + 0.3 * Math.max(0, n[2]);
  const nv = Math.max(0, -dot(n, rd));
  const rim = rimK * (1 - nv) ** 2.5 * Math.max(0, l + 0.15) * sh * 1.3;
  const out: RGB = [0, 0, 0];
  for (let k = 0; k < 3; k++) out[k] = 255 * (alb[k] * (SUN_C[k] * key + SKY_C[k] * sky) + SUN_C[k] * rim * (0.45 + 0.55 * alb[k]));
  return out;
}

// ——— the ground: the wet flags, the frost ring and the frozen puddle ———

/** The frost ring's radius (world) at an angle, a little ragged. */
const RING_R = 1.95;
const ringR = (a: number): number => RING_R + 0.06 * Math.sin(a * 5 + 1) + 0.04 * Math.sin(a * 13) + 0.05 * (vnoise(a * 4 + 10, 1) - 0.5);

/** Flags: irregular rectangles in courses (world units), and how near a joint p is (0 on it). */
function flag(x: number, y: number): { id: number; j: number; tone: number } {
  const ch = 0.62;
  const row = Math.floor(y / ch);
  const fy = y - row * ch;
  const lw = 0.7 + 0.45 * hash(row, 3);
  const xo = x + hash(row, 5) * 3;
  const col = Math.floor(xo / lw);
  const fx = xo - col * lw;
  const j = Math.min(fy, ch - fy, fx, lw - fx);
  const id = col * 131 + row * 17;
  return { id, j, tone: hash(col, row) };
}

/** A fern of frost: feathers along radial stems, as a value 0…1 (world point, the stems' spacing and reach). */
function fern(along: number, across: number, cell: number, reach: number, seed: number): number {
  const k = Math.floor(across / cell);
  const tc = (k + 0.5) * cell + (hash(k, seed) - 0.5) * cell * 0.4;
  const len = reach * (0.45 + 0.55 * hash(k, seed + 1));
  if (along < 0 || along > len) return 0;
  const dt = Math.abs(across - tc);
  const fade = 1 - along / len;
  const stem = smooth(0.012, 0.004, dt);
  // barbs off it at 50°: lines where (along - dt·1.2) falls on a rhythm, shorter towards its tip
  const w = Math.min(cell * 0.3, 0.055) * fade;
  const q = along - dt * 1.3 + hash(k, seed + 2) * 0.045;
  const barb = dt < w ? smooth(0.3, 0.0, Math.abs((((q / 0.045) % 1) + 1) % 1 - 0.5) * 2 - 0.4) * smooth(w, w * 0.5, dt) : 0;
  return sat(Math.max(stem, barb * 0.85)) * (0.4 + 0.6 * fade);
}

/** The handle's contact on the ground beside it (1 clear … dark under it). */
const handleAo = (u: number, v: number): number => (u > HANDLE_U[0] - 0.1 ? 0.35 + 0.65 * smooth(HANDLE_R * 0.6, HANDLE_R * 3.2, Math.abs(v)) : 1);

function shadeGround(p: V3, rd: V3): Sample {
  const [x, y] = [p[0], p[1]];
  const r = len2(x, y);
  const a = Math.atan2(y, x);
  const R = ringR(a);
  const [u, v] = toLocal(x, y);
  const rr = Math.pow(Math.abs(u) ** 4 + Math.abs(v) ** 4, 0.25);
  const f = flag(x + 7, y + 7);
  const sh = sunAt(p) * handleAo(u, v);
  // the stone's own bumps: a normal for the glitter
  const bx = fbm(x * 9, y * 9, 2) - 0.5;
  const by = fbm(x * 9 + 7, y * 9, 2) - 0.5;
  // the stone: a cold blue-grey slate, each flag its own tone, worn pits
  let stone: RGB = lerp3(hx('#3a3a4c'), hx('#5a5866'), f.tone * 0.7 + 0.3 * fbm(x * 3, y * 3, 3));
  if (vnoise(x * 24, y * 24) > 0.78) stone = mul3(stone, 0.8);
  const joint = smooth(0.006, 0.022, f.j);
  stone = mul3(stone, 0.45 + 0.55 * joint);
  stone = mul3(stone, 1 / 255);
  if (r > R + 0.02 || rr > CROWN_R + 0.9) {
    // outside the ring: wet dark flags, the dawn sky mirrored in their water, the sun's glitter running to us
    const n = norm([bx * 0.12, by * 0.12, 1]);
    let c = light(n, rd, sh, mul3(stone, 0.65), 0.2, 0);
    const nv = Math.max(0, -dot(n, rd));
    const wet = 0.55 + 0.45 * smooth(0.012, 0.04, f.j) * (0.6 + 0.4 * fbm(x * 1.4, y * 1.4, 3));
    const F = (0.04 + 0.96 * (1 - nv) ** 5) * wet;
    const m = backdropDir(reflect(rd, n));
    c = lerp3(c, m, Math.min(0.6, F * 1.3));
    // the glitter: the sun caught in the film of water
    const g = Math.max(0, dot(reflect(rd, n), SUN));
    c = add3(c, [255, 226, 210], sh * wet * (smooth(0.985, 0.998, g) * 1.4 + 0.2 * g ** 60));
    // the frost has crept a little way past the ring in fine feathers
    const fr = fern(r - R, a * R, 0.12, 0.42, 7) * smooth(0.45, 0.0, r - R);
    c = lerp3(c, mul3([240, 244, 255], 0.75 + 0.45 * sh), fr);
    return { id: 1, c };
  }
  if (rr < CROWN_R + 0.03) {
    // under the crown: the puddle frozen clear over dark stone, cracked white, bubbles caught in it
    const n = norm([bx * 0.03, by * 0.03, 1]);
    let c = light(n, rd, sh, mul3(stone, 0.5), 0.2, 0);
    const nv = Math.max(0, -dot(n, rd));
    const F = 0.06 + 0.94 * (1 - nv) ** 5;
    c = lerp3(c, backdropDir(reflect(rd, n)), Math.min(0.75, F * 1.3));
    const ca = Math.atan2(v, u);
    const crack = smooth(0.012, 0.0, Math.abs(((ca * 7 + fbm(rr * 4, ca * 3, 2) * 1.5) % 1) - 0.5) - 0.47) * smooth(0.3, 0.9, rr);
    c = lerp3(c, [228, 234, 248], crack * 0.8);
    // the blade's contact: dark wet water drawn in round its edge
    c = mul3(c, 0.4 + 0.6 * smooth(0.0, 0.12, bladeOutline(u, v)));
    if (hash(Math.floor(x * 60), Math.floor(y * 60)) > 0.985) c = add3(c, [255, 255, 255], 0.5);
    return { id: 1, c };
  }
  // the frost: rime over the flags (their joints still faint under it), brightest in a ferned line at the ring
  const t = sat((r - (CROWN_R + 0.05)) / Math.max(0.1, R - CROWN_R - 0.05));
  const n = norm([bx * 0.4, by * 0.4, 1]);
  // rime grown outwards from the crown: streaks radiating, fine grain
  const rime = 0.66 + 0.24 * fbm(a * 30, r * 2.2, 3) + 0.12 * fbm(x * 22, y * 22, 2) + 0.06 * t;
  let alb: RGB = lerp3(mul3(stone, 1.6), [0.9, 0.92, 0.98], 0.8 + 0.2 * joint);
  alb = mul3(alb, rime * 1.12);
  let c = light(n, rd, sh, alb, 0.25, 0);
  // feathers of frost growing outwards over it
  const fe = Math.max(fern(r - (CROWN_R + 0.1), a * r, 0.2, 0.6, 3), fern(r - (CROWN_R + 0.5), a * r + 0.1, 0.17, 0.5, 5));
  c = lerp3(c, mul3([246, 248, 255], 0.75 + 0.45 * sh), fe * 0.7);
  // the ring: a bright ferned line, its leading edge crisp
  const edge = R - r;
  const line = smooth(0.13, 0.0, edge) * smooth(-0.025, 0.01, edge);
  c = lerp3(c, mul3([252, 252, 255], 1.0 + 0.35 * sh), line);
  c = add3(c, [255, 236, 230], line * 0.35 * sh);
  // its glow spilling a little beyond it
  c = add3(c, [200, 220, 255], 0.22 * smooth(0.25, 0.0, Math.abs(edge + 0.02)));
  // sparkle: the rime's crystals catching the sun
  const sp = hash(Math.floor(x * 90), Math.floor(y * 90));
  if (sp > 0.992) c = add3(c, [255, 246, 240], 0.9 * sh);
  return { id: 1, c };
}

// ——— the peel and the ice ———

function shadePeel(p: V3, rd: V3, part: number): Sample {
  const n = normalAt(allD, p, 0.0012);
  const sh = dot(n, SUN) > -0.1 ? sunAt(p) : 0;
  const [u, v] = toLocal(p[0], p[1]);
  if (part === 2) {
    // the handle: turned ash, pale, its grain along it, worn smooth and darker where it's held; rime near the blade
    const g = fbm(u * 3, v * 40 + p[2] * 40, 3);
    let alb: RGB = lerp3(hx('#c89c6a'), hx('#e2c294'), g);
    alb = mul3(alb, 0.9 + 0.1 * Math.sin(u * 60 + g * 8));
    alb = lerp3(alb, hx('#9a6e46'), 0.4 * smooth(3.2, 4.2, u));
    const rime = smooth(1.9, 0.95, u) * smooth(0.45, 0.6, fbm(u * 18, p[2] * 30, 2));
    alb = lerp3(alb, hx('#eef2fa'), rime * 0.85);
    alb = mul3(alb, 1 / 255);
    let c = light(n, rd, sh, alb, 0.06, 1.1);
    c = add3(c, [255, 240, 230], sh * 0.45 * Math.max(0, dot(reflect(rd, n), SUN)) ** 30);
    return { id: 11, c };
  }
  // the blade: beech, pale, its grain running to the handle; scorched along its front edge from the oven; wet; frost
  // creeping in from its edges in feathers
  const top = n[2] > 0.7;
  const g = fbm(u * 2.2, v * 26, 3);
  let alb: RGB = lerp3(hx('#dcb484'), hx('#f2d6a6'), g);
  alb = mul3(alb, 0.84 + 0.2 * Math.sin(v * 90 + g * 10) ** 2);
  if (Math.abs(Math.sin(v * 37 + g * 6)) < 0.06) alb = mul3(alb, 0.78);
  // beech's little dark flecks
  if (vnoise(u * 50, v * 14) > 0.82) alb = mul3(alb, 0.86);
  // the scorch: the front edge browned and charred where it goes in and out of the oven
  const sc = smooth(U0 + 0.34, U0, u) * (0.6 + 0.4 * fbm(v * 6, u * 10, 3));
  alb = lerp3(alb, hx('#3e220e'), sat(sc * 1.1));
  // char spots where pizzas sat
  alb = lerp3(alb, hx('#6a3c1a'), 0.6 * smooth(0.7, 0.78, fbm(u * 7 + 20, v * 7, 3)));
  if (!top) alb = lerp3(alb, hx('#8a6040'), 0.5);
  // a dusting of flour from its last pizza, round its middle
  const fl = smooth(0.6, 0.76, fbm(u * 5 + 3, v * 5, 3)) * smooth(0.75, 0.2, len2(u + 0.1, v));
  alb = lerp3(alb, hx('#f6f1e8'), fl * 0.8);
  // frost creeping in from its edges
  const e = -bladeOutline(u, v);
  const fr = top ? smooth(0.2, 0.0, e) * smooth(0.42, 0.6, fbm(u * 16, v * 16, 3) + 0.25 * smooth(0.12, 0, e)) : 0.6 * smooth(0.5, 0.7, fbm(u * 20, p[2] * 60, 2));
  alb = lerp3(alb, hx('#eef3fc'), sat(fr) * 0.9);
  alb = mul3(alb, 1 / 255);
  let c = light(n, rd, sh, alb, 0.12, 1.2);
  // the low sun skims it: a warm fill off the frost and wet stone so the beech reads pale, and a lit bevel on its rim
  c = add3(c, mul3(alb, 255 * (top ? 0.3 : 0.14)), 1);
  if (top) c = add3(c, [255, 214, 170], 0.5 * smooth(0.05, 0.0, e) * (1 - sat(fr)));
  // wet: the sky in it at a glance, the sun's sheen
  const nv = Math.max(0, -dot(n, rd));
  const F = (0.04 + 0.96 * (1 - nv) ** 5) * (1 - sat(fr));
  c = lerp3(c, backdropDir(reflect(rd, n)), Math.min(0.5, F * 1.1));
  c = add3(c, [255, 236, 224], sh * 0.6 * Math.max(0, dot(reflect(rd, n), SUN)) ** 40 * (1 - sat(fr)));
  return { id: top ? 10 : 12, c };
}

/** What a ray bent through the ice sees behind it: the peel, the ground, or the backdrop. */
function behind(o: V3, d: V3): RGB {
  const t = march(peelD, o, d, 0.01, 6, 0.0015, 60);
  if (t > 0) {
    const p: V3 = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    sceneD(p, 1);
    return shadePeel(p, d, PART).c;
  }
  if (d[2] < -0.001) {
    const tg = -o[2] / d[2];
    const g: V3 = [o[0] + d[0] * tg, o[1] + d[1] * tg, 0];
    if (g[1] < WALL_Y) return shadeGroundCheap(g, d);
  }
  return backdropDir(d);
}
/** The sky alone where a ray bent through the ice lands (the wall and the far land left out, so the ice's cores stay
 *  clear and light: the low sky's rose and peach). */
function skyDir(d: V3): RGB {
  if (d[1] <= 0.02) return skyAt(280, -200);
  const [x, y] = CAM.proj([EYE[0] + d[0] * 400, EYE[1] + d[1] * 400, EYE[2] + d[2] * 400]);
  return skyAt(Math.max(0, Math.min(W, x)), Math.min(126, y));
}
/** The ground seen through the ice (no shadow march): the frost and the puddle. */
function shadeGroundCheap(p: V3, rd: V3): RGB {
  const r = len2(p[0], p[1]);
  const R = ringR(Math.atan2(p[1], p[0]));
  const [u, v] = toLocal(p[0], p[1]);
  const rr = Math.pow(Math.abs(u) ** 4 + Math.abs(v) ** 4, 0.25);
  if (rr < CROWN_R) return lerp3([40, 40, 58], backdropDir(reflect(rd, [0, 0, 1])), 0.4);
  if (r < R) return mul3([218, 222, 236], 0.8 + 0.2 * fbm(p[0] * 14, p[1] * 14, 2));
  return lerp3([46, 44, 60], backdropDir(reflect(rd, [0, 0, 1])), 0.5);
}

function refract(d: V3, n: V3, eta: number): V3 | null {
  const c = -dot(n, d);
  const k = 1 - eta * eta * (1 - c * c);
  if (k < 0) return null;
  return norm(addV(addV([0, 0, 0], d, eta), n, eta * c - Math.sqrt(k)));
}

function shadeIce(p: V3, rd: V3, part: number): Sample {
  const n = normalAt(iceD, p, 0.0018);
  const nv = Math.max(0, -dot(n, rd));
  const F = 0.04 + 0.96 * (1 - nv) ** 5;
  // through it: bent in, bent again on the way out (a lens's worth), a little cold in the thick of it
  const r1 = refract(rd, n, 1 / 1.31) ?? rd;
  const d2 = norm(addV(rd, addV(r1, rd, -1), 1.5));
  let c = behind(addV(p, d2, 0.06), d2);
  const gy = (c[0] + c[1] + c[2]) / 3;
  c = lerp3([gy, gy, gy], c, 1.25);
  c = [c[0] * 0.78, c[1] * 0.92, c[2] * 1.06];
  const l = dot(n, SUN);
  // its side towards the sun lit through, the side towards us in the sky's cold shade: a crisp terminator down each
  // finger
  const side = smooth(-0.1, 0.1, l);
  // the ice itself: clear and white-bright through its middle, cooling to a cyan edge, deepening to violet-blue on
  // the shade side's edge (painted as glass is: what's behind shows through, but the body carries the read)
  const edge = smooth(0.78, 0.12, nv);
  let body: RGB = lerp3([238, 245, 255], [118, 172, 226], edge * 0.85);
  body = mul3(body, 0.74 + 0.34 * side);
  body = lerp3(body, [74, 82, 156], edge * (1 - side) * 0.5);
  c = lerp3(c, body, part === 3 ? 0.7 : 0.4 + 0.25 * edge);
  // a coloured core: the sun's rose-gold carried down its middle where it's lit through
  c = add3(c, [255, 150, 120], 0.26 * side * smooth(0.4, 0.95, nv));
  // the sky mirrored at a glance
  c = lerp3(c, skyDir(reflect(rd, n)), Math.min(0.6, F));
  // the sun through it, where the bent ray looks at the sun
  const fs = Math.max(0, dot(d2, SUN));
  c = add3(c, [255, 210, 190], 1.0 * fs ** 16);
  // a long highlight down it: the bright sky up and to the left caught on its curve
  c = add3(c, [255, 255, 255], 0.85 * smooth(0.9, 0.975, dot(reflect(rd, n), norm([-0.55, 0.25, 0.8]))));
  // the backlit rim: its thin edges lit through, white-hot on the side towards the sun
  const rim = (1 - nv) ** 2 * (0.3 + 0.7 * sat(l + 0.25));
  c = add3(c, [255, 244, 240], rim * 1.8);
  // a crack inside it: a bright plane with a dark edge
  if (part >= 4 && part < 60) {
    const s = SPIKES[part - 4];
    const q = (p[0] - s.c[0]) * s.cn[0] + (p[1] - s.c[1]) * s.cn[1] + (p[2] - s.c[2]) * s.cn[2] + 0.02 * Math.sin(p[2] * 20 + s.i);
    const cr = smooth(0.022, 0.004, Math.abs(q)) * smooth(0.05, 0.2, p[2]) * smooth(s.h, s.h * 0.55, p[2]);
    // and a second, finer one across it
    const q2 = (p[0] - s.c[0]) * s.cn[1] - (p[1] - s.c[1]) * s.cn[0] + 0.6 * (p[2] - s.h * 0.4) + 0.015 * Math.sin(p[2] * 31 + s.i * 3);
    const cr2 = smooth(0.012, 0.002, Math.abs(q2)) * smooth(s.h * 0.9, s.h * 0.4, p[2]);
    c = lerp3(c, [250, 250, 255], Math.max(cr, cr2 * 0.8) * 0.9);
    // a few bubbles trapped in it
    if (hash(Math.floor(p[2] * 90), s.i * 13 + Math.floor((p[0] + p[1]) * 90)) > 0.985) c = add3(c, [255, 255, 255], 0.4);
  }
  // the roots frosted white: rime where it froze to the ground, lit as a solid
  const rootH = part === 60 ? 0 : 0.3;
  const root = smooth(rootH, 0.03, p[2]) * (0.75 + 0.25 * fbm(p[0] * 20, p[1] * 20 + p[2] * 20, 2));
  if (root > 0) {
    const sh = sunAt(p);
    const lit = light(n, rd, sh, [0.86, 0.89, 0.96], 0.2, 0.8);
    c = lerp3(c, lit, root * 0.9);
    if (hash(Math.floor(p[0] * 80 + p[2] * 50), Math.floor(p[1] * 80)) > 0.98) c = add3(c, [255, 250, 245], 0.7 * root);
  }
  // the sun's glint off it, and the sky's highlight along its top
  const g = Math.max(0, dot(reflect(rd, n), SUN));
  c = add3(c, [255, 250, 244], smooth(0.97, 0.995, g) * 1.4);
  c = add3(c, [255, 255, 255], 0.5 * smooth(0.82, 0.96, dot(reflect(rd, n), norm([-0.3, 0.2, 1]))));
  // a droplet: a bead of clear ice, its heart lit through
  if (part === 60) c = add3(lerp3(c, [240, 242, 252], 0.55), [255, 230, 220], 0.45 * (1 - nv));
  return { id: part === 3 ? 20 : part === 60 ? 29 : 21 + ((part - 4) % 8), c };
}

function sample(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  // the ground plane, cut at the wall
  let tg = -1;
  if (rd[2] < 0) {
    tg = -EYE[2] / rd[2];
    if (EYE[1] + rd[1] * tg > WALL_Y) tg = -1;
  }
  const tMax = tg > 0 ? tg : 14;
  const t = march(allD, EYE, rd, 4, tMax, 0.0008, 200);
  if (t > 0 && (tg < 0 || t < tg)) {
    const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
    sceneD(p);
    const part = PART;
    if (part === 1 || part === 2) return shadePeel(p, rd, part);
    return shadeIce(p, rd, part);
  }
  if (tg > 0) return shadeGround([EYE[0] + rd[0] * tg, EYE[1] + rd[1] * tg, 0], rd);
  return null;
}

/** Ink: bold round the peel, finer round the ice, faint between the ice's fingers, none on the ground. */
function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (hi === 1 || (lo === 0 && hi === 1)) return 0;
  const ice = (q: number): boolean => q >= 20 && q < 30;
  const peel = (q: number): boolean => q >= 10 && q < 20;
  if (peel(lo) && peel(hi)) return 0.8;
  if (peel(lo) || peel(hi)) return ice(lo) || ice(hi) ? 1.0 : 1.5;
  if (ice(lo) && ice(hi)) return lo === 20 ? 0 : hi === 29 ? 0.5 : 0.6;
  if (ice(hi)) return hi === 29 ? 0.6 : 1.0;
  return 1.0;
}

// ——— the layers ———

const L = keyLight({ x: SUN_S.x, y: SUN_S.y, col: '#ffb8a8', reach: 420, dark: '#14102a', fill: '#4a4a80', hot: '#fff6f0' });

/** The blade's middle on the card, and the ring and crown as card ellipses (the beat's). */
const BLADE_C = CAM.proj([0, 0, 0.05]);
const ringPts = (rw: number, z = 0): [number, number][] =>
  Array.from({ length: 73 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2;
    return CAM.proj([Math.cos(a) * rw, Math.sin(a) * rw, z]);
  });
/** The tallest fingers: the beat's glints run up them. */
const RUNS = [...SPIKES]
  .sort((p, q) => q.h - p.h)
  .slice(0, 9)
  .map((s, j) => ({ b: CAM.proj([s.b[0], s.b[1], 0.15]), m: CAM.proj(s.m), t: CAM.proj(s.t), at: 0.36 + 0.035 * j }));

/** A four-point glint (card units): a white cross with long thin rays and a soft heart. */
function star(ctx: Ctx, x: number, y: number, r: number, a: number): void {
  if (a <= 0.01 || r <= 0) return;
  glowFast(ctx, x, y, r * 1.6, '#ffe8e4', 0.55 * a);
  ctx.fillStyle = rgba('#ffffff', a);
  for (const [dx, dy, l] of [
    [1, 0, 1],
    [0, 1, 1],
    [0.7, 0.7, 0.45],
    [0.7, -0.7, 0.45],
  ] as const) {
    const w = r * 0.12;
    ctx.beginPath();
    ctx.moveTo(x - dx * r * l, y - dy * r * l);
    ctx.lineTo(x - dy * w, y + dx * w);
    ctx.lineTo(x + dx * r * l, y + dy * r * l);
    ctx.lineTo(x + dy * w, y - dx * w);
    ctx.closePath();
    ctx.fill();
  }
}

function strokeRing(ctx: Ctx, pts: [number, number][], w: number, col: string, a: number): void {
  if (a <= 0.01) return;
  ctx.strokeStyle = rgba(col, a);
  ctx.lineWidth = w;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

// ——— live: the snow and the frost's glints (the ambient) ———

/** Where a flake comes down to, by its depth z (0 far … 1 near): the far ones on the yard by the wall (behind the
 *  crown: they fall only either side of it, never across it), the middle ones on the flags in front of the crown, the
 *  near ones past the card's foot. */
const snowLand = (z: number, j: number): number => (z < 0.35 ? 146 + j * 36 : z < 0.75 ? 244 + j * 30 : H + 20);
/** The crown's span on the card, its lowest spikes included: a far flake keeps out of it all the way down (its start
 *  is kept that far in from it, less its drift and sway). */
const CROWN_X = [100, 468];
const FAR_REACH = 44;

/** The ambient: snow drifting down through the dawn all loop, and the rime catching the sun; a function of the loop's
 *  phase p. Each flake falls to where it lands a whole number of times a loop (the far ones slow, once; the near ones
 *  twice: bigger, softer and quicker), blown a little to the right, swaying in whole cycles, in at nothing above the
 *  card and out at nothing where it lands; lit by the sun behind (the flakes near it a hot pink-white, the rest a pale
 *  violet in the dawn's fill). Points of the rime inside the ring wink in the sun, each a whole number of times a loop. */
function snowAmbient(k: CardLive): RareAmbient {
  const n = k.calm ? 30 : 96;
  const flakes = Array.from({ length: n }, (_, i) => {
    const z = hash(i, 51);
    const gy = snowLand(z, hash(i, 52));
    return {
      // (a far one either side of the crown)
      x0: z < 0.35 ? (hash(i, 53) < 0.4 ? -40 + hash(i, 60) * (CROWN_X[0] - FAR_REACH + 40) : CROWN_X[1] + hash(i, 60) * (W - CROWN_X[1])) : -30 + hash(i, 53) * (W + 30),
      f0: hash(i, 54),
      c: z < 0.35 ? 1 : 2,
      z,
      gy,
      top: -10 - hash(i, 55) * 20,
      drift: 20 + z * 40,
      sway: 1 + Math.floor(hash(i, 56) * 3),
      amp: 3 + hash(i, 57) * 6,
      ph: hash(i, 58) * Math.PI * 2,
      r: 0.8 + z * 2 + hash(i, 59) * 0.5,
    };
  });
  /** The rime's glints: on the white ground inside the ring, in front of the crown. */
  const glints = Array.from({ length: k.calm ? 5 : 14 }, (_, i) => {
    // (the front arc, less where the handle runs out over it)
    const h = hash(i, 61);
    const a = Math.PI * (h < 0.8 ? 1.08 + 0.5 * (h / 0.8) : 1.8 + 0.12 * ((h - 0.8) / 0.2));
    const rw = 1.2 + 0.65 * hash(i, 62);
    const [x, y] = CAM.proj([Math.cos(a) * rw, Math.sin(a) * rw, 0.01]);
    return { x, y, c: 2 + Math.floor(hash(i, 63) * 3), f0: hash(i, 64), r: 4 + hash(i, 65) * 3.5 };
  });
  return {
    draw(ctx, p) {
      for (const f of flakes) {
        const q = (f.f0 + f.c * p) % 1;
        const y = f.top + q * (f.gy - f.top);
        const x = f.x0 + q * f.drift + Math.sin(Math.PI * 2 * f.sway * p + f.ph) * f.amp;
        // (in at nothing above the card, out at nothing as it settles)
        const life = Math.min(1, q * 8) * Math.min(1, (1 - q) * 6);
        // the sun behind it: hot near the sun, a pale violet in the fill
        const ds = len2((x - SUN_S.x) * 0.8, y - SUN_S.y);
        const sun = Math.exp(-((ds / 120) ** 2));
        const a = life * Math.min(1, 0.72 + 0.2 * f.z + 0.3 * sun);
        if (a < 0.01) continue;
        if (sun > 0.05) glowFast(ctx, x, y, f.r * 2.5, '#ffd8c8', 0.25 * sun * life);
        ctx.fillStyle = `rgba(${Math.round(236 + 19 * sun)},${Math.round(232 + 12 * sun)},${Math.round(255 - 17 * sun)},${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, f.r, 0, Math.PI * 2);
        ctx.fill();
        // the near ones out of focus: a soft edge round them
        if (f.z > 0.75) {
          ctx.fillStyle = rgba('#e4e0ff', 0.25 * a);
          ctx.beginPath();
          ctx.arc(x, y, f.r * 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      for (const g of glints) {
        const q = (g.f0 + g.c * p) % 1;
        const w = bump(q / 0.4, 0.4);
        if (w > 0.01) star(ctx, g.x, g.y, g.r * (0.6 + 0.4 * w), 0.8 * w);
      }
    },
  };
}

export const FROSTNOVA_CARD: CardSceneSpec = {
  id: 'frostnova',
  frame: 'window',
  motion: 'idle',
  focus: { x: 280, y: 150, r: 120 },
  budget: RARE_BUDGET,
  layers: [
    {
      id: 'yard',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: 160 }, (x, y, o) => put(o, backdrop(x, y)), 1);
        traceSolid(ctx, { x: 0, y: 30, w: W, h: H - 30 }, 2, sample, inkW, hex(INK), 36);
        // the sun's bloom over everything near it: the hot spot the picture is built round
        glowFast(ctx, SUN_S.x, SUN_S.y, 120, '#ff9a80', 0.35);
        glowFast(ctx, SUN_S.x, SUN_S.y, 46, '#ffe4d0', 0.55);
        glowFast(ctx, SUN_S.x, SUN_S.y, 18, '#ffffff', 0.8);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.06, cool: 0.1, sat: 0.06 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.55),
};

/** The beat's length (s). */
const DUR = 2.6;
/** The crown's foot on the card (the flash runs round it). */
const FOOT_PTS = ringPts(1.08, 0.08);

registerCardScene(
  FROSTNOVA_CARD,
  rareLive({
    loop: 5.2,
    at: 1.4,
    dur: DUR,
    setup() {
      return {
        beat() {},
        draw(ctx, u) {
          // anticipation: the cold gathers, the picture dims a breath round the blade and a point of light draws in
          const pre = bump(sat(u / 0.2), 0.75);
          if (pre > 0.01) {
            const g = ctx.createRadialGradient(BLADE_C[0], BLADE_C[1] - 40, 20, BLADE_C[0], BLADE_C[1] - 40, 240);
            g.addColorStop(0, rgba('#141238', 0.3 * pre));
            g.addColorStop(1, rgba('#141238', 0));
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, W, H);
            glowFast(ctx, BLADE_C[0], BLADE_C[1] - 4, 26 - 14 * pre, '#e8f4ff', 0.9 * pre);
          }
          // the hit: a cold-white flash over the blade and all round the crown's foot
          const f = rise(sat((u - 0.15) / 0.85), 0.04) * (1 - smooth(0.17, 0.5, u));
          if (f > 0.01) {
            glowFast(ctx, BLADE_C[0], BLADE_C[1] - 10, 220, '#a8ccff', 0.55 * f);
            glowFast(ctx, BLADE_C[0], BLADE_C[1] - 6, 64, '#ffffff', 0.45 * f);
            for (let i = 0; i < 72; i += 6) glowFast(ctx, FOOT_PTS[i][0], FOOT_PTS[i][1] - 6, 34, '#e0f0ff', 0.6 * f);
          }
          // the ring races out from the crown's foot to the card's edges: a thick bright frost line with ferns
          // bristling off its front, the stones it has crossed left white behind it
          const v = sat((u - 0.16) / 0.6);
          if (v > 0 && v < 1) {
            const rw = 1.05 + (5.2 - 1.05) * (1 - (1 - v) ** 2);
            const a = rise(v, 0.08) * (1 - smooth(0.55, 1, v));
            const pts = ringPts(rw);
            // the frost left behind it
            ctx.save();
            ctx.beginPath();
            pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
            ctx.closePath();
            ctx.fillStyle = rgba('#e8f0ff', 0.22 * a);
            ctx.fill();
            ctx.restore();
            strokeRing(ctx, pts, 22, '#9cc4ff', 0.25 * a);
            strokeRing(ctx, pts, 9, '#e4f0ff', 0.7 * a);
            strokeRing(ctx, pts, 3.4, '#ffffff', a);
            // ferns: short feathered strokes bristling outwards off its front
            ctx.strokeStyle = rgba('#ffffff', 0.85 * a);
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            for (let i = 0; i < 72; i++) {
              const ang = (i / 72) * Math.PI * 2;
              const L0 = 0.1 + 0.16 * hash(i, 3);
              const p0 = CAM.proj([Math.cos(ang) * rw, Math.sin(ang) * rw, 0]);
              const p1 = CAM.proj([Math.cos(ang) * (rw + L0), Math.sin(ang) * (rw + L0), 0]);
              ctx.moveTo(p0[0], p0[1]);
              ctx.lineTo(p1[0], p1[1]);
              // two barbs off it
              const mx = (p0[0] + p1[0]) / 2;
              const my = (p0[1] + p1[1]) / 2;
              const dx = (p1[0] - p0[0]) * 0.45;
              const dy = (p1[1] - p0[1]) * 0.45;
              ctx.moveTo(mx, my);
              ctx.lineTo(mx + dx - dy * 0.8, my + dy + dx * 0.8);
              ctx.moveTo(mx, my);
              ctx.lineTo(mx + dx + dy * 0.8, my + dy - dx * 0.8);
            }
            ctx.stroke();
          }
          // the frost line flares as the ring crosses it
          const hit = bump(sat((u - 0.22) / 0.45), 0.3);
          strokeRing(ctx, ringPts(RING_R), 14, '#dcecff', 0.45 * hit);
          // follow-through: light runs up the tallest fingers from their roots to their tips, one after another
          for (const r of RUNS) {
            const s = (u - r.at) / 0.2;
            if (s <= 0 || s >= 1) continue;
            const q = 1 - s;
            const x = q * q * r.b[0] + 2 * q * s * r.m[0] + s * s * r.t[0];
            const y = q * q * r.b[1] + 2 * q * s * r.m[1] + s * s * r.t[1];
            glowFast(ctx, x, y, 16, '#fff0ec', 0.75 * bump(s, 0.5));
          }
          // and big star glints flare at their tips, hang, then fade
          for (const r of RUNS.slice(0, 6)) {
            const s = (u - r.at - 0.16) / 0.3;
            if (s <= 0) continue;
            const a = rise(s, 0.3) * (1 - smooth(0.92, 0.985, u));
            star(ctx, r.t[0], r.t[1], 13 + 9 * bump(sat(s), 0.35), a);
          }
        },
      };
    },
    ambient: snowAmbient,
  }),
);
