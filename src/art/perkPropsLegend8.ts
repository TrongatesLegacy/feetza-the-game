// Sprites for the pizza plan's Act 8 Legendaries (src/content/pizzas/legendaries/act8.ts), in the Norse act's look
// (cold blue light off the ice, gold and runes, carved and forged things): Bifröst Rainbow's bridge (an arch of the
// seven colours over a deck of crystal, glittering) and Heimdall's horn Gjallarhorn; Hammer Feast's Mjölnir (its
// square head forged with knotwork bands and glowing runes, its short handle wrapped in leather) and its lightning
// sparks; Valhalla Feast's mead horn (a curled horn with gold bands, mead brimming), a Valkyrie's wing, golden runes
// and the hall's shaft of light. Drawn once on canvases in the game's style (src/art/perkProps.ts): a dark outline,
// soft gradients, one light from the top left.

import { ellipse, makeCanvas, mix, rgba, rng, shade, type Ctx } from './util';

const INK = '#1a1622';
const TAU = Math.PI * 2;

/** The Bifröst's seven bands, outside in. */
export const RAINBOW = ['#ff4a4a', '#ff9a2a', '#ffe04a', '#4ad86a', '#4aa8ff', '#6a5aff', '#c46aff'] as const;
/** Thor's storm: the lightning's blue and its white core, the hammer's iron and its runes. */
export const STORM = { blue: '#6ac8ff', deep: '#2a5ab8', core: '#e8f6ff', iron: '#8a96a4', ironLit: '#d8e2ec', ironDeep: '#323a46', leather: '#6a4428', rune: '#9ae0ff' } as const;
/** Valhalla's hall: its gold, the mead, the horn's ivory, the feast's deep red. */
export const HALL = { gold: '#ffc23a', pale: '#fff0b8', deep: '#c8782a', mead: '#e8a020', ivory: '#f2e6cc', ivoryDeep: '#b8a07a', red: '#8a2a1a' } as const;

