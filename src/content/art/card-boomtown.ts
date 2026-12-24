// Boom Town's card (Epic: a window, always moving): the mine (the Epic gate, BT1). A mining camp at the bottom of a red
// canyon on a late afternoon: the walls rise either side in layered rock, the light gold on the left wall's face and the
// right wall in blue shade; down the middle a narrow-gauge track runs away in one-point perspective to the mine's
// timbered mouth in the far cliff. A wooden water tower stands on stilts on the left, a tin-roofed shack on the right, a
// mine cart on the rails, barrels and a DANGER sign. In the middle of the track sits a crate of dynamite. Tattoo Tony
// hovers over it; the game's peel swings in from the top right and smacks him down onto it: BOOM. One big plume of
// fire rolls up out of it into a column of dust, the shack goes up in a burst of planks and its tin roof, the mine cart
// is flung up and crashes back on the rails, and the two feet near it (Hairy Harold, Clumsy Clara) are blown back and
// skid on their heels; Tony is left squashed and sooty. The dust rolls over the camp and settles: the shack stands
// again, a fresh crate, the cart rolls home, Tony lifts back up, the two walk back in.
//
// Far to near: the sky, the walls, the far cliff and the mine, the floor and the track, the water tower, the barrels:
// painted once. Live: the shack and its pieces, the crate, the cart, the feet, the peel, the plume, the dust.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, solid } from '../../art/scene/kit';
import { billows } from '../../art/scene/fx';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { skyFill } from '../../art/scene/sky';
import { crag } from '../../art/scene/world';
import { PEEL_HEAD, type PeelLook, drawPeelSkin } from '../../art/peelArt';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('boomtown');
/** The plume's billows: the card's own, small, warmed in prepare. */
const FLAMES = { cache: C.map<string, HTMLCanvasElement[]>(), size: 48 };
const FIRE: string[] = ['#fffbe8', '#ffe8a0', '#ffc04a', '#ff8a24', '#e0501a', '#a02a10'];

const W = 560;
const H = 300;
const LOOP = 6;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (x: number) => x * x * (3 - 2 * x);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The track's vanishing point (the mine's mouth) and the floor's far edge. */
const VP = { x: 284, y: 116 };
const FLOOR = 124;
/** Across the track at a y below the vanishing point: the rails' half-gauge there. */
const gauge = (y: number) => (y - VP.y) * 0.62;
/** The crate (its base's centre on the track, its size) and Tony over it. */
const CRATE = { x: 284, y: 208, w: 46, h: 30 };
const TONY = { id: 'tony', w: 60 };
/** The shack on the right and the cart on the left (its rest on the rails). */
const SHACK = { x: 404, y: 190, w: 86, h: 62 };
const CART = { x: 284, y: 166, w: 50 };
/** Where the cart comes down, off the track on its side. */
const CRASH = { x: 176, y: 252 };
/** The two feet blown back: where they stand and which way they go. */
const SIDE = [
  { id: 'harold', x: 128, y: 290, w: 80, dir: -1, flip: false },
  { id: 'clara', x: 462, y: 292, w: 76, dir: 1, flip: true },
] as const;

/** The beats: the hover, the peel's swing and the smack at HIT, the blast at BOOM; the dust's peak; the reset. */
const HIT = 0.95;
const BOOM = 1.12;
const DUSTY = 3.4;
const RESET = 4.1;
const BACK0 = 4.4;
const BACK1 = 5.6;
const STILL_T = BOOM + 0.32;

// ——— the world ———

function sky(ctx: Ctx, r: R): void {
  skyFill(ctx, { x: 0, y: 0, w: W, h: 130 }, [
    [0, '#5a8ac8'],
    [0.6, '#a8c4e0'],
    [1, '#f0d8b0'],
  ]);
  // a few high streaks of cloud lit gold
  for (let i = 0; i < 5; i++) {
    const x = 180 + r() * 220;
    const y = 12 + r() * 50;
    ctx.fillStyle = rgba('#fff0d8', 0.35 + r() * 0.2);
    ctx.beginPath();
    ctx.ellipse(x, y, 30 + r() * 30, 2.5, -0.05, 0, TAU);
    ctx.fill();
  }
}

/** The far cliff closing the canyon, and the mine's timbered mouth in it. */
function farCliff(ctx: Ctx, r: R): void {
  crag(ctx, r, [
    [150, 132],
    [170, 70],
    [220, 52],
    [300, 58],
    [360, 48],
    [420, 76],
    [430, 132],
  ], { col: '#b0603a', light: [-0.8, -0.6], lightCol: '#ffcf90', facet: 14, strata: 9, dip: 0.04, air: { color: '#e8c8b0', far: 0.85 }, depth: 0.55 });
  // the mine's mouth: a black arch framed in timber, its rails running in
  const mx = VP.x;
  const my = FLOOR + 1;
  ctx.fillStyle = '#120806';
  ctx.beginPath();
  ctx.moveTo(mx - 20, my);
  ctx.lineTo(mx - 20, my - 26);
  ctx.quadraticCurveTo(mx, my - 40, mx + 20, my - 26);
  ctx.lineTo(mx + 20, my);
  ctx.fill();
  for (const dx of [-22, 18]) solid(ctx, (p) => p.rect(mx + dx, my - 32, 5, 32), { x: mx + dx, y: my - 32, w: 5, h: 32 }, 'wood', '#7a5030', { line: 0.8, ink: '#2a1408', formSize: 5 });
  solid(ctx, (p) => p.rect(mx - 26, my - 36, 52, 6), { x: mx - 26, y: my - 36, w: 52, h: 6 }, 'wood', '#8a5a34', { line: 0.8, ink: '#2a1408', formSize: 6 });
  ctx.fillStyle = '#f0e0c0';
  ctx.font = 'bold 5px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MINE Nº 7', mx, my - 31.5);
  // a lamp in the tunnel
  glowFast(ctx, mx + 4, my - 14, 10, '#ffb050', 0.7);
}

