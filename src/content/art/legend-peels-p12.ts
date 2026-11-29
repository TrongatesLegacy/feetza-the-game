// Act 5's Legendaries' show-piece living peels (docs/pizza-plan.md, section 16), plugged into the pizza peels' living
// pie (LEGEND_PEEL in src/art/peelPizza.ts):
// - Queen's Glide: the rink's neon glowing on the board, the mirror ball's spots of light sweeping round the pie, and
//   the Queen's roller skate looping it (behind at the back, in front at the front) on a neon streak; its smack sends
//   the skate zipping across the board, sparkles bursting.
// - Brain Freeze: a frosty pink glow, a ring of frost, snowflakes swirling round the pie, a cold breath drifting off
//   it; its smack bursts the frost out in a ring, flakes and a cold mist flying.
// - Kraken's Hoard: the wine-dark water and the lantern's light on the board, slow rings shimmering, the Kraken's
//   tentacle swaying behind the pie and the hoard heaped at its edge, gleaming; its smack lashes the tentacle up and
//   sends coins and sparkles flying.
// Cosmetic only (crand); calmer with reduced motion.

import { LEGEND_PEEL } from '../../art/peelPizza';
import { drawDoubloon, drawRollerSkate, drawSnowflake, drawTentacleTip } from '../../art/perkPropsLegend5';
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

/** Draw a sprite centred on (x, y), `w` wide, turned `rot`, at `a` (flipped across if `fx`). */
function sprite(ctx: Ctx, img: HTMLCanvasElement, x: number, y: number, w: number, rot = 0, a = 1, ox = 0.5, oy = 0.5, sy = 1, fx = false): void {
  const h = (w * img.height) / img.width;
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(fx ? -1 : 1, sy);
  ctx.drawImage(img, -w * ox, -h * oy, w, h);
  ctx.restore();
}

// ════════════════════════════ Queen's Glide ════════════════════════════

const NEON = ['255,63,164', '57,243,255', '255,210,63'];

/** The skate's place on its loop round the pie (peel units): behind it at the back. After a smack it zips across the
 *  board, low over the front. */
function skate(l: { t: number; sm: number; mini: { cx: number; cy: number; pr: number } }): { x: number; y: number; back: boolean; right: boolean; rot: number; zip: boolean } {
  const m = l.mini;
  const z = l.sm < 0.55 ? l.sm / 0.55 : -1;
  if (z >= 0) {
    // the zip: in from the left, low over the front of the pie, away to the right
    const x = m.cx - m.pr * 1.7 + z * m.pr * 3.4;
    const y = m.cy + m.pr * 0.55 - Math.sin(z * Math.PI) * m.pr * 0.25;
    return { x, y, back: false, right: true, rot: -0.1 + z * 0.2, zip: true };
  }
  const a = l.t * (calm() ? 0.3 : 0.9);
  const x = m.cx + Math.cos(a) * m.pr * 1.22;
  const y = m.cy + m.pr * 0.1 + Math.sin(a) * m.pr * 0.42;
  return { x, y, back: Math.sin(a) < 0, right: -Math.sin(a) > 0, rot: 0, zip: false };
}

/** The streak behind the skate: a few fading dots back along its path. */
function streak(ctx: Ctx, l: { t: number; sm: number; mini: { cx: number; cy: number; pr: number } }, k: number): void {
  const m = l.mini;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 1; i <= 10; i++) {
    const past = { ...l, t: l.t - i * 0.035, sm: l.sm - i * 0.02 };
    const p = skate(past);
    const s = skate(l);
    if (p.back !== s.back && !s.zip) continue;
    glow(ctx, p.x, p.y + m.pr * 0.08, m.pr * (0.1 - i * 0.006), NEON[i % 2], 0.35 * k * (1 - i / 11));
  }
  ctx.globalCompositeOperation = 'source-over';
}

