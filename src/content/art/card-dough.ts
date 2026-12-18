// Emergency Dough's card (Rare: a still and one idle beat; the Rare gate, ED1, Clear!). Straight down on an ambulance
// stretcher in the bay at night: on it, on a steel tray, a pizza down to its last slice, crumbs where the rest were.
// Two little pizza peels on coiled leads are the defibrillator's paddles, either side of it, the machine's screen
// flatlining at the foot of the stretcher; the ambulance's open back throws red over one corner, the bay's cold lamps
// over the rest, and the paramedics' sneakers peek in at the edges. Every few seconds the paddles whine, CLEAR: a
// white flash, the pizza jumps, three slices pop back in and the screen blips.
//
// Far to near: the bay's wet tarmac, the ambulance's corner, the stretcher, the pizza and its last slice, the machine
// and the sneakers (painted once); the paddles (a sprite that presses down) and the three slices (a sprite that pops
// in). Live: the beat (the charge, the flash, the blips).

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { type R, glowFast, groundShadow, lightPool, solid, within } from '../../art/scene/kit';
import { surface } from '../../art/scene/paint';
import { RARE_BUDGET, bump, flash, rareLive, rise, spring } from '../../art/scene/rare';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
/** The stretcher: its middle, half length, half width and angle. */
const BED = { x: 276, y: 166, hl: 300, hw: 92, a: -0.08 };
/** The pizza on its tray. */
const PIE = { x: 292, y: 168, r: 84 };
/** Where the last slice is (its middle angle); the other three are the ones that come back. */
const LAST = 2.0;
/** The paddles: where each presses (card units) and the angle its handle runs off at. */
const PADS = [
  { x: 196, y: 206, a: Math.PI * 0.84 },
  { x: 392, y: 126, a: -Math.PI * 0.14 },
];
/** The defibrillator at the stretcher's foot (its screen). */
const SCREEN = { x: 462, y: 222, w: 84, h: 48 };

// ——— the bay ———

