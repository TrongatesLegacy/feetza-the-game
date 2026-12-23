// Orbiting Cutter's card (Rare: a still and one idle beat; the re-pitch gate's OC4, the tetherball, Rare re-pitch run 5,
// 2026-12-22). "+1 orbiting cutter" is told by a cutter going round a peel: in a schoolyard on a summer dusk a pizza peel
// is planted upright as a tetherball pole, its ash handle in the tarmac and its narrow beech blade up, and a big chrome
// pizza-cutter wheel whips round it on a thick white cord, its path a bright comet arc. No foot.
//
// Lit by one key: the low sun just off the right of the picture. It flares the wheel's bevelled edge in a hot white
// line, rims the peel and the cord on their right, and throws the pole's long shadow left across the tarmac. The violet
// dusk is the fill.
//
// Far to near: the dusk sky and a low dark roofline (per pixel); the tarmac band, its faded court line and the pole's
// shadow (per pixel); the comet arc round the pole (canvas, light that adds); the wheel (a sprite, traced pixel by pixel
// with march.ts and inked: a bevelled steel disc, brushed, the sky in it, its hub, its fork and guard, a red grip); the
// cord and the wheel's shadow (a sprite, so the beat can carry them); the peel (traced and inked) with the cord's wrap;
// a second copy of the wheel above the peel for when it passes in front. The beat (top): the wheel draws back, whips a
// whole lap round the pole (the near side first, big and fast, its edge flaring), the cord sweeping with it, and eases
// back to its place. Between strikes it coasts on its cord, light runs back along the tail and midges dance (the
// ambient: loops never pause).

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowFast } from '../../art/scene/kit';
import { type Sample, type V3, camera, cross, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth, vnoise } from '../../art/scene/pixels';
import { RARE_BUDGET, type RareAmbient, bump, rareLive, rise, spring } from '../../art/scene/rare';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#140c1e';
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);

// ——— the camera (world: z up, y away from us; the origin on the tarmac in the middle) ———

const CAM = camera({ cx: 280, cy: 272, k: 900, pitch: 0.12, dist: 10 });
const EYE = CAM.eye;

/** The low sun: just off the right, a little behind (it rims what faces right). Its colour, the dusk's fill. */
const SUN: V3 = norm([1, -0.15, 0.36]);
const SUN_C: RGB = [1.7, 1.18, 0.78];
const SKY_C: RGB = [0.46, 0.36, 0.66];

// ——— the peel: the pole ———

const POLE: [number, number] = [-0.86, 0.5];
const PYAW = 0.38;
/** The blade's face (towards us and right) and across it. */
const PF: [number, number] = [Math.sin(PYAW), -Math.cos(PYAW)];
const PS: [number, number] = [Math.cos(PYAW), Math.sin(PYAW)];
const HR = 0.05;
const NECK_Z = 1.5;
const BLADE_TOP = 2.55;
const BLADE_HW = 0.22;
/** The cord's wrap round the handle, under the blade. */
const WRAP_Z = 1.36;

/** The peel's parts: 1 the handle, 2 the blade, 3 the wrap, 4 the collar. */
let PPART = 0;
function peelD(p: V3): number {
  const x = p[0] - POLE[0];
  const y = p[1] - POLE[1];
  const z = p[2];
  const b0 = len2(x, y) - 0.4;
  if (b0 > 0.2 || z > BLADE_TOP + 0.2) {
    PPART = 0;
    return Math.max(b0, z - BLADE_TOP - 0.15);
  }
  // the handle: turned ash, into the tarmac
  let d = Math.max(len2(x, y) - HR, z - NECK_Z - 0.05, -z - 0.2);
  PPART = 1;
  // the collar where the handle meets the neck
  const col = Math.max(len2(x, y) - HR * 1.35, Math.abs(z - NECK_Z + 0.02) - 0.035) - 0.004;
  if (col < d) {
    d = col;
    PPART = 4;
  }
  // the blade: narrow, its front edge straight across the top, its shoulders narrowing into the neck; thin, and
  // bevelled thinner to its front edge
  const u = x * PS[0] + y * PS[1];
  const v = x * PF[0] + y * PF[1];
  const t = sat((z - NECK_Z) / 0.26);
  const hw = 0.055 + (BLADE_HW - 0.055) * (1 - (1 - t) ** 2);
  const qx = Math.abs(u) - hw;
  const qz = Math.max(NECK_Z - z, z - BLADE_TOP);
  const d2 = Math.max(qx, qz);
  const th = 0.022 * (0.35 + 0.65 * smooth(BLADE_TOP, BLADE_TOP - 0.22, z));
  const dv = Math.abs(v) - th;
  const bl = Math.min(Math.max(d2, dv), 0) + len2(Math.max(d2, 0), Math.max(dv, 0)) - 0.003;
  if (bl < d) {
    d = bl;
    PPART = 2;
  }
  // the wrap: three turns of the cord round the handle
  for (let i = 0; i < 4; i++) {
    const wz = WRAP_Z + (i - 1.5) * 0.054 + 0.012 * Math.sin(Math.atan2(y, x) + i);
    const tor = len2(len2(x, y) - HR - 0.026, z - wz) - 0.029;
    if (tor < d) {
      d = tor;
      PPART = 3;
    }
  }
  return d;
}

// ——— the cutter ———

/** The wheel's middle, its radius, its axle (N), the way its fork and grip run (A), and across (B). */
const ORBIT_R = 1.48;
const ORBIT_Z = 1.3;
/** The orbit tipped towards us (its far side higher), so its ellipse opens up on the card. */
const TIP = 0.55;
const THETA0 = (-28 * Math.PI) / 180;
const orbitAt = (th: number): V3 => [POLE[0] + ORBIT_R * Math.cos(th), POLE[1] + ORBIT_R * Math.sin(th), ORBIT_Z + TIP * ORBIT_R * Math.sin(th)];
const HUB: V3 = orbitAt(THETA0);
const R = 0.66;
const N: V3 = norm([0.66, -0.56, 0.5]);
const A: V3 = (() => {
  const want: V3 = norm([-0.66, 0.0, 0.75]);
  const k = dot(want, N);
  return norm([want[0] - N[0] * k, want[1] - N[1] * k, want[2] - N[2] * k]);
})();
const B: V3 = cross(N, A);
/** Where the fork's arms meet (the cord is tied on there), the grip's span along A. */
const CROTCH = R + 0.14;
const GRIP = [CROTCH + 0.16, CROTCH + 0.82];

