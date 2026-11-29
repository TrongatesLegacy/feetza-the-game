// Act 9's Legendaries' show-piece living peels (docs/pizza-plan.md, section 21), plugged into the pizza peels' living
// pie (LEGEND_PEEL in src/art/peelPizza.ts):
// - Gorgon's Last Look: a green glare round the pie, snake shadows swirling round it, her gorgoneion at its back with
//   its eyes lit; its smack opens her eyes wide and a green glare flashes across the board, stone chips flying.
// - Ariadne's Thread: a warm gold light round the pie, a golden thread looped round it with a bead of light running
//   along it, her clew at its back; its smack pays the thread out across the board in a loop, gold motes bursting.
// - Triple Crown: Tartarus's ember light round the pie, smoke behind it and three pairs of eyes in it (fire, ice,
//   poison); its smack brings the three heads up out of the smoke for a bark, embers and sparks flying.
// Cosmetic only (crand); calmer with reduced motion.

import { LEGEND_PEEL } from '../../art/peelPizza';
import { drawGorgoneion, drawHoundHead, drawEmberEyes, drawSnakeShadow, drawSmokePuff, drawThreadClew, drawThreadSpark, HEADS } from '../../art/perkPropsLegend9';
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

// ════════════════════════════ Gorgon's Last Look ════════════════════════════

LEGEND_PEEL.gorgonlastlook = {
  back(ctx, l) {
    const m = l.mini;
    const hit = Math.max(0, 1 - l.sm / 0.6);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, m.cx, m.cy, m.pr * 1.6, '157,255,106', 0.16 + 0.3 * hit);
    ctx.globalCompositeOperation = 'source-over';
    // snake shadows swirling round the pie
    const sp = calm() ? 0 : 0.5 + 2 * hit;
    for (let i = 0; i < 4; i++) {
      const a = l.t * sp + (i / 4) * TAU;
      sprite(ctx, art('snake', drawSnakeShadow), m.cx + Math.cos(a) * m.pr * 1.15, m.cy + Math.sin(a) * m.pr * 1.0, m.pr * 0.75, a + Math.PI / 2, 0.45 + 0.25 * Math.max(0, Math.sin(a)));
    }
  },
  front(ctx, l) {
    const m = l.mini;
    // her gorgoneion at its back, eyes lit; a smack opens them wide and the glare flashes
    const p = l.sm < 0.5 ? Math.sin((l.sm / 0.5) * Math.PI) : 0;
    sprite(ctx, art('gorgon', drawGorgoneion), m.cx, m.cy - m.pr * (0.95 + 0.1 * p), m.pr * (0.8 + 0.18 * p), 0, 1);
    if (p > 0) {
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, m.cx, m.cy - m.pr * 1.0, m.pr * 2.4 * p, '200,255,170', 0.4 * p);
      ctx.globalCompositeOperation = 'source-over';
    }
  },
  tick(l, dt) {
    const m = l.mini;
    if (!calm() && crand() < dt * 2.5) {
      const a = Math.PI + crand() * Math.PI;
      l.emit('sparkG', m.cx + Math.cos(a) * m.pr * 1.05, m.cy + Math.sin(a) * m.pr * 0.9, (crand() - 0.5) * 10, -20 - crand() * 20, 5, 2, 0.8, { grav: -8, drag: 0.8 });
    }
  },
  smack(l) {
    const m = l.mini;
    const n = calm() ? 6 : 16;
    for (let i = 0; i < n; i++) {
      const a = crand() * TAU;
      const v = 110 + crand() * 170;
      l.emit(i % 3 ? 'crumb' : 'sparkG', m.cx + Math.cos(a) * m.pr * 0.7, m.cy + Math.sin(a) * m.pr * 0.6, Math.cos(a) * v, Math.sin(a) * v * 0.7 - 40, 7, 3, 0.55 + crand() * 0.3, { grav: 260, drag: 1 });
    }
  },
};

// ════════════════════════════ Ariadne's Thread ════════════════════════════

