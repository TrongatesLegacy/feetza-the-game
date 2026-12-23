// Fireball's card (Rare; the re-pitch gate's FB16, the snow crater, Rare re-pitch run 2, 2026-12-22; its fire to Tron's
// note in Rare fix run E; its strike, an explosion, to his note in Rare fix run H: "the fireball sinks into the ground
// make it explode on impact"). The card hits one foot and the ones near it, then burns them, so: one strike. On a
// snowy night in a mountain pass fireballs (a molten core under a crackled, glowing crust) come down the short
// diagonal into deep snow. The last one's crater lies open: a pool of its molten remains burning on the floor, a
// crown of slush round the lip, and every droplet it threw burning on as a little fire in the snow, in a ring round
// the crater (the splash's reach). Steam rises off the melt. No foot, no tracks.
//
// Lit by one key: the fire in the crater. Its orange-gold light falls on the snow round it, and every lump and the
// crater's lip throw crisp shadows outward, away from it. The night is a cold blue fill: a dark ridge and a few stars.
// The ring's little fires light the snow round each of them.
//
// Far to near: the sky, the stars and the ridge (per pixel); the snowfield, the crater and its lumps (traced with
// march.ts, lit from the crater with its shadows); the steam; the back of the crown; the pool; the ring's melt pits.
// Over them what moves (dyn): the far ring fires, the crater's fire, the next ball and its fire streaming back up the
// trail (the ball traced and inked: its crust plates and glowing cracks), the blast, the near ring fires. The fire is
// fx.ts's fireJet and fireRow (Apocalypse's meteors and burning city, Wildfire's matches, Grease Fire's), laid over
// with cardLive's fireOver.
//
// The loop (6 s): the fires never stop, embers and steam rise all loop long. The still (t = 0) is the aftermath with
// the next ball high on its diagonal; live it comes down and strikes the crater's floor and explodes: it flattens
// into a white flash, the shared fire bursts out of the strike every way but down and a fireball rises out of it, a
// shock ring runs out across the snow kicking up powder, pieces of its crust fly out burning and snow and slush are
// thrown out of the crater on arcs, burning beads splash to the ring and its fires catch and flare one after another
// outward, then smoke rolls up over the dying fire, steam boils off the melt, the crater's fire swells again, and it
// all burns down to the aftermath as the next ball comes in.

import { type CardSceneSpec } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { fireOver, loopRate } from '../../art/scene/cardLive';
import { billows, fireJet, fireRow, shockRing } from '../../art/scene/fx';
import { keyLight } from '../../art/scene/keyLight';
import { glowFast } from '../../art/scene/kit';
import { type Sample, type V3, camera, dot, march, norm, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth, vnoise } from '../../art/scene/pixels';
import { RARE_BUDGET, rise } from '../../art/scene/rare';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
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
/** The snow powder the blast kicks up (and the night's grey on the smoke). */
const DUST = '#c8d2ee';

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

function ballBody(ctx: Ctx): void {
  traced(ctx, 2, BALL_BOX);
  glowFast(ctx, BALL_C[0], BALL_C[1] + BALL_R * 0.3, BALL_R * 1.0, '#ffd080', 0.2);
}

