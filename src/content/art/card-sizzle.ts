// Sizzle Plate's card (Rare: a still, one beat and an ambient; t2, Tron's note of 2026-12-24: "idk just have some food
// sizzling on a sizzle plate in a restaurant"). The player's stomps burn feet, so the picture is the sizzle itself: a
// restaurant table at evening, warm and low-lit, and on it, on its wooden underliner, a black cast-iron sizzle platter
// smoking hot with a pizza on it, spitting and crackling: steam rising, oil and sauce spattering in beads, the crust
// blistering, the air over the iron shimmering, its rim glowing faintly. No foot (Tron: "not every card art needs to
// include a foot"). The beat: a server's steel jug tips in from above and pours a splash of sauce onto the hot iron, and
// the plate erupts (a burst of steam and spatter, the sizzle flaring) and settles.
//
// One light: the pendant lamp over the table (above us and a little behind on the left, out of the window), warm. Its
// pool lands on the platter; the table falls away into the dim room behind. A candle on the table at the back left
// adds its small orange light; the far tables are only their own warm lights, soft and out of focus.
//
// Far to near: the room (painted pixel by pixel: the back wall dim and soft, the far tables' candles and pendants as
// blurred lights), the walnut table (its boards, the lamp's pool, the solids' shadows and contacts); traced pixel by
// pixel with march.ts as solids, every edge inked: the oak underliner, the cast-iron platter (its dull seasoned sheen,
// the oil on its floor, its rim warm), the pizza (blistered crust, bubbling cheese, pepperoni cups curled and crisp,
// basil), the candle in its brass dish. Live: the jug (a sprite, the beat's), and the ambient all loop: steam rolling up
// off the plate, wisps curling, beads of oil spitting, bubbles popping in the oil, the cheese bubbling, the shimmer over
// the iron, the rim's glow breathing and the candle's flame.

import { type CardSceneSpec } from '../../art/scene/card';
import { glowAt, glowFast } from '../../art/scene/kit';
import { keyLight } from '../../art/scene/keyLight';
import { type Sample, type V3, camera, dot, march, norm, traceSolid } from '../../art/scene/march';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, sat, smooth } from '../../art/scene/pixels';
import { RARE_BUDGET, bump, rareLive, rise } from '../../art/scene/rare';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { type CardLive, registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#140a0c';
/** Colours parsed once (they run per sample). */
const HEX: Record<string, RGB> = {};
const hx = (h: string): RGB => (HEX[h] ??= hex(h));
const len2 = (a: number, b: number): number => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number): number => Math.sqrt(a * a + b * b + c * c);

// ——— the camera (world units: z up, y away from us; the table's top at z = 0) ———

const CAM = camera({ cx: 280, cy: 194, k: 780, pitch: 0.5, dist: 6.2 });
const EYE = CAM.eye;

// ——— the solids ———

/** The oak underliner: an oval board, its top at BOARD.z. */
const BOARD = { x: 0, y: 0.02, a: 1.5, b: 1.02, z: 0.11 };
/** The cast-iron platter on it: its oval, its floor and its rim's top. */
const IRON = { x: -0.02, y: 0.04, a: 1.24, b: 0.84, floor: BOARD.z + 0.05, top: BOARD.z + 0.16, wall: 0.07 };
/** Its two lugs, out at the ends (a cast tab each, a hole through it). */
const LUG = { a: 0.2, b: 0.2, x: IRON.a + 0.06 };
/** The pizza on the iron, a little left of middle (the iron's floor shows at the right, where the sauce lands). */
const PZ = { x: -0.14, y: 0.06, r: 0.7, z: IRON.floor };
/** The candle in its brass dish at the back left. */
const CANDLE = { x: -1.55, y: 1.6, r: 0.17, h: 0.5, dish: 0.28 };
const FLAME_W: V3 = [CANDLE.x, CANDLE.y, CANDLE.h + 0.16];
const WICK = CAM.proj([CANDLE.x, CANDLE.y, CANDLE.h + 0.02]);
/** The table's back edge (the room behind it) and its front. */
const TABLE_BACK = 3.2;

/** The lamp over the table (a point light) and the room's cool fill direction. */
const LAMP: V3 = [-0.9, 1.6, 4.4];
const BACK = norm([0.3, 0.9, 0.35]);
/** Where the sauce lands on the iron's floor, at its right end. */
const SPLASH_W: V3 = [0.96, 0.0, IRON.floor + 0.01];
const SPLASH = CAM.proj(SPLASH_W);
const PLATE_C = CAM.proj([IRON.x, IRON.y, IRON.floor]);

/** A 2D ellipse's distance (approximate, good near its edge). */
function ell2(x: number, y: number, a: number, b: number): number {
  const k0 = len2(x / a, y / b);
  const k1 = len2(x / (a * a), y / (b * b));
  return k1 > 0 ? (k0 * (k0 - 1)) / k1 : -Math.min(a, b);
}

/** Part ids: 1 the board, 2 the iron (its rim and lugs), 3 the iron's floor, 4 the pizza's top, 5 its crust, 6 the
 *  candle's wax, 7 its brass dish. */
