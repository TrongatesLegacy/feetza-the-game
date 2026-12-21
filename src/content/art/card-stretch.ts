// Cheese Stretch's card (Common: a still; repainted to Tron's round 3 note (2026-12-21): "the pizza is too perfect,
// and the elevated slice's crust is malformed, and the cheese shouldn't be dripping off the crust"; round 2's: "have
// the slice horizontal with the cheese pulling up from both sides"). The card gives a smack a chance to chain to
// another foot, so the picture is the pull: a pepperoni slice lifted level out of its pie in a dark pizzeria, its
// cheese stretching in strands from both its cut sides down to the pie's. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is a warm pizzeria lamp up and to the left, in front,
// out of frame. It lands on the slice's top and the pie round the gap (a warm pool), rims the strands gold with a hot
// glint along each, and lights the brick wall behind the slice. Far off, the pizzeria's lamps strung along the top.
//
// Far to near: the brick wall in the dark, the strung lamps, a walnut table; traced pixel by pixel with march.ts as
// solids, every edge inked: the pie on its steel pan, baked and hand-made (a round a little out of true, a crust rim
// that puffs unevenly with charred leopard spots, cheese browned in patches with blisters of every size and the sauce
// showing through, pepperoni of uneven sizes, cupped, their rims curled up and charred), the eighth cut out of it at
// its back left (its edges torn, sauce and torn cheese left on the pan); the slice lifted level above its gap, its
// puffed crust at the back and its point towards us, its cut sides showing their layers (cheese, a line of sauce, the
// crumb). The pull leaves only the slice's cut sides (its cheese and sauce), never its crust, and lands on the pie's
// torn edges beside the gap: a few thick ropes, webbed where they land, necking thin, a fork or two, a hair-thin
// string sagging in a loop, a thin bridge between two ropes.
//
// How real pulls hang (looked at for reference, nothing copied): a level lift pulls a curtain off each cut edge that
// breaks into separate strings; each string is widest where it leaves the cheese and where it lands, thinnest a
// little below its middle; the thin ones sag in loops, some fork near the bottom, and the thinnest go translucent.
//
// Scale: the slice and the pull fill the middle of the card, the pie across the bottom under them.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, addV, camera, dot, march, norm, normalAt, reflect, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

/** The colours the shading asks for, parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);
const smin = (a: number, b: number, k: number): number => {
  const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k));
  return b + (a - b) * h - k * h * (1 - h);
};

const W = 560;
const H = 300;
const INK = '#06070e';

// ——— the camera (world units: z up, y away from us; the pizza's middle at the origin) ———

const CAM = camera({ cx: 350, cy: 346, k: 1170, pitch: (36 * Math.PI) / 180, dist: 10 });

// ——— the pizza: hand-stretched, so not quite round, its cheese baked uneven ———

const R = 2.3;
const TOP = 0;
/** The pie's edge at angle a: a hand-stretched round, a little out of true. */
const rimR = (a: number): number => R * (1 + 0.026 * Math.sin(3 * a + 0.7) + 0.016 * Math.sin(5 * a + 2.1) + 0.008 * Math.sin(11 * a + 1.3));
/** The crust's puff at angle a: thicker in places, a few big bubbles. */
const puff = (a: number): number => 0.2 + 0.045 * Math.sin(4 * a + 1.9) + 0.035 * Math.sin(7 * a + 0.4) + 0.025 * Math.sin(17 * a + 2.2) + 0.015 * Math.sin(29 * a);
/** The gap where the slice was: between these angles (round from +x towards +y; π/2 is away from us): an eighth of the
 *  pie at its back left, so the lifted slice shows its crust at the back and its point towards us. */
const GAP0 = Math.PI / 2 + 0.32 - Math.PI / 8;
const GAP1 = Math.PI / 2 + 0.32 + Math.PI / 8;
const GAP_MID = (GAP0 + GAP1) / 2;
/** The gap's wedge as a distance (negative inside it) in the plane. */
function gapD(x: number, y: number): number {
  const n0x = Math.sin(GAP0);
  const n0y = -Math.cos(GAP0);
  const n1x = -Math.sin(GAP1);
  const n1y = Math.cos(GAP1);
  return Math.max(x * n0x + y * n0y, x * n1x + y * n1y, -(x * Math.cos(GAP_MID) + y * Math.sin(GAP_MID)) - 0.02);
}
/** The pepperoni on the pizza: [x, y, size, seed] (none in the gap): uneven sizes, never quite round. */
const PEPS: [number, number, number, number][] = [];
for (let i = 0; i < 80 && PEPS.length < 14; i++) {
  const a = hash(i, 3) * Math.PI * 2;
  const rr = 0.3 + (R - 0.72) * Math.sqrt(hash(i, 4));
  const x = Math.cos(a) * rr;
  const y = Math.sin(a) * rr;
  const s = 0.2 + 0.1 * hash(i, 5);
  if (gapD(x, y) < s + 0.08) continue;
  if (PEPS.some(([px, py, ps]) => len2(px - x, py - y) < ps + s + 0.06)) continue;
  PEPS.push([x, y, s, i]);
}
/** How far out a point is on pepperoni i, as a share of its (wobbly) radius: under 1 on it. */
function pepE(i: number, x: number, y: number): number {
  const [px, py, s, sd] = PEPS[i];
  const a = Math.atan2(y - py, x - px);
  const w = 1 + 0.07 * Math.sin(3 * a + sd) + 0.05 * Math.sin(5 * a + 2 * sd) + 0.03 * Math.sin(9 * a + sd * 3);
  return len2(x - px, y - py) / (s * w);
}
/** Which pepperoni a point on the pizza's top lies on (-1: none), and how far out on it. */
function pepAt(x: number, y: number): [number, number] {
  for (let i = 0; i < PEPS.length; i++) {
    if (Math.abs(x - PEPS[i][0]) > 0.4 || Math.abs(y - PEPS[i][1]) > 0.4) continue;
    const e = pepE(i, x, y);
    if (e < 1.05) return [i, e];
  }
  return [-1, 9];
}
/** The pie's top at (x, y): baked cheese in low lumps, the pepperoni sitting on it, cupped (their rims curled up). */
function topH(x: number, y: number): number {
  let h = TOP + 0.018 * Math.sin(x * 4.7 + 1) * Math.sin(y * 5.3) + 0.012 * Math.sin(x * 9.1 - y * 7.3 + 0.5);
  const [i, e] = pepAt(x, y);
  if (i >= 0) h += (0.022 + 0.045 * e ** 4) * smooth(1.05, 0.95, e);
  return h;
}
function pizzaD(p: V3): number {
  const r = len2(p[0], p[1]);
  const a = Math.atan2(p[1], p[0]);
  const rr = rimR(a);
  const top = p[2] - (r < rr - 0.05 && p[2] < 0.2 ? topH(p[0], p[1]) : TOP);
  const slab = Math.max(r - rr + 0.1, top * 0.6, -p[2] - 0.16);
  const crust = len2(r - rr + 0.13, p[2] - 0.05) - puff(a);
  const body = Math.min(slab, crust);
  // (torn, not cut clean: the pie's edge by the gap ragged where the cheese tore as the slice came away)
  return Math.max(body, -gapD(p[0], p[1]) - tear(r));
}
const tear = (r: number): number => 0.022 * Math.sin(r * 19 + 1.1) + 0.014 * Math.sin(r * 41 + 0.3) + 0.01;
const PAN_R = R + 0.4;
function panD(p: V3): number {
  const r = len2(p[0], p[1]);
  const plate = Math.max(r - PAN_R, Math.abs(p[2] + 0.2) - 0.035);
  const lip = len2(r - PAN_R, p[2] + 0.13) - 0.05;
  return Math.min(plate, lip);
}

