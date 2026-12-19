// Tied Laces' card (Common: a still; Common batch 26, the gate's TL2, the conkers). The card ties two feet together so
// that a smack on one lands on the other too, so the picture is two conkers tied on one red shoelace: in a school
// playground in autumn a pizza peel has just smacked the left conker and cracked it (a chip knocked out of its shell,
// cracks running from it, shell flying), and the right one, yanked up by the lace's bow between them, has cracked too
// round the lace's hole. Two bursts of shell. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the low autumn sun behind, just above the hedge at the
// right. It rims both conkers gold on their far sides, glints on the lace and the peel's top edge, throws the
// railings' long shadows at us across the grass and the tarmac and lies in warm stripes between them; the sky's cool
// blue is the fill on everything facing us (the conkers' hard window speculars).
//
// Far to near: the sky (crisp cloud streaks lit gold under, the sun's disc), autumn trees in rust and gold (leaf by
// leaf, glowing where the sun shines through), the school's brick end with its tall windows, the hedge, the grass
// beyond the railings, the black iron railings (spear tops, rails), the tarmac with a painted hopscotch, leaves and
// two split husks. Traced pixel by pixel with march.ts as solids and inked: the two conkers (glossy, grained, each with
// its pale eye; the chips show the cream flesh, inked) and the peel (beech, its blade's grain and scorches, a bevel).
// The lace, its bow and the bursts are drawn over them, inked.
//
// Scale: the conkers and their bow about three quarters of the clear band's height.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type Sample, type V3, camera, cross, dot, march, norm, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth } from '../../art/scene/pixels';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#120a0c';
/** Colours parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);

// ——— the camera (world units: z up, y away from us) ———

const CAM = camera({ cx: 290, cy: 165, k: 600, pitch: 0, dist: 6 });
const EYE = CAM.eye;

/** The sun, low behind at the right: where it shows (card units) and its direction from the conkers. */
const SUN = { x: 506, y: 168, r: 15 };
const SUN_D: V3 = norm([0.6, 0.72, 0.2]);
/** The sky's cool fill, from in front, up on the left (behind us), and the tarmac's warm bounce from below. */
const SKY_D: V3 = norm([-0.45, -0.75, 0.5]);
/** The side the sun rims (to the right and up, a little behind): its gold edge on every form. */
const RIM_D: V3 = norm([0.85, 0.2, 0.5]);

/** A conker: its centre, its radii, its eye's direction (the pale scar), the lace's hole, its chip (where it cracked). */
interface Conker {
  c: V3;
  r: V3;
  eye: V3;
  hole: V3;
  chip: V3;
  chipR: number;
  seed: number;
}
/** The bow's middle (world, at y = 0) and on the card. */
const KNOT: V3 = [0.06, 0, 1.02];
const KNOT_S = CAM.proj(KNOT);
const C1: Conker = {
  c: [-0.8, 0, -0.16],
  r: [0.57, 0.53, 0.54],
  eye: norm([0.55, -0.55, -0.62]),
  hole: [0, 0, 0],
  chip: norm([-0.38, -0.86, -0.24]),
  chipR: 0.42,
  seed: 3,
};
const C2: Conker = {
  c: [0.8, 0.12, 0.26],
  r: [0.53, 0.5, 0.52],
  eye: norm([0.45, -0.5, -0.75]),
  hole: [0, 0, 0],
  chip: [0, 0, 0],
  chipR: 0.4,
  seed: 7,
};
// the lace runs from each conker's hole to the bow; the right one cracked round its hole, where the lace yanked it
for (const C of [C1, C2]) C.hole = norm([KNOT[0] - C.c[0], KNOT[1] - C.c[1], KNOT[2] - C.c[2]]);
// the right one's hole turned towards us (its lace drawn over it), so its cracked crown shows
C2.hole = norm([C2.hole[0], C2.hole[1] - 0.95, C2.hole[2]]);
C2.chip = C2.hole;
/** A conker's point on its surface in direction d (card units), and the lace's way out on its far side. */
const onConker = (C: Conker, d: V3): [number, number] => CAM.proj([C.c[0] + d[0] * C.r[0], C.c[1] + d[1] * C.r[1], C.c[2] + d[2] * C.r[2]]);

function conkerD(C: Conker, p: V3): number {
  const qx = (p[0] - C.c[0]) / C.r[0];
  const qy = (p[1] - C.c[1]) / C.r[1];
  const qz = (p[2] - C.c[2]) / C.r[2];
  const l = Math.sqrt(qx * qx + qy * qy + qz * qz);
  // an ellipsoid (a bound good enough to march), a little lumpy
  return (l - 1 - 0.018 * Math.sin(qx * 5 + C.seed) * Math.sin(qz * 4 + C.seed)) * 0.5;
}

/** The parts: 1 the left conker, 2 the right one. */
const D = [0, 0];
function nearest(p: V3): void {
  const a = conkerD(C1, p);
  const b = conkerD(C2, p);
  D[0] = Math.min(a, b);
  D[1] = a < b ? 1 : 2;
}
const sdf = (p: V3): number => {
  nearest(p);
  return D[0];
};
function normalAtP(p: V3): V3 {
  const e = 0.0015;
  const a = sdf([p[0] + e, p[1] - e, p[2] - e]);
  const b = sdf([p[0] - e, p[1] - e, p[2] + e]);
  const c = sdf([p[0] - e, p[1] + e, p[2] - e]);
  const d = sdf([p[0] + e, p[1] + e, p[2] + e]);
  return norm([a - b - c + d, -a - b + c + d, -a + b - c + d]);
}

