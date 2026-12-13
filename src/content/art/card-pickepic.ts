// Epic Pick's card (Epic: a window, always moving): the piñata (the Epic gate, EP1). A fiesta courtyard on a sunny
// afternoon: arches of ochre and terracotta, strings of papel picado and bunting criss-crossing overhead against a
// blue sky, a lemon tree, pots of geraniums and cactus on the tiled floor. A big star piñata (five cones fringed in
// pink, orange, teal and yellow, tassels on their tips) hangs from its rope. Clumsy Clara, blindfolded with a red
// bandana, swings a pizza peel gripped in her toes: whoosh, the piñata's hoisted out of the way and she spins half
// round; it drops back; she swings again, crack, it bursts, cones and paper and sweets flying, and three purple Epic
// cards come fluttering down; one lands on her big toe and she lifts it high; the cards sparkle into her hand (taken)
// and a fresh piñata is lowered on its rope.
//
// Far to near: the sky and the arches, the papel picado, the floor and the pots; live: the piñata and its rope, the
// burst, the cards, Clara and her peel, the papel picado fluttering, the sweets.

import { type CardSceneSpec, CARD_LINE, cardGrade, cardVignette } from '../../art/scene/card';
import { cardCache } from '../../art/scene/cardCache';
import { loopRate } from '../../art/scene/cardLive';
import { type R, glowFast, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, type LitFoot, drawLegColumn, drawLitFoot, legTop, litFootSteps, shapedLeg } from '../../art/scene/litFoot';
import { surface } from '../../art/scene/paint';
import { cloud } from '../../art/scene/sky';
import { texture } from '../../art/scene/texture';
import { pose } from '../../art/style/kit';
import { type Ctx, makeCanvas, rgba, rng } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const C = cardCache('pickepic');

