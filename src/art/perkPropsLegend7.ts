// Sprites for the pizza plan's Act 7 Legendaries (src/content/pizzas/legendaries/act7.ts), in the Comics act's
// pulp-comic print (bold ink weighted on the shadow side, flat fields modelled with halftone dots, Kirby krackle):
// Doom Gauntlet's armoured gauntlet and its shockwave (the ring of green energy, the black krackle crackling in it);
// Star-Spangled Crust's shield (Captain Pizzeria's: red and white rings, a blue disc with a white star, a steel rim)
// and its star sparks; Midnight Slice's searchlight beam, its crescent reticle, rain streaks and the moon. Drawn once
// on canvases in the game's style (src/art/perkProps.ts): a dark outline, soft gradients, one light from the top left.

import { ellipse, makeCanvas, rgba, rng, shade, type Ctx } from './util';

const INK = '#1a1420';
const TAU = Math.PI * 2;

/** Doomstomp's colours: the gauntlet's iron, its green energy, the krackle's black. */
export const DOOM = { iron: '#7c8a8e', ironLit: '#c4d2d0', ironDeep: '#2e3a3e', green: '#6dff7a', toxic: '#2ed65a', pale: '#e6ffe0', cloak: '#1e6a3a' } as const;
/** Captain Pizzeria's shield: its red, white, blue, the star's white and the rim's steel. */
export const STAR = { red: '#d8283a', redDeep: '#8a1424', white: '#f6f2ea', blue: '#2a4ab8', blueDeep: '#152a6e', steel: '#c8ced8', gold: '#ffd23f' } as const;
/** Goth-Ham's night: the sky's indigo, the searchlight's pale gold, the moon, the mark's violet. */
export const NIGHT = { sky: '#1a1838', deep: '#0c0a1e', beam: '#fff2b8', moon: '#f4ecd0', violet: '#a88aff', rain: '#c8d8ff' } as const;

