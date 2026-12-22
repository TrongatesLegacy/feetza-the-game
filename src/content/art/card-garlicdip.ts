// Garlic Dip's card (Common: a still; Tron's round 3 note (2026-12-21): "too many shadows, looking blocky; look up
// inspiration on the web"; round 2's on round 1's chip-in-the-dip: "more nachos maybe a bowl of nachos with the dip
// bowl in the middle"). So: on an oak dining table at night, a wide stoneware platter heaped with tortilla chips, the
// cobalt bowl of thick garlic dip sitting in the middle of the heap, one big chip plunged tip-first into the dip with
// a scoop riding up its face; a head of garlic on the table beside the platter, clear of it. No foot.
//
// Lit as food photographers light a nacho platter (read for reference, nothing copied): one big, soft, warm key from
// the side and a little behind, its shadows filled (a bounce card's job, here the warm room), so the chips read by
// their own toasted colour, curl and salt, with gentle shading and no hard dark wedges between them. One named light:
// a pendant lamp over the table, off the frame's upper left, its pool soft-edged on the oak and up the plum striped
// wall; its shadows wide and soft and never darker than a warm half-tone (SHADOW_FLOOR). The chips are matte toasted
// corn (form.ts, their shade side lifted to a warm gold), each its own inked part so the heap reads chip by chip; the
// dip matte cream with a swirl, a soft peak, a gloss and crisp glints, olive oil, parsley, garlic and paprika flecks;
// the bowl glossy cobalt with a cream lip; the platter a warm grey-brown stoneware, its rolled lip a lit rim.
//
// Per pixel in one 3D scene, traced with march.ts and inked. Solid throughout (Tron's round 4 note, 2026-12-21: "can see
// table through the plate; some of the nachos go through the edge of the dip bowl or through each other"): the platter
// traced whole, and no chip ever entering another, the bowl or the platter. Tron's round 5 note: "try and layer the
// nachos mostly horizontally and filling the plate; the garlic is eating into the plate"; his round 6 note: "some of
// the top nachos towards the back look like they are defying gravity, and also the nachos are too thick". So the
// chips are thin (about a fortieth of their length, their edge a hairline) and the heap is poured as nachos fall: a
// ring tucked round the bowl, then chip after chip dropped where it lands lowest on the platter and the chips already
// there, let settle (tipped until its centre of mass sits lowest, so it lies along what's under it), and kept only if
// what it touches surrounds its middle, so no chip balances on an edge or a corner or hangs out over nothing. A low,
// even, shingled layer fills the platter to its rim, the bowl's front clear. Every chip sits clear of the others, so
// the nearest along a ray is the one seen; a soft warm contact shade where one lies over another. The garlic head sits
// on the table at the platter's back right, clear of it. The heap is built on the first paint, not on load.

import { type CardSceneSpec } from '../../art/scene/card';
import { dither, formTone, rampOf } from '../../art/scene/form';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, camera, march, normalAt, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, smooth } from '../../art/scene/pixels';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const INK = '#0e070a';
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

// ——— the camera (world units: z up, y away; the table's top at z = 0) ———

const CAM_K = 560;
const CAM = camera({ cx: 300, cy: 190, k: CAM_K, pitch: (39 * Math.PI) / 180, dist: 8.2 });
const EYE = CAM.eye;

// ——— the lamp: a pendant over the table, off the upper left, a hard cone down onto the bowl ———

const LAMP: V3 = [-2.6, -0.6, 4.8];
const LAMP_AIM = nrm([0.3 - LAMP[0], 0.3 - LAMP[1], 0.0 - LAMP[2]]);
const CONE_COS = Math.cos((30 * Math.PI) / 180);
const WARM: RGB = [1.0, 0.82, 0.56];
const inCone = (p: V3): number => {
  const l = nrm([p[0] - LAMP[0], p[1] - LAMP[1], p[2] - LAMP[2]]);
  return smooth(CONE_COS - 0.08, CONE_COS + 0.06, dot(l, LAMP_AIM));
};
function lampAt(p: V3): [V3, number] {
  const dx = LAMP[0] - p[0];
  const dy = LAMP[1] - p[1];
  const dz = LAMP[2] - p[2];
  const d2 = dx * dx + dy * dy + dz * dz;
  const d = Math.sqrt(d2);
  return [[dx / d, dy / d, dz / d], 34 / (6 + d2)];
}

// ——— the bowl: a footed cobalt dip bowl, a spherical shell cut at its lip ———

const BX = 0.05;
const BY = 0.25;
const SZ = 1.15;
const SR = 1.22;
const LIP = 0.62;
const DIP0 = 0.5;
function bowlD(p: V3): number {
  const x = p[0] - BX;
  const y = p[1] - BY;
  const q = len2(x, y);
  const s = len2(q, p[2] - SZ);
  let d = Math.max(s - SR, SR - 0.075 - s, p[2] - LIP, 0.02 - p[2]);
  // the lip rolled round
  const lr = Math.sqrt(SR * SR - (LIP - SZ) ** 2) - 0.035;
  d = Math.min(d, len2(q - lr, p[2] - LIP) - 0.065);
  // the foot ring
  d = Math.min(d, Math.max(q - 0.58, 0.48 - q, p[2] - 0.1, -p[2]));
  return d;
}

// ——— the chip: a curved triangle of tortilla, tip-down in the dip ———

const TIP: V3 = [0.32, 0.02, 0.36];
const CU = nrm([-0.6, 0.42, 0.68]);
const CN = nrm(crossV(CU, crossV([0.95, -1, 0.3], CU)));
const CV = crossV(CN, CU);
const CL = 1.5;
const CHW = 0.6;
const CT = 0.014;
const ch = { a: 0, b: 0, c: 0 };
function chipLocal(p: V3, o: V3, u: V3, v: V3, n: V3, bend: number): void {
  const x = p[0] - o[0];
  const y = p[1] - o[1];
  const z = p[2] - o[2];
  ch.a = x * u[0] + y * u[1] + z * u[2];
  ch.b = x * v[0] + y * v[1] + z * v[2];
  // the chip cupped across its width
  ch.c = x * n[0] + y * n[1] + z * n[2] - bend * ch.b * ch.b;
}
/** A triangle's 2D distance: its tip at (0, 0), its base at a = L, half-width hw there. */
function triD(a: number, b: number, L: number, hw: number): number {
  const ab = Math.abs(b);
  const k = hw / L;
  // the slanted side (through the tip) and the base
  let d = Math.max((ab - k * a) / Math.sqrt(1 + k * k), a - L);
  // behind the tip: the distance is to the tip point
  if (a < 0 && ab < -a / k) d = len2(a, ab);
  return d;
}
function chipShape(L: number, hw: number, t: number): number {
  // a slab with its edges rounded (inset 0.04, rounded back out)
  const ex = triD(ch.a, ch.b, L, hw) + 0.04;
  const ez = Math.abs(ch.c) - t;
  return Math.min(Math.max(ex, ez), 0) + len2(Math.max(ex, 0), Math.max(ez, 0));
}
/** The dip riding up the chip's face from where it went in: a fat dollop on its near side. */
const DOL: V3 = [TIP[0] + CU[0] * 0.38 + CN[0] * 0.03, TIP[1] + CU[1] * 0.38 + CN[1] * 0.03, TIP[2] + CU[2] * 0.38 + CN[2] * 0.03];
function dollopD(p: V3): number {
  // (far from it: a bound from its widest reach)
  const far = len3(p[0] - DOL[0], p[1] - DOL[1], p[2] - DOL[2]);
  if (far > 1) return (far / 1.9 - 0.33) * 0.2;
  chipLocal(p, DOL, CU, CV, CN, 0.3);
  // a smear of dip on the chip's near face (towards CN, us), running up it from the bowl, its top edge lumpy
  const a = ch.a + 0.04 * Math.sin(ch.b * 22);
  const r = 0.3 - 0.13 * smooth(-0.1, 0.4, a);
  return (len3(a / 1.9, ch.b / 1.15, (ch.c - 0.015) / 0.2) - r) * 0.2;
}