function bay(ctx: Ctx, r: R): void {
  // wet tarmac under the bay's cold lamps: dark, speckled, sheened
  surface(ctx, r, { x: 0, y: 0, w: W, h: H }, '#2a2e3a', { vary: 0.6, cells: 5, warm: '#4a4a56', cool: '#12141e', grain: 0.6, grainKind: 'speckle', seed: 71 });
  lightPool(ctx, 300, 120, 340, 220, '#cfe4ff', 0.35, 'screen');
  // the bay's yellow hatching, worn
  ctx.save();
  ctx.strokeStyle = rgba('#e8c040', 0.55);
  ctx.lineWidth = 12;
  for (let k = 0; k < 10; k++) {
    const x = -200 + k * 80;
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.lineTo(x + 260, 0);
    ctx.stroke();
  }
  ctx.restore();
  // a puddle reflecting the lamp
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(110, 268, 90, 26, -0.1, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = rgba('#0a0c16', 0.55);
  ctx.fillRect(0, 230, 220, 70);
  lightPool(ctx, 130, 262, 50, 12, '#e0f0ff', 0.5, 'screen');
  ctx.restore();
  // the ambulance: its open back in the top-left corner, the step and bumper, chevrons, red lamps
  const amb = (p: Path2D | CanvasPath) => {
    p.moveTo(0, 0);
    p.lineTo(132, 0);
    p.lineTo(96, 58);
    p.lineTo(0, 74);
    p.closePath();
  };
  groundShadow(ctx, 50, 70, 100, 18, 0.6, '#05060a');
  solid(ctx, amb, { x: 0, y: 0, w: 132, h: 74 }, 'plastic', '#eef0f4', { line: CARD_LINE });
  within(ctx, amb, () => {
    // chevrons along its back edge, red and yellow
    for (let k = -4; k < 12; k++) {
      ctx.fillStyle = k % 2 ? '#e8283a' : '#f8d830';
      ctx.beginPath();
      ctx.moveTo(k * 22, 80);
      ctx.lineTo(k * 22 + 22, 80);
      ctx.lineTo(k * 22 + 60, 40);
      ctx.lineTo(k * 22 + 38, 40);
      ctx.fill();
    }
    // the open doorway, lit red from inside
    ctx.fillStyle = '#3a0a12';
    ctx.fillRect(0, 0, 120, 30);
    lightPool(ctx, 50, 10, 70, 30, '#ff4050', 0.6, 'screen');
  });
  // its step: ribbed metal
  solid(ctx, (p) => {
    p.moveTo(0, 70);
    p.lineTo(96, 56);
    p.lineTo(104, 68);
    p.lineTo(0, 86);
    p.closePath();
  }, { x: 0, y: 56, w: 104, h: 30 }, 'chrome', '#9aa0ac', { line: CARD_LINE * 0.8 });
  // red lamps on its corner and their red over the tarmac
  glowFast(ctx, 118, 10, 14, '#ff3040', 1);
  glowFast(ctx, 118, 10, 5, '#ffffff', 1);
  lightPool(ctx, 90, 60, 200, 130, '#ff2a3a', 0.28, 'screen');
}

// ——— the stretcher ———

function bedPath(p: Path2D | CanvasPath, grow = 0): void {
  p.roundRect(-BED.hl - grow, -BED.hw - grow, (BED.hl + grow) * 2, (BED.hw + grow) * 2, 26 + grow);
}

function stretcher(ctx: Ctx, r: R): void {
  ctx.save();
  ctx.translate(BED.x, BED.y);
  ctx.rotate(BED.a);
  // its shadow on the tarmac, then the frame's rails
  groundShadow(ctx, 14, 16, BED.hl * 0.96, BED.hw * 1.05, 0.6, '#05060a');
  solid(ctx, (p) => bedPath(p, 10), { x: -BED.hl - 10, y: -BED.hw - 10, w: (BED.hl + 10) * 2, h: (BED.hw + 10) * 2 }, 'chrome', '#b8c0cc', { line: CARD_LINE });
  // the mattress: a blue vinyl pad, quilted
  solid(ctx, (p) => bedPath(p), { x: -BED.hl, y: -BED.hw, w: BED.hl * 2, h: BED.hw * 2 }, 'rubber', '#3a6ab8', { line: CARD_LINE * 0.9 });
  within(ctx, (p) => bedPath(p), () => {
    ctx.strokeStyle = rgba('#1a3a70', 0.6);
    ctx.lineWidth = 2;
    for (let k = -3; k <= 3; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 76, -BED.hw);
      ctx.lineTo(k * 76, BED.hw);
      ctx.stroke();
    }
    ctx.strokeStyle = rgba('#a8c8ff', 0.3);
    ctx.lineWidth = 1;
    for (let k = -3; k <= 3; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 76 + 3, -BED.hw);
      ctx.lineTo(k * 76 + 3, BED.hw);
      ctx.stroke();
    }
    // the sheet: white, creased, over the middle
    solid(ctx, (p) => p.roundRect(-BED.hl + 70, -BED.hw + 8, BED.hl * 1.6, BED.hw * 2 - 16, 10), { x: -BED.hl + 70, y: -BED.hw + 8, w: BED.hl * 1.6, h: BED.hw * 2 - 16 }, 'knit', '#4aa0b0', { line: 1.4 });
    for (let k = 0; k < 9; k++) {
      const x = -BED.hl + 90 + r() * BED.hl * 1.5;
      ctx.strokeStyle = rgba('#1a5060', 0.45);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, -BED.hw + 10);
      ctx.quadraticCurveTo(x + (r() - 0.5) * 40, 0, x + (r() - 0.5) * 30, -BED.hw + 30 + r() * 40);
      ctx.stroke();
    }
  });
  // a pillow at its head, dented
  solid(ctx, (p) => p.roundRect(-BED.hl + 12, -BED.hw + 14, 66, BED.hw * 2 - 28, 22), { x: -BED.hl + 12, y: -BED.hw + 14, w: 66, h: BED.hw * 2 - 28 }, 'plush', '#f4f6fa', { line: CARD_LINE * 0.8 });
  // the straps across it: orange webbing with buckles
  for (const sx of [-110, 196]) {
    solid(ctx, (p) => p.rect(sx, -BED.hw - 12, 22, BED.hw * 2 + 24), { x: sx, y: -BED.hw - 12, w: 22, h: BED.hw * 2 + 24 }, 'canvas', '#f07a20', { line: 1.6 });
    solid(ctx, (p) => p.roundRect(sx - 3, -10, 28, 20, 3), { x: sx - 3, y: -10, w: 28, h: 20 }, 'chrome', '#c8ccd4', { line: 1.4 });
  }
  ctx.restore();
}