/** The crater's floor: where the ball struck, a pool of its molten remains (dark crust plates on a glowing melt). */
const POOL: [number, number, number, number] = [BALL_C[0], BALL_C[1] + 5, BALL_R * 0.95, BALL_R * 0.16];
function pool(ctx: Ctx): void {
  const [x, y, rx, ry] = POOL;
  const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
  g.addColorStop(0, '#fff0b8');
  g.addColorStop(0.35, '#ffa030');
  g.addColorStop(0.75, '#c03a10');
  g.addColorStop(1, rgba('#401008', 0));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // the crust's broken plates floating on it, their edges glowing
  for (let i = 0; i < 11; i++) {
    const a = rnd(i, 101) * Math.PI * 2;
    const d = Math.sqrt(rnd(i, 102)) * 0.8;
    const px = x + Math.cos(a) * rx * d;
    const py = y + Math.sin(a) * ry * d;
    const s = rx * (0.09 + 0.08 * rnd(i, 103)) * (1 - d * 0.4);
    ctx.beginPath();
    for (let j = 0; j < 5; j++) {
      const an = (j / 5) * Math.PI * 2 + rnd(i, 104);
      const rr = s * (0.7 + 0.5 * rnd(i * 5 + j, 105));
      if (j === 0) ctx.moveTo(px + Math.cos(an) * rr, py + Math.sin(an) * rr * 0.4);
      else ctx.lineTo(px + Math.cos(an) * rr, py + Math.sin(an) * rr * 0.4);
    }
    ctx.closePath();
    ctx.fillStyle = '#3a1a10';
    ctx.fill();
    ctx.strokeStyle = '#ff8a2a';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
}

// ——— the loop ———
// Everything that moves is a function of the loop's time alone (dyn below), so the still (t = 0) and the live card
// draw the same picture, and the loop's end meets its start.

const LOOP = 6;
/** The impact's moment in the loop, and the fall before it (from off the card, down the short diagonal). */
const T_HIT = 0.28;
const FALL_T = 1.1;
/** Where it comes in from: off the card, up the trail. */
const ENTRY: [number, number] = [BALL_C[0] + STREAM[0] * 340, BALL_C[1] + STREAM[1] * 340];
/** The blast's middle: the crater's floor, where it strikes. */
const EX: [number, number] = [BALL_C[0], BALL_C[1] + 2];
/** Seconds since the last impact (0 … LOOP). */
const since = (t: number): number => (((t - T_HIT) % LOOP) + LOOP) % LOOP;
const ease = (x: number): number => x * x * (3 - 2 * x);
/** A kick at a = 0 dying away over the loop (time constant tau), back to exactly 0 by the next: seamless. */
const decay = (a: number, tau: number): number => {
  const x = ((a % LOOP) + LOOP) % LOOP;
  const e6 = Math.exp(-LOOP / tau);
  return rise(x, 0.12) * ((Math.exp(-x / tau) - e6) / (1 - e6));
};
/** A one-shot envelope: in over `a` s from `t0`, out by `t1` (0 outside). */
const env = (e: number, t0: number, a: number, t1: number): number => (e <= t0 || e >= t1 ? 0 : rise(e - t0, a) * (1 - smooth(t0 + a, t1, e)));

/** The ring's fires: low at rest, caught by the blast one after another outward and burning down over the loop. */
const ringK = (e: number) => (q: FlameAt) => 0.9 + 0.75 * decay(e - 0.12 - q.f.ord * 0.2, 1.5);

/** The ball: where it is at e (null when it's gone: the blast has it), its size, its squash at the strike. */
function ballNow(e: number): { x: number; y: number; s: number; k: number; a: number } | null {
  if (e > LOOP - FALL_T) {
    const p = (e - (LOOP - FALL_T)) / FALL_T;
    const q = p ** 1.5;
    return { x: ENTRY[0] + (BALL_C[0] - ENTRY[0]) * q, y: ENTRY[1] + (BALL_C[1] - ENTRY[1]) * q, s: 0.72 + 0.28 * q, k: 0, a: 1 };
  }
  // the strike: it flattens into the floor and bursts (gone under the flash in a few frames)
  if (e < 0.08) return { x: BALL_C[0], y: BALL_C[1], s: 1, k: e / 0.08, a: 1 - ease(e / 0.08) };
  return null;
}

// the debris: thrown out of the crater by the blast, in the world (on arcs under gravity, seen through the camera)
interface Bit {
  a: number;
  vh: number;
  vz: number;
  r0: number;
  z0: number;
  /** 0 a lump of slush, 1 a burning piece of the ball's crust, 2 a grain of snow spray */
  kind: number;
  size: number;
  seed: number;
  /** when it lands (s after the strike) and where */
  land: number;
}
const GRAV = 7;
const BITS: Bit[] = Array.from({ length: 64 }, (_, i) => {
  const kind = i < 10 ? 1 : i < 34 ? 0 : 2;
  const clod = kind === 0 && i < 16;
  const a = (i / 64) * Math.PI * 2 * 7.3 + rnd(i, 41) * 1.2;
  // (the crust's pieces burst off the ball's face; the snow is thrown up off the crater's floor and lip)
  const r0 = kind === 1 ? 0.4 + 0.5 * rnd(i, 42) : 0.25 + 0.7 * rnd(i, 42);
  const z0 = kind === 1 ? BALL[2] + 0.3 * (rnd(i, 48) - 0.3) : hgt(Math.cos(a) * r0, Math.sin(a) * r0) + 0.2;
  const vh = kind === 1 ? 1.6 + 1.8 * rnd(i, 43) : kind === 0 ? 1.4 + 2.2 * rnd(i, 43) : 2.2 + 2.6 * rnd(i, 43);
  const vz = kind === 1 ? 4.2 + 1.4 * rnd(i, 44) : clod ? 3 + rnd(i, 44) : kind === 0 ? 3.6 + 2.4 * rnd(i, 44) : 2.6 + 2.2 * rnd(i, 44);
  const size = kind === 1 ? 0.15 + 0.09 * rnd(i, 45) : clod ? 0.19 + 0.07 * rnd(i, 45) : kind === 0 ? 0.08 + 0.08 * rnd(i, 45) : 0.025 + 0.02 * rnd(i, 45);
  const b: Bit = { a, vh, vz, r0, z0, kind, size, seed: i, land: 3 };
  for (let e = 0.2; e < 3; e += 0.01) {
    const w = bitWorld(b, e);
    if (w[2] < hgt(w[0], w[1])) {
      b.land = e;
      break;
    }
  }
  return b;
});
function bitWorld(b: Bit, e: number): V3 {
  const r = b.r0 + b.vh * e;
  return [Math.cos(b.a) * r, Math.sin(b.a) * r, b.z0 + b.vz * e - 0.5 * GRAV * e * e];
}
/** A world size seen at depth y, in card units. */
const pxAt = (s: number, y: number): number => (885 * s) / (14 + y * 0.955);

/** The splash: beads of burning slush thrown out from the lip on arcs, each landing by a ring fire (it catches). */
const BEADS = FLAME_AT.flatMap((q, i) =>
  [0, 1].map((j) => {
    const k = i * 2 + j;
    const a = Math.atan2(q.f.y, q.f.x) + (rnd(k, 71) - 0.5) * 0.2;
    const [x0, y0] = CAM.proj([Math.cos(a) * RC, Math.sin(a) * RC, hgt(Math.cos(a) * RC, Math.sin(a) * RC) + 0.3]);
    return { x0, y0, x1: q.x + (rnd(k, 72) - 0.5) * q.h * 0.6, y1: q.y - 1, up: 50 + 40 * rnd(k, 73), r: 1.6 + 1.6 * rnd(k, 74), dt: rnd(k, 75) * 0.1 };
  }),
);

/** The shock ring on the snow at world radius r: its middle and half-widths on the card. */
const ringAt = (r: number): [number, number, number, number] => {
  const [cx] = CAM.proj([0, 0, -0.05]);
  const [rx] = CAM.proj([r, 0, -0.05]);
  const [, yn] = CAM.proj([0, -r, -0.05]);
  const [, yf] = CAM.proj([0, r, -0.05]);
  return [cx, (yn + yf) / 2, rx - cx, (yn - yf) / 2];
};

/** Embers rising off the fires all loop long (each on a period that divides the loop: seamless). */
const EMBERS = Array.from({ length: 30 }, (_, i) => {
  const q = i < 22 ? FLAME_AT[i % FLAME_AT.length] : null;
  return {
    x: q ? q.x : EX[0] + (rnd(i, 51) - 0.5) * BALL_R * 1.6,
    y: q ? q.y - q.h : EX[1] - BALL_R * 0.3,
    m: 1 + Math.floor(rnd(i, 52) * 3),
    o: rnd(i, 53),
    hgt: (q ? 40 : 90) + 50 * rnd(i, 54),
    s: 0.7 + 0.9 * rnd(i, 55),
  };
});

/** A puff of steam or smoke: a soft round billow (a radial gradient, lit from below by the fire). */
function puffAt(ctx: Ctx, x: number, y: number, r: number, a: number, lit: string, body: string, edge: string): void {
  if (a <= 0.01) return;
  const gr = ctx.createRadialGradient(x, y + r * 0.45, r * 0.1, x, y, r);
  gr.addColorStop(0, rgba(lit, a * 0.85));
  gr.addColorStop(0.55, rgba(body, a * 0.7));
  gr.addColorStop(1, rgba(edge, 0));
  ctx.fillStyle = gr;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Everything that moves, at loop time t: the still is t = 0 (the aftermath burning, the next ball high on its way
 *  in), live it plays the strike. `ball` draws the ball at (x, y), scale s, flattened by k. */
function dyn(ctx: Ctx, t: number, ball: (x: number, y: number, s: number, k: number) => void): void {
  const e = since(t);
  const ph = (t / 0.75) % 1;
  const rph = (t / 1.5) % 1;
  const P = Math.PI * 2;
  const w = (rate: number) => loopRate(LOOP, rate);
  const rk = ringK(e);
  const b = ballNow(e);
  const R = b ? BALL_R * b.s : 0;
  /** the strike's flash, the fireball's burst, its glow on the snow */
  const flashK = e < 0.03 ? e / 0.03 : e < 0.4 ? Math.exp(-(e - 0.03) / 0.07) * (1 - smooth(0.25, 0.4, e)) : 0;
  const burst = env(e, 0, 0.04, 1.1);
  const up = env(e, 0.05, 0.12, 1.9);
  const grow = 1 - Math.exp(-e / 0.1);
  // the crater's fire (the ball's remains): low before, swelling up again as the blast clears
  const kc = 0.75 + 0.8 * decay(e - 0.5, 1.4);
  const breathe = Math.sin(t * w(5.3)) * 0.5 + Math.sin(t * w(8.9) + 1) * 0.3;

  // the light on the snow: the crater's fire breathing, the ring's fires, the ball's light coming, the blast's
  glowFast(ctx, EX[0], EX[1], BALL_R * 3.2, '#ff8a2a', 0.08 + 0.04 * breathe + 0.06 * (kc - 0.75));
  ringGlows(ctx, (q) => rk(q));
  if (b && b.k === 0) {
    const q = 1 - Math.hypot(b.x - BALL_C[0], b.y - BALL_C[1]) / 340;
    glowFast(ctx, b.x, b.y, R * 2.6, '#ff7a20', 0.45);
    glowFast(ctx, EX[0], EX[1], BALL_R * 3, '#ffb060', 0.35 * q ** 3);
  }
  if (burst > 0) glowFast(ctx, EX[0], EX[1] - BALL_R * 0.4, BALL_R * 5.5, '#ff8a2a', 0.4 * burst);

  // the far fires, the crater's fire, the ball's fire streaming back up the trail
  fireLayer(ctx, (g) => {
    ringFires(g, true, rph, rk);
    fireRow(g, EX[0] - BALL_R * 0.8, EX[0] + BALL_R * 0.8, POOL[1] + 2, BALL_R * 0.8 * kc, (t / 1.2) % 1, { n: 6, a: 0.85, seed: 31, cols: RING_FIRE, billows: BILLOWS });
    if (b) ballFire(g, b.x, b.y, R, STREAM_ANG, ph, b.a, 1.9);
  });

  // the ball
  if (b) ball(b.x, b.y, b.s, b.k);

  // the burst: the shared fire blooming out of the strike every way but down, the fireball rising out of it
  if (burst > 0 || up > 0)
    fireLayer(ctx, (g) => {
      const N = 13;
      for (let i = 0; i < N; i++) {
        const ang = i < 11 ? -Math.PI / 2 + (i / 10 - 0.5) * 3.0 + (rnd(i, 81) - 0.5) * 0.15 : i === 11 ? 0.12 : Math.PI - 0.12;
        const low = i >= 11 || Math.abs(Math.cos(ang)) > 0.9;
        const len = BALL_R * (low ? 2.1 : 2.2 + 1.3 * rnd(i, 82) * Math.abs(Math.sin(ang))) * grow * (1 - (low ? 0.45 : 0.25) * smooth(0.35, 1.0, e));
        fireJet(g, EX[0], EX[1] - BALL_R * 0.2, ang, len, BALL_R * 0.55, BALL_R * (low ? 0.7 : 0.9 + 0.5 * rnd(i, 83)) * (0.4 + 0.6 * grow), (t / 0.5 + rnd(i, 84)) % 1, {
          cols: FIRE,
          n: 12,
          a: burst * (low ? 0.8 : 1),
          stretch: 0.9,
          rise: BALL_R * 0.9 * ease(Math.min(1, e / 1.2)),
          seed: 40 + i,
          billows: BILLOWS,
        });
      }
      // the fireball rising out of the crater as it cools
      const lift = ease(Math.min(1, e / 1.6));
      fireJet(g, EX[0], EX[1] - BALL_R * 0.3, -Math.PI / 2, BALL_R * (1.2 + 2.2 * lift), BALL_R * 0.8, BALL_R * (1.2 + 0.6 * lift), (t / 0.6) % 1, { cols: FIRE, n: 20, a: up, stretch: 0.5, smoke: 0.5, seed: 61, billows: BILLOWS });
    });

  // the smoke rolling up off the blast over its dying fire, dark, its underside lit by it
  const smokeSet = billows(SMOKE, true, BILLOWS);
  const dustSet = billows(DUST, true, BILLOWS);
  for (let i = 0; i < 14; i++) {
    const e0 = 0.3 + i * 0.06;
    const s = (e - e0) / 3.0;
    if (s <= 0 || s >= 1) continue;
    const a = rise(s, 0.12) * (1 - s) ** 1.1;
    const x = EX[0] + (rnd(i, 61) - 0.5) * BALL_R * (0.8 + 2.2 * s) + 40 * s;
    const y = EX[1] - BALL_R * 0.8 - (BALL_R * 0.6 + 170 * rnd(i, 62) ** 0.7) * (1 - (1 - s) ** 2.2);
    const r = BALL_R * (0.7 + 0.9 * s ** 0.6) * (0.7 + 0.5 * rnd(i, 63));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(x, y);
    ctx.rotate(rnd(i, 64) * P + s * (rnd(i, 65) - 0.5) * 2);
    ctx.drawImage(smokeSet[i % 4], -r, -r, r * 2, r * 2);
    // (greyed where the night's light catches its top, so it reads against the sky)
    ctx.globalAlpha = a * 0.3;
    ctx.drawImage(dustSet[(i + 1) % 4], -r * 0.85, -r, r * 1.7, r * 1.5);
    ctx.restore();
    glowFast(ctx, x, y + r * 0.5, r * 0.8, '#ff7a30', 0.5 * a * Math.max(0, 1 - s * 1.4));
  }

  // the shock ring across the snow, kicking up a band of powder as it goes
  const sw = env(e, 0, 0.02, 0.75);
  if (sw > 0) {
    const rr = 0.8 + 5.6 * (1 - Math.exp(-e / 0.16));
    const [cx, cy, rx, ry] = ringAt(rr);
    shockRing(ctx, cx, cy, rx, ry, '#ffb860', 0.55 * sw);
    const dust = billows(DUST, true, BILLOWS);
    const da = env(e, 0.02, 0.08, 1.1);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * P + rnd(i, 91) * 0.2;
      const r = (6 + 34 * Math.min(1, e / 0.8)) * (0.7 + 0.5 * rnd(i, 92));
      ctx.save();
      ctx.globalAlpha = da * 0.6 * (0.6 + 0.4 * Math.max(0, Math.sin(a)));
      ctx.translate(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry - r * 0.4 - e * 14);
      ctx.rotate(rnd(i, 93) * P);
      ctx.drawImage(dust[i % 4], -r, -r * 0.7, r * 2, r * 1.4);
      ctx.restore();
    }
  }

  // the debris: slush and snow thrown out on arcs, the burning pieces' bodies; each settles where it lands
  for (const bt of BITS) {
    if (e > bt.land + 0.6 || e <= 0.01) continue;
    const at = bitWorld(bt, Math.min(e, bt.land));
    const [x, y] = CAM.proj(at);
    const s = pxAt(bt.size, at[1]);
    const a = rise(e, 0.04) * (e > bt.land ? 1 - (e - bt.land) / 0.6 : 1);
    if (bt.kind === 2) {
      ctx.fillStyle = rgba('#e8eeff', 0.85 * a);
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.7, s), 0, P);
      ctx.fill();
      continue;
    }
    const rot = bt.seed + e * (rnd(bt.seed, 46) - 0.5) * 14;
    // (a streak behind it while it flies)
    if (e < bt.land) {
      const [x0, y0] = CAM.proj(bitWorld(bt, Math.max(0, e - 0.06)));
      ctx.strokeStyle = rgba(bt.kind === 1 ? '#ff9a3a' : '#e8eeff', 0.35 * a);
      ctx.lineWidth = s * 0.9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    // (a crust plate: angular; a clod of snow: a soft lumpy round)
    const pts = Array.from({ length: 6 }, (_, j) => {
      const an = (j / 6) * P;
      const rr = s * (bt.kind === 1 ? 0.75 + 0.45 * rnd(bt.seed * 7 + j, 47) : 0.85 + 0.25 * rnd(bt.seed * 7 + j, 47));
      return [Math.cos(an) * rr, Math.sin(an) * rr * 0.8];
    });
    if (bt.kind === 1) pts.forEach(([px, py], j) => (j ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    else
      for (let j = 0; j <= 6; j++) {
        const [ax, ay] = pts[j % 6];
        const [bx, by] = pts[(j + 1) % 6];
        if (!j) ctx.moveTo((ax + bx) / 2, (ay + by) / 2);
        else ctx.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2);
      }
    ctx.closePath();
    if (bt.kind === 1) {
      ctx.fillStyle = '#2a120c';
      ctx.fill();
      ctx.strokeStyle = '#ff9a3a';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      // (snow: white, shaded blue underneath)
      const sg = ctx.createLinearGradient(0, -s, 0, s);
      sg.addColorStop(0, '#f2f6ff');
      sg.addColorStop(1, '#8a9ccc');
      ctx.fillStyle = sg;
      ctx.fill();
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = INK;
      ctx.stroke();
      // lit by the fire on its side towards the blast
      const la = Math.atan2(EX[1] - y, EX[0] - x) - rot;
      ctx.fillStyle = rgba('#ffd2a0', 0.85);
      ctx.beginPath();
      ctx.arc(Math.cos(la) * s * 0.3, Math.sin(la) * s * 0.3, s * 0.5, 0, P);
      ctx.fill();
    }
    ctx.restore();
    if (bt.kind === 1) glowFast(ctx, x, y, s * 4, '#ff7a20', 0.5 * a);
  }

  // the splash: burning beads flying out to the ring
  for (const bd of BEADS) {
    const p = (e - 0.05 - bd.dt) / 0.5;
    if (p <= 0 || p >= 1) continue;
    const x = bd.x0 + (bd.x1 - bd.x0) * p;
    const y = bd.y0 + (bd.y1 - bd.y0) * p - bd.up * 4 * p * (1 - p);
    const a = Math.min(1, p / 0.15) * Math.min(1, (1 - p) / 0.2);
    glowFast(ctx, x, y, bd.r * 4, '#ff8a2a', 0.5 * a);
    ctx.fillStyle = rgba('#ffe8a0', a);
    ctx.beginPath();
    ctx.arc(x, y, bd.r, 0, P);
    ctx.fill();
  }

  // the ball's licks over its face, and the near fires
  fireLayer(ctx, (g) => {
    if (b && b.k === 0) ballLick(g, b.x, b.y, R, STREAM_ANG, ph, 1);
    ringFires(g, false, rph, rk);
    // the burning pieces of the ball, each trailing its own fire
    for (const bt of BITS) {
      if (bt.kind !== 1 || e >= bt.land) continue;
      const [x, y] = CAM.proj(bitWorld(bt, e));
      const [x0, y0] = CAM.proj(bitWorld(bt, Math.max(0, e - 0.04)));
      const s = pxAt(bt.size, bitWorld(bt, e)[1]);
      const ang = Math.atan2(y0 - y, x0 - x);
      fireJet(g, x, y, ang, s * 6, s * 1.6, s * 2.2, (t / 0.4 + bt.seed * 0.1) % 1, { cols: RING_FIRE, n: 6, a: 0.9 * rise(e, 0.06) * (1 - smooth(bt.land - 0.2, bt.land, e)), stretch: 1, seed: bt.seed, billows: BILLOWS });
    }
  });

  // the steam: wisps rising off the melt all loop long, and the gout after the blast
  for (let i = 0; i < 6; i++) {
    const f = (t / LOOP + i / 6) % 1;
    const x = EX[0] + (rnd(i, 71) - 0.5) * BALL_R * 1.8 + f * 30 + 6 * Math.sin(f * P * 2 + i);
    const y = EX[1] - BALL_R * 0.4 - f * 120;
    puffAt(ctx, x, y, (14 + 22 * f) * (0.8 + 0.4 * rnd(i, 72)), 0.32 * Math.sin(Math.PI * f) ** 1.5, '#ffcfa0', '#a8b0d0', '#6a7094');
  }
  for (let i = 0; i < 10; i++) {
    const s = (e - 0.55 - i * 0.12) / 2.6;
    if (s <= 0 || s >= 1) continue;
    const a = rise(s, 0.12) * (1 - s) ** 1.5 * 0.75;
    const x = EX[0] + (rnd(i, 66) - 0.5) * BALL_R * 2.4 + s * 30;
    const y = EX[1] - BALL_R * 0.5 - s * (90 + 60 * rnd(i, 67));
    puffAt(ctx, x, y, (18 + 26 * s) * (0.7 + 0.5 * rnd(i, 68)), a, '#ffd0a0', '#a8b0d0', '#6a7094');
  }

  // embers drifting up off the fires
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < EMBERS.length; i++) {
    const em = EMBERS[i];
    const f = (t * (em.m / LOOP) + em.o) % 1;
    const x = em.x + 8 * Math.sin(f * P + i) + f * 14;
    const y = em.y - f * em.hgt;
    const a = Math.sin(Math.PI * f) * (0.7 + 0.3 * Math.sin(t * w(9) + i));
    glowFast(ctx, x, y, em.s * 4, '#ff9a2a', 0.35 * a);
    ctx.fillStyle = rgba('#fff2b0', 0.9 * a);
    ctx.beginPath();
    ctx.arc(x, y, em.s * 0.7, 0, P);
    ctx.fill();
  }
  ctx.restore();

  // the flash: the strike lights the whole pass for an instant
  if (flashK > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba('#ffcf98', 0.32 * flashK);
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    glowFast(ctx, EX[0], EX[1] - BALL_R * 0.2, BALL_R * (1.4 + 2.2 * grow), '#fff6e0', 0.95 * flashK);
  }
  if (burst > 0) glowFast(ctx, EX[0], EX[1] - BALL_R * 0.25, BALL_R * (0.6 + 1.2 * grow), '#fff2c8', 0.7 * env(e, 0, 0.03, 0.45));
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
        pool(ctx);
        pits(ctx, true);
        glowFast(ctx, BALL_C[0], BALL_C[1], BALL_R * 2.6, '#ff7a20', 0.5);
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
      // what moves, at the loop's start (only the still shows it; live, the top drawing plays it)
      id: 'fireStill',
      motion: 'sprite',
      stillOnly: true,
      box: { x: 0, y: 0, w: W, h: H },
      draw: (ctx) => {
        // (the ball traced on its own canvas at the card's scale, then laid where it is: the trace can't be moved)
        const k = Math.abs(ctx.getTransform().a) || 1;
        const [c, g] = makeCanvas(Math.ceil(BALL_BOX.w * k), Math.ceil(BALL_BOX.h * k));
        g.setTransform(k, 0, 0, k, -BALL_BOX.x * k, -BALL_BOX.y * k);
        ballBody(g);
        dyn(ctx, 0, (x, y, s, sq) => placeBall(ctx, c, x, y, s, sq));
        c.width = 0;
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.06, cool: 0.1, sat: 0.08 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.55),
};

