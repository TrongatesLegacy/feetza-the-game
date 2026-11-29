// Sprites for the pizza plan's Act 9 Legendaries (src/content/pizzas/legendaries/act9.ts), in the Greek act's look
// (warm marble and bronze lit from the top left, the Labyrinth's ochre and palace red, Tartarus's smoke and embers):
// Gorgon's Last Look's gorgoneion (Medusa's head as the bronze medallion on Athena's aegis, its snakes writhing, its
// eyes lit green), her glowing eye, a snake's shadow and a crack of stone; Ariadne's Thread's clew (her ball of
// golden thread, its end trailing) and a mote of its gold; Triple Crown's hound head (one of Cerberus's three, its
// jaws open, smoke curling off it, its eyes lit in the head's colour), a pair of ember eyes and a puff of smoke. Drawn
// once on canvases in the game's style (src/art/perkProps.ts): a dark outline, soft gradients, one light from the top
// left.

import { ellipse, makeCanvas, rgba, rng, shade, type Ctx } from './util';

const INK = '#1c1418';
const TAU = Math.PI * 2;

/** Medusa's look: the serpents' green, its glare, the stone it makes, the bronze of the aegis. */
export const GORGON = { green: '#5ea83a', deep: '#24521a', glare: '#9dff6a', glarePale: '#e6ffd0', stone: '#a8a294', stoneLit: '#e0dccf', stoneDeep: '#5e594f', bronze: '#c08a3a', bronzeLit: '#f0c878', bronzeDeep: '#6a4418' } as const;
/** Ariadne's thread and the Labyrinth: the thread's gold, the palace's red and blue, its sandstone. */
export const THREAD = { gold: '#ffcf4a', pale: '#fff0b8', deep: '#b07a10', red: '#a8322a', blue: '#2a4a8a', sand: '#d8b888', sandDeep: '#8a6a40' } as const;
/** Cerberus's three heads (fire, ice, poison, as the boss fight's), Tartarus's smoke and embers. */
export const HOUND = { fire: '#ff6a2a', ice: '#5ad0ff', poison: '#8aff5a', smoke: '#2a1e2a', smokeLit: '#5a4458', ember: '#ffb040', fur: '#3a2a30', furLit: '#6a5260' } as const;
/** The heads' colours in order: fire, ice, poison. */
export const HEADS = [HOUND.fire, HOUND.ice, HOUND.poison] as const;