// ——— the slice, lifted level ———

/** Lifted straight up out of its gap, held level: its crust at the back, its point towards us, sagging a touch. */
const LIFT = 1.55;
const SHIFT: V3 = [0, -0.05, LIFT];
const DROOP = 0.2;
/** A cut a touch inside the gap's (it was cut from it). */
const CUT = 0.035;
/** The slice's sag at radius r (how far its point droops). */
const droop = (r: number): number => DROOP * (1 - Math.min(1, r / R)) ** 2;
/** A point in the slice's own frame: as if it lay back in its gap (the sag taken out). */
function sliceLocal(p: V3): V3 {
  const x = p[0] - SHIFT[0];
  const y = p[1] - SHIFT[1];
  return [x, y, p[2] - SHIFT[2] + droop(len2(x, y))];
}
/** The slice's pepperoni: [radius out, angle off its middle, size]. */
const SLICE_PEPS: [number, number, number][] = [
  [0.72, 0.03, 0.17],
  [1.42, -0.17, 0.21],
  [1.5, 0.2, 0.18],
];
const slicePep = (i: number): V3 => {
  const [rr, da, s] = SLICE_PEPS[i];
  return [Math.cos(GAP_MID + da) * rr, Math.sin(GAP_MID + da) * rr, s];
};
/** How far out a point of the slice's top is on its pepperoni i (under 1: on it). */
function slicePepE(i: number, x: number, y: number): number {
  const q = slicePep(i);
  const a = Math.atan2(y - q[1], x - q[0]);
  return len2(x - q[0], y - q[1]) / (q[2] * (1 + 0.07 * Math.sin(3 * a + i * 2) + 0.05 * Math.sin(5 * a + i)));
}
function sliceTopH(x: number, y: number): number {
  let h = TOP + 0.016 * Math.sin(x * 5.1 + 2) * Math.sin(y * 4.4 + 1);
  for (let i = 0; i < SLICE_PEPS.length; i++) {
    const e = slicePepE(i, x, y);
    if (e < 1.05) h += (0.022 + 0.04 * e ** 4) * smooth(1.05, 0.95, e);
  }
  return h;
}
function sliceD(p: V3): number {
  const [x, y, z] = sliceLocal(p);
  const r = len2(x, y);
  const a = Math.atan2(y, x);
  const rr = rimR(a);
  const wedge = gapD(x, y) + CUT;
  const top = z - (r < rr - 0.05 && z < 0.2 && wedge < 0.05 ? sliceTopH(x, y) : TOP);
  const slab = Math.max(r - rr + 0.1, top * 0.6, -z - 0.12, wedge);
  // the crust: a puffed, baked rim at its back, with the pie's own bubbles
  const crust = Math.max(len2(r - rr + 0.13, z - 0.05) - puff(a), wedge);
  return Math.min(slab, crust) * 0.85;
}

// ——— the cheese pull: strands from both cut edges of the slice down to the pie's ———

/** A chain of capsules (a strand of cheese): its points and its radius at each. */
interface Rope {
  pts: V3[];
  rad: number[];
  lo: V3;
  hi: V3;
}
function capsule(p: V3, a: V3, b: V3, ra: number, rb: number): number {
  const bx = b[0] - a[0];
  const by = b[1] - a[1];
  const bz = b[2] - a[2];
  const px = p[0] - a[0];
  const py = p[1] - a[1];
  const pz = p[2] - a[2];
  const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return len3(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
}
function bound(pts: V3[], rad: number[]): Rope {
  const lo: V3 = [9, 9, 9];
  const hi: V3 = [-9, -9, -9];
  pts.forEach((q, i) => {
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], q[k] - rad[i]);
      hi[k] = Math.max(hi[k], q[k] + rad[i]);
    }
  });
  return { pts, rad, lo, hi };
}
/** A strand from a (on the slice) to b (on the pie): webbed wide where it tears from each, thinning to a neck, bellied
 *  out and down by `bow` (a stretched string sags). `stop` < 1: it snapped there and hangs as a drop. */
