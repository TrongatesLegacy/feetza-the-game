// Act 8's Legendaries' show-piece living peels (docs/pizza-plan.md, section 20), plugged into the pizza peels' living
// pie (LEGEND_PEEL in src/art/peelPizza.ts):
// - Bifröst Rainbow: the Bifröst arching behind the pie, its colours breathing, prism glints drifting up; its smack
//   sends a bead of rainbow light running over the arch and a ripple of the seven colours out across the board.
// - Hammer Feast: a cold storm light round the pie, twelve runes ringing it that light one after another, arcs of
//   lightning flicking off its rim, Mjölnir at its back; its smack brings the hammer down and a bolt cracks across the
//   board, sparks flying.
// - Valhalla Feast: golden mead light round the pie, two shafts of the hall's light behind it and runes drifting up;
//   its smack tips the mead horn over the board, gold and runes bursting up.
// Cosmetic only (crand); calmer with reduced motion.

import { LEGEND_PEEL } from '../../art/peelPizza';
import { boltPoints, drawBifrost, drawHallShaft, drawMeadHorn, drawMjolnir, drawPrismSpark, drawRuneGlow, RUNES, STORM } from '../../art/perkPropsLegend8';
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

/** A jagged bolt, three strokes thick, from a to b. */
function zap(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, k: number, a: number): void {
  const pts = boltPoints(crand, x0, y0, x1, y1, 6, 10 * k);
  for (const [w, col, al] of [[6, '76,201,240', 0.4], [2.6, '191,232,255', 0.9], [1, '255,255,255', 1]] as const) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = `rgba(${col},${al * a})`;
    ctx.lineWidth = w * k;
    ctx.stroke();
  }
}

// ════════════════════════════ Bifröst Rainbow ════════════════════════════

LEGEND_PEEL.bifrostrainbow = {
  back(ctx, l) {
    const m = l.mini;
    const hit = Math.max(0, 1 - l.sm / 0.6);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, m.cx, m.cy, m.pr * 1.6, '154,224,255', 0.18 + 0.2 * hit);
    glow(ctx, m.cx, m.cy, m.pr * 1.15, '255,138,216', 0.1 + 0.14 * hit);
    // the Bifröst arching behind the pie
    const br = calm() ? 0 : 0.08 * Math.sin(l.t * 1.3);
    sprite(ctx, art('bifrost', drawBifrost), m.cx, m.cy + m.pr * 0.25, m.pr * 2.9, 0, 0.7 + br + 0.3 * hit, 0.5, 0.92);
    // a smack's bead of light running over the arch
    if (l.sm < 0.6) {
      const u = l.sm / 0.6;
      const a = Math.PI + u * Math.PI;
      const rr = m.pr * 2.9 * 0.47;
      sprite(ctx, art('prism', drawPrismSpark), m.cx + Math.cos(a) * rr, m.cy + m.pr * 0.25 + Math.sin(a) * rr * 0.95, m.pr * 0.45, u * 4, 1 - u * 0.4);
    }
    ctx.globalCompositeOperation = 'source-over';
  },
  tick(l, dt) {
    const m = l.mini;
    if (!calm() && crand() < dt * 5) {
      const a = Math.PI + crand() * Math.PI;
      l.emit(crand() < 0.5 ? 'glint' : 'sparkV', m.cx + Math.cos(a) * m.pr * 1.1, m.cy + Math.sin(a) * m.pr * 0.9, (crand() - 0.5) * 16, -26 - crand() * 26, 6, 2, 0.6, { grav: -16, drag: 1 });
    }
  },
  smack(l) {
    const m = l.mini;
    const n = calm() ? 6 : 16;
    for (let i = 0; i < n; i++) {
      const a = crand() * TAU;
      const v = 120 + crand() * 180;
      l.emit(['glint', 'sparkB', 'sparkV', 'sparkG', 'confetti'][i % 5] as 'glint', m.cx + Math.cos(a) * m.pr * 0.8, m.cy + Math.sin(a) * m.pr * 0.7, Math.cos(a) * v, Math.sin(a) * v * 0.7 - 30, 7, 3, 0.55 + crand() * 0.3, { grav: 60, drag: 1.3 });
    }
  },
};

// ════════════════════════════ Hammer Feast ════════════════════════════

