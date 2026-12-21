// Napkin Snap's card (Common: a still; Common batch 58, retry gate 5's NS16, the dazed stein). The card stuns, so the
// picture is a stun: in a beer hall at night a salt-glazed stoneware beer stein, knocked tipsy by a napkin's snap, is
// rocked up onto the edge of its foot on a stained beech table, its pewter lid jolted open a crack, three chunky inked
// stun stars circling over it and one bold snap-jag at its side where the napkin hit. No napkin, no hand, no foot.
//
// One named light: a beer hall's pendant off the frame's upper left, its shade throwing a hard-edged cone. The stein
// is grey salt glaze (form.ts: a warm cream crown, a stony grey, a slate-blue shade, one crisp terminator down its
// right third), its turned ribs catching the lamp ring by ring, two bold cobalt bands and a big brushed cobalt flower
// between them, a fat handle and a pewter lid and thumb-lift that mirror the lamp as hard glints. The cone lands as a
// hard pool on the beech planks with the stein's shadow thrown right and a contact dark under the foot's rim, and as
// one band up deep Prussian-blue panelling, lit panel by panel, its bevels catching the lamp.
//
// Per pixel in one 3D scene, traced with march.ts and inked; the stars and the jag drawn over it.

import { type CardSceneSpec } from '../../art/scene/card';
import { dither, formTone, rampOf, sheen } from '../../art/scene/form';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, camera, march, normalAt, traceSolid } from '../../art/scene/march';
import { type Pt, type RGB, add3, fbm, hash, hex, lerp3, mul3, smooth } from '../../art/scene/pixels';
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
const reflect = (d: V3, n: V3): V3 => {
  const k = 2 * dot(d, n);
  return [d[0] - k * n[0], d[1] - k * n[1], d[2] - k * n[2]];
};
const smin = (a: number, b: number, k: number): number => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return b + (a - b) * h - k * h * (1 - h);
};

// ——— the camera (world units: z up, y away; the table's top at z = 0) ———

const CAM = camera({ cx: 292, cy: 264, k: 680, pitch: (10 * Math.PI) / 180, dist: 8 });
const EYE = CAM.eye;

// ——— the lamp: a beer hall's pendant off the upper left, its shade a hard cone pointing down and right ———

const LAMP: V3 = [-3.5, -0.4, 4.2];
const LAMP_AIM = nrm([0.3 - LAMP[0], 0.8 - LAMP[1], 0.2 - LAMP[2]]);
const CONE_COS = Math.cos((31 * Math.PI) / 180);
const WARM: RGB = [1.0, 0.82, 0.56];
/** How far into the lamp's cone p is: 0 outside, 1 inside, a hard edge (a touch soft: the shade's lip). */
const coneK = (p: V3): number => dot(nrm([p[0] - LAMP[0], p[1] - LAMP[1], p[2] - LAMP[2]]), LAMP_AIM);
const inCone = (p: V3): number => smooth(CONE_COS - 0.006, CONE_COS + 0.006, coneK(p));
/** The lamp's direction and falloff at p: [towards the light (unit), strength]. */
function lampAt(p: V3): [V3, number] {
  const dx = LAMP[0] - p[0];
  const dy = LAMP[1] - p[1];
  const dz = LAMP[2] - p[2];
  const d2 = dx * dx + dy * dy + dz * dz;
  const d = Math.sqrt(d2);
  return [[dx / d, dy / d, dz / d], 30 / (6 + d2)];
}

// ——— the stein: turned stoneware along a tilted axis, rocked onto the right edge of its foot ———

