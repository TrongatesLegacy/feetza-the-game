// Anchovy Fling's card (Common: a still; Tron's direction, 2026-12-21: "just have the anchovies, many jumping out of the
// sea"). Every few seconds the topping flings a hit at the front foot, so the picture is the fling itself: a shoal of
// anchovies leaping out of the open sea at golden hour, one big one in the middle at the top of its arc, two either
// side (one bursting out of the water, one diving back in), more behind it and a scatter of small ones out to the
// horizon, each with its splash. No foot, nothing else.
//
// One named light: the low sun off the frame's left, warm gold. It lights each fish's near flank (its silver mirrors
// the sun as one hard band and a glint, its blue-green back falling to a deep teal shade, one crisp terminator), lays a
// glitter of hard glints down the waves towards the left, and gilds the undersides of the cloud bars. The fill is the
// sky's blue: the shade sides of the fish and the troughs of the waves.
//
// Per pixel in one 3D scene, traced with march.ts and inked: the fish (body, dorsal and anal fins, forked tail, eyes;
// signed distances, each fish its own frame, its spine bent with its leap); the sea and the sky analytic. The splashes,
// the drops and the far shoal drawn over, crisp and inked.

import { type CardSceneSpec } from '../../art/scene/card';
import { dither, formTone, rampOf, sheen } from '../../art/scene/form';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, camera, march, normalAt, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, smooth } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#0a0d14';
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
const nrm = (v: V3): V3 => {
  const l = len3(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const axpy = (a: V3, k: number, b: V3): V3 => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
const reflect = (d: V3, n: V3): V3 => {
  const k = 2 * dot(d, n);
  return [d[0] - k * n[0], d[1] - k * n[1], d[2] - k * n[2]];
};
const smin = (a: number, b: number, k: number): number => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return b + (a - b) * h - k * h * (1 - h);
};

// ——— the camera: low over the water (world units: z up, y away; the sea at z = 0) ———

const CAM = camera({ cx: 280, cy: 236, k: 720, pitch: (8 * Math.PI) / 180, dist: 7 });
const EYE = CAM.eye;

// ——— the sun: low off the left, a little behind the shoal ———

const SUN: V3 = nrm([-0.62, 0.74, 0.27]);
/** The sun on the fish: from the left and a little in front of them (the same low sun, its light on the flanks we see). */
const KEY: V3 = nrm([-0.78, -0.42, 0.46]);

// ——— the fish: each its own frame, its spine bent along its leap ———

interface Fish {
  /** Its tail root, its heading (along), its back (up) and its flank towards us. */
  t0: V3;
  fa: V3;
  fu: V3;
  fs: V3;
  /** Its size (1: the hero) and its bend (its spine arched up, + , or down, −). */
  k: number;
  bend: number;
  /** Its bounding sphere. */
  c: V3;
  r: number;
}
/** Body length and half depth in a fish's own units. */
const FL = 1.7;
const FR = 0.235;
const FLAT = 0.55;
/** A fish whose middle is at `mid`, heading `pitch` degrees up from level (to the right) and `yaw` degrees away. */
function fish(mid: V3, pitch: number, yaw: number, k: number, bend: number): Fish {
  const p = (pitch * Math.PI) / 180;
  const y = (yaw * Math.PI) / 180;
  const fa = nrm([Math.cos(p) * Math.cos(y), Math.cos(p) * Math.sin(y), Math.sin(p)]);
  const fu = nrm(axpy([0, 0, 1], -fa[2], fa));
  const fs = cross(fa, fu);
  return { t0: axpy(mid, -0.5 * FL * k, fa), fa, fu, fs, k, bend, c: mid, r: (FL * 0.5 + 0.45) * k };
}
/** The shoal, front to back: the hero at the top of its arc in the middle; one bursting out on the left, one diving
 *  back in on the right; three more behind. */
const SHOAL: Fish[] = [
  fish([-0.12, -0.1, 1.16], 8, -8, 1.3, 0.1),
  fish([-2.15, 0.8, 0.72], 56, 6, 0.74, 0.16),
  fish([1.8, 0.6, 0.6], -50, -6, 0.76, -0.14),
  fish([-2.3, 3.4, 2.15], 16, 10, 0.62, 0.1),
  fish([2.35, 3.4, 1.95], -16, -10, 0.6, -0.06),
  fish([-2.9, 3.0, 0.8], 34, 8, 0.6, 0.12),
  fish([3.0, 2.2, 0.75], -30, -8, 0.6, -0.1),
];
/** Splash points (where a fish meets the water): the left one's tail, the right one's nose, and the back ones'. */
const fl = { a: 0, v: 0, s: 0 };
/** p in fish f's own units: along from its tail root, up its back (its bend taken out), out of its flank. */
function local(f: Fish, p: V3): void {
  const r = sub(p, f.t0);
  const a = dot(r, f.fa) / f.k;
  const u = a / FL - 0.5;
  fl.a = a;
  fl.v = dot(r, f.fu) / f.k + f.bend * (u * u - 0.25) * FL;
  fl.s = dot(r, f.fs) / f.k;
}
const fishR = (u: number): number => {
  const v = clamp(u, 0, 1);
  return 0.045 + (FR - 0.045) * Math.sin(Math.PI * v ** 1.2) ** 0.75 - 0.03 * v ** 8;
};
/** A capsule in a fin's plane (along, up), radius r0 at its root to r1 at its tip: a 2D signed distance. */
function seg2(x: number, y: number, ax: number, ay: number, bx: number, by: number, r0: number, r1: number): number {
  const px = x - ax;
  const py = y - ay;
  const dx = bx - ax;
  const dy = by - ay;
  const t = clamp((px * dx + py * dy) / (dx * dx + dy * dy), 0, 1);
  return len2(px - dx * t, py - dy * t) - (r0 + (r1 - r0) * t);
}
/** A thin plate from a 2D distance d2 and the flank offset s (half thickness h). */
const plate = (d2: number, s: number, h: number): number => len2(Math.max(d2, 0), Math.max(Math.abs(s) - h, 0)) + Math.min(Math.max(d2, Math.abs(s) - h), 0);
const part = { id: 0 };
const ID_SEA = 1;
const ID_SKY = 2;
const ID_BODY = 10;
const ID_FIN = 11;
const ID_EYE = 12;
/** Fish f at p (in world units), leaving part.id at its nearest part. */
function fishD(f: Fish, p: V3): number {
  local(f, p);
  const { a, v, s } = fl;
  const u = a / FL;
  const r = fishR(u);
  let d = len2(v, s / FLAT) - r;
  const over = Math.max(-a, a - FL, 0);
  d = (over > 0 ? len2(over, Math.max(d, 0)) : d) * 0.55;
  part.id = ID_BODY;
  // the forked tail
  const tl = smin(seg2(a, v, 0.03, 0, -0.24, 0.2, 0.04, 0.09), seg2(a, v, 0.03, 0, -0.24, -0.2, 0.04, 0.09), 0.05);
  // the dorsal fin, a swept triangle on its back, and the anal fin under the tail end
  const top = fishR(clamp(u, 0, 1)) * 0.9;
  const ds = Math.min(seg2(a, v - top, 0.62, 0, 0.74, 0.14, 0.02, 0.01), seg2(a, v - top, 0.74, 0.14, 0.92, 0, 0.01, 0.02));
  const dsIn = a > 0.62 && a < 0.92 && v - top > -0.04 && v - top < 0.14 * (1 - Math.abs(a - 0.74) / 0.18) ? -0.004 : ds;
  const an = seg2(a, v + top, 0.28, 0, 0.4, -0.09, 0.02, 0.012);
  const fins = Math.min(plate(tl, s, 0.012) - 0.004, plate(Math.min(dsIn, ds), s, 0.01) - 0.003, plate(an, s, 0.01) - 0.003);
  if (fins < d) {
    d = fins;
    part.id = ID_FIN;
  }
  // the eyes, a dome on each flank near the snout
  const e = len3(a - 0.86 * FL, v - 0.03, Math.abs(s) - fishR(0.86) * FLAT * 0.8) - 0.055;
  if (e < d) {
    d = e;
    part.id = ID_EYE;
  }
  return d * f.k;
}
const hit = { f: 0, id: 0 };
function shoalD(p: V3): number {
  let best = 9;
  for (let i = 0; i < SHOAL.length; i++) {
    const f = SHOAL[i];
    const dc = len3(p[0] - f.c[0], p[1] - f.c[1], p[2] - f.c[2]) - f.r;
    if (dc > 0.05) {
      if (dc < best) best = dc;
      continue;
    }
    const d = fishD(f, p);
    if (d < best) {
      best = d;
      hit.f = i;
      hit.id = part.id;
    }
  }
  return best;
}

// ——— the sky: gold at the horizon to a deep blue overhead, bars of cloud gilded underneath ———

const SKY = rampOf([
  [0, [255, 176, 96]],
  [0.08, [236, 150, 104]],
  [0.2, [150, 120, 140]],
  [0.42, [62, 86, 140]],
  [1, [22, 44, 96]],
]);
function skyAt(d: V3, clouds = true): RGB {
  const e = clamp(d[2], 0, 1);
  let c = SKY(clamp(e * 2.2, 0, 1));
  // the sun's glow along the horizon on the left
  const sd = dot(d, SUN);
  c = add3(c, [300, 180, 80], smooth(0.6, 1.0, sd) ** 2 * 0.6);
  c = add3(c, [700, 600, 420], smooth(0.9985, 0.9995, sd));
  if (clouds && d[2] > 0.02) {
    // cloud bars: long, flat, crisp-edged; gilded underneath on the sun's side, plum on top
    const px = d[0] / d[2];
    const py = 1 / d[2];
    const n = fbm(px * 0.5 + 3, py * 0.9, 3);
    const bar = smooth(0.56, 0.6, n + 0.12 * Math.sin(py * 1.7)) * smooth(0.02, 0.06, d[2]) * smooth(0.5, 0.2, d[2]);
    if (bar > 0) {
      const under = smooth(0.0, 0.08, fbm(px * 0.5 + 3, py * 0.9 + 0.12, 3) - n + 0.04);
      const toSun = smooth(-0.2, 0.9, -d[0]);
      const cc = lerp3([92, 64, 96], [320, 200, 110], clamp(under * (0.4 + 0.8 * toSun), 0, 1));
      c = lerp3(c, cc, bar);
    }
  }
  return c;
}

// ——— the sea: big swells and chop, the sky in it, a glitter of the sun ———

/** The sea's height and slope at (x, y): a few long swells, a chop over them, rings round the splashes. */
const SPLASHES: [number, number, number][] = [];
function seaN(x: number, y: number): [V3, number] {
  // the swells: three trains, big and slow
  let hx = 0;
  let hy = 0;
  let h = 0;
  const waves: [number, number, number, number][] = [
    [0.9, 0.42, 0.07, 0.3],
    [-0.5, 0.86, 0.05, 1.7],
    [0.3, -0.95, 0.035, 4.1],
  ];
  // (the near swells bigger: the sea comes up towards us)
  const near = 1 + 0.9 * smooth(4, -0.5, y);
  for (const [kx, ky, amp0, ph] of waves) {
    const amp = amp0 * near;
    const k = 2.4;
    const ph2 = (kx * x + ky * y) * k + ph;
    // a sharpened sine: rounded troughs, peaked crests
    const s = Math.sin(ph2);
    const w = amp * (s + 0.3 * Math.sin(2 * ph2 - 1.2));
    h += w;
    const dw = amp * (Math.cos(ph2) + 0.6 * Math.cos(2 * ph2 - 1.2)) * k;
    hx += dw * kx;
    hy += dw * ky;
  }
  // the chop: a little noise on it
  const ch = 0.6;
  const n0 = fbm(x * 3, y * 4, 2);
  hx += (fbm(x * 3 + 0.05, y * 4, 2) - n0) * ch * 20 * 0.05;
  hy += (fbm(x * 3, y * 4 + 0.05, 2) - n0) * ch * 20 * 0.05;
  // rings round each splash
  for (const [sx, sy, sr] of SPLASHES) {
    const dx = x - sx;
    const dy = y - sy;
    const r = len2(dx, dy);
    if (r > sr * 3) continue;
    const ring = 0.03 * Math.cos(r * (16 / sr)) * smooth(sr * 3, sr * 0.6, r);
    const dr = -0.03 * Math.sin(r * (16 / sr)) * (16 / sr) * smooth(sr * 3, sr * 0.6, r);
    hx += (dr * dx) / (r || 1);
    hy += (dr * dy) / (r || 1);
    h += ring;
  }
  return [nrm([-hx, -hy, 1]), h];
}
/** Does the mirror ray from p along rv pass through a fish (its spine's capsule)? 0 … 1. */
function mirrorFish(p: V3, rv: V3): number {
  let m = 0;
  for (const f of SHOAL) {
    const s0 = f.t0;
    const seg = axpy([0, 0, 0], FL * f.k, f.fa);
    const w0 = sub(p, s0);
    const b = dot(rv, seg);
    const c2 = dot(seg, seg);
    const dd = dot(rv, w0);
    const e = dot(seg, w0);
    const den = c2 - b * b;
    if (den < 1e-6) continue;
    const sc = (b * e - c2 * dd) / den;
    if (sc <= 0) continue;
    const tc = clamp((e - b * dd) / den, 0, 1);
    const q = sub(axpy(p, sc, rv), axpy(s0, tc, seg));
    const r = fishR(tc) * f.k * 0.85;
    m = Math.max(m, smooth(r * 1.05, r * 0.75, len3(q[0], q[1], q[2])));
  }
  return m;
}
function shadeSea(p: V3, d: V3): RGB {
  const dist = len2(p[0] - EYE[0], p[1] - EYE[1]);
  // the waves flatten towards the horizon (they shrink below a pixel)
  const [n0, h] = seaN(p[0], p[1]);
  const fade = smooth(30, 6, dist);
  const n = nrm([n0[0] * fade, n0[1] * fade, 1]);
  const nv = Math.max(0, -dot(d, n));
  const fr = 0.04 + 0.96 * (1 - nv) ** 5;
  const rv = reflect(d, n);
  if (rv[2] < 0.01) rv[2] = 0.01;
  // the water's own deep teal, lit by the sun through its crests
  const ndl = Math.max(0, dot(n, SUN));
  let c: RGB = [10 + 30 * ndl, 46 + 50 * ndl, 66 + 46 * ndl];
  // crests the sun shines through: a green-gold glow at the top of each swell facing it
  c = add3(c, [40, 90, 60], smooth(0.04, 0.12, h) * ndl * fade);
  c = lerp3(c, skyAt(rv, false), clamp(fr * 1.1, 0, 0.9));
  // the fish in it: each a short dark teal shape broken by the waves
  const mf = mirrorFish(p, rv);
  c = lerp3(c, mul3([30, 70, 84], 0.7 + 0.6 * fr), mf * 0.75);
  // the glitter: the sun as hard glints on the facets turned to it
  const [core, bloom] = sheen(rv, SUN, { core: 0.05, bloom: 0.22 });
  const gl = smooth(0.55, 0.75, fbm(p[0] * 6, p[1] * 9, 2));
  c = add3(c, [620, 500, 300], core * (0.5 + 0.5 * gl));
  // the sun's path: a scatter of hard glints on the left, where the facets turn to it
  const sp = hash(Math.floor(p[0] * 18), Math.floor(p[1] * 9));
  c = add3(c, [520, 420, 260], smooth(0.8, 0.95, dot(rv, SUN)) * smooth(0.82, 0.9, sp) * smooth(0.5, 0.7, gl + 0.2));
  c = add3(c, [150, 100, 50], bloom * 0.6);
  // foam: thin crisp lines at the near crests, and round the splashes
  let foam = smooth(0.12, 0.135, h) * smooth(0.45, 0.6, fbm(p[0] * 5, p[1] * 5, 2)) * fade;
  for (const [sx, sy, sr] of SPLASHES) {
    const r = len2(p[0] - sx, (p[1] - sy) * 1.0);
    foam = Math.max(foam, smooth(sr * 1.25, sr * 1.05, r) * smooth(0.35, 0.55, fbm(p[0] * 14, p[1] * 14, 2) + 0.2 * smooth(sr, 0, r)));
  }
  // the troughs: the near water darker, a deep blue-green in each trough
  c = mul3(c, 1 - 0.35 * smooth(0.0, -0.12, h) * smooth(6, 1, dist));
  const fc: RGB = lerp3([120, 140, 160], [330, 300, 250], clamp(0.3 + 0.8 * ndl, 0, 1));
  c = lerp3(c, fc, foam);
  // the far water hazes into the horizon's gold
  c = lerp3(c, SKY(0.02), smooth(12, 60, dist) * 0.7);
  const dz = dither(p[0] * 60, p[1] * 60);
  return [c[0] + dz, c[1] + dz, c[2] + dz];
}

// ——— the fish's shading ———

/** Silver: deep teal at the back's shade, blue-green, steel, the silver flank, a near-white belly. */
const BACK = rampOf([
  [0, [6, 20, 34]],
  [0.25, [14, 46, 64]],
  [0.5, [30, 92, 104]],
  [0.75, [70, 150, 150]],
  [1, [190, 250, 230]],
]);
const FLANK = rampOf([
  [0, [20, 30, 52]],
  [0.2, [44, 58, 84]],
  [0.4, [100, 108, 122]],
  [0.62, [178, 176, 168]],
  [0.82, [262, 240, 206]],
  [1, [420, 390, 330]],
]);
const FORM = { key: KEY, at: 0.14, edge: 0.06, shadeTop: 0.17, drop: 0.22, crown: 0.85, ease: 1.1, bounce: 0.3 };
function shadeFish(f: Fish, p: V3, n: V3, d: V3): RGB {
  const nv = Math.max(0, -dot(d, n));
  local(f, p);
  const { a, v } = fl;
  const u = clamp(a / FL, 0, 1);
  const r = fishR(u);
  const vr = v / Math.max(r, 0.02);
  const t = formTone(n, FORM, nv);
  // the back: blue-green above the lateral stripe; the flank and belly silver below it
  const back = smooth(0.12, 0.38, vr);
  let c = lerp3(FLANK(t), BACK(clamp(t * 0.92, 0, 1)), back);
  // the sky in the silver: its blue in the shade side, its gold low on the belly
  const rv = reflect(d, n);
  const env = skyAt(rv[2] > 0.02 ? rv : [rv[0], rv[1], 0.02], false);
  c = lerp3(c, mul3(env, 0.75), (1 - back) * 0.32 * (1 - t * 0.5));
  // the lateral stripe: a bold silver band from the gill to the tail, crisp-edged, with a dark keel under it
  const sw = 0.16 * smooth(0.0, 0.25, u) * smooth(0.9, 0.7, u);
  const sd = Math.abs(vr - 0.12);
  const band = smooth(sw, sw * 0.65, sd);
  c = lerp3(c, lerp3([90, 120, 146], [380, 360, 320], smooth(0.25, 0.75, t)), band * 0.9);
  c = mul3(c, 1 - 0.4 * smooth(0.04, 0.0, Math.abs(vr - 0.12 + sw)) * smooth(0.06, 0.2, u) * smooth(0.9, 0.75, u));
  // scales: a faint net picked out only where the sun lands
  // scales: big plates in rows, each with a dark rim on its trailing edge and a lit lip, across the silver
  const su = a * 15;
  const sv = v * 15 + 0.5 * Math.floor(su);
  const fu = su - Math.floor(su);
  const fv = sv - Math.floor(sv);
  const plateEdge = smooth(0.82, 0.95, len2(fu, (fv - 0.5) * 1.2));
  const inSilver = (1 - back) * smooth(0.1, 0.25, u) * smooth(0.85, 0.7, u);
  c = mul3(c, 1 - 0.22 * plateEdge * inSilver * smooth(0.2, 0.6, t));
  c = add3(c, [60, 54, 40], smooth(0.62, 0.8, len2(fu, (fv - 0.5) * 1.2)) * (1 - plateEdge) * inSilver * smooth(0.5, 0.9, t) * 0.6);
  // the gill cover: one bold arc, a dark line with its lit lip behind it
  const gx = a - 0.76 * FL;
  const ga = len2(gx, v * 0.85) - 0.17;
  if (gx < 0.04 && Math.abs(v) < r * 0.95) {
    c = mul3(c, 1 - 0.7 * smooth(0.012, 0.003, Math.abs(ga)));
    c = add3(c, [70, 64, 50], smooth(0.035, 0.012, -ga) * smooth(0.003, 0.012, -ga) * 0.6);
  }
  // the mouth: a long dark line back from the snout (an anchovy's jaw runs far back under its eye)
  if (u > 0.82) c = mul3(c, 1 - 0.65 * smooth(0.01, 0.003, Math.abs(v + 0.05 + (u - 0.82) * 0.18)) * smooth(0.97, 0.93, u));
  // the sun as one hard band down the silver, and a glint
  const [core, bloom] = sheen(rv, KEY, { core: 0.09, bloom: 0.45 });
  c = add3(c, [700, 640, 520], core);
  c = add3(c, [200, 150, 90], bloom * 0.6 * (1 - back * 0.5));
  // the low sun grazing its near edge and spine: a warm orange rim
  c = add3(c, [320, 170, 70], smooth(0.34, 0.1, nv) * smooth(0.0, 0.45, dot(n, KEY)));
  // the fish further off a step dimmer, so the big one in the middle is the brightest read
  if (f.k < 1) c = mul3(c, 0.8 + 0.2 * f.k);
  // its belly turned down from the sun: a cool blue-grey shade, a warm bounce off the sea at its lowest edge
  c = mul3(c, 1 - 0.32 * smooth(-0.1, -0.7, n[2]) * (1 - back));
  c = add3(c, [60, 36, 14], smooth(-0.6, -0.95, n[2]) * 0.8);
  // the water's teal bounced up into its belly's shade
  c = add3(c, [10, 40, 44], smooth(0.0, -0.8, n[2]) * (1 - t));
  // wet: a cool rim down its shade-side edge from the bright sky
  c = add3(c, [90, 110, 140], smooth(0.32, 0.12, nv) * smooth(0.2, -0.3, dot(n, KEY)) * 0.8);
  const dz = dither(p[0] * 90, p[2] * 90);
  return [c[0] + dz, c[1] + dz, c[2] + dz];
}
/** The fins: thin and lit through by the sun (gold-olive at their roots, smoky blue at their edges), a few bold rays. */
function shadeFin(f: Fish, p: V3, n: V3, d: V3): RGB {
  local(f, p);
  const { a, v } = fl;
  const nv = Math.max(0, -dot(d, n));
  const tail = a < 0.08;
  const rr = tail ? len2(a - 0.03, v) : Math.abs(v) - fishR(clamp(a / FL, 0, 1)) * 0.85;
  const t = clamp(0.62 - 0.5 * clamp(rr / (tail ? 0.3 : 0.14), 0, 1) + 0.1 * Math.max(0, dot(n, KEY)) * 2, 0, 1);
  const ang = tail ? Math.atan2(v, -(a - 0.03)) : a * 30;
  const ray = smooth(0.22, 0.06, Math.abs(((ang * (tail ? 7 : 1) + 10) % 1) - 0.5) * 2);
  let c = lerp3(BACK(clamp(t * 0.8, 0, 1)), FLANK(clamp(t + 0.1, 0, 1)), 0.55);
  c = mul3(c, 1 - 0.25 * ray);
  // lit through where the sun is behind it
  c = add3(c, [120, 90, 40], smooth(0.0, 0.6, -dot(n, SUN) * Math.sign(dot(d, n))) * 0.4 * (1 - nv * 0.5));
  return c;
}
/** The eye: big and round, a gold iris ring round a black pupil, one crisp catchlight of the sun. */
function shadeEye(f: Fish, p: V3, n: V3, d: V3): RGB {
  local(f, p);
  const e = len2(fl.a - 0.86 * FL, fl.v - 0.03);
  let c: RGB;
  if (e < 0.026) c = [8, 8, 12];
  else if (e < 0.046) c = lerp3([120, 80, 40], [290, 220, 120], smooth(0.026, 0.046, e));
  else c = [200, 206, 204];
  const rv = reflect(d, n);
  c = add3(c, [600, 580, 520], smooth(0.95, 0.975, dot(rv, KEY)));
  return c;
}

// ——— tracing ———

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
  const tSea = d[2] < 0 ? -EYE[2] / d[2] : Infinity;
  let t0 = Infinity;
  let t1 = -Infinity;
  for (const f of SHOAL) {
    const [a, b] = span(d, f.c, f.r);
    if (a < t0) t0 = a;
    if (b > t1) t1 = b;
  }
  t1 = Math.min(t1, tSea);
  if (t1 > t0) {
    const t = march(shoalD, EYE, d, Math.max(0.5, t0), t1, 0.0008, 220);
    if (t > 0) {
      const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
      shoalD(p);
      const fi = hit.f;
      const id = hit.id;
      const f = SHOAL[fi];
      const n = normalAt((q) => fishD(f, q), p, 0.0012);
      const c = id === ID_EYE ? shadeEye(f, p, n, d) : id === ID_FIN ? shadeFin(f, p, n, d) : shadeFish(f, p, n, d);
      return { id: id + fi * 4, c };
    }
  }
  if (tSea < Infinity) return { id: ID_SEA, c: shadeSea([EYE[0] + d[0] * tSea, EYE[1] + d[1] * tSea, 0], d) };
  return { id: ID_SKY, c: skyAt(d) };
}
function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (hi < ID_BODY) return 0;
  // (the fish nearer us outlined heavier)
  const k = SHOAL[Math.floor((hi - ID_BODY) / 4)].k;
  if (lo < ID_BODY) return 2.6 * k;
  if (Math.floor((lo - ID_BODY) / 4) !== Math.floor((hi - ID_BODY) / 4)) return 2.2 * k;
  return 1.4 * k;
}

