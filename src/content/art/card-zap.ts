// Garlic Lightning's card (Rare: one idle loop every few seconds). A storm over the Old Town's rooftops at night: a
// great bulb of garlic hangs in the thunderheads, charged, and its lightning forks down to two feet at once, Garlic
// Gary (who wears a braid of it for luck) and Rainy Ray (who brought his own drizzle), struck rigid over the pizza
// between them, as Garlic Lightning chains in play (Fx.lightning's colours). Every few seconds the garlic squashes,
// the bolts flare and the storm flashes.

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette, kitCrop } from '../../art/scene/card';
import { type R, SPLIT, glowAt, groundShadow, rim, solid, within } from '../../art/scene/kit';
import { kitSpec } from '../../art/scene/layers';
import { BOLT, bolt, strike } from '../../art/scene/fx';
import { cloud } from '../../art/scene/sky';
import { STANCES } from '../../art/style/figure';
import { texture } from '../../art/style/kit';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { crand } from '../../systems/cosmeticRandom';
import { footIn, patch, pizzaOnTable } from './cardBits';

const W = 720;
const GARLIC = { x: 360, y: 66, r: 36 };
const GARY = { x: 250, y: 186, w: 104 };
const RAY = { x: 474, y: 186, w: 104 };
/** Where each bolt lands (the top of each foot) and the chain between them. */
const HIT_GARY: [number, number] = [254, 96];
const HIT_RAY: [number, number] = [468, 92];

/** A bulb of garlic: papery white skin over its cloves, purple streaks at its base, a dry stem and a tuft of roots.
 * Centred at (x, y), r its half width. */
function garlic(ctx: Ctx, r: R, x: number, y: number, rad: number): void {
  const body = (c: Ctx) => {
    c.beginPath();
    c.moveTo(x, y - rad * 1.25);
    c.bezierCurveTo(x + rad * 0.25, y - rad * 0.9, x + rad * 1.1, y - rad * 0.75, x + rad * 1.05, y + rad * 0.1);
    c.bezierCurveTo(x + rad * 1.0, y + rad * 0.75, x + rad * 0.45, y + rad * 0.9, x, y + rad * 0.88);
    c.bezierCurveTo(x - rad * 0.45, y + rad * 0.9, x - rad * 1.0, y + rad * 0.75, x - rad * 1.05, y + rad * 0.1);
    c.bezierCurveTo(x - rad * 1.1, y - rad * 0.75, x - rad * 0.25, y - rad * 0.9, x, y - rad * 1.25);
    c.closePath();
  };
  // the roots: a dry tuft under it
  ctx.save();
  ctx.strokeStyle = '#b89a6a';
  ctx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const a = Math.PI / 2 + (r() - 0.5) * 1.6;
    const l = rad * (0.25 + r() * 0.3);
    ctx.lineWidth = 1 + r();
    ctx.beginPath();
    ctx.moveTo(x + (r() - 0.5) * rad * 0.4, y + rad * 0.82);
    ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (r() - 0.5) * 4, y + rad * 0.85 + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + rad * 0.85 + Math.sin(a) * l);
    ctx.stroke();
  }
  ctx.restore();
  solid(ctx, body, { x: x - rad * 1.1, y: y - rad * 1.25, w: rad * 2.2, h: rad * 2.15 }, 'rubber', '#f2ebe0', { line: CARD_LINE * 1.2, depth: 0 });
  within(ctx, body, () => {
    // purple streaks rising from the base
    for (let i = 0; i < 9; i++) {
      const sx = x + (i - 4) * rad * 0.22;
      const g = ctx.createLinearGradient(0, y + rad * 0.9, 0, y - rad * 0.2);
      g.addColorStop(0, rgba('#8a4a9a', 0.55));
      g.addColorStop(1, rgba('#8a4a9a', 0));
      ctx.strokeStyle = g;
      ctx.lineWidth = rad * 0.08 + r() * rad * 0.06;
      ctx.beginPath();
      ctx.moveTo(sx, y + rad * 0.95);
      ctx.quadraticCurveTo(sx + (sx - x) * 0.25, y + rad * 0.1, x + (sx - x) * 0.4, y - rad * 0.9);
      ctx.stroke();
    }
    // the cloves under the skin: curved seams fanning from the stem, lit on their left flanks
    for (let i = -3; i <= 3; i++) {
      if (!i) continue;
      const k = i / 3.4;
      const seam = (c: Ctx, dx: number) => {
        c.beginPath();
        c.moveTo(x + dx, y - rad * 1.15);
        c.bezierCurveTo(x + k * rad * 1.15 + dx, y - rad * 0.55, x + k * rad * 1.1 + dx, y + rad * 0.5, x + k * rad * 0.35 + dx, y + rad * 0.88);
      };
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = rgba('#7a6050', 0.55);
      seam(ctx, 0);
      ctx.stroke();
      ctx.strokeStyle = rgba('#ffffff', 0.6);
      ctx.lineWidth = 1.2;
      seam(ctx, -1.6);
      ctx.stroke();
    }
    texture(ctx, 'canvas', { x: x - rad * 1.1, y: y - rad * 1.25, w: rad * 2.2, h: rad * 2.15 }, 0.25, 0.6);
  });
  // charged: the storm's cold light round its far edge, the skin glowing where the bolts leave it
  rim(ctx, body, 0.85, 4, BOLT.body);
  // the stem: a dry papery twist
  const stem = (c: Ctx) => {
    c.beginPath();
    c.moveTo(x - rad * 0.14, y - rad * 1.15);
    c.quadraticCurveTo(x - rad * 0.1, y - rad * 1.55, x + rad * 0.12, y - rad * 1.75);
    c.lineTo(x + rad * 0.2, y - rad * 1.68);
    c.quadraticCurveTo(x + rad * 0.08, y - rad * 1.45, x + rad * 0.14, y - rad * 1.15);
    c.closePath();
  };
  solid(ctx, stem, { x: x - rad * 0.2, y: y - rad * 1.8, w: rad * 0.45, h: rad * 0.7 }, 'canvas', '#c8ad80', { line: CARD_LINE, depth: 0 });
}

