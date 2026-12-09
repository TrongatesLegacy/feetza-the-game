// Saffron Crown's card (Legendary: full art, layered, tilting). Nonna's back room, her pantry shelves warm in the dark:
// on the checked table a pizza raised on a gold cake stand, and over it, coming down to crown it, the Saffron Crown
// itself (the game's own: a gold band, points of woven saffron threads, a crocus at its brow), blazing, its rays fanning
// out behind. Socks & Sandals Dad gazes up at it. Far to near: the pantry (depth 1), the rays (light: they rock), the
// table, the stand and its pizza, Dad, the crown (a sprite: it hovers, depth 0.1). Crocus petals and saffron threads
// drift down, sparkles turn round the crown.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { fallingLive, liveAll, twinkles } from '../../art/scene/cardLive';
import { SPLIT, glowAt, groundShadow } from '../../art/scene/kit';
import { rays } from '../../art/scene/sky';
import { drawSaffronCrown } from '../../art/perkPropsLegend11';
import { STANCES } from '../../art/style/figure';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, pizzaDisc } from './cardBits';
import { cakeStand } from './cardKitchen';
import { H, TOP, W, checkTable, room, warmSide } from './cardShop';

const STAND = { x: 236, y: 200, w: 170, h: 52 };
const CROWN = { x: 236, y: 74, w: 166 };
const DAD = { x: 398, y: 198, w: 114 };
const SAFFRON = '#e8a020';

/** A crocus petal (purple, its vein darker) or a saffron thread (crimson), falling: drawn at (0, 0). */
function petal(c: CanvasRenderingContext2D, s: number, spin: number): void {
  c.rotate(spin);
  if (s > 7) {
    const w = s * Math.max(0.25, Math.abs(Math.cos(spin * 1.3)));
    c.fillStyle = '#9a5ad8';
    c.beginPath();
    c.ellipse(0, 0, w * 0.4, s * 0.7, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = rgba('#5a2a8a', 0.7);
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(0, -s * 0.6);
    c.lineTo(0, s * 0.6);
    c.stroke();
  } else {
    c.strokeStyle = '#c8281a';
    c.lineWidth = 1.4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-s * 0.7, 0);
    c.quadraticCurveTo(0, s * 0.3, s * 0.7, 0);
    c.stroke();
  }
}

export const SAFFRON_CROWN_CARD: CardSceneSpec = {
  id: 'saffroncrown',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 312, y: 124, r: 100 },
  budget: 4.75 * 1048576,
  layers: [
    {
      // Nonna's pantry: shelves of jars and tins, warm and out of focus
      id: 'room',
      depth: 1,
      draw(ctx) {
        room(ctx, 'nonna', { x: 0, y: 140, w: 640, h: 690 }, '#5a3a3a');
        glowAt(ctx, CROWN.x, CROWN.y, 260, '#ffc860', 0.25);
      },
    },
    {
      // the crown's rays fanning out behind it (light: they rock)
      id: 'rays',
      depth: 0.7,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: CROWN.x - 190, y: CROWN.y - 190, w: 380, h: 330 },
      draw(ctx, r) {
        rays(ctx, r, CROWN.x, CROWN.y - 6, 14, 184, '#ffd070', 0.45, Math.PI * 2, 0);
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        checkTable(ctx, r, STAND.x);
      },
    },
    {
      // the pizza raised on its gold stand, waiting for its crown
      id: 'stand',
      depth: 0.34,
      box: { x: STAND.x - STAND.w * 0.6, y: STAND.y - STAND.h - 50, w: STAND.w * 1.2, h: STAND.h + 62 },
      draw(ctx) {
        const [px, py] = cakeStand(ctx, STAND.x, STAND.y, STAND.w, STAND.h);
        pizzaDisc(ctx, 'margherita', px, py - 6, STAND.w * 0.86, 0.3);
        // the crown's gold light falling on it
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        glowAt(ctx, px, py - 10, STAND.w * 0.5, SAFFRON, 0.3, 0.35);
        ctx.restore();
      },
    },
    {
      // Socks & Sandals Dad on the table, gazing up at it, the crown's light on his near side
      id: 'dad',
      depth: 0.3,
      box: { x: DAD.x - 110, y: 0, w: 220, h: DAD.y + 14 },
      draw(ctx) {
        groundShadow(ctx, DAD.x + 6, DAD.y - 2, DAD.w * 0.44, 6, 0.5);
        footIn(ctx, 'dad', { ...STANCES.awe, tilt: 0.12 }, DAD.x, DAD.y, DAD.w, (c) => {
          warmSide(c, DAD.x - 50, DAD.y - 70, 80, 100, '#ffd890', 0.5);
        }, { rim: { from: [-1, -0.5], col: '#ffe2a0', a: 0.55 } });
      },
    },
    {
      // the Saffron Crown coming down to crown it (a sprite: it hovers)
      id: 'crown',
      depth: 0.1,
      motion: 'sprite',
      box: { x: CROWN.x - CROWN.w * 0.62, y: CROWN.y - CROWN.w * 0.6, w: CROWN.w * 1.24, h: CROWN.w * 1.15 },
      draw(ctx: Ctx) {
        glowAt(ctx, CROWN.x, CROWN.y, CROWN.w * 0.55, SAFFRON, 0.4);
        const img = drawSaffronCrown();
        const h = (CROWN.w * img.height) / img.width;
        ctx.drawImage(img, CROWN.x - CROWN.w / 2, CROWN.y - h * 0.62, CROWN.w, h);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffd8a0', 0.1, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#0a0406', 0.42),
};

registerCardScene(SAFFRON_CROWN_CARD, (k) => {
  const crown = k.sprite('crown');
  const ray = k.sprite('rays');
  ray.pivot = [CROWN.x, CROWN.y - 6];
  const fx = liveAll(
    twinkles({ x: CROWN.x, y: CROWN.y - 10, rx: 90, ry: 50, every: [0.15, 0.35], size: [3, 6.5], follow: () => [crown.x, crown.y] }),
    fallingLive({ box: { x: CROWN.x - 160, y: 20, w: 320, h: 170 }, n: 12, v: [16, 30], size: [4, 11], fade: 0.25, draw: petal }),
  );
  return {
    update(dt, t) {
      crown.y = Math.sin(t * 1.2) * 6 - 2;
      crown.rotation = Math.sin(t * 0.8) * 0.025;
      ray.rotation = Math.sin(t * 0.35) * 0.07;
      ray.alpha = 0.85 + Math.sin(t * 1.6) * 0.12;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
