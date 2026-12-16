// Pawn Shop's card (Rare: a still and one idle beat; selling run 3, 2026-12-16, the gate's PS3, the cradle). The card
// lets you sell twice a shop where you could sell once, so: the pawnbroker's own sign, its three gilded balls, hangs
// from its wrought-iron bracket over the shop door on a wet night, and the three balls are a Newton's cradle. The near
// one has struck, CLACK, and the far one has flown out; every few seconds it swings back, CLACK, the near one flies out
// and back, CLACK, and the far one is out again: two sales where there was one.
//
// Lit with the kit's lighting pass (keyLight): the one light is the shop's window below the sign, warm gold, throwing
// its light up onto the balls (their undersides blazing) and the bracket; the street falls away into a navy night, a
// street lamp far off to the right the cool fill on the balls' tops. A few streaks of rain catch the window's light; the
// wet sill at the bottom mirrors the gold.
//
// Far to near: the night (the far roofs, the lamp, the rain), the pier the bracket comes out of, the bracket, the
// middle ball, the window's top with its gilded lettering and the sill (all still); the near ball and the far ball
// (sprites that swing on the bar), the far ball's swing trail (a sprite the beat hides). Live: the clacks (top).

import { CARD_LINE, type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type R, glowAt, glowFast, solid } from '../../art/scene/kit';
import { surface } from '../../art/scene/paint';
import { RARE_BUDGET, flash, rareLive } from '../../art/scene/rare';
import { texture } from '../../art/scene/texture';
import { GOLD, GOLD_COL, twinkle } from '../../art/scene/treasure';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#06060e';
/** The bracket's bar (its y) and where each ball hangs from it; the rods' length to the balls' centres; their radius. */
const BAR = 46;
const ROD = 112;
const RAD = 44;
const XS = [188, 276, 364] as const;
const BY = BAR + ROD;
/** How far the far ball is out in the still (radians from hanging), and how far the near one goes out in the beat. */
const OUT = 0.5;
/** The window below: its top edge and the sill. */
const WIN = { top: 226, sill: 282, x0: 26, x1: 540 };

/** The one light: the shop's window under the sign, warm gold. */
const L = keyLight({ x: 300, y: 262, col: '#ffb04a', reach: 240, dark: '#050817', fill: '#2a3a72', hot: '#fff2d0' });
/** The street lamp far off to the right: a cool rim on the balls' tops. */
const LAMP = { x: 560, y: 20, col: '#8aa8ff', a: 0.45, reach: 520, rim: 0.8, rimW: 2.5 };

type P = Path2D | CanvasRenderingContext2D;

// ——— the night ———

function night(ctx: Ctx, r: R): void {
  // the sky over the street: navy, lighter low towards the town's glow
  const g = ctx.createLinearGradient(0, 0, 0, WIN.top);
  g.addColorStop(0, '#0a1030');
  g.addColorStop(0.7, '#1c2650');
  g.addColorStop(1, '#2c3058');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, WIN.top + 10);
  // the far side's roofs and chimneys, a lit window or two
  ctx.fillStyle = '#0c1028';
  ctx.beginPath();
  ctx.moveTo(0, WIN.top);
  let x = 0;
  while (x < W + 40) {
    const w = 50 + r() * 60;
    const top = 150 + r() * 40;
    ctx.lineTo(x, top + 14);
    ctx.lineTo(x + w * 0.5, top);
    ctx.lineTo(x + w, top + 14);
    if (r() < 0.5) {
      ctx.lineTo(x + w * 0.8, top + 10);
      ctx.lineTo(x + w * 0.8, top - 12);
      ctx.lineTo(x + w * 0.9, top - 12);
      ctx.lineTo(x + w * 0.9, top + 12);
    }
    x += w;
  }
  ctx.lineTo(W + 40, WIN.top);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 6; i++) {
    const wx = 70 + i * 86 + r() * 20;
    const wy = 186 + r() * 22;
    ctx.fillStyle = rgba(i % 2 ? '#ffc870' : '#ffe0a0', 0.6);
    ctx.fillRect(wx, wy, 9, 12);
    glowAt(ctx, wx + 4, wy + 6, 14, '#ffb060', 0.15);
  }
  // the street lamp far off to the right: its glow in the wet air
  glowAt(ctx, 528, 34, 120, '#7a98ff', 0.28);
  glowAt(ctx, 528, 34, 26, '#e0eaff', 0.7);
  ctx.fillStyle = '#0a0e22';
  ctx.fillRect(526, 40, 4, 200);
  // rain: fine streaks, more of them in the light
  ctx.lineCap = 'round';
  for (let i = 0; i < 160; i++) {
    const rx = r() * W;
    const ry = r() * (WIN.top - 10);
    const lit = Math.max(0, 1 - Math.hypot(rx - L.x, ry - L.y) / 300);
    ctx.strokeStyle = rgba(lit > 0.2 ? '#ffd8a0' : '#9ab0e0', 0.15 + lit * 0.35);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 3, ry + 12 + r() * 8);
    ctx.stroke();
  }
}

