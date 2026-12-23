// Meat Cleaver's card (Rare: a still, one beat and an ambient that never stops; MC5, the last of the salami, 2026-12-23,
// to Tron's note on MC4, the giant's toe: "if its a meat cleaver why is it cutting a nail/claw"). The card's smacks
// finish off feet under a share of their health, so: a butcher's back counter after closing, and on its end-grain block
// a salami that has been sliced away to its last stub, its slices fanned out along the block in a row; a meat cleaver
// has thunked down through what's left of it and stands bitten into the wood. The slices are what's been taken, the
// stub the little that was left, and the cleaver takes that in one blow. No foot (the feet budget).
//
// Lit by one enamel pendant lamp over the block (keyLight, warm), its cone a crisp pool on the block and a curve of light
// across the lower tiles; the white tiled wall and its green dado fall away into a bottle-green dark. Cured salamis hang
// from a steel rail along the wall, off to the sides.
//
// Far to near: the wall, the rail, the lamp, the block, the knot end behind the blade (still); the hanging salamis (four
// sprites that sway); the cleaver (a sprite); the block over its buried edge (still, a strip); the slices (a sprite that
// hops); the stub (a sprite that jolts). Live: the ambient (the salamis' sway in the draught, fat dripping off their tips
// onto the back of the block, sawdust in the lamp's cone, a moth looping round the lamp) and the beat's thunk (top).
//
// The beat: the cleaver is worked loose, lifts high, hangs, and thunks back down into its cut; the block jumps (the
// slices hop, the stub jolts), the salamis on the rail swing, a puff of sawdust, the blade quivers in the wood and
// settles. All of it eases back to the still by the beat's end, under the ambient that runs the whole loop.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowFast } from '../../art/scene/kit';
import { type RGB, fbm, hash, homography, pixels, put, sat, smooth, vnoise } from '../../art/scene/pixels';
import { RARE_BUDGET, ambientMotes, flash, rareLive } from '../../art/scene/rare';
import { type Ctx, mix } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;

/** The lamp: its bulb (the one light), its shade's rim half-width and the rim's height. */
const LAMP = { x: 205, y: 18, rim: 22, hw: 40 };

const L = keyLight({ x: LAMP.x, y: LAMP.y + 6, col: '#ffb45a', reach: 300, dark: '#05120e', fill: '#2a3a3a', hot: '#fff3d4', rimCol: '#ffd9a0' });

// ——— the surround, per pixel ———

const rgb01 = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const SUR_A = 0.85;
/** keyLight's surround's stops (its multiply gradient), so every piece (the still's world, the sprites baked alone,
 *  the strip over the buried edge) falls away into the dark the same way. */
const SUR: [number, RGB][] = [
  [0, [1, 1, 1]],
  [0.28, rgb01(mix('#ffffff', mix(L.col, '#ffffff', 0.5), SUR_A))],
  [0.55, rgb01(mix('#ffffff', L.fill, SUR_A * 0.9))],
  [1, rgb01(mix('#ffffff', L.dark, SUR_A))],
];
function sur(x: number, y: number): RGB {
  const t = Math.hypot(x - L.x, y - L.y) / (L.reach * 1.9);
  for (let i = 1; i < SUR.length; i++) {
    if (t <= SUR[i][0] || i === SUR.length - 1) {
      const [t0, a] = SUR[i - 1];
      const [t1, b] = SUR[i];
      const k = sat((t - t0) / (t1 - t0));
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    }
  }
  return SUR[SUR.length - 1][1];
}
/** Write a colour (0…255) through the surround. */
function putS(o: Float32Array, x: number, y: number, c: RGB, a = 1): void {
  const s = sur(x, y);
  put(o, [c[0] * s[0], c[1] * s[1], c[2] * s[2]], a);
}

// ——— the block: end-grain maple in perspective ———

/** The block's top: its four corners on the card (front left, front right, back right, back left) and its front face's
 *  foot. The block's own frame: X 0…1 across, Z 0…1 from its front edge to its back; it is DEPTH deep (X units). */
const BACK_Y = 136;
const TOP = { fl: [-70, 266] as const, fr: [630, 266] as const, br: [596, BACK_Y] as const, bl: [-36, BACK_Y] as const };
const DEPTH = 0.44;
const BLK = homography(
  [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ],
  [TOP.fl as unknown as [number, number], TOP.fr as unknown as [number, number], TOP.br as unknown as [number, number], TOP.bl as unknown as [number, number]],
);
/** The lamp over the block in its frame (X, Z) and its height (X units); its cone's half-angle (tan). */
const LB = { X: 0.395, Z: 0.22, h: 0.5, cone: 0.7 };

/** The lamp's light on the block at (X, Z): the cone's pool, crisp at its edge, and the spill outside it. */
function blockLight(X: number, Z: number): number {
  const rho = Math.hypot(X - LB.X, (Z - LB.Z) * DEPTH);
  const e = (LB.h * LB.h) / (rho * rho + LB.h * LB.h);
  const irr = e * Math.sqrt(e);
  const rc = LB.cone * LB.h;
  const cone = smooth(rc + 0.012, rc - 0.012, rho);
  return irr * (0.2 + 0.95 * cone);
}

/** Things on the block that throw a shadow on it: soft ellipses (card units: x, y, rx, ry, depth of the dark). */
const SHADOWS: [number, number, number, number, number][] = [];

/** The cleaver's cut in the block: the groove along its line (its ends, card units), set once the cleaver is placed. */
let GROOVE: [[number, number], [number, number]] = [
  [0, 0],
  [0, 0],
];

/** Knife scores on the block: short straight cuts every way, darker, in the block's frame. */
const SCORES = Array.from({ length: 140 }, (_, i) => {
  const X = 0.05 + hash(i, 11) * 0.9;
  const Z = 0.05 + hash(i, 12) * 0.9;
  const a = hash(i, 13) * Math.PI;
  const len = 0.02 + hash(i, 14) * 0.07;
  return { X, Z: Z * DEPTH, dx: Math.cos(a) * len, dz: Math.sin(a) * len, w: 0.001 + hash(i, 15) * 0.0012, k: 0.15 + hash(i, 16) * 0.35 };
});

/** Distance from a point to a segment. */
function segD(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const t = sat(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy || 1));
  return Math.hypot(px - ax - vx * t, py - ay - vy * t);
}

/** The block's top at card point (x, y): end grain in square tiles, each its own tone and rings; scored; a worn dip in
 *  the middle; the lamp's pool; the sheen of the oiled wood. Returns false off the top. */
function blockTopPx(x: number, y: number, o: Float32Array): boolean {
  const [X, Z] = BLK.inv(x, y);
  if (Z < 0 || Z > 1.02 || X < -0.02 || X > 1.02) return false;
  const z = Z * DEPTH;
  // the tiles: 0.055 square
  const T = 0.055;
  const ti = Math.floor(X / T);
  const tj = Math.floor(z / T);
  const fx = X / T - ti;
  const fz = z / T - tj;
  const tone = 0.82 + 0.32 * hash(ti, tj) - 0.1 * (hash(ti + 3, tj) > 0.7 ? 1 : 0);
  // end-grain rings round a centre off the tile, a little wavy
  const cx = (hash(ti, tj + 50) - 0.5) * 3 - 1;
  const cz = (hash(ti + 50, tj) - 0.5) * 3 - 1;
  const rr = Math.hypot(fx - cx, fz - cz) * 9 + fbm(X * 90, z * 90, 2) * 1.2;
  const ring = Math.abs(((rr % 1) + 1) % 1 - 0.5) * 2;
  const late = smooth(0.55, 0.95, ring) * 0.22;
  // pores, a fine speckle
  const pore = hash(Math.floor(X * 900), Math.floor(z * 900)) > 0.86 ? 0.12 : 0;
  // the glue lines between the tiles
  const gl = Math.min(fx, 1 - fx, fz, 1 - fz) * T;
  const glue = smooth(0.0016, 0.0005, gl) * 0.45;
  // the worn dip: darker with old oil and meat juice, round the middle
  const dip = Math.exp(-(((X - 0.5) / 0.26) ** 2) - (((Z - 0.5) / 0.5) ** 2)) * 0.22;
  // knife scores
  let score = 0;
  for (const s of SCORES) {
    if (Math.abs(X - s.X) > 0.08 || Math.abs(z - s.Z) > 0.08) continue;
    const d = segD(X, z, s.X, s.Z, s.X + s.dx, s.Z + s.dz);
    if (d < s.w * 2) score = Math.max(score, s.k * smooth(s.w * 2, s.w * 0.4, d));
  }
  let li = blockLight(X, Z);
  // shadows thrown on the top
  let sh = 0;
  for (const [sx, sy, rx, ry, a] of SHADOWS) {
    const d = ((x - sx) / rx) ** 2 + ((y - sy) / ry) ** 2;
    if (d < 1) sh = Math.max(sh, a * (1 - d) ** 1.4);
  }
  // the cleaver's groove: a dark slot, its lip lit along the lamp's side
  const gd = segD(x, y, GROOVE[0][0], GROOVE[0][1], GROOVE[1][0], GROOVE[1][1]);
  const slot = smooth(1.4, 0.3, gd);
  const lip = smooth(2.6, 1.4, gd) * (1 - slot) * 0.35;
  li *= 1 - sh;
  const alb = tone * (1 - late - pore) * (1 - glue) * (1 - dip) * (1 - score * 0.6);
  // maple: honey in the light, a cool brown in the spill
  const lit: RGB = [236, 178, 112];
  const shade: RGB = [52, 40, 36];
  const k = sat(li * 1.15);
  let r = (shade[0] + (lit[0] - shade[0]) * k) * alb;
  let g = (shade[1] + (lit[1] - shade[1]) * k) * alb;
  let b = (shade[2] + (lit[2] - shade[2]) * k) * alb;
  // the sheen of the oiled wood, the lamp seen in it near the front
  const sheen = Math.exp(-(((x - 214) / 62) ** 2) - (((y - 252) / 14) ** 2)) * 70 * (1 - sh) * (0.7 + 0.3 * vnoise(X * 60, z * 200));
  r += sheen + lip * 120;
  g += sheen * 0.85 + lip * 90;
  b += sheen * 0.6 + lip * 60;
  r *= 1 - slot * 0.92;
  g *= 1 - slot * 0.94;
  b *= 1 - slot * 0.9;
  // the near edge's round-over catches the lamp
  const edge = smooth(259, 264.5, y) * (1 - smooth(265, 266.5, y));
  r += edge * 90 * k;
  g += edge * 64 * k;
  b += edge * 36 * k;
  putS(o, x, y, [r, g, b]);
  return true;
}

