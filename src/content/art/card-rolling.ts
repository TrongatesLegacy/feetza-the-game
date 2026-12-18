// Rolling Pin's card (Common: a still; Common batch 6, the gate's RN1, the bowl-over). The card hits harder and knocks
// feet back, so the picture is a foot knocked back: in a bakery's back yard at dawn a huge wooden rolling pin, flour
// flying off it, has rolled across the yard and bowled into a foot standing at the bakery's back door, knocking it back
// on its heel, its toes flung up, a star where the pin's handle hit them. The one foot on the card is the game's own
// roster foot (litFoot: the game's styled foot exactly, front-on, toes to camera), lit from our side.
//
// Lit with the kit's lighting pass (keyLight): the one light is the low sun behind the yard's wall on the right, gold.
// It rims the pin along its top and its near end gold, backlights the flour flying off it (crisp, sunlit puffs) and
// throws the pin's long shadow towards us across the yard; the pin's front takes a warm fill off the floury ground.
// The foot, in the dark of the open back door, is lit from our side (a soft cream key from the front left) with the
// sun's gold rim down its right edge; the bakery's wall facing us is in the dawn's cool shade.
//
// Far to near: the dawn sky (the sun low behind the yard wall, its glow); the yard's brick wall on the right, its top
// edge lit; the bakery's plastered back wall on the left, the dark doorway in it (its frame, a step), a flour sack by
// it; the yard's packed earth (only the strip at the foot), floured where the pin has rolled; the foot in the doorway,
// knocked back; the pin (painted pixel by pixel: a beech barrel turned on a lathe, its grain, its polish, flour on its
// top, its handles), the star at the impact; the flour flying off the pin. All still (a Common has no motion: the
// shop's pop on buy is shared code).
//
// Scale: the pin about half the frame's width and the biggest form; the foot about 90 across (the Epics' feet are
// 80–84), the second.

import { type CardSceneSpec } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLitFoot, litFoot } from '../../art/scene/litFoot';
import { type RGB, add3, fbm, hash, hex, lerp3, mul3, pixels, put, smooth } from '../../art/scene/pixels';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#0e0a14';
const C = cardCache('rolling');

// ——— the layout ———

/** The yard's back line: where the bakery's wall and the yard wall meet the ground. */
const BACK = 204;
/** The bakery's wall runs from the left edge to its corner at CORNER; the yard wall from there on, its top at YW. */
const CORNER = 300;
const YW = 168;
/** The doorway: its left and right jambs, its lintel, its sill (the step's top). */
const DOOR = { x0: 112, x1: 238, top: 48, sill: 212 };
/** The low sun: behind the yard wall, its disc half over it. */
const SUN: [number, number] = [458, 170];
/** The foot: Bob, standing in the doorway, knocked back (tilted away from the pin, lifted on his heel). */
const FOOT = { id: 'bob', x: 168, y: 226, w: 92, tilt: -0.3, lift: 14 };

/** The pin: its barrel's far (left) and near (right) ends' centres and radii (the near end bigger: it's nearer), its
 *  handles out past each end. */
const P0: [number, number] = [250, 188];
const P1: [number, number] = [444, 234];
const R0 = 40;
const R1 = 48;
/** The handles: from the barrel's ends out to their tips (the left one's tip is the impact), their radii. */
const HL: [number, number] = [204, 177];
const HR: [number, number] = [484, 244];
const RH0 = 11.5;
const RH1 = 14;
/** The impact: where the left handle's tip meets the toes. */
const HIT: [number, number] = [HL[0] - 2, HL[1] - 6];

/** The one light: the low sun behind the yard wall. */
const L = keyLight({ x: SUN[0], y: SUN[1], col: '#ffc45a', reach: 430, dark: '#120c22', fill: '#4a4070', hot: '#fff4d2', rimCol: '#ffd88a' });

const h1 = (n: number): number => hash(n, 3.7);

// ——— the dawn, the walls, the yard ———

