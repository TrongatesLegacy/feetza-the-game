// Butcher's card (Epic: a window, always moving): the lumberjack show (the Epic gate, BU1). A timber-sports arena on a
// warm afternoon: wooden stands climbing away under two floodlight towers, pines on the hill behind, red and cream
// banners hung along the arena wall, the ring floored deep in wood chips; on a great chopping block a huge log stands
// on end. An axe on a pizza peel's long handle rises over it, hangs, and comes down in one blow: the log cracks
// clean in two, the halves flung away either side tumbling, chips flying, sawdust; the axe bites into the block and
// quivers, then is pulled away; three feet leap and cheer in the stands. A new log drops onto the block with a thud.
// And in the lower left, the tip jar: empty, a moth fluttering out of it and back in.
//
// Far to near: the arena (sky, pines, floodlights, stands, wall, the chip floor, the block, a stack of logs, the jar):
// painted once. Live: the banners, the feet, the log and its halves, the axe, the chips and sawdust, the moth.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { texture } from '../../art/scene/texture';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('butcher');

const W = 560;
const H = 300;
const LOOP = 6;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const INK = '#1e1208';

/** The arena wall's top and foot; the chip floor below it. */
const WALL = { top: 138, foot: 166 };
/** The chopping block: its centre, top (y), half-width, the top's half-depth, its foot. */
const BLOCK = { x: 290, top: 228, rx: 92, ry: 20, foot: 266 };
/** The log on the block: half-width, height, its top's half-depth. */
const LOG = { rx: 56, h: 100, ry: 14 };
const LOG_TOP = BLOCK.top - LOG.h;
/** The axe: where its handle meets its head (the eye) as it bites, its hands (the pivot, off the top), the handle's
 *  lean (from the vertical), the head's reach to its edge. */
const EYE = { x: 241, y: 101 };
const PIVOT = { x: 395, y: -120 };
const LEAN = 0.61;
const REACH = 62;

/** The feet in the stands (id, where its sole stands, its width). */
const FANS = [
  { id: 'lumberjack', x: 70, y: 128, w: 58 },
  { id: 'fireside', x: 146, y: 104, w: 50 },
  { id: 'hiking', x: 488, y: 128, w: 58 },
];

/** The beats: the axe raised and hanging till SWING, the blow lands at HIT; the new log lands at DROP; the axe
 *  comes back down into view from LOWER. */
const SWING = 0.72;
const HIT = 0.84;
const DROP = 3.15;
const LOWER = 5.05;
const STILL_T = HIT + 0.13;

// ——— the arena ———

function sky(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, 0, 0, 90);
  g.addColorStop(0, '#5a8ac8');
  g.addColorStop(0.6, '#9cc0e0');
  g.addColorStop(1, '#f0dcb8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 92);
  // the sun low on the left, warming everything
  const sg = ctx.createRadialGradient(60, 40, 2, 60, 40, 220);
  sg.addColorStop(0, rgba('#fff6d8', 0.9));
  sg.addColorStop(0.2, rgba('#ffe0a0', 0.4));
  sg.addColorStop(1, rgba('#ffd090', 0));
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, W, 92);
  // fair cloud
  for (const [x, y, s] of [
    [210, 22, 1],
    [390, 14, 0.8],
    [520, 34, 0.7],
  ]) {
    for (const [dx, dy, r] of [
      [0, 0, 14],
      [16, -5, 12],
      [-15, 2, 10],
      [30, 3, 9],
    ]) {
      const cg = ctx.createRadialGradient(x + dx * s - 3, y + dy * s - 4, 1, x + dx * s, y + dy * s, r * s);
      cg.addColorStop(0, rgba('#fffaf0', 0.95));
      cg.addColorStop(1, rgba('#e8d8c8', 0.2));
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(x + dx * s, y + dy * s, r * s, 0, TAU);
      ctx.fill();
    }
  }
}

/** The pines on the hill behind the stands, in two bands, bluer far off. */
function pines(ctx: Ctx, r: R): void {
  for (const [y0, col, lit, n, s] of [
    [62, '#5a7a74', '#7a9a8a', 26, 0.7],
    [74, '#2e4a34', '#4a6a40', 20, 1],
  ] as const) {
    ctx.fillStyle = col;
    ctx.fillRect(0, y0, W, 40);
    for (let i = 0; i < n; i++) {
      const x = (i / n) * W + r() * 20;
      const h = (22 + r() * 18) * s;
      const b = (9 + r() * 4) * s;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x, y0 - h);
      ctx.lineTo(x - b, y0 + 4);
      ctx.lineTo(x + b, y0 + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = lit;
      ctx.beginPath();
      ctx.moveTo(x, y0 - h);
      ctx.lineTo(x - b, y0 + 4);
      ctx.lineTo(x - b * 0.2, y0 + 4);
      ctx.closePath();
      ctx.fill();
    }
  }
}

/** A floodlight tower: a lattice mast and a bank of lamps on top, unlit in the daylight but glinting. */
function tower(ctx: Ctx, x: number, top: number): void {
  const foot = WALL.top;
  ctx.strokeStyle = '#4a4a50';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x - 9, foot);
  ctx.lineTo(x - 3, top + 22);
  ctx.moveTo(x + 9, foot);
  ctx.lineTo(x + 3, top + 22);
  ctx.stroke();
  ctx.lineWidth = 0.7;
  for (let y = top + 26; y < foot; y += 9) {
    const u = (y - top) / (foot - top);
    const hw = 3 + u * 6;
    ctx.beginPath();
    ctx.moveTo(x - hw, y);
    ctx.lineTo(x + hw, y + 9);
    ctx.moveTo(x + hw, y);
    ctx.lineTo(x - hw, y + 9);
    ctx.stroke();
  }
  solid(ctx, (p) => p.rect(x - 22, top, 44, 22), { x: x - 22, y: top, w: 44, h: 22 }, 'iron', '#5a5a62', { line: 1.2, ink: INK });
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 2; j++) {
      const lx = x - 15 + i * 15;
      const ly = top + 6 + j * 10;
      ctx.fillStyle = '#e8e4d8';
      ctx.beginPath();
      ctx.arc(lx, ly, 4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#ffffff', 0.9);
      ctx.beginPath();
      ctx.arc(lx - 1.3, ly - 1.3, 1.3, 0, TAU);
      ctx.fill();
    }
}

