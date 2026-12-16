// Yard Sale's card (Common: a still; selling run 3, 2026-12-16, the gate's YS1, the marked-up tag). The card makes every
// sale pay more of what you paid, so the picture is the price going up: a front-lawn yard sale at golden hour, close on
// a big manila price tag tied by its string to the handle of an old pizza peel standing in a tomato crate of the
// kitchen's cast-offs (the peel, a pizza cutter, a garlic braid over the side). On the tag the old price is struck
// through in black marker and a higher one written beside it with an arrow up (20 struck, 22: ten per cent more); the
// marker lies uncapped on the crate's rim, its cap beside it.
//
// Lit with the kit's lighting pass (keyLight): the low sun is right behind the tag, so the paper glows amber through and
// the lettering stands dark on it: the tag is the light. The peel's handle, the crate's slats and the things in it are
// rimmed gold on the side towards it; the yard behind (a trestle of bric-a-brac, the YARD SALE board on its stake, the
// houses over the road, a tree full of sun) is out of focus, and falls away into a green-blue shade.
//
// Far to near: the yard (soft), the lawn, the crate's back and what's in it, the peel, the string and the tag, the crate's
// front, the marker, the grass in front. All still (a Common has no motion: the shop's pop on buy is shared code).

import { CARD_LINE, type CardSceneSpec } from '../../art/scene/card';
import { keyLight } from '../../art/scene/keyLight';
import { type R, glowAt, rrPath, solid } from '../../art/scene/kit';
import { softly, surface } from '../../art/scene/paint';
import { rays, sun } from '../../art/scene/sky';
import { texture } from '../../art/scene/texture';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
const TAU = Math.PI * 2;
const INK = '#160c08';
/** Where the lawn meets the far side of the road (the yard's horizon, low: we're down at the crate). */
const HZ = 150;
/** The tag: its centre, size and tilt (it hangs from its string, swung a little right of the handle). */
const TAG = { x: 322, y: 104, w: 214, h: 120, rot: -0.06 };
/** The peel's handle: its foot in the crate and its top end (the hole for the string near it). */
const HANDLE = { x0: 172, y0: 206, x1: 192, y1: 14, w: 15 };
/** The crate: its front face (left, right, top rim, foot) and its back rim (higher: we look a little down into it). */
const CRATE = { x0: 118, x1: 446, top: 214, bot: 292, back: 194, inset: 22 };

/** The one light: the low sun right behind the tag. */
const L = keyLight({ x: 326, y: 100, col: '#ffb24a', reach: 250, dark: '#0c1a1e', fill: '#4a6e66', hot: '#fff4d6' });

type P = Path2D | CanvasRenderingContext2D;

// ——— the yard behind (painted soft: the camera is focused on the tag) ———

