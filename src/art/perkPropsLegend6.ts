// Sprites for the pizza plan's Act 6 Legendaries (src/content/pizzas/legendaries/act6.ts): Hammy Ha's charge and beam (the ki orb
// of glowing speck, the pink-gold beam, its sparks); The Witching Hour's haunted clock (the Phantom King's spectral
// clock face and its two hands, the hourglass and its sand); and Yeti's Igloo (the igloo of packed snow round a pie,
// in one to three courses, its chunks of snow, the Yeti's footprint). Drawn once on canvases in the game's style
// (src/art/perkProps.ts): a dark outline, soft gradients, one light from the top left, a sheen.

import { ellipse, makeCanvas, rgba, rng, shade, type Ctx } from './util';

const INK = '#2a1810';
const TAU = Math.PI * 2;

/** Hammy Ha's colours: the ham's pink, the ki's gold, the white-hot core. */
export const HAM = { pink: '#ff6fb4', rose: '#e8457e', gold: '#ffd23f', white: '#fff6e8' } as const;
/** The Phantom King's spectral blue, and the candle's gold. */
export const GHOST = { blue: '#9ad8ff', deep: '#3a4f8a', pale: '#e8f6ff', gold: '#ffd27a' } as const;
/** Packed snow: its light, its body, its shade, and the ice's blue. */
export const SNOW = { lit: '#ffffff', body: '#e6f2fb', shade: '#a9c6dc', ice: '#bfe6ff' } as const;

function glow(ctx: Ctx, x: number, y: number, r: number, col: string, a: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(0.45, rgba(col, a * 0.45));
  g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** A four-pointed glint. */
function star4(ctx: Ctx, x: number, y: number, r: number, col: string, a = 0.95): void {
  ctx.fillStyle = rgba(col, a);
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * 0.14, y - r * 0.14, x + r, y);
  ctx.quadraticCurveTo(x + r * 0.14, y + r * 0.14, x, y + r);
  ctx.quadraticCurveTo(x - r * 0.14, y + r * 0.14, x - r, y);
  ctx.quadraticCurveTo(x - r * 0.14, y - r * 0.14, x, y - r);
  ctx.fill();
}

// ════════════════════════════ Hammy Ha ════════════════════════════

/** The HA! beam, drawn upright (a slice of it: stretched up its lane): white-hot at its core, gold, then the ham's
 *  pink at its edges, with streaks of light running up it. */
export function drawHamBeam(): HTMLCanvasElement {
  const W0 = 160;
  const H0 = 256;
  const [c, ctx] = makeCanvas(W0, H0);
  const g = ctx.createLinearGradient(0, 0, W0, 0);
  g.addColorStop(0, rgba(HAM.rose, 0));
  g.addColorStop(0.12, rgba(HAM.rose, 0.35));
  g.addColorStop(0.26, rgba(HAM.pink, 0.8));
  g.addColorStop(0.38, rgba(HAM.gold, 0.95));
  g.addColorStop(0.46, rgba(HAM.white, 1));
  g.addColorStop(0.54, rgba(HAM.white, 1));
  g.addColorStop(0.62, rgba(HAM.gold, 0.95));
  g.addColorStop(0.74, rgba(HAM.pink, 0.8));
  g.addColorStop(0.88, rgba(HAM.rose, 0.35));
  g.addColorStop(1, rgba(HAM.rose, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W0, H0);
  // streaks of light running up it (they tile: each wraps top to bottom)
  const r = rng(27);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 14; i++) {
    const x = W0 * (0.3 + r() * 0.4);
    const y = r() * H0;
    const h = 30 + r() * 70;
    const w = 2 + r() * 4;
    for (const dy of [0, -H0, H0]) {
      const sg = ctx.createLinearGradient(0, y + dy, 0, y + dy + h);
      sg.addColorStop(0, rgba('#ffffff', 0));
      sg.addColorStop(0.5, rgba(i % 3 ? '#ffffff' : HAM.gold, 0.55));
      sg.addColorStop(1, rgba('#ffffff', 0));
      ctx.fillStyle = sg;
      ctx.fillRect(x - w / 2, y + dy, w, h);
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

/** The ki orb: a ball of glowing speck-pink energy with a gold heart, crackling, the light off its top left. */
export function drawKiOrb(): HTMLCanvasElement {
  const S0 = 180;
  const [c, ctx] = makeCanvas(S0, S0);
  const cx = S0 / 2;
  const cy = S0 / 2;
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, cx, cy, 88, HAM.pink, 0.55);
  glow(ctx, cx, cy, 60, HAM.gold, 0.6);
  ctx.globalCompositeOperation = 'source-over';
  // the ball
  const g = ctx.createRadialGradient(cx - 12, cy - 14, 4, cx, cy, 44);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.3, HAM.white);
  g.addColorStop(0.6, HAM.gold);
  g.addColorStop(0.85, HAM.pink);
  g.addColorStop(1, rgba(HAM.rose, 0.9));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 44, 0, TAU);
  ctx.fill();
  // the crackle: forked threads of light round it
  const r = rng(61);
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    let a = (i / 7) * TAU + r() * 0.5;
    let x = cx + Math.cos(a) * 30;
    let y = cy + Math.sin(a) * 30;
    ctx.strokeStyle = rgba(i % 2 ? '#ffffff' : HAM.gold, 0.85);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 4; k++) {
      a += (r() - 0.5) * 0.9;
      const d = 9 + r() * 9;
      x += Math.cos(a) * d;
      y += Math.sin(a) * d;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // a sheen
  ctx.fillStyle = rgba('#ffffff', 0.7);
  ellipse(ctx, cx - 14, cy - 18, 13, 7, -0.6);
  ctx.fill();
  return c;
}

