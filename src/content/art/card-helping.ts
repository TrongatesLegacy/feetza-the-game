// Second Helping's card (Legendary: full art, layered, tilting). A Trattoria table under its lamp after the rush: the
// last pizza half eaten on its board, and sliding in beside it on the baker's wooden peel, a brand-new one, straight
// from the oven, steaming, golden light on it. Hairy Harold, on the table, rocks back at the sight of seconds. Far to
// near: the dining room (depth 1), the table, the eaten pizza, Harold, the new pizza on its peel (a sprite: it slides
// in and settles, depth 0.15). Steam curls off it, sparkles glint on it.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { liveAll, twinkles } from '../../art/scene/cardLive';
import { steam } from '../../art/scene/fx';
import { SPLIT, glowAt, groundShadow } from '../../art/scene/kit';
import { STANCES } from '../../art/style/figure';
import { rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, pizzaDisc } from './cardBits';
import { peel, pizzaCut } from './cardKitchen';
import { H, TOP, W, checkTable, room, wallGlow, warmSide } from './cardShop';

const OLD = { x: 330, y: 194, w: 132 };
const NEW = { x: 232, y: 146, w: 150 };
const HAROLD = { x: 402, y: 198, w: 108 };

export const HELPING_CARD: CardSceneSpec = {
  id: 'helping',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 316, y: 132, r: 96 },
  budget: 4.75 * 1048576,
  layers: [
    {
      // the dining room past the tables: its arched window and the oven's corner, dark and out of focus
      id: 'room',
      depth: 1,
      draw(ctx) {
        room(ctx, 'trattoria', { x: 1060, y: 330, w: 620, h: 665 }, '#5a3a44');
        wallGlow(ctx, NEW.x, 90, 230, '#ffd890', 0.24);
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        checkTable(ctx, r, NEW.x);
      },
    },
    {
      // the last pizza on its board, two slices left of it
      id: 'old',
      depth: 0.36,
      box: { x: OLD.x - OLD.w * 0.62, y: OLD.y - 50, w: OLD.w * 1.24, h: 80 },
      draw(ctx) {
        groundShadow(ctx, OLD.x + 10, OLD.y + 12, OLD.w * 0.56, 10, 0.55);
        ctx.fillStyle = '#9a6234';
        ctx.beginPath();
        ctx.ellipse(OLD.x, OLD.y + 5, OLD.w * 0.56, OLD.w * 0.3 * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = rgba('#3a1a08', 0.7);
        ctx.lineWidth = 1.6;
        ctx.stroke();
        pizzaCut(ctx, 'margherita', OLD.x, OLD.y, OLD.w, 0.3, [[-2.3, -0.5]]);
        // crumbs on the bare board
        ctx.fillStyle = rgba('#d8a050', 0.8);
        for (const [dx, dy] of [
          [-40, -4],
          [-22, 8],
          [-50, 10],
          [-12, -10],
          [10, 12],
        ])
          ctx.fillRect(OLD.x + dx, OLD.y + dy, 2.2, 1.6);
      },
    },
    {
      // Hairy Harold on the table, rocked back at the sight of it, the new pizza's glow on his near side
      id: 'harold',
      depth: 0.33,
      box: { x: HAROLD.x - 110, y: 0, w: 220, h: HAROLD.y + 14 },
      draw(ctx) {
        groundShadow(ctx, HAROLD.x + 8, HAROLD.y - 2, HAROLD.w * 0.46, 6, 0.55);
        footIn(ctx, 'harold', { ...STANCES.awe, tilt: 0.12 }, HAROLD.x, HAROLD.y, HAROLD.w, (c) => {
          warmSide(c, HAROLD.x - 50, HAROLD.y - 60, 80, 100, '#ffd8a0', 0.5);
        }, { rim: { from: [-1, -0.3], col: '#ffd890', a: 0.5 } });
      },
    },
    {
      // the new pizza on the peel, coming in from the kitchen (a sprite: it slides in and settles)
      id: 'new',
      depth: 0.15,
      motion: 'sprite',
      box: { x: -20, y: 20, w: NEW.x + 130, h: 210 },
      draw(ctx, r) {
        glowAt(ctx, NEW.x, NEW.y - 6, NEW.w * 0.8, '#ffd070', 0.35, 0.5);
        peel(ctx, r, NEW.x, NEW.y + 8, NEW.w * 1.16, Math.PI + 0.42, 220);
        pizzaDisc(ctx, 'pepperoni', NEW.x, NEW.y, NEW.w, 0.33);
        // fresh from the oven: the light catching the cheese, a little glow over it
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        glowAt(ctx, NEW.x - 30, NEW.y - 10, 50, '#fff0c0', 0.3, 0.4);
        ctx.restore();
        steam(ctx, r, NEW.x, NEW.y - 18, 70, 80, 0.4);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffd8a0', 0.1, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#0a0406', 0.42),
};

registerCardScene(HELPING_CARD, (k) => {
  const pie = k.sprite('new');
  const fx = liveAll(twinkles({ x: NEW.x, y: NEW.y - 4, rx: 64, ry: 22, every: [0.2, 0.5], size: [3, 6], follow: () => [pie.x, pie.y] }));
  return {
    update(dt, t) {
      // sliding in, settling, and back out a touch: a slow ease along the peel's line
      const s = Math.sin(t * 0.9);
      pie.x = -s * 8;
      pie.y = -s * 2.6 - Math.abs(Math.sin(t * 1.8)) * 1.5;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});

