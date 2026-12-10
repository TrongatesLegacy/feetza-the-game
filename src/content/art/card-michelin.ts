// Michelin Star's card (Legendary: full art, layered, tilting). The Trattoria's best table, laid in white linen by
// candlelight, a perfect pizza on its gold-rimmed plate: over it blazes a great faceted gold star, its rays fanning
// out, and one of its beams strikes Garlic Gary as he comes down, a star-shaped burst of a critical hit on his toes and
// a gold ring round it (harder hits, more crits, a wider reach). Far to near: the dining room (depth 1), the rays, the
// linen table, the candles and the plate, Gary and the burst, the star (depth 0.1). The star rocks and bobs, its rays
// rock, the candles flicker, sparkles fly off the star.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { liveAll, twinkles } from '../../art/scene/cardLive';
import { shockRing, sparks, sting } from '../../art/scene/fx';
import { SPLIT, glowAt, groundShadow, solid } from '../../art/scene/kit';
import { candle, flameShape } from '../../art/scene/props';
import { rays } from '../../art/scene/sky';
import { goldStar } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { crand } from '../../systems/cosmeticRandom';
import { footIn, patch, pizzaOnTable } from './cardBits';
import { plate } from './cardKitchen';
import { H, TOP, W, checkTable, room, wallGlow, warmSide } from './cardShop';

const STAR = { x: 214, y: 84, r: 52 };
const GARY = { x: 382, y: 198, w: 124 };
const HIT = { x: 352, y: 138 };
const PLATE = { x: 214, y: 194, w: 150 };
const CANDLES: [number, number, number][] = [
  [86, 190, 40],
  [320, 176, 30],
];