function strand(a: V3, b: V3, w: number, neck: number, bow: number, stop = 1, sway = 0, n = 12): Rope {
  const pts: V3[] = [];
  const rad: number[] = [];
  const hx0 = b[0] - a[0];
  const hy0 = b[1] - a[1];
  const hl = Math.max(1e-3, len2(hx0, hy0));
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * stop;
    const s = Math.sin(Math.PI * t);
    // and a lazy S across (it twisted as it stretched)
    const sw = sway * Math.sin(2 * Math.PI * t) * s;
    pts.push([
      a[0] + hx0 * t + (hx0 / hl) * bow * s * 0.6 - (hy0 / hl) * sw,
      a[1] + hy0 * t + (hy0 / hl) * bow * s * 0.6 + (hx0 / hl) * sw,
      a[2] + (b[2] - a[2]) * t - bow * s,
    ]);
    // a webbed foot at each end, a thin neck between (thinnest a little below the middle, where it pulls hardest)
    const web = 0.45 * Math.exp(-t * 16) + 0.8 * Math.exp(-(1 - t) * 12);
    rad.push(w * (1 - neck * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.05)) ** 1.2 + web));
  }
  if (stop < 1) rad[n] = w * 1.8;
  return bound(pts, rad);
}
/** A point on the slice's cut edge (side -1 left, 1 right), r out from its tip, on its cheese. */
function sliceEdge(side: number, r: number, dz = 0): V3 {
  const a = GAP_MID + side * (Math.PI / 8 - (CUT + 0.06) / r);
  return [Math.cos(a) * r + SHIFT[0], Math.sin(a) * r + SHIFT[1], SHIFT[2] - droop(r) - 0.045 + dz];
}
/** A point on the pie's top beside the gap (side -1 left, 1 right), r out, `off` further from the cut. */
function pieEdge(side: number, r: number, off: number): V3 {
  const a = GAP_MID + side * (Math.PI / 8 + off / r);
  return [Math.cos(a) * r, Math.sin(a) * r, TOP - 0.02];
}
/** Each side's strands: [r on the slice, r on the pie, how far out from the cut on the pie, width, neck, sag, where
 *  it snapped (1: whole), its S, and a fork's foot (r, out; 0: none)]. Every one leaves the slice's cut side (its
 *  cheese and sauce), never its crust (that starts at about r 1.95), and lands on the pie's cut edge just beside the
 *  gap. A few thick ropes that neck hard, hair-thin strings sagging in loops between them, a fork or two: the two
 *  sides unlike each other. */
type Pull = [number, number, number, number, number, number, number, number, number, number];
const PULLS: Pull[][] = [
  [
    [0.45, 0.5, 0.06, 0.045, 0.62, 0.12, 1, 0.05, 0, 0],
    [0.85, 0.92, 0.1, 0.062, 0.72, 0.14, 1, -0.08, 1.15, 0.16],
    [1.08, 1.12, 0.05, 0.016, 0.3, 0.36, 1, 0.1, 0, 0],
    [1.32, 1.4, 0.12, 0.054, 0.66, 0.12, 1, 0.06, 0, 0],
    [1.66, 1.72, 0.08, 0.062, 0.74, 0.1, 1, 0.05, 1.86, 0.18],
  ],
  [
    [0.5, 0.55, 0.08, 0.042, 0.55, 0.16, 1, -0.06, 0, 0],
    [0.82, 0.88, 0.12, 0.066, 0.74, 0.1, 1, 0.08, 0, 0],
    [1.18, 1.26, 0.1, 0.056, 0.7, 0.16, 1, -0.05, 1.5, 0.2],
    [1.4, 1.44, 0.06, 0.017, 0.3, 0.34, 1, 0.1, 0, 0],
    [1.7, 1.76, 0.1, 0.058, 0.7, 0.12, 1, -0.06, 0, 0],
  ],
];
const ROPES: Rope[] = [];
for (const side of [-1, 1]) {
  for (const [rs, rp, off, w, neck, bow, stop, sway, fr, fo] of PULLS[side < 0 ? 0 : 1]) {
    // (the thick ropes a little thicker, so they hold in the list strip)
    const main = strand(sliceEdge(side, rs), pieEdge(side, rp, off), w > 0.04 ? w * 1.25 : w, neck, bow, stop, sway);
    ROPES.push(main);
    // a fork: a second strand branching off this one's lower half to its own foot on the pie
    if (fr > 0) ROPES.push(strand(main.pts[6], pieEdge(side, fr, fo), main.rad[6] * 0.5, 0.35, 0.06));
  }
}
// a few thin bridges sagging in a U between neighbouring ropes, where they stuck together and pulled apart
for (const [i, j, ta, tb] of [
  [1, 4, 5, 5],
  [8, 9, 5, 5],
]) {
  const A = ROPES[i];
  const B = ROPES[j];
  if (A && B) ROPES.push(strand(A.pts[ta], B.pts[tb], 0.012, 0.3, 0.16, 1, 0, 8));
}
/** The strands worth testing for the pixel being traced (all of them off the pixel's ray: shadows, normals). */
let ACTIVE: Rope[] = ROPES;
function cheeseD(p: V3): number {
  let m = 9;
  for (const R0 of ACTIVE) {
    const bx = Math.max(R0.lo[0] - p[0], p[0] - R0.hi[0], R0.lo[1] - p[1], p[1] - R0.hi[1], R0.lo[2] - p[2], p[2] - R0.hi[2]);
    if (bx > m + 0.1) continue;
    let d = 9;
    for (let i = 0; i < R0.pts.length - 1; i++) d = Math.min(d, capsule(p, R0.pts[i], R0.pts[i + 1], R0.rad[i], R0.rad[i + 1]));
    m = smin(m, d, 0.03);
  }
  return m;
}
/** How thick the strand is at p (its local radius): thin strands let the lamp through. */
function cheeseRad(p: V3): number {
  let best = 9;
  let rr = 0.05;
  for (const R0 of ROPES) {
    const bx = Math.max(R0.lo[0] - p[0], p[0] - R0.hi[0], R0.lo[1] - p[1], p[1] - R0.hi[1], R0.lo[2] - p[2], p[2] - R0.hi[2]);
    if (bx > 0.05) continue;
    for (let i = 0; i < R0.pts.length - 1; i++) {
      const d = capsule(p, R0.pts[i], R0.pts[i + 1], R0.rad[i], R0.rad[i + 1]);
      if (d < best) {
        best = d;
        rr = (R0.rad[i] + R0.rad[i + 1]) / 2;
      }
    }
  }
  return rr;
}