/** The pier the bracket comes out of: brick, wet, lit from below on its face by the window. */
function pier(ctx: Ctx, r: R): void {
  const box = { x: 0, y: 0, w: 70, h: WIN.top };
  L.lit(ctx, box, (c) => {
    surface(c, r, box, '#5a3a36', { vary: 0.5, cells: 3, seed: 5 });
    c.strokeStyle = rgba('#1a0c0a', 0.75);
    c.lineWidth = 1.4;
    for (let y = 8, row = 0; y < WIN.top; y += 15, row++) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(70, y);
      c.stroke();
      for (let bx = row % 2 ? 0 : 18; bx < 70; bx += 36) {
        c.beginPath();
        c.moveTo(bx, y);
        c.lineTo(bx, y + 15);
        c.stroke();
      }
    }
    texture(c, 'stone', (q) => q.rect(0, 0, 70, WIN.top), box, { scale: 60, alpha: 0.35, map: 'c' });
    // wet: streaks of shine down its face
    for (let i = 0; i < 8; i++) {
      c.fillStyle = rgba('#c0c8ff', 0.08);
      c.fillRect(6 + r() * 58, r() * 100, 2, 60 + r() * 80);
    }
  }, { a: 0.9, rim: 0.8, rimW: 3, shadeK: 0.7, also: [{ ...LAMP, a: 0.2 }] });
  ctx.strokeStyle = INK;
  ctx.lineWidth = CARD_LINE;
  ctx.beginPath();
  ctx.moveTo(70, 0);
  ctx.lineTo(70, WIN.top);
  ctx.stroke();
}