/** The sky: a dawn grade (violet-blue high, rose, gold at the horizon), the sun's glow round its disc. */
function skyAt(x: number, y: number): RGB {
  const t = smooth(0, YW, y);
  let c = lerp3(hex('#2c2e6a'), hex('#c86a7a'), smooth(0.05, 0.7, t));
  c = lerp3(c, hex('#ffc070'), smooth(0.6, 1, t));
  // a few long, crisp clouds lit gold from under
  const band = Math.abs(((y + x * 0.04) % 34) - 17);
  const cl = smooth(0.58, 0.62, fbm(x * 0.008, y * 0.06, 3)) * (band < 5 ? 1 : 0) * smooth(150, 40, y);
  c = lerp3(c, lerp3(hex('#8a5a8a'), hex('#ffd08a'), smooth(4, 0, band)), cl * 0.8);
  const d = Math.hypot(x - SUN[0], (y - SUN[1]) * 1.3);
  c = add3(c, hex('#ffd890'), 0.55 * Math.exp(-((d / 60) ** 2)) + 0.18 * Math.exp(-((d / 160) ** 2)));
  if (d < 22) c = lerp3(hex('#fffbe8'), hex('#ffe8a8'), smooth(12, 22, d));
  return c;
}

/** The yard wall on the right: old brick in silhouette against the sun, its coping lit gold along the top. */
function yardWallAt(x: number, y: number): RGB {
  const BH = 9;
  const BW = 26;
  const row = Math.floor((y - YW) / BH);
  const off = row % 2 ? BW / 2 : 0;
  const u = (x + off) / BW - Math.floor((x + off) / BW);
  const v = (y - YW) / BH - row;
  const id = h1(row * 77 + Math.floor((x + off) / BW) * 13);
  let c = lerp3(hex('#4a2c3a'), hex('#5a3440'), id);
  c = mul3(c, 0.85 + 0.25 * fbm(x * 0.2, y * 0.2, 2));
  if (Math.min(u, 1 - u) * BW < 1.2 || Math.min(v, 1 - v) * BH < 1.1) c = hex('#2a1826');
  // the coping: a stone cap, its top and front edge lit by the sun behind it
  if (y < YW + 6) {
    c = lerp3(hex('#ffcc78'), hex('#6a4048'), smooth(YW, YW + 6, y));
  }
  // the sun's glow wraps the wall's top near it
  c = add3(c, hex('#ff9a50'), 0.35 * Math.exp(-(((x - SUN[0]) / 90) ** 2)) * smooth(YW + 30, YW, y));
  return c;
}

/** The bakery's back wall: lime plaster in the dawn's cool shade, fallen away in patches to the brick under it, its
 *  corner lit gold where it turns to the sun. */
function bakeryWallAt(x: number, y: number): RGB {
  let c = lerp3(hex('#5a5478'), hex('#3a3456'), smooth(0, BACK, y));
  c = mul3(c, 0.88 + 0.18 * fbm(x * 0.05, y * 0.05, 4));
  // brick showing through where the plaster has fallen
  const bare = smooth(0.655, 0.685, fbm(x * 0.012 + 3, y * 0.016, 4));
  if (bare > 0) {
    const BH = 9;
    const BW = 24;
    const row = Math.floor(y / BH);
    const off = row % 2 ? BW / 2 : 0;
    const u = (x + off) / BW - Math.floor((x + off) / BW);
    const v = y / BH - row;
    let b = lerp3(hex('#6a3a44'), hex('#5a3240'), h1(row * 31 + Math.floor((x + off) / BW)));
    if (Math.min(u, 1 - u) * BW < 1.2 || Math.min(v, 1 - v) * BH < 1) b = hex('#2a1e30');
    c = lerp3(c, b, bare);
    // the plaster's broken edge: a lit lip on its top
    const lip = smooth(0.625, 0.655, fbm(x * 0.012 + 3, (y + 1.5) * 0.016, 4)) - bare;
    if (lip > 0.3) c = add3(c, hex('#a8a0c8'), 0.4);
  }
  // the corner: the wall's edge turned to the sun, a gold sliver
  c = add3(c, hex('#ffb860'), 0.8 * smooth(CORNER - 7, CORNER - 1, x));
  return c;
}