/** Where a surface direction nl lies round an axis ax: [its angle from the axis, its angle round it]. */
function polar(nl: V3, ax: V3): [number, number] {
  const up: V3 = Math.abs(ax[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const t1 = norm(cross(ax, up));
  const t2 = cross(ax, t1);
  return [Math.acos(Math.max(-1, Math.min(1, dot(nl, ax)))), Math.atan2(dot(nl, t2), dot(nl, t1))];
}
/** The angle a minus b wrapped to −π…π. */
const wrap = (a: number): number => a - TAU * Math.round(a / TAU);

/** The chip's jagged edge at angle φ round it (angles from its middle): a crisp sawtooth, each tooth its own size. */
function chipEdge(C: Conker, phi: number): number {
  const n = 9;
  const f = ((phi / TAU + 1) % 1) * n;
  const k = Math.floor(f);
  const t = f - k;
  const tooth = 0.05 + 0.07 * hash(k, C.seed);
  return C.chipR + (0.5 - Math.abs(t - 0.5)) * 2 * tooth - 0.04 * hash(k + 3, C.seed);
}

/** A conker's crack lines: rays from its chip, wandering, each its own length; [how near a crack (0…1), its side]. */
function crackAt(C: Conker, rho: number, phi: number): number {
  let best = 0;
  for (let k = 0; k < 6; k++) {
    const a0 = (k / 6) * TAU + 0.6 * hash(k, C.seed + 20);
    const L = C.chipR + 0.35 + 0.55 * hash(k, C.seed + 21);
    if (rho > L) continue;
    const a = a0 + 0.1 * Math.sin(rho * 17 + k * 2.3) + 0.05 * Math.sin(rho * 41 + k);
    const across = Math.abs(wrap(phi - a)) * Math.sin(rho);
    const w = 0.03 * (1 - 0.65 * smooth(C.chipR, L, rho));
    best = Math.max(best, smooth(w, w * 0.35, across));
    // a branch off the longer cracks
    if (L > C.chipR + 0.6 && rho > C.chipR + 0.3) {
      const b = a + 0.5 * (hash(k, 4) > 0.5 ? 1 : -1) * smooth(C.chipR + 0.3, L, rho) * 1.4;
      const ab = Math.abs(wrap(phi - b)) * Math.sin(rho);
      best = Math.max(best, smooth(w * 0.8, w * 0.25, ab) * (1 - smooth(L - 0.1, L, rho + 0.15)));
    }
  }
  return best;
}

/** Is a surface direction inside a conker's chip (the shell knocked out, the flesh showing)? */
function inChip(C: Conker, nl: V3): boolean {
  const [rho, phi] = polar(nl, C.chip);
  return rho < chipEdge(C, phi);
}

/** A conker's colour at p (its surface normal n, the view ray rd); `flesh`: inside the chip. */
function shadeConker(C: Conker, p: V3, n: V3, rd: V3, flesh: boolean): RGB {
  const nl = norm([(p[0] - C.c[0]) / C.r[0], (p[1] - C.c[1]) / C.r[1], (p[2] - C.c[2]) / C.r[2]]);
  const sky = Math.max(0, dot(n, SKY_D));
  const sun = Math.max(0, dot(n, SUN_D));
  const fr = 1 - Math.abs(dot(n, rd));
  const under = Math.max(0, -n[2]);
  if (flesh) {
    // the cream flesh under the shell, recessed: a shadowed lip on the side towards the light, grain-pitted
    const [rho, phi] = polar(nl, C.chip);
    const e = chipEdge(C, phi);
    const depth = smooth(e, e - 0.12, rho);
    let alb = lerp3(hx('#e8cf9a'), hx('#f8ecc8'), fbm(phi * 3 + C.seed, rho * 30, 3));
    if (fbm(phi * 9, rho * 60, 2) > 0.68) alb = mul3(alb, 0.82);
    let c = mul3(alb, 0.42 + 0.55 * sky + 0.2 * under);
    c = add3(c, hx('#ffc070'), sun * 0.9);
    // the shell's thickness: a brown band just inside the lip, and a dark crease at the lip's foot
    c = lerp3(c, hx('#5a2410'), smooth(0.25, 0.0, depth) * 0.85);
    c = mul3(c, 0.75 + 0.25 * smooth(0.0, 0.6, depth));
    // the right one's lace hole, torn wide: a dark pit in the flesh
    if (C === C2) c = lerp3(c, hx('#1a0804'), smooth(0.1, 0.06, rho));
    return c;
  }
  // the shell: glossy mahogany, wavy grain running round the eye, the eye a pale matte scar
  const [er, ephi] = polar(nl, C.eye);
  const eyeR = 0.42 + 0.05 * Math.sin(ephi * 3 + C.seed) + 0.03 * Math.sin(ephi * 7);
  if (er < eyeR) {
    // the eye: buff, rough, darker freckles, a soft lit top; matte (no gloss)
    let alb = lerp3(hx('#a8885a'), hx('#d4b886'), fbm(ephi * 4 + C.seed, er * 20, 3));
    if (hash(Math.floor(ephi * 30), Math.floor(er * 40)) > 0.86) alb = mul3(alb, 0.7);
    const edge = smooth(eyeR - 0.06, eyeR, er);
    alb = lerp3(alb, hx('#5a2a12'), edge * 0.7);
    let c = mul3(alb, 0.35 + 0.55 * sky + 0.15 * under);
    c = add3(c, hx('#ffb060'), sun * 0.8);
    c = add3(c, hx('#ffd890'), smooth(0.55, 0.95, fr) * sun * 1.2);
    return c;
  }
  // a conker's marbling: fine lighter lines wandering round the eye, warped, never even rings
  const warp = fbm(ephi * 1.6 + C.seed, er * 3.5, 3);
  const g = Math.sin(er * 22 + warp * 14 + Math.sin(ephi * 2 + C.seed) * 1.5);
  const g2 = fbm(ephi * 5 + C.seed, er * 9, 3);
  let alb = lerp3(hx('#5e1e0a'), hx('#8a3214'), smooth(0.3, 0.75, g2));
  if (g > 0.82) alb = lerp3(alb, hx('#b4582a'), smooth(0.82, 0.97, g) * 0.55);
  if (g < -0.9) alb = mul3(alb, 0.82);
  // light: the sky's fill on the front, the sun hard on the far side, the tarmac's warm bounce under it
  let c = mul3(alb, 0.32 + 0.75 * sky);
  c = add3(c, mul3(alb, 1.8), under * 0.35);
  c = add3(c, hx('#c86030'), Math.pow(under, 1.5) * 0.4);
  c = add3(c, [alb[0] * 2.4, alb[1] * 1.8, alb[2] * 1.0], sun * 1.1);
  // the sun's rim: a hot gold edge on the side towards it
  const rimK = Math.max(0, dot(n, RIM_D));
  c = add3(c, hx('#ffb848'), smooth(0.42, 0.7, fr) * smooth(0.15, 0.5, rimK) * 1.5);
  c = add3(c, hx('#fff0c0'), smooth(0.72, 0.86, fr) * smooth(0.3, 0.6, rimK) * 1.6);
  // speculars: the sky's window, hard edged (gloss), and a broad sheen; the sun's hot point on the far side
  const rf = reflect(rd, n);
  const sw = dot(rf, SKY_D);
  c = add3(c, hx('#f4f8ff'), smooth(0.945, 0.958, sw) * 1.0);
  c = add3(c, hx('#a8b8e8'), smooth(0.6, 0.93, sw) * 0.2);
  c = add3(c, hx('#fffbe8'), smooth(0.95, 0.985, dot(rf, SUN_D)) * 1.4);
  // the cracks: inked lines with a lit lip on one side
  const [rho, phi] = polar(nl, C.chip);
  const cr = crackAt(C, rho, phi);
  if (cr > 0) c = lerp3(c, hx('#140604'), cr);
  // round the chip, the shell's broken edge lifts: a thin lit lip
  const e = chipEdge(C, phi);
  if (rho > e && rho < e + 0.03) c = add3(c, hx('#ffd8a0'), 0.35 * (0.3 + sky + sun));
  // the lace's hole: a dark pit with a lit lip
  const [hr] = polar(nl, C.hole);
  if (C !== C2 && hr < 0.11) c = lerp3(c, hx('#1a0804'), smooth(0.11, 0.07, hr));
  return c;
}

/** The peel: its blade's tip on the left conker (card units), its axis (towards the tip) and its shape. */
const TIPP = onConker(C1, norm([-0.86, -0.1, -0.5]));
const PEEL = { x: TIPP[0] - 2, y: TIPP[1] + 1, ux: 0.866, uy: -0.5, len: 112, wTip: 47, wBack: 37, corner: 17 };
/** The peel's half-width at s back from its tip (its blade, its neck, its handle), or -1 past its end. */
function peelHalf(s: number): number {
  if (s < 0) return -1;
  if (s < PEEL.len) return PEEL.wTip + (PEEL.wBack - PEEL.wTip) * (s / PEEL.len);
  if (s < PEEL.len + 32) return PEEL.wBack + (8.5 - PEEL.wBack) * smooth(0, 1, (s - PEEL.len) / 32);
  return 8.5 + 0.02 * (s - PEEL.len - 32);
}
/** The peel's face's normal (world): turned to us and up a little, its tip leaning into the conker. */
const PEEL_N: V3 = norm([0.25, -0.85, 0.45]);

function shadePeel(s: number, t: number, e: number): RGB {
  // beech: long grain along the blade, a few darker growth lines, the oven's scorches near the tip
  const gx = t + 4 * Math.sin(s * 0.03) + 3 * fbm(s * 0.01, t * 0.05, 2);
  let alb = lerp3(hx('#c89058'), hx('#e8b878'), fbm(s * 0.012, gx * 0.35, 3));
  if (Math.abs(((gx * 0.42) % 3) - 1.5) < 0.3) alb = mul3(alb, 0.7);
  if (Math.abs(((gx * 0.19 + 0.7) % 4) - 2) < 0.12) alb = mul3(alb, 0.62);
  if (fbm(s * 0.05 + 7, gx * 0.6, 2) > 0.66) alb = mul3(alb, 0.88);
  const burn = smooth(0.55, 0.75, fbm(s * 0.035 + 2, t * 0.035 + 5, 3)) * smooth(70, 10, s) * (s < PEEL.len ? 1 : 0);
  alb = lerp3(alb, hx('#3a1a0a'), burn * 0.8);
  // the bevel: the face's edge rounds off; the edge towards the sun (its top, the far side) catches it gold
  let n: V3 = PEEL_N;
  const bev = smooth(6, 0, e);
  if (bev > 0) {
    const side = t > 0 ? 1 : -1;
    // the edge's outward direction on the card: across the axis, and at the tip along it
    const ox = s < 14 && s < e + 6 ? PEEL.ux : -PEEL.uy * side;
    const oy = s < 14 && s < e + 6 ? PEEL.uy : PEEL.ux * side;
    n = norm([PEEL_N[0] + ox * bev * 1.4, PEEL_N[1], PEEL_N[2] - oy * bev * 1.4]);
  }
  const sky = Math.max(0, dot(n, SKY_D));
  const sun = Math.max(0, dot(n, SUN_D));
  let c = mul3(alb, 0.26 + 0.5 * sky);
  c = add3(c, [alb[0] * 1.6, alb[1] * 1.25, alb[2] * 0.7], sun * 0.9);
  c = add3(c, hx('#ffd080'), bev * Math.pow(sun, 0.6) * 0.9);
  // the sun's gold along its upper edge and its tip, a hard line on the bevel
  if (t < 0 || s < 10) c = add3(c, hx('#ffc860'), smooth(3.6, 1.2, e) * 1.35);
  // its lower edge turns away into shade
  else c = mul3(c, 1 - 0.35 * bev);
  // the handle's round: shade across it
  if (s > PEEL.len + 20) c = mul3(c, 0.7 + 0.5 * (1 - Math.abs(t) / Math.max(1, peelHalf(s))) * (t < 0 ? 1.1 : 0.85));
  return c;
}

/** The scene's sample: the peel (in front), else the conkers. */
// the peel, in the card's plane
function samplePeel(x: number, y: number): Sample | null {
  const dx = x - PEEL.x;
  const dy = y - PEEL.y;
  const s = -(dx * PEEL.ux + dy * PEEL.uy);
  const t = dx * -PEEL.uy + dy * PEEL.ux;
  const hw = peelHalf(s);
  if (hw > 0) {
    let inside = Math.abs(t) < hw;
    // the tip's rounded corners, its edge a little convex
    const tipBulge = 3 * (1 - (t / hw) ** 2);
    if (s < -tipBulge + 0) inside = false;
    const cs = s - PEEL.corner;
    const ct = Math.abs(t) - (hw - PEEL.corner);
    if (cs < 0 && ct > 0 && len2(cs, ct) > PEEL.corner) inside = false;
    if (inside) {
      const e = Math.min(hw - Math.abs(t), s + tipBulge, cs < 0 && ct > 0 ? PEEL.corner - len2(cs, ct) : 1e9);
      return { id: 3, c: shadePeel(s, t, e) };
    }
  }
  return null;
}

// the conkers, marched
function sampleConkers(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const tt = march(sdf, EYE, rd, 4.6, 7.6, 0.0012, 90);
  if (tt < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * tt, EYE[1] + rd[1] * tt, EYE[2] + rd[2] * tt];
  nearest(p);
  const C = D[1] === 1 ? C1 : C2;
  const n = normalAtP(p);
  const nl = norm([(p[0] - C.c[0]) / C.r[0], (p[1] - C.c[1]) / C.r[1], (p[2] - C.c[2]) / C.r[2]]);
  const flesh = inChip(C, nl);
  return { id: D[1] === 1 ? (flesh ? 4 : 1) : flesh ? 5 : 2, c: shadeConker(C, p, n, rd, flesh) };
}

function sample(x: number, y: number): Sample | null {
  return samplePeel(x, y) ?? sampleConkers(x, y);
}

// ——— the playground: sky, trees, the school, the hedge, the grass, the railings, the tarmac ———

/** The hedge's foot (the grass beyond the railings starts), the railings' foot (the tarmac starts). */
const HEDGE = 186;
const RAIL_FOOT = 250;
/** The railings: their spacing, a bar's half-width, the spear tips' top, the rails. */
const RAIL = { dx: 24, x0: 6, hw: 2.4, top: 150, r1: [166, 171], r2: [232, 237] };

/** The sun's warmth at (x, y): how near the sun, for glows and pools. */
const sunNear = (x: number, y: number): number => Math.exp(-len2(x - SUN.x, (y - SUN.y) * 1.3) / 120);

function sky(x: number, y: number): RGB {
  const ds = len2(x - SUN.x, y - SUN.y);
  let c = lerp3(hx('#2a2c58'), hx('#6a4870'), smooth(0, 120, y));
  c = lerp3(c, hx('#d27a4a'), smooth(90, HEDGE, y) * 0.85);
  c = mul3(c, 0.94 + 0.12 * fbm(x * 0.02, y * 0.05, 2));
  c = add3(c, hx('#ff9a40'), Math.exp(-ds / 150) * 0.75);
  c = add3(c, hx('#ffd890'), Math.exp(-ds / 45) * 0.8);
  // crisp cloud streaks along the wind: violet bodies, gold undersides near the sun, a thin inked edge
  const f = fbm(x * 0.0045 + 3, y * 0.055, 4) + 0.08 * Math.sin(x * 0.02);
  const fb = fbm(x * 0.0045 + 3, (y + 3) * 0.055, 4) + 0.08 * Math.sin(x * 0.02);
  if (f > 0.6) {
    let cc = lerp3(hx('#4a3a64'), hx('#6a5280'), smooth(0.6, 0.75, f));
    // its underside: where the cloud ends just below, lit gold (stronger towards the sun)
    const under = fb < 0.6 ? 1 : 0;
    cc = add3(cc, hx('#ffa850'), under * (0.35 + 1.2 * Math.exp(-ds / 160)));
    cc = add3(cc, hx('#ff8a50'), Math.exp(-ds / 200) * 0.5);
    c = f < 0.615 ? lerp3(c, hx('#1a1228'), 0.55) : cc;
  }
  // the sun's disc: white-hot, a gold ring
  if (ds < SUN.r + 2) c = ds < SUN.r ? lerp3(hx('#fffef0'), hx('#ffe8a0'), smooth(SUN.r * 0.6, SUN.r, ds)) : hx('#ffc870');
  return c;
}

/** A leafy mass's leaves at (x, y): [inside a leaf 0…1, its colour key]; leaves on a jittered grid, each its own
 *  tilt and size. */
const LEAF = [0, 0];
function leaves(x: number, y: number, cell: number, seed: number): void {
  const gi = Math.floor(x / cell);
  const gj = Math.floor(y / cell);
  let best = 0;
  let key = 0;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const a = gi + i;
      const b = gj + j;
      const h = hash(a + seed, b);
      const cx = (a + 0.5 + 0.7 * (hash(a, b + seed) - 0.5)) * cell;
      const cy = (b + 0.5 + 0.7 * (h - 0.5)) * cell;
      const ang = hash(b, a + seed) * Math.PI;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const u = ((x - cx) * ca + (y - cy) * sa) / (cell * (0.55 + 0.25 * h));
      const v = (-(x - cx) * sa + (y - cy) * ca) / (cell * (0.3 + 0.12 * h));
      // a leaf's pointed oval
      const w = 1 - (u * u + v * v * (1 + 0.8 * Math.abs(u)));
      if (w > best) {
        best = w;
        key = hash(a + 7, b + seed);
      }
    }
  }
  LEAF[0] = best;
  LEAF[1] = key;
}

