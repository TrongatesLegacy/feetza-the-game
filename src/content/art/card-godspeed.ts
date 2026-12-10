// Godspeed's card (Legendary: full art, layered, tilting). The Devil's parlour (cardParlour.ts) in a cold white light:
// the baker's peel, winged at its neck like a messenger god's sandal, smacks twice in one swing (a ghost of the first
// smack still in the air as the second lands), two white flashes on Barefoot Bob's instep; and what it costs, Bob
// came in faster than he should, after-images of him still streaking in behind (smacks may hit twice; the feet move
// faster). Far to near: the wall (depth 1), the table and the pizza, Bob's after-images and Bob (depth 0.3), the
// flashes (a sprite of light), the ghost peel and the peel (a sprite: it swings, its wings beat), feathers drifting.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { fallingLive, liveAll } from '../../art/scene/cardLive';
import { strike } from '../../art/scene/fx';
import { SPLIT, glowAt, groundShadow } from '../../art/scene/kit';
import { feather, wing } from '../../art/scene/divine';
import { STANCES } from '../../art/style/figure';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { apart, footIn, jolt, patch, pizzaOnTable } from './cardBits';
import { peel } from './cardKitchen';
import { H, TOP, W, candleBox, candlestick, dealTable, parlour } from './cardParlour';
import { warmSide } from './cardShop';

const BOB = { x: 382, y: 198, w: 128 };
const PIE = { x: 150, y: 200, w: 120 };
const BLADE = { x: 282, y: 116, w: 112 };
const HANDLE = -2.75;
const LEN = 220;
const HIT: [number, number] = [336, 104];
const HIT2: [number, number] = [344, 128];
const WHITE = { glow: '#a8d8ff', body: '#eaf6ff', core: '#ffffff' };

/** The winged peel at its swing (`ghost`: the first smack's after-image, fainter and higher). */
function wingedPeel(ctx: Ctx, r: () => number, dx: number, dy: number, da: number): void {
  const x = BLADE.x + dx;
  const y = BLADE.y + dy;
  const a = HANDLE + da;
  peel(ctx, r, x, y, BLADE.w, a, LEN, 0.6);
  // the wings at its neck, where the blade meets the handle
  const nx = x + Math.cos(a) * BLADE.w * 0.6;
  const ny = y + Math.sin(a) * BLADE.w * 0.36;
  wing(ctx, r, nx - 4, ny, 62, -1, 0.55);
  wing(ctx, r, nx + 4, ny - 4, 56, 1, 0.8);
}

