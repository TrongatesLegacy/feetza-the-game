// Pizzapocalypse's card (Legendary: full art, layered, tilting). The roof terrace by night (cardSky.ts), the sky gone
// red: pizzas are falling out of it ablaze, like meteors. One roars down over the city trailing fire and smoke; the one
// before it has just come down on the table and gone up in a fireball, blowing Tattoo Tony back off his feet, his heel
// alight, and setting Hairy Harold's toes alight further off (every few seconds a blast on three feet, and they burn). Far to
// near: the red sky (depth 1), the falling pizza and its tail (a sprite: it shudders as it falls), the city lit red,
// the table, Harold, the blast (a sprite: it pulses), Tony (depth 0.24). Embers rise, the fire flickers.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, liveAll } from '../../art/scene/cardLive';
import { blast } from '../../art/scene/fx';
import { SPLIT, glowAt, groundShadow } from '../../art/scene/kit';
import { fireTail } from '../../art/scene/space';
import { flameShape } from '../../art/scene/props';
import { STANCES } from '../../art/style/figure';
import { type Ctx, mix } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, jolt, patch, pizzaDisc } from './cardBits';
import { CITY, H, TOP, W, nightSky, roofTable, skyline, stormBank } from './cardSky';
import { warmSide } from './cardShop';

const METEOR = { x: 200, y: 72, w: 84 };
/** The way it came (up and to the left). */
const FROM = -2.55;
const BOOM = { x: 262, y: 186, r: 46 };
const TONY = { x: 384, y: 198, w: 124 };
const HAROLD = { x: 96, y: 190, w: 92 };
const RED = '#ff5a2a';

/** The falling pizza: a pie seen tilted, its edge ablaze, the air in front of it white-hot. */
function meteor(ctx: Ctx, r: () => number): void {
  const { x, y, w } = METEOR;
  fireTail(ctx, r, x, y, w * 0.9, FROM, 190);
  glowAt(ctx, x, y, w * 1.2, '#ffb040', 0.55);
  pizzaDisc(ctx, 'pepperoni', x, y, w, 0.6, 0.5);
  // its leading edge burning: flames licking back off it
  for (let i = 0; i < 7; i++) {
    const a = FROM + Math.PI + (i / 6 - 0.5) * 2.2;
    const fx = x + Math.cos(a) * w * 0.42;
    const fy = y + Math.sin(a) * w * 0.26;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(FROM + Math.PI / 2 + Math.PI);
    flameShape(ctx, 0, 0, w * 0.2, w * (0.35 + r() * 0.25), ['#ff5a10', '#ffa024', '#fff2b0'], (r() - 0.5) * 0.3);
    ctx.restore();
  }
  glowAt(ctx, x + Math.cos(FROM + Math.PI) * w * 0.3, y + Math.sin(FROM + Math.PI) * w * 0.2, w * 0.45, '#fff4c8', 0.7);
}