/** A tree's crown: its middle, its size; the edge ragged. Leaf colours by depth into the crown. */
const CROWNS = [
  { x: 520, y: 70, rx: 120, ry: 92, seed: 31 },
  { x: 30, y: 40, rx: 150, ry: 78, seed: 57 },
];
function crown(x: number, y: number): RGB | null {
  for (const T of CROWNS) {
    const u = (x - T.x) / T.rx;
    const v = (y - T.y) / T.ry;
    const r = len2(u, v);
    if (r > 1.25) continue;
    const ragged = 1 + 0.22 * (fbm(x * 0.05 + T.seed, y * 0.05, 3) - 0.5) * 2;
    if (r > ragged) continue;
    leaves(x, y, 12, T.seed);
    const [lv, k] = LEAF;
    const edge = smooth(ragged - 0.25, ragged, r);
    if (lv <= 0.05 && edge > 0.3) continue;
    const glow = sunNear(x, y) * 1.05;
    if (lv <= 0.05) {
      // a gap deep in the crown: dark, warmed where the sun is near behind it
      return add3(hx('#3a1c18'), hx('#ff8a30'), glow * 0.4);
    }
    let c = k < 0.33 ? hx('#a8401a') : k < 0.7 ? hx('#c86a20') : hx('#d8a030');
    c = mul3(c, 0.36 + 0.3 * fbm(x * 0.03, y * 0.03, 2));
    // the leaf's midrib and its lit tip; leaves near the sun glow through
    if (lv < 0.2) c = mul3(c, 0.6);
    c = add3(c, hx('#ffb040'), glow * (0.4 + 0.6 * lv));
    c = add3(c, hx('#ffe0a0'), smooth(0.7, 1, lv) * glow * 0.5);
    // the far side of each crown from the sun in the sky's cool
    c = lerp3(c, mul3(c, 0.7), smooth(0.0, 1.0, -u) * (T.x > 300 ? 1 : 0) * 0.3);
    return c;
  }
  return null;
}

