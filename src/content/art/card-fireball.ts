// Fireball's card (Rare: a still and one idle beat; the re-pitch gate's FB16, the snow crater, Rare re-pitch run 2,
// 2026-12-22). The card hits one foot and the ones near it, then burns them, so: one strike. On a snowy night in a
// mountain pass a fireball (a molten core under a crackled, glowing crust, flames licking off its top) has just come
// down into deep snow. It has blasted a crater, thrown up a crown of slush and burning droplets round its lip, and
// every droplet that has landed burns on as a little flame in the snow, in a ring round the crater (the splash's
// reach). Steam rises off the melt. No foot, no tracks.
//
// Lit by one key: the fireball. Its orange-gold light falls on the snow round it, and every lump and the crater's lip
// throw crisp shadows outward, away from it. The night is a cold blue fill: a dark ridge and a few stars. The ring's
// little flames light the snow round each of them.
//
// Far to near: the sky, the stars and the ridge (per pixel); the snowfield, the crater and its lumps (traced with
// march.ts, lit from the fireball with its shadows); the steam; the back of the crown; the fireball (traced and inked:
// its crust plates and glowing cracks) and its flames; the front of the crown, the droplets in flight, the ring of
// flames. The beat (top): the core pulses, the ring's flames flare one after another outward, the steam puffs, then
// it settles.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowFast } from '../../art/scene/kit';
import { type Sample, type V3, camera, dot, march, norm, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth, vnoise } from '../../art/scene/pixels';
import { RARE_BUDGET, bump, rareLive, rise } from '../../art/scene/rare';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#0c0a14';
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);

// ——— the camera (world: z up, y away from us; the crater's middle at the origin) ———

const CAM = camera({ cx: 280, cy: 192, k: 885, pitch: 0.3, dist: 14 });
const EYE = CAM.eye;

/** The fireball: its middle and radius. Its light comes from a little above its middle. */
const BALL: V3 = [0, 0.15, 0.04];
const BR = 0.95;
const LP: V3 = [0, -0.1, 0.72];
const FIRE_C: RGB = [2.3, 1.15, 0.36];
/** The night's fill (from above) and the faint starlight. */
const SKY_C: RGB = [0.2, 0.28, 0.52];

// ——— the snow ———

/** The crater's radius (to its lip's crest). */
const RC = 1.75;

/** The snow's height at (x, y): drifts, the crater (a bowl, a raised lip, the thrown-out blanket streaked outward), and
 *  behind the pass's crest the ground falling away. */
function hgt(x: number, y: number): number {
  const r = len2(x, y);
  const a = Math.atan2(y, x);
  let h = 0.16 * (fbm(x * 0.35 + 3, y * 0.35, 3) - 0.5) + 0.025 * Math.sin(x * 2.2 + y * 0.9 + 2 * fbm(x * 0.6, y * 0.6, 2));
  // the bowl and the lip
  const lipN = 0.75 + 0.5 * fbm(a * 2.4 + 7, r * 0.6, 3);
  if (r < RC + 1.2) {
    const bowl = -0.95 * Math.max(0, 1 - (r / RC) ** 2) ** 0.85;
    h += bowl;
  }
  h += (0.36 + 0.24 * smooth(0, -1, y / (r + 1e-3))) * lipN * Math.exp(-(((r - RC) / (r < RC ? 0.26 : 0.42)) ** 2)) + 0.05 * (vnoise(x * 5, y * 5) - 0.5) * Math.exp(-(((r - RC) / 0.5) ** 2));
  // the blanket of thrown snow, streaked in rays
  if (r > RC) h += 0.1 * Math.exp(-(r - RC) / 1.1) * (0.5 + 0.8 * smooth(0.45, 0.75, vnoise(a * 9 + 1, r * 0.5)));
  // the crest: the pass falling away behind
  if (y > 3.0) h -= 0.42 * (y - 3.0) ** 2;
  return h;
}

/** Thrown lumps of snow lying round the crater (x, y, radius), between the lip and the ring. */
const LUMPS: [number, number, number][] = (() => {
  const out: [number, number, number][] = [];
  for (let i = 0; out.length < 20 && i < 400; i++) {
    const a = hash(i, 3) * Math.PI * 2;
    const r = RC + 0.35 + hash(i, 5) ** 0.9 * 2.0;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (y < -2.6 || y > 2.6) continue;
    out.push([x, y, 0.08 + 0.13 * hash(i, 7) * (1.2 - (r - RC) / 2.6)]);
  }
  return out;
})();

function lumpD(p: V3): number {
  let best = 1e9;
  for (const [x, y, r] of LUMPS) {
    const dx = p[0] - x;
    const dy = p[1] - y;
    if (Math.abs(dx) > r * 2 + 0.3 || Math.abs(dy) > r * 2 + 0.3) continue;
    const z0 = hgt(x, y) + r * 0.35;
    const d = len3(dx, dy, (p[2] - z0) * 1.25) - r * (1 + 0.25 * (vnoise(p[0] * 14, p[1] * 14 + p[2] * 9) - 0.5));
    best = Math.min(best, d);
  }
  return best;
}

function ballD(p: V3): number {
  const dx = p[0] - BALL[0];
  const dy = p[1] - BALL[1];
  const dz = p[2] - BALL[2];
  const r = len3(dx, dy, dz);
  if (r > BR + 0.3) return r - BR;
  return r - BR - 0.07 * (fbm(dx * 2.6 + 5, dy * 2.6 + dz * 2, 3) - 0.5);
}

/** What the primary ray may see: 0 everything, 1 the snow only, 2 the fireball only. */
let SEE = 0;
const DD = [0, 0];
function sdf(p: V3, see = SEE): number {
  let best = 1e9;
  let id = 0;
  if (see !== 2) {
    const g = (p[2] - hgt(p[0], p[1])) * 0.6;
    best = g;
    id = 10;
    if (g < 0.5) {
      const l = lumpD(p);
      if (l < best) {
        best = l;
        id = 20;
      }
    }
  }
  if (see !== 1) {
    const b = ballD(p);
    if (b < best) {
      best = b;
      id = 30;
    }
  }
  DD[0] = best;
  DD[1] = id;
  return best;
}