const QW = [0, 0, 0];
function wl(p: V3): void {
  const q: V3 = [p[0] - HUB[0], p[1] - HUB[1], p[2] - HUB[2]];
  QW[0] = dot(q, A);
  QW[1] = dot(q, B);
  QW[2] = dot(q, N);
}
/** The cutter's parts: 1 the disc, 2 the hub, 3 the fork and guard, 4 the shank, 5 the grip, 6 the ferrule. */
let WPART = 0;
function wheelD(p: V3): number {
  wl(p);
  const a = QW[0];
  const b = QW[1];
  const n = QW[2];
  const bnd = Math.max(len2(a - 0.6, b) - 1.6, Math.abs(n) - 0.3);
  if (bnd > 0.15) {
    WPART = 0;
    return bnd;
  }
  const r = len2(a, b);
  // the disc: thick in its middle, its edge bevelled down to a fine line
  const th = 0.03 * (0.15 + 0.85 * smooth(R, R - 0.13, r));
  let d = Math.max(r - R, (Math.abs(n) - th) * 0.6);
  WPART = 1;
  // the hub: a boss each side and a rivet
  const hub = Math.min(Math.max(r - 0.13, Math.abs(n) - 0.075) - 0.01, Math.max(r - 0.065, Math.abs(n) - 0.12) - 0.012);
  if (hub < d) {
    d = hub;
    WPART = 2;
  }
  // the fork: two flat arms either side of the disc from the hub out past the rim, meeting at the crotch
  const armW = 0.075 * (1 - 0.3 * sat(a / CROTCH));
  const arm = Math.max(Math.abs(b) - armW, a - CROTCH - 0.02, -a - 0.1, Math.abs(Math.abs(n) - 0.07) - 0.014) - 0.005;
  const crotch = Math.max(Math.abs(b) - armW, Math.abs(a - CROTCH + 0.02) - 0.05, Math.abs(n) - 0.084) - 0.006;
  // the guard: a curved hood over the rim on the fork's side
  const phi = Math.atan2(b, a);
  const guard = Math.max(Math.abs(r - R - 0.05) - 0.014, Math.abs(n) - 0.084, Math.abs(phi) - 0.95) - 0.004;
  const fork = Math.min(arm, crotch, guard);
  if (fork < d) {
    d = fork;
    WPART = 3;
  }
  // the shank and the ferrule
  const ax = Math.min(Math.max(a, CROTCH), GRIP[1]);
  const rr = len3(a - ax, b, n);
  const sh = Math.max(rr - 0.04, a - GRIP[0], CROTCH - a);
  if (sh < d) {
    d = sh;
    WPART = 4;
  }
  const fe = Math.max(rr - 0.072, Math.abs(a - GRIP[0] - 0.02) - 0.045) - 0.006;
  if (fe < d) {
    d = fe;
    WPART = 6;
  }
  // the grip: red, fat in the middle, finger ridges, a rounded end
  const gt = sat((a - GRIP[0]) / (GRIP[1] - GRIP[0]));
  const gr = 0.085 + 0.03 * Math.sin(gt * Math.PI) + 0.006 * Math.sin(a * 46);
  const gp = Math.max(rr - gr, GRIP[0] + 0.03 - a) * 0.85;
  const gend = len3(a - GRIP[1], b, n) - 0.088;
  const grip = Math.min(gp, Math.max(gend, GRIP[1] - 0.05 - a));
  if (grip < d) {
    d = grip;
    WPART = 5;
  }
  return d;
}

// ——— the sky's mirror: what the steel shows ———

function envDir(d: V3): RGB {
  if (d[2] < -0.02) {
    // the tarmac, warm-dark, lit along the sun's side
    return lerp3(hx('#2a2026'), hx('#6a4a3c'), sat(d[0] * 0.6 + 0.3));
  }
  const e = sat(d[2] * 1.6);
  let c = lerp3(hx('#f0a060'), hx('#6c4c96'), smooth(0, 0.5, e));
  c = lerp3(c, hx('#2c2056'), smooth(0.45, 1, e));
  // the sun's side of the sky: gold, hot near it
  const s = Math.max(0, dot(d, SUN));
  c = add3(c, [255, 190, 110], 0.7 * s ** 6);
  // the roofline's dark band low down
  if (d[2] < 0.06) c = mul3(c, 0.35);
  return c;
}

function light(n: V3, rd: V3, sh: number, alb: RGB, crisp = 0.08, rimK = 1): RGB {
  const l = dot(n, SUN);
  const key = sat((l + 0.02) / crisp) * (0.3 + 0.7 * Math.max(0, l)) * sh;
  const sky = 0.3 + 0.26 * Math.max(0, n[2]) + 0.12 * Math.max(0, -n[0]);
  const nv = Math.max(0, -dot(n, rd));
  const rim = rimK * (1 - nv) ** 2.5 * Math.max(0, l + 0.1) * 1.4 * sh;
  const out: RGB = [0, 0, 0];
  for (let k = 0; k < 3; k++) out[k] = 255 * (alb[k] * (SUN_C[k] * key + SKY_C[k] * sky) + SUN_C[k] * rim * (0.5 + 0.5 * alb[k]));
  return out;
}

function shadeWheel(p: V3, rd: V3, part: number): Sample {
  const nn = normalAt(wheelD, p, 0.0012);
  wl(p);
  const a = QW[0];
  const b = QW[1];
  const r = len2(a, b);
  const nv = Math.max(0, -dot(nn, rd));
  const id = 30 + part;
  if (part === 5) {
    // the grip: glossy red plastic
    let c = light(nn, rd, 1, [0.78, 0.1, 0.1], 0.1, 0.9);
    c = add3(c, [255, 240, 230], 1.2 * smooth(0.94, 0.99, Math.max(0, dot(reflect(rd, nn), SUN))));
    c = add3(c, [255, 200, 220], 0.3 * smooth(0.6, 0.95, Math.max(0, dot(reflect(rd, nn), [0, 0, 1]))));
    return { id, c };
  }
  // steel: the sky mirrored in it, its own grey under it, the sun's hot line on what faces it
  const ref = reflect(rd, nn);
  let env = envDir(ref);
  let base: RGB = [150, 156, 172];
  if (part === 1) {
    // brushed: fine rings spun into its faces, breaking the mirror up
    const ring = 0.85 + 0.15 * Math.sin(r * 260 + 3 * fbm(r * 30, Math.atan2(b, a) * 3, 2));
    env = mul3(env, ring);
    base = mul3(base, 0.9 + 0.1 * vnoise(r * 120, 1));
    // the bevel: its own band round the edge, turned out
    const bev = smooth(R - 0.14, R - 0.1, r);
    env = lerp3(env, envDir(reflect(rd, norm([nn[0], nn[1], nn[2]]))), bev);
    base = mul3(base, 1 + 0.15 * bev);
  }
  if (part === 6 || part === 4) base = [170, 170, 176];
  let F = 0.55 + 0.45 * (1 - nv) ** 3;
  if (part === 1 && r < R - 0.1) {
    // spun steel: its face a darker mirror, with the bright bow-tie streak a spun disc throws across its hub,
    // square to the light
    const phi = Math.atan2(b, a);
    const phiL = Math.atan2(dot(SUN, B), dot(SUN, A)) + Math.PI / 2;
    let dphi = (((phi - phiL) % Math.PI) + Math.PI) % Math.PI;
    dphi = Math.min(dphi, Math.PI - dphi);
    const streak = Math.exp(-(dphi * dphi) / 0.03) * (0.4 + 0.6 * smooth(0.05, 0.4, r));
    env = add3(mul3(env, 0.55), [255, 236, 214], 0.95 * streak);
    // and a dark reflection of the roofline across its lower half
    env = mul3(env, 1 - 0.45 * smooth(0.1, -0.35, dot([a, b, 0], [dot([0, 0, 1], A), dot([0, 0, 1], B), 0])));
    F = 0.75;
  }
  let c = lerp3(mul3(base, 0.38), env, F);
  // the key on it
  const l = dot(nn, SUN);
  c = add3(c, [255, 200, 150], 0.25 * sat((l + 0.02) / 0.1) * Math.max(0, l));
  const s = Math.max(0, dot(ref, SUN));
  c = add3(c, [255, 246, 230], (part === 1 ? 1.6 : 2.2) * smooth(part === 1 ? 0.96 : 0.9, 0.995, s) + 0.25 * s ** 8);
  // the far edge's undercut: the shade side of the rim and the fork in the dusk's violet
  c = mul3(c, 0.7 + 0.3 * sat(dot(nn, SUN) + 0.6));
  // the bevel's hot line on the side turned to the sun
  if (part === 1) {
    const edge = smooth(R - 0.07, R - 0.02, r);
    const facing = sat(dot([a / (r + 1e-6), b / (r + 1e-6), 0], [dot(SUN, A), dot(SUN, B), 0]) * 1.3 + 0.2);
    c = add3(c, [255, 250, 236], 2.6 * edge * facing);
  }
  return { id, c };
}

