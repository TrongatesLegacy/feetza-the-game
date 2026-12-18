// Oregano Overdrive's card (Common: a still; Common batch 4, the gate's OO2, the still). The card fills the super meter
// faster, so the picture is a meter being filled with oregano: in an apothecary's back room a copper alembic distils
// oregano, and one fat glowing green drop is falling from its beak into a peel-shaped flask (a round body, the blade,
// on a long neck, the handle) already half full of green light, graduated up its side like a gauge. No foot.
//
// Lit with the kit's lighting pass (keyLight): the one light is the oregano spirit in the flask, a saturated green, its
// heart low in the liquid. It makes the flask the brightest thing (the liquid glowing from within, its surface a lit
// disc with the last drop's ripples, the glass's thick edge, its highlights), lights the falling drop, rims the
// alembic's hammered copper in green on its side towards the flask (its own warm colour in the dark, a hot glint, the
// spirit lamp's small flame warming its underside) and picks the jars on the dark shelves out in green rims; the room
// falls away into a bottle-green dark.
//
// Far to near: the back room's shelving (boards, two shelves), its jars and bottles and hanging bunches of herbs,
// dulled into the dark; the bench (only a strip at the foot: its waxed top and its near edge); the alembic on the left
// (pixel by pixel: its pot on an iron trivet over a spirit lamp, its onion-domed helm; its beak reaching out to the right
// over the flask); the flask in its cork ring (pixel by pixel: the liquid, its surface, the empty glass above, the thick
// glass edge), its neck and lip, its gauge with a red flag at the top mark; the oregano leaves and bubbles in the
// liquid, the fizz over it; a sprig of oregano on the bench; the drop on its way down and the bead left on the beak's
// tip. All still (a Common has no motion: the shop's pop on buy is shared code).
//
// Scale: the flask (body, neck and the drop over it) stands about 85% of the clear band's height; its body is the
// biggest form, about 190 across and 150 high.