/** The trees' trunks and a few branches into the crowns. */
function trunk(x: number, y: number): RGB | null {
  const T = [
    { x: 512, w: 11, y0: 110, lean: -0.06 },
    { x: 64, w: 10, y0: 70, lean: 0.05 },
  ];
  for (const t of T) {
    const cx = t.x + (y - t.y0) * t.lean;
    const hw = t.w * (1 + 0.004 * (y - t.y0));
    if (y > t.y0 && y < HEDGE && Math.abs(x - cx) < hw) {
      const side = (x - cx) / hw;
      let c = mul3(hx('#2a1a16'), 0.8 + 0.3 * fbm(x * 0.3, y * 0.05, 2));
      // bark ridges, a gold rim on the sun's side
      if (Math.abs(Math.sin(x * 1.3 + fbm(x * 0.1, y * 0.04, 2) * 6)) > 0.92) c = mul3(c, 0.6);
      if (side > 0.6 && t.x > 300) c = add3(c, hx('#ffb050'), smooth(0.6, 1, side) * 1.2);
      if (side > 0.7 && t.x < 300) c = add3(c, hx('#c87040'), 0.35);
      return c;
    }
  }
  return null;
}

/** The school's brick end at the left: a gable, its tall windows; in shade (the sun is behind it), its roof rimmed. */
function school(x: number, y: number): RGB | null {
  if (x > 186 || y > HEDGE) return null;
  const roof = 96 + Math.abs(x - 92) * 0.42;
  if (y < roof - 5) return null;
  if (y < roof) return add3(hx('#2a2030'), hx('#ffa050'), smooth(roof - 5, roof - 3.5, y) * 0.7);
  // brick in shade, with the sky's cool on it
  const bh = 6;
  const row = Math.floor((y - roof) / bh);
  const bx = (x + (row % 2) * 7) / 14;
  const fb = bx - Math.floor(bx);
  const fz = (y - roof) / bh - row;
  let c = lerp3(hx('#5a2a28'), hx('#7a3a30'), hash(Math.floor(bx), row));
  c = mul3(c, 0.85 + 0.25 * fbm(x * 0.3, y * 0.3, 2));
  if (fb < 0.08 || fz < 0.16) c = hx('#3a2a2e');
  // the tall windows: white frames, the sky's blue in them, a gold glint of the sun off the far panes
  for (const wx of [30, 76, 122, 160]) {
    const u = x - wx;
    const v = y - 120;
    if (Math.abs(u) < 13 && v > 0 && v < 52) {
      if (Math.abs(u) > 11 || v < 2 || v > 50 || Math.abs(u) < 1 || Math.abs(v - 24) < 1) return hx('#b8b0b8');
      let w = lerp3(hx('#3a4a78'), hx('#8a90b8'), sat((v / 52) * 0.6 + 0.3 * fbm(x * 0.1, y * 0.1, 2)));
      if (Math.abs(u + v * 0.5 - 16) < 3) w = add3(w, hx('#ffffff'), 0.35);
      return add3(w, hx('#ffb060'), 0.2 * (wx / 160));
    }
  }
  return c;
}

