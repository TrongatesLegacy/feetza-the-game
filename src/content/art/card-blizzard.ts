// Blizzard's card (Epic: a window, always moving): the snow globe (the Epic gate, BZ1). Inside a snow globe on a
// mantelpiece: a toy village of little painted houses with warm lit windows, a church, fir trees and lamp posts on a
// mound of snow under a painted winter sky, and four feet (Pedicure Patty, Barefoot Bob, Clumsy Clara, Toe-Sock Tina)
// hopping about among the houses like giants. The glass curves round the scene, the fire's glow on the room outside it
// and on the globe's painted wooden base. Then the blizzard whirls up, a whiteout of snow spinning round the globe, and
// the feet freeze where they are, hanging mid-hop, caked white like figurines, frost blooming on them; the snow settles
// slowly round them, then they thaw, shiver, drop and hop on.
//
// Far to near: the room outside the glass, the globe's backdrop and the village, the base; live: the feet (hopping,
// frozen, thawing), the snow (falling, the whirl, settling), the sparkles, the windows' glow, the fire's flicker.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowAt, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { bump, texture } from '../../art/scene/texture';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('blizzard');

const W = 560;
const H = 300;
const LOOP = 8;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const INK = '#141a2a';

/** The globe: its glass circle (most of it beyond the frame) and where it meets its base. */
const GL = { x: 280, y: 140, r: 280 };
const BASE_Y = 282;
const halfAt = (y: number) => Math.sqrt(Math.max(0, GL.r * GL.r - (y - GL.y) ** 2));
/** The snow mound's top line inside the globe. */
const snowY = (x: number) => 210 + ((x - 280) / 240) ** 2 * 24;

/** The four feet: id, where each stands, its hop's phase. */
const FEET = [
  { id: 'patty', x: 128, ph: 0.45 },
  { id: 'bob', x: 232, ph: 0.6 },
  { id: 'clara', x: 340, ph: 0.35 },
  { id: 'tina', x: 444, ph: 0.85 },
] as const;
const FOOT_W = 66;
/** The blizzard: it whirls up, they freeze, it settles, they thaw. */
const T = { whirl0: 1.9, freeze0: 2.45, freeze1: 2.75, thaw0: 5.7, thaw1: 6.25, whirl1: 3.5 };
const STILL_T = 5.0;

// ——— the still world ———

/** The room outside the glass: a dark panelled wall above the mantel, the fire's glow coming up from below, a candle at
 *  the left and a carriage clock at the right, all soft (out of focus behind the globe's glass edge). */
