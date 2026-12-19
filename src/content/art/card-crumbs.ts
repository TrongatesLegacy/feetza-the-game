// Crumb Trail's card (Common: a still; Common batch 13, the gate's CT3, the snap). The card finishes off a foot that's
// nearly beaten, so the picture is the snap of the coup de grâce: in a boulangerie's window at dawn a baguette has just
// been snapped in two, its crust shattering into a glittering burst of crumbs, a trail of them arcing away and one last
// crumb flying furthest. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the low dawn sun, risen just over the rooftops across
// the street and straight through the shop's window behind the loaf. It lights the loaf from behind and to the left
// (its left flank gold, a hard terminator, the far flank in the shop's cool dim with a hot rim), shines through the
// soft crumb at the break (the brightest read in the window) and backlights the crumbs gold; it falls through the
// panes as a pool on the window's display board, crossed by the glazing bars' shadows. The counter-colour is the dawn's
// cool blue-violet: the sky high up, the façades across the street in their own shade, the shop's dim.
//
// Far to near: the dawn sky over the rooftops opposite, the sun on them, the façades in shade (tall shuttered windows,
// a few lit warm, wrought-iron balconies); the shopfront's glazing (its bars dark green, rimmed by the sun; the gilt
// lettering of the shop's name mirrored in the transom, read from inside); the sill and the display board with the sun's
// pool and a trail of fallen crumbs. Then the baguette, traced pixel by pixel with march.ts as two solids, every edge
// inked: each half a loaf with its scored ears (the grignes open on pale crumb, the ears baked dark), blistered,
// crazed and floured; the break torn, its soft crumb holed and glowing, the crust ring jagged round it. Last the crumbs
// (crisp shaped flecks: crust shards and soft-crumb bits, each inked, never lobes or haze) and their short streaks.
// All still (a Common has no motion: the shop's pop on buy is shared code).
//
// Scale: the two halves run from the foot of the window to the transom, the break a little right of the middle.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, cross, dot, march, norm, normalAt, sub, traceSolid } from '../../art/scene/march';
import { type Pt, type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

/** The colours the shading asks for, parsed once (`hex` parses its string on every call, and these run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));

const W = 560;
const H = 300;
const INK = '#120a08';

// ——— the camera (world units: z up, y away from us; the break at the origin) ———

const BRK_X = 292;
const BRK_Y = 164;
const CAM = camera({ cx: BRK_X, cy: BRK_Y, k: 600, pitch: 0, dist: 9 });

/** Towards the sun: low, behind the window and to the left. */
const SUN = norm([-0.88, 0.3, 0.38]);
/** The shop's dim fill: from in front, above and to the right (the room behind us). */
const FILL = norm([0.5, -1, 0.6]);
/** The sun's pool on the display board, bounced up warm into what faces down and towards us. */
const BOUNCE = norm([0.3, -0.7, -0.65]);
/** The sun's disc on the card. */
const SUN_X = 158;
const SUN_Y = 120;
const SUN_R = 17;

/** The display board's top (world z): the lower half stands on it. */
const BOARD_Z = -2.3;

// ——— the loaf: two halves, each a baguette cut by a torn break ———

/** The loaf's half-width (across, world units) and its height's share of that (a baguette is a little flat). */
const R = 0.56;
const FLAT = 0.84;

interface Half {
  /** The break's middle, and the half's axis away from it (to its far end), across it, and up out of its scored top. */
  o: V3;
  e1: V3;
  e2: V3;
  e3: V3;
  len: number;
  /** How long the far end's taper is. */
  tip: number;
  seed: number;
}
function half(dir: V3, up: V3, gap: number, shift: V3, len: number, tip: number, seed: number): Half {
  const e1 = norm(dir);
  const e3 = norm(addV(up, e1, -dot(up, e1)));
  const e2 = cross(e3, e1);
  return { o: addV(shift, e1, gap), e1, e2, e3, len, tip, seed };
}
/** The halves: the lower one standing on its end on the display board, the upper one up to its pointed end; each
 *  tilted back into the depth so their broken ends come towards us (the snap bends the loaf open towards us). */
const HALVES: Half[] = [
  half([-0.417, 0.707, -0.573], [-0.3, -1, 0.15], 0.5, [-0.06, 0, -0.04], 3.35, 0.45, 1.7),
  half([0.527, 0.707, 0.472], [-0.35, -1, 0.1], 0.5, [0.06, 0, 0.05], 4.43, 1.15, 4.3),
];

/** The scores (grignes) along a half: the first one's distance from the break, the spacing, each one's half-length,
 *  its open width and its slant off the axis. */
const SC0 = 0.42;
const SCD = 0.6;
const SCL = 0.36;
const SCW = 0.07;
const SCA = 0.32;
const SC_C = Math.cos(SCA);
const SC_S = Math.sin(SCA);

/** What the last evaluation of a half found at its point (for the shading). */
interface HalfAt {
  d: number;
  s: number;
  th: number;
  rho: number;
  /** The groove's share (0 off it … 1 its floor), the ear's (0 … 1 its lip), on the broken face (or not). */
  groove: number;
  ear: number;
  face: boolean;
  /** The face's own coordinates (across, up), for its holes. */
  fu: number;
  fv: number;
}
const HA: HalfAt = { d: 9, s: 0, th: 0, rho: 0, groove: 0, ear: 0, face: false, fu: 0, fv: 0 };

/** Where the break's torn surface lies (along the axis) at angle th and radius share rho: the crumb pulled out in a
 *  torn bulge at the middle, the crust ring broken into jagged teeth reaching out past it. */
function cutAt(h: Half, th: number, rho: number): number {
  let c = 0.07 * (fbm(th * 1.7 + h.seed, rho * 2.6 + h.seed, 3) - 0.5) - 0.07 * (1 - rho * rho);
  if (rho > 0.74) {
    const k = smooth(0.74, 0.95, rho);
    const tooth = Math.max(0, Math.sin(th * 6 + h.seed * 3 + 1.3 * Math.sin(th * 3 + h.seed))) ** 2;
    c -= k * (0.06 + 0.12 * hash(Math.floor((th + 4) * 2), Math.floor(h.seed * 7))) * tooth;
  }
  return c;
}

/** A half's distance at p (an approximate field, scaled down to stay under the truth), filling HA. */
function halfSdf(h: Half, p: V3, full: boolean): number {
  const q = sub(p, h.o);
  const s = dot(q, h.e1);
  const a2 = dot(q, h.e2);
  const a3 = dot(q, h.e3);
  const rho = Math.hypot(a2 / R, a3 / (R * FLAT));
  // the profile: full along the body, the far end tapering to a rounded point, a little wander along it
  let f = 1 + 0.025 * Math.sin(s * 3.1 + h.seed);
  const te = s - (h.len - h.tip);
  if (te > 0) f *= Math.max(0, 1 - Math.min(1, te / h.tip) ** 2) ** 0.6;
  let d = (rho - f) * R * FLAT * 0.85;
  d = Math.max(d, (s - h.len) * 0.8);
  // the scores on its top: each a slanted groove opened on the crumb, its one side lifted as an ear
  const th = Math.atan2(a2, a3);
  let groove = 0;
  let ear = 0;
  if (Math.abs(th) < 1.25 && rho < 1.3 && rho > 0.6) {
    const u = th * R;
    const i0 = Math.floor((s - SC0) / SCD);
    for (let i = i0; i <= i0 + 1; i++) {
      const si = SC0 + i * SCD;
      if (i < 0 || si > h.len - 0.35) continue;
      const a = (s - si) * SC_C + u * SC_S;
      if (Math.abs(a) >= SCL) continue;
      const c = -(s - si) * SC_S + u * SC_C;
      const env = Math.sqrt(1 - (a / SCL) ** 2);
      const wv = SCW * env;
      if (Math.abs(c) < wv) groove = Math.max(groove, Math.sqrt(1 - (c / wv) ** 2) * env);
      else if (c > wv && c < wv + 0.11 * env) ear = Math.max(ear, Math.sin((Math.PI * (c - wv)) / (0.11 * env)) * env);
    }
    d += 0.045 * groove - 0.03 * ear;
  }
  // the break
  const dc = (cutAt(h, th, rho) - s) * 0.75;
  const face = dc > d;
  d = Math.max(d, dc);
  if (full) {
    HA.d = d;
    HA.s = s;
    HA.th = th;
    HA.rho = rho;
    HA.groove = groove;
    HA.ear = ear;
    HA.face = face;
    HA.fu = a2;
    HA.fv = a3;
  }
  return d;
}

/** Each half's bound: a capsule round its axis (its parts are measured only near it). */
function bound(h: Half, p: V3): number {
  const q = sub(p, h.o);
  const s = Math.max(-0.25, Math.min(h.len, dot(q, h.e1)));
  return Math.hypot(q[0] - h.e1[0] * s, q[1] - h.e1[1] * s, q[2] - h.e1[2] * s) - R * 1.2;
}
function sdf(p: V3): number {
  let m = 9;
  for (const h of HALVES) {
    const b = bound(h, p);
    m = Math.min(m, b > 0.08 ? b : halfSdf(h, p, false));
  }
  return m;
}

// ——— shading ———

/** Lit by the scene: the shop's cool dim from in front, the sun from behind-left (wrapped a little, a hard terminator),
 *  a hot rim where the surface turns away from us towards it. */
function litBy(alb: RGB, n: V3, d: V3, sunK = 1): RGB {
  const nv = Math.max(0, -dot(n, d));
  const ns = dot(n, SUN);
  let c = mul3(alb, 0.12);
  const f = 0.5 + 0.5 * dot(n, FILL);
  c = add3(c, [alb[0] * 0.2, alb[1] * 0.22, alb[2] * 0.38], 0.9 * f);
  c = add3(c, [alb[0] * 0.6, alb[1] * 0.4, alb[2] * 0.2], 0.8 * Math.max(0, dot(n, BOUNCE)));
  c = add3(c, [alb[0] * 1.5, alb[1] * 1.1, alb[2] * 0.66], sunK * 0.95 * smooth(-0.12, 0.18, ns) * (0.7 + 0.3 * ns));
  c = add3(c, hx('#ffb850'), sunK * 1.5 * (1 - nv) ** 5 * smooth(-0.3, 0.45, ns));
  return c;
}

function shadeCrust(h: Half, n: V3, d: V3, p: V3): RGB {
  const { s, th, groove, ear, rho } = HA;
  const u = th * R;
  // the bake: golden over the body, deeper on the top and towards the ends, the ears' lips near burnt
  const b = fbm(s * 5 + h.seed, u * 5, 3);
  let alb = lerp3(hx('#b86a24'), hx('#e6a64c'), smooth(0.3, 0.75, b));
  alb = lerp3(alb, hx('#9a5018'), 0.35 * smooth(0.3, 1.0, Math.cos(th)) + 0.3 * smooth(h.len - 1.2, h.len, s));
  if (ear > 0) alb = lerp3(alb, hx('#6a3010'), 0.75 * smooth(0.3, 0.95, ear));
  // blisters: tiny dark-ringed bubbles in the crust, a light dot on each
  const gi = Math.floor(s * 26);
  const gj = Math.floor(u * 26);
  if (hash(gi + Math.floor(h.seed * 9), gj) > 0.92) {
    const bd = Math.hypot(s * 26 - gi - 0.5, u * 26 - gj - 0.5);
    if (bd < 0.32) alb = mul3(alb, 0.6);
    else if (bd < 0.42) alb = add3(alb, hx('#ffe0a0'), 0.25);
  }
  // the crazing: a fine net of crackle on the crust
  const cr = Math.abs(fbm(s * 11 + 3, u * 11 + h.seed, 3) - 0.5);
  if (cr < 0.011 && groove === 0) alb = mul3(alb, 0.72);
  // flour: in the grooves and dusted on the shoulders, crisp-edged patches
  const fl = fbm(s * 4 + 9, u * 4 - h.seed, 3);
  if (groove > 0) {
    // the groove opened on the crumb: pale, toasted at its edges, floured
    alb = lerp3(hx('#b87a34'), hx('#e8c080'), smooth(0.05, 0.7, groove));
    if (fl > 0.58) alb = lerp3(alb, hx('#f8e8cc'), 0.35);
  } else if (fl > 0.7 && rho > 0.75) alb = lerp3(alb, hx('#e8d0a8'), 0.35 * smooth(0.7, 0.73, fl));
  let c = litBy(alb, n, d);
  // the groove's crumb: open to the light, warm, its floor brightest; the ear's lip catching the sun
  if (groove > 0) c = add3(c, hx('#d89850'), 0.12 + 0.18 * groove);
  if (ear > 0.6) c = add3(c, hx('#ffc060'), 0.6 * smooth(0.6, 0.95, ear) * smooth(-0.2, 0.4, dot(n, SUN)));
  // a soft sheen on the crust from the shop's window behind us
  const hv = norm(sub(FILL, d));
  c = add3(c, hx('#a8b8ff'), 0.12 * Math.max(0, dot(n, hv)) ** 18);
  // the dawn's cool in the shade, high up
  c = add3(c, hx('#2a3a7a'), 0.2 * smooth(0.1, -0.6, dot(n, SUN)) * smooth(0, 2.2, p[2]));
  return c;
}

/** The soft crumb at the break: cream, holed (each alveolus a crisp dark pocket with a lit lip), torn into strands, and
 *  glowing from the sun behind shining through it: the brightest read in the window. */
function shadeFace(h: Half, n: V3, d: V3): RGB {
  const { fu, fv, rho } = HA;
  let alb = lerp3(hx('#f2d6a0'), hx('#fff2d0'), fbm(fu * 9 + h.seed, fv * 9, 3));
  // the holes
  const G = 0.13;
  const gi = Math.floor(fu / G);
  const gj = Math.floor(fv / G);
  let hole = 0;
  let lip = 0;
  for (let j = gj - 1; j <= gj + 1; j++) {
    for (let i = gi - 1; i <= gi + 1; i++) {
      const hs = hash(i * 7 + Math.floor(h.seed * 13), j * 5 + 11);
      if (hs < 0.2) continue;
      const cx = (i + 0.2 + 0.6 * hash(i, j + 3)) * G;
      const cy = (j + 0.2 + 0.6 * hash(i + 5, j)) * G;
      const rr = G * (0.14 + 0.42 * hash(i + 9, j + 9) ** 1.4) * (1.05 - 0.3 * rho);
      const el = 0.7 + 0.8 * hash(i + 2, j + 7);
      const dd = Math.hypot((fu - cx) * el, (fv - cy) / el);
      if (dd < rr) hole = Math.max(hole, smooth(rr, rr * 0.7, dd));
      else if (dd < rr * 1.35 && fv - cy > 0) lip = Math.max(lip, 1 - (dd - rr) / (rr * 0.35));
    }
  }
  alb = lerp3(alb, hx('#6a3c18'), 0.9 * hole);
  let c = litBy(alb, n, d, 0.7);
  // the sun shining through it: warm white, strongest on the side towards the sun and thinnest at the torn edge
  const sunSide = smooth(-1, 1, -(dot(h.e2, SUN) * HA.fu + dot(h.e3, SUN) * HA.fv) / R);
  c = add3(c, mul3(lerp3(hx('#ffd890'), hx('#fff4d8'), 0.5), 1 - 0.85 * hole), 0.9 + 0.6 * sunSide);
  // white-hot where the sun comes through thinnest, at the middle of the torn bulge
  c = add3(c, hx('#ffffff'), (1 - hole) * 0.9 * smooth(0.75, 0.1, rho));
  // the crust ring's inner lip: a hot rim of sun where the crumb meets it
  c = add3(c, hx('#ffc060'), 0.9 * smooth(0.7, 0.86, rho));
  c = add3(c, hx('#ffffff'), 0.5 * lip);
  return c;
}

function shade(hi: number, p: V3, d: V3): Sample {
  const h = HALVES[hi];
  const n = normalAt((pp) => halfSdf(h, pp, false), p, 0.003);
  halfSdf(h, p, true);
  const base = hi * 3;
  if (HA.face) {
    // the crust ring round the break: the crust's own colour, broken; inside it the soft crumb
    if (HA.rho > 0.86) return { id: base + 1, c: add3(litBy(hx('#7a3c12'), n, d), hx('#ff9a30'), 0.35) };
    return { id: base + 3, c: shadeFace(h, n, d) };
  }
  return { id: HA.groove > 0.08 ? base + 2 : base + 1, c: shadeCrust(h, n, d, p) };
}

/** The inks: the silhouette bold, between the halves as bold, the break's edge firm, the scores' edges fine. */
function inkW(a: number, b: number): number {
  if (!a || !b) return 3.2;
  const ga = Math.floor((a - 1) / 3);
  const gb = Math.floor((b - 1) / 3);
  if (ga !== gb) return 3;
  if (a % 3 === 0 || b % 3 === 0) return 2.2;
  return 0.8;
}

function paintLoaf(ctx: Ctx): void {
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    const d = CAM.ray(x, y);
    const t = march(sdf, eye, d, 6, 14, 0.0015, 110);
    if (t < 0) return null;
    const p = addV(eye, d, t);
    // the nearer half here
    const a = halfSdf(HALVES[0], p, false);
    const b = halfSdf(HALVES[1], p, false);
    return shade(a < b ? 0 : 1, p, d);
  };
  traceSolid(ctx, { x: 120, y: 30, w: 380, h: 270 }, 2, sample, inkW, hex(INK), 70);
}

