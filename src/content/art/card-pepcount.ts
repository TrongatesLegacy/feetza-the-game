// Pepperoni Count's card (Common: a still; Common batch 14, the gate's PC2, the bingo cage). The card adds to the coins
// every kill pays, so the picture is a bingo night where the numbers are pepperoni: in a dark bingo hall a brass bingo
// cage tumbles big pepperoni slices like balls, and one has just popped out of the top of it, "8%" stamped on it in
// gold, while coins are flung from the cage's chute below. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is a bulb inside the cage. It lights the slices tumbling
// round it hot red-orange on the sides turned to it, the brass bars from inside (the bulb's glints along their edges),
// the coins flung from the chute below it warm yellow, and the hall's far wall in a pool striped by the bars' shadows.
// Past the pool the hall is near-black navy; its cool fill is the shade on the brass and the coins (warm against cool).
//
// Far to near: the hall's far wall (dark plum panelling, its seams and a dado rail; the bulb's pool on it through the
// cage, each bar's, ring's and spoke's shadow traced back to the bulb), a bingo flashboard dim at the upper left (BINGO
// down its side, number balls, a few lit); the bulb's glow; traced pixel by pixel with march.ts as solids, every edge
// inked: the cage (two end rings with their spokes and hubs, a middle hoop, eight thick bars, the axle and the bulb
// hanging from it), its brass stand (the legs running out of the frame: no floor), the crank at the near end (a red
// lacquered handle), the brass chute under the cage, the slices inside (each a lit solid: a cupped disc of cured
// sausage, fat flecks, a crisped lip), the popped slice out in front at the upper right (its "8%" a part of its own, so
// the gold numerals are inked), and the coins flung off the chute; then crisp speed arcs and a burst from the top of
// the cage to the popped slice, and glints on the coins. All still (a Common has no motion).
//
// Scale: the cage about two thirds of the clear band's height.

import { type CardSceneSpec } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, cross, dot, march, norm, normalAt, reflect, sub, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

/** The colours the shading asks for, parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));

/** Lengths (Math.hypot is slow in the march's inner loop). */
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);

const W = 560;
const H = 300;
const INK = '#0a0710';

// ——— the camera (world units: z up, y away from us; the cage's middle at the origin) ———

const CAM = camera({ cx: 244, cy: 150, k: 700, pitch: (13 * Math.PI) / 180, dist: 9 });

/** The cage's axis turned this far from the card's x (its near end at the left). */
const YAW = (24 * Math.PI) / 180;
const AX: V3 = [Math.cos(YAW), Math.sin(YAW), 0];
const AY: V3 = [-Math.sin(YAW), Math.cos(YAW), 0];
/** The cage: its half-length along the axis, its radius. */
const HL = 1.2;
const R = 0.95;
/** A world point from the cage's own frame (along the axis, across it, up). */
const cw = (a: number, b: number, c: number): V3 => [AX[0] * a + AY[0] * b, AX[1] * a + AY[1] * b, c];

/** The bulb (world): hanging from the axle at the cage's middle. */
const BULB: V3 = [0, 0, -0.3];
/** The hall's cool fill: from above and in front, at the left. */
const FILL = norm([-0.5, -0.7, 0.55]);

/** The distance from p to the segment a–b (no allocation: it runs in the march's inner loop). */
const capsule = (p: V3, a: V3, b: V3): number => {
  const bx = b[0] - a[0];
  const by = b[1] - a[1];
  const bz = b[2] - a[2];
  const px = p[0] - a[0];
  const py = p[1] - a[1];
  const pz = p[2] - a[2];
  const h = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return len3(px - bx * h, py - by * h, pz - bz * h);
};

// ——— the cage ———

/** The eight bars round the cage: their angle round the axis. */
const NB = 8;
const BAR_A = Array.from({ length: NB }, (_, i) => (i / NB) * Math.PI * 2 + 0.35);
/** Where the popped slice left the cage: the top of its far half (world). */
const EXIT: V3 = cw(0.6, 0.1, R);

/** Each slice tumbling inside: its middle (world), its face's normal, its radius, its turn. */
interface Slice {
  c: V3;
  n: V3;
  u: V3;
  v: V3;
  r: number;
}
const mkSlice = (c: V3, n0: V3, r: number, spin: number): Slice => {
  const n = norm(n0);
  const t = Math.abs(n[2]) < 0.9 ? ([0, 0, 1] as V3) : ([1, 0, 0] as V3);
  let u = norm(cross(t, n));
  let v = cross(n, u);
  const cs = Math.cos(spin);
  const sn = Math.sin(spin);
  [u, v] = [addV(scale(u, cs), v, sn), addV(scale(v, cs), u, -sn)];
  return { c, n, u, v, r };
};
function scale(a: V3, k: number): V3 {
  return [a[0] * k, a[1] * k, a[2] * k];
}
const SLICES: Slice[] = [
  mkSlice(cw(-0.62, 0.15, -0.52), [0.3, -0.5, 0.8], 0.31, 0.3),
  mkSlice(cw(0.5, -0.12, -0.58), [-0.6, -0.4, 0.5], 0.3, 1.1),
  mkSlice(cw(-0.3, 0.28, 0.4), [0.5, -0.8, -0.3], 0.3, 2.0),
  mkSlice(cw(0.62, 0.3, 0.22), [-0.2, -0.9, 0.35], 0.29, 0.8),
  mkSlice(cw(-0.78, -0.38, 0.08), [0.8, -0.45, 0.2], 0.28, 2.6),
  mkSlice(cw(0.2, 0.4, -0.35), [0.1, -0.3, 0.95], 0.27, 1.7),
];
/** The slice that popped out: in front of the cage at the upper right, nearer us, nearly facing us, a little tipped. */
const POP: Slice = (() => {
  const d = CAM.ray(402, 84);
  const c = addV(CAM.eye, d, 7.1);
  return mkSlice(c, addV(scale(d, -1), [0.45, 0, 0.32]), 0.47, -0.3);
})();
/** A slice's cup (how far its rim curls up from its middle) and its thickness. */
const CUP = 0.035;
const TH = 0.05;