/** The yard's packed earth: dusty, floured where the pin has rolled (a pale track behind it), lit low from behind. */
function groundAt(x: number, y: number): RGB {
  const t = smooth(BACK, H, y);
  let c = lerp3(hex('#6a4a5a'), hex('#4a3040'), t);
  c = mul3(c, 0.86 + 0.24 * fbm(x * 0.06, y * 0.12, 3));
  // stones in the earth, each with a lit top towards the sun
  const sx = Math.floor(x / 22);
  const sy = Math.floor(y / 9);
  if (h1(sx * 91 + sy) > 0.9) {
    const cx = (sx + 0.2 + 0.6 * h1(sx + sy * 7)) * 22;
    const cy = (sy + 0.3 + 0.4 * h1(sx * 3 + sy)) * 9;
    const sr = 0.6 + 0.8 * h1(sx * 5 + sy * 2);
    const d = Math.hypot((x - cx) / (4 * sr), (y - cy) / (2.2 * sr));
    if (d < 1) c = d < 0.6 && y < cy ? add3(c, hex('#ffd090'), 0.3) : mul3(c, 0.75);
  }
  // the flour track: where the pin rolled, from the right towards the door
  const ax = (x - P1[0]) / (P0[0] - P1[0]);
  const along = smooth(-0.2, 0.3, ax) * smooth(1.8, 0.9, ax);
  const lineY = P1[1] + R1 * 0.8 + (P0[1] + R0 * 0.8 - P1[1] - R1 * 0.8) * ax;
  const tr = along * smooth(18, 4, Math.abs(y - lineY - 6)) * (0.6 + 0.4 * fbm(x * 0.2, y * 0.3, 2));
  c = lerp3(c, hex('#e8d8d0'), tr * 0.55);
  // the sun's light skimming the earth towards us
  c = add3(c, hex('#ff9a50'), 0.25 * Math.exp(-(((x - SUN[0]) / 140) ** 2)) * smooth(H, BACK, y));
  return c;
}

/** The doorway: the dark inside (a faint warm shape of the bakery's racks deep in it), its jambs and lintel. */
function doorwayAt(x: number, y: number): RGB {
  let c = lerp3(hex('#120a14'), hex('#1e1018'), smooth(DOOR.top, DOOR.sill, y));
  // a rack's shelves far inside, barely there
  const rx = (x - DOOR.x0) / (DOOR.x1 - DOOR.x0);
  if (rx > 0.58 && rx < 0.9 && y > DOOR.top + 50) {
    const shelf = ((y - DOOR.top - 50) % 28) / 28;
    if (shelf < 0.07) c = add3(c, hex('#3a2018'), 0.7);
  }
  return c;
}

function backdropPx(x: number, y: number, o: Float32Array): void {
  if (y >= BACK) {
    put(o, groundAt(x, y));
    return;
  }
  if (x < CORNER) {
    if (x > DOOR.x0 && x < DOOR.x1 && y > DOOR.top) {
      put(o, doorwayAt(x, y));
      return;
    }
    put(o, bakeryWallAt(x, y));
    return;
  }
  put(o, y < YW ? skyAt(x, y) : yardWallAt(x, y));
}