/** The bracket: a wall plate on the pier, an iron bar out over the street with a scrolled brace under it, a finial. */
function bracket(ctx: Ctx): void {
  const box = { x: 50, y: 10, w: 430, h: 110 };
  L.lit(ctx, box, (c) => {
    // the wall plate
    solid(c, (p) => p.rect(56, 18, 22, 92), { x: 56, y: 18, w: 22, h: 92 }, 'iron', '#3a3a46', { line: CARD_LINE, ink: INK, depth: 0 });
    for (const y of [28, 98]) {
      c.fillStyle = '#8a8a9a';
      c.beginPath();
      c.arc(67, y, 3, 0, TAU);
      c.fill();
    }
    // the bar
    solid(c, (p) => p.rect(70, BAR - 7, 380, 12), { x: 70, y: BAR - 7, w: 380, h: 12 }, 'iron', '#3e3e4c', { line: CARD_LINE, ink: INK, depth: 0 });
    // the scrolled brace under it: a sweeping curve from the plate's foot up to the bar, curling into scrolls
    c.strokeStyle = '#2a2a36';
    c.lineCap = 'round';
    for (const [w, col] of [
      [8, INK],
      [5, '#4a4a5a'],
    ] as const) {
      c.lineWidth = w;
      c.strokeStyle = col;
      c.beginPath();
      c.moveTo(76, 104);
      c.bezierCurveTo(110, 104, 150, 80, 168, BAR + 6);
      c.moveTo(112, 92);
      c.bezierCurveTo(118, 70, 100, 62, 92, 72);
      c.bezierCurveTo(86, 80, 96, 88, 102, 82);
      c.moveTo(150, BAR + 8);
      c.bezierCurveTo(140, BAR + 26, 124, BAR + 20, 128, BAR + 12);
      c.stroke();
    }
    // the finial at the bar's end: a gilded spear tip
    c.save();
    c.translate(452, BAR - 1);
    solid(c, (p) => {
      p.moveTo(0, -7);
      p.quadraticCurveTo(14, -6, 24, 0);
      p.quadraticCurveTo(14, 6, 0, 7);
      p.closePath();
    }, { x: 0, y: -8, w: 26, h: 16 }, GOLD, GOLD_COL.body, { line: CARD_LINE * 0.8, ink: GOLD_COL.ink, depth: 0 });
    c.restore();
    // the hangers: a gilded eye on the bar for each rod
    for (const x of XS) {
      c.fillStyle = GOLD_COL.body;
      c.strokeStyle = GOLD_COL.ink;
      c.lineWidth = 1.4;
      c.beginPath();
      c.arc(x, BAR + 6, 5, 0, TAU);
      c.fill();
      c.stroke();
    }
  }, { a: 1.1, rim: 0.9, rimW: 2.5, shadeK: 0.8, also: [{ ...LAMP }] });
}