function shadePeel(p: V3, rd: V3, part: number): Sample {
  const n = normalAt(peelD, p, 0.001);
  const x = p[0] - POLE[0];
  const y = p[1] - POLE[1];
  const z = p[2];
  const id = 10 + part;
  if (part === 3) {
    // the wrap: thick white nylon, twisted
    const a = Math.atan2(y, x);
    const tw = 0.88 + 0.12 * Math.sin(a * 9 + z * 120);
    const c = light(n, rd, 1, mul3([0.92, 0.9, 0.94], tw), 0.12, 1.2);
    return { id, c };
  }
  if (part === 4) {
    const c = light(n, rd, 1, [0.5, 0.42, 0.34], 0.08, 1.2);
    return { id, c: add3(c, [255, 230, 200], 0.8 * smooth(0.95, 0.99, Math.max(0, dot(reflect(rd, n), SUN)))) };
  }
  if (part === 1) {
    // the handle: ash, its grain up it, darker and worn near the ground, scuffed by the cord
    const g = fbm(Math.atan2(y, x) * 3, z * 2, 3);
    let alb: RGB = lerp3(hx('#b88c5c'), hx('#d6b080'), g);
    alb = mul3(alb, 0.9 + 0.1 * Math.sin(z * 40 + g * 6));
    alb = lerp3(alb, hx('#5a4030'), 0.5 * smooth(0.5, 0.0, z));
    alb = mul3(alb, 1 / 255);
    return { id, c: light(n, rd, 1, alb, 0.06, 1.3) };
  }
  // the blade: pale beech, its grain running up it, flecks; its front edge charred from the oven, flour, a worn patch
  const u = x * PS[0] + y * PS[1];
  const face = Math.abs(n[0] * PF[0] + n[1] * PF[1]) > 0.7;
  const g = fbm(u * 26, z * 2.4, 3);
  let alb: RGB = lerp3(hx('#d6aa74'), hx('#efcf9c'), g);
  alb = mul3(alb, 0.8 + 0.26 * Math.sin(u * 140 + g * 9) ** 2);
  if (Math.abs(Math.sin(u * 61 + g * 7)) < 0.07) alb = mul3(alb, 0.72);
  if (vnoise(u * 18, z * 50) > 0.82) alb = mul3(alb, 0.85);
  const sc = smooth(BLADE_TOP - 0.2, BLADE_TOP, z) * (0.6 + 0.4 * fbm(u * 10, z * 10, 3));
  alb = lerp3(alb, hx('#3a200e'), sat(sc * 1.1));
  alb = lerp3(alb, hx('#6e3e1c'), 0.55 * smooth(0.7, 0.78, fbm(u * 6 + 9, z * 6, 3)));
  const fl = smooth(0.62, 0.78, fbm(u * 5, z * 5 + 4, 3)) * smooth(BLADE_TOP - 0.1, NECK_Z + 0.4, z);
  alb = lerp3(alb, hx('#f4efe4'), fl * 0.55);
  if (!face) alb = mul3(alb, 0.8);
  alb = mul3(alb, 1 / 255);
  let c = light(n, rd, 1, alb, 0.1, 1.3);
  c = add3(c, [255, 230, 200], 0.3 * Math.max(0, dot(reflect(rd, n), SUN)) ** 20);
  return { id, c };
}

// ——— the backdrop: the dusk sky and the roofline ———

