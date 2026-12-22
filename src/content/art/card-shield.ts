// Mozzarella Shield's card (Rare: a still and one idle beat; the re-pitch gate's SH4, the breaker, Rare re-pitch run 1,
// 2026-12-22). Every pizza blocks one stomp a wave, so: told with a real wave. On the bare granite end of a breakwater
// in a storm swell, a pizza on its board sits under a great glossy dome of stretched mozzarella. A heavy breaker rears
// up behind it and crashes down on the dome's crown; the water sheets off its crown and down its sides and flies off
// clear of the pizza, which stays dry. Stretch strands pull the dome's foot down to the crust, and one torn seam shows
// the pepperoni inside. No foot.
//
// Lit by one key: a shaft of sun through a break in the storm, up and to the left. It gives the dome its hot spot and
// a crisp terminator, lights the breaker's thin lip translucent green and its foam white; the sea's cool light rims the
// dome's shade side. The storm's grey is the fill.
//
// Far to near: the storm sky with its break and the sun's shafts, the sea, the breaker (its wall of water, its lip and
// the throat under it), per pixel; the coping, the board, the pizza and the dome with its strands, its tear and the
// water sheeting down it, traced pixel by pixel with march.ts and inked; the white water where the lip lands and the
// spray flung off the dome's sides. The beat: the breaker lands again: the dome squashes and springs back with a gleam,
// a fresh burst of white water and spray, the sheets flaring, then it settles. Under it, all loop (the ambient: loops
// never pause), the storm goes on: rain driven slantwise, spindrift off the crest, drops flicking off the dome's sides,
// water running down its streams and the sun glittering on the sea (stormAmbient).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowFast } from '../../art/scene/kit';
import { type Sample, type V3, camera, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type Pt, type RGB, add3, catmull, fbm, hash, hex, lengths, lerp3, mul3, nearest, pixels, put, sat, smooth, vnoise } from '../../art/scene/pixels';
import { RARE_BUDGET, type RareAmbient, bump, rareLive, rise, spring, squash } from '../../art/scene/rare';
import { type Ctx, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#0a0e14';
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const smin = (a: number, b: number, k: number): number => {
  const h = sat(0.5 + (0.5 * (b - a)) / k);
  return b + (a - b) * h - k * h * (1 - h);
};

// ——— the camera (world: z up, y away from us; the pizza's middle on its board at the origin) ———

const CAM = camera({ cx: 280, cy: 238, k: 910, pitch: 0.21, dist: 10 });
const EYE = CAM.eye;

/** The sun through the break (towards it: up, left, a little in front); the sea's cool light from the right behind. */
const SUN: V3 = norm([-0.74, -0.34, 0.58]);
const SUN_C: RGB = [1.4, 1.28, 1.06];
const SKY_C: RGB = [0.34, 0.4, 0.48];
const SEA: V3 = norm([0.85, 0.35, 0.15]);
const SEA_C: RGB = [0.45, 0.72, 0.8];

// ——— the pieces ———

/** The dome: its base's radius, its height, where its base sits (on the cheese). */
const RD = 1.45;
const HD = 1.85;
const ZB = 0.1;
const TH = 0.1;
/** The pizza's radius (wider than the dome, its band showing all round), the board's, the coping's top. */
const RP = 2.3;
const RB = 2.5;
const ZC = -0.16;
const COPE = { front: -2.6, back: 1.4, drop: 1.6 };

/** An ellipsoid's distance (approximate), radii a (across) and c (up). */
function ellD(x: number, y: number, z: number, a: number, c: number): number {
  const k0 = len3(x / a, y / a, z / c);
  const k1 = len3(x / (a * a), y / (a * a), z / (c * c));
  return (k0 * (k0 - 1)) / k1;
}

/** The dome's latitude at p (0 at its foot … π/2 at its crown) and its azimuth (−π/2 straight at us). */
const lat = (x: number, y: number, z: number): number => Math.atan2((z - ZB) / HD, len2(x, y) / RD);

/** The tear: its middle (azimuth, latitude) and half sizes; inside it the dome is open. */
const TEAR = { a: -1.86, e: 0.36, da: 0.12, de: 0.3 };
function tearIn(a: number, e: number): number {
  const u = (a - TEAR.a) / TEAR.da;
  const v = (e - TEAR.e) / TEAR.de;
  // a rip along the cheese: long and narrow, tilted, its edges ragged
  const uu = u - 0.5 * v + 0.45 * Math.sin(v * 4 + 1) + 0.5 * (vnoise(v * 7, 3) - 0.5);
  return 1 - (len2(uu, v) + 0.25 * (vnoise(v * 9 + 3, 1) - 0.5));
}

/** A point on the dome's surface at (azimuth, latitude), pushed out by `o`. */
function onDome(a: number, e: number, o = 0): V3 {
  return [Math.cos(a) * Math.cos(e) * (RD + o), Math.sin(a) * Math.cos(e) * (RD + o), ZB + Math.sin(e) * (HD + o)];
}

/** A strand of cheese: a smooth run of points, each with its radius; `c` its middle, for a quick reject. */
interface Strand {
  pts: V3[];
  r: number[];
  c: V3;
}
/** A sagging string between two points: thick where it leaves each end, necking thin in the middle. */
function strand(a: V3, b: V3, sag: number, ra: number, rm: number, rb: number): Strand {
  const pts: V3[] = [];
  const r: number[] = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - sag * Math.sin(Math.PI * t)]);
    r.push(t < 0.5 ? ra + (rm - ra) * smooth(0, 0.5, t) : rm + (rb - rm) * smooth(0.5, 1, t));
  }
  return { pts, r, c: pts[3] };
}
/** The stretch strands at the dome's foot, pulled down and out to the crust; and the strings across the tear. */
const CR = RP - 0.16;
const ZCR = 0.24;
const FOOT_A = [-3.05, -2.75, -2.45, -2.15, -1.3, -0.95, -0.62, -0.32, -0.04, 0.22];
const STRANDS: Strand[] = [
  // each a drip of melted cheese running down the dome's skin to its foot, then stretched off it in a sagging string
  // to the crust, where it pools
  ...FOOT_A.map((a, i): Strand => {
    const pts: V3[] = [];
    const r: number[] = [];
    const e0 = 0.1 + 0.03 * (i % 3);
    for (let j = 0; j <= 2; j++) {
      const t = j / 2;
      pts.push(onDome(a + 0.02 * t, e0 + (0.02 - e0) * t, -0.03 + 0.05 * t));
      r.push(0.024 + 0.006 * t);
    }
    const foot = pts[pts.length - 1];
    const da = a + 0.06 * ((i % 3) - 1);
    const end: V3 = [Math.cos(da) * CR, Math.sin(da) * CR, ZCR - 0.05];
    const sag = 0.1 + 0.04 * (i % 3);
    for (let j = 1; j <= 6; j++) {
      const t = j / 6;
      pts.push([foot[0] + (end[0] - foot[0]) * t, foot[1] + (end[1] - foot[1]) * t, foot[2] + (end[2] - foot[2]) * t - sag * Math.sin(Math.PI * t)]);
      r.push(t < 0.55 ? 0.034 + (0.01 + 0.004 * (i % 2) - 0.034) * smooth(0, 0.55, t) : 0.011 + (0.03 - 0.011) * smooth(0.55, 1, t));
    }
    return { pts, r, c: foot };
  }),
  // and two strings stretched across the tear
  ...[0.3, -0.25].map((d, i) => strand(onDome(TEAR.a - TEAR.da * 1.1, TEAR.e + d * TEAR.de, -0.04), onDome(TEAR.a + TEAR.da * 1.1, TEAR.e + d * TEAR.de - 0.02, -0.04), 0.02 + 0.02 * i, 0.02, 0.006, 0.02)),
];
/** A tapered segment's distance (radius r0 at a to r1 at b). */
function segD(p: V3, a: V3, b: V3, r0: number, r1: number): number {
  const ex = b[0] - a[0];
  const ey = b[1] - a[1];
  const ez = b[2] - a[2];
  const t = sat(((p[0] - a[0]) * ex + (p[1] - a[1]) * ey + (p[2] - a[2]) * ez) / (ex * ex + ey * ey + ez * ez));
  return len3(p[0] - a[0] - ex * t, p[1] - a[1] - ey * t, p[2] - a[2] - ez * t) - (r0 + (r1 - r0) * t * t * (3 - 2 * t));
}

