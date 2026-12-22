// Overtime's card (Epic: a window, always moving): the buzzer-beater (the Epic gate, OT1). Under the basket in a
// packed arena, looking up: the glass backboard over us, the shot clock on top of it, the orange rim and its net
// hanging down at us; behind, the dark of the stands with the floodlights blooming in it, the LED boards along the
// baseline, and the maple floor and the painted key shining under the lights. No foot: the shot is the story.
// A pizza comes flying in from behind us, spinning, high over the court, as the shot
// clock runs down; it drops through the rim and swishes the net as the clock hits 0.0: the clock flashes red, the
// backboard's edge lights up red, confetti comes down out of the roof and camera flashes pop in the stands; the pizza
// bounces on the floor and skids away out of the picture, spinning.
//
// Far to near: the stands (dark, floodlights' bloom), the floor (pixel by pixel: maple boards, the painted key and its
// lines, the lights' reflections), the LED boards' frame, the backboard and its struts: painted once. Live: the LED
// boards' scroll, the confetti, the clock, the backboard's lights, the net, the rim's near half, the pizza, the flashes.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { type R, glowFast, groundShadow, lightPool, solid, within } from '../../art/scene/kit';
import { vnoise } from '../../art/style/kit';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { reliefTopSteps } from './cardBits';

const C = cardCache('overtime');

const W = 560;
const H = 300;
const LOOP = 6;
const TAU = Math.PI * 2;
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (x: number) => x * x * (3 - 2 * x);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const bump = (t: number, a: number, b: number) => (t > a && t < b ? Math.sin(((t - a) / (b - a)) * Math.PI) : 0);

// ——— the arena (the floor in perspective: eye at the origin, a unit its height over the floor) ———

const F = 230;
const VX = 280;
const HZ = 192;
const sy = (y: number, z: number) => HZ - (y * F) / z;
/** The baseline under the basket, the LED boards beyond it. */
const BASE_Z = 4.6;
const LED = { y0: 198, y1: 220 };

/** The backboard (screen), the shot clock on it, the rim under it and the net's hang. */
const BOARD = { x: 166, y: 88, w: 228, h: 64 };
const CLOCK = { x: 202, y: 36, w: 156, h: 48 };
const RIM = { x: 280, y: 162, rx: 64, ry: 13 };
const NET = { h: 62, rb: 32 };

// ——— the beat ———
// 0.15–2.4 the pizza's flight (the clock running down from 2.4); 2.4 it drops through the rim, swishes the net and the
// clock hits 0.0 (red, the board lights up); 2.6–5.6 confetti comes down, flashes pop; the pizza bounces and skids out.

const SHOT = 2.4;
const SWISH = SHOT + 0.18;

// ——— the world ———