// ——— the window: the dawn street through the glazing, the shopfront's bars, the sill and the display board ———

/** The glazing: the panes' left and right edges (card x), the transom bar and the sill (card y). */
const PANES: [number, number][] = [
  [26, 198],
  [208, 374],
  [384, 540],
];
const TRANSOM0 = 58;
const TRANSOM1 = 68;
const SILL0 = 232;
const SILL1 = 244;

/** The houses opposite: each HOUSE_W wide, its eave's height on the card from its index. */
const HOUSE_W = 112;
const houseOf = (x: number): number => Math.floor((x + 30) / HOUSE_W);
const eaveOf = (hi: number): number => 156 + 12 * (hash(hi, 3) - 0.5);

/** The rooftops' line opposite (card y at x): each house's mansard (a steep lower slope, then flat), and chimneys. */
function roofAt(x: number): number {
  const hi = houseOf(x);
  const u = (x + 30 - hi * HOUSE_W) / HOUSE_W;
  const eave = eaveOf(hi);
  const rise = 16 + 6 * hash(hi, 4);
  let y = eave - rise * smooth(0, 0.1, u) * smooth(1, 0.9, u);
  // chimney stacks on the ridges, each with its pots
  for (const [cx, w, ht] of [
    [62, 10, 14],
    [118, 7, 10],
    [246, 12, 15],
    [330, 8, 11],
    [452, 11, 14],
    [505, 7, 10],
  ] as [number, number, number][]) {
    if (Math.abs(x - cx) < w / 2) y = Math.min(y, eaveOf(houseOf(cx)) - 20 - ht);
    if (Math.abs(x - cx + w * 0.22) < 1.5 || Math.abs(x - cx - w * 0.22) < 1.5) y = Math.min(y, eaveOf(houseOf(cx)) - 24 - ht);
  }
  return y;
}

