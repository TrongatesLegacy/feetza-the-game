// Spice Rack's card (Rare: a still and one idle beat; the Rare gate, SR2, the drying roof). Straight down on a flat
// roof in a blue Rajasthani city at mid-morning: the roof is laid with great bold squares of spice drying on their
// cloths in the sun, a bed of red chillies, a square of turmeric gold, black peppercorns and green cardamom, a
// patchwork as loud as a flag, inside a low blue parapet with the blue city's roofs and its fort beyond. A line of
// footprints has tramped right through the chillies and the turmeric and on in gold up to the parapet, and there
// stands the culprit, Barefoot Bob, dusted gold to the ankles. Every few seconds a gust lifts a cloud of red and gold spice off the beds and
// swirls it over him, and he sneezes.
//
// Painted once: the roof and its beds, the prints; Bob (a sprite that sneezes). Live: the beat (the spice cloud).

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { type R, groundShadow, solid } from '../../art/scene/kit';
import { type FootLight, drawLitFoot, farFoot, litFoot } from '../../art/scene/litFoot';
import { RARE_BUDGET, bump, rareLive, spring, squash } from '../../art/scene/rare';
import { STANCES } from '../../art/style/figure';
import { type Ctx, makeCanvas, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';

const W = 560;
const H = 300;
/** Bob at the roof's far edge, just in front of the parapet, top right. */
const PHIL = { id: 'bob', x: 424, y: 124, w: 64 };
/** The parapet's inner foot along the top: the city beyond and below it. */
const PY = 108;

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
  { x: 18, y: 128, w: 190, h: 74, rot: -0.03, cloth: '#f4f0e4', fill: chillies },
  { x: 228, y: 130, w: 168, h: 76, rot: 0.03, cloth: '#2a5ab8', fill: powder('#f0b010', '#ffe070', '#b87a00') },
  { x: 26, y: 222, w: 160, h: 64, rot: 0.025, cloth: '#e8d8c0', fill: grains('#3a2e28', '#120c0a', '#8a7a6a', 3.6) },
  { x: 208, y: 228, w: 140, h: 60, rot: -0.035, cloth: '#c82a6a', fill: grains('#6a8a2a', '#4a6a1a', '#b8d870', 3.6, 1.5) },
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

/** Beyond the parapet and below it: the blue city's flat roofs stepping away, a lane's shadow between, water tanks. */
function city(ctx: Ctx, r: R): void {
  const sg = ctx.createLinearGradient(0, 0, 0, PY);
  sg.addColorStop(0, '#6a8ab0');
  sg.addColorStop(1, '#3a5070');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, W, PY);
  // the lane far below, deep in shade
  ctx.fillStyle = '#26324a';
  ctx.fillRect(0, PY - 18, W, 18);
  // far off, a fort on its hill over the city
  solid(ctx, (p) => {
    p.moveTo(-10, 40);
    p.quadraticCurveTo(140, 2, 300, 30);
    p.lineTo(300, 44);
    p.lineTo(-10, 44);
    p.closePath();
  }, { x: -10, y: 2, w: 310, h: 42 }, 'stone', '#8a8aa8', { line: 1, depth: 0.75 });
  solid(ctx, (p) => {
    p.rect(60, 4, 90, 18);
    p.rect(70, -4, 14, 10);
    p.rect(122, -4, 14, 10);
  }, { x: 60, y: -4, w: 90, h: 26 }, 'stone', '#b09a90', { line: 1, depth: 0.7 });
  for (const row of [0, 1] as const) {
    let x = row ? -10 : 280;
    const y0 = row ? 26 : 10;
    const y1 = row ? PY - 24 : 40;
    while (x < W) {
      const w = (row ? 50 : 30) + r() * (row ? 50 : 26);
      const top = y0 + r() * 12;
      const h = y1 - top;
      const blue = mix(row ? '#4a88d8' : '#8ab0e0', row ? '#7ab0e8' : '#a8c8f0', r());
      ctx.fillStyle = mix(blue, '#1a2a4a', 0.45);
      ctx.fillRect(x, top + h - 2, w - 4, 8);
      solid(ctx, (p) => p.rect(x, top, w - 4, h - 4), { x, y: top, w: w - 4, h: h - 4 }, 'stone', blue, { line: row ? 1.2 : 0.8, depth: row ? 0.4 : 0.7 });
      // its flat top lit pale in the sun, its front dropping away in shade with a window or two
      const fy = top + (h - 4) * 0.5;
      ctx.fillStyle = rgba('#e8f4ff', 0.35);
      ctx.fillRect(x + 1, top + 1, w - 6, fy - top - 1);
      ctx.fillStyle = rgba('#0a1a40', 0.35);
      ctx.fillRect(x + 1, fy, w - 6, top + h - 5 - fy);
      ctx.fillStyle = rgba('#0a1a40', 0.3);
      ctx.fillRect(x + 1, fy, w - 6, 2);
      for (let wx = x + 7; wx < x + w - 14; wx += 16) {
        ctx.fillStyle = r() < 0.3 ? '#ffd890' : '#1a2440';
        ctx.fillRect(wx, fy + (top + h - 5 - fy) * 0.3, row ? 6 : 4, Math.max(2, (top + h - 5 - fy) * 0.45));
      }
      if (row && r() < 0.5) {
        // a water tank on it
        const tx = x + 8 + r() * (w - 28);
        solid(ctx, (p) => p.ellipse(tx + 6, top + h * 0.4, 7, 5, 0, 0, Math.PI * 2), { x: tx - 1, y: top + h * 0.4 - 5, w: 14, h: 10 }, 'plastic', '#2a2a2a', { line: 1, depth: 0.4 });
      } else if (row && r() < 0.7) {
        // a little line of washing
        ctx.strokeStyle = rgba('#20283a', 0.6);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(x + 6, top + 8);
        ctx.lineTo(x + w - 10, top + 10);
        ctx.stroke();
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = ['#f0e0c0', '#e84a6a', '#f8c020', '#ffffff'][i];
          ctx.fillRect(x + 10 + i * ((w - 24) / 4), top + 9, 5, 7);
        }
      }
      x += w;
    }
  }
  // haze over it all: it's well below and away
  ctx.fillStyle = rgba('#c8d8f0', 0.18);
  ctx.fillRect(0, 0, W, PY);
}