// ——— the light: a warm lamp up and to the left, out of frame ———

const LAMP: V3 = [-2.4, -4.2, 6.0];
/** The lamp's light at p facing n (warm, falling off a little with distance), and its direction from p. */
function lampAt(p: V3, n: V3): [number, V3] {
  const l: V3 = [LAMP[0] - p[0], LAMP[1] - p[1], LAMP[2] - p[2]];
  const d2 = l[0] * l[0] + l[1] * l[1] + l[2] * l[2];
  const ld = norm(l);
  return [Math.max(0, dot(n, ld)) * (40 / (1 + d2)), ld];
}

// ——— culling ———

function sbox(lo: V3, hi: V3): [number, number, number, number] {
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1e9;
  let y1 = -1e9;
  for (let k = 0; k < 8; k++) {
    const [x, y] = CAM.proj([k & 1 ? hi[0] : lo[0], k & 2 ? hi[1] : lo[1], k & 4 ? hi[2] : lo[2]]);
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return [x0 - 4, y0 - 4, x1 + 4, y1 + 4];
}
const inBox = (b: [number, number, number, number], x: number, y: number): boolean => x > b[0] && x < b[2] && y > b[1] && y < b[3];
const SLICE_LO: V3 = [9, 9, 9];
const SLICE_HI: V3 = [-9, -9, -9];
for (const ang of [GAP0, GAP_MID, GAP1]) {
  for (const q of [[0, 0, -0.4], [Math.cos(ang) * (R + 0.3), Math.sin(ang) * (R + 0.3), 0.4]] as V3[]) {
    for (let k = 0; k < 3; k++) {
      SLICE_LO[k] = Math.min(SLICE_LO[k], q[k] + SHIFT[k] - 0.3);
      SLICE_HI[k] = Math.max(SLICE_HI[k], q[k] + SHIFT[k] + 0.3);
    }
  }
}
const SLICE_BOX = sbox(SLICE_LO, SLICE_HI);
const CHEESE_BOX = sbox(
  [Math.min(...ROPES.map((r) => r.lo[0])) - 0.1, Math.min(...ROPES.map((r) => r.lo[1])) - 0.1, -0.1] as V3,
  [Math.max(...ROPES.map((r) => r.hi[0]), SLICE_HI[0]) + 0.1, Math.max(...ROPES.map((r) => r.hi[1]), SLICE_HI[1]) + 0.1, SLICE_HI[2]],
);
const ROPE_BOX = ROPES.map((r) => sbox(r.lo, r.hi));
/** Everything that can cast a shadow on the pie, as a box in the plane. */
const OCC_LO = [Math.min(SLICE_LO[0], ...ROPES.map((r) => r.lo[0])), Math.min(SLICE_LO[1], ...ROPES.map((r) => r.lo[1]))];
const OCC_HI = [Math.max(SLICE_HI[0], ...ROPES.map((r) => r.hi[0])), Math.max(SLICE_HI[1], ...ROPES.map((r) => r.hi[1]))];
let wantSlice = true;
let wantCheese = true;
function wantAll(on: boolean, x = 0, y = 0): void {
  wantSlice = on || inBox(SLICE_BOX, x, y);
  wantCheese = on || inBox(CHEESE_BOX, x, y);
  // (on: the ray's hit is being shaded, its own strands stay the ones to test)
  if (!on) ACTIVE = ROPES.filter((_, i) => inBox(ROPE_BOX[i], x, y));
}

function sdf(p: V3): number {
  let m = Math.min(pizzaD(p), panD(p));
  if (wantSlice) m = Math.min(m, sliceD(p));
  if (wantCheese) m = smin(m, cheeseD(p), 0.06);
  return m;
}

/** Part ids: 1 the cheese pull and drips, 2 the pizza's top, 3 its crust and cut walls, 4 the pan, 5 the slice's
 *  top, 6 its crust and underside, 10… the pepperoni (the pizza's, then the slice's). */
function partAt(p: V3, n: V3): number {
  const dc = cheeseD(p);
  const dz = pizzaD(p);
  const dp = panD(p);
  const ds = sliceD(p);
  const m = Math.min(dc, dz, dp, ds);
  if (m === dc) return 1;
  if (m === dp) return 4;
  if (m === dz) {
    const r = len2(p[0], p[1]);
    if (n[2] > 0.6 && r < rimR(Math.atan2(p[1], p[0])) - 0.3 && p[2] > TOP - 0.03 && p[2] < TOP + 0.075) {
      const [i] = pepAt(p[0], p[1]);
      return i >= 0 ? 10 + i : 2;
    }
    return 3;
  }
  const [a, b, c] = sliceLocal(p);
  if (len2(a, b) < rimR(Math.atan2(b, a)) - 0.3 && c > -0.03 && c < 0.075 && n[2] > 0.45) {
    for (let i = 0; i < SLICE_PEPS.length; i++) if (slicePepE(i, a, b) < 1) return 10 + PEPS.length + i;
    return 5;
  }
  return 6;
}

// ——— shading ———

/** The far lamps' dim warmth from behind and above (a rim on what faces back). */
const BACK = norm([0.2, 0.9, 0.5]);
/** The dim room's fill from above. */
const ROOM = norm([-0.3, -0.4, 1]);

function shadeCheese(p: V3, n: V3, d: V3): RGB {
  const nv = Math.max(0, -dot(n, d));
  const r = reflect(d, n);
  const [k, ld] = lampAt(p, n);
  // how thin the strand is here: the thin ones let the lamp through (paler, a clear yellow), the thick ones are an
  // opaque gold with a real shade side
  const thin = smooth(0.06, 0.018, cheeseRad(p));
  // molten mozzarella: a deep amber in shade, through a saturated orange-gold to cream where it faces the lamp
  let c = lerp3(hx('#6a2a0a'), hx('#e8901e'), smooth(0.02, 0.4, k));
  c = lerp3(c, hx('#ffe08a'), smooth(0.45, 1.05, k));
  // stretched: fine fibres running along it, a few long darker seams
  const g = fbm(p[0] * 3 + p[1] * 3, p[2] * 40, 2);
  c = mul3(c, 0.86 + 0.24 * g);
  c = lerp3(c, mul3(hx('#b05a14'), 0.4 + 0.6 * Math.min(1, k)), 0.55 * (1 - nv) ** 2 * (1 - thin));
  // the light through it: thin strands glow a clear warm yellow all through, lit from behind by the room's lamps
  c = lerp3(c, hx('#ffd060'), 0.55 * thin);
  // the lamp's hot glint along each strand, a gold rim on the edges facing it, the room's fill
  c = add3(c, [460, 420, 330], smooth(0.86, 0.95, dot(r, ld)) * (1 - 0.4 * thin));
  // a hot rim along the top edge of each strand, where it turns up to the lamp
  c = add3(c, hx('#ffd27a'), 0.55 * (1 - nv) ** 2 * smooth(0.1, 0.6, dot(n, ld)));
  c = add3(c, hx('#ffb050'), 0.5 * (1 - nv) ** 3 * Math.min(1, k));
  c = add3(c, hx('#ffc070'), 0.25 * smooth(0.5, 1, dot(n, BACK)));
  return c;
}
/** Baked mozzarella at a point of its surface (u, v): melted cream-gold, pools of orange grease, crisp browned blisters
 *  (each a golden-brown spot, darker at its rim). */
function cheeseAlb(u: number, v: number, seed: number, bake = 1): RGB {
  const g = fbm(u * 2.6 + seed, v * 2.6, 3);
  let alb = lerp3(hx('#e4a844'), hx('#f8dc8e'), smooth(0.3, 0.7, g));
  // baked unevenly: broad golden-brown patches where the oven caught it, paler where it stayed molten
  alb = lerp3(alb, hx('#c27a2a'), 0.7 * bake * smooth(0.5, 0.68, fbm(u * 1.3 + seed * 3, v * 1.3 - 2, 3)));
  // grease pooling orange in the low spots, and the sauce showing red through a few thin places
  alb = lerp3(alb, hx('#e07a22'), 0.6 * smooth(0.56, 0.76, fbm(u * 1.7, v * 1.7 + seed, 2)));
  alb = lerp3(alb, hx('#b8361c'), 0.85 * smooth(0.71, 0.75, fbm(u * 2.2 + 7, v * 2.2 + seed, 2)));
  // blisters: browned bubbles of every size, darker at their rims, some charred at the crown
  const S = 0.34;
  const cu = Math.floor(u / S);
  const cv = Math.floor(v / S);
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 2; i++) {
      const gu = cu + i - (u / S - cu < 0.5 ? 1 : 0);
      const gv = cv + j - (v / S - cv < 0.5 ? 1 : 0);
      if (hash(gu + seed * 31, gv) < 0.35 + 0.3 * (1 - bake)) continue;
      const bu = (gu + 0.2 + 0.6 * hash(gu, gv + 7)) * S;
      const bv = (gv + 0.2 + 0.6 * hash(gu + 3, gv)) * S;
      const br = S * (0.12 + 0.3 * hash(gu + 5, gv + 5) ** 2);
      const e = len2((u - bu) * 1.2, v - bv) / br;
      if (e < 1) {
        alb = lerp3(hx('#d08a34'), hx('#7a3c12'), smooth(0.35, 1, e));
        if (br > S * 0.3 && e < 0.35) alb = lerp3(alb, hx('#3a1a0a'), 0.7);
      }
    }
  }
  return alb;
}

