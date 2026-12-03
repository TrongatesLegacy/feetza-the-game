// Sprites for batch 11's Legendaries, in the game's style (src/art/perkProps.ts): a dark outline, soft gradients, one
// light from the top left.
// - The Séance (Act 6, the Crypt under the Haunted Pizzeria): a planchette of dark walnut, heart-shaped, its brass-rimmed
//   lens of milky glass with a spirit's green light in it, a sun and a moon inlaid in bone; a spirit wisp (drawn pale,
//   tinted the channelled pizza's colours); a candle flame; the séance ring of the board's letters (pale, tinted).
// - The Saffron Crown: a single saffron thread (crimson, flared and gold-tipped at its end); the crown itself, woven of
//   threads round a band of gold with a crocus at its brow; a crocus flower; a fleck of saffron dust.

import { ellipse, makeCanvas, rgba, rng, shade, type Ctx } from './util';

const INK = '#1c1418';
const TAU = Math.PI * 2;

/** The Crypt's séance: the walnut, the brass, the bone, the milky glass, the candle's gold and the spirits' green. */
export const SEANCE = { wood: '#5a3018', woodLit: '#9a6036', woodDeep: '#2a140a', brass: '#c89a48', brassLit: '#ffe2a0', bone: '#efe4c8', glass: '#d8f2e6', ecto: '#8affc8', ectoDeep: '#2aa87a', candle: '#ffcf6a', candleDeep: '#ff8a2a', night: '#1a1426', plum: '#3a1a3a' } as const;
/** Saffron: the thread's crimson, its lit orange, the gold of the dye, the crocus's violet. */
export const SAFFRON = { thread: '#b8180a', threadLit: '#ff5a1a', threadDeep: '#5a0806', gold: '#ffb020', goldLit: '#ffe68a', goldDeep: '#a86408', crocus: '#8a5ad8', crocusLit: '#c8a8ff', crocusDeep: '#3a1e7a' } as const;

function glow(ctx: Ctx, x: number, y: number, r: number, col: string, a: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(0.45, rgba(col, a * 0.45));
  g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function ink(ctx: Ctx, lw: number, col = INK): void {
  ctx.lineWidth = lw;
  ctx.strokeStyle = col;
  ctx.stroke();
}

/** The planchette's heart: its point down-front (+y), wide at the back. */
function heartPath(ctx: Ctx, cx: number, cy: number, w: number, h: number): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy + h * 0.5);
  ctx.bezierCurveTo(cx + w * 0.18, cy + h * 0.3, cx + w * 0.52, cy + h * 0.02, cx + w * 0.5, cy - h * 0.2);
  ctx.bezierCurveTo(cx + w * 0.48, cy - h * 0.46, cx + w * 0.16, cy - h * 0.56, cx, cy - h * 0.36);
  ctx.bezierCurveTo(cx - w * 0.16, cy - h * 0.56, cx - w * 0.48, cy - h * 0.46, cx - w * 0.5, cy - h * 0.2);
  ctx.bezierCurveTo(cx - w * 0.52, cy + h * 0.02, cx - w * 0.18, cy + h * 0.3, cx, cy + h * 0.5);
  ctx.closePath();
}

/** A sun (rays round a disc) or a crescent moon, inlaid in bone, at (x, y), r across. */
function inlay(ctx: Ctx, x: number, y: number, r: number, moon: boolean): void {
  ctx.save();
  ctx.fillStyle = SEANCE.bone;
  ctx.strokeStyle = rgba(SEANCE.woodDeep, 0.9);
  ctx.lineWidth = 1;
  if (moon) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.arc(x + r * 0.45, y - r * 0.2, r * 0.82, 0, TAU, true);
    ctx.fill('evenodd');
    ctx.stroke();
  } else {
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      const rr = i % 2 ? r * 0.62 : r;
      if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, r * 0.42, 0, TAU);
    ctx.fillStyle = shade(SEANCE.bone, -0.12);
    ctx.fill();
  }
  ctx.restore();
}

/** Paint the planchette, centred on (cx, cy), w wide, its lens lit `lit` (0–1). Shared by its sprite and the pie's
 *  centrepiece. */