// ——— the splashes and the drops, drawn over: crisp, lit from the left, inked ———

/** A drop of water: a lit glassy bead (the sky in its top, the sun a hard catchlight on its left), inked. */
function drop(ctx: Ctx, x: number, y: number, r: number, ang = 0, stretch = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.ellipse(0, 0, r * stretch, r, 0, 0, Math.PI * 2);
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, '#fff4dc');
  g.addColorStop(0.35, '#9fd0dc');
  g.addColorStop(1, '#1c4a62');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = Math.max(0.8, r * 0.35);
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-r * 0.3, -r * 0.3, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
/** A splash at a water point: tall translucent sheets of water thrown up and out (warm on the sun's side, teal on the
 *  far side), crisp-edged and inked, beads flung off their tips, a ragged foam rim at their root. */
function splash(ctx: Ctx, wp: V3, size: number, lean: number, seed: number): void {
  const [x, y] = CAM.proj(wp);
  const sc = CAM.proj([wp[0] + 1, wp[1], wp[2]])[0] - x;
  const R = size * sc;
  ctx.save();
  ctx.lineJoin = 'round';
  const N = 7;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < N; i++) {
      const back = i % 2 === 0;
      if ((pass === 0) !== back) continue;
      const fx = (i / (N - 1)) * 2 - 1;
      const h = R * (0.8 + 0.6 * hash(i, seed)) * (1 - 0.35 * Math.abs(fx)) * (back ? 0.85 : 1);
      const bx = x + fx * R * 0.6;
      const tx = bx + fx * R * 0.7 + lean * h * 0.35;
      const ty = y - h;
      const w = R * (0.24 + 0.08 * hash(i, seed + 2)) * (back ? 0.85 : 1);
      // a sheet: wide at its root, curling to a point, its edge bowed out
      ctx.beginPath();
      ctx.moveTo(bx - w, y + 1);
      ctx.bezierCurveTo(bx - w * 1.1, y - h * 0.4, tx - w * 0.5, ty + h * 0.25, tx, ty);
      ctx.bezierCurveTo(tx + w * 0.2, ty + h * 0.3, bx + w * 0.9, y - h * 0.35, bx + w, y + 1);
      ctx.closePath();
      const g = ctx.createLinearGradient(bx - w, ty, bx + w, y);
      const warm = fx < 0.2;
      g.addColorStop(0, warm ? 'rgba(255,246,224,0.97)' : 'rgba(236,246,252,0.95)');
      g.addColorStop(0.5, warm ? 'rgba(250,214,166,0.85)' : 'rgba(170,206,228,0.85)');
      g.addColorStop(1, back ? 'rgba(60,104,140,0.85)' : 'rgba(96,150,186,0.85)');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = Math.max(0.9, R * 0.04);
      ctx.strokeStyle = INK;
      ctx.stroke();
      // the sheet's lit lip: a hard bright line up its sunward edge
      ctx.beginPath();
      ctx.moveTo(bx - w * 0.8, y - h * 0.1);
      ctx.bezierCurveTo(bx - w * 0.95, y - h * 0.4, tx - w * 0.45, ty + h * 0.27, tx, ty + 1);
      ctx.lineWidth = Math.max(0.8, R * 0.05);
      ctx.strokeStyle = warm ? 'rgba(255,248,226,0.95)' : 'rgba(220,246,246,0.8)';
      ctx.stroke();
      // beads flung off its tip
      if (hash(i, seed + 7) > 0.25) drop(ctx, tx + (tx - bx) * 0.3 + lean * 4, ty - R * (0.2 + 0.25 * hash(i, seed + 3)), R * (0.07 + 0.05 * hash(i, seed + 5)));
      if (hash(i, seed + 8) > 0.55) drop(ctx, tx + (tx - bx) * 0.55, ty - R * (0.45 + 0.3 * hash(i, seed + 4)), R * (0.05 + 0.03 * hash(i, seed + 6)));
    }
  }
  // the foam at its root: a ragged rim of crisp white clots across the water
  for (let i = 0; i < 11; i++) {
    const fx = (i / 10) * 2 - 1;
    const bx = x + fx * R * 1.05;
    const by = y + (1 - fx * fx) * R * 0.12 * (hash(i, seed + 9) > 0.5 ? 1 : -0.6);
    const rr = R * (0.1 + 0.08 * hash(i, seed + 11)) * (1 - 0.4 * Math.abs(fx));
    ctx.beginPath();
    ctx.ellipse(bx, by, rr * 1.5, rr * 0.7, 0, 0, Math.PI * 2);
    ctx.fillStyle = hash(i, seed + 13) > 0.3 ? '#fff8ea' : '#a8d0da';
    ctx.fill();
    ctx.lineWidth = Math.max(0.7, R * 0.03);
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  ctx.restore();
}
/** A fish's tail root or snout in the world (in its own units along it, its bend applied). */
const fishPt = (f: Fish, a: number): V3 => {
  const u = a / FL - 0.5;
  return axpy(axpy(f.t0, a * f.k, f.fa), -f.bend * (u * u - 0.25) * FL * f.k, f.fu);
};
/** Drops strung behind a fish's tail along its leap, falling back. */
function trail(ctx: Ctx, f: Fish, n: number, seed: number): void {
  const [x0, y0] = CAM.proj(fishPt(f, -0.15));
  const [x1, y1] = CAM.proj(fishPt(f, 0.25));
  const dx = x0 - x1;
  const dy = y0 - y1;
  const sc = len2(dx, dy) / 0.4;
  for (let i = 0; i < n; i++) {
    const k = 0.4 + i * 0.55 + 0.3 * hash(i, seed);
    const x = x0 + (dx / sc) * k * sc * 0.4 + (hash(i, seed + 1) - 0.5) * 10 * f.k;
    const y = y0 + (dy / sc) * k * sc * 0.4 + i * i * 1.6 * f.k + (hash(i, seed + 2) - 0.5) * 8 * f.k;
    drop(ctx, x, y, (3.4 - i * 0.35) * f.k, Math.atan2(dy, dx), 1.3);
  }
}
/** The far shoal: small fish leaping near the horizon, each a crisp silver dart with a tiny splash under it. */
function farShoal(ctx: Ctx): void {
  const FAR: [number, number, number][] = [
    [-5.2, 9, 0.5],
    [-3.2, 12, 0.3],
    [-1.6, 10.5, 0.62],
    [0.9, 13, 0.4],
    [2.6, 10, 0.55],
    [4.4, 12.5, 0.35],
    [6.2, 9.5, 0.6],
    [-6.8, 13.5, 0.45],
  ];
  ctx.save();
  FAR.forEach(([wx, wy, z], i) => {
    const [x, y] = CAM.proj([wx, wy, z]);
    const sc = CAM.proj([wx + 1, wy, z])[0] - x;
    const L = sc * 0.7;
    const ang = (-0.5 + hash(i, 3)) * 1.1;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(L * 0.5, 0);
    ctx.quadraticCurveTo(0, -L * 0.17, -L * 0.36, 0);
    ctx.lineTo(-L * 0.52, -L * 0.13);
    ctx.lineTo(-L * 0.47, 0);
    ctx.lineTo(-L * 0.52, L * 0.13);
    ctx.lineTo(-L * 0.36, 0);
    ctx.quadraticCurveTo(0, L * 0.17, L * 0.5, 0);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -L * 0.15, 0, L * 0.15);
    g.addColorStop(0, '#163c4c');
    g.addColorStop(0.45, '#d8c8a8');
    g.addColorStop(1, '#4a5868');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
    // its splash ring on the water under it
    const [sx, sy] = CAM.proj([wx - 0.3, wy, 0]);
    ctx.beginPath();
    ctx.ellipse(sx, sy, sc * 0.3, sc * 0.05, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,246,226,0.85)';
    ctx.fill();
  });
  ctx.restore();
}

