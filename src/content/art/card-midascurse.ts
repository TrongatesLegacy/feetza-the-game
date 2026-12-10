// Midas' Curse's card (Legendary: full art, layered, tilting). The Devil's parlour (cardParlour.ts) gone sickly: King
// Midas' crown hangs over the table in a green curse smoke, gold dripping off its points, and everything it touches
// turns to gold, both sides of the bargain: Tattoo Tony, gold from the toes up (a kill may turn to gold), and the
// baker's peel lying on the baize beside the pizza, solid gold now, too heavy to swing (weaker smacks). Far to near:
// the wall (depth 1), the curse smoke, the table, the gold peel and the pizza, Tony (depth 0.3), the crown (a sprite:
// it bobs). Drips of gold fall, the smoke breathes, the gold glitters.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { fallingLive, liveAll, twinkles } from '../../art/scene/cardLive';
import { SPLIT, glowAt, groundShadow } from '../../art/scene/kit';
import { gild } from '../../art/scene/treasure';
import { STANCES } from '../../art/style/figure';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, pizzaOnTable } from './cardBits';
import { peel } from './cardKitchen';
import { crown } from './card-midas';
import { H, TOP, W, dealTable, gilded, parlour, wisps } from './cardParlour';
import { warmSide } from './cardShop';

const CROWN = { x: 206, y: 122, w: 104 };
const TONY = { x: 396, y: 198, w: 130 };
/** Where the gold has reached on her (a line across the foot: gold below it). */
const EDGE = 150;
const PIE = { x: 196, y: 204, w: 112 };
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
  focus: { x: 300, y: 124, r: 104 },
  budget: 4.75 * 1048576,
  layers: [
    {
      id: 'wall',
      depth: 1,
      draw(ctx, r) {
        parlour(ctx, r, { lit: [CROWN.x, 110], glow: '#c8d060', glowA: 0.22, paper: '#2a2416' });
      },
    },
    {
      // the curse's green smoke round the crown (a sprite: it breathes)
      id: 'smoke',
      depth: 0.7,
      motion: 'sprite',
      box: { x: CROWN.x - 170, y: -10, w: 340, h: 190 },
      draw(ctx, r) {
        glowAt(ctx, CROWN.x, CROWN.y - 20, 130, CURSE, 0.2);
        wisps(ctx, r, CROWN.x, CROWN.y + 40, 80, 150, mix(CURSE, '#ffffff', 0.15), 9, 0.4);
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        dealTable(ctx, r, CROWN.x + 60, { cloth: '#1c3a2a', glow: '#ffe080' });
        // the gold's reflection on the baize under the crown
        glowAt(ctx, CROWN.x, TOP + 12, 120, '#ffc040', 0.25, 0.2);
      },
    },
    {
      // the pizza, and the peel beside it gone to solid gold, sunk heavy into the cloth
      id: 'things',
      depth: 0.34,
      box: { x: 0, y: 130, w: 330, h: 100 },
      draw(ctx, r) {
        pizzaOnTable(ctx, 'pepperoni', PIE.x, PIE.y, PIE.w, 0.3);
        groundShadow(ctx, 96, 206, 100, 9, 0.65);
        gilded(ctx, { x: -30, y: 130, w: 360, h: 100 }, (g) => peel(g, r, 92, 200, 124, Math.PI - 0.15, 160, 0.34));
      },
    },
    {
      // Tattoo Tony, gold from the toes up
      id: 'tony',
      depth: 0.3,
      box: { x: TONY.x - 130, y: 0, w: 270, h: TONY.y + 14 },
      draw(ctx) {
        groundShadow(ctx, TONY.x + 8, TONY.y - 2, TONY.w * 0.46, 7, 0.6);
        glowAt(ctx, TONY.x, TONY.y + 4, 80, '#ffc040', 0.3, 0.25);
        footIn(ctx, 'tony', { ...STANCES.struck, tilt: 0.08 }, TONY.x, TONY.y, TONY.w, (c) => {
          warmSide(c, TONY.x - 70, TONY.y - 100, 90, 90, '#fff0b0', 0.4);
          warmSide(c, TONY.x + 70, TONY.y - 60, 70, 110, '#0a0804', 0.4);
          gild(c, { x: TONY.x - 130, y: 0, w: 260, h: TONY.y + 14 }, { from: [TONY.x + 130, EDGE - 20, TONY.x - 130, EDGE + 20], feather: 10 });
        }, { rim: { from: [-1, -0.6], col: '#fff0c0', a: 0.6 } });
      },
    },
    {
      // the crown, dripping gold (a sprite: it bobs)
      id: 'crown',
      depth: 0.15,
      motion: 'sprite',
      box: { x: CROWN.x - 84, y: CROWN.y - 100, w: 168, h: 150 },
      draw(ctx) {
        glowAt(ctx, CROWN.x, CROWN.y - 24, 70, '#ffe090', 0.3);
        ctx.save();
        ctx.translate(CROWN.x, CROWN.y);
        ctx.rotate(0.1);
        ctx.translate(-CROWN.x, -CROWN.y);
        crown(ctx, CROWN.x, CROWN.y, CROWN.w);
        ctx.restore();
        for (const [dx, dy, s] of [
          [-38, 14, 4],
          [8, 26, 4.6],
          [42, 12, 3.6],
        ] as const)
          drip(ctx, CROWN.x + dx, CROWN.y + dy, s);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.04, '#e8e0a0', 0.08, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.62, '#060804', 0.42),
};

registerCardScene(MIDAS_CURSE_CARD, (k) => {
  const cr = k.sprite('crown');
  const sm = k.sprite('smoke');
  cr.pivot = [CROWN.x, CROWN.y];
  sm.pivot = [CROWN.x, CROWN.y];
  const fx = liveAll(
    twinkles({ x: TONY.x, y: EDGE + 30, rx: 50, ry: 40, every: [0.15, 0.35], size: [3, 6] }),
    twinkles({ x: 92, y: 198, rx: 56, ry: 14, every: [0.3, 0.6], size: [3, 6] }),
    fallingLive({ box: { x: CROWN.x - 34, y: CROWN.y + 20, w: 68, h: TOP - CROWN.y - 16 }, n: 3, v: [50, 80], size: [2.6, 3.6], draw: (c, s) => drip(c, 0, 0, s) }),
  );
  return {
    update(dt, t) {
      cr.y = Math.sin(t * 1.3) * 4;
      cr.rotation = Math.sin(t * 0.8) * 0.04;
      sm.scaleX = 1 + Math.sin(t * 0.7) * 0.04;
      sm.rotation = Math.sin(t * 0.4) * 0.03;
      sm.alpha = 0.85 + Math.sin(t * 1.3) * 0.15;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
