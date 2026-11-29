// Act 7's Legendaries' show-piece living peels (docs/pizza-plan.md, section 19), plugged into the pizza peels' living
// pie (LEGEND_PEEL in src/art/peelPizza.ts):
// - Doom Gauntlet: crackling green energy round the pie, a ring of it turning with black krackle riding in it, the
//   gauntlet clenched at its back; its smack punches the gauntlet up and throws a shockwave ring out across the board.
// - Star-Spangled Crust: the shield's red, white and blue rings turning behind the pie, white stars running round its
//   rim; its smack flings the shield off the board and back, stars bursting.
// - Midnight Slice: night round the pie, the moon at its back, a searchlight beam sweeping across the board behind it
//   and rain streaking down; its smack sweeps the beam across and a flash of lightning lights the board.
// Cosmetic only (crand); calmer with reduced motion.

import { LEGEND_PEEL } from '../../art/peelPizza';
import { drawGauntlet, drawNightMoon, drawSearchBeam, drawShockRing, drawStarShield, drawStarSpark } from '../../art/perkPropsLegend7';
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

/** Draw a sprite centred on (x, y), `w` wide, turned `rot`, at `a` (origin ox, oy; squashed down by sy). */
function sprite(ctx: Ctx, img: HTMLCanvasElement, x: number, y: number, w: number, rot = 0, a = 1, ox = 0.5, oy = 0.5, sy = 1): void {
  const h = (w * img.height) / img.width;
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(1, sy);
  ctx.drawImage(img, -w * ox, -h * oy, w, h);
  ctx.restore();
}

// ════════════════════════════ Doom Gauntlet ════════════════════════════

LEGEND_PEEL.doomgauntlet = {
  back(ctx, l) {
    const m = l.mini;
    const hit = Math.max(0, 1 - l.sm / 0.6);
    const fl = calm() ? 0 : 0.08 * Math.sin(l.t * 17) * Math.sin(l.t * 5.3);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, m.cx, m.cy, m.pr * 1.6, '109,255,122', 0.26 + fl + 0.3 * hit);
    glow(ctx, m.cx, m.cy, m.pr * 1.15, '46,214,90', 0.14 + fl + 0.2 * hit);
    // the energy ring turning behind the pie
    sprite(ctx, art('shockring', drawShockRing), m.cx, m.cy + m.pr * 0.05, m.pr * 2.55, calm() ? 0 : l.t * 0.5, 0.75 + 0.25 * hit, 0.5, 0.5, 0.9);
    // the smack's shockwave rolling out across the board
    if (l.sm < 0.55) {
      const u = l.sm / 0.55;
      sprite(ctx, art('shockring', drawShockRing), m.cx, m.cy, m.pr * (2.6 + 4 * u), u * 0.6, 1 - u, 0.5, 0.5, 0.8);
    }
    ctx.globalCompositeOperation = 'source-over';
  },
  front(ctx, l) {
    const m = l.mini;
    // the gauntlet clenched at its back; a smack punches it up
    const p = l.sm < 0.4 ? Math.sin((l.sm / 0.4) * Math.PI) : 0;
    sprite(ctx, art('gauntlet', drawGauntlet), m.cx, m.cy - m.pr * (0.95 + 0.45 * p), m.pr * (0.62 + 0.25 * p), (crand() - 0.5) * 0.02, 1);
  },
  tick(l, dt) {
    const m = l.mini;
    // krackle popping off the ring
    if (!calm() && crand() < dt * 4) {
      const a = Math.PI + crand() * Math.PI;
      l.emit('sparkG', m.cx + Math.cos(a) * m.pr * 1.12, m.cy + Math.sin(a) * m.pr, (crand() - 0.5) * 20, -30 - crand() * 30, 5, 2, 0.5, { grav: -20, drag: 1 });
    }
  },
  smack(l) {
    const m = l.mini;
    const n = calm() ? 6 : 16;
    for (let i = 0; i < n; i++) {
      const a = crand() * TAU;
      const v = 140 + crand() * 200;
      l.emit(i % 3 === 0 ? 'glint' : 'sparkG', m.cx + Math.cos(a) * m.pr * 0.9, m.cy + Math.sin(a) * m.pr * 0.8, Math.cos(a) * v, Math.sin(a) * v * 0.7, 7, 3, 0.5 + crand() * 0.3, { grav: 40, drag: 1.4 });
    }
  },
};

// ════════════════════════════ Star-Spangled Crust ════════════════════════════

