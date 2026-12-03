// Batch 11's show-piece living peels, plugged into the pizza peels' living pie (LEGEND_PEEL in src/art/peelPizza.ts):
// - The Séance: the séance ring of letters turning faintly behind the pie in the spirits' green, candle flames
//   guttering round its back, a wisp rising now and then; its smack sends the planchette gliding across the pie and a
//   spirit curling up off it, the candles flaring.
// - The Saffron Crown's peel (a Legendary topping's: PEEL_PIE): a Margherita crowned with saffron (its threads laid on
//   the pie, in the still too), its gold light round the pie, threads drifting up and turning; its smack throws up a
//   burst of threads, crocus petals and gold.
// Cosmetic only (crand); calmer with reduced motion.

import { LEGEND_PEEL } from '../../art/peelPizza';
import { drawCandleFlame, drawCrocus, drawPlanchette, drawSaffronThread, drawSeanceRing, drawSpiritWisp } from '../../art/perkPropsLegend11';
import { makeCanvas, type Ctx } from '../../art/util';
import { PIZZA_SIZE } from '../../art/pizzaArt';
import { crand } from '../../systems/cosmeticRandom';
import { save } from '../../systems/save';
import { paintSaffronCrown } from './toppings-legends11';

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

/** A pale sprite tinted (cached per colour). */
function tinted(k: string, d: () => HTMLCanvasElement, col: string): HTMLCanvasElement {
  return (cache[`${k}:${col}`] ??= (() => {
    const src = art(k, d);
    const [c, x] = makeCanvas(src.width, src.height);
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

/** Draw a sprite centred on (x, y), `w` wide, turned `rot`, at `a` (origin ox, oy; squashed by sx, sy). */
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

// ════════════════════════════ The Séance ════════════════════════════

LEGEND_PEEL.seance = {
  back(ctx, l) {
    const m = l.mini;
    const hit = Math.max(0, 1 - l.sm / 0.8);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, m.cx, m.cy, m.pr * 1.6, '138,255,200', 0.16 + 0.3 * hit);
    // the ring of letters, turning faintly behind the pie (flattened onto the board)
    sprite(ctx, tinted('ring', drawSeanceRing, '#8affc8'), m.cx, m.cy + m.pr * 0.05, m.pr * 2.5, calm() ? 0 : l.t * 0.15, 0.5 + 0.4 * hit, 0.5, 0.5, 0.92);
    ctx.globalCompositeOperation = 'source-over';
    // the candles round its back, guttering (low as it's smacked, then flaring back)
    for (let i = 0; i < 4; i++) {
      const a = Math.PI + 0.4 + (i / 3) * (Math.PI - 0.8);
      const flick = calm() ? 1 : 0.85 + 0.15 * Math.sin(l.t * (9 + i * 1.7) + i);
      const gut = l.sm < 0.5 ? 0.45 + 1.1 * (l.sm / 0.5) : 1;
      ctx.globalCompositeOperation = 'lighter';
      sprite(ctx, art('flame', drawCandleFlame), m.cx + Math.cos(a) * m.pr * 1.08, m.cy + Math.sin(a) * m.pr * 1.0, m.pr * 0.2 * flick, 0, 1, 0.5, 0.85, gut);
      ctx.globalCompositeOperation = 'source-over';
    }
  },
  front(ctx, l) {
    const m = l.mini;
    // a smack sends the planchette gliding across the pie, and a spirit curls up off it
    if (l.sm < 1.1) {
      const u = Math.min(1, l.sm / 0.9);
      const e = u * u * (3 - 2 * u);
      const x = m.cx - m.pr * 0.6 + m.pr * 1.2 * e;
      const y = m.cy - m.pr * 0.15 - Math.sin(Math.PI * e) * m.pr * 0.2;
      sprite(ctx, art('planchette', drawPlanchette), x, y, m.pr * 0.6, -0.2 + 0.4 * e, Math.min(1, (1.1 - l.sm) * 4));
      ctx.globalCompositeOperation = 'lighter';
      sprite(ctx, tinted('wisp', drawSpiritWisp, '#8affc8'), m.cx, m.cy - m.pr * (0.5 + 0.9 * u), m.pr * 0.5, Math.sin(l.sm * 6) * 0.2, Math.sin(Math.PI * u) * 0.9);
      ctx.globalCompositeOperation = 'source-over';
    }
  },
  tick(l, dt) {
    const m = l.mini;
    if (!calm() && crand() < dt * 1.2) {
      const a = Math.PI + crand() * Math.PI;
      l.emit('wisp', m.cx + Math.cos(a) * m.pr * 0.9, m.cy + Math.sin(a) * m.pr * 0.8, (crand() - 0.5) * 8, -18 - crand() * 14, 10, 16, 1.6, { grav: -6, drag: 0.6, a: 0.5 });
    }
  },
  smack(l) {
    const m = l.mini;
    const n = calm() ? 4 : 12;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (crand() - 0.5) * 2.4;
      const v = 80 + crand() * 140;
      l.emit(i % 2 ? 'sparkG' : 'wisp', m.cx + (crand() - 0.5) * m.pr, m.cy - m.pr * 0.3, Math.cos(a) * v, Math.sin(a) * v, 8, 3, 0.7 + crand() * 0.3, { grav: -40, drag: 1.2 });
    }
  },
};

// ════════════════════════════ The Saffron Crown ════════════════════════════

/** The crown's threads over the pie (art space), painted once. */
let crownTop: HTMLCanvasElement | null = null;
const crownArt = () => {
  if (!crownTop) {
    const [c, ctx] = makeCanvas(PIZZA_SIZE, PIZZA_SIZE);
    paintSaffronCrown(ctx);
    crownTop = c;
  }
  return crownTop;
};

LEGEND_PEEL.saffroncrown = {
  pie(ctx, pl) {
    ctx.drawImage(crownArt(), pl.x, pl.y, pl.w, pl.h);
  },
  back(ctx, l) {
    const m = l.mini;
    const hit = Math.max(0, 1 - l.sm / 0.7);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, m.cx, m.cy, m.pr * 1.65, '255,176,32', 0.2 + 0.3 * hit + 0.05 * Math.sin(l.t * 1.4));
    ctx.globalCompositeOperation = 'source-over';
    // threads drifting up off its back, turning
    for (let i = 0; i < 5; i++) {
      const u = ((calm() ? 0.4 : l.t * 0.18) + i / 5) % 1;
      const x = m.cx + Math.sin(i * 2.1) * m.pr * 0.95;
      const y = m.cy - m.pr * (0.4 + u * 1.1);
      sprite(ctx, art('thread', drawSaffronThread), x, y, m.pr * 0.1, calm() ? 0.3 : l.t * (1 + i * 0.3) + i, Math.sin(Math.PI * u));
    }
  },
  tick(l, dt) {
    const m = l.mini;
    if (!calm() && crand() < dt * 2) {
      const a = Math.PI + crand() * Math.PI;
      l.emit('glint', m.cx + Math.cos(a) * m.pr * 1.02, m.cy + Math.sin(a) * m.pr * 0.9, (crand() - 0.5) * 10, -18 - crand() * 18, 6, 2, 0.8, { grav: -8, drag: 0.8 });
    }
  },
  front(ctx, l) {
    const m = l.mini;
    // a smack: a crocus tossed up off the pie, turning
    if (l.sm < 0.9) {
      const u = l.sm / 0.9;
      sprite(ctx, art('crocus', drawCrocus), m.cx + m.pr * 0.2 * u, m.cy - m.pr * (0.2 + 0.9 * Math.sin(Math.PI * u * 0.9)), m.pr * 0.45, u * 4, 1 - u * u);
    }
  },
  smack(l) {
    const m = l.mini;
    const n = calm() ? 6 : 16;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (crand() - 0.5) * 2.2;
      const v = 130 + crand() * 170;
      l.emit(i % 3 ? 'glint' : 'confetti', m.cx + (crand() - 0.5) * m.pr, m.cy - m.pr * 0.5, Math.cos(a) * v, Math.sin(a) * v, 7, 3, 0.6 + crand() * 0.3, { grav: 380, drag: 0.8, spin: (crand() - 0.5) * 10 });
    }
  },
};
