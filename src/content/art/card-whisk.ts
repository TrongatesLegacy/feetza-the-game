// Double Yolk's card (Common: a still; the topping was Whisk It until Tron's direction, 2026-12-21: "maybe come up with
// a new name and do some art based on that"; its id stays `whisk`). The topping gives a chance to smack twice, so the
// picture is one egg with two yolks: at a farmhouse breakfast table in the lamplight, a big brown egg sits in a cobalt
// egg cup, its top cracked off in a jagged crown, and inside it two glossy yolks sit side by side in the white; the cap
// it lost lies tipped on the board beside it, a few crumbs of shell round it. No foot.
//
// One named light: a lamp off the frame's upper left, warm. The yolks are the brightest read (form.ts: a white-gold
// crown, saturated orange-gold, a red-amber shade, one crisp terminator, the lamp a hard glint in each); the white a
// glossy cream with a lilac shade; the shell brown, speckled, matte, its broken edge a bright thin lip; the cup's glaze
// a deep cobalt taking the lamp as one hard band and the egg's warm bounce; the lamp's pool on a walnut board, the
// cup's shadow thrown right; a plaster wall behind lit where the lamp falls.
//
// Per pixel in one 3D scene, traced with march.ts and inked.

import { type CardSceneSpec } from '../../art/scene/card';
import { dither, formTone, rampOf, sheen } from '../../art/scene/form';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, camera, march, normalAt, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, smooth } from '../../art/scene/pixels';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#0d0807';
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
const nrm = (v: V3): V3 => {
  const l = len3(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const reflect = (d: V3, n: V3): V3 => {
  const k = 2 * dot(d, n);
  return [d[0] - k * n[0], d[1] - k * n[1], d[2] - k * n[2]];
};
const smin = (a: number, b: number, k: number): number => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return b + (a - b) * h - k * h * (1 - h);
};

// ——— the camera: a little above the table, looking down into the egg (world units: z up, y away) ———

const CAM = camera({ cx: 270, cy: 290, k: 1150, pitch: (34 * Math.PI) / 180, dist: 7.2 });
const EYE = CAM.eye;

// ——— the lamp: off the upper left, in front ———

const LAMP: V3 = [-3.0, -2.2, 4.4];
const WARM: RGB = [1.0, 0.84, 0.6];
function lampAt(p: V3): [V3, number] {
  const dx = LAMP[0] - p[0];
  const dy = LAMP[1] - p[1];
  const dz = LAMP[2] - p[2];
  const d2 = dx * dx + dy * dy + dz * dz;
  const d = Math.sqrt(d2);
  return [[dx / d, dy / d, dz / d], 40 / (8 + d2)];
}

// ——— the egg in its cup ———

const EX = -0.05;
const EY = 0.3;
/** The egg's middle height and half height; its widest radius. */
const EZ = 1.02;
const EH = 0.5;
const ER = 0.4;
const SHELL = 0.022;
/** The egg's radius at height z (an egg: fuller below its middle). */
function eggR(z: number): number {
  const zz = clamp((z - EZ) / EH, -1, 1);
  return ER * Math.sqrt(1 - zz * zz) * (1 - 0.12 * zz);
}
/** The egg's distance (as an ellipsoid with an egg's taper), in the egg's frame (q radial, z). */
function eggD(q: number, z: number, grow = 0): number {
  const zz = (z - EZ) / (EH + grow);
  const rr = (ER + grow) * (1 - 0.12 * clamp(zz, -1, 1));
  return (len2(q / rr, zz) - 1) * Math.min(rr, EH + grow) * 0.92;
}
/** The crack round its top: a jagged crown. */
const CUT = 1.13;
function cutAt(th: number): number {
  const s = (th * 9) / (Math.PI * 2) + 0.3;
  const tri = Math.abs(s - Math.floor(s) - 0.5) * 2;
  // (tipped down at the front, towards us, so more of the inside shows)
  return CUT + 0.05 * Math.sin(th) + 0.055 * (tri - 0.5) + 0.018 * Math.sin(th * 23 + 1) + 0.012 * Math.sin(th * 41);
}
function shellD(p: V3): number {
  const x = p[0] - EX;
  const y = p[1] - EY;
  const q = len2(x, y);
  const e = eggD(q, p[2]);
  const sh = Math.abs(e + SHELL / 2) - SHELL / 2;
  return Math.max(sh, p[2] - cutAt(Math.atan2(y, x)));
}
/** The white: filling the shell to just under the crack, a little domed. */
const WZ = CUT - 0.075;
function whiteD(p: V3): number {
  const x = p[0] - EX;
  const y = p[1] - EY;
  const q = len2(x, y);
  const top = WZ + 0.03 * (1 - (q / 0.34) ** 2);
  return Math.max(eggD(q, p[2], -SHELL * 0.9), p[2] - top);
}
/** The two yolks, side by side, one a touch bigger and higher. */
const YOLKS: [V3, number][] = [
  [[EX - 0.115, EY - 0.05, WZ + 0.045], 0.158],
  [[EX + 0.135, EY + 0.06, WZ + 0.05], 0.138],
];
function yolkD(p: V3): number {
  let d = 9;
  for (const [c, r] of YOLKS) {
    // a little squashed: a yolk sitting in its white
    d = Math.min(d, (len3(p[0] - c[0], p[1] - c[1], (p[2] - c[2]) * 1.5) - r) * 0.66);
  }
  return d;
}
/** The cobalt egg cup: a foot, a waisted stem, a round bowl hollowed to hold the egg. */
function cupD(p: V3): number {
  const q = len2(p[0] - EX, p[1] - EY);
  const z = p[2];
  const foot = len2(Math.max(q - 0.34, 0), Math.max(Math.abs(z - 0.04) - 0.04, 0)) - 0.02;
  const stem = Math.max(q - (0.11 + 0.06 * smooth(0.22, 0.08, z) + 0.05 * smooth(0.3, 0.44, z)), z - 0.5, -z);
  const outer = (len2(q / 0.42, (z - 0.66) / 0.3) - 1) * 0.3;
  const bowl = Math.max(outer, z - 0.88, -(len2(q / 0.385, (z - 0.68) / 0.29) - 1) * 0.29);
  return Math.min(smin(foot, stem, 0.06), smin(stem, bowl, 0.05));
}

// ——— the cap it lost: the top of the egg, tipped on its side on the board, its inside towards us ———

const CAPP: V3 = [0.86, 0.45, 0.0];
const CA = (-112 * Math.PI) / 180;
const CB = (-34 * Math.PI) / 180;
/** p into the cap's frame (where it sat on the egg). */
function capLocal(p: V3): V3 {
  // spin about z, then tip about x (the cap rolls onto its side)
  const x = p[0] - CAPP[0];
  const y = p[1] - CAPP[1];
  const z = p[2] - CAPP[2];
  const cb = Math.cos(CB);
  const sb = Math.sin(CB);
  const x1 = x * cb - y * sb;
  const y1 = x * sb + y * cb;
  const ca = Math.cos(CA);
  const sa = Math.sin(CA);
  const y2 = y1 * ca - z * sa;
  const z2 = y1 * sa + z * ca;
  return [x1, y2, z2];
}
/** The cap's crack sits where the egg's was (its middle at the egg's top part). */
const CAP_C = CUT + 0.1;
function capD(p: V3): number {
  const [x, y, z] = capLocal(p);
  const zz = z + CAP_C;
  const q = len2(x, y);
  const e = eggD(q, zz);
  const sh = Math.abs(e + SHELL / 2) - SHELL / 2;
  return Math.max(sh, cutAt(Math.atan2(y, x) + 1.7) - zz) * 0.95;
}

const OC: V3 = [EX, EY, 0.75];
function eggCupD(p: V3): number {
  const dc = len3(p[0] - OC[0], p[1] - OC[1], p[2] - OC[2]);
  if (dc > 1.0) return dc - 0.9;
  return Math.min(shellD(p), whiteD(p), yolkD(p), cupD(p));
}
function sceneD(p: V3): number {
  const dk = len3(p[0] - CAPP[0], p[1] - CAPP[1], p[2] - 0.2);
  return Math.min(eggCupD(p), dk > 0.6 ? dk - 0.5 : capD(p));
}

// ——— shading ———

/** Whether the ray from p along l passes within r of c (a cheap test before the march). */
function nearRay(p: V3, l: V3, c: V3, r: number): boolean {
  const ox = c[0] - p[0];
  const oy = c[1] - p[1];
  const oz = c[2] - p[2];
  const t = ox * l[0] + oy * l[1] + oz * l[2];
  if (t < -r) return false;
  return ox * ox + oy * oy + oz * oz - t * t < r * r;
}
function shadowAt(p: V3, l: V3): number {
  if (!nearRay(p, l, OC, 0.95) && !nearRay(p, l, [CAPP[0], CAPP[1], 0.2], 0.5)) return 1;
  let t = 0.02;
  let s = 1;
  for (let i = 0; i < 64; i++) {
    const q: V3 = [p[0] + l[0] * t, p[1] + l[1] * t, p[2] + l[2] * t];
    if (q[2] > 1.6) break;
    const h = sceneD(q);
    if (h < 0.0015) return 0;
    s = Math.min(s, (36 * h) / t);
    t += clamp(h * 0.9, 0.008, 0.25);
    if (t > 6) break;
  }
  return smooth(0, 1, s);
}
function toneOf(n: V3, l: V3, lit: number, nv: number, o: { at: number; edge: number; shadeTop: number; drop: number; crown: number; ease: number; bounce: number }): number {
  const t = formTone(n, { ...o, key: l }, nv);
  const sT = formTone(n, { ...o, key: [-l[0], -l[1], -l[2]] as V3, at: 2, crown: 3 }, nv);
  return sT + (t - sT) * lit;
}
const FORM = { at: 0.12, edge: 0.06, shadeTop: 0.24, drop: 0.2, crown: 0.82, ease: 1.15, bounce: 0.35 };

/** Yolk: a white-gold crown, saturated orange-gold, a red-amber shade side. */
const YOLK = rampOf([
  [0, [60, 10, 8]],
  [0.2, [130, 30, 10]],
  [0.4, [210, 80, 12]],
  [0.6, [262, 150, 28]],
  [0.8, [300, 206, 64]],
  [1, [440, 380, 210]],
]);
function shadeYolk(p: V3, n: V3, d: V3): RGB {
  const nv = Math.max(0, -dot(d, n));
  const [l] = lampAt(p);
  const lit = shadowAt(p, l);
  const t = toneOf(n, l, lit, nv, { ...FORM, at: 0.22, edge: 0.07, shadeTop: 0.3, crown: 0.86, ease: 1.0 });
  let c = YOLK(t);
  // the membrane's faint sheen and the lamp as one hard glint, the bloom in its own gold
  const rv = reflect(d, n);
  const [core, bloom] = sheen(rv, l, { core: 0.1, bloom: 0.5 });
  c = add3(c, [720, 660, 520], core * lit);
  c = add3(c, [180, 110, 30], bloom * lit);
  // a rust ring round its lower edge, where it turns down into the white
  c = mul3(c, 1 - 0.35 * smooth(0.45, 0.15, nv) * smooth(0.2, -0.4, dot(n, l)));
  // the window behind the camera as a second, soft square glint
  const [c2] = sheen(rv, nrm([0.35, -0.9, 0.3]), { core: 0.12, bloom: 0.3 });
  c = add3(c, [200, 170, 120], c2 * 0.5);
  // where it meets the white: a warm contact shadow
  c = mul3(c, 0.6 + 0.4 * smooth(WZ + 0.01, WZ + 0.05, p[2]));
  const dz = dither(p[0] * 90, p[2] * 90);
  return [c[0] + dz, c[1] + dz, c[2] + dz];
}
/** The white: glossy cream, a lilac shade, the yolks' gold bounced into it round them. */
const WHITE = rampOf([
  [0, [40, 30, 50]],
  [0.3, [120, 104, 130]],
  [0.55, [200, 186, 176]],
  [0.8, [262, 246, 222]],
  [1, [360, 340, 300]],
]);
function shadeWhite(p: V3, n: V3, d: V3): RGB {
  const nv = Math.max(0, -dot(d, n));
  const [l] = lampAt(p);
  const lit = shadowAt(p, l);
  let c = WHITE(toneOf(n, l, lit, nv, FORM));
  // the yolks' warm bounce round their feet
  let near = 0;
  for (const [yc, r] of YOLKS) near = Math.max(near, smooth(r * 1.9, r * 0.95, len2(p[0] - yc[0], p[1] - yc[1])));
  c = add3(c, [70, 40, 0], near * 0.8);
  const rv = reflect(d, n);
  const [core, bloom] = sheen(rv, l, { core: 0.06, bloom: 0.3 });
  c = add3(c, [500, 470, 400], core * lit);
  c = add3(c, [60, 50, 40], bloom * lit);
  // down against the shell's inside: the shell's shade
  const q = len2(p[0] - EX, p[1] - EY);
  c = mul3(c, 0.7 + 0.3 * smooth(eggR(p[2]) - SHELL, eggR(p[2]) - 0.08, q));
  return c;
}
/** Shell: warm brown, speckled, matte; its inside a pale membrane; its broken edge a bright lip. */
const SHELLR = rampOf([
  [0, [20, 10, 10]],
  [0.2, [56, 26, 18]],
  [0.4, [116, 52, 26]],
  [0.6, [176, 96, 50]],
  [0.82, [226, 150, 94]],
  [1, [330, 260, 190]],
]);
const MEMB = rampOf([
  [0, [44, 34, 40]],
  [0.35, [120, 100, 96]],
  [0.65, [214, 196, 172]],
  [1, [320, 300, 260]],
]);
function shadeShell(p: V3, n: V3, d: V3, cap: boolean): RGB {
  const nv = Math.max(0, -dot(d, n));
  const [l] = lampAt(p);
  const lit = shadowAt(p, l);
  // in the egg's own frame: outside or inside, how near the broken edge
  let q: number;
  let z: number;
  let th: number;
  if (cap) {
    const [x, y, zz] = capLocal(p);
    q = len2(x, y);
    z = zz + CAP_C;
    th = Math.atan2(y, x) + 1.7;
  } else {
    q = len2(p[0] - EX, p[1] - EY);
    z = p[2];
    th = Math.atan2(p[1] - EY, p[0] - EX);
  }
  const outside = eggD(q, z) > -SHELL / 2;
  const edge = Math.abs(z - cutAt(th));
  // (the shell's terminator set further round, so its right third falls into shade)
  let t = toneOf(n, l, lit, nv, outside ? { ...FORM, at: 0.3, crown: 0.9, shadeTop: 0.2 } : FORM);
  // a cool brown band where it sits down in the cup
  if (!cap && outside) t *= 0.6 + 0.4 * smooth(0.85, 0.97, z);
  let c: RGB;
  if (outside) {
    c = SHELLR(t);
    // speckles: a few bold dark-brown flecks and a mottle
    const sp = smooth(0.74, 0.77, fbm(th * 7 + (cap ? 5 : 0), z * 19, 2));
    c = mul3(c, (1 - 0.35 * sp) * (0.92 + 0.12 * fbm(th * 4, z * 8, 2)));
    const [core, bloom] = sheen(reflect(d, n), l, { core: 0.12, bloom: 0.5 });
    c = add3(c, [120, 90, 60], core * lit * 0.6);
    c = add3(c, [40, 26, 14], bloom * lit);
  } else {
    c = MEMB(t);
    // the membrane's faint wrinkle
    c = mul3(c, 0.94 + 0.1 * fbm(th * 12, z * 30, 2));
  }
  // a hot rim down its lit upper-left edge, where it turns from us towards the lamp
  if (outside) c = add3(c, [300, 200, 120], smooth(0.4, 0.15, nv) * smooth(0.15, 0.6, dot(n, l)) * lit);
  // the broken edge: a bright thin lip of the shell's chalk where it snapped
  c = lerp3(c, [330, 300, 260], smooth(0.012, 0.002, edge) * (0.5 + 0.5 * lit));
  // the cobalt cup's cool bounce in its lower shade; the board's warm one
  const sh = 1 - smooth(-0.05, 0.3, dot(n, l));
  c = add3(c, [10, 18, 50], sh * smooth(0.0, -0.6, n[2]) * (cap ? 0 : 1));
  c = add3(c, [40, 20, 10], sh * smooth(0.1, -0.5, n[2]) * (cap ? 1 : 0.4));
  return c;
}
/** Cobalt glaze: near-black blue in the shade, a rich cobalt, a pale blue lit edge; the lamp one hard band. */
const COBALT = rampOf([
  [0, [4, 8, 30]],
  [0.25, [10, 22, 80]],
  [0.5, [22, 46, 150]],
  [0.75, [40, 84, 200]],
  [0.92, [90, 140, 250]],
  [1, [170, 210, 320]],
]);
function shadeCup(p: V3, n: V3, d: V3): RGB {
  const nv = Math.max(0, -dot(d, n));
  const [l] = lampAt(p);
  const lit = shadowAt(p, l);
  let c = COBALT(toneOf(n, l, lit, nv, { ...FORM, at: 0.1, crown: 1.0, ease: 0.9 }) * 0.94);
  // a white rim band round the bowl's lip and the foot's edge (the potter's line)
  const q = len2(p[0] - EX, p[1] - EY);
  const rim = Math.max(smooth(0.835, 0.85, p[2]), smooth(0.07, 0.065, p[2]) * smooth(0.3, 0.33, q));
  c = lerp3(c, mul3([236, 232, 220], 0.3 + 0.9 * toneOf(n, l, lit, nv, FORM)), rim);
  const rv = reflect(d, n);
  const [core, bloom] = sheen(rv, l, { core: 0.09, bloom: 0.35 });
  c = add3(c, [700, 700, 680], core * lit);
  c = add3(c, [60, 80, 140], bloom * lit);
  // the egg's warm bounce in the bowl's upper shade, the board's warm one under the bowl
  const sh = 1 - smooth(-0.05, 0.3, dot(n, l));
  c = add3(c, [60, 30, 10], sh * smooth(0.6, 0.84, p[2]) * 0.8);
  c = add3(c, [70, 36, 16], sh * smooth(0.0, -0.7, n[2]));
  // a hard rim down its far side, the lit wall behind grazing it
  c = add3(c, [120, 150, 220], smooth(0.3, 0.12, nv) * sh * 0.8);
  const dz = dither(p[0] * 90, p[2] * 90);
  return [c[0] + dz, c[1] + dz, c[2] + dz];
}

// ——— the board and the wall ———

const WALL_Y = 2.6;
/** Crumbs of shell on the board round the cap: (x, y, r). */
const CRUMBS: [number, number, number][] = [
  [0.45, -0.32, 0.035],
  [0.55, -0.42, 0.024],
  [1.18, -0.28, 0.03],
  [1.05, 0.25, 0.022],
  [0.35, -0.55, 0.02],
  [-0.62, -0.38, 0.026],
];
function shadeBoard(p: V3): RGB {
  const x = p[0];
  const y = p[1];
  // walnut planks running left to right, each its own tone, a dark seam
  const PW = 0.62;
  const k = Math.floor((y + 0.2) / PW);
  const fv = (y + 0.2) / PW - k;
  const gr = Math.sin(y * 34 + fbm(x * 0.8 + k * 3, y * 3, 3) * 5);
  let alb: RGB = mul3(lerp3([62, 34, 20], [100, 58, 32], 0.5 + 0.4 * gr), (0.82 + 0.3 * hash(k, 3)) * (0.88 + 0.24 * fbm(x * 2 + k, y * 6, 3)));
  alb = mul3(alb, 1 - 0.75 * smooth(0.04, 0.012, Math.min(fv, 1 - fv)));
  // the crumbs of shell
  let cr = 0;
  for (const [cx, cy, r] of CRUMBS) cr = Math.max(cr, smooth(r, r * 0.7, len2(x - cx, (y - cy) * 1.3)));
  alb = lerp3(alb, [214, 160, 112], cr);
  const n: V3 = [0, 0, 1];
  const [l, fall] = lampAt(p);
  const sh = shadowAt(p, l);
  const kk = sh * Math.max(0, dot(n, l)) * fall;
  // the lamp's pool: strongest round the cup, falling off to the frame's edges
  const pool = 0.35 + 0.65 * smooth(2.6, 0.4, len2(x + 0.2, y - 0.1));
  let c: RGB = [alb[0] * (0.2 + 3.4 * kk * pool * WARM[0]), alb[1] * (0.15 + 3.4 * kk * pool * WARM[1]), alb[2] * (0.14 + 3.4 * kk * pool * WARM[2])];
  // in the shadows the board keeps its grain in the room's warm bounce (never a black slab)
  c = add3(c, [alb[0] * 0.25 + 6, alb[1] * 0.16 + 3, alb[2] * 0.12 + 2], 1 - sh);
  // the board's oil: the lamp's sheen across it in front of the cup
  const d = nrm([x - EYE[0], y - EYE[1], -EYE[2]]);
  const [, bloom] = sheen(reflect(d, n), l, { core: 0.05, bloom: 0.25 });
  c = add3(c, [90, 56, 26], bloom * sh * (1 - cr));
  // the cup's cobalt reflected faintly round its foot
  const q = len2(x - EX, y - EY);
  c = add3(c, [6, 10, 36], smooth(0.6, 0.36, q));
  // contact darks under the cup's foot and the cap
  c = mul3(c, 0.4 + 0.6 * smooth(0.33, 0.42, q));
  const [cx2, cy2] = [CAPP[0], CAPP[1]];
  c = mul3(c, 0.55 + 0.45 * smooth(0.12, 0.32, len2(x - cx2, y - cy2)));
  return c;
}
/** The wall: cool blue-grey plaster above a rail, its trowel marks picked out, the lamp's glow falling from the upper
 *  left; below the rail tongue-and-groove boards painted a deep teal, each board's edge lit. */
function shadeWall(p: V3): RGB {
  const x = p[0];
  const z = p[2];
  const n: V3 = [0, -1, 0];
  const [l, fall] = lampAt(p);
  const sh = shadowAt(p, l);
  const glow = smooth(4.6, 0.4, len2(x + 1.2, (z - 1.4) * 1.2));
  const k = sh * Math.max(0, dot(n, l)) * fall * (0.35 + 0.65 * glow);
  let alb: RGB;
  const RAIL = 0.66;
  if (z > RAIL) {
    // lime plaster: a fine tooth, a few long trowel sweeps
    const m = fbm(x * 7, z * 9, 2);
    const sweep = smooth(0.55, 0.6, fbm(x * 1.2 + 4, z * 4, 2));
    alb = mul3([90, 100, 112], (0.9 + 0.16 * m) * (1 - 0.1 * sweep));
  } else {
    const bw = 0.24;
    const bi = Math.floor(x / bw);
    const fu = x / bw - bi;
    alb = mul3([26, 62, 70], (0.85 + 0.3 * hash(bi, 7)) * (0.92 + 0.14 * fbm(x * 9, z * 2, 2)));
    // the groove: dark; the board's lit edge on the lamp's side
    alb = mul3(alb, 1 - 0.7 * smooth(0.07, 0.02, fu));
    alb = add3(alb, [30, 40, 40], smooth(0.08, 0.12, fu) * smooth(0.2, 0.12, fu));
  }
  let c: RGB = [alb[0] * (0.16 + 2.6 * k * WARM[0]), alb[1] * (0.17 + 2.6 * k * WARM[1]), alb[2] * (0.2 + 2.6 * k * WARM[2])];
  // the rail: a moulding with a lit top edge and a dark shadow under it
  const rz = z - RAIL;
  c = mul3(c, 1 - 0.5 * smooth(0.0, -0.05, rz) * smooth(-0.12, -0.05, rz));
  c = add3(c, [120, 90, 56], smooth(0.03, 0.015, Math.abs(rz - 0.02)) * (0.3 + k * 2.4));
  return c;
}

// ——— tracing ———

const ID_BOARD = 1;
const ID_WALL = 2;
const ID_CUP = 10;
const ID_SHELL = 11;
const ID_WHITE = 12;
const ID_YOLK = 13;
const ID_CAP = 15;

function sample(x: number, y: number): Sample | null {
  const d = CAM.ray(x, y);
  const tb = d[2] < 0 ? -EYE[2] / d[2] : Infinity;
  const tw = (WALL_Y - EYE[1]) / d[1];
  const tEnd = Math.min(tb, tw);
  const t = march(sceneD, EYE, d, 4, tEnd, 0.0008, 180);
  if (t > 0) {
    const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
    const n = normalAt(sceneD, p, 0.001);
    const ds = [shellD(p), whiteD(p), yolkD(p), cupD(p), capD(p)];
    const m = Math.min(...ds);
    if (m === ds[2]) {
      // which yolk: each its own outline
      const i = len2(p[0] - YOLKS[0][0][0], p[1] - YOLKS[0][0][1]) < len2(p[0] - YOLKS[1][0][0], p[1] - YOLKS[1][0][1]) ? 0 : 1;
      return { id: ID_YOLK + i, c: shadeYolk(p, n, d) };
    }
    if (m === ds[1]) return { id: ID_WHITE, c: shadeWhite(p, n, d) };
    if (m === ds[3]) return { id: ID_CUP, c: shadeCup(p, n, d) };
    if (m === ds[4]) return { id: ID_CAP, c: shadeShell(p, n, d, true) };
    return { id: ID_SHELL, c: shadeShell(p, n, d, false) };
  }
  if (tb < tw) return { id: ID_BOARD, c: shadeBoard([EYE[0] + d[0] * tb, EYE[1] + d[1] * tb, 0]) };
  return { id: ID_WALL, c: shadeWall([EYE[0] + d[0] * tw, WALL_Y, EYE[2] + d[2] * tw]) };
}
function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (hi < ID_CUP) return 1.2;
  if (lo < ID_CUP) return 3;
  if (lo === ID_WHITE && hi >= ID_YOLK) return 2.2;
  return 2;
}

const [LX, LY] = CAM.proj([EX - 0.3, EY, 1.0]);
const L = keyLight({
  x: LX,
  y: LY,
  col: '#ffbe6a',
  reach: 520,
  dark: '#0e1214',
  fill: '#223a44',
  hot: '#fff2d8',
  rimCol: '#ffd8a0',
});

export const WHISK_CARD: CardSceneSpec = {
  id: 'whisk',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 150, r: 130 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'scene',
      draw: (ctx) => {
        traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 80);
        L.surround(ctx, 0.05);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.05, sat: 0.06 }),
  shade: L.shade({ w: W, h: H }, 0.2, 0.55),
};

registerCardScene(WHISK_CARD);