const D = [0, 0];
function partAt(p: V3): void {
  const [x, y, z] = p;
  let d = 9;
  let id = 0;
  // the underliner: an oval slab, its edges rounded
  const bx = x - BOARD.x;
  const by = y - BOARD.y;
  const be = ell2(bx, by, BOARD.a - 0.03, BOARD.b - 0.03);
  const db = len2(Math.max(be, 0), Math.max(Math.abs(z - BOARD.z / 2) - BOARD.z / 2 + 0.03, 0)) + Math.min(Math.max(be, Math.abs(z - BOARD.z / 2) - BOARD.z / 2 + 0.03), 0) - 0.03;
  if (db < d) {
    d = db;
    id = 1;
  }
  // the iron: an oval dish (its floor's slab and its rim wall), its lip rounded, and its lugs
  const ix = x - IRON.x;
  const iy = y - IRON.y;
  if (Math.abs(ix) < IRON.a + 0.45 && Math.abs(iy) < IRON.b + 0.2 && z < IRON.top + 0.2) {
    const oe = ell2(ix, iy, IRON.a, IRON.b);
    const ie = ell2(ix, iy, IRON.a - IRON.wall, IRON.b - IRON.wall);
    const slab = Math.max(oe, Math.abs(z - (BOARD.z + IRON.top) / 2) - (IRON.top - BOARD.z) / 2);
    const cavity = Math.max(ie, IRON.floor - z);
    let di = Math.max(slab, -cavity);
    // the lip: a rounded bead along the rim's top
    const lip = len2(oe + IRON.wall / 2, z - IRON.top + 0.005) - IRON.wall * 0.62;
    di = Math.min(di, lip);
    // the lugs: a flat tab out at each end, a hole through it
    const lx = Math.abs(ix) - LUG.x;
    const lugE = ell2(lx, iy, LUG.a, LUG.b * 0.9);
    const lug = Math.max(lugE, Math.abs(z - IRON.top + 0.035) - 0.03, -(Math.abs(ix) - IRON.a + 0.05));
    const hole = len2(lx - 0.05, iy) - 0.065;
    di = Math.min(di, Math.max(lug, -hole) - 0.006);
    if (di < d) {
      d = di;
      id = z < IRON.floor + 0.012 && ie < -0.01 ? 3 : 2;
    }
  } else d = Math.min(d, len2(Math.max(Math.abs(ix) - IRON.a - 0.4, 0), Math.max(Math.abs(iy) - IRON.b - 0.15, 0)) + Math.max(0, z - IRON.top - 0.15));
  // the pizza: a disc on the iron, its crust a rounded cornice round it
  const px = x - PZ.x;
  const py = y - PZ.y;
  const r = len2(px, py);
  const pzBound = Math.max(r - PZ.r - 0.05, Math.abs(z - PZ.z - 0.05) - 0.1);
  if (pzBound < d) {
    const lift = z - PZ.z;
    const disc = Math.max(r - PZ.r + 0.04, Math.abs(lift - 0.028) - 0.028);
    // the crust: a ring, puffed and uneven (blistered)
    const a = Math.atan2(py, px);
    const puff = 0.008 * Math.sin(a * 7 + 1.3) + 0.006 * Math.sin(a * 13 + 0.4);
    const crust = len2((r - PZ.r + 0.07) / 1.15, lift - 0.07) - 0.07 - puff;
    // a few bubbles domed up in the cheese
    let bub = 9;
    for (const b of CHEESE_BUBBLES) bub = Math.min(bub, len3(px - b[0], py - b[1], lift - 0.04) - b[2]);
    const dz = Math.min(disc, crust, bub);
    if (dz < d) {
      d = dz;
      id = crust < disc && crust < bub ? 5 : 4;
    }
  } else d = Math.min(d, pzBound + 0.02);
  // the candle: a cream pillar in a brass dish
  const cx = x - CANDLE.x;
  const cy = y - CANDLE.y;
  const cr = len2(cx, cy);
  const wax = Math.max(cr - CANDLE.r, Math.abs(z - (CANDLE.h + 0.04) / 2) - (CANDLE.h - 0.04) / 2, -Math.max(cr - CANDLE.r + 0.04, CANDLE.h - 0.03 - z));
  const dish = Math.max(cr - CANDLE.dish, Math.abs(z - 0.025) - 0.025) - 0.004;
  if (wax < d) {
    d = wax;
    id = 6;
  }
  if (dish < d) {
    d = dish;
    id = 7;
  }
  D[0] = d;
  D[1] = id;
}
/** The cheese's bubbles (x, y in the pizza's frame, and a radius). */
const CHEESE_BUBBLES: [number, number, number][] = [
  [0.22, -0.18, 0.04],
  [-0.3, 0.12, 0.035],
  [0.05, 0.32, 0.03],
  [-0.12, -0.36, 0.032],
  [0.4, 0.15, 0.028],
];
/** The pepperoni (x, y in the pizza's frame, radius). */
const PEPS: [number, number, number][] = [
  [0.0, 0.0, 0.1],
  [0.34, -0.12, 0.095],
  [-0.32, -0.2, 0.1],
  [-0.18, 0.36, 0.095],
  [0.24, 0.36, 0.09],
  [0.08, -0.42, 0.09],
  [-0.48, 0.12, 0.085],
  [0.48, 0.12, 0.08],
];
/** The basil leaves (x, y, turn). */
const BASIL: [number, number, number][] = [
  [0.16, 0.12, 0.6],
  [-0.2, -0.02, -0.9],
  [-0.06, 0.2, 2.1],
];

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

/** The lamp's soft shadow at p (1 lit … 0 in shadow). */
function shadowAt(p: V3): number {
  const dx = LAMP[0] - p[0];
  const dy = LAMP[1] - p[1];
  const dz = LAMP[2] - p[2];
  const L = len3(dx, dy, dz);
  const d: V3 = [dx / L, dy / L, dz / L];
  let t = 0.02;
  let s = 1;
  for (let i = 0; i < 40; i++) {
    const h = sdf([p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t]);
    s = Math.min(s, (10 * h) / t);
    if (h < 0.001) return 0;
    t += Math.max(0.01, h);
    if (t > 2.4) break;
  }
  return sat(s);
}

/** Ambient occlusion at p along n (contacts: the pizza on the iron, the iron on the board, the board on the table). */
function aoAt(p: V3, n: V3): number {
  let o = 0;
  for (const h of [0.03, 0.08, 0.16]) o += (h - Math.max(0, sdf([p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h]))) / h;
  return sat(1 - o * 0.42);
}

/** Oil froth at (x, y) on the iron: the nearest bubble's distance over its radius (under 1 inside it), and the
 *  point's offset from its middle (x, y: to light its top). */
function foam(x: number, y: number): [number, number, number] {
  const C = 0.042;
  const gx = Math.floor(x / C);
  const gy = Math.floor(y / C);
  let best: [number, number, number] = [9, 0, 0];
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const cx = (gx + i + 0.2 + 0.6 * hash(gx + i, gy + j)) * C;
      const cy = (gy + j + 0.2 + 0.6 * hash(gy + j + 31, gx + i)) * C;
      const r = C * (0.25 + 0.4 * hash(gx + i + 7, gy + j + 3));
      const d = len2(x - cx, y - cy) / r;
      if (d < best[0]) best = [d, (x - cx) / r, (y - cy) / r];
    }
  }
  return best;
}

/** The lamp's highlight alone at p (0…1, sharpness `rough`). */
function lampSpec(p: V3, n: V3, rd: V3, rough: number): number {
  const ld = norm([LAMP[0] - p[0], LAMP[1] - p[1], LAMP[2] - p[2]]);
  const hv = norm([ld[0] - rd[0], ld[1] - rd[1], ld[2] - rd[2]]);
  return Math.pow(Math.max(0, dot(n, hv)), rough);
}

/** The light on a surface: the lamp's warm key (shadowed), the candle's orange, the room's dim plum fill, a cool rim
 *  from the room behind, and a highlight (`spec` strong, `rough` its sharpness). */
function light(alb: RGB, p: V3, n: V3, rd: V3, spec: number, rough: number, sh = 1, ao = 1): RGB {
  const lx = LAMP[0] - p[0];
  const ly = LAMP[1] - p[1];
  const lz = LAMP[2] - p[2];
  const ll = len3(lx, ly, lz);
  const ld: V3 = [lx / ll, ly / ll, lz / ll];
  // the lamp's pool: strongest under it, round the platter
  const pool = 1.25 * Math.exp(-(len2(p[0] - 0.05, p[1] - 0.1) ** 2) / 4.5);
  const diff = Math.max(0, dot(n, ld)) * sh;
  const key = hx('#ffd6a8');
  let c: RGB = mul3([alb[0] * key[0], alb[1] * key[1], alb[2] * key[2]], (diff * pool * 1.15) / 255);
  // the candle's small orange light
  const cx = FLAME_W[0] - p[0];
  const cy = FLAME_W[1] - p[1];
  const cz = FLAME_W[2] - p[2];
  const cl = len3(cx, cy, cz);
  const cd = Math.max(0, (n[0] * cx + n[1] * cy + n[2] * cz) / cl) * (0.9 / (1 + cl * cl * 1.6));
  c = add3(c, [(alb[0] * 255) / 255, (alb[1] * 150) / 255, (alb[2] * 60) / 255], cd);
  // the room's dim fill
  c = add3(c, [(alb[0] * 64) / 255, (alb[1] * 50) / 255, (alb[2] * 62) / 255], (0.35 + 0.3 * n[2]) * ao);
  // the room's cool light rimming the far edges
  const fr = 1 - Math.abs(dot(n, rd));
  c = add3(c, hx('#6a6898'), smooth(0.55, 0.95, fr) * Math.max(0, dot(n, BACK)) * 0.35);
  if (spec > 0) {
    const hv = norm([ld[0] - rd[0], ld[1] - rd[1], ld[2] - rd[2]]);
    c = add3(c, hx('#fff2dc'), spec * Math.pow(Math.max(0, dot(n, hv)), rough) * pool * sh * 1.5);
  }
  return mul3(c, 0.55 + 0.45 * ao);
}