/** The far rooftops' line (a row behind the houses opposite): low roofs, a dome and a spire. */
function farRoofAt(x: number): number {
  let y = 134 + 3 * Math.sin(x * 0.09) + 2 * Math.sin(x * 0.23 + 1);
  // a church's dome with its lantern
  const dd = (x - 352) / 26;
  if (Math.abs(dd) < 1) y = Math.min(y, 128 - 14 * Math.sqrt(1 - dd * dd));
  if (Math.abs(x - 352) < 2.5) y = Math.min(y, 108);
  // a spire
  if (Math.abs(x - 478) < 9) y = Math.min(y, 132 - 30 * (1 - Math.abs(x - 478) / 9));
  return y;
}

/** The street outside at a point of the card (seen through the glass). */
function outside(x: number, y: number): RGB {
  const sd = Math.hypot(x - SUN_X, y - SUN_Y);
  const ry = roofAt(x);
  if (y < ry) {
    // the dawn sky: gold at the rooftops round the sun, rose above, a deep blue-violet high up
    const k = smooth(150, 30, y);
    let c = lerp3(hx('#ffb468'), hx('#d47a86'), smooth(0, 0.5, k));
    c = lerp3(c, hx('#38407e'), smooth(0.4, 1, k));
    c = add3(c, hx('#ffb050'), 0.9 * Math.exp(-sd / 55));
    c = add3(c, hx('#ff9a50'), 0.35 * Math.exp(-sd / 160));
    // a few thin clouds lit gold underneath
    const cl = fbm(x * 0.012, y * 0.06 + 2, 3);
    if (cl > 0.6 && y < ry - 14) c = lerp3(c, lerp3(hx('#ffc890'), hx('#8a5a7a'), smooth(SUN_Y - 60, 30, y)), 0.55 * smooth(0.6, 0.64, cl));
    if (sd < SUN_R) c = lerp3(hx('#ffffff'), hx('#ffe6a0'), smooth(SUN_R * 0.5, SUN_R, sd));
    // the far rooftops beyond, a row back: paler in the morning's haze, a dome and a spire among them, rimmed gold
    const fr = farRoofAt(x);
    if (y > fr) {
      c = lerp3(hx('#a07898'), hx('#8a6a90'), smooth(fr, fr + 20, y));
      c = add3(c, hx('#ffa860'), 0.5 * Math.exp(-sd / 90));
      c = add3(c, hx('#ffc070'), 0.9 * smooth(fr + 1.6, fr, y) * Math.exp(-Math.abs(x - SUN_X) / 160));
    }
    return c;
  }
  const hi = houseOf(x);
  const eave = eaveOf(hi);
  const u = (x + 30 - hi * HOUSE_W) / HOUSE_W;
  let c: RGB;
  if (y < eave) {
    // the mansard: slate-grey zinc, its ribs, a dormer in its middle; the sun's rim along its top
    c = lerp3(hx('#3a3a62'), hx('#2a2a4a'), smooth(ry, eave, y));
    if (Math.floor(x / 4) % 2 === 0) c = mul3(c, 0.9);
    if (Math.abs(u - 0.5) < 0.06 && y > eave - 13) c = Math.abs(u - 0.5) < 0.035 && y > eave - 10 ? hx('#5a5a90') : hx('#46467a');
    if (Math.abs(u - 0.5) < 0.035 && y > eave - 10 && hash(hi, 8) > 0.6) c = hx('#ffb868');
  } else {
    // the façade, in its own shade: cool violet, the stone's courses faint
    c = lerp3(hx('#4c4678'), hx('#282646'), smooth(eave, 232, y));
    if (Math.floor((y - eave) / 6) % 2 === 0) c = mul3(c, 0.97);
    // tall French windows, three to a house, in two floors: shutters, a lit one here and there, a balcony's rail
    const wcol = Math.floor(u * 3);
    const wcx = (wcol + 0.5) / 3;
    const dx = (u - wcx) * HOUSE_W;
    for (const [y0, y1] of [
      [eave + 8, eave + 34],
      [eave + 44, eave + 70],
    ] as [number, number][]) {
      if (y > y0 && y < y1 && Math.abs(dx) < 7) {
        const lit = hash(hi * 3 + wcol, Math.floor(y0)) > 0.8;
        c = lit ? lerp3(hx('#ffc878'), hx('#ff9040'), (y - y0) / (y1 - y0)) : lerp3(hx('#7078b0'), hx('#2a2c50'), (y - y0) / (y1 - y0));
        if (Math.abs(dx) < 0.7 || Math.abs(y - (y0 + 9)) < 0.6) c = mul3(c, 0.45);
      } else if (y > y0 && y < y1 && Math.abs(dx) < 11.5) {
        // the shutters, louvred
        c = Math.floor(y) % 3 === 0 ? hx('#2e3058') : hx('#3c4070');
      }
      // the window's head moulding and the balcony's rail
      if (Math.abs(y - y0) < 1 && Math.abs(dx) < 9) c = hx('#7a6c98');
      if (Math.abs(y - (y1 - 6)) < 0.7 && Math.abs(dx) < 13) c = hx('#14142a');
      if (y > y1 - 6 && y < y1 && Math.abs(dx) < 13 && Math.floor(x) % 3 === 0) c = hx('#14142a');
    }
    // the cornices under each floor: a thin ledge catching the sky's light, its shadow under it
    for (const cy of [eave, eave + 40]) {
      if (y >= cy && y < cy + 1.6) c = hx('#8c7cac');
      else if (y >= cy + 1.6 && y < cy + 3.5) c = mul3(c, 0.7);
    }
    // the party walls between the houses (a darker seam)
    if (u < 0.015 || u > 0.985) c = mul3(c, 0.7);
  }
  // the house's corner towards the sun catching it warm; the far side cooler and darker
  if (u < 0.035 && y > eave) c = add3(c, hx('#ff9a58'), 0.45 * smooth(0.035, 0, u) * Math.exp(-Math.abs(x - SUN_X) / 200));
  c = lerp3(c, mul3(hx('#1e1e40'), 1), 0.3 * smooth(250, 560, x));
  // the low sun's glare in the morning haze, warming the façades nearest it
  c = add3(c, hx('#ff9a60'), 0.3 * Math.exp(-Math.hypot(x - SUN_X, y - SUN_Y) / 110));
  // the sun behind them rims their top edges
  c = add3(c, hx('#ffb060'), 1.1 * smooth(ry + 2.5, ry, y) * (0.5 + 0.5 * Math.exp(-Math.abs(x - SUN_X) / 120)));
  // the street's own shopfronts at the foot, darker
  if (y > 218) c = lerp3(c, hx('#16142a'), 0.6);
  // the haze of the morning between us and them
  return lerp3(c, hx('#c08a98'), 0.12);
}

