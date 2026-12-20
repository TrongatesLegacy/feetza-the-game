// The sky's world for the topping cards (card-*.ts): the Trattoria's roof terrace by night (Rooftop Slice after dark),
// where the sky's and the gods' Legendaries play out over the city (Pizzapocalypse, Thunder Peel, Bolt from the Blue,
// Total Eclipse, Singularity, Black Hole, Supernova, Phoenix Oven, Dragon's Breath, Frost Giant). The same night sky,
// the same skyline and parapet (the Rooftop's own, its windows lit), the same blue gingham table, so the set reads as
// one place; each card's sky does what its topping does. Full-art cards (560 × 600, the shop's TOP and LIP): the sky
// fills the card's top third, the feet stand on the table in front of the parapet.

import { type Box, type R, lightPool } from '../../art/scene/kit';
import { kitCrop } from '../../art/scene/card';
import { kitSpec } from '../../art/scene/layers';
import { drift, lay } from '../../art/scene/paint';
import { cloud, horizonGlow, skyFill, stars } from '../../art/scene/sky';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { apart } from './cardBits';
import { H, TOP, W, checkTable } from './cardShop';
import { cardCache } from '../../art/scene/cardCache';
// (the rooftop's scene, whose sky the cards paint: the backdrops' scenes load an act at a time, src/game/sceneLoad.ts)
import './scene-rooftop';

const C = cardCache('shared');

export { H, LIP, TOP, W } from './cardShop';

/** The whole card and a little past it (for the tilt). */
const ALL: Box = { x: -24, y: -24, w: W + 48, h: H + 48 };
/** The Rooftop's screen box the skyline is cropped from, and where it lands on the card (its coping just behind the
 * table, its towers' tops about a third of the way down the sky). */
const CROP: Box = { x: 260, y: 139, w: 1400, h: 520 };
const DST: Box = { x: -24, y: -24, w: W + 48, h: (W + 48) * (520 / 1400) };
/** The box the skyline paints into (a layer of its own over a sky that moves: a corona, a storm). */
export const CITY: Box = { x: 0, y: 0, w: W, h: TOP + 6 };

/** The night sky over the whole card: deep at the top, warming to the city's glow over the roofs, stars. `stops` for
 * another night (a storm's, a twilight's), `stars` how many; `to` where it runs down to (the roofs' line, TOP, by
 * default: a card that sets its city lower takes its sky down with it). */
export function nightSky(ctx: Ctx, r: R, o: { stops?: [number, string][]; stars?: number; glow?: string; glowA?: number; to?: number } = {}): void {
  const to = o.to ?? TOP;
  const box: Box = { x: ALL.x, y: ALL.y, w: ALL.w, h: to + 40 - ALL.y };
  skyFill(ctx, box, o.stops ?? [
    [0, '#05071a'],
    [0.45, '#121840'],
    [0.8, '#2a2856'],
    [1, '#5a3a5c'],
  ]);
  lay(ctx, drift('#3a3a7a', '#04061a', 3, 65, 160, 48), box, 0.22);
  stars(ctx, r, { x: ALL.x, y: ALL.y, w: ALL.w, h: to * 0.7 }, o.stars ?? 140);
  horizonGlow(ctx, to - 6, 90, o.glow ?? '#c46a5a', o.glowA ?? 0.35, ALL.x, ALL.x + ALL.w);
}

/**
 * The city and the terrace's parapet by night: the Rooftop's own towers and roofs (cropped from its still, the day
 * painted over in the night's blue, the windows lit), then its brick parapet and the pots on it, out of focus.
 * `lights`: how many windows are lit (0…1); `tint` the night's colour; `lit` a light low over the roofs (a fire's, a
 * flash's) catching their tops; `top` where the tallest towers are cut off (flat roofs: the sky above is the card's);
 * `parapet: false` the city alone (a card that looks out over it from somewhere else).
 */
