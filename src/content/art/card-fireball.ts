// Fireball's card (Rare; the re-pitch gate's FB16, the snow crater, Rare re-pitch run 2, 2026-12-22; its fire and its
// crash to Tron's note in Rare fix run E). The card hits one foot and the ones near it, then burns them, so: one
// strike. On a snowy night in a mountain pass a fireball (a molten core under a crackled, glowing crust) has just come
// down into deep snow. It has blasted a crater, thrown up a crown of slush and burning droplets round its lip, and
// every droplet that has landed burns on as a little fire in the snow, in a ring round the crater (the splash's
// reach). Steam rises off the melt. No foot, no tracks.
//
// Lit by one key: the fireball. Its orange-gold light falls on the snow round it, and every lump and the crater's lip
// throw crisp shadows outward, away from it. The night is a cold blue fill: a dark ridge and a few stars. The ring's
// little fires light the snow round each of them.
//
// Far to near: the sky, the stars and the ridge (per pixel); the snowfield, the crater and its lumps (traced with
// march.ts, lit from the fireball with its shadows); the steam; the back of the crown; the ring's melt pits; the front
// of the crown and the droplets in flight. Over them the fire and the ball: the far ring fires, the ball's fire
// streaming back up the way it came, the ball (traced and inked: its crust plates and glowing cracks), the flames
// licking over its face, the near ring fires. The fire is fx.ts's fireJet and fireRow (Apocalypse's meteors and
// burning city, Wildfire's matches, Grease Fire's), laid over with cardLive's fireOver: live it burns all through the
// loop, the still holds one moment of it.
//
// The loop (6 s, top): the fire never stops. Once a loop the crash plays: the ball sinks into the melt and goes under
// in a hiss of steam, the next comes down the short diagonal from up the trail (kindling in its own light), crashes
// into the crater (squash, flash, a splash of burning beads out to the ring), the ring's fires catch and flare one
// after another outward, a gout of steam, and it settles back to the still.

import { type CardSceneSpec } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { fireOver, loopRate } from '../../art/scene/cardLive';
import { billows, fireJet, fireRow } from '../../art/scene/fx';
import { keyLight } from '../../art/scene/keyLight';
import { glowFast } from '../../art/scene/kit';
import { type Sample, type V3, camera, dot, march, norm, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth, vnoise } from '../../art/scene/pixels';
import { RARE_BUDGET, bump, rise, spring } from '../../art/scene/rare';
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

// ——— the fire ———
// The fire is fx.ts's (fireJet and fireRow: billows of flame rolling out and cooling from white to deep red, periodic
// in their phase), the same fire as Apocalypse's meteors and burning city, Wildfire's matches and Dragon's breath:
// live it burns all through the loop, the still holds it at one moment.

const C = cardCache('fireball');
/** The fire's billows: the card's own (counted in its budget, let go with its caches), small (a texel a unit). */
const BILLOWS = { cache: C.map<string, HTMLCanvasElement[]>(), size: 48 };
/** The ball's fire (white-hot at the ball) and the ring's (no white heart: small fires on the snow). */
const FIRE = ['#fffbe8', '#ffe08a', '#ffb040', '#ff7a1c', '#e0401a', '#a01e10'];
const RING_FIRE = FIRE.slice(1);
/** The smoke fireJet rolls off the trail. */
const SMOKE = '#1c1012';

/** The fire laid over the snow (cardLive's fireOver: on its own canvas, so it keeps its reds over the lit snow), over
 *  where it burns (the ring and the ball's plume). */
const fireLayer = fireOver({ x: 20, y: 0, w: 520, h: 262 });

/** A flame's place on the card: its foot and its height (card units). */
const FLAME_AT = FLAMES.map((f) => {
  const [x, y] = CAM.proj([f.x, f.y, f.z]);
  const [, y2] = CAM.proj([f.x, f.y, f.z + f.s]);
  return { x, y, h: y - y2, f };
});
type FlameAt = (typeof FLAME_AT)[number];

