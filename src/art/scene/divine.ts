// Heavenly things for any scene (a topping card's angel, a god's court, a saint in a window, a seer's sign): a halo of
// light seen at an angle, feathered wings, a single feather, the all-seeing eye. Lit by the one light (top left) like
// everything else: the wings' feathers lit along their upper edges, shaded in their roots, outlined in a warm ink.

import type { Box, R } from './kit';
import { glowAt } from './kit';
import { type Ctx, makeCanvas, mix, rgba } from '../util';

/**
 * The all-seeing eye opened in the air (a seer's sign, a sixth sense): an almond of light `w` wide round (x, y), its
 * iris in `iris` ringed darker, a black pupil looking along (lookX, lookY) (−1…1), a glint, lashes of light round it
 * and its glow. `open` (0…1) how far its lids are open.
 */
export function seeingEye(ctx: Ctx, x: number, y: number, w: number, iris = '#8a5ae8', o: { lookX?: number; lookY?: number; open?: number; glow?: string } = {}): void {
  ctx.save();
  const hw = w / 2;
  const hh = hw * 0.5 * (o.open ?? 1);
  const glow = o.glow ?? iris;
  glowAt(ctx, x, y, w * 0.95, glow, 0.45, 0.7);
  const lid = (c: Ctx) => {
    c.beginPath();
    c.moveTo(x - hw, y);
    c.quadraticCurveTo(x, y - hh * 2, x + hw, y);
    c.quadraticCurveTo(x, y + hh * 2, x - hw, y);
    c.closePath();
  };
  // the rays round it: short strokes of light fanning out from the lids
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 0; i < 13; i++) {
    const a = Math.PI + (i / 12) * Math.PI;
    const r0 = hw * 1.08;
    const r1 = hw * (i % 2 ? 1.32 : 1.5);
    for (const s of [1, -1]) {
      ctx.strokeStyle = rgba(mix(glow, '#ffffff', 0.4), i % 2 ? 0.35 : 0.6);
      ctx.lineWidth = Math.max(1, w * 0.022);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0 * 0.62 * s);
      ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1 * 0.62 * s);
      ctx.stroke();
    }
  }
  ctx.restore();
  // the white, the iris and its rings, the pupil, the glint
  ctx.save();
  lid(ctx);
  const wg = ctx.createRadialGradient(x, y, hh * 0.2, x, y, hw);
  wg.addColorStop(0, '#fffaf0');
  wg.addColorStop(1, mix('#fffaf0', glow, 0.4));
  ctx.fillStyle = wg;
  ctx.fill();
  ctx.clip();
  const ix = x + (o.lookX ?? 0) * hw * 0.3;
  const iy = y + (o.lookY ?? 0) * hh * 0.4;
  const ir = hw * 0.42;
  const ig = ctx.createRadialGradient(ix - ir * 0.2, iy - ir * 0.25, ir * 0.1, ix, iy, ir);
  ig.addColorStop(0, mix(iris, '#ffffff', 0.45));
  ig.addColorStop(0.6, iris);
  ig.addColorStop(1, mix(iris, '#100820', 0.6));
  ctx.fillStyle = ig;
  ctx.beginPath();
  ctx.arc(ix, iy, ir, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rgba(mix(iris, '#ffffff', 0.6), 0.5);
  ctx.lineWidth = 1;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(ix + Math.cos(a) * ir * 0.45, iy + Math.sin(a) * ir * 0.45);
    ctx.lineTo(ix + Math.cos(a) * ir * 0.9, iy + Math.sin(a) * ir * 0.9);
    ctx.stroke();
  }
  ctx.fillStyle = '#0a0410';
  ctx.beginPath();
  ctx.arc(ix, iy, ir * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.9);
  ctx.beginPath();
  ctx.ellipse(ix - ir * 0.3, iy - ir * 0.32, ir * 0.18, ir * 0.12, -0.5, 0, Math.PI * 2);
  ctx.fill();
  // the lids' shade over the top of the eyeball
  const sg = ctx.createLinearGradient(0, y - hh, 0, y);
  sg.addColorStop(0, rgba('#2a1040', 0.45));
  sg.addColorStop(1, rgba('#2a1040', 0));
  ctx.fillStyle = sg;
  ctx.fillRect(x - hw, y - hh, w, hh);
  ctx.restore();
  ctx.strokeStyle = '#2a1040';
  ctx.lineWidth = Math.max(1.4, w * 0.03);
  lid(ctx);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.55);
  ctx.lineWidth = Math.max(0.8, w * 0.012);
  ctx.beginPath();
  ctx.moveTo(x - hw * 0.8, y - hh * 0.32);
  ctx.quadraticCurveTo(x, y - hh * 1.75, x + hw * 0.8, y - hh * 0.32);
  ctx.stroke();
  ctx.restore();
}

