// Fresh Basil's card (Common: a still; from Common batch 7's FB2, the dewdrop, repainted to Tron's note (2026-12-21):
// "just have this without the pizza"). The card keeps pizzas fresh for longer, so the picture is freshness itself: a
// macro of one huge basil leaf at sunrise with a fat dewdrop sitting on its midrib, the sunrise gathered in it.
//
// Lit with the kit's lighting pass (keyLight): the one light is the low sun behind the leaf, gold. It shines through
// the blade, so the leaf glows lime-green, brightest where the sun sits behind it, its veins lit yellow-green and its
// margin rimmed gold; the drop gathers it into a gold lens (the sunrise sky at its foot, inverted, a bright caustic
// crescent on the side away from the sun). The leaf's waxy puckers catch the cool sky on their tops. No second light.
//
// Far to near: a soft blue out-of-focus garden (two blurred basil leaves, crisp-rimmed bokeh discs), the sun's glow
// round the leaf's edge; the leaf (painted pixel by pixel: an ovate blade arched along its midrib, puckered between
// sunken veins, inked); the dewdrop (a lens painted pixel by pixel: the sunrise gathered in it, the edge dark, the
// caustic, the glint), a few small beads; glints. All still (a Common has no motion: the shop's pop is shared code).
//
// Scale: the leaf about 65% of the frame, the drop about 120 across on it.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { type Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK: RGB = hex('#0b1410');

/** The leaf: its base (where the stalk meets it) and its tip; its widest half-width; how far its midrib arches. */
const BASE: [number, number] = [126, 256];
const TIP: [number, number] = [470, 72];
const HALF = 116;
const BOW = 18;
const AX = TIP[0] - BASE[0];
const AY = TIP[1] - BASE[1];
const LEN = Math.hypot(AX, AY);
const UX = AX / LEN;
const UY = AY / LEN;
/** Across the leaf: the perpendicular pointing up the card (towards its upper-left half). */
const NX = UY < 0 ? UY : -UY;
const NY = UY < 0 ? -UX : UX;

/** The low sun, behind the leaf's upper half. */
const SUN: [number, number] = [232, 112];
/** The dewdrop: a fat bead of water sitting on the midrib (a waxy leaf keeps it nearly round): its centre and radius,
 *  and the line its foot sits on (base), where the round is cut by the blade. */
/** The drop sits as a dome, a little wider than tall: its height squashed by this. */
const SQ = 1.14;
const DROP = { x: 322, cy: 146, r: 72, base: 146 + (72 * 0.97) / SQ };
/** The small beads of dew: [x, y, r]. */
const BEADS: readonly [number, number, number][] = [
  [212, 196, 11],
  [404, 120, 8],
  [180, 150, 7],
  [262, 226, 6],
  [438, 98, 6],
];

const L = keyLight({ x: SUN[0], y: SUN[1], col: '#ffd060', reach: 420, dark: '#06122a', fill: '#3a6a9a', hot: '#fffbe0', rimCol: '#fff2a8' });

const h1 = (n: number): number => hash(n, 5.3);

// ——— the out-of-focus garden ———

/** A blurred leaf behind: centre, length, half-width, angle; its colour. */
const BLURS: readonly [number, number, number, number, number, string][] = [
  [60, 64, 250, 64, -0.5, '#1f4a48'],
  [520, 262, 230, 58, -0.35, '#123232'],
  [470, -6, 190, 46, 0.4, '#1a3e4c'],
];
/** Bokeh: [x, y, r]; gold near the sun, blue away from it. */
const BOKEH: readonly [number, number, number][] = [
  [36, 180, 22],
  [96, 214, 30],
  [22, 262, 18],
  [140, 30, 16],
  [210, 18, 11],
  [318, 30, 20],
  [372, 8, 12],
  [520, 120, 24],
  [548, 60, 14],
  [500, 182, 12],
  [404, 270, 16],
  [300, 286, 22],
  [170, 290, 12],
  [540, 296, 18],
  [60, 120, 10],
];