/** A spark off the charge: a little pink-gold star with a glow. */
export function drawHamSpark(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(48, 48);
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 24, 24, 22, HAM.pink, 0.6);
  ctx.globalCompositeOperation = 'source-over';
  star4(ctx, 24, 24, 20, HAM.gold, 0.95);
  star4(ctx, 24, 24, 11, '#ffffff', 1);
  return c;
}

// ════════════════════════════ The Witching Hour ════════════════════════════

const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

/** The Phantom King's clock face (no hands: they're drawn on their own and turned): a spectral dial in pale ghostly
 *  blue, its Roman numerals and minute ticks, a chased gilt bezel gone ghostly, a crack across it and a cobweb in
 *  its corner. Meant for ADD over a dark table, and to read over the feet. */
export function drawGhostClock(): HTMLCanvasElement {
  const S0 = 260;
  const [c, ctx] = makeCanvas(S0, S0);
  const cx = S0 / 2;
  const cy = S0 / 2;
  const R = 112;
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, cx, cy, 128, GHOST.blue, 0.35);
  ctx.globalCompositeOperation = 'source-over';
  // the dial: pale, see-through at the middle
  const g = ctx.createRadialGradient(cx - 20, cy - 24, 10, cx, cy, R);
  g.addColorStop(0, rgba(GHOST.pale, 0.55));
  g.addColorStop(0.7, rgba(GHOST.blue, 0.32));
  g.addColorStop(1, rgba(GHOST.deep, 0.5));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.fill();
  // the bezel: two rims and a beaded band between them
  ctx.lineWidth = 7;
  ctx.strokeStyle = rgba(GHOST.pale, 0.9);
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = rgba(GHOST.blue, 0.9);
  ctx.beginPath();
  ctx.arc(cx, cy, R - 11, 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU;
    const big = i % 5 === 0;
    ctx.strokeStyle = rgba(GHOST.pale, big ? 0.95 : 0.6);
    ctx.lineWidth = big ? 3.4 : 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (R - 13), cy + Math.sin(a) * (R - 13));
    ctx.lineTo(cx + Math.cos(a) * (R - (big ? 24 : 18)), cy + Math.sin(a) * (R - (big ? 24 : 18)));
    ctx.stroke();
  }
  // the numerals
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 19px Georgia, "Times New Roman", serif';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU - Math.PI / 2;
    const x = cx + Math.cos(a) * (R - 40);
    const y = cy + Math.sin(a) * (R - 40);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + Math.PI / 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = rgba(GHOST.deep, 0.8);
    ctx.strokeText(ROMAN[i], 0, 0);
    ctx.fillStyle = rgba(GHOST.pale, 0.95);
    ctx.fillText(ROMAN[i], 0, 0);
    ctx.restore();
  }
  // a crack across the glass
  ctx.strokeStyle = rgba('#ffffff', 0.55);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx + 30, cy - R + 6);
  ctx.lineTo(cx + 18, cy - 50);
  ctx.lineTo(cx + 34, cy - 28);
  ctx.lineTo(cx + 22, cy + 4);
  ctx.moveTo(cx + 18, cy - 50);
  ctx.lineTo(cx - 4, cy - 62);
  ctx.stroke();
  // a cobweb in its bottom left
  ctx.strokeStyle = rgba(GHOST.pale, 0.5);
  ctx.lineWidth = 1;
  const wx = cx - R * 0.72;
  const wy = cy + R * 0.72;
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i / 4) * (Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(wx + Math.cos(a) * 46, wy + Math.sin(a) * 46);
    ctx.stroke();
  }
  for (const d of [14, 26, 38]) {
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const a = -Math.PI / 2 + (i / 4) * (Math.PI / 2);
      const x = wx + Math.cos(a) * d;
      const y = wy + Math.sin(a) * d;
      if (i) ctx.quadraticCurveTo(wx + Math.cos(a - 0.2) * d * 0.8, wy + Math.sin(a - 0.2) * d * 0.8, x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
  // the hub
  ctx.fillStyle = rgba(GHOST.pale, 0.95);
  ctx.beginPath();
  ctx.arc(cx, cy, 7, 0, TAU);
  ctx.fill();
  return c;
}

/** One of the clock's hands, upright, its pivot at the bottom middle (origin 0.5, 0.88): a spade-tipped hand in
 *  spectral light. `long`: the minute hand. */
export function drawClockHand(long: boolean): HTMLCanvasElement {
  const W0 = 28;
  const H0 = long ? 120 : 86;
  const [c, ctx] = makeCanvas(W0, H0);
  const cx = W0 / 2;
  const py = H0 * 0.88;
  const tip = 6;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 3, py + 8);
  ctx.lineTo(cx - 3.2, tip + 22);
  ctx.quadraticCurveTo(cx - 11, tip + 18, cx, tip);
  ctx.quadraticCurveTo(cx + 11, tip + 18, cx + 3.2, tip + 22);
  ctx.lineTo(cx + 3, py + 8);
  ctx.closePath();
  ctx.fillStyle = rgba(GHOST.pale, 0.95);
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = rgba(GHOST.deep, 0.9);
  ctx.stroke();
  // a little ring cut in its spade
  ctx.strokeStyle = rgba(GHOST.deep, 0.8);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, tip + 13, 3, 0, TAU);
  ctx.stroke();
  return c;
}