/** The doorway's frame: weathered timber jambs and lintel, lit on their faces from our side, the step under it. */
function doorFrame(ctx: Ctx): void {
  const { x0, x1, top, sill } = DOOR;
  ctx.save();
  ctx.lineJoin = 'round';
  const post = (x: number, y: number, w: number, h: number, lit: number): void => {
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, lit > 0 ? '#8a6a5a' : '#4a3640');
    g.addColorStop(1, lit > 0 ? '#5a4048' : '#3a2a34');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    // the grain
    ctx.strokeStyle = rgba('#2a1a22', 0.5);
    ctx.lineWidth = 0.8;
    for (let k = 1; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(x + (w * k) / 3, y + 2);
      ctx.lineTo(x + (w * k) / 3 + 1, y + h - 2);
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(x, y, w, h);
  };
  post(x0 - 12, top - 4, 12, sill - top + 4, 1);
  post(x1, top - 4, 12, sill - top + 4, 0);
  // the lintel
  const g = ctx.createLinearGradient(0, top - 18, 0, top - 2);
  g.addColorStop(0, '#9a7a68');
  g.addColorStop(1, '#5a4048');
  ctx.fillStyle = g;
  ctx.fillRect(x0 - 18, top - 18, x1 - x0 + 36, 14);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.strokeRect(x0 - 18, top - 18, x1 - x0 + 36, 14);
  // the step: a worn stone slab, its top lit, its front in shade
  ctx.fillStyle = '#7a6a80';
  ctx.fillRect(x0 - 16, sill, x1 - x0 + 32, 6);
  ctx.fillStyle = '#3e3248';
  ctx.fillRect(x0 - 16, sill + 6, x1 - x0 + 32, 8);
  ctx.fillStyle = rgba('#e8d8f0', 0.5);
  ctx.fillRect(x0 - 16, sill, x1 - x0 + 32, 1.4);
  ctx.strokeRect(x0 - 16, sill, x1 - x0 + 32, 14);
  // the bakery's name painted on the lintel, faded
  ctx.fillStyle = rgba('#f0e0c8', 0.75);
  ctx.font = 'bold 10px "Lilita One", "Fredoka", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BAKERY', (x0 + x1) / 2, top - 10.5);
  ctx.restore();
}

/** A sack of flour leaning by the door: burlap, stencilled, its top folded over, flour spilt at its foot. */
function sack(ctx: Ctx): void {
  const x = 62;
  const y = 214;
  const p = new Path2D();
  p.moveTo(x - 26, y);
  p.quadraticCurveTo(x - 34, y - 30, x - 22, y - 58);
  p.quadraticCurveTo(x - 4, y - 70, x + 18, y - 60);
  p.quadraticCurveTo(x + 32, y - 30, x + 26, y);
  p.closePath();
  ctx.save();
  L.contact(ctx, x, y, 34, 5, 0.9);
  const g = ctx.createLinearGradient(x - 30, 0, x + 30, 0);
  g.addColorStop(0, '#b8a08a');
  g.addColorStop(0.55, '#8a7464');
  g.addColorStop(1, '#5a4a4a');
  ctx.fillStyle = g;
  ctx.fill(p);
  ctx.clip(p);
  // the weave
  ctx.strokeStyle = rgba('#4a3a3a', 0.25);
  ctx.lineWidth = 0.7;
  for (let k = -70; k < 0; k += 3) {
    ctx.beginPath();
    ctx.moveTo(x - 40, y + k);
    ctx.lineTo(x + 40, y + k + 2);
    ctx.stroke();
  }
  ctx.fillStyle = rgba('#5a2a2a', 0.7);
  ctx.font = 'bold 11px "Lilita One", "Fredoka", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FLOUR', x - 2, y - 26);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke(p);
  // flour spilt at its foot
  ctx.fillStyle = '#e8dcd8';
  ctx.beginPath();
  ctx.ellipse(x + 14, y + 2, 22, 4, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, backdropPx, 1);
  doorFrame(ctx);
  sack(ctx);
  L.surround(ctx, 0.55);
  L.bloom(ctx, 0.28, 90);
  // the pin's shadow on the yard, under the foot (the foot's layer is above it)
  pinShadow(ctx);
}

// ——— the pin ———

type V2 = [number, number];

/** A turned cylinder on the card, from a (far) to b (near), radius ra to rb: a point's place on it (along u, 0 … 1;
 *  across n, -1 its lower edge … 1 its top), or null off it; `cap` the near end's face (its end grain). */
