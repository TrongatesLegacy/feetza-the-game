// The Appraiser's seal (selling run 2, a Legendary topping: src/content/toppings/shop.ts), drawn as the game's
// centrepieces (one light from the top left, a dark ink line weighted on the shadow side). Laid on the pie it values
// most (src/game/pizzaAlive.ts draws it over that pie, cut to its slices: MARKS in src/game/legendAuras12.ts) and on its
// peel (src/content/art/legend-peels-legends12.ts): a gilt hallmark seal pressed into the crust at the pie's back right,
// its rim milled like a coin's, a loupe struck in its face, two jade ribbons tailing from under it towards the front;
// a fine gold assay ring chalked round the pie's face, broken where the seal sits; a few flecks of gold leaf.
// Also the props its aura and peel throw about (a gold glint, a jade ribbon scrap, a coin), each in its own canvas.

import { PIZZA_R, PIZZA_SIZE } from '../../art/pizzaArt';
import { type Ctx, makeCanvas, rgba, rng } from '../../art/util';

const C = PIZZA_SIZE / 2;
const TAU = Math.PI * 2;
const INK = '#20160a';

/** Its colours: the gilt, its shadow and light; the ribbons' jade. */
export const APPRAISER = {
  gold: '#e8b44a',
  goldLit: '#fff1b8',
  goldDeep: '#8a5a14',
  jade: '#2fae86',
  jadeLit: '#9af0cc',
  jadeDeep: '#11543f',
};

/** Where the seal sits on the pie (art space). */
export const SEAL = { x: C + PIZZA_R * 0.4, y: C - PIZZA_R * 0.44, r: PIZZA_R * 0.2 };

/** A loupe struck in relief (its ring, its handle-less barrel, a glint), centred at x, y, radius r. */
function strikeLoupe(ctx: Ctx, x: number, y: number, r: number): void {
  // (struck: a dark line on the lower right, a lit one on the upper left)
  for (const [dx, dy, col, a] of [
    [0.8, 1, INK, 0.55],
    [-0.6, -0.7, APPRAISER.goldLit, 0.9],
  ] as const) {
    ctx.lineWidth = r * 0.16;
    ctx.strokeStyle = rgba(col, a);
    ctx.beginPath();
    ctx.arc(x + dx - r * 0.12, y + dy - r * 0.12, r * 0.42, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + dx + r * 0.2, y + dy + r * 0.2);
    ctx.lineTo(x + dx + r * 0.52, y + dy + r * 0.52);
    ctx.lineWidth = r * 0.2;
    ctx.stroke();
  }
}

