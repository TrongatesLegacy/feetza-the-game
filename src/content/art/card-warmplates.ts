// Warm Plates' card (Common: a still; Common batch 18, the gate's WP1, the tea cosy). The card grows a slice back on the
// weakest pizza at the start of each wave, so the picture is the growing: on a cottage table in the afternoon a fat
// teapot in a knitted cosy, and tucked under its rim like a chick under a hen the smallest pizza, on a warm plate, a
// fresh slice growing back into its gap, steam curling up off it.
//
// Lit with the kit's lighting pass (keyLight): the one light is the new slice itself, glowing warm gold from within
// (hottest at its cheese), the brightest thing in the picture. Its light lights the steam gold, falls on the cosy's
// lower right and the teapot's glazed spout, warms the plate and pools on the table; the rest of the cottage is dim,
// the window a faint grey-blue rectangle far behind, its cool light only a rim on the cosy's far side.
//
// Far to near: the cottage wall (dim plaster, the window far behind on the left, a plate rack on the right with its
// plates catching a little of the glow), the table's oak top (a thin band, the glow's pool, the contacts); traced pixel
// by pixel with march.ts as solids, every edge inked: the cosy (knitted stockinette, each stitch a crisp lit V, cream
// and mustard stripes, a ribbed brim, a bobbled pompom), the teapot (a brown glaze: its spout out through the
// cosy's side, its belly seen under the lifted brim), the plate, the pizza tucked under the brim and the new slice in its
// gap, a teacup on its saucer front left (tea in it); then the steam as crisp ribbons, and
// two small heal sparkles.
//
// Scale: the pot and the pizza about seven tenths of the clear band's height.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type Sample, type V3, camera, dot, march, norm, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth } from '../../art/scene/pixels';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#120a10';
/** Colours parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);

// ——— the camera (world units: z up, y away from us; the table's top at z = 0) ———

const CAM = camera({ cx: 262, cy: 226, k: 880, pitch: 0.17, dist: 6 });
const EYE = CAM.eye;

// ——— the cosy and the pot ———

/** The cosy: its middle on the table, its radii across, deep and tall; a knitted shell this thick. */
const CO = { x: -0.42, y: 0.3, rx: 0.86, ry: 0.8, rz: 0.86 };
const SHELL = 0.055;
/** Its brim lifts on the pizza's side like a hen's wing over a chick: the cut's height at x. */
const brimZ = (x: number): number => 0.02 + 0.4 * smooth(0.0, 0.8, (x - CO.x) / CO.rx);
/** The pompom on top. */
const POM: V3 = [CO.x, CO.y, CO.rz + 0.1];
const POM_R = 0.19;
/** The teapot's belly inside (seen under the lifted brim) and its spout, out through the cosy's far side. */
const POT = { x: CO.x, y: CO.y, z: 0.34, rx: 0.72, ry: 0.68, rz: 0.4 };
const SPOUT_A: V3 = [CO.x - 0.66, CO.y - 0.34, 0.36];
const SPOUT_B: V3 = [CO.x - 1.12, CO.y - 0.52, 0.78];

// ——— the plate and the pizza ———

/** The teacup on its saucer, front left. */
const CUP = { x: -1.42, y: -0.78 };
const PLATE = { x: 0.34, y: -0.26, r: 0.62 };
/** The pizza: tipped up towards us a little, its back edge tucked in under the cosy's lifted brim. Its frame: across,
 *  up its face, out. */
const TIP_A = 0.6;
const PZ: V3 = [0.3, -0.16, 0.34];
const PU: V3 = [1, 0, 0];
const PV: V3 = [0, Math.cos(TIP_A), Math.sin(TIP_A)];
const PN: V3 = [0, -Math.sin(TIP_A), Math.cos(TIP_A)];
const PR = 0.52;
/** The gap's middle angle (in the pizza's face: towards us and to the right) and half-width. */
const GAP_A = -0.55;
const GAP_W = Math.PI / 6;
/** The new slice's glow: on the card and in the world (its middle, a little off its face). */
const GLOW_W: V3 = (() => {
  const u = 0.22 * Math.cos(GAP_A);
  const v = 0.22 * Math.sin(GAP_A);
  return [PZ[0] + u * PU[0] + v * PV[0] + 0.1 * PN[0], PZ[1] + u * PU[1] + v * PV[1] + 0.1 * PN[1], PZ[2] + u * PU[2] + v * PV[2] + 0.1 * PN[2]];
})();
const GLOW = CAM.proj(GLOW_W);
/** The window's cool light, from behind on the left (a rim only). */
const WIN = norm([-0.55, 0.75, 0.4]);