/** The canyon's walls: layered red rock, the left wall's face in the sun, the right wall in shade. */
function walls(ctx: Ctx, r: R): void {
  crag(ctx, r, [
    [0, -10],
    [150, -10],
    [168, 40],
    [190, 70],
    [214, 104],
    [236, 128],
    [246, 136],
    [160, 170],
    [60, 230],
    [0, 260],
  ], { col: '#c46a3a', light: [-0.4, -0.9], lightCol: '#ffd090', facet: 22, strata: 16, dip: 0.12, edgeX: 160 });
  crag(ctx, r, [
    [560, -10],
    [410, -10],
    [392, 46],
    [372, 80],
    [352, 110],
    [330, 134],
    [400, 164],
    [500, 200],
    [560, 220],
  ], { col: '#8a4a3a', light: [-0.8, -0.5], lightCol: '#e0a070', facet: 22, strata: 16, dip: -0.12, edgeX: 420 });
  // the right wall deep in the canyon's shade (the sky's blue in it), the left's foot in reflected warmth
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  const g = ctx.createLinearGradient(330, 0, 560, 0);
  g.addColorStop(0, rgba('#6a78b0', 0.6));
  g.addColorStop(1, rgba('#4a5890', 0.85));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(560, -10);
  ctx.lineTo(410, -10);
  ctx.lineTo(392, 46);
  ctx.lineTo(372, 80);
  ctx.lineTo(352, 110);
  ctx.lineTo(330, 134);
  ctx.lineTo(400, 164);
  ctx.lineTo(500, 200);
  ctx.lineTo(560, 220);
  ctx.fill();
  ctx.restore();
}

/** The floor: dust and gravel in perspective, the track's ballast, sleepers and rails running to the mine. */
function floor(ctx: Ctx, r: R): void {
  surface(ctx, r, { x: 0, y: FLOOR, w: W, h: H - FLOOR }, '#b07a50', { vary: 0.5, cells: 5, mottle: 0.45, strokes: 0.3, strokeAng: 0, grain: 0.25, seed: 4, warm: '#e0a070', cool: '#7a5a6a' });
  // the shade of the right wall laid across the floor's right side
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = rgba('#7a88c0', 0.5);
  ctx.beginPath();
  ctx.moveTo(330, FLOOR);
  ctx.lineTo(W, FLOOR);
  ctx.lineTo(W, H);
  ctx.lineTo(470, H);
  ctx.quadraticCurveTo(380, 200, 300, FLOOR);
  ctx.fill();
  ctx.restore();
  // gravel and stones, finer far off
  for (let i = 0; i < 900; i++) {
    const k = r() ** 0.7;
    const y = FLOOR + 4 + k * (H - FLOOR);
    const x = r() * W;
    const s = 0.4 + k * 2.2;
    ctx.fillStyle = rgba(r() < 0.5 ? '#5a3a2a' : '#e8c098', 0.35 + r() * 0.35);
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * 0.6, 0, 0, TAU);
    ctx.fill();
  }
  // the ballast bed under the track
  ctx.fillStyle = rgba('#6a5a52', 0.55);
  ctx.beginPath();
  ctx.moveTo(VP.x - 4, FLOOR);
  ctx.lineTo(VP.x + 4, FLOOR);
  ctx.lineTo(VP.x + gauge(H) * 1.55, H);
  ctx.lineTo(VP.x - gauge(H) * 1.55, H);
  ctx.fill();
  // sleepers: z-spaced, wood, lit tops
  for (let i = 0; i < 26; i++) {
    const z = 1 / (1 + i * 0.32);
    const y = VP.y + (H + 30 - VP.y) * z;
    if (y < FLOOR + 1 || y > H + 10) continue;
    const g = gauge(y) * 1.32;
    const th = Math.max(1.2, 9 * z);
    solid(ctx, (p) => p.rect(VP.x - g, y - th / 2, g * 2, th), { x: VP.x - g, y: y - th / 2, w: g * 2, h: th }, 'wood', '#6a4a30', { line: Math.max(0.5, 1.2 * z), ink: '#2a1408', formSize: th });
  }
  // the rails: steel, their lit tops catching the sun
  for (const sd of [-1, 1]) {
    ctx.strokeStyle = '#3a3438';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = FLOOR; y <= H + 10; y += 4) {
      const x = VP.x + sd * gauge(y);
      const lw = 1 + (y - FLOOR) * 0.04;
      ctx.lineWidth = lw;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = rgba('#fff0d0', 0.85);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = FLOOR; y <= H + 10; y += 4) ctx.lineTo(VP.x + sd * gauge(y) - 0.5, y - 1);
    ctx.stroke();
  }
}

/** The water tower on its stilts: a tank of staves bound in iron hoops, a conical roof, cross-braced legs, a spout. */
function tower(ctx: Ctx): void {
  const x = 96;
  const base = 196;
  const tw = 70;
  const top = 52;
  const tankY = 96;
  // legs and braces
  ctx.strokeStyle = '#3a2414';
  for (const [a, b] of [
    [-0.42, -0.36],
    [0.42, 0.36],
    [-0.14, -0.12],
    [0.14, 0.12],
  ]) {
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + tw * a, base);
    ctx.lineTo(x + tw * b, tankY + 30);
    ctx.stroke();
  }
  ctx.lineWidth = 1.6;
  for (const y of [150, 176]) {
    ctx.beginPath();
    ctx.moveTo(x - tw * 0.4, y);
    ctx.lineTo(x + tw * 0.4, y - 22);
    ctx.moveTo(x + tw * 0.4, y);
    ctx.lineTo(x - tw * 0.4, y - 22);
    ctx.stroke();
  }
  // the tank
  const tank = (p: Ctx) => p.rect(x - tw / 2, tankY, tw, 34);
  solid(ctx, tank, { x: x - tw / 2, y: tankY, w: tw, h: 34 }, 'wood', '#9a6a40', { line: 1.4, ink: '#2a1408', formSize: tw });
  ctx.strokeStyle = rgba('#2a1408', 0.5);
  ctx.lineWidth = 0.8;
  for (let i = 1; i < 12; i++) {
    const sx = x - tw / 2 + (tw * i) / 12;
    ctx.beginPath();
    ctx.moveTo(sx, tankY);
    ctx.lineTo(sx, tankY + 34);
    ctx.stroke();
  }
  ctx.strokeStyle = '#2a2a30';
  ctx.lineWidth = 2;
  for (const y of [tankY + 7, tankY + 26]) {
    ctx.beginPath();
    ctx.moveTo(x - tw / 2, y);
    ctx.lineTo(x + tw / 2, y);
    ctx.stroke();
  }
  // round: sun on its left, shade to the right
  const g = ctx.createLinearGradient(x - tw / 2, 0, x + tw / 2, 0);
  g.addColorStop(0, rgba('#ffd090', 0.3));
  g.addColorStop(0.4, rgba('#ffd090', 0));
  g.addColorStop(1, rgba('#2a1a3a', 0.5));
  ctx.fillStyle = g;
  ctx.fillRect(x - tw / 2, tankY, tw, 34);
  // the roof
  solid(ctx, (p) => {
    p.moveTo(x - tw / 2 - 5, tankY + 1);
    p.lineTo(x, top);
    p.lineTo(x + tw / 2 + 5, tankY + 1);
    p.closePath();
  }, { x: x - tw / 2 - 5, y: top, w: tw + 10, h: tankY - top }, 'wood', '#7a4a2a', { line: 1.4, ink: '#2a1408', formSize: 30 });
  // the spout swung up, a drip
  ctx.strokeStyle = '#3a3a40';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + tw / 2 - 4, tankY + 30);
  ctx.lineTo(x + tw / 2 + 16, tankY + 42);
  ctx.stroke();
  // its shadow cast down-right across the floor
  ctx.fillStyle = rgba('#3a2a40', 0.3);
  ctx.beginPath();
  ctx.moveTo(x - tw * 0.42, base);
  ctx.lineTo(x + tw * 0.42, base);
  ctx.lineTo(x + tw * 0.42 + 70, base + 18);
  ctx.lineTo(x - tw * 0.42 + 50, base + 18);
  ctx.fill();
}