/** The hourglass: a dark wood frame with turned posts, the glass catching the light, gold sand trickling from the top
 *  bulb into a heap in the bottom one. */
export function drawHourglass(): HTMLCanvasElement {
  const W0 = 96;
  const H0 = 148;
  const [c, ctx] = makeCanvas(W0, H0);
  const cx = W0 / 2;
  ctx.lineJoin = 'round';
  // the glass: two bulbs, the neck between them
  const glass = () => {
    ctx.beginPath();
    ctx.moveTo(cx - 30, 22);
    ctx.bezierCurveTo(cx - 34, 52, cx - 6, 64, cx - 4, 74);
    ctx.bezierCurveTo(cx - 6, 84, cx - 34, 96, cx - 30, 126);
    ctx.lineTo(cx + 30, 126);
    ctx.bezierCurveTo(cx + 34, 96, cx + 6, 84, cx + 4, 74);
    ctx.bezierCurveTo(cx + 6, 64, cx + 34, 52, cx + 30, 22);
    ctx.closePath();
  };
  glass();
  ctx.fillStyle = rgba(GHOST.pale, 0.28);
  ctx.fill();
  // the sand: what's left in the top, the stream, the heap
  ctx.save();
  glass();
  ctx.clip();
  const sand = ctx.createLinearGradient(0, 40, 0, 126);
  sand.addColorStop(0, '#f6cf7a');
  sand.addColorStop(1, '#c8902e');
  ctx.fillStyle = sand;
  ctx.beginPath();
  ctx.moveTo(cx - 24, 52);
  ctx.quadraticCurveTo(cx, 46, cx + 24, 52);
  ctx.lineTo(cx + 4, 74);
  ctx.lineTo(cx - 4, 74);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(cx - 1.4, 72, 2.8, 40);
  ctx.beginPath();
  ctx.moveTo(cx - 30, 127);
  ctx.quadraticCurveTo(cx - 14, 104, cx, 101);
  ctx.quadraticCurveTo(cx + 14, 104, cx + 30, 127);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  glass();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = rgba(GHOST.deep, 0.95);
  ctx.stroke();
  // the light on the glass
  ctx.strokeStyle = rgba('#ffffff', 0.7);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - 22, 30);
  ctx.quadraticCurveTo(cx - 24, 46, cx - 14, 58);
  ctx.moveTo(cx - 22, 116);
  ctx.quadraticCurveTo(cx - 22, 104, cx - 14, 96);
  ctx.stroke();
  // the frame: caps top and bottom, three turned posts
  const wood = (y: number) => {
    const g = ctx.createLinearGradient(0, y - 8, 0, y + 8);
    g.addColorStop(0, '#8a5a32');
    g.addColorStop(1, '#3e2414');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, y, 42, 9, 0, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = rgba(GHOST.gold, 0.5);
    ctx.beginPath();
    ctx.ellipse(cx - 10, y - 3, 14, 2.4, 0, 0, TAU);
    ctx.fill();
  };
  for (const x of [cx - 36, cx + 36]) {
    const g = ctx.createLinearGradient(x - 4, 0, x + 4, 0);
    g.addColorStop(0, '#9a6a3c');
    g.addColorStop(1, '#3a2010');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 3, 18);
    for (let y = 18; y <= 130; y += 14) ctx.quadraticCurveTo(x - 6, y + 7, x - 3, y + 14);
    ctx.lineTo(x + 3, 130);
    for (let y = 130; y >= 18; y -= 14) ctx.quadraticCurveTo(x + 6, y - 7, x + 3, y - 14);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  wood(16);
  wood(132);
  return c;
}

