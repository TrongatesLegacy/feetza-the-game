// Act 10's Legendaries' show-piece living peels (docs/pizza-plan.md, section 22), plugged into the pizza peels' living
// pie (LEGEND_PEEL in src/art/peelPizza.ts):
// - The Proprietor's Deed: his gold light round the pie, gold coins rising off it and turning, the deed at its back
//   with his seal; its smack stamps the seal on the deed and a fountain of coins bursts off the board.
// - Oven Between Worlds: the vortex turning behind the pie in violet and magenta, sparks winding into it, the oven's
//   arch at its back; its smack flares the vortex wide and sparks of every world spiral out of it.
// - The Very First Slice: the dawn's warm light round the pie, a fan of its rays behind it, embers rising; its smack
//   lifts the very first slice out of the pie in a flash of sunrise, embers flying.
// Cosmetic only (crand); calmer with reduced motion.

import { LEGEND_PEEL } from '../../art/peelPizza';
import { drawDawnRays, drawDeedCoin, drawDeedScroll, drawFirstSlice, drawOvenArch, drawOvenSwirl, drawWaxSeal } from '../../art/perkPropsLegend10';
import { type Ctx } from '../../art/util';
import { crand } from '../../systems/cosmeticRandom';
import { save } from '../../systems/save';

const TAU = Math.PI * 2;
const calm = () => !!save.settings.reducedMotion;