/** The fireball's shadow from p: 1 lit … 0 behind a lump or the lip (the ball itself doesn't shade). */
function fireShadow(p: V3, n: V3): number {
  const o: V3 = [p[0] + n[0] * 0.01, p[1] + n[1] * 0.01, p[2] + n[2] * 0.01];
  const dx = LP[0] - o[0];
  const dy = LP[1] - o[1];
  const dz = LP[2] - o[2];
  const D = len3(dx, dy, dz);
  const d: V3 = [dx / D, dy / D, dz / D];
  let res = 1;
  let t = 0.02;
  const tEnd = D - BR * 0.9;
  for (let i = 0; i < 56 && t < tEnd; i++) {
    const h = sdf([o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t], 1);
    if (h < 0.0005) return 0;
    res = Math.min(res, (26 * h) / t);
    t += Math.max(0.01, h * 0.7);
  }
  return smooth(0, 1, res);
}

// ——— the ring of flames (each landed droplet) ———

interface Flame {
  x: number;
  y: number;
  z: number;
  /** its size (world units tall) and its place in the flare's order (0 first … 1 last) */
  s: number;
  ord: number;
  seed: number;
}
const FLAMES: Flame[] = (() => {
  const out: Flame[] = [];
  const N = 16;
  for (let i = 0; i < N; i++) {
    const a = ((i + 0.12 * (hash(i, 11) - 0.5)) / N) * Math.PI * 2 - Math.PI / 2;
    const r = 2.85 + 0.25 * (hash(i, 12) - 0.5);
    // (none straight in front, where it would stand over the ball's seat)
    if (Math.sin(a) < -0.97) continue;
    const x = Math.cos(a) * r * 1.05;
    const y = Math.sin(a) * r * (Math.sin(a) < 0 ? 0.78 : 0.95);
    out.push({ x, y, z: hgt(x, y), s: 0.32 + 0.22 * hash(i, 13), ord: 0, seed: i });
  }
  // the flare runs out from the nearest the lip to the furthest
  const rs = out.map((f) => len2(f.x, f.y));
  const lo = Math.min(...rs);
  const hi = Math.max(...rs);
  out.forEach((f, i) => (f.ord = (rs[i] - lo) / (hi - lo + 1e-6)));
  return out;
})();

/** The flames' light on the snow near each (no shadow: they're small and low). */
function flameLight(p: V3, n: V3): number {
  let s = 0;
  for (const f of FLAMES) {
    const dx = f.x - p[0];
    const dy = f.y - p[1];
    const dz = f.z + 0.12 - p[2];
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > 1.4) continue;
    const d = Math.sqrt(d2) + 1e-6;
    const nl = (n[0] * dx + n[1] * dy + n[2] * dz) / d;
    s += Math.max(0, nl * 0.8 + 0.2) * (f.s * 0.9) / (0.02 + d2 * 6);
  }
  return s;
}

// ——— shading ———

/** The fireball's light at p with normal n: (diffuse with a crisp terminator) × falloff × shadow. */
function fireAt(p: V3, n: V3, sh: number, crisp = 0.08): number {
  const dx = LP[0] - p[0];
  const dy = LP[1] - p[1];
  const dz = LP[2] - p[2];
  const d = len3(dx, dy, dz) + 1e-6;
  const l = (n[0] * dx + n[1] * dy + n[2] * dz) / d;
  const fall = 3.2 / (1 + 0.55 * d * d);
  return sat((l + 0.02) / crisp) * (0.3 + 0.7 * Math.max(0, l)) * fall * sh;
}

function normalSnow(p: V3, id: number): V3 {
  const e = 0.004;
  if (id === 10) {
    const hx0 = hgt(p[0] + e, p[1]) - hgt(p[0] - e, p[1]);
    const hy0 = hgt(p[0], p[1] + e) - hgt(p[0], p[1] - e);
    // fine wind-crust ripples and grain in the normal
    const g = 0.02 * (vnoise(p[0] * 30, p[1] * 30) - 0.5);
    // wind-carved ripples across the drifts, away from the crater
    const rip = 0.07 * Math.cos(p[0] * 5.5 + p[1] * 2.2 + 3 * fbm(p[0] * 0.8, p[1] * 0.8, 2)) * smooth(RC + 0.3, RC + 1.4, len2(p[0], p[1]));
    return norm([-hx0 / (2 * e) + g + rip * 0.9, -hy0 / (2 * e) - g + rip * 0.4, 1]);
  }
  const f = (q: V3) => lumpD(q);
  const a = f([p[0] + e, p[1] - e, p[2] - e]);
  const b = f([p[0] - e, p[1] - e, p[2] + e]);
  const c = f([p[0] - e, p[1] + e, p[2] - e]);
  const d = f([p[0] + e, p[1] + e, p[2] + e]);
  return norm([a - b - c + d, -a - b + c + d, -a + b - c + d]);
}

