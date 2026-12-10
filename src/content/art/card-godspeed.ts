// Godspeed's card (Legendary: full art, layered, tilting). Down on the Devil's parlour floor (cardParlour.ts) in a
// cold white light, the whole card one diagonal swing: the baker's peel, winged at its neck like a messenger god's
// sandal, comes sweeping down out of the top left and smacks Barefoot Bob twice in one swing (a ghost of the first
// smack still in the air as the second lands, two flashes); and what it costs, Bob came in faster than he should,
// after-images of him still streaking in from the right (smacks may hit twice; the feet move faster). Far to near:
// the wall and the floor (depth 1), Bob's after-images and Bob (depth 0.32), the flashes (a sprite of light), the
// ghost peel and the peel (a sprite: it swings, smacking every few seconds). Feathers drift down.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { fallingLive, liveAll } from '../../art/scene/cardLive';
import { strike } from '../../art/scene/fx';
import { SPLIT, glowAt, groundShadow } from '../../art/scene/kit';
import { feather, wing } from '../../art/scene/divine';
import { STANCES } from '../../art/style/figure';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { apart, footIn, jolt, patch } from './cardBits';
import { peel } from './cardKitchen';
import { H, W, parlour, parquet } from './cardParlour';
import { warmSide } from './cardShop';

const FLOOR = 300;
const BOB = { x: 350, y: 336, w: 180 };
const BLADE = { x: 238, y: 172, w: 150 };
const HANDLE = -2.45;
const LEN = 330;
const HIT: [number, number] = [300, 176];
const HIT2: [number, number] = [310, 210];
const WHITE = { glow: '#a8d8ff', body: '#eaf6ff', core: '#ffffff' };

/** The winged peel at its swing, moved by (dx, dy) and turned da (the ghost: the first smack, a beat earlier). */
function wingedPeel(ctx: Ctx, r: () => number, dx: number, dy: number, da: number): void {
  const x = BLADE.x + dx;
  const y = BLADE.y + dy;
  const a = HANDLE + da;
  peel(ctx, r, x, y, BLADE.w, a, LEN, 0.62);
  // the wings at its neck, where the blade meets the handle
  const nx = x + Math.cos(a) * BLADE.w * 0.6;
  const ny = y + Math.sin(a) * BLADE.w * 0.38;
  wing(ctx, r, nx - 6, ny, 96, -1, 0.6);
  wing(ctx, r, nx + 6, ny - 6, 84, 1, 0.85);
}

export const GODSPEED_CARD: CardSceneSpec = {
  id: 'godspeed',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 292, y: 280, r: 150 },
  budget: 5 * 1048576,
  layers: [
    {
      id: 'room',
      depth: 1,
      draw(ctx, r) {
        parlour(ctx, r, { lit: [HIT[0], 220], glow: '#c8e0ff', glowA: 0.26, paper: '#2a1a2e', rail: 60 });
        parquet(ctx, r, FLOOR, BOB.x, '#2e1a14');
        // the streak of cold light the swing leaves across the room
        glowAt(ctx, HIT[0], HIT[1], 260, '#c8e0ff', 0.14, 0.6);
      },
    },
    {
      // Bob, in too fast: after-images streaking in behind him, then Bob, smacked
      id: 'bob',
      depth: 0.32,
      box: { x: BOB.x - 150, y: -24, w: W - BOB.x + 174, h: BOB.y + 30 },
      draw(ctx) {
        for (const [dx, a] of [
          [150, 0.16],
          [78, 0.3],
        ] as const)
          apart(ctx, (g) => footIn(g, 'bob', { ...STANCES.rest, tilt: -0.12 }, BOB.x + dx, BOB.y - 6, BOB.w, (c) => {
            c.fillStyle = rgba('#a8c8ff', 0.45);
            c.fillRect(0, 0, W, H);
          }, { leg: 300 }), a);
        // the speed lines he leaves
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 0; i < 9; i++) {
          const y = 130 + i * 22;
          ctx.strokeStyle = rgba('#d8e8ff', 0.4 - Math.abs(i - 4) * 0.05);
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(BOB.x + 100, y);
          ctx.lineTo(BOB.x + 220 + (i % 3) * 30, y);
          ctx.stroke();
        }
        ctx.restore();
        groundShadow(ctx, BOB.x + 10, BOB.y - 2, BOB.w * 0.46, 10, 0.6);
        footIn(ctx, 'bob', { ...STANCES.struck, tilt: 0.1 }, BOB.x, BOB.y, BOB.w, (c) => {
          patch(c, HIT[0] + 20, HIT[1] + 4, 80, 60, WHITE.body, 0.45);
          patch(c, HIT2[0] + 20, HIT2[1], 70, 56, WHITE.body, 0.35);
          warmSide(c, BOB.x + 100, BOB.y - 70, 100, 160, '#0a0614', 0.4);
        }, { leg: 300, rim: { from: [-1, -0.6], col: '#e8f4ff', a: 0.75, w: 6 } });
        jolt(ctx, BOB.x + 108, BOB.y - 110, 22, -0.2, 3, '#e8f4ff');
      },
    },
    {
      // the two smacks' flashes (light: they flare one after the other)
      id: 'flash',
      depth: 0.24,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: HIT[0] - 80, y: HIT[1] - 80, w: 170, h: 200 },
      draw(ctx, r) {
        strike(ctx, r, ...HIT, 30, WHITE);
        strike(ctx, r, ...HIT2, 22, WHITE);
      },
    },
    {
      // the first smack's after-image, still in the air (a sprite: it fades in and out)
      id: 'ghost',
      depth: 0.16,
      motion: 'sprite',
      box: { x: -24, y: -24, w: 420, h: 380 },
      draw(ctx, r) {
        apart(ctx, (g) => {
          wingedPeel(g, r, -30, -44, 0.14);
          g.globalCompositeOperation = 'source-atop';
          g.fillStyle = rgba('#c8e0ff', 0.55);
          g.fillRect(-40, -80, 600, 500);
        }, 0.38);
      },
    },
    {
      // the winged peel, smacking (a sprite: it swings and smacks)
      id: 'peel',
      depth: 0.1,
      motion: 'sprite',
      box: { x: -24, y: -24, w: 420, h: 380 },
      draw(ctx, r) {
        wingedPeel(ctx, r, 0, 0, 0);
        glowAt(ctx, BLADE.x, BLADE.y, BLADE.w * 0.8, '#e0f0ff', 0.12, 0.6);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.04, '#d8e4ff', 0.08, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.55, '#06060e', 0.45),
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
      box: { x: 60, y: 0, w: 440, h: FLOOR },
      n: 8,
      v: [14, 26],
      size: [8, 13],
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
      // the swing: wound up, then down fast, the smack, the second smack a beat later, then back
      const u = (t % PERIOD) / PERIOD;
      const up = u < SMACK ? Math.cos((u / SMACK) * Math.PI) * 0.5 + 0.5 : u > SMACK + 0.25 ? Math.min(1, (u - SMACK - 0.25) / 0.4) : 0;
      pl.rotation = -up * 0.16;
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