export const MICHELIN_CARD: CardSceneSpec = {
  id: 'michelin',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 310, y: 122, r: 100 },
  budget: 5.25 * 1048576,
  // (its light tablecloth behind the text: a slightly stronger scrim)
  scrim: 1.15,
  layers: [
    {
      // the dining room by night, dark and out of focus
      id: 'room',
      depth: 1,
      draw(ctx) {
        room(ctx, 'trattoria', { x: 1240, y: 260, w: 640, h: 690 }, '#3a2a3a');
        wallGlow(ctx, STAR.x, STAR.y, 240, '#ffd870', 0.28);
      },
    },
    {
      // the star's rays (light: they rock)
      id: 'rays',
      depth: 0.7,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: STAR.x - 190, y: STAR.y - 190, w: 380, h: 380 },
      draw(ctx, r) {
        rays(ctx, r, STAR.x, STAR.y, 16, 186, '#ffe08a', 0.4, Math.PI * 2, 0);
      },
    },
    {
      // the best table: white linen, faintly checked
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        checkTable(ctx, r, STAR.x, { a: '#d8d0c4', b: '#faf6ee' });
      },
    },
    {
      // the candles and the plate with its perfect pizza
      id: 'plate',
      depth: 0.36,
      box: { x: 40, y: 100, w: 330, h: 120 },
      draw(ctx) {
        for (const [x, y, h] of CANDLES) {
          solid(ctx, (c) => {
            c.beginPath();
            c.ellipse(x, y, 13, 4.5, 0, 0, Math.PI * 2);
          }, { x: x - 13, y: y - 5, w: 26, h: 10 }, 'chrome', '#d8d4d0', { line: 1.4, depth: 0 });
          candle(ctx, x, y - 2, h);
        }
        plate(ctx, PLATE.x, PLATE.y, PLATE.w, 0.3);
        pizzaOnTable(ctx, 'margherita', PLATE.x, PLATE.y - 2, PLATE.w * 0.62, 0.3);
      },
    },
    {
      // Garlic Gary coming down, struck by the star's beam: a critical hit on his toes
      id: 'gary',
      depth: 0.3,
      box: { x: GARY.x - 120, y: 0, w: 250, h: GARY.y + 14 },
      draw(ctx) {
        groundShadow(ctx, GARY.x + 8, GARY.y - 2, GARY.w * 0.44, 6, 0.5);
        footIn(ctx, 'garlicgary', { ...STANCES.struck, tilt: 0.12 }, GARY.x, GARY.y, GARY.w, (c) => {
          warmSide(c, GARY.x - 50, GARY.y - 70, 80, 100, '#ffe6a0', 0.3);
          patch(c, HIT.x + 10, HIT.y, 40, 26, '#ffb020', 0.25);
          // (his far side in shade, so the pale foot holds its shape against the linen)
          warmSide(c, GARY.x + 56, GARY.y - 60, 70, 110, '#4a3020', 0.4);
        }, { rim: { from: [-1, -0.6], col: '#ffe8a0', a: 0.55 } });
        goldStar(ctx, HIT.x - 2, HIT.y - 2, 12, 0.3);
      },
    },
    {
      // the beam down from the star onto him, the crit's star-shaped burst and its ring (light: it pulses)
      id: 'hit',
      depth: 0.22,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: STAR.x, y: STAR.y - 30, w: GARY.x + 100 - STAR.x, h: GARY.y + 50 - STAR.y },
      draw(ctx, r) {
        const g = ctx.createLinearGradient(STAR.x, STAR.y, HIT.x, HIT.y);
        g.addColorStop(0, rgba('#fff0b0', 0.05));
        g.addColorStop(1, rgba('#fff0b0', 0.55));
        ctx.strokeStyle = g;
        ctx.lineCap = 'round';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(STAR.x + 30, STAR.y + 14);
        ctx.lineTo(HIT.x, HIT.y);
        ctx.stroke();
        shockRing(ctx, HIT.x + 6, GARY.y - 4, 70, 14, '#ffd23f', 0.6);
        sting(ctx, r, HIT.x, HIT.y, 26, '#ffe066');
        sparks(ctx, r, HIT.x, HIT.y, 12, 56, '#fff0a0', 1.6);
      },
    },
    {
      // the star itself (a sprite: it turns and bobs)
      id: 'star',
      depth: 0.1,
      motion: 'sprite',
      box: { x: STAR.x - STAR.r - 30, y: STAR.y - STAR.r - 30, w: STAR.r * 2 + 60, h: STAR.r * 2 + 60 },
      draw(ctx) {
        glowAt(ctx, STAR.x, STAR.y, STAR.r * 1.5, '#ffd040', 0.5);
        goldStar(ctx, STAR.x, STAR.y, STAR.r, 0);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffd8a0', 0.1, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.6, '#0a0406', 0.42),
};

registerCardScene(MICHELIN_CARD, (k) => {
  const star = k.sprite('star');
  const ray = k.sprite('rays');
  const hit = k.sprite('hit');
  star.pivot = [STAR.x, STAR.y];
  ray.pivot = [STAR.x, STAR.y];
  const fx = liveAll(twinkles({ x: STAR.x, y: STAR.y, rx: 80, ry: 80, every: [0.15, 0.35], size: [3, 7], follow: () => [star.x, star.y] }));
  const ph = CANDLES.map(() => crand() * 6);
  return {
    update(dt, t) {
      star.y = Math.sin(t * 1.3) * 5;
      star.rotation = Math.sin(t * 0.7) * 0.12;
      ray.rotation = Math.sin(t * 0.4) * 0.06;
      ray.alpha = 0.85 + Math.sin(t * 1.9) * 0.12;
      hit.alpha = 0.8 + Math.sin(t * 4.2) * 0.2;
      fx.update(dt, k.calm);
    },
    draw(ctx: Ctx, t) {
      CANDLES.forEach(([x, y, h], i) => {
        const f = Math.sin(t * 9 + ph[i]) * 0.5 + Math.sin(t * 13.7 + ph[i]) * 0.5;
        glowAt(ctx, x, y - h - 14, 22 + f * 4, '#ffb04a', 0.16 + f * 0.05);
        flameShape(ctx, x + f * 0.8, y - h - 5, 8, 20 + f * 3, ['#ff7a1a', '#ffc23a', '#fff6d0'], f * 0.08);
      });
      fx.draw(ctx, t);
    },
  };
});