function gardenPx(x: number, y: number, o: Float32Array): void {
  // the sky's blue through the garden, a little lighter low down
  let c = lerp3(hex('#081a38'), hex('#1c4468'), smooth(-40, 220, y));
  c = lerp3(c, hex('#1c3c5c'), smooth(220, 320, y) * 0.6);
  c = mul3(c, 0.92 + 0.12 * fbm(x * 0.006, y * 0.008, 3));
  // the blurred leaves: soft-edged, the sun's gold faint through their nearer sides
  for (const [cx, cy, len, hw, ang, col] of BLURS) {
    const dx = x - cx;
    const dy = y - cy;
    const u = (dx * Math.cos(ang) + dy * Math.sin(ang)) / (len / 2);
    const v = (-dx * Math.sin(ang) + dy * Math.cos(ang)) / hw;
    const w = Math.sqrt(Math.max(0, 1 - u * u)) * (1 - 0.25 * u);
    const inside = smooth(0.18, -0.18, Math.abs(v) - w);
    if (inside > 0) {
      const glow = Math.exp(-((Math.hypot(x - SUN[0], y - SUN[1]) / 260) ** 2));
      const lc = lerp3(hex(col), hex('#2f6a3a'), glow * 0.3);
      c = lerp3(c, lc, inside * 0.9);
    }
  }
  // the sun's glow behind the leaf: gold close in, peach wider
  const d = Math.hypot(x - SUN[0], (y - SUN[1]) * 1.15);
  c = add3(c, hex('#ffd27a'), 0.34 * Math.exp(-((d / 120) ** 2)));
  c = add3(c, hex('#e89a78'), 0.12 * Math.exp(-((d / 300) ** 2)));
  // bokeh: discs with a crisp edge and a brighter ring (a lens's, not a haze)
  for (let i = 0; i < BOKEH.length; i++) {
    const [bx, by, br] = BOKEH[i];
    const e = Math.hypot(x - bx, y - by) / br;
    if (e < 1.05) {
      const k = smooth(1.04, 0.96, e);
      const near = Math.exp(-((Math.hypot(bx - SUN[0], by - SUN[1]) / 230) ** 2));
      const bc = lerp3(hex('#9cc8f0'), hex('#ffe6a0'), near);
      const dark = h1(i * 13) > 0.75;
      const a = (0.1 + 0.22 * h1(i * 7)) * (1 + 0.6 * smooth(0.8, 0.97, e));
      c = dark ? mul3(c, 1 - k * 0.18) : lerp3(c, bc, k * a);
    }
  }
  put(o, c);
}

function garden(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, gardenPx, 1);
  L.surround(ctx, 0.6);
  L.bloom(ctx, 0.25, 100);
}

// ——— the leaf ———

interface LeafHit {
  /** Along the leaf, 0 at its base … 1 its tip. */
  u: number;
  /** Across, in px from the midrib (positive: the upper-left half), and as a share of the half-width there. */
  v: number;
  vn: number;
  /** The half-width there, and how far inside the margin the point is (px). */
  w: number;
  edge: number;
}

/** The blade's half-width at u: ovate (a wedge at the base, widest at about two fifths, a pointed tip), the upper half a
 *  little wider, the margin faintly waved. */
function halfWidth(u: number, upper: boolean): number {
  if (u <= 0 || u >= 1) return 0;
  const s = (u ** 0.55 * (1 - u) ** 0.85) / 0.391;
  const wave = 1 + 0.008 * Math.sin(u * 61) + 0.012 * Math.abs(Math.sin(u * 97));
  return HALF * s * wave * (upper ? 1 : 0.9);
}

function leafAt(x: number, y: number): LeafHit | null {
  const qx = x - BASE[0];
  const qy = y - BASE[1];
  const u = (qx * UX + qy * UY) / LEN;
  if (u <= 0 || u >= 1) return null;
  const v = qx * NX + qy * NY - BOW * Math.sin(Math.PI * u);
  const w = halfWidth(u, v > 0);
  // the margin's distance, roughly perpendicular to it (the slope of the outline taken into account)
  const dw = (halfWidth(u + 0.004, v > 0) - halfWidth(u - 0.004, v > 0)) / (0.008 * LEN);
  const edge = (w - Math.abs(v)) / Math.sqrt(1 + dw * dw);
  if (edge < -0.5) return null;
  return { u, v, vn: v / Math.max(1, w), w, edge };
}

