// Act 6's Legendaries' show-piece living peels (docs/pizza-plan.md, section 17), plugged into the pizza peels' living
// pie (LEGEND_PEEL in src/art/peelPizza.ts):
// - Hammy Ha: a ring of ki round the pie that builds and breaks in a slow charge, sparks drifting up off it, the ki orb
//   glowing at its back; its smack fires a mini "HA!" beam straight up off the board, sparks bursting.
// - The Witching Hour: the Phantom King's clock cast on the board under the pie, its hands turning, the hourglass at
//   its edge trickling sand, wisps drifting up; its smack spins the hands back, the clock flaring.
// - Yeti's Igloo: an icy glow and an igloo of packed snow round the pie, snow falling gently; its smack knocks chunks
//   of snow flying and a puff of powder.
// Cosmetic only (crand); calmer with reduced motion.

import { LEGEND_PEEL } from '../../art/peelPizza';
import { drawClockHand, drawGhostClock, drawHourglass, drawIglooRing, drawKiOrb } from '../../art/perkPropsLegend6';
import { drawSnowflake } from '../../art/perkPropsLegend5';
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

// ════════════════════════════ Hammy Ha ════════════════════════════

/** The peel's charge, 0…1, building over 4 s and breaking (a peel has no timer of its own: a slow loop). */
const charge = (t: number) => (calm() ? 0.4 : (t % 4) / 4);