const FOOT_R = 0.7;
const TILT = (15 * Math.PI) / 180;
/** Where the foot's rim meets the table (the pivot) and the stein's axes: AX along it, SA across (to its right). */
const PIV: V3 = [0.62, 0.35, 0];
const AX: V3 = [Math.sin(TILT), 0, Math.cos(TILT)];
const SA: V3 = [Math.cos(TILT), 0, -Math.sin(TILT)];
const SO: V3 = [PIV[0] - SA[0] * FOOT_R, PIV[1], PIV[2] - SA[2] * FOOT_R];
const TOP = 1.62;
/** The body's radius at s along it: a stout barrel. */
const radAt = (s: number): number => 0.6 + 0.04 * Math.sin((Math.PI * clamp(s, 0, TOP)) / TOP);
/** The turned ribs: raised beads round the body (s), each a ring of light. */
const RIBS = [0.26, 0.44, 1.12, 1.3];
/** The cobalt bands (between the ribs). */
const BANDS: [number, number][] = [
  [0.27, 0.43],
  [1.13, 1.29],
];
// the lid: hinged over the handle (its left), jolted open a crack
const LID_A = (30 * Math.PI) / 180;
const HINGE: [number, number] = [-0.64, TOP + 0.02];
const sq = { a: 0, b: 0, s: 0, q: 0, la: 0, ls: 0 };
function steinLocal(p: V3): void {
  const x = p[0] - SO[0];
  const y = p[1] - SO[1];
  const z = p[2] - SO[2];
  sq.s = x * AX[0] + z * AX[2];
  sq.a = x * SA[0] + z * SA[2];
  sq.b = y;
  sq.q = len2(sq.a, sq.b);
  // the lid's frame: turned about the hinge (across the view), its free side lifted
  const ha = sq.a - HINGE[0];
  const hs = sq.s - HINGE[1];
  const c = Math.cos(LID_A);
  const s = Math.sin(LID_A);
  sq.la = ha * c + hs * s;
  sq.ls = -ha * s + hs * c;
}
function bodyD(): number {
  const { s, q } = sq;
  // the barrel: a rounded cylinder, open at the top, hollow inside
  const r = radAt(s);
  let d = Math.max(q - r, -s, s - TOP);
  // the foot: a broad turned disc
  const fx = q - FOOT_R + 0.04;
  const fy = Math.abs(s - 0.08) - 0.08 + 0.04;
  d = smin(d, len2(Math.max(fx, 0), Math.max(fy, 0)) + Math.min(Math.max(fx, fy), 0) - 0.04, 0.05);
  // a bead over the foot and the lip's bead
  d = Math.min(d, len2(q - 0.645, s - 0.19) - 0.035);
  d = Math.min(d, len2(q - 0.62, s - TOP) - 0.04);
  // the turned ribs, each a bead that catches the lamp
  for (const rs of RIBS) d = Math.min(d, len2(q - radAt(rs) - 0.005, s - rs) - 0.026);
  // hollow it
  d = Math.max(d, -Math.max(q - 0.55, 0.22 - s));
  return d;
}
function handleD(): number {
  const { s, a, b } = sq;
  // a fat D-shaped handle: half a torus off the left side, flattened a little front to back
  const hc = 0.86;
  const t = len2(len2(a + 0.48, (s - hc) * 1.05) - 0.5, b * 0.82) - 0.125;
  return Math.max(t, a + 0.5);
}
function lidD(): number {
  const { la, ls, b } = sq;
  // a pewter lid: a disc a little over the lip, domed, with a turned knop
  const lq = len2(la - 0.64, b);
  const disc = Math.max(lq - 0.69, Math.abs(ls - 0.04) - 0.05) - 0.014;
  const dome = Math.max(len3(la - 0.64, b, (ls + 0.3) * 1.0) - 0.5, 0.04 - ls);
  let d = smin(disc, dome, 0.04);
  d = smin(d, len3(la - 0.64, b, (ls - 0.25) * 0.8) - 0.08, 0.04);
  return d;
}
function thumbD(): number {
  const { la, ls, b } = sq;
  // the hinge's barrel (across the view) and the thumb-lift: a fat acorn standing up off it
  const barrel = Math.max(len2(la + 0.02, ls - 0.02) - 0.075, Math.abs(b) - 0.16);
  const acorn = len3((la + 0.1) * 1.05, b * 1.2, ls - 0.3) - 0.16;
  const neck = Math.max(len2(la + 0.06, b) - 0.07, Math.abs(ls - 0.14) - 0.12);
  return Math.min(barrel, smin(acorn, neck, 0.04));
}
function steinD(p: V3): number {
  steinLocal(p);
  return Math.min(smin(bodyD(), handleD(), 0.06), lidD(), thumbD());
}