// ——— the nachos: a heap of chips filling a wide stoneware platter round the dip bowl ———

/** A chip: its tip, along it (tip to base), across it, its face's normal, its length, half-width at the base, its
 *  cup; its bounding sphere. */
interface Chip {
  o: V3;
  u: V3;
  v: V3;
  n: V3;
  L: number;
  hw: number;
  bend: number;
  c: V3;
  r: number;
}
function chipOf(o: V3, u0: V3, up: V3, L: number, hw: number, bend: number): Chip {
  const u = nrm(u0);
  const n = nrm(crossV(u, crossV(up, u)));
  const v = crossV(n, u);
  return { o, u, v, n, L, hw, bend, c: [o[0] + u[0] * L * 0.6, o[1] + u[1] * L * 0.6, o[2] + u[2] * L * 0.6], r: L * 0.62 + 0.06 };
}
/** The platter: a wide shallow stoneware bowl round the dip bowl, its floor on the table (z 0), its wall rising to a
 *  rolled lip. A sphere's shell cut flat. */
const PX = BX;
const PY = BY;
const PSZ = 3.5;
const PSR = 4.09;
const PLIP = 0.42;
const PFLOOR = Math.sqrt(PSR * PSR - PSZ * PSZ);
function platterD(p: V3): number {
  const q = len2(p[0] - PX, p[1] - PY);
  const s = len2(q, p[2] - PSZ);
  let d = Math.max(s - PSR, PSR - 0.08 - s, p[2] - PLIP, -p[2]);
  const lr = Math.sqrt(PSR * PSR - (PLIP - PSZ) ** 2) - 0.04;
  d = Math.min(d, len2(q - lr, p[2] - PLIP) - 0.05);
  return d;
}
const CHIPS: Chip[] = [chipOf(TIP, CU, CN, CL, CHW, 0.3)];
function chipI(p: V3, i: number): number {
  const C = CHIPS[i];
  chipLocal(p, C.o, C.u, C.v, C.n, C.bend);
  return chipShape(C.L, C.hw, CT) * 0.8;
}
/** A chip's points on one face (`c`: -CT its underside, +CT its top) on a grid `step` apart across it, its outline
 *  and corners included; its (a, b) beside each when `ab` is given. */
function facePts(C: Chip, step: number, c: number, ab?: [number, number][]): V3[] {
  const pts: V3[] = [];
  const NA = Math.ceil(C.L / step);
  for (let ia = 0; ia <= NA; ia++) {
    const a = (C.L * ia) / NA;
    const hw = C.hw * (a / C.L);
    const NB = Math.max(1, Math.ceil((2 * hw) / step));
    for (let ib = 0; ib <= NB; ib++) {
      const b = -hw + (2 * hw * ib) / NB;
      const w = c + C.bend * b * b;
      pts.push([C.o[0] + C.u[0] * a + C.v[0] * b + C.n[0] * w, C.o[1] + C.u[1] * a + C.v[1] * b + C.n[1] * w, C.o[2] + C.u[2] * a + C.v[2] * b + C.n[2] * w]);
      ab?.push([a, b]);
    }
  }
  return pts;
}
/** The gap a chip keeps from whatever it rests on. */
const GAP = 0.02;
/** The heap's top: a height field over the platter, each cell the highest chip top over it or its neighbours (so a
 *  chip dropped on it rests on the chips already there, never in them). */
const HS = 0.02;
const HN = 300;
const HX0 = PX - 3;
const HY0 = PY - 3;
const HM = new Float32Array(HN * HN).fill(-9);
function hmAt(x: number, y: number): number {
  const i = Math.floor((x - HX0) / HS);
  const j = Math.floor((y - HY0) / HS);
  return i < 0 || j < 0 || i >= HN || j >= HN ? -9 : HM[j * HN + i];
}
function splat(C: Chip): void {
  for (const p of facePts(C, HS * 0.6, CT)) {
    const i0 = Math.floor((p[0] - HX0) / HS);
    const j0 = Math.floor((p[1] - HY0) / HS);
    for (let j = Math.max(0, j0 - 1); j <= Math.min(HN - 1, j0 + 1); j++) {
      for (let i = Math.max(0, i0 - 1); i <= Math.min(HN - 1, i0 + 1); i++) HM[j * HN + i] = Math.max(HM[j * HN + i], p[2]);
    }
  }
}
/** What isn't a loose chip: the table, the platter, and near the middle the dip bowl with its dip and plunged chip. */
function fixedD(p: V3): number {
  let d = Math.min(p[2], platterD(p));
  if (len2(p[0] - BX, p[1] - BY) < 1.75) d = Math.min(d, bowlD(p), dipD(p), dollopD(p), chipI(p, 0));
  return d;
}
/** A chip's centre of mass (a triangle's: two thirds of the way from its tip to its base) and its height. */
const comZ = (C: Chip): number => C.o[2] + (C.u[2] * 2 * C.L) / 3;
/** A chip posed with its middle at (x, y), its tip along angle a, its face's normal along (tx, ty, 1), dropped from
 *  above onto the heap: lifted until its underside clears the heap's top and it clears the platter and the bowl by GAP;
 *  null if it would jam (wedged under the bowl's belly or against the wall). */
function pose(x: number, y: number, a: number, L: number, bend: number, tx: number, ty: number): Chip | null {
  const up = nrm([tx, ty, 1]);
  const u0: V3 = [Math.cos(a), Math.sin(a), 0];
  const u = nrm([u0[0] - up[0] * dot(u0, up), u0[1] - up[1] * dot(u0, up), u0[2] - up[2] * dot(u0, up)]);
  const C = chipOf([x - u[0] * L * 0.6, y - u[1] * L * 0.6, 0], u, up, L, L * 0.42, bend);
  const bot = facePts(C, 0.03, -CT);
  let dz = -Infinity;
  for (const q of bot) dz = Math.max(dz, GAP - q[2], hmAt(q[0], q[1]) + GAP - q[2]);
  const st = [...facePts(C, 0.07, -CT), ...facePts(C, 0.07, CT)];
  const dz0 = dz;
  let clear = false;
  for (let it = 0; it < 24 && !clear; it++) {
    let m = Infinity;
    for (const q of st) m = Math.min(m, fixedD([q[0], q[1], q[2] + dz]));
    if (m >= GAP) clear = true;
    else dz += GAP - m + 0.004;
  }
  if (!clear || dz - dz0 > 0.15) return null;
  C.o[2] += dz;
  C.c[2] += dz;
  return C;
}
/** Whether a chip at rest is held under its middle: the points of its underside touching what's below (within a
 *  hair) surround its centre of mass by a margin in every direction, so it lies on them and never balances on an
 *  edge or a corner or hangs out over nothing. */