/** The secondary veins: arching out from the midrib towards the tip; the distance (px) to the nearest. */
function veinDist(u: number, vn: number): number {
  const a = Math.abs(vn);
  const N = 8;
  const ph = (u - 0.2 * a ** 1.35) * N - 0.3;
  const f = Math.abs(ph - Math.round(ph));
  return (f / N) * LEN * 0.62;
}

/** The blade's surface height (px): cupped along the midrib, sunken veins, puckered between them. */
function heightAt(x: number, y: number): number {
  const hit = leafAt(x, y);
  if (!hit) return 0;
  const a = Math.abs(hit.vn);
  let h = 10 * (1 - a * a);
  h -= 3.2 * Math.exp(-((hit.v / 4) ** 2));
  const dv = veinDist(hit.u, hit.vn);
  if (a < 0.94 && hit.u > 0.04) h -= 2.4 * Math.exp(-((dv / 2.6) ** 2));
  const N = 8;
  const ph = (hit.u - 0.2 * a ** 1.35) * N - 0.3;
  h += 4.2 * Math.abs(Math.sin(Math.PI * ph)) ** 0.8 * Math.sin(Math.PI * Math.min(1, a * 1.05)) ** 0.7;
  return h;
}

/** The meniscus round each bead: a darker ring where the water meets the blade. */
function wetRing(x: number, y: number): number {
  let k = 0;
  for (const [bx, by, br] of BEADS) {
    const db = Math.hypot(x - bx, y - by) - br;
    if (db > -1 && db < 4) k = Math.max(k, smooth(4, 0.5, db) * 0.6);
  }
  return k;
}

function leafPx(x: number, y: number, o: Float32Array): void {
  // the stalk: a capsule from the blade's base off the frame's lower left
  const sx0 = BASE[0] + 6;
  const sy0 = BASE[1] - 6;
  const sx1 = 58;
  const sy1 = 318;
  const t = Math.max(0, Math.min(1, ((x - sx0) * (sx1 - sx0) + (y - sy0) * (sy1 - sy0)) / ((sx1 - sx0) ** 2 + (sy1 - sy0) ** 2)));
  const sd = Math.hypot(x - (sx0 + (sx1 - sx0) * t), y - (sy0 + (sy1 - sy0) * t));
  const sr = 7.5 + 2 * t;
  const hit = leafAt(x, y);
  if (!hit || hit.edge < 0) {
    if (sd < sr + 3.6) {
      if (sd > sr) {
        put(o, INK);
        return;
      }
      // round, lit lime on its upper side by the sun through it, shaded below
      const n = ((x - (sx0 + (sx1 - sx0) * t)) * -0.69 + (y - (sy0 + (sy1 - sy0) * t)) * -0.73) / sr;
      let c = lerp3(hex('#3a7a26'), hex('#9ad83a'), smooth(-0.8, 0.7, n));
      c = add3(c, hex('#fff2a0'), 0.5 * smooth(0.6, 0.95, n));
      put(o, c);
      return;
    }
    if (hit && hit.edge > -0.5) put(o, INK, hit.edge + 0.5);
    return;
  }
  // the bold ink round the margin
  if (hit.edge < 3.4) {
    put(o, INK);
    return;
  }
  put(o, bladeCol(hit, x, y, true));
}