function glow(ctx: Ctx, x: number, y: number, r: number, col: string, a: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(0.45, rgba(col, a * 0.45));
  g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** A snake's body along points, tapering from w0 (its head end) to a fine tail: its outline. */
export function snakePath(ctx: Ctx, pts: [number, number][], w0: number): void {
  const n = pts.length - 1;
  const side = (s: number, i: number): [number, number] => {
    const [x, y] = pts[i];
    const [x2, y2] = pts[Math.min(n, i + 1)];
    const [xa, ya] = pts[Math.max(0, i - 1)];
    const a = Math.atan2(y2 - ya, x2 - xa) + (s * Math.PI) / 2;
    const w = w0 * (1 - (i / n) * 0.88) * 0.5;
    return [x + Math.cos(a) * w, y + Math.sin(a) * w];
  };
  ctx.beginPath();
  ctx.moveTo(...side(-1, 0));
  for (let i = 1; i <= n; i++) ctx.lineTo(...side(-1, i));
  for (let i = n; i >= 0; i--) ctx.lineTo(...side(1, i));
  ctx.closePath();
}

/** A snake (its points from the head) drawn whole: green, scaled, lit along its back, an eye and a forked tongue. */
export function drawSnake(ctx: Ctx, pts: [number, number][], w0: number, r: () => number, col: string = GORGON.green, lit = 1): void {
  snakePath(ctx, pts, w0);
  const [hx, hy] = pts[0];
  const g = ctx.createLinearGradient(hx - w0 * 2, hy - w0 * 2, hx + w0 * 2, hy + w0 * 2);
  g.addColorStop(0, shade(col, 0.35 * lit));
  g.addColorStop(0.5, col);
  g.addColorStop(1, shade(col, -0.45));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.2, w0 * 0.22);
  ctx.stroke();
  // its scales: little arcs down its back, and a pale belly line
  ctx.save();
  snakePath(ctx, pts, w0);
  ctx.clip();
  ctx.strokeStyle = rgba(shade(col, -0.5), 0.55);
  ctx.lineWidth = Math.max(0.6, w0 * 0.08);
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    const w = w0 * (1 - (i / (pts.length - 1)) * 0.88) * 0.3;
    ctx.beginPath();
    ctx.arc(x, y, w, 0, Math.PI);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba('#e8f0b0', 0.5);
  ctx.lineWidth = Math.max(0.8, w0 * 0.12);
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    if (i) ctx.lineTo(x - w0 * 0.12, y - w0 * 0.14);
    else ctx.moveTo(x - w0 * 0.12, y - w0 * 0.14);
  }
  ctx.stroke();
  ctx.restore();
  // the head: a wedge a little wider than the neck, an eye lit green, a forked red tongue
  const [nx, ny] = pts[1];
  const a = Math.atan2(hy - ny, hx - nx);
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(a);
  ctx.beginPath();
  ctx.moveTo(-w0 * 0.4, -w0 * 0.55);
  ctx.quadraticCurveTo(w0 * 0.9, -w0 * 0.6, w0 * 1.05, 0);
  ctx.quadraticCurveTo(w0 * 0.9, w0 * 0.6, -w0 * 0.4, w0 * 0.55);
  ctx.closePath();
  ctx.fillStyle = shade(col, 0.12 * lit);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.1, w0 * 0.2);
  ctx.stroke();
  ctx.strokeStyle = '#d8283a';
  ctx.lineWidth = Math.max(0.7, w0 * 0.1);
  ctx.beginPath();
  ctx.moveTo(w0 * 1.0, 0);
  ctx.lineTo(w0 * 1.55, 0);
  ctx.lineTo(w0 * 1.8, -w0 * 0.2);
  ctx.moveTo(w0 * 1.55, 0);
  ctx.lineTo(w0 * 1.8, w0 * 0.2);
  ctx.stroke();
  ctx.fillStyle = GORGON.glare;
  ctx.beginPath();
  ctx.arc(w0 * 0.42, -w0 * 0.22, Math.max(0.8, w0 * 0.16), 0, TAU);
  ctx.fill();
  ctx.fillStyle = INK;
  ellipse(ctx, w0 * 0.42, -w0 * 0.22, Math.max(0.3, w0 * 0.04), Math.max(0.6, w0 * 0.13));
  ctx.fill();
  ctx.restore();
  void r;
}

/** A snake's writhing path from (x, y) heading `a`, `len` long in `n` steps, waving `amp` (ph its phase). */
export function snakePts(x: number, y: number, a: number, len: number, n: number, amp: number, ph: number, curl = 0): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const d = u * len;
    const off = Math.sin(u * Math.PI * 2.2 + ph) * amp * Math.sin(Math.PI * Math.min(1, u * 1.4));
    const aa = a + curl * u;
    pts.push([x + Math.cos(aa) * d - Math.sin(aa) * off, y + Math.sin(aa) * d + Math.cos(aa) * off]);
  }
  return pts;
}

// ════════════════════════════ Gorgon's Last Look ════════════════════════════

/** The gorgoneion (220): Medusa's face as the bronze medallion of Athena's aegis, front-on: a ring of bronze with a
 *  meander, her face in polished bronze, her hair a crown of writhing green snakes, her eyes lit with the glare. */
export function drawGorgoneion(): HTMLCanvasElement {
  const S = 220;
  const [c, ctx] = makeCanvas(S, S);
  paintGorgon(ctx, S / 2, S / 2, S, rng(901), { lit: GORGON.bronzeLit, mid: GORGON.bronze, deep: GORGON.bronzeDeep, rim: true });
  return c;
}

/** Medusa's face painted at (cx, cy), S across: its skin's three tones (bronze for the aegis's medallion, saffron
 *  polenta on the pie), the aegis's rim round it or not. */