function supported(C: Chip): boolean {
  const ab: [number, number][] = [];
  const bot = facePts(C, 0.03, -CT, ab);
  const touch: [number, number][] = [];
  bot.forEach((q, k) => {
    if (Math.min(q[2] - hmAt(q[0], q[1]), fixedD(q)) < GAP + 0.02) touch.push(ab[k]);
  });
  const ca = (2 * C.L) / 3;
  for (let s = 0; s < 16; s++) {
    const cx = Math.cos((s * Math.PI) / 8);
    const cy = Math.sin((s * Math.PI) / 8);
    let far = -Infinity;
    for (const [a, b] of touch) far = Math.max(far, (a - ca) * cx + b * cy);
    if (far < 0.06 * C.L) return false;
  }
  return true;
}
/** Whether a chip lies over the bowl's lip at its front, hiding the dip (kept clear: the dip reads at a glance). */
const overBowlFront = (C: Chip): boolean => facePts(C, 0.06, CT).some((q) => q[1] < BY + 0.35 && q[2] > 0.4 && len2(q[0] - BX, q[1] - BY) < 1.18);
/** A chip's footprint kept between the bowl (`inner`: under its belly for the bottom ring) and the platter's wall: its
 *  middle's radius (along th) moved in or out until it fits. */
function fitR(th: number, r0: number, a: number, L: number, inner = 1.24): number {
  const u: V3 = [Math.cos(a), Math.sin(a), 0];
  let r = r0;
  for (let s = 0; s < 12; s++) {
    const cx = PX + Math.cos(th) * r;
    const cy = PY + Math.sin(th) * r;
    const probe = facePts(chipOf([cx - u[0] * L * 0.6, cy - u[1] * L * 0.6, 0], u, [0, 0, 1], L, L * 0.42, 0), 0.2, 0);
    const rs = probe.map((q) => len2(q[0] - PX, q[1] - PY));
    const lo = Math.min(...rs);
    const hi = Math.max(...rs);
    if (lo < inner) r += inner - lo;
    else if (hi > 2.5) r -= hi - 2.5;
    else break;
  }
  return r;
}
/** The platter's floor or wall height at radius r from its middle. */
const floorZ = (r: number): number => Math.max(0, PSZ - Math.sqrt(Math.max(0, PSR * PSR - r * r)));
/** A grid over the platter in the plane: each cell lists the chips whose bounds come within GM of its column, so a
 *  point in it needs only those (any other chip is at least GM away). */
const G0X = PX - 2.9;
const G0Y = PY - 2.9;
const GS = 0.2;
const GN = 29;
const GM = 0.15;
const GRID: number[][] = [];
/** The card in tiles TS units square, each listing the chips whose bounds it might show. */
const TS = 16;
const TN = Math.ceil(W / TS);
const TILES: number[][] = [];
const ALL: number[] = [];
/** The heap laid as nachos fall on a platter (Tron's round 6 note: "some of the top nachos towards the back look like
 *  they are defying gravity"), ring by ring from the bowl out to the wall and back, one chip at a time: each tried at a
 *  few places in its stretch of the ring, flat, and taken where it rests lowest over the platter there (so the chips
 *  fill the hollows and the heap stays a low, even, shingled layer out to the wall), then let settle as a dropped chip
 *  does: tipped this way and that until its centre of mass sits lowest, so it comes to lie along what's under it. It
 *  stays only if it's then held under its middle (`supported`); else the next place is tried, and a chip with nowhere
 *  to lie is left out. Built on the first paint, not on load. */
const NCHIPS = 125;
const TRIES = 10;
const NEST = 18;
/** The steepest a chip may settle (its face's normal's lean, about 18 degrees), and its pull towards lying flat. */
const MAX_TILT = 0.32;
const FLAT = 0.04;
function buildHeap(): void {
  if (GRID.length) return;
  for (let i = 0; i < NCHIPS; i++) {
    {
      const L = 0.9 + 0.26 * hash(i, 7);
      const bend = (hash(i, 8) - 0.3) * 0.3;
      const tries: { C: Chip; z: number; x: number; y: number; a: number; tx: number; ty: number }[] = [];
      for (let tr = 0; tr < TRIES; tr++) {
        // (first a ring tucked in round the bowl, under its belly, so it sits in a nest of chips, never a bare moat;
        // then anywhere on the platter round it, as a handful poured on lands)
        const nest = i < NEST;
        const th = Math.PI * 2 * (nest ? (i + 0.8 * (hash(i, 20 + tr) - 0.5)) / NEST : hash(i, 20 + tr));
        const a = Math.PI * 2 * hash(i, 40 + tr);
        const r0 = nest ? 1.3 + 0.2 * (hash(i, 60 + tr) - 0.5) : Math.sqrt(1.1 * 1.1 + (2.45 * 2.45 - 1.1 * 1.1) * hash(i, 60 + tr));
        const rr = fitR(th, r0, a, L, 0.9);
        const x = PX + Math.cos(th) * rr;
        const y = PY + Math.sin(th) * rr;
        // (flat, or where it's jammed so, tipped up towards the wall it lies against)
        for (const k of [0, MAX_TILT / 2, MAX_TILT]) {
          const C = pose(x, y, a, L, bend, -Math.cos(th) * k, -Math.sin(th) * k);
          if (!C) continue;
          tries.push({ C, z: comZ(C) - floorZ(rr), x, y, a, tx: -Math.cos(th) * k, ty: -Math.sin(th) * k });
          break;
        }
      }
      tries.sort((p, q) => p.z - q.z);
      for (const t of tries) {
        // settle it: tip it a step each way while that lowers its centre of mass (a slight preference for lying flat)
        let best = t.C;
        let tx = t.tx;
        let ty = t.ty;
        let bz = comZ(best) + FLAT * len2(tx, ty);
        let step = 0.2;
        for (let it = 0; it < 30 && step > 0.02; it++) {
          let moved = false;
          for (const [dx, dy] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const nx = tx + dx * step;
            const ny = ty + dy * step;
            if (len2(nx, ny) > MAX_TILT) continue;
            const C = pose(t.x, t.y, t.a, L, bend, nx, ny);
            if (!C) continue;
            const z = comZ(C) + FLAT * len2(nx, ny);
            if (z < bz - 1e-4) [best, bz, tx, ty, moved] = [C, z, nx, ny, true];
          }
          if (!moved) step /= 2;
        }
        if (supported(best) && !overBowlFront(best)) {
          CHIPS.push(best);
          splat(best);
          break;
        }
      }
    }
  }
  CHIPS.forEach((_, k) => ALL.push(k));
  // each chip listed in the card's tiles its bounds cover (so a ray tests only the chips it might meet)
  for (let t = 0; t < TN * Math.ceil(H / TS); t++) TILES.push([]);
  CHIPS.forEach((C, k) => {
    if (!k) return;
    const [sx, sy] = CAM.proj(C.c);
    const dd = len3(C.c[0] - EYE[0], C.c[1] - EYE[1], C.c[2] - EYE[2]);
    const rs = (CAM_K * C.r) / (dd - C.r) + 2;
    for (let ty = Math.max(0, Math.floor((sy - rs) / TS)); ty <= Math.min(Math.ceil(H / TS) - 1, Math.floor((sy + rs) / TS)); ty++) {
      for (let tx = Math.max(0, Math.floor((sx - rs) / TS)); tx <= Math.min(TN - 1, Math.floor((sx + rs) / TS)); tx++) TILES[ty * TN + tx].push(k);
    }
  });
  for (let j = 0; j < GN; j++) {
    for (let gi = 0; gi < GN; gi++) {
      const x0 = G0X + gi * GS;
      const y0 = G0Y + j * GS;
      const list: number[] = [];
      CHIPS.forEach((C, k) => {
        const dx = Math.max(x0 - C.c[0], 0, C.c[0] - x0 - GS);
        const dy = Math.max(y0 - C.c[1], 0, C.c[1] - y0 - GS);
        if (len2(dx, dy) < C.r + GM) list.push(k);
      });
      GRID.push(list);
    }
  }
}
/** The heap's distance, and its nearest chip, leaving out chip `skip` (a chip's own shadow and contact tests). */
function chipsD(p: V3, skip = -1): [number, number] {
  const gi = Math.floor((p[0] - G0X) / GS);
  const gj = Math.floor((p[1] - G0Y) / GS);
  const inGrid = gi >= 0 && gj >= 0 && gi < GN && gj < GN;
  const list = inGrid ? GRID[gj * GN + gi] : ALL;
  let m = inGrid ? GM : 9;
  let id = -1;
  for (const i of list) {
    if (i === skip) continue;
    const C = CHIPS[i];
    const dc = len3(p[0] - C.c[0], p[1] - C.c[1], p[2] - C.c[2]) - C.r;
    if (dc > m) continue;
    const d = dc > 0.08 ? dc : chipI(p, i);
    if (d < m) {
      m = d;
      id = i;
    }
  }
  return [m, id];
}
/** How much of the room's light reaches p past the chips (and the bowl) near it along n: a soft contact shade where
 *  a chip lies over or against another, the bowl or the platter; 1 open … 0 closed in. */