function shadeSnow(p: V3, rd: V3, id: number): Sample {
  const n = normalSnow(p, id);
  const sh = fireShadow(p, n);
  const r = len2(p[0], p[1]);
  const [x, y] = p;
  // snow: white with a blue cast; in the crater it has melted to wet grey slush, darkest at the bottom
  let alb: RGB = [0.9, 0.93, 1.0];
  const melt = smooth(RC * 0.95, RC * 0.55, r);
  alb = lerp3(alb, [0.34, 0.37, 0.44], melt * 0.85);
  // soot and ash flecked round the lip, a few grey streaks along the rays
  const soot = smooth(0.62, 0.8, fbm(x * 3 + 2, y * 3, 3)) * smooth(RC + 1.5, RC, r) * smooth(RC * 0.6, RC, r);
  alb = mul3(alb, 1 - 0.35 * soot);
  // the melt pits under the flames: wet and dark
  let pit = 0;
  for (const f of FLAMES) pit = Math.max(pit, smooth(0.2 * f.s * 2.2, 0.06, len2((x - f.x) * 1.0, (y - f.y) * 1.3)));
  alb = lerp3(alb, [0.2, 0.18, 0.2], pit * 0.85);
  const fire = fireAt(p, n, sh, id === 20 ? 0.12 : 0.08);
  const fl = flameLight(p, n);
  const up = n[2];
  // the night's fill: cold from above, darker on faces turned down and away
  const fill = 0.3 + 0.36 * Math.max(0, up) + (id === 20 ? 0.15 : 0);
  let c: RGB = [0, 0, 0];
  for (let k = 0; k < 3; k++) c[k] = 255 * alb[k] * (FIRE_C[k] * fire + SKY_C[k] * fill + [2.0, 1.0, 0.3][k] * fl);
  // the snow's cold glow in shadow: a little light scattered through it, bluer
  c = add3(c, [40, 70, 140], 0.18 * (1 - sat(fire)) * (1 - melt));
  // wet slush in the crater: the fire's gloss on it
  if (melt > 0.05) {
    const rf = reflect(rd, n);
    const dx = LP[0] - p[0];
    const dy = LP[1] - p[1];
    const dz = LP[2] - p[2];
    const d = len3(dx, dy, dz);
    const s = Math.max(0, (rf[0] * dx + rf[1] * dy + rf[2] * dz) / d);
    c = add3(c, [255, 170, 80], melt * (smooth(0.8, 0.98, s) * 1.2 + 0.25 * s ** 4) * (0.6 + 0.4 * vnoise(x * 12, y * 12)));
  }
  // sparkle: ice grains catching the fire
  if (fire > 0.2 && hash(Math.floor(x * 70), Math.floor(y * 70 + p[2] * 40)) > 0.988 - 0.004 * sat(fire - 0.5)) c = add3(c, [255, 236, 190], 0.9);
  // the starlight's glints far off
  else if (hash(Math.floor(x * 50 + 7), Math.floor(y * 50)) > 0.993) c = add3(c, [170, 200, 255], 0.6);
  return { id: id === 10 ? (r < RC * 0.92 ? 11 : 10) : 20, c };
}

/** The fireball's crust: cells of cooled black crust split by glowing cracks (a 3D cell noise on its surface). */
function cells(q: V3): [number, number, number] {
  const ix = Math.floor(q[0]);
  const iy = Math.floor(q[1]);
  const iz = Math.floor(q[2]);
  let f1 = 9;
  let f2 = 9;
  let id = 0;
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++)
      for (let c = -1; c <= 1; c++) {
        const cx = ix + a;
        const cy = iy + b;
        const cz = iz + c;
        const h1 = hash(cx * 7 + cz * 131, cy * 13 + 5);
        const h2 = hash(cx * 11 + 3, cy * 17 + cz * 71);
        const h3 = hash(cz * 19 + cx, cy * 23 + 9);
        const dx = cx + h1 - q[0];
        const dy = cy + h2 - q[1];
        const dz = cz + h3 - q[2];
        const d = dx * dx + dy * dy + dz * dz;
        if (d < f1) {
          f2 = f1;
          f1 = d;
          id = h1;
        } else if (d < f2) f2 = d;
      }
  return [Math.sqrt(f1), Math.sqrt(f2), id];
}

function shadeBall(p: V3, rd: V3): Sample {
  const e = 0.003;
  const a = ballD([p[0] + e, p[1] - e, p[2] - e]);
  const b = ballD([p[0] - e, p[1] - e, p[2] + e]);
  const c0 = ballD([p[0] - e, p[1] + e, p[2] - e]);
  const d = ballD([p[0] + e, p[1] + e, p[2] + e]);
  const n = norm([a - b - c0 + d, -a - b + c0 + d, -a + b - c0 + d]);
  const wq = 0.35 * (fbm(p[0] * 3 + 1, p[1] * 3 + p[2] * 2, 2) - 0.5);
  const q: V3 = [(p[0] - BALL[0]) * 2.3 + wq, (p[1] - BALL[1]) * 2.3 - wq, (p[2] - BALL[2]) * 2.3 + wq];
  const [f1, f2, cid] = cells(q);
  const gap = f2 - f1;
  // the cracks: wide and white-hot low and towards us, thin and red over the top where the crust is thicker
  const wide = 0.1 + 0.14 * smooth(0.5, -0.6, n[2]) + 0.06 * vnoise(q[0] * 2, q[2] * 2);
  const crack = smooth(wide, wide * 0.3, gap);
  const heat = smooth(wide * 2.6, 0, gap);
  // the plates: black-brown crust, their faces a little domed (darker in the middle), glowing red near the cracks
  let plate: RGB = lerp3(hx('#3a1a10'), hx('#552818'), cid);
  plate = mul3(plate, 0.7 + 0.45 * fbm(q[0] * 4, q[1] * 4 + q[2] * 3, 3));
  // pits and vesicles in the crust
  if (vnoise(q[0] * 14 + q[2] * 5, q[1] * 14) > 0.78) plate = mul3(plate, 0.55);
  // its edge turned up and glowing where a plate lifts off the crack
  plate = add3(plate, [120, 30, 8], smooth(0.5, 0.05, gap) * 0.6);
  // the night's fill on the plates' tops, and the snow's cold bounce from below
  const fill = 0.25 + 0.5 * Math.max(0, n[2]);
  let c: RGB = mul3(plate, 0.6 + fill * 0.5);
  c = add3(c, [70, 90, 150], 0.12 * Math.max(0, n[2]) + 0.08 * Math.max(0, -n[1]));
  // the plates' glowing edges
  c = add3(c, [240, 70, 14], heat * 1.1 + 0.25 * smooth(0.2, -0.8, n[2]));
  // a rim of firelight from the flames above on the plates' upper edges
  const nv = Math.max(0, -dot(n, rd));
  c = add3(c, [255, 140, 50], (1 - nv) ** 3 * 0.9);
  // the crack: the molten core, white-yellow where wide, orange at the edges
  const core: RGB = lerp3([255, 120, 20], [255, 246, 200], smooth(0.2, 0.9, crack) * (0.5 + 0.5 * smooth(0.4, -0.5, n[2])));
  c = lerp3(c, core, crack);
  // a gloss on the crust
  const rf = reflect(rd, n);
  c = add3(c, [150, 170, 230], 0.12 * smooth(0.88, 0.99, rf[2]) * (1 - crack));
  return { id: 30, c };
}

