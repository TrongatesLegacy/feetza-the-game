// Thunder Peel's card (Legendary: full art, layered, tilting). The roof terrace in a thunderstorm (cardSky.ts): the
// baker's peel, charged like a god's hammer, comes swinging down out of the storm and smacks Barefoot Bob, lightning
// crawling over its blade; the smack bursts into a bolt that leaps from Bob across the pizza to Clumsy Clara further
// off (a smack can chain lightning through the feet). Far to near: the storm (depth 1), the city, the rain, the table
// and the pizza, Clara, Bob, the chain (a sprite of light: it crackles), the peel and its crackle (a sprite: it swings
// and smacks, depth 0.12), the storm's flash (live only). Every few seconds it smacks again: the blade drops, the
// chain flares, the sky flashes, sparks fly.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { sparkBursts } from '../../art/scene/cardLive';
import { BOLT, bolt, strike } from '../../art/scene/fx';
import { SPLIT, glowAt, groundShadow } from '../../art/scene/kit';
import { STANCES } from '../../art/style/figure';
import { type Ctx, mix, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, jolt, patch, pizzaOnTable } from './cardBits';
import { peel } from './cardKitchen';
import { CITY, H, TOP, W, nightSky, rain, roofTable, skyline, stormBank } from './cardSky';
import { warmSide } from './cardShop';

const BOB = { x: 370, y: 198, w: 128 };
const CLARA = { x: 100, y: 190, w: 90 };
const PIE = { x: 236, y: 198, w: 140 };
/** The peel's blade (where it smacks: on Bob's instep, off his toes), the way its handle runs, and its length. */
const BLADE = { x: 336, y: 94, w: 136 };
const HANDLE = -2.3;
const LEN = 230;
/** Where the smack lands and where the chain lands on Clara. */
const HIT: [number, number] = [364, 118];
const HIT2: [number, number] = [104, 128];

export const MJOLNIR_CARD: CardSceneSpec = {
  id: 'mjolnir',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 310, y: 118, r: 100 },
  budget: 6 * 1048576,
  layers: [
    {
      // the storm: a low dark bank lit from inside where the peel swings out of it
      id: 'sky',
      depth: 1,
      draw(ctx, r) {
        nightSky(ctx, r, {
          stops: [
            [0, '#06081a'],
            [0.5, '#141c3a'],
            [0.82, '#2a3456'],
            [1, '#4a4a66'],
          ],
          stars: 0,
          glow: '#8a9ac8',
        });
        stormBank(ctx, r, 40, BLADE.x - 60, 20, { lit: '#9aa8e0', body: '#262c4a', shadow: '#0e1022', n: 8, h: 56 });
        stormBank(ctx, r, 100, BLADE.x, 60, { lit: '#7a84b8', body: '#1e2240', shadow: '#0a0c1c', n: 6, a: 0.7, h: 40 });
        glowAt(ctx, BLADE.x - 40, 30, 180, '#7ab8ff', 0.22, 0.6);
      },
    },
    {
      id: 'city',
      depth: 0.7,
      box: CITY,
      draw(ctx, r) {
        skyline(ctx, r, { tint: '#0e1230', lights: 0.55, lit: [HIT[0], TOP, '#9ac8ff', 0.3] });
        rain(ctx, r, { x: -24, y: -24, w: W + 48, h: TOP + 24 }, 220);
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        roofTable(ctx, r, HIT[0], '#c8dcff');
      },
    },
    {
      id: 'pie',
      depth: 0.36,
      box: { x: PIE.x - PIE.w * 0.6, y: PIE.y - 40, w: PIE.w * 1.2, h: 70 },
      draw(ctx) {
        pizzaOnTable(ctx, 'pepperoni', PIE.x, PIE.y, PIE.w, 0.3);
      },
    },
    {
      // Clumsy Clara, further off, caught by the chain
      id: 'clara',
      depth: 0.34,
      box: { x: CLARA.x - 90, y: 0, w: 190, h: CLARA.y + 12 },
      draw(ctx) {
        groundShadow(ctx, CLARA.x + 6, CLARA.y - 2, CLARA.w * 0.42, 5, 0.5);
        footIn(ctx, 'clara', { ...STANCES.struck, tilt: -0.14 }, CLARA.x, CLARA.y, CLARA.w, (c) => {
          patch(c, HIT2[0] + 6, HIT2[1], 40, 34, BOLT.body, 0.45);
          warmSide(c, CLARA.x - 40, CLARA.y - 70, 60, 90, '#0a1028', 0.3);
        }, { rim: { from: [1, -0.4], col: '#d0ecff', a: 0.6 } });
      },
    },
    {
      // Barefoot Bob, smacked: struck rigid, the lightning's cold light on him where it lands
      id: 'bob',
      depth: 0.28,
      box: { x: BOB.x - 130, y: 0, w: 270, h: BOB.y + 14 },
      draw(ctx) {
        groundShadow(ctx, BOB.x + 8, BOB.y - 2, BOB.w * 0.46, 7, 0.6);
        footIn(ctx, 'bob', { ...STANCES.struck, tilt: 0.14 }, BOB.x, BOB.y, BOB.w, (c) => {
          patch(c, HIT[0], HIT[1] + 4, 60, 46, BOLT.body, 0.5);
          patch(c, HIT[0] + 10, HIT[1] + 56, 80, 60, '#4c7af0', 0.22);
          warmSide(c, BOB.x + 66, BOB.y - 40, 70, 110, '#0a1028', 0.35);
        }, { rim: { from: [-0.6, -1], col: '#e0f4ff', a: 0.7 } });
        jolt(ctx, BOB.x + 78, BOB.y - 60, 18, -0.2, 3, '#e0f4ff');
      },
    },
    {
      // the chain from Bob across the pizza to Clara (light: it crackles and flares)
      id: 'chain',
      depth: 0.22,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: 40, y: 60, w: 400, h: 140 },
      draw(ctx, r) {
        bolt(ctx, r, HIT[0] - 24, HIT[1] + 24, HIT2[0] + 14, HIT2[1] + 8, { w: 2.6, forks: 2, amp: 30, glow: 0.85 });
        strike(ctx, r, ...HIT2, 12);
      },
    },
    {
      // the peel, charged, swung down onto him, lightning crawling over its blade (a sprite: it swings and smacks)
      id: 'peel',
      depth: 0.12,
      motion: 'sprite',
      box: { x: 0, y: -40, w: 480, h: 220 },
      draw(ctx, r) {
        peel(ctx, r, BLADE.x, BLADE.y, BLADE.w, HANDLE, LEN, 0.62);
        // the blade charged: a cold glow over it and arcs crawling across it to the smack
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        glowAt(ctx, BLADE.x, BLADE.y, BLADE.w * 0.9, BOLT.glow, 0.45, 0.7);
        for (let i = 0; i < 6; i++) {
          const a = HANDLE + Math.PI + (r() - 0.5) * 2.4;
          bolt(ctx, r, BLADE.x + Math.cos(a) * BLADE.w * 0.5, BLADE.y + Math.sin(a) * BLADE.w * 0.31, BLADE.x + (r() - 0.5) * 20, BLADE.y + (r() - 0.5) * 10, { w: 1.4, forks: 1, amp: 8, glow: 0.6 });
        }
        bolt(ctx, r, BLADE.x + 8, BLADE.y + 10, ...HIT, { w: 3.2, forks: 2, amp: 8 });
        strike(ctx, r, ...HIT, 18);
        ctx.restore();
      },
    },
    {
      // the storm's flash (live only: alpha 0 between smacks)
      id: 'flash',
      depth: 0.9,
      motion: 'sprite',
      liveOnly: true,
      blend: 'lighter',
      box: { x: 0, y: 0, w: W, h: TOP + 30 },
      draw(ctx) {
        const g = ctx.createRadialGradient(BLADE.x, 40, 10, BLADE.x, 40, 420);
        g.addColorStop(0, rgba('#d8ecff', 0.55));
        g.addColorStop(1, rgba('#6a8aff', 0.06));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, TOP + 30);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.06, '#a8b8ff', 0.1, { ...SPLIT, warm: mix(SPLIT.warm, '#c8d8ff', 0.5) }),
  shade: cardVignette({ frame: 'full' }, 0.6, '#04060e', 0.42),
};