/** The block's front face: laminated edge-grain strips, the lamp only grazing it, darker to its foot. */
function blockFrontPx(x: number, y: number, o: Float32Array): void {
  const si = Math.floor((x + 6) / 26);
  const tone = 0.75 + 0.35 * hash(si, 7);
  const grain = fbm(x * 0.04, y * 0.9 + si * 3, 3);
  const v = tone * (0.85 + 0.3 * grain);
  const seam = smooth(1.2, 0.2, Math.abs(((x + 6) % 26) - 13) > 12.2 ? 0 : 3) * 0.4;
  const [X] = BLK.inv(x, 266);
  const li = blockLight(X, 0) * 0.45 * (1 - smooth(266, 300, y) * 0.6);
  const r = (40 + 150 * li) * v * (1 - seam);
  const g = (30 + 105 * li) * v * (1 - seam);
  const b = (28 + 62 * li) * v * (1 - seam);
  putS(o, x, y, [r, g, b]);
}

// ——— the wall: white glazed tiles, a green dado, the steel rail ———

/** The wall's plane sits WD behind the lamp (card units): the lamp's cone meets it in a curve across the lower tiles. */
const WD = 60;
const TAN_CONE = 0.86;

function wallLight(x: number, y: number): number {
  const dx = x - LAMP.x;
  const dy = y - LAMP.y;
  const d = Math.hypot(dx, dy, WD);
  const fall = 1 / (1 + (d / 150) ** 2);
  const a = Math.hypot(dx, WD);
  const inCone = dy > 0 ? smooth(a - 5, a + 5, TAN_CONE * dy) : 0;
  // (the shade throws its light down only: above its rim the wall has only what comes back off the room)
  const spill = 0.13 + 0.2 * smooth(LAMP.rim - 6, LAMP.rim + 30, y);
  return fall * (spill + 1.3 * inCone);
}

const RAIL_Y = 28;
const DADO_Y = 98;

function wallPx(x: number, y: number, o: Float32Array): void {
  const li = wallLight(x, y);
  let r: number;
  let g: number;
  let b: number;
  if (y < DADO_Y) {
    // white subway tiles, running bond, 30 × 15
    const row = Math.floor(y / 15);
    const off = row % 2 ? 15 : 0;
    const col = Math.floor((x + off) / 30);
    const fx = (x + off) / 30 - col;
    const fy = y / 15 - row;
    const ex = Math.min(fx, 1 - fx) * 30;
    const ey = Math.min(fy, 1 - fy) * 15;
    const grout = smooth(1.3, 0.5, Math.min(ex, ey));
    // the glaze's bevel: the top edge of a tile catches the lamp, the bottom falls dark
    const bev = smooth(3, 0.8, fy * 15) * 0.25 - smooth(3, 0.8, (1 - fy) * 15) * 0.2 + (fx < 0.5 ? -1 : 1) * smooth(3, 0.8, ex) * 0.08 * Math.sign(LAMP.x - x);
    const t = 0.92 + 0.12 * hash(col, row) + 0.05 * (fbm(x * 0.1, y * 0.1, 2) - 0.5);
    const base = (0.12 + 0.88 * li) * t * (1 + bev);
    r = 238 * base;
    g = 228 * base;
    b = 206 * base;
    // each tile's glaze shows the lamp: a small window, a little off where the tile leans
    const hx = LAMP.x + (hash(col, row + 9) - 0.5) * 50 + (x - LAMP.x) * 0.18;
    const hy = LAMP.y + 30 + (hash(col + 9, row) - 0.5) * 30 + (y - LAMP.y) * 0.25;
    const spec = Math.exp(-(((x - hx) / 9) ** 2) - (((y - hy) / 4) ** 2)) * smooth(260, 40, Math.abs(x - LAMP.x) * 1.4 + Math.abs(y - LAMP.y)) * 120;
    r = r * (1 - grout * 0.55) + spec;
    g = g * (1 - grout * 0.58) + spec * 0.92;
    b = b * (1 - grout * 0.62) + spec * 0.75;
    // old grime in the grout and down the wall
    const grime = fbm(x * 0.03, y * 0.05, 3) * 0.18 * smooth(0, 110, y);
    r *= 1 - grime;
    g *= 1 - grime;
    b *= 1 - grime * 1.2;
  } else {
    // the dado: a bullnose capping tile, then bottle-green glazed tiles down to the block
    const cap = y < DADO_Y + 6;
    let base: number;
    let col: RGB;
    let spec = 0;
    if (cap) {
      const w = (y - DADO_Y) / 6;
      const n = 1 - 2 * w;
      base = (0.3 + 0.9 * li) * (0.7 + 0.6 * sat(n + 0.4));
      col = [44, 118, 84];
      spec = Math.exp(-(((w - 0.28) / 0.12) ** 2)) * 150 * li * smooth(220, 20, Math.abs(x - LAMP.x));
      const joint = smooth(1, 0.3, Math.abs(((x + 4) % 60) - 30) - 29);
      base *= 1 - joint * 0.4;
    } else {
      const yy = y - DADO_Y - 6;
      const row = Math.floor(yy / 14);
      const off = row % 2 ? 15 : 0;
      const c = Math.floor((x + off) / 30);
      const fx = (x + off) / 30 - c;
      const fy = yy / 14 - row;
      const grout = smooth(1.2, 0.4, Math.min(Math.min(fx, 1 - fx) * 30, Math.min(fy, 1 - fy) * 14));
      const bev = smooth(3, 0.8, fy * 14) * 0.3 - smooth(3, 0.8, (1 - fy) * 14) * 0.25;
      base = (0.22 + 0.95 * li) * (0.85 + 0.25 * hash(c, row + 40)) * (1 + bev) * (1 - grout * 0.5);
      col = [34, 104, 72];
      const hx = LAMP.x + (hash(c, row + 19) - 0.5) * 40 + (x - LAMP.x) * 0.1;
      spec = Math.exp(-(((x - hx) / 7) ** 2) - (((fy - 0.3) / 0.13) ** 2)) * 140 * li * smooth(200, 30, Math.abs(x - LAMP.x));
    }
    r = col[0] * base * 1.25 + spec;
    g = col[1] * base * 1.25 + spec * 0.95;
    b = col[2] * base * 1.25 + spec * 0.8;
    // the block's shadow under its back edge
    const ao = smooth(BACK_Y - 18, BACK_Y, y) * 0.55;
    r *= 1 - ao;
    g *= 1 - ao;
    b *= 1 - ao;
  }
  // the warm of the lamp on the tiles where it's strong; cool in the spill
  const warm = sat(li - 0.35);
  r *= 1 + warm * 0.12;
  b *= 1 - warm * 0.16;
  // the rail's shadow under it and its brackets
  const rsh = Math.exp(-(((y - RAIL_Y - 7) / 3.2) ** 2)) * 0.4;
  r *= 1 - rsh;
  g *= 1 - rsh;
  b *= 1 - rsh;
  putS(o, x, y, [r, g, b]);
}

/** The steel rail: a round bar along the wall on two brackets; S-hooks where the salamis hang and two spare. */
const HOOKS_SPARE = [168, 362];

function railPx(x: number, y: number, o: Float32Array): boolean {
  const lx = Math.sign(LAMP.x - x) * 0.35;
  // the bar
  const dv = (y - RAIL_Y) / 3;
  if (Math.abs(dv) <= 1) {
    const nz = Math.sqrt(1 - dv * dv);
    const diff = sat(nz * 0.6 - dv * 0.7);
    const spec = Math.exp(-(((dv + 0.45) / 0.18) ** 2)) * (0.4 + 0.8 * wallLight(x, y));
    const v = 30 + 120 * diff * wallLight(x, y + 20) + 200 * spec;
    putS(o, x, y, [v * 1.02, v, v * 0.98], sat((1 - Math.abs(dv)) * 3));
    return true;
  }
  // the brackets
  for (const bx of [140, 392]) {
    if (Math.abs(x - bx) < 3 && y > RAIL_Y && y < RAIL_Y + 12) {
      const v = 40 + 80 * sat(0.5 + ((x - bx) / 3) * lx * 2) * wallLight(x, y);
      putS(o, x, y, [v, v * 0.98, v * 0.96]);
      return true;
    }
  }
  // the spare hooks: an S of steel wire
  for (const hx of HOOKS_SPARE) {
    const d = sHook(x, y, hx);
    if (d < 1.2) {
      const v = 50 + 150 * wallLight(x, y) * sat(0.6 - d * 0.3);
      putS(o, x, y, [v, v * 0.97, v * 0.92], sat(1.2 - d));
      return true;
    }
  }
  return false;
}