// ——— shading ———

const GLAZE_FORM = { at: 0.3, edge: 0.05, shadeTop: 0.26, drop: 0.2, crown: 0.6, ease: 1.15, bounce: 0.35 };
/** Grey salt glaze: a warm cream crown, warm stone, a toasted umber at the terminator, a plum-slate and a deep
 *  blue-violet shade. */
const GREY = rampOf([
  [0, [14, 12, 40]],
  [0.14, [50, 26, 72]],
  [0.3, [136, 70, 36]],
  [0.48, [176, 116, 62]],
  [0.62, [236, 176, 104]],
  [0.8, [384, 324, 218]],
  [1, [510, 470, 370]],
]);
/** Cobalt under the glaze: near-black navy, deep cobalt, a bright ultramarine where lit. */
const COBALT = rampOf([
  [0, [6, 6, 22]],
  [0.2, [12, 14, 52]],
  [0.48, [22, 32, 112]],
  [0.7, [40, 62, 176]],
  [0.86, [76, 108, 236]],
  [1, [300, 320, 470]],
]);
/** Pewter: dark, cool, a soft grey where lit. */
const PEWTER = rampOf([
  [0, [12, 13, 18]],
  [0.3, [42, 44, 52]],
  [0.6, [104, 104, 108]],
  [0.85, [170, 166, 158]],
  [1, [260, 250, 230]],
]);

/** A soft shadow towards the lamp against the stein: 1 lit … 0 shaded. */
function shadowAt(p: V3, l: V3): number {
  let t = 0.03;
  let s = 1;
  for (let i = 0; i < 64; i++) {
    const q: V3 = [p[0] + l[0] * t, p[1] + l[1] * t, p[2] + l[2] * t];
    if (q[2] > 2.3) break;
    const h = steinD(q);
    if (h < 0.002) return 0;
    s = Math.min(s, (30 * h) / t);
    t += clamp(h * 0.9, 0.01, 0.3);
    if (t > 8) break;
  }
  return smooth(0, 1, s);
}

/** How much cobalt is brushed here on the body (0 … 1): the two bands and the flower between them, at the front. */
function cobaltAt(s: number, a: number, b: number): number {
  for (const [s0, s1] of BANDS) if (s > s0 && s < s1) return 1;
  // the flower, unwrapped round the body: u along the surface from its front, v up it
  const ang = Math.atan2(a, -b) - 0.18;
  const u = ang * 0.62;
  const v = s - 0.78;
  const fr = len2(u, v);
  if (fr < 0.055) return 0;
  // five fat petals round a reserved grey eye
  for (let k = 0; k < 5; k++) {
    const pa = (k * Math.PI * 2) / 5 + 0.3;
    const pu = u - 0.14 * Math.cos(pa);
    const pv = v - 0.14 * Math.sin(pa);
    const ru = pu * Math.cos(pa) + pv * Math.sin(pa);
    const rw = -pu * Math.sin(pa) + pv * Math.cos(pa);
    if ((ru / 0.115) ** 2 + (rw / 0.075) ** 2 < 1) return 1;
  }
  // two leaves, either side
  for (const sd of [-1, 1]) {
    const lu = u - sd * 0.36;
    const lv = v + 0.04;
    const ru = lu * 0.94 + lv * 0.34 * sd;
    const rv = -lu * 0.34 * sd + lv * 0.94;
    if ((ru / 0.15) ** 2 + (rv / 0.06) ** 2 < 1) return 1;
  }
  return 0;
}

/** The orange peel at (s, u) on the body (u along its surface): [how deep in a pit, 0…1]. Cells about 0.075 across,
 *  so a pit is a few pixels at full size and the highlight breaks into a dimpled sheen. */