function glow(ctx: Ctx, x: number, y: number, r: number, col: string, a: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(0.45, rgba(col, a * 0.45));
  g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** A few of the Elder Futhark, as strokes in a unit box (x 0…1, y 0…1, top to bottom): Thurisaz (Thor's), Tiwaz,
 *  Algiz, Fehu, Sowilo, Othala, Dagaz, Raido. */
export const RUNES: readonly (readonly [number, number, number, number][])[] = [
  [[0.3, 0, 0.3, 1], [0.3, 0.25, 0.75, 0.5], [0.75, 0.5, 0.3, 0.75]],
  [[0.5, 0, 0.5, 1], [0.5, 0, 0.15, 0.3], [0.5, 0, 0.85, 0.3]],
  [[0.5, 0, 0.5, 1], [0.5, 0.45, 0.15, 0.1], [0.5, 0.45, 0.85, 0.1]],
  [[0.3, 0, 0.3, 1], [0.3, 0.3, 0.8, 0.05], [0.3, 0.55, 0.8, 0.3]],
  [[0.7, 0, 0.25, 0.45], [0.25, 0.45, 0.75, 0.55], [0.75, 0.55, 0.3, 1]],
  [[0.5, 0, 0.15, 0.35], [0.5, 0, 0.85, 0.35], [0.15, 0.35, 0.85, 0.75], [0.85, 0.35, 0.15, 0.75], [0.15, 0.75, 0.05, 1], [0.85, 0.75, 0.95, 1]],
  [[0.1, 0, 0.1, 1], [0.9, 0, 0.9, 1], [0.1, 0, 0.9, 1], [0.9, 0, 0.1, 1]],
  [[0.3, 0, 0.3, 1], [0.3, 0, 0.75, 0.25], [0.75, 0.25, 0.3, 0.5], [0.3, 0.5, 0.8, 1]],
];

/** Stroke rune `i` into the box (x, y, w, h) with the current stroke style. */
export function runePath(ctx: Ctx, i: number, x: number, y: number, w: number, h: number): void {
  ctx.beginPath();
  for (const [x0, y0, x1, y1] of RUNES[((i % RUNES.length) + RUNES.length) % RUNES.length]) {
    ctx.moveTo(x + x0 * w, y + y0 * h);
    ctx.lineTo(x + x1 * w, y + y1 * h);
  }
}

/** A jagged bolt from (x0, y0) to (x1, y1) in `n` kinks: its points. */
export function boltPoints(r: () => number, x0: number, y0: number, x1: number, y1: number, n: number, jag: number): [number, number][] {
  const pts: [number, number][] = [[x0, y0]];
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  for (let i = 1; i < n; i++) {
    const u = i / n;
    const off = (r() - 0.5) * 2 * jag * Math.sin(Math.PI * u);
    pts.push([x0 + dx * u + nx * off, y0 + dy * u + ny * off]);
  }
  pts.push([x1, y1]);
  return pts;
}

// ════════════════════════════ Bifröst Rainbow ════════════════════════════

/** The Bifröst (320 × 180): an arch of the seven colours springing from the bottom corners, a deck of crystal along
 *  its top edge glittering, the colours fading into mist at its feet. Seen from the side, so it reads as a bridge. */
export function drawBifrost(): HTMLCanvasElement {
  const W = 320;
  const H = 180;
  const [c, ctx] = makeCanvas(W, H);
  const r = rng(819);
  const cx = W / 2;
  const cy = H * 1.02;
  const R0 = W * 0.47;
  const band = W * 0.024;
  // the soft light round it
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, cx, H * 0.55, W * 0.5, '#ffffff', 0.12);
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < RAINBOW.length; i++) {
    const rr = R0 - i * band;
    ctx.beginPath();
    ctx.arc(cx, cy, rr, Math.PI, 0);
    ctx.strokeStyle = RAINBOW[i];
    ctx.lineWidth = band + 1;
    ctx.lineCap = 'butt';
    ctx.stroke();
  }
  // a sheen along the arch (lit from the top left), and the bands' darker inner edges
  for (let i = 0; i < RAINBOW.length; i++) {
    const rr = R0 - i * band - band * 0.32;
    ctx.beginPath();
    ctx.arc(cx, cy, rr, Math.PI * 1.08, Math.PI * 1.5);
    ctx.strokeStyle = rgba('#ffffff', 0.28);
    ctx.lineWidth = band * 0.28;
    ctx.stroke();
  }
  // the crystal deck along its top: a thin pale band with facets
  ctx.beginPath();
  ctx.arc(cx, cy, R0 + band * 0.75, Math.PI, 0);
  ctx.strokeStyle = rgba('#e8f8ff', 0.9);
  ctx.lineWidth = band * 0.7;
  ctx.stroke();
  ctx.lineCap = 'round';
  for (let k = 0; k < 26; k++) {
    const a = Math.PI + (k / 25) * Math.PI;
    const x = cx + Math.cos(a) * (R0 + band * 0.75);
    const y = cy + Math.sin(a) * (R0 + band * 0.75);
    ctx.strokeStyle = rgba('#8ac8e8', 0.7);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x - Math.sin(a) * 3, y + Math.cos(a) * 3);
    ctx.lineTo(x + Math.sin(a) * 3, y - Math.cos(a) * 3);
    ctx.stroke();
  }
  // glitter over the colours
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 40; k++) {
    const a = Math.PI + r() * Math.PI;
    const rr = R0 + band - r() * band * 8;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    glow(ctx, x, y, 2 + r() * 4, '#ffffff', 0.7);
  }
  ctx.globalCompositeOperation = 'source-over';
  // its feet fade into mist
  ctx.globalCompositeOperation = 'destination-out';
  const f = ctx.createLinearGradient(0, H * 0.55, 0, H);
  f.addColorStop(0, 'rgba(0,0,0,0)');
  f.addColorStop(1, 'rgba(0,0,0,0.92)');
  ctx.fillStyle = f;
  ctx.fillRect(0, H * 0.55, W, H * 0.45);
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