/** An S-hook's distance from its wire (card units): hung on the rail at x, its lower curl at the hook's foot. */
function sHook(x: number, y: number, hx: number): number {
  const top = Math.abs(Math.hypot(x - hx - 2, y - RAIL_Y) - 3.4);
  const stem = x > hx - 3 && x < hx + 3 ? segD(x, y, hx - 1.4, RAIL_Y + 1, hx - 1.4, RAIL_Y + 9) : 9;
  const curl = y > RAIL_Y + 9 ? Math.abs(Math.hypot(x - hx + 1.6, y - RAIL_Y - 9) - 3) : 9;
  return Math.min(y < RAIL_Y + 1 ? top : 9, stem, curl);
}

// ——— the lamp ———

/** The pendant lamp: a green enamel shade, its white inside seen from below, the bulb, the cord. */
function lampPx(x: number, y: number, o: Float32Array): boolean {
  const { x: cx, rim, hw } = LAMP;
  const top = -6;
  // the cord
  if (y < top + 1 && Math.abs(x - cx) < 1.3) {
    put(o, [26, 22, 20], sat(1.3 - Math.abs(x - cx)));
    return true;
  }
  // the inside: the rim seen as an ellipse from below, the white enamel and the bulb in it
  const ry = 5.5;
  const er = ((x - cx) / hw) ** 2 + ((y - rim) / ry) ** 2;
  if (er < 1 && y > rim - 0.2) {
    const bulb = Math.exp(-(((x - cx) / 11) ** 2) - (((y - rim - 1) / 4.5) ** 2));
    const v = 210 + 45 * bulb;
    put(o, [v + 30, v + 10, v - 30 + 20 * bulb], sat((1 - er) * hw * 0.5));
    return true;
  }
  // the shade: a cone from the neck to the rim, glossy green enamel lit from inside its rim only, the room's dark on it
  const t = (y - top) / (rim - top);
  if (t >= 0 && t <= 1.02) {
    const half = 8 + (hw - 8) * t ** 0.8;
    const u = (x - cx) / half;
    if (Math.abs(u) <= 1) {
      const nz = Math.sqrt(Math.max(0, 1 - u * u));
      const v = 0.18 + 0.25 * nz;
      // a window highlight down its left, the rim's white lip
      const hl = Math.exp(-(((u + 0.45) / 0.1) ** 2)) * 0.9 * smooth(0.1, 0.4, t) * smooth(1, 0.8, t);
      const lip = smooth(0.9, 1, t) * 0.8;
      const r = 30 * v * 3 + 220 * hl + 200 * lip;
      const g = 96 * v * 3 + 230 * hl + 196 * lip;
      const b = 66 * v * 3 + 210 * hl + 180 * lip;
      put(o, [r, g, b], sat((1 - Math.abs(u)) * half * 0.7));
      return true;
    }
  }
  return false;
}

// ——— salami: the meat's face, the casing ———

const MEAT_DARK: RGB = [118, 22, 24];
const MEAT_LIT: RGB = [206, 58, 46];
const FAT: RGB = [246, 226, 214];

/** The salami's cut face at (u, v) (its own units, round: the face unsquashed), seed s: the red meat mottled, white fat
 *  in flecks of every size, a few black peppercorns. Returns the albedo (0…1 a channel) and whether it's fat. */
function meat(u: number, v: number, s: number): [RGB, number] {
  const C = 3.3;
  const i0 = Math.floor(u / C);
  const j0 = Math.floor(v / C);
  let fat = 0;
  let pep = 0;
  for (let j = j0 - 1; j <= j0 + 1; j++) {
    for (let i = i0 - 1; i <= i0 + 1; i++) {
      const h = hash(i + s * 31, j - s * 17);
      const px = (i + hash(i + 7 + s, j)) * C;
      const py = (j + hash(i, j + 7 + s)) * C;
      const d = Math.hypot(u - px, v - py);
      if (h > 0.5) {
        const r = 0.55 + 1.25 * ((h - 0.5) / 0.5) ** 1.5;
        fat = Math.max(fat, smooth(r + 0.35, r - 0.35, d * (1 + 0.25 * vnoise(u * 1.3 + s, v * 1.3))));
      } else if (h < 0.05) pep = Math.max(pep, smooth(0.75, 0.35, d));
    }
  }
  const m = 0.55 + 0.45 * fbm(u * 0.35 + s * 5, v * 0.35, 3);
  const red: RGB = [
    (MEAT_DARK[0] + (MEAT_LIT[0] - MEAT_DARK[0]) * m) / 255,
    (MEAT_DARK[1] + (MEAT_LIT[1] - MEAT_DARK[1]) * m) / 255,
    (MEAT_DARK[2] + (MEAT_LIT[2] - MEAT_DARK[2]) * m) / 255,
  ];
  let c: RGB = [red[0] + (FAT[0] / 255 - red[0]) * fat, red[1] + (FAT[1] / 255 - red[1]) * fat, red[2] + (FAT[2] / 255 - red[2]) * fat];
  if (pep > 0) c = [c[0] * (1 - pep) + 0.06 * pep, c[1] * (1 - pep) + 0.04 * pep, c[2] * (1 - pep) + 0.04 * pep];
  return [c, fat];
}

/** Salami casing: a deep red-brown with a white bloom of mould mottled over it, wrinkled. */
function casing(u: number, v: number, s: number): RGB {
  const bloom = smooth(0.42, 0.68, fbm(u * 0.16 + s * 3, v * 0.16, 4));
  const wr = 0.85 + 0.3 * vnoise(u * 0.25, v * 1.6 + s);
  const base: RGB = [0.42 * wr, 0.15 * wr, 0.12 * wr];
  const white: RGB = [0.86, 0.82, 0.74];
  return [base[0] + (white[0] - base[0]) * bloom * 0.85, base[1] + (white[1] - base[1]) * bloom * 0.85, base[2] + (white[2] - base[2]) * bloom * 0.85];
}

/** A lit colour from an albedo (0…1) under the lamp's light li (0…1+), with the cool fill in the shade. */
function shadeCol(alb: RGB, li: number, fill = 0.22): RGB {
  const k = Math.max(0, li);
  return [alb[0] * (fill * 140 + k * 290), alb[1] * (fill * 150 + k * 230), alb[2] * (fill * 160 + k * 170)];
}

// ——— the slices: fanned out along the block ———

/** The slices (card units): each one's middle, its radius across and its turn; the face seen from above (squashed to
 *  SQ), its thickness below. Left to right, each lying over the one before it. */
const SQ = 0.56;
const THICK = 2.8;
const SLICES = Array.from({ length: 7 }, (_, i) => ({
  x: 128 + i * 18 + (hash(i, 3) - 0.5) * 3,
  y: 245 - i * 2 + (hash(i, 4) - 0.5) * 2,
  r: 24 + (hash(i, 5) - 0.5) * 1.6,
  rot: -0.16 + (hash(i, 6) - 0.5) * 0.2 + i * 0.02,
  tilt: 0.08 + 0.05 * i,
  s: i + 3,
}));
const SLICES_BOX = { x: 98, y: 214, w: 174, h: 52 };

/** A point in a slice's own frame: (u across, v up its face, unsquashed). */
function inSlice(sl: (typeof SLICES)[number], x: number, y: number, dy = 0): [number, number] {
  const dx = x - sl.x;
  const ddy = y - sl.y - dy;
  const c = Math.cos(sl.rot);
  const s = Math.sin(sl.rot);
  return [dx * c + ddy * s, (-dx * s + ddy * c) / SQ];
}

function slicePx(x: number, y: number, o: Float32Array): void {
  for (let i = SLICES.length - 1; i >= 0; i--) {
    const sl = SLICES[i];
    const [u, v] = inSlice(sl, x, y);
    const rho = Math.hypot(u, v) / sl.r;
    const [, vb] = inSlice(sl, x, y, THICK);
    const rhoB = Math.hypot(u, vb) / sl.r;
    if (rho > 1.03 && (rhoB > 1.03 || v < 0)) continue;
    const [X, Z] = BLK.inv(x, y);
    let li = blockLight(X, Z) * (1.05 - sl.tilt * 0.6);
    // the slice over this one throws a soft shadow down its left (the lamp's to the left)
    const nx = SLICES[i + 1];
    if (nx) {
      const [nu, nv] = inSlice(nx, x + 4, y - 1.5);
      const nr = Math.hypot(nu, nv) / nx.r;
      li *= 1 - 0.45 * smooth(1.25, 0.95, nr);
    }
    let c: RGB;
    let a: number;
    if (rho <= 1.03) {
      a = sat((1.03 - rho) * sl.r * 1.4);
      const [alb, fat] = meat(u, v, sl.s);
      // the casing's rim round the face, a hair of white bloom outside it
      const rim = smooth(0.89, 0.93, rho);
      const bloomRim = smooth(0.965, 0.99, rho);
      const cas: RGB = [0.36, 0.12, 0.1];
      const al: RGB = [alb[0] + (cas[0] - alb[0]) * rim, alb[1] + (cas[1] - alb[1]) * rim, alb[2] + (cas[2] - alb[2]) * rim];
      const al2: RGB = [al[0] + (0.8 - al[0]) * bloomRim * 0.7, al[1] + (0.75 - al[1]) * bloomRim * 0.7, al[2] + (0.68 - al[2]) * bloomRim * 0.7];
      c = shadeCol(al2, li);
      // the face's gloss: the lamp seen in it, a soft sheen towards its far edge, and the fat glistening
      const sh = Math.exp(-(((u + 4) / 11) ** 2) - (((v + 6) / 8) ** 2)) * (0.35 + 0.65 * fat) * 70 * li;
      const glint = fat > 0.6 ? Math.max(0, vnoise(u * 2.2 + sl.s, v * 2.2) - 0.72) * 300 * li : 0;
      c = [c[0] + sh + glint, c[1] + sh * 0.85 + glint * 0.95, c[2] + sh * 0.7 + glint * 0.85];
      // a fine ink at the face's edge
      const ink = smooth(0.985, 1.025, rho) * 0.7;
      c = [c[0] * (1 - ink) + 30 * ink, c[1] * (1 - ink) + 10 * ink, c[2] * (1 - ink) + 10 * ink];
    } else {
      // the slice's edge below its face: casing, in shade
      a = sat((1.03 - rhoB) * sl.r * 1.4);
      const cas = casing(Math.atan2(vb, u) * sl.r, y * 2, sl.s);
      c = shadeCol(cas, li * 0.45);
      const ink = smooth(0.985, 1.025, rhoB) * 0.7;
      c = [c[0] * (1 - ink) + 30 * ink, c[1] * (1 - ink) + 10 * ink, c[2] * (1 - ink) + 10 * ink];
    }
    putS(o, x, y, c, a);
    return;
  }
}