/** The far edge of the tarmac (world y) and the roofline's foot; the fence's top on the card. */
const FAR_Y = 6.5;
const FENCE_TOP = 200;
function roofTop(x: number): number {
  // low terraced roofs: ridges, a chimney or two, a flat roof with a vent, a tree's round crown
  const seg = Math.floor(x / 70);
  const f = x - seg * 70;
  let top = 214 + 6 * hash(seg, 2) - Math.min(f, 70 - f) * 0.28 * (hash(seg, 4) > 0.4 ? 1 : 0);
  if (Math.abs(f - 22 - 20 * hash(seg, 6)) < 4 && hash(seg, 8) > 0.35) top -= 12;
  const t1 = (x - 455) / 34;
  if (Math.abs(t1) < 1) top = Math.min(top, 210 - 22 * Math.sqrt(1 - t1 * t1) + 3 * fbm(x * 0.2, 1, 2));
  const t2 = (x - 30) / 26;
  if (Math.abs(t2) < 1) top = Math.min(top, 212 - 16 * Math.sqrt(1 - t2 * t2) + 3 * fbm(x * 0.2, 2, 2));
  return top;
}
/** The sun's place just off the right edge (card units). */
const SUN_S = { x: 600, y: 196 };
function skyPx(x: number, y: number, o: Float32Array): void {
  // violet dusk: deep indigo high, violet, a rose band, gold low towards the sun
  let c: RGB;
  if (y < 70) c = lerp3(hx('#1c1640'), hx('#3e2c6a'), y / 70);
  else if (y < 150) c = lerp3(hx('#3e2c6a'), hx('#8a5290'), (y - 70) / 80);
  else c = lerp3(hx('#8a5290'), hx('#e88a7c'), sat((y - 150) / 64));
  const d = len2((x - SUN_S.x) * 0.55, y - SUN_S.y);
  c = add3(c, [255, 170, 80], 0.75 * Math.exp(-d / 120));
  c = add3(c, [255, 220, 150], 0.5 * Math.exp(-d / 40));
  // a few long lit clouds
  for (const [cy, x0, x1, s] of [
    [58, 260, 600, 1],
    [96, 330, 600, 2],
    [124, -20, 220, 3],
  ] as const) {
    const w = sat((x - x0) / 60) * sat((x1 - x) / 60);
    const t = (y - cy - 4 * (fbm(x * 0.01 + s, s, 2) - 0.5)) / 3;
    const body = smooth(1.3, 0.2, Math.abs(t)) * w * (0.5 + 0.5 * fbm(x * 0.03 + s, y * 0.3, 3));
    c = lerp3(c, lerp3(hx('#4a3466'), hx('#ffae7c'), smooth(-0.5, 1, t) * smooth(0, 500, x)), body * 0.8);
  }
  // stars just showing high up
  if (y < 90 && hash(Math.floor(x), Math.floor(y)) > 0.9985) c = add3(c, [255, 255, 255], 0.5 * (1 - y / 90));
  const top = roofTop(x);
  if (y > top) {
    // the roofline: dark violet, its top caught in a thin line of the sun's gold on the right
    c = lerp3(hx('#2a1c38'), hx('#1c1428'), sat((y - top) / 20));
    c = add3(c, [255, 160, 90], 0.5 * smooth(1.6, 0, y - top) * smooth(150, 560, x));
    // a lit window or two
    const wx = Math.floor(x / 23);
    if (hash(wx, 31) > 0.86 && Math.abs((x % 23) - 11) < 3 && y > top + 6 && y < top + 12) c = lerp3(c, hx('#ffc070'), 0.7);
  }
  // the playground's chain-link fence along the court's far side: posts, a top rail, the mesh
  if (y > FENCE_TOP) {
    const onRoof = y > top;
    const post = Math.abs(((x + 12) % 46) - 23) > 21.8;
    const rail = Math.abs(y - FENCE_TOP - 1) < 1.1;
    const m1 = Math.abs((((x + y) % 6) + 6) % 6 - 3) < 0.45;
    const m2 = Math.abs((((x - y) % 6) + 6) % 6 - 3) < 0.45;
    if (post || rail) c = onRoof ? lerp3(c, hx('#6a5070'), 0.6) : lerp3(c, hx('#1e1628'), 0.85);
    else if (m1 || m2) c = onRoof ? lerp3(c, hx('#5a4462'), 0.35) : lerp3(c, hx('#2a2038'), 0.45);
    // the sun's gold catching the posts' right edges
    if (Math.abs(((x + 12) % 46) - 23) > 21.8 && ((x + 12) % 46) < 23 === false) c = add3(c, [255, 160, 90], 0.25 * smooth(150, 560, x));
  }
  put(o, c);
}

// ——— the tarmac ———

/** Chalk on the tarmac by the pole (world, from the pole's foot): a tally of four and a slash, an arrow curving
 *  round; 0 none … 1 chalk. */
const CHALK: [number, number, number, number][] = [
  [-1.25, -0.55, -1.2, -0.25],
  [-1.12, -0.56, -1.07, -0.26],
  [-0.99, -0.57, -0.94, -0.27],
  [-0.86, -0.58, -0.81, -0.28],
  [-1.32, -0.5, -0.72, -0.34],
  [0.35, -0.75, 0.85, -0.62],
  [0.85, -0.62, 0.72, -0.78],
  [0.85, -0.62, 0.7, -0.52],
];
function chalk(x: number, y: number): number {
  let best = 1;
  for (const [ax, ay, bx, by] of CHALK) {
    const dx = bx - ax;
    const dy = by - ay;
    const t = sat(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy));
    best = Math.min(best, len2(x - ax - dx * t, y - ay - dy * t));
  }
  return smooth(0.03, 0.012, best);
}

function tarmacPx(x: number, y: number, o: Float32Array): void {
  const rd = CAM.ray(x, y);
  if (rd[2] >= 0) return;
  const t = -EYE[2] / rd[2];
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, 0];
  if (p[1] > FAR_Y) return;
  // asphalt: dark, its stone chips catching light, patches, a crack
  const chip = hash(Math.floor(p[0] * 60), Math.floor(p[1] * 60));
  let alb: RGB = lerp3(hx('#4a4048'), hx('#62585c'), fbm(p[0] * 1.5, p[1] * 1.5, 3));
  alb = mul3(alb, 0.86 + 0.3 * chip ** 3);
  if (fbm(p[0] * 0.6 + 7, p[1] * 0.6, 3) > 0.62) alb = mul3(alb, 0.85);
  // the court line: one straight faded white line across, worn
  const line = Math.abs(p[1] - 2.3 - 0.06 * p[0]);
  if (line < 0.07) alb = lerp3(alb, hx('#e8e0d0'), 0.75 * (0.5 + 0.5 * fbm(p[0] * 8, p[1] * 8, 2)));
  // hairline cracks, and chalk marks scuffed near the pole's foot (a tally of laps, an arrow round)
  const cr = Math.abs(fbm(p[0] * 1.1 + 3, p[1] * 1.6, 3) - 0.5);
  alb = mul3(alb, 0.55 + 0.45 * smooth(0.004, 0.014, cr));
  const ch = chalk(p[0] - POLE[0], p[1] - POLE[1]);
  if (ch > 0) alb = lerp3(alb, hx('#ece6f0'), ch * (0.45 + 0.4 * fbm(p[0] * 30, p[1] * 30, 2)));
  // the pole's hole: a ring of patched tarmac round its foot
  const pr = len2(p[0] - POLE[0], p[1] - POLE[1]);
  if (pr < 0.2) alb = lerp3(alb, hx('#2a2428'), smooth(0.2, 0.08, pr));
  alb = mul3(alb, 1 / 255);
  // the sun skims it: a warm sheen towards the right, the pole's long shadow thrown left
  let sh = 1;
  const ts = march(peelD, p, SUN, 0.01, 8, 0.002, 60);
  if (ts > 0) sh = 0;
  const n: V3 = norm([(fbm(p[0] * 20, p[1] * 20, 2) - 0.5) * 0.2, (fbm(p[0] * 20 + 5, p[1] * 20, 2) - 0.5) * 0.2, 1]);
  let c = light(n, rd, sh, alb, 0.2, 0);
  // damp from the day's heat going: the dusk's violet and gold in it at a glance
  const nv = Math.max(0, -dot(n, rd));
  c = lerp3(c, envDir(reflect(rd, n)), 0.3 * (1 - nv) ** 4);
  const g = Math.max(0, dot(reflect(rd, n), SUN));
  c = add3(c, [255, 180, 110], sh * (0.55 * g ** 4 + 0.7 * smooth(0.95, 0.995, g) * chip));
  // the contact round the pole's foot
  c = mul3(c, 0.4 + 0.6 * smooth(0.04, 0.22, pr));
  // far away it fades into the dusk's haze
  c = lerp3(c, [110, 76, 110], 0.5 * smooth(2.5, FAR_Y, p[1]));
  put(o, c);
}

// ——— the comet arc ———

/** A point on the orbit at angle th (card units) and its depth (1 at the wheel's rest). */
const D0 = (() => {
  const cp = Math.cos(0.12);
  const sp = Math.sin(0.12);
  return (th: number): number => 10 + orbitAt(th)[1] * cp - orbitAt(th)[2] * sp;
})();
const scaleAt = (th: number): number => D0(THETA0) / D0(th);