/** Barrels, a DANGER sign, a pick stuck in a heap, a lantern: the camp's clutter. */
function clutter(ctx: Ctx): void {
  const barrel = (cx: number, base: number, bw: number, bh: number, col: string) => {
    ctx.fillStyle = rgba('#2a1a20', 0.45);
    ctx.beginPath();
    ctx.ellipse(cx + bw * 0.3, base, bw * 0.8, bw * 0.18, 0, 0, TAU);
    ctx.fill();
    solid(ctx, (p) => {
      p.moveTo(cx - bw / 2 + 2, base - bh);
      p.quadraticCurveTo(cx - bw / 2 - 3, base - bh / 2, cx - bw / 2 + 2, base);
      p.lineTo(cx + bw / 2 - 2, base);
      p.quadraticCurveTo(cx + bw / 2 + 3, base - bh / 2, cx + bw / 2 - 2, base - bh);
      p.closePath();
    }, { x: cx - bw / 2 - 3, y: base - bh, w: bw + 6, h: bh }, 'wood', col, { line: 1.2, ink: '#2a1408', formSize: bw });
    ctx.strokeStyle = '#2a2a30';
    ctx.lineWidth = 1.6;
    for (const v of [0.2, 0.8]) {
      ctx.beginPath();
      ctx.moveTo(cx - bw / 2, base - bh * v);
      ctx.lineTo(cx + bw / 2, base - bh * v);
      ctx.stroke();
    }
  };
  barrel(52, 254, 30, 38, '#8a5a34');
  barrel(78, 262, 28, 34, '#7a4a2a');
  barrel(530, 268, 30, 38, '#6a4430');
  // the DANGER sign on its post
  const sx = 196;
  const sy = 200;
  ctx.strokeStyle = '#4a3020';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx, sy - 34);
  ctx.stroke();
  solid(ctx, (p) => p.rect(sx - 22, sy - 48, 44, 18), { x: sx - 22, y: sy - 48, w: 44, h: 18 }, 'wood', '#d8c090', { line: 1.1, ink: '#2a1408', formSize: 18 });
  ctx.fillStyle = '#b8201a';
  ctx.font = 'bold 8px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DANGER', sx, sy - 40);
  ctx.font = 'bold 5px sans-serif';
  ctx.fillText('BLASTING', sx, sy - 33);
  // a pick in a heap of ore by the left wall
  ctx.fillStyle = '#6a4a3a';
  ctx.beginPath();
  ctx.ellipse(236, 152, 20, 7, 0, Math.PI, TAU);
  ctx.fill();
  ctx.strokeStyle = '#5a3a20';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(236, 149);
  ctx.lineTo(244, 130);
  ctx.stroke();
  ctx.strokeStyle = '#4a4a50';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(236, 132);
  ctx.quadraticCurveTo(244, 127, 252, 134);
  ctx.stroke();
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  farCliff(ctx, r);
  walls(ctx, r);
  floor(ctx, r);
  tower(ctx);
  clutter(ctx);
}

// ——— the parts ———

const SUN: FootLight = {
  key: { from: [-0.8, -0.6], lit: '#ffe0b0', shade: '#7a6a9a' },
  wash: '#fff4ec',
  bounce: { col: '#e0a070', a: 0.3, h: 0.3 },
  rims: [{ from: [0.8, -0.5], col: '#a8c0ff', a: 0.4, w: 2 }],
};

/** The game's classic peel. */
const CLASSIC: PeelLook = {
  shape: 'round',
  head: ['#f4cc94', '#d9a066', '#8a5a2a'],
  handle: ['#c08a50', '#6a4220'],
  pattern: 'grain',
  patternColor: '#7a4a22',
  trail: '#f6cf94',
  seed: 'boompeel',
};
const PEEL_S = 0.4;

interface Parts {
  tony: LitFoot;
  tonySquash: LitFoot;
  tonyCol: HTMLCanvasElement;
  soot: HTMLCanvasElement;
  side: LitFoot[];
  sideHit: LitFoot[];
  sideCol: HTMLCanvasElement[];
  peel: HTMLCanvasElement;
  shack: HTMLCanvasElement;
  crate: HTMLCanvasElement;
  cart: HTMLCanvasElement;
  plank: HTMLCanvasElement[];
  roof: HTMLCanvasElement;
  shadow: HTMLCanvasElement;
  /** The plume's billow sets: dust, smoke and the fire's colours, hot to cool. */
  dust: HTMLCanvasElement[];
  smoke: HTMLCanvasElement[];
  fire: HTMLCanvasElement[][];
  kick: HTMLCanvasElement[];
}