function aoAt(p: V3, n: V3, skip = -1, bowl = true): number {
  let occ = 0;
  for (const [h, w] of [
    [0.05, 1.0],
    [0.11, 0.6],
    [0.19, 0.35],
  ] as const) {
    const q: V3 = [p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h];
    let d = chipsD(q, skip)[0];
    if (bowl) d = Math.min(d, bowlD(q));
    occ += (w * Math.max(0, h - d)) / h;
  }
  return clamp(1 - occ / 1.95, 0, 1);
}

// a whole head of garlic on the table beside the platter, at its back right, in the lamp's pool and clear of the
// platter (never touching it, nor overlapping it in the picture): seven fat cloves round under papery skin, a pointed
// neck, a flat root; GSC its size
const GB: V3 = [3.55, 2.4, 0];
const GSC = 1.4;
const smin = (a: number, b: number, k: number): number => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return b + (a - b) * h - k * h * (1 - h);
};
function bulbD(p: V3): number {
  const x = (p[0] - GB[0]) / GSC;
  const y = (p[1] - GB[1]) / GSC;
  const z = p[2] / GSC;
  const th = Math.atan2(y, x);
  const groove = 0.07 * Math.max(0, Math.cos(th * 7)) ** 8;
  const q = len2(x, y) / (1 - groove * smooth(0.05, 0.4, z) * smooth(0.75, 0.45, z));
  let d = (len2(q / 0.56, (z - 0.38) / 0.4) - 1) * 0.36;
  d = Math.max(d, 0.05 - z);
  // the neck: a short twisted cone to a point
  const nz = z - 0.66;
  const lean = 0.1 * clamp(nz / 0.36, 0, 1);
  const nr = 0.14 * (1 - clamp(nz / 0.4, 0, 1)) + 0.012;
  const neck = Math.max(len2(x - lean, y) - nr, -nz - 0.1, nz - 0.4);
  return smin(d, neck * 0.8, 0.08) * GSC;
}

// ——— the dip: thick cream, a spoon's swirl, raised round where the chip went in ———

function dipTop(x: number, y: number): number {
  const u = x - BX;
  const v = y - BY;
  const r = len2(u, v);
  const th = Math.atan2(v, u);
  let z = DIP0 + 0.07 * (1 - (r / 1.05) ** 2);
  // the swirl: a spiral ridge
  z += 0.09 * smooth(0.0, 0.85, Math.sin(th * 1 + r * 11)) * smooth(0.05, 0.3, r);
  // a soft peak off-centre where the spoon lifted out
  z += 0.12 * Math.exp(-((u + 0.25) ** 2 + (v - 0.15) ** 2) / 0.04);
  // the collar the chip pushed up round itself
  const ex = x - TIP[0] - 0.02;
  const ey = y - TIP[1] + 0.06;
  z += 0.08 * Math.exp(-(ex * ex + ey * ey) / 0.03);
  return z;
}
function dipD(p: V3): number {
  const x = p[0] - BX;
  const y = p[1] - BY;
  const s = len2(len2(x, y), p[2] - SZ);
  // (well outside the bowl's inside: that distance alone, a bound, without the swirl's height)
  if (s - (SR - 0.07) > 0.05) return s - (SR - 0.07);
  return Math.max(s - (SR - 0.07), (p[2] - dipTop(p[0], p[1])) * 0.6);
}

// ——— shading ———

const CHIP_FORM = { at: 0.12, edge: 0.07, shadeTop: 0.26, drop: 0.14, crown: 1.0, ease: 0.85, bounce: 0.3 };
/** Toasted corn: pale gold at its crown, gold, orange, a red-brown shade side, a deep umber. */
const CORN = rampOf([
  [0, [28, 10, 6]],
  [0.14, [70, 24, 10]],
  [0.3, [140, 58, 18]],
  [0.48, [214, 120, 36]],
  [0.66, [256, 162, 44]],
  [0.84, [300, 220, 96]],
  [1, [380, 330, 200]],
]);
/** Cobalt glaze: a deep navy shade, cobalt, a bright blue lit side, a pale sky-blue crown. */
const COBALT = rampOf([
  [0, [6, 8, 26]],
  [0.2, [14, 24, 78]],
  [0.45, [22, 46, 150]],
  [0.68, [30, 66, 196]],
  [0.86, [44, 92, 232]],
  [1, [96, 146, 276]],
]);
const BOWL_FORM = { at: 0.1, edge: 0.06, shadeTop: 0.24, drop: 0.14, crown: 1.0, ease: 0.9, bounce: 0.35 };
/** Cream dip: matte, a warm white crown, a buff body, a grey-olive shade. */
const DIP = rampOf([
  [0, [40, 30, 22]],
  [0.25, [96, 80, 84]],
  [0.5, [176, 150, 118]],
  [0.75, [244, 218, 160]],
  [1, [300, 284, 232]],
]);
const DIP_FORM = { at: 0.0, edge: 0.12, shadeTop: 0.36, drop: 0.12, crown: 0.95, ease: 1.2, bounce: 0.2 };