/** One ball on its rod, hanging from (hx, BAR) at angle `ang` (0 straight down; + out to the right). */
function ball(ctx: Ctx, hx: number, ang: number): void {
  const bx = hx + Math.sin(ang) * ROD;
  const by = BAR + Math.cos(ang) * ROD;
  const box = { x: Math.min(hx, bx) - RAD - 10, y: BAR - 4, w: Math.abs(bx - hx) + RAD * 2 + 20, h: by - BAR + RAD + 14 };
  L.lit(ctx, box, (c) => {
    // the rod: a gilded stem, the cap where it meets the ball
    c.save();
    c.translate(hx, BAR + 6);
    c.rotate(-ang);
    solid(c, (p) => p.rect(-2.5, 0, 5, ROD - RAD - 6), { x: -3, y: 0, w: 6, h: ROD - RAD }, GOLD, GOLD_COL.lo, { line: CARD_LINE * 0.6, ink: GOLD_COL.ink, depth: 0 });
    solid(c, (p) => {
      p.moveTo(-9, ROD - RAD - 2);
      p.lineTo(9, ROD - RAD - 2);
      p.lineTo(5, ROD - RAD - 12);
      p.lineTo(-5, ROD - RAD - 12);
      p.closePath();
    }, { x: -10, y: ROD - RAD - 13, w: 20, h: 12 }, GOLD, GOLD_COL.body, { line: CARD_LINE * 0.6, ink: GOLD_COL.ink, depth: 0 });
    c.restore();
    // the ball: gilded and polished, a sphere: deep amber in its middle, the night's navy mirrored round its top, the
    // window's gold blazing up round its underside
    const path = (p: P) => p.arc(bx, by, RAD, 0, TAU);
    const bb = { x: bx - RAD, y: by - RAD, w: RAD * 2, h: RAD * 2 };
    solid(c, path, bb, GOLD, '#d8962a', { line: CARD_LINE, ink: GOLD_COL.ink, depth: 0 });
    c.save();
    c.beginPath();
    path(c);
    c.clip();
    const body = c.createRadialGradient(bx - RAD * 0.25, by + RAD * 0.35, RAD * 0.1, bx, by, RAD * 1.05);
    body.addColorStop(0, '#ffd870');
    body.addColorStop(0.45, '#d8901e');
    body.addColorStop(0.8, '#8a4a08');
    body.addColorStop(1, '#4a2402');
    c.globalAlpha = 0.8;
    c.fillStyle = body;
    c.fillRect(bb.x, bb.y, bb.w, bb.h);
    c.globalAlpha = 1;
    // the sky mirrored over its crown: a navy cap, the roofs' dark line bent round under it
    const sky = c.createLinearGradient(0, by - RAD, 0, by - RAD * 0.05);
    sky.addColorStop(0, rgba('#1a2250', 0.75));
    sky.addColorStop(1, rgba('#1a2250', 0));
    c.fillStyle = sky;
    c.fillRect(bb.x, by - RAD, bb.w, RAD);
    c.strokeStyle = rgba('#2a1404', 0.55);
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(bx, by - RAD * 0.02, RAD * 0.98, RAD * 0.2, 0, Math.PI * 1.05, Math.PI * 1.95);
    c.stroke();
    // the window's light blazing round its underside, its glazing bars mirrored dark in the blaze
    const lo = c.createRadialGradient(bx, by + RAD * 1.1, RAD * 0.2, bx, by + RAD * 0.9, RAD * 0.95);
    lo.addColorStop(0, rgba('#fff2c0', 0.95));
    lo.addColorStop(0.5, rgba('#ffc048', 0.55));
    lo.addColorStop(1, rgba('#ffc048', 0));
    c.fillStyle = lo;
    c.fillRect(bb.x, by, bb.w, RAD);
    c.strokeStyle = rgba('#3a1a04', 0.5);
    c.lineWidth = 1.6;
    for (const k of [-0.45, 0.35]) {
      c.beginPath();
      c.moveTo(bx + k * RAD, by + RAD * 0.5);
      c.quadraticCurveTo(bx + k * RAD * 1.15, by + RAD * 0.8, bx + k * RAD * 0.9, by + RAD);
      c.stroke();
    }
    // the far street mirrored across its middle as a dark horizon band (polished metal, not glass)
    const hb = c.createLinearGradient(0, by - RAD * 0.12, 0, by + RAD * 0.22);
    hb.addColorStop(0, rgba('#2a1404', 0));
    hb.addColorStop(0.45, rgba('#2a1404', 0.6));
    hb.addColorStop(1, rgba('#2a1404', 0));
    c.fillStyle = hb;
    c.fillRect(bb.x, by - RAD * 0.12, bb.w, RAD * 0.34);
    // the hammered gilding: a fine mottle
    for (let i = 0; i < 30; i++) {
      const a2 = (i * 2.39996) % TAU;
      const d = RAD * Math.sqrt((i + 0.5) / 30) * 0.95;
      c.fillStyle = rgba(i % 2 ? '#fff0b0' : '#5a2a04', 0.14);
      c.beginPath();
      c.arc(bx + Math.cos(a2) * d, by + Math.sin(a2) * d, 4, 0, TAU);
      c.fill();
    }
    c.restore();
  }, { a: 1.5, rim: 1, rimW: 4, shadeK: 0.9, also: [{ ...LAMP, rim: 1 }] });
  // the hot underside from the window, and a cool lamp spark on the top
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#ffd080', 0.9);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(bx, by, RAD - 2, Math.PI * 0.2, Math.PI * 0.8);
  ctx.stroke();
  ctx.fillStyle = rgba('#fff6e0', 0.8);
  ctx.beginPath();
  ctx.ellipse(bx - RAD * 0.35, by - RAD * 0.5, RAD * 0.16, RAD * 0.08, -0.6, 0, TAU);
  ctx.fill();
  ctx.restore();
  // a sharp specular: the lamp, a hard white point with a short streak
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba('#ffffff', 0.95);
  ctx.beginPath();
  ctx.ellipse(bx + RAD * 0.4, by - RAD * 0.45, 4.5, 2.4, -0.6, 0, TAU);
  ctx.fill();
  ctx.restore();
  twinkle(ctx, bx + RAD * 0.42, by - RAD * 0.42, 11, 0.9, 0.2, '#e8f0ff');

}

