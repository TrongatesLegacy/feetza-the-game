// The trade-offs' world for the topping cards (card-*.ts): the Devil's parlour behind the Trattoria, one dark room
// where deals are struck (Devil's Deal, All In, Godspeed, Midas' Curse, Oblivion Peel, Sacrifice, Phoenix Pact,
// Warlord, Overclock, Apex Predator, Vow of Focus). The same damask wall in the dark (each deal's paper and light),
// the same baize card table with its carved mahogany front and brass edge, the same candles in brass sticks, so the
// set reads as one place; on the table, each deal's things: a contract and its quill, dice, the Devil across the
// table. Every card shows both sides of its deal where it can (what you get and what it costs). Full-art cards
// (560 × 600, the shop's TOP and LIP): the subject stands on the table in the card's top third. Also generic: dark
// glass (obsidian), gold (gilded), smoke in wisps.

import { type Box, type PathFn, type R, castShadow, crevice, glowAt, groundShadow, rim, solid, within } from '../../art/scene/kit';
import { feather } from '../../art/scene/divine';
import { board, varnish } from '../../art/scene/materials';
import { surface } from '../../art/scene/paint';
import { candle } from '../../art/scene/props';
import { GOLD_COL, gild } from '../../art/scene/treasure';
import { texture } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba, shade } from '../../art/util';
import { apart } from './cardBits';
import { H, LIP, TOP, W } from './cardShop';

export { H, LIP, TOP, W } from './cardShop';

/** The whole card and a little past it (for the tilt). */
const ALL: Box = { x: -24, y: -24, w: W + 48, h: H + 48 };
/** Brass, as the kit paints it (the counter's rail). */
export const BRASS = '#c89a3a';

/**
 * The parlour's back wall over the whole card: oxblood damask paper in the dark, a picture rail across it, and the
 * light of the room's candles pooled on it at `lit` (x, y) in `glow`. `paper`: another paper (a deal's own colour).
 */
