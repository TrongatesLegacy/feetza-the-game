// Selling run 2's show-piece living peel, plugged into the pizza peels' living pie (LEGEND_PEEL in src/art/peelPizza.ts):
// - The Appraiser's peel (a Legendary topping's: PEEL_PIE): a Margherita with its seal pressed into the crust and the
//   assay ring round its face (in the still too); behind the pie its warm gold light with a jade edge and the
//   graduated ring of a loupe's scale turning slowly, the loupe's glint running round the rim now and then; its smack
//   swings the loupe in over the pie, the glass catching the light, and throws up a shower of gold glints and a coin.
// Cosmetic only (crand); calmer with reduced motion.

import { LEGEND_PEEL } from '../../art/peelPizza';
import { makeCanvas, type Ctx } from '../../art/util';
import { PIZZA_SIZE } from '../../art/pizzaArt';
import { crand } from '../../systems/cosmeticRandom';
import { save } from '../../systems/save';
import { APPRAISER, SEAL, drawAppraiserCoin, drawAssayRing, drawGlint, paintAppraiserSeal } from './toppings-appraiser';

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

/** A sprite drawn centred at x, y, `size` wide, turned `rot`, at alpha `a`. */
function sprite(ctx: Ctx, img: HTMLCanvasElement, x: number, y: number, size: number, rot: number, a: number): void {
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, a);
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.drawImage(img, -size / 2, -size / 2, size, size * (img.height / img.width));
  ctx.restore();
}