export function paintPlanchette(ctx: Ctx, cx: number, cy: number, w: number, lit = 1): void {
  const h = w * 0.92;
  // its shadow
  ctx.save();
  ctx.translate(w * 0.03, h * 0.05);
  heartPath(ctx, cx, cy, w, h);
  ctx.fillStyle = rgba('#0a0408', 0.35);
  ctx.fill();
  ctx.restore();
  // the walnut, lit from the top left, its grain swept round the heart
  heartPath(ctx, cx, cy, w, h);
  const g = ctx.createLinearGradient(cx - w * 0.5, cy - h * 0.5, cx + w * 0.4, cy + h * 0.5);
  g.addColorStop(0, SEANCE.woodLit);
  g.addColorStop(0.5, SEANCE.wood);
  g.addColorStop(1, SEANCE.woodDeep);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  const r = rng(3131);
  for (let i = 0; i < 16; i++) {
    const off = (i / 16 - 0.5) * w * 1.1;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.6, cy + off);
    ctx.bezierCurveTo(cx - w * 0.2, cy + off - h * 0.12 * (r() - 0.3), cx + w * 0.2, cy + off + h * 0.12 * r(), cx + w * 0.6, cy + off - h * 0.04);
    ctx.strokeStyle = rgba(i % 3 ? SEANCE.woodDeep : SEANCE.woodLit, 0.25 + r() * 0.2);
    ctx.lineWidth = 0.8 + r() * 1.2;
    ctx.stroke();
  }
  // the bevel: lit along the top left, dark along the bottom right
  ctx.globalCompositeOperation = 'lighter';
  heartPath(ctx, cx - w * 0.02, cy - h * 0.025, w * 0.96, h * 0.96);
  ctx.strokeStyle = rgba('#ffd8a8', 0.28);
  ctx.lineWidth = w * 0.035;
  ctx.stroke();
  ctx.restore();
  heartPath(ctx, cx, cy, w, h);
  ink(ctx, Math.max(1.6, w * 0.022));
  // the sun and moon inlaid either side
  inlay(ctx, cx - w * 0.27, cy - h * 0.18, w * 0.07, false);
  inlay(ctx, cx + w * 0.27, cy - h * 0.18, w * 0.06, true);
  // the lens: a brass ring round a disc of milky glass with the spirit's light in it
  const lx = cx;
  const ly = cy - h * 0.05;
  const lr = w * 0.17;
  ctx.beginPath();
  ctx.arc(lx + 1, ly + 2, lr * 1.28, 0, TAU);
  ctx.fillStyle = rgba('#0a0408', 0.35);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(lx, ly, lr * 1.28, 0, TAU);
  const bg = ctx.createLinearGradient(lx - lr, ly - lr, lx + lr, ly + lr);
  bg.addColorStop(0, SEANCE.brassLit);
  bg.addColorStop(0.5, SEANCE.brass);
  bg.addColorStop(1, shade(SEANCE.brass, -0.45));
  ctx.fillStyle = bg;
  ctx.fill();
  ink(ctx, Math.max(1.2, w * 0.016));
  ctx.beginPath();
  ctx.arc(lx, ly, lr, 0, TAU);
  const gg = ctx.createRadialGradient(lx - lr * 0.35, ly - lr * 0.4, 1, lx, ly, lr);
  gg.addColorStop(0, '#ffffff');
  gg.addColorStop(0.4, SEANCE.glass);
  gg.addColorStop(1, shade(SEANCE.ectoDeep, -0.2));
  ctx.fillStyle = gg;
  ctx.fill();
  ink(ctx, Math.max(1, w * 0.012));
  if (lit > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, TAU);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, lx, ly + lr * 0.1, lr * 1.1, SEANCE.ecto, 0.7 * lit);
    // a wisp curling in the glass
    ctx.beginPath();
    ctx.moveTo(lx - lr * 0.5, ly + lr * 0.4);
    ctx.bezierCurveTo(lx - lr * 0.1, ly - lr * 0.2, lx + lr * 0.5, ly + lr * 0.3, lx + lr * 0.2, ly - lr * 0.5);
    ctx.strokeStyle = rgba('#ffffff', 0.6 * lit);
    ctx.lineWidth = Math.max(1, lr * 0.14);
    ctx.stroke();
    ctx.restore();
  }
  // the glass's catchlight
  ctx.fillStyle = rgba('#ffffff', 0.8);
  ellipse(ctx, lx - lr * 0.38, ly - lr * 0.42, lr * 0.28, lr * 0.14, -0.6);
  ctx.fill();
  // its three little brass feet
  for (const [dx, dy] of [[-0.36, -0.32], [0.36, -0.32], [0, 0.38]] as const) {
    ctx.beginPath();
    ctx.arc(cx + dx * w, cy + dy * h, w * 0.03, 0, TAU);
    ctx.fillStyle = SEANCE.brass;
    ctx.fill();
    ink(ctx, 1);
  }
}