export function skyline(ctx: Ctx, r: R, o: { tint?: string; lights?: number; lit?: [number, number, string, number]; top?: number; parapet?: boolean } = {}): void {
  const tint = o.tint ?? '#121838';
  apart(ctx, (g) => {
    solidCrop(g, ['far', 'mid']);
    // (no tower above `top`: the sky over the roofs stays the card's own, its eclipse or its storm in front of nothing)
    g.clearRect(ALL.x, ALL.y, ALL.w, (o.top ?? 100) - ALL.y);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = rgba(tint, 0.82);
    g.fillRect(ALL.x, ALL.y, ALL.w, TOP + 30);
    // the windows lit: warm and a few cold blue (a television), only where there's a building
    const n = Math.round(300 * (o.lights ?? 0.8));
    for (let i = 0; i < n; i++) {
      const x = ALL.x + r() * ALL.w;
      const y = 50 + r() * (TOP - 60);
      g.fillStyle = rgba(r() < 0.12 ? '#a8d0ff' : r() < 0.5 ? '#ffd27a' : '#ffc060', 0.6 + r() * 0.4);
      g.fillRect(x, y, 2.4 + r() * 1.2, 3);
    }
    if (o.lit) {
      const [lx, ly, col, a] = o.lit;
      // (on the buildings only: a light pool laid source-atop, not added over the sky)
      lightPool(g, lx, ly, 260, 156, col, a * 0.6, 'source-atop');
    }
  });
  if (o.parapet === false) return;
  apart(ctx, (g) => {
    solidCrop(g, ['parapet', 'potsL', 'potsR']);
    g.clearRect(ALL.x, ALL.y, ALL.w, (o.top ?? 100) - ALL.y);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = rgba(tint, 0.62);
    g.fillRect(ALL.x, ALL.y, ALL.w, TOP + 30);
    if (o.lit) lightPool(g, o.lit[0], o.lit[1], 300, 150, o.lit[2], o.lit[3] * 0.8, 'source-atop');
  });
}

/** The Rooftop's crops, made once (every card of the set paints the same ones, at the same size and place). */
const crops = C.map<string, HTMLCanvasElement>();

/** Lay some of the Rooftop's layers, cropped to the card and kept only where solid, over `g` (a canvas of the card's
 *  own size: apart's). */
function solidCrop(g: Ctx, only: string[]): void {
  const spec = kitSpec('rooftop');
  // (no Rooftop yet: paint nothing and cache nothing, the next paint tries again)
  if (!spec) return;
  const m = g.getTransform();
  const key = `${only.join()}|${g.canvas.width}x${g.canvas.height}|${[m.a, m.b, m.c, m.d, m.e, m.f].map((v) => v.toFixed(3)).join()}`;
  let c = crops.get(key);
  if (!c) {
    const [cc, cx] = makeCanvas(g.canvas.width, g.canvas.height);
    cx.setTransform(m);
    kitCrop(cx, spec, CROP, DST, { only, clear: true });
    solidOnly(cx);
    // (two layer sets at up to three sizes: the still's and the baked pieces' scales; a card-sized canvas each, shared
    // by the whole set, outside any one card's budget)
    if (crops.size >= 6) crops.delete(crops.keys().next().value as string);
    crops.set(key, cc);
    c = cc;
  }
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(c, 0, 0);
  g.restore();
}

/** Keep only what's solid on a canvas (the towers, not the day's haze and sun glow painted over the sky between them):
 *  faint pixels cleared, the rest made opaque with a soft step at the edges. */
function solidOnly(g: Ctx): void {
  const c = g.canvas;
  const img = g.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  for (let p = 3; p < d.length; p += 4) d[p] = d[p] < 200 ? 0 : d[p] > 245 ? 255 : ((d[p] - 200) * 255) / 45;
  g.putImageData(img, 0, 0);
}

/** The Rooftop's blue gingham table across the card (the shop's checked table in the terrace's cloth), lit by `glow`
 * from over `lit`. */
export function roofTable(ctx: Ctx, r: R, lit = W / 2, glow = '#c8d8ff'): void {
  checkTable(ctx, r, lit, { a: '#2c4f9c', b: '#d4dcec', glow });
}

/** A bank of storm cloud across the top of the card, lit from inside at (lx, ly) (a flash, a fire, a glow behind it). */
export function stormBank(ctx: Ctx, r: R, y: number, lx: number, ly: number, o: { lit?: string; body?: string; shadow?: string; n?: number; a?: number; h?: number } = {}): void {
  const n = o.n ?? 8;
  for (let i = 0; i < n; i++) {
    const x = ALL.x + (i / (n - 1)) * ALL.w + (r() - 0.5) * 40;
    const h = (o.h ?? 60) * (0.8 + r() * 0.5);
    cloud(ctx, r, x, y + (r() - 0.5) * 24, h * 3 + r() * 60, h, { lit: o.lit ?? '#8a90c8', body: o.body ?? '#262848', shadow: o.shadow ?? '#0e0e22', sunX: lx, sunY: ly, rim: 0.8, kind: 'bank', a: o.a ?? 0.92, res: 0.5 });
  }
}

/** Rain slanting down through a box (thin pale streaks, a few brighter). */
export function rain(ctx: Ctx, r: R, box: Box, n: number, col = '#c8d8ff'): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.8;
  for (let i = 0; i < n; i++) {
    const x = box.x + r() * box.w;
    const y = box.y + r() * box.h;
    const l = 6 + r() * 10;
    ctx.strokeStyle = rgba(col, 0.1 + r() * 0.2);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - l * 0.3, y + l);
    ctx.stroke();
  }
  ctx.restore();
}
