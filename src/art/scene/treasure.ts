// Treasure for scenes (topping cards, peels, places): polished gold as a material, the game's tip coin at any angle
// and in heaps, a foot turned to gold (the Golden Touch: footIn's `over`), and the four-point twinkle that glints off
// anything gilded. Lit by the one light like the rest of the kit: gold's lit side goes pale butter, its shade a deep
// amber, and a polished surface shows the room as bright and dark bands across it.

import { type Ctx, makeCanvas, mix, rgba } from '../util';
import type { Material } from '../style/materials';
import type { Box, PathFn, R } from './kit';
import { glowFast, solid, within } from './kit';

/** Polished gold: big swings from butter to amber, a hard warm sheen, a fine cast grain. */
export const GOLD: Material = { name: 'Gold', base: '#e2a92c', shadowTint: '#5a2a04', ramp: 0.95, form: 0.65, bevel: 0.55, rim: 0.6, tex: 'brushed', texA: 0.14, specA: 0.75, specSize: 0.15 };

/** The gold's palette: its pale lights, its body, its shade and its ink. */
export const GOLD_COL = { hi: '#fff2b0', body: '#e8b23a', lo: '#9a5a0c', ink: '#4a2604' } as const;

/**
 * The room reflected in polished metal: soft bands across a silhouette, bright where it faces the light, a dark
 * horizon band under the middle and a pale floor bounce at the bottom (paint it over a solid()).
 */
export function polish(ctx: Ctx, path: PathFn, box: Box, a = 0.6, col: string = GOLD_COL.hi): void {
  within(ctx, path, () => {
    const g = ctx.createLinearGradient(box.x, box.y, box.x + box.w * 0.3, box.y + box.h);
    g.addColorStop(0, rgba(col, 0.55 * a));
    g.addColorStop(0.22, rgba(col, 0.1 * a));
    g.addColorStop(0.42, rgba('#3a1804', 0.35 * a));
    g.addColorStop(0.55, rgba('#3a1804', 0.05 * a));
    g.addColorStop(0.8, rgba(col, 0.25 * a));
    g.addColorStop(1, rgba('#3a1804', 0.2 * a));
    ctx.fillStyle = g;
    ctx.fillRect(box.x, box.y, box.w, box.h);
    // a sharp highlight streak down the lit side
    const sx = box.x + box.w * 0.28;
    const hg = ctx.createLinearGradient(sx - box.w * 0.06, 0, sx + box.w * 0.06, 0);
    hg.addColorStop(0, rgba('#ffffff', 0));
    hg.addColorStop(0.5, rgba('#ffffff', 0.55 * a));
    hg.addColorStop(1, rgba('#ffffff', 0));
    ctx.fillStyle = hg;
    ctx.fillRect(sx - box.w * 0.06, box.y, box.w * 0.12, box.h);
  });
}

/** A gold silhouette: solid() in GOLD, polished, outlined in the gold's ink. */
export function goldSolid(ctx: Ctx, path: PathFn, box: Box, o: { line?: number; base?: string; polish?: number } = {}): void {
  solid(ctx, path, box, GOLD, o.base ?? GOLD_COL.body, { line: o.line ?? 2, ink: GOLD_COL.ink, depth: 0 });
  if ((o.polish ?? 0.6) > 0) polish(ctx, path, box, o.polish ?? 0.6);
}

export interface CoinOpts {
  /** How far it's turned from face-on (0) towards edge-on (π/2). Default 0.9 (lying a little back, as on a table). */
  turn?: number;
  /** Its roll in the picture (radians). */
  rot?: number;
  /** The light's glint on its face (0…1, default 1). */
  glint?: number;
  /** The slice stamped on its face (default true). false: a plain face inside its raised rim, for a coin that should
   *  read as money and not as the game's tip coin (its stamp reads as a play button when the coin is the subject). */
  stamp?: boolean;
}

/**
 * The game's tip coin (the in-play coin's look: gold with a slice stamped on it, unless `stamp: false`), radius `rad`,
 * at any angle: its face an ellipse, its milled edge showing below, lit from the top left.
 */