function peelAt(s: number, u: number): [number] {
  const C = 0.075;
  const gx = s / C;
  const gy = u / C;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  let d1 = 9;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const cx = ix + i + hash(ix + i, iy + j);
      const cy = iy + j + hash(iy + j + 31, ix + i + 17);
      const dd = (gx - cx) ** 2 + (gy - cy) ** 2;
      if (dd < d1) d1 = dd;
    }
  }
  return [smooth(0.5, 0.0, Math.sqrt(d1))];
}

/** The foot: unglazed stoneware, toasted a warm iron-brown by the kiln. */
const FOOT = rampOf([
  [0, [10, 10, 22]],
  [0.2, [36, 28, 36]],
  [0.45, [104, 62, 36]],
  [0.7, [176, 112, 64]],
  [1, [330, 240, 160]],
]);

function shadeGlaze(p: V3, n: V3, d: V3, id: number): RGB {
  const nv = Math.max(0, -dot(d, n));
  const [l] = lampAt(p);
  const inC = inCone(p);
  const lit = inC > 0 ? inC * shadowAt(p, l) : 0;
  // one smooth form lit from the lamp, gated by its reach
  let t = formTone(n, { ...GLAZE_FORM, key: l }, nv);
  const shadeT = formTone(n, { ...GLAZE_FORM, key: [-l[0], -l[1], -l[2]] as V3, at: 2, crown: 3 }, nv);
  t = shadeT + (t - shadeT) * lit;
  steinLocal(p);
  const ang = Math.atan2(sq.a, -sq.b);
  // the salt glaze's orange peel: big shallow pits, each a cell darker at its rim (they break the highlight below)
  // (each pit shaded as a dimple: darker on its side towards the lamp, lit on the far side)
  const u = ang * 0.62;
  const [pit] = peelAt(sq.s, u);
  const bump = peelAt(sq.s + 0.012, u - 0.008)[0] - peelAt(sq.s - 0.012, u + 0.008)[0];
  t = clamp(t - bump * 0.1 * lit * (0.4 + t), 0, 1);
  const cob = id === ID_COBALT ? 1 : 0;
  const foot = id === ID_FOOT ? 1 : 0;
  let c = cob ? COBALT(t) : foot ? FOOT(t) : GREY(t);
  // the glaze pooled grey-brown in the grooves either side of each turned rib, and thinning to brown at the lip
  if (id === ID_GLAZE || id === ID_COBALT) {
    let g = 0;
    for (const rs of RIBS) g = Math.max(g, smooth(0.06, 0.03, Math.abs(sq.s - rs)) * smooth(0.02, 0.032, Math.abs(sq.s - rs)));
    g = Math.max(g, smooth(TOP - 0.1, TOP - 0.02, sq.s) * 0.8);
    c = lerp3(c, cob ? mul3(c, 0.55) : mul3([118, 84, 52], 0.25 + 0.9 * t), g * 0.75);
  }
  // the salt's toasted flashing: the glaze warms to a biscuit brown towards the foot
  if (!cob && !foot) c = lerp3(c, mul3([196, 140, 84], 0.2 + 1.0 * t), smooth(0.62, 0.2, sq.s) * 0.45);
  // the room's Prussian blue in its shade, at the limb
  const sh = 1 - smooth(-0.05, 0.3, dot(n, l));
  c = add3(c, [8, 30, 40], sh * (1 - nv) ** 2 * 0.9);
  // the beech pool's warm bounce from below
  c = add3(c, [80, 46, 18], smooth(-0.1, -0.8, n[2]) * 0.8);
  // its shade side: a hard rim where the lit table and wall behind it graze its right edge
  const rb = nrm([0.7, 0.55, 0.25]);
  c = add3(c, [210, 150, 86], smooth(0.3, 0.2, nv) * smooth(0.15, 0.5, dot(n, rb)) * (1 - lit * 0.6));
  // the glaze: the lamp crisp in it, a soft sheen round it, broken by the peel
  const rv = reflect(d, n);
  const [core, bloom] = sheen(rv, l, { core: 0.05, bloom: 0.3 });
  const peel = 1 - 0.75 * pit;
  c = add3(c, [560, 520, 440], core * lit * peel);
  c = add3(c, cob ? [40, 60, 120] : [90, 72, 46], bloom * lit * 0.7 * peel);
  const dz = dither(p[0] * 90, p[2] * 90);
  return [c[0] + dz, c[1] + dz, c[2] + dz];
}