function yard(ctx: Ctx, r: R): void {
  // the sky: white-gold round the sun, peach, then a dusty blue up in the corners
  const sky = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, 520);
  sky.addColorStop(0, '#fff3d0');
  sky.addColorStop(0.12, '#ffd690');
  sky.addColorStop(0.32, '#f4b07a');
  sky.addColorStop(0.6, '#b88c8e');
  sky.addColorStop(1, '#5c6a8a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, HZ + 10);
  // the houses over the road: roofs and chimneys against the glow, a lit window or two, all hazed by the sun
  const houses: [number, number, number, number][] = [
    [-20, 112, 120, 0.5],
    [92, 120, 110, 0.6],
    [430, 108, 150, 0.45],
    [520, 118, 90, 0.55],
  ];
  for (const [x, top, w, pitch] of houses) {
    const col = mix('#5a4a5a', '#e8b890', 0.25);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x, HZ);
    ctx.lineTo(x, top + w * pitch * 0.35);
    ctx.lineTo(x + w / 2, top);
    ctx.lineTo(x + w, top + w * pitch * 0.35);
    ctx.lineTo(x + w, HZ);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(x + w * 0.7, top + 4, 10, 22);
    ctx.fillStyle = rgba('#ffd890', 0.55);
    ctx.fillRect(x + w * 0.25, HZ - 26, 14, 12);
  }
  // a big tree over the road, the sun breaking through its crown in sparkles
  ctx.fillStyle = '#4a4a44';
  for (let i = 0; i < 26; i++) {
    const a = r() * TAU;
    const d = r() * 52;
    ctx.beginPath();
    ctx.arc(440 + Math.cos(a) * d * 1.3, 62 + Math.sin(a) * d * 0.8, 18 + r() * 16, 0, TAU);
    ctx.fill();
  }
  ctx.fillRect(436, 90, 10, 60);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 18; i++) {
    const a = r() * TAU;
    const d = r() * 56;
    glowAt(ctx, 440 + Math.cos(a) * d * 1.2, 60 + Math.sin(a) * d * 0.7, 5 + r() * 7, '#ffe2a0', 0.5);
  }
  ctx.restore();
  // the hedge along the road
  ctx.fillStyle = '#3e4a34';
  ctx.beginPath();
  ctx.moveTo(0, HZ + 4);
  for (let x = 0; x <= W; x += 14) ctx.lineTo(x, HZ - 12 - Math.sin(x * 0.07) * 4 - r() * 5);
  ctx.lineTo(W, HZ + 4);
  ctx.closePath();
  ctx.fill();
  // the lawn: backlit, bright gold-green near the sun's line, its long shadows running at us
  const lawn = ctx.createLinearGradient(0, HZ, 0, H);
  lawn.addColorStop(0, '#9aa04a');
  lawn.addColorStop(0.3, '#6a7a36');
  lawn.addColorStop(1, '#2c3e26');
  ctx.fillStyle = lawn;
  ctx.fillRect(0, HZ, W, H - HZ);
  surface(ctx, r, { x: 0, y: HZ, w: W, h: H - HZ }, '#5a6a30', { over: true, vary: 0.5, cells: 6, strokes: 1.6, strokeAng: 0, warm: '#c8b050', cool: '#24382a', seed: 21 });
  // the trestle of bric-a-brac on the left: a standard lamp, books, a box, a bike wheel; its long shadow at us
  const T0 = 6;
  const T1 = 150;
  const TY = 132;
  ctx.fillStyle = rgba('#1a2418', 0.5);
  ctx.beginPath();
  ctx.moveTo(T0, TY + 26);
  ctx.lineTo(T1, TY + 26);
  ctx.lineTo(T1 - 30, H);
  ctx.lineTo(T0 - 60, H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8d8c0';
  ctx.fillRect(T0, TY, T1 - T0, 7);
  ctx.fillStyle = '#4a3a34';
  ctx.fillRect(T0 + 8, TY + 7, 4, 24);
  ctx.fillRect(T1 - 12, TY + 7, 4, 24);
  ctx.fillStyle = '#6a4a3e';
  ctx.fillRect(T0 + 14, TY - 16, 30, 16);
  ctx.fillStyle = '#4a5a7a';
  ctx.fillRect(T0 + 50, TY - 10, 26, 10);
  ctx.fillStyle = '#8a3a2a';
  ctx.fillRect(T0 + 52, TY - 18, 22, 8);
  ctx.strokeStyle = '#3a3438';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(T0 + 108, TY - 18, 18, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#5a4a40';
  ctx.fillRect(T0 + 92, TY - 64, 3, 64);
  ctx.fillStyle = '#e8c898';
  ctx.beginPath();
  ctx.moveTo(T0 + 80, TY - 62);
  ctx.lineTo(T0 + 106, TY - 62);
  ctx.lineTo(T0 + 100, TY - 80);
  ctx.lineTo(T0 + 86, TY - 80);
  ctx.closePath();
  ctx.fill();
  // bunting strung across the yard, the sun through its flags
  const flags = ['#e84a3a', '#f4c030', '#3aa0d8', '#e86aa0', '#5ac060'];
  for (const [x0, y0, x1, y1, sag] of [[-10, 40, 250, 22, 26], [250, 22, 600, 54, 30]] as const) {
    ctx.strokeStyle = '#4a3a3a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag, x1, y1);
    ctx.stroke();
    for (let i = 1; i < 10; i++) {
      const t = i / 10;
      const fx = x0 + (x1 - x0) * t;
      const fy = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * ((y0 + y1) / 2 + sag) + t * t * y1;
      ctx.fillStyle = flags[(i + (x0 > 0 ? 2 : 0)) % flags.length];
      ctx.beginPath();
      ctx.moveTo(fx - 9, fy);
      ctx.lineTo(fx + 9, fy);
      ctx.lineTo(fx, fy + 20);
      ctx.closePath();
      ctx.fill();
    }
  }
  // the YARD SALE board on its stake, on the right: hand-painted red on white, its long shadow at us
  const B = { x: 430, y: 100, w: 92, h: 50 };
  ctx.fillStyle = rgba('#1a2418', 0.5);
  ctx.beginPath();
  ctx.moveTo(B.x + B.w / 2 - 3, HZ + 18);
  ctx.lineTo(B.x + B.w / 2 + 3, HZ + 18);
  ctx.lineTo(B.x + B.w / 2 + 40, H);
  ctx.lineTo(B.x + B.w / 2 + 10, H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6a5040';
  ctx.fillRect(B.x + B.w / 2 - 3, B.y + B.h - 4, 6, HZ + 20 - (B.y + B.h));
  ctx.save();
  ctx.translate(B.x + B.w / 2, B.y + B.h / 2);
  ctx.rotate(0.05);
  ctx.fillStyle = '#efe4cc';
  ctx.fillRect(-B.w / 2, -B.h / 2, B.w, B.h);
  ctx.fillStyle = '#c42a22';
  ctx.font = `800 19px Fredoka, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('YARD', 0, -10);
  ctx.fillText('SALE', 0, 11);
  ctx.restore();
}

/** The yard out of focus behind the tag, the sun in it, then the shade falling away from it. */
function backdrop(ctx: Ctx, r: R): void {
  softly(ctx, { x: 0, y: 0, w: W, h: H }, (g) => yard(g, r), 0.34);
  // the low sun right behind the tag: its bloom wide across the yard, the haze it lights between
  sun(ctx, L.x, L.y + 4, 22, { glow: '#ffcf80', a: 0.75, bloom: 11, squash: 0.7 });
  rays(ctx, r, L.x, L.y, 26, 330, '#ffd890', 0.32, Math.PI * 2, 0);
  L.surround(ctx, 1);
  // the lawn's glow along the sun's line, where the grass is lit through
  glowAt(ctx, L.x, HZ + 6, 260, '#ffc060', 0.22, 0.18);
}

// ——— the crate (an old tomato crate) and what's in it ———

/** The crate's inside: its back wall and its far end, in shade, the sun over its rim on the back slats' tops. */
function crateBack(ctx: Ctx, r: R): void {
  const { x0, x1, top, back, inset } = CRATE;
  const path = (p: P) => {
    p.moveTo(x0, top);
    p.lineTo(x0 + inset, back);
    p.lineTo(x1 - inset, back);
    p.lineTo(x1, top);
    p.closePath();
  };
  L.lit(ctx, { x: x0 - 4, y: back - 4, w: x1 - x0 + 8, h: top - back + 8 }, (c) => {
    c.save();
    c.beginPath();
    path(c);
    c.clip();
    surface(c, r, { x: x0, y: back, w: x1 - x0, h: top - back }, '#6a4a30', { vary: 0.4, cells: 3, seed: 31 });
    texture(c, 'wood', (q) => path(q), { x: x0, y: back, w: x1 - x0, h: top - back }, { scale: 60, alpha: 0.5, map: 'c' });
    // the inside of the back slats, dark between them
    c.fillStyle = rgba('#140a06', 0.7);
    for (const y of [back + 7, back + 14]) c.fillRect(x0, y, x1 - x0, 2);
    c.restore();
  }, { a: 0.7, rim: 0.9, rimW: 2.5, shadeK: 0.6 });
  // its back rim: a slat seen end on, lit along its top by the sun beyond
  solid(ctx, (p) => p.rect(x0 + inset - 2, back - 5, x1 - x0 - inset * 2 + 4, 7), { x: x0 + inset - 2, y: back - 5, w: x1 - x0 - inset * 2 + 4, h: 7 }, 'wood', '#8a6a44', { line: CARD_LINE * 0.7, ink: INK, depth: 0.1 });
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#ffcf70', 0.85);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x0 + inset, back - 5);
  ctx.lineTo(x1 - inset, back - 5);
  ctx.stroke();
  ctx.restore();
}

/** The peel standing in the crate, blade down: its blade's shoulders over the back rim, the handle rising to the top
 *  of the frame, the string's hole near its end. */
function peel(ctx: Ctx, r: R): void {
  const { x0, y0, x1, y1, w } = HANDLE;
  // the blade: a wide, worn paddle, its top half over the crate's back rim, leaning with the handle
  const BT = 118;
  const bw = 66;
  const blade = (p: P) => {
    p.moveTo(x0 - bw, CRATE.top + 10);
    p.lineTo(x0 - bw, BT + 34);
    p.quadraticCurveTo(x0 - bw, BT + 6, x0 - bw + 24, BT + 2);
    p.quadraticCurveTo(x0 - 16, BT - 2, x0 - 9, BT - 14);
    p.lineTo(x0 + 10, BT - 15);
    p.quadraticCurveTo(x0 + 17, BT - 2, x0 + bw - 22, BT + 2);
    p.quadraticCurveTo(x0 + bw, BT + 6, x0 + bw, BT + 34);
    p.lineTo(x0 + bw, CRATE.top + 10);
    p.closePath();
  };
  const bb = { x: x0 - bw - 6, y: BT - 20, w: bw * 2 + 12, h: CRATE.top + 16 - (BT - 20) };
  L.lit(ctx, bb, (c) => {
    solid(c, blade, bb, 'wood', '#d0a066', { line: CARD_LINE, ink: INK, depth: 0 });
    texture(c, 'wood', (q) => blade(q), bb, { scale: 70, rot: Math.PI / 2 - 0.05, alpha: 0.75, map: 'c' });
    // the boards it's glued from: three seams down the blade, the grain's darker streaks along them
    c.save();
    c.beginPath();
    blade(c);
    c.clip();
    for (const dx of [-30, 0, 30]) {
      c.strokeStyle = rgba('#3a1a08', 0.55);
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(x0 + dx, BT - 20);
      c.lineTo(x0 + dx + 1, CRATE.top + 12);
      c.stroke();
      c.strokeStyle = rgba('#ffe0b0', 0.25);
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x0 + dx + 1.5, BT - 20);
      c.lineTo(x0 + dx + 2.5, CRATE.top + 12);
      c.stroke();
    }
    c.strokeStyle = rgba('#6a3a14', 0.35);
    c.lineWidth = 0.8;
    for (let i = 0; i < 26; i++) {
      const gx = x0 - bw + 4 + r() * (bw * 2 - 8);
      c.beginPath();
      c.moveTo(gx, BT + 4 + r() * 20);
      c.quadraticCurveTo(gx + (r() - 0.5) * 6, BT + 50, gx + (r() - 0.5) * 4, CRATE.top + 10);
      c.stroke();
    }
    c.restore();
    // years of use: a scorched edge, flour ghosts, a crack
    c.save();
    c.beginPath();
    blade(c);
    c.clip();
    const sg = c.createLinearGradient(x0 - bw, 0, x0 + bw, 0);
    sg.addColorStop(0, rgba('#2a1206', 0.6));
    sg.addColorStop(0.15, rgba('#2a1206', 0));
    sg.addColorStop(0.85, rgba('#2a1206', 0));
    sg.addColorStop(1, rgba('#2a1206', 0.5));
    c.fillStyle = sg;
    c.fillRect(bb.x, bb.y, bb.w, bb.h);
    c.fillStyle = rgba('#fff4e0', 0.12);
    for (let i = 0; i < 14; i++) {
      c.beginPath();
      c.ellipse(x0 - 44 + r() * 88, BT + 30 + r() * 60, 6 + r() * 10, 3 + r() * 4, r(), 0, TAU);
      c.fill();
    }
    c.strokeStyle = rgba('#2a1206', 0.6);
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x0 + 34, BT + 4);
    c.lineTo(x0 + 38, BT + 30);
    c.lineTo(x0 + 35, BT + 52);
    c.stroke();
    // the blade's bevel: its thin edge catching the sun along the top
    c.strokeStyle = rgba('#ffe0a0', 0.5);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x0 - bw + 3, BT + 30);
    c.quadraticCurveTo(x0 - bw + 3, BT + 8, x0 - bw + 24, BT + 5);
    c.moveTo(x0 + bw - 22, BT + 5);
    c.quadraticCurveTo(x0 + bw - 3, BT + 8, x0 + bw - 3, BT + 30);
    c.stroke();
    c.restore();
  }, { a: 1.2, rim: 1, rimW: 3.5, shadeK: 0.95, also: [{ x: HANDLE.x0, y: H + 10, col: '#c8b068', a: 0.7, reach: 260, rim: 0 }] });
  // the handle: a turned round pole, its far side in the sun
  const ang = Math.atan2(y1 - y0, x1 - x0);
  const len = Math.hypot(x1 - x0, y1 - y0);
  const hb = { x: Math.min(x0, x1) - 16, y: y1 - 8, w: Math.abs(x1 - x0) + 32, h: y0 - y1 + 16 };
  L.lit(ctx, hb, (c) => {
    c.save();
    c.translate(x0, y0);
    c.rotate(ang + Math.PI / 2);
    const hp = (p: P) => {
      p.moveTo(-w / 2, 0);
      p.lineTo(-w / 2 + 1, -len + 8);
      p.quadraticCurveTo(0, -len - 3, w / 2 - 1, -len + 8);
      p.lineTo(w / 2, 0);
      p.closePath();
    };
    solid(c, hp, { x: -w, y: -len - 4, w: w * 2, h: len + 4 }, 'wood', '#c09058', { line: CARD_LINE, ink: INK, depth: 0 });
    texture(c, 'wood', (q) => hp(q), { x: -w, y: -len - 4, w: w * 2, h: len + 4 }, { scale: 50, alpha: 0.4, map: 'c' });
    // its roundness: a dark side away from the sun, a hot line on the side towards it
    const g = c.createLinearGradient(-w / 2, 0, w / 2, 0);
    g.addColorStop(0, rgba('#1a0c06', 0.45));
    g.addColorStop(0.45, rgba('#1a0c06', 0));
    g.addColorStop(0.8, rgba('#ffd890', 0.25));
    g.addColorStop(1, rgba('#1a0c06', 0.1));
    c.fillStyle = g;
    c.beginPath();
    hp(c);
    c.fill();
    // the hole for hanging it up, the string through it
    c.fillStyle = '#1a0c06';
    c.beginPath();
    c.ellipse(0, -len + 22, 3.6, 4.6, 0, 0, TAU);
    c.fill();
    c.restore();
  }, { a: 1.3, rim: 1, rimW: 3, shadeK: 0.75 });
  // a hot rim down its sunward side
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#ffcf70', 0.75);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x0 + w / 2 - 1, y0 - 6);
  ctx.lineTo(x1 + w / 2 - 2, y1 + 10);
  ctx.stroke();
  ctx.restore();
}

/** The pizza cutter standing in the crate's right end, its wheel up over the rim, the sun through its spokes' gaps. */
function cutter(ctx: Ctx): void {
  const cx = 408;
  const cy = 166;
  const rad = 34;
  const ang = 0.5;
  const box = { x: cx - rad - 14, y: cy - rad - 12, w: rad * 2 + 70, h: CRATE.top + 14 - (cy - rad - 12) };
  L.lit(ctx, box, (c) => {
    // the handle: red enamel, down and to the right into the crate
    c.save();
    c.translate(cx, cy);
    c.rotate(ang);
    solid(c, rrPath(4, -7, 74, 14, 6), { x: 4, y: -7, w: 74, h: 14 }, 'enamel', '#b8382a', { line: CARD_LINE, ink: INK, depth: 0 });
    c.fillStyle = rgba('#ffd8c0', 0.4);
    c.fillRect(10, -5, 60, 2.5);
    // the fork holding the wheel
    solid(c, (p) => p.rect(-4, -6, 14, 12), { x: -4, y: -6, w: 14, h: 12 }, 'chrome', '#b8bcc4', { line: CARD_LINE, ink: INK, depth: 0 });
    c.restore();
    // the wheel: brushed steel, its bevelled edge bright
    solid(c, (p) => p.arc(cx, cy, rad, 0, TAU), { x: cx - rad, y: cy - rad, w: rad * 2, h: rad * 2 }, 'chrome', '#c6ccd4', { line: CARD_LINE, ink: INK, depth: 0 });
    c.strokeStyle = rgba('#5a6070', 0.6);
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(cx, cy, rad - 7, 0, TAU);
    c.stroke();
    c.strokeStyle = rgba('#ffffff', 0.55);
    c.lineWidth = 3;
    c.beginPath();
    c.arc(cx, cy, rad - 3, Math.PI * 1.1, Math.PI * 1.9);
    c.stroke();
    c.fillStyle = '#3a3a44';
    c.beginPath();
    c.arc(cx, cy, 6.5, 0, TAU);
    c.fill();
    c.fillStyle = '#d8dce2';
    c.beginPath();
    c.arc(cx - 1, cy - 1, 3, 0, TAU);
    c.fill();
    // a little old sauce on the blade
    c.fillStyle = rgba('#7a1a10', 0.55);
    c.beginPath();
    c.ellipse(cx - rad * 0.55, cy + rad * 0.55, 6, 3, -0.7, 0, TAU);
    c.fill();
  }, { a: 1.3, rim: 1, rimW: 3, shadeK: 0.85 });
  // the sun along the wheel's edge towards it
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#ffd890', 0.8);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, rad - 0.5, Math.PI * 0.95, Math.PI * 1.45);
  ctx.stroke();
  ctx.restore();
}

/** A garlic braid over the crate's front corner: papery bulbs on a plaited stalk. */
function garlic(ctx: Ctx, r: R): void {
  const pts: [number, number][] = [
    [362, 206],
    [384, 214],
    [404, 226],
    [418, 246],
  ];
  const box = { x: 330, y: 184, w: 120, h: 96 };
  L.lit(ctx, box, (c) => {
    c.strokeStyle = '#a89058';
    c.lineWidth = 7;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    for (const [x, y] of pts.slice(1)) c.lineTo(x, y);
    c.stroke();
    c.strokeStyle = INK;
    c.lineWidth = 1;
    c.stroke();
    for (const [i, [x, y]] of pts.entries()) {
      const s = 17 - i * 0.8;
      const bulb = (p: P) => {
        p.moveTo(x, y - s * 1.1);
        p.quadraticCurveTo(x + s * 1.2, y - s * 0.4, x + s * 0.8, y + s * 0.6);
        p.quadraticCurveTo(x, y + s * 1.05, x - s * 0.8, y + s * 0.6);
        p.quadraticCurveTo(x - s * 1.2, y - s * 0.4, x, y - s * 1.1);
        p.closePath();
      };
      solid(c, bulb, { x: x - s * 1.3, y: y - s * 1.2, w: s * 2.6, h: s * 2.4 }, 'rubber', mix('#f2e6d6', '#e8c8d8', r() * 0.5), { line: CARD_LINE * 0.8, ink: INK, depth: 0 });
      c.strokeStyle = rgba('#8a6a7a', 0.5);
      c.lineWidth = 0.9;
      c.beginPath();
      for (const k of [-0.45, 0, 0.45]) {
        c.moveTo(x + k * s * 0.4, y - s * 0.95);
        c.quadraticCurveTo(x + k * s * 1.4, y, x + k * s * 0.6, y + s * 0.85);
      }
      c.stroke();
    }
  }, { a: 1, rim: 0.9, rimW: 2.5, shadeK: 0.85 });
}

/** The crate's front: three slats with gaps, two corner posts, a faded stencil (POMODORI) and its ends in perspective. */
function crateFront(ctx: Ctx, r: R): void {
  const { x0, x1, top, bot, back, inset } = CRATE;
  // the ends: the left end sunk in shade, the right end facing the sun a little
  for (const side of [-1, 1] as const) {
    const xa = side < 0 ? x0 : x1;
    const xb = side < 0 ? x0 + inset : x1 - inset;
    const path = (p: P) => {
      p.moveTo(xa, top);
      p.lineTo(xb, back);
      p.lineTo(xb, bot - 18);
      p.lineTo(xa, bot);
      p.closePath();
    };
    const box = { x: Math.min(xa, xb) - 2, y: back - 2, w: inset + 4, h: bot - back + 4 };
    L.lit(ctx, box, (c) => {
      solid(c, path, box, 'wood', '#9a7048', { line: CARD_LINE * 0.8, ink: INK, depth: 0 });
    }, { a: side > 0 ? 0.9 : 0.3, rim: 0.7, rimW: 2, shadeK: 0.7 });
  }
  // the front face
  const fb = { x: x0, y: top, w: x1 - x0, h: bot - top };
  L.lit(ctx, { x: x0 - 3, y: top - 3, w: x1 - x0 + 6, h: bot - top + 6 }, (c) => {
    const slat = (y: number, h: number) => (p: P) => p.rect(x0 + 10, y, x1 - x0 - 20, h);
    const slats: [number, number][] = [
      [top, 22],
      [top + 27, 22],
      [top + 54, bot - top - 54],
    ];
    // the dark inside showing through the gaps
    c.fillStyle = '#120a06';
    c.fillRect(x0 + 10, top, x1 - x0 - 20, bot - top);
    for (const [i, [y, h]] of slats.entries()) {
      const p = slat(y, h);
      solid(c, p, { x: x0 + 10, y, w: x1 - x0 - 20, h }, 'wood', mix('#b48a5a', '#9a7448', i * 0.3), { line: CARD_LINE * 0.8, ink: INK, depth: 0 });
      texture(c, 'wood', (q) => p(q), { x: x0, y, w: x1 - x0, h }, { scale: 70, rot: Math.PI / 2, alpha: 0.7, map: 'c' });
      // weathering: grey along the top, a split, nail heads
      c.fillStyle = rgba('#e8dccb', 0.14);
      c.fillRect(x0 + 10, y + 1, x1 - x0 - 20, 3);
      c.fillStyle = '#2a2420';
      for (const nx of [x0 + 20, x1 - 20]) {
        c.beginPath();
        c.arc(nx, y + h / 2, 1.8, 0, TAU);
        c.fill();
      }
    }
    // the corner posts
    for (const px of [x0, x1 - 12]) solid(c, (p) => p.rect(px, top - 4, 12, bot - top + 4), { x: px, y: top - 4, w: 12, h: bot - top + 4 }, 'wood', '#8a6440', { line: CARD_LINE * 0.8, ink: INK, depth: 0 });
    // the stencil, faded: a tomato and POMODORI over the slats
    c.save();
    c.beginPath();
    for (const [y, h] of slats) c.rect(x0 + 10, y, x1 - x0 - 20, h);
    c.clip();
    c.globalAlpha = 0.95;
    c.font = `800 26px Fredoka, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    // a lit edge on the paint where the sun catches it, then the stencil itself in a warm tomato red
    c.fillStyle = '#ffc890';
    c.fillText('POMODORI', (x0 + x1) / 2 + 17, top + 39);
    c.fillStyle = '#f0583a';
    c.fillText('POMODORI', (x0 + x1) / 2 + 18, top + 40);
    c.beginPath();
    c.arc(x0 + 70, top + 40, 15, 0, TAU);
    c.fill();
    c.fillStyle = '#3a6a2a';
    c.beginPath();
    c.moveTo(x0 + 70, top + 24);
    c.lineTo(x0 + 62, top + 20);
    c.lineTo(x0 + 70, top + 28);
    c.lineTo(x0 + 78, top + 20);
    c.closePath();
    c.fill();
    c.restore();
    // grime at the foot
    const gg = c.createLinearGradient(0, bot - 20, 0, bot);
    gg.addColorStop(0, rgba('#1a1008', 0));
    gg.addColorStop(1, rgba('#1a1008', 0.5));
    c.fillStyle = gg;
    c.fillRect(fb.x, bot - 20, fb.w, 20);
    void r;
  }, { a: 0.8, rim: 0.9, rimW: 2.5, shadeK: 0.82, also: [{ x: (CRATE.x0 + CRATE.x1) / 2, y: H + 60, col: '#8a9a4a', a: 0.45, reach: 200, rim: 0 }] });
  // the front rim's top edge, lit by the sun over the crate
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba('#ffcf70', 0.95);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x0 + 2, top - 3);
  ctx.lineTo(x1 - 2, top - 3);
  ctx.stroke();
  ctx.restore();
}