/** The comet: from its head at the wheel (th0) back round the way it came (smaller angles: it goes round
 *  anticlockwise seen from above, so its tail sweeps back in front of the pole), `len` radians, fading. */
/** A scratch canvas the comet is drawn into (kept, resized as needed). */
let scratch: [HTMLCanvasElement, Ctx] | null = null;
function comet(ctx: Ctx, th0: number, len: number, a: number, wide = 1, only?: (th: number) => boolean): void {
  if (a <= 0.01) return;
  // drawn into a scratch canvas keeping the brightest of what overlaps ('lighten': the segments' joints don't stack
  // up), then added over the picture once
  const cw = ctx.canvas.width;
  const ch = ctx.canvas.height;
  if (!scratch || scratch[0].width !== cw || scratch[0].height !== ch) scratch = makeCanvas(cw, ch);
  const [sc, sx] = scratch;
  sx.setTransform(1, 0, 0, 1, 0, 0);
  sx.clearRect(0, 0, cw, ch);
  sx.setTransform(ctx.getTransform());
  sx.globalCompositeOperation = 'lighten';
  sx.lineCap = 'round';
  const n = 110;
  for (let pass = only ? 1 : 0; pass < 3; pass++) {
    for (let i = n - 1; i >= 0; i--) {
      const s0 = i / n;
      const s1 = (i + 1) / n;
      if (only && !only(th0 - s0 * len)) continue;
      const p0 = CAM.proj(orbitAt(th0 - s0 * len));
      const p1 = CAM.proj(orbitAt(th0 - s1 * len));
      const k = scaleAt(th0 - s0 * len);
      const fade = (1 - s0) ** 1.8;
      const w = [34, 14, 5][pass] * (0.25 + 0.75 * (1 - s0) ** 1.2) * k * wide;
      const col = pass === 2 ? '#fff4c8' : pass === 1 ? '#ffb22c' : '#ff7a18';
      sx.strokeStyle = rgba(col, Math.min(1, a * fade * [0.32, 0.9, 0.95][pass]));
      sx.lineWidth = w;
      sx.beginPath();
      sx.moveTo(p0[0], p0[1]);
      sx.lineTo(p1[0], p1[1]);
      sx.stroke();
    }
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(sc, 0, 0);
  ctx.restore();
}

// ——— the cord and the wheel's shadow (painted the same in the still's sprite and live) ———

/** The wrap's point the cord leaves from (card units), and the crotch at the wheel's rest. */
const WRAP_PT = CAM.proj([POLE[0] + HR + 0.05, POLE[1] - 0.02, WRAP_Z]);
const CROTCH_OFF: V3 = [A[0] * CROTCH, A[1] * CROTCH, A[2] * CROTCH];
const crotchAt = (c: V3): [number, number] => CAM.proj([c[0] + CROTCH_OFF[0], c[1] + CROTCH_OFF[1], c[2] + CROTCH_OFF[2]]);

/** The cord: a thick white nylon rope from the wrap to the cutter's fork, lit on its sun side, its twist showing. */
function cord(ctx: Ctx, to: [number, number], k = 1): void {
  const [x0, y0] = WRAP_PT;
  const [x1, y1] = to;
  // a slight sag towards the middle
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2 + 1;
  ctx.save();
  ctx.lineCap = 'round';
  const path = (): void => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(mx, my, x1, y1);
  };
  path();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9.6 * k;
  ctx.stroke();
  path();
  ctx.strokeStyle = '#b8aec8';
  ctx.lineWidth = 7 * k;
  ctx.stroke();
  // its lit top edge
  ctx.translate(0.5, -1.5 * k);
  path();
  ctx.strokeStyle = '#fff4ea';
  ctx.lineWidth = 2.6 * k;
  ctx.stroke();
  ctx.translate(-0.5, 1.5 * k);
  // the twist: short slanted marks along it
  const L = len2(x1 - x0, y1 - y0);
  const nx = (x1 - x0) / L;
  const ny = (y1 - y0) / L;
  ctx.strokeStyle = rgba('#6a5e7c', 0.85);
  ctx.lineWidth = 1.1 * k;
  ctx.beginPath();
  for (let s = 4; s < L - 3; s += 3.6 * k) {
    const t = s / L;
    const q = 1 - t;
    const x = q * q * x0 + 2 * q * t * mx + t * t * x1;
    const y = q * q * y0 + 2 * q * t * my + t * t * y1;
    ctx.moveTo(x - ny * 2.3 * k - nx * 1.5 * k, y + nx * 2.3 * k - ny * 1.5 * k);
    ctx.lineTo(x + ny * 2.3 * k + nx * 1.5 * k, y - nx * 2.3 * k + ny * 1.5 * k);
  }
  ctx.stroke();
  ctx.restore();
}

// ——— tracing ———

function sampleWheel(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const t = march(wheelD, EYE, rd, 6, 14, 0.0007, 160);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  wheelD(p);
  return shadeWheel(p, rd, WPART);
}
function samplePeel(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const t = march(peelD, EYE, rd, 6, 14, 0.0007, 160);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  peelD(p);
  return shadePeel(p, rd, PPART);
}
function inkW(a: number, b: number): number {
  if (a === 0 || b === 0) return 1.6;
  if (Math.floor(a / 10) !== Math.floor(b / 10)) return 1.4;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (lo === 31 && hi === 32) return 0.9;
  return 1.0;
}

// ——— the layers ———

const L = keyLight({ x: SUN_S.x, y: SUN_S.y, col: '#ffb060', reach: 520, dark: '#140c26', fill: '#4a3a7a', hot: '#fff0d8' });

