// The trade-offs' world for the topping cards (card-*.ts): the Devil's parlour behind the Trattoria, one dark room
// where deals are struck (Devil's Deal, All In, Godspeed, Midas' Curse, Oblivion Peel, Sacrifice, Phoenix Pact,
// Warlord, Overclock, Apex Predator, Vow of Focus). The same damask wall in the dark (each deal's paper and light),
// the same varnished floor, the same brass and candlelight, so the set reads as one place, but no shared layout
// (Tron, 2026-12-10: full art is full art): each card is composed for the whole card, top to bottom, from its own
// viewpoint (close on the Devil, straight down on the baize, low under a banner, across the floor at the feet's own
// depths), its subject in the upper part of the card, clear of the text at its foot, the art carrying on under it.
// The deals' things: a contract with its quill and wax seal, dice; and, generic, dark
// glass (obsidian), gold (gilded), smoke in wisps, any helper drawn bigger (scaledAt).
import { bump, texture as tex } from '../../art/scene/texture';
import { type Box, type PathFn, type R, castShadow, crevice, glowAt, groundShadow, rim, solid, within } from '../../art/scene/kit';
import { feather } from '../../art/scene/divine';
import { surface } from '../../art/scene/paint';
import { candle } from '../../art/scene/props';
import { gild } from '../../art/scene/treasure';
import { type Ctx, makeCanvas, mix, rgba, shade } from '../../art/util';
import { apart } from './cardBits';
import { H, TOP, W } from './cardShop';

export { H, LIP, TOP, W } from './cardShop';

/** The whole card and a little past it (for the tilt). */
const ALL: Box = { x: -24, y: -24, w: W + 48, h: H + 48 };
/** Brass, as the kit paints it (the counter's rail). */
export const BRASS = '#c89a3a';

/**
 * The parlour's back wall over the whole card, top to bottom: oxblood damask paper in the dark, a picture rail across
 * it near the top (`rail`, a y; null for none: a close-up), and the light of the room's candles pooled on it at `lit`
 * (x, y) in `glow`, the wall falling into the dark away from it. `paper`: another paper (a deal's own colour).
 */
export function parlour(ctx: Ctx, r: R, o: { lit?: [number, number]; glow?: string; glowA?: number; paper?: string; rail?: number | null } = {}): void {
  const paper = o.paper ?? '#4a1018';
  ctx.fillStyle = paper;
  ctx.fillRect(ALL.x, ALL.y, ALL.w, ALL.h);
  surface(ctx, r, ALL, paper, { over: true, vary: 0.3, cells: 6, mottle: 0.25, strokes: 0.1, strokeAng: Math.PI / 2, grain: 0.18, grainKind: 'canvas' });
  damask(ctx, ALL, paper);
  // the picture rail: a dark moulding with a gilt bead
  const y = o.rail === undefined ? 34 : o.rail;
  if (y !== null) {
    ctx.fillStyle = shade('#2a1008', -0.1);
    ctx.fillRect(ALL.x, y, ALL.w, 9);
    ctx.fillStyle = rgba('#d8a850', 0.5);
    ctx.fillRect(ALL.x, y + 1, ALL.w, 1.4);
    ctx.fillStyle = rgba('#000000', 0.45);
    ctx.fillRect(ALL.x, y + 9, ALL.w, 3);
  }
  // the room's dark, the candles' light pooled on the wall
  const [lx, ly] = o.lit ?? [W / 2, TOP - 40];
  const dark = ctx.createRadialGradient(lx, ly, 60, lx, ly, 520);
  dark.addColorStop(0, rgba('#0a0204', 0.2));
  dark.addColorStop(1, rgba('#0a0204', 0.82));
  ctx.fillStyle = dark;
  ctx.fillRect(ALL.x, ALL.y, ALL.w, ALL.h);
  glowAt(ctx, lx, ly, 260, o.glow ?? '#ffb060', o.glowA ?? 0.3, 0.9);
}