/** The planchette (180 wide). */
export function drawPlanchette(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(180, 176);
  paintPlanchette(ctx, 90, 86, 164);
  return c;
}

/** A spirit wisp (96 × 176), pale so it can be tinted: a rounded head trailing a tail that curls away, its two dark
 *  eyes the only ink on it. */
export function drawSpiritWisp(): HTMLCanvasElement {
  const Wd = 96;
  const H = 176;
  const [c, ctx] = makeCanvas(Wd, H);
  const cx = Wd / 2;
  const hy = 44;
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, cx, hy + 10, 46, '#ffffff', 0.35);
  ctx.globalCompositeOperation = 'source-over';
  // the body: a head that tapers into a curling tail
  ctx.beginPath();
  ctx.moveTo(cx - 26, hy);
  ctx.bezierCurveTo(cx - 28, hy - 36, cx + 28, hy - 36, cx + 26, hy);
  ctx.bezierCurveTo(cx + 26, hy + 40, cx + 14, hy + 70, cx + 18, hy + 100);
  ctx.bezierCurveTo(cx + 22, hy + 124, cx - 4, hy + 132, cx - 10, hy + 122);
  ctx.bezierCurveTo(cx - 2, hy + 116, cx + 2, hy + 96, cx - 8, hy + 76);
  ctx.bezierCurveTo(cx - 20, hy + 52, cx - 26, hy + 28, cx - 26, hy);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, hy - 30, 0, hy + 130);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.45, 'rgba(240,248,255,0.75)');
  g.addColorStop(1, 'rgba(220,235,255,0)');
  ctx.fillStyle = g;
  ctx.fill();
  // its inner light, brighter at the head
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, cx - 4, hy - 6, 20, '#ffffff', 0.5);
  ctx.globalCompositeOperation = 'source-over';
  // the eyes and a little open mouth (the only ink)
  ctx.fillStyle = rgba('#1a1426', 0.85);
  ellipse(ctx, cx - 9, hy - 4, 4, 6, 0);
  ctx.fill();
  ellipse(ctx, cx + 9, hy - 4, 4, 6, 0);
  ctx.fill();
  ellipse(ctx, cx, hy + 10, 3.2, 4.2, 0);
  ctx.fill();
  return c;
}

/** A candle flame (48 × 80), with its blue root and gold body. */
export function drawCandleFlame(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(48, 80);
  const cx = 24;
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, cx, 46, 24, SEANCE.candleDeep, 0.4);
  ctx.globalCompositeOperation = 'source-over';
  ctx.beginPath();
  ctx.moveTo(cx, 6);
  ctx.bezierCurveTo(cx + 10, 26, cx + 13, 44, cx + 10, 56);
  ctx.bezierCurveTo(cx + 6, 68, cx - 6, 68, cx - 10, 56);
  ctx.bezierCurveTo(cx - 13, 44, cx - 10, 26, cx, 6);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 6, 0, 68);
  g.addColorStop(0, rgba(SEANCE.candleDeep, 0.7));
  g.addColorStop(0.45, SEANCE.candle);
  g.addColorStop(0.8, '#fff6d8');
  g.addColorStop(1, '#7ab0ff');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba('#ffffff', 0.7);
  ellipse(ctx, cx, 50, 4, 9, 0);
  ctx.fill();
  return c;
}

