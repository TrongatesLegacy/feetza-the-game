// Midas' Curse's card (Legendary: full art, layered, tilting). Looking up through the Devil's parlour (cardParlour.ts)
// gone sickly: King Midas' crown hangs high in a green curse smoke, molten gold dripping off its points all the way
// down the card, and everything under it is turning to gold, both sides of the bargain: Tattoo Tony, gold from the
// toes up (a kill may turn to gold), and at the bottom a heap of what it caught, the baker's peel standing in it
// solid gold, too heavy to swing (weaker smacks), a gilded pizza, coins. Far to near: the wall and the curse smoke
// (depth 1 and 0.8), the crown (a sprite: it bobs), Tony (depth 0.35), the heap and the gold peel (depth 0.2). Drips
// of gold fall, the gold glitters.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { fallingLive, liveAll, twinkles } from '../../art/scene/cardLive';
import { SPLIT, glowAt, groundShadow } from '../../art/scene/kit';
import { coin, gild } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, pizzaDisc } from './cardBits';
import { peel } from './cardKitchen';
import { crown } from './card-midas';
import { H, W, gilded, parlour, wisps } from './cardParlour';
import { warmSide } from './cardShop';

const CROWN = { x: 210, y: 150, w: 156 };
const TONY = { x: 396, y: 318, w: 170 };
/** Where the gold has reached on him (a line across the foot: gold below it). */
const EDGE = 250;
const HEAP = { x: 150, y: 440 };
const CURSE = '#7ad04a';

/** A drop of molten gold (falling: a bead with a tail above it). */
function drip(c: Ctx, x: number, y: number, s: number): void {
  const g = c.createLinearGradient(x - s, y - s * 2, x + s, y + s);
  g.addColorStop(0, '#fff2b0');
  g.addColorStop(0.5, '#f0b030');
  g.addColorStop(1, '#8a4a08');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(x, y - s * 2.6);
  c.quadraticCurveTo(x + s, y - s * 0.4, x + s, y);
  c.arc(x, y, s, 0, Math.PI);
  c.quadraticCurveTo(x - s, y - s * 0.4, x, y - s * 2.6);
  c.fill();
  c.fillStyle = rgba('#ffffff', 0.8);
  c.beginPath();
  c.arc(x - s * 0.35, y - s * 0.2, s * 0.28, 0, Math.PI * 2);
  c.fill();
}