LEGEND_PEEL.queensglide = {
  back(ctx, l) {
    const m = l.mini;
    const hit = Math.max(0, 1 - l.sm / 0.6);
    const br = calm() ? 0 : Math.sin(l.t * 1.6);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, m.cx, m.cy, m.pr * 1.55, '255,79,176', 0.26 + 0.05 * br + 0.3 * hit);
    glow(ctx, m.cx + m.pr * 0.4, m.cy, m.pr * 1.25, '127,246,255', 0.14 + 0.2 * hit);
    // the mirror ball's spots, sweeping round the board
    const spin = l.t * (calm() ? 0.1 : 0.5) + hit * 2;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + spin;
      const rr = m.pr * (1.15 + 0.3 * ((i * 7) % 3) / 2);
      const on = calm() ? 0.7 : 0.55 + 0.45 * Math.sin(l.t * 3 + i * 1.7);
      glow(ctx, m.cx + Math.cos(a) * rr, m.cy + Math.sin(a) * rr * 0.5, m.pr * 0.12, NEON[i % 3], 0.45 * on);
    }
    ctx.globalCompositeOperation = 'source-over';
    const s = skate(l);
    if (s.back) {
      streak(ctx, l, 0.8);
      sprite(ctx, art('skate', drawRollerSkate), s.x, s.y, m.pr * 0.5, s.rot, 0.9, 0.5, 0.6, 1, !s.right);
    }
  },
  front(ctx, l) {
    const m = l.mini;
    const s = skate(l);
    if (s.back) return;
    streak(ctx, l, s.zip ? 1.4 : 1);
    sprite(ctx, art('skate', drawRollerSkate), s.x, s.y, m.pr * (s.zip ? 0.62 : 0.55), s.rot, 1, 0.5, 0.6, 1, !s.right);
  },
  tick(l, dt) {
    const m = l.mini;
    // sparkles off the skate and the rim
    if (!calm() && crand() < dt * 3) {
      const s = skate(l);
      l.emit(crand() < 0.5 ? 'sparkV' : 'sparkB', s.x + (crand() - 0.5) * m.pr * 0.2, s.y, (crand() - 0.5) * 30, -20 - crand() * 20, 5, 4, 0.6, { grav: 20, drag: 1 });
    }
  },
  smack(l) {
    const m = l.mini;
    const n = calm() ? 6 : 16;
    for (let i = 0; i < n; i++) {
      const a = crand() * TAU;
      const v = 80 + crand() * 180;
      l.emit(i % 3 === 0 ? 'confetti' : i % 2 ? 'sparkV' : 'glint', m.cx + Math.cos(a) * m.pr * 0.9, m.cy + Math.sin(a) * m.pr * 0.8, Math.cos(a) * v, Math.sin(a) * v - 50, 7, 5, 0.7 + crand() * 0.4, { grav: 120, drag: 1.2, spin: (crand() - 0.5) * 8 });
    }
  },
};

// ════════════════════════════ Brain Freeze ════════════════════════════

LEGEND_PEEL.brainfreeze = {
  back(ctx, l) {
    const m = l.mini;
    const hit = Math.max(0, 1 - l.sm / 0.8);
    const br = calm() ? 0 : Math.sin(l.t * 1.2);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, m.cx, m.cy, m.pr * 1.5, '255,156,192', 0.26 + 0.04 * br + 0.3 * hit);
    glow(ctx, m.cx, m.cy, m.pr * 1.2, '216,236,255', 0.16 + 0.25 * hit);
    ctx.globalCompositeOperation = 'source-over';
    // the ring of frost round the pie, bursting out with the smack
    const sw = l.sm < 0.8 ? Math.sin((l.sm / 0.8) * Math.PI) : 0;
    ctx.strokeStyle = `rgba(236,246,255,${0.45 + 0.35 * sw})`;
    ctx.lineWidth = m.pr * (0.06 + 0.06 * sw);
    ctx.setLineDash([m.pr * 0.08, m.pr * 0.05]);
    ctx.beginPath();
    ctx.arc(m.cx, m.cy, m.pr * (1.1 + 0.2 * sw), 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    // the flakes swirling round it, behind it at the back
    const fl = art('flake', drawSnowflake);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + l.t * (calm() ? 0.08 : 0.5) * (1 + 2 * hit);
      if (Math.sin(a) > 0) continue;
      const h = calm() ? 0.4 : (l.t * 0.15 + i * 0.29) % 1;
      sprite(ctx, fl, m.cx + Math.cos(a) * m.pr * 1.2, m.cy + Math.sin(a) * m.pr * 0.45 - h * m.pr * 0.5, m.pr * 0.16, l.t + i, 0.85 * Math.sin(Math.PI * h));
    }
  },
  front(ctx, l) {
    const m = l.mini;
    const hit = Math.max(0, 1 - l.sm / 0.8);
    const fl = art('flake', drawSnowflake);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + l.t * (calm() ? 0.08 : 0.5) * (1 + 2 * hit);
      if (Math.sin(a) <= 0) continue;
      const h = calm() ? 0.4 : (l.t * 0.15 + i * 0.29) % 1;
      sprite(ctx, fl, m.cx + Math.cos(a) * m.pr * 1.2, m.cy + Math.sin(a) * m.pr * 0.45 - h * m.pr * 0.5, m.pr * 0.18, l.t + i, 0.9 * Math.sin(Math.PI * h));
    }
  },
  tick(l, dt) {
    const m = l.mini;
    // its cold breath, drifting down off it
    if (crand() < dt * (calm() ? 1 : 2.5)) {
      const a = Math.PI * (0.2 + crand() * 0.6);
      l.emit('mist', m.cx + Math.cos(a) * m.pr, m.cy + Math.sin(a) * m.pr * 0.7, (crand() - 0.5) * 8, 10, 8, 16, 1.8, { grav: 8, drag: 0.6, a: 0.35 });
    }
  },
  smack(l) {
    const m = l.mini;
    const n = calm() ? 6 : 18;
    for (let i = 0; i < n; i++) {
      const a = crand() * TAU;
      const v = 90 + crand() * 160;
      l.emit(i % 3 === 0 ? 'mist' : i % 2 ? 'flake' : 'glint', m.cx + Math.cos(a) * m.pr * 1.05, m.cy + Math.sin(a) * m.pr, Math.cos(a) * v, Math.sin(a) * v - 30, 7, 10, 0.8 + crand() * 0.4, { grav: 60, drag: 1.3, a: 0.8, spin: (crand() - 0.5) * 6 });
    }
  },
};