// ——— the stub, and its knot end knocked off past the blade ———

/** The stub: its back (where the blade went through) and its cut face's middle (towards us, down and right), its
 *  radius, and how round its face looks along the axis (q). */
const STUB = { bx: 296, by: 208, fx: 319, fy: 229, r: 24, q: 0.7 };
const SA = (() => {
  const dx = STUB.fx - STUB.bx;
  const dy = STUB.fy - STUB.by;
  const l = Math.hypot(dx, dy);
  return { ax: dx / l, ay: dy / l, len: l };
})();
/** The knot end the cleaver took off, knocked out past the blade's heel and lying on the block: its fresh cut face
 *  (towards us and the blade), its gathered end (away right), its radius and its face's look along its axis. */
const KE = { fx: 393, fy: 228, bx: 409, by: 222, r: 19, q: 0.6 };
const KA = (() => {
  const dx = KE.fx - KE.bx;
  const dy = KE.fy - KE.by;
  const l = Math.hypot(dx, dy);
  return { ax: dx / l, ay: dy / l };
})();
const KNOT_BOX = { x: 370, y: 196, w: 60, h: 54 };
const STUB_BOX = { x: 264, y: 176, w: 84, h: 78 };

/** A point against a section of the salami centred at (cx, cy): across (−1…1 over its radius, + towards the lamp's
 *  side, up and left) and along (over its radius × q). */
function sect(x: number, y: number, cx: number, cy: number, r: number, A: { ax: number; ay: number } = SA, q = STUB.q): [number, number] {
  const dx = x - cx;
  const dy = y - cy;
  const pu = (dx * A.ay - dy * A.ax) / r;
  const pv = (dx * A.ax + dy * A.ay) / (r * q);
  return [pu, pv];
}

/** The body swept from a (t 0) to b (t 1): the frontmost section that holds the point: (across, t), or null. */
function inBody(x: number, y: number, ax: number, ay: number, bx: number, by: number, r: number, A: { ax: number; ay: number } = SA, q = STUB.q): [number, number] | null {
  for (let k = 24; k >= 0; k--) {
    const t = k / 24;
    const [pu, pv] = sect(x, y, ax + (bx - ax) * t, ay + (by - ay) * t, r, A, q);
    if (pu * pu + pv * pv <= 1) return [pu, t];
  }
  return null;
}

/** The stub's casing's light: round across the body, its upper side (+ across) towards the lamp. */
function casingLight(pu: number): number {
  const nz = Math.sqrt(Math.max(0, 1 - pu * pu));
  return sat(0.22 + 0.62 * nz + 0.35 * pu);
}

function inkEdge(c: RGB, e: number): RGB {
  return [c[0] * (1 - e) + 30 * e, c[1] * (1 - e) + 10 * e, c[2] * (1 - e) + 10 * e];
}

function stubPx(x: number, y: number, o: Float32Array): void {
  const { fx, fy, bx, by, r } = STUB;
  const [du, dv] = sect(x, y, fx, fy, r);
  const rho = Math.hypot(du, dv);
  const [X, Z] = BLK.inv(x, Math.min(y, 265));
  const li0 = blockLight(X, Z);
  if (rho <= 1.02) {
    // the face (the cut the last slice left), towards us and a little up
    const a = sat((1.02 - rho) * r * 1.2);
    const [alb, fat] = meat(du * r, dv * r, 2);
    const rim = smooth(0.9, 0.94, rho);
    const bloomRim = smooth(0.965, 0.99, rho);
    const al: RGB = [alb[0] + (0.36 - alb[0]) * rim, alb[1] + (0.12 - alb[1]) * rim, alb[2] + (0.1 - alb[2]) * rim];
    const al2: RGB = [al[0] + (0.8 - al[0]) * bloomRim * 0.7, al[1] + (0.75 - al[1]) * bloomRim * 0.7, al[2] + (0.68 - al[2]) * bloomRim * 0.7];
    const li = li0 * (0.78 + 0.25 * sat(-dv * 0.5 + 0.5)) * (1 - 0.12 * sat(-du));
    let c = shadeCol(al2, li);
    const sh = Math.exp(-(((du - 0.3) / 0.38) ** 2) - (((dv + 0.4) / 0.32) ** 2)) * (0.4 + 0.6 * fat) * 80 * li;
    const glint = fat > 0.6 ? Math.max(0, vnoise(du * 40, dv * 40) - 0.72) * 300 * li : 0;
    c = [c[0] + sh + glint, c[1] + sh * 0.85 + glint * 0.95, c[2] + sh * 0.7 + glint * 0.85];
    putS(o, x, y, inkEdge(c, smooth(0.985, 1.02, rho) * 0.75), a);
    return;
  }
  const hit = inBody(x, y, bx, by, fx, fy, r);
  if (!hit) return;
  const [u, t] = hit;
  const li = li0 * casingLight(u) * 1.15;
  let c = shadeCol(casing(Math.asin(Math.max(-1, Math.min(1, u))) * r * 1.4, t * SA.len * 1.4, 5), li);
  // a twine tie round it, near its back
  if (Math.abs(t - 0.32) < 0.06) c = shadeCol([0.82, 0.74, 0.58], li * (0.85 + 0.3 * vnoise(u * 9, t * 40)));
  // the lamp's rim along its upper edge, and a little of the block's warm thrown back up its underside
  const rim = Math.exp(-(((u - 0.8) / 0.14) ** 2)) * 95 * li0;
  const bounce = smooth(-0.4, -0.9, u) * 26 * li0;
  c = [c[0] + rim + bounce, c[1] + rim * 0.82 + bounce * 0.7, c[2] + rim * 0.55 + bounce * 0.4];
  putS(o, x, y, inkEdge(c, smooth(0.9, 1, Math.abs(u)) * 0.7), sat((1 - Math.abs(u)) * r * 1.2));
}

/** The knot end: its fresh cut face towards us and the blade, its casing back to a gathered knob bound in twine, and
 *  the loop it hung by lying on the block beyond it. */
function knotPx(x: number, y: number, o: Float32Array): void {
  const { fx, fy, bx, by, r, q } = KE;
  const [X, Z] = BLK.inv(x, Math.min(265, y + 10));
  const li0 = blockLight(X, Z);
  const [du, dv] = sect(x, y, fx, fy, r, KA, q);
  const rho = Math.hypot(du, dv);
  if (rho <= 1.02) {
    const [alb, fat] = meat(du * r, dv * r, 9);
    const rim = smooth(0.9, 0.94, rho);
    const bloomRim = smooth(0.965, 0.99, rho);
    const al: RGB = [alb[0] + (0.36 - alb[0]) * rim, alb[1] + (0.12 - alb[1]) * rim, alb[2] + (0.1 - alb[2]) * rim];
    const al2: RGB = [al[0] + (0.8 - al[0]) * bloomRim * 0.7, al[1] + (0.75 - al[1]) * bloomRim * 0.7, al[2] + (0.68 - al[2]) * bloomRim * 0.7];
    // fresh: wetter than the stub's, the lamp's sheen across its upper half
    const li = li0 * (0.85 + 0.25 * sat(-du));
    let c = shadeCol(al2, li);
    const sh = Math.exp(-(((du + 0.35) / 0.4) ** 2) - ((dv / 0.5) ** 2)) * (0.45 + 0.55 * fat) * 90 * li;
    const glint = fat > 0.6 ? Math.max(0, vnoise(du * 40, dv * 40) - 0.7) * 320 * li : 0;
    c = [c[0] + sh + glint, c[1] + sh * 0.85 + glint * 0.95, c[2] + sh * 0.7 + glint * 0.85];
    putS(o, x, y, inkEdge(c, smooth(0.985, 1.02, rho) * 0.75), sat((1.02 - rho) * r * 1.2));
    return;
  }
  const hit = inBody(x, y, bx, by, fx, fy, r, KA, q);
  if (hit) {
    const [u, t] = hit;
    // the casing gathers into puckers towards the knot, the body narrowing
    const pr = Math.max(0.3, Math.sqrt(smooth(0, 0.75, t)));
    if (Math.abs(u) <= pr) {
      const uu = u / pr;
      const pucker = (1 - t) * 0.45 * Math.abs(Math.sin(uu * 7));
      const nz = Math.sqrt(Math.max(0, 1 - uu * uu));
      const li = li0 * sat(0.22 + 0.62 * nz - 0.5 * uu) * (1 - pucker);
      let c = shadeCol(casing(uu * 20, t * 18, 8), li * 1.1);
      const rim = Math.exp(-(((uu + 0.8) / 0.14) ** 2)) * 80 * li0;
      c = [c[0] + rim, c[1] + rim * 0.82, c[2] + rim * 0.55];
      putS(o, x, y, inkEdge(c, smooth(0.9, 1, Math.abs(uu)) * 0.7), sat((1 - Math.abs(uu)) * r * pr * 1.2));
      return;
    }
  }
  // the gathered knob, bound in twine
  const kx = bx - KA.ax * 3;
  const ky = by - KA.ay * 3;
  const kd = Math.hypot((x - kx) / 6, (y - ky) / 6.5);
  if (kd <= 1) {
    const c = shadeCol([0.8, 0.72, 0.56], li0 * (0.55 + 0.6 * vnoise(x * 1.5, y * 1.5)));
    putS(o, x, y, inkEdge(c, smooth(0.8, 1, kd) * 0.6), sat((1 - kd) * 6));
    return;
  }
  // the loop it hung by, lying on the block beyond the knob
  const ld = Math.abs(Math.hypot((x - kx - 9) / 1.5, (y - ky - 1) / 0.8) - 6);
  if (ld < 0.8 && x > kx + 3) putS(o, x, y, shadeCol([0.84, 0.76, 0.6], li0 * 1.1), sat(0.8 - ld) * 1.3);
}

