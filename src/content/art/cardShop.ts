// The shop's world for the topping cards (card-*.ts): the Trattoria after closing, where the shop's and the tips'
// Legendaries live (Exclusive Menu, Legendary Pick, Free Lunch, Owner's Discount, Bottomless Pizza, Stockroom Key,
// Golden Touch, Golden God, Infinite Oven, Endless Feast). The same rooms (a corner of the Trattoria, its kitchen,
// Nonna's pantry, the cellar, out of focus and dimmed), the same marble counter, the same velvet and brass, so the set
// reads as one place. Full-art cards (560 × 600): the subject sits on the counter in the card's top third.

import { type Box, type R, castShadow, crevice, glowAt, groundShadow, rim, solid, within } from '../../art/scene/kit';
import { kitCrop } from '../../art/scene/card';
import { kitSpec } from '../../art/scene/layers';
import { drape } from '../../art/scene/props';
import { shaft } from '../../art/scene/light';
import { board, marbleVeins, varnish } from '../../art/scene/materials';
import { surface } from '../../art/scene/paint';
import { GOLD_COL, goldSolid } from '../../art/scene/treasure';
import type { BackdropId } from '../../art/backdrops';
import { texture } from '../../art/style/kit';
import { type Ctx, mix, rgba, shade } from '../../art/util';

export const W = 560;
export const H = 600;
/** The counter's top edge (the back of its marble) and its front lip: what the props stand on. */
export const TOP = 182;
export const LIP = 206;

/**
 * A room of the shop's world as the backdrop: the screen box `crop` of the place's still, out of focus, over the whole
 * card (a little past it, for the tilt), dimmed and warmed by `tint` (a multiply) so the lit subject reads on it. The
 * card's file imports the place's scene (import './scene-<file>'): the backdrops' scenes load an act at a time.
 */