/** The far ball's swing: arcs of motion behind it and a spark where it was struck off the middle one. */
function trail(ctx: Ctx): void {
  const hx = XS[2];
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const rr = ROD + RAD * (0.6 - i * 0.6);
    ctx.strokeStyle = rgba('#ffe0a0', 0.55 - i * 0.12);
    ctx.lineWidth = 2.4 - i * 0.5;
    ctx.beginPath();
    ctx.arc(hx, BAR, rr, Math.PI / 2 - OUT + 0.1, Math.PI / 2 - 0.08);
    ctx.stroke();
  }
  ctx.restore();
  // the struck point between the middle ball and where the far one hung
  const sx = (XS[1] + XS[2]) / 2;
  glowAt(ctx, sx, BY, 40, '#ffd070', 0.5);
  twinkle(ctx, sx, BY, 26, 1, 0.3);
  ctx.save();
  ctx.strokeStyle = rgba('#fff2c0', 0.85);
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  for (const a of [-1.2, -0.6, 0.6, 1.2]) {
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(a - Math.PI / 2) * 24, BY + Math.sin(a - Math.PI / 2) * 24);
    ctx.lineTo(sx + Math.cos(a - Math.PI / 2) * 40, BY + Math.sin(a - Math.PI / 2) * 40);
    ctx.stroke();
  }
  ctx.restore();
}

