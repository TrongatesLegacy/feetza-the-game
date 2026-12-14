// Spice Rack's card (Rare: a still and one idle beat; the Rare gate, SR2, the drying roof). Straight down on a flat
// roof in a blue Rajasthani city at mid-morning: the roof is laid with great bold squares of spice drying on their
// cloths in the sun, a bed of red chillies, a square of turmeric gold, black peppercorns and green cardamom, a
// patchwork as loud as a flag, the city's blue walls round its edges. A line of footprints has
// tramped right through the turmeric and the chillies, and at the edge of the roof stands the culprit, Barefoot
// Bob, dusted gold to the ankles. Every few seconds a gust lifts a cloud of red and gold spice off the beds and
// swirls it over him, and he sneezes.
//
// Painted once: the roof and its beds, the prints; Bob (a sprite that sneezes). Live: the beat (the spice cloud).

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { type R, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, drawLitFoot, litFoot } from '../../art/scene/litFoot';
import { RARE_BUDGET, bump, rareLive, spring, squash } from '../../art/scene/rare';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
/** Bob at the roof's edge, bottom right. */
const PHIL = { id: 'bob', x: 468, y: 282, w: 96 };

/** The morning sun high on the left. */
const SUN: FootLight = {
  key: { from: [-0.7, -0.7], lit: '#fff6e0', shade: '#a090b0' },
  wash: '#fffaf0',
  bounce: { col: '#ffc840', a: 0.45, h: 0.35 },
  rims: [{ from: [0.8, -0.5], col: '#ffffff', a: 0.6, w: 2 }],
};

type Bed = { x: number; y: number; w: number; h: number; rot: number; cloth: string; fill: (ctx: Ctx, r: R, w: number, h: number) => void };

// ——— the spices ———

function chillies(ctx: Ctx, r: R, w: number, h: number): void {
  ctx.fillStyle = '#a8140e';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < (w * h) / 70; i++) {
    const x = r() * w;
    const y = r() * h;
    const a = r() * Math.PI * 2;
    const l = 10 + r() * 6;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillStyle = mix('#c8180e', '#ff3a1a', r());
    ctx.beginPath();
    ctx.moveTo(-l / 2, -2.4);
    ctx.quadraticCurveTo(l * 0.2, -3.2, l / 2, 0);
    ctx.quadraticCurveTo(l * 0.2, 3.2, -l / 2, 2.4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba('#5a0606', 0.6);
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.fillStyle = rgba('#ffd0b0', 0.6);
    ctx.fillRect(-l / 2 + 2, -1.6, l * 0.5, 0.9);
    ctx.fillStyle = '#4a7a2a';
    ctx.fillRect(-l / 2 - 2.5, -1, 3, 2);
    ctx.restore();
  }
}

function powder(base: string, lit: string, dark: string) {
  return (ctx: Ctx, r: R, w: number, h: number): void => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    // raked furrows, lit on one side
    for (let y = 6; y < h; y += 9) {
      ctx.strokeStyle = rgba(dark, 0.35);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 12) ctx.lineTo(x, y + Math.sin(x * 0.05 + y) * 1.5);
      ctx.stroke();
      ctx.strokeStyle = rgba(lit, 0.5);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, y - 2);
      for (let x = 0; x <= w; x += 12) ctx.lineTo(x, y - 2 + Math.sin(x * 0.05 + y) * 1.5);
      ctx.stroke();
    }
    for (let i = 0; i < (w * h) / 20; i++) {
      ctx.fillStyle = rgba(r() < 0.5 ? lit : dark, 0.25);
      ctx.fillRect(r() * w, r() * h, 1.2, 1.2);
    }
  };
}