export function room(ctx: Ctx, place: BackdropId, crop: Box, tint = '#5a3a46', blur = 2.4): void {
  kitCrop(ctx, kitSpec(place), crop, { x: -24, y: -24, w: W + 48, h: H + 48 }, { blur });
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

/** A pool of light on the wall behind the subject (a lamp's, a spot's spill), added. */
export function wallGlow(ctx: Ctx, x: number, y: number, r: number, col = '#ffd890', a = 0.3): void {
  glowAt(ctx, x, y, r, col, a, 0.8);
}

/**
 * The Trattoria's serving counter across the card: a white marble top seen from just above (from TOP back to LIP at
 * the front), a brass rail along its lip, and a varnished walnut front in raised panels down to the bottom. `lit`: the
 * x where the light on it is brightest (a lamp or a spot over it).
 */
export function counter(ctx: Ctx, r: R, lit = W / 2, o: { marble?: string; wood?: string } = {}): void {
  const marble = o.marble ?? '#d2c6b6';
  const wood = o.wood ?? '#5a2e18';
  // the front: walnut boards, then raised panels, varnished, the light falling off downwards
  const front: Box = { x: -10, y: LIP, w: W + 20, h: H - LIP + 10 };
  for (let i = 0; i < 12; i++) board(ctx, r, front.x, front.y + i * 34, front.w, 34, shade(wood, (i % 3) * 0.03 - 0.04));
  ctx.save();
  ctx.strokeStyle = rgba('#1a0804', 0.7);
  ctx.lineWidth = 2;
  for (const px of [40, 200, 360, 520]) {
    const pb = { x: px - 70, y: LIP + 40, w: 140, h: 170 };
    ctx.strokeRect(pb.x, pb.y, pb.w, pb.h);
    ctx.strokeStyle = rgba('#d8a070', 0.25);
    ctx.strokeRect(pb.x + 2, pb.y + 2, pb.w, pb.h);
    ctx.strokeStyle = rgba('#1a0804', 0.7);
  }
  ctx.restore();
  varnish(ctx, front, [{ x: lit, a: 0.5, w: 90 }], { sheen: 0.1, vertical: true });
  const fall = ctx.createLinearGradient(0, LIP, 0, H);
  fall.addColorStop(0, rgba('#0a0402', 0.1));
  fall.addColorStop(1, rgba('#0a0402', 0.7));
  ctx.fillStyle = fall;
  ctx.fillRect(front.x, front.y, front.w, front.h);
  crevice(ctx, -10, W + 10, LIP, 26, 0.55);
  // the marble top, its back edge darker (further from the light), veined in its perspective
  const top = (c: Ctx) => {
    c.beginPath();
    c.rect(-10, TOP, W + 20, LIP - TOP);
  };
  within(ctx, top, () => {
    surface(ctx, r, { x: -10, y: TOP, w: W + 20, h: LIP - TOP }, marble, { vary: 0.35, cells: 5, mottle: 0.2, strokes: 0.2, strokeAng: 0, grain: 0.1, grainKind: 'stone' });
    marbleVeins(ctx, r, { x: -10, y: TOP, w: W + 20, h: LIP - TOP }, (u, v) => [-10 + u * (W + 20), TOP + v * (LIP - TOP)], { n: 10, a: 0.45, w: 1.3, ang: -0.1, col: '#7a6a70' });
    const g = ctx.createLinearGradient(0, TOP, 0, LIP);
    g.addColorStop(0, rgba('#2a1a20', 0.6));
    g.addColorStop(1, rgba('#2a1a20', 0));
    ctx.fillStyle = g;
    ctx.fillRect(-10, TOP, W + 20, LIP - TOP);
    glowAt(ctx, lit, TOP + 12, 150, '#fff0d0', 0.28, 0.2);
  });
  // the brass rail on the lip, lit along its top
  const rail = (c: Ctx) => {
    c.beginPath();
    c.rect(-10, LIP - 2, W + 20, 7);
  };
  solid(ctx, rail, { x: -10, y: LIP - 2, w: W + 20, h: 7 }, 'chrome', '#c89a3a', { line: 1.4, depth: 0, formSize: 4 });
  ctx.fillStyle = rgba('#fff0b0', 0.6);
  ctx.fillRect(-10, LIP - 1, W + 20, 1.2);
}

/** A spotlight's shaft down through the dark onto (x, y), `w` wide where it lands (light that adds). */
export function spot(ctx: Ctx, r: R, x: number, y: number, w: number, col = '#ffe9b8', a = 0.32): void {
  shaft(ctx, r, [x - w * 0.12, -10, x + w * 0.12, -10], [x - w / 2, y, x + w / 2, y], col, a, { streaks: 6, motes: 0 });
}

/** The spot's pool where it lands on the counter top (added). */
export function pool(ctx: Ctx, x: number, w: number, col = '#fff0c8', a = 0.45): void {
  glowAt(ctx, x, (TOP + LIP) / 2, w / 2, col, a, 0.12);
}

/**
 * A tufted velvet cushion lying on the counter, centred on (x, y) (its bottom), `w` wide: plump, buttoned, gold
 * tassels at its corners, the light catching the nap along its top.
 */
export function cushion(ctx: Ctx, r: R, x: number, y: number, w: number, col = '#8e1426'): void {
  const h = w * 0.28;
  const path = (c: Ctx) => {
    c.beginPath();
    c.moveTo(x - w / 2, y - h * 0.35);
    c.bezierCurveTo(x - w / 2 - 4, y - h * 1.05, x - w * 0.2, y - h * 1.12, x, y - h);
    c.bezierCurveTo(x + w * 0.2, y - h * 1.12, x + w / 2 + 4, y - h * 1.05, x + w / 2, y - h * 0.35);
    c.bezierCurveTo(x + w / 2 + 3, y + 2, x + w * 0.2, y + 3, x, y + 2);
    c.bezierCurveTo(x - w * 0.2, y + 3, x - w / 2 - 3, y + 2, x - w / 2, y - h * 0.35);
    c.closePath();
  };
  groundShadow(ctx, x + 6, y + 1, w * 0.52, 6, 0.6);
  castShadow(ctx, path, 4, 6, 0.4);
  solid(ctx, path, { x: x - w / 2, y: y - h * 1.12, w, h: h * 1.15 }, 'plush', col, { line: 2, depth: 0 });
  within(ctx, path, () => {
    texture(ctx, 'fleece', { x: x - w / 2, y: y - h * 1.2, w, h: h * 1.3 }, 0.25, 0.7);
    // the tufts: buttons pulling the velvet into dimples
    for (const [bx, by] of [
      [-0.25, -0.62],
      [0.25, -0.62],
      [0, -0.5],
    ] as const) {
      const px = x + bx * w;
      const py = y + by * h;
      const g = ctx.createRadialGradient(px, py, 0, px, py, w * 0.11);
      g.addColorStop(0, rgba('#1a0206', 0.55));
      g.addColorStop(1, rgba('#1a0206', 0));
      ctx.fillStyle = g;
      ctx.fillRect(px - w * 0.12, py - w * 0.12, w * 0.24, w * 0.24);
      ctx.fillStyle = GOLD_COL.body;
      ctx.beginPath();
      ctx.arc(px, py, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    // the nap catching the light along its top
    const g = ctx.createLinearGradient(0, y - h * 1.1, 0, y - h * 0.5);
    g.addColorStop(0, rgba('#ff9aa8', 0.35));
    g.addColorStop(1, rgba('#ff9aa8', 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - w / 2, y - h * 1.2, w, h * 0.8);
  });
  rim(ctx, path, 0.35, 2);
  // the tassels
  for (const sx of [-1, 1]) {
    const tx = x + (sx * w) / 2;
    const ty = y - h * 0.35;
    const tas = (c: Ctx) => {
      c.beginPath();
      c.moveTo(tx - 2, ty);
      c.lineTo(tx + 2, ty);
      c.lineTo(tx + 5 + sx * 2, ty + 14);
      c.lineTo(tx - 5 + sx * 2, ty + 14);
      c.closePath();
    };
    goldSolid(ctx, tas, { x: tx - 6, y: ty, w: 12, h: 14 }, { line: 1.2, polish: 0.3 });
  }
  void r;
}

/** A marble plinth standing on the floor (its foot at y), gold trim at its top and base, lit from the left. */
export function plinth(ctx: Ctx, r: R, x: number, y: number, w: number, h: number): void {
  const body = (c: Ctx) => {
    c.beginPath();
    c.rect(x - w / 2, y - h, w, h);
  };
  castShadow(ctx, body, 8, 12, 0.5);
  solid(ctx, body, { x: x - w / 2, y: y - h, w, h }, 'stone', '#e6ddd0', { line: 2, depth: 0 });
  within(ctx, body, () => {
    marbleVeins(ctx, r, { x: x - w / 2, y: y - h, w, h }, (u, v) => [x - w / 2 + u * w, y - h + v * h], { n: 5, a: 0.3, w: 1.1, ang: -1.1 });
    const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    g.addColorStop(0, rgba('#fff8e8', 0.25));
    g.addColorStop(0.55, rgba('#000000', 0));
    g.addColorStop(1, rgba('#1a1020', 0.45));
    ctx.fillStyle = g;
    ctx.fillRect(x - w / 2, y - h, w, h);
  });
  for (const [ty, th, k] of [
    [y - h - 8, 10, 1.12],
    [y - 12, 12, 1.16],
  ] as const) {
    const trim = (c: Ctx) => {
      c.beginPath();
      c.roundRect(x - (w * k) / 2, ty, w * k, th, 2);
    };
    goldSolid(ctx, trim, { x: x - (w * k) / 2, y: ty, w: w * k, h: th }, { line: 1.6, polish: 0.5 });
  }
}

/** A warm patch over part of a foot (footIn's `over`): the spill from what lights it. */
export function warmSide(c: Ctx, x: number, y: number, rx: number, ry: number, col = '#ffe0a8', a = 0.35): void {
  const g = c.createRadialGradient(x, y, 0, x, y, rx);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(1, rgba(col, 0));
  c.save();
  c.globalCompositeOperation = 'source-atop';
  c.translate(x, y);
  c.scale(1, ry / rx);
  c.translate(-x, -y);
  c.fillStyle = g;
  c.fillRect(x - rx, y - rx, rx * 2, rx * 2);
  c.restore();
}

/** A colour a touch further back (for the room's things seen through its air). */
export const back = (col: string, k = 0.3): string => mix(col, '#2a1a22', k);

/**
 * A Trattoria table in its red-checked cloth across the card: the top seen from just above (TOP back to LIP, the
 * checks widening towards the front), the cloth falling over the front edge in folds down to the bottom, the checks
 * bending with them. `lit`: the x of the lamp over it; `glow` its light's colour (a night sky's, a fire's).
 */
export function checkTable(ctx: Ctx, r: R, lit = W / 2, o: { a?: string; b?: string; glow?: string } = {}): void {
  const ca = o.a ?? '#c8283a';
  const cb = o.b ?? '#f4ead8';
  // the top: checks in perspective (the vanishing point above the card's middle)
  const vx = W / 2;
  const vy = TOP - 260;
  const top = (c: Ctx) => {
    c.beginPath();
    c.rect(-10, TOP, W + 20, LIP - TOP);
  };
  within(ctx, top, () => {
    ctx.fillStyle = cb;
    ctx.fillRect(-10, TOP, W + 20, LIP - TOP);
    const rows = 3;
    const cell = 34;
    for (let i = 0; i < rows; i++) {
      const v0 = i / rows;
      const v1 = (i + 1) / rows;
      const y0 = TOP + (LIP - TOP) * v0;
      const y1 = TOP + (LIP - TOP) * v1;
      // (each column's edge runs to the vanishing point)
      const at = (X: number, y: number) => vx + ((X - vx) * (y - vy)) / (LIP - vy);
      for (let j = -12; j <= 12; j++) {
        if ((i + j) % 2 === 0) continue;
        const X0 = vx + j * cell;
        const X1 = X0 + cell;
        ctx.fillStyle = rgba(ca, 0.85);
        ctx.beginPath();
        ctx.moveTo(at(X0, y0), y0);
        ctx.lineTo(at(X1, y0), y0);
        ctx.lineTo(at(X1, y1), y1);
        ctx.lineTo(at(X0, y1), y1);
        ctx.closePath();
        ctx.fill();
      }
    }
    texture(ctx, 'canvas', { x: -10, y: TOP, w: W + 20, h: LIP - TOP }, 0.3, 0.8);
    const g = ctx.createLinearGradient(0, TOP, 0, LIP);
    g.addColorStop(0, rgba('#2a1018', 0.55));
    g.addColorStop(1, rgba('#2a1018', 0));
    ctx.fillStyle = g;
    ctx.fillRect(-10, TOP, W + 20, LIP - TOP);
    glowAt(ctx, lit, TOP + 14, 170, o.glow ?? '#fff0d0', 0.3, 0.2);
  });
  // the cloth over the edge, hanging in folds, the checks bending with them
  const drop = (c: Ctx) => {
    c.beginPath();
    c.moveTo(-10, LIP - 1);
    c.lineTo(W + 10, LIP - 1);
    c.lineTo(W + 10, H + 10);
    c.lineTo(-10, H + 10);
    c.closePath();
  };
  drape(ctx, drop, { x: -10, y: LIP - 1, w: W + 20, h: H - LIP + 12 }, cb, {
    fold: 40,
    depth: 1,
    phase: 0.6,
    pattern: (c, fold) => {
      const cell = 36;
      for (let y = LIP - 1; y < H + 10; y += cell)
        for (let x = -10; x < W + 10; x += 4) {
          const bend = fold(x, y + cell / 2) * 5;
          const col = Math.floor((x + 400 + bend) / cell);
          const row = Math.floor((y - LIP) / cell);
          if ((col + row) % 2) continue;
          c.fillStyle = rgba(ca, 0.85);
          c.fillRect(x, y, 4.5, cell);
        }
    },
  });
  // the edge's shadow under the lip, and the light falling off down the drop
  crevice(ctx, -10, W + 10, LIP, 18, 0.5);
  const fall = ctx.createLinearGradient(0, LIP, 0, H);
  fall.addColorStop(0, rgba('#0a0204', 0));
  fall.addColorStop(1, rgba('#0a0204', 0.75));
  ctx.fillStyle = fall;
  ctx.fillRect(-10, LIP, W + 20, H - LIP + 10);
  void r;
}

/**
 * The Trattoria's polished floor of red and cream tiles from `y0` (where it meets the wall, or the far edge of what
 * stands on it) to the bottom: the tiles in perspective, the light's sheen across them, falling into shadow at the
 * front. `lit`: the x of the light over it.
 */
export function checkFloor(ctx: Ctx, r: R, y0: number, lit = W / 2, o: { a?: string; b?: string } = {}): void {
  const ca = o.a ?? '#a8283a';
  const cb = o.b ?? '#e8dcc4';
  const vx = W / 2;
  const vy = y0 - 300;
  const box = { x: -10, y: y0, w: W + 20, h: H - y0 + 10 };
  ctx.fillStyle = cb;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  const at = (X: number, y: number) => vx + ((X - vx) * (y - vy)) / (H - vy);
  // rows: each one deeper than the last towards the front (perspective)
  const rows: number[] = [y0];
  for (let s = 12; rows[rows.length - 1] < H + 10; s *= 1.32) rows.push(rows[rows.length - 1] + s);
  const cell = 96;
  for (let i = 0; i < rows.length - 1; i++)
    for (let j = -10; j <= 10; j++) {
      if ((i + j) % 2 === 0) continue;
      const X0 = vx + j * cell;
      const X1 = X0 + cell;
      const [a, b] = [rows[i], rows[i + 1]];
      ctx.fillStyle = shade(ca, (r() - 0.5) * 0.08);
      ctx.beginPath();
      ctx.moveTo(at(X0, a), a);
      ctx.lineTo(at(X1, a), a);
      ctx.lineTo(at(X1, b), b);
      ctx.lineTo(at(X0, b), b);
      ctx.closePath();
      ctx.fill();
    }
  surface(ctx, r, box, cb, { over: true, vary: 0.25, cells: 4, mottle: 0.15, strokes: 0, grain: 0.12, grainKind: 'stone' });
  // the polish: the light's long reflection across the tiles, the far floor in shade
  glowAt(ctx, lit, y0 + 50, 160, '#fff0d0', 0.3, 0.35);
  const fall = ctx.createLinearGradient(0, y0, 0, H);
  fall.addColorStop(0, rgba('#1a0810', 0.5));
  fall.addColorStop(0.2, rgba('#1a0810', 0.15));
  fall.addColorStop(1, rgba('#0a0204', 0.8));
  ctx.fillStyle = fall;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  crevice(ctx, -10, W + 10, y0, 14, 0.45);
}