/** Whether the slice or the pull stands between p and the lamp. */
function shadowed(p: V3, n: V3, ld: V3): boolean {
  // (quick out: the line towards the lamp, up to the slice's height, passes nowhere near the slice or the strands)
  const h = (SLICE_HI[2] - p[2]) / Math.max(0.05, ld[2]);
  const qx = p[0] + ld[0] * h;
  const qy = p[1] + ld[1] * h;
  if (Math.max(p[0], qx) < OCC_LO[0] || Math.min(p[0], qx) > OCC_HI[0] || Math.max(p[1], qy) < OCC_LO[1] || Math.min(p[1], qy) > OCC_HI[1]) return false;
  const o = addV(p, n, 0.05);
  const occ = (q: V3): number => Math.min(sliceD(q), cheeseD(q));
  const was = ACTIVE;
  ACTIVE = ROPES;
  // (from a little way off: a strand's own webbed foot doesn't ring itself in shadow)
  const hit = march(occ, o, ld, 0.14, 6, 0.004, 48) > 0;
  ACTIVE = was;
  return hit;
}

function shadePizzaTop(p: V3, n: V3, d: V3): RGB {
  const r = reflect(d, n);
  const [k, ld] = lampAt(p, n);
  const alb = cheeseAlb(p[0], p[1], 0);
  // the slice and the pull cast their shadow on the pie, towards us and to the right, away from the lamp
  const lit = shadowed(p, n, ld) ? 0.32 : 1;
  // the lamp's pool: hottest round the pull's foot, falling off towards the far rim
  const pool = 0.6 + 0.75 * Math.exp(-((len2(p[0] + 0.5, p[1] - 0.6) / 1.6) ** 2));
  // (its baked cheese warmer than the room's grey: a gold cast under the lamp)
  let c = mul3(lerp3(alb, hx('#f0b050'), 0.25), 0.16 + 1.45 * Math.min(1.3, k) * pool * lit);
  c = add3(c, hx('#3a2418'), 0.2 * smooth(-0.3, 1, dot(n, ROOM)));
  // the melted cheese's sheen: a broad warm gloss and a crisp glint
  c = add3(c, hx('#fff0c8'), lit * (0.25 * smooth(0.75, 0.95, dot(r, ld)) + 0.5 * smooth(0.93, 0.98, dot(r, ld))));
  return c;
}