function grains(base: string, lo: string, hi: string, size: number, oblong = 1) {
  return (ctx: Ctx, r: R, w: number, h: number): void => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < (w * h) / (size * size * 1.6); i++) {
      const x = r() * w;
      const y = r() * h;
      const s = size * (0.8 + r() * 0.4);
      ctx.fillStyle = mix(lo, hi, r() * 0.6);
      ctx.beginPath();
      ctx.ellipse(x, y, s * oblong, s, r() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba(hi, 0.7);
      ctx.beginPath();
      ctx.arc(x - s * 0.3, y - s * 0.3, s * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  };
}

const BEDS: Bed[] = [
  { x: 14, y: 12, w: 236, h: 128, rot: -0.02, cloth: '#f4f0e4', fill: chillies },
  { x: 268, y: 22, w: 250, h: 132, rot: 0.025, cloth: '#2a5ab8', fill: powder('#f0b010', '#ffe070', '#b87a00') },
  { x: 24, y: 160, w: 206, h: 130, rot: 0.02, cloth: '#e8d8c0', fill: grains('#3a2e28', '#120c0a', '#8a7a6a', 3.4) },
  { x: 244, y: 172, w: 150, h: 118, rot: -0.03, cloth: '#c82a6a', fill: grains('#6a8a2a', '#4a6a1a', '#b8d870', 3.2, 1.5) },
];

/** A bed: its cloth (a coloured border with a fringe), its spice laid over it, and a soft shadow under the cloth. */
function bed(ctx: Ctx, r: R, b: Bed): void {
  ctx.save();
  ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
  ctx.rotate(b.rot);
  ctx.translate(-b.w / 2, -b.h / 2);
  groundShadow(ctx, b.w / 2 + 4, b.h / 2 + 4, b.w * 0.55, b.h * 0.55, 0.25, '#5a3a3a');
  solid(ctx, (p) => p.rect(-8, -8, b.w + 16, b.h + 16), { x: -8, y: -8, w: b.w + 16, h: b.h + 16 }, 'canvas', b.cloth, { line: CARD_LINE * 0.8 });
  // the cloth's fringe along its two ends
  ctx.strokeStyle = mix(b.cloth, '#ffffff', 0.3);
  ctx.lineWidth = 1.2;
  for (let x = -6; x < b.w + 8; x += 4) {
    for (const y of [-8, b.h + 8]) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (r() - 0.5) * 2, y + (y < 0 ? -5 : 5));
      ctx.stroke();
    }
  }
  // the spice, heaped a little higher in the middle: its edges darker where it thins over the cloth
  const [c, x] = makeCanvas(b.w, b.h);
  b.fill(x, r, b.w, b.h);
  const eg = x.createRadialGradient(b.w / 2, b.h / 2, Math.min(b.w, b.h) * 0.3, b.w / 2, b.h / 2, Math.max(b.w, b.h) * 0.62);
  eg.addColorStop(0, rgba('#ffffff', 0.08));
  eg.addColorStop(1, rgba('#2a1a10', 0.3));
  x.fillStyle = eg;
  x.fillRect(0, 0, b.w, b.h);
  ctx.drawImage(c, 0, 0);
  c.width = 0;
  ctx.restore();
}

/** A print pressed into the spice: a dark hollow with a raised lit rim, a bare sole and its toes. */
function print(ctx: Ctx, x: number, y: number, s: number, ang: number, dark: string, lit: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const p = new Path2D();
  p.ellipse(0, s * 0.3, s * 0.17, s * 0.22, 0, 0, Math.PI * 2);
  p.ellipse(0, -s * 0.12, s * 0.23, s * 0.24, 0, 0, Math.PI * 2);
  p.rect(-s * 0.14, -s * 0.1, s * 0.3, s * 0.4);
  for (const [tx, ty, tr] of [[-s * 0.16, -s * 0.42, s * 0.08], [-s * 0.02, -s * 0.46, s * 0.06], [s * 0.1, -s * 0.43, s * 0.055], [s * 0.19, -s * 0.37, s * 0.05], [s * 0.25, -s * 0.28, s * 0.045]] as const) {
    p.moveTo(tx + tr, ty);
    p.arc(tx, ty, tr, 0, Math.PI * 2);
  }
  ctx.fillStyle = rgba(lit, 0.6);
  ctx.save();
  ctx.translate(-1.5, -1.5);
  ctx.fill(p);
  ctx.restore();
  ctx.fillStyle = rgba(dark, 0.7);
  ctx.fill(p);
  ctx.restore();
}

function world(ctx: Ctx, r: R): void {
  // the roof: warm pink-sand plaster between the beds
  ctx.fillStyle = '#e0b8a0';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 300; i++) {
    ctx.fillStyle = rgba(r() < 0.5 ? '#f0d0b8' : '#b88a78', 0.3);
    ctx.fillRect(r() * W, r() * H, 2, 2);
  }
  for (const b of BEDS) bed(ctx, r, b);
  // the city's blue at the right edge: the parapet's blue wall, its scalloped top, the next roof below it
  solid(ctx, (p) => {
    p.moveTo(528, -10);
    for (let y = -10; y < H + 10; y += 20) p.quadraticCurveTo(518, y + 10, 528, y + 20);
    p.lineTo(W + 10, H + 10);
    p.lineTo(W + 10, -10);
    p.closePath();
  }, { x: 518, y: -10, w: 52, h: H + 20 }, 'stone', '#3a7ac8', { line: CARD_LINE });
  ctx.fillStyle = rgba('#a8d0ff', 0.45);
  ctx.fillRect(530, 0, 4, H);
  // the prints: a tramp right through the chillies and the turmeric, then off the cloth towards the edge
  const trail: [number, number, number, number][] = [
    [52, 56, 34, -0.9],
    [104, 88, 34, -1.2],
    [158, 66, 35, -1.0],
    [210, 98, 36, -1.3],
    [244, 84, 0, 0],
    [300, 100, 37, -1.1],
    [350, 80, 37, -1.25],
    [398, 112, 38, -0.8],
    [420, 160, 0, 0],
  ];
  for (const [x, y, s, a] of trail) {
    if (!s) continue;
    const inT = x > 268;
    print(ctx, x, y, s, a + Math.PI / 2, inT ? '#8a5200' : '#5a0606', inT ? '#fff0a0' : '#ff7a5a');
  }
  // gold dust prints on the plaster on the way to the edge
  for (const [x, y, a] of [[424, 168, -0.3]] as const) {
    ctx.globalAlpha = 0.6;
    print(ctx, x, y, 36, a, '#e8a010', '#ffe070');
    ctx.globalAlpha = 1;
  }
}