const W = 560;
const H = 300;
const LOOP = 8;
const TAU = Math.PI * 2;
const w = (rate: number) => loopRate(LOOP, rate);
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a: number, b: number, x: number) => {
  const t = sat((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const INK = '#2a1810';

/** The floor's back edge. */
const BACK = 176;
/** Clara and her grip on the peel's handle; the peel's length. */
const FOOT = { x: 214, y: 284, w: 98 };
const GRIP = { x: FOOT.x + FOOT.w * 0.36, y: FOOT.y - 18 };
const PEEL = 196;
/** The piñata's rope (from above the frame) and where it hangs. */
const PIN = { x: 392, y: 100, r: 64 };
/** The beats. */
const T = { wind1: 0.3, swing1: 0.75, hoist0: 0.55, hoist1: 1.6, wind2: 1.9, swing2: 2.35, burst: 2.38, land: 3.5, lift0: 3.95, take: 5.0, lower0: 5.4, lower1: 6.45 };
const STILL_T = 3.0;

// ——— the still world ———

function sky(ctx: Ctx, r: R): void {
  const g = ctx.createLinearGradient(0, 0, 0, BACK);
  g.addColorStop(0, '#2a7ad8');
  g.addColorStop(1, '#9ad0f4');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, BACK);
  cloud(ctx, r, 470, 44, 150, 30, { lit: '#ffffff', body: '#eef4fa', shadow: '#b8c8dc', sunX: 80, sunY: -30, rim: 0.4, kind: 'cumulus', a: 0.9 });
}

/** The arcade at the back: ochre and terracotta plaster arches on stout pillars, sky and a lemon tree through them,
 *  the sun on their faces and their soffits in shade. */
function arcade(ctx: Ctx, r: R): void {
  const y0 = 58;
  const wall = (c: Ctx) => {
    c.moveTo(0, y0);
    c.lineTo(W, y0);
    c.lineTo(W, BACK);
    c.lineTo(0, BACK);
    c.closePath();
    for (const ax of [70, 200, 330, 460]) {
      c.moveTo(ax - 46, BACK);
      c.lineTo(ax - 46, y0 + 56);
      c.arc(ax, y0 + 56, 46, Math.PI, 0);
      c.lineTo(ax + 46, BACK);
      c.closePath();
    }
  };
  ctx.save();
  ctx.beginPath();
  wall(ctx);
  ctx.clip('evenodd');
  surface(ctx, r, { x: 0, y: y0, w: W, h: BACK - y0 }, '#e8a85a', { vary: 0.6, warm: '#ffc070', cool: '#b8704a', mottle: 0.5, seed: 21 });
  texture(ctx, 'stone', (c) => c.rect(0, y0, W, BACK - y0), { x: 0, y: y0, w: W, h: BACK - y0 }, { scale: 70, alpha: 0.35 });
  // a terracotta band along the top, its cornice's shadow under it
  ctx.fillStyle = '#c8603a';
  ctx.fillRect(0, y0, W, 12);
  ctx.fillStyle = rgba('#5a2a14', 0.35);
  ctx.fillRect(0, y0 + 12, W, 5);
  ctx.restore();
  // the soffits: each arch's inner face in shade
  for (const ax of [70, 200, 330, 460]) {
    ctx.strokeStyle = rgba('#7a3a1e', 0.55);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(ax, y0 + 56, 43, Math.PI * 1.02, Math.PI * 1.6);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = CARD_LINE * 0.7;
    ctx.beginPath();
    ctx.moveTo(ax - 46, BACK);
    ctx.lineTo(ax - 46, y0 + 56);
    ctx.arc(ax, y0 + 56, 46, Math.PI, 0);
    ctx.lineTo(ax + 46, BACK);
    ctx.stroke();
  }
  // through the arches: a lemon tree's crown, lemons in it
  ctx.save();
  ctx.beginPath();
  for (const ax of [200, 330]) {
    ctx.moveTo(ax - 46, BACK);
    ctx.lineTo(ax - 46, y0 + 56);
    ctx.arc(ax, y0 + 56, 46, Math.PI, 0);
    ctx.lineTo(ax + 46, BACK);
  }
  ctx.clip();
  for (let i = 0; i < 40; i++) {
    const x = 180 + r() * 180;
    const y = 100 + r() * 60;
    ctx.fillStyle = r() < 0.5 ? '#3a7a2a' : '#5a9a3a';
    ctx.beginPath();
    ctx.ellipse(x, y, 12 + r() * 10, 8 + r() * 6, r(), 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = '#f8e04a';
    ctx.beginPath();
    ctx.ellipse(190 + r() * 160, 108 + r() * 50, 3.5, 2.6, 0.4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** The floor: terracotta tiles in perspective with a border of blue-and-white talavera tiles, grout lines, sun and the
 *  arcade's shadow, pots of geraniums and a cactus. */
function floor(ctx: Ctx, r: R): void {
  surface(ctx, r, { x: 0, y: BACK, w: W, h: H - BACK }, '#c8704a', { vary: 0.5, warm: '#e8905a', cool: '#8a4a3a', seed: 7 });
  texture(ctx, 'stone', (c) => c.rect(0, BACK, W, H - BACK), { x: 0, y: BACK, w: W, h: H - BACK }, { scale: 40, alpha: 0.3 });
  const vx = 300;
  // grout: lines away to the vanishing point and across, closer going back
  ctx.strokeStyle = rgba('#5a2a1a', 0.45);
  ctx.lineWidth = 1;
  for (let i = -14; i <= 14; i++) {
    ctx.beginPath();
    ctx.moveTo(vx + i * 14, BACK);
    ctx.lineTo(vx + i * 90, H);
    ctx.stroke();
  }
  for (let j = 0; j < 9; j++) {
    const z = (j + 1) / 9;
    const y = BACK + (H - BACK) * z * z;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  // a row of talavera tiles along the back
  for (let i = -14; i < 14; i++) {
    const x0 = vx + i * 14;
    ctx.fillStyle = '#f0ece0';
    ctx.beginPath();
    ctx.moveTo(x0, BACK);
    ctx.lineTo(x0 + 14, BACK);
    ctx.lineTo(x0 + 14 * 1.18, BACK + 8);
    ctx.lineTo(x0 * 1 + (x0 - vx) * 0.18, BACK + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2a4ab8';
    ctx.beginPath();
    ctx.ellipse(x0 + 7 + (x0 - vx) * 0.09, BACK + 4, 3.5, 2, 0, 0, TAU);
    ctx.fill();
  }
  // the arcade's shadow lying on the far floor
  ctx.fillStyle = rgba('#5a2a2a', 0.25);
  ctx.fillRect(0, BACK + 8, W, 16);
  // pots: geraniums left and right, a cactus
  pot(ctx, r, 40, 270, 34, '#e8202a');
  pot(ctx, r, 530, 262, 30, '#ff6a9a');
  pot(ctx, r, 124, 206, 20, '#e8202a');
  cactus(ctx, 486, 208);
}

function pot(ctx: Ctx, r: R, x: number, y: number, s: number, flower: string): void {
  groundShadow(ctx, x + 6, y + 2, s * 0.75, s * 0.15, 0.5, '#3a1a10');
  solid(ctx, (c) => {
    c.moveTo(x - s * 0.55, y - s * 0.9);
    c.lineTo(x + s * 0.55, y - s * 0.9);
    c.lineTo(x + s * 0.4, y);
    c.lineTo(x - s * 0.4, y);
    c.closePath();
  }, { x: x - s * 0.55, y: y - s * 0.9, w: s * 1.1, h: s * 0.9 }, 'stone', '#d0643a', { line: CARD_LINE * 0.7, ink: INK });
  ctx.fillStyle = '#2a4ab8';
  ctx.fillRect(x - s * 0.5, y - s * 0.7, s, s * 0.12);
  // leaves and flowers
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = r() < 0.5 ? '#2a6a2a' : '#4a8a3a';
    ctx.beginPath();
    ctx.ellipse(x + (r() - 0.5) * s * 1.1, y - s * 0.95 - r() * s * 0.5, s * 0.2, s * 0.14, r(), 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 6; i++) {
    const fx = x + (r() - 0.5) * s;
    const fy = y - s * 1.15 - r() * s * 0.45;
    ctx.fillStyle = flower;
    ctx.beginPath();
    ctx.arc(fx, fy, s * 0.11, 0, TAU);
    ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.5);
    ctx.beginPath();
    ctx.arc(fx - s * 0.03, fy - s * 0.03, s * 0.04, 0, TAU);
    ctx.fill();
  }
}

function cactus(ctx: Ctx, x: number, y: number): void {
  groundShadow(ctx, x + 4, y + 1, 14, 3, 0.45, '#3a1a10');
  solid(ctx, (c) => c.rect(x - 11, y - 14, 22, 14), { x: x - 11, y: y - 14, w: 22, h: 14 }, 'stone', '#d0643a', { line: CARD_LINE * 0.6, ink: INK });
  solid(ctx, (c) => c.ellipse(x, y - 34, 8, 22, 0, 0, TAU), { x: x - 8, y: y - 56, w: 16, h: 44 }, 'plastic', '#3a8a4a', { line: CARD_LINE * 0.6, ink: INK });
  solid(ctx, (c) => c.ellipse(x + 11, y - 40, 4, 9, 0.3, 0, TAU), { x: x + 6, y: y - 50, w: 10, h: 20 }, 'plastic', '#3a8a4a', { line: CARD_LINE * 0.5, ink: INK });
}

function world(ctx: Ctx, r: R): void {
  sky(ctx, r);
  arcade(ctx, r);
  floor(ctx, r);
}

// ——— the live parts ———

/** The papel picado: strings of cut tissue flags across the top, fluttering (live: the breeze). */
const STRINGS = [
  { y0: 10, y1: 30, sag: 22, n: 13, cols: ['#ff3a8a', '#ffd23a', '#3ac8e8', '#8a3ae8', '#3ae88a', '#ff7a2a'] },
  { y0: 40, y1: 22, sag: 18, n: 11, cols: ['#ff7a2a', '#3ac8e8', '#ff3a8a', '#ffd23a'] },
];
function picado(ctx: Ctx, t: number): void {
  for (const [si, s] of STRINGS.entries()) {
    const at = (u: number) => [u * W, lerp(s.y0, s.y1, u) + Math.sin(u * Math.PI) * s.sag] as const;
    ctx.strokeStyle = rgba('#3a2a20', 0.8);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const [x, y] = at(i / 20);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
    for (let i = 0; i < s.n; i++) {
      const u = (i + 0.5) / s.n;
      const [x, y] = at(u);
      const fw = 26;
      const fh = 30;
      const flut = Math.sin(t * w(4) + i * 1.3 + si * 2) * 0.18;
      ctx.save();
      ctx.translate(x, y);
      ctx.transform(1, 0, flut, 1, 0, 0);
      ctx.fillStyle = rgba(s.cols[i % s.cols.length], 0.88);
      ctx.beginPath();
      ctx.moveTo(-fw / 2, 0);
      ctx.lineTo(fw / 2, 0);
      ctx.lineTo(fw / 2, fh - 6);
      for (let k = 0; k <= 4; k++) ctx.lineTo(fw / 2 - (k * fw) / 4, fh - (k % 2 ? 0 : 6));
      ctx.closePath();
      ctx.fill();
      // the cut pattern: holes (the sky through them)
      ctx.fillStyle = rgba('#9ad0f4', 0.85);
      for (const [hx, hy, hr] of [[0, 10, 4], [-7, 18, 2.4], [7, 18, 2.4], [0, 22, 2]] as const) {
        ctx.beginPath();
        ctx.arc(hx, hy, hr, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

interface Parts {
  peel: HTMLCanvasElement;
  stand: LitFoot;
  lift: LitFoot;
  col: HTMLCanvasElement;
  cones: HTMLCanvasElement[];
  body: HTMLCanvasElement;
}
const SUN: FootLight = {
  key: { from: [-0.7, -0.7], lit: '#fff8ec', shade: '#8a5a5a' },
  bounce: { col: '#e8804a', a: 0.3 },
  rims: [{ from: [-0.8, -0.5], col: '#fff4d8', a: 0.9, w: 3.5 }],
};

const CONE_COLS = ['#ff3a8a', '#ffb02a', '#2ac8d8', '#ffe03a', '#8a4ae8'];
/** One cone of the star (pointing up, its base at the bottom of the canvas): bands of fringed tissue, a tassel on its
 *  tip. */
function coneCanvas(i: number): HTMLCanvasElement {
  const L = 54;
  const B = 34;
  const [c, x] = makeCanvas(B + 16, L + 24);
  const cx = (B + 16) / 2;
  const by = L + 16;
  const r = rng(40 + i);
  const path = (g: Ctx) => {
    g.moveTo(cx - B / 2, by);
    g.lineTo(cx, by - L);
    g.lineTo(cx + B / 2, by);
    g.closePath();
  };
  x.save();
  x.beginPath();
  path(x);
  x.clip();
  const col = CONE_COLS[i % CONE_COLS.length];
  x.fillStyle = col;
  x.fillRect(0, 0, c.width, c.height);
  // fringe rows: scalloped bands, alternating a lighter tint
  for (let k = 0; k < 7; k++) {
    const yy = by - k * (L / 7);
    x.fillStyle = k % 2 ? rgba('#ffffff', 0.25) : rgba('#000000', 0.08);
    for (let fx = 0; fx < c.width; fx += 4) {
      x.beginPath();
      x.moveTo(fx, yy);
      x.lineTo(fx + 2, yy - 7);
      x.lineTo(fx + 4, yy);
      x.fill();
    }
  }
  // the light on its left, shade on its right
  const g = x.createLinearGradient(cx - B / 2, 0, cx + B / 2, 0);
  g.addColorStop(0, rgba('#ffffff', 0.25));
  g.addColorStop(0.5, rgba('#ffffff', 0));
  g.addColorStop(1, rgba('#3a0a2a', 0.3));
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  x.restore();
  x.strokeStyle = INK;
  x.lineWidth = 1.6;
  x.beginPath();
  path(x);
  x.stroke();
  // the tassel: streamers off the tip
  for (let k = 0; k < 5; k++) {
    x.strokeStyle = CONE_COLS[(i + k + 1) % CONE_COLS.length];
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(cx, by - L);
    x.quadraticCurveTo(cx + (k - 2) * 3, by - L - 6, cx + (k - 2) * 4 + (r() - 0.5) * 3, by - L - 14);
    x.stroke();
  }
  return c;
}

/** The star's body: a round papier-mâché ball covered in pink fringe, a white star on it. */
function bodyCanvas(): HTMLCanvasElement {
  const R = 30;
  const [c, x] = makeCanvas(R * 2 + 6, R * 2 + 6);
  const cx = R + 3;
  x.beginPath();
  x.arc(cx, cx, R, 0, TAU);
  const g = x.createRadialGradient(cx - R * 0.4, cx - R * 0.4, 3, cx, cx, R);
  g.addColorStop(0, '#ff9ac8');
  g.addColorStop(1, '#c8206a');
  x.fillStyle = g;
  x.fill();
  x.save();
  x.clip();
  for (let k = 0; k < 9; k++) {
    const yy = k * 7 + 4;
    x.fillStyle = rgba('#ffffff', k % 2 ? 0.2 : 0.06);
    for (let fx = 0; fx < R * 2 + 6; fx += 4) {
      x.beginPath();
      x.moveTo(fx, yy);
      x.lineTo(fx + 2, yy - 6);
      x.lineTo(fx + 4, yy);
      x.fill();
    }
  }
  x.restore();
  x.fillStyle = '#fff4d0';
  x.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k / 10) * TAU;
    const rr = k % 2 ? 6 : 14;
    x.lineTo(cx + Math.cos(a) * rr, cx + Math.sin(a) * rr);
  }
  x.closePath();
  x.fill();
  x.strokeStyle = INK;
  x.lineWidth = 1.8;
  x.beginPath();
  x.arc(cx, cx, R, 0, TAU);
  x.stroke();
  return c;
}

/** The pizza peel, upright, its handle's end at the canvas's foot (centre): a long ash handle, a broad paddle worn
 *  pale where the pizzas slide. */
function peelCanvas(): HTMLCanvasElement {
  const [c, x] = makeCanvas(104, PEEL + 8);
  x.translate(52, PEEL + 4);
  // the handle, its end rounded, a hole to hang it by
  solid(x, (g) => g.roundRect(-4.5, -PEEL * 0.6, 9, PEEL * 0.6, 4), { x: -5, y: -PEEL * 0.6, w: 10, h: PEEL * 0.6 }, 'wood', '#c8945a', { line: CARD_LINE * 0.8, ink: INK });
  x.fillStyle = INK;
  x.beginPath();
  x.arc(0, -10, 2, 0, TAU);
  x.fill();
  // the blade: a pizza peel's, wide and flat, wider than it's tall, its shoulders flaring out from the neck, its
  // front edge straight across and thinned to a bevel (a peel, not a paddle or a mallet), seen flat on
  const top = -PEEL;
  const sh = -PEEL * 0.6;
  const blade = (g: Ctx) => {
    g.moveTo(-6, sh + 4);
    g.quadraticCurveTo(-10, sh - 6, -40, sh - 16);
    g.quadraticCurveTo(-48, sh - 19, -48, sh - 30);
    g.lineTo(-48, top + 10);
    g.quadraticCurveTo(-48, top + 1, -38, top);
    g.lineTo(38, top);
    g.quadraticCurveTo(48, top + 1, 48, top + 10);
    g.lineTo(48, sh - 30);
    g.quadraticCurveTo(48, sh - 19, 40, sh - 16);
    g.quadraticCurveTo(10, sh - 6, 6, sh + 4);
    g.closePath();
  };
  solid(x, blade, { x: -48, y: top, w: 96, h: sh - top + 4 }, 'wood', '#e8b878', { line: CARD_LINE, ink: INK });
  x.save();
  x.beginPath();
  blade(x);
  x.clip();
  // its grain running up the blade, the boards' joins, the bevel's pale band across the front edge, the oven's scorch
  // on one corner, flour
  x.strokeStyle = rgba('#a8783a', 0.4);
  x.lineWidth = 1;
  for (let i = -5; i <= 5; i++) {
    x.beginPath();
    x.moveTo(i * 9, sh);
    x.quadraticCurveTo(i * 9.4 + 2, (sh + top) / 2, i * 9.1, top);
    x.stroke();
  }
  x.strokeStyle = rgba('#7a4a20', 0.5);
  x.lineWidth = 1.2;
  for (const bx of [-16, 16]) {
    x.beginPath();
    x.moveTo(bx, sh - 10);
    x.lineTo(bx, top);
    x.stroke();
  }
  const bv = x.createLinearGradient(0, top, 0, top + 14);
  bv.addColorStop(0, rgba('#fff4d8', 0.75));
  bv.addColorStop(1, rgba('#fff4d8', 0));
  x.fillStyle = bv;
  x.fillRect(-48, top, 96, 14);
  x.fillStyle = rgba('#4a2410', 0.3);
  x.beginPath();
  x.ellipse(40, top + 8, 18, 12, 0.4, 0, TAU);
  x.fill();
  x.fillStyle = rgba('#ffffff', 0.28);
  x.beginPath();
  x.ellipse(-10, (sh + top) / 2 - 4, 22, 12, 0.2, 0, TAU);
  x.fill();
  x.restore();
  return c;
}

const partsC = C.slot<Parts>();
function* partsSteps(): Generator<void, Parts> {
  if (partsC.v) return partsC.v;
  const stand = legTop(yield* litFootSteps('clara', pose({ curl: 0.5, wiggle: [0.2, -0.1, 0.15, -0.1, 0.2] }), FOOT.w, { leg: 120, light: SUN }));
  yield;
  const lift = legTop(yield* litFootSteps('clara', pose({ curl: -0.6, wiggle: [0.3, -0.2, 0.25, -0.2, 0.3] }), FOOT.w, { leg: 120, light: SUN }));
  yield;
  const cones = [0, 1, 2, 3, 4].map(coneCanvas);
  return (partsC.v = { peel: peelCanvas(), stand, lift, col: shapedLeg(stand, 300, { key: -1, lit: '#fff8ec', litA: 0.24, shade: '#5a2a3a', shadeA: 0.4, rim: { col: '#fff4d8', a: 0.5 }, dark: { col: '#5a3a3a', a: 0.3 }, calf: 0.14 }), cones, body: bodyCanvas() });
}
function partsAt(): Parts {
  if (partsC.v) return partsC.v;
  const g = partsSteps();
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}

/** The peel's swing at t: its angle from upright (+ towards the piñata), and Clara's lean, turn and lift. */
function swingAt(t: number): { ang: number; lean: number; lift: number; spin: number } {
  // resting on her shoulder (as it were): leaning back; wind up, swing through; again
  const REST = 0.3;
  let ang = REST + Math.sin(t * w(1.2)) * 0.04;
  let lean = 0;
  let spin = 0;
  const sw = (t0: number, t1: number) => sat((t - t0) / (t1 - t0));
  if (t > T.wind1 && t < T.swing1 + 0.9) {
    const wind = sw(T.wind1, T.swing1 - 0.15);
    const thru = sw(T.swing1 - 0.15, T.swing1 + 0.12);
    const back = sw(T.swing1 + 0.3, T.swing1 + 0.9);
    ang = lerp(lerp(lerp(REST, -0.75, sstep(0, 1, wind)), 1.5, thru ** 1.5), REST, sstep(0, 1, back));
    // the miss carries her round: a stagger
    spin = Math.sin(thru * Math.PI) * 0.15 * (1 - back);
  }
  if (t > T.wind2 && t < T.swing2 + 1.2) {
    const wind = sw(T.wind2, T.swing2 - 0.12);
    const thru = sw(T.swing2 - 0.12, T.swing2);
    const back = sw(T.swing2 + 0.5, T.swing2 + 1.2);
    // (the hit stops it at the piñata, it recoils)
    ang = lerp(lerp(lerp(REST, -0.8, sstep(0, 1, wind)), 0.78, thru ** 1.5), REST, sstep(0, 1, back));
  }
  lean = ang * 0.08;
  // lifting the caught card high
  const lift = t > T.lift0 && t < T.take + 0.4 ? Math.sin(sat((t - T.lift0) / (T.take + 0.4 - T.lift0)) * Math.PI) * 24 : 0;
  return { ang, lean: lean + spin, lift, spin };
}

/** The piñata at t: its height on the rope (hoisted at the first swing, lowered fresh at the end), its sway, and how
 *  far it's burst. */
function pinataAt(t: number): { y: number; sway: number; burst: number; shown: boolean } {
  let y = PIN.y;
  // hoisted out of the way of the first swing, dropped back
  y -= Math.sin(sat((t - T.hoist0) / (T.hoist1 - T.hoist0)) * Math.PI) * 60;
  // a fresh one lowered at the end
  if (t >= T.lower0) y = lerp(-80, PIN.y, sstep(T.lower0, T.lower1, t));
  const shown = t < T.burst || t >= T.lower0;
  const sway = Math.sin(t * w(2)) * 0.06 + (t > T.hoist0 && t < T.hoist1 + 0.6 ? Math.sin((t - T.hoist0) * 9) * 0.12 * (1 - sat((t - T.hoist0) / 1.6)) : 0) + (t >= T.lower0 ? Math.sin((t - T.lower0) * 6) * 0.1 * (1 - sat((t - T.lower0) / 2)) : 0);
  return { y, sway, burst: t >= T.burst && t < T.lower0 ? t - T.burst : -1, shown };
}

/** The piñata whole: the rope down to it, its five cones round its body, swaying. */
function pinata(ctx: Ctx, P: Parts, t: number): void {
  const p = pinataAt(t);
  if (!p.shown) {
    // only the rope, swinging free
    ctx.strokeStyle = '#c8a870';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(PIN.x - 20, 0);
    ctx.lineTo(PIN.x + Math.sin(t * w(5)) * 6, PIN.y - 50);
    ctx.stroke();
    return;
  }
  ctx.strokeStyle = '#c8a870';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PIN.x - 20, -10);
  ctx.lineTo(PIN.x + Math.sin(p.sway) * 30, p.y - 28);
  ctx.stroke();
  groundShadow(ctx, PIN.x + 10, 250, 40, 6, 0.25, '#5a2a1a');
  ctx.save();
  ctx.translate(PIN.x + Math.sin(p.sway) * 30, p.y);
  ctx.rotate(p.sway);
  ctx.scale(1.3, 1.3);
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i / 5) * TAU;
    const c = P.cones[i];
    ctx.save();
    ctx.rotate(a + Math.PI / 2);
    ctx.drawImage(c, -c.width / 2, -c.height - 14);
    ctx.restore();
  }
  ctx.drawImage(P.body, -P.body.width / 2, -P.body.height / 2);
  ctx.restore();
}

/** The burst: the cones flung out tumbling, scraps of tissue, sweets, a crack of light. */
function burst(ctx: Ctx, P: Parts, t: number): void {
  const p = pinataAt(t);
  if (p.burst < 0 || p.burst > 2.2) return;
  const k = p.burst;
  const ox = PIN.x;
  const oy = PIN.y;
  if (k < 0.25) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glowFast(ctx, ox, oy, 80, '#fff4c0', 0.9 * (1 - k / 0.25));
    ctx.restore();
    ctx.strokeStyle = rgba('#ffffff', 1 - k / 0.25);
    ctx.lineWidth = 3;
    for (let j = 0; j < 8; j++) {
      const a = (j / 8) * TAU;
      ctx.beginPath();
      ctx.moveTo(ox + Math.cos(a) * 40, oy + Math.sin(a) * 40);
      ctx.lineTo(ox + Math.cos(a) * (60 + k * 120), oy + Math.sin(a) * (60 + k * 120));
      ctx.stroke();
    }
  }
  // the cones tumbling away and falling
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i / 5) * TAU;
    const vx = Math.cos(a) * 150;
    const vy = Math.sin(a) * 120 - 60;
    const x = ox + vx * k;
    const y = oy + vy * k + 260 * k * k;
    if (y > 320) continue;
    const c = P.cones[i];
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1.3, 1.3);
    ctx.rotate(a + Math.PI / 2 + k * (i % 2 ? 6 : -6));
    ctx.drawImage(c, -c.width / 2, -c.height / 2);
    ctx.restore();
  }
  // the body split in two, the halves flying apart with torn edges
  for (const d of [-1, 1]) {
    const x = ox + d * 70 * k;
    const y = oy - 20 * k + 220 * k * k;
    if (y > 320) continue;
    const b = P.body;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(d * k * 3);
    ctx.scale(1.3, 1.3);
    ctx.beginPath();
    ctx.moveTo(0, -b.height / 2);
    for (let j = 0; j <= 8; j++) ctx.lineTo((j % 2 ? 4 : -4) * d, -b.height / 2 + (j / 8) * b.height);
    ctx.lineTo(d * b.width, b.height / 2);
    ctx.lineTo(d * b.width, -b.height / 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(b, -b.width / 2, -b.height / 2);
    ctx.restore();
  }
  // tissue scraps and sweets
  for (let j = 0; j < 16; j++) {
    const a = hash(j) * TAU;
    const sp = 60 + hash(j + 3) * 120;
    const x = ox + Math.cos(a) * sp * k;
    const y = oy + Math.sin(a) * sp * k - 40 * k + 200 * k * k;
    if (y > 286) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(k * 8 + j);
    if (j % 3 === 0) {
      // a wrapped sweet
      ctx.fillStyle = CONE_COLS[j % 5];
      ctx.beginPath();
      ctx.ellipse(0, 0, 4, 3, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(-8, -3);
      ctx.lineTo(-8, 3);
      ctx.moveTo(4, 0);
      ctx.lineTo(8, -3);
      ctx.lineTo(8, 3);
      ctx.fill();
    } else {
      ctx.fillStyle = CONE_COLS[(j + 2) % 5];
      ctx.fillRect(-2.5, -1.5, 5, 3);
    }
    ctx.restore();
  }
}

/** The three purple Epic cards: fluttering down from the burst, one onto her toe, the others onto the tiles; then
 *  taken (a purple sparkle). */
const CARDS = [
  { x: FOOT.x + FOOT.w * 0.22, y: FOOT.y - 36, delay: 0, drift: -60, caught: true },
  { x: 330, y: 272, delay: 0.15, drift: 40, caught: false },
  { x: 452, y: 262, delay: 0.3, drift: 70, caught: false },
] as const;
function card(ctx: Ctx, x: number, y: number, rot: number, flip: number, a: number): void {
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(flip, 1);
  const cw = 44;
  const ch = 60;
  ctx.fillStyle = rgba('#000000', 0.2);
  ctx.beginPath();
  ctx.roundRect(-cw / 2 + 2, -ch / 2 + 3, cw, ch, 4);
  ctx.fill();
  const g = ctx.createLinearGradient(0, -ch / 2, 0, ch / 2);
  g.addColorStop(0, '#b06aff');
  g.addColorStop(1, '#5a1aa8');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 4);
  ctx.fill();
  ctx.strokeStyle = '#ffd86a';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-cw / 2 - 1.2, -ch / 2 - 1.2, cw + 2.4, ch + 2.4, 5);
  ctx.stroke();
  ctx.fillStyle = '#fff4c0';
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const aa = -Math.PI / 2 + (k / 10) * TAU;
    const rr = k % 2 ? 5 : 11;
    ctx.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr - 2);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.8);
  ctx.fillRect(-11, ch / 2 - 11, 22, 3);
  ctx.restore();
}
function cards(ctx: Ctx, t: number): void {
  const s = swingAt(t);
  for (const [i, c] of CARDS.entries()) {
    const t0 = T.burst + 0.1 + c.delay;
    if (t < t0 || t > T.take + 0.5) continue;
    const k = sat((t - t0) / (T.land - T.burst));
    // fluttering down: swinging side to side like a falling leaf, turning over
    const x = lerp(PIN.x + (i - 1) * 20, c.x, k) + Math.sin(k * 9 + i) * 26 * (1 - k);
    let y = lerp(PIN.y, c.y, k);
    if (c.caught) y -= s.lift * sstep(T.land, T.lift0, t);
    const rot = Math.sin(k * 9 + i) * 0.6 * (1 - k) + (c.caught ? 0 : (i - 1) * 0.4 * k);
    const flip = Math.cos(k * 14 + i) * (1 - k) + k;
    // taken: a purple sparkle and gone
    const take = sat((t - T.take) / 0.4);
    card(ctx, x, y, rot, flip, 1 - take);
    if (k > 0.98 && take === 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glowFast(ctx, x, y, 24, '#b06aff', 0.3 + 0.15 * Math.sin(t * w(12) + i));
      ctx.restore();
    }
    if (take > 0 && take < 1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glowFast(ctx, x, y, 30 + take * 20, '#d8a0ff', 0.9 * (1 - take));
      ctx.strokeStyle = rgba('#ffffff', 1 - take);
      ctx.lineWidth = 1.5;
      for (let j = 0; j < 4; j++) {
        const aa = (j / 4) * TAU + 0.4;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(aa) * 8, y + Math.sin(aa) * 8);
        ctx.lineTo(x + Math.cos(aa) * (18 + take * 20), y + Math.sin(aa) * (18 + take * 20));
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

/** Clara: blindfolded, gripping the peel, swinging, lifting the card on her toe. */
function clara(ctx: Ctx, P: Parts, t: number): void {
  const s = swingAt(t);
  const f = s.lift > 2 ? P.lift : P.stand;
  const st = { tilt: s.lean, sx: 1, sy: 1, lift: (s.lift * 220) / FOOT.w };
  groundShadow(ctx, FOOT.x + 6, FOOT.y + 1, FOOT.w * 0.46, 7, 0.55, '#3a1a10');
  drawLegColumn(ctx, f, P.col, st, FOOT.x, FOOT.y, FOOT.w, 300);
  // the peel: its handle from her toes, its paddle up, swinging round the grip
  const gx = GRIP.x;
  const gy = GRIP.y - s.lift;
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(s.ang);
  ctx.drawImage(P.peel, -52, -PEEL - 4);
  ctx.restore();
  // the whoosh of a swing
  const v = Math.abs(swingAt(t + 0.02).ang - s.ang);
  if (v > 0.05) {
    ctx.strokeStyle = rgba('#ffffff', Math.min(0.8, v * 5));
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const rr of [PEEL * 0.9, PEEL * 0.75]) {
      ctx.beginPath();
      ctx.arc(gx, gy, rr, -Math.PI / 2 + s.ang - 0.5, -Math.PI / 2 + s.ang - 0.05);
      ctx.stroke();
    }
  }
  drawLitFoot(ctx, f, st, FOOT.x, FOOT.y, FOOT.w);
  // the blindfold: a red bandana tied round her foot's top, wide and folded like a cloth over the eyes, two closed eyes
  // stitched on it in white (a blindfold at a glance, not a strap), its knot and tails flapping
  const by = FOOT.y - s.lift - FOOT.w * 0.6;
  ctx.save();
  ctx.translate(FOOT.x, by);
  ctx.rotate(s.lean);
  const band = () => {
    ctx.beginPath();
    ctx.moveTo(-FOOT.w * 0.45, -14);
    ctx.quadraticCurveTo(0, -22, FOOT.w * 0.45, -14);
    ctx.lineTo(FOOT.w * 0.47, 13);
    ctx.quadraticCurveTo(0, 6, -FOOT.w * 0.47, 13);
    ctx.closePath();
  };
  // (its shadow on the foot under it, so it wraps the foot rather than sitting on it)
  ctx.save();
  ctx.translate(1, 5);
  ctx.fillStyle = rgba('#4a1418', 0.35);
  band();
  ctx.fill();
  ctx.restore();
  const bg = ctx.createLinearGradient(0, -20, 0, 14);
  bg.addColorStop(0, '#f0383a');
  bg.addColorStop(0.5, '#d01c26');
  bg.addColorStop(1, '#8a1018');
  ctx.fillStyle = bg;
  band();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // the light along its top edge, its folds
  ctx.strokeStyle = rgba('#ffb0a0', 0.7);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-FOOT.w * 0.42, -12.5);
  ctx.quadraticCurveTo(0, -20, FOOT.w * 0.42, -12.5);
  ctx.stroke();
  ctx.strokeStyle = rgba('#6a0810', 0.55);
  ctx.lineWidth = 1.2;
  for (const fy of [-6, 5]) {
    ctx.beginPath();
    ctx.moveTo(-FOOT.w * 0.42, fy + 1);
    ctx.quadraticCurveTo(0, fy - 5, FOOT.w * 0.42, fy + 1);
    ctx.stroke();
  }
  // the two stitched eyes, shut: lashed arcs in white thread
  ctx.strokeStyle = '#fff6e8';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (const ex of [-FOOT.w * 0.17, FOOT.w * 0.17]) {
    ctx.beginPath();
    ctx.arc(ex, -6, 9, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    for (const la of [0.3, 0.5, 0.7]) {
      const a = Math.PI * la;
      ctx.beginPath();
      ctx.moveTo(ex + Math.cos(a) * 9, -6 + Math.sin(a) * 9);
      ctx.lineTo(ex + Math.cos(a) * 13, -6 + Math.sin(a) * 13);
      ctx.stroke();
    }
  }
  // the knot and its tails at her side
  const flap = Math.sin(t * w(6)) * 0.3 + s.ang * 0.2;
  ctx.fillStyle = '#b81820';
  ctx.beginPath();
  ctx.arc(-FOOT.w * 0.45, 1, 7, 0, TAU);
  ctx.fill();
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-FOOT.w * 0.44, 1);
    ctx.quadraticCurveTo(-FOOT.w * 0.66, 4 + d * 8 + flap * 12, -FOOT.w * 0.86, 16 + d * 12 + flap * 18);
    ctx.lineTo(-FOOT.w * 0.78, 22 + d * 9 + flap * 14);
    ctx.quadraticCurveTo(-FOOT.w * 0.56, 8 + d * 4, -FOOT.w * 0.44, 3);
    ctx.fill();
  }
  ctx.restore();
}

function scene(ctx: Ctx, P: Parts, t: number): void {
  picado(ctx, t);
  pinata(ctx, P, t);
  clara(ctx, P, t);
  burst(ctx, P, t);
  cards(ctx, t);
}

export const PICKEPIC_CARD: CardSceneSpec = {
  id: 'pickepic',
  frame: 'window',
  motion: 'moving',
  focus: { x: 300, y: 150, r: 120 },
  budget: 2.25 * 1048576,
  textures: ['stone', 'wood'],
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'moment', stillOnly: true, motion: 'sprite', draw: (ctx) => scene(ctx, partsAt(), STILL_T) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff4e8', 0.03, { warm: '#ffc080', cool: '#5a7ad8', a: 0.12 }),
  shade: cardVignette({ frame: 'window' }, 0.3, '#2a1008', 0.55),
};

registerCardScene(PICKEPIC_CARD, (k) => {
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