const HUB_S = CAM.proj(HUB);
const POLE_SX = CAM.proj([POLE[0], POLE[1], 1])[0];
/** The comet's head: the light gathered on the wheel's trailing side. */
function head(ctx: Ctx, th: number, a: number): void {
  const hd = CAM.proj(orbitAt(th - HEAD_K));
  const s = scaleAt(th);
  glowFast(ctx, hd[0], hd[1], 46 * s, '#ffa030', 0.6 * a);
  glowFast(ctx, hd[0], hd[1], 18 * s, '#fffbe8', 0.95 * a);
}
/** How far behind the hub (radians) the head sits: just out past the rim. */
const HEAD_K = 0.36;
const HEAD_S = CAM.proj(orbitAt(THETA0 - HEAD_K));
const HEAD_BOX = (() => {
  const hd = CAM.proj(orbitAt(THETA0 - HEAD_K));
  return { x: Math.floor(hd[0] - 48), y: Math.floor(hd[1] - 48), w: 96, h: 96 };
})();
/** The arc's length (radians, back from the wheel): nearly a whole lap, its tail faint as it comes round in front. */
const ARC_LEN = 5.2;
const ARCN_BOX = (() => {
  const p = CAM.proj(orbitAt(-Math.PI / 2));
  return { x: Math.floor(POLE_SX - 60), y: Math.floor(p[1] - 40), w: 120, h: 80 };
})();
const WBOX = (() => {
  const pts: [number, number][] = [];
  for (let i = 0; i < 32; i++) {
    const t = (i / 32) * Math.PI * 2;
    pts.push(CAM.proj([HUB[0] + (A[0] * Math.cos(t) + B[0] * Math.sin(t)) * (R + 0.08), HUB[1] + (A[1] * Math.cos(t) + B[1] * Math.sin(t)) * (R + 0.08), HUB[2] + (A[2] * Math.cos(t) + B[2] * Math.sin(t)) * (R + 0.08)]));
  }
  for (const s of [-0.13, 0.13]) for (const q of [-0.13, 0.13]) pts.push(CAM.proj([HUB[0] + A[0] * (GRIP[1] + 0.1) + B[0] * s + N[0] * q, HUB[1] + A[1] * (GRIP[1] + 0.1) + B[1] * s + N[1] * q, HUB[2] + A[2] * (GRIP[1] + 0.1) + B[2] * s + N[2] * q]));
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x = Math.floor(Math.min(...xs)) - 6;
  const y = Math.floor(Math.min(...ys)) - 6;
  return { x, y, w: Math.ceil(Math.max(...xs)) + 6 - x, h: Math.ceil(Math.max(...ys)) + 6 - y };
})();
const PBOX = (() => {
  const top = CAM.proj([POLE[0], POLE[1], BLADE_TOP + 0.05]);
  const foot = CAM.proj([POLE[0], POLE[1], -0.05]);
  return { x: Math.floor(top[0] - 40), y: Math.floor(top[1] - 6), w: 80, h: Math.ceil(foot[1] - top[1] + 12) };
})();
const REST_CROTCH = crotchAt(HUB);
const CBOX = { x: Math.floor(WRAP_PT[0] - 8), y: Math.floor(Math.min(WRAP_PT[1], REST_CROTCH[1]) - 10), w: Math.ceil(HUB_S[0] + 60 - WRAP_PT[0]), h: 0 };
CBOX.h = Math.ceil(Math.max(WRAP_PT[1], REST_CROTCH[1]) + 14 - CBOX.y);

function paintWheel(ctx: Ctx): void {
  traceSolid(ctx, WBOX, 2, sampleWheel, inkW, hex(INK), 40);
}

/** The wheel's shadow's place on the tarmac for the wheel at c (world), its size. */
const shadowAt = (c: V3): V3 => {
  const s = c[2] / SUN[2];
  return [c[0] - SUN[0] * s, c[1] - SUN[1] * s, 0];
};
const SHADOW_S = CAM.proj(shadowAt(HUB));
const SHADOW_BOX = { x: Math.floor(SHADOW_S[0] - 70), y: Math.floor(SHADOW_S[1] - 16), w: 140, h: 32 };
/** A long soft oval, the wheel's and the fork's shadow thrown along the tarmac. */
function wheelShadow(ctx: Ctx): void {
  const [x, y] = SHADOW_S;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.15);
  const gr = ctx.createRadialGradient(0, 0, 6, 0, 0, 66);
  gr.addColorStop(0, rgba('#120a1c', 0.62));
  gr.addColorStop(0.55, rgba('#120a1c', 0.4));
  gr.addColorStop(1, rgba('#120a1c', 0));
  ctx.fillStyle = gr;
  ctx.beginPath();
  ctx.arc(0, 0, 66, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export const CUTTER_CARD: CardSceneSpec = {
  id: 'cutter',
  frame: 'window',
  motion: 'idle',
  focus: { x: 270, y: 150, r: 120 },
  budget: RARE_BUDGET,
  layers: [
    {
      id: 'yard',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, skyPx);
        pixels(ctx, { x: 0, y: 180, w: W, h: H - 180 }, tarmacPx, 2);
        // the arc: from the wheel back round the pole the way it came, fading
        comet(ctx, THETA0, ARC_LEN, 1, 1.3);
      },
    },
    // the wheel's shadow on the tarmac, thrown left by the low sun (the beat carries it)
    { id: 'shadow', motion: 'sprite', box: SHADOW_BOX, draw: (ctx) => wheelShadow(ctx) },
    // the comet's bright head on the wheel's trailing side (light that adds; the beat carries it round)
    { id: 'head', motion: 'sprite', box: HEAD_BOX, blend: 'lighter', draw: (ctx) => head(ctx, THETA0, 1) },
    { id: 'wheel', motion: 'sprite', box: WBOX, draw: paintWheel },
    {
      id: 'cord',
      motion: 'sprite',
      box: CBOX,
      draw: (ctx) => {
        cord(ctx, REST_CROTCH);
      },
    },
    { id: 'peel', motion: 'sprite', box: PBOX, draw: (ctx) => traceSolid(ctx, PBOX, 2, samplePeel, inkW, hex(INK), 40) },
    // the arc's tail where it passes in front of the pole
    { id: 'arcN', box: ARCN_BOX, draw: (ctx) => comet(ctx, THETA0, ARC_LEN, 1, 1.3, (t) => Math.sin(t) < 0 && Math.abs(CAM.proj(orbitAt(t))[0] - POLE_SX) < 6) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.06, cool: 0.1, sat: 0.06 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.5),
};

/** The rim's point turned most to the sun (world, from the hub). */
const RIM_SUN: V3 = (() => {
  const a = dot(SUN, A);
  const b = dot(SUN, B);
  const l = len2(a, b);
  return [(A[0] * a + B[0] * b) * (R / l), (A[1] * a + B[1] * b) * (R / l), (A[2] * a + B[2] * b) * (R / l)];
})();
/** A four-point glint: a white cross with long thin rays and a soft heart. */
function star(ctx: Ctx, x: number, y: number, r: number, a: number): void {
  if (a <= 0.01 || r <= 0) return;
  glowFast(ctx, x, y, r * 1.3, '#fff0d0', 0.6 * a);
  ctx.fillStyle = rgba('#ffffff', a);
  for (const [dx, dy, l] of [
    [1, 0, 1],
    [0, 1, 1],
    [0.7, 0.7, 0.4],
    [0.7, -0.7, 0.4],
  ] as const) {
    const w = r * 0.11;
    ctx.beginPath();
    ctx.moveTo(x - dx * r * l, y - dy * r * l);
    ctx.lineTo(x - dy * w, y + dx * w);
    ctx.lineTo(x + dx * r * l, y + dy * r * l);
    ctx.lineTo(x + dy * w, y - dx * w);
    ctx.closePath();
    ctx.fill();
  }
}

/** The beat's length (s). */
const DUR = 3.0;
/** The wrap's spark (the cord snapping taut as the wheel swings round behind). */
const WRAP_STAR = WRAP_PT;

/** The loop (s) and the beat's start. */
const LOOP = 5.8;
const AT = 1.5;

/** Where the loop's phase p is in the gap between strikes (0 as one ends … 1 as the next starts), or -1 in a strike. */
function gapAt(p: number): number {
  const s = ((((p * LOOP - (AT + DUR)) % LOOP) + LOOP) % LOOP) / (LOOP - DUR);
  return s < 1 ? s : -1;
}