/** The stands: four tiers of timber benches climbing away, their risers in shade, a rail along the front. */
const TIERS = [62, 86, 110, 134];
function stands(ctx: Ctx): void {
  for (const [i, y] of TIERS.entries()) {
    const yb = i ? TIERS[i - 1] : 50;
    // the riser in shade, then the seat board in sun
    ctx.fillStyle = i % 2 ? '#86603a' : '#906a42';
    ctx.fillRect(0, yb, W, y - yb);
    ctx.fillStyle = rgba('#2a160a', 0.35);
    ctx.fillRect(0, yb, W, 4);
    solid(ctx, (p) => p.rect(0, y - 7, W, 7), { x: 0, y: y - 7, w: W, h: 7 }, 'wood', '#e2ae74', { line: 0.8, ink: INK });
    // the uprights
    ctx.fillStyle = rgba('#3a2412', 0.5);
    for (let x = 30 + (i % 2) * 40; x < W; x += 80) ctx.fillRect(x, y, 4, (TIERS[i + 1] ?? WALL.top) - y);
  }
  texture(ctx, 'wood', new Path2D(`M0 50h${W}v${WALL.top - 50}h${-W}z`), { x: 0, y: 50, w: W, h: WALL.top - 50 }, { scale: 70, alpha: 0.4 });
  // the afternoon sun across the stands from the left, fading to the shade under the right-hand tower
  const sg = ctx.createLinearGradient(0, 0, W, 0);
  sg.addColorStop(0, rgba('#ffe0a0', 0.22));
  sg.addColorStop(0.6, rgba('#ffe0a0', 0.05));
  sg.addColorStop(1, rgba('#2a1608', 0.2));
  ctx.fillStyle = sg;
  ctx.fillRect(0, 50, W, WALL.top - 50);
  // the front rail: a steel pipe on posts along the lowest tier
  ctx.strokeStyle = '#6a6a72';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, 118);
  ctx.lineTo(W, 118);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.5);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(0, 117.2);
  ctx.lineTo(W, 117.2);
  ctx.stroke();
  ctx.fillStyle = '#5a5a62';
  for (let x = 20; x < W; x += 60) ctx.fillRect(x - 1.2, 118, 2.4, 16);
  // the stands' crowd is the three live feet; seat cushions and a cool box left about the benches
  for (const [x, y, col] of [
    [250, 62, '#c83a2a'],
    [330, 86, '#2a6a9a'],
    [390, 134, '#e8b030'],
    [40, 86, '#2a8a5a'],
  ] as const) {
    solid(ctx, (p) => p.roundRect(x - 12, y - 13, 24, 7, 3), { x: x - 12, y: y - 13, w: 24, h: 7 }, 'canvas', col, { line: 0.8, ink: INK });
  }
  solid(ctx, (p) => p.roundRect(300, 98, 26, 15, 3), { x: 300, y: 98, w: 26, h: 15 }, 'plastic', '#3a7ac8', { line: 1, ink: INK });
  ctx.fillStyle = '#f0f0f0';
  ctx.fillRect(300, 98, 26, 4);
}

/** The arena wall: planks, a capping rail, the banners' rods (the banners are live). */
const BANNERS = [50, 200, 372, 520];
function wall(ctx: Ctx): void {
  const { top, foot } = WALL;
  solid(ctx, (p) => p.rect(0, top, W, foot - top), { x: 0, y: top, w: W, h: foot - top }, 'wood', '#9a6a3a', { line: 1, ink: INK });
  texture(ctx, 'wood', new Path2D(`M0 ${top}h${W}v${foot - top}h${-W}z`), { x: 0, y: top, w: W, h: foot - top }, { scale: 50, alpha: 0.55 });
  ctx.strokeStyle = rgba('#3a2010', 0.55);
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 22) {
    ctx.beginPath();
    ctx.moveTo(x, top + 4);
    ctx.lineTo(x, foot);
    ctx.stroke();
  }
  solid(ctx, (p) => p.rect(0, top - 4, W, 6), { x: 0, y: top - 4, w: W, h: 6 }, 'wood', '#d8a870', { line: 1, ink: INK });
  // the wall's shadow on the chips
  const g = ctx.createLinearGradient(0, foot, 0, foot + 14);
  g.addColorStop(0, rgba('#2a1406', 0.45));
  g.addColorStop(1, rgba('#2a1406', 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, foot, W, 14);
}

/** The chip floor: a deep bed of pale wood chips in perspective, sunlit, bigger towards us; a raked ring round the
 *  block; a stack of spare logs on the right; the tip jar on the left (its own painter). */
function floor(ctx: Ctx, r: R): void {
  const top = WALL.foot;
  const g = ctx.createLinearGradient(0, top, 0, H);
  g.addColorStop(0, '#b88a58');
  g.addColorStop(1, '#9a6a3c');
  ctx.fillStyle = g;
  ctx.fillRect(0, top, W, H - top);
  // the chips: little slivers, finer with distance, lit on their upper faces
  for (let i = 0; i < 2200; i++) {
    const u = r() ** 1.4;
    const y = top + u * (H - top);
    const x = r() * W;
    const s = 1 + u * 4.5;
    const a = r() * Math.PI;
    const col = r() < 0.5 ? '#e8c898' : r() < 0.6 ? '#c89a66' : '#7a5230';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillStyle = rgba(col, 0.75);
    ctx.fillRect(-s, -s * 0.28, s * 2, s * 0.56);
    ctx.restore();
  }
  // the raked ring round the block: a soft darker ellipse, the sawdust paler in its middle
  const rg = ctx.createRadialGradient(BLOCK.x, BLOCK.foot, 10, BLOCK.x, BLOCK.foot, 170);
  rg.addColorStop(0, rgba('#f0d8a8', 0.5));
  rg.addColorStop(0.6, rgba('#f0d8a8', 0.12));
  rg.addColorStop(1, rgba('#f0d8a8', 0));
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.ellipse(BLOCK.x, BLOCK.foot, 170, 40, 0, 0, TAU);
  ctx.fill();
  // bark knocked off old logs, a drift of big chips by the block, a wedge and a sledge left lying
  for (let i = 0; i < 9; i++) {
    const x = 170 + r() * 90;
    const y = 270 + r() * 24;
    const a = r() * Math.PI;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    solid(ctx, (p) => p.roundRect(-9, -3, 18, 6, 2), { x: -9, y: -3, w: 18, h: 6 }, 'wood', r() < 0.5 ? '#5a3a1e' : '#e8c898', { line: 0.8, ink: INK });
    ctx.restore();
  }
  ctx.save();
  ctx.translate(420, 286);
  ctx.rotate(-0.15);
  solid(ctx, (p) => {
    p.moveTo(-16, -6);
    p.lineTo(16, -2);
    p.lineTo(16, 4);
    p.lineTo(-16, 6);
    p.closePath();
  }, { x: -16, y: -6, w: 32, h: 12 }, 'iron', '#7a8088', { line: 1, ink: INK });
  ctx.restore();
  // the sun's warmth across it, from the left
  const sg = ctx.createLinearGradient(0, 0, W, 0);
  sg.addColorStop(0, rgba('#ffe0a0', 0.18));
  sg.addColorStop(1, rgba('#3a2010', 0.12));
  ctx.fillStyle = sg;
  ctx.fillRect(0, top, W, H - top);
}