export const ZAP_CARD: CardSceneSpec = {
  id: 'zap',
  frame: 'window',
  motion: 'idle',
  // (laid out for the first, wider window: drawn 1.5 times as big into the taller one, round its subject)
  view: { x: -263, y: 0, k: 1.5 },
  focus: { x: 230, y: 140, r: 105 },
  budget: 2.25 * 1048576,
  layers: [
    {
      // the Old Town at night, its rooftops and towers under a storm (the place's own, darkened and cooled)
      id: 'place',
      draw(ctx) {
        kitCrop(ctx, kitSpec('oldtown'), { x: 160, y: 120, w: 1600, h: 444 }, { x: 0, y: 0, w: W, h: 200 }, { blur: 1.2 });
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        const m = ctx.createLinearGradient(0, 0, 0, 200);
        m.addColorStop(0, '#3a3a6a');
        m.addColorStop(0.6, '#5a5a86');
        m.addColorStop(1, '#4a3a4a');
        ctx.fillStyle = m;
        ctx.fillRect(0, 0, W, 200);
        ctx.restore();
      },
    },
    {
      // the thunderheads: a low dark bank, lit from inside where the garlic hangs
      id: 'storm',
      box: { x: 0, y: 0, w: W, h: 130 },
      draw(ctx, r) {
        for (let i = 0; i < 9; i++) {
          const x = -40 + i * 100 + r() * 30;
          cloud(ctx, r, x, 44 + r() * 26, 180 + r() * 60, 60 + r() * 20, { lit: '#8a90c8', body: '#2c2e50', shadow: '#121226', sunX: GARLIC.x, sunY: GARLIC.y + 10, rim: 0.8, kind: 'bank', a: 0.92, res: 0.5 });
        }
        glowAt(ctx, GARLIC.x, GARLIC.y, 150, '#7ab8ff', 0.22, 0.55);
      },
    },
    {
      // rain slanting down through the air
      id: 'rain',
      draw(ctx, r) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 0; i < 160; i++) {
          const x = r() * (W + 60) - 30;
          const y = r() * 200;
          const l = 6 + r() * 10;
          ctx.strokeStyle = rgba('#c8d8ff', 0.12 + r() * 0.18);
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - l * 0.3, y + l);
          ctx.stroke();
        }
        ctx.restore();
      },
    },
    {
      // the pizza between them on the terrace, wet and lit by the flashes
      id: 'pizza',
      box: { x: 250, y: 160, w: 220, h: 40 },
      draw(ctx) {
        pizzaOnTable(ctx, 'pepperoni', 360, 192, 150, 0.28);
      },
    },
    {
      // Garlic Gary and Rainy Ray, struck rigid, lit cold on the sides the lightning hits
      id: 'feet',
      draw(ctx) {
        groundShadow(ctx, GARY.x + 10, GARY.y, 50, 6, 0.5);
        groundShadow(ctx, RAY.x + 10, RAY.y, 50, 6, 0.5);
        const glare = (hx: number, hy: number) => (c: Ctx) => {
          patch(c, hx, hy, 60, 46, '#bff4ff', 0.5);
          patch(c, hx, hy + 40, 70, 60, '#4c7af0', 0.25);
        };
        footIn(ctx, 'garlicgary', { ...STANCES.struck, tilt: -0.16 }, GARY.x, GARY.y, GARY.w, glare(...HIT_GARY));
        footIn(ctx, 'rainy', STANCES.struck, RAY.x, RAY.y, RAY.w, glare(...HIT_RAY));
      },
    },
    {
      // the garlic: hung in the storm, charged (a sprite: it squashes when it fires)
      id: 'garlic',
      motion: 'sprite',
      box: { x: GARLIC.x - 70, y: 0, w: 140, h: 130 },
      draw(ctx, r) {
        glowAt(ctx, GARLIC.x, GARLIC.y, 62, '#9ad8ff', 0.4);
        garlic(ctx, r, GARLIC.x, GARLIC.y, GARLIC.r);
      },
    },
    {
      // the lightning: from the garlic down to each foot, and the chain between them
      id: 'bolts',
      motion: 'sprite',
      blend: 'lighter',
      box: { x: 120, y: 30, w: 480, h: 140 },
      draw(ctx, r) {
        bolt(ctx, r, GARLIC.x - 22, GARLIC.y + 20, ...HIT_GARY, { w: 3.2, forks: 2 });
        bolt(ctx, r, GARLIC.x + 22, GARLIC.y + 22, ...HIT_RAY, { w: 3.2, forks: 2 });
        bolt(ctx, r, HIT_GARY[0] + 14, HIT_GARY[1] + 34, HIT_RAY[0] - 14, HIT_RAY[1] + 36, { w: 1.8, forks: 1, amp: 16, glow: 0.7 });
        strike(ctx, r, ...HIT_GARY, 16);
        strike(ctx, r, ...HIT_RAY, 16);
      },
    },
    {
      // the storm's flash: the whole window lit cold for a moment (alpha 0 between flashes)
      id: 'flash',
      motion: 'sprite',
      liveOnly: true,
      blend: 'lighter',
      box: { x: 0, y: 0, w: W, h: 200 },
      draw(ctx) {
        const g = ctx.createRadialGradient(GARLIC.x, GARLIC.y, 10, GARLIC.x, GARLIC.y, 420);
        g.addColorStop(0, rgba('#d8ecff', 0.55));
        g.addColorStop(1, rgba('#6a8aff', 0.08));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, 200);
      },
    },
    { id: 'sparks', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'window' }, 0.06, '#9ab0ff', 0.12, { ...SPLIT, warm: mix(SPLIT.warm, '#c8d8ff', 0.5) }),
  shade: cardVignette({ frame: 'window' }, 0.6, '#06060e'),
};