/** The ambient (all loop, under the beat): between strikes the wheel never hangs still: it coasts on its cord, easing
 *  back along its path and swinging up to its place again, twice (the cord turning with it from the wrap, its shadow
 *  and the comet's head riding with it, its edge catching the sun as it comes round); light keeps running back along
 *  the comet's tail; and midges dance in the low sun over the yard. Each a whole number of times a loop. */
function cutterAmbient(k: CardLive): RareAmbient {
  const wb = k.sprite('wheel');
  const cs = k.sprite('cord');
  const hs = k.sprite('head');
  const ss = k.sprite('shadow');
  cs.pivot = [WRAP_PT[0], WRAP_PT[1]];
  const rest = Math.atan2(REST_CROTCH[1] - WRAP_PT[1], REST_CROTCH[0] - WRAP_PT[0]);
  const restL = len2(REST_CROTCH[0] - WRAP_PT[0], REST_CROTCH[1] - WRAP_PT[1]);
  // the wheel's disc on screen at its rest (the tail's light passes under it)
  const disc = new Path2D();
  disc.rect(-40, -40, W + 80, H + 80);
  for (let i = 0; i <= 40; i++) {
    const t = (i / 40) * Math.PI * 2;
    const q = CAM.proj([HUB[0] + (A[0] * Math.cos(t) + B[0] * Math.sin(t)) * (R + 0.05), HUB[1] + (A[1] * Math.cos(t) + B[1] * Math.sin(t)) * (R + 0.05), HUB[2] + (A[2] * Math.cos(t) + B[2] * Math.sin(t)) * (R + 0.05)]);
    if (i) disc.lineTo(q[0], q[1]);
    else disc.moveTo(q[0], q[1]);
  }
  disc.closePath();
  const midges = Array.from({ length: k.calm ? 5 : 14 }, (_, i) => ({
    ax: 6 + hash(i, 61) * 18,
    ay: 4 + hash(i, 62) * 12,
    fx: 2 + Math.floor(hash(i, 63) * 4),
    fy: 3 + Math.floor(hash(i, 64) * 4),
    ph: hash(i, 65) * Math.PI * 2,
    ph2: hash(i, 66) * Math.PI * 2,
  }));
  let d = 0;
  return {
    update(p) {
      const g = gapAt(p);
      d = 0;
      if (g < 0) return;
      // (back along the path and up to its place, twice; no speed at either end, where the strikes start and end)
      d = -0.13 * (0.5 - 0.5 * Math.cos(Math.PI * 2 * 2 * g));
      const th = THETA0 + d;
      const c = orbitAt(th);
      const [x, y] = CAM.proj(c);
      const sc = scaleAt(th);
      wb.x = x - HUB_S[0];
      wb.y = y - HUB_S[1];
      wb.scaleX = wb.scaleY = sc;
      wb.rotation = -0.25 * Math.sin(d);
      const sp = CAM.proj(shadowAt(c));
      ss.x = sp[0] - SHADOW_S[0];
      ss.y = sp[1] - SHADOW_S[1];
      ss.scaleX = ss.scaleY = 0.7 + 0.3 * sc;
      const h1 = CAM.proj(orbitAt(th - HEAD_K));
      hs.x = h1[0] - HEAD_S[0];
      hs.y = h1[1] - HEAD_S[1];
      hs.scaleX = hs.scaleY = sc;
      // the cord from the wrap to the fork where it is now
      const cr = crotchAt(c);
      const cl = len2(cr[0] - WRAP_PT[0], cr[1] - WRAP_PT[1]);
      cs.rotation = Math.atan2(cr[1] - WRAP_PT[1], cr[0] - WRAP_PT[0]) - rest;
      cs.scaleX = cs.scaleY = cl / restL;
    },
    draw(ctx, p, u) {
      // (handed over to the strike's own comet as it starts, and back as it ends)
      const live = u < 0 ? 1 : 1 - rise(u, 0.05) + rise(u - 0.95, 0.05);
      // light running back along the comet's tail: three soft pulses, each from the head round to the tail's end,
      // under the wheel and behind the pole where the tail goes behind them
      if (live > 0.01) {
        ctx.save();
        {
          // (the disc where the wheel is now: its sprite's placing)
          const m = ctx.getTransform();
          ctx.translate(wb.pivot[0] + wb.x, wb.pivot[1] + wb.y);
          ctx.rotate(wb.rotation);
          ctx.scale(wb.scaleX, wb.scaleY);
          ctx.translate(-wb.pivot[0], -wb.pivot[1]);
          ctx.clip(disc, 'evenodd');
          ctx.setTransform(m);
        }
        ctx.globalCompositeOperation = 'lighter';
        for (let j = 0; j < 3; j++) {
          const f = (3 * p + j / 3) % 1;
          const t = THETA0 - 0.5 - f * (ARC_LEN - 0.9);
          const [x, y] = CAM.proj(orbitAt(t));
          const behind = Math.sin(t) > 0 && Math.abs(x - POLE_SX) < 10;
          if (behind) continue;
          const a = live * Math.sin(Math.PI * f) * (1 - f) ** 0.6 * 0.75;
          const sc = scaleAt(t);
          glowFast(ctx, x, y, 26 * sc, '#ffb040', a * 0.7);
          glowFast(ctx, x, y, 9 * sc, '#fff4c8', a);
        }
        ctx.restore();
      }
      // the edge catching the sun as the wheel swings up to its place
      if (d < 0) {
        const c = orbitAt(THETA0 + d);
        const [ex, ey] = CAM.proj([c[0] + RIM_SUN[0], c[1] + RIM_SUN[1], c[2] + RIM_SUN[2]]);
        const gl = Math.sin((-d / 0.13) * Math.PI) * 0.35;
        glowFast(ctx, ex, ey, 24, '#ffd890', 0.5 * gl);
      }
      // midges dancing high in the low sun, over the yard to the right
      ctx.save();
      for (const m of midges) {
        const x = 470 + Math.sin(Math.PI * 2 * m.fx * p + m.ph) * m.ax + Math.sin(Math.PI * 2 * 7 * p + m.ph2) * 2;
        const y = 92 + Math.sin(Math.PI * 2 * m.fy * p + m.ph2) * m.ay + Math.cos(Math.PI * 2 * 5 * p + m.ph) * 1.5;
        ctx.fillStyle = rgba('#2a1e34', 0.85);
        ctx.fillRect(x - 1.1, y - 1.1, 2.2, 2.2);
        ctx.fillStyle = rgba('#ffe0b0', 0.9);
        ctx.fillRect(x + 0.3, y - 1.1, 1, 1);
      }
      ctx.restore();
    },
  };
}