/** The chute: a brass trough from under the cage's far half out and down to the right (world), its half-pipe's
 *  radius. */
const CH_A: V3 = cw(0.6, -0.3, -0.9);
const CH_B: V3 = cw(1.55, -0.85, -1.12);
const CH_R = 0.2;
const CH_L = Math.sqrt(dot(sub(CH_B, CH_A), sub(CH_B, CH_A)));
const CH_DIR = norm(sub(CH_B, CH_A));

/** The coins: pouring off the chute's lip, tumbling down out of the frame. */
interface Coin {
  c: V3;
  n: V3;
}
const COIN_R = 0.17;
const COIN_T = 0.034;
const COINS: Coin[] = (() => {
  const out: Coin[] = [];
  // flung off the lip in an arc: out to the right and a little up, then falling (each a moment along the same throw)
  const v0: V3 = cw(0.5, -0.85, 1.85);
  for (let i = 0; i < 10; i++) {
    const t = 0.12 + i * 0.15 + 0.05 * hash(i, 3);
    const c = addV(addV(CH_B, v0, t), [0.22 * (hash(i, 4) - 0.5), -0.25 * hash(i, 5), -2.3 * t * t]);
    out.push({ c, n: norm([1.4 * (hash(i, 6) - 0.5), -0.5 - hash(i, 7), 1.4 * (hash(i, 8) - 0.4)]) });
  }
  // two still in the chute, sliding out
  out.push({ c: addV(addV(CH_B, sub(CH_A, CH_B), 0.12), [0, 0, -0.12]), n: norm([0.1, -0.3, 1]) });
  out.push({ c: addV(addV(CH_B, sub(CH_A, CH_B), 0.36), [0, 0, -0.12]), n: norm([-0.2, -0.4, 1]) });
  return out;
})();

/** The stand: a brass A-frame under each end of the axle, its legs splayed and running out of the frame. */
const AXL0 = -HL - 0.42;
const AXL1 = HL + 0.22;
const STAND: [V3, V3][] = [
  [cw(AXL0 + 0.1, 0, 0), cw(AXL0 + 0.1, -0.75, -3.2)],
  [cw(AXL0 + 0.1, 0, 0), cw(AXL0 + 0.1, 0.75, -3.2)],
  [cw(AXL1 - 0.06, 0, 0), cw(AXL1 - 0.06, -0.75, -3.2)],
  [cw(AXL1 - 0.06, 0, 0), cw(AXL1 - 0.06, 0.75, -3.2)],
];
/** The crank at the near end: its arm up and out, its handle along the axis. */
const CRANK0 = cw(AXL0 - 0.04, 0, 0);
const CRANK1 = cw(AXL0 - 0.04, -0.28, 0.55);
const KNOB1 = cw(AXL0 - 0.42, -0.28, 0.55);

// ——— the field ———

/** Each part's distance, a slot each. Ids: 1 left ring, 2 right ring, 3 middle hoop, 4 left spokes and hub, 5 right
 *  spokes and hub, 6 axle, 7 the stand, 8 the crank's arm, 9 its handle, 10 the chute, 11 the bulb, 12 its socket,
 *  20 + i the bars, 30 + i the slices, 40 the popped slice, 41 its numerals, 50 + i the coins. */
const D = new Float64Array(80);