/** The loop's length (s) and when in it the garlic fires. */
const PERIOD = 3.6;
const FIRE = 2.8;

registerCardScene(ZAP_CARD, (k) => {
  const garlicS = k.sprite('garlic');
  const bolts = k.sprite('bolts');
  const flash = k.sprite('flash');
  garlicS.pivot = [GARLIC.x, GARLIC.y + GARLIC.r];
  let sparksAt: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
  let fired = -1;
  return {
    update(dt, t) {
      const ph = t % PERIOD;
      const n = Math.floor(t / PERIOD);
      // between flashes: the bolts crackle faintly (a live wire), the garlic breathes
      const fl = 0.55 + Math.sin(t * 31) * 0.08 + Math.sin(t * 53) * 0.06;
      const u = ph - FIRE;
      // the shot: a squash and stretch, the bolts flaring twice, the storm flashing with them
      if (u >= 0 && u < 0.6) {
        const sq = Math.sin((u / 0.6) * Math.PI);
        garlicS.scaleX = 1 + sq * 0.12 * Math.cos(u * 18);
        garlicS.scaleY = 1 - sq * 0.12 * Math.cos(u * 18);
        const on = u < 0.08 || (u > 0.16 && u < 0.26) ? 1 : 0.35;
        bolts.alpha = Math.max(fl, on * 1.15);
        flash.alpha = u < 0.08 ? 0.9 : u > 0.16 && u < 0.24 ? 0.5 : 0;
        if (fired !== n) {
          fired = n;
          if (!k.calm)
            for (let i = 0; i < 14; i++) {
              const a = crand() * Math.PI * 2;
              const s = 40 + crand() * 90;
              sparksAt.push({ x: GARLIC.x + Math.cos(a) * GARLIC.r, y: GARLIC.y + Math.sin(a) * GARLIC.r, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + crand() * 0.3 });
            }
        }
      } else {
        garlicS.scaleX = 1 + Math.sin(t * 2.1) * 0.012;
        garlicS.scaleY = 1 - Math.sin(t * 2.1) * 0.012;
        bolts.alpha = fl;
            }
      garlicS.y = Math.sin(t * 1.3) * 1.5;
      for (const p of sparksAt) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 120 * dt;
        p.life -= dt;
      }
      sparksAt = sparksAt.filter((p) => p.life > 0);
    },
    draw(ctx) {
      if (!sparksAt.length) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const p of sparksAt) {
        ctx.fillStyle = rgba(BOLT.body, Math.min(1, p.life * 2));
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },
  };
});