export function paintGorgon(ctx: Ctx, cx: number, cy: number, S: number, r: () => number, skin: { lit: string; mid: string; deep: string; rim: boolean }): void {
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, cx, cy, S * 0.5, GORGON.glare, 0.3);
  ctx.globalCompositeOperation = 'source-over';
  // the snakes of her hair, out round the face (drawn first: the face sits over their roots)
  for (let i = 0; i < 11; i++) {
    const a = -Math.PI * 1.02 + (i / 10) * Math.PI * 1.04;
    const x0 = cx + Math.cos(a) * S * 0.2;
    const y0 = cy + Math.sin(a) * S * 0.2 - S * 0.02;
    const pts = snakePts(x0, y0, a, S * (0.2 + r() * 0.06), 10, S * 0.03, r() * 6, (r() - 0.5) * 1.4).reverse();
    drawSnake(ctx, pts, S * 0.05, r, i % 2 ? GORGON.green : shade(GORGON.green, -0.15));
  }
  // two snakes knotted under her chin
  for (const s of [-1, 1]) {
    const pts = snakePts(cx + s * S * 0.08, cy + S * 0.2, Math.PI / 2 + s * 0.9, S * 0.2, 9, S * 0.025, s * 2).reverse();
    drawSnake(ctx, pts, S * 0.045, r);
  }
  // the face: polished bronze, lit from the top left
  ctx.beginPath();
  ctx.moveTo(cx, cy - S * 0.23);
  ctx.bezierCurveTo(cx + S * 0.2, cy - S * 0.23, cx + S * 0.22, cy + S * 0.08, cx + S * 0.1, cy + S * 0.2);
  ctx.quadraticCurveTo(cx, cy + S * 0.27, cx - S * 0.1, cy + S * 0.2);
  ctx.bezierCurveTo(cx - S * 0.22, cy + S * 0.08, cx - S * 0.2, cy - S * 0.23, cx, cy - S * 0.23);
  ctx.closePath();
  let g = ctx.createRadialGradient(cx - S * 0.07, cy - S * 0.09, 2, cx, cy, S * 0.27);
  g.addColorStop(0, skin.lit);
  g.addColorStop(0.55, skin.mid);
  g.addColorStop(1, skin.deep);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(2, S * 0.018);
  ctx.stroke();
  // her brows drawn down, the nose, the snarl (a gorgon's open mouth, fangs and tongue)
  ctx.strokeStyle = skin.deep;
  ctx.lineWidth = Math.max(1.4, S * 0.014);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + s * S * 0.025, cy - S * 0.055);
    ctx.quadraticCurveTo(cx + s * S * 0.08, cy - S * 0.1, cx + s * S * 0.15, cy - S * 0.07);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cx, cy - S * 0.04);
  ctx.quadraticCurveTo(cx - S * 0.03, cy + S * 0.05, cx, cy + S * 0.06);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - S * 0.075, cy + S * 0.12);
  ctx.quadraticCurveTo(cx, cy + S * 0.09, cx + S * 0.075, cy + S * 0.12);
  ctx.quadraticCurveTo(cx, cy + S * 0.19, cx - S * 0.075, cy + S * 0.12);
  ctx.fillStyle = '#3a1210';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = '#f4eedc';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + s * S * 0.045, cy + S * 0.115);
    ctx.lineTo(cx + s * S * 0.035, cy + S * 0.15);
    ctx.lineTo(cx + s * S * 0.025, cy + S * 0.112);
    ctx.fill();
  }
  ctx.fillStyle = '#c8283a';
  ellipse(ctx, cx, cy + S * 0.148, S * 0.03, S * 0.014);
  ctx.fill();
  // the eyes, lit with the glare
  for (const s of [-1, 1]) {
    const ex = cx + s * S * 0.08;
    const ey = cy - S * 0.025;
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, ex, ey, S * 0.07, GORGON.glare, 0.9);
    ctx.globalCompositeOperation = 'source-over';
    ellipse(ctx, ex, ey, S * 0.045, S * 0.024, s * -0.12);
    ctx.fillStyle = GORGON.glarePale;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ellipse(ctx, ex, ey, S * 0.008, S * 0.02);
    ctx.fillStyle = '#123a0a';
    ctx.fill();
  }
  // the bronze's shine on her cheek and brow
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba('#fff4d0', 0.35);
  ellipse(ctx, cx - S * 0.09, cy + S * 0.04, S * 0.035, S * 0.05, 0.3);
  ctx.fill();
  ellipse(ctx, cx - S * 0.05, cy - S * 0.15, S * 0.06, S * 0.02, -0.3);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  // the aegis's bronze rim round it all, with a meander pricked in it
  if (!skin.rim) return;
  ctx.beginPath();
  ctx.arc(cx, cy, S * 0.46, 0, TAU);
  ctx.arc(cx, cy, S * 0.41, 0, TAU, true);
  g = ctx.createLinearGradient(0, 0, S, S);
  g.addColorStop(0, GORGON.bronzeLit);
  g.addColorStop(0.5, GORGON.bronze);
  g.addColorStop(1, GORGON.bronzeDeep);
  ctx.fillStyle = g;
  ctx.fill('evenodd');
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, S * 0.46, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, S * 0.41, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba(GORGON.bronzeDeep, 0.9);
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    const p = (k: number, rr: number): [number, number] => [cx + Math.cos(a + k) * S * rr, cy + Math.sin(a + k) * S * rr];
    ctx.beginPath();
    ctx.moveTo(...p(0, 0.425));
    ctx.lineTo(...p(0, 0.448));
    ctx.lineTo(...p(0.16, 0.448));
    ctx.lineTo(...p(0.16, 0.432));
    ctx.lineTo(...p(0.08, 0.432));
    ctx.stroke();
  }
}