function shadePep(p: V3, n: V3, d: V3, e: number, seed: number): RGB {
  const [k, ld] = lampAt(p, n);
  // baked: a deep red middle where its grease pooled in the cup, the rim curled up and charred to a ragged black-brown
  // (more on some than others), a thin crisp ring just inside the char
  let alb = lerp3(hx('#b8281a'), hx('#8a1a0e'), smooth(0.2, 0.75, e));
  const ch = 0.7 + 0.12 * hash(seed, 11) + 0.08 * Math.sin(Math.atan2(p[1], p[0]) * 7 + seed) + 0.06 * fbm(p[0] * 20, p[1] * 20, 2);
  alb = lerp3(alb, hx('#e2683a'), (0.2 + 0.5 * hash(seed, 12)) * smooth(ch - 0.2, ch - 0.07, e) * smooth(ch, ch - 0.06, e));
  alb = lerp3(alb, hx('#2a0c06'), smooth(ch, ch + 0.08, e));
  alb = mul3(alb, 0.82 + 0.34 * fbm(p[0] * 14 + seed, p[1] * 14, 2));
  let c = mul3(alb, 0.12 + 0.85 * Math.min(1.3, k));
  // the grease in the cup: an orange pool with a hot glint
  const r = reflect(d, n);
  c = add3(c, hx('#e86a20'), 0.25 * smooth(0.55, 0.2, e) * Math.min(1, k));
  c = add3(c, hx('#fff4d8'), (e < 0.6 ? 1 : 0.4) * smooth(0.9, 0.98, dot(r, ld)));
  return add3(c, hx('#ffb060'), 0.25 * smooth(0.6, 1, dot(n, BACK)));
}

/** A baked crust's colour at p: deep gold, browned where it puffed highest, a few big charred leopard spots, paler
 *  and floury on its underside. */
function crustAlb(p: V3, up: number): RGB {
  const g = fbm(p[0] * 5, p[1] * 5 + p[2] * 5, 3);
  let alb = lerp3(hx('#c0641c'), hx('#f2b254'), smooth(0.2, 0.8, g));
  // browned on the crown of the puff, pale where it sat on the pan
  alb = lerp3(alb, hx('#8a3a10'), 0.5 * smooth(0.4, 0.95, up) * smooth(0.45, 0.75, fbm(p[0] * 3 + 9, p[1] * 3 + p[2] * 3, 2)));
  alb = lerp3(alb, hx('#e8c48a'), 0.5 * smooth(-0.2, -0.7, up));
  // leopard spots: a few big charred blisters with a browned ring
  const sp = fbm(p[0] * 9 + 3, p[1] * 9 + p[2] * 9, 2);
  alb = lerp3(alb, hx('#6a3010'), smooth(0.64, 0.7, sp));
  alb = lerp3(alb, hx('#24100a'), smooth(0.72, 0.76, sp));
  return alb;
}
/** The layers a cut shows, at height z (from the top): a band of melted cheese, a red line of sauce, the pale crumb. */
function layersAlb(rr: number, z: number, g: number): RGB {
  const wob = 0.012 * Math.sin(rr * 23) + 0.01 * fbm(rr * 9, 2, 2);
  if (z > -0.06 + wob) return lerp3(hx('#f2c45a'), hx('#ffe08a'), g);
  if (z > -0.092 + wob) return lerp3(hx('#a8241a'), hx('#c8401e'), g);
  return fbm(rr * 14, z * 30, 2) > 0.68 ? hx('#8a5a2a') : lerp3(hx('#d8a868'), hx('#f0d098'), g);
}
/** A crust cut through: an open golden crumb inside its baked skin. */
function crumbAlb(rr: number, rim: number, z: number, g: number, a: number): RGB {
  const skin = len2(rr - rim + 0.13, z - 0.05) - puff(a);
  let alb = lerp3(hx('#b07432'), hx('#d8a45e'), g);
  if (fbm(rr * 22, z * 22, 2) > 0.66) alb = hx('#8a5424');
  if (skin > -0.03 || z < -0.1) alb = lerp3(hx('#8a4a1c'), hx('#b86a28'), g);
  return alb;
}

function shadeCrust(p: V3, n: V3, d: V3): RGB {
  const nv = Math.max(0, -dot(n, d));
  const [k] = lampAt(p, n);
  const rr = len2(p[0], p[1]);
  const a = Math.atan2(p[1], p[0]);
  const rim = rimR(a);
  const g = fbm(p[0] * 6, p[1] * 6 + p[2] * 6, 3);
  let alb: RGB;
  // the pie's own cut walls beside the gap: the layers, the crust cut through
  const cut = Math.abs(gapD(p[0], p[1])) < 0.015 && Math.abs(n[2]) < 0.6;
  if (cut) alb = rr < rim - 0.3 ? layersAlb(rr, p[2], g) : crumbAlb(rr, rim, p[2], g, a);
  else alb = crustAlb(p, n[2]);
  let c = mul3(alb, (cut ? 0.3 : 0.1) + 0.9 * Math.min(1.3, k));
  c = add3(c, hx('#ffb060'), 0.35 * smooth(0.5, 1, dot(n, BACK)) + 0.4 * (1 - nv) ** 3);
  c = add3(c, hx('#2a2440'), 0.15 * smooth(-0.3, 1, dot(n, ROOM)));
  return c;
}