/** The pizza's top at (u, v) in its frame: cheese, sauce showing through, browned spots, pepperoni, basil. Returns its
 *  albedo and its highlight's strength (oil on it). */
function pizzaTop(u: number, v: number): [RGB, number, number] {
  const r = len2(u, v);
  const ch = fbm(u * 9 + 5, v * 9, 4);
  // molten mozzarella over sauce: the sauce shows red where the cheese thins, browning where it's blistered
  let alb = lerp3(hx('#c8381c'), hx('#f6d27c'), smooth(0.26, 0.42, ch));
  const blist = fbm(u * 26 + 11, v * 26, 3);
  alb = lerp3(alb, hx('#b8682a'), smooth(0.66, 0.8, blist) * 0.8);
  alb = lerp3(alb, hx('#fff0c0'), smooth(0.6, 0.75, ch) * 0.35);
  let gloss = 0.7;
  let pep = 0;
  for (const [x, y, rr] of PEPS) {
    const d = len2(u - x, v - y);
    if (d < rr) {
      // a cup: its rim curled up and crisped dark, its middle a pool of orange oil
      const f = d / rr;
      alb = f > 0.84 ? hx('#5a160e') : lerp3(hx('#b0281a'), hx('#e0502a'), fbm(u * 50, v * 50, 2));
      if (f < 0.55) alb = lerp3(alb, hx('#f07a28'), 0.45);
      gloss = f < 0.6 ? 1.6 : 0.6;
      pep = f;
      break;
    }
  }
  for (const [x, y, t] of BASIL) {
    const qx = (u - x) * Math.cos(t) + (v - y) * Math.sin(t);
    const qy = -(u - x) * Math.sin(t) + (v - y) * Math.cos(t);
    if ((qx / 0.075) ** 2 + (qy / 0.035) ** 2 < 1) {
      alb = Math.abs(qy) < 0.004 ? hx('#1a4a16') : lerp3(hx('#1e5a1a'), hx('#3a8a2a'), sat(0.5 - qy * 12));
      gloss = 0.9;
    }
  }
  // charred specks scattered near the rim
  if (r > PZ.r - 0.2 && hash(Math.floor(u * 60), Math.floor(v * 60)) > 0.985) alb = hx('#2a140c');
  return [alb, gloss, pep];
}

function shade(id: number, p: V3, rd: V3): RGB {
  const n = normalAtP(p);
  const sh = shadowAt(p);
  const ao = aoAt(p, n);
  if (id === 4 || id === 5) {
    const u = p[0] - PZ.x;
    const v = p[1] - PZ.y;
    if (id === 5) {
      // the crust: golden, its blisters dark and charred, a dusting of flour
      const a = Math.atan2(v, u);
      const b = fbm(a * 9 + 3, p[2] * 30, 3);
      let alb = lerp3(hx('#b8601c'), hx('#f0b060'), smooth(0.25, 0.7, b));
      const bl = fbm(a * 22, p[2] * 60 + 7, 2);
      if (bl > 0.7) alb = lerp3(alb, hx('#2a1208'), smooth(0.7, 0.8, bl));
      if (hash(Math.floor(a * 90), Math.floor(p[2] * 200)) > 0.94) alb = lerp3(alb, hx('#f4e6cc'), 0.6);
      return add3(light(alb, p, n, rd, 0.35, 18, sh, ao), hx('#ff9040'), 0.1);
    }
    const [alb, gloss, pep] = pizzaTop(u, v);
    let c = light(alb, p, n, rd, gloss, 46, sh, ao);
    // the pepperoni's curled rims a little raised: lit on their far side, a dark lip on the near
    if (pep > 0.78) c = mul3(c, pep > 0.9 ? 1.25 : 0.8);
    // the iron's heat coming up through it: the cheese hottest and most molten near the rim
    c = add3(c, hx('#ff9040'), 0.12 * smooth(PZ.r - 0.25, PZ.r - 0.05, len2(u, v)));
    return c;
  }
  if (id === 2 || id === 3) {
    // cast iron: near black, seasoned, a dull pitted sheen
    const pit = fbm(p[0] * 40, p[1] * 40 + p[2] * 40, 3);
    let alb = mul3(hx('#141416'), 0.8 + 0.4 * pit);
    if (id === 3) {
      // the floor: a film of hot oil and browned sauce, glossy, its little bubbles catching the lamp
      const oil = fbm(p[0] * 7 + 2, p[1] * 7, 3);
      alb = lerp3(hx('#0e0806'), hx('#3a180a'), smooth(0.4, 0.75, oil));
      let c = light(alb, p, n, rd, 2.2, 90, sh, ao);
      // the oil's broad sheen, the lamp's warm light lying on it
      c = add3(c, hx('#ff9a50'), 0.5 * sh * lampSpec(p, [0, 0, 1], rd, 14) * (0.6 + 0.4 * oil));
      // the oil mirrors the lit steam and the room over the plate's far side, rippled
      const rip = 0.55 + 0.45 * Math.sin(p[0] * 34 + fbm(p[0] * 9, p[1] * 9, 2) * 8);
      c = add3(c, hx('#d8a07a'), 0.32 * smooth(-0.35, 0.55, p[1] - IRON.y) * rip);
      // the oil frothing where it meets the pizza and the iron's wall: little bubbles, each lit on top, a dark ring
      const pr = len2(p[0] - PZ.x, p[1] - PZ.y) - PZ.r;
      const wall = -ell2(p[0] - IRON.x, p[1] - IRON.y, IRON.a - IRON.wall, IRON.b - IRON.wall);
      const froth = Math.max(smooth(0.08, 0.0, pr), 0.6 * smooth(0.06, 0.0, wall));
      if (froth > 0.02) {
        const f = foam(p[0], p[1]);
        if (f[0] < 1) {
          const rim = smooth(0.55, 1, f[0]);
          const top = sat(0.5 + 1.2 * (f[2] * 0.8 - f[1] * 0.5));
          c = lerp3(c, add3(mul3(hx('#ffe2b0'), 0.55 + 0.45 * top), hx('#fffaf0'), smooth(0.7, 1, top) * 0.9), froth * (1 - rim) * 0.9);
          c = mul3(c, 1 - 0.25 * froth * rim * smooth(1, 0.8, f[0]));
        }
      }
      // the lamp mirrored in the oil, a long soft streak
      c = add3(c, hx('#ffd0a0'), 0.35 * Math.exp(-(((p[0] - 0.75) / 0.25) ** 2) - (((p[1] + 0.1) / 0.5) ** 2)) * sh);
      return c;
    }
    let c = light(alb, p, n, rd, 0.4, 10, sh, ao);
    // a crisper glint along the lip where it turns to the lamp
    c = add3(c, hx('#ffc890'), 0.4 * lampSpec(p, n, rd, 60) * sh * smooth(0.35, 0.7, pit));
    // the room's dim warm light in its sheen, on the faces turned up
    c = add3(c, hx('#4a4448'), 0.14 * smooth(0.5, 1, n[2]) * (0.6 + 0.4 * pit));
    // the rim warm with the heat: a faint ember along the lip's top and the wall just under it
    const hot = smooth(IRON.top - 0.02, IRON.top + 0.03, p[2]);
    c = add3(c, hx('#ff5a1e'), 0.1 * hot * (0.7 + 0.3 * pit));
    return c;
  }
  if (id === 1) {
    // the oak underliner: grain along it, its rings, its end grain on the edge darker, scorched near the iron
    const g = fbm(p[0] * 1.4, p[1] * 18, 4);
    const ring = 0.5 + 0.5 * Math.sin(p[1] * 60 + g * 9);
    let alb = lerp3(hx('#8a5228'), hx('#c48848'), g * 0.7 + ring * 0.3);
    if (p[2] < BOARD.z - 0.02) alb = mul3(alb, 0.72);
    const ie = ell2(p[0] - IRON.x, p[1] - IRON.y, IRON.a, IRON.b);
    alb = lerp3(alb, hx('#3a1a0a'), smooth(0.14, 0.0, ie) * 0.55);
    return light(alb, p, n, rd, 0.25, 20, sh, ao);
  }
  if (id === 6) {
    // the candle: cream wax, glowing near its flame (the light through the wax)
    let c = light(hx('#efe2c6'), p, n, rd, 0.2, 10, 1, ao);
    c = add3(c, hx('#ffb060'), 0.3 + 0.7 * smooth(CANDLE.h - 0.25, CANDLE.h, p[2]));
    if (p[2] > CANDLE.h - 0.035 && len2(p[0] - CANDLE.x, p[1] - CANDLE.y) < CANDLE.r - 0.03) c = add3(mul3(c, 0.6), hx('#ffcc80'), 0.7);
    return c;
  }
  // the brass dish
  return add3(light(hx('#a8782a'), p, n, rd, 1.4, 30, 1, ao), hx('#ffb050'), 0.3);
}