// ——— the hanging salamis ———

/** The salamis on the rail: each one's x, its body's length and radius, and its kind (bloom, netted, plain). */
const CUTS = [
  { id: 'cut0', x: 54, len: 76, r: 12.5, kind: 0, s: 11 },
  { id: 'cut1', x: 102, len: 60, r: 16.5, kind: 1, s: 12 },
  { id: 'cut2', x: 434, len: 86, r: 13.5, kind: 0, s: 13 },
  { id: 'cut3', x: 494, len: 68, r: 11.5, kind: 2, s: 14 },
] as const;
/** Where the body starts below the rail (the hook and the twine above it). */
const CUT_TOP = RAIL_Y + 16;
const cutBox = (c: (typeof CUTS)[number]) => ({ x: c.x - c.r - 4, y: RAIL_Y - 5, w: c.r * 2 + 8, h: CUT_TOP - RAIL_Y + c.len + 8 });

function cutPx(c: (typeof CUTS)[number], x: number, y: number, o: Float32Array): void {
  // the S-hook on the rail and the twine down to the body
  const hd = sHook(x, y, c.x);
  if (hd < 1.2 && y < RAIL_Y + 12.5) {
    const v = 50 + 150 * wallLight(x, y) * sat(0.6 - hd * 0.3);
    putS(o, x, y, [v, v * 0.97, v * 0.92], sat(1.2 - hd));
    return;
  }
  if (y > RAIL_Y + 11 && y < CUT_TOP + 2) {
    // a loop of twine from the hook's curl to the tie
    const t = (y - RAIL_Y - 11) / (CUT_TOP + 2 - RAIL_Y - 11);
    const spread = 1.2 + t * 3.2;
    const d = Math.min(Math.abs(x - (c.x - 1.6 - spread)), Math.abs(x - (c.x - 1.6 + spread)));
    if (d < 0.8) {
      putS(o, x, y, shadeCol([0.8, 0.72, 0.56], wallLight(x, y) * 0.9), sat(0.8 - d) * 1.3);
      return;
    }
  }
  const t = (y - CUT_TOP) / c.len;
  if (t < 0 || t > 1) return;
  // the body: gathered at the tie, full, then rounded off at its foot
  const prof = Math.sqrt(smooth(0, 0.16, t)) * (t > 0.88 ? Math.sqrt(Math.max(0, 1 - ((t - 0.88) / 0.12) ** 2)) : 1) * (1 - 0.06 * Math.sin(t * 9 + c.s));
  const rr = c.r * Math.max(0.12, prof);
  const u = (x - c.x) / rr;
  if (Math.abs(u) > 1) return;
  const nz = Math.sqrt(1 - u * u);
  // the lamp's to one side: it lights the side facing it; the far side in the fill
  const side = Math.sign(LAMP.x - c.x);
  const li = Math.max(0.3, wallLight(c.x, y + 30)) * 1.5;
  const diff = sat(nz * 0.45 + u * side * 0.75);
  let alb = casing(Math.asin(u) * c.r * 1.6, y * 0.9, c.s);
  if (c.kind === 2) alb = [alb[0] * 0.7 + 0.12, alb[1] * 0.6, alb[2] * 0.6];
  // netted: a diamond lattice of twine over it
  if (c.kind === 1) {
    const a = Math.asin(u) * c.r;
    const n1 = Math.abs((((a + y) / 7) % 1 + 1) % 1 - 0.5);
    const n2 = Math.abs((((y - a) / 7) % 1 + 1) % 1 - 0.5);
    const net = smooth(0.12, 0.05, Math.min(n1, n2)) * 0.9;
    alb = [alb[0] + (0.82 - alb[0]) * net, alb[1] + (0.74 - alb[1]) * net, alb[2] + (0.58 - alb[2]) * net];
  } else {
    // twine ties round it every so often
    const tie = Math.abs(((t * c.len) % 19) - 9.5) < 0.9 && t > 0.15 && t < 0.9 ? 1 : 0;
    if (tie) alb = [0.8, 0.72, 0.56];
  }
  let col = shadeCol(alb, li * diff, 0.3);
  // a rim of the lamp on the edge towards it
  const rim = smooth(0.65, 0.95, u * side) * 110 * li;
  col = [col[0] + rim, col[1] + rim * 0.8, col[2] + rim * 0.55];
  const ink = smooth(0.86, 1, Math.abs(u)) * 0.6;
  col = [col[0] * (1 - ink) + 16 * ink, col[1] * (1 - ink) + 12 * ink, col[2] * (1 - ink) + 12 * ink];
  putS(o, x, y, col, sat((1 - Math.abs(u)) * rr * 1.5));
}

// ——— the cleaver ———

/** The cleaver at rest, bitten into the block: its edge's heel end (under the handle), the way along its edge from the
 *  heel to its toe (left, a hair down), the blade's length and depth, how deep its edge is in the wood. */
const CL = { x: 374, y: 240, ang: Math.PI - 0.05, len: 148, depth: 92, bite: 15 };
const EU: [number, number] = [Math.cos(CL.ang), Math.sin(CL.ang)];
/** Across the blade from its edge up to its spine. */
const EV: [number, number] = [-EU[1], EU[0]];
const HANDLE = { from: -8, to: -94, v: CL.depth - 21, r: 12.5 };
const HOLE = { u: CL.len - 24, v: CL.depth - 24, r: 8 };

const toCl = (x: number, y: number): [number, number] => {
  const dx = x - CL.x;
  const dy = y - CL.y;
  return [dx * EU[0] + dy * EU[1], dx * EV[0] + dy * EV[1]];
};
const fromCl = (u: number, v: number): [number, number] => [CL.x + u * EU[0] + v * EV[0], CL.y + u * EU[1] + v * EV[1]];

GROOVE = [fromCl(-4, CL.bite), fromCl(CL.len + 3, CL.bite)];

/** The blade's signed distance: a rounded box (its toe's spine corner swept round) less the hole. */
function sdBlade(u: number, v: number): number {
  const cu = CL.len / 2;
  const cv = CL.depth / 2;
  const pu = u - cu;
  const pv = v - cv;
  const r = pu > 0 ? (pv > 0 ? 24 : 5) : 2.5;
  const qu = Math.abs(pu) - (cu - r);
  const qv = Math.abs(pv) - (cv - r);
  const out = Math.hypot(Math.max(qu, 0), Math.max(qv, 0)) + Math.min(Math.max(qu, qv), 0) - r;
  const hole = HOLE.r - Math.hypot(u - HOLE.u, v - HOLE.v);
  return Math.max(out, hole);
}

function sdHandle(u: number, v: number): number {
  const t = Math.max(HANDLE.to, Math.min(HANDLE.from, u));
  const r = HANDLE.r + smooth(HANDLE.to + 30, HANDLE.to, u) * 1.6;
  return Math.hypot(u - t, v - HANDLE.v) - r;
}

function sdBolster(u: number, v: number): number {
  const qu = Math.abs(u + 8) - 8;
  const qv = Math.abs(v - HANDLE.v) - 14;
  return Math.hypot(Math.max(qu, 0), Math.max(qv, 0)) + Math.min(Math.max(qu, qv), 0) - 2;
}

const RIVETS = [-30, -54, -78];

/** What the steel reflects: the lamp (where it is from this point), the lit block below, the tiled wall's dim behind
 *  the camera, the room's green dark above. */