function sample(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const t = march(sdf, EYE, rd, 4, 60, 0.0008, 220);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  sdf(p);
  const id = DD[1];
  if (id === 30) return shadeBall(p, rd);
  return shadeSnow(p, rd, id);
}

/** Ink: bold round the fireball, fine round the lumps, a hair where the snow meets the sky. */
function inkW(a: number, b: number): number {
  if (a === 30 || b === 30) return a === 0 || b === 0 ? 1.1 : 1.6;
  if (a === 0 || b === 0) return 1.2;
  if (a === 20 || b === 20) return 0.9;
  return 0;
}

// ——— the night: the sky, the stars and the ridge, per pixel ———

/** The ridge's line (two ranges: far and near) at x. */
const peak = (x: number, at: number, h: number, w: number): number => h * Math.max(0, 1 - Math.abs(x - at) / w) ** 1.3;
const farRidge = (x: number): number => 92 - peak(x, 96, 58, 120) - peak(x, 212, 30, 70) - peak(x, 430, 50, 110) - peak(x, 532, 34, 70) + 5 * (fbm(x * 0.05, 1, 3) - 0.5) + 2.5 * (vnoise(x * 0.25, 4) - 0.5);
const nearRidge = (x: number): number => 112 - peak(x, 20, 40, 110) - peak(x, 560, 36, 100) - peak(x, 330, 10, 90) + 6 * (fbm(x * 0.03 + 9, 2, 3) - 0.5) + 2 * (vnoise(x * 0.3, 8) - 0.5);

function nightPx(x: number, y: number, o: Float32Array): void {
  // the sky: deep navy, lighter low, warmed a touch over the fire
  let c: RGB = lerp3(hx('#050816'), hx('#18224a'), smooth(0, 110, y));
  c = add3(c, [60, 26, 10], 0.5 * Math.exp(-(len2((x - 280) / 160, (y - 120) / 70) ** 2)));
  // stars: small, a few bright ones with a soft halo
  const sx = Math.floor(x / 3);
  const sy = Math.floor(y / 3);
  const hs = hash(sx + 11, sy * 3 + 1);
  if (hs > 0.962 && y < 92) {
    const px = sx * 3 + 1.5 + (hash(sx, sy) - 0.5) * 2;
    const py = sy * 3 + 1.5 + (hash(sy, sx) - 0.5) * 2;
    const d = len2(x - px, y - py);
    const b = hs > 0.995 ? 1.4 : 0.6;
    c = add3(c, [220, 230, 255], b * smooth(1.3, 0.2, d) * smooth(100, 50, y));
  }
  // the far range: snow faces in starlight, dark rock in their gullies
  const fr = farRidge(x);
  if (y > fr) {
    const g = fbm(x * 0.09, y * 0.03, 4);
    const face = smooth(0.42, 0.58, g + 0.3 * Math.sin(x * 0.16 + 6 * fbm(x * 0.02, y * 0.02, 2)) * smooth(fr, fr + 40, y));
    c = lerp3(hx('#18203e'), hx('#4a5a8a'), face * smooth(fr + 30, fr, y) * 0.9 + 0.1);
    if (y < fr + 1.2) c = mul3(c, 0.7);
  }
  // the near range: darker, its face catching a little of the fire low in the middle
  const nr = nearRidge(x);
  if (y > nr) {
    const g = fbm(x * 0.05 + 3, y * 0.09, 4);
    const face = smooth(0.45, 0.6, g + 0.2 * Math.sin(x * 0.05 - y * 0.1));
    c = lerp3(hx('#0b1024'), hx('#2c3866'), face * 0.8);
    c = add3(c, [90, 40, 14], 0.6 * Math.exp(-(((x - 280) / 150) ** 2)) * smooth(nr, nr + 40, y));
    if (y < nr + 1.4) c = mul3(c, 0.55);
  }
  put(o, c);
}

// ——— the steam ———

interface Puff {
  x: number;
  y: number;
  r: number;
  z: number;
}
const rnd = (i: number, k: number): number => hash(i * 7 + 3, k * 13 + 1);
const BALL_C = CAM.proj(BALL);
const BALL_R = (CAM.proj([BR, 0, BALL[2]])[0] - BALL_C[0]) * 1.0;
/** Billows rising off the melt behind the ball, drifting up and to the right. */
const STEAM: Puff[] = Array.from({ length: 18 }, (_, i) => {
  const side = i % 2 ? 1 : -1;
  const t = Math.floor(i / 2) / 8;
  return {
    x: BALL_C[0] + side * (BALL_R * (0.65 + 0.35 * rnd(i, 1))) + t * 40 + (rnd(i, 2) - 0.5) * 26,
    y: BALL_C[1] - 6 - t * 92 - rnd(i, 3) * 10,
    r: 10 + t * 13 + rnd(i, 4) * 6,
    z: rnd(i, 5),
  };
});