/** Pewter: dull, cool, mirroring the room: the lamp as a hard glint, the lit wall's band as a dim blue-warm stripe. */
function shadePewter(p: V3, n: V3, d: V3): RGB {
  const nv = Math.max(0, -dot(d, n));
  const [l] = lampAt(p);
  const inC = inCone(p);
  const lit = inC > 0 ? inC * shadowAt(p, l) : 0;
  const t = formTone(n, { at: 0.15, edge: 0.03, shadeTop: 0.22, drop: 0.2, crown: 0.8, ease: 1.2, key: l }, nv);
  let c = PEWTER(t * (0.4 + 0.6 * lit));
  const rv = reflect(d, n);
  // what it mirrors: the dark ceiling above, the lit panelling at its horizon, the warm table below
  const up = rv[2];
  c = add3(c, [30, 52, 62], smooth(-0.1, 0.15, up) * smooth(0.5, 0.2, up) * 0.9);
  c = add3(c, [70, 44, 22], smooth(0.0, -0.4, up) * 0.8);
  const [core, bloom] = sheen(rv, l, { core: 0.09, bloom: 0.3 });
  c = add3(c, [700, 670, 600], core * lit);
  c = add3(c, [150, 136, 110], bloom * lit * 0.7);
  // a hard rim down its far edge
  c = add3(c, [120, 100, 70], smooth(0.3, 0.12, nv) * 0.8);
  return c;
}

// ——— the table and the wall ———

const WALL_Y = 2.6;
/** Where old steins stood: dark rings in the table's stain (x, y, radius). */
const RINGS: [number, number, number][] = [
  [-0.95, -0.55, 0.3],
  [1.55, -0.95, 0.28],
  [-1.3, 0.75, 0.26],
];
/** Stained beech planks running away from us: broad honey boards, dark seams, long grain; the lamp's hard pool. */
function shadeTable(p: V3): RGB {
  const n: V3 = [0, 0, 1];
  const PW = 0.62;
  const k = Math.floor((p[0] + 0.2) / PW);
  const fu = (p[0] + 0.2) / PW - k;
  const tone = 0.84 + 0.3 * hash(k, 7);
  const gr = Math.sin(p[0] * 26 + fbm(p[0] * 2.5 + k * 3, p[1] * 0.6, 3) * 6);
  const f = fbm(p[0] * 3 + k * 5, p[1] * 1.2, 3);
  let alb: RGB = mul3(lerp3([88, 50, 24], [150, 96, 52], 0.5 + 0.35 * gr), tone * (0.86 + 0.28 * f));
  // a knot or two in the beech, and the rings old steins left in its stain
  const kc: [number, number] = [k * PW - 0.2 + PW * (0.3 + 0.4 * hash(k, 3)), -1.6 + 3.4 * hash(k, 11)];
  const kd = len2((p[0] - kc[0]) * 3, p[1] - kc[1]);
  alb = mul3(alb, 1 - 0.55 * smooth(0.16, 0.06, kd) - 0.25 * smooth(0.05, 0.0, Math.abs(kd - 0.26)));
  for (const [rx, ry, rr] of RINGS) {
    const e = Math.abs(len2(p[0] - rx, p[1] - ry) - rr);
    alb = mul3(alb, 1 - 0.42 * smooth(0.035, 0.012, e));
  }
  // the seams between the planks: a dark groove, its far lip catching light
  const seam = smooth(0.04, 0.015, Math.min(fu, 1 - fu));
  alb = mul3(alb, 1 - 0.8 * seam);
  const lip = smooth(0.06, 0.03, fu) * (1 - smooth(0.03, 0.015, fu));
  const [l, fall] = lampAt(p);
  const inC = inCone(p);
  const sh = inC > 0 ? shadowAt(p, l) : 1;
  const kk = inC * sh * Math.max(0, dot(n, l)) * Math.min(0.62, fall);
  let c: RGB = [alb[0] * (0.12 + 4.4 * kk * WARM[0]), alb[1] * (0.12 + 4.4 * kk * WARM[1]), alb[2] * (0.14 + 4.4 * kk * WARM[2])];
  c = add3(c, [60, 40, 22], lip * (0.3 + kk * 2));
  // the pool's hotter core under the lamp's aim
  c = add3(c, [80, 50, 22], inC * sh * smooth(0.965, 0.975, coneK(p)) * (0.7 + 0.3 * gr));
  // the varnish: the room picked out in the grain outside the pool, so no part of the table is dead
  c = add3(c, [alb[0] * 0.5 + 8, alb[1] * 0.42 + 6, alb[2] * 0.38 + 7], 1 - inC * 0.6);
  // the contact dark: under the foot's rim, where it rests and just off it
  const g = steinD([p[0], p[1], 0.015]);
  c = mul3(c, 0.15 + 0.85 * smooth(0.0, 0.22, g));
  return c;
}