/** The séance ring (256), pale so it can be tinted: the talking board's letters round a ring, YES and NO on its
 *  sides, a sun and a moon between, ruled by two fine circles. */
export function drawSeanceRing(): HTMLCanvasElement {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  const cx = S / 2;
  const cy = S / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  for (const [rr, lw] of [[S * 0.47, 2], [S * 0.36, 1.4]] as const) {
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, TAU);
    ctx.lineWidth = lw;
    ctx.stroke();
  }
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = `bold ${Math.round(S * 0.055)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // (30 places round: a sun at the top, YES on the right, a moon at the bottom, NO on the left, the letters between)
  const n = 30;
  let li = 0;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU - Math.PI / 2;
    const rr = S * 0.415;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    ctx.rotate(a + Math.PI / 2);
    if (i === 0 || i === 15) {
      ctx.beginPath();
      if (i === 0) ctx.arc(0, 0, S * 0.018, 0, TAU);
      else {
        ctx.arc(0, 0, S * 0.02, 0, TAU);
        ctx.arc(S * 0.01, -S * 0.005, S * 0.017, 0, TAU, true);
      }
      ctx.fill('evenodd');
    } else if (i === 7 || i === 22) ctx.fillText(i === 7 ? 'YES' : 'NO', 0, 0);
    else ctx.fillText(letters[li++ % letters.length], 0, 0);
    ctx.restore();
  }
  return c;
}

// ════════════════════════════ The Saffron Crown ════════════════════════════

/** Paint one saffron thread from (x0, y0) to its flared, gold-tipped end at (x1, y1), w thick. Shared by the sprites and
 *  the pie's topping. */
export function paintThread(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, w: number, bend = 0.2): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const mx = x0 + dx * 0.5 + nx * len * bend;
  const my = y0 + dy * 0.5 + ny * len * bend;
  // the thread: thin at its root, flaring to a trumpet at its end
  const pt = (u: number, side: number) => {
    const ix = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * mx + u * u * x1;
    const iy = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * my + u * u * y1;
    const half = w * (0.25 + 0.75 * u ** 2.2) * 0.5;
    return [ix + nx * half * side, iy + ny * half * side] as const;
  };
  ctx.beginPath();
  for (let i = 0; i <= 12; i++) {
    const [x, y] = pt(i / 12, 1);
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  for (let i = 12; i >= 0; i--) {
    const [x, y] = pt(i / 12, -1);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, SAFFRON.gold);
  g.addColorStop(0.18, SAFFRON.threadLit);
  g.addColorStop(0.6, SAFFRON.thread);
  g.addColorStop(1, SAFFRON.threadDeep);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = Math.max(0.5, w * 0.12);
  ctx.strokeStyle = rgba(SAFFRON.threadDeep, 0.8);
  ctx.stroke();
  // its lit edge
  ctx.beginPath();
  for (let i = 1; i <= 10; i++) {
    const [x, y] = pt(i / 12, 0.4);
    if (i > 1) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.strokeStyle = rgba('#ffd0a0', 0.55);
  ctx.lineWidth = Math.max(0.4, w * 0.12);
  ctx.stroke();
}

/** A single thread (28 × 96), falling end down. */
export function drawSaffronThread(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(28, 96);
  paintThread(ctx, 12, 8, 15, 88, 9, 0.12);
  return c;
}

/** A crocus flower (96), seen from above: six violet tepals veined darker, its three crimson stigmas (the saffron)
 *  standing out of its gold heart. */
export function paintCrocus(ctx: Ctx, cx: number, cy: number, s: number, rot = 0): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  for (let ring = 0; ring < 2; ring++) {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + ring * (TAU / 6);
      const L = s * (ring ? 0.44 : 0.48);
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(L * 0.42, -L * 0.3, L * 0.95, -L * 0.24, L, 0);
      ctx.bezierCurveTo(L * 0.95, L * 0.24, L * 0.42, L * 0.3, 0, 0);
      const g = ctx.createLinearGradient(0, 0, L, 0);
      g.addColorStop(0, SAFFRON.crocusDeep);
      g.addColorStop(0.5, ring ? shade(SAFFRON.crocus, -0.1) : SAFFRON.crocus);
      g.addColorStop(1, SAFFRON.crocusLit);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = Math.max(0.6, s * 0.018);
      ctx.strokeStyle = INK;
      ctx.stroke();
      // its veins
      ctx.strokeStyle = rgba(SAFFRON.crocusDeep, 0.55);
      ctx.lineWidth = Math.max(0.4, s * 0.008);
      for (const v of [-0.1, 0, 0.1]) {
        ctx.beginPath();
        ctx.moveTo(L * 0.15, 0);
        ctx.quadraticCurveTo(L * 0.55, v * L, L * 0.85, v * L * 1.3);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  // the gold heart and the three stigmas
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.08, 0, TAU);
  ctx.fillStyle = SAFFRON.gold;
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    paintThread(ctx, 0, 0, Math.cos(a) * s * 0.34, Math.sin(a) * s * 0.34, s * 0.07, 0.15);
  }
  ctx.restore();
}

export function drawCrocus(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(96, 96);
  paintCrocus(ctx, 48, 48, 90);
  return c;
}

/** The Saffron Crown (200 × 132): a band of gold, its points of woven saffron threads, a crocus at its brow, lit from
 *  the top left. */
export function drawSaffronCrown(): HTMLCanvasElement {
  const Wd = 200;
  const H = 132;
  const [c, ctx] = makeCanvas(Wd, H);
  const cx = Wd / 2;
  const by = 100;
  const r = rng(1111);
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, cx, by - 30, 90, SAFFRON.gold, 0.32);
  ctx.globalCompositeOperation = 'source-over';
  // the points: five, each a sheaf of threads gathered at the band and fanned up to a flared tip
  const pts = [-0.8, -0.4, 0, 0.4, 0.8];
  for (const [i, u] of pts.entries()) {
    const px = cx + u * 78;
    const top = by - (i === 2 ? 86 : i % 2 ? 62 : 72);
    for (let k = 0; k < 7; k++) {
      const sx = px + (k - 3) * 3.2;
      const tx = px + (k - 3) * 1.4 + (r() - 0.5) * 3;
      paintThread(ctx, sx, by - 6, tx, top + Math.abs(k - 3) * 5, 5.2, (k - 3) * 0.03);
    }
  }
  // the band: gold, its top and bottom rolled, studded
  ctx.beginPath();
  ctx.moveTo(cx - 92, by - 16);
  ctx.quadraticCurveTo(cx, by - 26, cx + 92, by - 16);
  ctx.lineTo(cx + 90, by + 10);
  ctx.quadraticCurveTo(cx, by + 2, cx - 90, by + 10);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, by - 26, 0, by + 10);
  g.addColorStop(0, SAFFRON.goldLit);
  g.addColorStop(0.45, SAFFRON.gold);
  g.addColorStop(1, SAFFRON.goldDeep);
  ctx.fillStyle = g;
  ctx.fill();
  ink(ctx, 2.6);
  for (let i = 0; i < 9; i++) {
    const x = cx - 80 + i * 20;
    const y = by - 6 - Math.sin((i / 8) * Math.PI) * 5;
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, TAU);
    ctx.fillStyle = i % 2 ? SAFFRON.thread : SAFFRON.goldLit;
    ctx.fill();
    ink(ctx, 1);
  }
  // the light along the band
  ctx.globalCompositeOperation = 'lighter';
  ctx.beginPath();
  ctx.moveTo(cx - 84, by - 15);
  ctx.quadraticCurveTo(cx - 30, by - 22, cx + 10, by - 21);
  ctx.strokeStyle = rgba('#fff6d0', 0.7);
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
  // the crocus at its brow
  paintCrocus(ctx, cx, by - 8, 40, 0.3);
  return c;
}

/** A fleck of saffron dust (24): a gold mote with a crimson heart, soft at its edge. */
export function drawSaffronDust(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(24, 24);
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 12, 12, 12, SAFFRON.gold, 0.85);
  glow(ctx, 12, 12, 5, '#fff2c0', 0.9);
  return c;
}