function steamPx(x: number, y: number, o: Float32Array): void {
  let best = -1;
  let bz = -1e9;
  let nx = 0;
  let ny = 0;
  let nz = 0;
  let edge = 0;
  for (let i = 0; i < STEAM.length; i++) {
    const p = STEAM[i];
    const dx = x - p.x;
    const dy = y - p.y;
    if (Math.abs(dx) > p.r * 1.2 || Math.abs(dy) > p.r * 1.2) continue;
    const a = Math.atan2(dy, dx);
    const rr = p.r * (1 + 0.08 * Math.sin(a * 5 + i) + 0.05 * Math.sin(a * 9 + i * 2));
    const d2 = dx * dx + dy * dy;
    if (d2 >= rr * rr) continue;
    const h = Math.sqrt(rr * rr - d2);
    const zz = p.z * 40 + h;
    if (zz > bz) {
      bz = zz;
      best = i;
      nx = dx / rr;
      ny = dy / rr;
      nz = h / rr;
      edge = rr - Math.sqrt(d2);
    }
  }
  if (best < 0) return;
  const bmp = fbm(x * 0.16 + best, y * 0.16, 3) - 0.5;
  const n = norm([nx + bmp * 0.4, ny + bmp * 0.4, nz]);
  // lit from the fireball below it
  const lx = BALL_C[0] - x;
  const ly = BALL_C[1] - y;
  const ll = len2(lx, ly) + 1e-6;
  const l = (n[0] * lx) / ll + (n[1] * ly) / ll;
  const near = Math.exp(-ll / 130);
  const fire = sat((l + 0.1) / 0.3) * near;
  const top = sat((-n[1] + 0.3) / 0.8);
  let c: RGB = lerp3([84, 98, 146], [184, 196, 230], top * 0.85);
  c = add3(c, [255, 140, 60], fire * 1.25 * sat(0.4 + n[1]));
  c = lerp3(c, [40, 46, 76], 0.3 * sat(1 - edge * 0.4));
  const thin = sat(edge * 0.9);
  // thinning as it rises
  const fade = smooth(-10, 60, y);
  put(o, c, thin * 0.88 * fade);
}

// ——— the crown and the droplets: 2D metaballs ———

interface Goo {
  x: number;
  y: number;
  r: number;
  /** 0 slush, 1 burning */
  hot: number;
  /** +1 the crown's back (we see its inner face, lit), -1 its front (its outer face, lit only on its rim) */
  side: number;
}

/** The crown: a sheet of slush thrown up round the back of the lip (we see its inner face, lit by the fireball), its
 *  top torn into fingers, each finger throwing off a burning drop. Nothing tall in front: the lip stays clear. */
function crown(): Goo[] {
  const out: Goo[] = [];
  const N = 70;
  for (let i = 0; i <= N; i++) {
    const a = -0.24 * Math.PI + (i / N) * 1.48 * Math.PI;
    // tallest at the sides (a splash's wings either side of the ball), lower behind, nothing in front
    const sa = Math.sin(a);
    const env = sat(0.55 + 0.45 * Math.abs(Math.cos(a)) ** 1.5 - 0.3 * Math.max(0, -sa) * 0) * smooth(-0.72, -0.35, sa);
    const finger = Math.max(0, Math.sin(i * 1.7 + 0.5)) ** 3 * (0.6 + 0.6 * rnd(i, 22));
    const Lh = env * (0.42 + 0.2 * (vnoise(i * 0.35, 3) - 0.5) + 0.5 * finger);
    if (Lh < 0.05) continue;
    const r0 = RC * 0.97;
    const z0 = hgt(Math.cos(a) * r0, Math.sin(a) * r0) - 0.06;
    const M = 8;
    const side = sa > 0 ? 1 : -1;
    for (let j = 0; j <= M; j++) {
      const t = j / M;
      const rr = r0 + 0.5 * Lh * t * t;
      const z = z0 + Lh * t;
      const [sx, sy] = CAM.proj([Math.cos(a) * rr, Math.sin(a) * rr, z]);
      const w = 0.08 - 0.035 * t * (finger > 0.3 ? 1.4 : 0.7);
      const pr = (885 * w) / (14 + sa * rr * 0.955);
      out.push({ x: sx, y: sy, r: pr, hot: 0, side });
    }
    if (finger > 0.45) {
      const rr = r0 + 0.75 * Lh;
      const [sx, sy] = CAM.proj([Math.cos(a) * rr, Math.sin(a) * rr, z0 + Lh * 1.3 + 0.07]);
      out.push({ x: sx, y: sy, r: 3.4 + 2 * rnd(i, 24), hot: 1, side });
    }
  }
  return out;
}

/** Droplets in flight: thrown off the crown on arcs out to the ring, each a burning bead trailing smaller beads. */
const FLY: Goo[] = (() => {
  const out: Goo[] = [];
  const picks = [1, 4, 6, 9, 12, 15];
  for (let k = 0; k < picks.length; k++) {
    const f = FLAMES[picks[k] % FLAMES.length];
    const a = Math.atan2(f.y, f.x);
    const R1 = len2(f.x, f.y);
    const s0 = 0.55 + 0.25 * rnd(k, 31);
    for (let j = 0; j < 5; j++) {
      const s = s0 - j * 0.07;
      const r = RC + (R1 - RC) * s;
      const z = hgt(Math.cos(a) * r, Math.sin(a) * r) * s + (hgt(Math.cos(a) * RC, Math.sin(a) * RC) + 0.4) * (1 - s) + 0.95 * Math.sin(Math.PI * s);
      const [sx, sy] = CAM.proj([Math.cos(a) * r, Math.sin(a) * r, z]);
      out.push({ x: sx, y: sy, r: (3.4 + 1.6 * rnd(k, 32)) * (1 - j * 0.17), hot: 1, side: 1 });
    }
  }
  return out;
})();