interface Cyl {
  a: V2;
  b: V2;
  ra: number;
  rb: number;
}
function onCyl(c: Cyl, x: number, y: number): { u: number; n: number; cap: number } | null {
  const dx = c.b[0] - c.a[0];
  const dy = c.b[1] - c.a[1];
  const len = Math.hypot(dx, dy);
  const ax = dx / len;
  const ay = dy / len;
  // across: the perpendicular pointing up the card
  let px = -ay;
  let py = ax;
  if (py > 0) {
    px = -px;
    py = -py;
  }
  const qx = x - c.a[0];
  const qy = y - c.a[1];
  const u = (qx * ax + qy * ay) / len;
  const v = qx * px + qy * py;
  const r = c.ra + (c.rb - c.ra) * Math.min(1, Math.max(0, u));
  // the near end: its face an ellipse (foreshortened) at u = 1
  const e = r * 0.34;
  const du = (u - 1) * len;
  if (du > 0) {
    const k = (du / e) ** 2 + (v / r) ** 2;
    return k <= 1 ? { u: 1, n: v / r, cap: Math.sqrt(k) } : null;
  }
  // the far end: rounded off by the same ellipse (we see the barrel's curve, not its face)
  const dd = u * len;
  if (dd < 0) {
    const k = (dd / (c.ra * 0.34)) ** 2 + (v / c.ra) ** 2;
    return k <= 1 ? { u: 0, n: v / c.ra, cap: -1 } : null;
  }
  return Math.abs(v) <= r ? { u, n: v / r, cap: -1 } : null;
}

const BARREL: Cyl = { a: P0, b: P1, ra: R0, rb: R1 };
const HANDLE_L: Cyl = { a: HL, b: P0, ra: RH0, rb: RH0 };
const HANDLE_R: Cyl = { a: P1, b: HR, ra: RH1, rb: RH1 };
/** The collars where the handles meet the barrel: short, a little fatter. */
const COLLAR_L: Cyl = { a: [P0[0] - 10, P0[1] - 2], b: [P0[0] - 3, P0[1] - 0.5], ra: RH0 + 4, rb: RH0 + 4 };
const COLLAR_R: Cyl = { a: [P1[0] + 4, P1[1] + 1], b: [P1[0] + 12, P1[1] + 3], ra: RH1 + 4, rb: RH1 + 4 };

/** Beech, turned and polished, at a point of a cylinder: its grain running along it, the sun's gold rim along its top,
 *  a warm fill off the floury ground on its front, a polished sheen, flour caught on its top. */
function woodAt(c: Cyl, hit: { u: number; n: number; cap: number }, x: number, y: number, flour: boolean): RGB {
  const len = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]);
  const along = hit.u * len;
  let base: RGB;
  if (hit.cap >= 0) {
    // the end grain: rings round the heart, a little split
    const ring = Math.sin(hit.cap * 22 + fbm(x * 0.2, y * 0.2, 2) * 3);
    base = lerp3(hex('#c89058'), hex('#e8b878'), 0.5 + 0.5 * ring);
    base = mul3(base, 0.9 + 0.1 * (1 - hit.cap));
  } else {
    // the grain runs along the pin: long streaks, a few darker lines in them
    const grain = fbm(along * 0.008, hit.n * 7 + 7, 3);
    base = lerp3(hex('#e0b47a'), hex('#b07c44'), smooth(0.38, 0.75, grain));
    // fine dark lines of the grain
    const line = Math.abs(Math.sin((hit.n * 9 + fbm(along * 0.02, hit.n, 2) * 6) * Math.PI));
    base = mul3(base, 1 - 0.12 * smooth(0.12, 0, line));
  }
  // the light: the cylinder's form (the top turned up to the sky and the sun behind; the front to us and the fill)
  const n = hit.cap >= 0 ? 0.2 : hit.n;
  const front = Math.sqrt(Math.max(0, 1 - n * n));
  let lv = 0.34 + 0.47 * front + 0.22 * n;
  if (hit.cap >= 0) lv = 0.7;
  let col: RGB = [base[0] * lv * 1.02, base[1] * lv * 0.96, base[2] * lv * 0.92];
  // the warm fill off the ground, on its lower front
  col = add3(col, hex('#ff9a60'), 0.16 * smooth(0, -0.8, n) * front);
  // a polished sheen: a band of the sky along its upper front
  col = add3(col, hex('#fff0d8'), 0.2 * Math.exp(-(((n - 0.42) / 0.08) ** 2)) * (hit.cap >= 0 ? 0 : 1));
  // the sun behind: a hard gold rim along its top edge, stronger towards the near end (nearer the sun)
  const rim = smooth(0.6, 0.8, n) * (0.75 + 0.25 * hit.u);
  col = lerp3(col, lerp3(hex('#ffd070'), hex('#fff2b8'), smooth(0.8, 0.95, n)), rim * 0.95);
  // the near end's face catches the sun along its upper right
  if (hit.cap >= 0) col = add3(col, hex('#ffc860'), 0.45 * smooth(0.6, 1, hit.cap) * smooth(-0.2, 0.6, hit.n));
  // flour on its top, lit gold where it's thickest
  if (flour && hit.cap < 0) {
    const f = smooth(0.55, 0.6, fbm(along * 0.09, hit.n * 6, 3) + (n - 0.55) * 0.9) * smooth(0.45, 0.7, n);
    if (f > 0) col = lerp3(col, lerp3(hex('#f6eee8'), hex('#fff0c8'), smooth(0.5, 0.9, n)), f * 0.9);
  }
  return col;
}