function sliceD(s: Slice, p: V3): number {
  const q = sub(p, s.c);
  const h = dot(q, s.n);
  const rr = len3(q[0] - s.n[0] * h, q[1] - s.n[1] * h, q[2] - s.n[2] * h);
  const hh = h - CUP * (rr / s.r) ** 2;
  // a rounded disc
  const e = 0.018;
  const a = rr - s.r + e;
  const b = Math.abs(hh) - TH / 2 + e;
  return (len2(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - e) * 0.9;
}
function coinD(c: Coin, p: V3): number {
  const q = sub(p, c.c);
  const h = dot(q, c.n);
  const rr = len3(q[0] - c.n[0] * h, q[1] - c.n[1] * h, q[2] - c.n[2] * h);
  const e = 0.008;
  const a = rr - COIN_R + e;
  const b = Math.abs(h) - COIN_T / 2 + e;
  return len2(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - e;
}

/** Which groups a ray may meet (bits: 1 cage, 2 slices inside, 4 popped, 8 coins, 16 stand and crank, 32 chute). */
let want = 63;

/** The spokes' directions round the axis (six a side). */
const SPOKES = Array.from({ length: 6 }, (_, i) => [Math.cos((i / 6) * Math.PI * 2 + 0.2), Math.sin((i / 6) * Math.PI * 2 + 0.2)] as const);
const BAR_CS = BAR_A.map((a) => [R * Math.cos(a), R * Math.sin(a)] as const);

/** The cage's parts' distances into D (all of them: for the part at a hit). */
function cageParts(p: V3): void {
  const lx = dot(p, AX);
  const ly = dot(p, AY);
  const lz = p[2];
  const rad = len2(ly, lz);
  D[1] = len2(rad - R, lx + HL) - 0.075;
  D[2] = len2(rad - R, lx - HL) - 0.075;
  D[3] = len2(rad - R, lx) - 0.05;
  D[4] = Math.min(spokes(ly, lz, lx + HL), len3(lx + HL, ly, lz) - 0.13);
  D[5] = Math.min(spokes(ly, lz, lx - HL), len3(lx - HL, ly, lz) - 0.13);
  D[6] = len3(Math.max(0, lx - AXL1, AXL0 - lx), ly, lz) - 0.055;
  for (let i = 0; i < NB; i++) D[20 + i] = barD(i, lx, ly, lz);
  bulbParts(p);
}
/** An end's spokes and hub, measured only near the end's plane (its bound's distance stands in when far). */
function endD(ly: number, lz: number, rad: number, off: number): number {
  const e = Math.max(Math.abs(off) - 0.13, rad - R);
  return e > 0.05 ? e : Math.min(spokes(ly, lz, off), len3(off, ly, lz) - 0.13);
}
function spokes(ly: number, lz: number, off: number): number {
  let s = 9;
  for (let i = 0; i < SPOKES.length; i++) {
    const ca = SPOKES[i][0];
    const sa = SPOKES[i][1];
    const t = Math.max(0, Math.min(R, ly * ca + lz * sa));
    s = Math.min(s, len2(ly - ca * t, lz - sa * t));
  }
  return len2(s, off) - 0.038;
}
function barD(i: number, lx: number, ly: number, lz: number): number {
  const [by, bz] = BAR_CS[i];
  return len3(Math.max(0, Math.abs(lx) - HL), ly - by, lz - bz) - 0.058;
}
function bulbParts(p: V3): void {
  // the bulb: a pear of glass hanging from a socket on the axle
  const bq = sub(p, BULB);
  const bulb = len3(bq[0], bq[1], bq[2] + 0.02) - 0.17;
  const neck = len2(bq[0], bq[1]) - 0.08 - 0.05 * smooth(0.18, 0.05, bq[2]);
  D[11] = Math.min(bulb, Math.max(neck, bq[2] - 0.2, -bq[2]));
  D[12] = Math.max(len2(bq[0], bq[1]) - 0.075, Math.abs(bq[2] - 0.26) - 0.07);
}
/** The cage's distance for the march: each kind of part measured only near it (its bound's distance stands in when
 *  far: a lower bound). */
function cageD(p: V3): number {
  const lx = dot(p, AX);
  const ly = dot(p, AY);
  const lz = p[2];
  const rad = len2(ly, lz);
  let m = 9;
  // the shell: the rings, the hoop and the bars all lie within 0.08 of the cylinder
  const shell = Math.max(Math.abs(rad - R) - 0.08, Math.abs(lx) - HL - 0.08);
  if (shell > 0.05) m = shell;
  else {
    m = Math.min(len2(rad - R, lx + HL) - 0.075, len2(rad - R, lx - HL) - 0.075, len2(rad - R, lx) - 0.05);
    for (let i = 0; i < NB; i++) m = Math.min(m, barD(i, lx, ly, lz));
  }
  // the ends: spokes and hubs in the planes at either end
  m = Math.min(m, endD(ly, lz, rad, lx + HL), endD(ly, lz, rad, lx - HL));
  m = Math.min(m, len3(Math.max(0, lx - AXL1, AXL0 - lx), ly, lz) - 0.055);
  const bb = len3(p[0] - BULB[0], p[1] - BULB[1], p[2] - BULB[2] - 0.1) - 0.36;
  if (bb > 0.05) m = Math.min(m, bb);
  else {
    bulbParts(p);
    m = Math.min(m, D[11], D[12]);
  }
  return m;
}
function sdf(p: V3): number {
  let m = 9;
  if (want & 1) {
    const b = Math.max(len2(dot(p, AY), p[2]) - R - 0.12, Math.abs(dot(p, AX)) - HL - 0.5);
    m = Math.min(m, b > 0.08 ? b : cageD(p));
  }
  if (want & 2) {
    for (let i = 0; i < SLICES.length; i++) {
      const s = SLICES[i];
      const b = len3(p[0] - s.c[0], p[1] - s.c[1], p[2] - s.c[2]) - s.r - 0.06;
      m = Math.min(m, b > 0.05 ? b : sliceD(s, p));
    }
  }
  if (want & 4) {
    const b = len3(p[0] - POP.c[0], p[1] - POP.c[1], p[2] - POP.c[2]) - POP.r - 0.06;
    m = Math.min(m, b > 0.05 ? b : sliceD(POP, p));
  }
  if (want & 8) {
    for (let i = 0; i < COINS.length; i++) {
      const c = COINS[i];
      const b = len3(p[0] - c.c[0], p[1] - c.c[1], p[2] - c.c[2]) - COIN_R - 0.04;
      m = Math.min(m, b > 0.04 ? b : coinD(c, p));
    }
  }
  if (want & 16) {
    let st = 9;
    for (const [a, b] of STAND) st = Math.min(st, capsule(p, a, b) - 0.075);
    D[7] = st;
    D[8] = capsule(p, CRANK0, CRANK1) - 0.05;
    D[9] = capsule(p, CRANK1, KNOB1) - 0.085;
    m = Math.min(m, st, D[8], D[9]);
  }
  if (want & 32) {
    // a half-pipe: a tube cut open along its top
    const ax = p[0] - CH_A[0];
    const ay = p[1] - CH_A[1];
    const az = p[2] - CH_A[2];
    const along = ax * CH_DIR[0] + ay * CH_DIR[1] + az * CH_DIR[2];
    const h = Math.max(0, Math.min(CH_L, along));
    const ox = ax - CH_DIR[0] * h;
    const oy = ay - CH_DIR[1] * h;
    const oz = az - CH_DIR[2] * h;
    const tube = Math.abs(len3(ox, oy, oz) - CH_R) - 0.035;
    D[10] = Math.max(tube, -along, along - CH_L, oz - 0.02);
    m = Math.min(m, D[10]);
  }
  return m;
}

/** The text on the popped slice: "8%" drawn into a mask for the paint (and let go after it), read in the slice's own
 *  (u, v) from −1 to 1. */
const MASK_N = 128;
const NUM = cardCache('pepcount').slot<Uint8ClampedArray>();
function numerals(): Uint8ClampedArray {
  if (NUM.v) return NUM.v;
  const [cv, cx] = makeCanvas(MASK_N, MASK_N);
  cx.fillStyle = '#fff';
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  cx.font = `800 ${MASK_N * 0.62}px Fredoka, sans-serif`;
  cx.fillText('8%', MASK_N / 2, MASK_N * 0.53);
  NUM.v = cx.getImageData(0, 0, MASK_N, MASK_N).data;
  cv.width = cv.height = 0;
  return NUM.v;
}
function onNumerals(p: V3): boolean {
  const q = sub(p, POP.c);
  if (dot(q, POP.n) < 0) return false;
  const u = dot(q, POP.u) / POP.r;
  const v = dot(q, POP.v) / POP.r;
  const i = Math.floor((u * 0.5 + 0.5) * MASK_N);
  const j = Math.floor((0.5 - v * 0.5) * MASK_N);
  if (i < 0 || j < 0 || i >= MASK_N || j >= MASK_N) return false;
  return numerals()[(j * MASK_N + i) * 4 + 3] > 127;
}

function partAt(p: V3): number {
  D.fill(9);
  if (want & 1) cageParts(p);
  if (want & 2) for (let i = 0; i < SLICES.length; i++) D[30 + i] = sliceD(SLICES[i], p);
  if (want & 4) D[40] = sliceD(POP, p);
  if (want & 8) for (let i = 0; i < COINS.length; i++) D[50 + i] = coinD(COINS[i], p);
  if (want & 48) {
    // (the stand, the crank and the chute set their slots as they're measured)
    const w = want;
    want &= 48;
    sdf(p);
    want = w;
  }
  let m = 9;
  let id = 0;
  for (let i = 1; i < D.length; i++) {
    if (D[i] < m) {
      m = D[i];
      id = i;
    }
  }
  if (id === 40 && onNumerals(p)) return 41;
  return id;
}

// ——— shading ———

/** The bulb's light on a point: its direction, and its strength (falling off with distance). */
function bulbAt(p: V3): [V3, number] {
  const l = sub(BULB, p);
  const dl = len3(l[0], l[1], l[2]);
  return [scale(l, 1 / dl), 1 / (1 + (dl / 0.95) ** 2)];
}

function shadeBrass(id: number, p: V3, n: V3, d: V3): RGB {
  const nv = Math.max(0, -dot(n, d));
  const [l, att] = bulbAt(p);
  const lam = Math.max(0, dot(n, l));
  const r = reflect(d, n);
  let alb = id === 9 ? hx('#b0201a') : id === 7 || id === 6 ? hx('#a87428') : hx('#d09a38');
  if (id !== 9) alb = lerp3(alb, hx('#f0c060'), 0.3 * fbm(p[0] * 20, p[2] * 20 + p[1] * 20, 2));
  // the hall's cool fill in the shade, the bulb's warm light on what faces it
  let c = mul3(alb, 0.05);
  c = add3(c, [alb[0] * 0.3, alb[1] * 0.38, alb[2] * 0.66], 0.7 * smooth(-0.2, 0.9, dot(n, FILL)));
  c = add3(c, [alb[0] * 1.9, alb[1] * 1.35, alb[2] * 0.6], 2.8 * lam * att);
  // the metal: the hall's dark mirrored, a warm band where it turns up to the light, the bulb's hot glint
  if (id !== 9) {
    c = add3(c, hx('#8a6028'), 0.75 * smooth(-0.1, 0.35, r[2]));
    c = add3(c, hx('#fff2c8'), 3.2 * att * smooth(0.82, 0.97, dot(r, l)));
    c = add3(c, hx('#b8d0ff'), 0.45 * smooth(0.86, 0.97, dot(r, FILL)));
    // the hall's cool dark mirrored in the brass turned away from the bulb
    c = add3(c, hx('#2c3a60'), 0.35 * smooth(-0.4, 0.6, dot(r, FILL)) * (1 - lam));
    // (brass, not steel: its own warm colour in the wall's bounce)
    c = add3(c, [alb[0] * 0.55, alb[1] * 0.38, alb[2] * 0.12], 0.6);
  } else {
    c = add3(c, hx('#ffe0d0'), 0.9 * smooth(0.9, 0.97, dot(r, FILL)));
  }
  // the chute: the coins' gold bounced up into it, its inside (turned up to the bulb) bright, its underside in shade
  if (id === 10) {
    const ab = sub(CH_B, CH_A);
    const h = Math.max(0, Math.min(1, dot(sub(p, CH_A), ab) / dot(ab, ab)));
    const ax = addV(CH_A, ab, h);
    const inside = dot(n, sub(ax, p)) > 0;
    c = add3(c, [alb[0] * 0.9, alb[1] * 0.65, alb[2] * 0.25], inside ? 1.1 : 0.35);
    if (!inside) c = mul3(c, 0.55 + 0.45 * smooth(-0.6, 0.3, n[2]));
  }
  // the bulb's glow rimming the bars' edges
  c = add3(c, hx('#ffb048'), 1.4 * att * (1 - nv) ** 3);
  return c;
}

function sliceUV(s: Slice, p: V3): [number, number, number] {
  const q = sub(p, s.c);
  const u = dot(q, s.u) / s.r;
  const v = dot(q, s.v) / s.r;
  return [u, v, len2(u, v)];
}

function shadePep(s: Slice, popped: boolean, p: V3, n: V3, d: V3, seed: number): RGB {
  const nv = Math.max(0, -dot(n, d));
  const [u, v, rr] = sliceUV(s, p);
  const face = Math.abs(dot(n, s.n)) > 0.55;
  // cured sausage: deep red mottled darker, small fat flecks, a darker crisped rim
  const b = fbm(u * 4 + seed, v * 4, 3);
  let alb = lerp3(hx('#c8301c'), hx('#8a1810'), smooth(0.4, 0.75, b));
  const fl = fbm(u * 13 + seed * 3, v * 13, 2);
  if (fl > 0.7) alb = lerp3(alb, hx('#f2a890'), smooth(0.7, 0.74, fl));
  alb = lerp3(alb, hx('#5a0e06'), smooth(0.8, 0.98, rr));
  if (!face) alb = lerp3(hx('#6a160c'), hx('#a83a20'), fbm(u * 20, v * 20, 2));
  // (the bulb's direction and fall-off, read once: the popped slice outside the cage doesn't use them)
  const [l, att] = popped ? [FILL, 0] : bulbAt(p);
  let c: RGB;
  if (popped) {
    // out of the cage, in front, in the bulb's spill: lit from the upper left across its cup (brighter there, its far
    // side falling into shade), the bulb's glow round its rim from behind
    const key = norm([-0.35, -0.8, 0.5]);
    const lam = Math.max(0, dot(n, key));
    const cupK = face ? smooth(1.1, -0.4, u * 0.6 - v * 0.8) : 0.3;
    c = mul3(alb, 0.16);
    c = add3(c, [alb[0] * 1.7, alb[1] * 1.15, alb[2] * 0.8], 1.25 * (0.3 + 0.7 * lam) * (0.45 + 0.75 * cupK));
    c = add3(c, hx('#ff9a40'), 1.2 * (1 - nv) ** 3 + (face ? 0 : 0.5));
  } else {
    const lam = Math.max(0, dot(n, l));
    c = mul3(alb, 0.07);
    c = add3(c, [alb[0] * 0.3, alb[1] * 0.35, alb[2] * 0.55], 0.4 * smooth(-0.2, 0.9, dot(n, FILL)));
    c = add3(c, [alb[0] * 2.2, alb[1] * 1.3, alb[2] * 0.7], 2.2 * lam * att);
    // the bulb's light through the thin rim
    c = add3(c, hx('#ff5a20'), 1.3 * att * (1 - nv) ** 2);
    // the crisped lip catching the bulb (a raised edge round the face), the face turned from the bulb darker
    if (face) c = add3(c, hx('#ffb070'), 1.2 * att * smooth(0.78, 0.88, rr) * smooth(1.0, 0.9, rr) * (0.3 + lam));
    c = mul3(c, 0.55 + 0.45 * smooth(-0.5, 0.3, dot(n, l)));
  }
  // the grease: small crisp glints, not one mirror
  const wob: V3 = norm([n[0] + 0.3 * (fbm(u * 14, v * 14, 2) - 0.5), n[1] + 0.3 * (fbm(u * 14 + 5, v * 14, 2) - 0.5), n[2]]);
  const r = reflect(d, wob);
  if (popped) c = add3(c, hx('#fff0e0'), 1.4 * smooth(0.9, 0.97, dot(r, norm([-0.35, -0.8, 0.5]))));
  else c = add3(c, hx('#fff0d0'), 1.6 * att * smooth(0.93, 0.98, dot(r, l)));
  return c;
}

function shadeNumerals(p: V3, n: V3, d: V3): RGB {
  // gold leaf stamped on: bright, a hot sweep across it
  const nv = Math.max(0, -dot(n, d));
  const [u, v] = sliceUV(POP, p);
  let c: RGB = lerp3(hx('#ffb820'), hx('#ffe890'), smooth(-0.6, 0.6, v - u * 0.3));
  c = mul3(c, 0.85 + 0.35 * nv);
  c = add3(c, hx('#ffffff'), 0.9 * smooth(0.12, 0.0, Math.abs(v + u * 0.5 - 0.15)));
  return c;
}

function shadeCoin(c0: Coin, p: V3, n: V3, d: V3, i: number): RGB {
  const nv = Math.max(0, -dot(n, d));
  const [l, att] = bulbAt(p);
  const q = sub(p, c0.c);
  const h = dot(q, c0.n);
  const face = Math.abs(dot(n, c0.n)) > 0.6;
  const rr = len3(q[0] - c0.n[0] * h, q[1] - c0.n[1] * h, q[2] - c0.n[2] * h) / COIN_R;
  let alb = hx('#e8b030');
  let nn = n;
  if (face) {
    // a raised rim and a raised disc in the middle: the stamping catches the light
    if (rr > 0.78 && rr < 0.86) {
      alb = hx('#a87018');
      nn = norm(addV(n, norm(sub(q, scale(c0.n, h))), 0.6));
    }
    if (rr < 0.42 && rr > 0.34) alb = hx('#b07a20');
  } else if (Math.sin(Math.atan2(dot(q, cross(c0.n, [0, 0, 1])), q[2]) * 40) > 0.3) alb = hx('#b07c22');
  let c = mul3(alb, 0.08);
  c = add3(c, [alb[0] * 0.35, alb[1] * 0.42, alb[2] * 0.7], 0.6 * smooth(-0.2, 0.9, dot(nn, FILL)));
  c = add3(c, [alb[0] * 1.5, alb[1] * 1.15, alb[2] * 0.45], 0.55 + 3.2 * att * Math.max(0, dot(nn, l)));
  const r = reflect(d, nn);
  c = add3(c, hx('#fff6d0'), 1.5 * smooth(0.86, 0.96, dot(r, l)) + 0.7 * smooth(0.88, 0.97, dot(r, FILL)));
  c = add3(c, hx('#ffc850'), 1.3 * (1 - nv) ** 3);
  // (each coin a touch different)
  return mul3(c, 0.9 + 0.2 * hash(i, 9));
}

function shadeBulb(p: V3, n: V3, d: V3): RGB {
  const nv = Math.max(0, -dot(n, d));
  const q = sub(p, BULB);
  // the glass: amber at its edges, white-hot through its middle; the filament's loops a hotter line
  let c = lerp3(hx('#ff9a30'), hx('#fff4c0'), nv ** 1.5);
  c = mul3(c, 2.2);
  const fil = Math.abs(q[2] + 0.02 - 0.035 * Math.sin(dot(q, AX) * 70));
  if (Math.abs(dot(q, AX)) < 0.09 && fil < 0.012) c = hx('#ffffff');
  return mul3(c, 1.3);
}

function shade(id: number, p: V3, n: V3, d: V3): RGB {
  if (id === 11) return shadeBulb(p, n, d);
  if (id === 41) return shadeNumerals(p, n, d);
  if (id === 40) return shadePep(POP, true, p, n, d, 7);
  if (id >= 50) return shadeCoin(COINS[id - 50], p, n, d, id);
  if (id >= 30) return shadePep(SLICES[id - 30], false, p, n, d, id * 1.3);
  if (id === 12) return mul3(shadeBrass(6, p, n, d), 0.6);
  return shadeBrass(id, p, n, d);
}

function inkW(a: number, b: number): number {
  if (!a || !b) return (a || b) === 11 ? 1.2 : 3;
  if (a === 11 || b === 11) return 1.2;
  if ((a === 40 && b === 41) || (a === 41 && b === 40)) return 2.2;
  if (a >= 50 && b >= 50) return 1.6;
  return 2.2;
}

// ——— painting ———

/** Boxes on the card round a world box (its corners projected, a little generous). */
function cardBox(pts: V3[], m: number): { x0: number; x1: number; y0: number; y1: number } {
  const b = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
  for (const q of pts) {
    const [x, y] = CAM.proj(q);
    b.x0 = Math.min(b.x0, x - m);
    b.x1 = Math.max(b.x1, x + m);
    b.y0 = Math.min(b.y0, y - m);
    b.y1 = Math.max(b.y1, y + m);
  }
  return b;
}
const inBox = (b: { x0: number; x1: number; y0: number; y1: number }, x: number, y: number): boolean => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
const corners = (c: V3, r: number): V3[] => [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [-1, 1].map((e) => [c[0] + a * r, c[1] + b * r, c[2] + e * r] as V3)));
const CAGE_BOX = cardBox(
  [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [-1, 1].map((e) => cw(a * (HL + 0.6), b * (R + 0.15), e * (R + 0.15))))),
  6,
);
const POP_BOX = cardBox(corners(POP.c, POP.r + 0.05), 4);
const COIN_BOX = cardBox(COINS.flatMap((c) => corners(c.c, COIN_R + 0.03)), 4);
/** The stand's legs and the crank, each its own box (a leg's box is narrow, the frame between them empty). */
const STAND_BOXES = [...STAND, [CRANK0, KNOB1] as [V3, V3]].map(([a, b]) => cardBox([...corners(a, 0.12), ...corners(b, 0.12)], 4));
const CHUTE_BOX = cardBox(corners(CH_A, CH_R + 0.1).concat(corners(CH_B, CH_R + 0.1)), 4);