/** The hedge along the playground's back: rust and olive leaves, its top lit gold by the sun. */
function hedge(x: number, y: number): RGB | null {
  const top = HEDGE - 14 - 5 * fbm(x * 0.06, 2, 2) - 3 * Math.sin(x * 0.11);
  if (y < top || y > HEDGE) return null;
  leaves(x, y, 6, 91);
  const [lv, k] = LEAF;
  let c = k < 0.5 ? hx('#5a4a1e') : hx('#8a4a1c');
  c = mul3(c, lv > 0.05 ? 0.6 + 0.5 * lv : 0.35);
  c = add3(c, hx('#ffb040'), smooth(top + 5, top, y) * (0.5 + 1.2 * sunNear(x, y)));
  return c;
}

/** The grass beyond the railings (HEDGE…RAIL_FOOT): lit by the low sun in long stripes, the railings' shadows thrown at
 *  us between them; fallen leaves. And the tarmac (RAIL_FOOT…H) the same, with its painted hopscotch. */
/** Is (x, y) in a railing bar's long shadow? Its bars stand on RAIL_FOOT; the sun's behind on the right, so each throws
 *  its shadow towards us and to the left (and the grass beyond in the far railing's shadows, at a shallower angle). */
function railShadow(x: number, y: number, foot: number, slope: number): number {
  const d = y - foot;
  const xb = x + d * slope - RAIL.x0;
  const k = Math.round(xb / RAIL.dx);
  const off = Math.abs(xb - k * RAIL.dx);
  const w = RAIL.hw * (1.1 + Math.abs(d) * 0.018);
  return smooth(w + 1, w - 0.5, off);
}