function room(ctx: Ctx, r: R): void {
  surface(ctx, r, { x: 0, y: 0, w: W, h: H }, '#3a2420', { vary: 0.6, warm: '#8a4a2a', cool: '#1a1420', mottle: 0.4, seed: 4 });
  const g = ctx.createLinearGradient(0, H, 0, 0);
  g.addColorStop(0, rgba('#ff8a3a', 0.55));
  g.addColorStop(0.5, rgba('#ff8a3a', 0.12));
  g.addColorStop(1, rgba('#ff8a3a', 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // the mantel shelf under the globe: a thick moulded board
  solid(ctx, (c) => c.rect(0, 278, W, 22), { x: 0, y: 278, w: W, h: 22 }, 'wood', '#6a3a22', { line: CARD_LINE * 0.6, ink: INK });
  texture(ctx, 'wood', (c) => c.rect(0, 278, W, 22), { x: 0, y: 278, w: W, h: 22 }, { scale: 60, alpha: 0.5, map: 'c' });
  ctx.fillStyle = rgba('#ffb070', 0.35);
  ctx.fillRect(0, 278, W, 2);
  // a candle at the left in a brass stick, a clock at the right (soft: out of focus)
  ctx.save();
  ctx.filter = 'blur(1.5px)';
  ctx.fillStyle = '#f0e0c0';
  ctx.fillRect(18, 190, 12, 88);
  ctx.fillStyle = '#c8a040';
  ctx.fillRect(10, 270, 28, 8);
  ctx.fillStyle = '#ffd070';
  ctx.beginPath();
  ctx.ellipse(24, 180, 4, 9, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#8a5a2a';
  ctx.fillRect(518, 210, 42, 68);
  ctx.fillStyle = '#f4ecd8';
  ctx.beginPath();
  ctx.arc(539, 236, 14, 0, TAU);
  ctx.fill();
  ctx.restore();
  glowAt(ctx, 24, 182, 60, '#ffc060', 0.45);
}

/** The globe's inside: its painted backdrop (a winter dusk over blue hills), the snow mound, the village. */
function inside(ctx: Ctx, r: R): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(GL.x, GL.y, GL.r - 3, 0, TAU);
  ctx.clip();
  const g = ctx.createLinearGradient(0, -20, 0, 230);
  g.addColorStop(0, '#2a3a7a');
  g.addColorStop(0.55, '#6a8ac8');
  g.addColorStop(1, '#d8e4f4');
  ctx.fillStyle = g;
  ctx.fillRect(0, -140, W, 400);
  // stars and a crescent moon painted on the backdrop
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = rgba('#ffffff', 0.5 + r() * 0.5);
    ctx.fillRect(40 + r() * 480, r() * 90, 1.3, 1.3);
  }
  ctx.fillStyle = '#fff4d0';
  ctx.beginPath();
  ctx.arc(420, 54, 14, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#4a5a9a';
  ctx.beginPath();
  ctx.arc(426, 50, 12, 0, TAU);
  ctx.fill();
  // painted hills, snowy, two ranges
  for (const [y0, col, amp] of [[176, '#8aa0d0', 18], [196, '#b0c4e8', 14]] as const) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, 260);
    for (let x = 0; x <= W; x += 10) ctx.lineTo(x, y0 - Math.abs(Math.sin(x * 0.012 + amp)) * amp - Math.sin(x * 0.031) * 6);
    ctx.lineTo(W, 260);
    ctx.closePath();
    ctx.fill();
  }
  // the snow mound
  const mound = (c: Ctx) => {
    c.moveTo(0, 300);
    for (let x = 0; x <= W; x += 8) c.lineTo(x, snowY(x));
    c.lineTo(W, 300);
    c.closePath();
  };
  ctx.beginPath();
  mound(ctx);
  const sg = ctx.createLinearGradient(0, 220, 0, 270);
  sg.addColorStop(0, '#f8fbff');
  sg.addColorStop(1, '#b8c8e8');
  ctx.fillStyle = sg;
  ctx.fill();
  bump(ctx, 'stone', mound, { x: 0, y: 220, w: W, h: 80 }, { scale: 30, alpha: 0.25 });
  // drifts: soft blue shadows on their lee sides, the sparkle of crystals
  for (let i = 0; i < 26; i++) {
    const x = r() * W;
    const y = snowY(x) + 6 + r() * 26;
    ctx.fillStyle = rgba('#8aa0d0', 0.25);
    ctx.beginPath();
    ctx.ellipse(x, y, 14 + r() * 20, 2.5, 0, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 70; i++) {
    const x = r() * W;
    ctx.fillStyle = rgba('#ffffff', 0.9);
    ctx.fillRect(x, snowY(x) + 2 + r() * 30, 1, 1);
  }
  village(ctx, r);
  ctx.restore();
}

/** A toy house: painted wood, a snow-laden pitched roof, warm lit windows, a chimney; `s` its size. */
function house(ctx: Ctx, x: number, y: number, s: number, wall: string, roof: string): void {
  const hw = 22 * s;
  const hh = 18 * s;
  groundShadow(ctx, x + 3, y + 1, hw * 0.7, 3 * s, 0.35, '#5a6a9a');
  solid(ctx, (c) => c.rect(x - hw / 2, y - hh, hw, hh), { x: x - hw / 2, y: y - hh, w: hw, h: hh }, 'plastic', wall, { line: CARD_LINE * 0.5 * s, ink: INK });
  // windows and a door
  for (const wx of [-0.28, 0.28]) {
    ctx.fillStyle = '#ffd86a';
    ctx.fillRect(x + wx * hw - 2.4 * s, y - hh * 0.72, 4.8 * s, 4.4 * s);
    glowAt(ctx, x + wx * hw, y - hh * 0.6, 13 * s, '#ffb030', 0.6);
  }
  ctx.fillStyle = '#5a2a1a';
  ctx.fillRect(x - 2.2 * s, y - 7 * s, 4.4 * s, 7 * s);
  glowAt(ctx, x, y + 4 * s, 22 * s, '#ffb050', 0.35, 0.3);
  // the roof, its snow
  const roofP = (c: Ctx) => {
    c.moveTo(x - hw / 2 - 3 * s, y - hh);
    c.lineTo(x, y - hh - 13 * s);
    c.lineTo(x + hw / 2 + 3 * s, y - hh);
    c.closePath();
  };
  solid(ctx, roofP, { x: x - hw / 2 - 3 * s, y: y - hh - 13 * s, w: hw + 6 * s, h: 13 * s }, 'plastic', roof, { line: CARD_LINE * 0.5 * s, ink: INK });
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(x - hw / 2 - 3 * s, y - hh - 1);
  ctx.lineTo(x, y - hh - 14 * s);
  ctx.lineTo(x + hw / 2 + 3 * s, y - hh - 1);
  ctx.quadraticCurveTo(x + hw * 0.2, y - hh - 4 * s, x, y - hh - 8 * s);
  ctx.quadraticCurveTo(x - hw * 0.2, y - hh - 2 * s, x - hw / 2 - 3 * s, y - hh - 1);
  ctx.fill();
  ctx.fillStyle = '#7a4a3a';
  ctx.fillRect(x + hw * 0.18, y - hh - 12 * s, 4 * s, 7 * s);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + hw * 0.18 - 0.5, y - hh - 12.5 * s, 5 * s, 1.6 * s);
}

