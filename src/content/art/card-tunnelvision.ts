// Tunnel Vision's card (Epic: a window, always moving): the blanket fort (the Epic gate, TV3). A living room at night,
// low on the rug in front of a fort: a patchwork quilt thrown over two chair backs for a roof, its front hanging as
// curtains tied back with ribbons, a string of fairy lights along its hem, the moon in the window above it. Inside, on a
// duvet among pillows, a foot (Patty) reads a book lying open at her toes, under the warm cone of a torch propped on a
// cushion. Behind her the fort's back sheet glows with the party going on in the room beyond: coloured lights slide
// across it and the shadows of dancing feet hop past. The party peaks (the lights strobe, the shadows jump, notes fly up
// over the roof) and she turns the page. The rug, blocks, a toy car, a ball and a teddy carry the floor.
//
// Far to near: the room, the window, the back sheet, the rug, the fort's front and the toys: painted once. Live, clipped
// to the fort's mouth: the party on the sheet (its lights, the dancers' shadows), the sheet's folds over them, the
// inside (pillows, duvet, torch), Patty, the book and its turning page, the torch's beam and its pool. Over it all: the
// fairy lights along the hem, the notes, the party's wash on the room.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legColumn, legTop, litFootSteps } from '../../art/scene/litFoot';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba, shade } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('tunnelvision');

const W = 560;
const H = 300;
const LOOP = 8;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
/** Whole cycles a loop, as cycles a second: for 0..1 phases that wrap at the loop. */
const cyc = (rate: number) => Math.max(1, Math.round(rate * LOOP)) / LOOP;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The fort's opening: its hem along the top, the curtains' inner edges down either side to the floor. */
const HEM: [number, number][] = [
  [0, 58],
  [60, 70],
  [130, 80],
  [280, 88],
  [430, 80],
  [500, 70],
  [560, 56],
];
const OPEN_L = { top: [130, 80], tie: [100, 184], foot: [134, 266] } as const;
const OPEN_R = { top: [430, 80], tie: [460, 184], foot: [426, 266] } as const;
/** The fort's mouth, for clipping what's inside it: the hem, down the curtains' inner edges, along under the book. */
function mouth(p: Ctx): void {
  p.moveTo(OPEN_L.top[0], OPEN_L.top[1]);
  for (const q of HEM.slice(3, 5)) p.lineTo(q[0], q[1]);
  p.quadraticCurveTo(OPEN_R.tie[0] + 6, OPEN_R.tie[1] - 50, OPEN_R.tie[0], OPEN_R.tie[1]);
  p.quadraticCurveTo(OPEN_R.tie[0] - 6, OPEN_R.tie[1] + 50, OPEN_R.foot[0], OPEN_R.foot[1]);
  p.lineTo(OPEN_R.foot[0], 284);
  p.lineTo(OPEN_L.foot[0], 284);
  p.lineTo(OPEN_L.foot[0], OPEN_L.foot[1]);
  p.quadraticCurveTo(OPEN_L.tie[0] + 6, OPEN_L.tie[1] + 50, OPEN_L.tie[0], OPEN_L.tie[1]);
  p.quadraticCurveTo(OPEN_L.tie[0] - 6, OPEN_L.tie[1] - 50, OPEN_L.top[0], OPEN_L.top[1]);
  p.closePath();
}
/** The back sheet: where the party shows (its foot hidden behind the pillows). */
const SHEET = { x0: 110, x1: 450, y0: 76, y1: 222 };
/** The inside's cached box. */
const IN = { x: 96, y: 168, w: 368, h: 108 };
/** The floor of the fort's mouth, where the rug begins. */
const SILL = 262;

/** The reader (Patty; TINA in the code), the book at her toes, the torch on its cushion. */
const TINA = { id: 'patty', w: 92, x: 300, y: 234 };
const BOOK = { x: 290, near: 268, far: 246, half: 56 };
const TORCH = { x: 164, y: 222 };

/** The party's peak (the strobe, the jumps) and the page turning inside it. */
const PEAK0 = 4.4;
const PEAK1 = 6.4;
const TURN = 5.0;
const TURN_D = 0.9;
const STILL_T = 5.3;

const NIGHT = '#241a3c';

// ——— the room ———