/** A grain of the hourglass's sand, catching the light. */
export function drawSandGrain(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(14, 14);
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 7, 7, 7, GHOST.gold, 0.7);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#ffe2a0';
  ctx.beginPath();
  ctx.arc(7, 7, 2.2, 0, TAU);
  ctx.fill();
  return c;
}

/** A ghostly wisp: a soft curl of the Cellar's pale blue. */
export function drawWisp(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(90, 120);
  ctx.globalCompositeOperation = 'lighter';
  const r = rng(9);
  for (let i = 0; i < 10; i++) {
    const u = i / 9;
    const x = 45 + Math.sin(u * 5 + 0.6) * 18 * (1 - u * 0.4);
    const y = 104 - u * 90;
    glow(ctx, x, y, 22 - u * 12 + r() * 4, GHOST.blue, 0.32 - u * 0.18);
  }
  return c;
}

// ════════════════════════════ Yeti's Igloo ════════════════════════════

/** The igloo round a pie's plate (as the Cathedral's stone ring is drawn, so it sits the same way: a 320-wide ring, its
 *  inner edge 126 × 38 just outside the plate, its middle 58 px down): `courses` rows of packed snow blocks, each
 *  course a little further in than the one under it, blue shadow in the joints, sparkling where the light catches. */
export function drawIglooRing(courses: number): HTMLCanvasElement {
  const W0 = 320;
  const CH = 12;
  const H0 = 140 + CH * 2;
  const [c, ctx] = makeCanvas(W0, H0);
  const cx = W0 / 2;
  const cy = 58;
  const rx = 126;
  const ry = 38;
  const r = rng(77 + courses);
  // each course, the bottom one first, standing on the table round the plate; each sits a course higher and a little
  // further in, so the top course is the inner edge
  for (let k = courses - 1; k >= 0; k--) {
    const lift = (courses - 1 - k) * CH;
    const inset = (courses - 1 - k) * 4;
    const ORX = 154 - inset;
    const ORY = 52 - inset * 0.33;
    const IRX = rx + 2;
    const IRY = ry + 1;
    const y0 = cy + (courses - 1) * CH - lift;
    const N = 18 + k * 2;
    const off = (k % 2) * 0.5;
    // the front faces (the course's height): front half only
    for (let i = 0; i < N; i++) {
      const a0 = ((i + off) / N) * TAU;
      const a1 = ((i + 1 + off) / N) * TAU;
      if (Math.sin(a0) < -0.05 && Math.sin(a1) < -0.05) continue;
      ctx.beginPath();
      for (let s = 0; s <= 6; s++) {
        const a = a0 + ((a1 - a0) * s) / 6;
        const x = cx + Math.cos(a) * ORX;
        const y = y0 + Math.sin(a) * ORY;
        if (s) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      for (let s = 6; s >= 0; s--) {
        const a = a0 + ((a1 - a0) * s) / 6;
        ctx.lineTo(cx + Math.cos(a) * ORX, y0 + Math.sin(a) * ORY + CH);
      }
      ctx.closePath();
      const lit = 0.5 + 0.5 * -Math.cos((a0 + a1) / 2 + 0.6);
      const g = ctx.createLinearGradient(0, y0, 0, y0 + CH + ORY);
      g.addColorStop(0, shade(SNOW.body, -0.02 + lit * 0.05));
      g.addColorStop(1, shade(SNOW.shade, lit * 0.12 + (r() - 0.5) * 0.04));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#4a6a86';
      ctx.stroke();
    }
    // the top of each block
    for (let i = 0; i < N; i++) {
      const a0 = ((i + off) / N) * TAU + 0.014;
      const a1 = ((i + 1 + off) / N) * TAU - 0.014;
      ctx.beginPath();
      for (let s = 0; s <= 6; s++) {
        const a = a0 + ((a1 - a0) * s) / 6;
        const x = cx + Math.cos(a) * ORX;
        const y = y0 + Math.sin(a) * ORY;
        if (s) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      for (let s = 6; s >= 0; s--) {
        const a = a0 + ((a1 - a0) * s) / 6;
        ctx.lineTo(cx + Math.cos(a) * IRX, y0 + Math.sin(a) * IRY);
      }
      ctx.closePath();
      const mid = (a0 + a1) / 2;
      const lit = 0.5 + 0.5 * -Math.cos(mid + 0.9);
      const g = ctx.createLinearGradient(cx + Math.cos(mid) * IRX, y0 + Math.sin(mid) * IRY, cx + Math.cos(mid) * ORX, y0 + Math.sin(mid) * ORY);
      g.addColorStop(0, shade(SNOW.body, -0.08 + lit * 0.06));
      g.addColorStop(0.5, shade(SNOW.lit, -0.02 - (1 - lit) * 0.08));
      g.addColorStop(1, shade(SNOW.body, -0.03));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#4a6a86';
      ctx.stroke();
      // sparkles in the snow where the light falls
      ctx.save();
      ctx.clip();
      for (let s = 0; s < 3; s++) {
        const a = a0 + (a1 - a0) * r();
        const u = 0.2 + r() * 0.6;
        const x = cx + Math.cos(a) * (IRX + (ORX - IRX) * u);
        const y = y0 + Math.sin(a) * (IRY + (ORY - IRY) * u);
        ctx.fillStyle = rgba(r() < 0.6 ? '#ffffff' : SNOW.ice, 0.6 + r() * 0.4);
        ctx.beginPath();
        ctx.arc(x, y, 0.8 + r() * 1.1, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  return c;
}

/** A chunk of packed snow knocked off the igloo: a rough lump, lit on top, blue in its shadow. */
export function drawSnowChunk(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(40, 34);
  const r = rng(13);
  ctx.beginPath();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    const d = 13 + r() * 5;
    const x = 20 + Math.cos(a) * d;
    const y = 18 + Math.sin(a) * d * 0.8;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
  const g = ctx.createLinearGradient(8, 4, 30, 32);
  g.addColorStop(0, SNOW.lit);
  g.addColorStop(0.6, SNOW.body);
  g.addColorStop(1, SNOW.shade);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#4a6a86';
  ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', 0.8);
  ellipse(ctx, 15, 11, 5, 2.4, -0.4);
  ctx.fill();
  return c;
}

/** The Yeti's footprint pressed in the snow: a big five-toed print, its hollows in blue shade. */
export function drawYetiPrint(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(90, 130);
  const pad = (x: number, y: number, rx: number, ry: number, rot: number) => {
    const g = ctx.createRadialGradient(x - rx * 0.3, y - ry * 0.4, 1, x, y, Math.max(rx, ry));
    g.addColorStop(0, rgba('#6f93b4', 0.65));
    g.addColorStop(1, rgba(SNOW.shade, 0.35));
    ctx.fillStyle = g;
    ellipse(ctx, x, y, rx, ry, rot);
    ctx.fill();
    // the lit lip on its lower edge
    ctx.strokeStyle = rgba('#ffffff', 0.8);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0.2, Math.PI - 0.2);
    ctx.stroke();
  };
  pad(45, 84, 28, 38, 0.05);
  const toes: [number, number, number][] = [[16, 36, 8], [29, 24, 9], [44, 19, 10], [59, 23, 9], [72, 34, 8]];
  for (const [x, y, s] of toes) pad(x, y, s, s * 1.2, 0);
  return c;
}