export const GODSPEED_CARD: CardSceneSpec = {
  id: 'godspeed',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 316, y: 120, r: 100 },
  budget: 5.25 * 1048576,
  layers: [
    {
      id: 'wall',
      depth: 1,
      draw(ctx, r) {
        parlour(ctx, r, { lit: [HIT[0], 120], glow: '#c8e0ff', glowA: 0.26, paper: '#2a1a2e' });
      },
    },
    {
      id: 'candle',
      depth: 0.5,
      box: candleBox(78, 196, 50),
      draw(ctx) {
        candlestick(ctx, 78, 196, 50);
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        dealTable(ctx, r, HIT[0], { cloth: '#1a2c58', glow: '#d0e4ff' });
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
      // Bob, in too fast: two after-images streaking in behind him, then Bob, smacked
      id: 'bob',
      depth: 0.3,
      box: { x: BOB.x - 130, y: 0, w: W - BOB.x + 154, h: BOB.y + 14 },
      draw(ctx) {
        for (const [dx, a] of [
          [70, 0.26],
          [36, 0.42],
        ] as const)
          apart(ctx, (g) => footIn(g, 'bob', { ...STANCES.rest, tilt: -0.1 }, BOB.x + dx, BOB.y - 4, BOB.w, (c) => {
            c.fillStyle = rgba('#a8c8ff', 0.4);
            c.fillRect(BOB.x - 200, 0, 600, 400);
          }), a);
        // the speed lines he leaves
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 0; i < 7; i++) {
          const y = 70 + i * 17;
          ctx.strokeStyle = rgba('#d8e8ff', 0.35 - Math.abs(i - 3) * 0.05);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(BOB.x + 70, y);
          ctx.lineTo(BOB.x + 150 + (i % 3) * 20, y);
          ctx.stroke();
        }
        ctx.restore();
        groundShadow(ctx, BOB.x + 8, BOB.y - 2, BOB.w * 0.46, 7, 0.6);
        footIn(ctx, 'bob', { ...STANCES.struck, tilt: 0.12 }, BOB.x, BOB.y, BOB.w, (c) => {
          patch(c, HIT[0], HIT[1] + 4, 56, 44, WHITE.body, 0.45);
          patch(c, HIT2[0], HIT2[1], 50, 40, WHITE.body, 0.35);
          warmSide(c, BOB.x + 66, BOB.y - 40, 70, 110, '#0a0614', 0.35);
        }, { rim: { from: [-0.7, -1], col: '#e8f4ff', a: 0.7 } });
        jolt(ctx, BOB.x - 82, BOB.y - 60, 18, Math.PI + 0.2, 3, '#e8f4ff');
      },
    },
    {
      // the two smacks' flashes (light: they flare one after the other)
      id: 'flash',
      depth: 0.24,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: HIT[0] - 60, y: HIT[1] - 60, w: 140, h: 140 },
      draw(ctx, r) {
        strike(ctx, r, ...HIT, 24, WHITE);
        strike(ctx, r, ...HIT2, 18, WHITE);
      },
    },
    {
      // the first smack's after-image, still in the air (a sprite: it fades in and out)
      id: 'ghost',
      depth: 0.16,
      motion: 'sprite',
      box: { x: 0, y: -60, w: 480, h: 220 },
      draw(ctx, r) {
        apart(ctx, (g) => {
          wingedPeel(g, r, -26, -26, 0.16);
          g.globalCompositeOperation = 'source-atop';
          g.fillStyle = rgba('#c8e0ff', 0.55);
          g.fillRect(-40, -80, 560, 300);
        }, 0.4);
      },
    },
    {
      // the winged peel, smacking (a sprite: it swings and smacks)
      id: 'peel',
      depth: 0.12,
      motion: 'sprite',
      box: { x: 0, y: -40, w: 480, h: 220 },
      draw(ctx, r) {
        wingedPeel(ctx, r, 0, 0, 0);
        glowAt(ctx, BLADE.x, BLADE.y, BLADE.w * 0.8, '#e0f0ff', 0.12, 0.6);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.04, '#d8e4ff', 0.08, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.6, '#06060e', 0.42),
};

/** Seconds a swing takes, and when in it the smack lands. */
const PERIOD = 3.2;
const SMACK = 0.55;

registerCardScene(GODSPEED_CARD, (k) => {
  const pl = k.sprite('peel');
  const gh = k.sprite('ghost');
  const fl = k.sprite('flash');
  pl.pivot = [BLADE.x + Math.cos(HANDLE) * (BLADE.w * 0.5 + LEN), BLADE.y + Math.sin(HANDLE) * (BLADE.w * 0.3 + LEN)];
  gh.pivot = pl.pivot;
  fl.pivot = [...HIT];
  const fx = liveAll(
    fallingLive({
      box: { x: 220, y: 0, w: 260, h: 200 },
      n: 6,
      v: [14, 26],
      size: [7, 11],
      draw(c, s, spin) {
        feather(c, 0, 0, s * 2, spin, '#f4f0ea', '#8a7a8a');
      },
    }),
  );
  return {
    update(dt, t) {
      fx.update(dt, k.calm);
      if (k.calm) {
        fl.alpha = 1;
        gh.alpha = 1;
        return;
      }
      // the swing: wound up, then down fast, the smack, then the second smack a beat later, then back
      const u = (t % PERIOD) / PERIOD;
      const up = u < SMACK ? Math.cos((u / SMACK) * Math.PI) * 0.5 + 0.5 : Math.min(1, (u - SMACK - 0.25) / 0.4) * (u > SMACK + 0.25 ? 1 : 0);
      pl.rotation = -up * 0.18;
      gh.alpha = u > SMACK - 0.06 && u < SMACK + 0.3 ? 1 : 0.25;
      gh.rotation = pl.rotation;
      const f1 = Math.max(0, 1 - Math.abs(u - SMACK) / 0.05);
      const f2 = Math.max(0, 1 - Math.abs(u - SMACK - 0.09) / 0.05);
      fl.alpha = 0.35 + Math.max(f1, f2) * 0.65;
      fl.scaleX = 0.9 + Math.max(f1, f2) * 0.25;
      fl.scaleY = fl.scaleX;
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