/** The conkers' shadows on the tarmac: their middles, their long and short radii (along the sun's throw). */
const CONKER_SHADOWS: [number, number, number, number][] = [
  [176, 282, 40, 14],
  [318, 274, 34, 12],
];
function ground(x: number, y: number): RGB | null {
  if (y < HEDGE) return null;
  const sunPool = 0.55 + 0.9 * Math.exp(-Math.abs(x - SUN.x + 40) / 220);
  if (y < RAIL_FOOT) {
    // grass: blades as short crisp strokes, gold where the sun lands, the railing's shadows across
    const g = fbm(x * 0.5, y * 0.9, 2);
    let c = lerp3(hx('#22281a'), hx('#3e4622'), g);
    if (hash(Math.floor(x * 1.3), Math.floor(y * 0.25)) > 0.8) c = mul3(c, 1.2);
    // the hedge's shadow over the grass near it, then the low sun in long patches between the trees' shadows
    const sh = Math.max(smooth(0.42, 0.58, fbm(x * 0.012 + 5, y * 0.09, 3)), smooth(HEDGE + 16, HEDGE + 4, y));
    c = add3(c, hx('#e89a40'), (1 - sh) * 0.4 * sunPool);
    // blade tips lit gold in the sun
    if ((1 - sh) > 0.5 && hash(Math.floor(x * 0.9), Math.floor(y * 0.22)) > 0.9) c = add3(c, hx('#ffc060'), 0.22 * sunPool);
    c = mul3(c, 1 - 0.35 * sh);
    leaves(x, y * 2.2, 7, 13);
    if (LEAF[0] > 0.3 && LEAF[1] > 0.8) c = mul3(lerp3(hx('#a8501c'), hx('#c88a30'), LEAF[1]), 0.6 + 0.4 * (1 - sh));
    return mul3(c, 0.85 + 0.15 * smooth(HEDGE, RAIL_FOOT, y));
  }
  // tarmac: dark grey-violet, coarse aggregate, the sun in warm stripes between the railings' shadows
  const ag = hash(Math.floor(x * 0.9), Math.floor(y * 0.9));
  let c = lerp3(hx('#3a3440'), hx('#5a5260'), fbm(x * 0.08, y * 0.15, 2));
  if (ag > 0.88) c = mul3(c, 1.18);
  if (ag < 0.1) c = mul3(c, 0.85);
  // the hopscotch: worn yellow paint, a few boxes in perspective
  const py = (y - RAIL_FOOT) / (H - RAIL_FOOT);
  const hx0 = 300 - 70 * py;
  const hx1 = 420 + 40 * py;
  const lineW = 1.5 + 1.5 * py;
  const inBox = x > hx0 - lineW && x < hx1 + lineW;
  const cells = [hx0, (hx0 + hx1) / 2, hx1];
  let paint = false;
  if (inBox && (Math.abs(y - RAIL_FOOT - 12) < lineW * 0.6 || Math.abs(y - RAIL_FOOT - 34) < lineW * 0.8)) paint = true;
  for (const cx of cells) if (Math.abs(x - cx) < lineW && y > RAIL_FOOT + 12 && y < RAIL_FOOT + 34) paint = true;
  if (paint && fbm(x * 0.3, y * 0.3, 2) > 0.32) c = lerp3(c, hx('#e8c040'), 0.85);
  const sh = railShadow(x, y, RAIL_FOOT, 1.7);
  // the conkers' long shadows, thrown at us and to the left like the bars'
  let cs = 0;
  for (const [sx, sy, rx, ry] of CONKER_SHADOWS) {
    const u = (x - sx) * 0.86 - (y - sy) * 0.5;
    const v = (x - sx) * 0.5 + (y - sy) * 0.86;
    cs = Math.max(cs, smooth(1.0, 0.7, len2(u / rx, v / ry)));
  }
  c = add3(c, hx('#ffa848'), (1 - Math.max(sh, cs)) * 0.3 * sunPool * (1 - 0.4 * py));
  c = mul3(c, (1 - 0.22 * sh) * (1 - 0.55 * cs));
  // fallen leaves on the tarmac, crisp, lit warm
  leaves(x, (y - RAIL_FOOT) * 2.4, 11, 41);
  if (LEAF[0] > 0.2 && LEAF[1] > 0.74) {
    let lc = LEAF[1] > 0.85 ? hx('#e8a030') : hx('#c0501a');
    if (LEAF[0] < 0.32) lc = mul3(lc, 0.55);
    c = mul3(lc, (0.8 + 0.5 * (1 - sh)) * (1 - 0.5 * cs));
  }
  return mul3(c, 1 - 0.3 * py);
}

/** The railings: black iron bars with spear tips and two rails, a gold rim on their sun side. */
function railing(x: number, y: number): RGB | null {
  if (y < RAIL.top || y > RAIL_FOOT) return null;
  const k = Math.round((x - RAIL.x0) / RAIL.dx);
  const bx = RAIL.x0 + k * RAIL.dx;
  const u = x - bx;
  const iron = (side: number): RGB => {
    let c = mul3(hx('#262c34'), 0.8 + 0.2 * fbm(x * 0.4, y * 0.2, 2));
    c = add3(c, hx('#6a7aa0'), smooth(-0.3, -1, side) * 0.25);
    c = add3(c, hx('#ffb850'), smooth(0.4, 1, side) * (0.5 + 1.4 * sunNear(x, y)));
    return c;
  };
  if (y > RAIL.r1[0] && y < RAIL.r1[1]) return y < RAIL.r1[0] + 1.5 ? add3(iron(0), hx('#ffb850'), 0.5) : iron(0);
  if (y > RAIL.r2[0] && y < RAIL.r2[1]) return y < RAIL.r2[0] + 1.5 ? add3(iron(0), hx('#ffb850'), 0.4) : iron(0);
  // the spear tip: a diamond on top of the bar
  const tipH = 12;
  if (y < RAIL.top + tipH) {
    const v = (y - RAIL.top) / tipH;
    const hw = v < 0.6 ? 5.5 * (v / 0.6) : 5.5 - 3.1 * ((v - 0.6) / 0.4);
    if (Math.abs(u) < hw) return iron(u / Math.max(1, hw));
    return null;
  }
  if (Math.abs(u) < RAIL.hw) return iron(u / RAIL.hw);
  return null;
}

/** The air between us and the far things (the trees, the school, the hedge): a dusky warm haze over them. */
const HAZE = hex('#8a5a68');
function backPx(x: number, y: number, o: Float32Array): void {
  const near = railing(x, y) ?? ground(x, y);
  if (near) {
    put(o, near);
    return;
  }
  const far = hedge(x, y) ?? trunk(x, y) ?? crown(x, y) ?? school(x, y);
  put(o, far ? lerp3(far, HAZE, 0.22) : sky(x, y));
}

// ——— the lace, the bursts, the husks ———