/** The solids' screen box. */
const BOX = { x: 20, y: 30, w: 540, h: 270 };

function sample(x: number, y: number): Sample | null {
  const rd = CAM.ray(x, y);
  const t = march(sdf, EYE, rd, 3.5, 9.5, 0.0012, 110);
  if (t < 0) return null;
  const p: V3 = [EYE[0] + rd[0] * t, EYE[1] + rd[1] * t, EYE[2] + rd[2] * t];
  partAt(p);
  const id = D[1];
  return { id, c: shade(id, p, rd) };
}

// ——— the table and the room ———

function tablePx(rd: V3): RGB | null {
  if (rd[2] >= 0) return null;
  const t = -EYE[2] / rd[2];
  const px = EYE[0] + rd[0] * t;
  const py = EYE[1] + rd[1] * t;
  if (py > TABLE_BACK) return null;
  // walnut boards running away from us, their grain, the joins
  const g = fbm(px * 14, py * 1.3, 4);
  let alb = lerp3(hx('#2e1a10'), hx('#5a3620'), g);
  const bw = px * 1.6 + 0.3;
  if (Math.abs(bw - Math.round(bw)) < 0.02) alb = mul3(alb, 0.4);
  const p: V3 = [px, py, 0];
  const n: V3 = [0, 0, 1];
  let c = light(alb, p, n, rd, 0.9, 60, shadowAt(p), aoAt(p, n));
  // the candle's warm pool round its dish
  c = add3(c, hx('#ff9a40'), 0.5 * Math.exp(-(len2(px - CANDLE.x, py - CANDLE.y) ** 2) / 0.35));
  // the far end of the table falls into the room's dark (depth)
  c = mul3(c, 1 - 0.55 * smooth(1.4, TABLE_BACK, py));
  return c;
}

/** The far tables' lights, soft and out of focus (card units: x, y, radius, colour, strength). */
const BOKEH: [number, number, number, string, number][] = [
  [52, 48, 11, '#ffb05a', 0.6],
  [98, 46, 5, '#ffc070', 0.3],
  [214, 52, 8, '#ffa850', 0.4],
  [348, 60, 10, '#ffb860', 0.5],
  [404, 44, 4, '#ff9a48', 0.25],
  [470, 46, 13, '#ffb35a', 0.65],
  [530, 40, 7, '#ffc080', 0.35],
  [150, 38, 5, '#ffd090', 0.3],
  [292, 34, 6, '#ffd090', 0.3],
];
/** The far tables (x, their top's y, half-width). */
const FAR_TABLES: [number, number, number][] = [
  [70, 54, 56],
  [452, 52, 64],
];
/** The far pendants over other tables: a soft glow and the shade's dim shape (x, y, size). */
const PENDANTS: [number, number, number][] = [
  [118, 4, 22],
  [430, 2, 26],
];

function roomPx(x: number, y: number): RGB {
  // the back wall: a deep plum-brown, lighter where the far pendants light it, a dark wainscot below
  const n = fbm(x * 0.012, y * 0.02, 3);
  let c = lerp3(hx('#1c1016'), hx('#2c1a1e'), n);
  if (y > 46) c = lerp3(c, hx('#150c0e'), smooth(46, 56, y));
  for (const [px, py, s] of PENDANTS) {
    c = add3(c, hx('#a8602a'), 0.55 * Math.exp(-(len2(x - px, (y - py) * 0.8) / (s * 3.2))));
    // the shade: a dark cone, soft, its lit rim under it
    const dy = y - py;
    const half = s * (0.25 + 0.75 * sat((dy + s * 0.4) / (s * 1.1)));
    const inShade = dy > -s * 0.8 && dy < s * 0.5 ? smooth(half + 3, half - 3, Math.abs(x - px)) : 0;
    c = lerp3(c, hx('#0e0808'), inShade * 0.75);
    c = add3(c, hx('#ffd8a0'), 0.9 * Math.exp(-((x - px) ** 2) / (s * s * 0.5) - ((dy - s * 0.55) ** 2) / 10));
  }
  // two far tables, soft dark shapes, their tops catching their own candles
  for (const [tx, ty, tw] of FAR_TABLES) {
    const fx = smooth(tw + 6, tw - 6, Math.abs(x - tx));
    const top = smooth(ty - 3, ty + 1, y) * smooth(ty + 14, ty + 8, y);
    c = lerp3(c, hx('#0c0606'), 0.7 * fx * top);
    c = add3(c, hx('#ff9a48'), 0.35 * fx * Math.exp(-((y - ty) ** 2) / 3));
  }
  // the far tables' lights, out of focus: soft discs with a brighter edge (a lens's bokeh)
  for (const [bx, by, r, col, a] of BOKEH) {
    const d = len2(x - bx, y - by) / r;
    if (d < 1.4) c = add3(c, hx(col), a * smooth(1.08, 0.88, d) * (0.75 + 0.25 * smooth(0.5, 0.95, d)) + a * 0.25 * smooth(1.4, 1, d));
  }
  return c;
}

function backPx(x: number, y: number, o: Float32Array): void {
  const rd = CAM.ray(x, y);
  const t = tablePx(rd);
  if (t) {
    put(o, t);
    return;
  }
  put(o, roomPx(x, y));
}

/** The table's back edge on the card at x (its line against the room: inked). */
const BACK_Y = CAM.proj([0, TABLE_BACK, 0])[1];

const L = keyLight({ x: PLATE_C[0], y: PLATE_C[1] - 10, col: '#ffb468', reach: 300, dark: '#120a10', fill: '#3a2c48', hot: '#fff2d8', rimCol: '#ffd8a0' });

// ——— the live layer: steam, spatter, bubbles, the flame, the shimmer ———