function glow(ctx: Ctx, x: number, y: number, r: number, rgb: string, a: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(0.55, `rgba(${rgb},${a * 0.45})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

const cache: Record<string, HTMLCanvasElement> = {};
const art = (k: string, d: () => HTMLCanvasElement) => (cache[k] ??= d());

/** A pale sprite tinted (cached per colour): the vortex, the dawn's rays. */
function tinted(k: string, d: () => HTMLCanvasElement, col: string): HTMLCanvasElement {
  return (cache[`${k}:${col}`] ??= (() => {
    const src = art(k, d);
    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    const x = c.getContext('2d')!;
    x.drawImage(src, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = col;
    x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'destination-over';
    x.globalAlpha = 0.6;
    x.drawImage(src, 0, 0);
    return c;
  })());
}

/** Draw a sprite centred on (x, y), `w` wide, turned `rot`, at `a` (origin ox, oy; squashed down by sy). */
function sprite(ctx: Ctx, img: HTMLCanvasElement, x: number, y: number, w: number, rot = 0, a = 1, ox = 0.5, oy = 0.5, sy = 1, sx = 1): void {
  const h = (w * img.height) / img.width;
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(sx, sy);
  ctx.drawImage(img, -w * ox, -h * oy, w, h);
  ctx.restore();
}

// ════════════════════════════ The Proprietor's Deed ════════════════════════════

LEGEND_PEEL.proprietorsdeed = {
  back(ctx, l) {
    const m = l.mini;
    const hit = Math.max(0, 1 - l.sm / 0.7);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, m.cx, m.cy, m.pr * 1.6, '255,210,63', 0.18 + 0.3 * hit);
    ctx.globalCompositeOperation = 'source-over';
    // gold coins rising off its back, turning as they go
    for (let i = 0; i < 5; i++) {
      const u = ((calm() ? 0.4 : l.t * 0.22) + i / 5) % 1;
      const x = m.cx + Math.sin(i * 2.3) * m.pr * 0.9;
      const y = m.cy - m.pr * (0.4 + u * 1.1);
      const turn = calm() ? 1 : Math.max(0.1, Math.abs(Math.cos(l.t * 3 + i)));
      sprite(ctx, art('coin', drawDeedCoin), x, y, m.pr * 0.32, 0, Math.sin(Math.PI * u), 0.5, 0.5, 1, turn);
    }
  },
  front(ctx, l) {
    const m = l.mini;
    // the deed at its back; a smack stamps his seal on it
    const p = l.sm < 0.6 ? Math.sin((l.sm / 0.6) * Math.PI) : 0;
    sprite(ctx, art('deed', drawDeedScroll), m.cx, m.cy - m.pr * (1.0 + 0.1 * p), m.pr * 1.1, -0.06, 1);
    const sealDrop = l.sm < 0.25 ? 1 - l.sm / 0.25 : 0;
    sprite(ctx, art('seal', drawWaxSeal), m.cx + m.pr * 0.3, m.cy - m.pr * 0.85 - m.pr * 0.5 * sealDrop, m.pr * (0.32 + 0.2 * sealDrop), 0, 1);
  },
  tick(l, dt) {
    const m = l.mini;
    if (!calm() && crand() < dt * 2.5) {
      const a = Math.PI + crand() * Math.PI;
      l.emit('glint', m.cx + Math.cos(a) * m.pr * 1.05, m.cy + Math.sin(a) * m.pr * 0.9, (crand() - 0.5) * 10, -20 - crand() * 20, 6, 2, 0.8, { grav: -8, drag: 0.8 });
    }
  },
  smack(l) {
    const m = l.mini;
    const n = calm() ? 6 : 16;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (crand() - 0.5) * 2.2;
      const v = 140 + crand() * 180;
      l.emit(i % 3 ? 'glint' : 'confetti', m.cx + (crand() - 0.5) * m.pr, m.cy - m.pr * 0.6, Math.cos(a) * v, Math.sin(a) * v, 7, 3, 0.6 + crand() * 0.3, { grav: 380, drag: 0.8, spin: (crand() - 0.5) * 10 });
    }
  },
};

// ════════════════════════════ Oven Between Worlds ════════════════════════════

LEGEND_PEEL.ovenbetweenworlds = {
  back(ctx, l) {
    const m = l.mini;
    const hit = Math.max(0, 1 - l.sm / 0.8);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, m.cx, m.cy, m.pr * 1.6, '154,106,255', 0.18 + 0.3 * hit);
    glow(ctx, m.cx, m.cy + m.pr * 0.3, m.pr * 1.1, '255,122,42', 0.12);
    // the vortex turning behind the pie (flared wide on a smack)
    const wide = 1 + 0.5 * Math.sin(Math.PI * Math.min(1, l.sm / 0.8)) * (l.sm < 0.8 ? 1 : 0);
    const spin = calm() ? 0 : l.t;
    sprite(ctx, tinted('swirl', drawOvenSwirl, '#9a6aff'), m.cx, m.cy - m.pr * 0.85, m.pr * 1.4 * wide, -spin * 0.9, 0.9, 0.5, 0.5, 0.8);
    sprite(ctx, tinted('swirl', drawOvenSwirl, '#ff4ad8'), m.cx, m.cy - m.pr * 0.85, m.pr * 1.05 * wide, spin * 0.6 + 1, 0.6, 0.5, 0.5, 0.8);
    ctx.globalCompositeOperation = 'source-over';
  },
  front(ctx, l) {
    const m = l.mini;
    // the oven's arch at the pie's back, framing the vortex's eye
    const p = l.sm < 0.5 ? Math.sin((l.sm / 0.5) * Math.PI) : 0;
    sprite(ctx, art('arch', drawOvenArch), m.cx, m.cy - m.pr * (0.95 + 0.06 * p), m.pr * (1.15 + 0.08 * p), 0, 1);
  },
  tick(l, dt) {
    const m = l.mini;
    if (!calm() && crand() < dt * 4) {
      const a = crand() * TAU;
      const r = m.pr * 1.3;
      const x = m.cx + Math.cos(a) * r;
      const y = m.cy - m.pr * 0.85 + Math.sin(a) * r * 0.6;
      l.emit('sparkV', x, y, (m.cx - x) * 0.9, (m.cy - m.pr * 0.85 - y) * 0.9, 6, 1, 0.9, { drag: 0.2 });
    }
  },
  smack(l) {
    const m = l.mini;
    const n = calm() ? 6 : 18;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const v = 120 + crand() * 160;
      l.emit((['sparkV', 'sparkB', 'ember', 'glint'] as const)[i % 4], m.cx, m.cy - m.pr * 0.85, Math.cos(a + 0.8) * v, Math.sin(a + 0.8) * v * 0.7, 7, 2, 0.5 + crand() * 0.3, { drag: 1.3, grav: 30 });
    }
  },
};

// ════════════════════════════ The Very First Slice ════════════════════════════

LEGEND_PEEL.veryfirstslice = {
  back(ctx, l) {
    const m = l.mini;
    const hit = Math.max(0, 1 - l.sm / 0.8);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, m.cx, m.cy, m.pr * 1.6, '255,176,74', 0.2 + 0.3 * hit);
    glow(ctx, m.cx, m.cy - m.pr * 0.8, m.pr * 1.3, '255,122,74', 0.18 + 0.3 * hit);
    // the dawn's rays fanning up behind it, turning a little
    const sway = calm() ? 0 : Math.sin(l.t * 0.4) * 0.06;
    sprite(ctx, tinted('rays', drawDawnRays, '#ffd27a'), m.cx, m.cy - m.pr * 0.2, m.pr * 2.6, sway, 0.55 + 0.35 * hit, 0.5, 1, 0.75);
    ctx.globalCompositeOperation = 'source-over';
  },
  front(ctx, l) {
    const m = l.mini;
    // a smack lifts the very first slice up out of the pie in a flash of sunrise
    if (l.sm >= 0.9) return;
    const u = l.sm / 0.9;
    const p = Math.sin(Math.PI * u);
    sprite(ctx, art('slice', drawFirstSlice), m.cx, m.cy - m.pr * (0.5 + 0.7 * u), m.pr * (0.7 + 0.3 * p), Math.sin(u * 3) * 0.15, p);
  },
  tick(l, dt) {
    const m = l.mini;
    if (!calm() && crand() < dt * 3.5) {
      const a = Math.PI + crand() * Math.PI;
      l.emit('ember', m.cx + Math.cos(a) * m.pr * 1.05, m.cy + Math.sin(a) * m.pr * 0.9, (crand() - 0.5) * 16, -26 - crand() * 26, 5, 2, 0.8, { grav: -10, drag: 0.8 });
    }
  },
  smack(l) {
    const m = l.mini;
    const n = calm() ? 6 : 16;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (crand() - 0.5) * 2.6;
      const v = 120 + crand() * 170;
      l.emit(i % 2 ? 'ember' : 'glint', m.cx + (crand() - 0.5) * m.pr * 0.6, m.cy - m.pr * 0.5, Math.cos(a) * v, Math.sin(a) * v, 7, 2, 0.55 + crand() * 0.3, { grav: 60, drag: 1.2 });
    }
  },
};