// the splash points: where the left fish bursts out (its tail), the right one dives in (its snout), and the back ones'
const SPL: [V3, number, number][] = [];
{
  const left = fishPt(SHOAL[1], -0.1);
  const right = fishPt(SHOAL[2], FL + 0.05);
  const b5 = fishPt(SHOAL[5], -0.1);
  SPL.push([[left[0] - 0.12, left[1], 0], 0.36, -0.6]);
  SPL.push([[right[0] + 0.05, right[1], 0], 0.4, 0.5]);
  SPL.push([[b5[0], b5[1], 0], 0.24, -0.5]);
  SPL.push([[0.5, 1.4, 0], 0.22, 0.2]);
  for (const [p, s] of SPL) SPLASHES.push([p[0], p[1], s]);
}

const [LX, LY] = CAM.proj([-1.2, 0.4, 1.0]);
const L = keyLight({
  x: LX,
  y: LY,
  col: '#ffc070',
  reach: 560,
  dark: '#0b1a2c',
  fill: '#24446a',
  hot: '#fff2d8',
  rimCol: '#ffd9a0',
});

export const ANCHOVY_CARD: CardSceneSpec = {
  id: 'anchovy',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 160, r: 130 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'scene',
      draw: (ctx) => {
        traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 70);
        farShoal(ctx);
        SPL.forEach(([p, s, lean], i) => splash(ctx, p, s, lean, i * 11 + 3));
        trail(ctx, SHOAL[0], 6, 41);
        trail(ctx, SHOAL[3], 4, 57);
        L.surround(ctx, 0.04);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.05, sat: 0.06 }),
  shade: L.shade({ w: W, h: H }, 0.16, 0.6),
};

registerCardScene(ANCHOVY_CARD);