/** The blade's colour at a point inside it (`wet`: with the water's rings and the drop's shadow on it). */
function bladeCol(hit: LeafHit, x: number, y: number, wet: boolean): RGB {
  const { u, v, vn } = hit;
  const a = Math.abs(vn);
  // the light through the blade: lime, hottest where the sun is behind it, deeper towards the base and the tip
  const ds = Math.hypot(x - SUN[0], y - SUN[1]);
  const core = Math.exp(-((ds / 125) ** 2));
  const reach = Math.exp(-((ds / 205) ** 2));
  let c = lerp3(hex('#0f3a16'), hex('#56aa22'), reach);
  c = lerp3(c, hex('#cdf852'), core * 0.9);
  // the blade's thickness: the puckers' crowns a shade deeper, the tissue's mottle
  const hh = heightAt(x, y);
  c = mul3(c, 1.04 - 0.018 * Math.max(0, hh - 8) + 0.08 * (fbm(x * 0.09, y * 0.09, 2) - 0.5));
  // the veins: the light comes through them paler, yellow-green, each with a thin dark edge
  const dv = veinDist(u, vn);
  const vw = 1.6 * (1 - 0.6 * a) * (1 - 0.5 * u);
  if (a < 0.94 && u > 0.04) {
    const vk = smooth(vw + 0.9, vw, dv) * smooth(0.94, 0.8, a);
    c = lerp3(c, lerp3(hex('#b8e860'), hex('#f2ff9a'), core), vk * 0.85);
    const ek = smooth(vw + 0.6, vw + 1.3, dv) * smooth(vw + 2.6, vw + 1.6, dv) * smooth(0.94, 0.8, a);
    c = mul3(c, 1 - 0.28 * ek);
  }
  // the midrib: broad, pale, a dark line either side
  const mw = 4.2 * (1 - 0.75 * u);
  const mv = Math.abs(v);
  c = lerp3(c, lerp3(hex('#c8f070'), hex('#f8ffb0'), core), smooth(mw + 1, mw, mv) * 0.9);
  c = mul3(c, 1 - 0.35 * smooth(mw + 0.4, mw + 1.2, mv) * smooth(mw + 3, mw + 1.8, mv));
  // the surface: its waxy face catches the cool sky (from up and left, in front) on the puckers' tops, crisp glints
  const e = 1.2;
  const gx = (heightAt(x + e, y) - heightAt(x - e, y)) / (2 * e);
  const gy = (heightAt(x, y + e) - heightAt(x, y - e)) / (2 * e);
  const nl = Math.hypot(gx, gy, 1);
  const nx = -gx / nl;
  const ny = -gy / nl;
  const nz = 1 / nl;
  const sky = Math.max(0, nx * -0.45 + ny * -0.62 + nz * 0.64);
  c = add3(c, hex('#6a9ad0'), 0.22 * smooth(0.82, 0.98, sky));
  const hz = nx * -0.24 + ny * -0.34 + nz * 0.91;
  c = add3(c, hex('#eaf6ff'), 0.75 * smooth(0.985, 0.997, hz / Math.hypot(-0.24, -0.34, 0.91)));
  // the shaded sides of the puckers towards the lower right
  c = mul3(c, 0.74 + 0.26 * smooth(-0.3, 0.3, nx * -0.5 + ny * -0.8));
  // the lower half, cupped away from the sun, a step deeper
  c = mul3(c, 1 - 0.24 * smooth(0.1, -0.7, vn));
  // the margin: thinner, so the light glows through it; on the sun's side (the upper half) a hard gold-white rim
  const rim = smooth(9, 3.6, hit.edge);
  c = lerp3(c, lerp3(hex('#b8e85a'), hex('#e8ff90'), reach), rim * (0.3 + 0.4 * reach));
  if (v < 0) c = lerp3(c, hex('#b4e8a0'), smooth(8, 5, hit.edge) * smooth(-0.3, -0.7, vn) * 0.6);
  if (v > 0) {
    const sunRim = smooth(10, 8.5, hit.edge) * smooth(0.25, 0.6, vn) * (0.5 + 0.5 * reach);
    c = lerp3(c, lerp3(hex('#eaff9a'), hex('#fff8cc'), reach), sunRim * 0.95);
  }
  if (!wet) return c;
  // the wet rings round the beads; the drop's shadow on the blade below it (thrown down and towards us, away from the
  // sun), its dark meniscus line and a bright lip of water along the line where it sits
  const wr = wetRing(x, y);
  if (wr > 0) c = mul3(c, 1 - 0.3 * wr);
  const sh = Math.hypot((x - DROP.x - 6) / (DROP.r * 0.9), (y - DROP.base + 2) / 12);
  if (sh < 1) c = mul3(c, 1 - 0.5 * smooth(1, 0.55, sh));
  // the sunlight the drop focuses, landing on the blade just past its foot: a crisp gold-white sliver
  const ck = Math.hypot((x - DROP.x - 16) / 40, (y - DROP.base - 9) / 4.5);
  if (ck < 1) c = lerp3(c, hex('#fff6c0'), smooth(1, 0.6, ck) * 0.9);
  return c;
}