/** Her eye (96 × 48): the green glare round a pale almond eye, a snake's slit pupil. */
export function drawGorgonEye(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(96, 48);
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 48, 24, 46, GORGON.glare, 0.7);
  ctx.globalCompositeOperation = 'source-over';
  ctx.beginPath();
  ctx.moveTo(18, 24);
  ctx.quadraticCurveTo(48, 4, 78, 24);
  ctx.quadraticCurveTo(48, 44, 18, 24);
  ctx.closePath();
  const g = ctx.createRadialGradient(48, 24, 2, 48, 24, 28);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.5, GORGON.glarePale);
  g.addColorStop(1, GORGON.glare);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ellipse(ctx, 48, 24, 3, 11);
  ctx.fillStyle = '#0e2a06';
  ctx.fill();
  return c;
}

/** A snake's shadow (160 × 64): a soft dark serpent, writhing, for the aura's swirls round the plate. */
export function drawSnakeShadow(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(160, 64);
  const pts = snakePts(150, 32, Math.PI, 140, 16, 12, 0.6);
  snakePath(ctx, pts, 16);
  ctx.fillStyle = 'rgba(16,30,12,0.85)';
  ctx.fill();
  // its eye, a glint of the glare
  ctx.fillStyle = rgba(GORGON.glare, 0.95);
  ctx.beginPath();
  ctx.arc(146, 28, 2.4, 0, TAU);
  ctx.fill();
  return c;
}

/** A crack of stone (160): a web of cracks, dark in the break, pale on the lit edge, moss green deep in them. */
export function drawStoneCrack(): HTMLCanvasElement {
  const S = 160;
  const [c, ctx] = makeCanvas(S, S);
  const r = rng(905);
  const branch = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
    let px = x;
    let py = y;
    const n = 4;
    const pts: [number, number][] = [[x, y]];
    for (let i = 0; i < n; i++) {
      const aa = a + (r() - 0.5) * 0.9;
      px += Math.cos(aa) * (len / n);
      py += Math.sin(aa) * (len / n);
      pts.push([px, py]);
    }
    for (const [lw, col] of [[w + 2.4, rgba(GORGON.stoneLit, 0.8)], [w, '#2a2620'], [w * 0.4, rgba(GORGON.glare, 0.55)]] as const) {
      ctx.beginPath();
      pts.forEach(([xx, yy], i) => (i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy)));
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
    if (depth > 0) for (let k = 0; k < 2; k++) branch(...pts[1 + Math.floor(r() * (n - 1))], a + (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.5), len * 0.55, w * 0.65, depth - 1);
  };
  for (let i = 0; i < 5; i++) branch(S / 2, S / 2, (i / 5) * TAU + r() * 0.4, S * 0.4, 3.2, 2);
  return c;
}

// ════════════════════════════ Ariadne's Thread ════════════════════════════

/** Ariadne's clew (160): a ball of golden thread, wound round and round, lit from the top left, its loose end trailing
 *  off to the right. */