/** A shoelace along a path (card units): flat red, inked, its weave, a lit edge towards the sun. */
function laceStroke(ctx: Ctx, path: (c: Ctx) => void, w = 7): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [lw, col] of [
    [w + 3.4, INK],
    [w, '#b81e22'],
  ] as const) {
    ctx.beginPath();
    path(ctx);
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
  // its shade on the lower side, a lit band on the upper (the sky) and the weave's dashes
  ctx.save();
  ctx.translate(0.9, 1.4);
  ctx.beginPath();
  path(ctx);
  ctx.strokeStyle = '#7a0e14';
  ctx.lineWidth = w * 0.4;
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(-0.8, -1.3);
  ctx.beginPath();
  path(ctx);
  ctx.strokeStyle = '#ff6a58';
  ctx.lineWidth = w * 0.3;
  ctx.stroke();
  ctx.restore();
  ctx.setLineDash([1.4, 2.2]);
  ctx.beginPath();
  path(ctx);
  ctx.strokeStyle = rgba('#5a0a10', 0.55);
  ctx.lineWidth = w * 0.55;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

/** An aglet: the lace's plastic tip, a little clear capsule with an inked edge. */
function aglet(ctx: Ctx, x: number, y: number, ang: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.roundRect(-2, -4.2, 14, 8.4, 3.5);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-0.6, -2.8, 11.2, 5.6, 2.6);
  ctx.fillStyle = '#d8d0c8';
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillRect(1, -2, 8, 1.3);
  ctx.restore();
}

/** The lace: from each conker's hole up to the bow, the bow's loops and ends, and its tails out under the conkers. */
const H1 = onConker(C1, C1.hole);
const H2 = onConker(C2, C2.hole);
const [KX, KY] = KNOT_S;

/** From the left conker up to the bow: taut (behind the conker, out of its top). */
function laceUp(ctx: Ctx): void {
  laceStroke(ctx, (c) => {
    c.moveTo(H1[0] - 2, H1[1] + 4);
    c.quadraticCurveTo((H1[0] + KX) / 2 - 16, (H1[1] + KY) / 2 + 6, KX - 5, KY + 6);
  });
}
/** From the bow down into the right conker's torn hole (over it), a touch curved where it yanked. */
function laceRight(ctx: Ctx): void {
  laceStroke(ctx, (c) => {
    c.moveTo(H2[0], H2[1]);
    c.quadraticCurveTo((H2[0] + KX) / 2 + 8, (H2[1] + KY) / 2 - 6, KX + 5, KY + 6);
  });
}

/** The bow: two loops up and out, two short ends hanging, the wrap over the middle. */
function bow(ctx: Ctx): void {
  // the ends, behind the loops
  laceStroke(ctx, (c) => {
    c.moveTo(KX - 2, KY + 4);
    c.bezierCurveTo(KX - 14, KY + 16, KX - 30, KY + 14, KX - 38, KY + 26);
  }, 6.5);
  laceStroke(ctx, (c) => {
    c.moveTo(KX + 2, KY + 4);
    c.bezierCurveTo(KX + 12, KY + 18, KX + 30, KY + 20, KX + 34, KY + 34);
  }, 6.5);
  aglet(ctx, KX - 38, KY + 26, 2.2);
  aglet(ctx, KX + 34, KY + 34, 1.2);
  // the loops: flat bands round an open middle
  laceStroke(ctx, (c) => {
    c.moveTo(KX - 3, KY + 2);
    c.bezierCurveTo(KX - 20, KY - 6, KX - 44, KY - 24, KX - 40, KY - 8);
    c.bezierCurveTo(KX - 38, KY + 4, KX - 20, KY + 8, KX - 3, KY + 3);
  }, 7.5);
  laceStroke(ctx, (c) => {
    c.moveTo(KX + 3, KY + 1);
    c.bezierCurveTo(KX + 18, KY - 12, KX + 36, KY - 34, KX + 42, KY - 16);
    c.bezierCurveTo(KX + 46, KY - 2, KX + 22, KY + 6, KX + 3, KY + 4);
  }, 7.5);
  // the wrap over the middle: a squashed knot, inked, lit on its sun side
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(KX, KY + 2, 9.5, 8, 0.25, 0, TAU);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(KX, KY + 2, 7.6, 6.2, 0.25, 0, TAU);
  const g = ctx.createLinearGradient(KX - 8, KY - 6, KX + 8, KY + 8);
  g.addColorStop(0, '#ff7a64');
  g.addColorStop(0.45, '#c82428');
  g.addColorStop(1, '#6a0c12');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = rgba('#4a060c', 0.8);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(KX - 6, KY - 1);
  ctx.quadraticCurveTo(KX, KY + 3, KX + 6, KY + 5);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,236,200,0.85)';
  ctx.beginPath();
  ctx.ellipse(KX - 3, KY - 1.5, 3, 1.4, -0.4, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The right conker's tail out of its far side: a short end with its aglet, flung by the yank. */
function tails(ctx: Ctx): void {
  const E2 = onConker(C2, [-C2.hole[0], -C2.hole[1], -C2.hole[2]]);
  laceStroke(ctx, (c) => {
    c.moveTo(E2[0] - 6, E2[1] - 6);
    c.quadraticCurveTo(E2[0] + 10, E2[1] + 10, E2[0] + 30, E2[1] + 12);
  });
  aglet(ctx, E2[0] + 30, E2[1] + 12, 0.15);
}
/** A chip of shell flying off: a jagged lit piece, brown outside, cream inside, inked. */
function chip(ctx: Ctx, x: number, y: number, r: number, rot: number, seed: number, cream: boolean): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  const n = 5 + Math.floor(hash(seed, 1) * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const rr = r * (0.55 + 0.6 * hash(seed, i + 2));
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.75);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.75);
  }
  ctx.closePath();
  ctx.fillStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  const g = ctx.createLinearGradient(-r, -r, r, r);
  if (cream) {
    g.addColorStop(0, '#fff4d8');
    g.addColorStop(1, '#c8a870');
  } else {
    g.addColorStop(0, '#d8783a');
    g.addColorStop(0.45, '#8a3a14');
    g.addColorStop(1, '#3a1206');
  }
  ctx.fillStyle = g;
  ctx.fill();
  // a hard glint / the cream rim of its broken edge
  ctx.fillStyle = cream ? 'rgba(120,70,30,0.8)' : 'rgba(255,236,200,0.95)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.25, -r * 0.25, r * 0.32, r * 0.14, -0.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** A burst: crisp impact spikes (a jagged star, white-hot to gold, inked) and the shell's chips flying out along `dir`. */