/** An ellipsoid's distance (approximate). */
function ellD(x: number, y: number, z: number, rx: number, ry: number, rz: number): number {
  const k0 = len3(x / rx, y / ry, z / rz);
  const k1 = len3(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return k1 > 0 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, ry, rz);
}

/** A capsule tapering from ra at a to rb at b. */
function taper(p: V3, a: V3, b: V3, ra: number, rb: number): number {
  const bx = b[0] - a[0];
  const by = b[1] - a[1];
  const bz = b[2] - a[2];
  const px = p[0] - a[0];
  const py = p[1] - a[1];
  const pz = p[2] - a[2];
  const t = sat((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  return len3(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
}

/** The pizza's own coordinates: across, up its face, off its face. */
function pzLocal(p: V3): [number, number, number] {
  const qx = p[0] - PZ[0];
  const qy = p[1] - PZ[1];
  const qz = p[2] - PZ[2];
  return [qx, qy * PV[1] + qz * PV[2], qy * PN[1] + qz * PN[2]];
}

/** Is an angle in the pizza's face inside the gap? */
const inGap = (a: number): boolean => Math.abs(Math.atan2(Math.sin(a - GAP_A), Math.cos(a - GAP_A))) < GAP_W;

/** The parts' ids: 1 the cosy, 2 its brim (the knit's lowest rows, ribbed), 3 the pompom, 4 the pot (belly and
 *  spout), 6 the plate, 7 the pizza, 8 its crust, 9 the new slice, 10 the teacup and saucer, 11 the tea. */
const D = [0, 0];
function partAt(p: V3): void {
  const [x, y, z] = p;
  let d = 9;
  let id = 0;
  // the cosy: a knitted shell, cut at its brim (lifted on the pizza's side)
  const cx = x - CO.x;
  const cy = y - CO.y;
  const bz = brimZ(x);
  const outer = ellD(cx, cy, z, CO.rx, CO.ry, CO.rz);
  const dc = Math.max(outer, -(outer + SHELL), bz - z);
  if (dc < d) {
    d = dc;
    id = z - bz < 0.12 ? 2 : 1;
  }
  // the pompom: a ball of yarn tufts, its outline bobbled (the bobbles' distance scaled by 0.8: their slope is over 1)
  const ox = x - POM[0];
  const oy = y - POM[1];
  const oz = z - POM[2];
  const ol = len3(ox, oy, oz);
  const dp = ol > POM_R + 0.05 ? ol - POM_R - 0.03 : 0.8 * (ol - POM_R - 0.022 * Math.sin(Math.atan2(oy, ox) * 9) * Math.sin(Math.acos(Math.max(-1, Math.min(1, oz / (ol || 1)))) * 8));
  if (dp < d) {
    d = dp;
    id = 3;
  }
  // the pot's belly inside, and its spout (its mouth hollowed)
  const dpot = Math.max(ellD(x - POT.x, y - POT.y, z - POT.z, POT.rx, POT.ry, POT.rz), -z);
  const ds = Math.max(taper(p, SPOUT_A, SPOUT_B, 0.15, 0.075), -taper(p, [SPOUT_B[0] + 0.05, SPOUT_B[1] + 0.02, SPOUT_B[2] - 0.05], [SPOUT_B[0] - 0.2, SPOUT_B[1] - 0.08, SPOUT_B[2] + 0.2], 0.04, 0.04));
  if (Math.min(dpot, ds) < d) {
    d = Math.min(dpot, ds);
    id = 4;
  }
  // the plate: a disc with a raised rim
  const pr = len2(x - PLATE.x, y - PLATE.y);
  const dpl = Math.min(Math.max(pr - PLATE.r, Math.abs(z - 0.02) - 0.02), len2(pr - PLATE.r + 0.06, z - 0.045) - 0.03);
  if (dpl < d) {
    d = dpl;
    id = 6;
  }
  // the teacup on its saucer, front left: a flared china shell, tea in it, its handle out to the left
  const qx = x - CUP.x;
  const qy = y - CUP.y;
  const qr = len2(qx, qy);
  const sau = Math.max(qr - 0.3, Math.abs(z - 0.018 - 0.025 * smooth(0.1, 0.3, qr)) - 0.016);
  const cupR = 0.15 + 0.08 * sat((z - 0.03) / 0.24);
  const cupO = Math.max(qr - cupR, Math.abs(z - 0.15) - 0.12);
  const cup = Math.max(cupO, -Math.max(qr - cupR + 0.022, 0.06 - z));
  const hdl = len2(len2(qx + cupR + 0.02, z - 0.16) - 0.065, qy * 0.9) - 0.018;
  const tea = Math.max(qr - cupR + 0.02, Math.abs(z - 0.215) - 0.005);
  const dcup = Math.min(sau, cup, hdl);
  if (dcup < d) {
    d = dcup;
    id = 10;
  }
  if (tea < d) {
    d = tea;
    id = 11;
  }
  // the pizza, tipped up; its gap's slice the new one
  const [u, v, n] = pzLocal(p);
  const r = len2(u, v);
  // past its bounds only how far off they are (a true lower bound: a step never overshoots the thin disc)
  const bound = Math.max(r - PR - 0.1, Math.abs(n) - 0.15);
  if (bound > 0) {
    if (bound + 0.02 < d) d = bound + 0.02;
  } else {
    const a = Math.atan2(v, u);
    const gap = inGap(a);
    // the new slice stands a hair proud of the old ones, a hair smaller (still growing)
    const rad = gap ? PR * 0.97 : PR;
    const lift = gap ? 0.012 : 0;
    const disc = Math.max(r - rad, Math.abs(n - 0.018 - lift) - 0.018);
    const crust = len2(r - rad + 0.036, n - 0.03 - lift) - 0.038;
    // the cut between the gap's slice and its neighbours: a hairline gap
    const edge = Math.abs(Math.atan2(Math.sin(a - GAP_A), Math.cos(a - GAP_A))) - GAP_W;
    const cut = Math.abs(edge) * r - 0.006;
    const dz = Math.max(Math.min(disc, crust), -cut);
    if (dz < d) {
      d = dz;
      id = gap ? 9 : crust < disc ? 8 : 7;
    }
  }
  D[0] = d;
  D[1] = id;
}
const sdf = (p: V3): number => {
  partAt(p);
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

// ——— shading ———

/** The slice's light at p: its direction and strength (falling off fast: a small warm source). */
function glowAt3(p: V3): [V3, number] {
  const dx = GLOW_W[0] - p[0];
  const dy = GLOW_W[1] - p[1];
  const dz = GLOW_W[2] + 0.15 - p[2];
  const l = len3(dx, dy, dz);
  return [[dx / l, dy / l, dz / l], 2.4 / (1 + l * l * 3.2)];
}

/** Light a surface: the slice's warm key, a dim warm room fill, the window's cool rim on the far side; a glaze's
 *  highlight. */
function light(alb: RGB, p: V3, n: V3, rd: V3, spec: number, rough: number): RGB {
  const [ld, li] = glowAt3(p);
  const diff = Math.max(0, dot(n, ld)) * 0.85 + 0.15 * Math.max(0, dot(n, ld) + 0.4);
  const key = hx('#ffb860');
  let c: RGB = [(alb[0] * key[0] * diff * li) / 255, (alb[1] * key[1] * diff * li) / 255, (alb[2] * key[2] * diff * li) / 255];
  // the room's dim fill
  c = add3(c, [(alb[0] * 70) / 255, (alb[1] * 56) / 255, (alb[2] * 64) / 255], 0.4 + 0.25 * n[2]);
  // the window's cool rim on the far edges
  const fr = 1 - Math.abs(dot(n, rd));
  c = add3(c, hx('#8aa0d8'), smooth(0.4, 0.85, fr) * Math.max(0, dot(n, WIN) + 0.45) * 1.15);
  if (spec > 0) {
    const hv = norm([ld[0] - rd[0], ld[1] - rd[1], ld[2] - rd[2]]);
    c = add3(c, hx('#fff0d0'), spec * Math.pow(Math.max(0, dot(n, hv)), rough) * li * 1.4);
    // the window in the glaze
    const r = rd[0] - 2 * dot(rd, n) * n[0];
    const rz = rd[2] - 2 * dot(rd, n) * n[2];
    c = add3(c, hx('#9ab0e0'), spec * 0.6 * smooth(0.35, 0.75, rz) * smooth(0.2, -0.4, r));
  }
  return c;
}

/** The knit: stockinette, each stitch a V of two lit legs with a dark gap round them; stripes. `th` round the cosy,
 *  `h` up it. Returns the yarn's colour and how raised the point is (0 in a gap). */
function knit(th: number, h: number): [RGB, number] {
  const cols = 46;
  const rowH = 0.062;
  const fu0 = ((th / TAU) * cols) % 1;
  const fu = fu0 < 0 ? fu0 + 1 : fu0;
  const row = Math.floor(h / rowH);
  const fv = h / rowH - row;
  // two legs leaning in to the stitch's foot (a V)
  const leg = (cx: number, lean: number): number => {
    const dx = fu - cx - (fv - 0.5) * lean;
    const dy = fv - 0.5;
    return (dx / 0.2) ** 2 + (dy / 0.62) ** 2;
  };
  const l = Math.min(leg(0.29, -0.34), leg(0.71, 0.34));
  const raised = smooth(1.05, 0.55, l);
  // the stripes: cranberry with cream and mustard bands
  let c = hx('#b02a32');
  if (row === 4 || row === 5 || row === 12 || row === 13) c = hx('#efe2c8');
  else if (row === 8 || row === 9) c = hx('#e0a830');
  // a little dye variation stitch to stitch
  c = mul3(c, 0.9 + 0.14 * hash(Math.floor((th / TAU) * cols), row));
  return [c, raised];
}

function shade(id: number, p: V3, rd: V3): RGB {
  const n = normalAtP(p);
  if (id === 9) {
    // the new slice: cheese glowing gold from within, a white-hot heart at its middle, bubbled, its crust a rounded
    // toasted rim (lit by its own normal: volume), a pepperoni dark in it
    const [u, v] = pzLocal(p);
    const r = len2(u, v);
    const rad = PR * 0.97;
    const dm = len2(u - 0.24 * Math.cos(GAP_A), v - 0.24 * Math.sin(GAP_A));
    const hot = 1 - smooth(0.0, 0.24, dm);
    const bub = fbm(u * 24 + 3, v * 24, 3);
    let c = mul3(lerp3(hx('#f08a20'), hx('#ffe8a0'), hot), 0.82 + 0.36 * bub);
    c = lerp3(c, hx('#fffcf0'), smooth(0.45, 1, hot) * 0.85);
    if (r > rad - 0.085) {
      const up = Math.max(0, dot(n, PN));
      c = lerp3(hx('#b85a18'), hx('#ffc868'), 0.25 + 0.75 * up);
      if (r < rad - 0.07) c = mul3(c, 0.62);
    }
    const pd = len2(u - 0.22 * Math.cos(GAP_A + 0.1), v - 0.22 * Math.sin(GAP_A + 0.1));
    if (pd < 0.065) c = lerp3(c, hx('#d8401e'), pd > 0.052 ? 0.85 : 0.6);
    return mul3(c, 1.15);
  }
  if (id === 7 || id === 8) {
    const [u, v] = pzLocal(p);
    const r = len2(u, v);
    let alb: RGB;
    if (id === 8 || r > PR - 0.08) {
      const b = fbm(u * 28, v * 28, 3);
      alb = lerp3(hx('#b06a2a'), hx('#e8a858'), b);
      if (b > 0.74) alb = mul3(alb, 0.6);
    } else {
      const ch = fbm(u * 12 + 5, v * 12, 3);
      alb = lerp3(hx('#c8401e'), hx('#f8d27a'), smooth(0.3, 0.5, ch));
      // pepperoni and basil
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + 0.4;
        const rr = 0.14 + 0.16 * hash(i, 9);
        const d = len2(u - Math.cos(a) * rr, v - Math.sin(a) * rr);
        if (d < 0.065) {
          alb = d > 0.054 ? hx('#5a1410') : lerp3(hx('#a82418'), hx('#d04628'), fbm(u * 40, v * 40, 2));
          break;
        }
      }
      if (len2(u + 0.12, v - 0.1) < 0.04) alb = hx('#2a6a24');
      // the slice cuts
      const a = Math.atan2(v, u);
      const cutA = (((a - GAP_A - GAP_W) % (TAU / 6)) + TAU / 6) % (TAU / 6);
      if (Math.min(cutA, TAU / 6 - cutA) * r < 0.006) alb = mul3(alb, 0.55);
    }
    // the old slices take the new one's light more softly (it's beside them, low): the new slice stays the brightest
    let c = mul3(light(alb, p, n, rd, 0.5, 26), 0.8);
    // the crust's underside towards us still takes the slice's warmth off the plate (a bounce)
    if (id === 8 || r > PR - 0.08) c = add3(c, lerp3(alb, hx('#ffa050'), 0.3), 0.75 * smooth(0.6, -0.2, dot(n, PN)));
    return c;
  }
  if (id === 1 || id === 2) {
    const th = Math.atan2(p[1] - CO.y, p[0] - CO.x);
    let alb: RGB;
    let raised: number;
    if (id === 1) [alb, raised] = knit(th, p[2] - brimZ(p[0]) - 0.12);
    else {
      // the brim: a rib, vertical ridges, cranberry
      const f = (((th / TAU) * 92) % 1 + 1) % 1;
      raised = smooth(0.0, 0.3, Math.min(f, 1 - f) * 2);
      alb = hx('#962228');
    }
    let c = light(alb, p, n, rd, 0, 1);
    // its inside, seen under the lifted brim: in the cosy's own dark
    if (ellD(p[0] - CO.x, p[1] - CO.y, p[2], CO.rx, CO.ry, CO.rz) < -0.02) c = mul3(c, 0.35);
    // the stitch's own relief: a gap dark, a leg lit on the side towards the glow
    c = mul3(c, 0.38 + 0.64 * raised);
    return c;
  }
  if (id === 3) {
    // the pompom: tufts of yarn, each a small lit bobble with a dark gap round it
    const q = norm([p[0] - POM[0], p[1] - POM[1], p[2] - POM[2]]);
    const a = Math.atan2(q[1], q[0]);
    const b = Math.acos(Math.max(-1, Math.min(1, q[2])));
    const fa = ((a / TAU) * 14 + 14) % 1;
    const fb = (b / Math.PI) * 7 + (Math.floor((a / TAU) * 14) % 2) * 0.5;
    const t = len2(fa - 0.5, (fb % 1) - 0.5);
    const raised = smooth(0.55, 0.25, t);
    const alb = (Math.floor(fb) + Math.floor((a / TAU) * 14 + 14)) % 3 === 0 ? hx('#efe2c8') : hx('#b02a32');
    return mul3(light(alb, p, n, rd, 0, 1), 0.45 + 0.7 * raised);
  }
  if (id === 4) {
    // the teapot's brown glaze (a Brown Betty), glossy
    const alb = mul3(hx('#4a2010'), 0.9 + 0.1 * fbm(p[0] * 20, p[2] * 20, 2));
    // the spout's mouth: dark inside
    if (len3(p[0] - SPOUT_B[0], p[1] - SPOUT_B[1], p[2] - SPOUT_B[2]) < 0.06 && n[2] < 0.6) return hx('#1a0c08');
    // under the cosy's brim the belly is in its shadow, but for the slice's light slanting in under the wing
    const under = smooth(0.0, -0.25, ellD(p[0] - CO.x, p[1] - CO.y, p[2], CO.rx, CO.ry, CO.rz));
    return mul3(light(alb, p, n, rd, 1.8, 50), 1 - 0.45 * under);
  }
  if (id === 11) return add3(light(hx('#5a2a10'), p, n, rd, 1, 80), hx('#3a1a08'), 0.3);
  if (id === 10) {
    // the cup's china: cream with a cranberry band under its lip (it matches the cosy)
    const band = p[2] > 0.215 && p[2] < 0.245 && len2(p[0] - CUP.x, p[1] - CUP.y) > 0.2;
    return light(band ? hx('#a02830') : hx('#efe6d6'), p, n, rd, 0.9, 50);
  }
  // the plate: white china, a blue band on its rim, warm from the slice
  const pr = len2(p[0] - PLATE.x, p[1] - PLATE.y);
  let alb = hx('#efe8dc');
  if (pr > PLATE.r - 0.1 && pr < PLATE.r - 0.06) alb = hx('#3a5aa8');
  return light(alb, p, n, rd, 0.8, 40);
}

/** The solids' screen box. */
const BOX = { x: 10, y: 30, w: 440, h: 262 };

function sample(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const t = march(sdf, EYE, rd, 3.6, 8.4, 0.0012, 90);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  partAt(p);
  const id = D[1];
  return { id, c: shade(id, p, rd) };
}

// ——— the room ———

/** The wall's line on the card: the table's back edge (the wall stands there). */
const WALL_Y = 1.05;
const TABLE_FRONT = -1.45;

function tablePx(x: number, rd: V3): RGB | null {
  if (rd[2] >= 0) return null;
  const t = -EYE[2] / rd[2];
  const px = EYE[0] + rd[0] * t;
  const py = EYE[1] + rd[1] * t;
  if (py > WALL_Y || py < TABLE_FRONT) return null;
  // oak boards across: their grain, the joins
  const g = fbm(px * 1.5, py * 14, 4);
  let alb = lerp3(hx('#5a3a22'), hx('#8a5c34'), g);
  const board = py * 3.2;
  if (Math.abs(board - Math.round(board)) < 0.025) alb = mul3(alb, 0.45);
  const p: V3 = [px, py, 0];
  const [ld, li] = glowAt3(p);
  let c: RGB = [(alb[0] * 255 * ld[2] * li) / 255, (alb[1] * 184 * ld[2] * li) / 255, (alb[2] * 96 * ld[2] * li) / 255];
  c = add3(c, mul3(alb, 0.4));
  // the slice mirrored in the varnish: a warm streak on the boards under it
  c = add3(c, hx('#ff9a40'), Math.exp(-Math.abs(x - GLOW[0]) / 26) * smooth(-0.2, -0.75, py) * smooth(-1.5, -0.9, py) * 0.45);
  // the varnish's sheen: the window's line along the far boards
  c = add3(c, hx('#6a6a8a'), smooth(0.2, 0.9, py) * 0.18);
  // the contacts: the cosy's and the plate's dark rings on the boards
  const cr = len2((px - CO.x) / CO.rx, (py - CO.y) / CO.ry);
  c = mul3(c, 1 - 0.7 * smooth(1.25, 0.98, cr) * (1 - 0.6 * smooth(0.1, 0.8, (px - CO.x) / CO.rx)));
  const pr = len2(px - PLATE.x, py - PLATE.y) / PLATE.r;
  c = mul3(c, 1 - 0.55 * smooth(1.2, 0.97, pr));
  // the front edge: the board's rounded nose catching the glow
  if (py < TABLE_FRONT + 0.05) c = add3(mul3(c, 0.7), hx('#ffb060'), 0.25 * li * 4);
  return c;
}

function wallPx(x: number, y: number): RGB {
  // dim limewashed plaster, a little uneven; warmer near the glow
  const n = fbm(x * 0.03, y * 0.03, 4);
  let c = lerp3(hx('#2a222a'), hx('#3a3038'), n);
  // an old sprigged wallpaper: faint stripes, a small rose sprig in every other one
  const sx = (((x + 9) % 36) + 36) % 36;
  if (sx < 2) c = mul3(c, 0.86);
  const cy = (((y + (Math.floor((x + 9) / 36) % 2) * 22) % 44) + 44) % 44;
  const sd = len2(sx - 18, cy - 22);
  if (sd < 3.2) c = lerp3(c, hx('#6a3a48'), 0.55);
  else if (len2(sx - 21, cy - 18) < 2.2 || len2(sx - 15, cy - 26) < 2.2) c = lerp3(c, hx('#3a4a38'), 0.5);
  c = add3(c, hx('#a0602a'), Math.exp(-len2(x - GLOW[0], (y - GLOW[1]) * 1.2) / 130) * 0.55);
  // the window far behind on the left: a faint grey-blue rectangle, four panes, the frame dark, a curtain's edge
  const wx0 = 34;
  const wx1 = 150;
  const wy0 = 24;
  const wy1 = 150;
  if (x > wx0 && x < wx1 && y > wy0 && y < wy1) {
    const fx = (x - wx0) / (wx1 - wx0);
    const fy = (y - wy0) / (wy1 - wy0);
    const bar = Math.abs(fx - 0.5) < 0.03 || Math.abs(fy - 0.48) < 0.03 || fx < 0.04 || fx > 0.96 || fy < 0.04 || fy > 0.96;
    if (bar) c = hx('#1a141c');
    else {
      // the afternoon outside, dim: a pale sky, a dark hedge low
      c = lerp3(hx('#5a6a8a'), hx('#7a88a0'), 1 - fy);
      if (fy > 0.7 + 0.06 * Math.sin(fx * 14)) c = hx('#2a3a34');
      c = mul3(c, 0.55);
    }
  }
  // the curtain at its right: a fold or two of a dim rose cloth
  if (x > 150 && x < 172 && y > 18 && y < 168) {
    const f = Math.sin((x - 150) * 0.5);
    c = mul3(lerp3(hx('#5a3040'), hx('#7a4858'), 0.5 + 0.5 * f), 0.75);
  }
  return c;
}

/** The plate rack on the wall at the right: two oak rails, four blue-and-white plates standing in it. */
function rack(ctx: Ctx): void {
  ctx.save();
  ctx.lineJoin = 'round';
  // the plates, behind the front rail
  for (let i = 0; i < 4; i++) {
    const x = 454 + i * 30;
    const y = 96;
    const lk = Math.max(0, 0.75 - i * 0.18);
    ctx.beginPath();
    ctx.ellipse(x, y, 13, 36, 0, 0, TAU);
    ctx.fillStyle = rgba('#8a8488', 1);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x, y, 9.5, 28, 0, 0, TAU);
    ctx.strokeStyle = '#2a3a6a';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x, y, 5, 14, 0, 0, TAU);
    ctx.strokeStyle = rgba('#3a4a7a', 0.8);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // the glow's warm catch down each plate's left edge
    ctx.beginPath();
    ctx.ellipse(x, y, 13, 36, 0, Math.PI * 0.6, Math.PI * 1.35);
    ctx.strokeStyle = rgba('#ffb060', 0.35 + lk * 0.4);
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  // the rails
  for (const [y, h] of [
    [124, 9],
    [58, 7],
  ] as const) {
    ctx.beginPath();
    ctx.rect(432, y, 140, h);
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#7a5434');
    g.addColorStop(1, '#3a2414');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

/** The table's front: its oak apron below the top's rounded nose, in shadow, warm under the slice. */
function apronPx(x: number, y: number): RGB {
  const g = fbm(x * 0.012, y * 0.2, 3);
  let c = lerp3(hx('#24140e'), hx('#3a2216'), g);
  c = add3(c, hx('#a05a24'), Math.exp(-Math.abs(x - GLOW[0]) / 90) * 0.35 * Math.exp(-(y - 262) / 40));
  // a moulding line along it
  if (Math.abs(y - 276) < 1.2) c = mul3(c, 0.5);
  return c;
}

function backPx(x: number, y: number, o: Float32Array): void {
  const rd = CAM.ray(x, y);
  const t = tablePx(x, rd);
  put(o, t ?? (rd[2] < 0 && y > 200 ? apronPx(x, y) : wallPx(x, y)));
}

// ——— the steam and the sparkles ———

/** One ribbon of steam: a centreline rising and curling, its width swelling and pinching as it turns. */
function ribbon(ctx: Ctx, pts: [number, number][], w0: number, k: number): void {
  // sample the centreline (a smooth path through the points)
  const n = 40;
  const path: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * (pts.length - 1);
    const j = Math.min(pts.length - 2, Math.floor(t));
    const f = t - j;
    const p0 = pts[Math.max(0, j - 1)];
    const p1 = pts[j];
    const p2 = pts[j + 1];
    const p3 = pts[Math.min(pts.length - 1, j + 2)];
    const c = (a: number, b: number, cc: number, d: number): number => 0.5 * (2 * b + (-a + cc) * f + (2 * a - 5 * b + 4 * cc - d) * f * f + (-a + 3 * b - 3 * cc + d) * f * f * f);
    path.push([c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])]);
  }
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = path[Math.max(0, i - 1)];
    const b = path[Math.min(n, i + 1)];
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const l = len2(tx, ty) || 1;
    const t = i / n;
    // thin at its ends, a twist pinching it twice
    const w = w0 * Math.sin(Math.PI * (0.04 + 0.92 * t)) * (0.35 + 0.65 * Math.abs(Math.cos(t * 5.2 + k)));
    left.push([path[i][0] - (ty / l) * w, path[i][1] + (tx / l) * w]);
    right.push([path[i][0] + (ty / l) * w, path[i][1] - (tx / l) * w]);
  }
  ctx.beginPath();
  ctx.moveTo(left[0][0], left[0][1]);
  for (const p of left) ctx.lineTo(p[0], p[1]);
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
  ctx.closePath();
  const g = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[pts.length - 1][0], pts[pts.length - 1][1]);
  g.addColorStop(0, rgba('#fff0b0', 1));
  g.addColorStop(0.5, rgba('#ffd070', 0.9));
  g.addColorStop(1, rgba('#c08870', 0.55));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.85);
  ctx.lineWidth = 2;
  ctx.stroke();
  // its lit edge, towards the slice below
  ctx.strokeStyle = rgba('#ffffff', 0.55);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 4; i < n - 6; i++) {
    const p = right[i];
    if (i === 4) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  }
  ctx.stroke();
}