/** A log lying, seen end-on-ish: its bark body and its pale ringed end. */
function lyingLog(ctx: Ctx, x: number, y: number, len: number, r: number): void {
  solid(ctx, (p) => p.rect(x, y - r, len, r * 2), { x, y: y - r, w: len, h: r * 2 }, 'wood', '#5a3a20', { line: 1.2, ink: INK });
  ctx.strokeStyle = rgba('#2a160a', 0.5);
  ctx.lineWidth = 1;
  for (let q = 0; q < 4; q++) {
    ctx.beginPath();
    ctx.moveTo(x + 4, y - r + 4 + q * (r / 2));
    ctx.lineTo(x + len - 4, y - r + 6 + q * (r / 2));
    ctx.stroke();
  }
  endGrain(ctx, x, y, r * 0.5, r);
}

/** The ringed end of a log: pale wood, its growth rings, a crack, its bark rim. */
function endGrain(ctx: Ctx, x: number, y: number, rx: number, ry: number): void {
  ctx.fillStyle = '#5a3a20';
  ctx.beginPath();
  ctx.ellipse(x, y, rx + 2, ry + 2, 0, 0, TAU);
  ctx.fill();
  const g = ctx.createRadialGradient(x - rx * 0.2, y - ry * 0.2, 1, x, y, Math.max(rx, ry));
  g.addColorStop(0, '#f0d4a0');
  g.addColorStop(1, '#c89a62');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#8a5a30', 0.5);
  ctx.lineWidth = 0.7;
  for (let q = 1; q < 6; q++) {
    ctx.beginPath();
    ctx.ellipse(x + q * 0.3, y, (rx * q) / 6, (ry * q) / 6, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(x, y, rx + 2, ry + 2, 0, 0, TAU);
  ctx.stroke();
}

/** The chopping block: a great round of trunk, its top scarred with old cuts, its bark side; its shadow. */
function block(ctx: Ctx): void {
  const { x, top, rx, ry, foot } = BLOCK;
  // the shadow to the right (the sun's on the left)
  const sg = ctx.createRadialGradient(x + 40, foot + 4, 4, x + 40, foot + 4, rx * 1.4);
  sg.addColorStop(0, rgba('#2a1406', 0.6));
  sg.addColorStop(1, rgba('#2a1406', 0));
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.ellipse(x + 40, foot + 4, rx * 1.4, 18, 0, 0, TAU);
  ctx.fill();
  // the bark side
  const side = (p: Ctx | Path2D) => {
    p.moveTo(x - rx, top);
    p.lineTo(x - rx - 3, foot);
    p.ellipse(x, foot, rx + 3, ry, 0, Math.PI, 0, true);
    p.lineTo(x + rx, top);
    p.closePath();
  };
  solid(ctx, (p) => side(p), { x: x - rx - 3, y: top, w: rx * 2 + 6, h: foot - top + ry }, 'wood', '#5a3a1e', { line: 1.4, ink: INK });
  const bp = new Path2D();
  side(bp);
  texture(ctx, 'wood', bp, { x: x - rx - 3, y: top, w: rx * 2 + 6, h: foot - top + ry }, { scale: 26, rot: Math.PI / 2, alpha: 0.7 });
  ctx.strokeStyle = rgba('#1e1006', 0.5);
  ctx.lineWidth = 1.2;
  for (let q = 0; q < 9; q++) {
    const bx = x - rx + 8 + q * ((rx * 2 - 16) / 8);
    ctx.beginPath();
    ctx.moveTo(bx, top + 6);
    ctx.lineTo(bx + Math.sin(q) * 3, foot + 10 - Math.abs(bx - x) * 0.1);
    ctx.stroke();
  }
  // the light along its left, the shade on its right
  const lg = ctx.createLinearGradient(x - rx, 0, x + rx, 0);
  lg.addColorStop(0, rgba('#ffd8a0', 0.25));
  lg.addColorStop(0.5, rgba('#ffd8a0', 0));
  lg.addColorStop(1, rgba('#1a0a04', 0.35));
  ctx.fillStyle = lg;
  ctx.fill(bp);
  endGrain(ctx, x, top, rx, ry);
  // old axe scars on its top
  ctx.strokeStyle = rgba('#5a3418', 0.7);
  ctx.lineWidth = 1.2;
  for (const [dx, dy, l, a] of [
    [-50, 4, 22, 0.3],
    [44, -6, 18, -0.4],
    [30, 9, 14, 0.1],
    [-30, -9, 12, -0.2],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x + dx - Math.cos(a) * l * 0.5, top + dy - Math.sin(a) * l * 0.15);
    ctx.lineTo(x + dx + Math.cos(a) * l * 0.5, top + dy + Math.sin(a) * l * 0.15);
    ctx.stroke();
  }
}

/** The tip jar on its upturned crate in the lower left: clear glass, a paper label, a cork lid propped beside it,
 *  empty but for a lone button in the bottom. */
const JAR = { x: 116, y: 262, w: 54, h: 62 };
function jar(ctx: Ctx): void {
  const { x, y, w: jw, h: jh } = JAR;
  // the crate
  solid(ctx, (p) => p.rect(x - 40, y, 80, 30), { x: x - 40, y, w: 80, h: 30 }, 'wood', '#a87444', { line: 1.2, ink: INK });
  ctx.strokeStyle = rgba('#4a2a10', 0.6);
  ctx.lineWidth = 1;
  for (const yy of [y + 10, y + 20]) {
    ctx.beginPath();
    ctx.moveTo(x - 40, yy);
    ctx.lineTo(x + 40, yy);
    ctx.stroke();
  }
  // its shadow
  ctx.fillStyle = rgba('#2a1406', 0.35);
  ctx.beginPath();
  ctx.ellipse(x + 10, y + 1, jw * 0.6, 5, 0, 0, TAU);
  ctx.fill();
  // the glass: the back wall through it, the body, the rim
  const body = (p: Ctx | Path2D) => {
    p.moveTo(x - jw / 2, y - jh + 8);
    p.quadraticCurveTo(x - jw / 2 - 2, y - 2, x - jw / 2 + 6, y);
    p.lineTo(x + jw / 2 - 6, y);
    p.quadraticCurveTo(x + jw / 2 + 2, y - 2, x + jw / 2, y - jh + 8);
    p.closePath();
  };
  ctx.fillStyle = rgba('#d8ecf0', 0.22);
  ctx.beginPath();
  body(ctx);
  ctx.fill();
  // the lone button on the bottom
  ctx.fillStyle = '#6a4a2a';
  ctx.beginPath();
  ctx.ellipse(x + 6, y - 3, 4, 1.6, 0, 0, TAU);
  ctx.fill();
  // the label
  ctx.fillStyle = '#f4ecd8';
  ctx.fillRect(x - jw / 2 + 4, y - jh * 0.6, jw - 8, 15);
  ctx.strokeStyle = rgba('#5a4a30', 0.6);
  ctx.lineWidth = 0.8;
  ctx.strokeRect(x - jw / 2 + 4, y - jh * 0.6, jw - 8, 15);
  ctx.fillStyle = '#3a2412';
  ctx.font = 'bold 10px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TIPS', x, y - jh * 0.6 + 8);
  // the glass's highlights and its outline
  ctx.strokeStyle = rgba('#ffffff', 0.75);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - jw / 2 + 5, y - jh + 14);
  ctx.quadraticCurveTo(x - jw / 2 + 3, y - 14, x - jw / 2 + 8, y - 4);
  ctx.stroke();
  ctx.strokeStyle = rgba(INK, 0.8);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  body(ctx);
  ctx.stroke();
  // the rim
  ctx.strokeStyle = rgba('#e8f4f8', 0.9);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(x, y - jh + 8, jw / 2, 4, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba(INK, 0.7);
  ctx.lineWidth = 0.8;
  ctx.stroke();
  // the cork lid leaning on the crate
  solid(ctx, (p) => p.ellipse(x + 34, y - 6, 4, 9, 0.25, 0, TAU), { x: x + 30, y: y - 15, w: 8, h: 18 }, 'wood', '#c8a070', { line: 1, ink: INK });
}

function world(ctx: Ctx, r: R): void {
  sky(ctx);
  pines(ctx, r);
  tower(ctx, 26, 4);
  tower(ctx, 536, 10);
  stands(ctx);
  wall(ctx);
  floor(ctx, r);
  // the stack of spare logs on the right
  lyingLog(ctx, 452, 236, 90, 15);
  lyingLog(ctx, 470, 212, 80, 14);
  lyingLog(ctx, 440, 262, 110, 17);
  block(ctx);
  jar(ctx);
}

// ——— the pieces ———

const SUN: FootLight = {
  key: { from: [-0.75, -0.6], lit: '#fff2d8', shade: '#8a6a5a' },
  wash: '#fff6e8',
  bounce: { col: '#e8b880', a: 0.3 },
  rims: [{ from: [-0.8, -0.5], col: '#ffe0a8', a: 0.9, w: 2.5 }],
};

interface Parts {
  rest: LitFoot[];
  cheer: LitFoot[];
  col: HTMLCanvasElement[];
  log: HTMLCanvasElement;
  half: [HTMLCanvasElement, HTMLCanvasElement];
  axe: HTMLCanvasElement;
}

const LOG_PAD = 6;
/** The log standing: its bark body in the sun from the left, deep fissures, a knot, its ringed top. Painted about its
 *  base's centre. */
function logSprite(): HTMLCanvasElement {
  const cw = LOG.rx * 2 + LOG_PAD * 2;
  const ch = LOG.h + LOG.ry * 2 + LOG_PAD * 2;
  const [c, x] = makeCanvas(cw, ch);
  x.translate(cw / 2, LOG_PAD + LOG.ry);
  logBody(x, -LOG.rx, LOG.rx);
  endGrain(x, 0, 0, LOG.rx, LOG.ry);
  return c;
}

/** The log's bark body between x0 and x1 (about its axis), from its top (0) to its foot. */
function logBody(x: Ctx, x0: number, x1: number): void {
  const { rx, ry, h } = LOG;
  const body = (p: Ctx | Path2D) => {
    p.moveTo(x0, 0);
    p.lineTo(x0, h);
    // the foot's curve, only where it spans
    const a0 = Math.acos(Math.max(-1, Math.min(1, x0 / rx)));
    const a1 = Math.acos(Math.max(-1, Math.min(1, x1 / rx)));
    p.ellipse(0, h, rx, ry, 0, a0, a1, true);
    p.lineTo(x1, 0);
    p.closePath();
  };
  solid(x, (p) => body(p), { x: -rx, y: 0, w: rx * 2, h: h + ry }, 'wood', '#6a4424', { line: 1.4, ink: INK });
  const bp = new Path2D();
  body(bp);
  x.save();
  x.clip(bp);
  texture(x, 'wood', bp, { x: -rx, y: 0, w: rx * 2, h: h + ry }, { scale: 22, rot: Math.PI / 2, alpha: 0.75 });
  // the bark's fissures, closer together towards the edges (the round)
  x.strokeStyle = rgba('#1e1006', 0.55);
  for (let q = 0; q < 13; q++) {
    const u = (q + 0.5) / 13;
    const bx = -rx * Math.cos(u * Math.PI);
    x.lineWidth = 1 + hash(q) * 1.4;
    x.beginPath();
    x.moveTo(bx, 2);
    for (let yy = 0; yy <= h + 8; yy += 12) x.lineTo(bx + Math.sin(yy * 0.15 + q) * 1.6, yy + (1 - Math.sin(u * Math.PI)) * 0);
    x.stroke();
  }
  // the round: sun on the left, shade on the right
  const g = x.createLinearGradient(-rx, 0, rx, 0);
  g.addColorStop(0, rgba('#ffd8a0', 0.1));
  g.addColorStop(0.22, rgba('#ffd8a0', 0.35));
  g.addColorStop(0.55, rgba('#000000', 0));
  g.addColorStop(1, rgba('#140804', 0.55));
  x.fillStyle = g;
  x.fillRect(-rx, 0, rx * 2, h + ry);
  // a knot
  x.fillStyle = '#3a220e';
  x.beginPath();
  x.ellipse(-rx * 0.35, h * 0.55, 6, 9, 0, 0, TAU);
  x.fill();
  x.strokeStyle = rgba('#8a5a30', 0.6);
  x.lineWidth = 1.2;
  x.beginPath();
  x.ellipse(-rx * 0.35, h * 0.55, 8, 12, 0, 0, TAU);
  x.stroke();
  x.restore();
}

/** A half of the split log: its bark side, and its split face of pale fresh wood. Painted about the log's axis. */
function halfSprite(side: -1 | 1): HTMLCanvasElement {
  const cw = LOG.rx * 2 + LOG_PAD * 2;
  const ch = LOG.h + LOG.ry * 2 + LOG_PAD * 2;
  const [c, x] = makeCanvas(cw, ch);
  x.translate(cw / 2, LOG_PAD + LOG.ry);
  const x0 = side < 0 ? -LOG.rx : 0;
  const x1 = side < 0 ? 0 : LOG.rx;
  logBody(x, x0, x1);
  // the split face, seen a little as the half turns: a pale strip of torn wood with splinters along its edge
  const fx = side < 0 ? -10 : 0;
  const g = x.createLinearGradient(fx, 0, fx + 10, 0);
  g.addColorStop(0, '#f8e0b0');
  g.addColorStop(1, '#d8b080');
  x.fillStyle = g;
  x.fillRect(fx, -LOG.ry * 0.3, 10, LOG.h + LOG.ry * 0.6);
  x.strokeStyle = rgba('#a87a48', 0.7);
  x.lineWidth = 0.8;
  for (let yy = 6; yy < LOG.h; yy += 9) {
    x.beginPath();
    x.moveTo(fx, yy);
    x.lineTo(fx + 10, yy + 3);
    x.stroke();
  }
  x.strokeStyle = INK;
  x.lineWidth = 1.2;
  x.strokeRect(fx, -LOG.ry * 0.3, 10, LOG.h + LOG.ry * 0.6);
  // its half of the ringed top
  x.save();
  x.beginPath();
  x.rect(side < 0 ? -LOG.rx - 4 : 0, -LOG.ry - 4, LOG.rx + 4, LOG.ry * 2 + 8);
  x.clip();
  endGrain(x, 0, 0, LOG.rx, LOG.ry);
  x.restore();
  return c;
}

/** The peel axe: a pizza peel's long ash handle, flour-dusted, its end worn dark, through the eye of a broad forged
 *  head: blackened steel cheeks with a pizza stamped in them, a bearded bit ground to a bright bevelled edge. Painted
 *  in its own frame: the eye at the origin, the handle up (-y), the head out to +x, its edge at REACH. */
const AXE = { x0: -24, x1: 84, y0: -290, y1: 52 };
function axeSprite(): HTMLCanvasElement {
  const [c, x] = makeCanvas(AXE.x1 - AXE.x0, AXE.y1 - AXE.y0);
  x.translate(-AXE.x0, -AXE.y0);
  // the handle
  const hw = 8;
  solid(x, (p) => p.roundRect(-hw, AXE.y0 + 4, hw * 2, -AXE.y0 + 18, 4), { x: -hw, y: AXE.y0, w: hw * 2, h: -AXE.y0 + 22 }, 'wood', '#d8b47e', { line: 1.4, ink: INK });
  texture(x, 'wood', new Path2D(`M${-hw} ${AXE.y0}h${hw * 2}v${-AXE.y0 + 22}h${-hw * 2}z`), { x: -hw, y: AXE.y0, w: hw * 2, h: -AXE.y0 + 22 }, { scale: 30, rot: Math.PI / 2, alpha: 0.5 });
  const hg = x.createLinearGradient(-hw, 0, hw, 0);
  hg.addColorStop(0, rgba('#fff0d0', 0.45));
  hg.addColorStop(0.45, rgba('#fff0d0', 0));
  hg.addColorStop(1, rgba('#3a2010', 0.4));
  x.fillStyle = hg;
  x.fillRect(-hw, AXE.y0 + 4, hw * 2, -AXE.y0 + 14);
  // flour on it
  for (let q = 0; q < 14; q++) {
    x.fillStyle = rgba('#ffffff', 0.35);
    x.beginPath();
    x.arc((hash(q) - 0.5) * 10, -40 - hash(q + 1) * 200, 1 + hash(q + 2) * 1.5, 0, TAU);
    x.fill();
  }
  // the head
  const head = (p: Ctx | Path2D) => {
    p.moveTo(-14, -17);
    p.lineTo(30, -15);
    p.quadraticCurveTo(48, -20, REACH, -30);
    p.quadraticCurveTo(REACH + 12, 6, REACH, 46);
    p.quadraticCurveTo(44, 30, 32, 17);
    p.lineTo(-14, 17);
    p.closePath();
  };
  solid(x, (p) => head(p), { x: -14, y: -30, w: REACH + 26, h: 76 }, 'iron', '#646a74', { line: 2, ink: INK });
  // the ground edge: a bright bevel along the bit
  x.save();
  const hp = new Path2D();
  head(hp);
  x.clip(hp);
  const eg = x.createLinearGradient(38, 0, REACH + 8, 0);
  eg.addColorStop(0, rgba('#d8e0e8', 0));
  eg.addColorStop(0.35, rgba('#c8d0d8', 0.9));
  eg.addColorStop(0.8, '#f4f8fc');
  eg.addColorStop(1, '#ffffff');
  x.fillStyle = eg;
  x.fillRect(36, -34, REACH, 84);
  // the grind line
  x.strokeStyle = rgba('#6a7078', 0.8);
  x.lineWidth = 1.2;
  x.beginPath();
  x.moveTo(44, -22);
  x.quadraticCurveTo(54, 6, 42, 34);
  x.stroke();
  // the forge's sheen on the cheek
  const cg = x.createLinearGradient(0, -17, 0, 17);
  cg.addColorStop(0, rgba('#a8b0b8', 0.45));
  cg.addColorStop(0.5, rgba('#a8b0b8', 0));
  x.fillStyle = cg;
  x.fillRect(-14, -17, 50, 34);
  x.restore();
  // the sun's rim along its top
  x.strokeStyle = rgba('#fff4dc', 0.85);
  x.lineWidth = 1.6;
  x.beginPath();
  x.moveTo(-12, -15.5);
  x.lineTo(30, -13.5);
  x.quadraticCurveTo(48, -18.5, REACH - 1, -28);
  x.stroke();
  // a pizza stamped in the cheek
  x.strokeStyle = rgba('#f0f2f4', 0.95);
  x.lineWidth = 1.8;
  x.beginPath();
  x.arc(14, 0, 9, 0, TAU);
  x.stroke();
  x.fillStyle = rgba('#d84a30', 0.95);
  for (const [dx, dy] of [
    [-3, -3],
    [3, -2],
    [0, 4],
    [5, 3],
  ]) {
    x.beginPath();
    x.arc(14 + dx, dy, 2, 0, TAU);
    x.fill();
  }
  // the wedge in the eye
  x.fillStyle = '#8a6a40';
  x.fillRect(-4, -17, 8, 4);
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const rest: LitFoot[] = [];
  const cheer: LitFoot[] = [];
  const col: HTMLCanvasElement[] = [];
  for (const [i, f] of FANS.entries()) {
    const a = legTop(yield* litFootSteps(f.id, pose({ curl: 0.05, wiggle: [0.1, 0, 0.12, -0.05, 0.1 + i * 0.05] }), f.w, { leg: 34, light: SUN }));
    yield;
    const b = legTop(yield* litFootSteps(f.id, pose({ curl: -0.5, wiggle: [-0.85, 0.7, -0.7, 0.8, -0.75] }), f.w, { leg: 34, light: SUN }));
    yield;
    rest.push(a);
    cheer.push(b);
    col.push(legColumn(a, { col: '#3a2010', a: 0.15 }, 60));
  }
  const log = logSprite();
  yield;
  const half: [HTMLCanvasElement, HTMLCanvasElement] = [halfSprite(-1), halfSprite(1)];
  yield;
  const axe = axeSprite();
  yield;
  return (partsC.v = { rest, cheer, col, log, half, axe });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— the beats ———

/** The axe: its swing about the hands (phi, 0 as it bites), how far it has dropped through the log into the block
 *  (dy). Raised high over the log and rising a touch; down in one blow; through the log into the block; quivering
 *  there; wrenched up and out; back down into view. */
const RAISE = 0.3;
function axeAt(t: number): { phi: number; dy: number; on: boolean; buried: boolean } {
  const k = t - HIT;
  if (t < SWING) {
    const e = sat((t + LOOP - LOWER) / (LOOP - LOWER + SWING));
    return { phi: RAISE + e * 0.06, dy: 0, on: true, buried: false };
  }
  if (t < HIT) {
    const u = (t - SWING) / (HIT - SWING);
    return { phi: (RAISE + 0.06) * (1 - u * u), dy: 0, on: true, buried: false };
  }
  if (k < 0.07) return { phi: 0, dy: (k / 0.07) * (BLOCK.top - LOG_TOP), on: true, buried: true };
  if (k < 1.6) {
    const kk = k - 0.07;
    return { phi: Math.exp(-kk * 5) * Math.sin(kk * 38) * 0.035, dy: BLOCK.top - LOG_TOP, on: true, buried: true };
  }
  if (k < 2.1) {
    // wrenched out and up, away
    const u = (k - 1.6) / 0.5;
    return { phi: u * u * 0.9, dy: (BLOCK.top - LOG_TOP) * (1 - u) - u * u * 160, on: true, buried: u < 0.08 };
  }
  if (t < LOWER) return { phi: 0, dy: 0, on: false, buried: false };
  // back down into view, raised over the new log
  const e = sat((t - LOWER) / (LOOP - LOWER + SWING));
  const d = 1 - sat((t - LOWER) / 0.6);
  return { phi: RAISE + e * 0.06 + d * d * 0.9, dy: 0, on: true, buried: false };
}

/** The log: standing on the block; split at the hit and its halves flung away; the new one dropping on at DROP. */
function logState(t: number): { whole: boolean; y: number; sy: number; k: number } {
  const k = t - HIT;
  if (t >= HIT && t < DROP - 0.35) return { whole: false, y: 0, sy: 1, k };
  if (t >= DROP - 0.35 && t < DROP) {
    const u = (t - DROP + 0.35) / 0.35;
    return { whole: true, y: -(1 - u * u) * 300, sy: 1 + (1 - u) * 0.06, k: -1 };
  }
  // landed: a squash and a little bounce
  const kd = t >= DROP ? t - DROP : t + LOOP - DROP;
  const sq = kd < 0.35 ? Math.sin((kd / 0.35) * Math.PI) * Math.exp(-kd * 4) : 0;
  const hop = kd > 0.12 && kd < 0.36 ? Math.sin(((kd - 0.12) / 0.24) * Math.PI) * 8 : 0;
  return { whole: true, y: -hop, sy: 1 - sq * 0.12, k: -1 };
}

// ——— live ———

function banners(ctx: Ctx, t: number): void {
  for (const [i, x] of BANNERS.entries()) {
    const top = WALL.top - 2;
    const bw = 30;
    const bh = 40;
    const sway = (u: number) => Math.sin(t * w(TAU * 0.5) + i * 1.3 - u * 2) * 2.5 * u;
    ctx.beginPath();
    ctx.moveTo(x - bw / 2, top);
    ctx.lineTo(x + bw / 2, top);
    ctx.lineTo(x + bw / 2 + sway(0.85), top + bh * 0.85);
    ctx.lineTo(x + sway(1), top + bh);
    ctx.lineTo(x - bw / 2 + sway(0.85), top + bh * 0.85);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? '#f0e4c8' : '#b8281c';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.stroke();
    // a crossed-axes badge
    const cx = x + sway(0.5);
    const cy = top + bh * 0.42;
    ctx.strokeStyle = i % 2 ? '#b8281c' : '#f0e4c8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy + 8);
    ctx.lineTo(cx + 8, cy - 8);
    ctx.moveTo(cx + 8, cy + 8);
    ctx.lineTo(cx - 8, cy - 8);
    ctx.stroke();
    ctx.fillStyle = i % 2 ? '#b8281c' : '#f0e4c8';
    ctx.fillRect(cx + 4, cy - 11, 6, 5);
    ctx.fillRect(cx - 10, cy - 11, 6, 5);
    // the rod
    ctx.fillStyle = '#4a3a2a';
    ctx.fillRect(x - bw / 2 - 3, top - 2, bw + 6, 3);
  }
}

/** A fan in the stands: bouncing gently; at the blow leaping and cheering, toes splayed. */
function fan(ctx: Ctx, P: Parts, i: number, t: number): void {
  const f = FANS[i];
  const k = t - HIT - 0.08 - i * 0.07;
  let lift = Math.abs(Math.sin(t * w(TAU * 0.5) + i * 2)) * 10;
  let tilt = Math.sin(t * w(TAU * 0.5) + i) * 0.03;
  let cheer = false;
  let sx = 1;
  let sy = 1;
  if (k > 0 && k < 2.1) {
    const n = 3;
    const u = (k / 2.1) * n;
    const ph = u % 1;
    lift = Math.sin(ph * Math.PI) * (210 - u * 30);
    tilt = Math.sin(u * Math.PI) * 0.1 * (i === 1 ? -1 : 1);
    cheer = ph > 0.1 && ph < 0.9;
    const land = ph < 0.1 ? 1 - ph / 0.1 : ph > 0.9 ? (ph - 0.9) / 0.1 : 0;
    sx = 1 + land * 0.1;
    sy = 1 - land * 0.12;
  }
  const s = { tilt, sx, sy, lift };
  const lf = cheer ? P.cheer[i] : P.rest[i];
  const up = lift * (f.w / 220);
  ctx.fillStyle = rgba('#2a1406', 0.4 / (1 + up / 12));
  ctx.beginPath();
  ctx.ellipse(f.x + 4, f.y + 1, f.w * 0.5, 4, 0, 0, TAU);
  ctx.fill();
  drawLegColumn(ctx, lf, P.col[i], s, f.x, f.y, f.w, 200);
  drawLitFoot(ctx, lf, s, f.x, f.y, f.w);
}

/** The log and the axe together: the whole log (with the axe's cut in its top while it's in), or its two halves
 *  flung away tumbling; the axe over it or bitten into it, its bit hidden inside the wood. */
function chop(ctx: Ctx, P: Parts, t: number): void {
  const L = logState(t);
  const pa = axeAt(t);
  const cw = P.log.width;
  const ch = P.log.height;
  const ox = cw / 2;
  const oy = LOG_PAD + LOG.ry;
  if (L.whole) {
    // its contact shadow on the block (thinner as it falls)
    const fall = Math.min(1, -L.y / 200);
    ctx.fillStyle = rgba('#2a1406', 0.45 * (1 - fall));
    ctx.beginPath();
    ctx.ellipse(BLOCK.x + 8, BLOCK.top + 2, LOG.rx * (1.1 - fall * 0.3), LOG.ry * 0.9, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(BLOCK.x, BLOCK.top + L.y);
    ctx.scale(2 - L.sy, L.sy);
    ctx.drawImage(P.log, -ox, -LOG.h - oy, cw, ch);
    ctx.restore();
  } else {
    // the halves: tipped outward about their feet, then flung away tumbling out of the picture
    for (const [j, sd] of [-1, 1].entries()) {
      const k = L.k;
      const open = Math.min(1, k / 0.06);
      const fly = Math.max(0, k - 0.04);
      const hx = BLOCK.x + sd * (open * 6 + fly * 380 + fly * fly * 60);
      const hy = BLOCK.top - fly * 260 + fly * fly * 620;
      if (hy - LOG.h > H + 20 || Math.abs(hx - BLOCK.x) > 420) continue;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(sd * (open * 0.12 + fly * 7));
      ctx.drawImage(P.half[j], -ox, -LOG.h - oy, cw, ch);
      ctx.restore();
    }
  }
  if (!pa.on) return;
  // the swing's smear: fading ghosts of the axe a beat behind
  if (t > SWING && t < HIT + 0.04) {
    for (const [lag, a] of [
      [0.035, 0.35],
      [0.07, 0.18],
    ] as const) {
      const g = axeAt(Math.max(SWING - 0.01, Math.min(HIT - 0.001, t - lag)));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(PIVOT.x, PIVOT.y);
      ctx.rotate(g.phi);
      ctx.translate(EYE.x - PIVOT.x, EYE.y - PIVOT.y);
      ctx.rotate(LEAN);
      ctx.drawImage(P.axe, AXE.x0, AXE.y0);
      ctx.restore();
    }
  }
  // the axe: clipped above the wood it's bitten into
  ctx.save();
  const inLog = L.whole || L.k < 0.1;
  const topY = inLog ? LOG_TOP : BLOCK.top;
  if (pa.buried) {
    const cut = new Path2D();
    cut.rect(0, 0, W, H);
    // inside the block (and the log, while it's just split): the part below the top's front edge is hidden
    const hw2 = inLog ? LOG.rx : BLOCK.rx;
    cut.rect(BLOCK.x - hw2, topY + 2, hw2 * 2, H);
    ctx.clip(cut, 'evenodd');
  }
  ctx.translate(PIVOT.x, PIVOT.y + pa.dy);
  ctx.rotate(pa.phi);
  ctx.translate(EYE.x - PIVOT.x, EYE.y - PIVOT.y);
  ctx.rotate(LEAN);
  ctx.drawImage(P.axe, AXE.x0, AXE.y0);
  ctx.restore();
  // where it's in: a dark split in the wood's top round the bit
  if (pa.buried) {
    ctx.fillStyle = rgba('#1a0c04', 0.75);
    ctx.beginPath();
    ctx.ellipse(BLOCK.x + 2, topY + 3, 30, 3.2, 0.05, 0, TAU);
    ctx.fill();
  }
  // a glint running along the edge while it's raised
  if (t < SWING && t > 0.2) {
    const u = (t - 0.2) / (SWING - 0.2);
    const ex = PIVOT.x + (EYE.x - PIVOT.x) * Math.cos(pa.phi) - (EYE.y - PIVOT.y) * Math.sin(pa.phi);
    const ey = PIVOT.y + (EYE.x - PIVOT.x) * Math.sin(pa.phi) + (EYE.y - PIVOT.y) * Math.cos(pa.phi);
    const a = LEAN + pa.phi;
    // along the edge from its toe to its heel
    const ly = -30 + u * 76;
    const gx = ex + Math.cos(a) * REACH - Math.sin(a) * ly;
    const gy = ey + Math.sin(a) * REACH + Math.cos(a) * ly;
    glowFast(ctx, gx, gy, 12, '#ffffff', Math.sin(u * Math.PI));
  }
}

/** The blow: a crack of light along the split, a ring of sawdust bursting off the block, chips flung up and tumbling
 *  down to the floor; the thud of the new log (a puff of sawdust). */
function burst(ctx: Ctx, t: number): void {
  const k = t - HIT;
  const { x } = BLOCK;
  if (k >= 0 && k < 0.16) {
    const f = 1 - k / 0.16;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, x, LOG_TOP + LOG.h * 0.4, 50 * f + 14, '#fff0c8', 0.55 * f);
    ctx.fillStyle = rgba('#ffffff', f);
    ctx.fillRect(x - 2, LOG_TOP - 6, 4, LOG.h + 8);
    // the impact lines
    ctx.strokeStyle = rgba('#fff8e0', f);
    ctx.lineWidth = 2.4;
    for (let q = 0; q < 10; q++) {
      const an = Math.PI + (q / 9) * Math.PI;
      const r0 = 40 + (1 - f) * 30;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(an) * r0, LOG_TOP + 10 + Math.sin(an) * r0 * 0.7);
      ctx.lineTo(x + Math.cos(an) * (r0 + 26), LOG_TOP + 10 + Math.sin(an) * (r0 + 26) * 0.7);
      ctx.stroke();
    }
    ctx.restore();
  }
  // chips flung up and out, tumbling, landing and lying a moment on the floor
  if (k >= 0 && k < 2.2) {
    for (let q = 0; q < 22; q++) {
      const an = -Math.PI * 0.95 + hash(q + 10) * Math.PI * 0.9;
      const sp = 140 + hash(q + 11) * 260;
      const vx = Math.cos(an) * sp;
      const vy = Math.sin(an) * sp;
      const G = 620;
      const gy = 232 + hash(q + 12) * 64;
      const y0 = LOG_TOP + 20 + hash(q + 13) * 50;
      // when it reaches its floor line
      const tl = (-vy + Math.sqrt(vy * vy + 4 * (G / 2) * (gy - y0))) / G;
      const kk = Math.min(k, tl);
      const cx = x + vx * kk;
      const cy = y0 + vy * kk + (G / 2) * kk * kk;
      const a = k > tl ? sat(1 - (k - tl) / 0.8) : 1;
      if (a <= 0 || cx < -10 || cx > W + 10) continue;
      const sz = 3 + hash(q + 14) * 4;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(cx, cy);
      ctx.rotate(kk * (8 + q));
      ctx.fillStyle = q % 3 ? '#f0d4a0' : '#7a4a24';
      ctx.fillRect(-sz, -sz * 0.35, sz * 2, sz * 0.7);
      ctx.strokeStyle = rgba(INK, 0.6);
      ctx.lineWidth = 0.6;
      ctx.strokeRect(-sz, -sz * 0.35, sz * 2, sz * 0.7);
      ctx.restore();
    }
  }
  // sawdust: a low ring off the block at the blow, a puff at the new log's thud
  for (const [t0, y0, big] of [
    [HIT + 0.05, BLOCK.top, 1],
    [DROP, BLOCK.top, 0.6],
  ] as const) {
    const kk = t - t0;
    if (kk < 0 || kk > 1.2) continue;
    const u = kk / 1.2;
    for (let q = 0; q < 8; q++) {
      const sd = q % 2 ? 1 : -1;
      const dx = sd * (BLOCK.rx * 0.6 + (q >> 1) * 14) * (0.5 + u * 0.9);
      const r = (10 + u * 18) * big;
      ctx.fillStyle = rgba('#f4e0b8', 0.35 * (1 - u) * big);
      ctx.beginPath();
      ctx.ellipse(x + dx, y0 - 4 - u * 16 - (q % 3) * 4, r, r * 0.6, 0, 0, TAU);
      ctx.fill();
    }
  }
}

/** The moth in the empty tip jar: out of it, a wander round the jar, and back in. */
function moth(ctx: Ctx, t: number): void {
  const t0 = 3.75;
  const k = t - t0;
  if (k < 0 || k > 1.9) return;
  const u = k / 1.9;
  const top = JAR.y - JAR.h + 8;
  const x = JAR.x + Math.sin(u * TAU) * 22 + Math.sin(u * TAU * 3) * 4;
  const y = top - Math.sin(u * Math.PI) * 42 + Math.cos(u * TAU * 2.5) * 4;
  const flap = Math.sin(k * 60);
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#efe4c8';
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(sd * 6, -1, 7, 4.6 * (0.4 + 0.6 * Math.abs(flap)), sd * 0.4, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#6a5a40';
  ctx.beginPath();
  ctx.ellipse(0, 0, 2, 4.5, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  for (let i = 0; i < FANS.length; i++) fan(ctx, P, i, t);
  banners(ctx, t);
  chop(ctx, P, t);
  burst(ctx, t);
  moth(ctx, t);
}

export const BUTCHER_CARD: CardSceneSpec = {
  id: 'butcher',
  frame: 'window',
  motion: 'moving',
  focus: { x: 290, y: 170, r: 110 },
  budget: 2.25 * 1048576,
  textures: ['wood'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff0d8', 0.05, { warm: '#ffc880', cool: '#5a7ab0', a: 0.1 }),
  shade: cardVignette({ frame: 'window' }, 0.35, '#140a04', 0.5),
};

registerCardScene(BUTCHER_CARD, (k) => {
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
