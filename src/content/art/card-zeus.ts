// Bolt from the Blue's card (Legendary: full art, layered, tilting). The roof terrace at the blue hour (cardSky.ts):
// a clear, still sky, deep blue, the first stars out, not a cloud anywhere, and out of it a great blue-white bolt
// comes straight down onto the toughest foot on the table, Troll Feet, struck rigid; from him it leaps on, a smaller
// arc over the pizza to Toe-Sock Tina further off (every few seconds a bolt on the toughest foot, chaining on). Far to
// near: the sky (depth 1), the city, the table and the pizza, Tina, the troll, the bolts (a sprite of light: they
// crackle and flare), the sky's flash (live only). Every few seconds the bolt strikes again: it flares, the sky
// flashes, sparks fly off the troll.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { sparkBursts } from '../../art/scene/cardLive';
import { bolt, strike } from '../../art/scene/fx';
import { SPLIT, glowAt, groundShadow } from '../../art/scene/kit';
import { cirrus } from '../../art/scene/sky';
import { STANCES } from '../../art/style/figure';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, patch, pizzaOnTable } from './cardBits';
import { CITY, H, TOP, W, nightSky, roofTable, skyline } from './cardSky';
import { warmSide } from './cardShop';

const TROLL = { x: 370, y: 198, w: 130 };
const TINA = { x: 104, y: 190, w: 90 };
const PIE = { x: 240, y: 198, w: 140 };
/** Where the bolt lands (on the troll's instep, off his toes) and where the chain lands on Tina. */
const HIT: [number, number] = [358, 112];
const HIT2: [number, number] = [108, 128];
/** Look.Zap blue: the in-play bolt's colours, bluer. */
const BLUE = { glow: '#4c7af0', body: '#d0e2ff', core: '#ffffff' };