/** The marker on the crate's rim, uncapped (its chisel tip wet black), its cap beside it. */
function marker(ctx: Ctx): void {
  const x = 296;
  const y = CRATE.top - 7;
  const box = { x: x - 90, y: y - 20, w: 180, h: 36 };
  L.lit(ctx, box, (c) => {
    c.save();
    c.translate(x, y);
    c.rotate(-0.08);
    c.scale(1.35, 1.35);
    solid(c, rrPath(-46, -6, 74, 12, 5), { x: -46, y: -6, w: 74, h: 12 }, 'plastic', '#2a2a30', { line: CARD_LINE * 0.8, ink: INK, depth: 0 });
    c.fillStyle = '#f2f2ec';
    c.fillRect(-30, -5, 30, 10);
    c.fillStyle = '#1a1a20';
    c.font = `800 7px Fredoka, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('MARKER', -15, 0.5);
    // the collar and the chisel tip
    solid(c, (p) => p.rect(28, -4.5, 8, 9), { x: 28, y: -5, w: 8, h: 10 }, 'plastic', '#3a3a40', { line: CARD_LINE * 0.6, ink: INK, depth: 0 });
    c.fillStyle = '#0a0a0c';
    c.beginPath();
    c.moveTo(36, -3);
    c.lineTo(45, -1);
    c.lineTo(44, 3);
    c.lineTo(36, 3);
    c.closePath();
    c.fill();
    c.fillStyle = rgba('#ffffff', 0.5);
    c.fillRect(38, -2, 4, 1);
    c.restore();
    // the cap, rolled off a little
    solid(c, rrPath(x - 88, y - 3, 22, 12, 5), { x: x - 88, y: y - 3, w: 22, h: 12 }, 'plastic', '#2a2a30', { line: CARD_LINE * 0.6, ink: INK, depth: 0 });
  }, { a: 1.2, rim: 1, rimW: 2, shadeK: 0.8 });
  L.contact(ctx, x - 4, y + 7, 46, 3, 0.6);
}

// ——— the tag ———

/** The tag's outline (tag units: its centre at 0, 0): a manila tag, its string end clipped. */
function tagPath(p: P): void {
  const w = TAG.w / 2;
  const h = TAG.h / 2;
  p.moveTo(-w + 30, -h);
  p.lineTo(w - 4, -h);
  p.quadraticCurveTo(w, -h, w, -h + 4);
  p.lineTo(w, h - 4);
  p.quadraticCurveTo(w, h, w - 4, h);
  p.lineTo(-w + 30, h);
  p.lineTo(-w, h - 30);
  p.lineTo(-w, -h + 30);
  p.closePath();
}

/** Marker lettering: a fat felt-tip stroke (filled, then its edge bled a little). */
function markerText(c: Ctx, s: string, x: number, y: number, size: number, rot = 0): void {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.font = `700 ${size}px Fredoka, sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.strokeStyle = rgba('#140a06', 0.35);
  c.lineWidth = size * 0.08;
  c.strokeText(s, 0.4, 0.6);
  c.fillStyle = '#140a06';
  c.fillText(s, 0, 0);
  c.restore();
}

/** The tag, glowing with the sun right behind it: paper fibres lit through, the hole's reinforcing ring, the prices. */
function tag(ctx: Ctx): void {
  const { x, y, rot } = TAG;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const tw = TAG.w / 2;
  const th = TAG.h / 2;
  // the sun wrapping round its edges
  ctx.save();
  ctx.shadowColor = rgba('#ffd890', 0.9);
  ctx.shadowBlur = 26 * Math.max(1, ctx.getTransform().a);
  ctx.fillStyle = '#ffd890';
  ctx.beginPath();
  tagPath(ctx);
  ctx.fill();
  ctx.shadowColor = rgba('#ffe8b0', 0.7);
  ctx.shadowBlur = 60 * Math.max(1, ctx.getTransform().a);
  ctx.fill();
  ctx.restore();
  // the paper, lit through: hottest where the sun is behind it, warmer towards its edges
  ctx.save();
  ctx.beginPath();
  tagPath(ctx);
  ctx.clip();
  const lx = (L.x - x) * Math.cos(-rot) - (L.y - y) * Math.sin(-rot);
  const ly = (L.x - x) * Math.sin(-rot) + (L.y - y) * Math.cos(-rot);
  const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, tw * 1.25);
  g.addColorStop(0, '#fff6dc');
  g.addColorStop(0.25, '#ffe2a2');
  g.addColorStop(0.6, '#f4bc6a');
  g.addColorStop(1, '#d88a40');
  ctx.fillStyle = g;
  ctx.fillRect(-tw, -th, TAG.w, TAG.h);
  texture(ctx, 'paper', (q) => tagPath(q), { x: -tw, y: -th, w: TAG.w, h: TAG.h }, { scale: 120, alpha: 0.35, map: 'c' });
  // the fibres' mottle seen against the light
  ctx.globalCompositeOperation = 'multiply';
  for (let i = 0; i < 160; i++) {
    const fx = -tw + ((i * 53) % TAG.w);
    const fy = -th + ((i * 37) % TAG.h);
    ctx.strokeStyle = rgba('#b0681e', 0.12);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.quadraticCurveTo(fx + 4, fy + ((i % 5) - 2), fx + 8 + (i % 4) * 2, fy + ((i % 3) - 1) * 2);
    ctx.stroke();
  }
  // its curl: the bottom edge bends towards us a little, the bend darker where less light comes through
  const cg = ctx.createLinearGradient(0, th - 22, 0, th);
  cg.addColorStop(0, rgba('#a85a1a', 0));
  cg.addColorStop(1, rgba('#a85a1a', 0.55));
  ctx.fillStyle = cg;
  ctx.fillRect(-tw, th - 22, TAG.w, 22);
  // a fold crease across it, from being in a pocket
  ctx.strokeStyle = rgba('#a85a1a', 0.35);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(tw * 0.38, -th);
  ctx.lineTo(tw * 0.3, th);
  ctx.stroke();
  ctx.strokeStyle = rgba('#fff8e6', 0.4);
  ctx.beginPath();
  ctx.moveTo(tw * 0.38 + 1.5, -th);
  ctx.lineTo(tw * 0.3 + 1.5, th);
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
  // the prices: 20 struck through, then 22 with an arrow up
  markerText(ctx, '20', -26, -26, 38, -0.04);
  ctx.strokeStyle = '#140a06';
  ctx.lineCap = 'round';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(-54, -20);
  ctx.lineTo(4, -33);
  ctx.stroke();
  markerText(ctx, '22', 44, 16, 62, -0.05);
  // the arrow up beside it
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, 40);
  ctx.lineTo(-14, 2);
  ctx.moveTo(-26, 14);
  ctx.lineTo(-14, 0);
  ctx.lineTo(-2, 14);
  ctx.stroke();
  ctx.restore();
  // the card's thickness: a lit edge along its top and left (the sun catching it), then the crisp outline
  ctx.save();
  ctx.translate(-1.2, -1.6);
  ctx.strokeStyle = rgba('#fff2c8', 0.85);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  tagPath(ctx);
  ctx.stroke();
  ctx.restore();
  // a wet glint on the fresh 22
  ctx.fillStyle = rgba('#ffffff', 0.55);
  for (const [gx, gy] of [[24, -4], [62, -6]] as const) {
    ctx.beginPath();
    ctx.ellipse(gx, gy, 5, 1.6, -0.5, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = rgba('#5a2a0a', 0.8);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  tagPath(ctx);
  ctx.stroke();
  // the hole and its card ring (a darker paper disc, the light through the hole itself white-hot)
  const hx = -tw + 18;
  ctx.fillStyle = '#c47a34';
  ctx.beginPath();
  ctx.arc(hx, 0, 11, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba('#5a2a0a', 0.6);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#fff8e6';
  ctx.beginPath();
  ctx.arc(hx, 0, 4.5, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The string: from the handle's hole, looped round it, down to the tag's hole; lit through, a thin gold line. */
function string(ctx: Ctx): void {
  const hx = TAG.x - TAG.w / 2 + 18;
  const hy = TAG.y - 1;
  const [ax, ay] = [HANDLE.x1 + 1, HANDLE.y1 + 22];
  ctx.save();
  ctx.lineCap = 'round';
  for (const [col, w] of [
    ['#5a3a1a', 2.4],
    ['#ffd890', 1],
  ] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(ax + 30, ay + 36, hx - 3, hy - 3);
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(ax + 18, ay + 50, hx - 2, hy + 3);
    ctx.stroke();
  }
  ctx.restore();
}

// ——— the grass in front ———

function grassFront(ctx: Ctx, r: R): void {
  // the crate's contact on the lawn
  L.contact(ctx, (CRATE.x0 + CRATE.x1) / 2, CRATE.bot + 1, (CRATE.x1 - CRATE.x0) * 0.58, 9, 1);
  // blades in clumps: dark against the shade, lit through at their edges by the low sun; thinner in front of the
  // crate, so its foot shows
  for (let k = 0; k < 46; k++) {
    const cx = (k / 46) * (W + 40) - 20 + (r() - 0.5) * 16;
    const inFront = cx > CRATE.x0 + 6 && cx < CRATE.x1 - 6;
    const n = inFront ? 3 + Math.floor(r() * 3) : 7 + Math.floor(r() * 7);
    const base = H + 2 - r() * 8;
    const tall = inFront ? 10 + r() * 10 : 16 + r() * 30;
    for (let i = 0; i < n; i++) {
      const x = cx + (r() - 0.5) * 18;
      const h = tall * (0.5 + r() * 0.6);
      const lean = (r() - 0.5) * 16 + (x - cx) * 0.4;
      const y = base + r() * 4;
      ctx.fillStyle = mix('#14220f', '#2e4a1e', r());
      ctx.beginPath();
      ctx.moveTo(x - 1.6, y);
      ctx.quadraticCurveTo(x + lean * 0.3, y - h * 0.6, x + lean, y - h);
      ctx.quadraticCurveTo(x + lean * 0.3 + 1.2, y - h * 0.55, x + 1.6, y);
      ctx.closePath();
      ctx.fill();
      if (r() < 0.65) {
        ctx.strokeStyle = rgba('#ffd070', 0.4 + r() * 0.4);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(x + lean * 0.35 + 1, y - h * 0.5);
        ctx.quadraticCurveTo(x + lean * 0.7 + 0.6, y - h * 0.85, x + lean, y - h);
        ctx.stroke();
      }
    }
  }
  // a seeding grass head or two, lit gold through
  for (const [x, y, h] of [[60, H, 58], [506, H, 64], [92, H - 2, 44]] as const) {
    ctx.strokeStyle = '#2a3a1c';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 4, y - h * 0.6, x + 8, y - h);
    ctx.stroke();
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const px = x + 8 - t * 2;
      const py = y - h + t * 20;
      ctx.fillStyle = rgba('#ffd890', 0.85);
      ctx.beginPath();
      ctx.ellipse(px + (i % 2 ? 3 : -3), py, 1.6, 3.6, i % 2 ? 0.5 : -0.5, 0, TAU);
      ctx.fill();
    }
    glowAt(ctx, x + 6, y - h + 10, 16, '#ffd070', 0.35);
  }
}

function world(ctx: Ctx, r: R): void {
  backdrop(ctx, r);
  crateBack(ctx, r);
  peel(ctx, r);
  cutter(ctx);
  string(ctx);
  tag(ctx);
  crateFront(ctx, r);
  garlic(ctx, r);
  marker(ctx);
  grassFront(ctx, r);
}

export const YARDSALE_CARD: CardSceneSpec = {
  id: 'yardsale',
  frame: 'window',
  motion: 'still',
  focus: { x: 300, y: 128, r: 128 },
  budget: 1.5 * 1048576,
  textures: ['wood', 'paper'],
  layers: [{ id: 'world', draw: (ctx, r) => world(ctx, r) }],
  grade: L.grade({ w: W, h: H }, { warm: 0.34, cool: 0.32, sat: 0.28 }),
  shade: L.shade({ w: W, h: H }, 0.6),
};

registerCardScene(YARDSALE_CARD);