/** Damask: a lattice of ogee medallions with a fleur in each, a shade lighter than the paper, sheened a little. */
function damask(ctx: Ctx, box: Box, paper: string): void {
  const cw = 46;
  const ch = 62;
  const hi = mix(paper, '#e8a870', 0.22);
  const lo = shade(paper, -0.25);
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  for (let row = 0; row * ch < box.h + ch; row++)
    for (let col = -1; col * cw < box.w + cw; col++) {
      const x = box.x + col * cw + (row % 2 ? cw / 2 : 0);
      const y = box.y + row * ch;
      // the medallion: an ogee (pointed top and bottom, swelling sides)
      ctx.beginPath();
      ctx.moveTo(x, y - ch * 0.42);
      ctx.bezierCurveTo(x + cw * 0.12, y - ch * 0.3, x + cw * 0.44, y - ch * 0.18, x + cw * 0.36, y);
      ctx.bezierCurveTo(x + cw * 0.44, y + ch * 0.18, x + cw * 0.12, y + ch * 0.3, x, y + ch * 0.42);
      ctx.bezierCurveTo(x - cw * 0.12, y + ch * 0.3, x - cw * 0.44, y + ch * 0.18, x - cw * 0.36, y);
      ctx.bezierCurveTo(x - cw * 0.44, y - ch * 0.18, x - cw * 0.12, y - ch * 0.3, x, y - ch * 0.42);
      ctx.strokeStyle = rgba(hi, 0.32);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // the fleur: three petals on a stem
      ctx.fillStyle = rgba(hi, 0.22);
      ctx.beginPath();
      ctx.ellipse(x, y - ch * 0.08, cw * 0.06, ch * 0.13, 0, 0, Math.PI * 2);
      ctx.ellipse(x - cw * 0.12, y + ch * 0.0, cw * 0.05, ch * 0.09, -0.7, 0, Math.PI * 2);
      ctx.ellipse(x + cw * 0.12, y + ch * 0.0, cw * 0.05, ch * 0.09, 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba(lo, 0.35);
      ctx.fillRect(x - 0.8, y + ch * 0.05, 1.6, ch * 0.16);
    }
  ctx.restore();
}

/**
 * The parlour's floor from `y0` (where it meets the wall) down past the bottom: dark varnished boards running away
 * from us to a point above the card's middle, their joints staggered, the light's long sheen across them at `lit`, the
 * far floor in shadow. For a card seen standing in the room (no table: the feet on the floor at their own depths).
 */
export function parquet(ctx: Ctx, r: R, y0: number, lit = W / 2, col = '#3a1a0e'): void {
  const vx = W / 2;
  const vy = y0 - 240;
  const box = { x: ALL.x, y: y0, w: ALL.w, h: H + 24 - y0 };
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  ctx.fillStyle = col;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  // the boards: strips from the far edge to the bottom, each a shade of its own, along lines to the vanishing point
  const at = (X: number, y: number) => vx + ((X - vx) * (y - vy)) / (H + 24 - vy);
  const n = 18;
  for (let i = -n; i <= n; i++) {
    const X0 = vx + i * 44;
    const X1 = X0 + 44;
    ctx.fillStyle = shade(col, (r() - 0.5) * 0.18);
    ctx.beginPath();
    ctx.moveTo(at(X0, y0), y0);
    ctx.lineTo(at(X1, y0), y0);
    ctx.lineTo(X1, H + 24);
    ctx.lineTo(X0, H + 24);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#0a0402', 0.55);
    ctx.lineWidth = 0.8;
    ctx.stroke();
    // a joint across it, somewhere along its length (closer together far off)
    const t = 0.2 + r() * 0.7;
    const y = y0 + (H + 24 - y0) * t * t;
    ctx.beginPath();
    ctx.moveTo(at(X0, y), y);
    ctx.lineTo(at(X1, y), y);
    ctx.stroke();
  }
  surface(ctx, r, box, col, { over: true, vary: 0.2, cells: 4, mottle: 0.15, strokes: 0.2, strokeAng: Math.PI / 2, grain: 0.15, grainKind: 'wood' });
  // the varnish: the light's long reflection, the far floor in shade, the near floor falling dark
  glowAt(ctx, lit, y0 + 60, 200, '#ffd8a0', 0.22, 0.4);
  const fall = ctx.createLinearGradient(0, y0, 0, H);
  fall.addColorStop(0, rgba('#0a0204', 0.7));
  fall.addColorStop(0.25, rgba('#0a0204', 0.15));
  fall.addColorStop(1, rgba('#0a0204', 0.6));
  ctx.fillStyle = fall;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  ctx.restore();
  // the skirting where it meets the wall
  ctx.fillStyle = '#1a0a06';
  ctx.fillRect(ALL.x, y0 - 14, ALL.w, 14);
  ctx.fillStyle = rgba('#d8a060', 0.3);
  ctx.fillRect(ALL.x, y0 - 14, ALL.w, 1.2);
  crevice(ctx, ALL.x, ALL.x + ALL.w, y0, 16, 0.5);
}

/** Draw `paint` scaled by k round (x, y) (a helper drawn at its own size, made bigger or smaller in a picture). */
export function scaledAt(ctx: Ctx, x: number, y: number, k: number, paint: () => void): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.translate(-x, -y);
  paint();
  ctx.restore();
}