LEGEND_PEEL.hammerfeast = {
  back(ctx, l) {
    const m = l.mini;
    const hit = Math.max(0, 1 - l.sm / 0.5);
    const fk = calm() ? 0 : 0.06 * Math.sin(l.t * 19) * Math.sin(l.t * 6.1);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, m.cx, m.cy, m.pr * 1.6, '106,200,255', 0.22 + fk + 0.3 * hit);
    glow(ctx, m.cx, m.cy, m.pr * 1.1, '42,90,184', 0.16 + fk);
    // twelve runes ringing it, lighting one after another (a slow cycle: the count to the lightning)
    const lit = calm() ? 12 : ((l.t * 2) % 14);
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI / 2 + (i / 12) * TAU;
      const on = Math.max(0, Math.min(1, lit - i)) * (lit > 12.5 ? 1 - (lit - 12.5) / 1.5 : 1);
      sprite(ctx, art(`rune${i % RUNES.length}`, () => drawRuneGlow(i % RUNES.length, STORM.blue)), m.cx + Math.cos(a) * m.pr * 1.18, m.cy + Math.sin(a) * m.pr * 1.05, m.pr * 0.3, 0, 0.2 + 0.75 * Math.max(on, hit));
    }
    // a flick of lightning off the rim now and then
    if (!calm() && (l.t * 3) % 1 < 0.12) {
      const a = Math.PI + ((Math.floor(l.t * 3) * 0.37) % 1) * Math.PI;
      zap(ctx, m.cx + Math.cos(a) * m.pr * 1.02, m.cy + Math.sin(a) * m.pr, m.cx + Math.cos(a + 0.5) * m.pr * 1.08, m.cy + Math.sin(a + 0.5) * m.pr * 1.05, 0.5, 0.8);
    }
    ctx.globalCompositeOperation = 'source-over';
  },
  front(ctx, l) {
    const m = l.mini;
    // Mjölnir at its back; a smack brings it down and a bolt cracks across the board
    const p = l.sm < 0.35 ? Math.sin((l.sm / 0.35) * Math.PI) : 0;
    sprite(ctx, art('mjolnir', drawMjolnir), m.cx + m.pr * 0.05, m.cy - m.pr * (1.0 - 0.25 * p), m.pr * (0.62 + 0.12 * p), -0.12 + 0.5 * p, 1);
    if (l.sm < 0.25) {
      ctx.globalCompositeOperation = 'lighter';
      const u = l.sm / 0.25;
      zap(ctx, m.cx, m.cy - m.pr * 1.4, m.cx + (crand() - 0.5) * m.pr * 0.6, m.cy + m.pr * 0.6, 1, 1 - u);
      glow(ctx, m.cx, m.cy, m.pr * 2.2, '191,232,255', 0.35 * (1 - u));
      ctx.globalCompositeOperation = 'source-over';
    }
  },
  tick(l, dt) {
    const m = l.mini;
    if (!calm() && crand() < dt * 4) {
      const a = Math.PI + crand() * Math.PI;
      l.emit('sparkB', m.cx + Math.cos(a) * m.pr * 1.1, m.cy + Math.sin(a) * m.pr, (crand() - 0.5) * 30, -30 - crand() * 30, 5, 2, 0.4, { grav: -10, drag: 1 });
    }
  },
  smack(l) {
    const m = l.mini;
    const n = calm() ? 6 : 16;
    for (let i = 0; i < n; i++) {
      const a = crand() * TAU;
      const v = 160 + crand() * 220;
      l.emit(i % 3 === 0 ? 'glint' : 'sparkB', m.cx + Math.cos(a) * m.pr * 0.6, m.cy + Math.sin(a) * m.pr * 0.6, Math.cos(a) * v, Math.sin(a) * v * 0.7, 7, 2, 0.4 + crand() * 0.25, { grav: 120, drag: 1.5 });
    }
  },
};

// ════════════════════════════ Valhalla Feast ════════════════════════════

LEGEND_PEEL.valhallafeast = {
  back(ctx, l) {
    const m = l.mini;
    const hit = Math.max(0, 1 - l.sm / 0.7);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, m.cx, m.cy, m.pr * 1.7, '255,194,58', 0.24 + 0.25 * hit);
    glow(ctx, m.cx, m.cy, m.pr * 1.1, '232,160,32', 0.14 + 0.15 * hit);
    // two shafts of the hall's light behind the pie
    for (const s of [-1, 1]) {
      const sway = calm() ? 0 : Math.sin(l.t * 0.6 + s) * 0.04;
      sprite(ctx, art('shaft', drawHallShaft), m.cx + s * m.pr * 0.55, m.cy + m.pr * 0.2, m.pr * 0.55, s * 0.18 + sway, 0.45 + 0.3 * hit, 0.5, 1, 0.7);
    }
    ctx.globalCompositeOperation = 'source-over';
  },
  front(ctx, l) {
    const m = l.mini;
    // the mead horn at its back; a smack tips it over the board
    const p = l.sm < 0.6 ? Math.sin((l.sm / 0.6) * Math.PI) : 0;
    sprite(ctx, art('horn', drawMeadHorn), m.cx + m.pr * 0.55, m.cy - m.pr * 0.95, m.pr * 0.7, 0.2 - 0.9 * p, 1);
    if (p > 0.2) {
      ctx.fillStyle = `rgba(232,160,32,${0.8 * p})`;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(m.cx + m.pr * (0.25 - k * 0.12), m.cy - m.pr * (0.7 - k * 0.25 * p), m.pr * 0.05, 0, TAU);
        ctx.fill();
      }
    }
  },
  tick(l, dt) {
    const m = l.mini;
    if (!calm() && crand() < dt * 3) {
      const a = Math.PI + crand() * Math.PI;
      l.emit('glint', m.cx + Math.cos(a) * m.pr * 1.05, m.cy + Math.sin(a) * m.pr * 0.9, (crand() - 0.5) * 10, -22 - crand() * 18, 7, 3, 1, { grav: -6, drag: 0.6 });
    }
  },
  smack(l) {
    const m = l.mini;
    const n = calm() ? 6 : 14;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (crand() - 0.5) * 2.2;
      const v = 120 + crand() * 160;
      l.emit(i % 2 ? 'honey' : 'glint', m.cx + Math.cos(a) * m.pr * 0.5, m.cy + Math.sin(a) * m.pr * 0.5, Math.cos(a) * v, Math.sin(a) * v, 7, 4, 0.6 + crand() * 0.3, { grav: 240, drag: 1 });
    }
  },
};