/** The pool of sun on the display board (in front of the window): the panes' light thrown down and towards us,
 *  sheared to the right, the bars' shadows across it. */
function poolAt(x: number, y: number): number {
  if (y < SILL1) return 0;
  const t = (y - SILL1) / (H - SILL1);
  // each pane's light lands shifted right the further it falls
  const sx = x - 30 - t * 120;
  let k = 0;
  for (const [a, b] of PANES) {
    if (sx > a + 6 && sx < b - 6) k = 1;
  }
  // the light's falloff, brightest where the low sun's beam comes down
  return k * (0.35 + 0.65 * smooth(120, 330, x - t * 60)) * smooth(H + 40, SILL1, y) * smooth(560, 470, x);
}

function windowPx(x: number, y: number, o: Float32Array): void {
  let c: RGB;
  if (y < 10) {
    // the shop's soffit, dark
    c = lerp3(hx('#140e12'), hx('#24181a'), y / 10);
  } else if (y >= SILL0 && y < SILL1) {
    // the sill: painted wood, its top edge in the sun
    c = lerp3(hx('#2a3a2e'), hx('#122018'), (y - SILL0) / (SILL1 - SILL0));
    c = add3(c, hx('#ffb860'), 0.9 * smooth(SILL0 + 3, SILL0, y) * smooth(60, 300, x) * smooth(560, 420, x));
  } else if (y >= SILL1) {
    // the display board: dark oiled oak, its grain running across, the sun's pool on it
    const g = fbm(x * 0.02, y * 0.4, 3);
    c = lerp3(hx('#1e1410'), hx('#36241a'), g);
    if (Math.abs(fbm(x * 0.006 + 3, y * 0.25, 2) - 0.5) < 0.02) c = mul3(c, 0.7);
    let pk = poolAt(x, y);
    // the loaf's own shadow on the board: the point here traced back towards the sun
    const d = CAM.ray(x, y);
    const t = (BOARD_Z - CAM.eye[2]) / d[2];
    const bp = addV(CAM.eye, d, t);
    if (bp[1] < 4.5 && march(sdf, bp, SUN, 0.03, 9, 0.004, 70) > 0) pk *= 0.1;
    else pk *= 1 + 0.6 * Math.exp(-Math.hypot(x - 250, y - 285) / 90);
    if (pk < 0.12 && bp[1] < 4.5 && poolAt(x, y) > 0) c = mul3(c, 0.6);
    c = add3(c, mul3(lerp3(hx('#ff9a40'), hx('#ffe0a0'), Math.min(1, pk)), 1), 1.3 * pk);
    // the bars' shadows across it: the board between the pool's patches near black
    if (poolAt(x, y) === 0) c = mul3(c, 0.6);
    // the board's front edge: a worn, lit arris
    if (y > 296) c = lerp3(c, hx('#120a08'), 0.6);
  } else {
    // the glazing: the panes (the street through them) and the bars (dark green, the sun rimming their left edges)
    let inPane = false;
    const y0 = y < TRANSOM0 ? 10 : TRANSOM1;
    const y1 = y < TRANSOM0 ? TRANSOM0 : SILL0;
    if (y >= TRANSOM0 && y < TRANSOM1) inPane = false;
    else {
      for (const [a, b] of PANES) if (x > a && x < b && y > y0 + 1 && y < y1 - 1) inPane = true;
    }
    if (inPane) {
      c = outside(x, y);
      // the glass's own sheen: two crisp diagonal glints in a pane
      const gq = x + y * 0.6;
      if ((gq > 440 && gq < 447) || (gq > 452 && gq < 455) || (gq > 128 && gq < 132)) c = add3(c, hx('#ffffff'), 0.12);
    } else {
      // the bars: painted dark green wood, in shade, the sun catching their edges towards it
      c = lerp3(hx('#16281e'), hx('#0c1810'), smooth(0, 300, y));
      let edge = 0;
      for (const [a, b] of PANES) {
        if (x >= b && x < b + 2.5) edge = Math.max(edge, 1 - (x - b) / 2.5);
        if (x <= a && x > a - 2) edge = Math.max(edge, 0.4);
      }
      if (y >= TRANSOM1 && y < TRANSOM1 + 2.5) edge = Math.max(edge, 0.8);
      c = add3(c, hx('#ffb050'), 1.6 * edge * Math.exp(-Math.abs(x - SUN_X) / 300));
      // the paint's own green, a little lighter on the bars' faces
      c = add3(c, hx('#2a5a40'), 0.35 * (1 - edge));
      // a gilt pinstripe along the transom bar
      if (y > TRANSOM0 + 4 && y < TRANSOM0 + 5.2) c = hx('#a8782a');
    }
  }
  put(o, c);
}