export const MIDAS_CURSE_CARD: CardSceneSpec = {
  id: 'midascurse',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 300, y: 250, r: 150 },
  budget: 5 * 1048576,
  // (its gold coins shine behind the text: a stronger scrim)
  scrim: 1.3,
  layers: [
    {
      id: 'wall',
      depth: 1,
      draw(ctx, r) {
        parlour(ctx, r, { lit: [CROWN.x, 200], glow: '#c8d060', glowA: 0.24, paper: '#26220e', rail: null });
        // the gold's light pooling up from the heap below
        glowAt(ctx, HEAP.x + 60, H, 320, '#ffc040', 0.35, 0.6);
      },
    },
    {
      // the curse's green smoke rising round the crown (a sprite: it breathes)
      id: 'smoke',
      depth: 0.8,
      motion: 'sprite',
      box: { x: -24, y: -24, w: W + 48, h: 360 },
      draw(ctx, r) {
        glowAt(ctx, CROWN.x, CROWN.y, 200, CURSE, 0.22);
        wisps(ctx, r, CROWN.x, CROWN.y + 110, 150, 240, mix(CURSE, '#ffffff', 0.15), 14, 0.42);
      },
    },
    {
      // the crown high over everything, dripping gold (a sprite: it bobs)
      id: 'crown',
      depth: 0.6,
      motion: 'sprite',
      box: { x: CROWN.x - 120, y: CROWN.y - 140, w: 240, h: 210 },
      draw(ctx) {
        glowAt(ctx, CROWN.x, CROWN.y - 36, 110, '#ffe090', 0.32);
        ctx.save();
        ctx.translate(CROWN.x, CROWN.y);
        ctx.rotate(-0.12);
        ctx.translate(-CROWN.x, -CROWN.y);
        crown(ctx, CROWN.x, CROWN.y, CROWN.w);
        ctx.restore();
        for (const [dx, dy, s] of [
          [-58, 22, 6],
          [-12, 34, 7],
          [40, 22, 5.6],
          [70, 12, 5],
        ] as const)
          drip(ctx, CROWN.x + dx, CROWN.y + dy, s);
      },
    },
    {
      // Tattoo Tony, gold from the toes up
      id: 'tony',
      depth: 0.35,
      box: { x: TONY.x - 150, y: -24, w: 300, h: TONY.y + 30 },
      draw(ctx) {
        groundShadow(ctx, TONY.x + 8, TONY.y - 2, TONY.w * 0.46, 9, 0.5);
        footIn(ctx, 'tony', { ...STANCES.struck, tilt: 0.08 }, TONY.x, TONY.y, TONY.w, (c) => {
          warmSide(c, TONY.x - 80, TONY.y - 150, 120, 120, '#fff0b0', 0.4);
          warmSide(c, TONY.x + 90, TONY.y - 90, 90, 150, '#0a0804', 0.4);
          gild(c, { x: TONY.x - 150, y: 0, w: 300, h: TONY.y + 30 }, { from: [TONY.x + 150, EDGE - 26, TONY.x - 150, EDGE + 26], feather: 14 });
        }, { leg: 300, rim: { from: [-1, -0.6], col: '#fff0c0', a: 0.65, w: 6 } });
      },
    },
    {
      // the heap of what it caught: the peel standing in it gone to solid gold, a gilded pizza, coins
      id: 'heap',
      depth: 0.2,
      box: { x: -24, y: 200, w: 360, h: H - 176 },
      draw(ctx, r) {
        gilded(ctx, { x: -24, y: 200, w: 360, h: H - 176 }, (g) => {
          peel(g, r, HEAP.x + 10, 290, 130, Math.PI / 2 + 0.25, 240, 0.9);
          pizzaDisc(g, 'pepperoni', HEAP.x - 50, HEAP.y - 30, 150, 0.4, -0.2);
        });
        for (let i = 0; i < 26; i++) coin(ctx, HEAP.x - 110 + r() * 260, HEAP.y + 10 + r() * 60, 13 + r() * 6, { turn: 0.6 + r() * 0.7, rot: (r() - 0.5) * 1.2 });
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.04, '#e8e0a0', 0.08, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#060804', 0.45),
};

registerCardScene(MIDAS_CURSE_CARD, (k) => {
  const cr = k.sprite('crown');
  const sm = k.sprite('smoke');
  cr.pivot = [CROWN.x, CROWN.y];
  sm.pivot = [CROWN.x, CROWN.y];
  const fx = liveAll(
    twinkles({ x: TONY.x, y: EDGE + 40, rx: 70, ry: 40, every: [0.12, 0.3], size: [3, 7] }),
    twinkles({ x: HEAP.x, y: HEAP.y - 60, rx: 120, ry: 90, every: [0.15, 0.35], size: [4, 8] }),
    fallingLive({ box: { x: CROWN.x - 70, y: CROWN.y + 40, w: 140, h: H - CROWN.y - 40 }, n: 5, v: [60, 100], size: [4, 6], draw: (c, s) => drip(c, 0, 0, s) }),
  );
  return {
    update(dt, t) {
      cr.y = Math.sin(t * 1.3) * 5;
      cr.rotation = Math.sin(t * 0.8) * 0.04;
      sm.scaleX = 1 + Math.sin(t * 0.7) * 0.03;
      sm.alpha = 0.85 + Math.sin(t * 1.3) * 0.15;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