/** Deep Prussian-blue raised panelling: stiles and rails, each field's bevel catching the lamp on its upper left; the
 *  lamp's cone one band up it, lit panel by panel. */
function shadeWall(p: V3): RGB {
  const x = p[0];
  const z = p[2];
  const PWID = 1.3;
  const PHT = 1.25;
  const STILE = 0.17;
  const BEV = 0.09;
  const kx = Math.floor((x + 0.65) / PWID);
  const kz = Math.floor((z - 0.18) / PHT);
  const u = x + 0.65 - kx * PWID;
  const v = z - 0.18 - kz * PHT;
  // inside a panel's field: how far from its frame (in from the stile's edge)
  const du = Math.min(u - STILE / 2, PWID - STILE / 2 - u);
  const dv = Math.min(v - STILE / 2, PHT - STILE / 2 - v);
  const din = Math.min(du, dv);
  const f = fbm(x * 0.9, z * 0.9, 3);
  let alb: RGB = mul3([16, 50, 80], (0.9 + 0.16 * f) * (0.94 + 0.12 * (fbm(x * 7, z * 1.6, 2) - 0.5) * 2));
  let nrmW: V3 = [0, -1, 0];
  if (din < 0) {
    // the stiles and rails: a touch darker, a painted grain
    alb = mul3(alb, 0.82);
  } else if (din < BEV) {
    // the bevel: facing up, down, left or right as it rises to the field
    const k = 0.6;
    if (du < dv) nrmW = nrm([u < PWID / 2 ? -k : k, -1, 0]);
    else nrmW = nrm([0, -1, v < PHT / 2 ? -k : k]);
  }
  const [l, fall] = lampAt(p);
  const inC = inCone(p);
  const sh = inC > 0 ? shadowAt(p, l) : 1;
  // the cone's light, mixed at the pixel and at the panel's middle, panel by panel
  const mid: V3 = [kx * PWID - 0.65 + PWID / 2, WALL_Y, kz * PHT + 0.18 + PHT / 2];
  const lm = 0.65 * inC + 0.35 * inCone(mid);
  const kl = lm * sh * Math.max(0, dot(nrmW, l)) * Math.min(1, fall * 1.4) * 2.6;
  let c: RGB = [alb[0] * (0.2 + kl * WARM[0]), alb[1] * (0.18 + kl * WARM[1]), alb[2] * (0.2 + kl * WARM[2])];
  // the paint's brushwork, seen where it's lit
  c = mul3(c, 1 + kl * 0.18 * (fbm(x * 6, z * 2, 2) - 0.5));
  // the bevels: the lamp's side lit hard, the far side a dark step
  if (din >= 0 && din < BEV) c = add3(c, [70, 80, 76], smooth(0.1, 0.5, dot(nrmW, l)) * (0.5 + lm * 0.9));
  // the frame's shadow line under each field's top rail and down its right stile
  if (din >= 0 && din < BEV + 0.03 && (dv < du ? v > PHT / 2 : u > PWID / 2)) c = mul3(c, 0.7);
  // the room's dark: the panelling still readable by the pendant's spill
  c = add3(c, [alb[0] * 0.36 + 4, alb[1] * 0.32 + 6, alb[2] * 0.34 + 7], 1 + 0.5 * smooth(1.6, 3.4, z));
  // the table's warm bounce low on the wall
  c = add3(c, [40, 24, 12], smooth(0.9, 0.0, z) * (0.3 + inC));
  return c;
}