/** The shop's name in gilt on the transom glass, read from inside (mirrored): each letter gold leaf, its edge inked and
 *  lit by the sun through it. */
function lettering(ctx: Ctx): void {
  ctx.save();
  ctx.beginPath();
  for (const [a, b] of PANES) ctx.rect(a, 10, b - a, TRANSOM0 - 10);
  ctx.clip();
  ctx.translate(W / 2, 46);
  ctx.scale(-1, 1);
  ctx.globalAlpha = 0.58;
  ctx.font = 'bold 32px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const text = 'BOULANGERIE';
  // (spaced out across the transom)
  const sp = 40;
  const n = text.length;
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * sp;
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;
    ctx.strokeText(text[i], x, 0);
    const g = ctx.createLinearGradient(0, -26, 0, 2);
    g.addColorStop(0, '#e8c880');
    g.addColorStop(0.45, '#b07a2a');
    g.addColorStop(1, '#5a3a12');
    ctx.fillStyle = g;
    ctx.fillText(text[i], x, 0);
  }
  ctx.restore();
}

/** The crumbs that fell: a trail across the display board into the sun's pool, each a fleck with its shadow. */
function fallenCrumbs(ctx: Ctx): void {
  ctx.save();
  for (let i = 0; i < 40; i++) {
    const t = i / 39;
    const x = 40 + t * 480 + 16 * (hash(i, 71) - 0.5);
    if (Math.abs(x - 210) < 34) continue;
    const y = 262 + 22 * Math.sin(t * 3.2 + 0.4) + 10 * (hash(i, 72) - 0.5);
    const s = 1.4 + 2.6 * hash(i, 73) * (1 - 0.4 * t);
    const lit = poolAt(x, y);
    // its shadow, thrown towards us and the right
    ctx.fillStyle = rgba('#0a0604', 0.55);
    ctx.beginPath();
    ctx.ellipse(x + s * 0.9, y + s * 0.4, s * 1.3, s * 0.5, 0.2, 0, Math.PI * 2);
    ctx.fill();
    fleck(ctx, x, y, s, hash(i, 74) * 6, hash(i, 75) > 0.55 ? 'crust' : 'soft', i + 300, 0.45 + 0.6 * lit);
  }
  ctx.restore();
}