export const ZEUS_CARD: CardSceneSpec = {
  id: 'zeus',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 310, y: 118, r: 100 },
  budget: 5.75 * 1048576,
  layers: [
    {
      // the blue hour: clear and deep, the first stars, a wisp or two of high cloud
      id: 'sky',
      depth: 1,
      draw(ctx, r) {
        nightSky(ctx, r, {
          stops: [
            [0, '#08164a'],
            [0.45, '#163a8a'],
            [0.8, '#3a62b8'],
            [1, '#8a9ad0'],
          ],
          stars: 60,
          glow: '#b8c8f0',
          glowA: 0.4,
        });
        cirrus(ctx, r, { x: -24, y: 20, w: W + 48, h: 70 }, '#9ab4ff', 0.18, -0.04, 8);
        glowAt(ctx, HIT[0] - 30, 0, 200, '#9ac0ff', 0.25, 0.6);
      },
    },
    {
      id: 'city',
      depth: 0.7,
      box: CITY,
      draw(ctx, r) {
        skyline(ctx, r, { tint: '#0e1a40', lights: 0.5, lit: [HIT[0], TOP, '#9ac0ff', 0.35] });
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        roofTable(ctx, r, HIT[0], '#d0e0ff');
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
      // Toe-Sock Tina, further off, caught by the chain, lit cold where it lands
      id: 'tina',
      depth: 0.34,
      box: { x: TINA.x - 90, y: 0, w: 190, h: TINA.y + 12 },
      draw(ctx) {
        groundShadow(ctx, TINA.x + 6, TINA.y - 2, TINA.w * 0.42, 5, 0.5);
        footIn(ctx, 'tina', { ...STANCES.struck, tilt: -0.14 }, TINA.x, TINA.y, TINA.w, (c) => {
          patch(c, HIT2[0] + 10, HIT2[1], 40, 34, BLUE.body, 0.45);
          warmSide(c, TINA.x - 40, TINA.y - 70, 60, 90, '#0a1430', 0.3);
        }, { rim: { from: [1, -0.4], col: '#d0e2ff', a: 0.6 } });
      },
    },
    {
      // Troll Feet, the toughest, struck rigid, lit cold where the bolt lands and on the edge towards it
      id: 'troll',
      depth: 0.28,
      box: { x: TROLL.x - 130, y: 0, w: 270, h: TROLL.y + 14 },
      draw(ctx) {
        groundShadow(ctx, TROLL.x + 8, TROLL.y - 2, TROLL.w * 0.46, 7, 0.6);
        footIn(ctx, 'troll', { ...STANCES.struck, tilt: 0.1 }, TROLL.x, TROLL.y, TROLL.w, (c) => {
          patch(c, HIT[0], HIT[1] + 10, 60, 50, BLUE.body, 0.5);
          patch(c, HIT[0] + 10, HIT[1] + 60, 80, 60, BLUE.glow, 0.25);
          warmSide(c, TROLL.x + 66, TROLL.y - 40, 70, 110, '#0a1430', 0.35);
        }, { rim: { from: [-0.4, -1], col: '#e0ecff', a: 0.7 } });
      },
    },
    {
      // the bolt out of the blue onto him, and its chain on to Tina (light: they crackle and flare)
      id: 'bolts',
      depth: 0.22,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: 40, y: -20, w: 420, h: 200 },
      draw(ctx, r) {
        bolt(ctx, r, HIT[0] - 60, -20, ...HIT, { w: 6.2, forks: 3, amp: 22, col: BLUE });
        bolt(ctx, r, HIT[0] - 20, HIT[1] + 30, HIT2[0] + 14, HIT2[1] + 10, { w: 2.2, forks: 1, amp: 26, glow: 0.8, col: BLUE });
        strike(ctx, r, ...HIT, 20, BLUE);
        strike(ctx, r, ...HIT2, 12, BLUE);
      },
    },
    {
      // the sky's flash when it strikes (live only: alpha 0 between strikes)
      id: 'flash',
      depth: 0.9,
      motion: 'sprite',
      liveOnly: true,
      blend: 'lighter',
      box: { x: 0, y: 0, w: W, h: TOP + 30 },
      draw(ctx) {
        const g = ctx.createRadialGradient(HIT[0] - 40, 20, 10, HIT[0] - 40, 20, 420);
        g.addColorStop(0, rgba('#d8e8ff', 0.6));
        g.addColorStop(1, rgba('#6a8aff', 0.06));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, TOP + 30);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.04, '#b0c8ff', 0.1, { ...SPLIT, warm: mix(SPLIT.warm, '#d0e0ff', 0.6) }),
  shade: cardVignette({ frame: 'full' }, 0.58, '#04081a', 0.42),
};

/** The strike's loop (s) and when in it the bolt flares. */
const PERIOD = 3.2;
const FIRE = 2.4;

registerCardScene(ZEUS_CARD, (k) => {
  const bolts = k.sprite('bolts');
  const flash = k.sprite('flash');
  const sparks = sparkBursts({ col: BLUE.body, gravity: 160 });
  let fired = -1;
  return {
    update(dt, t) {
      const u = (t % PERIOD) - FIRE;
      const n = Math.floor(t / PERIOD);
      // between strikes the bolt crackles like a live wire; when it strikes it flares twice and the sky flashes
      const fl = 0.6 + Math.sin(t * 31) * 0.08 + Math.sin(t * 53) * 0.06;
      if (u >= 0 && u < 0.5) {
        const on = u < 0.08 || (u > 0.16 && u < 0.26);
        bolts.alpha = on ? 1.15 : fl;
        flash.alpha = u < 0.08 ? 0.9 : u > 0.16 && u < 0.24 ? 0.45 : 0;
        if (fired !== n) {
          fired = n;
          if (!k.calm) sparks.fire(...HIT, 16, -Math.PI / 2, 1.3);
        }
      } else {
        bolts.alpha = fl;
        flash.alpha = 0;
      }
      sparks.update(dt);
    },
    draw(ctx: Ctx, t) {
      sparks.draw(ctx, t);
    },
  };
});