/** Bob at the roof's edge, his foot dusted gold up to the ankle. */
function phil(ctx: Ctx): void {
  groundShadow(ctx, PHIL.x + 12, PHIL.y, PHIL.w * 0.55, 7, 0.45, '#5a3a3a');
  const f = litFoot(PHIL.id, STANCES.rest.pose, PHIL.w, { leg: 160, light: { ...SUN, shin: { col: '#9a7a9a', a: 0.4, to: 400 }, fade: [370, 300] } });
  const [c, x] = makeCanvas(W, H);
  drawLitFoot(x, f, { tilt: 0, sx: 1, sy: 1, lift: 0 }, PHIL.x, PHIL.y, PHIL.w);
  // the turmeric on him: gold dust over his lower foot, fading up
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(0, PHIL.y, 0, PHIL.y - PHIL.w * 0.45);
  g.addColorStop(0, rgba('#f0b010', 0.55));
  g.addColorStop(1, rgba('#f0b010', 0));
  x.fillStyle = g;
  x.fillRect(PHIL.x - PHIL.w, PHIL.y - PHIL.w, PHIL.w * 2, PHIL.w + 10);
  ctx.drawImage(c, 0, 0);
  c.width = 0;
}

export const SPICERACK_CARD: CardSceneSpec = {
  id: 'spicerack',
  frame: 'window',
  motion: 'idle',
  focus: { x: 330, y: 150, r: 118 },
  budget: RARE_BUDGET,
  layers: [
    { id: 'world', draw: (ctx, r) => world(ctx, r) },
    { id: 'phil', motion: 'sprite', box: { x: PHIL.x - 66, y: 120, w: 132, h: 180 }, draw: (ctx) => phil(ctx) },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.0, '#fff8f0', 0.03, { warm: '#ffd090', cool: '#6080c0', a: 0.08 }),
  shade: cardVignette({ frame: 'window' }, 0.24, '#2a1008', 0.55),
};

registerCardScene(
  SPICERACK_CARD,
  rareLive({
    loop: 5.2,
    at: 2.4,
    dur: 2,
    sprites: { phil: 1 },
    setup(k) {
      const p = k.sprite('phil');
      p.pivot = [PHIL.x, PHIL.y];
      let u0 = -1;
      return {
        beat(u) {
          u0 = u;
          // the spice reaches him and he sneezes: a wind-up stretch, then the jolt
          const v = Math.max(0, (u - 0.5) / 0.5);
          squash(p, u < 0.5 ? -bump(Math.max(0, (u - 0.3) / 0.2), 0.8) * 0.6 : spring(v, 3, 0.04), 0.12);
          p.y = u < 0.5 ? 0 : -bump(v, 0.15) * 8;
        },
        rest() {
          u0 = -1;
        },
        draw(ctx) {
          const u = u0;
          if (u < 0) return;
          // the gust lifts a cloud of red and gold off the beds and swirls it across to him
          const fa = bump(u, 0.45);
          for (let i = 0; i < 46; i++) {
            const t = (i * 0.618) % 1;
            const red = i % 3 === 0;
            const sx = red ? 60 + t * 180 : 280 + t * 230;
            const sy = red ? 30 + ((i * 37) % 100) : 40 + ((i * 53) % 110);
            const tx = PHIL.x - 20 + Math.sin(i) * 40;
            const ty = PHIL.y - 110 + Math.cos(i * 1.7) * 30;
            const e = Math.min(1, u * 1.3) ** 1.4;
            const x = sx + (tx - sx) * e + Math.sin(u * 6 + i) * 14 * e;
            const y = sy + (ty - sy) * e - Math.sin(e * Math.PI) * 40;
            const s = 8 + (i % 5) * 4 + e * 10;
            ctx.fillStyle = rgba(red ? '#e83a1a' : '#f8c020', 0.3 * fa);
            ctx.beginPath();
            ctx.arc(x, y, s, 0, Math.PI * 2);
            ctx.fill();
          }
          // the sneeze: a burst of lines off his toes
          if (u > 0.5) {
            const v = (u - 0.5) / 0.5;
            const f = bump(v, 0.1);
            ctx.strokeStyle = rgba('#ffffff', 0.9 * f);
            ctx.lineWidth = 2.4;
            ctx.lineCap = 'round';
            for (let i = 0; i < 6; i++) {
              const a = -Math.PI * 0.95 + i * 0.3;
              ctx.beginPath();
              ctx.moveTo(PHIL.x + Math.cos(a) * 60, PHIL.y - 70 + Math.sin(a) * 60);
              ctx.lineTo(PHIL.x + Math.cos(a) * (72 + 14 * f), PHIL.y - 70 + Math.sin(a) * (72 + 14 * f));
              ctx.stroke();
            }
          }
        },
      };
    },
  }),
);