export function drawThreadClew(): HTMLCanvasElement {
  const S = 160;
  const [c, ctx] = makeCanvas(S, S);
  const r = rng(911);
  const cx = S * 0.44;
  const cy = S * 0.52;
  const R = S * 0.3;
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, cx, cy, S * 0.5, THREAD.gold, 0.35);
  ctx.globalCompositeOperation = 'source-over';
  // the loose end, trailing off and down
  ctx.beginPath();
  ctx.moveTo(cx + R * 0.7, cy + R * 0.55);
  ctx.bezierCurveTo(cx + R * 1.3, cy + R * 1.1, cx + R * 1.5, cy + R * 0.2, S * 0.98, cy + R * 0.7);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = THREAD.gold;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  // the ball
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  const g = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, 2, cx, cy, R);
  g.addColorStop(0, THREAD.pale);
  g.addColorStop(0.5, THREAD.gold);
  g.addColorStop(1, THREAD.deep);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // the windings: bands of thread crossing at different angles, each strand lit on top
  for (let k = 0; k < 7; k++) {
    const a = r() * Math.PI;
    for (let j = -5; j <= 5; j++) {
      const off = j * R * 0.18;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a + Math.PI / 2) * off * 0.3, cy + Math.sin(a + Math.PI / 2) * off * 0.3, R * 1.02, Math.abs(off) + R * 0.12, a, 0, TAU);
      ctx.strokeStyle = rgba(shade(THREAD.deep, -0.3), 0.35);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.strokeStyle = rgba(THREAD.pale, 0.35);
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }
  // the shadow side
  const s = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  s.addColorStop(0.45, 'rgba(90,50,0,0)');
  s.addColorStop(1, 'rgba(90,50,0,0.45)');
  ctx.fillStyle = s;
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba('#ffffff', 0.5);
  ellipse(ctx, cx - R * 0.4, cy - R * 0.45, R * 0.22, R * 0.12, -0.6);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

/** A mote of the thread's gold (40): a soft spark with a cross of light. */
export function drawThreadSpark(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(40, 40);
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 20, 20, 19, THREAD.gold, 0.8);
  glow(ctx, 20, 20, 7, '#ffffff', 0.9);
  ctx.strokeStyle = rgba(THREAD.pale, 0.8);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(20, 4);
  ctx.lineTo(20, 36);
  ctx.moveTo(4, 20);
  ctx.lineTo(36, 20);
  ctx.stroke();
  return c;
}

/** A question mark of thread (64 × 80), for a foot that's lost its way. */
export function drawLostMark(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(64, 80);
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 32, 36, 30, THREAD.gold, 0.4);
  ctx.globalCompositeOperation = 'source-over';
  const q = () => {
    ctx.beginPath();
    ctx.moveTo(16, 24);
    ctx.bezierCurveTo(16, 6, 50, 6, 48, 24);
    ctx.bezierCurveTo(46, 36, 32, 36, 32, 50);
  };
  q();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 11;
  ctx.stroke();
  q();
  ctx.strokeStyle = THREAD.gold;
  ctx.lineWidth = 6;
  ctx.stroke();
  q();
  ctx.strokeStyle = rgba(THREAD.pale, 0.8);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(32, 66, 6, 0, TAU);
  ctx.fillStyle = THREAD.gold;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  return c;
}

// ════════════════════════════ Triple Crown ════════════════════════════

/** One of Cerberus's heads (220 × 200), seen from the front and a little below as it lunges: a great black hound's
 *  head of smoke-dark fur, ears laid back, jaws open on its fangs, a spiked collar, its eyes lit in `eye`, smoke
 *  curling off its crown. */