// ——— tracing ———

const ID_TABLE = 1;
const ID_WALL = 2;
const ID_GLAZE = 10;
const ID_COBALT = 11;
const ID_HANDLE = 12;
const ID_LID = 13;
const ID_THUMB = 14;
const ID_INSIDE = 15;
const ID_FOOT = 16;

const SC: V3 = [SO[0] + AX[0] * 0.9, SO[1], SO[2] + AX[2] * 0.9];
const SR = 1.45;
function sceneD(p: V3): number {
  const ds = len3(p[0] - SC[0], p[1] - SC[1], p[2] - SC[2]);
  return ds > SR + 0.3 ? ds - SR : steinD(p);
}
function sample(x: number, y: number): Sample | null {
  const d = CAM.ray(x, y);
  const tdz = d[2] < 0 ? -EYE[2] / d[2] : Infinity;
  const tw = (WALL_Y - EYE[1]) / d[1];
  const tEnd = Math.min(tdz, tw);
  const t = march(sceneD, EYE, d, 4, tEnd, 0.0008, 220);
  if (t > 0) {
    const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
    const n = normalAt(sceneD, p, 0.0012);
    steinLocal(p);
    const bd = bodyD();
    const hd = handleD();
    const ld = lidD();
    const td = thumbD();
    const m = Math.min(bd, hd, ld, td);
    if (m === td) return { id: ID_THUMB, c: shadePewter(p, n, d) };
    if (m === ld) return { id: ID_LID, c: shadePewter(p, n, d) };
    if (m === hd) return { id: ID_HANDLE, c: shadeGlaze(p, n, d, ID_HANDLE) };
    if (sq.q < 0.565 && sq.s > 0.3) {
      // inside the mouth: dark stoneware, the beer's amber deep in it
      return { id: ID_INSIDE, c: lerp3([14, 10, 10], [60, 34, 14], smooth(0.6, 1.5, sq.s)) };
    }
    const cob = cobaltAt(sq.s, sq.a, sq.b) > 0.5;
    const id = sq.s < 0.165 && sq.q > 0.5 ? ID_FOOT : cob ? ID_COBALT : ID_GLAZE;
    return { id, c: shadeGlaze(p, n, d, id) };
  }
  if (tdz < tw) return { id: ID_TABLE, c: shadeTable([EYE[0] + d[0] * tdz, EYE[1] + d[1] * tdz, 0]) };
  return { id: ID_WALL, c: shadeWall([EYE[0] + d[0] * tw, WALL_Y, EYE[2] + d[2] * tw]) };
}
function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (hi < ID_GLAZE) return 1.4;
  if (lo < ID_GLAZE) return 3;
  if (lo === ID_GLAZE && hi === ID_COBALT) return 1.1;
  if (hi === ID_FOOT && lo >= ID_GLAZE) return 1.3;
  if (hi === ID_INSIDE) return 1.6;
  return 2.4;
}

// ——— the stun: three chunky stars circling over it, the snap-jag at its side ———