// ——— the crumbs in the air ———

type Kind = 'crust' | 'soft';

/** One crumb: an irregular shard (crust: dark gold, its sun side rimmed gold; soft: cream, glowing), inked. `lit`
 *  scales its light (backlit in the air, dimmer in the shop). */
function fleck(ctx: Ctx, x: number, y: number, s: number, rot: number, kind: Kind, seed: number, lit = 1): void {
  const pts: Pt[] = [];
  const nv = kind === 'crust' ? 5 + Math.floor(hash(seed, 1) * 2) : 6 + Math.floor(hash(seed, 1) * 3);
  for (let i = 0; i < nv; i++) {
    const a = rot + (i / nv) * Math.PI * 2 + 0.4 * (hash(seed, i + 2) - 0.5);
    const r = s * (kind === 'crust' ? 0.55 + 0.6 * hash(seed, i + 20) : 0.7 + 0.35 * hash(seed, i + 20));
    // (a crust shard is flat and long: squashed across its turn)
    const sq = kind === 'crust' ? 0.55 : 0.85;
    const lx = Math.cos(a - rot) * r;
    const ly = Math.sin(a - rot) * r * sq;
    pts.push([x + lx * Math.cos(rot) - ly * Math.sin(rot), y + lx * Math.sin(rot) + ly * Math.cos(rot)]);
  }
  const path = (dx = 0, dy = 0): void => {
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px + dx, py + dy) : ctx.moveTo(px + dx, py + dy)));
    ctx.closePath();
  };
  // the sun is up and to the left of everything here: its side lit
  const [tx, ty] = [-0.8, -0.6];
  path();
  ctx.lineWidth = s > 3 ? 1.3 : 0.9;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = kind === 'crust' ? mixLit('#7a3c12', lit) : mixLit('#c89a5a', lit);
  ctx.fill();
  ctx.save();
  path();
  ctx.clip();
  path(-tx * s * 0.45, -ty * s * 0.45);
  ctx.fillStyle = kind === 'crust' ? mixLit('#d88a34', lit) : mixLit('#ffe8b8', lit);
  ctx.fill();
  ctx.restore();
  // the hot rim on its sun side
  if (s > 1.6) {
    ctx.save();
    path();
    ctx.clip();
    path();
    ctx.lineWidth = Math.max(1, s * 0.35);
    ctx.strokeStyle = kind === 'crust' ? rgba('#ffc860', 0.9 * Math.min(1, lit)) : rgba('#fff6e0', 0.95 * Math.min(1, lit));
    ctx.save();
    ctx.translate(-tx * s * 0.25, -ty * s * 0.25);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }
}
/** A colour scaled by the light on it (as '#rrggbb'). */
function mixLit(h: string, k: number): string {
  const [r, g, b] = hx(h).map((v) => Math.max(0, Math.min(255, Math.round(v * k))));
  return `rgb(${r}, ${g}, ${b})`;
}