/** A snowy fir: tiers of dark green, snow on each tier's top. */
function fir(ctx: Ctx, x: number, y: number, h: number): void {
  groundShadow(ctx, x + 2, y + 1, h * 0.25, 2, 0.3, '#5a6a9a');
  ctx.fillStyle = '#5a3a2a';
  ctx.fillRect(x - 1.5, y - 4, 3, 4);
  for (let i = 0; i < 3; i++) {
    const ty = y - 4 - i * h * 0.26;
    const tw = h * (0.34 - i * 0.08);
    ctx.fillStyle = '#1e4a34';
    ctx.beginPath();
    ctx.moveTo(x - tw, ty);
    ctx.lineTo(x, ty - h * 0.42);
    ctx.lineTo(x + tw, ty);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f4f8ff';
    ctx.beginPath();
    ctx.moveTo(x - tw * 0.7, ty - h * 0.1);
    ctx.lineTo(x, ty - h * 0.42);
    ctx.lineTo(x + tw * 0.5, ty - h * 0.14);
    ctx.quadraticCurveTo(x, ty - h * 0.2, x - tw * 0.7, ty - h * 0.1);
    ctx.fill();
  }
}

/** The village: houses back and front, a church with its steeple, firs, lamp posts. */
function village(ctx: Ctx, r: R): void {
  // the back row, smaller
  for (const [x, s, wl, rf] of [[64, 1.1, '#d8b8a0', '#8a3a3a'], [178, 1.0, '#a8c0d8', '#3a4a7a'], [392, 1.0, '#c8a0b0', '#4a3a5a'], [500, 1.1, '#b8d0b0', '#3a5a3a']] as const) house(ctx, x, snowY(x) + 2, s, wl, rf);
  for (const [x, h] of [[20, 30], [100, 26], [276, 24], [362, 30], [470, 26], [540, 30]] as const) fir(ctx, x, snowY(x) - 2, h);
  // the church, middle back
  const cx = 284;
  const cy = snowY(cx) + 4;
  house(ctx, cx - 6, cy, 1.25, '#f0e8e0', '#5a4a6a');
  solid(ctx, (c) => c.rect(cx + 10, cy - 46, 12, 46), { x: cx + 10, y: cy - 46, w: 12, h: 46 }, 'plastic', '#f0e8e0', { line: CARD_LINE * 0.5, ink: INK });
  ctx.fillStyle = '#5a4a6a';
  ctx.beginPath();
  ctx.moveTo(cx + 8, cy - 46);
  ctx.lineTo(cx + 16, cy - 66);
  ctx.lineTo(cx + 24, cy - 46);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd86a';
  ctx.beginPath();
  ctx.arc(cx + 16, cy - 36, 3, 0, TAU);
  ctx.fill();
  glowAt(ctx, cx + 16, cy - 36, 10, '#ffc040', 0.5);
  // the front row, between where the feet stand: bigger, nearer
  for (const [x, s2, wl, rf] of [[180, 1.35, '#e8c8a0', '#2a5a3a'], [392, 1.4, '#d8e0f0', '#8a2a2a']] as const) house(ctx, x, snowY(x) + 46, s2, wl, rf);
  // a snowman and a sled in the near snow, footprints wandering between them
  const sx = 286;
  const sy = 270;
  groundShadow(ctx, sx + 4, sy + 1, 16, 3, 0.35, '#5a6a9a');
  for (const [dy, rr] of [[-9, 11], [-26, 8], [-38, 6]] as const) {
    const g = ctx.createRadialGradient(sx - rr * 0.4, sy + dy - rr * 0.4, 1, sx, sy + dy, rr);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#a8b8d8');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy + dy, rr, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#ff8a2a';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 38);
  ctx.lineTo(sx + 8, sy - 37);
  ctx.lineTo(sx, sy - 36);
  ctx.fill();
  ctx.fillStyle = '#c8202a';
  ctx.fillRect(sx - 7, sy - 32, 14, 3);
  ctx.fillStyle = '#1a1a2a';
  ctx.fillRect(sx - 2.5, sy - 41, 1.6, 1.6);
  ctx.fillRect(sx + 1, sy - 41, 1.6, 1.6);
  // the sled
  ctx.save();
  ctx.translate(120, 274);
  ctx.rotate(-0.08);
  groundShadow(ctx, 2, 4, 22, 3, 0.35, '#5a6a9a');
  ctx.fillStyle = '#b8402a';
  ctx.fillRect(-18, -6, 36, 5);
  ctx.strokeStyle = '#3a3a4a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-20, 1);
  ctx.lineTo(18, 1);
  ctx.quadraticCurveTo(24, 1, 22, -6);
  ctx.stroke();
  ctx.restore();
  for (let i = 0; i < 14; i++) {
    const fx = 150 + i * 18 + Math.sin(i) * 6;
    const fy = 262 + Math.sin(i * 0.7) * 6;
    ctx.fillStyle = rgba('#8aa0d0', 0.4);
    ctx.beginPath();
    ctx.ellipse(fx, fy, 3, 1.4, 0, 0, TAU);
    ctx.fill();
  }
  // lamp posts along a lane
  for (const x of [84, 186, 390, 494]) {
    const y = snowY(x) + 22;
    ctx.strokeStyle = '#2a2a3a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 22);
    ctx.stroke();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.arc(x, y - 23, 2.4, 0, TAU);
    ctx.fill();
    glowAt(ctx, x, y - 22, 12, '#ffc860', 0.55);
  }
  void r;
}

/** The glass: its edge curving round the scene (thick, catching the fire's light), reflections across it, and the
 *  painted wooden base it sits in (a garland painted round it, the fire's glow on it). */
function glassAndBase(ctx: Ctx): void {
  // the glass edge: a band of light and a dark inner line where it turns away
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, BASE_Y + 2);
  ctx.clip();
  ctx.strokeStyle = rgba('#ffffff', 0.12);
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(GL.x, GL.y, GL.r - 10, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffd0a0', 0.55);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(GL.x, GL.y, GL.r - 2, Math.PI * 0.55, Math.PI * 0.95);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(GL.x, GL.y, GL.r - 2, Math.PI * 0.05, Math.PI * 0.45);
  ctx.stroke();
  ctx.strokeStyle = rgba(INK, 0.6);
  ctx.lineWidth = CARD_LINE;
  ctx.beginPath();
  ctx.arc(GL.x, GL.y, GL.r, 0, TAU);
  ctx.stroke();
  // the room's window reflected in the dome, a soft bar of light and its glint
  ctx.fillStyle = rgba('#ffffff', 0.08);
  ctx.beginPath();
  ctx.ellipse(110, 60, 60, 16, -0.7, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.3);
  ctx.beginPath();
  ctx.ellipse(92, 76, 18, 3.5, -0.7, 0, TAU);
  ctx.fill();
  ctx.restore();
  // the base: a turned wooden ring, red-painted with a holly garland, the fire's light along its rim
  const half = halfAt(BASE_Y);
  const top = (c: Ctx) => c.ellipse(GL.x, BASE_Y, half, 9, 0, 0, TAU);
  const body = (c: Ctx) => {
    c.moveTo(GL.x - half, BASE_Y);
    c.lineTo(GL.x - half - 14, 290);
    c.ellipse(GL.x, 290, half + 14, 8, 0, Math.PI, 0, true);
    c.lineTo(GL.x + half, BASE_Y);
    c.ellipse(GL.x, BASE_Y, half, 9, 0, 0, Math.PI);
    c.closePath();
  };
  groundShadow(ctx, GL.x, 292, half + 30, 8, 0.6, '#1a0c08');
  solid(ctx, body, { x: GL.x - half - 14, y: BASE_Y - 9, w: (half + 14) * 2, h: 40 }, 'wood', '#8a2a22', { line: CARD_LINE, ink: INK });
  texture(ctx, 'wood', body, { x: GL.x - half - 14, y: BASE_Y - 9, w: (half + 14) * 2, h: 40 }, { scale: 80, alpha: 0.35, map: 'c' });
  // the garland: holly leaves and berries round the band
  for (let i = 0; i < 40; i++) {
    const u = i / 39;
    const x = GL.x - half + u * half * 2;
    const y = 276 + Math.sin(u * Math.PI) * 4 + Math.sin(i * 1.7) * 1.5;
    ctx.fillStyle = '#1e5a34';
    ctx.beginPath();
    ctx.ellipse(x, y, 5, 2.4, i % 2 ? 0.5 : -0.5, 0, TAU);
    ctx.fill();
    if (i % 3 === 0) {
      ctx.fillStyle = '#e8202a';
      ctx.beginPath();
      ctx.arc(x + 2, y - 1, 1.8, 0, TAU);
      ctx.fill();
    }
  }
  // gilt lines and the fire's light along the lower rim
  ctx.strokeStyle = '#e8b84a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(GL.x, BASE_Y + 3, half + 2, 9, 0, 0, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(GL.x, 287, half + 13, 8, 0, 0, Math.PI);
  ctx.stroke();
  void top;
}

function world(ctx: Ctx, r: R): void {
  room(ctx, r);
  inside(ctx, r);
  glassAndBase(ctx);
}

// ——— the live parts ———

const GLOBE_LIGHT: FootLight = {
  key: { from: [-0.6, -0.8], lit: '#fff4ec', shade: '#5a6aa0' },
  wash: '#eef2ff',
  bounce: { col: '#d8e8ff', a: 0.4 },
  rims: [{ from: [0.9, 0.2], col: '#ffb070', a: 0.7, w: 3 }],
};

interface Parts {
  feet: { hop: LitFoot; snow: HTMLCanvasElement; col: HTMLCanvasElement; snowCol: HTMLCanvasElement }[];
}

/** A foot caked in snow: its own canvas covered white, thick on its top surfaces and thinner down its front, flecked,
 *  with a blue shade low down; the frost's glints. */
function snowCoat(f: LitFoot, seed: number): HTMLCanvasElement {
  const [c, x] = makeCanvas(f.canvas.width, f.canvas.height);
  x.drawImage(f.canvas, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(0, 0, 0, f.canvas.height);
  g.addColorStop(0, rgba('#ffffff', 0.94));
  g.addColorStop(0.6, rgba('#f0f6ff', 0.86));
  g.addColorStop(1, rgba('#b8cce8', 0.82));
  x.fillStyle = g;
  x.fillRect(0, 0, f.canvas.width, f.canvas.height);
  const r = rng(seed);
  for (let i = 0; i < 120; i++) {
    x.fillStyle = r() < 0.6 ? rgba('#c8d8f0', 0.6) : rgba('#ffffff', 1);
    x.beginPath();
    x.arc(r() * f.canvas.width, r() * f.canvas.height, 0.8 + r() * 2.2, 0, TAU);
    x.fill();
  }
  // the foot's own shading kept faintly through the snow (its toes still read)
  x.globalCompositeOperation = 'multiply';
  x.globalAlpha = 0.6;
  x.drawImage(f.canvas, 0, 0);
  x.globalAlpha = 1;
  x.globalCompositeOperation = 'destination-in';
  x.drawImage(f.canvas, 0, 0);
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const feet: Parts['feet'] = [];
  for (const [i, f] of FEET.entries()) {
    const hop = legTop(yield* litFootSteps(f.id, pose({ curl: -0.4, wiggle: [0.4, -0.2, 0.3, -0.25, 0.35] }), FOOT_W, { leg: 120, light: GLOBE_LIGHT, flip: i % 2 === 1 }));
    yield;
    const snow = snowCoat(hop, 30 + i);
    yield;
    feet.push({ hop, snow, col: legColumn(hop, { col: '#1a2448', a: 0.6 }), snowCol: legColumn({ ...hop, canvas: snow }, { col: '#5a6aa0', a: 0.18 }) });
  }
  return (partsC.v = { feet });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** How frozen the scene is (0 … 1) and the whirl's strength. */
const frozenAt = (t: number) => sstep(T.freeze0, T.freeze1, t) * (1 - sstep(T.thaw0, T.thaw1, t));
const whirlAt = (t: number) => sstep(T.whirl0, T.freeze1, t) * (1 - sstep(T.freeze1 + 0.3, T.whirl1, t));

/** Foot i's hop at t (lift, tilt), held where it was when the freeze came, then thawed back into the dance. */
function hopAt(i: number, t: number): { lift: number; tilt: number; shiver: number } {
  const f = FEET[i];
  const nat = (u: number) => ({ lift: Math.abs(Math.sin(Math.PI * (u * 1.5 + f.ph))) * 40, tilt: Math.sin(TAU * (u * 0.75 + f.ph)) * 0.12 });
  const now = nat(t);
  const held = nat(T.freeze0 + 0.15);
  const fz = frozenAt(t);
  // thawing: a shiver as the snow cracks off
  const shiver = t > T.thaw0 - 0.2 && t < T.thaw1 ? Math.sin(t * 70) * (1 - Math.abs((t - (T.thaw0 + 0.1)) / 0.4)) : 0;
  const k = t < T.freeze0 + 0.15 ? 0 : t < T.thaw0 ? 1 : 1 - sstep(T.thaw0 + 0.1, T.thaw1, t);
  return { lift: lerp(now.lift, held.lift, k), tilt: lerp(now.tilt, held.tilt, k), shiver: Math.max(0, shiver) * (fz > 0 ? 1 : 0) + Math.min(0, shiver) * (fz > 0 ? 1 : 0) };
}

function feet(ctx: Ctx, P: Parts, t: number): void {
  const fz = frozenAt(t);
  for (const [i, f] of FEET.entries()) {
    const h = hopAt(i, t);
    const p = P.feet[i];
    const y = snowY(f.x) + 34;
    const x = f.x + h.shiver * 2;
    const st = { tilt: h.tilt, sx: 1, sy: 1, lift: (h.lift * 220) / FOOT_W };
    groundShadow(ctx, f.x + 3, y + 1, FOOT_W * 0.45 * (1 - h.lift / 110), 5, 0.65 * (1 - h.lift / 100), '#3a4a7a');
    drawLegColumn(ctx, p.hop, p.col, st, x, y, FOOT_W, 300);
    drawLitFoot(ctx, p.hop, st, x, y, FOOT_W);
    if (fz > 0) {
      ctx.save();
      ctx.globalAlpha = fz;
      // (the coat drawn as the foot is: its canvas laid over at the stance)
      drawLegColumn(ctx, p.hop, p.snowCol, st, x, y, FOOT_W, 300);
      drawLitFoot(ctx, { ...p.hop, canvas: p.snow }, st, x, y, FOOT_W);
      ctx.restore();
      // the frost's bloom round it, and glints
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glowFast(ctx, x, y - h.lift - FOOT_W * 0.9, FOOT_W * 0.9, '#a8d0ff', 0.2 * fz);
      for (let j = 0; j < 6; j++) {
        const ph = ((t / LOOP) * 5 + j / 6 + i * 0.21) % 1;
        if (ph > 0.3) continue;
        const gx = x + (hash(i * 9 + j) - 0.5) * FOOT_W * 0.8;
        const gy = y - h.lift - hash(i * 5 + j) * FOOT_W * 0.9;
        const a = Math.sin((ph / 0.3) * Math.PI) * fz;
        glowFast(ctx, gx, gy, 6, '#cfe8ff', 0.8 * a);
        ctx.strokeStyle = rgba('#ffffff', a);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(gx - 7, gy);
        ctx.lineTo(gx + 7, gy);
        ctx.moveTo(gx, gy - 7);
        ctx.lineTo(gx, gy + 7);
        ctx.stroke();
      }
      ctx.restore();
    }
    // the thaw: snow sloughing off in a puff as they drop
    if (t > T.thaw0 && t < T.thaw1 + 0.4) {
      const k = (t - T.thaw0) / (T.thaw1 + 0.4 - T.thaw0);
      for (let j = 0; j < 14; j++) {
        const a = (j / 14) * TAU;
        ctx.fillStyle = rgba(j % 3 ? '#ffffff' : '#c8d8f0', 0.9 * (1 - k * k));
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * (FOOT_W * 0.35 + k * 22), y - h.lift - FOOT_W * 0.45 + Math.sin(a) * 18 + k * k * 70, 2.5 + (1 - k) * 3.5, 0, TAU);
        ctx.fill();
      }
    }
  }
}

/** The snow: a light fall always (drifting, turning), the blizzard whirling round the globe in streaks, a whiteout. */
function snow(ctx: Ctx, t: number): void {
  const wh = whirlAt(t);
  ctx.save();
  ctx.beginPath();
  ctx.arc(GL.x, GL.y, GL.r - 4, 0, TAU);
  ctx.clip();
  // the gentle fall
  for (let i = 0; i < 70; i++) {
    const ph = ((t / LOOP) * (1 + (i % 3)) + hash(i + 7)) % 1;
    const x = (hash(i + 3) * W + Math.sin(ph * TAU * 2 + i) * 12) % W;
    const y = -10 + ph * 270;
    const s = 0.8 + hash(i + 11) * 1.6;
    ctx.fillStyle = rgba('#ffffff', 0.85 * (1 - wh * 0.5));
    ctx.beginPath();
    ctx.arc(x, y, s, 0, TAU);
    ctx.fill();
  }
  // the blizzard: flakes swept round the dome in streaks, whirling
  if (wh > 0.01) {
    ctx.strokeStyle = rgba('#ffffff', 0.9 * wh);
    ctx.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
      const rr = 40 + hash(i + 20) * 240;
      const a = hash(i + 30) * TAU + t * (3.4 - rr / 200) * (1 + wh);
      const x = GL.x + Math.cos(a) * rr;
      const y = 140 + Math.sin(a) * rr * 0.45;
      const len = 6 + wh * 16;
      ctx.lineWidth = 1 + hash(i + 40) * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - Math.sin(a) * len, y + Math.cos(a) * len * 0.45);
      ctx.stroke();
    }
    ctx.fillStyle = rgba('#eef4ff', 0.36 * wh);
    ctx.fillRect(0, 0, W, H);
    // (the village's windows still glowing through it)
    ctx.globalCompositeOperation = 'lighter';
    for (const x of [64, 178, 278, 392, 500, 180, 392]) glowFast(ctx, x, snowY(x) - 10, 20, '#ffb040', 0.35 * wh);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}

/** The fire's flicker on the room and the base, the windows breathing. */
function glow(ctx: Ctx, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const f = 0.5 + 0.3 * Math.sin(t * w(7)) + 0.2 * Math.sin(t * w(13) + 1);
  glowFast(ctx, GL.x, 300, 340, '#ff7a2a', 0.08 + 0.06 * f);
  glowFast(ctx, 24, 180, 22, '#ffd070', 0.3 + 0.15 * Math.sin(t * w(9)));
  ctx.restore();
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  glow(ctx, t);
  feet(ctx, P, t);
  snow(ctx, t);
}

export const BLIZZARD_CARD: CardSceneSpec = {
  id: 'blizzard',
  frame: 'window',
  motion: 'moving',
  focus: { x: 280, y: 180, r: 115 },
  budget: 2.25 * 1048576,
  textures: ['wood', 'stone'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#f4f4ff', 0.03, { warm: '#ffb070', cool: '#6a8ad8', a: 0.14 }),
  shade: cardVignette({ frame: 'window' }, 0.4, '#0a0610', 0.55),
};

registerCardScene(BLIZZARD_CARD, (k) => {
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