/** A chunky five-point star at (x, y), radius r, turned by a. */
function starPath(ctx: Ctx, x: number, y: number, r: number, a: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.5 : r;
    const t = a + (i * Math.PI) / 5 - Math.PI / 2;
    const px = x + Math.cos(t) * rr;
    const py = y + Math.sin(t) * rr;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
}
/** A star: gold, lit on the lamp's side (upper left), a bevelled inner face, inked. */
function star(ctx: Ctx, x: number, y: number, r: number, a: number): void {
  ctx.save();
  ctx.lineJoin = 'round';
  const g = ctx.createLinearGradient(x - r * 0.8, y - r * 0.8, x + r * 0.8, y + r * 0.8);
  g.addColorStop(0, '#fff0a8');
  g.addColorStop(0.45, '#f6b42c');
  g.addColorStop(1, '#8f420a');
  starPath(ctx, x, y, r, a);
  ctx.fillStyle = g;
  ctx.fill();
  starPath(ctx, x - r * 0.06, y - r * 0.06, r * 0.5, a);
  ctx.fillStyle = 'rgba(255, 240, 170, 0.55)';
  ctx.fill();
  starPath(ctx, x, y, r, a);
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
}
/** The snap-jag: a bold inked burst where the napkin hit, its points thrown away from the stein. */
function jag(ctx: Ctx, x: number, y: number, s: number): void {
  const pts: Pt[] = [];
  const N = 7;
  for (let i = 0; i < N * 2; i++) {
    const t = (i / (N * 2)) * Math.PI * 2 + 0.2;
    const long = i % 2 === 0;
    // longer points to the left (away from the stein), lopsided
    const reach = long ? s * (0.72 + 0.55 * Math.max(0, -Math.cos(t))) * (i % 4 === 0 ? 1 : 0.78) : s * 0.34;
    pts.push([x + Math.cos(t) * reach, y + Math.sin(t) * reach * 0.82]);
  }
  const path = (k: number): void => {
    ctx.beginPath();
    pts.forEach(([px, py], i) => {
      const qx = x + (px - x) * k;
      const qy = y + (py - y) * k;
      if (i) ctx.lineTo(qx, qy);
      else ctx.moveTo(qx, qy);
    });
    ctx.closePath();
  };
  ctx.save();
  ctx.lineJoin = 'miter';
  path(1);
  const jg = ctx.createLinearGradient(x - s * 0.6, y - s * 0.6, x + s * 0.6, y + s * 0.6);
  jg.addColorStop(0, '#ffe692');
  jg.addColorStop(0.55, '#f5a83a');
  jg.addColorStop(1, '#b85a14');
  ctx.fillStyle = jg;
  ctx.fill();
  path(0.5);
  ctx.fillStyle = '#fff3cc';
  ctx.fill();
  path(1);
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
}
function stun(ctx: Ctx): void {
  const top: V3 = [SO[0] + AX[0] * (TOP + 0.55), SO[1], SO[2] + AX[2] * (TOP + 0.55)];
  const [bx, by] = CAM.proj(top);
  const orbit: [number, number, number][] = [
    [-0.9, 0.25, 21],
    [0.08, -0.45, 15],
    [0.86, 0.1, 18],
  ];
  for (const [ox, oy, r] of orbit) star(ctx, bx + ox * 80, by + oy * 18 + ox * 6, r, ox * 0.5 + 0.15);
  const side: V3 = [SO[0] - SA[0] * 0.95 + AX[0] * 1.35, SO[1] - 0.2, SO[2] - SA[2] * 0.95 + AX[2] * 1.35];
  const [jx, jy] = CAM.proj(side);
  jag(ctx, jx - 34, jy - 14, 30);
}

// (the grade and vignette centre on where the pendant's light lands, round the stein)
const [LX, LY] = CAM.proj([SO[0] - 0.4, SO[1], 1.1]);
const L = keyLight({
  x: LX,
  y: LY,
  col: '#ffb868',
  reach: 520,
  dark: '#06121a',
  fill: '#1a3a46',
  hot: '#fff2dc',
  rimCol: '#ffd496',
});

export const NAPKIN_CARD: CardSceneSpec = {
  id: 'napkin',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 150, r: 130 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'scene',
      draw: (ctx) => {
        traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 3, sample, inkW, hex(INK), 50);
        L.surround(ctx, 0.05);
        stun(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.06, sat: 0.06 }),
  shade: L.shade({ w: W, h: H }, 0.2, 0.55),
};

registerCardScene(NAPKIN_CARD);
