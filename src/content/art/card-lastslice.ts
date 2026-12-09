// The Last Slice's card (Legendary: full art, layered, tilting). The Trattoria at the end of a bad night, one lamp
// left burning over an emptied table: bare boards and crumbs, and on its plate under the lamp the last slice,
// standing its ground, ablaze with fury. Its shock wave rolls out across the table and throws back both feet at once,
// Stinky Stan and Hot Tub Hal (down to one pizza: double damage, and smacks hit all in range). Far to near: the dark
// room (depth 1), the lamp (a sprite: it sways), the table, the empty boards, the feet, the wave (light: it pulses),
// the slice and its fury (depth 0.15). Embers rise off the slice.

import { type CardSceneSpec, cardGrade, cardVignette } from '../../art/scene/card';
import { embersLive, liveAll } from '../../art/scene/cardLive';
import { shockRing, sparks } from '../../art/scene/fx';
import { SPLIT, glowAt, groundShadow } from '../../art/scene/kit';
import { pendantLamp } from '../../art/scene/props';
import { STANCES } from '../../art/style/figure';
import { type Ctx, rgba } from '../../art/util';
import { registerCardScene } from '../../game/cardArt';
import { footIn, jolt, patch } from './cardBits';
import { plate, slice } from './cardKitchen';
import { H, TOP, W, checkTable, room } from './cardShop';

const SLICE = { x: 280, y: 184, w: 140 };
const STAN = { x: 162, y: 204, w: 104 };
const HAL = { x: 400, y: 204, w: 104 };
const LAMP = { x: 280, rim: 40 };
const FURY = '#ff5a1a';