function room(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1a1430');
  g.addColorStop(0.55, '#2a1e44');
  g.addColorStop(1, '#1c1428');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // the wallpaper's faint stripes and the skirting far behind
  for (let x = 6; x < W; x += 22) {
    ctx.fillStyle = rgba('#3a2c58', 0.35);
    ctx.fillRect(x, 0, 8, 120);
  }
  // the window: night blue, the moon, stars, its frame and sill
  const wx = 300;
  const wy = -10;
  const ww = 120;
  const wh = 62;
  const sg = ctx.createLinearGradient(0, wy, 0, wy + wh);
  sg.addColorStop(0, '#0e1a44');
  sg.addColorStop(1, '#2a3a78');
  ctx.fillStyle = sg;
  ctx.fillRect(wx, wy, ww, wh);
  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = rgba('#ffffff', 0.4 + r() * 0.5);
    ctx.fillRect(wx + r() * ww, wy + 10 + r() * (wh - 12), 1.2, 1.2);
  }
  glowFast(ctx, wx + 86, wy + 26, 26, '#a8c0ff', 0.45);
  ctx.fillStyle = '#f4f0dc';
  ctx.beginPath();
  ctx.arc(wx + 86, wy + 26, 9, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba('#c8c0a0', 0.6);
  ctx.beginPath();
  ctx.arc(wx + 83, wy + 24, 2.2, 0, TAU);
  ctx.arc(wx + 89, wy + 29, 1.6, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#4a3a62';
  ctx.lineWidth = 5;
  ctx.strokeRect(wx, wy, ww, wh);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(wx + ww / 2, wy);
  ctx.lineTo(wx + ww / 2, wy + wh);
  ctx.moveTo(wx, wy + wh / 2 + 4);
  ctx.lineTo(wx + ww, wy + wh / 2 + 4);
  ctx.stroke();
  ctx.fillStyle = '#5a4a72';
  ctx.fillRect(wx - 8, wy + wh, ww + 16, 5);
  // moonlight falling in a pale shaft from the window
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const mg = ctx.createLinearGradient(0, wy + wh, 0, 150);
  mg.addColorStop(0, rgba('#6a7ac8', 0.16));
  mg.addColorStop(1, rgba('#6a7ac8', 0));
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.moveTo(wx, wy + wh);
  ctx.lineTo(wx + ww, wy + wh);
  ctx.lineTo(wx + ww + 60, 150);
  ctx.lineTo(wx + 40, 150);
  ctx.fill();
  ctx.restore();
  // the floorboards at the edges, running away from us
  ctx.fillStyle = '#2a1c2a';
  ctx.fillRect(0, 236, W, H - 236);
  ctx.strokeStyle = rgba('#140c18', 0.8);
  ctx.lineWidth = 1.2;
  for (let i = -12; i <= 12; i++) {
    ctx.beginPath();
    ctx.moveTo(280 + i * 14, 236);
    ctx.lineTo(280 + i * 70, H);
    ctx.stroke();
  }
}

/** The rug in front of the fort: an oval braided rug, its rings in warm colours, lit by the fort's glow. */
function rug(ctx: Ctx, r: R): void {
  const cx = 280;
  const cy = 300;
  const rings = ['#7a3a3a', '#c89a4a', '#4a6a7a', '#a85a4a', '#d8b878', '#5a4a7a', '#8a4a3a', '#c8a060', '#4a6a6a'];
  for (let i = 0; i < rings.length; i++) {
    const k = 1 - i / rings.length;
    const rx = 120 + k * 230;
    const ry = 14 + k * 50;
    ctx.fillStyle = shade(rings[i], -0.15);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
    ctx.fill();
    // the braid: little slanted stitches round the ring
    ctx.strokeStyle = rgba(shade(rings[i], 0.25), 0.55);
    ctx.lineWidth = 1.4;
    const n = Math.round(rx / 3);
    for (let q = 0; q < n; q++) {
      const a = Math.PI + (q / n) * Math.PI;
      const x = cx + Math.cos(a) * (rx - 3);
      const y = cy + Math.sin(a) * (ry - 2);
      ctx.beginPath();
      ctx.moveTo(x - 2, y - 1.5);
      ctx.lineTo(x + 2, y + 1.5);
      ctx.stroke();
    }
  }
  // its weave's grain
  for (let i = 0; i < 400; i++) {
    const a = Math.PI + r() * Math.PI;
    const k = r();
    const x = cx + Math.cos(a) * (120 + k * 230);
    const y = cy + Math.sin(a) * (14 + k * 50);
    ctx.fillStyle = rgba(r() < 0.5 ? '#000000' : '#ffe0b0', 0.12);
    ctx.fillRect(x, y, 2, 1);
  }
  // shade at its far edge where it runs under the fort
  const g = ctx.createLinearGradient(0, 236, 0, 270);
  g.addColorStop(0, rgba('#140c18', 0.6));
  g.addColorStop(1, rgba('#140c18', 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 236, W, 34);
}

/** A wooden toy block with a letter on its face. */
function block(ctx: Ctx, x: number, y: number, s: number, col: string, letter: string, rot = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const d = s * 0.34;
  // top and side faces (the side in shade), the front face
  ctx.fillStyle = shade(col, 0.2);
  ctx.beginPath();
  ctx.moveTo(-s / 2, -s);
  ctx.lineTo(-s / 2 + d, -s - d * 0.7);
  ctx.lineTo(s / 2 + d, -s - d * 0.7);
  ctx.lineTo(s / 2, -s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = shade(col, -0.35);
  ctx.beginPath();
  ctx.moveTo(s / 2, -s);
  ctx.lineTo(s / 2 + d, -s - d * 0.7);
  ctx.lineTo(s / 2 + d, -d * 0.7);
  ctx.lineTo(s / 2, 0);
  ctx.closePath();
  ctx.fill();
  solid(ctx, (c) => c.rect(-s / 2, -s, s, s), { x: -s / 2, y: -s, w: s, h: s }, 'wood', col, { line: 1.4, ink: '#2a1408', formSize: s });
  ctx.strokeStyle = '#f8ecd0';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-s / 2 + 3, -s + 3, s - 6, s - 6);
  ctx.fillStyle = '#fff4dc';
  ctx.font = `900 ${Math.round(s * 0.62)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, 0, -s / 2 + 1);
  ctx.restore();
}

/** A soft shadow under a toy on the rug. */
function toyShadow(ctx: Ctx, x: number, y: number, rx: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
  g.addColorStop(0, rgba('#0a0610', 0.75));
  g.addColorStop(1, rgba('#0a0610', 0));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.3);
  ctx.translate(-x, -y);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, rx, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function toys(ctx: Ctx, _r: R): void {
  // left: a stack of blocks and a red toy car
  toyShadow(ctx, 76, 278, 50);
  block(ctx, 56, 280, 30, '#c8402a', 'A', -0.04);
  block(ctx, 90, 282, 28, '#3a7ab8', 'B', 0.05);
  block(ctx, 72, 252, 26, '#e8b030', 'C', -0.12);
  toyShadow(ctx, 148, 284, 30);
  car(ctx, 148, 282);
  // right: a striped ball and a teddy sitting on the rug's edge
  toyShadow(ctx, 418, 284, 30);
  ball(ctx, 418, 268, 17);
  toyShadow(ctx, 482, 284, 46);
  teddy(ctx, 482, 284);
}

function car(ctx: Ctx, x: number, y: number): void {
  const body = (c: Ctx) => {
    c.moveTo(x - 26, y - 6);
    c.lineTo(x - 24, y - 16);
    c.lineTo(x - 12, y - 18);
    c.lineTo(x - 6, y - 28);
    c.lineTo(x + 10, y - 28);
    c.lineTo(x + 16, y - 18);
    c.lineTo(x + 26, y - 16);
    c.lineTo(x + 27, y - 6);
    c.closePath();
  };
  solid(ctx, body, { x: x - 27, y: y - 28, w: 54, h: 22 }, 'plastic', '#d0302a', { line: 1.6, ink: '#3a0808', formSize: 22 });
  ctx.fillStyle = '#9ac8e8';
  ctx.beginPath();
  ctx.moveTo(x - 4, y - 26);
  ctx.lineTo(x + 8, y - 26);
  ctx.lineTo(x + 12, y - 19);
  ctx.lineTo(x - 9, y - 19);
  ctx.closePath();
  ctx.fill();
  for (const wx of [x - 15, x + 15]) {
    ctx.fillStyle = '#1a1418';
    ctx.beginPath();
    ctx.arc(wx, y - 5, 7, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#c8c8d0';
    ctx.beginPath();
    ctx.arc(wx, y - 5, 2.8, 0, TAU);
    ctx.fill();
  }
}

function ball(ctx: Ctx, x: number, y: number, rad: number): void {
  solid(ctx, (c) => c.arc(x, y, rad, 0, TAU), { x: x - rad, y: y - rad, w: rad * 2, h: rad * 2 }, 'plastic', '#e8d8b0', { line: 1.6, ink: '#2a1a10', formSize: rad * 2 });
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, rad - 0.8, 0, TAU);
  ctx.clip();
  for (const [col, a0] of [
    ['#d0402a', -0.4],
    ['#3a8ac8', 0.6],
    ['#e8b030', 1.6],
  ] as const) {
    ctx.fillStyle = rgba(col, 0.85);
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a0) * rad * 0.2, y, rad * 0.32, rad * 1.1, a0 * 0.4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = rgba('#ffffff', 0.5);
  ctx.beginPath();
  ctx.ellipse(x + rad * 0.35, y - rad * 0.45, rad * 0.22, rad * 0.14, -0.5, 0, TAU);
  ctx.fill();
}

/** A plush teddy sitting, its arms forward: a head, ears, a muzzle and stitched eyes, lit from the fort on its left. */
function teddy(ctx: Ctx, x: number, y: number): void {
  const col = '#a8703a';
  const fur = (p: (c: Ctx) => void, bx: number, by: number, bw: number, bh: number, c = col) => solid(ctx, p, { x: bx, y: by, w: bw, h: bh }, 'plush', c, { line: 1.6, ink: '#2a1408', formSize: Math.min(bw, bh) });
  // legs out in front, the body, arms, then the head on top
  fur((c) => c.ellipse(x, y - 30, 22, 26, 0, 0, TAU), x - 22, y - 56, 44, 52);
  fur((c) => c.ellipse(x + 2, y - 26, 11, 14, 0, 0, TAU), x - 9, y - 40, 22, 28, '#d8b080');
  fur((c) => c.ellipse(x - 14, y - 6, 11, 8, -0.2, 0, TAU), x - 25, y - 14, 22, 16);
  fur((c) => c.ellipse(x + 16, y - 6, 11, 8, 0.2, 0, TAU), x + 5, y - 14, 22, 16);
  fur((c) => c.ellipse(x - 21, y - 30, 8, 14, 0.4, 0, TAU), x - 29, y - 44, 16, 28);
  fur((c) => c.ellipse(x + 22, y - 30, 8, 14, -0.4, 0, TAU), x + 14, y - 44, 16, 28);
  fur((c) => c.arc(x - 16, y - 86, 8, 0, TAU), x - 24, y - 94, 16, 16);
  fur((c) => c.arc(x + 16, y - 86, 8, 0, TAU), x + 8, y - 94, 16, 16);
  fur((c) => c.ellipse(x, y - 70, 21, 19, 0, 0, TAU), x - 21, y - 89, 42, 38);
  fur((c) => c.ellipse(x, y - 64, 9, 7, 0, 0, TAU), x - 9, y - 71, 18, 14, '#e0c090');
  ctx.fillStyle = '#e0b0a0';
  ctx.beginPath();
  ctx.arc(x - 16, y - 86, 3.5, 0, TAU);
  ctx.arc(x + 16, y - 86, 3.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#1a0c08';
  ctx.beginPath();
  ctx.ellipse(x, y - 67, 3.4, 2.4, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#1a0c08';
  ctx.beginPath();
  ctx.arc(x - 8, y - 75, 2.6, 0, TAU);
  ctx.arc(x + 8, y - 75, 2.6, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - 9, y - 77, 1.2, 1.2);
  ctx.fillRect(x + 7, y - 77, 1.2, 1.2);
  ctx.strokeStyle = '#1a0c08';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x, y - 65);
  ctx.lineTo(x, y - 61);
  ctx.quadraticCurveTo(x - 3, y - 59, x - 5, y - 61);
  ctx.moveTo(x, y - 61);
  ctx.quadraticCurveTo(x + 3, y - 59, x + 5, y - 61);
  ctx.stroke();
  // the fort's warm glow on its left side, the room's violet on its right
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(x - 30, 0, x + 20, 0);
  g.addColorStop(0, rgba('#ff9a40', 0.3));
  g.addColorStop(1, rgba('#ff9a40', 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - 30, y - 96, 60, 96);
  ctx.restore();
}

/** The back sheet, painted dim: a pale cotton sheet in the dark, its hem along the pillows. */
function sheetBase(ctx: Ctx): void {
  const g = ctx.createLinearGradient(0, SHEET.y0, 0, SHEET.y1);
  g.addColorStop(0, '#4a3668');
  g.addColorStop(1, '#5e4874');
  ctx.fillStyle = g;
  ctx.fillRect(SHEET.x0, SHEET.y0, SHEET.x1 - SHEET.x0, SHEET.y1 - SHEET.y0);
}

function world(ctx: Ctx, r: R): void {
  room(ctx, r);
  sheetBase(ctx);
  rug(ctx, r);
  front(ctx, r);
  toys(ctx, r);
}

// ——— the cached parts ———

/** The sheet's folds: soft vertical shadows and lights over the party's light, and the cotton's weave. */
function sheetFolds(): HTMLCanvasElement {
  // painted at half size (it's all soft) and drawn stretched over the sheet
  const sw = SHEET.x1 - SHEET.x0;
  const sh = SHEET.y1 - SHEET.y0;
  const [c, x] = makeCanvas(sw / 2, sh / 2);
  x.scale(0.5, 0.5);
  for (let i = 0; i < 9; i++) {
    const fx = (i + 0.5) * (sw / 9) + Math.sin(i * 2.3) * 6;
    const g = x.createLinearGradient(fx - 16, 0, fx + 16, 0);
    g.addColorStop(0, rgba('#120a20', 0));
    g.addColorStop(0.45, rgba('#120a20', 0.2));
    g.addColorStop(0.6, rgba('#fff0e0', 0.1));
    g.addColorStop(1, rgba('#fff0e0', 0));
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(fx - 16, 0);
    x.lineTo(fx + 16, 0);
    x.lineTo(fx + 16 + Math.sin(i) * 8, sh);
    x.lineTo(fx - 16 + Math.sin(i) * 8, sh);
    x.fill();
  }
  // it hangs from the roof: darker at the top where it gathers
  const tg = x.createLinearGradient(0, 0, 0, 30);
  tg.addColorStop(0, rgba('#0a0614', 0.6));
  tg.addColorStop(1, rgba('#0a0614', 0));
  x.fillStyle = tg;
  x.fillRect(0, 0, sw, 30);
  return c;
}

/** The inside: the duvet floor, the pillows heaped at the back, the torch's cushion and the torch. */
function inside(): HTMLCanvasElement {
  const [c, x] = makeCanvas(IN.w, IN.h);
  x.translate(-IN.x, -IN.y);
  // the duvet: a soft quilted cream floor, warmer towards the front
  const floor = (p: Ctx) => {
    p.moveTo(110, 212);
    p.quadraticCurveTo(280, 204, 450, 212);
    p.lineTo(440, SILL + 4);
    p.quadraticCurveTo(280, SILL + 10, 120, SILL + 4);
    p.closePath();
  };
  solid(x, floor, { x: 110, y: 204, w: 340, h: 66 }, 'canvas', '#6e5c52', { line: false, formSize: 60 });
  x.save();
  x.beginPath();
  floor(x);
  x.clip();
  x.strokeStyle = rgba('#3a2a1a', 0.3);
  x.lineWidth = 1;
  for (let i = 0; i < 10; i++) {
    x.beginPath();
    x.moveTo(110 + i * 38, 210);
    x.lineTo(70 + i * 48, SILL + 8);
    x.stroke();
  }
  for (const yy of [228, 246]) {
    x.beginPath();
    x.moveTo(110, yy);
    x.quadraticCurveTo(280, yy - 4, 450, yy);
    x.stroke();
  }
  const sg = x.createLinearGradient(0, 206, 0, 230);
  sg.addColorStop(0, rgba('#140a20', 0.55));
  sg.addColorStop(1, rgba('#140a20', 0));
  x.fillStyle = sg;
  x.fillRect(110, 204, 340, 26);
  x.restore();
  // pillows heaped against the sheet: left, right, a small one between
  const pillow = (cx: number, cy: number, pw: number, ph: number, rot: number, col: string) => {
    const p = (q: Ctx) => {
      q.save();
      q.translate(cx, cy);
      q.rotate(rot);
      q.moveTo(-pw / 2, -ph / 2 + 4);
      q.quadraticCurveTo(0, -ph / 2 - 6, pw / 2, -ph / 2 + 4);
      q.quadraticCurveTo(pw / 2 + 6, 0, pw / 2, ph / 2 - 4);
      q.quadraticCurveTo(0, ph / 2 + 6, -pw / 2, ph / 2 - 4);
      q.quadraticCurveTo(-pw / 2 - 6, 0, -pw / 2, -ph / 2 + 4);
      q.restore();
    };
    solid(x, p, { x: cx - pw / 2, y: cy - ph / 2, w: pw, h: ph }, 'plush', col, { line: 1.6, ink: '#1a1024', formSize: ph });
  };
  pillow(154, 204, 96, 46, -0.12, '#7a6aa8');
  pillow(408, 202, 100, 48, 0.14, '#c8708a');
  pillow(226, 212, 54, 28, 0.06, '#e0c878');
  pillow(346, 214, 50, 26, -0.08, '#78a8a0');
  // the torch's cushion, the torch lying on it, its lens towards the book
  pillow(TORCH.x - 6, TORCH.y + 14, 64, 26, 0.04, '#5a8ac8');
  x.save();
  x.translate(TORCH.x, TORCH.y);
  x.rotate(0.32);
  solid(x, (q) => q.roundRect(-34, -8, 30, 16, 4), { x: -34, y: -8, w: 30, h: 16 }, 'plastic', '#e8b830', { line: 1.4, ink: '#3a2408', formSize: 16 });
  solid(x, (q) => {
    q.moveTo(-6, -9);
    q.lineTo(6, -12);
    q.lineTo(6, 12);
    q.lineTo(-6, 9);
    q.closePath();
  }, { x: -6, y: -12, w: 12, h: 24 }, 'plastic', '#d03a2a', { line: 1.4, ink: '#3a0808', formSize: 20 });
  x.fillStyle = '#fff8d8';
  x.beginPath();
  x.ellipse(6, 0, 3, 11, 0, 0, TAU);
  x.fill();
  x.fillStyle = '#4a2a10';
  x.fillRect(-24, -9, 5, 3);
  x.restore();
  return c;
}

/** The fort's front, all of it: the quilt roof over the chair backs, its hem, the curtains tied back, the ribbons. */
function front(x: Ctx, r: R): void {
  const roof = (p: Ctx) => {
    p.moveTo(0, 62);
    p.lineTo(0, 40);
    p.quadraticCurveTo(30, 36, 52, 26);
    p.quadraticCurveTo(76, 14, 100, 26);
    p.quadraticCurveTo(190, 52, 280, 52);
    p.quadraticCurveTo(370, 52, 460, 24);
    p.quadraticCurveTo(484, 12, 508, 24);
    p.quadraticCurveTo(530, 34, W, 38);
    p.lineTo(W, 60);
    for (let i = HEM.length - 1; i >= 0; i--) p.lineTo(HEM[i][0], HEM[i][1]);
    p.closePath();
  };
  const curtainL = (p: Ctx) => {
    p.moveTo(0, 50);
    p.lineTo(HEM[0][0], HEM[0][1]);
    p.lineTo(HEM[1][0], HEM[1][1]);
    p.lineTo(OPEN_L.top[0], OPEN_L.top[1]);
    p.quadraticCurveTo(OPEN_L.tie[0] - 6, OPEN_L.tie[1] - 50, OPEN_L.tie[0], OPEN_L.tie[1]);
    p.quadraticCurveTo(OPEN_L.tie[0] + 6, OPEN_L.tie[1] + 50, OPEN_L.foot[0], OPEN_L.foot[1]);
    p.quadraticCurveTo(60, 274, 0, 268);
    p.closePath();
  };
  const curtainR = (p: Ctx) => {
    p.moveTo(W, 50);
    p.lineTo(HEM[6][0], HEM[6][1]);
    p.lineTo(HEM[5][0], HEM[5][1]);
    p.lineTo(OPEN_R.top[0], OPEN_R.top[1]);
    p.quadraticCurveTo(OPEN_R.tie[0] + 6, OPEN_R.tie[1] - 50, OPEN_R.tie[0], OPEN_R.tie[1]);
    p.quadraticCurveTo(OPEN_R.tie[0] - 6, OPEN_R.tie[1] + 50, OPEN_R.foot[0], OPEN_R.foot[1]);
    p.quadraticCurveTo(500, 274, W, 268);
    p.closePath();
  };
  const patches = ['#a8483a', '#c8a050', '#3a6a7a', '#d8c8a8', '#6a4a7a', '#b8784a', '#4a7a5a', '#c87888'];
  const quilt = (path: (p: Ctx) => void, box: { x: number; y: number; w: number; h: number }, warmX: number) => {
    solid(x, path, box, 'canvas', '#8a5a4a', { line: false, formSize: 80 });
    x.save();
    x.beginPath();
    path(x);
    x.clip();
    // patchwork squares, a little skewed with the cloth's hang
    const s = 36;
    for (let gy = box.y - s; gy < box.y + box.h + s; gy += s) {
      for (let gx = box.x - s; gx < box.x + box.w + s; gx += s) {
        const col = patches[Math.floor(r() * patches.length)];
        const sk = Math.sin(gx * 0.03) * 4;
        x.fillStyle = col;
        x.beginPath();
        x.moveTo(gx + sk, gy);
        x.lineTo(gx + s + sk, gy + 1);
        x.lineTo(gx + s - sk, gy + s);
        x.lineTo(gx - sk, gy + s - 1);
        x.closePath();
        x.fill();
        // a little print on some: dots or a stripe
        if (r() < 0.4) {
          x.fillStyle = rgba('#fff4e0', 0.35);
          for (let d = 0; d < 4; d++) {
            x.beginPath();
            x.arc(gx + 7 + (d % 2) * 14, gy + 8 + Math.floor(d / 2) * 14, 2, 0, TAU);
            x.fill();
          }
        }
        x.strokeStyle = rgba('#fff0d0', 0.45);
        x.setLineDash([3, 3]);
        x.lineWidth = 1;
        x.stroke();
        x.setLineDash([]);
      }
    }
    // the folds of its hang
    for (let i = 0; i < 12; i++) {
      const fx = box.x + (i + 0.5) * (box.w / 12);
      const g = x.createLinearGradient(fx - 12, 0, fx + 12, 0);
      g.addColorStop(0, rgba('#1a0c18', 0));
      g.addColorStop(0.5, rgba('#1a0c18', 0.38));
      g.addColorStop(0.75, rgba('#fff0e0', 0.12));
      g.addColorStop(1, rgba('#fff0e0', 0));
      x.fillStyle = g;
      x.fillRect(fx - 12, box.y, 24, box.h);
    }
    // the night over it: dim violet, warmer towards the fort's lit mouth
    x.globalCompositeOperation = 'multiply';
    const ng = x.createLinearGradient(warmX < 280 ? box.x : box.x + box.w, 0, warmX, 0);
    ng.addColorStop(0, '#463660');
    ng.addColorStop(1, '#b8949a');
    x.fillStyle = ng;
    x.fillRect(box.x, box.y, box.w, box.h);
    x.globalCompositeOperation = 'source-over';
    x.restore();
    x.strokeStyle = '#120a18';
    x.lineWidth = 2;
    x.beginPath();
    path(x);
    x.stroke();
  };
  // the curtains' feet pooling on the floor: a contact shadow under them
  for (const fx of [70, 490]) {
    const g = x.createRadialGradient(fx, 272, 0, fx, 272, 100);
    g.addColorStop(0, rgba('#0a0610', 0.55));
    g.addColorStop(1, rgba('#0a0610', 0));
    x.save();
    x.translate(fx, 272);
    x.scale(1, 0.12);
    x.translate(-fx, -272);
    x.fillStyle = g;
    x.fillRect(fx - 100, 172, 200, 200);
    x.restore();
  }
  quilt(curtainL, { x: 0, y: 52, w: 140, h: 222 }, 134);
  quilt(curtainR, { x: 420, y: 52, w: 140, h: 222 }, 426);
  quilt(roof, { x: 0, y: 12, w: W, h: 90 }, 280);
  // the torch's warm light on the curtains' inner edges
  for (const [path, x0, x1] of [
    [curtainL, 140, 70],
    [curtainR, 420, 490],
  ] as const) {
    x.save();
    x.beginPath();
    path(x);
    x.clip();
    x.globalCompositeOperation = 'lighter';
    const g = x.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, rgba('#ff9a40', 0.32));
    g.addColorStop(1, rgba('#ff9a40', 0));
    x.fillStyle = g;
    x.fillRect(Math.min(x0, x1), 86, Math.abs(x1 - x0), 190);
    x.restore();
  }
  // the hem's turned edge, the ribbons tying the curtains back
  x.strokeStyle = '#e8d0a0';
  x.lineWidth = 2.2;
  x.beginPath();
  x.moveTo(HEM[0][0], HEM[0][1]);
  for (const p of HEM.slice(1)) x.lineTo(p[0], p[1]);
  x.stroke();
  for (const [tx, ty, sd] of [
    [OPEN_L.tie[0] - 4, OPEN_L.tie[1], -1],
    [OPEN_R.tie[0] + 4, OPEN_R.tie[1], 1],
  ] as const) {
    x.fillStyle = '#d83a5a';
    x.strokeStyle = '#3a0818';
    x.lineWidth = 1.4;
    x.fillRect(tx - 18 - sd * 4, ty - 4, 36, 8);
    x.strokeRect(tx - 18 - sd * 4, ty - 4, 36, 8);
    for (const lr of [-1, 1]) {
      x.beginPath();
      x.moveTo(tx, ty);
      x.quadraticCurveTo(tx + lr * 14, ty - 14, tx + lr * 16, ty - 2);
      x.quadraticCurveTo(tx + lr * 12, ty + 6, tx, ty);
      x.fill();
      x.stroke();
      x.beginPath();
      x.moveTo(tx, ty);
      x.lineTo(tx + lr * 8, ty + 20);
      x.lineTo(tx + lr * 3, ty + 18);
      x.closePath();
      x.fill();
      x.stroke();
    }
    x.fillStyle = '#ff6a8a';
    x.beginPath();
    x.arc(tx, ty, 3.5, 0, TAU);
    x.fill();
  }
}

/** The torch's cone: warm light from its lens fanning down onto the book, painted once along +x. */
function cone(): HTMLCanvasElement {
  const L = 200;
  const [c, x] = makeCanvas(L, 130);
  const wedge = (half0: number, half1: number) => {
    x.beginPath();
    x.moveTo(0, 65 - half0);
    x.lineTo(L, 65 - half1);
    x.quadraticCurveTo(L + 10, 65, L, 65 + half1);
    x.lineTo(0, 65 + half0);
    x.closePath();
  };
  // the cone, and a hotter core down its middle
  for (const [h0, h1, a0, a1] of [
    [7, 62, 0.75, 0.3],
    [4, 30, 0.9, 0.45],
  ] as const) {
    const g = x.createLinearGradient(0, 0, L, 0);
    g.addColorStop(0, rgba('#fff4c8', a0));
    g.addColorStop(0.45, rgba('#ffd27a', a0 * 0.5));
    g.addColorStop(1, rgba('#ffb048', a1));
    x.fillStyle = g;
    wedge(h0, h1);
    x.fill();
  }
  // soften its sides
  x.globalCompositeOperation = 'destination-out';
  for (const [y0, y1] of [
    [0, 30],
    [130, 100],
  ] as const) {
    const sg = x.createLinearGradient(0, y0, 0, y1);
    sg.addColorStop(0, 'rgba(0,0,0,1)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = sg;
    x.fillRect(0, Math.min(y0, y1), L, 30);
  }
  return c;
}

/** The pool of the torch's light on the book and the duvet round it. */
function pool(): HTMLCanvasElement {
  const [c, x] = makeCanvas(200, 80);
  const g = x.createRadialGradient(100, 40, 0, 100, 40, 100);
  g.addColorStop(0, rgba('#ffe0a0', 0.7));
  g.addColorStop(0.4, rgba('#ffb860', 0.35));
  g.addColorStop(1, rgba('#ff9040', 0));
  x.save();
  x.scale(1, 0.4);
  x.fillStyle = g;
  x.fillRect(0, 0, 200, 200);
  x.restore();
  return c;
}

/** A dancer's shadow on the sheet: a roster foot and its leg, filled dark and softened. */
function* shadowSteps(id: string, flip: boolean): Generator<void, HTMLCanvasElement> {
  const fw = 64;
  const f = legTop(yield* litFootSteps(id, pose({ curl: 0.1, wiggle: [0.2, -0.1, 0.2, -0.1, 0.2] }), fw, { leg: 40, light: {}, flip }));
  const col = legColumn(f, { col: '#000000', a: 0 }, 8);
  yield;
  const [c, x] = makeCanvas(fw + 24, 240);
  const st = { tilt: 0, sx: 1, sy: 1, lift: 0 };
  drawLegColumn(x, f, col, st, (fw + 24) / 2, 232, fw, 300);
  drawLitFoot(x, f, st, (fw + 24) / 2, 232, fw);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = '#140a24';
  x.fillRect(0, 0, fw + 24, 240);
  const [b, bx] = makeCanvas(fw + 24, 240);
  bx.filter = 'blur(1.2px)';
  bx.drawImage(c, 0, 0);
  return b;
}

// ——— the feet ———

const TORCHLIGHT: FootLight = {
  key: { from: [-0.8, 0.3], lit: '#fff0d0', shade: '#2e2450' },
  wash: '#f4e8f4',
  bounce: { col: '#ffc070', a: 0.55, h: 0.35 },
  rims: [
    { from: [0.8, -0.5], col: '#ff70c8', a: 0.85, w: 3.5 },
    { from: [-0.8, -0.6], col: '#70d8ff', a: 0.65, w: 3 },
  ],
  fade: [300, 262],
};

interface Parts {
  tina: LitFoot;
  tinaFlick: LitFoot;
  col: HTMLCanvasElement;
  dancers: HTMLCanvasElement[];
  folds: HTMLCanvasElement;
  inside: HTMLCanvasElement;
  cone: HTMLCanvasElement;
  pool: HTMLCanvasElement;
  shadow: HTMLCanvasElement;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const tina = legTop(yield* litFootSteps(TINA.id, pose({ curl: 0.2, wiggle: [0.1, 0, 0.05, 0, 0.05] }), TINA.w, { leg: 90, light: TORCHLIGHT }));
  yield;
  const tinaFlick = legTop(yield* litFootSteps(TINA.id, pose({ curl: -0.1, wiggle: [-0.6, 0.2, 0.1, 0, 0.05] }), TINA.w, { leg: 90, light: TORCHLIGHT }));
  const col = legColumn(tina, { col: '#1a1030', a: 0.2 }, 60);
  yield;
  const dancers: HTMLCanvasElement[] = [];
  for (const [id, flip] of [
    ['bob', false],
    ['clara', true],
    ['stan', false],
  ] as const) {
    dancers.push(yield* shadowSteps(id, flip));
    yield;
  }
  const folds = sheetFolds();
  yield;
  const ins = inside();
  yield;
  const [shadow, sx] = makeCanvas(64, 24);
  const sg = sx.createRadialGradient(32, 12, 0, 32, 12, 32);
  sg.addColorStop(0, rgba('#0a0610', 0.7));
  sg.addColorStop(1, rgba('#0a0610', 0));
  sx.save();
  sx.scale(1, 24 / 64);
  sx.fillStyle = sg;
  sx.fillRect(0, 0, 64, 64);
  sx.restore();
  return (partsC.v = { tina, tinaFlick, col, dancers, folds, inside: ins, cone: cone(), pool: pool(), shadow });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— live ———

/** How hard the party is going at t: 0 most of the loop, up to 1 at its peak. */
function peakAt(t: number): number {
  if (t < PEAK0 || t > PEAK1) return 0;
  const k = (t - PEAK0) / (PEAK1 - PEAK0);
  return Math.sin(k * Math.PI) ** 0.6;
}
/** The strobe in the peak: short flashes. */
function strobeAt(t: number): number {
  const p = peakAt(t);
  if (p <= 0) return 0;
  const ph = ((t - PEAK0) * 3.2) % 1;
  return ph < 0.18 ? p * (1 - ph / 0.18) : 0;
}

const LIGHTS = [
  { col: '#ff3aa8', rx: 120, ry: 30, sp: 1, ph: 0 },
  { col: '#3ad8ff', rx: 140, ry: 26, sp: 2, ph: 2.1 },
  { col: '#ffd040', rx: 100, ry: 34, sp: 1, ph: 4.2 },
  { col: '#8a5aff', rx: 130, ry: 20, sp: 3, ph: 1.0 },
];

/** The party on the sheet: its coloured lights sliding over it and the dancers' shadows hopping past. */
function party(ctx: Ctx, P: Parts, t: number): void {
  const pk = peakAt(t);
  ctx.save();
  ctx.beginPath();
  ctx.rect(SHEET.x0, SHEET.y0, SHEET.x1 - SHEET.x0, SHEET.y1 - SHEET.y0);
  ctx.clip();
  const cx = (SHEET.x0 + SHEET.x1) / 2;
  for (const L of LIGHTS) {
    const a = t * w((TAU / LOOP) * L.sp) + L.ph;
    const x = cx + Math.sin(a) * L.rx;
    const y = 150 + Math.cos(a * 1.0) * L.ry;
    glowFast(ctx, x, y, 90 + pk * 24, L.col, 0.5 + pk * 0.15);
  }
  const st = strobeAt(t);
  if (st > 0) glowFast(ctx, cx, 150, 240, '#ffe8ff', st * 0.42);
  // the dancers, each crossing the sheet once a loop, hopping; higher and quicker at the peak
  for (let i = 0; i < 3; i++) {
    const ph = (t / LOOP + i / 3) % 1;
    const x = lerp(SHEET.x0 - 60, SHEET.x1 + 60, ph);
    const hop = Math.abs(Math.sin(t * w(TAU * 1.5) + i * 1.1));
    const jump = pk * Math.abs(Math.sin(t * w(TAU * 3) + i));
    const img = P.dancers[i];
    const sc = 0.9 + (i % 2) * 0.12;
    const iw = img.width * sc;
    const ih = img.height * sc;
    const y = 190 - hop * 14 - jump * 26;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t * w(TAU * 1.5) + i * 1.1) * 0.12);
    ctx.globalAlpha = 0.9;
    ctx.drawImage(img, -iw / 2, -ih + 8 * sc, iw, ih);
    ctx.restore();
  }
  ctx.drawImage(P.folds, SHEET.x0, SHEET.y0, SHEET.x1 - SHEET.x0, SHEET.y1 - SHEET.y0);
  ctx.restore();
}

/** The page: hinged at the spine, lifted and laid over from right to left, `k` 0..1. */
function page(ctx: Ctx, k: number): void {
  const th = k * Math.PI;
  const c = Math.cos(th);
  const s = Math.sin(th);
  const reach = BOOK.half - 2;
  const nx = BOOK.x + c * reach;
  const fx = BOOK.x + c * (reach - 4);
  const ny = BOOK.near - 2 - s * 58;
  const fy = BOOK.far - s * 50;
  // its shadow on the pages under it
  ctx.fillStyle = rgba('#3a2a1a', 0.25 * s);
  ctx.beginPath();
  ctx.moveTo(BOOK.x, BOOK.near - 1);
  ctx.lineTo(BOOK.x + c * reach * 0.8 - s * 14, BOOK.near - 2);
  ctx.lineTo(BOOK.x + c * reach * 0.8 - s * 12, BOOK.far + 1);
  ctx.lineTo(BOOK.x, BOOK.far);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = mix('#f4ead0', '#b8a888', Math.abs(c) * 0.15 + (c < 0 ? 0.25 : 0));
  ctx.strokeStyle = '#5a4a3a';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(BOOK.x, BOOK.near - 2);
  ctx.quadraticCurveTo((BOOK.x + nx) / 2, ny - s * 6 - 4, nx, ny);
  ctx.lineTo(fx, fy);
  ctx.quadraticCurveTo((BOOK.x + fx) / 2, fy - s * 6 - 3, BOOK.x, BOOK.far);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // the printed lines on its face, foreshortened with it
  ctx.strokeStyle = rgba('#6a5a4a', 0.5);
  ctx.lineWidth = 0.9;
  for (let l = 1; l < 5; l++) {
    const u = l / 5;
    ctx.beginPath();
    ctx.moveTo(lerp(BOOK.x, BOOK.x, u) + c * 6, lerp(BOOK.near - 2, BOOK.far, u) - s * 4);
    ctx.lineTo(lerp(nx, fx, u) - c * 6, lerp(ny, fy, u) + s * 3);
    ctx.stroke();
  }
}

/** The gutter's shading, made once for the canvas it's drawn on. */
let gutter: { ctx: Ctx; g: CanvasGradient } | undefined;

/** The book lying open at her toes: its red cover, two pages of lines, the spine's gutter. */
function book(ctx: Ctx, t: number): void {
  const { x, near, far, half } = BOOK;
  ctx.fillStyle = '#9a2a2a';
  ctx.strokeStyle = '#2a0808';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x - half - 6, near + 3);
  ctx.lineTo(x + half + 6, near + 3);
  ctx.lineTo(x + half - 2, far - 2);
  ctx.lineTo(x - half + 2, far - 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  for (const sd of [-1, 1]) {
    ctx.fillStyle = '#f0e4c8';
    ctx.strokeStyle = '#5a4a3a';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, near - 1);
    ctx.quadraticCurveTo(x + sd * half * 0.5, near - 6, x + sd * half, near - 1);
    ctx.lineTo(x + sd * (half - 4), far + 1);
    ctx.quadraticCurveTo(x + sd * half * 0.5, far - 4, x, far);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = rgba('#6a5a4a', 0.55);
    ctx.lineWidth = 0.9;
    for (let l = 0; l < 5; l++) {
      const yy = lerp(far + 4, near - 4, l / 4);
      ctx.beginPath();
      ctx.moveTo(x + sd * 6, yy - 2);
      ctx.lineTo(x + sd * (half - 8 - (l === 4 ? 14 : 0)), yy);
      ctx.stroke();
    }
  }
  if (gutter?.ctx !== ctx) {
    const g = ctx.createLinearGradient(x - 8, 0, x + 8, 0);
    g.addColorStop(0, rgba('#3a2a1a', 0));
    g.addColorStop(0.5, rgba('#3a2a1a', 0.45));
    g.addColorStop(1, rgba('#3a2a1a', 0));
    gutter = { ctx, g };
  }
  ctx.fillStyle = gutter.g;
  ctx.fillRect(x - 8, far, 16, near - far);
  const k = (t - TURN) / TURN_D;
  if (k > 0 && k < 1) page(ctx, k * k * (3 - 2 * k));
}

function tina(ctx: Ctx, P: Parts, t: number): void {
  const k = t - TURN;
  // the flick that turns the page: up a little, tipped towards it, toes lifted
  const fk = k > -0.2 && k < 0.5 ? Math.sin(((k + 0.2) / 0.7) * Math.PI) : 0;
  const f = fk > 0.3 ? P.tinaFlick : P.tina;
  const breathe = Math.sin(t * w(TAU * 0.25));
  const s = { tilt: -0.1 * fk + breathe * 0.012, sx: 1 + breathe * 0.008, sy: 1 - breathe * 0.01 + fk * 0.04, lift: fk * 26 };
  ctx.drawImage(P.shadow, TINA.x - TINA.w * 0.62, TINA.y - 8, TINA.w * 1.24, 18);
  drawLegColumn(ctx, f, P.col, s, TINA.x, TINA.y, TINA.w, 120);
  drawLitFoot(ctx, f, s, TINA.x, TINA.y, TINA.w);
}

/** The torch's beam and its pool, flickering a touch; motes turning in it. */
const flickerAt = (t: number) => 0.92 + Math.sin(t * w(TAU * 3)) * 0.03 + Math.sin(t * w(TAU * 7) + 1) * 0.02;

/** The torch's beam across the duvet (behind her: it runs low, under her toes, to the book). */
function beam(ctx: Ctx, P: Parts, t: number): void {
  const fl = flickerAt(t);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(TORCH.x + 6, TORCH.y + 2);
  ctx.rotate(0.27);
  ctx.globalAlpha = 0.85 * fl;
  ctx.drawImage(P.cone, 0, -65);
  ctx.restore();
  glowFast(ctx, TORCH.x + 7, TORCH.y + 2, 18, '#fff4c0', 0.8 * fl);
}

/** The pool of it on the book's pages, and motes turning in the light over them. */
function torch(ctx: Ctx, P: Parts, t: number): void {
  const fl = flickerAt(t);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = fl;
  ctx.drawImage(P.pool, BOOK.x - 90, BOOK.near - 44, 180, 62);
  ctx.restore();
  for (let q = 0; q < 10; q++) {
    const ph = (t * cyc(0.12) + hash(q)) % 1;
    const u = hash(q + 10);
    const x = lerp(TORCH.x + 20, BOOK.x + 40, u);
    const y = lerp(TORCH.y + 4, BOOK.far - 4, u) - 20 + Math.sin(ph * TAU) * 12;
    glowFast(ctx, x + Math.cos(ph * TAU) * 6, y, 2.2, '#fff0c0', 0.7 * Math.sin(ph * Math.PI));
  }
}

/** Fairy lights along the hem: bulbs in colours, twinkling, all flashing at the peak. */
function fairy(ctx: Ctx, t: number): void {
  const pk = peakAt(t);
  const cols = ['#ff5a7a', '#ffd040', '#5ad8ff', '#7aff8a', '#c87aff'];
  const n = 22;
  ctx.strokeStyle = '#1a1420';
  ctx.lineWidth = 1;
  for (let q = 0; q < n; q++) {
    const u = (q + 0.5) / n;
    const fi = u * (HEM.length - 1);
    const i = Math.min(HEM.length - 2, Math.floor(fi));
    const k = fi - i;
    const x = lerp(HEM[i][0], HEM[i + 1][0], k);
    const y = lerp(HEM[i][1], HEM[i + 1][1], k) + 4 + Math.sin(k * Math.PI) * 6;
    const col = cols[q % cols.length];
    const tw = 0.55 + 0.45 * Math.sin(t * w(TAU * 0.5) * (1 + (q % 3)) + q * 1.7);
    const a = Math.max(tw, pk * (q % 2 === Math.floor(t * 6) % 2 ? 1 : 0.4));
    glowFast(ctx, x, y + 4, 9 + a * 5, col, 0.55 * a);
    ctx.fillStyle = mix(col, '#ffffff', 0.4 * a);
    ctx.beginPath();
    ctx.ellipse(x, y + 4, 2.4, 3.4, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#2a2430';
    ctx.fillRect(x - 1.5, y - 1, 3, 2.5);
  }
}

/** Music notes floating up from behind the roof, more of them at the peak. */
function notes(ctx: Ctx, t: number): void {
  for (let q = 0; q < 5; q++) {
    const ph = (t / LOOP + q / 5) % 1;
    const x = 110 + q * 85 + Math.sin(ph * TAU * 2 + q) * 10;
    const y = 48 - ph * 70;
    const a = Math.min(1, Math.sin(ph * Math.PI) * (q % 2 === 0 ? 0.95 : 0.6 + peakAt(t) * 0.5));
    const sz = 1.3 + peakAt(t) * 0.3;
    if (a <= 0.01) continue;
    const col = ['#ff70c8', '#70d8ff', '#ffd070'][q % 3];
    ctx.globalAlpha = a;
    glowFast(ctx, x, y - 4, 16 * sz, col, 0.6);
    ctx.fillStyle = col;
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(x, y, 4.2 * sz, 3.2 * sz, -0.4, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 3.6 * sz, y - 1);
    ctx.lineTo(x + 3.6 * sz, y - 16 * sz);
    ctx.quadraticCurveTo(x + 9 * sz, y - 12 * sz, x + 10 * sz, y - 8 * sz);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

/** The party's lights washing the ceiling above the fort and the room's dark edges, the strobe on everything. */
function roomWash(ctx: Ctx, t: number): void {
  const pk = peakAt(t);
  for (const [i, L] of LIGHTS.entries()) {
    const a = t * w((TAU / LOOP) * L.sp) + L.ph;
    glowFast(ctx, 280 + Math.sin(a) * 260, 20 + i * 6, 110, L.col, 0.12 + pk * 0.12);
  }
  const st = strobeAt(t);
  if (st > 0) {
    ctx.fillStyle = rgba('#ffe0ff', st * 0.1);
    ctx.fillRect(0, 0, W, H);
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  roomWash(ctx, t);
  ctx.save();
  ctx.beginPath();
  mouth(ctx);
  ctx.clip();
  party(ctx, P, t);
  // the sheet dimmed in a soft column behind her, so she stands clear of the party's light
  ctx.globalAlpha = 0.85;
  ctx.drawImage(P.shadow, TINA.x - 80, 60, 160, 200);
  ctx.globalAlpha = 1;
  ctx.drawImage(P.inside, IN.x, IN.y);
  beam(ctx, P, t);
  tina(ctx, P, t);
  book(ctx, t);
  torch(ctx, P, t);
  ctx.restore();
  notes(ctx, t);
  fairy(ctx, t);
  // the fort's warm glow spilling out onto the rug
  glowFast(ctx, 280, SILL + 18, 130, '#ff9a40', 0.34);
}

export const TUNNELVISION_CARD: CardSceneSpec = {
  id: 'tunnelvision',
  frame: 'window',
  motion: 'moving',
  focus: { x: 286, y: 196, r: 110 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, NIGHT, 0.02, { warm: '#ffc070', cool: '#5a4ab8', a: 0.14 }),
  shade: cardVignette({ frame: 'window' }, 0.4, '#0a0614', 0.5),
};

registerCardScene(TUNNELVISION_CARD, (k) => {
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