function burst(ctx: Ctx, x: number, y: number, r: number, dir: number, seed: number): void {
  glowAt(ctx, x, y, r * 2.4, '#ffd080', 0.35);
  ctx.save();
  ctx.lineJoin = 'miter';
  ctx.beginPath();
  const n = 7;
  for (let i = 0; i < n * 2; i++) {
    const a = dir - 1.4 + (i / (n * 2 - 1)) * 2.8;
    const rr = i % 2 ? r * 0.36 : r * (0.75 + 0.5 * hash(i, seed));
    if (i === 0) ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.55, '#fff2b0');
  g.addColorStop(1, '#ffb040');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  // the chips: fewer, larger, each lit; flung out in a fan
  for (let i = 0; i < 6; i++) {
    const a = dir + (hash(i, seed + 5) - 0.5) * 1.9;
    const d = r * (1.1 + 1.3 * hash(i, seed + 6));
    const cx = x + Math.cos(a) * d;
    const cy = y + Math.sin(a) * d;
    // a short crisp motion streak behind each
    ctx.save();
    ctx.strokeStyle = rgba('#fff0c8', 0.75);
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(a) * 12, cy - Math.sin(a) * 12);
    ctx.lineTo(cx - Math.cos(a) * 5, cy - Math.sin(a) * 5);
    ctx.stroke();
    ctx.restore();
    chip(ctx, cx, cy, 8 + 6 * hash(i, seed + 7), hash(i, seed + 8) * TAU, i + seed * 10, i % 3 === 1);
  }
}

/** The peel's swing: crisp arcs behind its blade; and the yank's arcs under the right conker. */
function swingLines(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  // speed lines trailing back along the blade's top edge (the swing came up from the lower left)
  const px = PEEL.uy;
  const py = -PEEL.ux;
  for (const [off, s0, s1, w] of [
    [58, 22, 74, 3],
    [70, 38, 82, 2.4],
    [82, 54, 90, 2],
  ] as const) {
    const x0 = PEEL.x - PEEL.ux * s0 + px * off;
    const y0 = PEEL.y - PEEL.uy * s0 + py * off;
    const x1 = PEEL.x - PEEL.ux * s1 + px * off;
    const y1 = PEEL.y - PEEL.uy * s1 + py * off;
    for (const [lw, col] of [
      [w + 2.4, INK],
      [w, '#fff4dc'],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  }
  // the yank: two arcs swept up under the right conker
  const [cx, cy] = CAM.proj(C2.c);
  for (const [r, a0, a1] of [
    [70, 1.0, 1.75],
    [82, 1.1, 1.6],
  ] as const) {
    ctx.beginPath();
    ctx.arc(cx - 10, cy - 14, r, a0, a1);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - 10, cy - 14, r, a0, a1);
    ctx.strokeStyle = '#fff4dc';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

/** A split conker husk on the tarmac: a spiny green-gold case, its white lining showing, lit from behind. */
function husk(ctx: Ctx, x: number, y: number, s: number, rot: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  // spines first, round the outside
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const a = Math.PI * (0.05 + (0.9 * i) / 13);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 12, -Math.sin(a) * 9);
    ctx.lineTo(Math.cos(a) * 19, -Math.sin(a) * 15);
    ctx.stroke();
  }
  ctx.strokeStyle = '#a8b04a';
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 14; i++) {
    const a = Math.PI * (0.05 + (0.9 * i) / 13);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 12, -Math.sin(a) * 9);
    ctx.lineTo(Math.cos(a) * 18, -Math.sin(a) * 14);
    ctx.stroke();
  }
  // the case: a cup, its lining cream
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 11, 0, Math.PI, TAU);
  ctx.lineTo(14, 2);
  ctx.quadraticCurveTo(0, 7, -14, 2);
  ctx.closePath();
  ctx.fillStyle = '#6a7a28';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 0.5, 10, 5, 0, 0, TAU);
  ctx.fillStyle = '#f0e4c0';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // the sun's rim on its far edge
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 11, 0, Math.PI * 1.55, TAU);
  ctx.strokeStyle = '#ffc860';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

const L = keyLight({ x: SUN.x, y: SUN.y, col: '#ffa848', reach: 300, dark: '#160c1c', fill: '#4a4a7a', hot: '#fff6d8', rimCol: '#ffd890' });

/** The traced boxes: the conkers, the peel. */
const CBOX = { x: 140, y: 72, w: 300, h: 176 };
const PBOX = { x: 0, y: 130, w: TIPP[0] + 10, h: H - 130 };

export const TIEDLACES_CARD: CardSceneSpec = {
  id: 'tiedlaces',
  frame: 'window',
  motion: 'still',
  focus: { x: 296, y: 152, r: 124 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, backPx, 2);
        L.surround(ctx, 0.3);
        L.bloom(ctx, 0.3, 50);
        // the sun lands on the tarmac under the conkers: a warm pool, and the conkers' shadows thrown at us
        L.pool(ctx, 360, 268, 220, 22, 0.35);
        L.pool(ctx, 400, 262, 150, 8, 0.3);
        husk(ctx, 470, 272, 1.0, 0.15);
        husk(ctx, 250, 288, 0.85, -0.2);
        tails(ctx);
        laceUp(ctx);
      },
    },
    {
      id: 'conkers',
      draw: (ctx) => traceSolid(ctx, CBOX, 2, sample, (a, b) => (a === 0 || b === 0 ? 3.4 : a === 3 || b === 3 ? 3.4 : 1.8), hex(INK), 40),
    },
    {
      id: 'fx',
      draw: (ctx) => {
        laceRight(ctx);
        bow(ctx);
        swingLines(ctx);
        traceSolid(ctx, PBOX, 2, samplePeel, (a, b) => (a === 0 || b === 0 ? 3.4 : 1.8), hex(INK));
        burst(ctx, TIPP[0] + 3, TIPP[1] - 4, 28, -2.4, 3);
        burst(ctx, H2[0] + 14, H2[1] - 20, 24, -1.6, 9);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.2, cool: 0.22, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.28, 0.6),
};

registerCardScene(TIEDLACES_CARD);