/**
 * A lit candle in a brass stick standing at (x, y) (its foot), the candle `h` tall: a domed foot, a
 * turned stem, a drip pan, the wax and its flame (props' candle) with the glow it throws.
 */
export function candlestick(ctx: Ctx, x: number, y: number, h: number, o: { lit?: boolean; wax?: string } = {}): void {
  const s = h / 40;
  groundShadow(ctx, x + 4 * s, y + 1, 16 * s, 3 * s, 0.55);
  const stick: PathFn = (c) => {
    c.beginPath();
    c.moveTo(x - 14 * s, y);
    c.quadraticCurveTo(x - 13 * s, y - 7 * s, x - 4 * s, y - 9 * s);
    c.lineTo(x - 3 * s, y - 16 * s);
    c.quadraticCurveTo(x - 7 * s, y - 19 * s, x - 3 * s, y - 22 * s);
    c.lineTo(x - 2.6 * s, y - 34 * s);
    c.lineTo(x - 10 * s, y - 36 * s);
    c.lineTo(x - 10 * s, y - 39 * s);
    c.lineTo(x + 10 * s, y - 39 * s);
    c.lineTo(x + 10 * s, y - 36 * s);
    c.lineTo(x + 2.6 * s, y - 34 * s);
    c.lineTo(x + 3 * s, y - 22 * s);
    c.quadraticCurveTo(x + 7 * s, y - 19 * s, x + 3 * s, y - 16 * s);
    c.lineTo(x + 4 * s, y - 9 * s);
    c.quadraticCurveTo(x + 13 * s, y - 7 * s, x + 14 * s, y);
    c.closePath();
  };
  solid(ctx, stick, { x: x - 14 * s, y: y - 39 * s, w: 28 * s, h: 39 * s }, 'chrome', BRASS, { line: 1.3, depth: 0, formSize: 6 * s });
  rim(ctx, stick, 0.5, 1.5, '#ffe0a0');
  candle(ctx, x, y - 39 * s, h, o.wax ?? '#efe2c8', o.lit ?? true);
}

/** The box a candlestick() paints into, its glow included (for the layer that holds it). */
export function candleBox(x: number, y: number, h: number): Box {
  const top = y - h * (39 / 40) - h - 14 - 72;
  return { x: x - 74, y: top, w: 148, h: y + 8 - top };
}

/**
 * A contract on old parchment, standing up in the air (held, floating, signed in the dark): `w` × `h` centred on (x, y),
 * turned `rot`, its top and bottom rolled, lines of close script, a red signature scrawled at its foot and a wax seal
 * on a ribbon. `sig`: the signature's colour (a burning one glows); `seal` the wax's.
 */
/** The textures contract() lays (list them in a card's `textures` whenever it draws a contract, so every card paints
 *  it the same way, whatever was painted before it). */
export const CONTRACT_TEXTURES = ['paper'] as const;