/** The stands: dark tiers going up into the roof's dark, a glow of the bowl's light, the floodlights' bloom. */
function stands(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, LED.y0);
  g.addColorStop(0, '#06070e');
  g.addColorStop(0.6, '#141626');
  g.addColorStop(1, '#22202e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, LED.y0 + 2);
  // the tiers: rows of seats and faint figures, out of focus
  for (let i = 0; i < 9; i++) {
    const y = 60 + i * 14;
    ctx.fillStyle = rgba(i % 2 ? '#2a2638' : '#201e2e', 0.9);
    ctx.fillRect(0, y, W, 8);
    for (let j = 0; j < 70; j++) {
      ctx.fillStyle = rgba(mix('#6a5a6a', ['#c84a4a', '#4a6ac8', '#e8c860', '#e8e0d8'][j % 4], 0.4), 0.18 + r() * 0.18);
      ctx.beginPath();
      ctx.arc(r() * W, y - 2 + r() * 3, 2 + r() * 2, 0, TAU);
      ctx.fill();
    }
  }
  // the floodlights in the roof, blooming (out of focus: soft discs)
  for (let i = 0; i < 14; i++) {
    const x = (i / 13) * W + (r() - 0.5) * 30;
    const y = 8 + r() * 40;
    const rad = 10 + r() * 16;
    const col = r() < 0.75 ? '#fff4dc' : '#a8c8ff';
    glowFast(ctx, x, y, rad * 3, col, 0.18);
    ctx.fillStyle = rgba(col, 0.35);
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba('#ffffff', 0.25);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // the bowl's light pooling low over the court
  lightPool(ctx, W / 2, LED.y0, 340, 40, '#ffe8c8', 0.18, 'screen');
}

/** The floor: maple boards running away, varnished; the painted key in front of us with its white lines, the
 *  baseline, the restricted arc; the floodlights shining in the varnish. Pixel by pixel. */
function floor(ctx: Ctx): void {
  const k = Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1;
  const y0 = LED.y1;
  const PW = Math.round(W * k);
  const PH = Math.round((H - y0) * k);
  const [c, cx] = makeCanvas(PW, PH);
  const img = cx.createImageData(PW, PH);
  // (the lights the varnish holds: across, in u)
  const LAMPS = [-2.4, -1.2, 0, 1.2, 2.4];
  for (let j = 0; j < PH; j++) {
    const y = y0 + (j + 0.5) / k;
    const z = F / Math.max(0.5, y - HZ);
    const fw = z / F / k;
    for (let i = 0; i < PW; i++) {
      const x = (i + 0.5) / k;
      const u = ((x - VX) * z) / F;
      // the boards: strips running away from us (along z), staggered ends, the grain
      const bw = 0.09;
      const bi = Math.floor(u / bw);
      const fu = u / bw - bi;
      const end = Math.floor(z / 1.3 + hash(bi) * 3);
      const tone = hash(bi * 7 + end * 13) - 0.5;
      const grain = sat(1 - fw * 30) * (vnoise(u * 50, z * 3, 4) - 0.5);
      const seam = sat((0.04 - Math.min(fu, 1 - fu)) / Math.max(0.02, fw / bw)) * sat(1 - fw * 20);
      let r0 = 214 + tone * 30 + grain * 30;
      let g0 = 160 + tone * 26 + grain * 24;
      let b0 = 100 + tone * 20 + grain * 18;
      r0 *= 1 - seam * 0.3;
      g0 *= 1 - seam * 0.3;
      b0 *= 1 - seam * 0.3;
      // the key: painted deep red between its lane lines, up to the baseline
      const inKey = Math.abs(u) < 0.95 && z < BASE_Z;
      if (inKey) {
        r0 = lerp(r0, 150, 0.85);
        g0 = lerp(g0, 34, 0.85);
        b0 = lerp(b0, 40, 0.85);
      }
      // the lines: the lane lines, the baseline, the restricted arc
      const lw = Math.max(0.03, fw * 1.2);
      const lane = Math.abs(Math.abs(u) - 0.95) < lw && z < BASE_Z ? 1 : 0;
      const base = Math.abs(z - BASE_Z) < lw * 3 ? 1 : 0;
      const arc = Math.abs(Math.hypot(u, (z - BASE_Z + 0.4) * 1) - 0.9) < lw && z < BASE_Z - 0.2 ? 1 : 0;
      const ln = Math.max(lane, base, arc);
      r0 = lerp(r0, 244, ln);
      g0 = lerp(g0, 240, ln);
      b0 = lerp(b0, 232, ln);
      // the varnish: the floodlights in it, long soft streaks towards us, the stands' dark nearer the boards
      let gloss = 0;
      for (const l of LAMPS) gloss += Math.exp(-(((u - l * (z / 3)) / (0.35 + z * 0.05)) ** 2)) * sat((z - 1.6) / 3);
      const dark = sat((z - 3.2) / 1.6) * 0.35;
      r0 = r0 * (1 - dark) + 120 * gloss;
      g0 = g0 * (1 - dark) + 110 * gloss;
      b0 = b0 * (1 - dark) + 96 * gloss;
      const q = (j * PW + i) * 4;
      img.data[q] = r0;
      img.data[q + 1] = g0;
      img.data[q + 2] = b0;
      img.data[q + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0);
  ctx.drawImage(c, 0, y0, W, H - y0);
}

/** The LED boards along the baseline: their black frame (the scrolling lights are live). */
function ledFrame(ctx: Ctx): void {
  ctx.fillStyle = '#0a0a12';
  ctx.fillRect(0, LED.y0 - 2, W, LED.y1 - LED.y0 + 4);
  ctx.fillStyle = '#3a3a48';
  ctx.fillRect(0, LED.y0 - 3, W, 1.4);
  ctx.fillRect(0, LED.y1 + 1, W, 1);
}

/** The backboard over us: glass in a white frame, its orange box, struts going up into the dark; the shot clock's
 *  housing on top. */
function backboard(ctx: Ctx): void {
  const B = BOARD;
  // the struts up into the roof
  ctx.strokeStyle = '#3a3e4a';
  ctx.lineWidth = 5;
  for (const [x0, x1] of [
    [B.x + 20, B.x - 30],
    [B.x + B.w - 20, B.x + B.w + 30],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x0, B.y + 10);
    ctx.lineTo(x1, -4);
    ctx.stroke();
  }
  // the glass: the stands through it, a little brighter, a sheen
  const glass = (c: Ctx) => c.roundRect(B.x, B.y, B.w, B.h, 4);
  within(ctx, glass, () => {
    ctx.fillStyle = rgba('#c8e0ff', 0.12);
    ctx.fillRect(B.x, B.y, B.w, B.h);
    const g = ctx.createLinearGradient(B.x, B.y, B.x + B.w, B.y + B.h);
    g.addColorStop(0, rgba('#ffffff', 0.18));
    g.addColorStop(0.3, rgba('#ffffff', 0.02));
    g.addColorStop(0.55, rgba('#ffffff', 0.12));
    g.addColorStop(0.6, rgba('#ffffff', 0));
    ctx.fillStyle = g;
    ctx.fillRect(B.x, B.y, B.w, B.h);
    // the floodlights held in the glass: soft discs, and a long diagonal sheen across its upper left
    for (const [x, y, rr] of [
      [B.x + 40, B.y + 18, 12],
      [B.x + 120, B.y + 12, 9],
      [B.x + 196, B.y + 22, 14],
    ]) {
      glowFast(ctx, x, y, rr * 2.4, '#fff4dc', 0.35);
      ctx.fillStyle = rgba('#fffaf0', 0.4);
      ctx.beginPath();
      ctx.arc(x, y, rr * 0.45, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = rgba('#ffffff', 0.14);
    ctx.beginPath();
    ctx.moveTo(B.x + 10, B.y + B.h);
    ctx.lineTo(B.x + 60, B.y);
    ctx.lineTo(B.x + 84, B.y);
    ctx.lineTo(B.x + 34, B.y + B.h);
    ctx.fill();
    // its thickness: the glass's edge seen from under, a green-grey band along the bottom
    ctx.fillStyle = rgba('#7ab8a8', 0.5);
    ctx.fillRect(B.x, B.y + B.h - 5, B.w, 5);
  });
  ctx.strokeStyle = '#f4f4f8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  glass(ctx);
  ctx.stroke();
  ctx.strokeStyle = '#2a2a34';
  ctx.lineWidth = 1;
  ctx.stroke();
  // the box over the rim
  ctx.strokeStyle = '#f08a2a';
  ctx.lineWidth = 3.4;
  ctx.strokeRect(RIM.x - 34, B.y + B.h - 44, 68, 38);
  // the padding along its bottom edge
  const pad = { x: B.x - 2, y: B.y + B.h - 2, w: B.w + 4, h: 9 };
  solid(ctx, (c) => c.roundRect(pad.x, pad.y, pad.w, pad.h, 4), pad, 'rubber', '#1a3a8a', { line: 1.2 });
  // the bracket down to the rim
  ctx.fillStyle = '#5a5e6a';
  ctx.fillRect(RIM.x - 14, B.y + B.h + 4, 28, RIM.y - (B.y + B.h) - 6);
  // the shot clock's housing on top
  const K = CLOCK;
  solid(ctx, (c) => c.roundRect(K.x, K.y, K.w, K.h, 4), K, 'plastic', '#14161e', { line: 1.4 });
  ctx.fillStyle = '#05060a';
  ctx.fillRect(K.x + 6, K.y + 5, K.w - 12, K.h - 10);
  // the unlit segments, ghosted
  digits(ctx, ' 8.8', rgba('#1c0608', 0.9));
}

/** The clock's digits: seven segments. */
function digits(ctx: Ctx, s: string, col: string): void {
  const K = CLOCK;
  const dh = K.h - 14;
  const dw = dh * 0.5;
  const segs: Record<string, number[]> = {
    '0': [0, 1, 2, 4, 5, 6],
    '1': [2, 5],
    '2': [0, 2, 3, 4, 6],
    '3': [0, 2, 3, 5, 6],
    '4': [1, 2, 3, 5],
    '5': [0, 1, 3, 5, 6],
    '6': [0, 1, 3, 4, 5, 6],
    '7': [0, 2, 5],
    '8': [0, 1, 2, 3, 4, 5, 6],
    '9': [0, 1, 2, 3, 5, 6],
  };
  ctx.fillStyle = col;
  let x = K.x + (K.w - (3 * (dw + 6) - 2)) / 2;
  const y = K.y + 7;
  for (const ch of s) {
    if (ch === '.') {
      ctx.beginPath();
      ctx.arc(x - 2, y + dh, 2, 0, TAU);
      ctx.fill();
      x += 4;
      continue;
    }
    const on = segs[ch] ?? [];
    const t = 4.4;
    const seg = (i: number) => {
      // 0 top, 1 top-left, 2 top-right, 3 middle, 4 bottom-left, 5 bottom-right, 6 bottom
      const h2 = dh / 2;
      const rects: [number, number, number, number][] = [
        [x + 1, y, dw - 2, t],
        [x, y + 1, t, h2 - 1],
        [x + dw - t, y + 1, t, h2 - 1],
        [x + 1, y + h2 - t / 2, dw - 2, t],
        [x, y + h2 + 1, t, h2 - 1],
        [x + dw - t, y + h2 + 1, t, h2 - 1],
        [x + 1, y + dh - t, dw - 2, t],
      ];
      const [a, b, c, d] = rects[i];
      ctx.fillRect(a, b, c, d);
    };
    for (const i of on) seg(i);
    x += dw + 6;
  }
}

/** Courtside behind the boards, where the bench is: a rack of match balls on the left, the team's water cooler and
 *  its towels on the right. Lit from the roof, the stands' dark behind. */
function courtside(ctx: Ctx): void {
  const ink = '#140c12';
  const ball = (x: number, y: number, rr: number) => {
    const g = ctx.createRadialGradient(x - rr * 0.35, y - rr * 0.45, rr * 0.1, x, y, rr);
    g.addColorStop(0, '#ffb070');
    g.addColorStop(0.45, '#e2681e');
    g.addColorStop(1, '#6a2408');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, TAU);
    ctx.clip();
    ctx.strokeStyle = rgba(ink, 0.85);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - rr, y + rr * 0.05);
    ctx.quadraticCurveTo(x, y + rr * 0.25, x + rr, y + rr * 0.05);
    ctx.moveTo(x + rr * 0.05, y - rr);
    ctx.quadraticCurveTo(x - rr * 0.15, y, x + rr * 0.05, y + rr);
    ctx.moveTo(x - rr * 0.7, y - rr * 0.8);
    ctx.quadraticCurveTo(x - rr * 0.2, y, x - rr * 0.7, y + rr * 0.8);
    ctx.moveTo(x + rr * 0.8, y - rr * 0.7);
    ctx.quadraticCurveTo(x + rr * 0.35, y, x + rr * 0.8, y + rr * 0.7);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, TAU);
    ctx.stroke();
    // (the floods' highlight)
    ctx.fillStyle = rgba('#fff4e0', 0.5);
    ctx.beginPath();
    ctx.ellipse(x - rr * 0.38, y - rr * 0.52, rr * 0.28, rr * 0.16, -0.5, 0, TAU);
    ctx.fill();
  };
  // the ball rack: a chrome frame, two rows of balls
  const RX = 40;
  const RW = 120;
  const metal = (x: number, y: number, w: number, h: number) => {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#e8ecf4');
    g.addColorStop(0.5, '#7a7e8e');
    g.addColorStop(1, '#3a3c48');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  };
  lightPool(ctx, RX + RW / 2, LED.y0 - 2, 90, 14, '#000000', 0.4, 'source-over');
  metal(RX, 150, 3, LED.y0 - 150);
  metal(RX + RW - 3, 150, 3, LED.y0 - 150);
  for (let i = 0; i < 5; i++) ball(RX + 14 + i * 23, 184, 11);
  metal(RX - 2, 194, RW + 4, 3);
  for (let i = 0; i < 5; i++) ball(RX + 14 + i * 23 + (i % 2) * 1.5, 161, 11);
  metal(RX - 2, 171, RW + 4, 3);
  metal(RX - 3, 148, RW + 6, 3);
  // the water cooler on the right: an orange drum, its lid and tap, towels
  const CX = 440;
  lightPool(ctx, CX, LED.y0 - 2, 70, 12, '#000000', 0.4, 'source-over');
  const g = ctx.createLinearGradient(CX - 26, 0, CX + 26, 0);
  g.addColorStop(0, '#ffb060');
  g.addColorStop(0.35, '#f07a1a');
  g.addColorStop(1, '#7a3008');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(CX - 26, 140, 52, LED.y0 - 138, 6);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = rgba('#5a2008', 0.6);
  ctx.fillRect(CX - 26, 160, 52, 2);
  ctx.fillRect(CX - 26, 184, 52, 2);
  const lid = ctx.createLinearGradient(CX - 28, 0, CX + 28, 0);
  lid.addColorStop(0, '#d8dce6');
  lid.addColorStop(1, '#6a6e7e');
  ctx.fillStyle = lid;
  ctx.beginPath();
  ctx.roundRect(CX - 28, 132, 56, 10, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e8ecf4';
  ctx.fillRect(CX - 6, 170, 12, 6);
  ctx.strokeRect(CX - 6, 170, 12, 6);
  // the towels, folded in a stack on its other side
  for (let i = 0; i < 4; i++) {
    const y = LED.y0 - 9 - i * 9;
    const x = CX + 34 + (i % 2) * 2;
    const tg = ctx.createLinearGradient(0, y, 0, y + 9);
    tg.addColorStop(0, '#ffffff');
    tg.addColorStop(1, '#b8bccc');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.roundRect(x, y, 34, 9, 4);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = rgba('#3a5ac8', 0.7);
    ctx.fillRect(x + 4, y + 3.5, 26, 1.6);
  }
}

function world(ctx: Ctx, r: R): void {
  stands(ctx, r);
  floor(ctx);
  courtside(ctx);
  ledFrame(ctx);
}

// ——— the parts ———

interface Parts {
  top: HTMLCanvasElement;
  led: HTMLCanvasElement;
  board: HTMLCanvasElement;
}
/** The backboard's sprite. */
const BB = { x: 120, y: 0, w: 320, h: 172 };

/** The LED boards' strip: FEETZA and stars, twice its width so it scrolls round. */
const LED_TILE = 280;
function ledStrip(): HTMLCanvasElement {
  const h = LED.y1 - LED.y0;
  const [c, x] = makeCanvas(LED_TILE * 2 + W, h);
  for (let rep = 0; rep * LED_TILE < c.width; rep++) {
    const ox = rep * LED_TILE;
    const g = x.createLinearGradient(ox, 0, ox + LED_TILE, 0);
    g.addColorStop(0, '#c8202a');
    g.addColorStop(0.5, '#e8402a');
    g.addColorStop(1, '#c8202a');
    x.fillStyle = g;
    x.fillRect(ox, 0, LED_TILE, h);
    x.font = '700 15px Fredoka, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = '#fff4d8';
    x.fillText('FEETZA', ox + 80, h / 2 + 1);
    x.fillStyle = '#ffd040';
    x.fillText('★ OVERTIME ★', ox + 200, h / 2 + 1);
  }
  // the dot matrix
  x.fillStyle = rgba('#000000', 0.25);
  for (let yy = 0; yy < h; yy += 2) x.fillRect(0, yy, c.width, 0.7);
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const relief = yield* reliefTopSteps('pepperoni');
  // (a small copy: it's never more than 130 wide)
  const [top, tx] = makeCanvas(150, 150);
  tx.drawImage(relief, 0, 0, 150, 150);
  yield;
  const led = ledStrip();
  yield;
  const [board, bx] = makeCanvas(BB.w, BB.h);
  bx.translate(-BB.x, -BB.y);
  backboard(bx);
  return (partsC.v = { top, led, board });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

// ——— live ———

/** The LED boards scrolling (a whole tile a loop). */
function ledBoards(ctx: Ctx, P: Parts, t: number): void {
  const off = ((t / LOOP) * LED_TILE) % LED_TILE;
  ctx.drawImage(P.led, -off, LED.y0);
  // at the buzzer they flash
  const fl = bump(t, SWISH, SWISH + 1.2);
  if (fl > 0) {
    ctx.fillStyle = rgba('#ffffff', 0.3 * fl * (0.5 + 0.5 * Math.cos((t - SWISH) * TAU * 2)));
    ctx.fillRect(0, LED.y0, W, LED.y1 - LED.y0);
  }
  // (the hoop's shadow across them, so the net reads against them)
  const sh = ctx.createLinearGradient(RIM.x - 90, 0, RIM.x + 90, 0);
  sh.addColorStop(0, rgba('#1a0408', 0));
  sh.addColorStop(0.3, rgba('#1a0408', 0.5));
  sh.addColorStop(0.7, rgba('#1a0408', 0.5));
  sh.addColorStop(1, rgba('#1a0408', 0));
  ctx.fillStyle = sh;
  ctx.fillRect(RIM.x - 90, LED.y0, 180, LED.y1 - LED.y0);
  // their glow down on the floor
  glowFast(ctx, W / 2, LED.y1 + 4, 200, '#ff4a3a', 0.12);
}

/** Confetti let go from the roof at the buzzer: paper squares fluttering down through the floodlights' bloom (behind the
 *  backboard, over the stands), each turning over as it falls, all faded before the loop comes round. */
const CONFETTI_COLS = ['#ff4a3a', '#ffd040', '#fff4e8', '#4a8aff', '#ff8a2a'];
function confetti(ctx: Ctx, t: number): void {
  for (let i = 0; i < 150; i++) {
    const t0 = SHOT + 0.05 + hash(i * 2.7) ** 2 * 0.9;
    const d = t - t0;
    if (d <= 0) continue;
    const near = hash(i * 9.1);
    const sz = 3.6 + near * 4.4;
    const y = -8 + hash(i * 4.3) * 30 + d * (44 + near * 40);
    const x = hash(i * 6.9) * W + Math.sin(d * (2 + near * 2) + i) * (6 + near * 8);
    const a = sat(d / 0.15) * sat((LOOP - 0.35 - t) / 0.7) * sat((LED.y0 - y) / 16) * (0.75 + near * 0.25);
    if (a <= 0) continue;
    const turn = Math.cos(d * (5 + hash(i) * 6) + i);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(i + d * (hash(i * 3.1) - 0.5) * 3);
    const col = CONFETTI_COLS[i % CONFETTI_COLS.length];
    // (the face catching the floods brighter than the back)
    ctx.fillStyle = rgba(turn > 0 ? mix(col, '#ffffff', 0.25) : mix(col, '#20142a', 0.35), a);
    const hh = Math.max(0.6, sz * 1.2 * Math.abs(turn));
    ctx.fillRect(-sz / 2, -hh / 2, sz, hh);
    ctx.restore();
  }
}

/** Camera flashes popping in the stands after the buzzer, and one or two before. */
function flashes(ctx: Ctx, t: number): void {
  for (let i = 0; i < 16; i++) {
    const t0 = i < 3 ? 0.6 + i * 0.6 : SWISH + 0.05 + hash(i) * (i < 12 ? 1.6 : 3);
    const a = bump(t, t0, t0 + 0.14);
    if (a <= 0) continue;
    const x = 20 + hash(i * 5.1) * (W - 40);
    const y = 50 + hash(i * 7.7) * 84;
    glowFast(ctx, x, y, 22, '#ffffff', 0.8 * a);
    glowFast(ctx, x, y, 6, '#ffffff', a);
  }
}

/** The shot clock: running down in tenths with the pizza in the air, 0.0 at the buzzer (flashing red), then held. */
function clock(ctx: Ctx, t: number): void {
  // (switched off as the loop ends, and on again as it starts: the reset)
  const on = sat(t / 0.12) * sat((LOOP - 0.05 - t) / 0.2);
  ctx.save();
  ctx.globalAlpha = on;
  const v = Math.max(0, SHOT - t);
  const s = t < SHOT ? v.toFixed(1) : '0.0';
  const hot = t >= SHOT;
  const flash = hot && t < SHOT + 1.6 ? 0.7 + 0.3 * Math.cos((t - SHOT) * TAU * 2.5) : 1;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const K = CLOCK;
  glowFast(ctx, K.x + K.w / 2, K.y + K.h / 2, hot ? 80 : 40, '#ff2a1a', (hot ? 0.5 : 0.25) * flash);
  ctx.restore();
  digits(ctx, s.length === 3 ? ` ${s}` : s, hot ? mix('#a01a10', '#ff4a32', (flash - 0.4) / 0.6) : '#ff8a4a');

  // the backboard's red light round its edge at the buzzer
  if (hot) {
    const B = BOARD;
    const a = t < SHOT + 2.6 ? flash : sat(1 - (t - SHOT - 2.6) / 0.6);
    if (a > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba('#ff2a1a', 0.7 * a);
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(B.x + 4, B.y + 4, B.w - 8, B.h - 8, 3);
      ctx.stroke();
      ctx.strokeStyle = rgba('#ffd0c8', 0.9 * a);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

/** The pizza's place and size at t (null when it's out of the picture): its flight, its drop through the net, the
 *  bounce, the skid away. `spin` its turn, `sq` how much of its top faces us. */
function pizzaAt(t: number): { x: number; y: number; w: number; spin: number; sq: number; inNet: boolean } | null {
  if (t < 0.15) return null;
  if (t < SHOT) {
    // in from behind us at the lower left, rising, falling away towards the rim, smaller as it goes
    const k = (t - 0.15) / (SHOT - 0.15);
    const e = k;
    const x0 = -70;
    const y0 = 240;
    const x1 = RIM.x;
    const y1 = RIM.y - 10;
    const x = lerp(x0, x1, 1 - (1 - e) ** 1.6);
    const y = lerp(y0, y1, e) - 230 * e * (1 - e) * 1.2;
    return { x, y, w: lerp(130, 56, 1 - (1 - k) ** 2), spin: t * 9, sq: lerp(0.75, 0.35, k), inNet: false };
  }
  if (t < SWISH + 0.25) {
    // down through the rim and the net
    const k = (t - SHOT) / (SWISH + 0.25 - SHOT);
    return { x: RIM.x, y: lerp(RIM.y - 10, RIM.y + NET.h + 14, k * k), w: 56, spin: t * 9, sq: lerp(0.35, 0.3, k), inNet: true };
  }
  // the bounce on the floor under the basket, then a skid away to the right and towards us, spinning
  const fy = sy(-1, 3.9);
  const d = t - (SWISH + 0.25);
  const fall0 = RIM.y + NET.h + 14;
  if (d < 0.25) return { x: RIM.x, y: lerp(fall0, fy, (d / 0.25) ** 2), w: 52, spin: t * 9, sq: 0.3, inNet: false };
  const b = d - 0.25;
  const hop = Math.max(0, Math.sin((b / 0.45) * Math.PI)) * (b < 0.45 ? 26 : 0);
  const k = sat((b - 0.2) / 2.2);
  const x = lerp(RIM.x, W + 90, ease(k) * 0.4 + k * 0.6);
  const y = lerp(fy, H + 50, k ** 1.4) - hop;
  if (x > W + 80) return null;
  return { x, y, w: lerp(52, 130, k), spin: t * 9 - b * 4, sq: 0.3, inNet: false };
}

/** The pizza: its top turned by `spin`, squashed to `sq`, a band of crust under it. */
function pizza(ctx: Ctx, P: Parts, p: { x: number; y: number; w: number; spin: number; sq: number }): void {
  const rx = p.w / 2;
  const ry = rx * p.sq;
  ctx.save();
  ctx.translate(p.x, p.y);
  // its crust's edge
  ctx.fillStyle = '#9a5a24';
  ctx.beginPath();
  ctx.ellipse(0, ry * 0.25 + 2, rx, ry, 0, 0, TAU);
  ctx.fill();
  ctx.scale(1, p.sq);
  ctx.rotate(p.spin);
  ctx.drawImage(P.top, -rx, -rx, rx * 2, rx * 2);
  ctx.restore();
}

/** The net: strings from the rim down to its narrow foot, knotted into diamonds; a swish whips it as the pizza
 *  drops through. `front`: its near half only. */
function net(ctx: Ctx, t: number, front: boolean): void {
  const sw = t > SHOT ? Math.exp(-(t - SHOT) * 3) * Math.sin((t - SHOT) * 22) : 0;
  const pass = bump(t, SHOT, SWISH + 0.25);
  const N = 14;
  const rows = 5;
  const pt = (i: number, row: number): [number, number] => {
    const a = (i / N) * TAU;
    const k = row / rows;
    // (bulging as the pizza passes, whipping after)
    const rr = lerp(RIM.rx, NET.rb, k) * (1 + pass * 0.35 * Math.sin(k * Math.PI)) + sw * 6 * k;
    const yy = RIM.y + k * NET.h * (1 - pass * 0.12) + Math.sin(a) * lerp(RIM.ry, RIM.ry * 0.5, k) + sw * 8 * k * k;
    return [RIM.x + Math.cos(a + sw * 0.3 * k) * rr, yy];
  };
  ctx.lineWidth = 1.3;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU;
    const near = Math.sin(a) > 0;
    if (near !== front) continue;
    ctx.strokeStyle = front ? 'rgba(250,250,252,0.95)' : 'rgba(170,170,190,0.7)';
    // the diamond strings: down and across to the next post on each row
    ctx.beginPath();
    for (let row = 0; row < rows; row++) {
      const [x0, y0] = pt(i + (row % 2) * 0.5, row);
      const [x1, y1] = pt(i + ((row + 1) % 2) * 0.5, row + 1);
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      const [x2, y2] = pt(i + 1 - (row % 2) * 0.5, row);
      ctx.moveTo(x2, y2);
      ctx.lineTo(x1, y1);
    }
    ctx.stroke();
  }
}

/** The rim: an orange tube; `front` its near half (drawn over the net's top and the pizza going through). */
function rim(ctx: Ctx, front: boolean): void {
  ctx.lineWidth = 4.4;
  ctx.strokeStyle = front ? '#ff7a2a' : '#c05018';
  ctx.beginPath();
  ctx.ellipse(RIM.x, RIM.y, RIM.rx, RIM.ry, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
  ctx.stroke();
  if (front) {
    ctx.strokeStyle = rgba('#ffd0a0', 0.8);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(RIM.x, RIM.y - 1.4, RIM.rx, RIM.ry, 0, 0.3, Math.PI - 0.3);
    ctx.stroke();
  }
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  flashes(ctx, t);
  confetti(ctx, t);
  ledBoards(ctx, P, t);
  ctx.drawImage(P.board, BB.x, BB.y);
  clock(ctx, t);
  const p = pizzaAt(t);
  // (in the air beyond the rim, it's behind the backboard's bracket and the net; going through, between the net's halves)
  rim(ctx, false);
  net(ctx, t, false);
  if (p && p.inNet) {
    // (lit as it drops through: the floods catch it)
    glowFast(ctx, p.x, p.y, 40, '#ffe0a0', 0.22);
    pizza(ctx, P, p);
  }
  net(ctx, t, true);
  rim(ctx, true);
  if (p && !p.inNet) {
    if (p.y > LED.y1) groundShadow(ctx, p.x + 4, sy(-1, 3.9) + (p.y - sy(-1, 3.9)) * 0.9 + 3, p.w * 0.5, p.w * 0.1, 0.5, '#2a1408');
    // (its blur along its flight: two fading ghosts behind it)
    if (t < SHOT) {
      for (const [dt, a] of [[0.1, 0.14], [0.05, 0.28]] as const) {
        const q = pizzaAt(t - dt);
        if (!q) continue;
        ctx.globalAlpha = a;
        pizza(ctx, P, q);
      }
      ctx.globalAlpha = 1;
    }
    pizza(ctx, P, p);
  }
  // the swish: a flash of light in the net
  const sw = bump(t, SHOT + 0.24, SHOT + 0.7);
  if (sw > 0) {
    glowFast(ctx, RIM.x, RIM.y + 26, 90, '#fff4d8', 0.45 * sw);
    glowFast(ctx, RIM.x, RIM.y + 20, 36, '#ffffff', 0.35 * sw);
  }
}

const STILL_T = SHOT + 0.2;

export const OVERTIME_CARD: CardSceneSpec = {
  id: 'overtime',
  frame: 'window',
  motion: 'moving',
  focus: { x: 280, y: 140, r: 120 },
  budget: 2.25 * 1048576,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff4e8', 0.03, { warm: '#ffc890', cool: '#4a5ac8', a: 0.14 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#06060c', 0.5),
};

registerCardScene(OVERTIME_CARD, (k) => {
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