export function parlour(ctx: Ctx, r: R, o: { lit?: [number, number]; glow?: string; glowA?: number; paper?: string } = {}): void {
  const paper = o.paper ?? '#4a1018';
  ctx.fillStyle = paper;
  ctx.fillRect(ALL.x, ALL.y, ALL.w, ALL.h);
  surface(ctx, r, ALL, paper, { over: true, vary: 0.3, cells: 6, mottle: 0.25, strokes: 0.1, strokeAng: Math.PI / 2, grain: 0.18, grainKind: 'canvas' });
  damask(ctx, { x: ALL.x, y: ALL.y, w: ALL.w, h: TOP + 30 - ALL.y }, paper);
  // the picture rail: a dark moulding with a gilt bead
  const y = 34;
  ctx.fillStyle = shade('#2a1008', -0.1);
  ctx.fillRect(ALL.x, y, ALL.w, 9);
  ctx.fillStyle = rgba('#d8a850', 0.5);
  ctx.fillRect(ALL.x, y + 1, ALL.w, 1.4);
  ctx.fillStyle = rgba('#000000', 0.45);
  ctx.fillRect(ALL.x, y + 9, ALL.w, 3);
  // the room's dark, the candles' light pooled on the wall
  const fall = ctx.createLinearGradient(0, ALL.y, 0, TOP);
  fall.addColorStop(0, rgba('#0a0204', 0.7));
  fall.addColorStop(0.5, rgba('#0a0204', 0.3));
  fall.addColorStop(1, rgba('#0a0204', 0.45));
  ctx.fillStyle = fall;
  ctx.fillRect(ALL.x, ALL.y, ALL.w, ALL.h);
  const [lx, ly] = o.lit ?? [W / 2, TOP - 40];
  glowAt(ctx, lx, ly, 230, o.glow ?? '#ffb060', o.glowA ?? 0.3, 0.8);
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
 * The card table across the card: a baize top seen from just above (TOP back to LIP), a gold tooled line round it, a
 * brass-bound mahogany edge, a carved front in raised panels down to the bottom, varnished, falling into the dark.
 * `lit`: the x where the light on it is brightest; `cloth` the baize (green; black velvet for a grave deal; red);
 * `glow` the light's colour.
 */
export function dealTable(ctx: Ctx, r: R, lit = W / 2, o: { cloth?: string; wood?: string; glow?: string } = {}): void {
  const cloth = o.cloth ?? '#1c5a3a';
  const wood = o.wood ?? '#4a1a10';
  // the front: mahogany boards in raised panels, varnished, the light falling off downwards
  const front: Box = { x: -10, y: LIP, w: W + 20, h: H - LIP + 10 };
  for (let i = 0; i < 12; i++) board(ctx, r, front.x, front.y + i * 34, front.w, 34, shade(wood, (i % 3) * 0.03 - 0.04));
  ctx.save();
  for (const px of [50, 210, 370, 530]) {
    const pb = { x: px - 66, y: LIP + 30, w: 132, h: 160 };
    ctx.strokeStyle = rgba('#120402', 0.75);
    ctx.lineWidth = 2.2;
    ctx.strokeRect(pb.x, pb.y, pb.w, pb.h);
    ctx.strokeStyle = rgba('#e0a070', 0.22);
    ctx.strokeRect(pb.x + 2, pb.y + 2, pb.w, pb.h);
    // a gilt bead inside each panel
    ctx.strokeStyle = rgba(GOLD_COL.body, 0.35);
    ctx.lineWidth = 1;
    ctx.strokeRect(pb.x + 10, pb.y + 10, pb.w - 20, pb.h - 20);
  }
  ctx.restore();
  varnish(ctx, front, [{ x: lit, a: 0.45, w: 90 }], { sheen: 0.1, vertical: true });
  const fall = ctx.createLinearGradient(0, LIP, 0, H);
  fall.addColorStop(0, rgba('#0a0204', 0.15));
  fall.addColorStop(1, rgba('#0a0204', 0.75));
  ctx.fillStyle = fall;
  ctx.fillRect(front.x, front.y, front.w, front.h);
  crevice(ctx, -10, W + 10, LIP + 6, 24, 0.55);
  // the baize top, its back darker (further from the light), the light pooled where it falls
  const top: PathFn = (c) => {
    c.beginPath();
    c.rect(-10, TOP, W + 20, LIP - TOP);
  };
  within(ctx, top, () => {
    surface(ctx, r, { x: -10, y: TOP, w: W + 20, h: LIP - TOP }, cloth, { vary: 0.3, cells: 6, mottle: 0.25, strokes: 0, grain: 0.3, grainKind: 'fleece' });
    texture(ctx, 'fleece', { x: -10, y: TOP, w: W + 20, h: LIP - TOP }, 0.3, 0.6);
    const g = ctx.createLinearGradient(0, TOP, 0, LIP);
    g.addColorStop(0, rgba('#0a0204', 0.6));
    g.addColorStop(1, rgba('#0a0204', 0));
    ctx.fillStyle = g;
    ctx.fillRect(-10, TOP, W + 20, LIP - TOP);
    glowAt(ctx, lit, TOP + 14, 170, o.glow ?? '#ffd8a0', 0.3, 0.18);
    // the gold tooled line near the front edge
    ctx.strokeStyle = rgba(GOLD_COL.body, 0.55);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-10, LIP - 5);
    ctx.lineTo(W + 10, LIP - 5);
    ctx.stroke();
  });
  // the brass-bound edge, lit along its top
  const rail: PathFn = (c) => {
    c.beginPath();
    c.rect(-10, LIP - 1, W + 20, 8);
  };
  solid(ctx, rail, { x: -10, y: LIP - 1, w: W + 20, h: 8 }, 'chrome', BRASS, { line: 1.4, depth: 0, formSize: 4 });
  ctx.fillStyle = rgba('#fff0b0', 0.55);
  ctx.fillRect(-10, LIP, W + 20, 1.2);
  glowAt(ctx, lit, LIP + 2, 120, '#fff0c0', 0.25, 0.1);
}

/**
 * A lit candle in a brass stick standing on the table at (x, y) (its foot), the candle `h` tall: a domed foot, a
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

/** The box round several boxes. */
export function boxAround(...bs: Box[]): Box {
  const x = Math.min(...bs.map((b) => b.x));
  const y = Math.min(...bs.map((b) => b.y));
  return { x, y, w: Math.max(...bs.map((b) => b.x + b.w)) - x, h: Math.max(...bs.map((b) => b.y + b.h)) - y };
}