/** The loupe for the peel's smack (a brass rim round a domed glass; 96 px). */
function drawLoupe(): HTMLCanvasElement {
  const [c, x] = makeCanvas(96, 96);
  const rim = x.createLinearGradient(8, 8, 88, 88);
  rim.addColorStop(0, APPRAISER.goldLit);
  rim.addColorStop(0.4, APPRAISER.gold);
  rim.addColorStop(1, APPRAISER.goldDeep);
  x.fillStyle = rim;
  x.beginPath();
  x.arc(48, 48, 40, 0, Math.PI * 2);
  x.fill();
  const g = x.createRadialGradient(40, 38, 3, 48, 48, 33);
  g.addColorStop(0, 'rgba(235,255,248,0.35)');
  g.addColorStop(0.75, 'rgba(110,200,170,0.3)');
  g.addColorStop(1, 'rgba(14,50,40,0.8)');
  x.fillStyle = g;
  x.beginPath();
  x.arc(48, 48, 33, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = 'rgba(255,255,255,0.8)';
  x.beginPath();
  x.ellipse(36, 34, 7, 4.5, -0.6, 0, Math.PI * 2);
  x.fill();
  x.strokeStyle = 'rgba(40,24,6,0.8)';
  x.lineWidth = 1.5;
  x.beginPath();
  x.arc(48, 48, 33.5, 0, Math.PI * 2);
  x.stroke();
  return c;
}

/** The seal and ring over the pie (art space), painted once. */
let sealTop: HTMLCanvasElement | null = null;
const sealArt = () => {
  if (!sealTop) {
    const [c, ctx] = makeCanvas(PIZZA_SIZE, PIZZA_SIZE);
    paintAppraiserSeal(ctx);
    sealTop = c;
  }
  return sealTop;
};

LEGEND_PEEL.appraiser = {
  pie(ctx, pl) {
    // (the seal twice as big as on the table's pie, on a shadow, so it reads on a peel's thumbnail)
    const sx = pl.x + (SEAL.x / PIZZA_SIZE) * pl.w;
    const sy = pl.y + (SEAL.y / PIZZA_SIZE) * pl.h;
    const k = 2.1;
    const sr = (SEAL.r / PIZZA_SIZE) * pl.w * k;
    // (a dark shadow under it, so the gold reads against the cheese)
    ctx.fillStyle = 'rgba(40,16,4,0.45)';
    ctx.beginPath();
    ctx.ellipse(sx + sr * 0.12, sy + sr * 0.18, sr * 1.08, sr * 1.04, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(k, k);
    ctx.drawImage(sealArt(), pl.x - sx, pl.y - sy, pl.w, pl.h);
    ctx.restore();
  },
  back(ctx, l) {
    const m = l.mini;
    const hit = Math.max(0, 1 - l.sm / 0.8);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, m.cx, m.cy, m.pr * 1.65, '242,194,90', 0.2 + 0.3 * hit + 0.05 * Math.sin(l.t * 1.2));
    glow(ctx, m.cx, m.cy + m.pr * 0.1, m.pr * 1.3, '106,224,184', 0.08 + 0.1 * hit);
    // the loupe's scale turning behind the pie
    const ring = art('ring', drawAssayRing);
    ctx.save();
    ctx.globalAlpha = 0.28 + 0.3 * hit;
    ctx.translate(m.cx, m.cy);
    ctx.rotate(calm() ? 0 : l.t * 0.15 + hit * 0.6);
    ctx.scale(1, 0.92);
    const rs = m.pr * 2.5;
    ctx.drawImage(ring, -rs / 2, -rs / 2, rs, rs);
    ctx.restore();
    // the glint's sweep round the rim, every few seconds
    const u = (l.t / 4) % 1;
    if (!calm() && u < 0.25) {
      const k = u / 0.25;
      const a = Math.PI * (1.15 + 0.7 * k);
      sprite(ctx, art('glint', drawGlint), m.cx + Math.cos(a) * m.pr * 1.08, m.cy + Math.sin(a) * m.pr * 1.0, m.pr * (0.25 + 0.2 * Math.sin(Math.PI * k)), k, Math.sin(Math.PI * k));
    }
    ctx.globalCompositeOperation = 'source-over';
  },
  tick(l, dt) {
    const m = l.mini;
    if (!calm() && crand() < dt * 1.6) {
      const a = Math.PI + crand() * Math.PI;
      l.emit('glint', m.cx + Math.cos(a) * m.pr * 1.02, m.cy + Math.sin(a) * m.pr * 0.9, (crand() - 0.5) * 8, -14 - crand() * 14, 6, 2, 0.8, { grav: -6, drag: 0.8 });
    }
  },
  front(ctx, l) {
    const m = l.mini;
    // a smack: the loupe swings in over the pie, holds, the glass catching the light, and swings off
    if (l.sm < 1.1) {
      const u = l.sm / 1.1;
      const inn = Math.min(1, u / 0.25);
      const out = Math.max(0, (u - 0.7) / 0.3);
      const ease = 1 - (1 - inn) ** 3;
      const x = m.cx + m.pr * (1.6 * (1 - ease) + 1.4 * out * out) + m.pr * 0.1;
      const y = m.cy - m.pr * (0.25 + 0.5 * (1 - ease) + 0.8 * out * out);
      sprite(ctx, art('loupe', drawLoupe), x, y, m.pr * 1.15, (1 - ease) * 0.6 - out * 0.4, 1 - out);
      if (u > 0.25 && u < 0.5) {
        ctx.globalCompositeOperation = 'lighter';
        const k = (u - 0.25) / 0.25;
        sprite(ctx, art('glint', drawGlint), x - m.pr * 0.25 + m.pr * 0.4 * k, y - m.pr * 0.2 + m.pr * 0.3 * k, m.pr * 0.55, k, Math.sin(Math.PI * k));
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    // and a coin tossed up off the pie, turning
    if (l.sm < 0.9) {
      const u = l.sm / 0.9;
      sprite(ctx, art('coin', drawAppraiserCoin), m.cx - m.pr * 0.3 * u, m.cy - m.pr * (0.2 + 0.9 * Math.sin(Math.PI * u * 0.9)), m.pr * 0.32, u * 6, 1 - u * u);
    }
  },
  smack(l) {
    const m = l.mini;
    const n = calm() ? 6 : 16;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (crand() - 0.5) * 2.2;
      const v = 120 + crand() * 170;
      l.emit(i % 3 ? 'glint' : 'confetti', m.cx + (crand() - 0.5) * m.pr, m.cy - m.pr * 0.5, Math.cos(a) * v, Math.sin(a) * v, 7, 3, 0.6 + crand() * 0.3, { grav: 380, drag: 0.8, spin: (crand() - 0.5) * 10 });
    }
  },
};