function env(px: number, py: number, rx: number, ry: number, rz: number): RGB {
  const fx = LAMP.x - px;
  const fy = LAMP.y + 4 - py;
  const fz = 120;
  const fl = Math.hypot(fx, fy, fz);
  const c = (rx * fx + ry * fy + rz * fz) / fl;
  const lamp = Math.pow(Math.max(0, c), 60) * 2.4 + Math.pow(Math.max(0, c), 5) * 0.35;
  // the block below: warm maple where the reflected ray looks down
  const blk = smooth(-0.1, 0.6, ry) * 0.42;
  // the room in front: a dark with a hint of the tiles' green
  const up = 0.06 + smooth(0.3, -0.6, ry) * 0.05;
  return [lamp * 1.0 + blk * 0.95 + up * 0.7, lamp * 0.78 + blk * 0.66 + up * 1.0, lamp * 0.52 + blk * 0.4 + up * 0.95];
}

/** The cleaver pixel by pixel: the blade's brushed face turned a little up to the lamp, the grind along its edge, the
 *  rounded spine catching it, the hole, the steel bolster, a dark rosewood handle with three brass rivets; an ink
 *  line round it. */
function cleaverPx(x: number, y: number, o: Float32Array): void {
  const [u, v] = toCl(x, y);
  const sb = sdBlade(u, v);
  const sh = sdHandle(u, v);
  const so = sdBolster(u, v);
  const sd = Math.min(sb, sh, so);
  if (sd > 1) return;
  const a = sat(0.5 - sd);
  let nu = 0;
  let nv = 0;
  let nz = 1;
  let alb: RGB = [0.6, 0.62, 0.66];
  let refl = 0.85;
  let rough = 1;
  let diffK = 0.55;
  let specP = 60;
  let aniso = false;
  // (the bolster's collar stands over the handle's end and the blade's heel)
  const bol = so < Math.min(0.3, sb);
  const blade = !bol && sb <= sh;
  if (blade) {
    // the face turned up a touch to the lamp, swelling a hair along its length; the grind along the edge
    nu = (u / CL.len - 0.42) * 0.7;
    nv = 0.3;
    if (v < 16) nv -= 0.5 * smooth(16, 12, v);
    if (v < 2.5) nv -= 0.8;
    if (v > CL.depth - 4) nv += 0.9 * smooth(CL.depth - 4, CL.depth, v);
    const edgeIn = -sb;
    if (edgeIn < 2.5 && v > 2.5 && v < CL.depth - 4) {
      const e = 1 - edgeIn / 2.5;
      const eps = 0.5;
      nu += ((sdBlade(u + eps, v) - sdBlade(u - eps, v)) / (2 * eps)) * e * 0.9;
      nv += ((sdBlade(u, v + eps) - sdBlade(u, v - eps)) / (2 * eps)) * e * 0.9;
    }
    const brush = vnoise(u * 0.04, v * 1.3) * 0.6 + vnoise(u * 0.1, v * 3.1) * 0.4;
    rough = 0.75 + brush * 0.5;
    const stain = smooth(0.7, 0.85, fbm(u * 0.03 + 4, v * 0.05, 3)) * smooth(14, 40, v) * 0.5;
    alb = [0.62 - stain * 0.3, 0.64 - stain * 0.32, 0.68 - stain * 0.34];
    refl = 0.9 - stain * 0.5;
    aniso = true;
    if (v < 2.5) {
      alb = [0.85, 0.86, 0.88];
      refl = 1;
    }
    // a smear of the salami's fat and red along the edge it went through
    // where it went through the salami: a greasy film of its fat over the steel, dragged down towards the edge (most
    // of it behind the stub at rest; it shows as the blade lifts)
    const zone = smooth(36, 50, u) * smooth(108, 92, u) * smooth(60, 44, v);
    const drag = fbm(u * 0.12, v * 0.035 + 7, 3);
    const smear = zone * smooth(0.42, 0.66, drag) * 0.5;
    alb = [alb[0] * (1 - smear) + 0.8 * smear, alb[1] * (1 - smear) + 0.56 * smear, alb[2] * (1 - smear) + 0.48 * smear];
    refl *= 1 - smear * 0.35;
  } else if (bol) {
    const w = (v - HANDLE.v) / 15;
    nv = w;
    nz = Math.sqrt(Math.max(0.05, 1 - w * w));
    alb = [0.42, 0.43, 0.46];
    refl = 0.6;
    specP = 80;
  } else {
    const w = Math.max(-1, Math.min(1, (v - HANDLE.v) / (HANDLE.r + 1)));
    nv = w;
    nz = Math.sqrt(Math.max(0.05, 1 - w * w));
    const grain = fbm(u * 0.05, v * 0.9 + fbm(u * 0.02, v * 0.2, 2) * 3, 3);
    alb = [0.34 + grain * 0.12, 0.14 + grain * 0.06, 0.08 + grain * 0.03];
    refl = 0.12;
    diffK = 1;
    specP = 18;
    for (const ru of RIVETS) {
      const rd = Math.hypot(u - ru, v - HANDLE.v);
      if (rd < 3.6) {
        const t = rd / 3.6;
        nu = ((u - ru) / 3.6) * 0.9;
        nv = ((v - HANDLE.v) / 3.6) * 0.9;
        nz = Math.sqrt(Math.max(0.05, 1 - t * t * 0.8));
        alb = [0.85, 0.62, 0.28];
        refl = 0.7;
        diffK = 0.6;
        specP = 50;
      }
    }
  }
  let sx = nu * EU[0] + nv * EV[0];
  let sy = nu * EU[1] + nv * EV[1];
  let sz = nz;
  const nl = Math.hypot(sx, sy, sz) || 1;
  sx /= nl;
  sy /= nl;
  sz /= nl;
  // the lamp as a point light, up and left, out in front of the blade
  const lx0 = LAMP.x - x;
  const ly0 = LAMP.y + 4 - y;
  const lz0 = 120;
  const ll = Math.hypot(lx0, ly0, lz0);
  const lx = lx0 / ll;
  const ly = ly0 / ll;
  const lz = lz0 / ll;
  const fall = 1 / (1 + (ll / 300) ** 2);
  const diff = Math.max(0, sx * lx + sy * ly + sz * lz) * fall;
  const rx = 2 * sz * sx;
  const ry = 2 * sz * sy;
  const rz = 2 * sz * sz - 1;
  const e = env(x, y, rx, ry, rz);
  let hx = lx;
  let hy = ly;
  let hz = lz + 1;
  const hn = Math.hypot(hx, hy, hz);
  hx /= hn;
  hy /= hn;
  hz /= hn;
  const hN = Math.max(0.05, sx * hx + sy * hy + sz * hz);
  const td = EU[0] * sx + EU[1] * sy;
  let tx = EU[0] - sx * td;
  let ty = EU[1] - sy * td;
  let tz = -sz * td;
  const tl = Math.hypot(tx, ty, tz) || 1;
  tx /= tl;
  ty /= tl;
  tz /= tl;
  const bx = sy * tz - sz * ty;
  const by = sz * tx - sx * tz;
  const bz = sx * ty - sy * tx;
  const hT = hx * tx + hy * ty + hz * tz;
  const hB = hx * bx + hy * by + hz * bz;
  const aT = aniso ? 0.07 : 0.16;
  const aB = aniso ? 0.6 : 0.16;
  const spec = Math.exp(-((hT / aT) ** 2 + (hB / aB) ** 2) / (hN * hN)) * fall * 1.7 * (specP > 40 ? 1 : 0.4);
  const amb: RGB = [0.06, 0.075, 0.075];
  let r = alb[0] * (amb[0] + diff * diffK * 1.15) + e[0] * refl * rough * alb[0] * 1.3 + spec * rough * 1.0;
  let g = alb[1] * (amb[1] + diff * diffK * 0.85) + e[1] * refl * rough * alb[1] * 1.3 + spec * rough * 0.8;
  let b = alb[2] * (amb[2] + diff * diffK * 0.55) + e[2] * refl * rough * alb[2] * 1.3 + spec * rough * 0.55;
  // the blade falls off away from the lamp's side: darker towards its heel and down to the handle
  if (blade) {
    const off = 1 - 0.3 * smooth(0.6, 0, u / CL.len) * (0.6 + 0.4 * (1 - v / CL.depth));
    r *= off;
    g *= off;
    b *= off;
  }
  const ink = smooth(-1.6, -0.6, sd);
  r = r * (1 - ink) + 0.05 * ink;
  g = g * (1 - ink) + 0.03 * ink;
  b = b * (1 - ink) + 0.04 * ink;
  o[0] = Math.min(255, r * 255);
  o[1] = Math.min(255, g * 255);
  o[2] = Math.min(255, b * 255);
  o[3] = a;
}

function clBox(pts: [number, number][], pad: number): { x: number; y: number; w: number; h: number } {
  const ps = pts.map(([u, v]) => fromCl(u, v));
  const xs = ps.map((p) => p[0]);
  const ys = ps.map((p) => p[1]);
  const x0 = Math.floor(Math.min(...xs)) - pad;
  const y0 = Math.floor(Math.min(...ys)) - pad;
  return { x: x0, y: y0, w: Math.ceil(Math.max(...xs)) + pad - x0, h: Math.min(H, Math.ceil(Math.max(...ys)) + pad) - y0 };
}

const CL_BOX = clBox([[HANDLE.to - 16, HANDLE.v - 16], [HANDLE.to - 16, HANDLE.v + 16], [CL.len + 2, -2], [CL.len + 2, CL.depth + 2], [-2, -2], [-2, CL.depth + 2]], 4);

