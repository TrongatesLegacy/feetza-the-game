// Singularity's card (Legendary: full art, layered, tilting). The roof terrace by night (cardSky.ts): the sky over the
// city has wound itself into a whirl of violet ink, its arms pouring in to one blinding point, and everything under it
// is caught and slowed (every foot hurt and slowed by half): Pedicure Patty, near, comes down so slowly that the
// moments behind her still hang in the air, and Baby Toes further off is caught the same. Far to near: the sky
// (depth 1), the whirl (a sprite: it rocks and breathes), the city, the table and the pizza, Baby Toes, Patty's
// afterimages, Patty (depth 0.26). Motes spiral in to the eye, the afterimages pulse.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { liveAll, spiralLive } from '../../art/scene/cardLive';
import { SPLIT, glowAt, groundShadow } from '../../art/scene/kit';
import { vortex } from '../../art/scene/space';
import { STANCES } from '../../art/style/figure';
import { type Ctx, mix } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { apart, footIn, pizzaOnTable } from './cardBits';
import { CITY, H, TOP, W, nightSky, roofTable, skyline } from './cardSky';
import { warmSide } from './cardShop';

const EYE = { x: 250, y: 72, r: 150 };
const PATTY = { x: 370, y: 198, w: 124 };
const BABY = { x: 102, y: 190, w: 92 };
const PIE = { x: 246, y: 198, w: 144 };
const INK = '#b07aff';

/** A foot slowed: the moments behind it (up and to the right, where it came down from) hanging in the air, fainter
 * the older they are, tinted the whirl's violet. */
function slowed(ctx: Ctx, id: string, x: number, y: number, w: number, back: number): void {
  for (let i = 2; i >= 1; i--) {
    apart(ctx, (g) => {
      footIn(g, id, STANCES.poised, x + back * 0.8 * i, y - back * i, w);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = mix(INK, '#2a1a5a', 0.3);
      g.globalAlpha = 0.55;
      g.fillRect(x - w, 0, w * 3, y + 20);
    }, 0.5 / i);
  }
}

export const SINGULARITY_CARD: CardSceneSpec = {
  id: 'singularity',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 312, y: 118, r: 100 },
  budget: 5.5 * 1048576,
  layers: [
    {
      id: 'sky',
      depth: 1,
      draw(ctx, r) {
        nightSky(ctx, r, {
          stops: [
            [0, '#08041a'],
            [0.5, '#1a1040'],
            [0.82, '#34205a'],
            [1, '#5a3a6a'],
          ],
          stars: 120,
          glow: '#9a6ac8',
        });
      },
    },
    {
      // the whirl (a sprite: it turns and breathes)
      id: 'whirl',
      depth: 0.85,
      motion: 'sprite',
      box: { x: EYE.x - EYE.r - 10, y: EYE.y - EYE.r * 0.55 - 10, w: EYE.r * 2 + 20, h: EYE.r * 1.1 + 20 },
      draw(ctx, r) {
        vortex(ctx, r, EYE.x, EYE.y, EYE.r, ['#1a0e3a', '#4a2a8a', '#d8b8ff'], { arms: 4, turns: 1.3, squash: 0.48, strands: 8 });
        glowAt(ctx, EYE.x, EYE.y, 40, '#e8d8ff', 0.5);
      },
    },
    {
      id: 'city',
      depth: 0.7,
      box: CITY,
      draw(ctx, r) {
        skyline(ctx, r, { tint: '#140c30', lights: 0.65, lit: [EYE.x, EYE.y + 70, INK, 0.25] });
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        roofTable(ctx, r, EYE.x, '#d8c0ff');
      },
    },
    {
      id: 'pie',
      depth: 0.36,
      box: { x: PIE.x - PIE.w * 0.6, y: PIE.y - 40, w: PIE.w * 1.2, h: 70 },
      draw(ctx) {
        pizzaOnTable(ctx, 'margherita', PIE.x, PIE.y, PIE.w, 0.3);
      },
    },
    {
      // Baby Toes, further off, caught coming down (the room's dark on the far side: a pale foot keeps its shape)
      id: 'baby',
      depth: 0.34,
      box: { x: BABY.x - 90, y: 0, w: 190, h: BABY.y + 12 },
      draw(ctx) {
        slowed(ctx, 'baby', BABY.x, BABY.y, BABY.w, 14);
        groundShadow(ctx, BABY.x + 6, BABY.y + 2, BABY.w * 0.4, 5, 0.45);
        footIn(ctx, 'baby', STANCES.poised, BABY.x, BABY.y, BABY.w, (c) => {
          warmSide(c, BABY.x + 40, BABY.y - 80, 60, 90, '#d8c0ff', 0.4);
        }, { rim: { from: [1, -0.7], col: '#e8d8ff', a: 0.55 } });
      },
    },
    {
      // Patty's afterimages over her (a sprite: they pulse)
      id: 'ghosts',
      depth: 0.27,
      motion: 'sprite',
      box: { x: PATTY.x - 120, y: 0, w: 300, h: PATTY.y - 10 },
      draw(ctx) {
        slowed(ctx, 'patty', PATTY.x, PATTY.y, PATTY.w, 20);
      },
    },
    {
      // Pedicure Patty, near, coming down slowly, the whirl's light on her near side
      id: 'patty',
      depth: 0.26,
      box: { x: PATTY.x - 120, y: 0, w: 240, h: PATTY.y + 14 },
      draw(ctx) {
        groundShadow(ctx, PATTY.x + 8, PATTY.y + 2, PATTY.w * 0.42, 6, 0.5);
        footIn(ctx, 'patty', STANCES.poised, PATTY.x, PATTY.y, PATTY.w, (c) => {
          warmSide(c, PATTY.x - 56, PATTY.y - 90, 80, 110, '#e0ccff', 0.4);
          warmSide(c, PATTY.x + 64, PATTY.y - 60, 70, 110, '#140c30', 0.4);
        }, { rim: { from: [-1, -0.8], col: '#e8d8ff', a: 0.6 } });
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.04, '#d0b8ff', 0.1, { ...SPLIT, warm: mix(SPLIT.warm, '#e0c8ff', 0.5) }),
  shade: cardVignette({ frame: 'full' }, 0.62, '#06040e', 0.42),
};

registerCardScene(SINGULARITY_CARD, (k) => {
  const whirl = k.sprite('whirl');
  const ghosts = k.sprite('ghosts');
  whirl.pivot = [EYE.x, EYE.y];
  const fx = liveAll(spiralLive({ x: EYE.x, y: EYE.y, rx: EYE.r * 0.95, ry: EYE.r * 0.45, n: 24, life: [2.4, 4.2], turns: 1.3, col: INK }));
  return {
    update(dt, t) {
      // (a squashed whirl can't spin round its eye without tipping: it rocks and breathes instead, its motes spin)
      whirl.rotation = Math.sin(t * 0.5) * 0.04;
      whirl.scaleX = 1 + Math.sin(t * 0.9) * 0.03;
      whirl.scaleY = 1 + Math.sin(t * 0.9) * 0.03;
      ghosts.alpha = 0.7 + Math.sin(t * 2.2) * 0.3;
      ghosts.y = Math.sin(t * 0.8) * 2;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