/** The solids' bounds: the platter with its heap and bowl, and the garlic head. */
const BOUNDS: [V3, number][] = [
  [[BX, BY, 0.5], 3.0],
  [[GB[0], GB[1], 0.45 * GSC], 0.75 * GSC],
];
/** Whether a ray from o along unit d comes near any of the solids (a cheap test before a march). */
function nearSolids(o: V3, d: V3): boolean {
  for (const [c, r] of BOUNDS) {
    const ox = o[0] - c[0];
    const oy = o[1] - c[1];
    const oz = o[2] - c[2];
    const b = ox * d[0] + oy * d[1] + oz * d[2];
    const cc = ox * ox + oy * oy + oz * oz - r * r;
    if (cc < 0 || (b < 0 && b * b - cc > 0)) return true;
  }
  return false;
}
/** How dark a cast shadow gets: the lamp is a big soft shade, and the warm room fills every shadow. */
const SHADOW_FLOOR = 0.42;
/** A soft shadow towards the lamp against the solids, with a wide penumbra: 1 lit … SHADOW_FLOOR shaded. */
function shadowAt(p: V3, l: V3, skip = -1): number {
  if (!nearSolids(p, l)) return 1;
  let t = 0.03;
  let s = 1;
  for (let i = 0; i < 36; i++) {
    const q: V3 = [p[0] + l[0] * t, p[1] + l[1] * t, p[2] + l[2] * t];
    if (q[2] > 2.2) break;
    const h = sceneD(q, skip);
    if (h < 0.002) return SHADOW_FLOOR;
    s = Math.min(s, (9 * h) / t);
    t += clamp(h * 0.9, 0.02, 0.3);
    if (t > 8) break;
  }
  return SHADOW_FLOOR + (1 - SHADOW_FLOOR) * smooth(0, 1, s);
}
/** The lamp's direction and how much of it reaches p; a chip's own body never shades its lit face (`skip`). */
function lightAt(p: V3, skip = -1): [V3, number] {
  const [l] = lampAt(p);
  const inC = inCone(p);
  return [l, inC > 0 ? inC * shadowAt(p, l, skip) : 0];
}

/** A matte lit tone: the form lit from the lamp, gated by its reach and shadows. */
function litTone(n: V3, l: V3, lit: number, nv: number, o: typeof CHIP_FORM): number {
  const t = formTone(n, { ...o, key: l }, nv);
  const s = formTone(n, { ...o, key: [-l[0], -l[1], -l[2]] as V3, at: 2, crown: 3 }, nv);
  return s + (t - s) * lit;
}

function shadeChip(p: V3, n: V3, d: V3, i: number): RGB {
  const nv = Math.abs(dot(d, n));
  const [l, lit] = lightAt(p, i);
  // (gentle shading: the shade side stays a warm toasted gold, never a dark wedge)
  let t = 0.3 + 0.7 * litTone(n, l, lit, nv, CHIP_FORM);
  // (each chip fried a little differently: a few deeper toasted)
  t -= 0.16 * smooth(0.55, 0.9, hash(i, 31)) - 0.09 * smooth(0.3, 0.0, hash(i, 31));
  const C = CHIPS[i];
  chipLocal(p, C.o, C.u, C.v, C.n, C.bend);
  const a = ch.a;
  const b = ch.b;
  // the corn's surface: a coarse masa grain
  const g = fbm(a * 9, b * 9, 3);
  t += 0.07 * (g - 0.5);
  // its toasted edges, browner
  const L = C.L;
  const hw = C.hw * (a / L);
  // (from the chip's true edge: its triangle is inset 0.04)
  const edge = Math.min(hw - Math.abs(b), L - a) - 0.042;
  // a thin crisp chip (Tron's round 6 note: "the nachos are too thick"): its edge only a hairline, a fine lit line
  // where it turns to the lamp and a fine toasted-brown one where it turns away, its rim a touch browner
  const towards = b * dot(C.v, l) > 0 && edge < L - a - 0.042 + 1e-6 ? 1 : 0;
  t -= 0.07 * smooth(0.04, 0.0, edge);
  let c = CORN(clamp(t, 0, 1));
  const hair = smooth(0.016, 0.005, edge);
  c = towards ? add3(c, [170, 130, 70], hair * (0.35 + 0.65 * lit)) : mul3(c, 1 - 0.3 * hair);
  // toasted patches: irregular brown scorches where the masa bubbled in the fryer, darker at their edges, and a
  // few small risen bubbles with a lit crown
  const tf = fbm(a * 4.2 + i * 7.3, b * 4.2, 3);
  const tp = smooth(0.56, 0.62, tf);
  c = lerp3(c, mul3([170, 84, 28], 0.45 + 0.7 * clamp(t, 0, 1)), 0.26 * tp);
  c = mul3(c, 1 - 0.12 * smooth(0.04, 0.0, Math.abs(tf - 0.585)));
  const S = 0.16;
  const ia = Math.floor(a / S);
  const ib = Math.floor(b / S);
  if (hash(ia + i * 40, ib + 17) < 0.3) {
    const ox = (ia + 0.3 + 0.4 * hash(ia, ib + 3)) * S;
    const oy = (ib + 0.3 + 0.4 * hash(ia + 5, ib)) * S;
    const r = S * (0.18 + 0.12 * hash(ia + 9, ib + 1));
    const dd = len2(a - ox, b - oy) / r;
    if (dd < 1) {
      c = lerp3(c, mul3([196, 110, 34], 0.4 + 0.75 * clamp(t, 0, 1)), 0.6 * smooth(1, 0.7, dd));
      c = add3(c, [150, 110, 50], smooth(0.55, 0.15, len2(a - ox + r * 0.3, b - oy - r * 0.3) / r) * lit * 0.7);
    }
  }
  // salt: a few big grains, white, catching the lamp
  const sa = Math.floor(a * 22);
  const sb = Math.floor(b * 22);
  if (hash(sa, sb + i * 9) > 0.975 && len2(a * 22 - sa - 0.5, b * 22 - sb - 0.5) < 0.42) c = lerp3(c, [330, 320, 300], 0.75 * (0.4 + 0.6 * lit));
  // a soft warm contact shade where another chip (or the bowl) lies over this one or leans on it
  if (i > 0) {
    const k = 1 - aoAt(p, dot(n, d) < 0 ? n : [-n[0], -n[1], -n[2]], i);
    c = lerp3(c, [c[0] * 0.7, c[1] * 0.54, c[2] * 0.44], 0.7 * k);
  }
  // the plum room bouncing into its shade side, the oak warm from below
  c = add3(c, [40, 14, 26], (1 - t) * 0.6);
  c = add3(c, [70, 40, 14], smooth(-0.1, -0.8, n[2]) * 0.6);
  const dz = dither(p[0] * 90, p[2] * 90 + p[1] * 40);
  return [c[0] + dz, c[1] + dz, c[2] + dz];
}

function shadeBowl(p: V3, n: V3, d: V3): RGB {
  const nv = Math.max(0, -dot(d, n));
  const [l, lit] = lightAt(p);
  let t = litTone(n, l, lit, nv, BOWL_FORM);
  t -= 0.1 * smooth(0.18, 0.0, p[2]);
  // where a chip lies on the rim, its soft contact shade
  t -= 0.22 * smooth(0.14, 0.0, chipsD(p, 0)[0]);
  let c = COBALT(clamp(t, 0, 1));
  const q = len2(p[0] - BX, p[1] - BY);
  // the lip: a cream glaze band breaking from the cobalt (where the glaze ran thin), and the foot's raw clay
  const lipB = smooth(LIP - 0.015, LIP + 0.01, p[2]) * smooth(0.1, 0.5, n[2]);
  c = lerp3(c, mul3([290, 260, 210], 0.3 + 0.85 * clamp(t, 0, 1)), lipB);
  const foot = smooth(0.12, 0.1, p[2]) * smooth(0.45, 0.5, q);
  c = lerp3(c, mul3([170, 120, 90], 0.3 + 0.8 * clamp(t, 0, 1)), foot);
  // the glaze pooled darker in a band round the belly, and its runs: a few long darker drips down from the lip
  const th = Math.atan2(p[1] - BY, p[0] - BX);
  const run = smooth(0.55, 0.72, fbm(th * 5, 0.5, 2)) * smooth(LIP - 0.12, LIP - 0.4 - 0.2 * fbm(th * 9, 2, 2), p[2]) * (1 - lipB);
  c = mul3(c, 1 - 0.35 * run);
  // a brighter cobalt band just under the cream lip, so the rim reads blue at the smallest size
  c = add3(c, [8, 20, 70], 0.7 * smooth(LIP - 0.22, LIP - 0.04, p[2]) * (1 - lipB) * (0.4 + 0.6 * clamp(t, 0, 1)));
  // the oak warm in its lower half, the plum room at its shade limb
  c = add3(c, [36, 18, 4], smooth(0.0, -0.8, n[2]) * 0.5);
  c = add3(c, [16, 4, 20], (1 - nv) ** 2 * (1 - t) * 0.6);
  // the lamp crisp in the glaze: a small hard window and a soft sheen; the chip's gold mirrored in its near side
  const rv = reflect(d, n);
  const g = dot(rv, l);
  c = add3(c, [620, 600, 540], smooth(0.986, 0.991, g) * lit);
  c = add3(c, [80, 90, 120], smooth(0.85, 0.98, g) * lit * 0.6);
  const toChip = nrm([TIP[0] - p[0], TIP[1] - p[1], TIP[2] + 0.5 - p[2]]);
  c = add3(c, [160, 110, 40], smooth(0.9, 0.97, dot(rv, toChip)) * 0.5);
  const dz = dither(p[0] * 90, p[2] * 90 + p[1] * 40);
  return [c[0] + dz, c[1] + dz, c[2] + dz];
}