/** A ring flame's melt pit: a dark wet hole with a hot rim and a soot ring (in the world: it stays put). */
function pit(ctx: Ctx, q: FlameAt): void {
  const { x, y, h } = q;
  const w = h * 0.5;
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

/** The ring's pits, far ones first. */
function pits(ctx: Ctx, far: boolean): void {
  for (const q of FLAME_AT.filter((q) => (q.f.y > 0.4) === far).sort((a, b) => a.y - b.y)) pit(ctx, q);
}

/** One ring flame burning in its pit at phase ph (periodic), `k` its size (1 at rest, more as it flares), `a` its
 *  strength: its glow on the snow, then a small fireRow of two or three flames. */
function ringFire(ctx: Ctx, q: FlameAt, ph: number, k = 1, a = 1): void {
  const { x, y, h, f } = q;
  const hh = h * 1.75 * k;
  const ww = h * (0.42 + 0.1 * rnd(f.seed, 81)) * (0.8 + 0.2 * k);
  fireRow(ctx, x - ww, x + ww, y + 1.5, hh, ph, { n: rnd(f.seed, 84) > 0.45 ? 3 : 2, a: 1.15 * a, seed: f.seed + 3, cols: RING_FIRE, billows: BILLOWS });
}

/** The ring's fires' glow on the snow round each (on the card itself, not the fire's own canvas: light that adds). */
function ringGlows(ctx: Ctx, k: (q: FlameAt) => number = () => 1): void {
  for (const q of FLAME_AT) {
    const f = k(q);
    const hh = q.h * 1.75 * (1 + 0.4 * (f - 1));
    glowFast(ctx, q.x, q.y - hh * 0.25, hh * 1.5, '#ff8a2a', 0.36 * (0.8 + 0.2 * f));
  }
}

/** The ring's fires, far ones (behind the ball) or near ones, each at its own phase of `ph`; `k(q)`: its size now. */
function ringFires(ctx: Ctx, far: boolean, ph: number, k: (q: FlameAt) => number = () => 1): void {
  for (const q of FLAME_AT.filter((q) => (q.f.y > 0.4) === far).sort((a, b) => a.y - b.y)) ringFire(ctx, q, (ph + rnd(q.f.seed, 87)) % 1, k(q));
}

/** The way the fire streams back off the ball (up and to the left, where it came from), on the card. */
const TRAIL0: [number, number] = [168, 58];
const STREAM: [number, number] = (() => {
  const dx = TRAIL0[0] - BALL_C[0];
  const dy = TRAIL0[1] - BALL_C[1];
  const l = len2(dx, dy);
  return [dx / l, dy / l];
})();
const STREAM_ANG = Math.atan2(STREAM[1], STREAM[0]);
/** At rest its fire leans back the way it came and rises (the heat): between the stream and straight up. */
const REST_ANG = STREAM_ANG * 0.7 + (-Math.PI / 2) * 0.3;

/** The ball's fire at (x, y), radius R, streaming back along `ang`, phase ph: the tail (smoke rolling off its far
 *  end), and flames off its leading side swept back round both sides of it (both behind it); `m` draws the tail out
 *  (in flight). */
function ballFire(ctx: Ctx, x: number, y: number, R: number, ang: number, ph: number, a = 1, m = 1): void {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  fireJet(ctx, x + ca * R * 0.15, y + sa * R * 0.15, ang, R * 2.5 * m, R * 1.25, R * (1.2 + 0.3 * (m - 1)), ph, { cols: FIRE, n: 26, smoke: 0.4, a, stretch: 0.8, rise: R * 0.5, seed: 7, billows: BILLOWS });
  fireJet(ctx, x - ca * R * 0.45, y - sa * R * 0.45, ang, R * 1.5 * (0.8 + 0.2 * m), R * 1.05, R * 1.05, (ph * 2) % 1, { cols: FIRE, n: 16, a: a * 0.8, stretch: 0.5, rise: R * 0.2, seed: 19, billows: BILLOWS });
}
/** The flames licking over its face from its leading side (in front of it), thinner, swept back. */
function ballLick(ctx: Ctx, x: number, y: number, R: number, ang: number, ph: number, a = 1): void {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  fireJet(ctx, x - ca * R * 0.35, y - sa * R * 0.35, ang, R * 1.05, R * 0.55, R * 0.7, (ph * 2 + 0.5) % 1, { cols: FIRE, n: 12, a: a * 0.42, stretch: 0.4, seed: 23, billows: BILLOWS });
}

// ——— the layers ———

const L = keyLight({ x: BALL_C[0], y: BALL_C[1], col: '#ff9a3a', reach: 360, dark: '#060818', fill: '#263464', hot: '#fff2d0' });

function traced(ctx: Ctx, see: number, box: { x: number; y: number; w: number; h: number }): void {
  SEE = see;
  traceSolid(ctx, box, 2, sample, inkW, hex(INK), 40);
  SEE = 0;
}

const BALL_BOX = { x: Math.floor(BALL_C[0] - BALL_R - 6), y: Math.floor(BALL_C[1] - BALL_R - 6), w: Math.ceil(BALL_R * 2 + 12), h: Math.ceil(BALL_R * 2 + 12) };

/** The ball at rest, as the still shows it: the far fires, its fire, the ball, its licks, the near fires. */
function fireAt0(ctx: Ctx, ball: () => void): void {
  ringGlows(ctx);
  fireLayer(ctx, (g) => {
    ringFires(g, true, 0);
    ballFire(g, BALL_C[0], BALL_C[1], BALL_R, REST_ANG, 0);
  });
  ball();
  fireLayer(ctx, (g) => {
    ballLick(g, BALL_C[0], BALL_C[1], BALL_R, REST_ANG, 0);
    ringFires(g, false, 0);
  });
}

function ballBody(ctx: Ctx): void {
  traced(ctx, 2, BALL_BOX);
  glowFast(ctx, BALL_C[0], BALL_C[1] + BALL_R * 0.3, BALL_R * 1.0, '#ffd080', 0.2);
}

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
        pixels(ctx, { x: 120, y: 0, w: 340, h: BALL_C[1] + 40 }, steamPx, 2);
        pixels(ctx, { x: 40, y: 40, w: 480, h: 200 }, gooPx(crown()), 2);
        pits(ctx, true);
        glowFast(ctx, BALL_C[0], BALL_C[1], BALL_R * 2.6, '#ff7a20', 0.5);
        pixels(ctx, { x: 40, y: 40, w: 480, h: 220 }, gooPx(FLY), 2);
        pits(ctx, false);
      },
    },
    {
      // the ball alone (only the live code draws it, wherever it is)
      id: 'ball',
      motion: 'sprite',
      liveOnly: true,
      box: BALL_BOX,
      draw: ballBody,
    },
    {
      // the fire and the ball at rest (only the still shows it; live, the top drawing burns it)
      id: 'fireStill',
      motion: 'sprite',
      stillOnly: true,
      box: { x: 0, y: 0, w: W, h: H },
      draw: (ctx) => fireAt0(ctx, () => ballBody(ctx)),
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.06, cool: 0.1, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.55),
};