/** The pin's parts, nearest first: the right handle and collar, the barrel (floured), the left collar, the left handle. */
const PARTS: readonly (readonly [Cyl, boolean])[] = [
  [HANDLE_R, false],
  [COLLAR_R, false],
  [BARREL, true],
  [COLLAR_L, false],
  [HANDLE_L, false],
];

function pinPx(x: number, y: number, o: Float32Array): void {
  for (const [c, flour] of PARTS) {
    const hit = onCyl(c, x, y);
    if (hit) {
      put(o, woodAt(c, hit, x, y, flour));
      return;
    }
  }
  o[3] = 0;
}

/** The pin's silhouette as a path (for its ink and its shadow), a cylinder at a time. */
function cylPath(p: Path2D, c: Cyl): void {
  const dx = c.b[0] - c.a[0];
  const dy = c.b[1] - c.a[1];
  const ang = Math.atan2(dy, dx);
  const len = Math.hypot(dx, dy);
  const m = new DOMMatrix().translate(c.a[0], c.a[1]).rotate((ang * 180) / Math.PI);
  const q = new Path2D();
  q.moveTo(0, -c.ra);
  q.lineTo(len, -c.rb);
  q.ellipse(len, 0, c.rb * 0.34, c.rb, 0, -Math.PI / 2, Math.PI / 2);
  q.lineTo(0, c.ra);
  q.ellipse(0, 0, c.ra * 0.34, c.ra, 0, Math.PI / 2, (3 * Math.PI) / 2);
  q.closePath();
  p.addPath(q, m);
}