function shadePan(p: V3, n: V3, d: V3): RGB {
  const r = reflect(d, n);
  const [k, ld] = lampAt(p, n);
  // dark steel: the room and the lamp mirrored
  // (its brushed face takes the walnut table's warm brown and the lamp's light, so it never goes dead)
  let c: RGB = lerp3(hx('#2a2220'), hx('#4a4448'), smooth(-0.2, 0.8, r[2]) * 0.6);
  c = add3(c, hx('#ffe0b0'), 1.4 * smooth(0.88, 0.98, dot(r, ld)));
  c = add3(c, hx('#9a7050'), 0.7 * Math.min(1, k));
  c = mul3(c, 0.85 + 0.2 * fbm(p[0] * 3 + p[1] * 40, p[1] * 3, 2));
  // the lip's rolled edge catching the lamp: a warm line round the lit side
  c = add3(c, hx('#ffc890'), 0.9 * smooth(PAN_R - 0.07, PAN_R - 0.02, len2(p[0], p[1])) * smooth(0.3, 0.85, dot(n, ld)));
  // where the slice was: sauce and torn cheese left on the pan, lit by the lamp
  if (len2(p[0], p[1]) < R - 0.1 && gapD(p[0], p[1]) < 0) {
    const sm = fbm(p[0] * 3.2, p[1] * 3.2, 3);
    const sauce = smooth(0.42, 0.5, sm);
    const shred = smooth(0.66, 0.72, fbm(p[0] * 7 + 3, p[1] * 7, 2));
    const lt = 0.35 + 0.8 * Math.min(1, k);
    c = lerp3(c, mul3(hx('#a8301a'), lt), sauce * 0.9);
    c = lerp3(c, mul3(hx('#f0c060'), lt), shred);
    // the torn cheese left along the gap's edges: a ragged pale lip, dragged in streaks towards the middle
    const edge = -gapD(p[0], p[1]);
    const lip = smooth(0.16, 0.04, edge + 0.05 * fbm(p[0] * 9, p[1] * 9, 2)) * smooth(0.5, 0.62, fbm(len2(p[0], p[1]) * 6, edge * 30, 2) + 0.25 * smooth(0.1, 0.0, edge));
    c = lerp3(c, mul3(lerp3(hx('#f0b850'), hx('#ffe6a0'), fbm(p[0] * 20, p[1] * 20, 2)), lt * 1.1), lip);
  }
  return c;
}

function shadeSlice(p: V3, n: V3, d: V3, top: boolean): RGB {
  const nv = Math.max(0, -dot(n, d));
  const [k, ld] = lampAt(p, n);
  const [a] = sliceLocal(p);
  if (top) {
    const [, b] = sliceLocal(p);
    const alb = cheeseAlb(a, b, 4, 0.8);
    let c = mul3(alb, 0.4 + 1.0 * Math.min(1.3, k));
    // the cheese's gloss: the lamp's glint
    c = add3(c, hx('#fff4d8'), 0.25 * smooth(0.7, 0.92, dot(reflect(d, n), ld)) + 0.6 * smooth(0.93, 0.98, dot(reflect(d, n), ld)));
    c = add3(c, hx('#ffc070'), 0.3 * smooth(0.5, 1, dot(n, BACK)));
    c = add3(c, hx('#2a2440'), 0.2 * smooth(-0.3, 1, dot(n, ROOM)));
    // the lamp's warm rim along the edges that turn towards it
    c = add3(c, hx('#ffb060'), 0.7 * (1 - nv) ** 2 * smooth(0, 0.5, dot(n, ld)));
    return c;
  }
  // the bread: its baked underside and crust, and along its cut sides the layers it was cut through (a band of
  // melted cheese on top, a red line of sauce, the pale crumb with its holes)
  const [, b, z] = sliceLocal(p);
  const rr = len2(a, b);
  const ang = Math.atan2(b, a);
  const rim = rimR(ang);
  const g = fbm(p[0] * 6, p[1] * 6 + p[2] * 6, 3);
  let alb = lerp3(hx('#a8642a'), hx('#e0a458'), g);
  const cut = Math.abs(gapD(a, b) + CUT) < 0.015 && Math.abs(n[2]) < 0.6;
  if (cut && rr < rim - 0.3) alb = layersAlb(rr, z, g);
  else if (cut) alb = crumbAlb(rr, rim, z, g, ang);
  else if (rr > rim - 0.4) alb = crustAlb(p, n[2]);
  // (the cut faces turned from the lamp still take the warm light off the pie under them)
  let c = mul3(alb, (cut ? 0.42 : 0.1) + 0.95 * Math.min(1.3, k));
  c = add3(c, hx('#ffb060'), 0.6 * (1 - nv) ** 3 * Math.min(1, k * 1.5));
  c = add3(c, hx('#ffb060'), 0.35 * smooth(0.5, 1, dot(n, BACK)));
  return c;
}