function gooPx(balls: Goo[]): (x: number, y: number, o: Float32Array) => void {
  const T = 0.26;
  return (x, y, o) => {
    let F = 0;
    let gx = 0;
    let gy = 0;
    let Fh = 0;
    let side = 0;
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      const R = b.r * 1.64;
      const dx = x - b.x;
      const dy = y - b.y;
      if (Math.abs(dx) > R || Math.abs(dy) > R) continue;
      const q = (dx * dx + dy * dy) / (R * R);
      if (q >= 1) continue;
      const m = 1 - q;
      const wgt = m * m * m;
      const dw = (-6 * m * m) / (R * R);
      Fh += wgt * b.hot;
      side += wgt * b.side;
      F += wgt;
      gx += dw * dx;
      gy += dw * dy;
    }
    if (F < T - 0.05) return;
    const g = Math.sqrt(gx * gx + gy * gy) + 1e-6;
    const dist = (F - T) / g;
    const cover = sat(dist / 0.8 + 0.5);
    if (cover <= 0) return;
    const h = Math.sqrt(Math.max(1e-4, F - T));
    const n = norm([(gx / (2 * h)) * 6, (gy / (2 * h)) * 6, 1]);
    const hot = Fh / F;
    const back = side > 0;
    // the fireball's light: from in front for the crown's back, from behind for its front (a rim only)
    const lx = BALL_C[0] - x;
    const ly = BALL_C[1] - y;
    const ll = len2(lx, ly) + 1e-6;
    const L = norm([lx / ll, ly / ll, back ? 0.9 : -0.5]);
    const l = dot(n, L);
    let c: RGB;
    if (hot > 0.5) {
      c = lerp3([255, 110, 20], [255, 240, 180], smooth(0.2, 0.7, h));
    } else {
      const key = sat((l + 0.05) / 0.2) * (0.4 + 0.6 * Math.max(0, l));
      const near = 1.6 * Math.exp(-ll / 170);
      c = lerp3([52, 72, 140], [96, 122, 190], Math.max(0, -n[1]) * 0.6);
      c = lerp3(c, [255, 196, 110], sat(key * near * (back ? 0.95 : 0.8)));
      c = add3(c, [255, 120, 40], 0.25 * key * near);
      // wet: a hot glint
      const sp = Math.max(0, dot(n, norm([L[0], L[1], L[2] + 1]))) ** 40;
      c = add3(c, [255, 230, 180], sp * 1.2 * near);
    }
    c = lerp3(c, hx(INK), smooth(1.4, 0.8, dist) * (hot > 0.5 ? 0.5 : 1));
    put(o, c, cover);
  };
}

// ——— the flames ———

/** One flame at (x, y) on the card, `h` tall, its flicker phase `ph`, scaled `k`: a teardrop tongue with a forked tip,
 *  red at its edge, orange, a yellow heart, white at its foot; a thin dark-red line round it. */