/** A prismatic glint (64): a four-pointed white star with a rainbow halo. */
export function drawPrismSpark(): HTMLCanvasElement {
  const S = 64;
  const [c, ctx] = makeCanvas(S, S);
  const m = S / 2;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < RAINBOW.length; i++) {
    ctx.beginPath();
    ctx.arc(m, m, S * (0.42 - i * 0.035), 0, TAU);
    ctx.strokeStyle = rgba(RAINBOW[i], 0.18);
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  glow(ctx, m, m, S * 0.32, '#ffffff', 0.8);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU - Math.PI / 2;
    const rr = i % 2 ? S * 0.07 : S * 0.46;
    if (i) ctx.lineTo(m + Math.cos(a) * rr, m + Math.sin(a) * rr);
    else ctx.moveTo(m + Math.cos(a) * rr, m + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  return c;
}

/** Heimdall's horn Gjallarhorn (220 × 140): a great curled horn of ivory, gold-banded, its bell to the right, a
 *  carved wolf's-head mouthpiece at its tip. */
export function drawGjallarhorn(): HTMLCanvasElement {
  const W = 220;
  const H = 140;
  const [c, ctx] = makeCanvas(W, H);
  ctx.lineJoin = 'round';
  // the horn's body: a tapering curve from the tip (left, high) down and round to the bell (right)
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= 30; i++) {
    const u = i / 30;
    const x = W * (0.08 + 0.78 * u);
    const y = H * (0.3 + 0.42 * Math.sin(u * Math.PI * 0.85));
    pts.push([x, y, 4 + 30 * u * u]);
  }
  const outline = () => {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const [x, y, w] = pts[i];
      const [x2, y2] = pts[Math.min(pts.length - 1, i + 1)];
      const a = Math.atan2(y2 - y, x2 - x) - Math.PI / 2;
      const px = x + Math.cos(a) * w * 0.5;
      const py = y + Math.sin(a) * w * 0.5;
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    for (let i = pts.length - 1; i >= 0; i--) {
      const [x, y, w] = pts[i];
      const [x2, y2] = pts[Math.min(pts.length - 1, i + 1)];
      const a = Math.atan2(y2 - y, x2 - x) + Math.PI / 2;
      ctx.lineTo(x + Math.cos(a) * w * 0.5, y + Math.sin(a) * w * 0.5);
    }
    ctx.closePath();
  };
  outline();
  const g = ctx.createLinearGradient(0, H * 0.15, 0, H * 0.95);
  g.addColorStop(0, shade(HALL.ivory, 0.3));
  g.addColorStop(0.5, HALL.ivory);
  g.addColorStop(1, HALL.ivoryDeep);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // its gold bands, with knotwork dots
  for (const u of [0.22, 0.48, 0.72, 0.94]) {
    const i = Math.round(u * 30);
    const [x, y, w] = pts[i];
    const [x2, y2] = pts[Math.min(30, i + 1)];
    const a = Math.atan2(y2 - y, x2 - x);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.roundRect(-4, -w * 0.56, 8, w * 1.12, 2);
    const gb = ctx.createLinearGradient(0, -w * 0.56, 0, w * 0.56);
    gb.addColorStop(0, shade(HALL.gold, 0.4));
    gb.addColorStop(0.5, HALL.gold);
    gb.addColorStop(1, HALL.deep);
    ctx.fillStyle = gb;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = HALL.deep;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.arc(0, k * w * 0.3, 1.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  // the bell's open mouth
  const [bx, by, bw] = pts[30];
  ellipse(ctx, bx, by, bw * 0.18, bw * 0.56, 0);
  ctx.fillStyle = '#4a3a28';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // a shine down its back
  ctx.save();
  outline();
  ctx.clip();
  ctx.strokeStyle = rgba('#ffffff', 0.45);
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 3; i < 28; i++) {
    const [x, y, w] = pts[i];
    if (i === 3) ctx.moveTo(x, y - w * 0.3);
    else ctx.lineTo(x, y - w * 0.3);
  }
  ctx.stroke();
  ctx.restore();
  return c;
}

// ════════════════════════════ Hammer Feast ════════════════════════════

/** Mjölnir (220 × 240), front-on, head up: a short, broad iron head with bevelled faces, two bands of knotwork across
 *  it and Thurisaz glowing blue at its heart; a short handle wrapped in leather, a ring and a thong loop at its end;
 *  lightning crawling off its edges. */
export function drawMjolnir(): HTMLCanvasElement {
  const W = 220;
  const H = 240;
  const [c, ctx] = makeCanvas(W, H);
  const r = rng(820);
  ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, W / 2, H * 0.3, W * 0.55, STORM.blue, 0.45);
  ctx.globalCompositeOperation = 'source-over';
  // the handle: leather wrapped round it, a pommel ring and the thong loop
  const hx = W / 2;
  ctx.beginPath();
  ctx.moveTo(hx, H * 0.9);
  ctx.bezierCurveTo(hx - W * 0.14, H * 0.98, hx - W * 0.1, H * 1.02, hx - W * 0.02, H * 0.92);
  ctx.strokeStyle = shade(STORM.leather, -0.2);
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(hx - W * 0.055, H * 0.48, W * 0.11, H * 0.4, W * 0.03);
  let g = ctx.createLinearGradient(hx - W * 0.055, 0, hx + W * 0.055, 0);
  g.addColorStop(0, shade(STORM.leather, 0.25));
  g.addColorStop(0.5, STORM.leather);
  g.addColorStop(1, shade(STORM.leather, -0.45));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // the wraps, crossing
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = rgba(shade(STORM.leather, -0.55), 0.9);
  ctx.lineWidth = 2.2;
  for (let y = H * 0.5; y < H * 0.9; y += 9) {
    ctx.beginPath();
    ctx.moveTo(hx - W * 0.06, y);
    ctx.lineTo(hx + W * 0.06, y + 7);
    ctx.stroke();
  }
  ctx.restore();
  // the pommel
  ctx.beginPath();
  ctx.arc(hx, H * 0.9, W * 0.05, 0, TAU);
  g = ctx.createRadialGradient(hx - 3, H * 0.9 - 3, 1, hx, H * 0.9, W * 0.05);
  g.addColorStop(0, STORM.ironLit);
  g.addColorStop(1, STORM.ironDeep);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.stroke();
  // the head: a broad block with bevelled corners (front face lit, the bevels darker), front-on
  const x0 = W * 0.12;
  const x1 = W * 0.88;
  const y0 = H * 0.1;
  const y1 = H * 0.5;
  const bv = W * 0.06;
  const face = () => {
    ctx.beginPath();
    ctx.moveTo(x0 + bv, y0);
    ctx.lineTo(x1 - bv, y0);
    ctx.lineTo(x1, y0 + bv);
    ctx.lineTo(x1, y1 - bv);
    ctx.lineTo(x1 - bv, y1);
    ctx.lineTo(x0 + bv, y1);
    ctx.lineTo(x0, y1 - bv);
    ctx.lineTo(x0, y0 + bv);
    ctx.closePath();
  };
  face();
  g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, STORM.ironLit);
  g.addColorStop(0.45, STORM.iron);
  g.addColorStop(1, STORM.ironDeep);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // the inner face, raised, its bevel lines
  ctx.beginPath();
  ctx.roundRect(x0 + bv * 1.3, y0 + bv * 0.9, x1 - x0 - bv * 2.6, y1 - y0 - bv * 1.8, 6);
  g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, shade(STORM.ironLit, 0.2));
  g.addColorStop(0.6, shade(STORM.iron, 0.08));
  g.addColorStop(1, shade(STORM.ironDeep, 0.1));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = rgba(INK, 0.7);
  ctx.stroke();
  // two bands of knotwork across it: an interlace of over-under loops
  for (const by of [y0 + (y1 - y0) * 0.22, y0 + (y1 - y0) * 0.78]) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0 + bv * 1.3, by - 9, x1 - x0 - bv * 2.6, 18);
    ctx.fillStyle = rgba(STORM.ironDeep, 0.55);
    ctx.fill();
    ctx.clip();
    for (const ph of [0, Math.PI]) {
      ctx.beginPath();
      for (let x = x0; x <= x1; x += 2) {
        const y = by + Math.sin((x - x0) * 0.16 + ph) * 6;
        if (x === x0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = shade(STORM.ironLit, 0.1);
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = rgba(INK, 0.6);
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    ctx.restore();
  }
  // Thurisaz at its heart, glowing
  const rx = W / 2 - 14;
  const ry = y0 + (y1 - y0) * 0.36;
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, W / 2, y0 + (y1 - y0) * 0.5, 34, STORM.blue, 0.7);
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba(STORM.deep, 0.8);
  ctx.lineWidth = 7;
  runePath(ctx, 0, rx, ry, 28, (y1 - y0) * 0.3);
  ctx.stroke();
  ctx.strokeStyle = STORM.core;
  ctx.lineWidth = 3;
  runePath(ctx, 0, rx, ry, 28, (y1 - y0) * 0.3);
  ctx.stroke();
  // a hard glint on the top-left bevel
  ctx.strokeStyle = rgba('#ffffff', 0.75);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0 + bv * 0.5, y0 + bv * 1.4);
  ctx.lineTo(x0 + bv * 1.4, y0 + bv * 0.5);
  ctx.lineTo(W * 0.42, y0 + bv * 0.5);
  ctx.stroke();
  // lightning crawling off its edges
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 6; k++) {
    const side = k % 2 ? 1 : -1;
    const sx = side > 0 ? x1 : x0;
    const sy = y0 + r() * (y1 - y0);
    const pts = boltPoints(r, sx, sy, sx + side * (16 + r() * 24), sy + (r() - 0.5) * 40, 4, 7);
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = rgba(STORM.blue, 0.9);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = rgba(STORM.core, 0.95);
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

/** A lightning spark (48): a hot white point with a blue halo and four short forks. */
export function drawBoltSpark(): HTMLCanvasElement {
  const S = 48;
  const [c, ctx] = makeCanvas(S, S);
  const r = rng(821);
  const m = S / 2;
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, m, m, S * 0.48, STORM.blue, 0.7);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + r() * 0.6;
    const pts = boltPoints(r, m, m, m + Math.cos(a) * S * 0.46, m + Math.sin(a) * S * 0.46, 3, 3);
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = rgba(STORM.core, 0.95);
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  glow(ctx, m, m, S * 0.16, '#ffffff', 1);
  return c;
}