// ——— the loop ———

/** The loop (s), and the crash in it: the ball at rest sinks into the melt and is gone under the lip, a new one comes
 *  down the short diagonal and crashes in, the splash flies, the ring catches, and it settles to rest. */
const LOOP = 6;
const AT = 2;
const DUR = 3;
/** The beat's moments (of DUR): the sink, the fall, the impact. */
const SINK = 0.14;
const FALL0 = 0.15;
const HIT = 0.36;
/** Where the new one comes in from (inside the frame, up the trail). */
const FROM: [number, number] = [BALL_C[0] + STREAM[0] * BALL_R * 3.1, BALL_C[1] + STREAM[1] * BALL_R * 3.1];
/** The melt's near edge on the card, where the ball sinks out of sight: a dish just under its seat (at rest the
 *  whole ball is above it, so nothing of it is cut until it moves). */
const LIP: [number, number][] = Array.from({ length: 25 }, (_, i) => {
  const x = BALL_C[0] + (i / 12 - 1) * BALL_R * 1.3;
  const v = (x - BALL_C[0]) / BALL_R;
  return [x, BALL_C[1] + BALL_R * (1.07 - 0.5 * v * v)];
});
/** The splash: beads of burning slush thrown out from the lip on arcs, each landing by a ring fire (it catches). */
const BEADS = FLAME_AT.flatMap((q, i) =>
  [0, 1].map((j) => {
    const k = i * 2 + j;
    const a = Math.atan2(q.f.y, q.f.x) + (rnd(k, 71) - 0.5) * 0.2;
    const [x0, y0] = CAM.proj([Math.cos(a) * RC, Math.sin(a) * RC, hgt(Math.cos(a) * RC, Math.sin(a) * RC) + 0.3]);
    return { x0, y0, x1: q.x + (rnd(k, 72) - 0.5) * q.h * 0.6, y1: q.y - 1, up: 50 + 40 * rnd(k, 73), r: 1.6 + 1.6 * rnd(k, 74), dt: rnd(k, 75) * 0.05 };
  }),
);
const ease = (x: number): number => x * x * (3 - 2 * x);