/** The block again over the cleaver's buried edge: only where the blade is under the wood's top (v under the bite). */
const FRONT_BOX = clBox([[-6, -3], [CL.len + 5, -3], [CL.len + 5, CL.bite + 2], [-6, CL.bite + 2]], 2);
function blockFrontOfBlade(x: number, y: number, o: Float32Array): void {
  const [u, v] = toCl(x, y);
  if (v > CL.bite + 0.8 || sdBlade(u, v) > 1.2) return;
  blockTopPx(x, y, o);
  // eased at the blade's outline, so the strip's edge never shows over the still
  o[3] *= sat(1.2 - sdBlade(u, v)) * sat((CL.bite + 0.8 - v) * 1.5);
}

// ——— the picture ———

// (the slices' and the stub's shadows on the block, away from the lamp: down and to the right)
for (const s of SLICES) SHADOWS.push([s.x + 3, s.y + 3.5, s.r * 1.06, s.r * SQ * 1.1, 0.42]);
SHADOWS.push([STUB.fx + 6, STUB.fy + STUB.r * 0.72, STUB.r * 1.15, 6, 0.72]);
SHADOWS.push([(STUB.fx + STUB.bx) / 2 + 12, (STUB.fy + STUB.by) / 2 + STUB.r * 0.75, STUB.r * 1.3, 6, 0.55]);
SHADOWS.push([KE.fx + 8, KE.fy + KE.r * 0.7, KE.r * 1.25, 5.5, 0.62]);
// the cleaver's foot along its cut, and its shadow thrown back off the lamp (behind it, mostly hidden)
SHADOWS.push([CL.x - CL.len * 0.5 + 6, CL.y - CL.bite - 1, CL.len * 0.56, 3.2, 0.55]);
// sawdust and crumbs: old bits on the block
const BITS = Array.from({ length: 34 }, (_, i) => {
  const X = 0.08 + hash(i, 41) * 0.84;
  const Z = 0.1 + hash(i, 42) * 0.8;
  return { p: BLK.map(X, Z), r: 0.5 + hash(i, 43) * 0.9, red: hash(i, 44) > 0.7 };
});

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: BACK_Y + 1 }, wallPx);
  pixels(ctx, { x: 0, y: RAIL_Y - 5, w: W, h: 20 }, (x, y, o) => void railPx(x, y, o));
  pixels(ctx, { x: 0, y: BACK_Y - 2, w: W, h: H - BACK_Y + 2 }, (x, y, o) => {
    if (y < 266.5) {
      if (!blockTopPx(x, y, o)) return;
      // the back edge eased against the wall
      const [, Z] = BLK.inv(x, y);
      o[3] *= sat((1.0 - Z) * 300 + 0.5);
    } else blockFrontPx(x, y, o);
  });
  // the old bits on the block
  pixels(ctx, { x: 30, y: BACK_Y, w: 500, h: 266 - BACK_Y }, (x, y, o) => {
    for (const b of BITS) {
      const d = Math.hypot(x - b.p[0], (y - b.p[1]) * 1.6);
      if (d < b.r) {
        const li = blockLight(...BLK.inv(x, y));
        putS(o, x, y, b.red ? shadeCol([0.6, 0.18, 0.14], li) : shadeCol([0.9, 0.78, 0.56], li), sat((b.r - d) * 2));
        return;
      }
    }
  });
  pixels(ctx, { x: LAMP.x - LAMP.hw - 2, y: 0, w: LAMP.hw * 2 + 4, h: LAMP.rim + 8 }, (x, y, o) => void lampPx(x, y, o), 2);
  // the lamp's bulb: its bloom
  L.bloom(ctx, 0.55, 46);
}

const BLOCK_FRONT_PX = blockFrontOfBlade;