registerCardScene(
  CUTTER_CARD,
  rareLive({
    loop: LOOP,
    at: AT,
    dur: DUR,
    sprites: { wheel: 1, cord: 1, head: 1, shadow: 1, peel: 1 },
    ambient: cutterAmbient,
    setup(k) {
      const wb = k.sprite('wheel');
      const cs = k.sprite('cord');
      const hs = k.sprite('head');
      hs.pivot = [HEAD_S[0], HEAD_S[1]];
      const ss = k.sprite('shadow');
      ss.pivot = [SHADOW_S[0], SHADOW_S[1]];
      const ps = k.sprite('peel');
      ps.pivot = [POLE_SX, PBOX.y + PBOX.h - 6];
      wb.pivot = [HUB_S[0], HUB_S[1]];
      const img = k.image('wheel');
      let front = false;
      let rot = 0;
      /** The wheel's image laid down at (x, y), scaled and turned about its hub (the top layer's copy, in front of the
       *  pole). */
      const lay = (ctx: Ctx, x: number, y: number, s: number, r: number, a: number): void => {
        if (a <= 0.01) return;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(x, y);
        ctx.rotate(r);
        ctx.scale(s, s);
        ctx.drawImage(img.img, img.box.x - HUB_S[0], img.box.y - HUB_S[1], img.box.w, img.box.h);
        ctx.restore();
      };
      /** The wheel's angle round the pole at u: drawn back a little (the cord going slack), a whole lap anticlockwise
       *  (behind the pole first, the near side last and fastest), an overshoot past its place and a settle. */
      const LAP0 = 0.14;
      const LAP1 = 0.78;
      const thetaAt = (u: number): number => {
        const back = 0.32 * bump(sat(u / 0.24), 0.7);
        const v = sat((u - LAP0) / (LAP1 - LAP0));
        // slow out of the draw-back, fastest on the near side, braking into its place
        const w = v ** 1.6;
        const lap = w * w * (3 - 2 * w);
        const settle = 0.18 * spring(sat((u - LAP1 + 0.04) / (1 - LAP1 + 0.04)), 2, 0.12);
        return THETA0 - back + lap * Math.PI * 2 + settle;
      };
      let th = THETA0;
      let speed = 0;
      return {
        beat(u) {
          th = thetaAt(u);
          speed = Math.abs(thetaAt(Math.min(1, u + 0.005)) - th) / 0.005;
          const c = orbitAt(th);
          const [x, y] = CAM.proj(c);
          const s = scaleAt(th);
          // in front of the pole on the near side (laid down by the top layer), behind it on the far
          front = Math.sin(th) < 0 && Math.abs(x - POLE_SX) < 90 * s;
          rot = -0.25 * Math.sin(th - THETA0) * sat(u / 0.2) * sat((1 - u) / 0.2);
          wb.x = x - HUB_S[0];
          wb.y = y - HUB_S[1];
          wb.scaleX = wb.scaleY = s;
          wb.rotation = rot;
          wb.alpha = front ? 0 : 1;
          // the still's cord hands over to the live one (and back) over the beat's first and last moments
          cs.alpha = 1 - smooth(0, 0.05, u) * smooth(1, 0.95, u);
          // the shadow runs round with it on the tarmac
          const sp = CAM.proj(shadowAt(c));
          ss.x = sp[0] - SHADOW_S[0];
          ss.y = sp[1] - SHADOW_S[1];
          ss.scaleX = ss.scaleY = 0.7 + 0.3 * s;
          // the pole sways with the cord's tug as the wheel whips past in front, and settles
          ps.rotation = -0.05 * spring(sat((u - 0.6) / 0.4), 3, 0.08);
          // the head rides round with it
          const h1 = CAM.proj(orbitAt(th - HEAD_K));
          hs.x = h1[0] - HEAD_S[0];
          hs.y = h1[1] - HEAD_S[1];
          hs.scaleX = hs.scaleY = s;
        },
        rest() {
          th = THETA0;
          speed = 0;
          front = false;
        },
        draw(ctx, u) {
          const c = orbitAt(th);
          const [x, y] = CAM.proj(c);
          const s = scaleAt(th);
          // the cord, carried round with it (behind the pole's strip while the wheel is on the far side)
          ctx.save();
          if (Math.sin(th) > 0) {
            ctx.beginPath();
            ctx.rect(0, 0, W, H);
            ctx.rect(POLE_SX - 7, PBOX.y, 14, PBOX.h);
            ctx.clip('evenodd');
          }
          ctx.globalAlpha = smooth(0, 0.05, u) * smooth(1, 0.95, u);
          cord(ctx, crotchAt(c), 0.9 + 0.1 * s);
          ctx.restore();
          // its comet: a bright fresh tail behind it, longer the faster it goes
          const whip = sat(speed / 12);
          comet(ctx, th - 0.5, 0.4 + 2.8 * whip, rise(u, 0.08) * rise(1 - u, 0.08) * smooth(0.1, 0.5, whip), 0.8 + 0.7 * whip);
          // a short smear of fading copies behind it at full speed (the wheel itself stays solid)
          if (whip > 0.3) {
            for (let g = 3; g >= 1; g--) {
              const tg = th - g * 0.1 * whip;
              const [gx, gy] = CAM.proj(orbitAt(tg));
              lay(ctx, gx, gy, scaleAt(tg), rot, (0.24 - g * 0.06) * (whip - 0.3) * 1.4);
            }
          }
          // on the near side it passes in front of the pole: laid down here, over everything
          if (front) lay(ctx, x, y, s, rot, 1);
          // its edge flaring as it sweeps the near side: the sun caught on the bevel, a big crisp star on the rim
          let dn = th + Math.PI / 2;
          dn -= Math.round(dn / (Math.PI * 2)) * Math.PI * 2;
          const flare = Math.exp(-(dn * dn) / 0.5) * smooth(0.2, 0.3, u) * smooth(0.95, 0.85, u);
          if (flare > 0.01) {
            const [ex, ey] = CAM.proj([c[0] + RIM_SUN[0], c[1] + RIM_SUN[1], c[2] + RIM_SUN[2]]);
            glowFast(ctx, ex, ey, 70 * s, '#ffc060', 0.55 * flare);
            star(ctx, ex, ey, (18 + 22 * flare) * s, flare);
          }
          // the cord snaps taut as it swings round behind: a spark at the wrap
          let df = th - Math.PI / 2;
          df -= Math.round(df / (Math.PI * 2)) * Math.PI * 2;
          const snap = Math.exp(-(df * df) / 0.25) * smooth(0.15, 0.25, u) * smooth(0.9, 0.8, u);
          if (snap > 0.01) star(ctx, WRAP_STAR[0] + 4, WRAP_STAR[1], 12 * snap + 4, snap);
          // a puff of dust off the court at the pole's foot as it tugs
          const dust = bump(sat((u - 0.58) / 0.38), 0.3);
          if (dust > 0.01) {
            for (let i = 0; i < 6; i++) {
              const a = (i / 6) * Math.PI + 0.3;
              const r = 10 + 26 * sat((u - 0.58) / 0.38);
              glowFast(ctx, POLE_SX + Math.cos(a) * r * 1.6, PBOX.y + PBOX.h - 8 - Math.sin(a) * r * 0.35, 12 + 6 * hash(i, 5), '#a08aa0', 0.35 * dust);
            }
          }
        },
      };
    },
  }),
);