/** The seal, its ribbons and the assay ring, over a 400×400 pie (`seed`: the gold flecks). */
export function paintAppraiserSeal(ctx: Ctx, seed = 2612): void {
  const r = rng(seed);
  const R = PIZZA_R * 0.86;
  ctx.save();
  // the assay ring: a fine gold line round the face, its ticks like a loupe's scale, broken where the seal is
  const sealA = Math.atan2(SEAL.y - C, SEAL.x - C);
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    ctx.strokeStyle = i ? rgba(APPRAISER.goldLit, 0.85) : rgba(INK, 0.4);
    ctx.lineWidth = i ? 1.6 : 2.6;
    ctx.beginPath();
    ctx.arc(C + (i ? 0 : 0.8), C + (i ? 0 : 1.2), R, sealA + 0.5, sealA + TAU - 0.5);
    ctx.stroke();
  }
  for (let k = 0; k < 40; k++) {
    const a = sealA + 0.55 + (k / 40) * (TAU - 1.1);
    const long = k % 5 === 0;
    const r0 = R - (long ? 7 : 4);
    ctx.strokeStyle = rgba(APPRAISER.goldLit, long ? 0.8 : 0.55);
    ctx.lineWidth = long ? 1.4 : 1;
    ctx.beginPath();
    ctx.moveTo(C + Math.cos(a) * r0, C + Math.sin(a) * r0);
    ctx.lineTo(C + Math.cos(a) * R, C + Math.sin(a) * R);
    ctx.stroke();
  }
  // the ribbons: two jade tails from under the seal, swallow-cut, folding once
  const { x, y, r: sr } = SEAL;
  for (const [ang, len] of [
    [2.05, 1.9],
    [2.55, 1.6],
  ] as const) {
    const ex = x + Math.cos(ang) * sr * len * 1.4;
    const ey = y + Math.sin(ang) * sr * len * 1.4;
    const nx = -Math.sin(ang) * sr * 0.34;
    const ny = Math.cos(ang) * sr * 0.34;
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(x + nx, y + ny);
      ctx.lineTo(ex + nx, ey + ny);
      ctx.lineTo(ex + Math.cos(ang) * -sr * 0.3, ey + Math.sin(ang) * -sr * 0.3);
      ctx.lineTo(ex - nx, ey - ny);
      ctx.lineTo(x - nx, y - ny);
      ctx.closePath();
    };
    ctx.save();
    ctx.translate(1.6, 2.4);
    path();
    ctx.fillStyle = rgba('#0a0604', 0.35);
    ctx.fill();
    ctx.restore();
    path();
    const g = ctx.createLinearGradient(x - nx, y - ny, x + nx, y + ny);
    g.addColorStop(0, APPRAISER.jadeDeep);
    g.addColorStop(0.45, APPRAISER.jade);
    g.addColorStop(0.7, APPRAISER.jadeLit);
    g.addColorStop(1, APPRAISER.jadeDeep);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = rgba(INK, 0.75);
    ctx.stroke();
  }
  // the seal: a drop shadow, a milled rim, a domed face
  ctx.beginPath();
  ctx.arc(x + 2, y + 3, sr * 1.04, 0, TAU);
  ctx.fillStyle = rgba('#0a0604', 0.4);
  ctx.fill();
  const teeth = 28;
  ctx.beginPath();
  for (let i = 0; i <= teeth * 2; i++) {
    const a = (i / (teeth * 2)) * TAU;
    const rr = sr * (i % 2 ? 1 : 0.93);
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  const rim = ctx.createLinearGradient(x - sr, y - sr, x + sr, y + sr);
  rim.addColorStop(0, APPRAISER.goldLit);
  rim.addColorStop(0.45, APPRAISER.gold);
  rim.addColorStop(1, APPRAISER.goldDeep);
  ctx.fillStyle = rim;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = rgba(INK, 0.8);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, sr * 0.78, 0, TAU);
  const face = ctx.createRadialGradient(x - sr * 0.3, y - sr * 0.35, sr * 0.05, x, y, sr * 0.8);
  face.addColorStop(0, APPRAISER.goldLit);
  face.addColorStop(0.5, APPRAISER.gold);
  face.addColorStop(1, APPRAISER.goldDeep);
  ctx.fillStyle = face;
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = rgba(INK, 0.55);
  ctx.stroke();
  strikeLoupe(ctx, x, y, sr * 0.78);
  // its shine
  ctx.fillStyle = rgba('#ffffff', 0.6);
  ctx.beginPath();
  ctx.ellipse(x - sr * 0.38, y - sr * 0.42, sr * 0.2, sr * 0.11, -0.7, 0, TAU);
  ctx.fill();
  // flecks of gold leaf on the pie
  for (let i = 0; i < 9; i++) {
    const a = r() * TAU;
    const d = R * (0.25 + r() * 0.6);
    const fx = C + Math.cos(a) * d;
    const fy = C + Math.sin(a) * d;
    if (Math.hypot(fx - x, fy - y) < sr * 1.6) continue;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(r() * TAU);
    const s = 2.5 + r() * 3;
    ctx.beginPath();
    ctx.moveTo(-s, -s * 0.4);
    ctx.lineTo(s * 0.7, -s * 0.8);
    ctx.lineTo(s, s * 0.5);
    ctx.lineTo(-s * 0.5, s * 0.7);
    ctx.closePath();
    ctx.fillStyle = rgba(APPRAISER.goldLit, 0.85);
    ctx.fill();
    ctx.strokeStyle = rgba(APPRAISER.goldDeep, 0.6);
    ctx.lineWidth = 0.6;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** The seal alone (a sprite: its aura's stomp throws a ghost of it up; 96 px). */
export function drawAppraiserSeal(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(96, 96);
  ctx.translate(48 - SEAL.x, 48 - SEAL.y);
  ctx.save();
  ctx.beginPath();
  ctx.arc(SEAL.x, SEAL.y, SEAL.r * 1.08, 0, TAU);
  ctx.clip();
  paintAppraiserSeal(ctx);
  ctx.restore();
  return c;
}

/** A four-pointed glint (white, tinted by its user; 32 px). */
export function drawGlint(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(32, 32);
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU - Math.PI / 2;
    const rr = i % 2 ? 3 : 16;
    ctx.lineTo(16 + Math.cos(a) * rr, 16 + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  return c;
}

/** A gold coin, seen a little from above (its face lit from the top left; 40 px). */
export function drawAppraiserCoin(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(40, 40);
  ctx.beginPath();
  ctx.ellipse(20, 22, 16, 13, 0, 0, TAU);
  ctx.fillStyle = APPRAISER.goldDeep;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(20, 19, 16, 13, 0, 0, TAU);
  const g = ctx.createRadialGradient(14, 14, 1, 20, 19, 16);
  g.addColorStop(0, APPRAISER.goldLit);
  g.addColorStop(0.55, APPRAISER.gold);
  g.addColorStop(1, APPRAISER.goldDeep);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = rgba(INK, 0.7);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(20, 19, 11, 9, 0, 0, TAU);
  ctx.strokeStyle = rgba(APPRAISER.goldDeep, 0.8);
  ctx.stroke();
  return c;
}

/** The graduated ring of a loupe's scale (white, tinted by its user; 256 px): its aura's ring under the plate. */
export function drawAssayRing(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, TAU);
  ctx.stroke();
  for (let k = 0; k < 72; k++) {
    const a = (k / 72) * TAU;
    const long = k % 6 === 0;
    ctx.lineWidth = long ? 3 : 1.6;
    ctx.globalAlpha = long ? 1 : 0.7;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * (118 - (long ? 14 : 8)), 128 + Math.sin(a) * (118 - (long ? 14 : 8)));
    ctx.lineTo(128 + Math.cos(a) * 118, 128 + Math.sin(a) * 118);
    ctx.stroke();
  }
  return c;
}