function flame(ctx: Ctx, x: number, y: number, h: number, ph: number, k = 1, a = 1, tint = 0.5): void {
  if (a <= 0.01) return;
  const hh = h * k;
  const w = hh * (0.36 + 0.12 * tint);
  const sway = Math.sin(ph) * w * 0.25 + (tint - 0.5) * w * 0.6;
  const path = (s: number): Path2D => {
    const p = new Path2D();
    const ww = w * s;
    const ht = hh * (0.5 + 0.5 * s);
    p.moveTo(x - ww, y);
    p.bezierCurveTo(x - ww * 1.15, y - ht * 0.45, x - ww * 0.3 + sway * 0.5, y - ht * 0.6, x - ww * 0.2 + sway, y - ht * 0.85);
    p.quadraticCurveTo(x - ww * 0.05 + sway * 1.3, y - ht * 0.72, x + sway * 1.4, y - ht);
    p.quadraticCurveTo(x + ww * 0.35 + sway, y - ht * 0.62, x + ww * 0.55 + sway * 0.6, y - ht * 0.7);
    p.bezierCurveTo(x + ww * 0.9, y - ht * 0.4, x + ww * 1.15, y - ht * 0.2, x + ww, y);
    p.quadraticCurveTo(x, y + ww * 0.35, x - ww, y);
    p.closePath();
    return p;
  };
  ctx.save();
  ctx.globalAlpha = a;
  const outer = path(1);
  ctx.fillStyle = tint > 0.6 ? '#d8300a' : tint < 0.3 ? '#f05a14' : '#e8400c';
  ctx.fill(outer);
  ctx.strokeStyle = '#5a1006';
  ctx.lineWidth = Math.max(0.8, hh * 0.035);
  ctx.stroke(outer);
  ctx.fillStyle = '#ff9a1e';
  ctx.fill(path(0.68));
  ctx.fillStyle = tint < 0.3 ? '#fff0a0' : '#ffe070';
  ctx.fill(path(0.42 + 0.1 * (0.5 - tint)));
  ctx.fillStyle = '#fffbe8';
  ctx.beginPath();
  ctx.ellipse(x, y - hh * 0.1, w * 0.22, hh * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A flame's place on the card: its foot and its height (card units). */
const FLAME_AT = FLAMES.map((f) => {
  const [x, y] = CAM.proj([f.x, f.y, f.z]);
  const [, y2] = CAM.proj([f.x, f.y, f.z + f.s]);
  return { x, y, h: y - y2, f };
});

/** One of the ring's flames: its melt pit (a dark wet hole with a hot rim), its glow on the snow, and a cluster of
 *  tongues (a tall one and two short ones leaning out), scaled `k`, at strength `a`, flickered by `ph`. */
function tuft(ctx: Ctx, q: (typeof FLAME_AT)[number], k: number, a: number, ph: number): void {
  const { x, y, h, f } = q;
  const w = h * 0.5;
  if (a >= 1) {
    ctx.fillStyle = rgba('#1a0c0c', 0.85);
    ctx.beginPath();
    ctx.ellipse(x, y + 1, w * 0.62, w * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba('#ffb060', 0.8);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.strokeStyle = rgba('#2a2026', 0.35);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(x, y + 1, w * 0.95, w * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  glowFast(ctx, x, y - h * 0.3, h * 2.4 * k, '#ff8a2a', 0.42 * a);
  const sd = f.seed * 1.7 + ph;
  const tn = rnd(f.seed, 83);
  if (rnd(f.seed, 84) > 0.3) flame(ctx, x - w * 0.42, y + 0.5, h * (0.4 + 0.25 * rnd(f.seed, 81)), sd + 2, k, a, sat(tn + 0.2));
  if (rnd(f.seed, 85) > 0.4) flame(ctx, x + w * 0.4, y + 0.5, h * (0.35 + 0.25 * rnd(f.seed, 82)), sd + 4, k, a, sat(tn - 0.2));
  flame(ctx, x, y + 1, h * (0.8 + 0.4 * rnd(f.seed, 86)), sd, k, a, tn);
}

/** The ring's flames, far ones first; each with a glow on the snow round it and a wisp of smoke. */
function ring(ctx: Ctx, far: boolean, k = 1): void {
  const order = [...FLAME_AT].filter((q) => (q.f.y > 0.4) === far).sort((a, b) => a.y - b.y);
  for (const q of order) tuft(ctx, q, k, 1, 0);
}

/** The way the fire streams back off the ball (up and to the left, where it came from), on the card. */
const TRAIL0: [number, number] = [168, 58];
const STREAM: [number, number] = (() => {
  const dx = TRAIL0[0] - BALL_C[0];
  const dy = TRAIL0[1] - BALL_C[1];
  const l = len2(dx, dy);
  return [dx / l, dy / l];
})();

/** The fire's field at (x, y): 1 at its heart … 0 at its edge (negative outside): the ball wrapped in fire, streaming
 *  back along STREAM in a tapering plume, its edge torn into tongues by a turbulence carried back along the stream. */
function fireField(x: number, y: number): number {
  const dx = x - BALL_C[0];
  const dy = y - BALL_C[1];
  const s = dx * STREAM[0] + dy * STREAM[1];
  const t = -dx * STREAM[1] + dy * STREAM[0];
  const R = BALL_R;
  // the turbulence: noise flowing back along the stream, stronger further back
  const wob = (fbm(s * 0.05 - 3, t * 0.08 + 5, 3) - 0.5) * (0.25 + 0.5 * sat(s / (1.6 * R)));
  const w0 = 1.12 * R;
  if (s < -0.7 * R) return -1;
  // tongues: the plume torn into fingers of different lengths streaming back
  const ph = (t / w0) * Math.PI * 2.6 + 0.8 * fbm(s * 0.02, t * 0.02, 2);
  const finger = 0.5 + 0.5 * Math.cos(ph);
  const len = 2.6 * R * (0.42 + 0.58 * finger ** 0.8) * (0.85 + 0.3 * vnoise(Math.round(ph / Math.PI / 2) * 3.1, 1));
  const across = s <= 0 ? Math.sqrt(Math.max(0, 1 - (s * s * 0.5) / (w0 * w0))) : 1;
  if (s > len) return -1;
  const f = 1 - Math.abs(t) / (w0 * across) - (s > 0 ? (s / len) ** 1.4 : 0);
  // only on the ball's side turned to the stream (it doesn't reach round under the ball)
  const front = smooth(-0.7 * R, 0.0, s);
  return (f + wob) * front - (1 - front) * 0.2;
}

/** The plume per pixel: `over` is the part over the ball's own disc (its tongues licking over its rim), else the part
 *  round and behind it. White-hot at its heart, yellow, orange, red at the edge, a dark-red line round it. */
function plumePx(over: boolean): (x: number, y: number, o: Float32Array) => void {
  return (x, y, o) => {
    const d = len2(x - BALL_C[0], y - BALL_C[1]);
    if (over && d > BALL_R) return;
    const F = fireField(x, y);
    if (F <= -0.02) return;
    let a = sat(F / 0.04);
    if (over) {
      // over the ball only near its rim on the stream's side, thinning inward
      const s = ((x - BALL_C[0]) * STREAM[0] + (y - BALL_C[1]) * STREAM[1]) / BALL_R;
      a *= smooth(0.6, 0.92, d / BALL_R) * smooth(-0.1, 0.4, s) * smooth(0.0, 0.25, F);
      if (a <= 0) return;
    }
    const T = sat(F * 1.25 + 0.06 * (vnoise(x * 0.3, y * 0.3) - 0.5));
    let c: RGB =
      T < 0.18
        ? lerp3(hx('#8a1a08'), hx('#e2420e'), T / 0.18)
        : T < 0.45
          ? lerp3(hx('#e2420e'), hx('#ff9420'), (T - 0.18) / 0.27)
          : T < 0.75
            ? lerp3(hx('#ff9420'), hx('#ffdc5a'), (T - 0.45) / 0.3)
            : lerp3(hx('#ffdc5a'), hx('#fff8e2'), (T - 0.75) / 0.25);
    // the edge's line
    c = lerp3(c, hx('#4a0c06'), smooth(0.05, 0.0, F) * 0.85);
    put(o, c, a);
  };
}

/** The trail: a short smoky streak down from the upper left into the plume, embers along it. */
function trail(ctx: Ctx): void {
  const [cx, cy] = BALL_C;
  const tx = cx - BALL_R * 0.55;
  const ty = cy - BALL_R * 0.6;
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const x = TRAIL0[0] + (tx - TRAIL0[0]) * t + (rnd(i, 51) - 0.5) * 6;
    const y = TRAIL0[1] + (ty - TRAIL0[1]) * t + (rnd(i, 52) - 0.5) * 6;
    const r = 6 + 14 * t;
    const g = ctx.createRadialGradient(x + r * 0.3, y + r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, rgba('#ff9a50', 0.25 + 0.5 * t));
    g.addColorStop(0.5, rgba('#4a4a66', 0.35 + 0.3 * t));
    g.addColorStop(1, rgba('#2a3050', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 14; i++) {
    const t = rnd(i, 53);
    const x = TRAIL0[0] + (tx - TRAIL0[0]) * t + (rnd(i, 54) - 0.5) * 24;
    const y = TRAIL0[1] + (ty - TRAIL0[1]) * t + (rnd(i, 55) - 0.5) * 24;
    ctx.fillStyle = rgba(t > 0.5 ? '#ffd070' : '#ff7a2a', 0.9);
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + 1.4 * rnd(i, 56), 0, Math.PI * 2);
    ctx.fill();
  }
}

// ——— the layers ———

const L = keyLight({ x: BALL_C[0], y: BALL_C[1], col: '#ff9a3a', reach: 360, dark: '#060818', fill: '#263464', hot: '#fff2d0' });

function traced(ctx: Ctx, see: number, box: { x: number; y: number; w: number; h: number }): void {
  SEE = see;
  traceSolid(ctx, box, 2, sample, inkW, hex(INK), 40);
  SEE = 0;
}

const PLUME_BOX = { x: 70, y: 8, w: 320, h: 240 };
const BALL_BOX = { x: Math.floor(BALL_C[0] - BALL_R - 6), y: Math.floor(BALL_C[1] - BALL_R - 6), w: Math.ceil(BALL_R * 2 + 12), h: Math.ceil(BALL_R * 2 + 12) };

export const FIREBALL_CARD: CardSceneSpec = {
  id: 'fireball',
  frame: 'window',
  motion: 'idle',
  focus: { x: 280, y: 160, r: 120 },
  budget: RARE_BUDGET,
  layers: [
    {
      id: 'world',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, nightPx);
        traced(ctx, 1, { x: 0, y: 60, w: W, h: H - 60 });
        trail(ctx);
        pixels(ctx, { x: 120, y: 0, w: 340, h: BALL_C[1] + 40 }, steamPx, 2);
        pixels(ctx, { x: 40, y: 40, w: 480, h: 200 }, gooPx(crown()), 2);
        ring(ctx, true);
        glowFast(ctx, BALL_C[0], BALL_C[1], BALL_R * 2.6, '#ff7a20', 0.5);
        pixels(ctx, PLUME_BOX, plumePx(false), 2);
        // (the near flames and the drops in flight stand clear of the ball, so they go under its sprite)
        pixels(ctx, { x: 40, y: 40, w: 480, h: 220 }, gooPx(FLY), 2);
        ring(ctx, false);
      },
    },
    {
      id: 'ball',
      motion: 'sprite',
      box: BALL_BOX,
      draw: (ctx) => {
        traced(ctx, 2, BALL_BOX);
        pixels(ctx, BALL_BOX, plumePx(true), 2);
        glowFast(ctx, BALL_C[0], BALL_C[1] + BALL_R * 0.3, BALL_R * 1.0, '#ffd080', 0.2);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.06, cool: 0.1, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.55),
};

registerCardScene(
  FIREBALL_CARD,
  rareLive({
    loop: 5,
    at: 1.6,
    dur: 2.2,
    sprites: { ball: 1 },
    setup(k) {
      const ball = k.sprite('ball');
      ball.pivot = [BALL_C[0], BALL_C[1] + BALL_R * 0.6];
      return {
        beat(u) {
          // the core swells as it pulses, and eases back
          const g = bump(u, 0.18);
          ball.scaleX = ball.scaleY = 1 + 0.08 * g;
        },
        draw(ctx, u) {
          // the core pulses: the cracks and the glow swell and ease back
          const g = bump(u, 0.18);
          glowFast(ctx, BALL_C[0], BALL_C[1], BALL_R * (1.6 + 1.2 * g), '#ff8a2a', 0.32 * g);
          glowFast(ctx, BALL_C[0], BALL_C[1] + BALL_R * 0.35, BALL_R * 0.8, '#ffd070', 0.3 * g);
          // a pulse of light out across the snow
          glowFast(ctx, BALL_C[0], BALL_C[1] + BALL_R * 0.9, BALL_R * 4.2, '#ff9a40', 0.16 * g);
          // the ring's flames flare one after another, out from the lip
          for (const q of FLAME_AT) {
            const v = sat((u - 0.14 - q.f.ord * 0.56) / 0.26);
            const a = bump(v, 0.3);
            if (a <= 0.01) continue;
            glowFast(ctx, q.x, q.y - q.h * 0.4, q.h * 2.6, '#ff9a3a', 0.3 * a);
            // the far ones stay behind the ball
            ctx.save();
            if (q.f.y > 0.4) {
              const clip = new Path2D();
              clip.rect(0, 0, W, H);
              clip.arc(BALL_C[0], BALL_C[1], BALL_R + 1, 0, Math.PI * 2);
              ctx.clip(clip, 'evenodd');
            }
            tuft(ctx, q, 1 + 0.85 * a, a * 0.95, u * 6);
            ctx.restore();
          }
          // the steam puffs up off the melt
          const s = sat((u - 0.2) / 0.8);
          if (s > 0) {
            const a = rise(s, 0.12) * (1 - s) ** 1.5;
            for (let i = 0; i < 8; i++) {
              const x = BALL_C[0] + (rnd(i, 61) - 0.5) * BALL_R * 2.2 + s * 20;
              const y = BALL_C[1] - BALL_R * 1.15 - s * 80 * (0.6 + 0.4 * rnd(i, 62));
              const r = (12 + 14 * s) * (0.7 + 0.5 * rnd(i, 63));
              const gr = ctx.createRadialGradient(x, y + r * 0.4, r * 0.1, x, y, r);
              gr.addColorStop(0, rgba('#ffd0a0', a * 0.85));
              gr.addColorStop(0.55, rgba('#a8b0d0', a * 0.7));
              gr.addColorStop(1, rgba('#6a7094', 0));
              ctx.fillStyle = gr;
              ctx.beginPath();
              ctx.arc(x, y, r, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        },
      };
    },
  }),
);