function glow(ctx: Ctx, x: number, y: number, r: number, col: string, a: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(0.45, rgba(col, a * 0.45));
  g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Halftone dots over the current clip, denser where `k(x, y)` is higher (0…1). */
function dots(ctx: Ctx, w: number, h: number, step: number, col: string, a: number, k: (x: number, y: number) => number): void {
  ctx.fillStyle = rgba(col, a);
  for (let y = step / 2; y < h; y += step)
    for (let x = ((y / step) % 2 ? step / 2 : 0) + step / 4; x < w; x += step) {
      const r = (step / 2) * Math.max(0, Math.min(1, k(x, y)));
      if (r < 0.3) continue;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
}

/** A five-pointed star, its points out to r (the inner corners at r × inner). */
export function starPath(ctx: Ctx, x: number, y: number, r: number, inner = 0.42, rot = -Math.PI / 2): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = rot + (i / 10) * TAU;
    const rr = i % 2 ? r * inner : r;
    if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
}

// ════════════════════════════ Doom Gauntlet ════════════════════════════

/** Doomstomp's gauntlet, a clenched fist seen from the front (knuckles to the camera): riveted iron plates over each
 *  knuckle, a flared cuff with a green cloak's hem at its wrist, green energy crackling between the fingers. */
export function drawGauntlet(): HTMLCanvasElement {
  const S = 220;
  const [c, ctx] = makeCanvas(S, S);
  const r = rng(717);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // the energy behind it
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, S / 2, S * 0.48, S * 0.5, DOOM.green, 0.55);
  ctx.globalCompositeOperation = 'source-over';
  // the cuff, flaring down, with the cloak's hem
  ctx.beginPath();
  ctx.moveTo(S * 0.3, S * 0.66);
  ctx.lineTo(S * 0.7, S * 0.66);
  ctx.lineTo(S * 0.8, S * 0.95);
  ctx.lineTo(S * 0.2, S * 0.95);
  ctx.closePath();
  let g = ctx.createLinearGradient(S * 0.2, 0, S * 0.8, 0);
  g.addColorStop(0, DOOM.ironLit);
  g.addColorStop(0.45, DOOM.iron);
  g.addColorStop(1, DOOM.ironDeep);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = DOOM.cloak;
  ctx.beginPath();
  ctx.moveTo(S * 0.2, S * 0.9);
  for (let i = 0; i <= 6; i++) ctx.lineTo(S * (0.2 + i * 0.1), S * (0.9 + (i % 2) * 0.06));
  ctx.lineTo(S * 0.8, S);
  ctx.lineTo(S * 0.2, S);
  ctx.closePath();
  ctx.fill();
  // the back of the fist: a big rounded block of plate
  ctx.beginPath();
  ctx.moveTo(S * 0.22, S * 0.36);
  ctx.quadraticCurveTo(S * 0.2, S * 0.7, S * 0.34, S * 0.7);
  ctx.lineTo(S * 0.68, S * 0.7);
  ctx.quadraticCurveTo(S * 0.82, S * 0.68, S * 0.8, S * 0.36);
  ctx.closePath();
  g = ctx.createLinearGradient(S * 0.2, S * 0.3, S * 0.8, S * 0.7);
  g.addColorStop(0, DOOM.ironLit);
  g.addColorStop(0.5, DOOM.iron);
  g.addColorStop(1, DOOM.ironDeep);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.stroke();
  // four knuckles, each a riveted plate, the light on their left faces
  for (let i = 0; i < 4; i++) {
    const x = S * (0.28 + i * 0.148);
    const y = S * (0.34 - Math.sin((i / 3) * Math.PI) * 0.04);
    ctx.beginPath();
    ctx.roundRect(x - S * 0.07, y - S * 0.1, S * 0.14, S * 0.2, S * 0.05);
    g = ctx.createLinearGradient(x - S * 0.07, 0, x + S * 0.07, 0);
    g.addColorStop(0, DOOM.ironLit);
    g.addColorStop(0.5, shade(DOOM.iron, 0.05));
    g.addColorStop(1, DOOM.ironDeep);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // its rivet and a glint
    ctx.fillStyle = DOOM.ironDeep;
    ctx.beginPath();
    ctx.arc(x, y - S * 0.045, S * 0.014, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.7);
    ellipse(ctx, x - S * 0.035, y - S * 0.04, S * 0.012, S * 0.04, 0);
    ctx.fill();
  }
  // the thumb across the front
  ctx.beginPath();
  ctx.roundRect(S * 0.3, S * 0.5, S * 0.36, S * 0.1, S * 0.05);
  g = ctx.createLinearGradient(0, S * 0.5, 0, S * 0.6);
  g.addColorStop(0, DOOM.ironLit);
  g.addColorStop(1, DOOM.ironDeep);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.stroke();
  // the shadow side in a dot screen
  ctx.save();
  ctx.beginPath();
  ctx.rect(S * 0.55, S * 0.2, S * 0.3, S * 0.75);
  ctx.clip();
  dots(ctx, S, S, 7, '#0e1a1c', 0.35, (x) => (x - S * 0.55) / (S * 0.3));
  ctx.restore();
  // green energy crackling between the knuckles and off the cuff
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 7; i++) {
    const x0 = S * (0.2 + r() * 0.6);
    const y0 = S * (0.2 + r() * 0.5);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    let x = x0;
    let y = y0;
    for (let k = 0; k < 4; k++) {
      x += (r() - 0.5) * S * 0.12;
      y -= r() * S * 0.08;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = rgba(DOOM.green, 0.85);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = rgba(DOOM.pale, 0.9);
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

/** The shockwave's ring (a texture 256 wide, scaled up as it goes out): a band of green energy, white at its leading
 *  edge, with black krackle blobs riding in it. */
export function drawShockRing(): HTMLCanvasElement {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  const r = rng(71);
  const R = S * 0.46;
  ctx.globalCompositeOperation = 'lighter';
  for (const [w, col, a] of [[22, DOOM.toxic, 0.35], [12, DOOM.green, 0.75], [4, DOOM.pale, 0.95]] as const) {
    ctx.strokeStyle = rgba(col, a);
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, R, 0, TAU);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  // krackle: black blobs strung round the ring, each with a green edge
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU + r() * 0.1;
    const rr = R + (r() - 0.5) * 10;
    const x = S / 2 + Math.cos(a) * rr;
    const y = S / 2 + Math.sin(a) * rr;
    const s = 2.5 + r() * 4;
    ctx.fillStyle = '#0a120c';
    ctx.beginPath();
    ctx.arc(x, y, s, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(DOOM.green, 0.8);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  return c;
}

/** A crackle of Kirby krackle: black blobs in a green burst. */
export function drawKrackle(): HTMLCanvasElement {
  const S = 64;
  const [c, ctx] = makeCanvas(S, S);
  const r = rng(907);
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, S / 2, S / 2, S / 2, DOOM.green, 0.8);
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 9; i++) {
    const a = r() * TAU;
    const d = r() * S * 0.3;
    ctx.fillStyle = '#0a120c';
    ctx.beginPath();
    ctx.arc(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, 2 + r() * 4, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = rgba(DOOM.pale, 0.95);
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, 4, 0, TAU);
  ctx.fill();
  return c;
}

// ════════════════════════════ Star-Spangled Crust ════════════════════════════

/** Captain Pizzeria's shield, face on: a steel rim, red and white rings, a blue disc with a white star, a sheen from
 *  the top left and the dot screen on its shadow side. */
export function drawStarShield(): HTMLCanvasElement {
  const S = 160;
  const [c, ctx] = makeCanvas(S, S);
  const x = S / 2;
  const y = S / 2;
  const R = S * 0.46;
  const ring = (rr: number, col: string, deep: string) => {
    const g = ctx.createRadialGradient(x - rr * 0.4, y - rr * 0.4, rr * 0.1, x, y, rr);
    g.addColorStop(0, shade(col, 0.18));
    g.addColorStop(0.7, col);
    g.addColorStop(1, deep);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, TAU);
    ctx.fill();
  };
  ring(R, STAR.steel, '#7a8290');
  ring(R * 0.9, STAR.red, STAR.redDeep);
  ring(R * 0.72, STAR.white, '#b8b0a8');
  ring(R * 0.56, STAR.red, STAR.redDeep);
  ring(R * 0.4, STAR.blue, STAR.blueDeep);
  starPath(ctx, x, y, R * 0.36);
  ctx.fillStyle = STAR.white;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // the ink and the dot screen on the shadow side
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, R, 0, TAU);
  ctx.clip();
  dots(ctx, S, S, 6, '#140a18', 0.3, (px, py) => ((px - x) + (py - y)) / (R * 1.4));
  ctx.restore();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y, R, 0, TAU);
  ctx.stroke();
  // the sheen
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba('#ffffff', 0.35);
  ellipse(ctx, x - R * 0.42, y - R * 0.48, R * 0.38, R * 0.14, -0.7);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