/** A fixed hash of (i, j) in 0…1 (the ambient never draws crand). */
function h01(i: number, j: number): number {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** A soft white puff (a radial fade), made once and drawn at any size. */
let puffTex: HTMLCanvasElement | null = null;
function puff(): HTMLCanvasElement {
  if (puffTex) return puffTex;
  const [cv, cx] = makeCanvas(64, 64);
  const g = cx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.8, 'rgba(255,255,255,0.32)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  cx.fillStyle = g;
  cx.fillRect(0, 0, 64, 64);
  // lit by the lamp up on the left: warm white there, a cool mauve grey in its shade
  cx.globalCompositeOperation = 'source-atop';
  const l = cx.createLinearGradient(14, 8, 52, 58);
  l.addColorStop(0, '#fff4e4');
  l.addColorStop(0.5, '#efe4dc');
  l.addColorStop(1, '#9a90a0');
  cx.fillStyle = l;
  cx.fillRect(0, 0, 64, 64);
  puffTex = cv;
  return cv;
}

/** The plate's points on the card where steam comes off: round the pizza's rim and off the bare iron. */
const STEAM_SRC: [number, number, number][] = (() => {
  const out: [number, number, number][] = [];
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.05 + (i / 8) * 0.9) + 0.1 * Math.sin(i * 3);
    const [x, y] = CAM.proj([PZ.x + Math.cos(a) * PZ.r * 0.95, PZ.y + Math.sin(a) * PZ.r * 0.95, PZ.z + 0.08]);
    out.push([x, y, 1]);
  }
  for (const [ux, uy] of [
    [0.9, 0.25],
    [0.98, -0.2],
    [-1.0, 0.2],
    [-0.98, -0.25],
    [0.2, 0.2],
    [-0.3, -0.25],
  ]) {
    const [x, y] = CAM.proj([ux, uy, IRON.floor + 0.05]);
    out.push([x, y, 0.8]);
  }
  return out;
})();

interface Puff {
  x: number;
  y: number;
  c: number;
  ph: number;
  rise: number;
  r: number;
  drift: number;
  a: number;
}
function steamPuffs(n: number): Puff[] {
  return Array.from({ length: n }, (_, i) => {
    const s = STEAM_SRC[i % STEAM_SRC.length];
    return {
      x: s[0] + (h01(i, 1) - 0.5) * 18,
      y: s[1] + (h01(i, 2) - 0.5) * 6,
      c: 1 + Math.floor(h01(i, 3) * 2),
      ph: h01(i, 4),
      rise: 90 + h01(i, 5) * 70,
      r: 14 + h01(i, 6) * 14,
      drift: (h01(i, 7) - 0.4) * 40,
      a: s[2] * (0.6 + h01(i, 8) * 0.3),
    };
  });
}

/** Steam rolling up off the plate: puffs rising, swelling and thinning, leaning a little right; `k` its strength. */
function drawPuffs(ctx: Ctx, ps: Puff[], p: number, k: number): void {
  const img = puff();
  ctx.save();
  for (const q of ps) {
    const f = (p * q.c + q.ph) % 1;
    const a = q.a * k * sat(f / 0.15) * (1 - f) ** 0.8;
    if (a < 0.004) continue;
    const x = q.x + q.drift * f + Math.sin(TAU * (p * q.c * 2 + q.ph)) * 5 * f;
    const y = q.y - q.rise * f;
    const r = q.r * (0.6 + f * 1.6);
    ctx.globalAlpha = Math.min(1, a);
    ctx.drawImage(img, x - r, y - r * 0.85, r * 2, r * 1.7);
  }
  ctx.restore();
}

/** A wisp's stroke: faint at its root, fading out at its top, in soft bands that run up it as `ph` grows. */
function wispGrad(ctx: Ctx, y0: number, y1: number, a: number, ph: number): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (let j = 0; j <= 12; j++) {
    const o = j / 12;
    const env = sat(o / 0.15) * (1 - o) ** 1.2;
    const band = 0.4 + 0.6 * (0.5 + 0.5 * Math.cos(TAU * (o * 2.5 - ph)));
    g.addColorStop(o, rgba('#fff6ec', a * env * band));
  }
  return g;
}
interface Wisp {
  x: number;
  y: number;
  h: number;
  ph: number;
  sw: number;
}
function wisps(n: number): Wisp[] {
  return Array.from({ length: n }, (_, i) => {
    const s = STEAM_SRC[(i * 5 + 2) % STEAM_SRC.length];
    return { x: s[0] + (h01(i, 21) - 0.5) * 12, y: s[1], h: 70 + h01(i, 22) * 60, ph: h01(i, 23), sw: 1 + Math.floor(h01(i, 24) * 2) };
  });
}
function drawWisps(ctx: Ctx, ws: Wisp[], p: number, k: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const w of ws) {
    const top = w.y - w.h;
    const s = Math.sin(TAU * (w.sw * p + w.ph)) * 10;
    ctx.strokeStyle = wispGrad(ctx, w.y, top, 0.75 * k, 2 * p + w.ph);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(w.x, w.y);
    ctx.bezierCurveTo(w.x - 12 + s, w.y - w.h * 0.35, w.x + 12 - s, w.y - w.h * 0.65, w.x + s * 1.2 + 6, top);
    ctx.stroke();
  }
  ctx.restore();
}