function paintSolids(ctx: Ctx): void {
  numerals();
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    want = (STAND_BOXES.some((b) => inBox(b, x, y)) ? 16 : 0) | (inBox(CAGE_BOX, x, y) ? 3 : 0) | (inBox(POP_BOX, x, y) ? 4 : 0) | (inBox(COIN_BOX, x, y) ? 8 : 0) | (inBox(CHUTE_BOX, x, y) ? 32 : 0);
    if (!want) return null;
    const d = CAM.ray(x, y);
    const t = march(sdf, eye, d, 5, 14, 0.003, 100);
    if (t < 0) return null;
    const p = addV(eye, d, t);
    const id = partAt(p);
    if (!id) return null;
    return { id, c: shade(id, p, normalAt(sdf, p, 0.002), d) };
  };
  traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 110);
  want = 63;
}

// ——— the hall ———

/** The hall's back wall (world y), behind the cage. */
const WALL_Y = 2.4;
/** How much of the bulb's light reaches a point of the wall past the cage (1 clear, 0 in a bar's shadow): the line from
 *  the bulb to it, met where it leaves the cage (through the bars' cylinder or an end's spokes), tested against the
 *  parts there; the shadows soften with the distance past the cage. */
function wallLight(q: V3): number {
  // (the bulb hangs on the cage's axis: 0 along it and across it, BULB[2] up)
  const bz = BULB[2];
  const dx = dot(q, AX);
  const dy = dot(q, AY);
  const dz = q[2] - bz;
  const a = dy * dy + dz * dz;
  const b = 2 * bz * dz;
  const c = bz * bz - R * R;
  const t = (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
  const lx = dx * t;
  // (the penumbra: wider the farther the wall is past the cage)
  const soft = 0.008 + 0.012 * (1 - t);
  let lit = 1;
  if (Math.abs(lx) <= HL) {
    const ly = dy * t;
    const lz = bz + dz * t;
    const th = Math.atan2(lz, ly);
    for (const ba of BAR_A) {
      let dd = Math.abs(th - ba) % (Math.PI * 2);
      if (dd > Math.PI) dd = Math.PI * 2 - dd;
      lit = Math.min(lit, smooth(0.058, 0.058 + soft, dd * R));
    }
    lit = Math.min(lit, smooth(0.075, 0.075 + soft, Math.abs(Math.abs(lx) - HL)), smooth(0.05, 0.05 + soft, Math.abs(lx)));
  } else {
    // out through an end: its spokes and hub
    const e = Math.sign(lx) * HL;
    const te = e / dx;
    const ly = dy * te;
    const lz = bz + dz * te;
    const rr = len2(ly, lz);
    let sp = 9;
    for (const [ca, sa] of SPOKES) {
      const tt = Math.max(0, Math.min(R, ly * ca + lz * sa));
      sp = Math.min(sp, len2(ly - ca * tt, lz - sa * tt));
    }
    lit = Math.min(smooth(0.038, 0.038 + soft, sp), smooth(0.13, 0.13 + soft, rr));
  }
  return lit;
}

/** The hall: its far wall in the dark (dark plum panelling, its boards and their seams), the bulb's light thrown on it
 *  in a pool through the cage, striped by the bars' shadows; beyond the pool the wall falls into near-black navy. */
function darkPx(x: number, y: number, o: Float32Array): void {
  const d = CAM.ray(x, y);
  const t = (WALL_Y - CAM.eye[1]) / d[1];
  const q = addV(CAM.eye, d, t);
  // the panelling: tall boards, their seams dark, a dado rail low down
  const bw = 0.42;
  const u = q[0] / bw;
  const seam = Math.abs(u - Math.round(u));
  const grain = fbm(q[0] * 30, q[2] * 2.2, 3);
  let alb = lerp3(hx('#3a2230'), hx('#5a3444'), grain);
  if (seam < 0.035) alb = mul3(alb, 0.35);
  const rail = Math.abs(q[2] + 1.55);
  if (rail < 0.07) alb = lerp3(hx('#6a4050'), hx('#2a1420'), smooth(0.0, 0.07, rail));
  // the bulb's light on it: falling off with distance, through the cage
  const l = sub(BULB, q);
  const dl = len3(l[0], l[1], l[2]);
  const k = (-l[1] / dl) / (1 + (dl / 2.3) ** 4);
  const lit = wallLight(q);
  let c = mul3(alb, 0.03);
  c = add3(c, [alb[0] * 2.6, alb[1] * 1.7, alb[2] * 0.8], 1.5 * k * lit);
  // the far reaches cool
  c = add3(c, hx('#0a1020'), smooth(2.5, 5, len2(q[0], q[2])));
  put(o, c);
}

/** The bingo flashboard on the far wall at the upper left: BINGO down its side in red, rows of number balls, most dark,
 *  a few lit; crisp painted discs with rims, dim (far from the bulb). */
function board(ctx: Ctx): void {
  ctx.save();
  const x0 = 14;
  const y0 = 16;
  const cell = 18;
  const rows = 5;
  const cols = 5;
  // its frame
  ctx.fillStyle = '#0e0c16';
  ctx.strokeStyle = '#3a2e40';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x0 - 6, y0 - 6, cell * (cols + 1) + 10, cell * rows + 12, 4);
  ctx.fill();
  ctx.stroke();
  const letters = 'BINGO';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let j = 0; j < rows; j++) {
    const cy = y0 + j * cell + cell / 2;
    ctx.font = '800 11px Fredoka, sans-serif';
    ctx.fillStyle = '#c8302a';
    ctx.fillText(letters[j], x0 + cell / 2, cy + 1);
    for (let i = 0; i < cols; i++) {
      const cx = x0 + (i + 1) * cell + cell / 2 + 2;
      const lit = hash(i + 3, j + 11) > 0.7;
      const g = ctx.createRadialGradient(cx - 2, cy - 2, 1, cx, cy, 6);
      g.addColorStop(0, lit ? '#fff0b0' : '#3a3444');
      g.addColorStop(1, lit ? '#e09020' : '#16121e');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, 5.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.stroke();
      if (lit) {
        ctx.fillStyle = rgba('#ffb040', 0.18);
        ctx.beginPath();
        ctx.arc(cx, cy, 9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

/** Crisp speed arcs from the cage's top (`EXIT`) to the popped slice, and a small inked burst where it left. */
function popArcs(ctx: Ctx): void {
  const [dx, dy] = CAM.proj(EXIT);
  const [px, py] = CAM.proj(POP.c);
  ctx.save();
  ctx.lineCap = 'round';
  for (let k = -1; k <= 1; k++) {
    const ox = k * 12;
    const oy = k * 9;
    const sx = dx + 8 + ox * 0.4;
    const sy = dy - 6 + oy * 0.4;
    const ex = px - 40 + ox * 0.3;
    const ey = py + 10 + oy;
    const mx = (sx + ex) / 2 - 6;
    const my = Math.min(sy, ey) - 26;
    for (const [w, col] of [
      [5.6, INK],
      [3.2, '#fff0b8'],
    ] as [number, string][]) {
      ctx.lineWidth = w;
      ctx.strokeStyle = col;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(mx, my, ex, ey);
      ctx.stroke();
    }
  }
  // the pop: short inked rays where it left the cage
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI * 0.95 + (i / 6) * Math.PI * 0.9;
    const r0 = 10;
    const r1 = 24 + 7 * (i % 2);
    for (const [w, col] of [
      [5, INK],
      [2.8, '#fff2b0'],
    ] as [number, string][]) {
      ctx.lineWidth = w;
      ctx.strokeStyle = col;
      ctx.beginPath();
      ctx.moveTo(dx + Math.cos(a) * r0, dy - 4 + Math.sin(a) * r0);
      ctx.lineTo(dx + Math.cos(a) * r1, dy - 4 + Math.sin(a) * r1);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Four-pointed glints on the brightest coins and on the numerals. */
function glints(ctx: Ctx): void {
  const pts: [number, number, number][] = [
    [...CAM.proj(COINS[1].c), 7],
    [...CAM.proj(COINS[4].c), 6],
    [...CAM.proj(COINS[8].c), 5],
    [...CAM.proj(addV(POP.c, POP.u, POP.r * 0.5)), 9],
  ];
  ctx.save();
  for (const [x, y, s] of pts) {
    ctx.fillStyle = INK;
    sparkle(ctx, x - 3, y - 3, s + 1.6);
    ctx.fillStyle = '#fffbe0';
    sparkle(ctx, x - 3, y - 3, s);
  }
  ctx.restore();
}
function sparkle(ctx: Ctx, x: number, y: number, s: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.quadraticCurveTo(x, y, x + s * 0.8, y);
  ctx.quadraticCurveTo(x, y, x, y + s);
  ctx.quadraticCurveTo(x, y, x - s * 0.8, y);
  ctx.quadraticCurveTo(x, y, x, y - s);
  ctx.fill();
}

const [BX, BY] = CAM.proj(BULB);
const L = keyLight({ x: BX, y: BY, col: '#ffb040', reach: 230, dark: '#04050c', fill: '#26304e', hot: '#fff4d0', rimCol: '#ffd070' });

export const PEPCOUNT_CARD: CardSceneSpec = {
  id: 'pepcount',
  frame: 'window',
  motion: 'still',
  focus: { x: 272, y: 150, r: 124 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, darkPx);
        board(ctx);
        L.surround(ctx, 0.35);
        L.bloom(ctx, 0.7, 70);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        paintSolids(ctx);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(BX, BY, 2, BX, BY, 40);
        g.addColorStop(0, rgba('#fff0c0', 0.55));
        g.addColorStop(1, rgba('#ff9a30', 0));
        ctx.fillStyle = g;
        ctx.fillRect(BX - 40, BY - 40, 80, 80);
        ctx.restore();
        popArcs(ctx);
        glints(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.12, cool: 0.25, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.45, 0.45),
};

registerCardScene(PEPCOUNT_CARD);