/** A crumb's streak behind it, back along its flight: a crisp tapered sliver of light, never a blur. */
function streak(ctx: Ctx, x: number, y: number, s: number, dx: number, dy: number, len: number): void {
  const l = Math.hypot(dx, dy) || 1;
  const ux = dx / l;
  const uy = dy / l;
  const w = s * 0.45;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba('#ffb850', 0.42);
  ctx.beginPath();
  ctx.moveTo(x - uy * w, y + ux * w);
  ctx.lineTo(x - ux * len, y - uy * len);
  ctx.lineTo(x + uy * w, y - ux * w);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The burst: crust shards and soft-crumb bits flung out of the break across the loaf's axis (both ways, the most
 *  towards us and the sun), the trail arcing up and left, and the last crumb flying furthest. */
function burst(ctx: Ctx): void {
  // the loaf's axis on the card through the break (from the lower half up to the upper one) and across it
  const ax = 0.72;
  const ay = -0.69;
  const items: [number, number, number, number, Kind, number][] = [];
  for (let i = 0; i < 50; i++) {
    const side = hash(i, 1) > 0.42 ? -1 : 1;
    // across the axis, spread a little either way
    const spread = (hash(i, 2) - 0.5) * 1.3;
    const ca = Math.cos(spread);
    const sa = Math.sin(spread);
    const px = -ay * side;
    const py = ax * side;
    const dx = px * ca - py * sa;
    const dy = px * sa + py * ca;
    const r = 34 + 110 * hash(i, 3) ** 1.3;
    const x = BRK_X + dx * r + ax * 10 * (hash(i, 4) - 0.5);
    const y = BRK_Y + dy * r + ay * 10 * (hash(i, 4) - 0.5);
    const s = (2.6 + 8.5 * hash(i, 5) ** 1.6) * (1.25 - 0.45 * (r / 144));
    items.push([x, y, s, hash(i, 6) * 6, hash(i, 7) > 0.45 ? 'crust' : 'soft', i]);
  }
  // the near ones right at the break, small and many
  for (let i = 0; i < 5; i++) {
    const a = hash(i, 11) * Math.PI * 2;
    const r = 12 + 22 * hash(i, 12);
    items.push([BRK_X + Math.cos(a) * r, BRK_Y + Math.sin(a) * r * 0.8, 3 + 3.5 * hash(i, 13), hash(i, 14) * 6, hash(i, 15) > 0.4 ? 'crust' : 'soft', 100 + i]);
  }
  for (const [x, y, s, rot, kind, seed] of items) {
    const dx = x - BRK_X;
    const dy = y - BRK_Y;
    if (s > 2.4) streak(ctx, x, y, s, dx, dy, Math.min(30, 4 + s * 2.6));
    fleck(ctx, x, y, s, rot, kind, seed, 1.15);
    // the sun glinting off a few, backlit
    if (hash(seed, 9) > 0.8) glint(ctx, x - s * 0.4, y - s * 0.4, 3 + s * 0.6);
  }
  // the trail: an arc of crumbs up and left from the break, each smaller than the last, to the last crumb
  const P0: Pt = [BRK_X - 40, BRK_Y - 34];
  const C: Pt = [196, 58];
  const P1: Pt = [94, 94];
  const at = (t: number): Pt => [
    (1 - t) ** 2 * P0[0] + 2 * t * (1 - t) * C[0] + t * t * P1[0],
    (1 - t) ** 2 * P0[1] + 2 * t * (1 - t) * C[1] + t * t * P1[1],
  ];
  for (let i = 0; i < 8; i++) {
    const t = 0.08 + (i / 8) * 0.8;
    const [x, y] = at(t);
    const [x2, y2] = at(t + 0.02);
    const s = 6.5 - 2.5 * t + 0.8 * hash(i, 31);
    streak(ctx, x, y, s, x - x2, y - y2, 6 + s * 2.2);
    fleck(ctx, x, y, s, hash(i, 32) * 6, i % 3 === 0 ? 'soft' : 'crust', 200 + i, 1.3);
    if (i % 3 === 2) glint(ctx, x - s * 0.4, y - s * 0.4, 4 + s * 0.6);
  }
  // the last crumb: the biggest out here, its long streak back along the arc, a glint on it
  const [lx, ly] = P1;
  const [bx, by] = at(0.9);
  streak(ctx, lx, ly, 13, lx - bx, ly - by, 56);
  fleck(ctx, lx, ly, 12, 0.7, 'crust', 77, 1.4);
  glint(ctx, lx - 4, ly - 4, 16);
}