// ════════════════════════════ Kraken's Hoard ════════════════════════════

/** The peel's hoard: a fixed little heap at the pie's front left (a peel has no run to count). */
const HEAP: [number, number][] = [[0, 0], [0.14, 0.01], [-0.13, 0.02], [0.06, -0.07], [-0.06, -0.08]];

LEGEND_PEEL.krakenshoard = {
  back(ctx, l) {
    const m = l.mini;
    const hit = Math.max(0, 1 - l.sm / 0.7);
    const br = calm() ? 0 : Math.sin(l.t * 0.8);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, m.cx, m.cy, m.pr * 1.6, '58,20,96', 0.4 + 0.05 * br);
    glow(ctx, m.cx - m.pr * 0.3, m.cy - m.pr * 0.2, m.pr * 1.3, '255,200,58', 0.18 + 0.04 * Math.sin(l.t * 2.3) + 0.25 * hit);
    // the water's slow rings
    for (let i = 0; i < 3; i++) {
      const u = calm() ? 0.5 : (l.t * 0.16 + i / 3) % 1;
      ctx.strokeStyle = `rgba(154,90,216,${0.32 * Math.sin(Math.PI * u)})`;
      ctx.lineWidth = Math.max(1, m.pr * 0.03);
      ctx.beginPath();
      ctx.ellipse(m.cx, m.cy + m.pr * 0.1, m.pr * (1.0 + 0.7 * u), m.pr * (0.45 + 0.3 * u), 0, 0, TAU);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    // the tentacle behind the pie, swaying; it lashes up with the smack
    const sway = calm() ? 0 : Math.sin(l.t * 0.9) * 0.12;
    const lash = l.sm < 0.7 ? Math.sin((l.sm / 0.7) * Math.PI) : 0;
    sprite(ctx, art('tentacle', drawTentacleTip), m.cx + m.pr * 0.62, m.cy + m.pr * 0.1, m.pr * 0.55 * (1 + 0.15 * lash), 0.18 + sway - lash * 0.35, 1, 0.5, 1, 1 + 0.4 * lash);
  },
  front(ctx, l) {
    const m = l.mini;
    const coin = art('coin', drawDoubloon);
    const px = m.cx - m.pr * 1.02;
    const py = m.cy + m.pr * 0.4;
    for (const [dx, dy] of HEAP) sprite(ctx, coin, px + dx * m.pr, py + dy * m.pr, m.pr * 0.24, dx, 1, 0.5, 0.5, 0.72);
  },
  tick(l, dt) {
    const m = l.mini;
    // a gleam on the hoard now and then
    if (!calm() && crand() < dt * 1.2) l.emit('glint', m.cx - m.pr * (0.95 + crand() * 0.15), m.cy + m.pr * (0.32 + crand() * 0.1), 0, -10, 6, 4, 0.5, { grav: 0, drag: 1 });
  },
  smack(l) {
    const m = l.mini;
    const n = calm() ? 6 : 16;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (crand() - 0.5) * 2.6;
      const v = 120 + crand() * 200;
      l.emit(i % 3 === 0 ? 'mist' : i % 2 ? 'sparkG' : 'glint', m.cx - m.pr * 0.9, m.cy + m.pr * 0.35, Math.cos(a) * v, Math.sin(a) * v, 7, 6, 0.7 + crand() * 0.4, { grav: 380, drag: 0.6, spin: (crand() - 0.5) * 10 });
    }
  },
};