function leaf(ctx: Ctx): void {
  pixels(ctx, { x: 40, y: 30, w: 460, h: 280 }, leafPx, 2);
}

// ——— the dewdrop ———

/** How far (px) inside the dewdrop's outline (x, y) is (negative outside): its round, cut flat where it sits. */
function dropIn(x: number, y: number): number {
  const round = DROP.r - Math.hypot(x - DROP.x, (y - DROP.cy) * SQ);
  return Math.min(round, DROP.base + 1 - y);
}

/** The dewdrop: clear water, so mostly the blade under it, magnified (its veins bigger) and lit up by the light it
 *  gathers; in its lower half the sunrise behind the leaf,
 *  gathered upside down as a warm gold band; the rim bends the leaf's deep green in on the upper left and blazes lime on the lit lower right,
 *  a crisp white-gold caustic crescent inside it there; the sky's window a hard glint on the upper left. A thin ink line
 *  round it; where it sits, a dark contact on the blade (in bladeCol). */
function dropPx(x: number, y: number, o: Float32Array): void {
  const inside = dropIn(x, y);
  if (inside < -0.5) return;
  const dx = (x - DROP.x) / DROP.r;
  const dy = ((y - DROP.cy) * SQ) / DROP.r;
  const r = Math.hypot(dx, dy);
  if (inside < 1.8) {
    // the edge: a thin dark line at its foot and on the shaded right, a bright lime-white edge where the sun comes
    // through on the upper left
    const up = smooth(0.1, -0.6, dx * 0.55 + dy * 0.83);
    put(o, lerp3(hex('#0a2418'), [300, 330, 210], up * 0.85), Math.min(1, inside + 0.5));
    return;
  }
  // the blade under it, magnified and bent: pulled in towards its centre more strongly towards the rim (a lens), so the
  // veins curve through it; lit up a little: the water's own colour
  const bend = 0.5 + 0.3 * r * r;
  const mx = DROP.x + (x - DROP.x) * bend;
  const my = DROP.cy + 30 + (y - DROP.cy - 30) * bend;
  const hit = leafAt(mx, my);
  let c: RGB = hit && hit.edge > 0 ? bladeCol(hit, mx, my, false) : hex('#5aa02a');
  c = add3(mul3(c, 1.04), hex('#ffd860'), 0.04 + 0.12 * smooth(-0.1, 0.9, dy));
  // the light it gathers: the sunrise behind the leaf, upside down, a warm gold band low in the middle where the drop
  // focuses it
  c = add3(c, hex('#ffc850'), 0.3 * smooth(0.2, 0.62, dy) * smooth(0.82, 0.45, r));
  // water bends the dark garden in all round its edge: a deep green-blue ring, so it reads as clear water, not a ball
  c = lerp3(c, hex('#0c2a24'), smooth(0.68, 0.93, r) * 0.55);
  // the rim: the leaf's deep green bent in on the upper left, a lime blaze on the lit lower right
  const side = dx * 0.5 + dy * 0.86;
  const rimK = smooth(0.8, 0.95, r);
  c = lerp3(c, hex('#0f3418'), rimK * smooth(0.2, -0.6, side) * 0.85);
  c = lerp3(c, hex('#d8ff7a'), rimK * smooth(-0.1, 0.6, side) * 0.7);
  // the caustic: a crisp crescent inside the lower right rim, white-gold
  // the caustic: a thin bright lip, thickest where it faces the light, inside the lower right rim, white-gold, glowing in from it
  const lip = Math.hypot(dx + 0.03, dy + 0.05);
  if (side > 0.25 && r < 0.93) {
    c = add3(c, hex('#fff0a0'), 0.35 * smooth(0.7, 0.88, lip) * smooth(0.25, 0.7, side));
    // put()'s shoulder caps 255 near 224: the white-hot values go over it
    const thick = 0.9 - 0.035 * smooth(0.35, 0.8, side);
    if (lip > thick) c = lerp3(c, [400, 390, 320], smooth(0.35, 0.7, side));
  }
  // the sky's window: a crisp window highlight on the upper left, and a small glint
  // (one rounded pane curved along the rim, its corners soft)
  const wx = (dx + 0.4) / 0.24;
  const wy = (dy + 0.44) / 0.13;
  const wa = -0.62;
  const ux = wx * Math.cos(wa) + wy * Math.sin(wa);
  const uy = -wx * Math.sin(wa) + wy * Math.cos(wa) + 0.35 * ux * ux;
  const pane = Math.hypot(Math.max(0, Math.abs(ux) - 0.55) / 0.45, Math.max(0, Math.abs(uy) - 0.4) / 0.6);
  if (pane < 1) c = lerp3(c, [420, 420, 400], 0.95 * smooth(1, 0.75, pane));
  if (Math.hypot(dx + 0.02, dy + 0.72) < 0.055) c = [420, 420, 400];
  put(o, c);
}