/** The shop's window under the sign: its gilded lettering on the glass, the shop's warm inside blurred, the sill. */
function shopWindow(ctx: Ctx, r: R): void {
  const { top, sill, x0, x1 } = WIN;
  // the fascia's edge: a dark painted board
  solid(ctx, (p) => p.rect(0, top - 10, W, 12), { x: 0, y: top - 10, w: W, h: 12 }, 'wood', '#1a2a24', { line: CARD_LINE, ink: INK, depth: 0 });
  // the glass: the shop's lit inside behind it, shelves of pawned things soft in the glow
  const g = ctx.createLinearGradient(0, top, 0, sill);
  g.addColorStop(0, '#ffcf80');
  g.addColorStop(0.45, '#d8843a');
  g.addColorStop(1, '#6a3216');
  ctx.fillStyle = g;
  ctx.fillRect(x0, top + 2, x1 - x0, sill - top - 2);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, top + 2, x1 - x0, sill - top - 2);
  ctx.clip();
  // the pawned things on the shelves inside, soft: a guitar, clocks, a trumpet, a camera, a lamp, a radio
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = '#5a2808';
  for (const y of [top + 22, top + 46]) ctx.fillRect(x0, y, x1 - x0, 3);
  const thing = (kind: number, tx: number, ty: number) => {
    ctx.fillStyle = '#4a2006';
    ctx.strokeStyle = '#4a2006';
    ctx.lineWidth = 2;
    if (kind === 0) {
      // a clock face
      ctx.beginPath();
      ctx.arc(tx, ty - 9, 8, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba('#ffe0a0', 0.8);
      ctx.beginPath();
      ctx.arc(tx, ty - 9, 5.5, 0, TAU);
      ctx.fill();
    } else if (kind === 1) {
      // a camera
      ctx.fillRect(tx - 9, ty - 12, 18, 12);
      ctx.fillStyle = rgba('#ffe0a0', 0.7);
      ctx.beginPath();
      ctx.arc(tx, ty - 6, 3.5, 0, TAU);
      ctx.fill();
    } else if (kind === 2) {
      // a table lamp
      ctx.beginPath();
      ctx.moveTo(tx - 9, ty - 10);
      ctx.lineTo(tx + 9, ty - 10);
      ctx.lineTo(tx + 5, ty - 20);
      ctx.lineTo(tx - 5, ty - 20);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(tx - 1, ty - 10, 2, 10);
    } else {
      // a radio
      ctx.fillRect(tx - 11, ty - 11, 22, 11);
      ctx.fillStyle = rgba('#ffe0a0', 0.5);
      ctx.fillRect(tx - 8, ty - 9, 9, 6);
    }
  };
  for (let i = 0; i < 14; i++) thing(i % 4, x0 + 26 + i * 36 + r() * 8, i % 2 ? top + 22 : top + 46);
  // a guitar hung in the right-hand pane, a trumpet's bell in the left
  ctx.fillStyle = '#4a2006';
  ctx.fillRect(x1 - 72, top + 2, 5, 34);
  ctx.beginPath();
  ctx.ellipse(x1 - 69, top + 40, 13, 9, 0, 0, TAU);
  ctx.ellipse(x1 - 69, top + 28, 9, 6, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x0 + 30, top + 12);
  ctx.lineTo(x0 + 70, top + 8);
  ctx.lineTo(x0 + 82, top + 2);
  ctx.lineTo(x0 + 82, top + 22);
  ctx.lineTo(x0 + 70, top + 16);
  ctx.lineTo(x0 + 30, top + 16);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  // the glass darker towards its foot and corners: the light comes from deep in the shop
  ctx.globalCompositeOperation = 'multiply';
  const dk = ctx.createLinearGradient(0, top, 0, sill);
  dk.addColorStop(0, '#c8a888');
  dk.addColorStop(1, '#5a4048');
  ctx.fillStyle = dk;
  ctx.fillRect(x0, top, x1 - x0, sill - top);
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
  // the street reflected in the glass: a cool sheen across its top corner and a diagonal glare
  const sh = ctx.createLinearGradient(x0, top, x0 + 200, sill);
  sh.addColorStop(0, rgba('#8aa0e0', 0.25));
  sh.addColorStop(0.5, rgba('#8aa0e0', 0));
  ctx.fillStyle = sh;
  ctx.fillRect(x0, top, x1 - x0, sill - top);
  ctx.fillStyle = rgba('#ffffff', 0.08);
  ctx.beginPath();
  ctx.moveTo(300, top);
  ctx.lineTo(340, top);
  ctx.lineTo(300, sill);
  ctx.lineTo(260, sill);
  ctx.closePath();
  ctx.fill();
  // rain on the glass: drops and runs, lit by the shop
  for (let i = 0; i < 70; i++) {
    const rx = x0 + r() * (x1 - x0);
    const ry = top + 4 + r() * (sill - top - 8);
    ctx.fillStyle = rgba('#fff0c8', 0.35);
    ctx.beginPath();
    ctx.ellipse(rx, ry, 1.3, 1.8, 0, 0, TAU);
    ctx.fill();
    if (r() < 0.3) {
      ctx.strokeStyle = rgba('#3a1a08', 0.35);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + (r() - 0.5) * 2, ry + 6 + r() * 12);
      ctx.stroke();
    }
  }
  // glazing bars
  for (const x of [x0, 196, 380, x1]) solid(ctx, (p) => p.rect(x - 5, top, 10, sill - top), { x: x - 5, y: top, w: 10, h: sill - top }, 'wood', '#1c2a24', { line: CARD_LINE * 0.8, ink: INK, depth: 0 });
  // the lettering in gold leaf on the glass, with its dark shadow line
  ctx.save();
  ctx.font = `800 22px Fredoka, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [t, x] of [
    ['PAWN', 112],
    ['LOANS', 288],
    ['BOUGHT · SOLD', 460],
  ] as const) {
    ctx.font = `800 ${t.length > 6 ? 15 : 22}px Fredoka, sans-serif`;
    ctx.fillStyle = rgba('#2a1404', 0.7);
    ctx.fillText(t, x + 1.5, top + 31.5);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(t, x, top + 30);
  }
  ctx.restore();
  // the glow off the glass up into the night (the light under the balls)
  L.pool(ctx, L.x, top - 4, 320, 40, 0.5);
  // the sill: stone, wet, the glass's gold mirrored in it
  solid(ctx, (p) => p.rect(0, sill, W, H - sill), { x: 0, y: sill, w: W, h: H - sill }, 'stone', '#3a3a48', { line: CARD_LINE, ink: INK, depth: 0 });
  ctx.fillStyle = rgba('#ffc060', 0.35);
  ctx.fillRect(x0, sill + 3, x1 - x0, 5);
  // the balls mirrored in the wet sill
  for (const [i, x] of XS.entries()) glowAt(ctx, i === 2 ? x + Math.sin(OUT) * ROD : x, sill + 9, RAD * 0.75, '#ffb848', 0.45, 0.16);
  for (let i = 0; i < 20; i++) {
    ctx.fillStyle = rgba('#ffd890', 0.3 + r() * 0.3);
    ctx.fillRect(x0 + r() * (x1 - x0), sill + 9 + r() * 8, 8 + r() * 30, 1.2);
  }
}

function world(ctx: Ctx, r: R): void {
  night(ctx, r);
  pier(ctx, r);
  L.surround(ctx, 0.9);
  L.bloom(ctx, 0.35, 120);
  bracket(ctx);
  ball(ctx, XS[1], 0);
}

export const PAWNSHOP_CARD: CardSceneSpec = {
  id: 'pawnshop',
  frame: 'window',
  motion: 'idle',
  focus: { x: 284, y: 150, r: 128 },
  budget: RARE_BUDGET,
  textures: ['stone'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'window', draw: (ctx, r) => shopWindow(ctx, r) },
    { id: 'near', motion: 'sprite', box: { x: XS[0] - RAD - 80, y: BAR, w: RAD * 2 + 92, h: ROD + RAD + 12 }, draw: (ctx) => ball(ctx, XS[0], 0) },
    { id: 'trail', motion: 'sprite', box: { x: (XS[1] + XS[2]) / 2 - 40, y: BAR + 40, w: 170, h: ROD + RAD - 20 }, draw: (ctx) => trail(ctx) },
    { id: 'far', motion: 'sprite', box: { x: XS[2] - RAD - 12, y: BAR, w: RAD * 2 + 92, h: ROD + RAD + 12 }, draw: (ctx) => ball(ctx, XS[2], OUT) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: L.grade({ w: W, h: H }, { warm: 0.32, cool: 0.3, sat: 0.2 }),
  shade: L.shade({ w: W, h: H }, 0.55),
};

/** The beat's swings: the far ball back in (CLACK at 0.24), the near one out and back (CLACK at 0.62), the far one out
 *  again by the end; each eased like a pendulum. */
const ease = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : 0.5 - 0.5 * Math.cos(x * Math.PI));
const C1 = 0.24;
const C2 = 0.62;

registerCardScene(
  PAWNSHOP_CARD,
  rareLive({
    loop: 5.5,
    at: 2,
    dur: 2.2,
    sprites: { near: 1, trail: 1, far: 1 },
    setup(k) {
      const near = k.sprite('near');
      const far = k.sprite('far');
      const tr = k.sprite('trail');
      near.pivot = [XS[0], BAR];
      far.pivot = [XS[2], BAR];
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          // far: from out (its painted pose) back to hanging by C1, held, out again after C2
          const farIn = u < C1 ? ease(u / C1) : u < C2 ? 1 : 1 - ease((u - C2) / (1 - C2));
          far.rotation = OUT * farIn;
          // near: out to the left after C1, back to hanging at C2
          const nv = u > C1 && u < C2 ? Math.sin(((u - C1) / (C2 - C1)) * Math.PI) : 0;
          near.rotation = OUT * nv;
          // the trail only while the far ball is out and moving away
          tr.alpha = u < 0.08 ? 1 - u / 0.08 : u > 0.82 ? (u - 0.82) / 0.18 : 0;
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // the two clacks: a white-gold flash and a ring at the struck point
          for (const [c, x] of [
            [C1, (XS[1] + XS[2]) / 2],
            [C2, (XS[0] + XS[1]) / 2],
          ] as const) {
            const f = flash(Math.max(0, u - c), 0.22);
            if (f <= 0) continue;
            glowFast(ctx, x, BY, 90, '#ffc860', 0.45 * f);
            glowFast(ctx, x, BY, 30, '#fff6dc', 0.8 * f);
            twinkle(ctx, x, BY, 22 * f, f, u * 3);
            ctx.strokeStyle = rgba('#fff0c0', 0.7 * f);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(x, BY, 30 + (1 - f) * 40, 0, TAU);
            ctx.stroke();
          }
        },
      };
    },
  }),
);