export function coin(ctx: Ctx, x: number, y: number, rad: number, o: CoinOpts = {}): void {
  const turn = o.turn ?? 0.9;
  const ry = Math.max(0.08, Math.cos(turn)) * rad;
  const th = rad * 0.16 * Math.sin(turn) + rad * 0.04;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(o.rot ?? 0);
  // the edge: a band under the face, milled
  ctx.fillStyle = '#8a5004';
  ctx.beginPath();
  ctx.ellipse(0, th, rad, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-rad, 0, rad * 2, th);
  ctx.strokeStyle = rgba('#ffd870', 0.45);
  ctx.lineWidth = Math.max(0.4, rad * 0.05);
  for (let i = -5; i <= 5; i++) {
    const t = i / 6;
    const ex = t * rad;
    const ey = Math.sqrt(Math.max(0, 1 - t * t)) * ry;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex, ey + th);
    ctx.stroke();
  }
  // the face
  ctx.beginPath();
  ctx.ellipse(0, 0, rad, ry, 0, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(-rad * 0.35, -ry * 0.45, rad * 0.05, 0, 0, rad);
  g.addColorStop(0, GOLD_COL.hi);
  g.addColorStop(0.45, '#ffcf3a');
  g.addColorStop(1, '#c47e06');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = GOLD_COL.ink;
  ctx.lineWidth = Math.max(0.6, rad * 0.09);
  ctx.beginPath();
  ctx.ellipse(0, th * 0.5, rad, ry + th * 0.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  // the raised rim, and the slice stamped inside it (unless `stamp: false`)
  ctx.strokeStyle = rgba('#a86a00', 0.75);
  ctx.lineWidth = Math.max(0.4, rad * 0.07);
  ctx.beginPath();
  ctx.ellipse(0, 0, rad * 0.74, ry * 0.74, 0, 0, Math.PI * 2);
  ctx.stroke();
  const k = ry / rad;
  if (o.stamp ?? true) stampSlice(ctx, rad, k);
  else {
    // a plain face: the field inside the rim a touch deeper, lit along its far edge
    ctx.strokeStyle = rgba('#fff2b0', 0.45);
    ctx.lineWidth = Math.max(0.4, rad * 0.05);
    ctx.beginPath();
    ctx.ellipse(0, 0, rad * 0.66, ry * 0.66, 0, Math.PI * 0.1, Math.PI * 0.9);
    ctx.stroke();
  }
  // the light's glint
  const gl = o.glint ?? 1;
  if (gl > 0) {
    ctx.fillStyle = rgba('#ffffff', 0.75 * gl);
    ctx.beginPath();
    ctx.ellipse(-rad * 0.38, -ry * 0.42, rad * 0.22, Math.max(0.5, ry * 0.12), -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The tip coin's stamp: a slice with three pepperoni, on a face `rad` wide squashed to `k` of its height. */
function stampSlice(ctx: Ctx, rad: number, k: number): void {
  ctx.beginPath();
  ctx.moveTo(0, rad * 0.42 * k);
  ctx.lineTo(-rad * 0.34, -rad * 0.3 * k);
  ctx.quadraticCurveTo(0, -rad * 0.48 * k, rad * 0.34, -rad * 0.3 * k);
  ctx.closePath();
  ctx.fillStyle = '#c47a00';
  ctx.fill();
  ctx.fillStyle = '#9a4a00';
  for (const [dx, dy] of [
    [-0.08, -0.1],
    [0.1, 0.02],
    [-0.02, 0.18],
  ] as const) {
    ctx.beginPath();
    ctx.ellipse(dx * rad, dy * rad * k, rad * 0.07, rad * 0.07 * k, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A heap of coins: a mound `w` wide and `h` high on the ground at (x, y), coins lying at random angles, the top
 *  ones catching the light. */
export function coinPile(ctx: Ctx, r: R, x: number, y: number, w: number, h: number, rad = w / 9): void {
  // the mound's dark body, so gaps between coins read as depth
  ctx.save();
  ctx.fillStyle = '#5a3004';
  ctx.beginPath();
  ctx.ellipse(x, y - h * 0.3, w / 2, h * 0.72, 0, Math.PI, 0);
  ctx.ellipse(x, y - h * 0.3, w / 2, h * 0.22, 0, 0, Math.PI);
  ctx.fill();
  ctx.restore();
  const n = Math.round((w * h) / (rad * rad * 0.9));
  const pts: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const u = (r() - 0.5) * 2;
    const top = Math.sqrt(Math.max(0, 1 - u * u));
    const v = r() ** 0.7;
    pts.push([x + (u * w) / 2, y - h * 0.08 - v * top * h * 0.95, v]);
  }
  // back to front (lower ones nearer)
  pts.sort((a, b) => a[1] - b[1]);
  for (const [px, py] of pts) coin(ctx, px, py, rad * (0.8 + r() * 0.35), { turn: 0.7 + r() * 0.7, rot: (r() - 0.5) * 0.9, glint: py < y - h * 0.6 ? 1 : 0.4 });
}

/**
 * A foot turned to gold (footIn's `over`: it keeps to the foot): its own light and form kept, its colours gone to
 * gold, the room reflected in bands and a hard glint. `from`: only part of it (a line across the foot, x0,y0 → x1,y1:
 * gold on its left-hand side as you walk it on screen (walked right to left, gold below it), the foot itself on the
 * other, the change feathered over `feather` units), as the Golden Touch spreads.
 */
export function gild(ctx: Ctx, box: Box, o: { from?: [number, number, number, number]; feather?: number; a?: number } = {}): void {
  const cv = ctx.canvas;
  const m = ctx.getTransform();
  // (the foot alone, to keep the gold inside it)
  const [orig, ox] = makeCanvas(cv.width, cv.height);
  ox.drawImage(cv, 0, 0);
  const [gc, gx] = makeCanvas(cv.width, cv.height);
  gx.drawImage(cv, 0, 0);
  gx.setTransform(m);
  // its colours to grey, then to gold: the foot's own shading becomes the metal's
  gx.globalCompositeOperation = 'saturation';
  gx.fillStyle = '#808080';
  gx.fillRect(box.x, box.y, box.w, box.h);
  gx.globalCompositeOperation = 'multiply';
  const mg = gx.createLinearGradient(box.x, box.y, box.x + box.w * 0.6, box.y + box.h);
  mg.addColorStop(0, '#fff0a8');
  mg.addColorStop(0.5, '#f2b83a');
  mg.addColorStop(1, '#c47a10');
  gx.fillStyle = mg;
  gx.fillRect(box.x, box.y, box.w, box.h);
  gx.globalCompositeOperation = 'overlay';
  gx.fillStyle = rgba('#e8a020', 0.85);
  gx.fillRect(box.x, box.y, box.w, box.h);
  // the room in the metal: soft horizontal bands, bright up top, a dark horizon
  gx.globalCompositeOperation = 'soft-light';
  const bg = gx.createLinearGradient(0, box.y, 0, box.y + box.h);
  bg.addColorStop(0, '#ffffff');
  bg.addColorStop(0.35, '#fff0c0');
  bg.addColorStop(0.5, '#2a1004');
  bg.addColorStop(0.62, '#b08030');
  bg.addColorStop(1, '#ffe8a0');
  gx.fillStyle = bg;
  gx.fillRect(box.x, box.y, box.w, box.h);
  gx.globalCompositeOperation = 'lighter';
  const sx = box.x + box.w * 0.3;
  const hg = gx.createLinearGradient(sx - box.w * 0.08, 0, sx + box.w * 0.08, 0);
  hg.addColorStop(0, rgba('#fff4c8', 0));
  hg.addColorStop(0.5, rgba('#fff4c8', 0.35));
  hg.addColorStop(1, rgba('#fff4c8', 0));
  gx.fillStyle = hg;
  gx.fillRect(sx - box.w * 0.08, box.y, box.w * 0.16, box.h);
  // only where the foot is
  gx.setTransform(1, 0, 0, 1, 0, 0);
  gx.globalCompositeOperation = 'destination-in';
  gx.drawImage(orig, 0, 0);
  if (o.from) {
    const [x0, y0, x1, y1] = o.from;
    const f = o.feather ?? 14;
    const l = Math.hypot(x1 - x0, y1 - y0) || 1;
    const nx = -(y1 - y0) / l;
    const ny = (x1 - x0) / l;
    gx.setTransform(m);
    const fg = gx.createLinearGradient(x0 - nx * f, y0 - ny * f, x0 + nx * f, y0 + ny * f);
    fg.addColorStop(0, '#000');
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    gx.fillStyle = fg;
    gx.fillRect(box.x - box.w, box.y - box.h, box.w * 3, box.h * 3);
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = o.a ?? 1;
  ctx.drawImage(gc, 0, 0);
  ctx.restore();
}

/**
 * A faceted gold star (a medal's, a rating's, a trophy's): five points round (x, y), `rad` to their tips, turned `rot`,
 * each point cut in two facets along its ridge, the facet facing the light (top left) pale butter, the other amber, a
 * gold ink round it and a hot glint at its heart.
 */
export function goldStar(ctx: Ctx, x: number, y: number, rad: number, rot = 0, inner = 0.45): void {
  ctx.save();
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = rot - Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? rad * inner : rad;
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
  }
  // the light falls from the top left: a facet's brightness by how much its outward normal faces it
  const L: [number, number] = [-0.6, -0.8];
  for (let i = 0; i < 10; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % 10];
    const mx = (ax + bx) / 2 - x;
    const my = (ay + by) / 2 - y;
    const n = Math.hypot(mx, my) || 1;
    const lit = Math.max(0, (mx / n) * L[0] + (my / n) * L[1]);
    ctx.fillStyle = mix(GOLD_COL.lo, GOLD_COL.hi, 0.15 + lit * 0.85);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = rgba(GOLD_COL.lo, 0.5);
  ctx.lineWidth = Math.max(0.6, rad * 0.015);
  for (const [px, py] of pts) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(px, py);
    ctx.stroke();
  }
  ctx.strokeStyle = GOLD_COL.ink;
  ctx.lineWidth = Math.max(1, rad * 0.035);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const [px, py] of pts) ctx.lineTo(px, py);
  ctx.closePath();
  ctx.stroke();
  twinkle(ctx, x - rad * 0.08, y - rad * 0.1, rad * 0.32, 0.8);
  ctx.restore();
}

/** A four-point twinkle (light glinting off gold, a jewel, glass): a thin star with a soft glow, `s` its arm. */
export function twinkle(ctx: Ctx, x: number, y: number, s: number, a = 1, rot = 0, col = '#fff6d0'): void {
  if (s <= 0 || a <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalCompositeOperation = 'lighter';
  glowFast(ctx, 0, 0, s * 1.6, mix(col, '#ffc040', 0.4), 0.35 * a);
  ctx.fillStyle = rgba(col, 0.95 * a);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rr = i % 2 ? s * 0.16 : i % 4 ? s * 0.62 : s;
    const an = (i / 8) * Math.PI * 2;
    ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
