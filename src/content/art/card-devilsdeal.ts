// Devil's Deal's card (Legendary: full art, layered, tilting). The Devil's parlour (cardParlour.ts): across the baize
// table the Devil is a shape in the dark, horns and burning eyes, and between his candles the contract hangs in the
// air, "×2" at its head, its signature burning red where the quill has just signed it; and what it costs stands
// beside it, Magma Toes on the cloth wrapped in the Devil's red, tougher and quicker for the bargain (double damage;
// the feet have more health and move faster). Far to near: the wall (depth 1), the Devil (a sprite: he breathes),
// the candles, the table, Magma Toes (depth 0.3), the contract and the quill (a sprite: it floats), the curtains.
// The eyes narrow and burn, the signature glows, embers drift up off the foot.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, liveAll, twinkles } from '../../art/scene/cardLive';
import { SPLIT, glowAt, groundShadow } from '../../art/scene/kit';
import { STANCES } from '../../art/style/figure';
import { mix } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, jolt } from './cardBits';
import { H, TOP, W, candleBox, candlestick, contract, dealTable, devilShade, hellGlow, parlour, quill } from './cardParlour';
import { warmSide } from './cardShop';

const DEVIL = { x: 196, y: 108, s: 170 };
const DEAL = { x: 300, y: 118, w: 86, h: 112, rot: 0.1 };
const LAVA = { x: 404, y: 198, w: 126 };
const RED = '#ff3a1a';

export const DEVILS_DEAL_CARD: CardSceneSpec = {
  id: 'devilsdeal',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 330, y: 124, r: 100 },
  budget: 5.25 * 1048576,
  layers: [
    {
      id: 'wall',
      depth: 1,
      draw(ctx, r) {
        parlour(ctx, r, { lit: [DEVIL.x, 150], glow: '#ff5a2a', glowA: 0.32 });
      },
    },
    {
      // the Devil across the table (a sprite: he breathes, leans in)
      id: 'devil',
      depth: 0.8,
      motion: 'sprite',
      box: { x: DEVIL.x - 190, y: 0, w: 380, h: TOP + 10 },
      draw(ctx) {
        hellGlow(ctx, DEVIL.x, TOP, 220, 0.3, RED);
        devilShade(ctx, DEVIL.x, DEVIL.y, DEVIL.s);
      },
    },
    {
      id: 'candleL',
      depth: 0.5,
      box: candleBox(74, 196, 54),
      draw(ctx) {
        candlestick(ctx, 74, 196, 54);
      },
    },
    {
      id: 'candleR',
      depth: 0.5,
      box: candleBox(508, 194, 48),
      draw(ctx) {
        candlestick(ctx, 508, 194, 48);
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        dealTable(ctx, r, DEAL.x, { cloth: '#3a0a12', glow: '#ff8a50' });
      },
    },
    {
      // Magma Toes, made tougher and quicker by the deal: wrapped in the Devil's red, embers off him
      id: 'lava',
      depth: 0.3,
      box: { x: LAVA.x - 120, y: 0, w: 260, h: LAVA.y + 14 },
      draw(ctx) {
        groundShadow(ctx, LAVA.x + 6, LAVA.y - 1, LAVA.w * 0.44, 6, 0.6);
        footIn(ctx, 'lava', { ...STANCES.poised, lift: 10, tilt: -0.06 }, LAVA.x, LAVA.y, LAVA.w, (c) => {
          warmSide(c, LAVA.x - 50, LAVA.y - 70, 90, 100, '#ffb070', 0.4);
          warmSide(c, LAVA.x + 70, LAVA.y - 50, 70, 110, '#120206', 0.4);
        }, { rim: { from: [-1, -0.4], col: '#ffc080', a: 0.75 }, glow: { col: RED, a: 0.55, r: 16 } });
        jolt(ctx, LAVA.x + 76, LAVA.y - 90, 16, -0.15, 3, '#ff9a6a');
      },
    },
    {
      // the contract hanging in the air, just signed, and the quill (a sprite: it floats)
      id: 'deal',
      depth: 0.22,
      motion: 'sprite',
      box: { x: DEAL.x - 80, y: DEAL.y - 92, w: 190, h: 190 },
      draw(ctx, r) {
        glowAt(ctx, DEAL.x, DEAL.y, 90, '#ffb060', 0.22);
        contract(ctx, r, DEAL.x, DEAL.y, DEAL.w, DEAL.h, DEAL.rot, { title: '×2', burn: 1, sig: '#ff4a1a' });
        quill(ctx, DEAL.x + 6, DEAL.y + 44, 70, -1.05, '#1a1014', RED);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.03, '#ffb090', 0.1, { ...SPLIT, cool: mix(SPLIT.cool, '#5a1a3a', 0.5) }),
  shade: cardVignette({ frame: 'full' }, 0.62, '#08020a', 0.42),
};

registerCardScene(DEVILS_DEAL_CARD, (k) => {
  const devil = k.sprite('devil');
  const deal = k.sprite('deal');
  devil.pivot = [DEVIL.x, TOP];
  deal.pivot = [DEAL.x, DEAL.y];
  const fx = liveAll(
    embersLive({ x: LAVA.x, y: LAVA.y - 30, w: 90, h: 150, n: 14, col: RED }),
    twinkles({ x: DEAL.x - 10, y: DEAL.y + 44, rx: 36, ry: 10, every: [0.2, 0.45], size: [3, 6], col: '#ffd0a0' }),
  );
  return {
    update(dt, t) {
      devil.scaleX = 1 + Math.sin(t * 0.9) * 0.012;
      devil.scaleY = 1 + Math.sin(t * 0.9) * 0.018;
      devil.alpha = 0.92 + Math.sin(t * 2.1) * 0.08;
      deal.y = Math.sin(t * 1.3) * 4;
      deal.rotation = Math.sin(t * 0.8) * 0.03;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