/** The water on the dome: a sheet over its crown and streams down its sides (azimuth, how far down, width). */
const STREAMS: [number, number, number][] = [
  [-2.75, 0.26, 0.26],
  [-2.15, 0.42, 0.2],
  [-1.4, 0.3, 0.28],
  [-0.62, 0.22, 0.26],
  [0.02, 0.36, 0.22],
];
const CAP = 1.0;
/** How far outside the water (positive) a point at (azimuth, latitude) is, in dome units. */
function waterMask(a: number, e: number): number {
  let m = (CAP - e) * HD * 0.8 - 0.06 * Math.sin(a * 9);
  for (const [sa, end, w] of STREAMS) {
    const da = Math.abs(((a - sa + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    const k = sat((e - end) / (CAP - end));
    const width = w * (0.45 + 0.55 * k) * (1 + 0.25 * Math.sin(e * 17 + sa * 5) + 0.12 * Math.sin(e * 41 + sa));
    const side = (da - width) * RD * Math.cos(e);
    const tip = (end - e) * HD * 0.9;
    m = Math.min(m, Math.max(side, tip));
  }
  return m;
}

let PART = 0;
const DD = [0, 0];
/** What the primary ray may see: 0 all, 1 the coping, board and pizza, 2 the dome (and its water and strands). */
let SEE = 0;
function sdf(p: V3, see = SEE): number {
  const [x, y, z] = p;
  let best = 1e9;
  let id = 0;
  if (see !== 2) {
    // the coping: a slab of granite, its front face falling away
    const cope = Math.max(z - ZC, y - COPE.back, COPE.front - y, -(z - ZC + COPE.drop));
    if (cope < best) {
      best = cope;
      id = 60;
    }
    // the board: a thick round of oak
    const r = len2(x, y);
    const board = Math.max(r - RB, Math.abs(z - ZC * 0.5) + ZC * 0.5);
    const boardR = len2(Math.max(r - RB + 0.04, 0), Math.max(Math.abs(z - ZC * 0.5) + ZC * 0.5 + 0.04, 0)) - 0.04;
    if (Math.max(board, boardR) < best) {
      best = Math.max(board, boardR);
      id = 50;
    }
    // the pizza: its base and cheese, a puffed crust round its edge, pepperoni proud of the cheese
    if (r < RP + 0.3 && z < 0.5) {
      const a = Math.atan2(y, x);
      const R = RP * (1 + 0.012 * Math.sin(3 * a + 1) + 0.008 * Math.sin(7 * a));
      const ring = R - 0.14;
      const top = 0.09 + 0.008 * vnoise(x * 6, y * 6);
      let d = Math.max(r - ring, z - top, -z);
      const crust = len2((r - ring) / 1.2, z - 0.13) - 0.12 - 0.012 * Math.sin(a * 11);
      d = Math.min(d, Math.max(crust, -z));
      if (d < best) {
        best = d;
        id = 40;
      }
      for (const [pr, pa, ps] of PEP) {
        const q = len2(x - Math.cos(pa) * pr, y - Math.sin(pa) * pr);
        if (q > ps + 0.06) continue;
        const pd = Math.max(q - ps, Math.abs(z - 0.106 - 0.03 * (q / ps) ** 2) - 0.013);
        if (pd < best) {
          best = pd;
          id = 41;
        }
      }
    }
  }
  if (see !== 1) {
    // far from the dome: its bound
    if (see === 2) best = Math.max(0.02, len3(x, y, (z - ZB - HD * 0.4) * 0.9) - (RD + 1.1));
    // the dome: a shell of mozzarella, open at its tear
    const dz = z - ZB;
    if (dz > -0.05 && len2(x, y) < RD + 0.6 && dz < HD + 0.5) {
      const a = Math.atan2(y, x);
      const e = Math.atan2(dz / HD, len2(x, y) / RD);
      // soft drape folds running down from the crown, deeper towards the foot, and a few lumps
      const fold = 0.028 * Math.sin(a * 8 + 1.4 * Math.sin(a * 3) + e * 2) * smooth(1.2, 0.15, e) + 0.012 * (vnoise(a * 5, e * 6) - 0.5);
      const dE = ellD(x, y, dz, RD, HD) - fold;
      let d = Math.max(Math.abs(dE + TH * 0.5) - TH * 0.5, -dz);
      const ti = tearIn(a, e);
      // its lips raised and rolled back, the torn window between them sunk and stretched thin
      if (ti > -0.5) d += 0.03 * smooth(0.25, 0.05, ti) * smooth(-0.5, -0.05, ti) * -1 + 0.035 * smooth(0, 0.35, ti);
      PART = 1;
      if (d < best) {
        best = d;
        id = 10 + PART;
      }
    }
    // the strands (they cast no shadow: too thin and the light comes through them)
    for (const s of see === 3 ? [] : STRANDS) {
      if (Math.abs(x - s.c[0]) > 1.1 || Math.abs(y - s.c[1]) > 1.1) continue;
      let sd = 1e9;
      for (let j = 1; j < s.pts.length; j++) sd = Math.min(sd, segD(p, s.pts[j - 1], s.pts[j], s.r[j - 1], s.r[j]));
      if (sd < best) {
        best = smin(best, sd, 0.07);
        id = 12;
      }
    }
  }
  DD[0] = best;
  DD[1] = id;
  return best;
}
const sdfAll = (p: V3): number => sdf(p, 0);

/** The pepperoni: radius out, azimuth, its own radius. Round the band outside the dome and inside it by the tear. */
const PEP: [number, number, number][] = [
  [1.72, -2.85, 0.2],
  [1.74, -2.05, 0.2],
  [1.72, -1.2, 0.21],
  [1.74, -0.42, 0.2],
  [1.72, 0.35, 0.2],
  [1.72, 2.85, 0.2],
  [1.3, -1.92, 0.2],
  [1.0, -1.7, 0.18],
  [1.02, -2.2, 0.17],
];

function sunShadow(p: V3, n: V3): number {
  const o: V3 = [p[0] + n[0] * 0.012, p[1] + n[1] * 0.012, p[2] + n[2] * 0.012];
  let res = 1;
  let t = 0.02;
  for (let i = 0; i < 44 && t < 5; i++) {
    const h = sdf([o[0] + SUN[0] * t, o[1] + SUN[1] * t, o[2] + SUN[2] * t], 3);
    if (h < 0.0008) return 0;
    res = Math.min(res, (16 * h) / t);
    t += Math.max(0.012, h * 0.85);
  }
  return smooth(0, 1, res);
}

function light(n: V3, rd: V3, sh: number, alb: RGB, o: { crisp?: number; rimK?: number; sss?: number } = {}): RGB {
  const l = dot(n, SUN);
  const crisp = o.crisp ?? 0.07;
  const key = sat((l + 0.02) / crisp) * (0.35 + 0.65 * Math.max(0, l)) * sh;
  const sky = 0.26 + 0.24 * Math.max(0, n[2]);
  const nv = Math.max(0, -dot(n, rd));
  const rim = (o.rimK ?? 1) * (1 - nv) ** 2.2 * Math.max(0, dot(n, SEA)) * 1.4;
  // cheese carries light under its skin: its shade warmed and lifted
  const sss = (o.sss ?? 0) * (1 - sat((l + 0.3) / 0.5)) * 0.35;
  const out: RGB = [0, 0, 0];
  for (let k = 0; k < 3; k++) out[k] = 255 * (alb[k] * (SUN_C[k] * key + SKY_C[k] * sky + [1.0, 0.75, 0.5][k] * sss) + SEA_C[k] * rim * (0.35 + 0.65 * alb[k]));
  return out;
}

const nvP = (n: V3, rd: V3): number => Math.max(0, -dot(n, rd));

function glint(n: V3, rd: V3, sh: number, tight: number, a: number): number {
  const s = Math.max(0, dot(reflect(rd, n), SUN));
  return sh * a * (smooth(tight, tight + (1 - tight) * 0.4, s) + 0.3 * s ** 10);
}

/** The storm sky seen in a reflection: grey, brighter towards the sun's break. */
function skyRefl(d: V3): RGB {
  const up = sat(d[2] * 1.4 + 0.2);
  let c = lerp3(hx('#3e4a58'), hx('#8a96a4'), up);
  c = add3(c, [255, 236, 200], 0.9 * Math.max(0, dot(d, SUN)) ** 6);
  return c;
}

// ——— shading ———

/** Whether a dome surface point faces into the dome (its inside, seen through the tear). */
const insideOf = (n: V3, p: V3): boolean => dot(n, norm([p[0], p[1], (p[2] - ZB) * 0.6])) < -0.2;

function shadeDome(p: V3, rd: V3, part: number): Sample {
  const n = normalAt(sdfAll, p, 0.0018);
  const sh = dot(n, SUN) > -0.1 ? sunShadow(p, n) : 0;
  const [x, y, z] = p;
  const a = Math.atan2(y, x);
  const e = lat(x, y, z);
  // mozzarella: cream, faint stretch fibres down from the crown, a few golden blisters low where it sits on the hot pizza
  let alb: RGB = part === 2 ? lerp3(hx('#eed8a8'), hx('#f8eac8'), fbm(x * 9, y * 9, 2)) : lerp3(hx('#eedfbc'), hx('#faf0da'), fbm(a * 3 + 2, e * 4, 3));
  const fib = 0.5 + 0.5 * Math.sin(a * 70 + fbm(a * 6, e * 3, 2) * 9);
  alb = mul3(alb, 0.96 + 0.05 * fib);
  if (part === 1) {
    const bl = smooth(0.7, 0.82, vnoise(a * 9 + 4, e * 12));
    alb = lerp3(alb, hx('#e8c27a'), bl * smooth(0.35, 0.08, e) * 0.7);
    // a few light browned blisters higher up, and pits: small dimples of shade in the skin
    alb = lerp3(alb, hx('#dcb070'), smooth(0.8, 0.88, vnoise(a * 14 + 9, e * 16)) * 0.55);
    alb = mul3(alb, 1 - 0.12 * smooth(0.78, 0.9, vnoise(a * 40 + 2, e * 46)));
    // the tear's lips: rolled back, stringy, warmer
    const ti = tearIn(a, e);
    if (ti > -0.35) alb = lerp3(alb, hx('#f2d8a8'), smooth(-0.35, 0, ti) * 0.55);
    // the lip's torn edge: a dark line of depth just inside it
    if (ti > -0.06 && ti < 0.1) alb = lerp3(alb, hx('#3a1a0c'), smooth(-0.06, 0.0, ti) * smooth(0.1, 0.03, ti) * 0.85);
    if (ti > 0.03) {
      // through the torn window: the pizza's pepperoni under a film of cheese stretched thin, strings across it
      const u = (a - TEAR.a) / TEAR.da;
      const v = (e - TEAR.e) / TEAR.de;
      const pu = u * TEAR.da * RD;
      const pv = v * TEAR.de * HD;
      const p1 = len2(pu + 0.02, pv + 0.08) / 0.17;
      const p2 = len2(pu - 0.1, pv - 0.36) / 0.15;
      const p3 = len2(pu + 0.16, pv + 0.42) / 0.14;
      let under: RGB = lerp3(hx('#7a2414'), hx('#b0502c'), smooth(0.4, 0.7, fbm(u * 3, v * 3, 2)));
      for (const q of [p1, p2, p3]) {
        if (q < 1) {
          let pc = lerp3(hx('#a8261a'), hx('#c83c28'), fbm(u * 5 + q, v * 5, 2));
          pc = lerp3(pc, hx('#e89a80'), 0.5 * smooth(0.66, 0.76, fbm(u * 14, v * 14, 2)));
          // cupped: its rim charred and lit, its middle in shade
          pc = mul3(pc, 0.75 + 0.3 * smooth(0.3, 0.8, q));
          pc = lerp3(pc, hx('#3a0e06'), smooth(0.8, 0.98, q) * 0.9);
          under = pc;
        }
      }
      under = mul3(under, 0.62 + 0.38 * smooth(1, -0.6, v));
      // its inner walls: torn cheese in shade just inside the lips
      under = lerp3(under, hx('#9a7a4a'), smooth(0.28, 0.08, ti) * 0.85);
      // the film over it, thinnest in the middle, and the strings across
      const film = 0.03 + 0.1 * smooth(0.35, 0.0, ti);
      const str = smooth(0.82, 0.96, Math.abs(Math.sin(v * 9 + 0.6 * Math.sin(u * 3)))) * smooth(0.6, 0.9, vnoise(u * 3, v * 6));
      alb = lerp3(lerp3(under, alb, film), hx('#fff4dc'), str * 0.25);
    }
  }
  alb = mul3(alb, 1 / 255);
  // inside the shell (seen through the tear): in the dome's own shade
  const inside = insideOf(n, p);
  // the water sheeting down it: where it runs the cheese is a touch darker and cooler under a glassy film
  const tiG = part === 1 ? tearIn(a, e) : -1;
  const wm = part === 1 && !insideOf(n, p) && tiG < -0.3 ? waterMask(a, e) : 1;
  const wet = smooth(0.02, -0.03, wm);
  if (wet > 0) alb = lerp3(alb, [0.8, 0.86, 0.86], wet * 0.25);
  let c = light(n, rd, inside ? 0 : sh, alb, { crisp: 0.05, sss: 0.9, rimK: 1.8 });
  // a string: thin enough for the light to come through it, never darker than warm cream-shade
  if (part === 2) c = lerp3(c, mul3([255, 236, 196], 0.8 + 0.25 * sh), 0.6);
  // inside: the sun through the cheese, a warm glow
  if (inside) c = add3(mul3(c, 0.5), [200, 150, 90], 0.45);
  // its wet gloss: a hot spot from the sun, the sky in its sheen
  c = add3(c, [255, 250, 236], glint(n, rd, sh, 0.96, tiG > 0 ? 0.3 : 1.2));
  // a pearly sheen
  c = add3(c, [180, 200, 230], 0.12 * (1 - nvP(n, rd)) ** 2);
  const nv = Math.max(0, -dot(n, rd));
  c = lerp3(c, skyRefl(reflect(rd, n)), 0.12 * (1 - nv) ** 3);
  if (wet > 0) {
    // the film: the storm and the sun mirrored in it, streaks running down, foam lacing its edges and the crown
    c = lerp3(c, skyRefl(reflect(rd, n)), wet * (0.25 + 0.5 * (1 - nv) ** 2));
    c = add3(c, [255, 255, 255], wet * 0.3 * smooth(0.62, 0.9, vnoise(a * 34, e * 3)));
    c = add3(c, [255, 252, 240], wet * glint(n, rd, sh, 0.97, 3));
    // a bright edge where the sheet's rim catches the sun, and a refracted streak down its middle
    c = add3(c, [255, 255, 250], wet * smooth(-0.05, -0.01, wm) * 0.18 * (0.4 + 0.6 * sh));
    // beads riding the film
    const bd = vnoise(a * 60, e * 50);
    c = add3(c, [255, 255, 255], wet * smooth(0.86, 0.9, bd) * 0.7 * (0.4 + 0.6 * sh));
    c = add3(c, [235, 250, 255], wet * 0.35 * smooth(0.8, 0.95, Math.sin(a * 23 + Math.sin(e * 7)) * 0.5 + 0.5) * smooth(-0.2, -0.06, wm));
    const foam = smooth(-0.07, -0.01, wm) * smooth(0.04, -0.01, wm) * 0.4 + smooth(0.6, 0.72, fbm(a * 7 + 3, e * 10, 3)) * smooth(CAP - 0.3, CAP + 0.15, e);
    c = lerp3(c, mul3([255, 255, 255], 0.62 + 0.45 * sh), sat(foam) * wet * 0.9);
  }
  return { id: part === 2 ? 12 : 11, c };
}

function shadePizza(p: V3, rd: V3, pep: boolean): Sample {
  const n = normalAt(sdfAll, p, 0.0016);
  const [x, y, z] = p;
  const sh = dot(n, SUN) > -0.08 ? sunShadow(p, n) : 0;
  // under the dome (seen through the tear): its own shade
  const under = len2(x, y) < RD + 0.02;
  const shK = under ? 0 : sh;
  if (pep) {
    let alb: RGB = lerp3(hx('#a0241a'), hx('#c8402a'), fbm(x * 9, y * 9, 2));
    alb = lerp3(alb, hx('#e8a08a'), 0.5 * smooth(0.62, 0.74, fbm(x * 26, y * 26, 2)));
    let best = 9;
    for (const [pr, pa, ps] of PEP) best = Math.min(best, len2(x - Math.cos(pa) * pr, y - Math.sin(pa) * pr) / ps);
    alb = lerp3(alb, hx('#4a1208'), smooth(0.72, 0.98, best) * 0.7);
    let c = light(n, rd, shK, mul3(alb, 1 / 255), { crisp: 0.05 });
    if (under) c = add3(mul3(c, 0.55), [150, 70, 40], 0.35);
    c = add3(c, [255, 255, 255], glint(n, rd, shK, 0.86, 0.9));
    return { id: 41, c };
  }
  const r = len2(x, y);
  const ring = RP - 0.14;
  if (r < ring - 0.03 && z > 0.06) {
    // cheese melted over sauce, browned in blisters, the sauce showing in its gaps; basil
    const m = fbm(x * 3.2 + 7, y * 3.2 - 1, 4);
    const bl = vnoise(x * 6 + 3, y * 6 - 2);
    const sauce = smooth(0.43, 0.36, m);
    let alb: RGB = lerp3(hx('#f6e6b6'), hx('#fff4d2'), fbm(x * 14, y * 14, 2));
    alb = lerp3(alb, hx('#d89a48'), 0.75 * smooth(0.56, 0.78, bl));
    alb = lerp3(alb, hx('#8a4a1a'), 0.7 * smooth(0.84, 0.92, bl));
    alb = lerp3(alb, lerp3(hx('#a82a14'), hx('#d0482a'), fbm(x * 12, y * 12 + 4, 2)), sauce);
    if (vnoise(x * 5 + 9, y * 5) > 0.82) alb = lerp3(alb, hx('#2e6a22'), 0.85);
    let c = light(n, rd, shK, mul3(alb, 1 / 255), { crisp: 0.05 });
    if (under) c = add3(mul3(c, 0.5), [150, 110, 60], 0.3);
    c = add3(c, [240, 248, 255], glint(n, rd, shK, 0.9, 0.5) * (1 - sauce * 0.4));
    return { id: 42, c };
  }
  // the crust: puffed, browned on its crown, charred leopard spots, flour
  const up = n[2];
  const bake = fbm(x * 4, y * 4 + z * 9, 3);
  let alb: RGB = lerp3(hx('#dca660'), hx('#b0642a'), smooth(0.2, 0.9, up) * 0.8 + 0.25 * bake);
  alb = lerp3(alb, hx('#f0d4a0'), smooth(0.1, -0.5, up) * 0.7);
  alb = lerp3(alb, hx('#3a1a0a'), smooth(0.74, 0.82, vnoise(x * 11, y * 11 + z * 20)) * smooth(0.3, 0.7, up));
  if (hash(Math.floor(x * 60), Math.floor(y * 60 + z * 40)) > 0.985) alb = lerp3(alb, hx('#fbf4e6'), 0.7);
  const c = add3(light(n, rd, sh, mul3(alb, 1 / 255), { crisp: 0.07 }), [255, 255, 255], glint(n, rd, sh, 0.93, 0.25));
  return { id: 40, c };
}

function shadeBoard(p: V3, rd: V3): Sample {
  const n = normalAt(sdfAll, p, 0.0018);
  const sh = sunShadow(p, n);
  const [x, y] = p;
  // oak: grain running across, darker latewood bands, wet at its edge from the spray
  const g = Math.sin((x + 0.3 * fbm(x * 0.6, y * 3, 3)) * 22);
  let alb: RGB = lerp3(hx('#8a5a32'), hx('#b07a46'), 0.5 + 0.5 * g);
  alb = mul3(alb, 0.85 + 0.2 * fbm(x * 2, y * 8, 2));
  if (n[2] < 0.6) alb = mul3(alb, 0.75);
  let c = light(n, rd, sh, mul3(alb, 1 / 255), { crisp: 0.08 });
  c = add3(c, [255, 255, 255], glint(n, rd, sh, 0.9, 0.6));
  return { id: 50, c };
}

function shadeCope(p: V3, rd: V3): Sample {
  const n = normalAt(sdfAll, p, 0.002);
  const sh = sunShadow(p, n);
  const [x, y, z] = p;
  const top = n[2] > 0.6;
  // granite: grey with black mica and white feldspar specks, big dressed blocks with joints, wet and dark in pools
  const u = x * 2.2;
  const v = top ? y * 2.2 : z * 2.2;
  let alb: RGB = lerp3(hx('#6a6e74'), hx('#8a8e94'), fbm(u * 0.8, v * 0.8, 3));
  const sp = hash(Math.floor(u * 30), Math.floor(v * 30));
  if (sp > 0.82) alb = mul3(alb, 0.55);
  else if (sp < 0.1) alb = lerp3(alb, hx('#d8d4cc'), 0.6);
  const bx = Math.abs(((x + 0.6) / 2.6 - Math.round((x + 0.6) / 2.6)) * 2.6);
  if (bx < 0.03) alb = mul3(alb, 0.35);
  const wet = smooth(0.5, 0.65, fbm(x * 0.9 + 4, y * 1.6, 3));
  alb = mul3(alb, 1 - 0.35 * wet);
  if (!top) alb = mul3(alb, 0.8);
  let c = light(n, rd, sh, mul3(alb, 1 / 255), { crisp: 0.12, rimK: 0.5 });
  c = add3(c, [255, 255, 255], glint(n, rd, sh, 0.85, 0.3 + 1.4 * wet));
  c = lerp3(c, skyRefl(reflect(rd, n)), 0.25 * wet * (top ? 1 : 0.3));
  if (!top) c = mul3(c, 0.5 + 0.5 * smooth(ZC - COPE.drop, ZC, z));
  return { id: 60, c };
}

function sample(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const t = march(sdf, EYE, rd, 5, 18, 0.0008, 200);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  sdf(p);
  const id = DD[1];
  if (id === 60) return shadeCope(p, rd);
  if (id === 50) return shadeBoard(p, rd);
  if (id === 40 || id === 41) return shadePizza(p, rd, id === 41);
  return shadeDome(p, rd, id - 10);
}

function inkW(a: number, b: number): number {
  if (a === 0 || b === 0) return a === 12 || b === 12 ? 0.5 : 2.2;
  const ga = Math.floor(a / 10);
  const gb = Math.floor(b / 10);
  if ((a === 12 || b === 12) && ga !== gb) return 0.15;
  if (ga !== gb) return ga === 1 || gb === 1 ? 1.8 : 1.4;
  if (a === 12 || b === 12) return 0;
  return 1.0;
}

// ——— the storm, the sea and the breaker, per pixel ———

/** The dome's crown on the card, where the breaker lands. */
const CROWN = CAM.proj([0, 0, ZB + HD]);
/** The horizon (the sea's far edge) on the card. */
const HZ = Math.round(CAM.proj([0, 400, 0])[1]);
/** The sun's break in the cloud (on the card), where its shafts come from. */
const BREAK: Pt = [64, -26];

/** The sun's shaft from the break down across the dome's left side: 0 … 1. */
function shaft(x: number, y: number): number {
  const ax = 250 - BREAK[0];
  const ay = 150 - BREAK[1];
  const t = ((x - BREAK[0]) * ax + (y - BREAK[1]) * ay) / (ax * ax + ay * ay);
  const d = Math.abs((x - BREAK[0]) * ay - (y - BREAK[1]) * ax) / Math.sqrt(ax * ax + ay * ay);
  return sat(t * 1.2) * smooth(30 + 90 * t, 10 + 30 * t, d) * smooth(1.5, 0.6, t);
}

function skyPx(x: number, y: number): RGB {
  // the storm: heavy slate cloud in lumps, lit silver round the break; the break itself pale gold
  const cl = fbm(x * 0.011 + 3, y * 0.02, 5);
  const d = len2((x - BREAK[0]) * 0.8, y - BREAK[1]);
  const brk = smooth(150, 40, d + (cl - 0.5) * 90);
  let c = lerp3(hx('#2a3240'), hx('#4a5462'), cl);
  c = mul3(c, 0.85 + 0.3 * smooth(0.4, 0.7, fbm(x * 0.03, y * 0.05, 3)));
  // the cloud's edges lit round the break
  c = add3(c, [255, 230, 180], 0.55 * smooth(230, 120, d) * smooth(0.45, 0.62, cl));
  c = lerp3(c, hx('#fff2d0'), brk * 0.8);
  // its shafts: rays down and to the right from the break
  const ang = Math.atan2(y - BREAK[1], x - BREAK[0]);
  const ray = smooth(0.55, 0.9, Math.sin(ang * 40 + 1) * 0.5 + 0.5) * smooth(-0.2, 0.9, Math.sin(ang * 13) * 0.5 + 0.5);
  c = add3(c, [255, 236, 190], 0.08 * ray * smooth(420, 80, d));
  // the shaft: a cone of light from the break down to the dome
  c = add3(c, [255, 236, 190], 0.16 * shaft(x, y));
  // lower towards the horizon: rain-hazed
  c = lerp3(c, hx('#5a6470'), 0.35 * smooth(HZ - 40, HZ, y));
  return c;
}

function seaPx(x: number, y: number): RGB {
  // the swell: heaving slate-green water, foam streaks blown across it, the sun's glitter under the break
  const t = (y - HZ) / (H - HZ);
  const zz = 1 / (t + 0.04);
  const sx = (x - 280) * (t + 0.04);
  const sw = fbm(sx * 0.03 + 2, zz * 0.6, 4);
  let c = lerp3(hx('#2a4448'), hx('#587a78'), sw);
  c = mul3(c, 0.8 + 0.35 * t);
  const foam = smooth(0.62, 0.72, fbm(sx * 0.08 + 9, zz * 1.4, 3)) * (0.4 + 0.6 * vnoise(sx * 0.3, zz * 3)) * smooth(0.04, 0.3, t);
  c = lerp3(c, hx('#d8e0e0'), foam * 0.75);
  // glitter under the break
  const gl = smooth(200, 0, Math.abs(x - 110 - t * 40)) * (hash(Math.floor(x / 2), Math.floor(y / 1.5)) > 0.992 ? 1 : 0);
  c = add3(c, [255, 240, 200], 0.6 * gl * (1 - t));
  // the shaft's pool of light on the sea, with its glints
  const pool = smooth(170, 30, len2((x - 90) * 0.6, (y - HZ - 30) * 1.4));
  c = add3(c, [255, 236, 190], 0.28 * pool);
  c = add3(c, [255, 246, 220], pool * (hash(Math.floor(x / 3) + 7, Math.floor(y / 2)) > 0.975 ? 0.5 : 0));
  // haze at the horizon
  c = lerp3(c, hx('#6a7480'), 0.35 * smooth(HZ + 14, HZ, y));
  c = add3(c, [220, 220, 200], 0.25 * smooth(3, 0, Math.abs(y - HZ - 1)));
  return c;
}

/** The breaker, on the card: a plunging wave rolling in from the right. OUTER runs up its back from the sea, over its
 *  crest and along the top of its lip to the lip's tip on the dome's crown; INNER runs back from the tip along the
 *  lip's underside and down its hollow face to the sea. The water is between them; under the lip is its throat. */
const TIP: Pt = [CROWN[0] - 38, CROWN[1] + 18];
const [C0, C1] = CROWN;
const OUTER = catmull(
  [
    [584, 16],
    [540, 12],
    [490, 10],
    [440, 11],
    [C0 + 120, C1 - 50],
    [C0 + 80, C1 - 46],
    [C0 + 40, C1 - 38],
    [C0 + 8, C1 - 24],
    [C0 - 20, C1 - 4],
    TIP,
  ],
  10,
);
/** Where the face meets the sea behind the coping. */
const SEA_Y = CAM.proj([0, COPE.back, ZC])[1] + 4;
const INNER = catmull(
  [
    TIP,
    [C0 - 22, C1 + 14],
    [C0 + 8, C1 + 2],
    [C0 + 44, C1 - 6],
    [C0 + 80, C1 - 8],
    [C0 + 112, C1 - 4],
    [430, 52],
    [450, 76],
    [466, 112],
    [476, 160],
    [486, SEA_Y + 4],
  ],
  10,
);
const OUTER_S = lengths(OUTER);
const INNER_S = lengths(INNER);
const WATER: Pt[] = [...OUTER, ...INNER.slice(1), [W + 20, SEA_Y + 4], [W + 20, 16]];
const THROAT: Pt[] = [...INNER, [TIP[0] - 30, SEA_Y + 4]];
/** Even-odd: is (x, y) inside the polygon? */
function inPoly(poly: Pt[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function wavePx(x: number, y: number, o: Float32Array): void {
  let c = y < HZ ? skyPx(x, y) : seaPx(x, y);
  if (x > TIP[0] - 40 && inPoly(THROAT, x, y)) {
    // under the lip: the wave pouring down onto the dome's shoulder, a curtain of white water in ropes, the sun's
    // green through the thin water between them, darker deep in the hollow
    const t = sat((y - TIP[1]) / (SEA_Y - TIP[1]));
    let w = lerp3(hx('#2c7068'), hx('#0c2a30'), smooth(0, 0.8, t));
    w = add3(w, [90, 200, 160], 0.35 * smooth(0.3, 0, t));
    const rope = smooth(0.3, 0.6, vnoise(x * 0.11 + 3, y * 0.01 - 1)) * (0.75 + 0.25 * fbm(x * 0.05, y * 0.05, 2));
    w = lerp3(w, hx('#eef6f4'), rope * (0.8 + 0.15 * t));
    c = lerp3(w, hx(INK), smooth(1.2, 0.3, Math.abs(nearest(INNER, INNER_S, x, y)[1])) * 0.6);
  } else {
    const w = waterAt(x, y);
    if (w) c = w;
  }
  put(o, c);
}

/** The lip, again, in front of the dome where it comes over the crown. */
function lipPx(x: number, y: number, o: Float32Array): void {
  if (x > C0 + 120) return;
  const w = waterAt(x, y);
  if (w) put(o, w);
}

/** The breaker's water at (x, y), or null outside it. */
function waterAt(x: number, y: number): RGB | null {
  if (x > TIP[0] - 4 && inPoly(WATER, x, y)) {
    const [so, dO] = nearest(OUTER, OUTER_S, x, y);
    const [, dI] = nearest(INNER, INNER_S, x, y);
    const ao = Math.abs(dO);
    const f = ao / (ao + Math.abs(dI) + 1e-6);
    const k = so / OUTER_S[OUTER_S.length - 1];
    const thick = ao + Math.abs(dI);
    // the body: dark slate-green where it's thick (its back, its foot), bright translucent green where the sun comes
    // through the thin crest and lip, darker on its hollow side
    const thin = smooth(110, 24, thick);
    let w = lerp3(hx('#16383e'), hx('#2a6e6a'), smooth(0.15, 0.55, k));
    w = lerp3(w, hx('#8eecc8'), thin * smooth(0.3, 0.55, k) * (1 - 0.3 * f));
    // the lip's underside, over the hollow, in its own shade
    w = mul3(w, 1 - 0.3 * smooth(0.6, 1, f) * smooth(0.5, 0.7, k));
    // its foot dark, a boil of white where it meets the sea
    const foot = smooth(SEA_Y - 70, SEA_Y, y);
    w = lerp3(w, hx('#0e262c'), foot * 0.5);
    w = lerp3(w, hx('#eef4f2'), smooth(SEA_Y - 18, SEA_Y, y + 10 * (fbm(x * 0.06, y * 0.1, 2) - 0.5)) * 0.85);
    // foam lacing streaming along the sheet with the flow
    const lace = smooth(0.5, 0.72, vnoise(so * 0.06, f * 9 + 2)) * smooth(0.4, 0.6, fbm(so * 0.03 + 4, f * 3, 3));
    w = lerp3(w, hx('#eef4f2'), lace * 0.9);
    // the crest and the lip's top: a whitecap riding it, lit by the sun
    const cap = smooth(9, 2, ao) * smooth(0.25, 0.45, k);
    w = lerp3(w, hx('#fbfdfc'), cap * (0.6 + 0.4 * vnoise(so * 0.2, 1)));
    w = add3(w, [255, 246, 220], 0.3 * smooth(16, 3, ao) * smooth(0.3, 0.6, k));
    // foam fingers curling off the lip's outer edge
    const claw = smooth(0.42, 0.55, k) * smooth(0.97, 0.88, k);
    if (ao < 5 + 5 * Math.max(0, Math.sin(so * 0.22))) w = lerp3(w, hx('#fbfdfc'), claw * 0.95);
    // the lip's tip: all white water as it lands
    w = lerp3(w, hx('#f4f8f6'), smooth(0.86, 0.97, k) * 0.9);
    // inked: its outer edge bold, the hollow side's edge finer
    return lerp3(w, hx(INK), Math.max(smooth(1.8, 0.5, ao) * 0.85, smooth(1.2, 0.3, Math.abs(dI)) * 0.6));
  }
  return null;
}

// ——— the white water and the spray ———

interface Puff {
  x: number;
  y: number;
  r: number;
  z: number;
}
const rnd = (i: number, k: number): number => hash(i * 5 + 11, k * 17 + 3);
/** The white water bursting where the lip lands on the crown: billows thrown up and out both ways. */
const BURST: Puff[] = (() => {
  const out: Puff[] = [];
  // white water where the lip lands, just left of the crown: a heap at the tip, sheeting down the left shoulder in a
  // thinning tongue
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const th = Math.PI / 2 + 0.25 + t * 0.75;
    const [px, py] = CAM.proj([RD * Math.cos(th) * 1.02, -0.3, ZB + HD * Math.sin(th) * 1.02]);
    const r = 17 - t * 10 + rnd(i, 3) * 4;
    out.push({ x: px, y: py - r * 0.2, r, z: 1 - t + rnd(i, 4) * 0.3 });
  }
  for (let i = 0; i < 5; i++) {
    out.push({ x: TIP[0] - 14 + i * 9 + (rnd(i, 1) - 0.5) * 6, y: TIP[1] - 10 - rnd(i, 2) * 10 - Math.sin((i / 4) * Math.PI) * 8, r: 11 + rnd(i, 6) * 5, z: 1.3 + rnd(i, 7) * 0.3 });
  }
  return out;
})();

function foamPx(list: Puff[]): (x: number, y: number, o: Float32Array) => void {
  return (x, y, o) => {
    let best = -1;
    let bz = -1e9;
    let nx = 0;
    let ny = 0;
    let nz = 0;
    let edge = 0;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const dx = x - p.x;
      const dy = y - p.y;
      if (Math.abs(dx) > p.r * 1.2 || Math.abs(dy) > p.r * 1.2) continue;
      const a = Math.atan2(dy, dx);
      const rr = p.r * (1 + 0.1 * Math.sin(a * 6 + i) + 0.06 * Math.sin(a * 11 + i * 2));
      const d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr) continue;
      const h = Math.sqrt(rr * rr - d2);
      const zz = p.z * 30 + h;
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
    const bmp = fbm(x * 0.2 + best, y * 0.2, 3) - 0.5;
    const n = norm([nx * 0.8 + bmp * 0.18, ny * 0.8 + bmp * 0.18, nz + 0.2]);
    const l = n[0] * -0.6 + n[1] * -0.55 + n[2] * 0.58;
    const sun = sat((l + 0.05) / 0.25) * (0.5 + 0.5 * Math.max(0, l));
    let c: RGB = [255 * (0.5 + 0.62 * sun), 255 * (0.58 + 0.56 * sun), 255 * (0.62 + 0.52 * sun)];
    // thin spray at its rim: a little of the sea's green through it
    put(o, c, sat(edge * 1.2) * 0.97);
  };
}

/** Spray flung off the dome's sides, clear of the pizza: fans of drops and streaks thrown outwards. */
const FLING = (() => {
  const out: { x: number; y: number; vx: number; vy: number; r: number }[] = [];
  for (const [ea, side] of [
    [-2.75, -1],
    [-2.3, -1],
    [-0.35, 1],
    [0.1, 1],
  ] as [number, number][]) {
    const [sx, sy] = CAM.proj(onDome(ea, 0.42, 0.05));
    for (let i = 0; i < 9; i++) {
      out.push({ x: sx, y: sy, vx: side * (30 + rnd(i + ea * 10, 5) * 70), vy: -12 + rnd(i + ea * 10, 6) * 34, r: 1.2 + rnd(i + ea * 10, 7) * 2.6 });
    }
  }
  return out;
})();

function spray(ctx: Ctx, k: number, a: number): void {
  ctx.lineCap = 'round';
  for (const f of FLING) {
    const x = f.x + f.vx * k;
    const y = f.y + f.vy * k + 30 * k * k;
    ctx.strokeStyle = rgba('#eaf4f2', 0.75 * a);
    ctx.lineWidth = f.r;
    ctx.beginPath();
    ctx.moveTo(f.x + f.vx * k * 0.7, f.y + f.vy * k * 0.7 + 30 * (k * 0.7) ** 2);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = rgba('#ffffff', 0.95 * a);
    ctx.beginPath();
    ctx.arc(x, y, f.r * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The spray over the burst: fine drops thrown high. */
function drops(ctx: Ctx, k: number, a: number, n = 18, big = 1): void {
  for (let i = 0; i < n; i++) {
    const ang = -Math.PI / 2 + (rnd(i, 21) - 0.5) * 2.4;
    const d = (30 + rnd(i, 22) * 70) * k;
    const x = TIP[0] + 10 + Math.cos(ang) * d * 1.4;
    const y = TIP[1] - 16 + Math.sin(ang) * d * 0.8 + 26 * k * k;
    ctx.fillStyle = rgba(rnd(i, 23) > 0.3 ? '#ffffff' : '#bfe0d8', a * (0.6 + 0.4 * rnd(i, 24)));
    ctx.beginPath();
    ctx.arc(x, y, (0.9 + rnd(i, 25) * 1.8) * big, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Lumps of white water drawn on the canvas as one mass: inked round its outline, lit from the sun's side, cool in
 *  their shade. Each [x, y, r]; they grow and shrink rather than fade, so they never go grey. */
function puffs(ctx: Ctx, list: [number, number, number][]): void {
  ctx.fillStyle = INK;
  ctx.beginPath();
  for (const [x, y, r] of list) {
    if (r < 0.5) continue;
    ctx.moveTo(x + r + 1.2, y);
    ctx.arc(x, y, r + 1.2, 0, Math.PI * 2);
  }
  ctx.fill();
  for (const [x, y, r] of list) {
    if (r < 0.5) continue;
    const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.65, '#eef4f2');
    g.addColorStop(1, '#b4ccca');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Water sheeting down the dome's two shoulders: glassy bands running from the crown down its outline. */
function sheets(ctx: Ctx, v: number, a: number): void {
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const reach = (0.2 + 0.5 * v) * (1 - j * 0.18);
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) {
        const th = Math.PI / 2 - side * (0.15 + (i / 16) * reach);
        const [px, py] = CAM.proj([RD * Math.cos(th) * (1.02 - j * 0.04), -0.1 - j * 0.25, ZB + HD * Math.sin(th) * (1.02 - j * 0.04)]);
        if (i) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.strokeStyle = rgba('#dff0ee', 0.4 * a);
      ctx.lineWidth = 7 - j * 1.5;
      ctx.stroke();
      ctx.strokeStyle = rgba('#ffffff', 0.55 * a);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

// ——— the layers ———

const L = keyLight({ x: 90, y: -40, col: '#ffe8c0', reach: 520, dark: '#0c1218', fill: '#2a3848', hot: '#ffffff' });

/** The dome's sprite: the dome, its water and strands, the white water over its crown. */
const DOME_BOX = (() => {
  const [lx] = CAM.proj([-RD - 0.25, 0, ZB]);
  const [rx] = CAM.proj([RD + 0.25, 0, ZB]);
  const [, by] = CAM.proj([0, -RD, ZB]);
  return { x: Math.floor(lx) - 6, y: Math.max(0, Math.floor(CROWN[1] - 80)), w: Math.ceil(rx - lx) + 12, h: Math.ceil(by - CROWN[1] + 80) + 6 };
})();

function traced(ctx: Ctx, see: number, box: { x: number; y: number; w: number; h: number }): void {
  SEE = see;
  traceSolid(ctx, box, 2, sample, inkW, hex(INK), 40);
  SEE = 0;
}

// ——— live: the storm (the ambient) ———

/** The rain's slant (x per y: the gale drives it in from the right, off the sea). */
const SLANT = -0.32;

/** The ambient: the storm going on all loop, a function of the loop's phase p (each thing comes round a whole number of
 *  times a loop): rain driven slantwise across the card, brightest in the sun's shaft; spindrift torn off the
 *  breaker's crest and blown back over it; drops still flicking off the dome's sides where the spray flies; water
 *  running down the dome's streams (glints sliding down them, squashed with the dome); and the sun glittering on the
 *  sea under the break. */
function stormAmbient(k: CardLive): RareAmbient {
  const dome = k.sprite('dome');
  const [, footY] = CAM.proj([0, 0, ZB]);
  /** A point on the dome as its sprite is placed now (the beat squashes it about its foot). */
  const onSprite = (x: number, y: number): [number, number] => [CROWN[0] + (x - CROWN[0]) * dome.scaleX, footY + (y - footY) * dome.scaleY];
  const calm = k.calm;
  const rain = Array.from({ length: calm ? 30 : 90 }, (_, i) => {
    const z = rnd(i, 41);
    const len = 10 + z * 16;
    return { x0: -10 + rnd(i, 42) * (W + 120), f0: rnd(i, 43), c: 10 + Math.round(z * 4), len, d: H + 40 + len, w: 0.8 + z * 1, a: 0.3 + z * 0.25 };
  });
  /** Spindrift off the crest: where on the lip's top (its share of OUTER), how far it's blown. */
  const drift = Array.from({ length: calm ? 12 : 34 }, (_, i) => {
    const at = OUTER[Math.floor((0.28 + 0.5 * rnd(i, 44)) * (OUTER.length - 1))];
    return { x: at[0], y: at[1], f0: rnd(i, 45), c: 2 + Math.floor(rnd(i, 46) * 3), dx: 26 + rnd(i, 47) * 40, dy: -10 - rnd(i, 48) * 22, r: 0.7 + rnd(i, 49) * 1.1 };
  });
  /** Drops flicking off the dome's sides: the still's spray, a few at a time. */
  const flick = FLING.filter((_, i) => !calm || i % 3 === 0).map((f, i) => ({ ...f, f0: rnd(i, 51), c: 3 + Math.floor(rnd(i, 52) * 3) }));
  /** Surges of water running down the dome's streams (three a stream). */
  const runs = STREAMS.flatMap(([a, end], j) => [0, 1 / 3, 2 / 3].map((o) => ({ a, end, f0: (o + rnd(j, 53) * 0.3) % 1, c: 2 + (j % 2) })));
  /** The sun's glitter on the sea under the break. */
  const glit = Array.from({ length: calm ? 7 : 20 }, (_, i) => ({ x: 18 + rnd(i, 54) * 130, y: HZ + 6 + rnd(i, 55) ** 1.5 * 46, f0: rnd(i, 56), c: 3 + Math.floor(rnd(i, 57) * 4) }));
  return {
    draw(ctx, p) {
      ctx.save();
      ctx.lineCap = 'round';
      // the sun on the sea: points of glitter winking
      ctx.globalCompositeOperation = 'lighter';
      for (const g of glit) {
        const q = (g.f0 + g.c * p) % 1;
        const w = bump(q / 0.35, 0.4);
        if (w < 0.02) continue;
        glowFast(ctx, g.x, g.y, 4 + 3 * w, '#fff0c8', 0.62 * w);
        ctx.fillStyle = rgba('#fffaf0', Math.min(1, 1.1 * w));
        ctx.fillRect(g.x - 2.5 * w, g.y - 0.5, 5 * w, 1);
      }
      ctx.globalCompositeOperation = 'source-over';
      // water running down the dome: surges sliding down each stream, a lens of water (its cool shadow under it, its
      // sun-lit glint on top), in at nothing at the crown's sheet and out at nothing at the stream's end
      for (const r of runs) {
        const q = (r.f0 + r.c * p) % 1;
        // (from just below the crown's sheet, so none starts over the white water on the crown)
        const e = CAP - 0.05 - (CAP - 0.05 - r.end) * q;
        const a = Math.sin(Math.PI * q) ** 0.7;
        const [x0, y0] = onSprite(...CAM.proj(onDome(r.a, e + 0.13, 0.04)));
        const [x1, y1] = onSprite(...CAM.proj(onDome(r.a, e, 0.04)));
        const sy = 1.6;
        ctx.strokeStyle = rgba('#5a7a84', 0.4 * a);
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.moveTo(x0, y0 + sy);
        ctx.lineTo(x1, y1 + sy);
        ctx.stroke();
        // its body of water, soft, and the sun's glint along it (warm on the sun's side)
        const warm = r.a < -1.5;
        ctx.strokeStyle = rgba(warm ? '#fff6e4' : '#eef8f8', 0.35 * a);
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
        ctx.strokeStyle = rgba(warm ? '#fffaf0' : '#ffffff', 0.75 * a);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo((x0 * 2 + x1) / 3, (y0 * 2 + y1) / 3);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
      // drops flicking off the dome's sides, arcing out and down
      for (const f of flick) {
        const q = (f.f0 + f.c * p) % 1;
        const t = 0.25 + 0.9 * q;
        const x = f.x + f.vx * t;
        const y = f.y + f.vy * t + 30 * t * t;
        const a = Math.min(1, q * 6) * (1 - q);
        ctx.fillStyle = rgba('#f4faf8', 0.85 * a);
        ctx.beginPath();
        ctx.arc(x, y, f.r * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      // spindrift: fine spray torn off the crest and blown up and back over the wave
      for (const s of drift) {
        const q = (s.f0 + s.c * p) % 1;
        const x = s.x + s.dx * q;
        const y = s.y + s.dy * q - 6 * Math.sin(Math.PI * q);
        const a = Math.min(1, q * 5) * (1 - q) ** 1.4;
        ctx.fillStyle = rgba('#f2f8f6', 0.8 * a);
        ctx.beginPath();
        ctx.arc(x, y, s.r * (1 + 0.5 * q), 0, Math.PI * 2);
        ctx.fill();
      }
      // the rain, driven slantwise across everything, brightest in the sun's shaft
      for (const d of rain) {
        const f = (d.f0 + d.c * p) % 1;
        const y1 = -20 + f * d.d;
        const y0 = y1 - d.len;
        const x1 = d.x0 + y1 * SLANT;
        const x0 = d.x0 + y0 * SLANT;
        const l = shaft(x1, y1);
        ctx.strokeStyle = rgba(l > 0.2 ? '#fff4dc' : '#dce6ea', d.a * (1 + 1.4 * l));
        ctx.lineWidth = d.w;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
      ctx.restore();
    },
  };
}

export const SHIELD_CARD: CardSceneSpec = {
  id: 'shield',
  frame: 'window',
  motion: 'idle',
  focus: { x: 278, y: 150, r: 120 },
  budget: RARE_BUDGET,
  layers: [
    {
      id: 'sea',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, wavePx, 2);
        L.surround(ctx, 0.3);
        traced(ctx, 1, { x: 0, y: 120, w: W, h: H - 120 });
        spray(ctx, 1, 1);
      },
    },
    {
      id: 'dome',
      motion: 'sprite',
      box: DOME_BOX,
      draw: (ctx) => {
        traced(ctx, 2, DOME_BOX);
        pixels(ctx, { x: Math.floor(C0 - 110), y: Math.max(0, Math.floor(C1 - 60)), w: 240, h: 110 }, lipPx, 2);
        pixels(ctx, { x: Math.floor(C0 - 150), y: Math.max(0, Math.floor(C1 - 40)), w: 200, h: 170 }, foamPx(BURST), 2);
        drops(ctx, 1, 1);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.08, cool: 0.14, sat: 0.06 }),
  shade: L.shade({ w: W, h: H }, 0.34, 0.5),
};

registerCardScene(
  SHIELD_CARD,
  rareLive({
    loop: 5,
    at: 2.2,
    dur: 1.9,
    sprites: { dome: 1 },
    setup(k) {
      const d = k.sprite('dome');
      const [, footY] = CAM.proj([0, 0, ZB]);
      d.pivot = [CROWN[0], footY];
      return {
        beat(u) {
          // the breaker lands: the dome squashes under it and springs back
          const v = sat((u - 0.1) / 0.9);
          squash(d, bump(v, 0.1) * 0.8 + 0.4 * spring(sat((v - 0.18) / 0.82), 3, 0.08), 0.09);
        },
        draw(ctx, u) {
          // the breaker lands again: a fresh heap of white water on the crown thrown up and out, water sheeting down both
          // shoulders, spray flung off the sides, a gleam running over the cheese once the water's gone
          const v = sat((u - 0.04) / 0.96);
          const a = rise(v, 0.08) * (1 - v) ** 1.3;
          if (a > 0.01) {
            const pr: [number, number, number][] = [];
            for (let i = 0; i < 6; i++) {
              const t = (rnd(i, 34) - 0.5) * 2;
              const r = (8 + 8 * (1 - Math.abs(t)) + rnd(i, 33) * 5) * Math.sqrt(a);
              const x = TIP[0] + 6 + t * (20 + 40 * v);
              const y = TIP[1] - 8 - (1 - t * t) * (8 + 18 * v) + 20 * v * v;
              pr.push([x, y, r]);
            }
            puffs(ctx, pr);
            sheets(ctx, v, a);
            spray(ctx, 0.5 + v * 1.3, a);
            // the plume: a fountain of drops thrown up off the crown
            drops(ctx, 0.5 + v * 1.4, a, 90, 1.5);
          }
          const gu = sat((u - 0.4) / 0.5);
          const g = bump(gu, 0.4);
          if (g > 0.01) {
            for (let j = 0; j < 3; j++) {
              const [gx, gy] = CAM.proj(onDome(-2.6 + 1.3 * gu - j * 0.08, 0.6, 0.02));
              glowFast(ctx, gx, gy, 9 - j * 2, '#ffffff', 0.6 * g * (1 - j * 0.3));
            }
          }
        },
      };
    },
    ambient: stormAmbient,
  }),
);