export const CLEAVER_CARD: CardSceneSpec = {
  id: 'cleaver',
  frame: 'window',
  motion: 'idle',
  focus: { x: 290, y: 200, r: 110 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    ...CUTS.map((c) => ({ id: c.id, motion: 'sprite' as const, box: cutBox(c), draw: (ctx: Ctx) => pixels(ctx, cutBox(c), (x, y, o) => cutPx(c, x, y, o)) })),
    { id: 'knot', motion: 'sprite', box: KNOT_BOX, draw: (ctx) => pixels(ctx, KNOT_BOX, knotPx, 2) },
    { id: 'cleaver', motion: 'sprite', box: CL_BOX, draw: (ctx) => pixels(ctx, CL_BOX, cleaverPx) },
    { id: 'bladefront', box: FRONT_BOX, draw: (ctx) => pixels(ctx, FRONT_BOX, BLOCK_FRONT_PX) },
    { id: 'slices', motion: 'sprite', box: SLICES_BOX, draw: (ctx) => pixels(ctx, SLICES_BOX, slicePx, 2) },
    { id: 'stub', motion: 'sprite', box: STUB_BOX, draw: (ctx) => pixels(ctx, STUB_BOX, stubPx, 2) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.24, cool: 0.3, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.45, 0.32),
};

// ——— live ———

/** The beat (0…1): worked loose (two rocks), lifted high, held, then the thunk at HIT; the quiver after. */
const LOOSE = 0.16;
const UP = 0.42;
const HOLD = 0.5;
const HIT = 0.57;

/** The cleaver turns round its grip (the middle of the handle). */
const PIV = fromCl((HANDLE.from + HANDLE.to) / 2, HANDLE.v);
/** Where the steel meets the wood (the thunk's flash and puff). */
const BITE = fromCl(CL.len * 0.42, CL.bite);
/** Where the cut shows either side of the stub: by the toe and by the heel. */
const BITES = [fromCl(CL.len * 0.12, CL.bite), fromCl(CL.len * 0.05, CL.bite)] as const;

/** The puff's sawdust, kicked up off the block by the heel of the blade, right of the stub (the toe's side is behind
 *  the slices): each speck's start (0 or 1 of BITES), its way out (cos, sin: up and away right), its speed and size,
 *  worked out once. */
const PUFF: [number, number, number, number, number][] = Array.from({ length: 20 }, (_, i) => {
  const side = i % 2;
  const a = -Math.PI / 2 + (hash(i, 91) - 0.5) * 0.7;
  return [side, Math.cos(a), Math.sin(a), 18 + hash(i, 92) * 44, 1.4 + hash(i, 93) * 1.6];
});

/** The salamis' sway: whole swings a loop each (the loop 5 s), a phase and a size. */
const SWAY = CUTS.map((c, i) => ({ n: [2, 3, 3, 2][i], ph: hash(i, 71) * TAU, a: 0.036 + hash(i, 72) * 0.016, kick: (c.x < LAMP.x ? 1 : -1) * (0.05 + hash(i, 73) * 0.02) }));

/** After the thunk (t 0…1 of the rest of the beat): a swing that starts at nothing, rings and dies by the beat's end. */
const ring = (t: number, f: number): number => (t <= 0 || t >= 1 ? 0 : Math.sin(TAU * f * t) * Math.exp(-3.2 * t) * (1 - t));

/** The drips: fat gathering at a hanging salami's tip, swelling, letting go and falling to the back of the block, where
 *  it lands with a glint and leaves a wet spot that soaks in. Each its salami (CUTS index), when it lets go (the loop's
 *  phase) and how long it swells first (phase). */
const DRIPS = [
  { cut: 1, at: 0.18, grow: 0.34 },
  { cut: 3, at: 0.68, grow: 0.3 },
] as const;
/** The fall (phase, 0.3 s of the 5 s loop) and the wet spot's soaking in (phase). */
const FALL = 0.06;
const SOAK = 0.4;
/** Where a drip lands: on the block's top, just in front of its back edge. */
const LAND_Y = BACK_Y + 4;

/** A salami's tip at its sway (turned `rot` about its hook on the rail). */
function tipOf(c: (typeof CUTS)[number], rot: number): [number, number] {
  const L = CUT_TOP - RAIL_Y + c.len - 1;
  return [c.x - Math.sin(rot) * L, RAIL_Y + Math.cos(rot) * L];
}

function drip(ctx: Ctx, d: (typeof DRIPS)[number], p: number, rot: number): void {
  const c = CUTS[d.cut];
  const [tx, ty] = tipOf(c, rot);
  // (where it let go: the tip at that moment, under its sway; it falls straight down from there)
  const w = SWAY[d.cut];
  const [fx, fy] = tipOf(c, w.a * Math.sin(TAU * w.n * d.at + w.ph));
  // (the phase since it let go, round the loop point)
  const q = (((p - d.at) % 1) + 1) % 1;
  // the lamp's light where it is: dim out at the rail's ends
  const lit = 0.75 + 0.25 / (1 + ((tx - LAMP.x) / 160) ** 2);
  const bead = (x: number, y: number, r: number, sy: number, a: number) => {
    ctx.fillStyle = `rgba(${Math.round(150 * lit + 40)},${Math.round(96 * lit + 24)},${Math.round(40 * lit + 12)},${(0.85 * a).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * sy, 0, 0, TAU);
    ctx.fill();
    // (its glint, on the lamp's side)
    ctx.fillStyle = `rgba(255,236,200,${(0.8 * a * lit).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x + Math.sign(LAMP.x - x) * r * 0.35, y - r * sy * 0.3, Math.max(0.35, r * 0.32), 0, TAU);
    ctx.fill();
  };
  if (q < FALL) {
    // falling: stretched a little, speeding up
    const f = q / FALL;
    const y = fy + 3 + (LAND_Y - fy - 3) * f * f;
    // (a streak behind it as it speeds up)
    ctx.strokeStyle = `rgba(255,214,150,${(0.35 * f).toFixed(3)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(fx, y - 2 - 10 * f);
    ctx.lineTo(fx, y);
    ctx.stroke();
    bead(fx, y, 2.3, 1.5, 1);
    return;
  }
  // landed: a glint on the wood and a wet spot soaking in
  if (q < FALL + SOAK) {
    const f = (q - FALL) / SOAK;
    ctx.fillStyle = `rgba(40,20,10,${(0.55 * (1 - f) ** 1.5).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(fx, LAND_Y, 3 + 2 * Math.sqrt(f), 1 + 0.6 * Math.sqrt(f), 0, 0, TAU);
    ctx.fill();
    if (f < 0.2) glowFast(ctx, fx, LAND_Y - 1, 7, '#ffe0a8', 0.8 * lit * (1 - f / 0.2));
  }
  // gathering at the tip for the next one: from nothing, swelling (it hangs, a little longer as it grows)
  const g = (((q - (1 - d.grow)) % 1) + 1) % 1;
  if (q >= 1 - d.grow) {
    const s = g / d.grow;
    const r = 0.6 + 2.4 * s;
    bead(tx, ty + r * (0.6 + 0.5 * s), r, 1 + 0.35 * s, sat(s * 4));
  }
}

/** The moth round the lamp: looping in and out of its cone on a wandering path (whole cycles a loop), its wings a blur
 *  of beats, warm and bright as it crosses the light, a dark speck out of it. */
function moth(ctx: Ctx, p: number): void {
  const a = TAU * p;
  const x = LAMP.x + 34 * Math.sin(a * 2 + 0.4) + 14 * Math.sin(a * 5 + 1.2);
  const y = LAMP.y + 40 + 16 * Math.sin(a * 3 + 2.1) + 8 * Math.cos(a * 7);
  // (its heading, from its motion: it faces where it's going)
  const vx = 68 * Math.cos(a * 2 + 0.4) + 70 * Math.cos(a * 5 + 1.2);
  const vy = 48 * Math.cos(a * 3 + 2.1) - 56 * Math.sin(a * 7);
  const head = Math.atan2(vy, vx);
  const dy = y - LAMP.y;
  const cone = 0.62 * dy + 12;
  const lit = Math.max(0.15, (1 - sat((Math.abs(x - LAMP.x) - cone * 0.7) / (cone * 0.5))) * sat(dy / 20));
  const flap = Math.sin(TAU * 60 * p);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(head);
  ctx.scale(2.1, 2.1);
  // the wings: two soft fans either side, opening and closing
  const wo = 0.35 + 0.65 * Math.abs(flap);
  ctx.fillStyle = `rgba(${Math.round(70 + 170 * lit)},${Math.round(58 + 150 * lit)},${Math.round(44 + 110 * lit)},${(0.55 + 0.35 * lit).toFixed(3)})`;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0.6, 0);
    ctx.quadraticCurveTo(-0.5, side * 4.2 * wo, -3.2, side * 3.4 * wo);
    ctx.quadraticCurveTo(-2.4, side * 0.8 * wo, -1.4, 0);
    ctx.closePath();
    ctx.fill();
  }
  // the body: one tapered spindle, head to tail
  ctx.fillStyle = `rgb(${Math.round(40 + 120 * lit)},${Math.round(30 + 96 * lit)},${Math.round(22 + 64 * lit)})`;
  ctx.beginPath();
  ctx.moveTo(1.9, 0);
  ctx.quadraticCurveTo(0.6, 1.1, -2.6, 0.3);
  ctx.lineTo(-2.6, -0.3);
  ctx.quadraticCurveTo(0.6, -1.1, 1.9, 0);
  ctx.fill();
  ctx.restore();
  glowFast(ctx, x, y, 12, '#ffd9a0', 0.3 * lit);
}

registerCardScene(
  CLEAVER_CARD,
  rareLive({
    loop: 5,
    at: 1.3,
    dur: 2.4,
    sprites: { cleaver: 1, slices: 1, stub: 1, knot: 1, cut0: 1, cut1: 1, cut2: 1, cut3: 1 },
    setup(k) {
      const cl = k.sprite('cleaver');
      const sl = k.sprite('slices');
      const st = k.sprite('stub');
      const kn = k.sprite('knot');
      kn.pivot = [KE.fx, KE.fy + KE.r * 0.8];
      cl.pivot = PIV;
      st.pivot = [STUB.fx, STUB.fy + STUB.r * 0.8];
      return {
        beat(u) {
          // the cleaver: rocked loose, lifted up and back round its butt, held, then down fast into its cut
          let rot = 0;
          let ty = 0;
          let tx = 0;
          if (u < LOOSE) {
            const t = u / LOOSE;
            // (it only ever rocks up out of the cut, never down into the wood: the toe rises, then the heel)
            const rock = Math.sin(TAU * 2 * t) * 0.03 * Math.sin(Math.PI * t);
            rot = Math.max(0, rock) + 0.04 * smooth(0.5, 1, t);
            ty = -4 * smooth(0.3, 1, t) - Math.max(0, -rock) * 70;
          } else if (u < UP) {
            const t = smooth(0, 1, (u - LOOSE) / (UP - LOOSE));
            rot = 0.04 + 0.26 * t;
            ty = -4 - 52 * t;
            tx = -8 * t;
          } else if (u < HOLD) {
            const t = (u - UP) / (HOLD - UP);
            rot = 0.3 + 0.04 * Math.sin((Math.PI * t) / 2);
            ty = -56 - 4 * Math.sin((Math.PI * t) / 2);
            tx = -8;
          } else if (u < HIT) {
            const t = (u - HOLD) / (HIT - HOLD);
            const e = 1 - t * t * t;
            rot = 0.34 * e;
            ty = -60 * e;
            tx = -8 * e;
          } else {
            const t = (u - HIT) / (1 - HIT);
            rot = ring(t, 5) * 0.03;
          }
          cl.rotation = rot;
          cl.x = tx;
          cl.y = ty;
          // the block jumps under the thunk: the slices hop, the stub jolts forward and rocks back
          if (u >= HIT) {
            const t = (u - HIT) / (1 - HIT);
            const hop = Math.sin(Math.PI * Math.min(1, t / 0.12)) * (t < 0.12 ? 1 : 0);
            const hop2 = t > 0.12 && t < 0.2 ? Math.sin((Math.PI * (t - 0.12)) / 0.08) * 0.35 : 0;
            sl.y = -3.2 * (hop + hop2);
            st.y = -2.4 * (hop + hop2);
            st.x = 2.2 * Math.sin(Math.PI * Math.min(1, t / 0.3)) * (t < 0.3 ? 1 : 0);
            st.rotation = ring(t, 2.5) * 0.06;
            kn.y = -2.8 * (hop + hop2);
            kn.rotation = -ring(t, 2.2) * 0.07;
          } else {
            sl.y = st.y = st.x = st.rotation = 0;
            kn.y = kn.rotation = 0;
          }
        },
        draw(ctx, u) {
          if (u < HIT) return;
          const t = (u - HIT) / (1 - HIT);
          // the thunk: a glint along the steel at the wood and a puff of sawdust kicked out along the block
          const f = flash(t, 0.24);
          if (f > 0) {
            glowFast(ctx, BITE[0] + 10, BITE[1] - 42, 80, '#ffc070', 0.28 * f);
            for (const [bx, by] of BITES) glowFast(ctx, bx, by - 2, 24, '#fff3d6', 0.75 * f);
          }
          if (t < 0.7) {
            const a = Math.min(1, t / 0.05) * (1 - t / 0.7) ** 1.5;
            ctx.save();
            for (const [side, cx, cy, sp, r] of PUFF) {
              const [bx, by] = BITES[side];
              const d = sp * (1 - (1 - Math.min(1, t / 0.5)) ** 2);
              const x = bx + cx * d * 1.2;
              const y = by + cy * d + 14 * t * t;
              ctx.globalAlpha = a * 0.9;
              ctx.fillStyle = '#ecd09a';
              ctx.beginPath();
              ctx.arc(x, y, r, 0, TAU);
              ctx.fill();
            }
            ctx.restore();
          }
        },
      };
    },
    ambient(k) {
      const cuts = CUTS.map((c) => {
        const s = k.sprite(c.id);
        s.pivot = [c.x, RAIL_Y];
        return s;
      });
      // sawdust in the lamp's cone, settling down through it
      const motes = ambientMotes({
        box: { x: LAMP.x - 110, y: LAMP.y + 14, w: 220, h: 150 },
        n: 46,
        down: true,
        cross: 1,
        size: [0.9, 1.9],
        col: '#ffe2b0',
        a: 0.85,
        calm: k.calm,
        lit: (x, y) => {
          const dy = y - LAMP.y;
          const w = 0.62 * dy + 12;
          return smooth(w, w * 0.7, Math.abs(x - LAMP.x)) * (0.65 + 0.35 * smooth(40, 120, dy));
        },
      });
      return {
        update(p, u) {
          const t = u >= HIT ? (u - HIT) / (1 - HIT) : -1;
          for (let i = 0; i < cuts.length; i++) {
            const w = SWAY[i];
            cuts[i].rotation = w.a * Math.sin(TAU * w.n * p + w.ph) + (t > 0 ? w.kick * ring(t, 1.6 + i * 0.15) : 0);
          }
        },
        draw(ctx, p, u) {
          motes.draw?.(ctx, p, u);
          // the fat dripping off the salamis' tips (following each tip's sway), and the moth round the lamp
          for (const d of DRIPS) drip(ctx, d, p, cuts[d.cut].rotation);
          if (!k.calm) moth(ctx, p);
        },
      };
    },
  }),
);