// ——— the pizza ———

/** A slice of the pizza from above: the wedge from `a0` to `a1` at the pizza's middle, sauce, cheese, pepperoni, the
 *  crust's rim. */
function wedge(ctx: Ctx, r: R, a0: number, a1: number, shrink = 1.5): void {
  const { x, y, r: R0 } = PIE;
  const m = (a0 + a1) / 2;
  const ox = Math.cos(m) * shrink;
  const oy = Math.sin(m) * shrink;
  const path = (p: Path2D | CanvasPath) => {
    p.moveTo(x + ox, y + oy);
    p.arc(x + ox, y + oy, R0, a0, a1);
    p.closePath();
  };
  solid(ctx, path, { x: x - R0, y: y - R0, w: R0 * 2, h: R0 * 2 }, 'skin', '#e0a85a', { line: CARD_LINE * 0.8 });
  within(ctx, path, () => {
    ctx.fillStyle = '#c8381e';
    ctx.beginPath();
    ctx.arc(x + ox, y + oy, R0 * 0.84, 0, Math.PI * 2);
    ctx.fill();
    // cheese in melted pools
    for (let k = 0; k < 7; k++) {
      const a = a0 + r() * (a1 - a0);
      const d = R0 * (0.15 + r() * 0.6);
      ctx.fillStyle = mix('#fff2c0', '#f8d880', r());
      ctx.beginPath();
      ctx.ellipse(x + ox + Math.cos(a) * d, y + oy + Math.sin(a) * d, 9 + r() * 6, 7 + r() * 5, r() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // pepperoni
    for (let k = 0; k < 2; k++) {
      const a = a0 + (0.3 + k * 0.4) * (a1 - a0);
      const d = R0 * (0.35 + k * 0.25);
      const px = x + ox + Math.cos(a) * d;
      const py = y + oy + Math.sin(a) * d;
      ctx.fillStyle = '#a82418';
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba('#ff9a80', 0.55);
      ctx.beginPath();
      ctx.arc(px - 2, py - 2, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // basil
    ctx.fillStyle = '#3a8a3a';
    const ba = m + 0.1;
    ctx.beginPath();
    ctx.ellipse(x + ox + Math.cos(ba) * R0 * 0.55, y + oy + Math.sin(ba) * R0 * 0.55, 6, 3, ba, 0, Math.PI * 2);
    ctx.fill();
    // the lamps' sheen on the cheese
    lightPool(ctx, x - R0 * 0.3, y - R0 * 0.4, R0 * 0.7, R0 * 0.5, '#ffffff', 0.25, 'screen');
  });
  // the crust's rim: puffed, browned
  ctx.strokeStyle = '#c07a34';
  ctx.lineWidth = 9;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.arc(x + ox, y + oy, R0 - 5, a0 + 0.02, a1 - 0.02);
  ctx.stroke();
  ctx.strokeStyle = rgba('#ffd8a0', 0.8);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(x + ox, y + oy, R0 - 7, a0 + 0.06, a1 - 0.06);
  ctx.stroke();
  ctx.strokeStyle = rgba('#2a1208', 0.9);
  ctx.lineWidth = CARD_LINE * 0.8;
  ctx.beginPath();
  path(ctx);
  ctx.stroke();
}

/** The steel tray on the sheet, crumbs and a smear of sauce where three slices were, and the last slice. */
function tray(ctx: Ctx, r: R): void {
  const { x, y, r: R0 } = PIE;
  groundShadow(ctx, x + 6, y + 8, R0 + 12, R0 * 0.9, 0.45, '#1a2440');
  // a round wooden pizza board with its handle
  solid(ctx, (p) => p.roundRect(x - 14, y - R0 - 44, 28, 40, 8), { x: x - 14, y: y - R0 - 44, w: 28, h: 40 }, 'wood', '#b07840', { line: CARD_LINE });
  solid(ctx, (p) => p.arc(x, y, R0 + 12, 0, Math.PI * 2), { x: x - R0 - 12, y: y - R0 - 12, w: R0 * 2 + 24, h: R0 * 2 + 24 }, 'wood', '#c88a50', { line: CARD_LINE });
  // where the pizza was: a greasy round, the knife's cuts across it, a smear of sauce, crumbs
  ctx.fillStyle = rgba('#8a4a1a', 0.35);
  ctx.beginPath();
  ctx.arc(x, y, R0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rgba('#5a2a0a', 0.55);
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.arc(x, y, R0 - 2, 0, Math.PI * 2);
  for (let k = 0; k < 4; k++) {
    const a = LAST + Math.PI / 4 + (k * Math.PI) / 2;
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * R0, y + Math.sin(a) * R0);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = rgba('#b8301a', 0.4);
  ctx.beginPath();
  ctx.ellipse(x + 14, y - 10, 30, 16, 0.6, 0, Math.PI * 2);
  ctx.fill();
  for (let k = 0; k < 40; k++) {
    const a = r() * Math.PI * 2;
    const d = r() * R0;
    ctx.fillStyle = mix('#a8642a', '#f0c070', r());
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 1 + r() * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  wedge(ctx, r, LAST - Math.PI / 4, LAST + Math.PI / 4);
}

/** The three slices that come back. */
function slices(ctx: Ctx, r: R): void {
  for (let k = 1; k < 4; k++) {
    const m = LAST + (k * Math.PI) / 2;
    wedge(ctx, r, m - Math.PI / 4, m + Math.PI / 4);
  }
}

// ——— the machine, the sneakers ———

function machine(ctx: Ctx): void {
  const { x, y, w, h } = SCREEN;
  groundShadow(ctx, x + w / 2 + 8, y + h + 20, w * 0.7, 18, 0.55, '#05060a');
  solid(ctx, (p) => p.roundRect(x - 14, y - 14, w + 40, h + 64, 10), { x: x - 14, y: y - 14, w: w + 40, h: h + 64 }, 'plastic', '#f0d040', { line: CARD_LINE });
  solid(ctx, (p) => p.roundRect(x, y, w, h, 4), { x, y, w, h }, 'plastic', '#0e1a14', { line: 1.6 });
  // the flat line, and its glow
  ctx.strokeStyle = '#40ff90';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 4, y + h * 0.6);
  ctx.lineTo(x + w - 4, y + h * 0.6);
  ctx.stroke();
  glowFast(ctx, x + w / 2, y + h * 0.6, 40, '#40ff90', 0.2);
  ctx.fillStyle = '#ff4050';
  ctx.font = 'bold 13px Fredoka, sans-serif';
  ctx.fillText('0 bpm', x + 6, y + 15);
  // its dials and the big red button
  for (let k = 0; k < 2; k++) {
    solid(ctx, (p) => p.arc(x + 14 + k * 28, y + h + 22, 9, 0, Math.PI * 2), { x: x + 5 + k * 28, y: y + h + 13, w: 18, h: 18 }, 'plastic', '#3a3a44', { line: 1.4 });
  }
  solid(ctx, (p) => p.arc(x + w - 6, y + h + 24, 12, 0, Math.PI * 2), { x: x + w - 18, y: y + h + 12, w: 24, h: 24 }, 'plastic', '#e8283a', { line: 1.6 });
}

/** A sneaker seen from above, its toe in at the picture's edge: rubber toe cap, laces, a stripe. */
function sneaker(ctx: Ctx, x: number, y: number, a: number, col: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  groundShadow(ctx, 6, 8, 40, 22, 0.5, '#05060a');
  const shoe = (p: Path2D | CanvasPath) => {
    p.moveTo(-70, -20);
    p.lineTo(10, -22);
    p.bezierCurveTo(46, -22, 50, 20, 10, 22);
    p.lineTo(-70, 20);
    p.closePath();
  };
  solid(ctx, shoe, { x: -70, y: -22, w: 120, h: 44 }, 'canvas', col, { line: CARD_LINE });
  solid(ctx, (p) => {
    p.moveTo(8, -20);
    p.bezierCurveTo(44, -20, 44, 20, 8, 20);
    p.quadraticCurveTo(20, 0, 8, -20);
  }, { x: 8, y: -20, w: 36, h: 40 }, 'rubber', '#f4f4f0', { line: 1.4 });
  ctx.strokeStyle = '#f8f8f8';
  ctx.lineWidth = 2.4;
  for (let k = 0; k < 4; k++) {
    ctx.beginPath();
    ctx.moveTo(-50 + k * 12, -8);
    ctx.lineTo(-44 + k * 12, 8);
    ctx.moveTo(-44 + k * 12, -8);
    ctx.lineTo(-50 + k * 12, 8);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#ffffff', 0.85);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-60, 16);
  ctx.quadraticCurveTo(-20, 4, 0, 18);
  ctx.stroke();
  ctx.restore();
}

function scene(ctx: Ctx, r: R): void {
  bay(ctx, r);
  // the paramedics' toes in at the top edge and the bottom left, the sneakers' ends only
  sneaker(ctx, 352, 8, Math.PI / 2 + 0.12, '#2a3a5a');
  sneaker(ctx, 412, 4, Math.PI / 2 - 0.05, '#2a3a5a');
  sneaker(ctx, 150, 298, -Math.PI / 2 + 0.1, '#5a2a3a');
  stretcher(ctx, r);
  tray(ctx, r);
  machine(ctx);
  // the leads from the machine, coiled, to where the paddles' handles will be
  ctx.save();
  ctx.lineCap = 'round';
  for (const [i, pd] of PADS.entries()) {
    const hx = pd.x + Math.cos(pd.a) * 112;
    const hy = pd.y + Math.sin(pd.a) * 112;
    const sx = SCREEN.x + (i ? 70 : 10);
    const sy = SCREEN.y - 12;
    for (const [col, w] of [['#0a0a10', 5], ['#5a5e6a', 3]] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      const n = 40;
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const bx = sx + (hx - sx) * t + Math.sin(t * Math.PI) * (i ? 50 : -30);
        const by = sy + (hy - sy) * t + Math.sin(t * Math.PI) * 40;
        const cx = bx + Math.cos(t * 40) * 4;
        const cy = by + Math.sin(t * 40) * 4;
        if (k) ctx.lineTo(cx, cy);
        else ctx.moveTo(cx, cy);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
  // the bay's cold light over the middle
  lightPool(ctx, PIE.x, PIE.y, 200, 140, '#e8f4ff', 0.18, 'screen');
}

// ——— the paddles ———

/** A pizza peel as a defibrillator paddle: a round wooden blade pressed to the tray's rim, its handle running off with
 *  a red grip and a thumb button. */
function peel(ctx: Ctx, r: R, x: number, y: number, a: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  groundShadow(ctx, 10, 12, 44, 30, 0.55, '#0a0e20');
  // the handle: long, turned wood, a red rubber grip with the yellow shock button, the lead out of its end
  solid(ctx, (p) => p.roundRect(30, -7, 84, 14, 6), { x: 30, y: -7, w: 84, h: 14 }, 'wood', '#c08a50', { line: CARD_LINE * 0.8 });
  solid(ctx, (p) => p.roundRect(76, -10, 42, 20, 8), { x: 76, y: -10, w: 42, h: 20 }, 'rubber', '#d8283a', { line: CARD_LINE * 0.8 });
  solid(ctx, (p) => p.arc(88, 0, 5, 0, Math.PI * 2), { x: 83, y: -5, w: 10, h: 10 }, 'plastic', '#f8d830', { line: 1 });
  // the blade: a wide flat paddle of pale wood, square-fronted, rounded at the shoulders, grain along it
  const blade = (p: Path2D | CanvasPath) => {
    p.moveTo(-42, -34);
    p.lineTo(4, -34);
    p.quadraticCurveTo(30, -34, 34, -10);
    p.lineTo(36, -6);
    p.lineTo(36, 6);
    p.lineTo(34, 10);
    p.quadraticCurveTo(30, 34, 4, 34);
    p.lineTo(-42, 34);
    p.quadraticCurveTo(-46, 0, -42, -34);
    p.closePath();
  };
  solid(ctx, blade, { x: -46, y: -34, w: 82, h: 68 }, 'wood', '#e4b878', { line: CARD_LINE });
  within(ctx, blade, () => {
    ctx.strokeStyle = rgba('#8a5a2a', 0.3);
    ctx.lineWidth = 1;
    for (let k = 0; k < 10; k++) {
      const yy = -30 + k * 6.5 + (r() - 0.5) * 2;
      ctx.beginPath();
      ctx.moveTo(-46, yy);
      ctx.bezierCurveTo(-10, yy + (r() - 0.5) * 4, 10, yy + (r() - 0.5) * 4, 36, yy * 0.8);
      ctx.stroke();
    }
    // flour on it, and a scorch from the last shock
    ctx.fillStyle = rgba('#fffaf0', 0.35);
    ctx.beginPath();
    ctx.ellipse(-14, 4, 22, 16, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba('#3a2010', 0.25);
    ctx.beginPath();
    ctx.ellipse(-30, -6, 8, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  // a steel collar where the blade meets the handle
  solid(ctx, (p) => p.roundRect(30, -9, 10, 18, 2), { x: 30, y: -9, w: 10, h: 18 }, 'chrome', '#c8d0dc', { line: 1.4 });
  ctx.restore();
}


export const DOUGH_CARD: CardSceneSpec = {
  id: 'dough',
  frame: 'window',
  motion: 'idle',
  focus: { x: 292, y: 164, r: 112 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'bay', draw: (ctx, r) => scene(ctx, r) },
    { id: 'slices', motion: 'sprite', liveOnly: true, box: { x: PIE.x - PIE.r - 4, y: PIE.y - PIE.r - 4, w: PIE.r * 2 + 8, h: PIE.r * 2 + 8 }, draw: (ctx, r) => slices(ctx, r) },
    { id: 'padL', motion: 'sprite', box: { x: 84, y: 150, w: 172, h: 120 }, draw: (ctx, r) => peel(ctx, r, PADS[0].x, PADS[0].y, PADS[0].a) },
    { id: 'padR', motion: 'sprite', box: { x: 340, y: 46, w: 172, h: 122 }, draw: (ctx, r) => peel(ctx, r, PADS[1].x, PADS[1].y, PADS[1].a) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#eef6ff', 0.04, { warm: '#ff8090', cool: '#80a8e0', a: 0.1 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#04060e', 0.65),
};

/** The beat's length (s): its ramps at the edges are 0.1 s of it. */
const DUR = 2.8;

registerCardScene(
  DOUGH_CARD,
  rareLive({
    loop: 5.6,
    at: 2.4,
    dur: DUR,
    sprites: { slices: 0, padL: 1, padR: 1 },
    setup(k) {
      const sl = k.sprite('slices');
      const pads = [k.sprite('padL'), k.sprite('padR')];
      sl.pivot = [PIE.x, PIE.y];
      pads.forEach((p, i) => (p.pivot = [PADS[i].x, PADS[i].y]));
      let u0 = -1;
      /** The shock, in the beat. */
      const HIT = 0.22;
      return {
        beat(u) {
          u0 = u;
          // the paddles lift as they charge, then slam down on the shock and ease back
          const charge = Math.min(1, u / HIT);
          const after = Math.max(0, (u - HIT) / (1 - HIT));
          const s = u < HIT ? 1 + 0.06 * charge : 1 + 0.06 * (1 - Math.min(1, after * 12)) - 0.04 * bump(after, 0.04) * (after < 0.2 ? 1 : 0);
          for (const p of pads) p.scaleX = p.scaleY = s;
          // the three slices pop in just after, spring, then fade at the end so the loop comes round to the last slice
          const pop = Math.max(0, (u - HIT - 0.03) / (1 - HIT - 0.03));
          if (pop <= 0) {
            sl.alpha = 0;
            return;
          }
          // they grow in from nothing, overshoot and settle with a wobble
          const g = Math.min(1, pop * 2.2);
          sl.scaleX = sl.scaleY = g < 0.25 ? (g / 0.25) * 1.12 : 1 + 0.12 * spring((g - 0.25) / 0.75, 3, 0);
          sl.alpha = pop > 0.82 ? Math.max(0, 1 - (pop - 0.82) / 0.18) : 1;
        },
        rest() {
          u0 = -1;
          sl.scaleX = sl.scaleY = 1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // the charge: a whine of blue light building on both peels
          if (u < HIT) {
            const c = u / HIT;
            // (on over the beat's first 0.1 s)
            const on = rise(u, 0.1 / DUR);
            for (const p of PADS) glowFast(ctx, p.x, p.y, 20 + c * 30, '#9ad0ff', on * (0.3 + c * 0.5 * (0.8 + 0.2 * Math.sin(u * 200))));
            return;
          }
          // CLEAR: the flash over everything, an arc between the peels through the pizza
          const f = flash((u - HIT) / (1 - HIT), 0.18);
          if (f > 0) {
            ctx.fillStyle = rgba('#f4faff', 0.75 * f);
            ctx.fillRect(0, 0, W, H);
            glowFast(ctx, PIE.x, PIE.y, 150, '#ffffff', f);
          }
          // the screen blips: a heartbeat trace running across
          const t = Math.max(0, (u - HIT - 0.1) / (1 - HIT - 0.1));
          if (t > 0) {
            const { x, y, w, h } = SCREEN;
            // (it fades over the beat's last tenth, back to the still's flat line, so the loop has no pop)
            const fade = Math.min(1, (1 - u) / 0.1);
            ctx.save();
            ctx.globalAlpha = fade;
            ctx.beginPath();
            ctx.rect(x + 2, y + 2, w - 4, h - 4);
            ctx.clip();
            ctx.fillStyle = '#0e1a14';
            ctx.fillRect(x, y, w, h);
            ctx.strokeStyle = '#60ffa0';
            ctx.lineWidth = 2;
            ctx.beginPath();
            const end = Math.min(1, t * 1.6);
            for (let i = 0; i <= 60; i++) {
              const q = i / 60;
              if (q > end) break;
              const ph = (q * 2.5) % 1;
              const yy = ph > 0.4 && ph < 0.46 ? -18 : ph > 0.46 && ph < 0.52 ? 10 : ph > 0.55 && ph < 0.62 ? -4 : 0;
              const px = x + 4 + q * (w - 8);
              if (i) ctx.lineTo(px, y + h * 0.6 + yy);
              else ctx.moveTo(px, y + h * 0.6 + yy);
            }
            ctx.stroke();
            ctx.fillStyle = '#60ffa0';
            ctx.font = 'bold 9px Fredoka, sans-serif';
            ctx.fillText('♥ 72', x + 6, y + 13);
            ctx.restore();
            glowFast(ctx, x + w / 2, y + h * 0.6, 50, '#40ff90', 0.35 * (1 - t * 0.5) * fade);
          }
        },
      };
    },
  }),
);