registerCardScene(FIREBALL_CARD, (k) => {
  const ball = k.image('ball');
  const P = Math.PI * 2;
  const w = (rate: number) => loopRate(LOOP, rate);
  /** The ball now: where, its size, its squash, how far sunk (0…1), the fire's lean and draw-out. */
  const state = { x: BALL_C[0], y: BALL_C[1], s: 1, sq: 0, sink: 0, gone: 0, ang: REST_ANG, m: 1, hot: 0 };
  let u = -1;
  const drawBall = (ctx: Ctx, x: number, y: number, s: number, sq: number) => {
    const b = ball.box;
    ctx.save();
    // (squashed from its seat at the bottom)
    ctx.translate(x, y + BALL_R * s);
    ctx.scale(s * (1 + sq * 0.12), s * (1 - sq * 0.16));
    ctx.translate(-BALL_C[0], -BALL_C[1] - BALL_R);
    ctx.drawImage(ball.img, b.x, b.y, b.w, b.h);
    ctx.restore();
  };
  return {
    loop: LOOP,
    *prepare() {
      for (const col of FIRE) {
        billows(col, false, BILLOWS);
        yield;
      }
      billows(SMOKE, true, BILLOWS);
    },
    update(_dt, t) {
      const v = (((t - AT) % LOOP) + LOOP) % LOOP;
      u = v < DUR ? v / DUR : -1;
      Object.assign(state, { x: BALL_C[0], y: BALL_C[1], s: 1, sq: 0, sink: 0, gone: 0, ang: REST_ANG, m: 1, hot: 0 });
      if (u < 0) return;
      // the sink: it settles into the melt and goes down under the lip
      if (u < FALL0) state.sink = state.gone = ease(Math.min(1, u / SINK));
      // the fall: in from up the trail, kindling from a point, speeding up, its tail drawn out behind it
      if (u >= FALL0 && u < HIT) {
        const p = (u - FALL0) / (HIT - FALL0);
        const q = p ** 1.7;
        state.x = FROM[0] + (BALL_C[0] - FROM[0]) * q;
        state.y = FROM[1] + (BALL_C[1] - FROM[1]) * q;
        state.s = ease(Math.min(1, p / 0.2));
        // (the hole's light dims as the next one comes, gone by the time it lands)
        state.gone = 1 - ease(p);
        state.ang = STREAM_ANG;
        state.m = 1 + 0.9 * Math.sin(Math.PI * Math.min(1, p * 1.1)) ** 0.6;
      } else if (u >= HIT) {
        // the impact: squashed into its seat, ringing back; the fire swings back up to rest as the trail goes
        const h = (u - HIT) / (1 - HIT);
        state.sq = spring(h, 3, 0.04);
        const back = ease(Math.min(1, h / 0.5));
        state.ang = STREAM_ANG + (REST_ANG - STREAM_ANG) * back;
        state.hot = h < 0.25 ? bump(h / 0.25, 0.12) : 0;
      }
    },
    draw(ctx, t) {
      const ph = (t / 0.75) % 1;
      const rph = (t / 1.5) % 1;
      const h = u >= HIT ? (u - HIT) / (1 - HIT) : -1;
      // the ring catches: each fire flares as its bead lands, one after another out from the lip, then burns down
      const flare = (q: FlameAt) => (h < 0 ? 1 : 1 + 0.55 * bump((h - 0.06 - q.f.ord * 0.14) / 0.4, 0.22));
      // the firelight breathing over the snow round the ball (and a flash out over it at the impact)
      const breathe = Math.sin(t * w(5.3)) * 0.5 + Math.sin(t * w(8.9) + 1) * 0.3;
      const gone = state.gone;
      glowFast(ctx, BALL_C[0], BALL_C[1] + BALL_R * 0.6, BALL_R * 3.2, '#ff8a2a', (0.07 + 0.04 * breathe) * (1 - 0.6 * gone) + 0.3 * state.hot);
      if (state.hot > 0) {
        glowFast(ctx, BALL_C[0], BALL_C[1] + BALL_R * 0.4, BALL_R * (1.6 + 2.4 * Math.min(1, h / 0.2)), '#ffd8a0', 0.45 * state.hot);
        glowFast(ctx, BALL_C[0], BALL_C[1] + BALL_R * 0.5, BALL_R * 1.4, '#fffbe8', 0.7 * state.hot);
      }
      // the ball now: sinking (all below the near lip hidden, its fire dying down into the hole with it), or at rest,
      // or coming down
      const dy = state.sink * BALL_R * 2.3;
      const R = BALL_R * state.s;
      const fa = state.sink > 0 ? (1 - state.sink) ** 0.7 : Math.min(1, state.s * 1.4);
      const lipClip = (g: Ctx) => {
        if (state.sink <= 0) return;
        const clip = new Path2D();
        clip.moveTo(0, 0);
        clip.lineTo(W, 0);
        clip.lineTo(W, LIP[LIP.length - 1][1]);
        for (let i = LIP.length - 1; i >= 0; i--) clip.lineTo(LIP[i][0], LIP[i][1]);
        clip.lineTo(0, LIP[0][1]);
        clip.closePath();
        g.clip(clip);
      };
      // (its light ahead of it as it comes)
      if (u >= FALL0 && u < HIT) {
        // (it kindles in a flare of its own light: a hot point swelling as the ball grows out of it)
        const p = (u - FALL0) / (HIT - FALL0);
        const kin = rise(p, 0.08) * (1 - state.s * 0.6);
        glowFast(ctx, state.x, state.y, BALL_R * (0.9 + 1.5 * state.s), '#ff7a20', 0.5 * rise(p, 0.08));
        glowFast(ctx, state.x, state.y, BALL_R * 0.9, '#fff2c8', 0.8 * kin);
      }
      // the far fires (behind the ball) and the ball's fire
      ringGlows(ctx, flare);
      fireLayer(ctx, (g) => {
        ringFires(g, true, rph, flare);
        g.save();
        lipClip(g);
        ballFire(g, state.x, state.y + dy, R, state.ang, ph, fa, state.sink > 0 ? 1 - state.sink * 0.5 : state.m);
        g.restore();
      });
      // the hiss: as it goes under, a gout of steam boils up out of the hole and fills the crater, thinning as the
      // next one comes down through it
      if (u >= 0 && u < 0.6) {
        for (let i = 0; i < 12; i++) {
          const s = Math.min(1, Math.max(0, (u - i * 0.01) / 0.45));
          const a = rise(s, 0.16) * (1 - s) ** 1.3 * 0.95;
          if (a <= 0.01) continue;
          const x = BALL_C[0] + (rnd(i, 91) - 0.5) * BALL_R * 2.3 + s * 16;
          const y = BALL_C[1] + BALL_R * (0.3 - 0.3 * rnd(i, 92)) - s * (BALL_R * 1.5 + 40 * rnd(i, 93));
          const r = (24 + 26 * s) * (0.7 + 0.5 * rnd(i, 94));
          const gr = ctx.createRadialGradient(x, y + r * 0.45, r * 0.1, x, y, r);
          gr.addColorStop(0, rgba('#ffd8b0', a));
          gr.addColorStop(0.6, rgba('#aab2d2', a * 0.85));
          gr.addColorStop(1, rgba('#6a7094', 0));
          ctx.fillStyle = gr;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, P);
          ctx.fill();
        }
      }
      ctx.save();
      lipClip(ctx);
      drawBall(ctx, state.x, state.y + dy, state.s, state.sq);
      ctx.restore();
      if (state.gone > 0) glowFast(ctx, BALL_C[0], BALL_C[1] + BALL_R * 0.7, BALL_R * 1.5, '#ff9a3a', 0.25 * state.gone);
      // the splash: burning beads flying out to the ring
      if (h >= 0 && h < 0.35) {
        for (const b of BEADS) {
          const p = (h - b.dt) / 0.24;
          if (p <= 0 || p >= 1) continue;
          const x = b.x0 + (b.x1 - b.x0) * p;
          const y = b.y0 + (b.y1 - b.y0) * p - b.up * 4 * p * (1 - p);
          const a = Math.min(1, p / 0.15) * Math.min(1, (1 - p) / 0.2);
          glowFast(ctx, x, y, b.r * 4, '#ff8a2a', 0.5 * a);
          ctx.fillStyle = rgba('#ffe8a0', a);
          ctx.beginPath();
          ctx.arc(x, y, b.r, 0, P);
          ctx.fill();
        }
      }
      // its licks over its face, and the near fires
      fireLayer(ctx, (g) => {
        g.save();
        lipClip(g);
        ballLick(g, state.x, state.y + dy, R, state.ang, ph, state.sink > 0 ? 1 - state.sink : fa);
        g.restore();
        ringFires(g, false, rph, flare);
      });
      // the steam: a hiss as it sinks, a gout as it lands
      const puffs = (s: number, a: number, big: number) => {
        if (a <= 0.01) return;
        for (let i = 0; i < 8; i++) {
          const x = BALL_C[0] + (rnd(i, 61) - 0.5) * BALL_R * 2.2 + s * 20;
          const y = BALL_C[1] - BALL_R * (0.4 + 0.75 * big) - s * 80 * (0.6 + 0.4 * rnd(i, 62));
          const r = (12 + 14 * s) * (0.7 + 0.5 * rnd(i, 63)) * (0.6 + 0.4 * big);
          const gr = ctx.createRadialGradient(x, y + r * 0.4, r * 0.1, x, y, r);
          gr.addColorStop(0, rgba('#ffd0a0', a * 0.85));
          gr.addColorStop(0.55, rgba('#a8b0d0', a * 0.7));
          gr.addColorStop(1, rgba('#6a7094', 0));
          ctx.fillStyle = gr;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, P);
          ctx.fill();
        }
      };
      if (h >= 0) {
        const s = Math.min(1, h / 0.75);
        puffs(s, rise(s, 0.1) * (1 - s) ** 1.5, 1);
      }
    },
  };
});