import { type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { glowAt } from '../../art/scene/kit';
import { type RGB, add3, fbm, hex, lerp3, mul3, pixels, put, smooth, vnoise } from '../../art/scene/pixels';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#04100a';

// ——— the flask ———

/** The flask's body: a flattened globe, wider than tall like a peel's round blade (its centre and half-axes); the
 *  liquid's surface (y) and its ellipse's squash. */
const FX = 290;
const FY = 188;
const RX = 96;
const RY = 74;
const SURF = 186;
const SQ = 0.2;
/** The neck: its half-width and its lip's top (y); it meets the body at NECK_FOOT. */
const NW = 14;
const LIP = 80;
/** The drop, falling: its centre and radius (a teardrop, its tip up). */
const DROP: [number, number] = [FX - 1, 67];
const DROP_R = 10.5;
/** The beak's tip, where the drop came from. */
const TIP: [number, number] = [FX - 3, 38];
/** The bench: its top's back edge and its near edge (y). */
const BENCH_TOP = 238;
const BENCH_EDGE = 266;

/** The one light: the green spirit in the flask, its heart low in the liquid. */
const L = keyLight({ x: FX, y: FY + 22, col: '#78ff3a', reach: 250, dark: '#03100c', fill: '#163a3c', hot: '#f2ffd0', rimCol: '#d0ff9a' });
/** The spirit lamp's flame under the alembic's pot: the copper's warm rim. */
const FLAME: [number, number] = [82, 236];

/** The surface's ellipse half-width at the surface's height. */
const SW = RX * Math.sqrt(1 - ((SURF - FY) / RY) ** 2);
const SH = SW * SQ;

/** Oregano leaves suspended in the liquid: centre, half-length, angle, depth (0 near … 1 far). */
const LEAVES: [number, number, number, number, number][] = [
  [248, 226, 9, 0.6, 0.2],
  [330, 210, 8, -0.9, 0.6],
  [304, 244, 8.5, 2.4, 0.3],
  [222, 204, 6.5, 1.4, 0.8],
  [330, 246, 7, 0.3, 0.4],
  [276, 202, 6, -0.4, 0.9],
];

/** The flask's body pixel by pixel. */
function bodyPx(x: number, y: number, o: Float32Array): void {
  const dx = x - FX;
  const dy = y - FY;
  const nx = dx / RX;
  const ny = dy / RY;
  const t = Math.hypot(nx, ny);
  if (t > 1) return;
  const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
  const fres = (1 - nz) ** 2;
  // where the line of sight meets the liquid: the surface's ellipse, its front half lower on the card
  const ex = dx / SW;
  const ellY = ex * ex < 1 ? SH * Math.sqrt(1 - ex * ex) : 0;
  const inSurf = ex * ex < 1 && y > SURF - ellY && y < SURF + ellY;
  const inLiquid = !inSurf && y >= SURF + (ex * ex < 1 ? ellY : 0) - 0.01 && (ex * ex < 1 || y > SURF);
  let c: RGB;
  if (inLiquid) {
    // the spirit glowing from within: a white-lime heart low in it, a saturated green, a deep green at the glass
    const h = Math.hypot(dx / RX, ((y - (FY + 24)) / RY) * 1.3) / 0.9;
    const glow = Math.exp(-h * h * 3);
    c = lerp3(hex('#04280a'), hex('#22a01e'), smooth(1, 0.3, h));
    c = lerp3(c, hex('#9cff40'), glow * 0.85);
    c = lerp3(c, hex('#f0ffb8'), Math.exp(-h * h * 9) * 0.6);
    // swirls of the oil and the light through it (caustic threads)
    const sw = fbm(x * 0.05 + 3, y * 0.07, 3);
    const th = Math.abs(Math.sin((x * 0.11 + y * 0.05 + sw * 6) * 1.3));
    c = add3(c, hex('#d8ff8a'), 0.22 * smooth(0.12, 0, th) * (0.4 + glow));
    c = mul3(c, 0.88 + 0.22 * sw);
    // the liquid falls darker just under its surface (the meniscus' shadow) and towards the glass
    c = mul3(c, 1 - 0.25 * smooth(8, 0, y - (SURF + ellY)) * (1 - glow));
  } else if (inSurf) {
    // the surface seen from a little above: lit from below, the last drop's ripples round where it fell
    const sy = (y - SURF) / SH;
    const rr = Math.hypot(ex, sy);
    c = lerp3(hex('#9cff50'), hex('#3cb828'), smooth(0.2, 1, rr));
    const ripple = Math.sin(rr * 26 - 1.2) * Math.exp(-rr * 2.2);
    c = add3(c, hex('#f0ffc0'), Math.max(0, ripple) * 0.65);
    c = mul3(c, 1 + Math.min(0, ripple) * 0.35);
    // the back glass mirrored in the far half of the surface
    c = add3(c, hex('#e8ffd0'), 0.35 * smooth(-0.2, -0.9, sy) * smooth(1, 0.6, Math.abs(ex)));
  } else {
    // above the liquid: the empty flask, the dark room through it, its far wall lit green from the liquid below
    const k = smooth(SURF - 60, SURF - 2, y);
    c = lerp3(hex('#020a06'), hex('#1e5a20'), k * 0.75);
    c = add3(c, hex('#8cff60'), 0.3 * smooth(SURF - 16, SURF - 1, y) * (1 - Math.abs(nx)));
    // the shelves behind, warped and dimmed by the glass
    c = mul3(c, 0.88 + 0.24 * fbm(x * 0.03 - nx * 4, y * 0.03, 2));
  }
  // the thick glass edge: a darker band, the liquid's light refracted bright along its inner face
  const edge = smooth(0.86, 0.95, t);
  if (edge > 0) {
    const inner = Math.exp(-(((t - 0.875) / 0.018) ** 2));
    c = lerp3(c, mul3(c, 0.32), edge);
    c = add3(c, hex('#e0ffb0'), inner * (inLiquid ? 0.75 : 0.3));
    c = add3(c, hex('#8ad8c0'), fres * 0.45 * (1 - (inLiquid ? 0.5 : 0)));
  }
  // the liquid's glow lighting the glass from inside on the lower half
  if (y > SURF) c = add3(c, hex('#4aff30'), 0.18 * smooth(0.7, 1, t));
  put(o, c);
}

/** The flask's body's ink outline, as a path (it clips and strokes). */
const BODY = new Path2D();
BODY.ellipse(FX, FY, RX, RY, 0, 0, TAU);

/** Where the neck's walls meet the body's top (y). */
const NECK_FOOT = FY - RY * Math.sqrt(1 - (NW / RX) ** 2);

/** The neck: a glass tube from the body up to the lip, empty, its walls thick bands, the liquid's light coming up it;
 *  drawn over the body's top, its walls flaring into the body's shoulder. */
function neck(ctx: Ctx): void {
  const top = LIP + 4;
  const foot = NECK_FOOT + 2;
  const F = 9;
  const shape = new Path2D();
  shape.moveTo(FX - NW, top);
  shape.lineTo(FX - NW, foot - F);
  shape.quadraticCurveTo(FX - NW, foot, FX - NW - F * 1.6, foot + 1.5);
  shape.lineTo(FX + NW + F * 1.6, foot + 1.5);
  shape.quadraticCurveTo(FX + NW, foot, FX + NW, foot - F);
  shape.lineTo(FX + NW, top);
  shape.closePath();
  ctx.save();
  const g = ctx.createLinearGradient(FX - NW, 0, FX + NW, 0);
  g.addColorStop(0, '#0a2214');
  g.addColorStop(0.18, '#18402a');
  g.addColorStop(0.5, '#0c2818');
  g.addColorStop(0.82, '#20502a');
  g.addColorStop(1, '#0a1e12');
  ctx.fillStyle = g;
  ctx.fill(shape);
  const up = ctx.createLinearGradient(0, foot + 2, 0, top);
  up.addColorStop(0, rgba('#7cff4a', 0.6));
  up.addColorStop(0.5, rgba('#7cff4a', 0.16));
  up.addColorStop(1, rgba('#7cff4a', 0.06));
  ctx.fillStyle = up;
  ctx.fill(shape);
  // the walls' inner faces, a bright refracted line each side; a long white highlight down its left, a faint one right
  ctx.fillStyle = rgba('#c8ff90', 0.6);
  ctx.fillRect(FX - NW + 3, top, 1.4, foot - top - 4);
  ctx.fillRect(FX + NW - 4.4, top, 1.4, foot - top - 4);
  ctx.fillStyle = rgba('#ffffff', 0.92);
  ctx.fillRect(FX - NW + 5.5, top + 4, 2.6, foot - top - 10);
  ctx.fillStyle = rgba('#ffffff', 0.25);
  ctx.fillRect(FX + NW - 8, top + 8, 1.6, foot - top - 18);
  // the outline: the walls and their fillets (not across the foot, where it opens into the body)
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(FX - NW, top);
  ctx.lineTo(FX - NW, foot - F);
  ctx.quadraticCurveTo(FX - NW, foot, FX - NW - F * 1.6, foot + 1.5);
  ctx.moveTo(FX + NW, top);
  ctx.lineTo(FX + NW, foot - F);
  ctx.quadraticCurveTo(FX + NW, foot, FX + NW + F * 1.6, foot + 1.5);
  ctx.stroke();
  ctx.restore();
}

/** The lip: a rolled glass ring round the neck's mouth, its far side and the dark mouth, then its near side. */
function lip(ctx: Ctx, front: boolean): void {
  const rx = NW + 5;
  const ry = 4.5;
  const y = LIP + 4;
  ctx.save();
  if (!front) {
    ctx.fillStyle = '#04120a';
    ctx.beginPath();
    ctx.ellipse(FX, y, rx - 3, ry - 1.5, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.ellipse(FX, y, rx, ry, 0, Math.PI, TAU);
    ctx.stroke();
    ctx.strokeStyle = '#7ab888';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(FX, y, rx, ry, 0, 0, Math.PI);
    ctx.stroke();
    ctx.strokeStyle = '#d8ffc8';
    ctx.lineWidth = 3.4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(FX - rx * 0.55, y + ry * 0.75, 4, 1.3, -0.25, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** The gauge's ticks: how many, the lowest's y and the step between them. */
const GAUGE_N = 5;
const GAUGE_Y0 = FY + 48;
const GAUGE_STEP = 24;

/** The gauge up the body's right side: graduations bent round the sphere, the top one marked. */
function gauge(ctx: Ctx): void {
  ctx.save();
  ctx.clip(BODY);
  ctx.lineCap = 'round';
  let end = 0;
  for (let i = 0; i < GAUGE_N; i++) {
    const y = GAUGE_Y0 - i * GAUGE_STEP;
    const half = RX * Math.sqrt(Math.max(0, 1 - ((y - FY) / RY) ** 2));
    const x0 = FX + half * 0.5;
    const x1 = x0 + 22 * (0.6 + 0.4 * (half / RX));
    end = x1;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.quadraticCurveTo((x0 + x1) / 2, y + 2, x1, y + 0.6);
    ctx.stroke();
    ctx.strokeStyle = y > SURF ? '#ffffff' : '#d0e8d4';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }
  ctx.restore();
  // the top mark: a red flag on a pin at the gauge's head (the meter's full)
  const y = GAUGE_Y0 - (GAUGE_N - 1) * GAUGE_STEP;
  const x = end - 3;
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y - 14);
  ctx.lineTo(x + 16, y - 9);
  ctx.lineTo(x, y - 3);
  ctx.closePath();
  ctx.fillStyle = '#e0301e';
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = rgba('#ffb0a0', 0.8);
  ctx.fillRect(x + 2, y - 12, 7, 1.6);
  ctx.beginPath();
  ctx.moveTo(x, y - 15);
  ctx.lineTo(x, y + 2);
  ctx.stroke();
  ctx.restore();
}

/** The glass's highlights over the body: one long curved window stripe on its upper left, a hot spot, a green rim
 *  low on its right where the light comes back off the bench, the ink outline. */
function glassFront(ctx: Ctx): void {
  ctx.save();
  ctx.save();
  ctx.clip(BODY);
  // the long curved highlight: a hard core in a soft sheen
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba('#ffffff', 0.22);
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.ellipse(FX, FY, RX - 14, RY - 13, 0, Math.PI * 1.02, Math.PI * 1.4);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.95);
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.ellipse(FX, FY, RX - 14, RY - 13, 0, Math.PI * 1.06, Math.PI * 1.36);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(FX - RX * 0.2, FY - RY * 0.7, 5.5, 3, -0.3, 0, TAU);
  ctx.fill();
  // the bounce off the bench, a lime rim along the lower right
  ctx.strokeStyle = rgba('#d8ff9a', 0.7);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(FX, FY, RX - 4, RY - 4, 0, Math.PI * 0.08, Math.PI * 0.42);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.4;
  ctx.stroke(BODY);
  ctx.restore();
}

/** The cork ring the flask sits in (its back half under the body, its front over it). */
function cork(ctx: Ctx, front: boolean): void {
  const y = FY + RY - 6;
  const rx = 62;
  const ry = 12;
  ctx.save();
  ctx.beginPath();
  if (front) {
    ctx.ellipse(FX, y, rx, ry, 0, 0, Math.PI);
    ctx.ellipse(FX, y - 2, rx - 14, ry - 4, 0, Math.PI, 0, true);
  } else {
    ctx.ellipse(FX, y, rx, ry, 0, Math.PI, TAU);
  }
  ctx.closePath();
  const g = ctx.createLinearGradient(0, y - ry, 0, y + ry);
  g.addColorStop(0, '#c89a5a');
  g.addColorStop(0.5, '#8a5e30');
  g.addColorStop(1, '#3a2410');
  ctx.fillStyle = g;
  ctx.fill();
  // the cork's speckle
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 70; i++) {
    const a = (i * 2.39996) % TAU;
    const rr = 0.55 + 0.45 * ((i * 0.618) % 1);
    ctx.fillStyle = rgba(i % 3 ? '#2a1808' : '#e8c890', 0.55);
    ctx.fillRect(FX + Math.cos(a) * rx * rr, y + Math.sin(a) * ry * rr, 1.6, 1.2);
  }
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  if (front) {
    // the liquid's glow on its top face
    ctx.strokeStyle = rgba('#a8ff60', 0.75);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(FX, y - 1, rx - 3, ry - 2.5, 0, 0.25, Math.PI - 0.25);
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the room ———

/** The back wall: dark boards behind the shelving. */
function wallPx(x: number, y: number, o: Float32Array): void {
  const board = Math.floor((x + 8) / 46);
  const bx = (x + 8) % 46;
  let c: RGB = lerp3(hex('#221e14'), hex('#2e281a'), vnoise(board * 3.1, 0.5));
  c = mul3(c, 0.8 + 0.3 * fbm(board * 7 + x * 0.02, y * 0.09, 3));
  c = mul3(c, 0.88 + 0.12 * Math.sin(y * 0.3 + board + fbm(x * 0.1, y * 0.02, 2) * 4));
  if (bx < 2) c = mul3(c, 0.35);
  put(o, c);
}

/** A shelf's plank across the room: its lit front edge and the shadow under it. */
function shelf(ctx: Ctx, y: number): void {
  ctx.save();
  const g = ctx.createLinearGradient(0, y, 0, y + 9);
  g.addColorStop(0, '#6a5434');
  g.addColorStop(0.3, '#3e2e1a');
  g.addColorStop(1, '#1e160c');
  ctx.fillStyle = g;
  ctx.fillRect(0, y, W, 9);
  ctx.fillStyle = rgba('#000000', 0.45);
  ctx.fillRect(0, y + 9, W, 7);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-2, y, W + 4, 9);
  ctx.restore();
}

type JarKind = 'jar' | 'bottle' | 'pot';
/** The jars and bottles on the shelves: x (centre), the shelf's y, width, height, kind, colour. */
const JARS: [number, number, number, number, JarKind, string][] = [
  [26, 112, 30, 44, 'jar', '#8a5a2a'],
  [62, 112, 22, 52, 'bottle', '#2a5a6a'],
  [408, 112, 30, 40, 'pot', '#d8d0b8'],
  [444, 112, 24, 56, 'bottle', '#6a3a1a'],
  [480, 112, 34, 44, 'jar', '#3a6a3a'],
  [522, 112, 26, 50, 'bottle', '#2a3a6a'],
  [420, 206, 22, 50, 'bottle', '#3a6a5a'],
  [458, 206, 34, 36, 'pot', '#c8c0a8'],
  [500, 206, 26, 54, 'bottle', '#5a2a2a'],
  [540, 206, 30, 44, 'jar', '#6a6a2a'],
  [190, 112, 26, 40, 'jar', '#5a3a1a'],
  [222, 112, 20, 48, 'bottle', '#2a4a3a'],
];

/** A jar or bottle standing on a shelf at (x, base): glass or glazed body, a cork or lid, a paper label. */
function jar(c: Ctx, x: number, base: number, w: number, h: number, kind: JarKind, col: string): void {
  const top = base - h;
  c.save();
  c.beginPath();
  if (kind === 'bottle') {
    const nw = w * 0.22;
    c.moveTo(x - w / 2, base);
    c.lineTo(x - w / 2, top + h * 0.42);
    c.quadraticCurveTo(x - w / 2, top + h * 0.26, x - nw, top + h * 0.2);
    c.lineTo(x - nw, top + 4);
    c.lineTo(x + nw, top + 4);
    c.lineTo(x + nw, top + h * 0.2);
    c.quadraticCurveTo(x + w / 2, top + h * 0.26, x + w / 2, top + h * 0.42);
    c.lineTo(x + w / 2, base);
  } else if (kind === 'pot') {
    c.moveTo(x - w * 0.42, base);
    c.quadraticCurveTo(x - w * 0.6, top + h * 0.5, x - w * 0.4, top + 8);
    c.lineTo(x + w * 0.4, top + 8);
    c.quadraticCurveTo(x + w * 0.6, top + h * 0.5, x + w * 0.42, base);
  } else {
    c.roundRect(x - w / 2, top + 7, w, h - 7, 4);
  }
  c.closePath();
  const g = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, col);
  g.addColorStop(0.35, mixRgb(col, '#ffffff', 0.25));
  g.addColorStop(1, mixRgb(col, '#000000', 0.55));
  c.fillStyle = g;
  c.fill();
  c.lineWidth = 2;
  c.strokeStyle = INK;
  c.stroke();
  // a highlight stripe and a paper label
  c.fillStyle = rgba('#ffffff', 0.35);
  c.fillRect(x - w * 0.3, top + h * 0.45, 2, h * 0.4);
  c.fillStyle = '#c8b88a';
  const lh = Math.min(14, h * 0.3);
  c.fillRect(x - w * 0.36, base - h * 0.5, w * 0.72, lh);
  c.strokeStyle = rgba('#2a1a0a', 0.8);
  c.lineWidth = 1;
  c.strokeRect(x - w * 0.36, base - h * 0.5, w * 0.72, lh);
  c.fillStyle = rgba('#3a2a1a', 0.7);
  c.fillRect(x - w * 0.24, base - h * 0.5 + lh * 0.35, w * 0.48, 1.4);
  c.fillRect(x - w * 0.18, base - h * 0.5 + lh * 0.65, w * 0.36, 1.2);
  // its stopper: a cork for a bottle, a lid with a knob for a jar or a pot
  c.fillStyle = kind === 'bottle' ? '#8a6a40' : mixRgb(col, '#000000', 0.3);
  c.strokeStyle = INK;
  c.lineWidth = 1.6;
  if (kind === 'bottle') {
    c.fillRect(x - w * 0.2, top - 2, w * 0.4, 8);
    c.strokeRect(x - w * 0.2, top - 2, w * 0.4, 8);
  } else {
    c.beginPath();
    c.roundRect(x - w * 0.46, top + 2, w * 0.92, 7, 2);
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(x, top + 1, 3.2, 0, TAU);
    c.fill();
    c.stroke();
  }
  c.restore();
}

/** Two '#rrggbb' colours mixed. */
function mixRgb(a: string, b: string, t: number): string {
  const c = lerp3(hex(a), hex(b), t);
  return `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
}

/** Bunches of dried herbs hanging from the top shelf's underside, upside down, in silhouette. */
function bunches(ctx: Ctx): void {
  ctx.save();
  for (const [x, len] of [
    [150, 34],
    [368, 30],
    [512, 36],
  ] as const) {
    ctx.strokeStyle = '#3a2a14';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, 121);
    ctx.lineTo(x, 130);
    ctx.stroke();
    for (let i = 0; i < 9; i++) {
      const a = (i / 8 - 0.5) * 0.9;
      ctx.strokeStyle = i % 2 ? '#3a5a22' : '#5a7a30';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x, 130);
      ctx.quadraticCurveTo(x + Math.sin(a) * len * 0.4, 130 + len * 0.5, x + Math.sin(a) * len * 0.55, 130 + len * Math.cos(a));
      ctx.stroke();
    }
    ctx.fillStyle = '#7a4a2a';
    ctx.fillRect(x - 3, 128, 6, 4);
  }
  ctx.restore();
}

// ——— the alembic ———

/** The alembic is drawn this far right of where its shapes are written (so the 1.3:1 crop keeps more of it). */
const AX = 24;
/** The pot (the cucurbit): its belly's centre and half-axes, on the card. */
const POT = { x: 52 + AX, y: 162, rx: 72, ry: 54 };
/** The helm (the onion dome): its axis (x), its finial's top and its collar (y), its widest half-width. */
const HELM = { x: 56 + AX, top: 18, foot: 96, w: 46 };
/** The helm's half-width at y: an onion, swelling from the finial to its widest low down, tucking in at the collar. */
const helmW = (y: number): number => {
  const t = (y - HELM.top) / (HELM.foot - HELM.top);
  if (t <= 0 || t > 1) return 0;
  return HELM.w * Math.sin(Math.min(1, t / 0.78) * Math.PI * 0.5) ** 0.9 * (1 - 0.1 * smooth(0.8, 1, t));
};

/** Hammered copper at (x, y) with the form's normal (nx, ny), in the dark: its own dark body colour, a dim sheen
 *  from the room above, a hard green rim and specular on the side towards the flask, a warm rim from the spirit lamp
 *  below; the dimples bend the normal so the highlights break up as beaten metal does. */
function copperAt(x: number, y: number, nx: number, ny: number): RGB {
  const e = 1;
  // the dimples: a smooth bumpy field (two octaves of noise), its slope bending the normal
  const bump = (u: number, v: number): number => fbm(u * 0.16, v * 0.16, 2);
  const hx = (bump(x + e, y) - bump(x - e, y)) * 0.9;
  const hy = (bump(x, y + e) - bump(x, y - e)) * 0.9;
  let mx = nx + hx;
  let my = ny + hy;
  const l = Math.hypot(mx, my);
  if (l > 0.99) {
    mx *= 0.99 / l;
    my *= 0.99 / l;
  }
  const mz = Math.sqrt(Math.max(0, 1 - mx * mx - my * my));
  // towards the flask (right, a little down) and towards the lamp (below)
  const gx = 0.96;
  const gy = 0.28;
  const ng = mx * gx + my * gy;
  let c: RGB = lerp3(hex('#2a0e06'), hex('#6a2c12'), smooth(-0.6, 0.6, -my * 0.6 - mx * 0.2 + mz * 0.5));
  // the room's dim sheen across the top of each form
  c = add3(c, hex('#c87848'), 0.35 * smooth(0.2, 0.8, -my) * mz);
  // the flask's light: a broad olive-copper glow on the side towards it, a hard green rim at the edge
  c = add3(c, hex('#a8a030'), 0.45 * smooth(0.1, 0.8, ng) * mz);
  c = add3(c, hex('#a8ff60'), smooth(0.55, 0.75, ng * (1 - mz * 0.6)) * 0.95);
  // its hard specular: a small hot green-white glint
  const hz = 0.55;
  const hl = Math.hypot(gx, gy, hz + 1);
  const spec = Math.max(0, (mx * gx + my * gy + mz * (hz + 1)) / hl) ** 36;
  c = add3(c, hex('#f0ffd8'), spec * 1.1);
  // the lamp's warm rim along the underside
  c = add3(c, hex('#ff9a40'), smooth(0.5, 0.8, my * (1 - mz * 0.5)) * 0.8 * smooth(80, 20, Math.abs(x - FLAME[0])));
  // patina in the dimples' hollows
  c = lerp3(c, hex('#22302a'), 0.2 * smooth(0.62, 0.8, fbm(x * 0.05 + 9, y * 0.05, 3)));
  return c;
}

function potPx(x: number, y: number, o: Float32Array): void {
  const nx = (x - POT.x) / POT.rx;
  const ny = (y - POT.y) / POT.ry;
  const t = nx * nx + ny * ny;
  if (t > 1) return;
  let c = copperAt(x, y, nx * 0.96, ny * 0.96);
  // the riveted band round its shoulder: a darker strap
  const band = Math.abs(y - (POT.y - 26 + 12 * Math.sqrt(Math.max(0, 1 - (nx / 0.9) ** 2)) - 12));
  if (band < 3) c = mul3(c, 0.55);
  put(o, c);
}

function helmPx(x: number, y: number, o: Float32Array): void {
  const w = helmW(y);
  if (w <= 0 || Math.abs(x - HELM.x) > w) return;
  const nx = (x - HELM.x) / (w + 0.01);
  // the onion's surface tilts up towards the finial
  const t = (y - HELM.top) / (HELM.foot - HELM.top);
  const ny = -0.55 * (1 - smooth(0.1, 0.78, t)) + 0.2 * smooth(0.82, 1, t);
  put(o, copperAt(x, y, nx * Math.sqrt(1 - ny * ny) * 0.97, ny));
}

/** The pot's and the helm's ink, the pot's neck, its band's rivets, the helm's collar and finial, the beak. */
function alembicInk(ctx: Ctx): void {
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.ellipse(POT.x, POT.y, POT.rx, POT.ry, 0, 0, TAU);
  ctx.stroke();
  // the band's rivets (the end ones would sit off the pot's curve, so not those)
  ctx.fillStyle = '#ffc890';
  for (let i = 2; i < 9; i++) {
    const a = 0.15 + (i / 10) * (Math.PI - 0.3);
    const nx = Math.cos(a) * 0.9;
    ctx.beginPath();
    ctx.arc(POT.x + nx * POT.rx, POT.y - 38 + 12 * Math.sin(a), 1.7, 0, TAU);
    ctx.fill();
  }
  // the helm's outline (its sides traced from its profile)
  ctx.beginPath();
  for (let y = HELM.top; y <= HELM.foot; y += 2) ctx.lineTo(HELM.x - helmW(y), y);
  for (let y = HELM.foot; y >= HELM.top; y -= 2) ctx.lineTo(HELM.x + helmW(y), y);
  ctx.closePath();
  ctx.stroke();
  // the collar, the neck below it, the finial
  const collar = ctx.createLinearGradient(HELM.x - 48, 0, HELM.x + 48, 0);
  collar.addColorStop(0, '#2a0e04');
  collar.addColorStop(0.55, '#a85a2a');
  collar.addColorStop(0.85, '#d8ff9a');
  collar.addColorStop(1, '#3a1608');
  ctx.fillStyle = collar;
  ctx.beginPath();
  ctx.roundRect(HELM.x - 48, HELM.foot - 4, 96, 9, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(HELM.x - 22, HELM.foot + 5, 44, POT.y - POT.ry - HELM.foot - 3);
  ctx.strokeRect(HELM.x - 22, HELM.foot + 5, 44, POT.y - POT.ry - HELM.foot - 3);
  ctx.fillStyle = '#c8682a';
  ctx.beginPath();
  ctx.arc(HELM.x, HELM.top - 2, 5, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff0d8';
  ctx.fillRect(HELM.x - 2.5, HELM.top - 5, 2, 2);
  ctx.restore();
  beak(ctx);
}

/** The beak: a tapering copper tube from the helm's shoulder out to its tip over the flask (rising a little), lit along its top edge
 *  (green towards the flask), a band at its joint. */
function beak(ctx: Ctx): void {
  const x0 = HELM.x + 34;
  const y0 = 58;
  const [x1, y1] = TIP;
  const ang = Math.atan2(y1 - y0, x1 - x0);
  const len = Math.hypot(x1 - x0, y1 - y0);
  ctx.save();
  ctx.translate(x0, y0);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(-6, -9);
  ctx.lineTo(len, -3.2);
  ctx.lineTo(len, 3.2);
  ctx.lineTo(-6, 10);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -9, 0, 10);
  g.addColorStop(0, '#2a0e04');
  g.addColorStop(0.3, '#a8501e');
  g.addColorStop(0.5, '#e89a5a');
  g.addColorStop(0.7, '#6a280c');
  g.addColorStop(1, '#1e0804');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.stroke();
  // its lit top edge, warm by the helm, green by the flask; a hard white streak along its middle
  const e = ctx.createLinearGradient(0, 0, len, 0);
  e.addColorStop(0, rgba('#ffb070', 0.6));
  e.addColorStop(1, rgba('#d8ff9a', 1));
  ctx.strokeStyle = e;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(2, -6.4);
  ctx.lineTo(len - 2, -1.8);
  ctx.stroke();
  ctx.strokeStyle = rgba('#fff4e0', 0.8);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(len * 0.3, -1.2);
  ctx.lineTo(len * 0.85, 0.2);
  ctx.stroke();
  // the joint's band
  ctx.fillStyle = '#5a220a';
  ctx.fillRect(len * 0.22, -8, 6, 16.5);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(len * 0.22, -8, 6, 16.5);
  ctx.restore();
}

/** The trivet and the spirit lamp under the pot: a small blue-and-gold flame (crisp, not a glow), a glass font. */
function burner(ctx: Ctx): void {
  const [x, y] = FLAME;
  ctx.save();
  // the trivet: three iron legs from under the pot's belly to the bench (the third behind, clear of the flame)
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  for (const [x0, x1] of [
    [POT.x - 50, POT.x - 62],
    [POT.x + 50, POT.x + 62],
    [POT.x - 22, POT.x - 26],
  ] as const) {
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(x0, POT.y + 36);
    ctx.lineTo(x1, BENCH_TOP + 18);
    ctx.stroke();
    ctx.strokeStyle = '#3a3a3a';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.strokeStyle = INK;
  }
  // the lamp's font
  ctx.beginPath();
  ctx.ellipse(x, y + 22, 18, 10, 0, 0, TAU);
  ctx.fillStyle = '#2a4a3a';
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#5a5a5a';
  ctx.fillRect(x - 4, y + 8, 8, 8);
  ctx.strokeRect(x - 4, y + 8, 8, 8);
  // the flame
  ctx.beginPath();
  ctx.moveTo(x, y - 14);
  ctx.quadraticCurveTo(x + 7, y - 2, x + 4, y + 7);
  ctx.quadraticCurveTo(x, y + 10, x - 4, y + 7);
  ctx.quadraticCurveTo(x - 7, y - 2, x, y - 14);
  ctx.fillStyle = '#ffb040';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x, y - 5);
  ctx.quadraticCurveTo(x + 3.5, y + 2, x + 2, y + 7);
  ctx.lineTo(x - 2, y + 7);
  ctx.quadraticCurveTo(x - 3.5, y + 2, x, y - 5);
  ctx.fillStyle = '#4a8aff';
  ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, x, y - 2, 26, '#ff8a30', 0.35);
  ctx.restore();
}

// ——— the drop, the fizz, the sprig ———

/** The drop: a fat teardrop glowing green-white, its tip up, a crisp streak above it; the bead left on the beak's tip. */
function drop(ctx: Ctx): void {
  const [x, y] = DROP;
  const r = DROP_R;
  ctx.save();
  // its streaks: two crisp short lines trailing beside its narrow tip (clear of the bead on the beak above)
  ctx.strokeStyle = rgba('#c8ff90', 0.55);
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 4.5, y - r * 1.8);
  ctx.lineTo(x - 4, y - r * 1.2);
  ctx.moveTo(x + 4.5, y - r * 1.65);
  ctx.lineTo(x + 4, y - r * 1.15);
  ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, x, y + 2, 34, '#78ff3a', 0.7);
  glowAt(ctx, x, y + 2, 14, '#e8ffb0', 0.5);
  ctx.globalCompositeOperation = 'source-over';
  const shape = new Path2D();
  shape.moveTo(x, y - r * 1.9);
  shape.bezierCurveTo(x + r * 0.35, y - r * 1.1, x + r, y - r * 0.4, x + r, y + r * 0.15);
  shape.arc(x, y + r * 0.15, r, 0, Math.PI);
  shape.bezierCurveTo(x - r, y - r * 0.4, x - r * 0.35, y - r * 1.1, x, y - r * 1.9);
  const g = ctx.createRadialGradient(x - 1, y + 2, 0, x, y, r * 1.4);
  g.addColorStop(0, '#fbffe8');
  g.addColorStop(0.35, '#c8ff6a');
  g.addColorStop(0.8, '#3ad02a');
  g.addColorStop(1, '#1a7a18');
  ctx.fillStyle = g;
  ctx.fill(shape);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke(shape);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.4, y - r * 0.2, 1.8, 3, 0.3, 0, TAU);
  ctx.fill();
  // the bead still hanging on the beak's tip
  const [tx, ty] = TIP;
  ctx.beginPath();
  ctx.arc(tx + 1, ty + 3.6, 3.4, 0, TAU);
  ctx.fillStyle = '#8aff4a';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(tx - 0.4, ty + 2.2, 1.2, 1.2);
  ctx.restore();
}

/** Bubbles rising through the liquid and the fizz over its surface: crisp rings and specks, not a haze; and the
 *  oregano leaves drifting in it, dark against the glow, each with its lit edge and midrib. */
function fizz(ctx: Ctx): void {
  ctx.save();
  ctx.clip(BODY);
  for (const [x, y, len, a, z] of LEAVES) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.globalAlpha = 1 - 0.55 * z;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.quadraticCurveTo(-len * 0.2, -len * 0.62, len, 0);
    ctx.quadraticCurveTo(-len * 0.2, len * 0.62, -len, 0);
    ctx.fillStyle = '#16501a';
    ctx.fill();
    ctx.strokeStyle = '#06200a';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.strokeStyle = rgba('#c8ff80', 0.75);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-len * 0.8, -1.2);
    ctx.quadraticCurveTo(-len * 0.1, -len * 0.5, len * 0.8, -0.6);
    ctx.stroke();
    ctx.strokeStyle = rgba('#7ad05a', 0.8);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-len * 0.9, 0);
    ctx.lineTo(len * 0.8, 0);
    ctx.stroke();
    ctx.restore();
  }
  const bub: [number, number, number][] = [
    [266, 240, 3.2],
    [272, 222, 2.4],
    [276, 206, 1.8],
    [314, 250, 2.8],
    [318, 230, 2.2],
    [312, 212, 1.6],
    [296, 230, 2],
    [242, 232, 2],
    [326, 226, 1.6],
  ];
  for (const [x, y, r] of bub) {
    ctx.strokeStyle = rgba('#f4ffd8', 0.9);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - r * 0.5, y - r * 0.6, 1, 1);
  }
  ctx.restore();
  // the fizz: bright specks jumping off the surface
  ctx.save();
  ctx.fillStyle = '#eaffc0';
  for (const [x, y, r] of [
    [270, 172, 1.4],
    [284, 164, 1.8],
    [304, 168, 1.3],
    [318, 160, 1.5],
    [296, 154, 1.1],
    [258, 178, 1.1],
  ] as const) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** A sprig of oregano lying on the bench by the flask: a stem, pairs of round leaves, lit green on their top. */
function sprig(c: Ctx): void {
  c.save();
  c.translate(372, 258);
  c.scale(1.3, 1.3);
  c.translate(-372, -258);
  c.strokeStyle = '#5a4a22';
  c.lineWidth = 2.8;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(372, 258);
  c.quadraticCurveTo(420, 248, 474, 250);
  c.stroke();
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const x = 378 + t * 92;
    const y = 257 - 9 * Math.sin(t * 1.6) + t * 2;
    const s = 9 - t * 3.5;
    for (const side of [-1, 1]) {
      c.save();
      c.translate(x, y);
      c.rotate(side * 1.1 + 0.25);
      c.beginPath();
      c.ellipse(0, -s, s * 0.66, s, 0, 0, TAU);
      c.fillStyle = side < 0 ? '#6ab042' : '#3e822c';
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 1.5;
      c.stroke();
      c.strokeStyle = rgba('#d8f8b0', 0.6);
      c.lineWidth = 0.9;
      c.beginPath();
      c.moveTo(0, -0.5);
      c.lineTo(0, -s * 1.6);
      c.stroke();
      c.restore();
    }
  }
  // a tiny tuft of flowers at its tip
  c.fillStyle = '#e8c8e0';
  for (const [dx, dy] of [[0, 0], [4, -3], [3, 3], [7, 0]] as const) {
    c.beginPath();
    c.arc(476 + dx, 249 + dy, 2.2, 0, TAU);
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 0.8;
    c.stroke();
  }
  c.restore();
}

// ——— the layers ———

function world(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: 0, w: W, h: H }, wallPx);
  shelf(ctx, 112);
  shelf(ctx, 206);
  for (const [x, base, w, h, kind, col] of JARS) {
    L.lit(ctx, { x: x - w / 2 - 4, y: base - h - 6, w: w + 8, h: h + 8 }, (c) => jar(c, x, base, w, h, kind, col), { a: 0.7, rim: 1, rimW: 2.2, shadeK: 1 });
  }
  bunches(ctx);
  L.surround(ctx, 1);
  L.bloom(ctx, 0.35, 90);
}

/** The bench's top (seen at a grazing angle, its grain running across) and its near edge, dark: only a strip. */
function benchPx(x: number, y: number, o: Float32Array): void {
  if (y < BENCH_TOP) return;
  let c: RGB;
  if (y < BENCH_EDGE) {
    const v = (y - BENCH_TOP) / (BENCH_EDGE - BENCH_TOP);
    c = lerp3(hex('#1a160e'), hex('#2e2416'), v);
    c = mul3(c, 0.75 + 0.4 * fbm(x * 0.012, y * 0.5, 3) + 0.12 * Math.sin(x * 0.05 + fbm(x * 0.02, y * 0.3, 2) * 8));
    // the flask's light mirrored in the waxed top under it
    c = add3(c, hex('#5aff30'), 0.5 * Math.exp(-(((x - FX) / 70) ** 2)) * v ** 2);
  } else {
    c = lerp3(hex('#20180e'), hex('#080604'), smooth(BENCH_EDGE, H, y));
    c = mul3(c, 0.8 + 0.3 * fbm(x * 0.03, y * 0.2, 2));
    if (y < BENCH_EDGE + 3) c = add3(c, hex('#a8ff70'), 0.9 * Math.exp(-(((x - FX) / 150) ** 2)));
  }
  put(o, c);
}

function bench(ctx: Ctx): void {
  pixels(ctx, { x: 0, y: BENCH_TOP, w: W, h: H - BENCH_TOP }, benchPx);
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, BENCH_TOP);
  ctx.lineTo(W, BENCH_TOP);
  ctx.moveTo(0, BENCH_EDGE);
  ctx.lineTo(W, BENCH_EDGE);
  ctx.stroke();
  ctx.restore();
  L.pool(ctx, FX, BENCH_EDGE - 6, 170, 18, 0.5);
  L.contact(ctx, FX, FY + RY - 2, 72, 9, 1);
}

function alembic(ctx: Ctx): void {
  burner(ctx);
  pixels(ctx, { x: POT.x - POT.rx - 1, y: POT.y - POT.ry - 1, w: POT.rx * 2 + 2, h: POT.ry * 2 + 2 }, potPx, 2);
  pixels(ctx, { x: HELM.x - HELM.w - 1, y: HELM.top - 1, w: HELM.w * 2 + 2, h: HELM.foot - HELM.top + 2 }, helmPx, 2);
  alembicInk(ctx);
}

function flask(ctx: Ctx): void {
  cork(ctx, false);
  pixels(ctx, { x: FX - RX - 1, y: FY - RY - 1, w: RX * 2 + 2, h: RY * 2 + 2 }, bodyPx, 2);
  gauge(ctx);
  glassFront(ctx);
  neck(ctx);
  lip(ctx, false);
  lip(ctx, true);
  cork(ctx, true);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowAt(ctx, FX, FY + 24, 86, '#78ff3a', 0.22);
  ctx.restore();
}

function front(ctx: Ctx): void {
  fizz(ctx);
  L.lit(ctx, { x: 352, y: 212, w: 178, h: 58 }, sprig, { a: 1, rim: 1, rimW: 2 });
  drop(ctx);
}

export const OREGANO_CARD: CardSceneSpec = {
  id: 'oregano',
  frame: 'window',
  motion: 'still',
  focus: { x: 290, y: 158, r: 108 },
  budget: 1.5 * 1048576,
  layers: [
    { id: 'world', draw: (ctx) => world(ctx) },
    { id: 'bench', draw: (ctx) => bench(ctx) },
    { id: 'alembic', draw: (ctx) => alembic(ctx) },
    { id: 'flask', draw: (ctx) => flask(ctx) },
    { id: 'front', draw: (ctx) => front(ctx) },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.18, cool: 0.4, sat: 0.12 }),
  shade: L.shade({ w: W, h: H }, 0.5, 0.4),
};

registerCardScene(OREGANO_CARD);