LEGEND_PEEL.starspangled = {
  back(ctx, l) {
    const m = l.mini;
    const hit = Math.max(0, 1 - l.sm / 0.6);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, m.cx, m.cy, m.pr * 1.55, '216,40,58', 0.18 + 0.25 * hit);
    glow(ctx, m.cx, m.cy, m.pr * 1.2, '106,138,255', 0.12 + 0.2 * hit);
    ctx.globalCompositeOperation = 'source-over';
    // the shield turning behind the pie (away on its throw for a moment after a smack)
    const away = l.sm < 0.8 ? Math.sin((l.sm / 0.8) * Math.PI) : 0;
    sprite(ctx, art('shield', drawStarShield), m.cx + away * m.pr * 1.8, m.cy - away * m.pr * 1.2, m.pr * (2.45 - 1.4 * away), calm() ? 0 : l.t * 0.35 + away * 12, 0.9);
  },
  front(ctx, l) {
    const m = l.mini;
    // white stars running round the rim
    const N = 7;
    const spin = calm() ? 0 : l.t * (0.7 + (l.sm < 0.6 ? 4 * (1 - l.sm / 0.6) : 0));
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < N; i++) {
      const a = spin + (i / N) * TAU;
      const front = Math.sin(a) > 0;
      if (!front) continue;
      sprite(ctx, art('star', drawStarSpark), m.cx + Math.cos(a) * m.pr * 1.12, m.cy + Math.sin(a) * m.pr * 1.0, m.pr * 0.3, a, 0.85);
    }
    ctx.globalCompositeOperation = 'source-over';
  },
  tick(l, dt) {
    const m = l.mini;
    if (!calm() && crand() < dt * 2) l.emit('glint', m.cx + (crand() - 0.5) * m.pr * 2, m.cy - m.pr * (0.6 + crand() * 0.6), 0, -10, 5, 2, 0.5, { grav: -10 });
  },
  smack(l) {
    const m = l.mini;
    const n = calm() ? 6 : 16;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 4 + (crand() - 0.5) * 1.6;
      const v = 160 + crand() * 200;
      l.emit(i % 2 ? 'glint' : 'sparkB', m.cx, m.cy - m.pr * 0.3, Math.cos(a) * v, Math.sin(a) * v, 7, 3, 0.6, { grav: 60, drag: 1 });
    }
  },
};

// ════════════════════════════ Midnight Slice ════════════════════════════

LEGEND_PEEL.midnightslice = {
  back(ctx, l) {
    const m = l.mini;
    const hit = Math.max(0, 1 - l.sm / 0.6);
    glow(ctx, m.cx, m.cy, m.pr * 1.7, '20,18,50', 0.5);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, m.cx, m.cy, m.pr * 1.3, '168,138,255', 0.16 + 0.2 * hit);
    // the searchlight sweeping behind the pie (a smack swings it across)
    const sw = calm() ? 0 : Math.sin(l.t * 0.7) * 0.5 + (l.sm < 0.6 ? Math.sin((l.sm / 0.6) * Math.PI) * 0.9 : 0);
    sprite(ctx, art('beam', drawSearchBeam), m.cx - m.pr * 0.4, m.cy + m.pr * 0.6, m.pr * 1.3, sw, 0.55, 0.5, 1);
    // the moon at its back
    sprite(ctx, art('moon', drawNightMoon), m.cx + m.pr * 0.7, m.cy - m.pr * 1.05, m.pr * 0.95, 0, 0.9);
    // a flash of lightning on a smack
    if (l.sm < 0.18) glow(ctx, m.cx, m.cy - m.pr * 0.5, m.pr * 2.6, '200,216,255', 0.5 * (1 - l.sm / 0.18));
    ctx.globalCompositeOperation = 'source-over';
  },
  tick(l, dt) {
    const m = l.mini;
    // rain streaking down round the pie
    if (crand() < dt * (calm() ? 3 : 14)) {
      const x = m.cx + (crand() - 0.5) * m.pr * 2.8;
      l.emit('wisp', x, m.cy - m.pr * 1.6, -12, 260, 2, 2, 0.45, { grav: 300, rot: 0.15, a: 0.5 });
    }
  },
  smack(l) {
    const m = l.mini;
    const n = calm() ? 5 : 12;
    for (let i = 0; i < n; i++) {
      const a = crand() * TAU;
      const v = 80 + crand() * 140;
      l.emit(i % 2 ? 'sparkV' : 'glint', m.cx + Math.cos(a) * m.pr * 0.8, m.cy + Math.sin(a) * m.pr * 0.7, Math.cos(a) * v, Math.sin(a) * v - 40, 6, 2, 0.6, { grav: 80, drag: 1 });
    }
  },
};