function shade(id: number, p: V3, n: V3, d: V3): Sample {
  if (id === 1) return { id, c: shadeCheese(p, n, d) };
  if (id === 2) return { id, c: shadePizzaTop(p, n, d) };
  if (id === 3) return { id, c: shadeCrust(p, n, d) };
  if (id === 4) return { id, c: shadePan(p, n, d) };
  if (id === 5 || id === 6) return { id, c: shadeSlice(p, n, d, id === 5) };
  const i = id - 10;
  if (i < PEPS.length) return { id, c: shadePep(p, n, d, pepE(i, p[0], p[1]), PEPS[i][3]) };
  const j = i - PEPS.length;
  const [a, b] = sliceLocal(p);
  return { id, c: shadePep(p, n, d, slicePepE(j, a, b), 50 + j) };
}

function inkW(a: number, b: number): number {
  // the strands outlined lightly (a heavy line makes them tubes)
  if (a === 1 || b === 1) return !a || !b ? 1.7 : (a === 2 || a === 5 || b === 2 || b === 5) ? 0 : 1.2;
  if (!a || !b) return 3.0;
  if (a >= 10 || b >= 10) return 1.4;
  // the cheese melting into what it pulls from: no line
  if ((a === 1 && (b === 2 || b === 5)) || (b === 1 && (a === 2 || a === 5))) return 0;
  return 2.0;
}

function paintSolids(ctx: Ctx): void {
  const eye = CAM.eye;
  const sample = (x: number, y: number): Sample | null => {
    wantAll(false, x, y);
    const d = CAM.ray(x, y);
    const t = march(sdf, eye, d, 4, 16, 0.0015, 140);
    if (t < 0) return null;
    const p = addV(eye, d, t);
    wantAll(true);
    const n = normalAt(sdf, p, 0.0015);
    return shade(partAt(p, n), p, n, d);
  };
  traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 90);
}

// ——— the pizzeria in the dark ———

/** Where the table's back edge meets the wall on the card. */
const TABLE_Y = 178;
/** Where the lamp's pool sits on the wall: behind the slice, towards the lamp's side. */
const POOL = CAM.proj([-0.8, 2.8, 1.9]);

function wallPx(x: number, y: number, o: Float32Array): void {
  // old brick, near-black, the lamp's warm light pooled on it behind the slice, each brick's top edge rimmed
  const BH = 17;
  const BW = 46;
  const row = Math.floor(y / BH);
  const off = row % 2 ? BW / 2 : 0;
  const bx = (((x + off) % BW) + BW) % BW;
  const by = ((y % BH) + BH) % BH;
  const mortar = bx < 2.5 || by < 2.5;
  const col = Math.floor((x + off) / BW);
  const tone = 0.7 + 0.5 * hash(col, row);
  const grain = fbm(x * 0.12, y * 0.12, 2);
  let c: RGB = mortar ? hx('#07080c') : mul3(lerp3(hx('#1a0e0e'), hx('#2a1612'), grain), tone);
  // the lamp's light on the wall: a warm pool, the bricks' faces lit, the mortar in shadow
  const sd = len2(x - POOL[0], (y - POOL[1]) * 1.2);
  const pool = Math.exp(-sd / 170);
  if (!mortar) {
    c = add3(c, hx('#b0582a'), 1.15 * pool * tone);
    // each brick's top edge catching it
    c = add3(c, hx('#ffb070'), 0.55 * pool * smooth(5, 2.5, by));
  }
  // the room falls away into the dark at the top
  c = mul3(c, 0.5 + 0.35 * smooth(0, 120, y));
  // the table under the pan, from about the pizza's back edge down: dark walnut planks running across, the lamp's
  // warm light falling on them near the pan and fading off to the right
  if (y > TABLE_Y) {
    const ty = y - TABLE_Y;
    const plank = Math.floor((ty + 4) / (10 + ty * 0.18));
    const seam = ((ty + 4) % (10 + ty * 0.18)) < 1.6;
    const wg = fbm(x * 0.03 + plank * 7, y * 0.4, 3);
    let wc = lerp3(hx('#2a140a'), hx('#5a3018'), wg) as RGB;
    wc = mul3(wc, 0.85 + 0.3 * hash(plank, 9));
    const lit = Math.exp(-(((x - 300) / 260) ** 2)) * (0.5 + 0.5 * smooth(0, 90, ty));
    wc = add3(wc, hx('#c06a30'), 0.55 * lit);
    if (seam) wc = mul3(wc, 0.35);
    c = lerp3(c, wc, smooth(TABLE_Y, TABLE_Y + 3, y));
  }
  put(o, c);
}

/** The pizzeria's lamps strung far off along the top: small crisp discs, warm and dim. */
function lamps(ctx: Ctx): void {
  ctx.save();
  ctx.strokeStyle = '#0a0a10';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let x = -10; x <= W + 10; x += 6) {
    const y = 26 + 14 * Math.sin((x / W) * Math.PI) - 8 * Math.sin((x / W) * Math.PI * 3);
    if (x === -10) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const x = 20 + i * 66;
    const y = 26 + 14 * Math.sin((x / W) * Math.PI) - 8 * Math.sin((x / W) * Math.PI * 3) + 6;
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 0, x, y, 16);
    g.addColorStop(0, rgba('#ff9a40', 0.28));
    g.addColorStop(1, rgba('#ff7020', 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - 16, y - 16, 32, 32);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#0a0a10';
    ctx.fillRect(x - 2, y - 7, 4, 4);
    ctx.fillStyle = '#ffc070';
    ctx.beginPath();
    ctx.ellipse(x, y, 3.2, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff0d0';
    ctx.beginPath();
    ctx.arc(x, y + 0.5, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

const L = keyLight({ x: POOL[0], y: POOL[1], col: '#ffb060', reach: 320, dark: '#07050a', fill: '#2a1c30', hot: '#fff4d8', rimCol: '#ffd090' });

export const STRETCH_CARD: CardSceneSpec = {
  id: 'stretch',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 150, r: 118 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, wallPx);
        lamps(ctx);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => {
        paintSolids(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.04, cool: 0.15, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.35, 0.45),
};

registerCardScene(STRETCH_CARD);