export function drawHoundHead(eye: string): HTMLCanvasElement {
  const W = 220;
  const H = 200;
  const [c, ctx] = makeCanvas(W, H);
  const r = rng(921);
  const cx = W / 2;
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, cx, H * 0.48, W * 0.5, eye, 0.28);
  ctx.globalCompositeOperation = 'source-over';
  // smoke curling off its crown
  for (let i = 0; i < 7; i++) {
    const x = cx + (r() - 0.5) * W * 0.5;
    const y = H * (0.12 + r() * 0.12);
    glow(ctx, x, y, W * (0.08 + r() * 0.06), HOUND.smokeLit, 0.5);
  }
  // the ears, laid back
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + s * W * 0.16, H * 0.3);
    ctx.quadraticCurveTo(cx + s * W * 0.34, H * 0.14, cx + s * W * 0.44, H * 0.24);
    ctx.quadraticCurveTo(cx + s * W * 0.36, H * 0.36, cx + s * W * 0.28, H * 0.44);
    ctx.closePath();
    ctx.fillStyle = HOUND.fur;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = rgba(eye, 0.25);
    ctx.beginPath();
    ctx.moveTo(cx + s * W * 0.2, H * 0.3);
    ctx.quadraticCurveTo(cx + s * W * 0.33, H * 0.2, cx + s * W * 0.4, H * 0.26);
    ctx.quadraticCurveTo(cx + s * W * 0.33, H * 0.34, cx + s * W * 0.27, H * 0.4);
    ctx.fill();
  }
  // the skull and brow, the muzzle coming at you
  const head = () => {
    ctx.beginPath();
    ctx.moveTo(cx, H * 0.16);
    ctx.bezierCurveTo(cx + W * 0.26, H * 0.16, cx + W * 0.34, H * 0.42, cx + W * 0.24, H * 0.56);
    ctx.lineTo(cx + W * 0.2, H * 0.6);
    ctx.lineTo(cx - W * 0.2, H * 0.6);
    ctx.lineTo(cx - W * 0.24, H * 0.56);
    ctx.bezierCurveTo(cx - W * 0.34, H * 0.42, cx - W * 0.26, H * 0.16, cx, H * 0.16);
    ctx.closePath();
  };
  head();
  let g = ctx.createRadialGradient(cx - W * 0.08, H * 0.26, 4, cx, H * 0.4, W * 0.34);
  g.addColorStop(0, HOUND.furLit);
  g.addColorStop(0.6, HOUND.fur);
  g.addColorStop(1, shade(HOUND.fur, -0.5));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.stroke();
  // fur tufts on its cheeks
  ctx.strokeStyle = rgba(HOUND.furLit, 0.7);
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 26; i++) {
    const s = r() < 0.5 ? -1 : 1;
    const x = cx + s * W * (0.12 + r() * 0.12);
    const y = H * (0.26 + r() * 0.28);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + s * (4 + r() * 6), y + 3 + r() * 5);
    ctx.stroke();
  }
  // the brow ridges, drawn down in a snarl, and the eyes lit
  for (const s of [-1, 1]) {
    const ex = cx + s * W * 0.1;
    const ey = H * 0.33;
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, ex, ey, W * 0.09, eye, 0.95);
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.moveTo(ex - s * W * 0.05, ey - H * 0.012);
    ctx.quadraticCurveTo(ex, ey - H * 0.04, ex + s * W * 0.05, ey + H * 0.005);
    ctx.quadraticCurveTo(ex, ey + H * 0.03, ex - s * W * 0.05, ey - H * 0.012);
    ctx.fillStyle = shade(eye, 0.55);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = shade(HOUND.fur, -0.6);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ex - s * W * 0.07, ey - H * 0.06);
    ctx.lineTo(ex + s * W * 0.05, ey - H * 0.025);
    ctx.stroke();
  }
  // the muzzle and the open jaws: the upper jaw with its nose, the lower dropped, fangs, a red mouth lit within
  ctx.beginPath();
  ctx.moveTo(cx - W * 0.17, H * 0.46);
  ctx.quadraticCurveTo(cx, H * 0.36, cx + W * 0.17, H * 0.46);
  ctx.quadraticCurveTo(cx + W * 0.18, H * 0.56, cx + W * 0.14, H * 0.61);
  ctx.quadraticCurveTo(cx, H * 0.66, cx - W * 0.14, H * 0.61);
  ctx.quadraticCurveTo(cx - W * 0.18, H * 0.56, cx - W * 0.17, H * 0.46);
  ctx.closePath();
  g = ctx.createLinearGradient(0, H * 0.38, 0, H * 0.64);
  g.addColorStop(0, shade(HOUND.furLit, 0.15));
  g.addColorStop(1, HOUND.fur);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  // the bridge of its snout, and a big wet dog's nose
  ctx.strokeStyle = rgba(shade(HOUND.fur, -0.5), 0.8);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, H * 0.38);
  ctx.lineTo(cx, H * 0.45);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - W * 0.075, H * 0.47);
  ctx.quadraticCurveTo(cx, H * 0.43, cx + W * 0.075, H * 0.47);
  ctx.quadraticCurveTo(cx + W * 0.06, H * 0.53, cx, H * 0.54);
  ctx.quadraticCurveTo(cx - W * 0.06, H * 0.53, cx - W * 0.075, H * 0.47);
  ctx.fillStyle = '#120a0c';
  ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.55);
  ellipse(ctx, cx - W * 0.025, H * 0.462, W * 0.02, H * 0.01);
  ctx.fill();
  ctx.fillStyle = '#000000';
  for (const s2 of [-1, 1]) {
    ellipse(ctx, cx + s2 * W * 0.03, H * 0.5, W * 0.012, H * 0.01);
    ctx.fill();
  }
  // the mouth
  ctx.beginPath();
  ctx.moveTo(cx - W * 0.13, H * 0.6);
  ctx.quadraticCurveTo(cx, H * 0.66, cx + W * 0.13, H * 0.6);
  ctx.lineTo(cx + W * 0.11, H * 0.78);
  ctx.quadraticCurveTo(cx, H * 0.86, cx - W * 0.11, H * 0.78);
  ctx.closePath();
  g = ctx.createLinearGradient(0, H * 0.6, 0, H * 0.84);
  g.addColorStop(0, '#5a0a10');
  g.addColorStop(1, shade(eye, -0.2));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, cx, H * 0.74, W * 0.1, eye, 0.6);
  ctx.globalCompositeOperation = 'source-over';
  // the fangs, upper and lower
  ctx.fillStyle = '#f4ecd8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  for (const [x, y, d] of [[-0.1, 0.6, 1], [-0.05, 0.62, 0.6], [0.05, 0.62, 0.6], [0.1, 0.6, 1], [-0.08, 0.8, -0.8], [0.08, 0.8, -0.8]] as const) {
    ctx.beginPath();
    ctx.moveTo(cx + (x - 0.02) * W, H * y);
    ctx.lineTo(cx + x * W, H * (y + 0.07 * d));
    ctx.lineTo(cx + (x + 0.02) * W, H * y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // the lower jaw
  ctx.beginPath();
  ctx.moveTo(cx - W * 0.13, H * 0.8);
  ctx.quadraticCurveTo(cx, H * 0.92, cx + W * 0.13, H * 0.8);
  ctx.quadraticCurveTo(cx, H * 0.86, cx - W * 0.13, H * 0.8);
  ctx.fillStyle = HOUND.fur;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  // the spiked collar under it, black iron with a gold stud each
  ctx.beginPath();
  ctx.ellipse(cx, H * 0.6, W * 0.3, H * 0.07, 0, 0.1, Math.PI - 0.1);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.strokeStyle = '#3a3438';
  ctx.lineWidth = 8;
  ctx.stroke();
  for (let i = 0; i < 7; i++) {
    const a = 0.25 + (i / 6) * (Math.PI - 0.5);
    const x = cx + Math.cos(a) * W * 0.3;
    const y = H * 0.6 + Math.sin(a) * H * 0.07;
    ctx.beginPath();
    ctx.moveTo(x - 4, y);
    ctx.lineTo(x + Math.cos(a) * 10, y + Math.sin(a) * 12);
    ctx.lineTo(x + 4, y);
    ctx.closePath();
    ctx.fillStyle = '#c8c0b8';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  return c;
}

/** A pair of ember eyes (72 × 28) glowing in the dark, in `col`. */
export function drawEmberEyes(col: string): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(72, 28);
  ctx.globalCompositeOperation = 'lighter';
  for (const x of [20, 52]) {
    glow(ctx, x, 14, 14, col, 0.9);
    ctx.fillStyle = rgba(shade(col, 0.7), 0.95);
    ctx.beginPath();
    ctx.moveTo(x - 7, 15);
    ctx.quadraticCurveTo(x, 9, x + 7, 13);
    ctx.quadraticCurveTo(x, 18, x - 7, 15);
    ctx.fill();
  }
  return c;
}

/** A puff of Tartarus's smoke (128): soft dark billows, a faint ember light in their hollows. */
export function drawSmokePuff(): HTMLCanvasElement {
  const S = 128;
  const [c, ctx] = makeCanvas(S, S);
  const r = rng(931);
  for (let i = 0; i < 9; i++) {
    const a = r() * TAU;
    const d = r() * S * 0.18;
    glow(ctx, S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, S * (0.2 + r() * 0.14), i % 3 ? HOUND.smoke : HOUND.smokeLit, 0.55);
  }
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, S * 0.55, S * 0.6, S * 0.16, HOUND.ember, 0.12);
  return c;
}