/** An empty board: a round of olive wood with a few crumbs (the pizzas that were). */
function board(ctx: Ctx, x: number, y: number, w: number): void {
  groundShadow(ctx, x + 6, y + 6, w * 0.5, 6, 0.45);
  ctx.fillStyle = '#8a5a30';
  ctx.beginPath();
  ctx.ellipse(x, y, w / 2, w * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rgba('#2a1206', 0.7);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = rgba('#d8a050', 0.8);
  for (let i = 0; i < 6; i++) ctx.fillRect(x - w * 0.3 + ((i * 37) % (w * 0.6)), y - 3 + ((i * 13) % 7), 2.2, 1.5);
}

export const LAST_SLICE_CARD: CardSceneSpec = {
  id: 'lastslice',
  frame: 'full',
  motion: 'tilt',
  focus: { x: 280, y: 132, r: 108 },
  budget: 5.25 * 1048576,
  layers: [
    {
      // the dining room after hours, almost dark
      id: 'room',
      depth: 1,
      draw(ctx) {
        room(ctx, 'trattoria', { x: 520, y: 260, w: 640, h: 690 }, '#2a1e2a');
        glowAt(ctx, LAMP.x, 120, 230, '#ffb070', 0.18);
      },
    },
    {
      // the one lamp left on, its cone down onto the slice (a sprite: it sways)
      id: 'lamp',
      depth: 0.6,
      motion: 'sprite',
      box: { x: LAMP.x - 110, y: -20, w: 220, h: LAMP.rim + 60 },
      draw(ctx) {
        pendantLamp(ctx, LAMP.x, -20, LAMP.rim, '#2a5a3a', { w: 120, glow: true });
      },
    },
    {
      id: 'table',
      depth: 0.4,
      box: { x: 0, y: TOP - 4, w: W, h: H - TOP + 4 },
      draw(ctx, r) {
        checkTable(ctx, r, SLICE.x);
        // the lamp's pool on the cloth, and the dark beyond it
        glowAt(ctx, SLICE.x, (TOP + 206) / 2, 140, '#ffe0a0', 0.35, 0.18);
      },
    },
    {
      // the bare boards of the pizzas that are gone
      id: 'boards',
      depth: 0.38,
      box: { x: 0, y: TOP, w: W, h: 30 },
      draw(ctx) {
        board(ctx, 120, 192, 110);
        board(ctx, 450, 190, 104);
      },
    },
    {
      // both feet thrown back by the wave
      id: 'feet',
      depth: 0.3,
      box: { x: 0, y: 0, w: W, h: 220 },
      draw(ctx) {
        for (const [f, id, s] of [
          [STAN, 'stan', -1],
          [HAL, 'hottub', 1],
        ] as const) {
          groundShadow(ctx, f.x + 6 * s, f.y - 2, f.w * 0.4, 6, 0.45);
          footIn(ctx, id, { ...STANCES.thrown, tilt: 0.3 * s }, f.x, f.y, f.w, (c) => {
            patch(c, f.x - s * 40, f.y - 60, 80, 100, FURY, 0.45);
          }, { rim: { from: [-s, -0.2], col: '#ffa060', a: 0.7 } });
          jolt(ctx, f.x + s * 60, f.y - 100, 16, s > 0 ? -0.3 : Math.PI + 0.3, 3, '#ffd8c0');
        }
      },
    },
    {
      // the shock wave rolling out across the table to both of them (light: it pulses)
      id: 'wave',
      depth: 0.26,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: 0, y: 120, w: W, h: 100 },
      draw(ctx, r) {
        shockRing(ctx, SLICE.x, SLICE.y + 8, 170, 24, '#ff8a3a', 0.75);
        shockRing(ctx, SLICE.x, SLICE.y + 8, 120, 16, '#ffc060', 0.6);
        sparks(ctx, r, STAN.x + 20, STAN.y - 40, 8, 40, '#ffc070', 1.4);
        sparks(ctx, r, HAL.x - 20, HAL.y - 40, 8, 40, '#ffc070', 1.4);
      },
    },
    {
      // the last slice on its plate, ablaze with fury
      id: 'slice',
      depth: 0.15,
      box: { x: SLICE.x - 110, y: SLICE.y - 100, w: 220, h: 128 },
      draw(ctx: Ctx, r) {
        plate(ctx, SLICE.x, SLICE.y + 4, 170, 0.28);
        glowAt(ctx, SLICE.x, SLICE.y - 22, 90, FURY, 0.45);
        slice(ctx, r, SLICE.x, SLICE.y, SLICE.w);
      },
    },
    {
      // its fury: a flare of hot light round it (light: it pulses)
      id: 'fury',
      depth: 0.14,
      motion: 'sprite',
      blend: 'lighter',
      box: { x: SLICE.x - 110, y: SLICE.y - 120, w: 220, h: 140 },
      draw(ctx) {
        glowAt(ctx, SLICE.x + 4, SLICE.y - 24, 80, '#ff8a2a', 0.5, 0.9);
        glowAt(ctx, SLICE.x + 4, SLICE.y - 24, 36, '#ffe0a0', 0.5, 0.8);
      },
    },
    { id: 'fx', motion: 'top', draw() {} },
  ],
  grade: cardGrade({ frame: 'full' }, 0.04, '#ffb890', 0.1, SPLIT),
  shade: cardVignette({ frame: 'full' }, 0.68, '#080306', 0.4),
};

registerCardScene(LAST_SLICE_CARD, (k) => {
  const lamp = k.sprite('lamp');
  const wave = k.sprite('wave');
  const fury = k.sprite('fury');
  lamp.pivot = [LAMP.x, -20];
  wave.pivot = [SLICE.x, SLICE.y + 8];
  const fx = liveAll(embersLive({ x: SLICE.x, y: SLICE.y - 20, w: 80, h: 140, n: 14, col: FURY }));
  return {
    update(dt, t) {
      lamp.rotation = Math.sin(t * 0.8) * 0.025;
      const p = (t * 0.7) % 1;
      wave.scaleX = wave.scaleY = 0.9 + p * 0.16;
      wave.alpha = 1 - p * 0.6;
      fury.alpha = 0.75 + Math.sin(t * 3.1) * 0.25;
      fx.update(dt, k.calm);
    },
    draw(ctx, t) {
      fx.draw(ctx, t);
    },
  };
});