/** The ball's picture laid at (x, y), scale s, flattened by k (wide and low, from its seat). */
function placeBall(ctx: Ctx, img: CanvasImageSource, x: number, y: number, s: number, k: number): void {
  ctx.save();
  ctx.translate(x, y + BALL_R * s);
  ctx.scale(s * (1 + k * 0.35), s * (1 - k * 0.5));
  ctx.translate(-BALL_C[0], -BALL_C[1] - BALL_R);
  ctx.drawImage(img, BALL_BOX.x, BALL_BOX.y, BALL_BOX.w, BALL_BOX.h);
  ctx.restore();
}

registerCardScene(FIREBALL_CARD, (k) => {
  const ball = k.image('ball');
  return {
    loop: LOOP,
    *prepare() {
      for (const col of FIRE) {
        billows(col, false, BILLOWS);
        yield;
      }
      billows(SMOKE, true, BILLOWS);
      yield;
      billows(DUST, true, BILLOWS);
    },
    update() {},
    draw(ctx, t) {
      dyn(ctx, t, (x, y, s, sq) => {
        ctx.save();
        ctx.globalAlpha = ballNow(since(t))?.a ?? 1;
        placeBall(ctx, ball.img, x, y, s, sq);
        ctx.restore();
      });
    },
  };
});