/** Beads of oil spitting off the plate: each leaps up from a spot and falls back, a whole number of times a loop. */
interface Bead {
  x: number;
  y: number;
  c: number;
  ph: number;
  vx: number;
  up: number;
  r: number;
  col: string;
}
const BEAD_LIFE = 0.16;
function beads(n: number): Bead[] {
  return Array.from({ length: n }, (_, i) => {
    const ang = h01(i, 31) * TAU;
    const rr = 0.3 + h01(i, 32) * 0.75;
    const onIron = i % 3 === 0;
    const w: V3 = onIron ? [(i % 2 ? 1 : -1) * (0.95 + h01(i, 33) * 0.1), (h01(i, 34) - 0.5) * 0.5, IRON.floor] : [PZ.x + Math.cos(ang) * PZ.r * rr, PZ.y + Math.sin(ang) * PZ.r * rr, PZ.z + 0.06];
    const [x, y] = CAM.proj(w);
    return { x, y, c: 2 + Math.floor(h01(i, 35) * 3), ph: h01(i, 36), vx: (h01(i, 37) - 0.5) * 30, up: 18 + h01(i, 38) * 34, r: 1.3 + h01(i, 39) * 1.2, col: i % 4 === 1 ? '#ff6a3a' : '#ffe2a0' };
  });
}
function drawBeads(ctx: Ctx, bs: Bead[], p: number): void {
  ctx.save();
  for (const b of bs) {
    // (each comes round c times a loop, alive for BEAD_LIFE of each round)
    const f = (((p * b.c + b.ph) % 1) + 1) % 1 / BEAD_LIFE;
    if (f >= 1) continue;
    const x = b.x + b.vx * f;
    const y = b.y - b.up * 4 * f * (1 - f);
    const a = sat(f / 0.15) * sat((1 - f) / 0.25);
    glowFast(ctx, x, y, 5 + b.r * 3, '#ff9a40', 0.5 * a);
    ctx.fillStyle = rgba(b.col, a);
    ctx.beginPath();
    ctx.arc(x, y, b.r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.8 * a);
    ctx.beginPath();
    ctx.arc(x - b.r * 0.3, y - b.r * 0.3, b.r * 0.4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** Bubbles in the oil on the bare iron (and in the cheese): each swells, glints and bursts in a small ring. */
interface Bubble {
  x: number;
  y: number;
  c: number;
  ph: number;
  r: number;
  cheese: boolean;
}
function bubbles(n: number): Bubble[] {
  return Array.from({ length: n }, (_, i) => {
    const cheese = i % 3 === 2;
    const ring = i % 3 === 1;
    const ang = h01(i, 41) * TAU;
    // (in the cheese, in the froth round the pizza's foot, or out on the bare iron at its ends)
    const w: V3 = cheese
      ? [PZ.x + Math.cos(ang) * PZ.r * (0.2 + 0.6 * h01(i, 42)), PZ.y + Math.sin(ang) * PZ.r * (0.2 + 0.6 * h01(i, 42)), PZ.z + 0.06]
      : ring
        ? [PZ.x + Math.cos(ang) * (PZ.r + 0.035), PZ.y + Math.sin(ang) * (PZ.r + 0.035), IRON.floor]
        : [(i % 2 ? 1 : -1) * (0.88 + h01(i, 43) * 0.22), (h01(i, 44) - 0.5) * 0.6, IRON.floor];
    const [x, y] = CAM.proj(w);
    return { x, y, c: 1 + Math.floor(h01(i, 45) * 3), ph: h01(i, 46), r: cheese ? 2.4 + h01(i, 47) * 1.6 : 1.6 + h01(i, 47) * 1.6, cheese };
  });
}
function drawBubbles(ctx: Ctx, bs: Bubble[], p: number): void {
  ctx.save();
  for (const b of bs) {
    const f = (((p * b.c + b.ph) % 1) + 1) % 1;
    // swelling over most of its life, then bursting (a ring opening and fading)
    if (f < 0.8) {
      const g = f / 0.8;
      const r = b.r * (0.3 + 0.7 * g);
      const a = sat(g / 0.2) * 0.85;
      ctx.fillStyle = rgba(b.cheese ? '#fff0c0' : '#e8a060', a * (b.cheese ? 0.55 : 0.6));
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, r, r * 0.6, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#fffaf0', a);
      ctx.beginPath();
      ctx.arc(b.x - r * 0.35, b.y - r * 0.25, Math.max(0.5, r * 0.3), 0, TAU);
      ctx.fill();
    } else {
      const g = (f - 0.8) / 0.2;
      ctx.strokeStyle = rgba('#ffe8c0', 0.6 * (1 - g));
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, b.r * (1 + g * 1.4), b.r * 0.6 * (1 + g * 1.4), 0, 0, TAU);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The candle's flame: a teardrop, white-gold at its heart, swaying and stretching (whole cycles a loop). */
function flame(ctx: Ctx, p: number, k: number): void {
  const sway = 1.2 * Math.sin(TAU * 3 * p) + 0.6 * Math.sin(TAU * 7 * p + 1.1);
  const hgt = 21 * (1 + 0.08 * Math.sin(TAU * 5 * p + 0.4) + 0.05 * Math.sin(TAU * 11 * p));
  const [x, y] = WICK;
  glowAt(ctx, x + sway * 0.5, y - hgt * 0.5, 46, '#ff9a40', 0.32 * k);
  glowAt(ctx, x + sway * 0.5, y - hgt * 0.5, 16, '#ffd890', 0.45 * k);
  const lobe = (s: number, col: string) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x, y + 1);
    ctx.bezierCurveTo(x - 5.4 * s, y - hgt * 0.2 * s, x - 2 * s + sway * 0.6, y - hgt * 0.7 * s, x + sway, y - hgt * s);
    ctx.bezierCurveTo(x + 2 * s + sway * 0.6, y - hgt * 0.7 * s, x + 5.4 * s, y - hgt * 0.2 * s, x, y + 1);
    ctx.fill();
  };
  lobe(1, rgba('#ff8a2a', 0.85));
  lobe(0.75, rgba('#ffd060', 0.95));
  lobe(0.45, rgba('#fff8e0', 1));
  // the wick's blue root
  ctx.fillStyle = rgba('#4a6ad8', 0.55);
  ctx.beginPath();
  ctx.ellipse(x, y - 0.5, 1.8, 2.4, 0, 0, TAU);
  ctx.fill();
}

/** The heat shimmer's band over the iron (card units), strips this tall. */
const SHIM = { x0: 90, x1: 480, y0: 80, y1: 228, strip: 3 };
const shimAmp = (y: number): number => 1.8 * Math.sin(Math.PI * sat((y - SHIM.y0) / (SHIM.y1 - SHIM.y0)));
let shimCanvas: HTMLCanvasElement | null = null;
/** The air over the hot iron bending: the scene's band copied and laid back over itself in strips, each nudged
 *  sideways by waves rising through it (whole cycles a loop), faded in at the band's sides. */
function shimmer(ctx: Ctx, p: number, calm: boolean): void {
  const m = ctx.getTransform();
  const sx = Math.max(0, Math.round(m.a * SHIM.x0 + m.e));
  const sy = Math.max(0, Math.round(m.d * SHIM.y0 + m.f));
  const sw = Math.min(ctx.canvas.width - sx, Math.round(m.a * (SHIM.x1 - SHIM.x0)));
  const sh = Math.min(ctx.canvas.height - sy, Math.round(m.d * (SHIM.y1 - SHIM.y0)));
  if (sw < 2 || sh < 2) return;
  shimCanvas ??= document.createElement('canvas');
  if (shimCanvas.width !== sw || shimCanvas.height !== sh) {
    shimCanvas.width = sw;
    shimCanvas.height = sh;
  }
  const g = shimCanvas.getContext('2d')!;
  g.clearRect(0, 0, sw, sh);
  g.drawImage(ctx.canvas, sx, sy, sw, sh, 0, 0, sw, sh);
  const kx = sw / (SHIM.x1 - SHIM.x0);
  const ky = sh / (SHIM.y1 - SHIM.y0);
  const calmK = calm ? 0.4 : 1;
  const fe = 40;
  ctx.save();
  for (let y = SHIM.y0; y < SHIM.y1; y += SHIM.strip) {
    const A = shimAmp(y + SHIM.strip / 2) * calmK;
    if (A < 0.12) continue;
    const dx = A * (0.6 * Math.sin(TAU * 4 * p + y * 0.23) + 0.4 * Math.sin(TAU * 6 * p - y * 0.41 + 1.3));
    // (the middle at full strength, its sides faded in over `fe` in steps, so the band has no edge)
    const piece = (x0: number, x1: number, a: number) => {
      ctx.globalAlpha = a;
      ctx.drawImage(shimCanvas!, (x0 - SHIM.x0) * kx, (y - SHIM.y0) * ky, (x1 - x0) * kx, SHIM.strip * ky, x0 + dx, y, x1 - x0, SHIM.strip);
    };
    piece(SHIM.x0 + fe, SHIM.x1 - fe, 1);
    for (let j = 0; j < 4; j++) {
      const w = fe / 4;
      piece(SHIM.x0 + j * w, SHIM.x0 + (j + 1) * w, (j + 1) / 5);
      piece(SHIM.x1 - (j + 1) * w, SHIM.x1 - j * w, (j + 1) / 5);
    }
  }
  ctx.restore();
}

/** The rim's heat breathing: a faint ember glow along the iron's lip, a slow wave running round it. */
function rimGlow(ctx: Ctx, p: number, k: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineWidth = 2.2;
  const N = 28;
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * TAU;
    const a1 = ((i + 1) / N) * TAU;
    const b = 0.5 + 0.5 * Math.sin(TAU * (2 * p) + a0 * 2);
    const [x0, y0] = CAM.proj([IRON.x + Math.cos(a0) * (IRON.a - 0.035), IRON.y + Math.sin(a0) * (IRON.b - 0.035), IRON.top + 0.02]);
    const [x1, y1] = CAM.proj([IRON.x + Math.cos(a1) * (IRON.a - 0.035), IRON.y + Math.sin(a1) * (IRON.b - 0.035), IRON.top + 0.02]);
    ctx.strokeStyle = rgba('#ff6a24', (0.1 + 0.22 * b) * k);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the jug (the beat) ———

/** The jug as painted (pouring): its spout's tip over the splash, tipped this far. */
const SPOUT: [number, number] = [SPLASH[0] - 4, SPLASH[1] - 112];
const TIP = -0.95;
const JUG_BOX = { x: SPOUT[0] - 16, y: Math.max(0, SPOUT[1] - 120), w: Math.min(176, W - SPOUT[0] + 16), h: Math.min(SPOUT[1], 120) + 24 };

/** A small steel sauce jug, upright in its own frame (spout tip at 0, 0, its body down and to the right), tipped by
 *  `ang` and moved to (x, y); a hand's edge (two fingertips and a thumb) round its handle. */
function jug(ctx: Ctx, x: number, y: number, ang: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = INK;
  // the handle: a loop off its back
  ctx.beginPath();
  ctx.moveTo(48, 12);
  ctx.bezierCurveTo(72, 10, 74, 46, 52, 52);
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.strokeStyle = '#8a9098';
  ctx.lineWidth = 5.4;
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.5);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(52, 13);
  ctx.bezierCurveTo(68, 13, 70, 40, 56, 48);
  ctx.stroke();
  // the body: a steel pitcher, narrow at its mouth, wide at its foot
  const body = new Path2D();
  body.moveTo(0, 0);
  body.lineTo(12, 6);
  body.lineTo(46, 6);
  body.bezierCurveTo(48, 24, 54, 44, 56, 66);
  body.quadraticCurveTo(32, 72, 6, 66);
  body.bezierCurveTo(8, 44, 12, 28, 12, 14);
  body.closePath();
  const g = ctx.createLinearGradient(4, 0, 58, 0);
  // polished steel: it mirrors the dim room (dark bands), the lamp (a warm white streak) and the plate's heat
  g.addColorStop(0, '#1e1618');
  g.addColorStop(0.14, '#6a5450');
  g.addColorStop(0.25, '#e8caa8');
  g.addColorStop(0.33, '#8a7066');
  g.addColorStop(0.6, '#2a2024');
  g.addColorStop(0.84, '#4a3a3a');
  g.addColorStop(1, '#a8704a');
  ctx.fillStyle = g;
  ctx.fill(body);
  ctx.save();
  ctx.clip(body);
  // the sizzle's orange glow coming up on its foot
  const gb = ctx.createLinearGradient(0, 30, 0, 70);
  gb.addColorStop(0, rgba('#ff8a40', 0));
  gb.addColorStop(1, rgba('#ff8a40', 0.4));
  ctx.fillStyle = gb;
  ctx.fillRect(0, 0, 64, 72);
  ctx.restore();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = INK;
  ctx.stroke(body);
  // its mouth: the sauce at the lip, running out over the spout
  ctx.beginPath();
  ctx.ellipse(29, 6, 17, 3.2, 0, 0, TAU);
  ctx.fillStyle = '#9a1c10';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#c8301a';
  ctx.beginPath();
  ctx.moveTo(1, 1);
  ctx.quadraticCurveTo(10, 2, 16, 5);
  ctx.lineTo(10, 6.5);
  ctx.quadraticCurveTo(4, 5, 1, 1);
  ctx.fill();
  // the hand's edge: three fingers curled round the handle from outside, the thumb on its top, the back of the hand
  // running off the card (no arm, no person)
  const skin = (y0: number, y1: number) => {
    const fg = ctx.createLinearGradient(0, y0, 0, y1);
    fg.addColorStop(0, '#c8906a');
    fg.addColorStop(0.5, '#9a6248');
    fg.addColorStop(1, '#5a3428');
    return fg;
  };
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  // the back of the hand
  const back = new Path2D();
  back.moveTo(84, 4);
  back.bezierCurveTo(110, -4, 160, -6, 200, -4);
  back.lineTo(200, 58);
  back.bezierCurveTo(160, 60, 110, 58, 86, 52);
  back.bezierCurveTo(78, 40, 78, 16, 84, 4);
  ctx.fillStyle = skin(-4, 58);
  ctx.fill(back);
  ctx.stroke(back);
  // the lamp's warm rim along its top edge
  ctx.strokeStyle = rgba('#ffc890', 0.7);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(88, 6);
  ctx.bezierCurveTo(112, -1, 160, -3, 200, -1);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  // the fingers, each a curled capsule over the handle, its tip tucked in the loop
  for (const [y, w, tip] of [
    [17, 5.6, 58],
    [29, 5.8, 57],
    [41, 5.4, 59],
  ] as const) {
    const f = new Path2D();
    f.moveTo(92, y - w);
    f.lineTo(tip + w, y - w);
    f.arc(tip + w, y, w, -Math.PI / 2, Math.PI / 2, true);
    f.lineTo(92, y + w);
    ctx.fillStyle = skin(y - w, y + w);
    ctx.fill(f);
    ctx.stroke(f);
    // the knuckle's crease
    ctx.beginPath();
    ctx.moveTo(74, y - w * 0.7);
    ctx.quadraticCurveTo(72, y, 74, y + w * 0.7);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.lineWidth = 2;
  }
  // the thumb, along the handle's top
  const th = new Path2D();
  th.moveTo(110, -6);
  th.bezierCurveTo(90, -9, 66, -4, 58, 2);
  th.arc(58, 7, 5.2, -Math.PI / 2, Math.PI / 2, true);
  th.bezierCurveTo(70, 13, 92, 10, 112, 8);
  ctx.fillStyle = skin(-8, 13);
  ctx.fill(th);
  ctx.stroke(th);
  ctx.beginPath();
  ctx.ellipse(59.5, 5.4, 3.4, 2.6, -0.1, 0, TAU);
  ctx.fillStyle = '#d8b09a';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

// ——— the scene ———

export const SIZZLE_CARD: CardSceneSpec = {
  id: 'sizzle',
  frame: 'window',
  motion: 'idle',
  focus: { x: PLATE_C[0], y: PLATE_C[1] - 18, r: 118 },
  budget: RARE_BUDGET,
  layers: [
    {
      id: 'world',
      draw: (ctx) => {
        pixels(ctx, { x: 0, y: 0, w: W, h: H }, backPx);
        // the table's back edge against the room
        ctx.fillStyle = rgba(INK, 0.4);
        ctx.fillRect(0, BACK_Y - 1, W, 2);
        L.surround(ctx, 0.35);
        traceSolid(ctx, BOX, 2, sample, (a, b) => (a === 0 || b === 0 ? 2.6 : a + b === 7 && Math.min(a, b) === 3 ? 0 : 1.4), hex(INK), 60);
      },
    },
    // the steam and the candle's flame as the still holds them (live they move: the ambient)
    { id: 'still', motion: 'sprite', stillOnly: true, box: { x: 0, y: 0, w: W, h: 250 }, draw: (ctx) => liveLayer(ctx, STILL_P, -1, ambientParts(false)) },
    { id: 'jug', motion: 'sprite', liveOnly: true, box: JUG_BOX, draw: (ctx) => jug(ctx, SPOUT[0], SPOUT[1], TIP) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.12, cool: 0.26, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.32, 0.5),
};

/** The phase the still shows. */
const STILL_P = 0.17;

interface AmbientParts {
  puffs: Puff[];
  wisps: Wisp[];
  beads: Bead[];
  bubbles: Bubble[];
}
function ambientParts(calm: boolean): AmbientParts {
  return { puffs: steamPuffs(calm ? 14 : 40), wisps: wisps(calm ? 3 : 7), beads: beads(calm ? 8 : 24), bubbles: bubbles(calm ? 10 : 30) };
}

/** Everything that moves all loop, at phase p (u the beat's progress or -1: the sizzle swells after the pour). */
function liveLayer(ctx: Ctx, p: number, u: number, a: AmbientParts): void {
  const swell = u < 0 ? 0 : bump(sat((u - 0.36) / 0.64), 0.25);
  rimGlow(ctx, p, 1 + swell * 1.5);
  drawBubbles(ctx, a.bubbles, p);
  drawBeads(ctx, a.beads, p);
  drawPuffs(ctx, a.puffs, p, 1 + swell * 0.8);
  drawWisps(ctx, a.wisps, p, 1 + swell);
  flame(ctx, p, 1);
}

/** The beat's burst where the sauce hits: a flare on the iron, steam billowing up and spreading, spatter flying. */
interface Burst {
  ang: number;
  sp: number;
  r: number;
  up: number;
}
const BURST: Burst[] = Array.from({ length: 16 }, (_, i) => ({ ang: -Math.PI / 2 + (h01(i, 81) - 0.5) * 2.4, sp: 0.5 + h01(i, 82) * 0.8, r: 14 + h01(i, 83) * 16, up: 0.6 + h01(i, 84) * 0.8 }));
const SPATTER: (Burst & { at: number })[] = Array.from({ length: 34 }, (_, i) => ({ ang: -Math.PI / 2 + (h01(i, 91) - 0.5) * 2.9, sp: 0.5 + h01(i, 92) * 1.0, r: 1.1 + h01(i, 93) * 1.6, up: 0.6 + h01(i, 94) * 0.7, at: (i % 3) * 0.09 + h01(i, 95) * 0.05 }));

/** The sauce's stream from the spout to the iron (v: 0…1 through the pour). */
function stream(ctx: Ctx, sx: number, sy: number, v: number): void {
  // its head falls from the spout to the iron, its tail leaves the spout at the end
  const head = sat(v / 0.2);
  const tail = sat((v - 0.75) / 0.25);
  if (head <= tail) return;
  const x0 = sx;
  const y0 = sy;
  const x1 = SPLASH[0];
  const y1 = SPLASH[1] - 2;
  const at = (t: number): [number, number] => [x0 + (x1 - x0) * t + Math.sin(t * 9 + v * 20) * 0.8 * t, y0 + (y1 - y0) * t * t * 0.4 + (y1 - y0) * t * 0.6];
  const N = 16;
  const pts: [number, number][] = [];
  for (let i = 0; i <= N; i++) pts.push(at(tail ** 2 + (head - tail ** 2) * (i / N)));
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const path = () => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  };
  path();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7.6;
  ctx.stroke();
  ctx.strokeStyle = '#b8261a';
  ctx.lineWidth = 5.2;
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffb090', 0.8);
  ctx.lineWidth = 1.3;
  ctx.translate(-1.4, 0);
  ctx.stroke();
  ctx.restore();
}

registerCardScene(
  SIZZLE_CARD,
  rareLive({
    loop: 6,
    at: 2.6,
    dur: 2.4,
    sprites: { jug: 0 },
    setup(k: CardLive) {
      const j = k.sprite('jug');
      j.pivot = [SPOUT[0], SPOUT[1]];
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          // in from above the card (tipped back, upright), tips to pour, holds, tips back and leaves
          const inn = smooth(0, 0.22, u);
          const out = smooth(0.62, 0.86, u);
          const there = inn * (1 - out);
          j.alpha = u < 0.95 ? 1 : 0;
          // (along the hand's own line, up and out to the right, so the hand stays off the card but for its edge)
          j.x = (1 - there) * 170;
          j.y = -(1 - there) * 190;
          j.rotation = 0.45 * (1 - smooth(0.18, 0.32, u) + smooth(0.52, 0.64, u));
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          // the stream while the jug is tipped
          const pv = (u - 0.3) / 0.28;
          if (pv > 0 && pv < 1) stream(ctx, SPOUT[0] + j.x, SPOUT[1] + j.y, pv);
          // the hit: a flare on the iron, steam bursting up and rolling over, spatter flying
          const v = (u - 0.36) / 0.64;
          if (v <= 0 || v >= 1) return;
          const fl = bump(v, 0.1) * rise(v, 0.06);
          glowFast(ctx, SPLASH[0], SPLASH[1], 90 * fl + 10, '#ff8a3a', 0.6 * fl);
          glowFast(ctx, SPLASH[0], SPLASH[1], 26, '#fff0c8', 0.8 * fl);
          // the flare running round the iron and lighting the pizza's near edge
          glowFast(ctx, PLATE_C[0] + 40, PLATE_C[1], 200, '#ff7a30', 0.22 * fl);
          const img = puff();
          ctx.save();
          for (const b of BURST) {
            const s = Math.sqrt(v) * b.sp;
            const x = SPLASH[0] + Math.cos(b.ang) * s * 90 - v * 30;
            const y = SPLASH[1] - 6 + Math.sin(b.ang) * s * 60 - v * b.up * 90;
            const r = b.r * (0.5 + v * 2.2);
            ctx.globalAlpha = 0.32 * rise(v, 0.05) * (1 - v) ** 1.4;
            ctx.drawImage(img, x - r, y - r * 0.85, r * 2, r * 1.7);
          }
          ctx.restore();
          // spatter: a fan of sauce and oil beads flung up and out, in a few crackling waves
          for (const b of SPATTER) {
            const f = (v - b.at) / 0.34;
            if (f <= 0 || f >= 1) continue;
            const x = SPLASH[0] + Math.cos(b.ang) * f * 90 * b.sp;
            const y = SPLASH[1] - 4 + Math.sin(b.ang) * f * 80 * b.sp + f * f * 70 * b.up;
            const a = rise(f, 0.12) * (1 - f) ** 0.7;
            const sauce = b.r > 2.1;
            glowFast(ctx, x, y, 4 + b.r * 3, sauce ? '#ff5a2a' : '#ffb050', 0.45 * a);
            ctx.fillStyle = rgba(sauce ? '#d83a1e' : '#ffe6b0', a);
            ctx.beginPath();
            ctx.arc(x, y, b.r, 0, TAU);
            ctx.fill();
            ctx.fillStyle = rgba('#ffffff', 0.7 * a);
            ctx.beginPath();
            ctx.arc(x - b.r * 0.3, y - b.r * 0.3, b.r * 0.35, 0, TAU);
            ctx.fill();
          }
        },
      };
    },
    ambient(k) {
      const parts = ambientParts(k.calm);
      return {
        draw(ctx, p, u) {
          shimmer(ctx, p, k.calm);
          liveLayer(ctx, p, u, parts);
        },
      };
    },
  }),
);