export function contract(ctx: Ctx, r: R, x: number, y: number, w: number, h: number, rot = 0, o: { sig?: string; seal?: string; burn?: number; title?: string } = {}): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const hw = w / 2;
  const hh = h / 2;
  const sheet: PathFn = (c) => {
    c.beginPath();
    c.moveTo(-hw, -hh);
    c.quadraticCurveTo(0, -hh + 5, hw, -hh);
    c.lineTo(hw + 2, hh);
    c.quadraticCurveTo(0, hh + 4, -hw - 2, hh);
    c.closePath();
  };
  castShadow(ctx, sheet, 6, 10, 0.45);
  solid(ctx, sheet, { x: -hw, y: -hh, w, h }, 'canvas', '#e8d4a6', { line: 1.6, depth: 0, ink: '#5a3a18' });
  within(ctx, sheet, () => {
    // age: foxing and darker edges
    surface(ctx, r, { x: -hw, y: -hh, w, h }, '#e8d4a6', { over: true, vary: 0.4, cells: 4, mottle: 0.35, strokes: 0, grain: 0.25, grainKind: 'canvas' });
    // parchment: its mottled colour, its fibre and the tooth of the skin catching the light (texture.ts: a card that
    // lists 'paper' in its textures; without it, the painted surface above stands)
    const all = (m: Ctx) => {
      sheet(m);
      m.fill();
    };
    const pb = { x: -hw - 2, y: -hh, w: w + 4, h: h + 4 };
    tex(ctx, 'paper', all, pb, { map: 'c', blend: 'multiply', alpha: 0.4, scale: Math.max(w, h) * 1.4, offset: [r() * 200, r() * 200] });
    tex(ctx, 'paper', all, pb, { alpha: 0.7, scale: Math.max(w, h) * 0.9, offset: [r() * 200, r() * 200] });
    bump(ctx, 'paper', all, pb, { alpha: 0.35, scale: Math.max(w, h) * 0.9 });
    const g = ctx.createRadialGradient(0, 0, Math.min(hw, hh) * 0.4, 0, 0, Math.max(hw, hh) * 1.1);
    g.addColorStop(0, rgba('#8a5a20', 0));
    g.addColorStop(1, rgba('#8a5a20', 0.5));
    ctx.fillStyle = g;
    ctx.fillRect(-hw, -hh, w, h);
    // the script: a title (the deal's terms, big, or a scrawl), then close lines of small strokes
    ctx.strokeStyle = rgba('#3a1a0a', 0.75);
    ctx.lineCap = 'round';
    let y0 = -hh + 24;
    if (o.title) {
      const fs = Math.round(w * 0.3);
      ctx.font = `${fs}px 'Lilita One', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#7a0a12';
      ctx.fillText(o.title, 0, -hh + 8 + fs * 0.55);
      y0 = -hh + 14 + fs;
    } else {
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-hw * 0.5, -hh + 14);
      for (let u = -0.5; u <= 0.5; u += 0.05) ctx.lineTo(hw * u, -hh + 14 + Math.sin(u * 40) * 1.5);
      ctx.stroke();
    }
    ctx.lineWidth = 0.75;
    for (let ly = y0; ly < hh - 26; ly += 5.5) {
      let lx = -hw + 8;
      const end = hw - 8 - (r() < 0.2 ? r() * hw * 0.6 : 0);
      ctx.beginPath();
      while (lx < end) {
        const wl = 4 + r() * 10;
        ctx.moveTo(lx, ly);
        for (let k = 0; k < wl; k += 2) ctx.lineTo(lx + k, ly + Math.sin((lx + k) * 1.7) * 0.9);
        lx += wl + 2.5;
      }
      ctx.stroke();
    }
    // the signature, scrawled at the foot
    const sig = o.sig ?? '#a8101a';
    ctx.strokeStyle = sig;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-hw * 0.7, hh - 14);
    for (let k = 0; k < 18; k++) ctx.lineTo(-hw * 0.7 + k * (hw * 0.06), hh - 14 + Math.sin(k * 1.9) * 5 - k * 0.2);
    ctx.stroke();
    ctx.strokeStyle = rgba('#3a1a0a', 0.6);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-hw * 0.75, hh - 8);
    ctx.lineTo(hw * 0.35, hh - 8);
    ctx.stroke();
    if (o.burn) {
      ctx.globalCompositeOperation = 'lighter';
      glowAt(ctx, -hw * 0.2, hh - 14, hw * 0.8, sig, 0.5 * o.burn, 0.4);
    }
  });
  // the rolls at the top and bottom
  for (const ry of [-hh, hh]) {
    const roll: PathFn = (c) => {
      c.beginPath();
      c.roundRect(-hw - 4, ry - 4, w + 8, 8, 4);
    };
    solid(ctx, roll, { x: -hw - 4, y: ry - 4, w: w + 8, h: 8 }, 'canvas', '#d8c08a', { line: 1.3, depth: 0, ink: '#5a3a18' });
  }
  // the seal on its ribbon
  const sx = hw * 0.55;
  const sy = hh - 12;
  ctx.fillStyle = '#7a1020';
  ctx.beginPath();
  ctx.moveTo(sx - 4, sy);
  ctx.lineTo(sx - 9, sy + 22);
  ctx.lineTo(sx - 4, sy + 18);
  ctx.lineTo(sx - 1, sy + 23);
  ctx.closePath();
  ctx.moveTo(sx + 4, sy);
  ctx.lineTo(sx + 9, sy + 22);
  ctx.lineTo(sx + 4, sy + 18);
  ctx.lineTo(sx + 1, sy + 23);
  ctx.closePath();
  ctx.fill();
  waxSeal(ctx, sx, sy, w * 0.13, o.seal ?? '#b01624');
  ctx.restore();
}

/** A wax seal (round, its edge squashed out in lobes, a stamp pressed into it), `rad` across, lit from the top left. */
function waxSeal(ctx: Ctx, x: number, y: number, rad: number, col = '#b01624'): void {
  const blob: PathFn = (c) => {
    c.beginPath();
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const rr = rad * (1 + Math.sin(i * 2.7) * 0.08);
      c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    c.closePath();
  };
  solid(ctx, blob, { x: x - rad, y: y - rad, w: rad * 2, h: rad * 2 }, 'plastic', col, { line: 1.2, depth: 0, ink: '#3a0206' });
  ctx.strokeStyle = rgba(shade(col, -0.4), 0.8);
  ctx.lineWidth = Math.max(0.8, rad * 0.12);
  ctx.beginPath();
  ctx.arc(x, y, rad * 0.6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffb0a0', 0.55);
  ctx.beginPath();
  ctx.arc(x, y, rad * 0.6, Math.PI * 0.9, Math.PI * 1.5);
  ctx.stroke();
}

/** A quill pen: a feather `len` long from its nib at (x, y), pointing up along `ang`, its nib inked `ink`. */
export function quill(ctx: Ctx, x: number, y: number, len: number, ang: number, col = '#f4ece0', ink = '#a8101a'): void {
  feather(ctx, x + Math.cos(ang) * len * 0.12, y + Math.sin(ang) * len * 0.12, len, ang, col, '#6a4a3a');
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#d8c8a8';
  ctx.lineWidth = Math.max(1, len * 0.035);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(ang) * len * 0.2, y + Math.sin(ang) * len * 0.2);
  ctx.stroke();
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(1, len * 0.03);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(ang) * len * 0.06, y + Math.sin(ang) * len * 0.06);
  ctx.stroke();
  ctx.restore();
}

/**
 * A die tumbling in the air, `s` across, centred on (x, y), turned `rot`: its top, front and side faces seen at three
 * quarters, the light on the top, pips on each (`pips`: top, front, side; a six reads at any size).
 */
export function die(ctx: Ctx, x: number, y: number, s: number, rot = 0, pips: [number, number, number] = [6, 5, 3], col = '#c8101e'): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const h = s / 2;
  const d = s * 0.32;
  const top: PathFn = (c) => {
    c.beginPath();
    c.moveTo(-h, -h);
    c.lineTo(h, -h);
    c.lineTo(h + d, -h - d);
    c.lineTo(-h + d, -h - d);
    c.closePath();
  };
  const front: PathFn = (c) => {
    c.beginPath();
    c.rect(-h, -h, s, s);
  };
  const side: PathFn = (c) => {
    c.beginPath();
    c.moveTo(h, -h);
    c.lineTo(h + d, -h - d);
    c.lineTo(h + d, h - d);
    c.lineTo(h, h);
    c.closePath();
  };
  for (const [path, fill] of [
    [top, mix(col, '#ff9a9a', 0.3)],
    [front, col],
    [side, shade(col, -0.35)],
  ] as const) {
    ctx.fillStyle = fill;
    path(ctx);
    ctx.fill();
  }
  // (each face's pips on its 3 × 3 grid, laid along the face's two edges)
  const grid: Record<number, [number, number][]> = {
    1: [[0.5, 0.5]],
    2: [[0.25, 0.25], [0.75, 0.75]],
    3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]],
    4: [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]],
    5: [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]],
    6: [[0.27, 0.22], [0.27, 0.5], [0.27, 0.78], [0.73, 0.22], [0.73, 0.5], [0.73, 0.78]],
  };
  const pipsOn = (o: [number, number], u: [number, number], v: [number, number], n: number, sq: number, a: number) => {
    ctx.fillStyle = rgba('#fff6ec', a);
    for (const [p, q] of grid[n]) {
      ctx.beginPath();
      ctx.ellipse(o[0] + u[0] * p + v[0] * q, o[1] + u[1] * p + v[1] * q, s * 0.075, s * 0.075 * sq, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  pipsOn([-h, -h], [s, 0], [0, s], pips[1], 1, 0.95);
  pipsOn([-h + d, -h - d], [s, 0], [-d, d], pips[0], 0.45, 0.9);
  pipsOn([h, -h], [d, -d], [0, s], pips[2], 1, 0.7);
  ctx.strokeStyle = '#3a0408';
  ctx.lineWidth = 1.4;
  ctx.lineJoin = 'round';
  for (const path of [top, front, side]) {
    path(ctx);
    ctx.stroke();
  }
  // the light's gloss along the top edge
  ctx.strokeStyle = rgba('#ffffff', 0.6);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-h + 2, -h);
  ctx.lineTo(h - 2, -h);
  ctx.stroke();
  ctx.restore();
}

/** Paint something, then turn it to dark glass (obsidian): its own light kept as a cold sheen, its colour gone, `col`
 *  glinting off its top left and its far corner. `box` holds it. */
export function obsidian(ctx: Ctx, box: Box, paint: (g: Ctx) => void, col = '#b07aff'): void {
  apart(ctx, (g) => {
    paint(g);
    // (the blend modes below paint the whole box: keep only where the thing is, after)
    const [keep, kx] = makeCanvas(g.canvas.width, g.canvas.height);
    kx.drawImage(g.canvas, 0, 0);
    g.save();
    g.globalCompositeOperation = 'saturation';
    g.fillStyle = '#808080';
    g.fillRect(box.x, box.y, box.w, box.h);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = '#3a3048';
    g.fillRect(box.x, box.y, box.w, box.h);
    g.globalCompositeOperation = 'source-atop';
    const gr = g.createLinearGradient(box.x, box.y, box.x + box.w, box.y + box.h);
    gr.addColorStop(0, rgba(col, 0.45));
    gr.addColorStop(0.35, rgba(col, 0));
    gr.addColorStop(0.7, rgba('#000000', 0.2));
    gr.addColorStop(1, rgba(col, 0.3));
    g.fillStyle = gr;
    g.fillRect(box.x, box.y, box.w, box.h);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(keep, 0, 0);
    g.restore();
  });
}

/**
 * Smoke in wisps (a curse's, incense's, a snuffed wick's): `n` soft curling ribbons rising from round (x, y) within
 * `rx`, `h` tall, `col` lit, each thinning and fading as it climbs and curling with `curl`.
 */
export function wisps(ctx: Ctx, r: R, x: number, y: number, rx: number, h: number, col: string, n = 5, a = 0.35, curl = 1): void {
  const k = Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.filter = `blur(${(2 * k).toFixed(1)}px)`;
  for (let i = 0; i < n; i++) {
    const x0 = x + (r() - 0.5) * 2 * rx;
    const ph = r() * 6;
    const steps = 14;
    let px = x0;
    let py = y;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const nx = x0 + Math.sin(ph + t * 5 * curl) * (6 + t * 22) * curl;
      const ny = y - t * h;
      ctx.strokeStyle = rgba(col, a * (1 - t) * (0.6 + r() * 0.4));
      ctx.lineWidth = 3 + t * 9;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      px = nx;
      py = ny;
    }
  }
  ctx.restore();
}

/** Paint something, then turn it to polished gold (a thing the Midas touch has caught): as gild() turns a foot. */
export function gilded(ctx: Ctx, box: Box, paint: (g: Ctx) => void, o: { from?: [number, number, number, number]; feather?: number } = {}): void {
  apart(ctx, (g) => {
    paint(g);
    gild(g, box, o);
  });
}