/** A crisp four-pointed glint of the sun. */
function glint(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba('#fff4d0', 0.9);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    const rr = i % 2 ? r * 0.2 : r;
    const gx = x + Math.cos(a) * rr;
    const gy = y + Math.sin(a) * rr;
    if (i) ctx.lineTo(gx, gy);
    else ctx.moveTo(gx, gy);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The glow where the sun shines through the break's crumb (small, round the faces, under the crumbs). */
function breakGlow(ctx: Ctx): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(BRK_X, BRK_Y, 4, BRK_X, BRK_Y, 70);
  g.addColorStop(0, rgba('#fff0c0', 0.4));
  g.addColorStop(0.4, rgba('#ffc060', 0.16));
  g.addColorStop(1, rgba('#ff9a40', 0));
  ctx.fillStyle = g;
  ctx.fillRect(BRK_X - 70, BRK_Y - 70, 140, 140);
  ctx.restore();
}

const L = keyLight({ x: SUN_X, y: SUN_Y, col: '#ffac48', reach: 320, dark: '#0a0812', fill: '#2a3262', hot: '#fff4d0', rimCol: '#ffc870' });

function back(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, windowPx);
  lettering(ctx);
  L.surround(ctx, 0.62);
  L.bloom(ctx, 0.3, 55);
  // where the lower half stands on the board: a firm contact shadow
  const [bx, by] = CAM.proj(addV(HALVES[0].o, HALVES[0].e1, HALVES[0].len - 0.1));
  L.contact(ctx, bx, by + 6, 40, 8, 0.9);
  fallenCrumbs(ctx);
}

export const CRUMBS_CARD: CardSceneSpec = {
  id: 'crumbs',
  frame: 'window',
  motion: 'still',
  focus: { x: BRK_X, y: BRK_Y, r: 110 },
  budget: 1.5 * 1048576,
  layers: [
    { id: 'back', draw: (ctx) => back(ctx) },
    {
      id: 'loaf',
      draw: (ctx) => {
        paintLoaf(ctx);
        breakGlow(ctx);
        burst(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.1, cool: 0.25, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.4, 0.45),
};

registerCardScene(CRUMBS_CARD);