/** A rune carved in light (48): rune `i`, a blue (Thor's) or gold (Valhalla's) glow round its strokes. */
export function drawRuneGlow(i: number, col: string): HTMLCanvasElement {
  const S = 48;
  const [c, ctx] = makeCanvas(S, S);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, S / 2, S / 2, S * 0.48, col, 0.35);
  ctx.strokeStyle = rgba(col, 0.55);
  ctx.lineWidth = 8;
  runePath(ctx, i, S * 0.28, S * 0.18, S * 0.44, S * 0.64);
  ctx.stroke();
  ctx.strokeStyle = mix(col, '#ffffff', 0.7);
  ctx.lineWidth = 3;
  runePath(ctx, i, S * 0.28, S * 0.18, S * 0.44, S * 0.64);
  ctx.stroke();
  return c;
}

// ════════════════════════════ Valhalla Feast ════════════════════════════

/** A drinking horn of mead (200 × 200): a curled horn of ivory, gold-banded and gold-tipped, held mouth up, mead
 *  brimming over its lip and running down. */
export function drawMeadHorn(): HTMLCanvasElement {
  const S = 200;
  const [c, ctx] = makeCanvas(S, S);
  ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, S * 0.62, S * 0.3, S * 0.45, HALL.gold, 0.4);
  ctx.globalCompositeOperation = 'source-over';
  // the horn: from its tip (bottom left) curling up to its mouth (top right)
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= 28; i++) {
    const u = i / 28;
    const a = Math.PI * (1.05 - 0.75 * u);
    const rad = S * (0.42 - 0.08 * u);
    pts.push([S * 0.55 + Math.cos(a) * rad * (1 - 0.3 * u), S * 0.62 - Math.sin(a) * rad * 0.9 - u * S * 0.2, 6 + 52 * u * u]);
  }
  const side = (sgn: number, i: number): [number, number] => {
    const [x, y, w] = pts[i];
    const [x2, y2] = pts[Math.min(28, i + 1)];
    const [x0, y0] = pts[Math.max(0, i - 1)];
    const a = Math.atan2(y2 - y0, x2 - x0) + (sgn * Math.PI) / 2;
    return [x + Math.cos(a) * w * 0.5, y + Math.sin(a) * w * 0.5];
  };
  const outline = () => {
    ctx.beginPath();
    for (let i = 0; i <= 28; i++) {
      const [x, y] = side(-1, i);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    for (let i = 28; i >= 0; i--) ctx.lineTo(...side(1, i));
    ctx.closePath();
  };
  outline();
  const g = ctx.createLinearGradient(S * 0.1, S * 0.2, S * 0.9, S * 0.9);
  g.addColorStop(0, shade(HALL.ivory, 0.35));
  g.addColorStop(0.55, HALL.ivory);
  g.addColorStop(1, HALL.ivoryDeep);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // the horn's growth rings
  ctx.save();
  outline();
  ctx.clip();
  ctx.strokeStyle = rgba(HALL.ivoryDeep, 0.6);
  ctx.lineWidth = 1.2;
  for (let i = 3; i < 26; i += 2) {
    ctx.beginPath();
    ctx.moveTo(...side(-1, i));
    ctx.lineTo(...side(1, i));
    ctx.stroke();
  }
  ctx.restore();
  // gold bands and the gold tip
  for (const i of [0, 9, 18, 27]) {
    const a = side(-1, i);
    const b = side(1, i);
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.strokeStyle = INK;
    ctx.lineWidth = i ? 9 : 12;
    ctx.stroke();
    const gb = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
    gb.addColorStop(0, shade(HALL.gold, 0.45));
    gb.addColorStop(0.5, HALL.gold);
    gb.addColorStop(1, HALL.deep);
    ctx.strokeStyle = gb;
    ctx.lineWidth = i ? 6 : 9;
    ctx.stroke();
  }
  // the mouth, brimming with mead, a run of it over the lip
  const [mx, my, mw] = pts[28];
  const [px, py] = pts[26];
  const ang = Math.atan2(my - py, mx - px);
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(ang + Math.PI / 2);
  ellipse(ctx, 0, 0, mw * 0.5, mw * 0.2, 0);
  const gm = ctx.createRadialGradient(-mw * 0.15, -4, 2, 0, 0, mw * 0.5);
  gm.addColorStop(0, shade(HALL.mead, 0.5));
  gm.addColorStop(1, shade(HALL.mead, -0.25));
  ctx.fillStyle = gm;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // foam
  ctx.fillStyle = rgba('#fff8e0', 0.85);
  for (let k = 0; k < 6; k++) {
    ctx.beginPath();
    ctx.arc(-mw * 0.35 + k * mw * 0.14, -mw * 0.05, mw * 0.06, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = rgba(HALL.mead, 0.95);
  ctx.beginPath();
  ctx.moveTo(mx - mw * 0.3, my + 4);
  ctx.quadraticCurveTo(mx - mw * 0.34, my + 30, mx - mw * 0.22, my + 40);
  ctx.quadraticCurveTo(mx - mw * 0.12, my + 30, mx - mw * 0.14, my + 6);
  ctx.fill();
  // a shine down its back
  ctx.save();
  outline();
  ctx.clip();
  ctx.strokeStyle = rgba('#ffffff', 0.5);
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 2; i < 25; i++) {
    const [x, y] = side(-1, i);
    const [cx2, cy2] = pts[i];
    const q: [number, number] = [x * 0.6 + cx2 * 0.4, y * 0.6 + cy2 * 0.4];
    if (i === 2) ctx.moveTo(...q);
    else ctx.lineTo(...q);
  }
  ctx.stroke();
  ctx.restore();
  return c;
}

/** A Valkyrie's wing (220 × 160), seen spread, its root at the left: rows of white feathers tipped gold, the light
 *  on their tops. */
export function drawValkyrieWing(): HTMLCanvasElement {
  const W = 220;
  const H = 160;
  const [c, ctx] = makeCanvas(W, H);
  ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, W * 0.45, H * 0.45, W * 0.5, HALL.pale, 0.35);
  ctx.globalCompositeOperation = 'source-over';
  const feather = (x: number, y: number, len: number, a: number, w: number, tone: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.5, -w, len, -w * 0.1);
    ctx.quadraticCurveTo(len * 0.55, w * 0.7, 0, 0);
    const g = ctx.createLinearGradient(0, -w, len, w);
    g.addColorStop(0, shade('#ffffff', -0.02 - tone));
    g.addColorStop(0.7, shade('#f4f0e6', -tone));
    g.addColorStop(1, shade(HALL.gold, -tone * 0.5));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = rgba(INK, 0.85);
    ctx.stroke();
    ctx.strokeStyle = rgba('#b8a888', 0.7);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(len * 0.08, -w * 0.05);
    ctx.lineTo(len * 0.9, -w * 0.12);
    ctx.stroke();
    ctx.restore();
  };
  // the long flight feathers, fanning out, then two rows of coverts over their roots
  for (let i = 0; i < 9; i++) feather(W * 0.12, H * 0.62, W * (0.62 + i * 0.03), -0.95 + i * 0.13, 15, 0.12);
  for (let i = 0; i < 7; i++) feather(W * 0.12, H * 0.6, W * (0.4 + i * 0.02), -0.85 + i * 0.14, 13, 0.05);
  for (let i = 0; i < 6; i++) feather(W * 0.1, H * 0.6, W * (0.22 + i * 0.012), -0.8 + i * 0.16, 11, 0);
  // the wing's leading edge, lit
  ctx.beginPath();
  ctx.moveTo(W * 0.06, H * 0.64);
  ctx.quadraticCurveTo(W * 0.24, H * 0.22, W * 0.55, H * 0.12);
  ctx.strokeStyle = rgba('#ffffff', 0.85);
  ctx.lineWidth = 3;
  ctx.stroke();
  return c;
}