/** The shack: plank walls, a tin roof, a door and a window with a lamp lit in it, painted once. */
function shackSprite(): HTMLCanvasElement {
  const { w: sw, h: sh } = SHACK;
  const [c, x] = makeCanvas(sw + 16, sh + 30);
  const ox = 8;
  const base = sh + 26;
  const wallTop = base - sh * 0.7;
  const body = (p: Ctx) => p.rect(ox, wallTop, sw, base - wallTop);
  solid(x, body, { x: ox, y: wallTop, w: sw, h: base - wallTop }, 'wood', '#8a6040', { line: 1.4, ink: '#2a1408', formSize: sw });
  x.strokeStyle = rgba('#2a1408', 0.55);
  x.lineWidth = 0.8;
  for (let i = 1; i < 10; i++) {
    const px = ox + (sw * i) / 10;
    x.beginPath();
    x.moveTo(px, wallTop);
    x.lineTo(px, base);
    x.stroke();
  }
  // door and window
  solid(x, (p) => p.rect(ox + 14, base - 34, 20, 34), { x: ox + 14, y: base - 34, w: 20, h: 34 }, 'wood', '#5a3a24', { line: 1, ink: '#1a0a04', formSize: 20 });
  x.fillStyle = '#ffc870';
  x.fillRect(ox + sw - 40, wallTop + 10, 22, 16);
  x.strokeStyle = '#3a2414';
  x.lineWidth = 2;
  x.strokeRect(ox + sw - 40, wallTop + 10, 22, 16);
  x.beginPath();
  x.moveTo(ox + sw - 29, wallTop + 10);
  x.lineTo(ox + sw - 29, wallTop + 26);
  x.stroke();
  // the canyon's shade on it (it stands on the shaded side)
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = rgba('#4a5890', 0.35);
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
  // the tin roof: corrugated, rusty, lit along its ridges
  const roof = (p: Ctx) => {
    p.moveTo(ox - 8, wallTop + 4);
    p.lineTo(ox + sw / 2, 4);
    p.lineTo(ox + sw + 8, wallTop + 4);
    p.closePath();
  };
  solid(x, roof, { x: ox - 8, y: 4, w: sw + 16, h: wallTop }, 'iron', '#8a6a5a', { line: 1.4, ink: '#1a1010', formSize: 40 });
  x.save();
  x.beginPath();
  roof(x);
  x.clip();
  for (let i = 0; i < 18; i++) {
    const px = ox - 8 + ((sw + 16) * i) / 18;
    x.strokeStyle = rgba(i % 2 ? '#e8c0a0' : '#3a2420', 0.35);
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(ox + sw / 2, 4);
    x.lineTo(px, wallTop + 4);
    x.stroke();
  }
  x.fillStyle = rgba('#a04a20', 0.3);
  x.fillRect(ox + sw * 0.6, wallTop - 20, 26, 22);
  x.restore();
  return c;
}

/** A crate of dynamite: planks, rope handles, red sticks bundled on top, its fuse, DYNAMITE stencilled. */
function crateSprite(): HTMLCanvasElement {
  const { w: cw, h: ch } = CRATE;
  const [c, x] = makeCanvas(cw + 12, ch + 22);
  const ox = 6;
  const top = 18;
  solid(x, (p) => p.rect(ox, top, cw, ch), { x: ox, y: top, w: cw, h: ch }, 'wood', '#b08050', { line: 1.4, ink: '#2a1408', formSize: cw });
  x.strokeStyle = rgba('#2a1408', 0.5);
  x.lineWidth = 0.9;
  for (const v of [0.33, 0.66]) {
    x.beginPath();
    x.moveTo(ox, top + ch * v);
    x.lineTo(ox + cw, top + ch * v);
    x.stroke();
  }
  x.fillStyle = '#a01a14';
  x.font = 'bold 9px sans-serif';
  x.textAlign = 'center';
  x.fillText('DYNAMITE', ox + cw / 2, top + ch * 0.6);
  x.fillText('TNT', ox + cw / 2, top + ch * 0.92);
  // sticks bundled on its lid
  for (let i = 0; i < 5; i++) {
    const sx = ox + 10 + i * 9;
    solid(x, (p) => p.roundRect(sx, top - 14, 8, 16, 3), { x: sx, y: top - 14, w: 8, h: 16 }, 'canvas', '#d0281e', { line: 1, ink: '#3a0806', formSize: 8 });
  }
  x.strokeStyle = '#2a2a2a';
  x.lineWidth = 1.2;
  x.beginPath();
  x.moveTo(ox + 30, top - 14);
  x.quadraticCurveTo(ox + 36, top - 20, ox + 44, top - 17);
  x.stroke();
  // sun on its left face
  const g = x.createLinearGradient(ox, 0, ox + cw, 0);
  g.addColorStop(0, rgba('#ffd090', 0.25));
  g.addColorStop(1, rgba('#3a2a50', 0.35));
  x.fillStyle = g;
  x.fillRect(ox, top, cw, ch);
  return c;
}

/** The mine cart: a riveted iron tub on its wheels, heaped with ore. */
function cartSprite(): HTMLCanvasElement {
  const cw = 66;
  const [c, x] = makeCanvas(cw + 10, cw * 0.8);
  const ox = 5;
  const base = cw * 0.8 - 4;
  const tub = (p: Ctx) => {
    p.moveTo(ox, base - cw * 0.58);
    p.lineTo(ox + cw, base - cw * 0.58);
    p.lineTo(ox + cw - 6, base - 12);
    p.lineTo(ox + 6, base - 12);
    p.closePath();
  };
  // ore heaped in it
  x.fillStyle = '#4a3a3a';
  x.beginPath();
  x.ellipse(ox + cw / 2, base - cw * 0.58, cw * 0.46, 10, 0, Math.PI, TAU);
  x.fill();
  for (let i = 0; i < 9; i++) {
    x.fillStyle = i % 3 ? '#5a4a48' : '#c8a060';
    x.beginPath();
    x.arc(ox + 8 + i * 6, base - cw * 0.6 - (i % 2) * 4, 3.5, 0, TAU);
    x.fill();
  }
  solid(x, tub, { x: ox, y: base - cw * 0.58, w: cw, h: cw * 0.58 - 12 }, 'iron', '#6a6a72', { line: 1.4, ink: '#141418', formSize: cw });
  x.fillStyle = '#d0d0d8';
  for (let i = 0; i < 6; i++) x.fillRect(ox + 6 + i * ((cw - 12) / 5), base - cw * 0.52, 1.6, 1.6);
  x.strokeStyle = rgba('#141418', 0.6);
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(ox + 2, base - cw * 0.46);
  x.lineTo(ox + cw - 2, base - cw * 0.46);
  x.stroke();
  for (const wx of [ox + 14, ox + cw - 14]) {
    solid(x, (p) => p.arc(wx, base - 7, 7, 0, TAU), { x: wx - 7, y: base - 14, w: 14, h: 14 }, 'iron', '#3a3a40', { line: 1.2, ink: '#0a0a0c', formSize: 14 });
    x.fillStyle = '#9a9aa0';
    x.beginPath();
    x.arc(wx, base - 7, 2, 0, TAU);
    x.fill();
  }
  return c;
}

function plankSprite(i: number): HTMLCanvasElement {
  const L = 20 + (i % 3) * 8;
  const [c, x] = makeCanvas(L + 4, 8);
  solid(x, (p) => p.rect(2, 1.5, L, 5), { x: 2, y: 1.5, w: L, h: 5 }, 'wood', i % 2 ? '#8a6040' : '#7a5034', { line: 0.9, ink: '#2a1408', formSize: 5 });
  return c;
}

function roofSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(56, 20);
  solid(x, (p) => p.rect(2, 3, 52, 14), { x: 2, y: 3, w: 52, h: 14 }, 'iron', '#8a6a5a', { line: 1.1, ink: '#1a1010', formSize: 14 });
  for (let i = 0; i < 9; i++) {
    x.fillStyle = rgba(i % 2 ? '#e8c0a0' : '#3a2420', 0.35);
    x.fillRect(4 + i * 6, 3, 2, 14);
  }
  return c;
}

/** Tony scorched: his foot's own painting with soot laid over it, a few embers. */
function sootOf(f: LitFoot): HTMLCanvasElement {
  const [c, x] = makeCanvas(f.canvas.width, f.canvas.height);
  x.drawImage(f.canvas, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = rgba('#2a1a18', 0.72);
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = rgba('#ff7a30', 0.4);
  for (let i = 0; i < 14; i++) {
    x.beginPath();
    x.arc(f.ox + (hash(i) - 0.5) * c.width * 0.6, f.oy - hash(i + 9) * 60 * f.k, 1.6, 0, TAU);
    x.fill();
  }
  x.globalCompositeOperation = 'source-over';
  return c;
}

/** A leg column faded out at its top (a small foot's short leg). */
function fadeUp(c: HTMLCanvasElement): HTMLCanvasElement {
  const x = c.getContext('2d')!;
  x.globalCompositeOperation = 'destination-in';
  const g = x.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, rgba('#000000', 0));
  g.addColorStop(0.3, rgba('#000000', 0.6));
  g.addColorStop(0.55, rgba('#000000', 1));
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const tony = legTop(yield* litFootSteps(TONY.id, pose({ curl: 0.15, wiggle: [0.2, -0.1, 0.15, -0.1, 0.2] }), TONY.w, { leg: 40, light: SUN }));
  yield;
  const tonySquash = legTop(yield* litFootSteps(TONY.id, pose({ curl: -0.6, wiggle: [-0.5, 0.4, -0.3, 0.45, -0.4] }), TONY.w, { leg: 40, light: SUN }));
  const tonyCol = fadeUp(legColumn(tony, { col: '#2a2040', a: 0.4 }, 40));
  yield;
  const soot = sootOf(tonySquash);
  yield;
  const side: LitFoot[] = [];
  const sideHit: LitFoot[] = [];
  const sideCol: HTMLCanvasElement[] = [];
  for (const s of SIDE) {
    side.push(legTop(yield* litFootSteps(s.id, pose({ curl: 0.05, wiggle: [0.1, -0.05, 0.1, -0.05, 0.1] }), s.w, { leg: 40, light: SUN, flip: s.flip })));
    yield;
    sideHit.push(legTop(yield* litFootSteps(s.id, pose({ curl: -0.7, wiggle: [-0.6, 0.5, -0.4, 0.5, -0.5] }), s.w, { leg: 40, light: SUN, flip: s.flip })));
    sideCol.push(legColumn(side[side.length - 1], { col: '#2a2040', a: 0.3 }, 60));
    yield;
  }
  const fire: HTMLCanvasElement[][] = [];
  for (const c of FIRE) {
    fire.push(billows(c, false, FLAMES));
    yield;
  }
  const smoke = billows('#1c1012', true, FLAMES);
  yield;
  const dust = billows('#8a6a52', true, FLAMES);
  yield;
  const kick = billows('#a07a5a', true, FLAMES);
  yield;
  const full = drawPeelSkin(CLASSIC);
  const [peel, px] = makeCanvas(Math.ceil(full.width * PEEL_S), Math.ceil(full.height * PEEL_S));
  px.drawImage(full, 0, 0, peel.width, peel.height);
  yield;
  const shack = shackSprite();
  yield;
  const crate = crateSprite();
  yield;
  const cart = cartSprite();
  yield;
  const plank = Array.from({ length: 4 }, (_, i) => plankSprite(i));
  const roof = roofSprite();
  yield;
  const [shadow, sx] = makeCanvas(64, 20);
  const sg = sx.createRadialGradient(32, 10, 0, 32, 10, 32);
  sg.addColorStop(0, rgba('#2a1a20', 0.8));
  sg.addColorStop(1, rgba('#2a1a20', 0));
  sx.save();
  sx.scale(1, 20 / 64);
  sx.fillStyle = sg;
  sx.fillRect(0, 0, 64, 64);
  sx.restore();
  return (partsC.v = { tony, tonySquash, tonyCol, soot, side, sideHit, sideCol, peel, shack, crate, cart, plank, roof, shadow, dust, smoke, fire, kick });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— live ———

/** The blast's age (s), or -1 before it. */
const since = (t: number) => (t >= BOOM ? t - BOOM : -1);
/** The dust over the camp (0 clear … 1 thick): it rolls in after the blast, thickest at DUSTY, gone by BACK1. */
function dustAt(t: number): number {
  if (t < BOOM + 0.2) return 0;
  if (t < DUSTY) return ease(sat((t - BOOM - 0.2) / (DUSTY - BOOM - 0.2)));
  return 1 - ease(sat((t - DUSTY) / (BACK1 - DUSTY)));
}

/** Tony: hovering over the crate, smacked down onto it at HIT, squashed and sooty after, lifting back up from BACK0. */
function tonyAt(t: number): { s: { tilt: number; sx: number; sy: number; lift: number }; down: boolean } {
  const hover = 80 + Math.sin(t * w(TAU)) * 8;
  if (t < HIT) return { s: { tilt: Math.sin(t * w(TAU * 0.5)) * 0.04, sx: 1, sy: 1, lift: hover - (t > HIT - 0.12 ? (1 - (HIT - t) / 0.12) * hover : 0) }, down: false };
  if (t < BACK0) {
    const u = t - HIT;
    const sq = u < 0.25 ? Math.sin((u / 0.25) * Math.PI) * 0.22 : 0;
    const blast = t >= BOOM && t < BOOM + 0.4 ? Math.sin(((t - BOOM) / 0.4) * Math.PI) * 30 : 0;
    return { s: { tilt: Math.sin(u * 30) * 0.03 * Math.exp(-u * 3), sx: 1 + 0.12 + sq * 0.5, sy: 1 - 0.14 - sq, lift: blast }, down: true };
  }
  const u = ease(sat((t - BACK0) / (BACK1 - BACK0)));
  return { s: { tilt: 0, sx: lerp(1.12, 1, u), sy: lerp(0.86, 1, u), lift: lerp(0, 80, u) }, down: u < 0.4 };
}

/** The crate's top (where Tony lands). */
const CRATE_TOP = CRATE.y - CRATE.h;
/** Where Tony's sole is: on the crate, on the ground where it stood after the blast, and lifted back up onto the fresh
 *  one as it comes in under the dust (over its fade, not in a frame). */
const tonyY = (t: number) => (t < BOOM ? CRATE_TOP : t < RESET ? CRATE.y : lerp(CRATE.y, CRATE_TOP, ease(sat((t - RESET) / 0.3))));
/** Tony's leg, behind the plume (his foot sits in front of it). */
function tonyLeg(ctx: Ctx, P: Parts, t: number): void {
  const { s, down } = tonyAt(t);
  const y = tonyY(t);
  ctx.globalAlpha = 0.6 * (1 - sat(s.lift / 200));
  ctx.drawImage(P.shadow, CRATE.x - TONY.w * 0.55, y - 7, TONY.w * 1.1, 14);
  ctx.globalAlpha = 1;
  // through the blast his leg is lost in the smoke (it read as a black stack over the fire)
  const lost = t >= BOOM && t < BACK0 ? sat((t - BOOM) / 0.15) * (1 - sat((t - BACK0 + 0.4) / 0.4)) : 0;
  ctx.globalAlpha = 1 - lost * 0.85;
  drawLegColumn(ctx, down ? P.tonySquash : P.tony, P.tonyCol, s, CRATE.x, y, TONY.w, TONY.w * 1.3);
  ctx.globalAlpha = 1;
}

function tony(ctx: Ctx, P: Parts, t: number): void {
  const { s, down } = tonyAt(t);
  const f = down ? P.tonySquash : P.tony;
  const soot = t >= BOOM && t < BACK0 + 0.6 ? (t < BACK0 ? sat((t - BOOM) / 0.1) : 1 - (t - BACK0) / 0.6) : 0;
  const y = tonyY(t);
  drawLitFoot(ctx, f, s, CRATE.x, y, TONY.w);
  if (soot > 0) {
    ctx.save();
    ctx.globalAlpha = soot * 0.6;
    ctx.translate(CRATE.x, y - s.lift * (TONY.w / 220));
    ctx.rotate(s.tilt);
    ctx.scale(s.sx, s.sy);
    const d = 1 / P.tonySquash.k;
    ctx.drawImage(P.soot, -P.tonySquash.ox * d, -P.tonySquash.oy * d, P.soot.width * d, P.soot.height * d);
    ctx.restore();
    // smoke curling off him
    for (let i = 0; i < 3; i++) {
      const u = ((t / LOOP) * 5 + i / 3) % 1;
      ctx.globalAlpha = soot * (1 - u) * 0.45;
      ctx.fillStyle = '#4a4040';
      ctx.beginPath();
      ctx.arc(CRATE.x - 16 + i * 16 + Math.sin(u * 8 + i) * 4, y - 40 - u * 50, 5 + u * 9, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}

function crate(ctx: Ctx, P: Parts, t: number): void {
  if (t >= BOOM && t < RESET) return;
  const a = t >= RESET ? sat((t - RESET) / 0.3) : 1;
  ctx.globalAlpha = a;
  ctx.drawImage(P.shadow, CRATE.x - CRATE.w * 0.7, CRATE.y - 8, CRATE.w * 1.5, 16);
  const sq = t >= HIT && t < BOOM ? 0.06 : 0;
  ctx.save();
  ctx.translate(CRATE.x, CRATE.y);
  ctx.scale(1 + sq, 1 - sq);
  ctx.drawImage(P.crate, -P.crate.width / 2, -P.crate.height);
  ctx.restore();
  ctx.globalAlpha = 1;
  // the fuse fizzing as the peel comes in
  if (t > HIT && t < BOOM) glowFast(ctx, CRATE.x + 16, CRATE_TOP - 20, 8, '#ffd060', 0.9);
}

function shack(ctx: Ctx, P: Parts, t: number): void {
  if (t >= BOOM && t < RESET) {
    // where it stood: its charred floor and the stumps of its posts, still burning
    const u = t - BOOM;
    // (cleared away under the dust before the shack stands again: faded, not gone in a frame)
    const gone = 1 - sat((t - (RESET - 0.4)) / 0.4);
    ctx.globalAlpha = 0.75 * gone;
    ctx.drawImage(P.shadow, SHACK.x - SHACK.w * 0.6, SHACK.y - 9, SHACK.w * 1.2, 16);
    ctx.globalAlpha = gone;
    for (let i = 0; i < 4; i++) {
      const x = SHACK.x - SHACK.w * 0.42 + i * SHACK.w * 0.28;
      const h = 6 + hash(i + 90) * 16;
      const lean = (hash(i + 95) - 0.5) * 0.5;
      ctx.save();
      ctx.translate(x, SHACK.y - 2);
      ctx.rotate(lean);
      solid(ctx, (p) => {
        p.moveTo(-3, 0);
        p.lineTo(-2.5, -h);
        p.lineTo(-0.5, -h + 3);
        p.lineTo(1.5, -h - 1);
        p.lineTo(3, 0);
        p.closePath();
      }, { x: -3, y: -h - 1, w: 6, h: h + 1 }, 'wood', '#3a2418', { line: 0.6, ink: '#120806', formSize: 5 });
      ctx.restore();
      const fl = 0.5 + 0.5 * Math.sin(t * w(TAU * 5) + i * 1.7);
      glowFast(ctx, x + Math.sin(lean) * h, SHACK.y - 2 - h, 4 + fl * 2, '#ff8a30', 0.35 * (1 - sat((u - 2.2) / 0.8)));
    }
    ctx.globalAlpha = 1;
    return;
  }
  ctx.globalAlpha = t >= RESET ? sat((t - RESET) / 0.4) : 1;
  ctx.drawImage(P.shadow, SHACK.x - SHACK.w * 0.4, SHACK.y - 8, SHACK.w * 1.2, 16);
  ctx.drawImage(P.shack, SHACK.x - SHACK.w / 2 - 8, SHACK.y - SHACK.h - 26);
  ctx.globalAlpha = 1;
}

/** The shack's pieces flung up and out: planks turning, the roof sheet sailing, falling back down. */
function debris(ctx: Ctx, P: Parts, t: number): void {
  const u = since(t);
  if (u < 0 || u > 2.6) return;
  const fade = 1 - sat((u - 2.2) / 0.4);
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI / 2 + (hash(i) - 0.35) * 1.6;
    const v = 220 + hash(i + 5) * 220;
    const x0 = SHACK.x + (hash(i + 2) - 0.5) * SHACK.w * 0.8;
    const y0 = SHACK.y - SHACK.h * 0.5;
    const x = x0 + Math.cos(a) * v * u * 0.8;
    const y = y0 + Math.sin(a) * v * u + 260 * u * u;
    if (y > H + 30) continue;
    const img = i === 0 ? P.roof : P.plank[i % 4];
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(x, y);
    ctx.rotate(u * (4 + hash(i + 7) * 8) * (i % 2 ? 1 : -1));
    if (i === 0) ctx.scale(1, Math.cos(u * 6));
    ctx.drawImage(img, -img.width / 2, -img.height / 2);
    ctx.restore();
  }
  // splinters and stones from the crate
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (hash(i + 40) - 0.5) * 2.4;
    const v = 160 + hash(i + 50) * 260;
    const x = CRATE.x + Math.cos(a) * v * u;
    const y = CRATE.y - 20 + Math.sin(a) * v * u + 300 * u * u;
    if (y > H + 10) continue;
    ctx.fillStyle = i % 3 ? '#6a4a30' : '#3a2a24';
    ctx.globalAlpha = fade;
    ctx.fillRect(x - 3, y - 1.5, 6 + (i % 3) * 2, 3.2);
  }
  ctx.globalAlpha = 1;
}

/** The cart: flung up off the track, tumbling over, crashing down on its side by the left wall; under the dust it's
 *  back on the rails by RESET. */
function cart(ctx: Ctx, P: Parts, t: number): void {
  const u = since(t);
  let x = CART.x;
  let y = CART.y;
  let rot = 0;
  let a = 1;
  let sc = 1;
  if (u >= 0 && t < RESET) {
    const k = Math.min(1, u / 1.2);
    x = lerp(CART.x, CRASH.x, k);
    y = lerp(CART.y, CRASH.y, k) - Math.sin(k * Math.PI) * 130;
    sc = lerp(1, 1.7, k);
    rot = -k * (TAU + Math.PI / 2);
    const b = u > 1.2 && u < 1.45 ? Math.sin(((u - 1.2) / 0.25) * Math.PI) * 8 : 0;
    y -= b;
    a = 1 - sat((t - (RESET - 0.35)) / 0.3);
  } else if (t >= RESET && t < RESET + 0.4) a = (t - RESET) / 0.4;
  if (a <= 0) return;
  ctx.globalAlpha = a;
  ctx.drawImage(P.shadow, x - CART.w * 0.6 * sc, (u >= 0 && t < RESET ? lerp(CART.y, CRASH.y, Math.min(1, u / 1.2)) : CART.y) - 6, CART.w * 1.2 * sc, 12);
  ctx.save();
  ctx.translate(x, y - CART.w * 0.35 * sc);
  ctx.rotate(rot);
  ctx.scale((sc * CART.w) / 66, (sc * CART.w) / 66);
  ctx.drawImage(P.cart, -P.cart.width / 2, -P.cart.height + 66 * 0.35);
  ctx.restore();
  ctx.globalAlpha = 1;
}

/** The two feet: blown back on their heels from the blast, skidding, sat dazed, walking back in from BACK0. */
function sideAt(t: number, i: number): { x: number; s: { tilt: number; sx: number; sy: number; lift: number }; hit: boolean } {
  const S = SIDE[i];
  const sway = Math.sin(t * w(TAU * 0.5) + i * 2) * 0.02;
  const u = since(t);
  if (u < 0 || t >= BACK1) return { x: S.x, s: { tilt: sway, sx: 1, sy: 1, lift: 0 }, hit: false };
  const push = 66;
  if (t < BACK0) {
    const k = 1 - Math.exp(-u * 5);
    const hop = u < 0.5 ? Math.sin((u / 0.5) * Math.PI) * 50 : 0;
    return { x: S.x + S.dir * push * k, s: { tilt: S.dir * 0.42 * k * Math.exp(-Math.max(0, u - 0.6) * 1.5), sx: 1 + 0.05 * k, sy: 1 - 0.06 * k, lift: hop }, hit: u < 2 };
  }
  const k = ease((t - BACK0) / (BACK1 - BACK0));
  const step = Math.abs(Math.sin(k * Math.PI * 3)) * 16;
  // (out of the skid's lean and squash as they set off, from where it left them, not straight to standing)
  const u0 = BACK0 - BOOM;
  const k0 = 1 - Math.exp(-u0 * 5);
  const tilt0 = S.dir * 0.42 * k0 * Math.exp(-Math.max(0, u0 - 0.6) * 1.5);
  return { x: S.x + S.dir * push * (1 - k), s: { tilt: lerp(tilt0, sway, k), sx: lerp(1 + 0.05 * k0, 1, k), sy: lerp(1 - 0.06 * k0, 1, k), lift: step }, hit: false };
}

function sides(ctx: Ctx, P: Parts, t: number): void {
  for (const [i, S] of SIDE.entries()) {
    const { x, s, hit } = sideAt(t, i);
    ctx.globalAlpha = 1 - sat(s.lift / 100) * 0.5;
    ctx.drawImage(P.shadow, x - S.w * 0.6, S.y - 8, S.w * 1.2, 16);
    ctx.globalAlpha = 1;
    const f = hit ? P.sideHit[i] : P.side[i];
    drawLegColumn(ctx, f, P.sideCol[i], s, x, S.y, S.w, S.y + 40);
    drawLitFoot(ctx, f, s, x, S.y, S.w);
    // the dust kicked up where they skid
    const u = since(t);
    if (u > 0.3 && u < 1.6) {
      const set = P.kick;
      for (let j = 0; j < 4; j++) {
        const k = sat((u - 0.3 - j * 0.08) / 1);
        if (k <= 0) continue;
        const r = 12 + k * 22;
        ctx.globalAlpha = (1 - k) * 0.7;
        ctx.drawImage(set[j % 4], x - S.dir * (S.w * 0.2 + j * 10 + k * 16) - r, S.y - 6 - k * 14 - r * 0.6, r * 2, r * 1.2);
      }
      ctx.globalAlpha = 1;
    }
  }
}

/** The peel: held up off the top right, swung down onto Tony at HIT, following through, back out. */
const HANDS = { x: 560, y: -140 };
function peel(ctx: Ctx, P: Parts, t: number): void {
  const k = t - HIT;
  if (k < -0.45 || k > 0.4) return;
  // its angle about the hands: 0 its blade on Tony's instep
  let a: number;
  if (k < 0) a = 1.1 * (k / -0.45) ** 2;
  else if (k < 0.1) a = -Math.sin((k / 0.1) * Math.PI) * 0.06;
  else a = 1.1 * ((k - 0.1) / 0.3) ** 2;
  const bx = CRATE.x + 6;
  const by = CRATE_TOP - TONY.w * 0.95;
  const L = Math.hypot(bx - HANDS.x, by - HANDS.y);
  const base = Math.atan2(by - HANDS.y, bx - HANDS.x);
  const ang = base - a;
  const px = HANDS.x + Math.cos(ang) * L;
  const py = HANDS.y + Math.sin(ang) * L;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(ang + Math.PI / 2);
  ctx.drawImage(P.peel, -PEEL_HEAD.x * PEEL_S, -PEEL_HEAD.y * PEEL_S);
  ctx.restore();
  if (k >= 0 && k < 0.15) glowFast(ctx, bx, by + 10, 50, '#fff4d0', (1 - k / 0.15) * 0.8);
}

/** The blast: a white flash, then one big plume of fire rolling up out of the crate into a column of dust, dust
 *  rolling out along the floor at its foot. */
function plume(ctx: Ctx, P: Parts, t: number): void {
  const u = since(t);
  if (u < 0 || u > 4) return;
  if (u < 0.25) {
    glowFast(ctx, CRATE.x, CRATE.y - 30, 120 + u * 260, '#fff0c0', (1 - u / 0.25) * 0.8);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba('#ffe0a0', 0.25 * (1 - u / 0.25));
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  // the plume: billows rolling up out of the crate into one column, a fireball at first (painted over the camp, hot
  // at its heart, deep red at its skin) cooling as it climbs into brown dust and dark smoke
  const { dust, smoke, fire } = P;
  const end = 1 - sat((u - 2.6) / 1.4);
  const at = (i: number) => {
    const ui = u - i * 0.035;
    const rise = 250 * (1 - Math.exp(-ui * 1.4));
    return {
      ui,
      r: 26 + ui * 34 + hash(i + 3) * 20,
      x: CRATE.x + (hash(i) - 0.5) * 90 * (0.4 + ui * 0.6) + Math.sin(ui * 2 + i) * 6,
      y: CRATE.y - 20 - rise * (0.45 + hash(i + 9) * 0.6),
      // its heat: hot as it leaves, cooling as it climbs (the inner billows keep it longest)
      heat: sat(1 - ui / (1.5 + hash(i + 17) * 0.8)),
      a: sat(ui / 0.12) * end,
    };
  };
  // its skin: dark smoke and dust, one bold shape
  for (let i = 0; i < 24; i++) {
    const b = at(i);
    if (b.ui < 0) continue;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(i + b.ui * 0.5);
    ctx.globalAlpha = b.a * 0.95 * (1 - sat((b.ui - 1.6) / 1.4) * 0.45);
    ctx.drawImage((i % 2 ? dust : smoke)[i % 4], -b.r * 1.12, -b.r * 1.12, b.r * 2.24, b.r * 2.24);
    ctx.restore();
  }
  // its fire, inside the skin
  for (let i = 0; i < 24; i++) {
    const b = at(i);
    if (b.ui < 0 || b.heat <= 0) continue;
    const f = Math.min(FIRE.length - 1, Math.floor((1 - b.heat) * (FIRE.length - 3) + 2));
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(i * 2 + b.ui * 0.5);
    ctx.globalAlpha = b.a * Math.min(1, b.heat * 2.2);
    ctx.drawImage(fire[f][i % 4], -b.r * 0.9, -b.r * 0.9, b.r * 1.8, b.r * 1.8);
    ctx.globalAlpha = b.a * b.heat;
    ctx.drawImage(fire[Math.max(1, f - 1)][(i + 1) % 4], -b.r * 0.5, -b.r * 0.5, b.r, b.r);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  // its heart's light
  if (u < 1.6) {
    const f = u < 0.1 ? u / 0.1 : 1 - sat((u - 0.3) / 1.3);
    glowFast(ctx, CRATE.x, CRATE.y - 50 - u * 50, 130, '#ff8a30', 0.45 * f);
  }
}

/** The dust rolling over the camp after: low billows spreading out along the floor, a haze over everything. */
function dustRoll(ctx: Ctx, P: Parts, t: number): void {
  const d = dustAt(t);
  if (d <= 0) return;
  const set = P.dust;
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? 1 : -1;
    const k = hash(i + 60);
    const x = CRATE.x + side * (30 + k * 240) * Math.min(1, d * 1.4);
    const y = CRATE.y - 6 - hash(i + 70) * 40 + (1 - k) * 30;
    const r = 30 + k * 30;
    ctx.globalAlpha = d * 0.26;
    ctx.save();
    ctx.translate(x + Math.sin(t * w(TAU * 0.5) + i) * 6, y);
    ctx.rotate(i);
    ctx.drawImage(set[i % 4], -r, -r * 0.7, r * 2, r * 1.4);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = rgba('#c8a080', 0.14 * d);
  ctx.fillRect(0, 0, W, H);
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  shack(ctx, P, t);
  cart(ctx, P, t);
  crate(ctx, P, t);
  tonyLeg(ctx, P, t);
  plume(ctx, P, t);
  tony(ctx, P, t);
  debris(ctx, P, t);
  sides(ctx, P, t);
  peel(ctx, P, t);
  dustRoll(ctx, P, t);
}

export const BOOMTOWN_CARD: CardSceneSpec = {
  id: 'boomtown',
  frame: 'window',
  motion: 'moving',
  focus: { x: 290, y: 160, r: 120 },
  budget: 2.25 * 1048576,
  // (a material it paints with lays the stone map: listed, so it's loaded whatever was painted before it)
  textures: ['stone'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff0e0', 0.03, { warm: '#ffb070', cool: '#5a6aa8', a: 0.14 }),
  shade: cardVignette({ frame: 'window' }, 0.28, '#1a0a08', 0.55),
};

registerCardScene(BOOMTOWN_CARD, (k) => {
  const moment = k.sprite('moment');
  let t = 0;
  return {
    loop: LOOP,
    *prepare() {
      yield* partsSteps();
    },
    update(_dt, time) {
      moment.visible = k.calm;
      t = ((time % LOOP) + LOOP) % LOOP;
    },
    draw(ctx) {
      if (k.calm) return;
      scene(ctx, partsAt(), t);
    },
  };
});