/** The oil beads on the dip (x, y, radius). */
const BEADS: [number, number, number][] = [
  [BX - 0.34, BY + 0.05, 0.11],
  [BX + 0.12, BY + 0.34, 0.085],
  [BX - 0.1, BY - 0.4, 0.095],
  [BX + 0.52, BY + 0.05, 0.07],
];

function shadeDip(p: V3, n: V3, d: V3): RGB {
  const nv = Math.max(0, -dot(d, n));
  const [l, lit] = lightAt(p);
  let t = litTone(n, l, lit, nv, DIP_FORM);
  t += 0.06 * (fbm(p[0] * 14, p[1] * 14 + p[2] * 9, 2) - 0.5);
  t -= 0.25 * smooth(0.16, 0.0, chipsD(p, 0)[0]);
  let c = DIP(clamp(t, 0, 1));
  // its shade cool and plum, away from the lamp
  c = add3(c, [14, 8, 40], (1 - clamp(t, 0, 1)) * 1.4);
  const u = p[0] - BX;
  const v = p[1] - BY;
  const r = len2(u, v);
  // the olive oil pooled in the swirl's hollow near the middle: golden-green, glossy, the lamp in it
  const th = Math.atan2(v, u);
  const hollow = Math.sin(th + r * 11);
  const oil = smooth(-0.55, -0.85, hollow) * smooth(0.55, 0.38, r) * smooth(0.06, 0.14, r);
  if (oil > 0) {
    c = lerp3(c, mul3([210, 170, 40], 0.4 + 0.8 * clamp(t, 0, 1)), oil * 0.85);
    const g = dot(reflect(d, [0, 0, 1]), l);
    c = add3(c, [500, 460, 300], smooth(0.97, 0.985, g) * lit * oil);
  }
  // oil beads: a few fat golden drops on the swirl, the lamp crisp in each
  for (const [bx, by, br] of BEADS) {
    const dd = len2(p[0] - bx, p[1] - by) / br;
    if (dd < 1) {
      c = lerp3(c, mul3([220, 168, 36], 0.35 + 0.8 * clamp(t, 0, 1)), 0.9);
      c = mul3(c, 1 - 0.5 * smooth(0.6, 1, dd) * smooth(-0.2, 0.6, (p[0] - bx) / br));
      c = add3(c, [520, 480, 320], smooth(0.45, 0.2, len2(p[0] - bx + br * 0.35, p[1] - by - br * 0.2) / br) * lit);
    }
  }
  // parsley: bold dark green flecks; paprika: a few rust-red grains
  const fx = Math.floor(p[0] * 8);
  const fy = Math.floor(p[1] * 8);
  const fh = hash(fx + 21, fy + 7);
  if (fh > 0.8 && r < 0.95) {
    const cx = (fx + 0.3 + 0.4 * hash(fx, fy + 2)) / 8;
    const cy = (fy + 0.3 + 0.4 * hash(fx + 4, fy)) / 8;
    const dd = len2(p[0] - cx, (p[1] - cy) * 1.4) * 8;
    if (dd < 0.45) c = fh > 0.93 ? mul3([180, 46, 18], 0.4 + 0.8 * t) : fh > 0.87 ? mul3([250, 226, 150], 0.4 + 0.8 * t) : mul3([40, 96, 26], 0.4 + 0.8 * t);
  }
  // its gloss: a broad soft sheen and a crisp glint where the lamp catches the swirl's ridges
  const gd = dot(reflect(d, n), l);
  c = add3(c, [120, 110, 90], smooth(0.8, 0.95, gd) * lit * 0.6);
  c = add3(c, [520, 500, 440], smooth(0.965, 0.98, gd) * lit);
  // at its edge against the glaze, a shade line
  c = mul3(c, 0.55 + 0.45 * smooth(1.08, 0.98, r));
  c = add3(c, [36, 12, 26], (1 - nv) ** 2 * 0.5);
  return c;
}


function shadeBulb(p: V3, n: V3, d: V3): RGB {
  const nv = Math.max(0, -dot(d, n));
  const [l, lit] = lightAt(p);
  const t = litTone(n, l, lit, nv, CHIP_FORM);
  const x = p[0] - GB[0];
  const y = p[1] - GB[1];
  const z = p[2] / GSC;
  const th = Math.atan2(y, x);
  // papery ivory skin, a warm cream crown, a warm plum shade
  let c = lerp3(lerp3([60, 40, 40], [200, 172, 142], clamp(t * 2, 0, 1)), [320, 298, 252], smooth(0.35, 0.95, t));
  // the cloves' grooves dark, and bold violet streaks down from the shoulders towards the root
  const g = Math.max(0, Math.cos(th * 7));
  c = mul3(c, 1 - 0.6 * g ** 6 * smooth(0.08, 0.3, z) * smooth(0.72, 0.5, z));
  const st = Math.sin(th * 21 + 0.6 * Math.sin(z * 9));
  c = lerp3(c, mul3([190, 104, 176], 0.35 + 0.8 * t), smooth(0.5, 0.9, st) * smooth(0.5, 0.15, z) * smooth(0.04, 0.12, z) * 0.6);
  // the neck: dry tan paper; the root: a tan disc with a fringe of dark roots
  c = lerp3(c, mul3([220, 170, 110], 0.35 + 0.8 * t), smooth(0.7, 0.82, z));
  c = lerp3(c, mul3([120, 84, 50], 0.3 + 0.6 * t), smooth(0.1, 0.05, z));
  c = add3(c, [70, 40, 14], smooth(-0.1, -0.8, n[2]) * 0.6);
  // the skin's dull sheen, and the lamp's warm rim along its edge turned to the light
  const gl = dot(reflect(d, n), l);
  c = add3(c, [150, 140, 120], smooth(0.88, 0.97, gl) * lit * 0.5);
  c = add3(c, [150, 120, 80], (1 - nv) ** 3 * Math.max(0, dot(n, l)) * lit);
  return c;
}