/** The hall's shaft of light (96 × 512): gold, soft at its edges, brightest near its top, motes in it. */
export function drawHallShaft(): HTMLCanvasElement {
  const W = 96;
  const H = 512;
  const [c, ctx] = makeCanvas(W, H);
  const r = rng(822);
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, rgba(HALL.gold, 0));
  g.addColorStop(0.5, rgba(HALL.pale, 0.85));
  g.addColorStop(1, rgba(HALL.gold, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'destination-in';
  const v = ctx.createLinearGradient(0, 0, 0, H);
  v.addColorStop(0, 'rgba(0,0,0,0.2)');
  v.addColorStop(0.15, 'rgba(0,0,0,1)');
  v.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 18; k++) glow(ctx, W * (0.3 + r() * 0.4), r() * H * 0.8, 2 + r() * 3, '#ffffff', 0.6);
  return c;
}

/** A shield of Valhalla's roof (64): a round gold shield with a boss and four rivets. */
export function drawGoldShield(): HTMLCanvasElement {
  const S = 64;
  const [c, ctx] = makeCanvas(S, S);
  const m = S / 2;
  ctx.beginPath();
  ctx.arc(m, m, S * 0.44, 0, TAU);
  const g = ctx.createRadialGradient(m - 8, m - 8, 2, m, m, S * 0.44);
  g.addColorStop(0, shade(HALL.gold, 0.5));
  g.addColorStop(0.6, HALL.gold);
  g.addColorStop(1, HALL.deep);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(m, m, S * 0.13, 0, TAU);
  ctx.fillStyle = shade(HALL.gold, 0.3);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + Math.PI / 4;
    ctx.beginPath();
    ctx.arc(m + Math.cos(a) * S * 0.3, m + Math.sin(a) * S * 0.3, 2, 0, TAU);
    ctx.fillStyle = HALL.deep;
    ctx.fill();
  }
  return c;
}