LEGEND_PEEL.ariadnethread = {
  back(ctx, l) {
    const m = l.mini;
    const hit = Math.max(0, 1 - l.sm / 0.8);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, m.cx, m.cy, m.pr * 1.6, '255,207,74', 0.18 + 0.25 * hit);
    // the thread looped round the pie (paid out wide across the board on a smack)
    const wide = 1.12 + 0.45 * Math.sin(Math.PI * Math.min(1, l.sm / 0.8)) * (l.sm < 0.8 ? 1 : 0);
    for (const [w, col, al] of [[5, '255,207,74', 0.22], [2, '255,211,90', 0.9], [0.8, '255,240,184', 0.9]] as const) {
      ctx.beginPath();
      for (let k = 0; k <= 60; k++) {
        const u = k / 60;
        const a = u * TAU * 1.12 + (calm() ? 0 : l.t * 0.3);
        const rr = m.pr * (wide + 0.05 * u);
        if (k) ctx.lineTo(m.cx + Math.cos(a) * rr, m.cy + Math.sin(a) * rr * 0.9);
        else ctx.moveTo(m.cx + Math.cos(a) * rr, m.cy + Math.sin(a) * rr * 0.9);
      }
      ctx.strokeStyle = `rgba(${col},${al})`;
      ctx.lineWidth = w;
      ctx.stroke();
    }
    const ba = calm() ? 0 : l.t * 1.5;
    sprite(ctx, art('spark', drawThreadSpark), m.cx + Math.cos(ba) * m.pr * 1.14, m.cy + Math.sin(ba) * m.pr * 1.03, m.pr * 0.35, 0, 0.9);
    ctx.globalCompositeOperation = 'source-over';
  },
  front(ctx, l) {
    const m = l.mini;
    // her clew at the back, bobbing a little as the thread pays out
    const p = l.sm < 0.6 ? Math.sin((l.sm / 0.6) * Math.PI) : 0;
    sprite(ctx, art('clew', drawThreadClew), m.cx + m.pr * 0.1, m.cy - m.pr * (0.95 + 0.12 * p), m.pr * 0.85, p * 0.6, 1);
  },
  tick(l, dt) {
    const m = l.mini;
    if (!calm() && crand() < dt * 3) {
      const a = Math.PI + crand() * Math.PI;
      l.emit('glint', m.cx + Math.cos(a) * m.pr * 1.1, m.cy + Math.sin(a) * m.pr * 0.95, (crand() - 0.5) * 12, -20 - crand() * 18, 6, 3, 1, { grav: -6, drag: 0.6 });
    }
  },
  smack(l) {
    const m = l.mini;
    const n = calm() ? 6 : 14;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const v = 90 + crand() * 120;
      l.emit(i % 2 ? 'glint' : 'mote', m.cx + Math.cos(a) * m.pr * 1.1, m.cy + Math.sin(a) * m.pr, Math.cos(a) * v, Math.sin(a) * v * 0.7, 6, 3, 0.6 + crand() * 0.3, { grav: 40, drag: 1.2 });
    }
  },
};

// ════════════════════════════ Triple Crown ════════════════════════════

LEGEND_PEEL.triplecrown = {
  back(ctx, l) {
    const m = l.mini;
    const hit = Math.max(0, 1 - l.sm / 0.7);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, m.cx, m.cy, m.pr * 1.6, '255,106,42', 0.2 + 0.28 * hit);
    ctx.globalCompositeOperation = 'source-over';
    // smoke behind the pie, drifting
    for (let i = 0; i < 4; i++) {
      const u = ((calm() ? 0.3 : l.t * 0.15) + i / 4) % 1;
      sprite(ctx, art('smoke', drawSmokePuff), m.cx + (i - 1.5) * m.pr * 0.5, m.cy - m.pr * (0.6 + u * 0.8), m.pr * (0.9 + u * 0.6), 0, 0.6 * Math.sin(Math.PI * u));
    }
    // the three heads rise out of it on a smack (a bark), else three pairs of eyes glow in it
    const p = l.sm < 0.7 ? Math.sin((l.sm / 0.7) * Math.PI) : 0;
    for (let i = 0; i < 3; i++) {
      const x = m.cx + (i - 1) * m.pr * 0.62;
      const y = m.cy - m.pr * (i === 1 ? 1.12 : 0.92);
      if (p > 0.05) {
        sprite(ctx, art(`head${i}`, () => drawHoundHead(HEADS[i])), x, y - m.pr * 0.25 * p, m.pr * 0.95 * p, (i - 1) * 0.25, Math.min(1, p * 1.5));
      } else {
        const open = calm() ? 0.7 : Math.max(0.1, Math.min(1, Math.sin(l.t * 0.9 + i * 2.1) * 3));
        ctx.globalCompositeOperation = 'lighter';
        sprite(ctx, art(`eyes${i}`, () => drawEmberEyes(HEADS[i])), x, y, m.pr * 0.55, 0, 0.9, 0.5, 0.5, open);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
  },
  tick(l, dt) {
    const m = l.mini;
    if (!calm() && crand() < dt * 4) {
      const a = Math.PI + crand() * Math.PI;
      l.emit('ember', m.cx + Math.cos(a) * m.pr * 1.05, m.cy + Math.sin(a) * m.pr * 0.9, (crand() - 0.5) * 20, -30 - crand() * 30, 5, 2, 0.7, { grav: -12, drag: 0.8 });
    }
  },
  smack(l) {
    const m = l.mini;
    const n = calm() ? 6 : 16;
    for (let i = 0; i < n; i++) {
      const a = crand() * TAU;
      const v = 140 + crand() * 200;
      l.emit((['ember', 'sparkB', 'sparkG'] as const)[i % 3], m.cx + Math.cos(a) * m.pr * 0.6, m.cy + Math.sin(a) * m.pr * 0.6, Math.cos(a) * v, Math.sin(a) * v * 0.7 - 30, 7, 2, 0.45 + crand() * 0.25, { grav: 120, drag: 1.4 });
    }
  },
};