/**
 * A contract on old parchment, standing up in the air (held, floating, signed in the dark): `w` × `h` centred on (x, y),
 * turned `rot`, its top and bottom rolled, lines of close script, a red signature scrawled at its foot and a wax seal
 * on a ribbon. `sig`: the signature's colour (a burning one glows); `seal` the wax's.
 */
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
export function waxSeal(ctx: Ctx, x: number, y: number, rad: number, col = '#b01624'): void {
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
 * The Devil, a shape in the dark across the table: a horned head and shoulders `s` wide centred on (x, y) (its head's
 * middle), black against the wall, a red rim light along its edge, two burning eyes and a thin grin. `eyes`: their
 * colour; `open` how open (0 shut … 1).
 */
export function devilShade(ctx: Ctx, x: number, y: number, s: number, o: { eyes?: string; rimCol?: string; open?: number } = {}): void {
  const k = s / 200;
  const P = (dx: number, dy: number): [number, number] => [x + dx * k, y + dy * k];
  const body: PathFn = (c) => {
    c.beginPath();
    // the shoulders, wide and low
    c.moveTo(...P(-200, 260));
    c.bezierCurveTo(...P(-190, 140), ...P(-120, 110), ...P(-60, 90));
    // the neck to the jaw, a pointed chin
    c.bezierCurveTo(...P(-50, 70), ...P(-40, 60), ...P(-18, 62));
    c.lineTo(...P(0, 74));
    c.lineTo(...P(18, 62));
    c.bezierCurveTo(...P(40, 60), ...P(50, 70), ...P(60, 90));
    c.bezierCurveTo(...P(120, 110), ...P(190, 140), ...P(200, 260));
    c.closePath();
    // the head
    c.moveTo(...P(0, 64));
    c.bezierCurveTo(...P(-44, 60), ...P(-58, 10), ...P(-52, -24));
    // the left horn, curling up and out
    c.bezierCurveTo(...P(-80, -40), ...P(-108, -76), ...P(-96, -128));
    c.bezierCurveTo(...P(-84, -96), ...P(-62, -70), ...P(-36, -58));
    c.bezierCurveTo(...P(-20, -66), ...P(20, -66), ...P(36, -58));
    c.bezierCurveTo(...P(62, -70), ...P(84, -96), ...P(96, -128));
    c.bezierCurveTo(...P(108, -76), ...P(80, -40), ...P(52, -24));
    c.bezierCurveTo(...P(58, 10), ...P(44, 60), ...P(0, 64));
    c.closePath();
  };
  ctx.save();
  ctx.fillStyle = '#0a0204';
  body(ctx);
  ctx.fill();
  // the red rim along its edge (the fire behind it)
  within(ctx, body, () => {
    ctx.strokeStyle = rgba(o.rimCol ?? '#ff3a1a', 0.55);
    ctx.lineWidth = 6 * k;
    ctx.filter = `blur(${(3 * k).toFixed(1)}px)`;
    body(ctx);
    ctx.stroke();
    ctx.filter = 'none';
    // a faint form: the brow and cheekbones caught by the red
    glowAt(ctx, x, y - 10 * k, 60 * k, o.rimCol ?? '#ff3a1a', 0.08, 0.9);
  });
  const open = o.open ?? 1;
  const eye = o.eyes ?? '#ffcf3a';
  ctx.globalCompositeOperation = 'lighter';
  for (const sd of [-1, 1]) {
    const [ex, ey] = P(sd * 22, -4);
    glowAt(ctx, ex, ey, 26 * k, '#ff4a1a', 0.55 * open);
    ctx.fillStyle = rgba(eye, 0.95);
    ctx.beginPath();
    ctx.moveTo(ex - sd * 13 * k, ey - 4 * k);
    ctx.quadraticCurveTo(ex, ey - 7 * k * open, ex + sd * 11 * k, ey + 3 * k);
    ctx.quadraticCurveTo(ex, ey + 4 * k * open, ex - sd * 13 * k, ey - 4 * k);
    ctx.fill();
    ctx.fillStyle = rgba('#fffbe8', 0.95);
    ctx.beginPath();
    ctx.ellipse(ex, ey - 0.5 * k, 2.2 * k, 3 * k * open, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // the grin: a thin curve of fire
  ctx.strokeStyle = rgba('#ff7a2a', 0.85);
  ctx.lineWidth = 2.4 * k;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(...P(-24, 30));
  ctx.quadraticCurveTo(...P(0, 46), ...P(24, 30));
  ctx.stroke();
  ctx.restore();
}

/** A deal's glow of red light from below the table's edge (the Devil's fire), laid over a wall or a figure. */
export function hellGlow(ctx: Ctx, x: number, y: number, rad: number, a = 0.35, col = '#ff3a1a'): void {
  glowAt(ctx, x, y, rad, col, a, 0.6);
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