function steam(ctx: Ctx): void {
  const [gx, gy] = GLOW;
  ribbon(ctx, [[gx - 6, gy - 6], [gx - 16, gy - 40], [gx + 6, gy - 74], [gx - 10, gy - 108], [gx - 2, gy - 132]], 7.5, 0.3);
  ribbon(ctx, [[gx + 10, gy - 4], [gx + 26, gy - 34], [gx + 18, gy - 62], [gx + 40, gy - 92]], 6, 1.4);
  ribbon(ctx, [[gx - 22, gy - 2], [gx - 40, gy - 26], [gx - 30, gy - 52], [gx - 50, gy - 72]], 5, 2.2);
}

/** A crisp four-point sparkle. */
function sparkle(ctx: Ctx, x: number, y: number, r: number): void {
  glowAt(ctx, x, y, r * 2.4, '#fff0c0', 0.4);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r * 0.6, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r * 0.6, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = rgba(INK, 0.6);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

const L = keyLight({ x: GLOW[0], y: GLOW[1], col: '#ffb050', reach: 300, dark: '#140c14', fill: '#3a3050', hot: '#fff4d0', rimCol: '#ffd890' });

export const WARMPLATES_CARD: CardSceneSpec = {
  id: 'warmplates',
  frame: 'window',
  motion: 'still',
  focus: { x: 300, y: 160, r: 118 },
  budget: 1.5 * 1048576,
  layers: [
    {
      id: 'back',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, backPx);
        rack(ctx);
        L.surround(ctx, 0.3);
        L.pool(ctx, GLOW[0] - 10, GLOW[1] + 22, 190, 30, 0.4);
      },
    },
    {
      id: 'solids',
      draw: (ctx) => traceSolid(ctx, BOX, 2, sample, (a, b) => (a === 0 || b === 0 ? 3 : 1.5), hex(INK), 60),
    },
    {
      id: 'fx',
      draw: (ctx) => {
        // the slice's own glow over everything near it
        glowAt(ctx, GLOW[0], GLOW[1], 150, '#ffa040', 0.36);
        glowAt(ctx, GLOW[0], GLOW[1], 30, '#fff0c0', 0.18);
        L.bloom(ctx, 0.45, 34);
        steam(ctx);
        sparkle(ctx, GLOW[0] + 52, GLOW[1] - 30, 8);
        sparkle(ctx, GLOW[0] - 46, GLOW[1] - 92, 6);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.22, cool: 0.28, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.3, 0.55),
};

registerCardScene(WARMPLATES_CARD);
