// Parmesan Snow's card (Common: a still; Tron's direction 2026-12-21: "have parmesan being grated with a fine grater
// producing a mound of parmesan dust"). So the picture is just that: on a dark slate board at night a flat fine grater
// leans across the frame, its tip on the slate, a big wedge of parmesan pressed on its face mid-stroke; under it a
// fluffy mound of fine grated parmesan has piled up like snow, a few flakes still falling. No foot.
//
// One named light: a pendant lamp off the frame's upper left, its shade throwing a hard-edged cone. The wedge is
// matte straw-gold cheese (form.ts: a pale crown through gold and ochre to a brown shade), its cut faces granular with
// white crystals and its curved back a hard golden-brown rind; the grater brushed steel, the lamp one hard band in it
// and its fine teeth in rows; the mound matte and feathery, pale cream on its crown to ochre in its shade. The cone
// lands as a hard pool on the slate and as one broad band up the deep teal tiles behind.
//
// Per pixel in one 3D scene, traced with march.ts and inked; the falling flakes drawn crisp after.

import { type CardSceneSpec } from '../../art/scene/card';
import { dither, formTone, rampOf } from '../../art/scene/form';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, camera, march, normalAt, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, smooth, vnoise } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#0a0a10';
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
const nrm = (v: V3): V3 => {
  const l = len3(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const crossV = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const reflect = (d: V3, n: V3): V3 => {
  const k = 2 * dot(d, n);
  return [d[0] - k * n[0], d[1] - k * n[1], d[2] - k * n[2]];
};

// ——— the camera (world units: z up, y away; the slate's top at z = 0) ———

const CAM = camera({ cx: 280, cy: 232, k: 740, pitch: (19 * Math.PI) / 180, dist: 7.4 });
const EYE = CAM.eye;

// ——— the lamp: a pendant off the upper left, a hard cone down onto the grater ———

const LAMP: V3 = [-3.0, -1.2, 5.0];
const LAMP_AIM = nrm([0.6 - LAMP[0], -0.1 - LAMP[1], 0.0 - LAMP[2]]);
const CONE_COS = Math.cos((28 * Math.PI) / 180);
const WARM: RGB = [1.0, 0.84, 0.6];
const inCone = (p: V3): number => {
  const l = nrm([p[0] - LAMP[0], p[1] - LAMP[1], p[2] - LAMP[2]]);
  return smooth(CONE_COS - 0.006, CONE_COS + 0.006, dot(l, LAMP_AIM));
};
function lampAt(p: V3): [V3, number] {
  const dx = LAMP[0] - p[0];
  const dy = LAMP[1] - p[1];
  const dz = LAMP[2] - p[2];
  const d2 = dx * dx + dy * dy + dz * dz;
  const d = Math.sqrt(d2);
  return [[dx / d, dy / d, dz / d], 36 / (6 + d2)];
}

// ——— the grater: a flat fine grater, its tip on the slate at the right, rising to its handle at the upper left ———

const T0: V3 = [1.55, -0.2, 0.03];
const PU = nrm([-0.86, 0.2, 0.5]);
/** Its face's normal, towards us and up; across it. */
const PN0: V3 = [0.2, -1, 0.5];
const PN = nrm([PN0[0] - PU[0] * dot(PN0, PU), PN0[1] - PU[1] * dot(PN0, PU), PN0[2] - PU[2] * dot(PN0, PU)]);
const PV = crossV(PN, PU);
const PL = 2.5;
const PW = 0.42;
const PT = 0.014;
const pl = { s: 0, t: 0, w: 0 };
function plateLocal(p: V3): void {
  const x = p[0] - T0[0];
  const y = p[1] - T0[1];
  const z = p[2] - T0[2];
  pl.s = x * PU[0] + y * PU[1] + z * PU[2];
  pl.t = x * PV[0] + y * PV[1] + z * PV[2];
  pl.w = x * PN[0] + y * PN[1] + z * PN[2];
}
function boxD(x: number, y: number, z: number, bx: number, by: number, bz: number, r: number): number {
  const qx = Math.abs(x) - bx + r;
  const qy = Math.abs(y) - by + r;
  const qz = Math.abs(z) - bz + r;
  return len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
}
function plateD(p: V3): number {
  plateLocal(p);
  // the plate and its rolled frame (a rim along both long edges and round its tip)
  const plate = boxD(pl.s - PL / 2, pl.t, pl.w, PL / 2, PW, PT, 0.008);
  const rim = Math.max(len2(Math.abs(pl.t) - PW, pl.w) - 0.035, Math.abs(pl.s - PL / 2) - PL / 2);
  return Math.min(plate, rim);
}
/** The handle: a black moulded grip on from the plate's top end. */
function handleD(p: V3): number {
  plateLocal(p);
  const s = pl.s - PL - 0.05;
  const w = 0.13 * (1 - 0.15 * smooth(0, 0.9, s));
  return boxD(s - 0.45, pl.t, pl.w + 0.02, 0.5, w, 0.06, 0.05);
}

// ——— the wedge: a big triangular wedge of parmesan lying on the grater's face, its point down the slope ———

/** Its point on the grater (along, across), the way its point faces (in the plate's plane: down the slope, a touch
 *  across), its radius to the rind, its half-angle, its thickness off the face. */
const WS = 1.05;
const WT = 0.02;
const WR = 1.05;
const WA = (24 * Math.PI) / 180;
const WH = 0.44;
const WDIR = -2.82;
const wq = { u: 0, v: 0, w: 0 };
function wedgeLocal(p: V3): void {
  plateLocal(p);
  // the point's frame: from the point, towards the rind (up the slope, turned by WDIR + π)
  const a = WDIR + Math.PI;
  const ds = pl.s - (WS - Math.cos(a) * WR * 0.0);
  const dt = pl.t - WT;
  // (the point sits WR down the slope from where the rind is)
  wq.u = ds * Math.cos(a) + dt * Math.sin(a);
  wq.v = -ds * Math.sin(a) + dt * Math.cos(a);
  wq.w = pl.w - PT;
}
function wedgeD(p: V3): number {
  wedgeLocal(p);
  // a pie slice (iq's sdPie), the rind arc at WR, extruded off the face
  const c0 = Math.sin(WA);
  const c1 = Math.cos(WA);
  const px = Math.abs(wq.v);
  const py = wq.u;
  const l = len2(px, py) - WR;
  const m = len2(px - c0 * clamp(px * c0 + py * c1, 0, WR), py - c1 * clamp(px * c0 + py * c1, 0, WR));
  const d2 = Math.max(l, m * Math.sign(c1 * px - c0 * py));
  // its upper face crumbled a little where it was broken off the wheel
  const ez = Math.abs(wq.w - WH / 2) - WH / 2;
  const e = 0.03;
  const dx = d2 + e;
  const dz = ez + e;
  let d = Math.min(Math.max(dx, dz), 0) + len2(Math.max(dx, 0), Math.max(dz, 0)) - e;
  d += 0.012 * (vnoise(wq.u * 9, wq.v * 9 + wq.w * 7) - 0.5);
  return d * 0.85;
}

// ——— the mound: fine grated parmesan piled under the grater ———

const MX = 0.85;
const MY = -0.32;
const MR = 1.0;
const MH = 0.62;
function moundTop(x: number, y: number): number {
  const r = len2(x - MX, (y - MY) * 1.1) / MR;
  if (r > 1.0) return -1;
  // a soft cone slumped at its foot, its surface feathery
  let z = MH * Math.max(0, 1 - r ** 1.5) ** 1.3;
  z += 0.035 * (fbm(x * 7, y * 7, 3) - 0.5) * smooth(0.95, 0.55, r);
  z += 0.03 * Math.exp(-(((x - MX - 0.42) ** 2 + (y - MY + 0.1) ** 2) / 0.06));
  // drifts: a few soft ridges running down its flanks, like a snow heap's
  const th = Math.atan2(y - MY, x - MX);
  z += 0.022 * (0.5 + 0.5 * Math.sin(th * 5 + r * 3)) * smooth(0.15, 0.45, r) * smooth(1.0, 0.7, r);
  return z;
}
function moundD(p: V3): number {
  const top = moundTop(p[0], p[1]);
  if (top < 0) return Math.max(len2(p[0] - MX, (p[1] - MY) * 1.1) - MR, -p[2]) + 0.01;
  return Math.max((p[2] - top) * 0.55, -p[2]);
}

// ——— shading ———

/** Parmesan: a pale straw crown, gold, ochre, a brown shade, a deep umber. */
const CHEESE = rampOf([
  [0, [34, 18, 10]],
  [0.16, [96, 56, 20]],
  [0.34, [170, 116, 44]],
  [0.52, [232, 168, 72]],
  [0.72, [268, 214, 120]],
  [0.88, [298, 258, 176]],
  [1, [360, 340, 270]],
]);
const CHEESE_FORM = { at: 0.08, edge: 0.07, shadeTop: 0.26, drop: 0.16, crown: 1.0, ease: 1.0, bounce: 0.3 };
/** The rind: a deep golden brown, hard, its lit side amber. */
const RIND = rampOf([
  [0, [24, 12, 6]],
  [0.3, [86, 44, 14]],
  [0.6, [170, 98, 30]],
  [0.85, [226, 150, 60]],
  [1, [300, 230, 140]],
]);
/** The snow: the grated cheese's mound, paler than the wedge, its shade turning to ochre and a plum-brown. */
const SNOW = rampOf([
  [0, [30, 30, 40]],
  [0.2, [66, 70, 98]],
  [0.42, [138, 136, 156]],
  [0.66, [240, 218, 166]],
  [0.86, [310, 298, 248]],
  [1, [390, 380, 340]],
]);
const SNOW_FORM = { at: 0.04, edge: 0.35, shadeTop: 0.32, drop: 0.12, crown: 0.84, ease: 1.1, bounce: 0.25 };

function propsD(p: V3): number {
  const db = len3(p[0] - BC[0], p[1] - BC[1], p[2] - BC[2]);
  return db > BR + 0.3 ? db - BR : Math.min(plateD(p), handleD(p), wedgeD(p));
}
function sceneD(p: V3): number {
  let d = propsD(p);
  const dm = len3(p[0] - MX, p[1] - MY, p[2] - 0.2);
  d = Math.min(d, dm > 1.4 ? dm - 1.25 : moundD(p));
  return d;
}
/** A soft shadow towards the lamp: 1 lit … 0 shaded. */
function shadowAt(p: V3, l: V3, sd: (q: V3) => number = sceneD): number {
  let t = 0.03;
  let s = 1;
  for (let i = 0; i < 56; i++) {
    const q: V3 = [p[0] + l[0] * t, p[1] + l[1] * t, p[2] + l[2] * t];
    if (q[2] > 2.4) break;
    const h = sd(q);
    if (h < 0.002) return 0;
    s = Math.min(s, (26 * h) / t);
    t += clamp(h * 0.9, 0.01, 0.3);
    if (t > 8) break;
  }
  return smooth(0, 1, s);
}
/** The lamp at p: towards it, and how lit (its cone, the shadows). `own` leaves the mound out of its own shadow
 *  ray: its feathery heightfield would shadow itself in contour lines, and its form tone already turns it away. */
function lightAt(p: V3, own = false): [V3, number] {
  const [l] = lampAt(p);
  const inC = inCone(p);
  return [l, inC > 0 ? inC * shadowAt(p, l, own ? propsD : sceneD) : 0];
}
function litTone(n: V3, l: V3, lit: number, nv: number, o: typeof CHEESE_FORM): number {
  const t = formTone(n, { ...o, key: l }, nv);
  const s = formTone(n, { ...o, key: [-l[0], -l[1], -l[2]] as V3, at: 2, crown: 3 }, nv);
  return s + (t - s) * lit;
}

function shadeWedge(p: V3, n: V3, d: V3): [number, RGB] {
  const nv = Math.max(0, -dot(d, n));
  const [l, lit] = lightAt(p);
  wedgeLocal(p);
  const r = len2(wq.u, wq.v);
  const rind = r > WR - 0.12;
  let t = litTone(n, l, lit, nv, CHEESE_FORM);
  if (rind) {
    // the rind: hard, golden brown, a band of its pin-dot stamp, its lit edge a crisp amber
    t += 0.08 * (fbm(wq.v * 12, wq.w * 30, 2) - 0.5) + 0.06 * Math.sin(wq.w * 90 + fbm(wq.v * 6, wq.w * 4, 2) * 6);
    let c = RIND(clamp(t, 0, 1));
    const ang = Math.atan2(wq.v, wq.u);
    const dots = Math.sin(ang * 70) * Math.sin(wq.w * 70);
    c = mul3(c, 1 - 0.25 * smooth(0.6, 0.9, dots) * smooth(0.06, 0.12, wq.w) * smooth(WH - 0.06, WH - 0.12, wq.w));
    const dz = dither(p[0] * 90, p[2] * 90);
    return [1, [c[0] + dz, c[1] + dz, c[2] + dz]];
  }
  // the cut cheese: granular, a coarse crumb in the light, tiny white crystals, a few broken flakes on its edges
  const g = fbm(wq.u * 16, wq.v * 16 + wq.w * 12, 3);
  t += 0.1 * (g - 0.5);
  // its edges crumbled: a darker broken lip round the top face
  const topF = smooth(WH - 0.04, WH - 0.01, wq.w);
  const edgeN = Math.min(WR - 0.12 - r, Math.abs(Math.atan2(Math.abs(wq.v), wq.u) - WA) * r);
  t -= 0.12 * smooth(0.05, 0.0, edgeN) * topF;
  t -= 0.12 * smooth(0.5, 0.0, r) - 0.08 * smooth(0.55, 0.85, r / WR) * topF * lit;
  let c = CHEESE(clamp(t, 0, 1));
  // the crystals: small white grains, catching the lamp
  const cx = Math.floor(wq.u * 22);
  const cy = Math.floor((wq.v + wq.w) * 22);
  if (hash(cx + 3, cy + 11) > 0.9) {
    const ox = 0.3 + 0.4 * hash(cx, cy + 5);
    const oy = 0.3 + 0.4 * hash(cx + 6, cy);
    const dd = len2(wq.u * 22 - cx - ox, (wq.v + wq.w) * 22 - cy - oy);
    if (dd < 0.26) c = lerp3(c, [340, 330, 290], 0.6 * (0.35 + 0.65 * lit));
  }
  // a few dark pits where crumbs broke away
  c = mul3(c, 1 - 0.22 * smooth(0.66, 0.74, fbm(wq.u * 7 + 3, (wq.v - wq.w) * 7, 3)));
  c = add3(c, [20, 26, 40], (1 - clamp(t, 0, 1)) * 0.6);
  c = add3(c, [40, 40, 50], smooth(-0.1, -0.8, n[2]) * 0.5);
  const dz = dither(p[0] * 90, p[2] * 90 + p[1] * 40);
  return [0, [c[0] + dz, c[1] + dz, c[2] + dz]];
}

function shadePlate(p: V3, n: V3, d: V3): RGB {
  const nv = Math.max(0, -dot(d, n));
  const [l, lit] = lightAt(p);
  plateLocal(p);
  const onFace = Math.abs(pl.t) < PW - 0.04 && pl.w > 0;
  // brushed steel: dark, cool, its brushing along it; the lamp one hard warm band across it, the room cool in it
  const rv = reflect(d, n);
  const g = dot(rv, l);
  const br = 0.85 + 0.3 * fbm(pl.s * 3, pl.t * 80, 2);
  let c: RGB = mul3([60, 66, 78], br);
  // the room mirrored: the teal tiles behind dim in its upper half, the slate dark below
  c = add3(c, [20, 46, 50], smooth(-0.2, 0.4, rv[2]) * 0.8);
  // the lamp's band: long along the brushing, hard-edged
  const band = smooth(0.93, 0.955, g);
  c = add3(c, mul3([255, 220, 160], 1.6 * br), band * lit);
  c = add3(c, [90, 70, 40], smooth(0.75, 0.93, g) * lit * 0.6);
  // its lit side where it faces the lamp
  c = add3(c, [70, 64, 56], Math.max(0, dot(n, l)) * lit * 0.6);
  if (onFace) {
    // the fine teeth: rows of small raised burrs over etched holes; each hole dark, its burr lit on the lamp side
    const HS = 0.13;
    const row = Math.floor(pl.s / HS);
    const fs = pl.s / HS - row;
    const ft = pl.t / HS + (row & 1) * 0.5;
    const ct = ft - Math.floor(ft);
    const hx = (ct - 0.5) * 1.1;
    const hy = (fs - 0.5) * 2.6;
    const hd = len2(hx, hy);
    if (hd < 0.42 && hy > -0.1) c = mul3(c, 0.2);
    else if (hd < 0.6 && hy < 0) c = add3(c, [190, 170, 130], (0.5 + 0.8 * band + 0.5 * lit) * smooth(0.6, 0.45, hd));
    // cheese dust caught in the teeth near the wedge
    const near = smooth(0.9, 0.2, Math.abs(pl.s - WS + 0.5)) * smooth(0.5, 0.2, Math.abs(pl.t));
    if (hash(Math.floor(pl.s * 40), Math.floor(pl.t * 40)) > 0.5) c = lerp3(c, mul3([270, 240, 170], 0.5 + 0.7 * lit), near * 0.9);
    // the wedge's contact: a dark seam round it on the steel
    if (Math.abs(pl.s - WS - 0.5) < 0.75) {
      const wd = wedgeD(p);
      plateLocal(p);
      c = mul3(c, 0.35 + 0.65 * smooth(0.0, 0.05, wd));
    }
  } else {
    // the rolled rim: polished, a crisp lit edge
    c = add3(c, [230, 210, 170], smooth(0.2, 0.7, dot(n, l)) * (0.3 + 0.7 * lit));
    c = add3(c, [255, 240, 210], smooth(0.97, 0.99, g) * lit);
  }
  c = add3(c, [30, 18, 10], (1 - nv) * 0.3);
  return c;
}
function shadeHandle(p: V3, n: V3, d: V3): RGB {
  const [l, lit] = lightAt(p);
  const t = Math.max(0, dot(n, l));
  let c: RGB = lerp3([12, 12, 16], [52, 50, 56], t * (0.3 + 0.7 * lit));
  const g = dot(reflect(d, n), l);
  c = add3(c, [300, 270, 220], smooth(0.95, 0.975, g) * lit);
  c = add3(c, [40, 60, 64], smooth(0.5, 0.1, Math.max(0, -dot(d, n))) * 0.6);
  return c;
}

function shadeMound(p: V3, n0: V3, d: V3): RGB {
  // its feathery surface: the normal ruffled by the shreds
  const f1 = fbm(p[0] * 26, p[1] * 26 + p[2] * 20, 2);
  const f2 = fbm(p[0] * 26 + 9, p[1] * 26 - p[2] * 20, 2);
  const n = nrm([n0[0] + (f1 - 0.5) * 0.5, n0[1] + (f2 - 0.5) * 0.5, n0[2]]);
  const nv = Math.max(0, -dot(d, n));
  const [l, lit] = lightAt(p, true);
  let t = litTone(n, l, lit, nv, SNOW_FORM);
  // the shreds: short curls whose undersides fall in shade (a fine crisp texture of light and dark)
  const sh = vnoise(p[0] * 90 + p[2] * 40, p[1] * 90);
  t -= 0.09 * smooth(0.62, 0.8, sh);
  t += 0.06 * smooth(0.3, 0.1, sh) * lit;
  // the dust's grain: each fine shred its own value, a few catching the lamp
  const gi = Math.floor(p[0] * 70 + p[2] * 30);
  const gj = Math.floor(p[1] * 70 - p[2] * 30);
  t += 0.1 * (hash(gi, gj) - 0.5);
  if (hash(gi + 5, gj + 9) > 0.93) t += 0.12 * lit;
  let c = SNOW(clamp(t, 0, 1));
  c = add3(c, [6, 16, 40], (1 - clamp(t, 0, 1)) * 0.9);
  // its lamp side's rim: a warm crisp edge where the drift turns from the lamp to us
  c = add3(c, [120, 90, 50], smooth(0.35, 0.1, nv) * smooth(0.2, 0.6, dot(n, l)) * lit);
  const dz = dither(p[0] * 90, p[2] * 90 + p[1] * 40);
  return [c[0] + dz, c[1] + dz, c[2] + dz];
}

// ——— the slate and the wall ———

const WALL_Y = 3.2;
/** Dark slate: riven in broad, slightly stepped layers; the cone a hard pool on it, the shadows thrown right. */
function shadeSlate(p: V3): RGB {
  const rv = fbm(p[0] * 0.7, p[1] * 1.1, 3);
  const layer = Math.floor(rv * 5);
  const fl = rv * 5 - layer;
  let alb: RGB = mul3([34, 40, 52], 0.8 + 0.12 * layer * 0.5 + 0.2 * fbm(p[0] * 6, p[1] * 6, 2));
  // the layers' stepped edges: a lit lip and a dark step
  alb = mul3(alb, 0.92 + 0.12 * fl);
  const [l, fall] = lampAt(p);
  const inC = inCone(p);
  const sh = inC > 0 ? shadowAt(p, l) : 1;
  const kk = inC * sh * Math.max(0, l[2]) * Math.min(0.6, fall);
  let c: RGB = [alb[0] * (0.16 + 4.0 * kk * WARM[0]), alb[1] * (0.16 + 4.0 * kk * WARM[1]), alb[2] * (0.2 + 4.0 * kk * WARM[2])];
  // the slate's sheen: the lamp a soft warm glow in its far half
  c = add3(c, [70, 50, 30], inC * sh * smooth(-0.6, 0.8, p[1]) * smooth(2.4, 1.0, p[1]) * 0.5);
  // grated cheese spilled round the mound's foot: a few pale specks
  const r = len2(p[0] - MX, (p[1] - MY) * 1.1) / MR;
  if (r < 1.7 && hash(Math.floor(p[0] * 30), Math.floor(p[1] * 30)) > 0.97 - 0.2 * smooth(1.35, 1.02, r)) {
    c = lerp3(c, mul3([250, 226, 160], 0.2 + 0.9 * kk * 1.6 + 0.15), 0.85);
  }
  // the mound's contact: a dark seam round its foot
  c = mul3(c, 0.45 + 0.55 * smooth(0.98, 1.06, r));
  // the room's fill in the dark: the slate's layers still readable
  c = add3(c, [alb[0] * 0.45 + 8, alb[1] * 0.5 + 10, alb[2] * 0.58 + 14], 1 - inC * 0.6);
  return c;
}
/** The wall: deep teal glazed tiles, each pillowed so the lamp lands tile by tile in one broad band. */
function shadeWall(p: V3): RGB {
  const x = p[0];
  const z = p[2];
  const TW = 0.9;
  const TH = 0.45;
  const row = Math.floor(z / TH);
  const fx = x / TW + (row & 1) * 0.5;
  const col = Math.floor(fx);
  const u = fx - col;
  const v = z / TH - row;
  let alb: RGB = mul3([20, 62, 70], 0.85 + 0.2 * hash(col, row + 3));
  const grout = Math.min(u * TW, (1 - u) * TW, v * TH, (1 - v) * TH);
  const [, fall] = lampAt(p);
  const bandAt = (xx: number): number => {
    const top = 2.1 - 0.2 * (xx + 2.6) + 0.03 * (xx + 2.6) * (xx + 2.6);
    return smooth(top + 0.05, top - 0.05, z) * smooth(-4.8, -3.0, xx) * smooth(4.6, 2.6, xx);
  };
  const lm = 0.55 * bandAt(x) + 0.45 * bandAt((col + 0.5 - (row & 1) * 0.5) * TW);
  const kl = lm * Math.min(1, fall * 1.5) * 2.4 * (0.7 + 0.3 * smooth(2.2, 0.2, z));
  let c: RGB = [alb[0] * (0.14 + kl * WARM[0]), alb[1] * (0.14 + kl * WARM[1]), alb[2] * (0.16 + kl * WARM[2])];
  // each tile pillowed: its upper-left lip catches the lamp, its lower-right falls off; the glaze a crisp glint
  const lip = smooth(0.08, 0.02, u) + smooth(0.92, 0.98, v);
  c = add3(c, [120, 140, 130], clamp(lip, 0, 1) * (0.15 + kl * 0.6));
  c = mul3(c, 1 - 0.3 * smooth(0.85, 1.0, u) - 0.25 * smooth(0.15, 0.0, v));
  // the cone's spill falling off to the right
  c = mul3(c, 0.6 + 0.4 * smooth(3.4, 0.4, x));
  // the grout: pale, sunk
  if (grout < 0.022) c = mul3(lerp3(c, [90, 88, 80], 0.5), 0.4 + 0.6 * kl);
  c = add3(c, [alb[0] * 0.2, alb[1] * 0.22, alb[2] * 0.24], 1);
  return c;
}

// ——— tracing ———

const ID_SLATE = 1;
const ID_WALL = 2;
const ID_PLATE = 10;
const ID_HANDLE = 11;
const ID_CHEESE = 12;
const ID_RIND = 13;
const ID_MOUND = 14;

/** A bound round the grater, its handle and the wedge. */
const BC: V3 = [T0[0] + PU[0] * 1.7, T0[1] + PU[1] * 1.7, T0[2] + PU[2] * 1.7];
const BR = 2.0;

function sample(x: number, y: number): Sample | null {
  const d = CAM.ray(x, y);
  const tdz = d[2] < 0 ? -EYE[2] / d[2] : Infinity;
  const tw = (WALL_Y - EYE[1]) / d[1];
  const tEnd = Math.min(tdz, tw);
  const t = march(sceneD, EYE, d, 4, tEnd, 0.0007, 240);
  if (t > 0) {
    const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
    const n = normalAt(sceneD, p, 0.0012);
    const parts: [number, number][] = [
      [plateD(p), ID_PLATE],
      [handleD(p), ID_HANDLE],
      [wedgeD(p), ID_CHEESE],
      [moundD(p), ID_MOUND],
    ];
    let id = ID_PLATE;
    let m = 9;
    for (const [dd, i] of parts) {
      if (dd < m) {
        m = dd;
        id = i;
      }
    }
    if (id === ID_CHEESE) {
      const [r, c] = shadeWedge(p, n, d);
      return { id: r ? ID_RIND : ID_CHEESE, c };
    }
    if (id === ID_MOUND) return { id, c: shadeMound(p, n, d) };
    if (id === ID_HANDLE) return { id, c: shadeHandle(p, n, d) };
    return { id, c: shadePlate(p, n, d) };
  }
  if (tdz < tw) return { id: ID_SLATE, c: shadeSlate([EYE[0] + d[0] * tdz, EYE[1] + d[1] * tdz, 0]) };
  return { id: ID_WALL, c: shadeWall([EYE[0] + d[0] * tw, WALL_Y, EYE[2] + d[2] * tw]) };
}
function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (hi < ID_PLATE) return 1.2;
  if (lo < ID_PLATE) return hi === ID_MOUND ? 2.2 : 3;
  if (lo === ID_CHEESE && hi === ID_RIND) return 1.6;
  return 2.6;
}

/** The falling snow: crisp pale flakes from under the grater down to the mound, each a tiny lit shard with a dark
 *  edge (never a haze). */
function flakes(ctx: Ctx): void {
  ctx.save();
  for (let i = 0; i < 34; i++) {
    const s = 0.7 + 0.8 * hash(i, 5);
    const across = (hash(i, 6) - 0.5) * 0.6;
    const top = 0.05 + 0.3 * hash(i, 7);
    // from the teeth under the wedge, just off the plate's face, straight down onto the heap
    const off = 0.04 + 0.14 * hash(i, 12);
    const px = T0[0] + PU[0] * s + PV[0] * across + PN[0] * off;
    const py = T0[1] + PU[1] * s + PV[1] * across + PN[1] * off;
    const pz0 = T0[2] + PU[2] * s + PN[2] * off;
    const mz = Math.max(0, moundTop(px, py));
    const pz = mz + (pz0 - mz) * (0.15 + 0.7 * hash(i, 8)) - top * 0.1;
    if (pz < mz + 0.04) continue;
    const [x, y] = CAM.proj([px, py, pz]);
    const r = 1.8 + 1.8 * hash(i, 9);
    const a = hash(i, 10) * Math.PI;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillStyle = '#3a2a1c';
    ctx.beginPath();
    ctx.ellipse(0, 0, r + 0.7, r * 0.55 + 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hash(i, 11) > 0.4 ? '#fff4d8' : '#f0d898';
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

// (the grade and vignette centre on where the lamp's light lands, the wedge and the mound)
const L = keyLight({
  x: 250,
  y: 140,
  col: '#ffc878',
  reach: 520,
  dark: '#081014',
  fill: '#1a3038',
  hot: '#fff2dc',
  rimCol: '#ffd89a',
});

export const PARMSNOW_CARD: CardSceneSpec = {
  id: 'parmsnow',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 160, r: 128 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'scene',
      draw: (ctx) => {
        traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 3, sample, inkW, hex(INK), 50);
        flakes(ctx);
        L.surround(ctx, 0.05);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.06, sat: 0.06 }),
  shade: L.shade({ w: W, h: H }, 0.2, 0.55),
};

registerCardScene(PARMSNOW_CARD);