LEGEND_PEEL.hammyha = {
  back(ctx, l) {
    const m = l.mini;
    const ch = charge(l.t);
    const hit = Math.max(0, 1 - l.sm / 0.6);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, m.cx, m.cy, m.pr * 1.55, '255,111,180', 0.24 + 0.2 * ch + 0.3 * hit);
    glow(ctx, m.cx, m.cy, m.pr * 1.2, '255,210,63', 0.12 + 0.15 * ch + 0.25 * hit);
    // the ring of ki, brightening with the charge, a second one rippling out
    ctx.strokeStyle = `rgba(255,111,180,${0.4 + 0.4 * ch + 0.3 * hit})`;
    ctx.lineWidth = m.pr * (0.05 + 0.04 * ch);
    ctx.beginPath();
    ctx.ellipse(m.cx, m.cy + m.pr * 0.05, m.pr * 1.12, m.pr * 0.98, 0, 0, TAU);
    ctx.stroke();
    const u = calm() ? 0.5 : (l.t * 0.8) % 1;
    ctx.strokeStyle = `rgba(255,210,63,${0.35 * Math.sin(Math.PI * u) * (0.5 + ch)})`;
    ctx.lineWidth = m.pr * 0.03;
    ctx.beginPath();
    ctx.ellipse(m.cx, m.cy + m.pr * 0.05, m.pr * (1.1 + 0.35 * u), m.pr * (0.96 + 0.3 * u), 0, 0, TAU);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
  },
  front(ctx, l) {
    const m = l.mini;
    const ch = charge(l.t);
    // the orb at its back, swelling with the charge
    ctx.globalCompositeOperation = 'lighter';
    sprite(ctx, art('kiorb', drawKiOrb), m.cx, m.cy - m.pr * 0.95, m.pr * (0.35 + 0.35 * ch), l.t * 0.8, 0.85);
    // the mini HA! beam, straight up off the board, as it's smacked
    if (l.sm < 0.5) {
      const k = Math.sin((l.sm / 0.5) * Math.PI);
      const w = m.pr * 0.42 * k;
      const top = m.cy - m.pr * 3.2;
      const g = ctx.createLinearGradient(m.cx - w, 0, m.cx + w, 0);
      g.addColorStop(0, 'rgba(232,69,126,0)');
      g.addColorStop(0.3, 'rgba(255,111,180,0.8)');
      g.addColorStop(0.5, 'rgba(255,246,232,1)');
      g.addColorStop(0.7, 'rgba(255,210,63,0.8)');
      g.addColorStop(1, 'rgba(232,69,126,0)');
      ctx.fillStyle = g;
      ctx.fillRect(m.cx - w, top, w * 2, m.cy - m.pr * 0.9 - top);
    }
    ctx.globalCompositeOperation = 'source-over';
    if (l.sm < 0.6) {
      const k = l.sm / 0.6;
      ctx.save();
      ctx.globalAlpha *= 1 - k;
      ctx.font = `bold ${Math.round(m.pr * 0.55)}px "Lilita One", Fredoka, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = m.pr * 0.08;
      ctx.strokeStyle = '#2a1810';
      const y = m.cy - m.pr * (1.6 + 0.4 * k);
      ctx.strokeText('HA!', m.cx, y);
      ctx.fillStyle = '#ff7ab8';
      ctx.fillText('HA!', m.cx, y);
      ctx.restore();
    }
  },
  tick(l, dt) {
    const m = l.mini;
    const ch = charge(l.t);
    // sparks drifting up off the ring, faster as it charges
    if (!calm() && crand() < dt * (2 + 8 * ch)) {
      const a = Math.PI + crand() * Math.PI;
      l.emit(crand() < 0.5 ? 'sparkV' : 'sparkG', m.cx + Math.cos(a) * m.pr * 1.1, m.cy + Math.sin(a) * m.pr * 0.95, (crand() - 0.5) * 20, -30 - crand() * 40, 5, 3, 0.7, { grav: -20, drag: 1 });
    }
  },
  smack(l) {
    const m = l.mini;
    const n = calm() ? 6 : 18;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (crand() - 0.5) * 1.4;
      const v = 140 + crand() * 220;
      l.emit(i % 3 === 0 ? 'glint' : i % 2 ? 'sparkV' : 'sparkG', m.cx + (crand() - 0.5) * m.pr * 0.4, m.cy - m.pr * 0.9, Math.cos(a) * v * 0.4, Math.sin(a) * v, 7, 4, 0.6 + crand() * 0.3, { grav: 60, drag: 1 });
    }
  },
};

// ════════════════════════════ The Witching Hour ════════════════════════════

/** The clock's hands' angles (radians, from twelve): turning slowly, spun back by a smack. */
function hands(l: { t: number; sm: number }): [number, number] {
  const back = l.sm < 0.7 ? Math.sin((l.sm / 0.7) * (Math.PI / 2)) * TAU * 1.5 - TAU * 1.5 : 0;
  const t = calm() ? 0 : l.t;
  return [t * 0.4 + back, t * 0.035 + back / 12];
}

LEGEND_PEEL.witchinghour = {
  back(ctx, l) {
    const m = l.mini;
    const hit = Math.max(0, 1 - l.sm / 0.7);
    const br = calm() ? 0 : Math.sin(l.t * 1.1);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, m.cx, m.cy, m.pr * 1.6, '154,216,255', 0.22 + 0.04 * br + 0.3 * hit);
    glow(ctx, m.cx - m.pr * 0.6, m.cy, m.pr * 0.9, '255,210,122', 0.1 + (calm() ? 0 : 0.04 * Math.sin(l.t * 9)));
    // the clock cast on the board under the pie, flattened as the board is
    const face = art('clock', drawGhostClock);
    const sq = 0.5;
    sprite(ctx, face, m.cx, m.cy + m.pr * 0.1, m.pr * 2.5, 0, 0.55 + 0.35 * hit, 0.5, 0.5, sq);
    const [mA, hA] = hands(l);
    for (const [img, a, len] of [[art('min', () => drawClockHand(true)), mA, 1], [art('hour', () => drawClockHand(false)), hA, 0.85]] as const) {
      const dx = Math.sin(a);
      const dy = -Math.cos(a) * sq;
      const rot = Math.atan2(dx, -dy);
      const k = Math.hypot(dx, dy);
      ctx.save();
      ctx.translate(m.cx, m.cy + m.pr * 0.1);
      ctx.rotate(rot);
      ctx.scale(1, k * len);
      const w = m.pr * 0.14;
      const h = (w * img.height) / img.width;
      ctx.globalAlpha *= 0.7 + 0.3 * hit;
      ctx.drawImage(img, -w / 2, -h * 0.88, w, h);
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over';
    // the hourglass at the back left
    sprite(ctx, art('glass', drawHourglass), m.cx - m.pr * 1.05, m.cy - m.pr * 0.05, m.pr * 0.38, 0, 1, 0.5, 1);
  },
  tick(l, dt) {
    const m = l.mini;
    // sand trickling in the hourglass, and wisps drifting up
    if (!calm() && crand() < dt * 5) l.emit('glint', m.cx - m.pr * 1.05, m.cy - m.pr * 0.3, 0, 40, 2, 2, 0.25, { grav: 0, drag: 0 });
    if (crand() < dt * (calm() ? 0.6 : 1.6)) {
      const a = Math.PI + crand() * Math.PI;
      l.emit('mist', m.cx + Math.cos(a) * m.pr, m.cy + Math.sin(a) * m.pr * 0.8, (crand() - 0.5) * 10, -18, 8, 18, 1.8, { grav: -6, drag: 0.5, a: 0.35 });
    }
  },
  smack(l) {
    const m = l.mini;
    const n = calm() ? 6 : 14;
    for (let i = 0; i < n; i++) {
      const a = crand() * TAU;
      const v = 80 + crand() * 140;
      l.emit(i % 3 === 0 ? 'mist' : i % 2 ? 'sparkB' : 'glint', m.cx + Math.cos(a) * m.pr, m.cy + Math.sin(a) * m.pr * 0.8, Math.cos(a) * v, Math.sin(a) * v - 30, 7, 8, 0.7 + crand() * 0.4, { grav: -10, drag: 1.4, a: 0.8, spin: (crand() - 0.5) * 6 });
    }
  },
};

// ════════════════════════════ Yeti's Igloo ════════════════════════════

LEGEND_PEEL.yetiigloo = {
  back(ctx, l) {
    const m = l.mini;
    const hit = Math.max(0, 1 - l.sm / 0.7);
    const br = calm() ? 0 : Math.sin(l.t * 0.9);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, m.cx, m.cy, m.pr * 1.55, '191,230,255', 0.26 + 0.04 * br + 0.3 * hit);
    glow(ctx, m.cx, m.cy + m.pr * 0.2, m.pr * 1.2, '127,184,232', 0.14 + 0.2 * hit);
    ctx.globalCompositeOperation = 'source-over';
    // the igloo round the pie (its ring under the pie: the pie draws over its middle), shaken by a smack
    const ring = art('igloo', () => drawIglooRing(2));
    const shake = hit * (calm() ? 0 : Math.sin(l.sm * 60) * m.pr * 0.03);
    const w = m.pr * 2.55;
    sprite(ctx, ring, m.cx + shake, m.cy + m.pr * 0.12, w, 0, 1, 0.5, 58 / ring.height, 0.9);
  },
  front(ctx, l) {
    const m = l.mini;
    // snow falling gently round the pie
    const fl = art('flake', drawSnowflake);
    for (let i = 0; i < 8; i++) {
      const u = calm() ? 0.5 : (l.t * 0.12 + i * 0.37) % 1;
      const a = i * 2.4;
      const x = m.cx + Math.cos(a) * m.pr * (1.15 + 0.15 * Math.sin(i)) + Math.sin(l.t + i) * m.pr * 0.06;
      const y = m.cy - m.pr * 1.3 + u * m.pr * 1.9;
      sprite(ctx, fl, x, y, m.pr * 0.13, l.t * 0.6 + i, 0.85 * Math.sin(Math.PI * u));
    }
  },
  tick(l, dt) {
    const m = l.mini;
    // the cold, drifting off it
    if (crand() < dt * (calm() ? 0.8 : 2)) {
      const a = Math.PI * (0.2 + crand() * 0.6);
      l.emit('mist', m.cx + Math.cos(a) * m.pr, m.cy + Math.sin(a) * m.pr * 0.7, (crand() - 0.5) * 8, 10, 8, 16, 1.8, { grav: 8, drag: 0.6, a: 0.3 });
    }
  },
  smack(l) {
    const m = l.mini;
    const n = calm() ? 6 : 18;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (crand() - 0.5) * 2.8;
      const v = 110 + crand() * 180;
      l.emit(i % 3 === 0 ? 'mist' : i % 2 ? 'flake' : 'glint', m.cx + Math.cos(a) * m.pr * 1.1, m.cy + m.pr * 0.3, Math.cos(a) * v, Math.sin(a) * v, 7, 8, 0.7 + crand() * 0.4, { grav: 320, drag: 0.8, a: 0.9, spin: (crand() - 0.5) * 8 });
    }
  },
};