/** A small white star with a gold glow (the shield's trail and its hits). */
export function drawStarSpark(): HTMLCanvasElement {
  const S = 48;
  const [c, ctx] = makeCanvas(S, S);
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, S / 2, S / 2, S / 2, STAR.gold, 0.6);
  ctx.globalCompositeOperation = 'source-over';
  starPath(ctx, S / 2, S / 2, S * 0.3);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = rgba(STAR.blueDeep, 0.8);
  ctx.stroke();
  return c;
}

// ════════════════════════════ Midnight Slice ════════════════════════════

/** A searchlight's beam (drawn upright, its source at the bottom: a cone widening up), pale gold, dust in it. */
export function drawSearchBeam(): HTMLCanvasElement {
  const W0 = 200;
  const H0 = 512;
  const [c, ctx] = makeCanvas(W0, H0);
  const r = rng(461);
  ctx.beginPath();
  ctx.moveTo(W0 / 2 - 8, H0);
  ctx.lineTo(0, 0);
  ctx.lineTo(W0, 0);
  ctx.lineTo(W0 / 2 + 8, H0);
  ctx.closePath();
  ctx.save();
  ctx.clip();
  const g = ctx.createLinearGradient(0, 0, W0, 0);
  g.addColorStop(0, rgba(NIGHT.beam, 0));
  g.addColorStop(0.3, rgba(NIGHT.beam, 0.3));
  g.addColorStop(0.5, rgba('#ffffff', 0.55));
  g.addColorStop(0.7, rgba(NIGHT.beam, 0.3));
  g.addColorStop(1, rgba(NIGHT.beam, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W0, H0);
  const v = ctx.createLinearGradient(0, 0, 0, H0);
  v.addColorStop(0, 'rgba(0,0,0,0.75)');
  v.addColorStop(0.5, 'rgba(0,0,0,0.2)');
  v.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W0, H0);
  ctx.globalCompositeOperation = 'source-over';
  // dust caught in it
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = rgba('#ffffff', 0.15 + r() * 0.35);
    ctx.beginPath();
    ctx.arc(r() * W0, r() * H0, 0.6 + r() * 1.4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  return c;
}

/** Midnight Slice's mark: a crescent moon cradling a reticle, violet and gold, inked. */
export function drawNightReticle(): HTMLCanvasElement {
  const S = 96;
  const [c, ctx] = makeCanvas(S, S);
  const x = S / 2;
  const y = S / 2;
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, x, y, S * 0.5, NIGHT.violet, 0.35);
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineCap = 'round';
  // the reticle: a broken ring and four ticks
  ctx.lineWidth = 7;
  ctx.strokeStyle = INK;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(x, y, S * 0.32, (i / 4) * TAU + 0.25, ((i + 1) / 4) * TAU - 0.25);
    ctx.stroke();
  }
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = NIGHT.violet;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(x, y, S * 0.32, (i / 4) * TAU + 0.25, ((i + 1) / 4) * TAU - 0.25);
    ctx.stroke();
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * S * 0.36, y + Math.sin(a) * S * 0.36);
    ctx.lineTo(x + Math.cos(a) * S * 0.46, y + Math.sin(a) * S * 0.46);
    ctx.lineWidth = 6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = NIGHT.beam;
    ctx.stroke();
  }
  // the crescent at its heart
  ctx.beginPath();
  ctx.arc(x, y, S * 0.17, 0, TAU);
  ctx.arc(x + S * 0.07, y - S * 0.04, S * 0.15, 0, TAU, true);
  ctx.fillStyle = NIGHT.moon;
  ctx.fill('evenodd');
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  return c;
}