/** A small bead of dew: the same lens, simpler (the sky gold at its foot, the leaf at its top, a glint), inked. */
function beadPx(x: number, y: number, o: Float32Array): void {
  for (const [bx, by, br] of BEADS) {
    const dx = (x - bx) / br;
    const dy = (y - by) / br;
    const r = Math.hypot(dx, dy);
    const edgePx = (1 - r) * br;
    if (edgePx < -0.5) continue;
    if (edgePx < 1.6) {
      // a thin dark line only at its foot, a bright edge elsewhere: water, not a hole
      const foot = smooth(0.2, 0.8, dy);
      put(o, lerp3([300, 330, 220], hex('#0a2418'), foot), Math.min(1, edgePx + 0.5));
      return;
    }
    let c = lerp3(hex('#5aa02a'), hex('#fff0a0'), smooth(-0.6, 0.7, dy));
    c = lerp3(c, hex('#1c4030'), smooth(0.7, 0.98, r) * 0.7);
    c = lerp3(c, hex('#fff8c8'), smooth(0.55, 0.75, r) * smooth(0.95, 0.85, r) * smooth(0.2, 0.9, (dx * 0.5 + dy * 0.86) / Math.max(0.001, r)));
    if (Math.hypot(dx + 0.38, dy + 0.4) < 0.26) c = hex('#ffffff');
    put(o, c);
    return;
  }
}

function drops(ctx: Ctx): void {
  pixels(ctx, { x: DROP.x - DROP.r - 2, y: DROP.cy - DROP.r - 2, w: DROP.r * 2 + 4, h: DROP.base - DROP.cy + DROP.r + 4 }, dropPx, 2);
  for (const [bx, by, br] of BEADS) pixels(ctx, { x: bx - br - 2, y: by - br - 2, w: br * 2 + 4, h: br * 2 + 4 }, beadPx, 2);
}

/** Four-point glints on the drop's window and the beads' (the sky's sparkle), and motes of pollen in the sun. */
function glints(ctx: Ctx): void {
  const star = (x: number, y: number, r: number): void => {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU - Math.PI / 2;
      const rr = k % 2 ? r * 0.16 : r;
      if (k) ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  star(DROP.x - DROP.r * 0.58, DROP.cy - DROP.r * 0.5, 10);
  star(BEADS[0][0] - 4, BEADS[0][1] - 4, 9);
  star(BEADS[1][0] - 3, BEADS[1][1] - 3, 7);
  // pollen in the sunlight, crisp specks with a gold side
  ctx.save();
  for (let i = 0; i < 22; i++) {
    const x = 120 + h1(i * 3) * 380;
    const y = 20 + h1(i * 7 + 1) * 120;
    const r = 0.9 + h1(i * 11) * 1.4;
    ctx.fillStyle = '#fff4c0';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export const BASIL_CARD: CardSceneSpec = {
  id: 'basil',
  frame: 'window',
  motion: 'still',
  focus: { x: 300, y: 156, r: 112 },
  budget: 1.5 * 1048576,
  layers: [
    { id: 'garden', draw: (ctx) => garden(ctx) },
    { id: 'leaf', draw: (ctx) => leaf(ctx) },
    { id: 'drop', draw: (ctx) => drops(ctx) },
    { id: 'fx', draw: (ctx) => glints(ctx) },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.2, cool: 0.25, sat: 0.1 }),
  shade: L.shade({ w: W, h: H }, 0.4, 0.4),
};

registerCardScene(BASIL_CARD);