export const APOCALYPSE_CARD: CardSceneSpec = {
  id: 'apocalypse',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 316, y: 122, r: 100 },
  budget: 5.25 * 1048576,
  layers: [
    {
      // a sky gone red, smoke rolling over it lit from below
      id: 'sky',
      depth: 1,
      draw(ctx, r) {
        nightSky(ctx, r, {
          stops: [
            [0, '#120408'],
            [0.5, '#3a0e14'],
            [0.82, '#7a2418'],
            [1, '#c8521e'],
          ],
          stars: 40,
          glow: '#ff7a30',
          glowA: 0.5,
        });
        stormBank(ctx, r, 30, BOOM.x, 200, { lit: '#c8582a', body: '#3a1a1a', shadow: '#140808', n: 7, a: 0.85, h: 46 });
      },
    },
    {
      // the falling pizza and its tail (a sprite: it shudders as it falls)
      id: 'meteor',
      depth: 0.8,
      motion: 'sprite',
      box: { x: -24, y: -90, w: 300, h: 210 },
      draw(ctx, r) {
        meteor(ctx, r);
      },
    },
    {
      id: 'city',
      depth: 0.7,
      box: CITY,
      draw(ctx, r) {
        skyline(ctx, r, { tint: '#2a0e10', lights: 0.4, lit: [BOOM.x, TOP, RED, 0.45] });
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        roofTable(ctx, r, BOOM.x, '#ffb070');
      },
    },
    {
      // Hairy Harold, further off, his toes alight
      id: 'harold',
      depth: 0.36,
      box: { x: HAROLD.x - 90, y: 0, w: 190, h: HAROLD.y + 12 },
      draw(ctx, r) {
        groundShadow(ctx, HAROLD.x + 6, HAROLD.y - 2, HAROLD.w * 0.42, 5, 0.55);
        footIn(ctx, 'harold', { ...STANCES.flinch, tilt: -0.14 }, HAROLD.x, HAROLD.y, HAROLD.w, (c) => {
          warmSide(c, HAROLD.x + 40, HAROLD.y - 40, 70, 80, '#ff9a50', 0.5);
          patch(c, HAROLD.x, HAROLD.y - 20, 50, 20, '#2a0a04', 0.3);
        }, { rim: { from: [1, -0.3], col: '#ffb070', a: 0.6 } });
        for (let i = 0; i < 4; i++) flameShape(ctx, HAROLD.x - 24 + i * 16, HAROLD.y - 22 - Math.abs(i - 1.5) * 3, 12, 18 + r() * 10, ['#ff5a10', '#ffa024', '#fff2b0'], 0.2);
      },
    },
    {
      // the fireball on the table (a sprite: it pulses)
      id: 'boom',
      depth: 0.32,
      motion: 'sprite',
      box: { x: BOOM.x - BOOM.r * 2.7, y: BOOM.y - BOOM.r * 2.7, w: BOOM.r * 5.4, h: BOOM.r * 3.4 },
      draw(ctx, r) {
        blast(ctx, r, BOOM.x, BOOM.y - BOOM.r * 0.4, BOOM.r, { smoke: 0.75, ring: 0.8, cols: ['#b8201a', '#ff7a1c', '#ffd23f'] });
      },
    },
    {
      // Tattoo Tony blown back off the cloth by it, the fire's light on his near side, a lick of flame off his heel
      id: 'tony',
      depth: 0.24,
      box: { x: TONY.x - 130, y: 0, w: 270, h: TONY.y + 14 },
      draw(ctx, r) {
        groundShadow(ctx, TONY.x + 4, TONY.y + 2, TONY.w * 0.4, 5, 0.45);
        footIn(ctx, 'tony', { ...STANCES.thrown, tilt: 0.3, lift: 26 }, TONY.x, TONY.y, TONY.w, (c) => {
          warmSide(c, TONY.x - 60, TONY.y - 60, 90, 100, '#ffb070', 0.5);
          warmSide(c, TONY.x + 70, TONY.y - 60, 70, 110, '#2a0e10', 0.35);
        }, { rim: { from: [-1, 0], col: '#ffc890', a: 0.7 } });
        for (let i = 0; i < 3; i++) flameShape(ctx, TONY.x - 46 + i * 12, TONY.y - 14 - i * 4, 11, 16 + r() * 8, ['#ff5a10', '#ffa024', '#fff2b0'], 0.35);
        jolt(ctx, TONY.x - 80, TONY.y - 70, 18, Math.PI + 0.2, 3, '#ffd8b0');
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.02, '#ffb080', 0.1, { ...SPLIT, cool: mix(SPLIT.cool, '#5a2a4a', 0.5) }),
  shade: cardVignette({ frame: 'full' }, 0.6, '#0a0204', 0.42),
};

registerCardScene(APOCALYPSE_CARD, (k) => {
  const met = k.sprite('meteor');
  const boom = k.sprite('boom');
  met.pivot = [METEOR.x, METEOR.y];
  boom.pivot = [BOOM.x, BOOM.y];
  const fx = liveAll(embersLive({ x: BOOM.x, y: BOOM.y - 20, w: 140, h: 170, n: 18, wind: -6 }), embersLive({ x: HAROLD.x, y: HAROLD.y - 24, w: 50, h: 80, n: 6 }));
  return {
    update(dt, t) {
      // shuddering as it falls, its fire flaring
      met.x = Math.sin(t * 23) * 1.2;
      met.y = Math.sin(t * 1.4) * 4 + Math.sin(t * 19) * 1;
      met.alpha = 0.92 + Math.sin(t * 13) * 0.08;
      const p = Math.sin(t * 3.1) * 0.5 + 0.5;
      boom.scaleX = 0.96 + p * 0.06;
      boom.scaleY = 0.96 + p * 0.06;
      boom.alpha = 0.88 + p * 0.12;
      fx.update(dt, k.calm);
    },
    draw(ctx: Ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
