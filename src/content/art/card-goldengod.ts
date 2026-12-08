// Golden God's card (Legendary: full art, layered, tilting). The Golden Foot enthroned: on a marble plinth with gold
// trim, a gold laurel wreath round its ankle, heaps of tips piled at its feet, a halo of gold rays behind it and red
// velvet swagged over it all, a shower of coins falling through the light. Far to near: the room and the velvet
// (depth 1), the rays (a sprite: they rock), the plinth, the Golden Foot and its wreath, the heaps (depth 0.2), the
// falling coins (live).

import { CARD_LINE, type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { fallingLive, liveAll, twinkles } from '../../art/scene/cardLive';
import { type R, SPLIT, glowAt, groundShadow } from '../../art/scene/kit';
import { drape } from '../../art/scene/props';
import { rays } from '../../art/scene/sky';
import { GOLD_COL, coin, coinPile, goldSolid } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import type { Ctx } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn } from './cardBits';
import { H, W, checkFloor, plinth, room, warmSide } from './cardShop';

const X = 280;
const TOPY = 198;
const FOOT = { x: X, y: TOPY - 6, w: 118 };
const HALO = { x: X, y: 104 };

/** A gold laurel wreath round (x, y), `rx` × `ry`: two branches of leaves meeting at the front, a ribbon tie. */
function laurel(ctx: Ctx, r: R, x: number, y: number, rx: number, ry: number, front: boolean): void {
  // front: only the leaves on the near half of the ring (the far half is drawn behind the leg)
  const n = 11;
  for (const side of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      // from the back (t 0) round to the front (t 1)
      const a = Math.PI * 1.5 + side * t * Math.PI;
      const near = Math.sin(a) > -0.05;
      if (near !== front) continue;
      const lx = x + Math.cos(a) * rx;
      const ly = y + Math.sin(a) * ry;
      const ang = a + side * Math.PI * 0.5 + (r() - 0.5) * 0.3;
      const leaf = (c: Ctx) => {
        c.beginPath();
        c.ellipse(lx, ly, 12, 4.6, ang, 0, Math.PI * 2);
      };
      goldSolid(ctx, leaf, { x: lx - 12, y: ly - 12, w: 24, h: 24 }, { line: 1, polish: 0.3, base: i % 2 ? GOLD_COL.body : '#d89a2a' });
    }
  }
  if (front) {
    // the ribbon tied at the front
    ctx.fillStyle = '#b81e2e';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x, y + ry);
      ctx.lineTo(x + s * 10, y + ry + 16);
      ctx.lineTo(x + s * 4, y + ry + 14);
      ctx.lineTo(x + s * 2, y + ry + 20);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(x, y + ry, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Red velvet swagged across the top and down the sides, gold-fringed. */
function swag(ctx: Ctx, side: -1 | 1): void {
  const x0 = side < 0 ? -20 : W + 20;
  const x1 = side < 0 ? 140 : W - 140;
  const path = (c: Ctx) => {
    c.beginPath();
    c.moveTo(x0, -10);
    c.lineTo(W / 2 + side * 10, -10);
    c.quadraticCurveTo((x1 + W / 2) / 2, 60, x1, 40);
    c.quadraticCurveTo(x1 - side * 30, 160, x1 - side * 60, H + 10);
    c.lineTo(x0, H + 10);
    c.closePath();
  };
  drape(ctx, path, { x: Math.min(x0, W / 2) - 10, y: -10, w: Math.abs(W / 2 - x0) + 20, h: H + 20 }, '#7a1020', { fold: 16, depth: 0.9, phase: side < 0 ? 0.4 : 1.9, gather: [x1, 40, 0.7] });
  ctx.strokeStyle = GOLD_COL.body;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(W / 2 + side * 10, -6);
  ctx.quadraticCurveTo((x1 + W / 2) / 2, 64, x1, 44);
  ctx.stroke();
  ctx.strokeStyle = '#2a0408';
  ctx.lineWidth = CARD_LINE;
  path(ctx);
  ctx.stroke();
}

export const GOLDEN_GOD_CARD: CardSceneSpec = {
  id: 'goldengod',
  frame: 'full',
  motion: 'tilt',
  focus: { x: X, y: 118, r: 74 },
  budget: 4.25 * 1048576,
  layers: [
    {
      // a hall of the Trattoria, dark, the floor far below the plinth
      id: 'room',
      depth: 1,
      draw(ctx, r) {
        room(ctx, 'trattoria', { x: 1000, y: 30, w: 640, h: 690 }, '#3a2434');
        glowAt(ctx, HALO.x, HALO.y, 240, '#ffc860', 0.25, 0.9);
        checkFloor(ctx, r, 330, X);
      },
    },
    {
      // the halo: gold rays behind the statue (a sprite of light: it rocks)
      id: 'halo',
      depth: 0.75,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: HALO.x - 200, y: HALO.y - 200, w: 400, h: 400 },
      draw(ctx, r) {
        rays(ctx, r, HALO.x, HALO.y, 18, 200, '#ffd860', 0.55, Math.PI * 2, 0);
        glowAt(ctx, HALO.x, HALO.y, 90, '#fff0b0', 0.35);
      },
    },
    {
      // the velvet swagged over it all
      id: 'velvet',
      depth: 0.6,
      draw(ctx) {
        swag(ctx, -1);
        swag(ctx, 1);
      },
    },
    {
      // the plinth, and the Golden Foot on it in its wreath
      id: 'statue',
      depth: 0.35,
      box: { x: X - 120, y: 0, w: 240, h: 340 },
      draw(ctx, r) {
        plinth(ctx, r, X, 330, 150, 128);
        groundShadow(ctx, X + 10, TOPY, 70, 8, 0.6);
        laurel(ctx, r, X, 62, 50, 13, false);
        footIn(ctx, 'golden', STANCES.rest, FOOT.x, FOOT.y, FOOT.w, (c) => {
          warmSide(c, X - 50, 80, 80, 110, '#fff4c8', 0.45);
          warmSide(c, X + 60, 150, 60, 90, '#ff9a30', 0.25);
        });
        laurel(ctx, r, X, 62, 50, 13, true);
      },
    },
    {
      // heaps of tips at its feet
      id: 'heaps',
      depth: 0.22,
      box: { x: X - 140, y: TOPY - 50, w: 280, h: 70 },
      draw(ctx, r) {
        coinPile(ctx, r, X - 92, TOPY + 6, 74, 34, 8);
        coinPile(ctx, r, X + 96, TOPY + 8, 66, 28, 8);
        coin(ctx, X - 40, TOPY + 6, 8, { turn: 1.2 });
        coin(ctx, X + 44, TOPY + 4, 7, { turn: 1.1, rot: 0.3 });
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffd8a0', 0.12, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#0a0406', 0.42),
};

registerCardScene(GOLDEN_GOD_CARD, (k) => {
  const halo = k.sprite('halo');
  halo.pivot = [HALO.x, HALO.y];
  const fx = liveAll(
    fallingLive({ box: { x: 120, y: -20, w: 320, h: 230 }, n: 12, v: [50, 90], size: [5, 8], draw: (c, s, spin) => coin(c, 0, 0, s, { turn: Math.abs(Math.sin(spin)) * 1.3 + 0.1, rot: spin * 0.3 }) }),
    twinkles({ x: X, y: 110, rx: 60, ry: 80, every: [0.12, 0.3], size: [3, 7] }),
  );
  return {
    update(dt, t) {
      // (it rocks rather than turns: its upper rays are cut where the frame starts, and a full turn would swing the cut
      // ends into view)
      halo.rotation = Math.sin(t * 0.5) * 0.05;
      halo.alpha = 0.85 + Math.sin(t * 1.7) * 0.12;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