/** The pin's long shadow, thrown towards us by the sun behind it, across the yard. */
function pinShadow(ctx: Ctx): void {
  ctx.save();
  ctx.fillStyle = rgba('#1a0c1e', 0.55);
  ctx.beginPath();
  ctx.moveTo(HL[0] + 6, HL[1] + RH0 + 22);
  ctx.lineTo(P0[0] - 10, P0[1] + R0 + 4);
  ctx.lineTo(P1[0] + 10, P1[1] + R1 + 2);
  ctx.lineTo(HR[0], HR[1] + RH1 + 4);
  ctx.lineTo(HR[0] - 40, H + 10);
  ctx.lineTo(HL[0] - 70, H + 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  L.contact(ctx, (P0[0] + P1[0]) / 2, (P0[1] + R0 + P1[1] + R1) / 2 - 1, 112, 6, 1);
}

function pin(ctx: Ctx): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  pixels(ctx, { x: HL[0] - 12, y: P0[1] - R0 - 14, w: HR[0] - HL[0] + 30, h: P1[1] + R1 - P0[1] + R0 + 30 }, pinPx, 2);
  // its bold outer ink: every part's outline stroked 8 wide on a canvas of its own, the pin's whole shape (the parts'
  // union, by the nonzero fill) cut out of it, so 4 px show round the outside and no seam inside the pin is inked
  const [ic, ix] = makeCanvas(W, H);
  const sil = silhouette();
  ix.lineJoin = 'round';
  ix.strokeStyle = INK;
  ix.lineWidth = 8;
  ix.stroke(sil);
  ix.globalCompositeOperation = 'destination-out';
  ix.fill(sil);
  ctx.drawImage(ic, 0, 0);
  ic.width = ic.height = 0;
  // then the collars' and the near end's edges, thin, over the wood
  ctx.lineWidth = 2;
  for (const c of [COLLAR_L, COLLAR_R]) {
    const p = new Path2D();
    cylPath(p, c);
    ctx.stroke(p);
  }
  // the near end's face, its rim
  const dx = P1[0] - P0[0];
  const dy = P1[1] - P0[1];
  const ang = Math.atan2(dy, dx);
  ctx.beginPath();
  ctx.ellipse(P1[0], P1[1], R1 * 0.34, R1, ang, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** Every part of the pin's outline in one path (stroked under the wood, so only its outer edge shows). */
function silhouette(): Path2D {
  const p = new Path2D();
  for (const c of [HANDLE_L, COLLAR_L, BARREL, COLLAR_R, HANDLE_R]) cylPath(p, c);
  return p;
}

// ——— the flour flying, the impact ———

/** A puff of flour: a cluster of crisp lobes, sunlit gold on its side towards the sun, cool on its shade side, inked
 *  all round, with a gold rim inside the ink on its sun side (it's backlit). */
function puff(ctx: Ctx, x: number, y: number, r: number, seed: number): void {
  const lobes: [number, number, number][] = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + h1(seed + k) * 0.8;
    const d = r * (0.45 + 0.25 * h1(seed * 3 + k));
    lobes.push([x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, r * (0.42 + 0.25 * h1(seed * 7 + k))]);
  }
  lobes.push([x, y, r * 0.62]);
  const p = new Path2D();
  for (const [lx, ly, lr] of lobes) {
    p.moveTo(lx + lr, ly);
    p.arc(lx, ly, lr, 0, TAU);
  }
  ctx.save();
  const [sx, sy] = L.towards(x, y);
  const g = ctx.createLinearGradient(x - sx * r, y - sy * r, x + sx * r, y + sy * r);
  g.addColorStop(0, '#9a8aa8');
  g.addColorStop(0.55, '#f2e4dc');
  g.addColorStop(1, '#fff0c0');
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.4;
  ctx.stroke(p);
  // the sun's rim: the puff filled gold, then its body filled again a little away from the sun, leaving a gold sliver
  // along its sun side only
  ctx.fillStyle = '#ffd890';
  ctx.fill(p);
  ctx.clip(p);
  ctx.save();
  ctx.translate(-sx * 2.4, -sy * 2.4);
  ctx.fillStyle = g;
  ctx.fill(p);
  ctx.restore();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, x + sx * r * 0.7, y + sy * r * 0.7, r * 0.8, '#ffc860', 0.22);
  ctx.restore();
}