/** A halo: a ring of gold light seen a little from below (an ellipse `w` wide, squashed by `tilt`), glowing. */
export function halo(ctx: Ctx, x: number, y: number, w: number, tilt = 0.28, col = '#ffd860'): void {
  glowAt(ctx, x, y, w * 0.9, col, 0.35, tilt * 1.6);
  ctx.save();
  ctx.lineCap = 'round';
  // the ring: a broad soft band, a bright body and a white-hot core along its front
  for (const [lw, c, a] of [
    [w * 0.16, col, 0.35],
    [w * 0.07, mix(col, '#fff6d0', 0.4), 0.95],
    [w * 0.025, '#ffffff', 0.9],
  ] as const) {
    ctx.strokeStyle = rgba(c, a);
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.ellipse(x, y, w / 2, (w / 2) * tilt, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** One feather (a quill, a vane with a split or two), `len` long, pointing along `ang`, its root at (x, y). */
export function feather(ctx: Ctx, x: number, y: number, len: number, ang: number, col = '#fbf6ee', ink = '#8a6a5a'): void {
  const w = len * 0.22;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const vane = (c: Ctx) => {
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(len * 0.25, -w, len * 0.8, -w * 0.9, len, 0);
    c.bezierCurveTo(len * 0.8, w * 0.75, len * 0.3, w * 0.85, 0, 0);
    c.closePath();
  };
  const g = ctx.createLinearGradient(0, -w, 0, w);
  g.addColorStop(0, col);
  g.addColorStop(1, mix(col, '#a8b0c8', 0.35));
  ctx.fillStyle = g;
  vane(ctx);
  ctx.fill();
  ctx.strokeStyle = rgba(ink, 0.8);
  ctx.lineWidth = Math.max(0.6, len * 0.03);
  ctx.stroke();
  // the quill, and a split in the vane
  ctx.strokeStyle = rgba(ink, 0.6);
  ctx.beginPath();
  ctx.moveTo(-len * 0.08, 0);
  ctx.lineTo(len * 0.95, 0);
  ctx.moveTo(len * 0.55, 0);
  ctx.lineTo(len * 0.68, w * 0.7);
  ctx.stroke();
  ctx.restore();
}

/**
 * A feathered wing spread out from its shoulder (x, y): `span` long, to the right (`side` 1) or the left (−1), raised
 * by `lift` (radians: up is positive). Rows of feathers, the long flight feathers at the back, the coverts over them
 * and the soft down at the shoulder, each lit along its upper edge; a warm ink round it (`o.ink`; `o.shade` the
 * colour the back rows fall towards: a firebird's wing goes from gold to red). Returns its box (wingBox).
 */
export function wing(ctx: Ctx, r: R, x: number, y: number, span: number, side: 1 | -1, lift = 0.35, col = '#fbf6ee', o: { shade?: string; ink?: string } = {}): Box {
  const ink = o.ink ?? '#7a5a4a';
  const shade = o.shade ?? mix(col, '#c4bcd8', 0.45);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(side, 1);
  ctx.rotate(-lift);
  // the rows, back to front: primaries (long, fanned down and out), secondaries, coverts, down
  const rows: [n: number, len: number, from: number, to: number, a0: number, a1: number, tone: number][] = [
    [9, span * 0.62, 0.35, 1.0, 0.25, 1.25, 0.25],
    [8, span * 0.42, 0.18, 0.75, 0.55, 1.4, 0.12],
    [8, span * 0.26, 0.08, 0.62, 0.7, 1.5, 0.04],
    [6, span * 0.16, 0.0, 0.36, 0.9, 1.6, 0],
  ];
  for (const [n, len, from, to, a0, a1, tone] of rows) {
    for (let i = n - 1; i >= 0; i--) {
      const t = i / Math.max(1, n - 1);
      // roots along the wing's leading edge (an arc up and out), pointing down and back
      const u = from + (to - from) * t;
      const rx = span * u * 0.92;
      const ry = -Math.sin(u * Math.PI * 0.85) * span * 0.22;
      const ang = a0 + (a1 - a0) * (1 - t) + (r() - 0.5) * 0.06;
      feather(ctx, rx, ry, len * (0.85 + r() * 0.2), ang, mix(col, shade, tone + (1 - t) * 0.15), ink);
    }
  }
  // the leading edge: a soft rounded bone of down, lit along its top
  ctx.lineCap = 'round';
  ctx.strokeStyle = col;
  ctx.lineWidth = span * 0.09;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(span * 0.4, -span * 0.3, span * 0.92, -span * 0.08);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.85);
  ctx.lineWidth = span * 0.03;
  ctx.beginPath();
  ctx.moveTo(span * 0.04, -span * 0.04);
  ctx.quadraticCurveTo(span * 0.4, -span * 0.32, span * 0.88, -span * 0.11);
  ctx.stroke();
  ctx.strokeStyle = rgba(ink, 0.5);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -span * 0.045);
  ctx.quadraticCurveTo(span * 0.4, -span * 0.35, span * 0.95, -span * 0.12);
  ctx.stroke();
  ctx.restore();
  return wingBox(x, y, span, side, lift);
}

/** The box a wing() paints into (its tips and feathers' widths included), for a layer that holds it. */
export function wingBox(x: number, y: number, span: number, side: 1 | -1, lift = 0.35): Box {
  // (the long primaries reach about 1.6 spans out along the raised wing, the lowest feathers half a span under it)
  const up = span * (0.4 + Math.sin(Math.max(0, lift)) * 1.0);
  return { x: x - (side < 0 ? span * 1.7 : span * 0.1), y: y - up, w: span * 1.8, h: up + span * 0.55 };
}

/** A firebird's wing of flame (a phoenix's): the feathered wing() in gold falling to red, burning white-gold at the
 *  shoulder through orange to red at the tips (painted apart so the fire keeps to the feathers), its glow behind it.
 *  `cols`: the fire's edge, body and heart. Returns its box (wingBox). */
export function fireWing(ctx: Ctx, r: R, x: number, y: number, span: number, side: 1 | -1, lift = 0.55, cols: [string, string, string] = ['#d8301a', '#ff8a1c', '#ffe27a']): Box {
  const [edge, body, heart] = cols;
  glowAt(ctx, x + side * span * 0.6, y - span * 0.4, span * 0.9, body, 0.3);
  const [c, g] = makeCanvas(ctx.canvas.width, ctx.canvas.height);
  g.setTransform(ctx.getTransform());
  wing(g, r, x, y, span, side, lift, '#ffd060', { shade: edge, ink: '#7a1a04' });
  g.globalCompositeOperation = 'source-atop';
  const f = g.createRadialGradient(x, y, 0, x, y, span * 1.7);
  f.addColorStop(0, rgba(heart, 0.55));
  f.addColorStop(0.45, rgba(body, 0.55));
  f.addColorStop(1, rgba(edge, 0.7));
  g.fillStyle = f;
  g.fillRect(x - span * 1.8, y - span * 1.8, span * 3.6, span * 3.6);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(c, 0, 0);
  ctx.restore();
  return wingBox(x, y, span, side, lift);
}