/** Charcoal stoneware: a near-black shade, a slate grey body, a warm grey crown where the lamp falls. */
const STONE = rampOf([
  [0, [10, 8, 12]],
  [0.3, [44, 34, 32]],
  [0.6, [104, 80, 62]],
  [0.85, [146, 118, 92]],
  [1, [184, 158, 128]],
]);
function shadePlatter(p: V3, n: V3, d: V3): RGB {
  const nv = Math.max(0, -dot(d, n));
  const [l, lit] = lightAt(p);
  // (lifted: the heap's gaps show a warm grey glaze, not black holes)
  let t = 0.42 + 0.58 * litTone(n, l, lit, nv, BOWL_FORM);
  // speckled stoneware: dark iron flecks, a faint wheel's rings on the floor
  const q = len2(p[0] - PX, p[1] - PY);
  t += 0.05 * (fbm(p[0] * 6, p[1] * 6 + p[2] * 6, 2) - 0.5) + 0.03 * Math.sin(q * 40);
  let c = STONE(clamp(t, 0, 1));
  if (hash(Math.floor(p[0] * 60), Math.floor(p[1] * 60 + p[2] * 60)) > 0.985) c = mul3(c, 0.7);
  // its rolled lip a hard lit rim; the oak warm in its lower outer wall; the chips' gold bounced onto its floor
  // (its outer wall kept a cool stoneware grey, darkening to the table, so the rim never reads as the oak)
  const outer = smooth(0.1, 0.4, ((p[0] - PX) * n[0] + (p[1] - PY) * n[1]) / Math.max(q, 1e-6));
  c = add3(c, [140, 110, 70], smooth(PLIP - 0.06, PLIP, p[2]) * smooth(0.2, 0.7, n[2]) * lit);
  c = add3(c, [14, 12, 12], smooth(0.0, -0.8, n[2]) * 0.5);
  c = add3(c, [60, 34, 8], smooth(0.3, 0.0, p[2]) * smooth(1.0, 1.6, q) * 0.4 * (1 - outer));
  c = mul3(c, 1 - 0.35 * outer * smooth(0.22, 0.0, p[2]));
  // the lamp crisp in its glaze
  const g = dot(reflect(d, n), l);
  c = add3(c, [300, 280, 240], smooth(0.975, 0.985, g) * lit);
  // a soft contact shade round the chips lying on it and against its wall
  // a soft contact shade round the chips lying on it and against its wall; and deep in a gap between chips, the
  // platter in their shade (read from the heap's top round it), so a gap reads as a shadowed hollow, not a hole
  let deep = 0;
  for (let k = 0; k < 6; k++) deep += clamp(hmAt(p[0] + 0.13 * Math.cos(k * 1.047), p[1] + 0.13 * Math.sin(k * 1.047)) - p[2], 0, 0.3);
  c = lerp3(c, mul3([44, 30, 24], 0.6 + 0.4 * lit), 0.65 * smooth(0.35, 1.2, deep));
  return mul3(c, 0.68 + 0.32 * aoAt(p, n, 0, false));
}

// ——— the table and the wall ———

const WALL_Y = 3.4;
/** Honey oak boards across the table, the lamp's cone a hard pool on them, the shadows thrown right. */
function shadeTable(p: V3): RGB {
  const BWD = 0.9;
  const v = p[1] / BWD + 0.35;
  const k = Math.floor(v);
  const fv = v - k;
  const gr = Math.sin((fv * 2.4 + fbm(p[0] * 0.4 + k * 7, fv * 1.4, 3) * 2.6 + k * 0.4) * Math.PI * 2);
  const f = fbm(p[0] * 1.4 + k * 3, p[1] * 4, 3);
  let alb: RGB = mul3(lerp3([84, 52, 28], [164, 116, 66], 0.55 + 0.18 * gr), 0.84 + 0.3 * f);
  // the oak's ray flecks: short pale dashes across the grain
  alb = add3(alb, [40, 30, 16], smooth(0.8, 0.86, fbm(p[0] * 6 + k, fv * 22, 2)));
  const seam = smooth(0.035, 0.012, Math.min(fv, 1 - fv));
  alb = mul3(alb, 1 - 0.8 * seam);
  const [l, fall] = lampAt(p);
  const inC = inCone(p);
  const sh = inC > 0 ? shadowAt(p, l) : 1;
  const kk = inC * sh * Math.max(0, l[2]) * Math.min(0.6, fall);
  let c: RGB = [alb[0] * (0.1 + 3.6 * kk * WARM[0]), alb[1] * (0.1 + 3.6 * kk * WARM[1]), alb[2] * (0.12 + 3.6 * kk * WARM[2])];
  // the hotter core under the lamp's aim
  c = add3(c, [80, 52, 22], inC * sh * smooth(0.9, 0.99, dot(nrm([p[0] - LAMP[0], p[1] - LAMP[1], p[2] - LAMP[2]]), LAMP_AIM)) * (0.6 + 0.4 * gr));
  // the bowl's contact dark round its foot, and the platter's round its rim
  const q = len2(p[0] - BX, p[1] - BY);
  c = mul3(c, 0.25 + 0.75 * smooth(0.5, 0.64, q));
  c = mul3(c, 0.45 + 0.55 * smooth(PFLOOR, PFLOOR + 0.22, len2(p[0] - PX, p[1] - PY)));
  // the garlic's contact dark round its root
  c = mul3(c, 0.3 + 0.7 * smooth(0.5 * GSC, 0.78 * GSC, len2(p[0] - GB[0], p[1] - GB[1])));
  // the polish: the room picked out in the grain outside the pool
  c = add3(c, [alb[0] * 0.42 + 8, alb[1] * 0.32 + 6, alb[2] * 0.32 + 8], 1 - inC * 0.7);
  // the lamp's reflection in the polish: a soft warm sheen in the pool's far half
  c = add3(c, [60, 40, 18], inC * sh * smooth(-0.4, 0.8, p[1]) * smooth(2.4, 1.0, p[1]) * 0.6);
  return c;
}
/** The wall: deep plum paper in broad stripes, the lamp's cone one band up it with a hard curved top. */
function shadeWall(p: V3): RGB {
  const x = p[0];
  const z = p[2];
  const SW = 0.74;
  const k = Math.floor(x / SW);
  const fu = x / SW - k;
  const satin = (k & 1) === 0;
  let alb: RGB = satin ? [74, 36, 66] : [58, 26, 50];
  alb = mul3(alb, 0.9 + 0.14 * fbm(x * 0.7, z * 0.7, 3));
  const pin = smooth(0.03, 0.012, Math.min(fu, 1 - fu));
  alb = lerp3(alb, [130, 96, 60], pin * 0.25);
  const [, fall] = lampAt(p);
  const bandAt = (xx: number): number => {
    const top = 2.5 - 0.16 * (xx + 2.2) + 0.03 * (xx + 2.2) * (xx + 2.2);
    return smooth(top + 0.35, top - 0.35, z) * smooth(-4.6, -3.0, xx) * smooth(4.4, 2.6, xx);
  };
  const lm = 0.6 * bandAt(x) + 0.4 * bandAt((k + 0.5) * SW);
  const kl = lm * Math.min(1, fall * 1.5) * 2.1 * (0.7 + 0.3 * smooth(2.2, 0.2, z));
  let c: RGB = [alb[0] * (0.12 + kl * WARM[0]), alb[1] * (0.1 + kl * WARM[1]), alb[2] * (0.12 + kl * WARM[2])];
  c = mul3(c, 1 + kl * (0.16 * (fbm(x * 2.2, z * 2.2, 3) - 0.5) + 0.1 * (fbm(x * 14, z * 9, 2) - 0.5)));
  c = add3(c, [150, 110, 60], pin * kl * 0.15);
  // a dado rail low on the wall: a lit moulding
  const rail = Math.abs(z - 0.55);
  if (rail < 0.07) c = rail < 0.025 ? add3(mul3(c, 0.5), [140, 90, 50], 0.3 + kl * 0.8) : mul3(c, 0.45);
  c = add3(c, [alb[0] * 0.24, alb[1] * 0.2, alb[2] * 0.24], 1);
  return c;
}