/** The smack's loop (s), when in it the blade comes down, and how far it's raised between smacks (radians). */
const PERIOD = 3.4;
const SMACK = 2.5;
const RAISE = -0.16;

registerCardScene(MJOLNIR_CARD, (k) => {
  const pl = k.sprite('peel');
  const chain = k.sprite('chain');
  const flash = k.sprite('flash');
  // (it swings round the handle's far end, off the top left of the card)
  pl.pivot = [BLADE.x + Math.cos(HANDLE) * (LEN + BLADE.w * 0.46), BLADE.y + Math.sin(HANDLE) * (LEN + BLADE.w * 0.29)];
  const sparks = sparkBursts({ col: BOLT.body });
  let fired = -1;
  return {
    update(dt, t) {
      const ph = t % PERIOD;
      const n = Math.floor(t / PERIOD);
      const fl = 0.55 + Math.sin(t * 31) * 0.08 + Math.sin(t * 47) * 0.06;
      // held up, wound up further, down hard with a little bounce, then lifted again; the chain flares as it lands
      const u = ph - SMACK;
      if (u < -0.4) pl.rotation = ph < 0.5 ? RAISE * (ph / 0.5) : RAISE;
      else if (u < -0.08) pl.rotation = RAISE * (1 + 0.35 * Math.sin(((u + 0.4) / 0.32) * (Math.PI / 2)));
      else if (u < 0) pl.rotation = RAISE * 1.35 * (-u / 0.08);
      else pl.rotation = -Math.sin(u * 22) * Math.exp(-u * 9) * 0.025;
      const hitOn = u >= 0 && u < 0.45;
      chain.alpha = hitOn && (u < 0.1 || (u > 0.18 && u < 0.28)) ? 1.15 : fl;
      flash.alpha = hitOn ? (u < 0.08 ? 0.85 : u > 0.18 && u < 0.26 ? 0.4 : 0) : 0;
      if (u >= 0 && fired !== n) {
        fired = n;
        if (!k.calm) sparks.fire(...HIT, 18, -Math.PI / 2, 1.4);
      }
      sparks.update(dt);
    },
    draw(ctx: Ctx, t) {
      sparks.draw(ctx, t);
    },
  };
});