/** A streak of rain, slanting (lit pale blue). */
export function drawRainStreak(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(12, 64);
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, rgba(NIGHT.rain, 0));
  g.addColorStop(0.7, rgba(NIGHT.rain, 0.75));
  g.addColorStop(1, rgba('#ffffff', 0.95));
  ctx.strokeStyle = g;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(8, 2);
  ctx.lineTo(4, 62);
  ctx.stroke();
  return c;
}

/** The full moon over Goth-Ham, its seas in a dot screen, a slice's silhouette cast on it by the searchlight. */
export function drawNightMoon(): HTMLCanvasElement {
  const S = 200;
  const [c, ctx] = makeCanvas(S, S);
  const x = S / 2;
  const y = S / 2;
  const R = S * 0.38;
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, x, y, S / 2, NIGHT.beam, 0.4);
  ctx.globalCompositeOperation = 'source-over';
  const g = ctx.createRadialGradient(x - R * 0.3, y - R * 0.3, R * 0.1, x, y, R);
  g.addColorStop(0, '#fffaf0');
  g.addColorStop(0.7, NIGHT.moon);
  g.addColorStop(1, '#c8bc98');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, R, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.clip();
  dots(ctx, S, S, 6, '#8a7e60', 0.35, (px, py) => 0.3 + 0.7 * Math.max(0, Math.sin(px * 0.05) * Math.cos(py * 0.06)));
  // a slice of pizza cast on it, the searchlight's signal
  ctx.fillStyle = rgba(NIGHT.deep, 0.85);
  ctx.beginPath();
  ctx.moveTo(x, y + R * 0.55);
  ctx.lineTo(x - R * 0.48, y - R * 0.4);
  ctx.quadraticCurveTo(x, y - R * 0.62, x + R * 0.48, y - R * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y, R, 0, TAU);
  ctx.stroke();
  return c;
}