function world(ctx: Ctx, r: R): void {
  city(ctx, r);
  // the roof: warm pink-sand plaster between the beds
  ctx.fillStyle = '#e0b8a0';
  ctx.fillRect(0, PY, W, H - PY);
  for (let i = 0; i < 300; i++) {
    ctx.fillStyle = rgba(r() < 0.5 ? '#f0d0b8' : '#b88a78', 0.3);
    ctx.fillRect(r() * W, PY + r() * (H - PY), 2, 2);
  }
  // the parapet's shadow falling on the roof from the morning sun
  const shg = ctx.createLinearGradient(0, PY, 0, PY + 18);
  shg.addColorStop(0, rgba('#6a3a4a', 0.4));
  shg.addColorStop(1, rgba('#6a3a4a', 0));
  ctx.fillStyle = shg;
  ctx.fillRect(0, PY, W, 18);
  for (const b of BEDS) bed(ctx, r, b);
  // the parapet: a low blue wall round the roof, along the top and down the right
  ctx.save();
  ctx.beginPath();
  ctx.rect(-10, PY - 26, W + 20, H);
  ctx.clip();
  solid(ctx, (p) => {
    p.moveTo(-10, PY - 26);
    p.lineTo(W + 10, PY - 26);
    p.lineTo(W + 10, H + 10);
    p.lineTo(522, H + 10);
    p.lineTo(522, PY);
    p.lineTo(-10, PY);
    p.closePath();
  }, { x: -10, y: PY - 26, w: W + 20, h: H - PY + 36 }, 'stone', '#3a7ac8', { line: CARD_LINE });
  ctx.restore();
  // the coping's lit top
  ctx.fillStyle = rgba('#b8dcff', 0.55);
  ctx.fillRect(-10, PY - 24, 534, 4);
  ctx.fillRect(526, PY - 24, 4, H);
  // the inner face of the wall: a darker band where it meets the roof
  ctx.fillStyle = rgba('#1a3a7a', 0.35);
  ctx.fillRect(-10, PY - 6, 532, 6);
  ctx.fillRect(522, PY - 6, 5, H);
  // the prints: a tramp right through the chillies and the turmeric, then on gold over the plaster to Bob
  const trail: [number, number, number, number, number][] = [
    [58, 168, 38, -0.15, 0],
    [110, 184, 38, -0.05, 0],
    [162, 160, 38, -0.2, 0],
    [262, 184, 40, -0.1, 1],
    [314, 158, 40, 0.05, 1],
    [364, 182, 40, -0.3, 1],
    [410, 190, 36, -0.7, 2],
    [428, 156, 34, -1.3, 2],
  ];
  for (const [x, y, s, a, kind] of trail) {
    if (kind === 2) {
      // gold dust on the plaster: a halo of spilt powder round a bright print
      ctx.fillStyle = rgba('#f8c020', 0.25);
      ctx.beginPath();
      ctx.ellipse(x, y, s * 0.42, s * 0.55, a + Math.PI / 2, 0, Math.PI * 2);
      ctx.fill();
      print(ctx, x, y, s, a + Math.PI / 2, '#d89000', '#fff0a0');
    } else print(ctx, x, y, s, a + Math.PI / 2, kind ? '#8a5200' : '#5a0606', kind ? '#fff0a0' : '#ff7a5a');
  }
}

/** Bob at the parapet, his foot dusted gold up to the ankle. */
function phil(ctx: Ctx): void {
  groundShadow(ctx, PHIL.x + 6, PHIL.y, PHIL.w * 0.55, 5, 0.45, '#1a2a5a');
  const f = litFoot(PHIL.id, STANCES.rest.pose, PHIL.w, farFoot(SUN, { shin: '#7a6a9a' }));
  const [c, x] = makeCanvas(W, H);
  drawLitFoot(x, f, { tilt: 0, sx: 1, sy: 1, lift: 0 }, PHIL.x, PHIL.y, PHIL.w);
  // the turmeric on him: gold dust over his lower foot, fading up
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(0, PHIL.y, 0, PHIL.y - PHIL.w * 0.5);
  g.addColorStop(0, rgba('#f0b010', 0.6));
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
    { id: 'phil', motion: 'sprite', box: { x: PHIL.x - 50, y: 16, w: 100, h: 122 }, draw: (ctx) => phil(ctx) },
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
            const sy = red ? 140 + ((i * 37) % 60) : 140 + ((i * 53) % 66);
            const tx = PHIL.x - 20 + Math.sin(i) * 40;
            const ty = PHIL.y - 34 + Math.cos(i * 1.7) * 30;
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
              ctx.moveTo(PHIL.x + Math.cos(a) * 40, PHIL.y - 40 + Math.sin(a) * 40);
              ctx.lineTo(PHIL.x + Math.cos(a) * (50 + 12 * f), PHIL.y - 40 + Math.sin(a) * (50 + 12 * f));
              ctx.stroke();
            }
          }
        },
      };
    },
  }),
);