// ——— tracing ———

const ID_TABLE = 1;
const ID_WALL = 2;
const ID_BOWL = 10;
const ID_DIP = 11;
const ID_BULB = 15;

const ID_PLATTER = 16;
const ID_CHIP0 = 20;

const BC: V3 = [BX, BY, 0.35];
function sceneD(p: V3, skip = -1): number {
  const db = len3(p[0] - BC[0], p[1] - BC[1], p[2] - BC[2]);
  let d = db > 1.5 ? db - 1.3 : Math.min(bowlD(p), dipD(p), dollopD(p));
  d = Math.min(d, chipsD(p, skip)[0]);
  d = Math.min(d, platterD(p));
  const dg = len3(p[0] - GB[0], p[1] - GB[1], p[2] - 0.45 * GSC);
  d = Math.min(d, dg > 0.8 * GSC ? dg - 0.65 * GSC : bulbD(p));
  return d;
}
/** Where a ray from the eye along d first meets a solid inside the sphere (c, r), or -1. */
function hitIn(sdf: (p: V3) => number, c: V3, r: number, d: V3, tEnd: number): number {
  const ox = EYE[0] - c[0];
  const oy = EYE[1] - c[1];
  const oz = EYE[2] - c[2];
  const b = ox * d[0] + oy * d[1] + oz * d[2];
  const disc = b * b - (ox * ox + oy * oy + oz * oz - r * r);
  if (disc <= 0) return -1;
  const sq = Math.sqrt(disc);
  const t0 = Math.max(0, -b - sq);
  const t1 = Math.min(tEnd, -b + sq);
  return t0 < t1 ? march(sdf, EYE, d, t0, t1, 0.0012, 140) : -1;
}
const groupD = (p: V3): number => Math.min(bowlD(p), dipD(p), dollopD(p), chipI(p, 0));
function sample(x: number, y: number): Sample | null {
  const d = CAM.ray(x, y);
  const tdz = d[2] < 0 ? -EYE[2] / d[2] : Infinity;
  const tw = (WALL_Y - EYE[1]) / d[1];
  const tEnd = Math.min(tdz, tw);
  // the heap and the dip bowl by true depth (every chip laid clear of the others, so the nearest is the one in front)
  let tb = hitIn(groupD, BC, 1.5, d, tEnd);
  let who = tb > 0 ? 0 : -1;
  for (const k of TILES[Math.floor(clamp(y, 0, H - 1) / TS) * TN + Math.floor(clamp(x, 0, W - 1) / TS)]) {
    const C = CHIPS[k];
    // (skip a chip whose bounds the ray enters only beyond the nearest hit so far)
    const ox = EYE[0] - C.c[0];
    const oy = EYE[1] - C.c[1];
    const oz = EYE[2] - C.c[2];
    const b = ox * d[0] + oy * d[1] + oz * d[2];
    const disc = b * b - (ox * ox + oy * oy + oz * oz - C.r * C.r);
    if (disc <= 0 || (tb > 0 && -b - Math.sqrt(disc) > tb)) continue;
    const tk = hitIn((p) => chipI(p, k), C.c, C.r, d, tb > 0 ? tb : tEnd);
    if (tk > 0 && (tb < 0 || tk < tb)) [tb, who] = [tk, k];
  }
  // then the platter and the garlic head, by their true depth
  const tp = hitIn(platterD, [PX, PY, 0.2], 2.85, d, tEnd);
  const tq = hitIn(bulbD, [GB[0], GB[1], 0.45 * GSC], 0.75 * GSC, d, tEnd);
  let t = -1;
  let id = 0;
  for (const [tt, ii] of [
    [tb, who === 0 ? ID_BOWL : ID_CHIP0 + who],
    [tp, ID_PLATTER],
    [tq, ID_BULB],
  ] as const) {
    if (tt > 0 && (t < 0 || tt < t)) [t, id] = [tt, ii];
  }
  if (t > 0) {
    const p: V3 = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
    if (id === ID_PLATTER) return { id, c: shadePlatter(p, normalAt(platterD, p, 0.0012), d) };
    if (id === ID_BULB) return { id, c: shadeBulb(p, normalAt(bulbD, p, 0.0012), d) };
    if (id > ID_CHIP0) return { id, c: shadeChip(p, normalAt((q) => chipI(q, who), p, 0.0012), d, who) };
    // the dip bowl's group: the bowl, the dip, the plunged chip
    const n = normalAt(groupD, p, 0.0012);
    const parts: [number, number][] = [
      [bowlD(p), ID_BOWL],
      [Math.min(dipD(p), dollopD(p)), ID_DIP],
      [chipI(p, 0), ID_CHIP0],
    ];
    let m = 9;
    for (const [dd, i] of parts) {
      if (dd < m) {
        m = dd;
        id = i;
      }
    }
    if (id === ID_CHIP0) return { id, c: shadeChip(p, n, d, 0) };
    if (id === ID_DIP) return { id, c: shadeDip(p, n, d) };
    return { id, c: shadeBowl(p, n, d) };
  }
  if (tdz < tw) {
    const q: V3 = [EYE[0] + d[0] * tdz, EYE[1] + d[1] * tdz, 0];
    // the platter's floor lies on the table
    if (len2(q[0] - PX, q[1] - PY) < PFLOOR) return { id: ID_PLATTER, c: shadePlatter(q, [0, 0, 1], d) };
    return { id: ID_TABLE, c: shadeTable(q) };
  }
  return { id: ID_WALL, c: shadeWall([EYE[0] + d[0] * tw, WALL_Y, EYE[2] + d[2] * tw]) };
}
function inkW(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (hi < ID_BOWL) return 1.4;
  if (lo < ID_BOWL) return hi >= ID_CHIP0 ? 2 : 3;
  if (lo === ID_BOWL && hi === ID_DIP) return 2;
  // chip against chip: a fine line so the heap reads as separate chips; a chip's outline fine too (thin chips)
  if (lo >= ID_CHIP0) return 0.8;
  if (hi >= ID_CHIP0) return 1.6;
  return 2.6;
}

// (the grade and vignette centre on where the lamp's light lands, the bowl and the chip)
const L = keyLight({
  x: 250,
  y: 130,
  col: '#ffc878',
  reach: 520,
  dark: '#120810',
  fill: '#3a1a34',
  hot: '#fff2dc',
  rimCol: '#ffd89a',
});

export const GARLICDIP_CARD: CardSceneSpec = {
  id: 'garlicdip',
  frame: 'window',
  motion: 'still',
  focus: { x: 280, y: 160, r: 128 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'scene',
      draw: (ctx) => {
        buildHeap();
        traceSolid(ctx, { x: 0, y: 0, w: W, h: H }, 2, sample, inkW, hex(INK), 110);
        L.surround(ctx, 0.05);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.05, cool: 0.06, sat: 0.06 }),
  shade: L.shade({ w: W, h: H }, 0.2, 0.55),
};

registerCardScene(GARLICDIP_CARD);

