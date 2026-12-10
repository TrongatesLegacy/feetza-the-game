// All In's card (Legendary: full art, layered, tilting). The Devil's parlour (cardParlour.ts) as a card room: under a
// green-shaded lamp every tip you own is pushed into the middle of the baize in one heap, two red dice tumble over it
// both showing six, and the bet comes off: Hairy Harold takes a critical smack, a gold crit star bursting on his
// instep (harder smacks and more crits; fewer coins). Far to near: the wall (depth 1), the lamp (a sprite: it
// sways), the table, the heap, Harold (depth 0.3), the crit (a sprite of light: it flares), the dice (a sprite: they
// tumble). Twinkles off the heap.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { liveAll, twinkles } from '../../art/scene/cardLive';
import { strike } from '../../art/scene/fx';
import { SPLIT, glowAt, groundShadow } from '../../art/scene/kit';
import { pendantLamp } from '../../art/scene/props';
import { coin, coinPile, goldStar } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import { registerCardScene } from '../../game/cardArt';
import { footIn, jolt, patch } from './cardBits';
import { H, TOP, W, dealTable, die, parlour } from './cardParlour';
import { warmSide } from './cardShop';

const LAMP = { x: 236, y: 46 };
const HEAP = { x: 214, y: 200, w: 170, h: 62 };
const HAROLD = { x: 404, y: 198, w: 128 };
const HIT: [number, number] = [384, 128];
const DICE = { x: 244, y: 84 };
const GOLD = '#ffd040';

export const ALL_IN_CARD: CardSceneSpec = {
  id: 'allin',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 316, y: 128, r: 104 },
  budget: 4.75 * 1048576,
  layers: [
    {
      id: 'wall',
      depth: 1,
      draw(ctx, r) {
        parlour(ctx, r, { lit: [LAMP.x, 150], glow: '#ffd890', glowA: 0.26, paper: '#2e1418' });
      },
    },
    {
      // the card-room lamp over the table (a sprite: it sways on its cord)
      id: 'lamp',
      depth: 0.75,
      motion: 'sprite',
      box: { x: LAMP.x - 140, y: -30, w: 280, h: 200 },
      draw(ctx) {
        pendantLamp(ctx, LAMP.x, -30, LAMP.y, '#1e5a3a', { lit: 1, w: 120, depth: 0.1, glow: true });
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        dealTable(ctx, r, LAMP.x, { cloth: '#1c5a3a' });
      },
    },
    {
      // every tip pushed in: the heap, and a few coins sliding in after it
      id: 'heap',
      depth: 0.34,
      box: { x: 40, y: 110, w: 320, h: 110 },
      draw(ctx, r) {
        groundShadow(ctx, HEAP.x + 6, HEAP.y - 2, HEAP.w * 0.56, 9, 0.6);
        coinPile(ctx, r, HEAP.x, HEAP.y, HEAP.w, HEAP.h, 13);
        for (const [x, y, t] of [
          [96, 202, 1.1],
          [318, 204, 1.2],
          [74, 196, 1.25],
        ] as const)
          coin(ctx, x, y, 11, { turn: t, rot: 0.2 });
        glowAt(ctx, HEAP.x, HEAP.y - HEAP.h * 0.6, 110, '#ffe8a0', 0.18);
      },
    },
    {
      // Hairy Harold, smacked: struck rigid, the crit's gold light on him
      id: 'harold',
      depth: 0.3,
      box: { x: HAROLD.x - 130, y: 0, w: 270, h: HAROLD.y + 14 },
      draw(ctx) {
        groundShadow(ctx, HAROLD.x + 8, HAROLD.y - 2, HAROLD.w * 0.46, 7, 0.6);
        footIn(ctx, 'harold', { ...STANCES.struck, tilt: 0.16 }, HAROLD.x, HAROLD.y, HAROLD.w, (c) => {
          patch(c, HIT[0], HIT[1] + 4, 60, 46, '#fff0b0', 0.5);
          warmSide(c, HAROLD.x + 66, HAROLD.y - 40, 70, 110, '#0a0406', 0.4);
        }, { rim: { from: [-1, -0.5], col: '#fff0c0', a: 0.7 } });
        jolt(ctx, HAROLD.x + 80, HAROLD.y - 64, 18, -0.2, 3, '#fff0c0');
      },
    },
    {
      // the crit: a gold star bursting on his instep (light: it flares)
      id: 'crit',
      depth: 0.24,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: HIT[0] - 70, y: HIT[1] - 70, w: 140, h: 140 },
      draw(ctx, r) {
        strike(ctx, r, ...HIT, 30, { glow: GOLD, body: '#fff0a0', core: '#ffffff' });
        goldStar(ctx, HIT[0], HIT[1], 24, 0.2);
      },
    },
    {
      // the dice, tumbling, both sixes (a sprite: they turn and bob)
      id: 'dice',
      depth: 0.18,
      motion: 'sprite',
      box: { x: DICE.x - 70, y: DICE.y - 60, w: 150, h: 120 },
      draw(ctx) {
        glowAt(ctx, DICE.x, DICE.y, 70, '#ff6a5a', 0.15);
        die(ctx, DICE.x - 30, DICE.y + 8, 34, -0.35, [2, 6, 4]);
        die(ctx, DICE.x + 30, DICE.y - 14, 30, 0.42, [6, 3, 5]);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.03, '#ffe0b0', 0.08, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.62, '#06040a', 0.42),
};

registerCardScene(ALL_IN_CARD, (k) => {
  const lamp = k.sprite('lamp');
  const dice = k.sprite('dice');
  const crit = k.sprite('crit');
  lamp.pivot = [LAMP.x, -30];
  dice.pivot = [DICE.x, DICE.y];
  crit.pivot = [...HIT];
  const fx = liveAll(twinkles({ x: HEAP.x, y: HEAP.y - HEAP.h * 0.55, rx: 70, ry: 26, every: [0.15, 0.35], size: [3, 7] }));
  return {
    update(dt, t) {
      lamp.rotation = Math.sin(t * 0.9) * 0.03;
      dice.y = Math.sin(t * 1.7) * 5;
      dice.rotation = Math.sin(t * 1.1) * 0.06;
      const p = Math.sin(t * 3) * 0.5 + 0.5;
      crit.scaleX = 0.9 + p * 0.15;
      crit.scaleY = 0.9 + p * 0.15;
      crit.alpha = 0.75 + p * 0.25;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