/** The flour flying off the pin: a burst of puffs off its top and its near end (thrown up as it struck), and specks. */
function flour(ctx: Ctx): void {
  const puffs: [number, number, number][] = [
    [292, 150, 18],
    [336, 140, 22],
    [386, 160, 20],
    [426, 178, 15],
    [362, 116, 13],
    [312, 122, 11],
    [256, 152, 12],
  ];
  puffs.forEach(([x, y, r], i) => puff(ctx, x, y, r, i * 17 + 3));
  // specks, each a crisp dot with a lit side
  ctx.save();
  for (let i = 0; i < 46; i++) {
    const x = 250 + h1(i * 5) * 210;
    const y = 96 + h1(i * 11 + 3) * 90;
    const r = 1 + h1(i * 13) * 1.8;
    ctx.fillStyle = '#fff2d0';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** The star at the impact: a cartoon burst between the handle's tip and the toes, white-hot at its heart, inked. */
function star(ctx: Ctx): void {
  const [x, y] = HIT;
  ctx.save();
  ctx.lineJoin = 'round';
  const burst = (r0: number, r1: number, n: number, rot: number): Path2D => {
    const p = new Path2D();
    for (let k = 0; k < n * 2; k++) {
      const a = rot + (k / (n * 2)) * TAU;
      const r = k % 2 ? r0 : r1 * (0.85 + 0.3 * h1(k + n));
      if (k) p.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.9);
      else p.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.9);
    }
    p.closePath();
    return p;
  };
  const outer = burst(10, 26, 8, 0.2);
  ctx.fillStyle = '#ffb030';
  ctx.fill(outer);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke(outer);
  const inner = burst(6, 15, 8, 0.4);
  ctx.fillStyle = '#fff4b0';
  ctx.fill(inner);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, TAU);
  ctx.fill();
  // impact lines flying off it
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.2;
  for (const [a, r0, r1] of [
    [-2.4, 30, 42],
    [-1.6, 31, 44],
    [2.5, 29, 39],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
    ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.restore();
}

/** Speed lines behind the pin (it came rolling in from the right): arcs off its back. */
function speed(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const [dy, len, w] of [
    [-24, 46, 3],
    [-6, 62, 3.4],
    [14, 40, 2.6],
  ] as const) {
    const x0 = HR[0] + 6;
    const y0 = HR[1] + dy;
    ctx.strokeStyle = rgba('#fff0d0', 0.8);
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + len, y0 + len * 0.2);
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the foot ———

/** Bob in the doorway, lit from our side: a soft cream key from the front left, the doorway's dark behind him, the
 *  sun's gold rim down his right side and the floury ground's warm bounce under him; his leg fading into the dark
 *  of the doorway well below the lintel. */
const LIGHT: FootLight = {
  key: { from: [-0.75, -0.45], lit: '#fffaf0', shade: '#8e7eac' },
  wash: '#f8eef0',
  bounce: { col: '#ffb070', a: 0.25, h: 0.2 },
  rims: [
    { from: [1, -0.15], col: '#ffd080', a: 1, w: 4 },
    { from: [0.4, -1], col: '#ffe0a0', a: 0.5, w: 2.5 },
  ],
  fade: [400, 300],
};

const footC = C.slot<LitFoot>();
function footAt(): LitFoot {
  if (footC.v) return footC.v;
  return (footC.v = litFoot(FOOT.id, STANCES.struck.pose, FOOT.w, { leg: 150, light: LIGHT, res: 2, flip: true }));
}

function foot(ctx: Ctx): void {
  const f = footAt();
  const stance = { tilt: FOOT.tilt, sx: 1, sy: 1, lift: FOOT.lift };
  // its shadow on the step: thrown towards us, lifted off (only its heel touches)
  L.contact(ctx, FOOT.x + 8, FOOT.y + 2, FOOT.w * 0.36, 5, 0.9);
  // a bold ink outline: the foot's silhouette stamped round it
  const [sc, sx] = makeCanvas(f.canvas.width, f.canvas.height);
  sx.drawImage(f.canvas, 0, 0);
  sx.globalCompositeOperation = 'source-in';
  sx.fillStyle = INK;
  sx.fillRect(0, 0, f.canvas.width, f.canvas.height);
  const inked: LitFoot = { ...f, canvas: sc };
  for (let a = 0; a < 12; a++) {
    drawLitFoot(ctx, inked, stance, FOOT.x + Math.cos((a / 12) * TAU) * 2.7, FOOT.y + Math.sin((a / 12) * TAU) * 2.7, FOOT.w);
  }
  drawLitFoot(ctx, f, stance, FOOT.x, FOOT.y, FOOT.w);
  sc.width = sc.height = 0;
  // knocked back: two motion arcs off its far side
  ctx.save();
  ctx.strokeStyle = rgba('#f0e0f0', 0.75);
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (const [r, a0, a1] of [
    [84, 3.55, 4.1],
    [96, 3.6, 4.05],
  ] as const) {
    ctx.beginPath();
    ctx.arc(FOOT.x + 10, FOOT.y - 40, r, a0, a1);
    ctx.stroke();
  }
  ctx.restore();
}

export const ROLLING_CARD: CardSceneSpec = {
  id: 'rolling',
  frame: 'window',
  motion: 'still',
  focus: { x: 296, y: 184, r: 118 },
  budget: 1.5 * 1048576,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'foot', draw: (ctx) => foot(ctx) },
    { id: 'pin', draw: (ctx) => pin(ctx) },
    {
      id: 'fx',
      draw: (ctx) => {
        speed(ctx);
        flour(ctx);
        star(ctx);
      },
    },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.25, cool: 0.3, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.45, 0.4),
};

registerCardScene(ROLLING_CARD);
